import * as THREE from 'three';
import { PLAYER_CONFIG, PLAYER_SPAWN } from '../config';
import type { CollisionSystem } from '../engine/CollisionSystem';
import type { CameraMode, InputState } from '../types';
import { CharacterModel } from './CharacterModel';

export interface PlayerInitialOptions {
  x?: number;
  z?: number;
  yaw?: number;
  cameraMode?: CameraMode;
}

export interface PlayerUpdateResult {
  movedDistance: number;
  jumped: boolean;
  stepped: boolean;
  isRunning: boolean;
}

const LOOK_SENSITIVITY_X = 0.0044;
const LOOK_SENSITIVITY_Y = 0.0036;
const ZOOM_STEP_SENSITIVITY = 0.85;
const CAMERA_BLEND_SPEED = 8.5;
const WALK_STRIDE_METERS = 1.75;
const RUN_STRIDE_METERS = 2.35;

/**
 * Controls player movement, hop physics, collision sliding, articulated character
 * animation, and smoothly blended third-person / first-person cameras.
 *
 * Coordinate convention: yaw = 0 looks North (-Z).
 * Forward = (-sin(yaw), 0, -cos(yaw)), Right = (cos(yaw), 0, -sin(yaw)).
 */
export class PlayerController {
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly collision: CollisionSystem;
  private readonly getGroundHeight: (x: number, z: number) => number;
  private readonly character: CharacterModel;

  private readonly position = new THREE.Vector3();
  private readonly smoothAnchor = new THREE.Vector3();
  private readonly tpTarget = new THREE.Vector3();
  private readonly tpCamPos = new THREE.Vector3();
  private readonly fpCamPos = new THREE.Vector3();
  private readonly fpLookTarget = new THREE.Vector3();
  private readonly blendedCamPos = new THREE.Vector3();
  private readonly blendedLookAt = new THREE.Vector3();

  private vx = 0;
  private vy = 0;
  private vz = 0;
  private grounded = true;
  private runningState = false;

  private cameraYaw: number;
  private characterFacingYaw: number;
  private thirdPersonPitch: number = PLAYER_CONFIG.thirdPersonPitchDefault;
  private firstPersonPitch = 0;
  private thirdPersonDist: number = PLAYER_CONFIG.thirdPersonDistance;
  private targetThirdPersonDist: number = PLAYER_CONFIG.thirdPersonDistance;

  private cameraMode: CameraMode;
  private cameraBlend: number; // 0 = third-person, 1 = first-person

  private stepDistanceAccum = 0;
  private headBobPhase = 0;

  constructor(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    collision: CollisionSystem,
    getGroundHeight: (x: number, z: number) => number,
    initial?: PlayerInitialOptions,
  ) {
    this.scene = scene;
    this.camera = camera;
    this.collision = collision;
    this.getGroundHeight = getGroundHeight;

    const startX = initial?.x ?? PLAYER_SPAWN.x;
    const startZ = initial?.z ?? PLAYER_SPAWN.z;
    const resolved = this.collision.resolvePosition(startX, startZ, PLAYER_CONFIG.radius);
    const startY = this.getGroundHeight(resolved.x, resolved.z);

    this.position.set(resolved.x, startY, resolved.z);
    this.smoothAnchor.copy(this.position);

    this.cameraYaw = wrapAngle(initial?.yaw ?? PLAYER_SPAWN.yaw);
    this.characterFacingYaw = this.cameraYaw;

    this.cameraMode = initial?.cameraMode ?? 'third-person';
    this.cameraBlend = this.cameraMode === 'first-person' ? 1 : 0;

    this.character = new CharacterModel();
    this.character.group.position.copy(this.position);
    this.character.setYawImmediate(this.characterFacingYaw);
    this.character.setVisible(this.cameraBlend < 0.72);
    this.scene.add(this.character.group);

    this.updateCamera(0, 0, true);
  }

  public update(dt: number, input: InputState): PlayerUpdateResult {
    const safeDt = Math.min(Math.max(dt, 0), 0.05);

    // 1. Camera look & zoom input
    if (input.lookDeltaX !== 0) {
      this.cameraYaw = wrapAngle(this.cameraYaw - input.lookDeltaX * LOOK_SENSITIVITY_X);
    }

    if (input.lookDeltaY !== 0) {
      if (this.cameraMode === 'first-person') {
        this.firstPersonPitch = clamp(
          this.firstPersonPitch - input.lookDeltaY * LOOK_SENSITIVITY_Y,
          PLAYER_CONFIG.firstPersonPitchMin,
          PLAYER_CONFIG.firstPersonPitchMax,
        );
      } else {
        this.thirdPersonPitch = clamp(
          this.thirdPersonPitch + input.lookDeltaY * LOOK_SENSITIVITY_Y,
          PLAYER_CONFIG.thirdPersonPitchMin,
          PLAYER_CONFIG.thirdPersonPitchMax,
        );
      }
    }

    if (input.zoomDelta !== 0) {
      this.targetThirdPersonDist = clamp(
        this.targetThirdPersonDist + input.zoomDelta * ZOOM_STEP_SENSITIVITY,
        PLAYER_CONFIG.thirdPersonMinDist,
        PLAYER_CONFIG.thirdPersonMaxDist,
      );
    }

    const zoomAlpha = 1 - Math.exp(-12 * safeDt);
    this.thirdPersonDist += (this.targetThirdPersonDist - this.thirdPersonDist) * zoomAlpha;

    // 2. Compute camera-relative horizontal wish direction
    const sinYaw = Math.sin(this.cameraYaw);
    const cosYaw = Math.cos(this.cameraYaw);
    const fwdX = -sinYaw;
    const fwdZ = -cosYaw;
    const rightX = cosYaw;
    const rightZ = -sinYaw;

    let inX = input.moveX;
    let inZ = input.moveZ;
    const inLen = Math.hypot(inX, inZ);
    if (inLen > 1) {
      inX /= inLen;
      inZ /= inLen;
    }

    const hasMoveInput = inLen > 0.01;
    const wishX = rightX * inX + fwdX * inZ;
    const wishZ = rightZ * inX + fwdZ * inZ;

    this.runningState = input.running && hasMoveInput;
    const maxSpeed = input.running ? PLAYER_CONFIG.runSpeed : PLAYER_CONFIG.walkSpeed;
    const targetVx = wishX * maxSpeed;
    const targetVz = wishZ * maxSpeed;

    // Smooth acceleration / deceleration
    const accelRate = hasMoveInput
      ? PLAYER_CONFIG.acceleration
      : PLAYER_CONFIG.deceleration;
    const velAlpha = 1 - Math.exp(-accelRate * safeDt);
    this.vx += (targetVx - this.vx) * velAlpha;
    this.vz += (targetVz - this.vz) * velAlpha;

    if (!hasMoveInput && Math.hypot(this.vx, this.vz) < 0.025) {
      this.vx = 0;
      this.vz = 0;
    }

    // 3. Horizontal step + 2D sliding collision resolution
    const prevX = this.position.x;
    const prevZ = this.position.z;
    const proposedX = prevX + this.vx * safeDt;
    const proposedZ = prevZ + this.vz * safeDt;

    const resolved = this.collision.resolvePosition(
      proposedX,
      proposedZ,
      PLAYER_CONFIG.radius,
      prevX,
      prevZ,
    );

    this.position.x = resolved.x;
    this.position.z = resolved.z;

    const actualDx = this.position.x - prevX;
    const actualDz = this.position.z - prevZ;
    const movedDistance = Math.hypot(actualDx, actualDz);
    const horizontalSpeed = safeDt > 1e-5 ? movedDistance / safeDt : 0;

    if (resolved.collided && safeDt > 1e-5) {
      this.vx = actualDx / safeDt;
      this.vz = actualDz / safeDt;
    }

    // 4. Vertical hop physics & terrain height following
    const groundY = this.getGroundHeight(this.position.x, this.position.z);
    let jumped = false;

    if (input.jumpPressed && this.grounded) {
      this.vy = PLAYER_CONFIG.jumpVelocity;
      this.grounded = false;
      jumped = true;
    }

    if (!this.grounded) {
      this.vy -= PLAYER_CONFIG.gravity * safeDt;
      this.position.y += this.vy * safeDt;
      if (this.position.y <= groundY) {
        this.position.y = groundY;
        this.vy = 0;
        this.grounded = true;
      }
    } else {
      const heightDiff = groundY - this.position.y;
      if (Math.abs(heightDiff) < 0.005) {
        this.position.y = groundY;
      } else {
        // Smoothly step up/down gentle elevations (West Terrace steps, arched footbridge)
        const stepAlpha = 1 - Math.exp(-20 * safeDt);
        this.position.y += heightDiff * stepAlpha;
      }
    }

    // 5. Character orientation & procedural animation
    if (this.cameraMode === 'first-person') {
      this.characterFacingYaw = this.cameraYaw;
    } else if (horizontalSpeed > 0.25) {
      this.characterFacingYaw = Math.atan2(-actualDx, -actualDz);
    } else if (hasMoveInput) {
      this.characterFacingYaw = Math.atan2(-wishX, -wishZ);
    }

    this.character.group.position.copy(this.position);
    this.character.updateAnimation(
      safeDt,
      horizontalSpeed,
      this.runningState,
      !this.grounded,
      this.characterFacingYaw,
    );

    // 6. Footstep cadence tracker
    let stepped = false;
    if (this.grounded && horizontalSpeed > 0.65) {
      this.stepDistanceAccum += movedDistance;
      const stride = this.runningState ? RUN_STRIDE_METERS : WALK_STRIDE_METERS;
      if (this.stepDistanceAccum >= stride) {
        this.stepDistanceAccum -= stride;
        stepped = true;
      }
    } else {
      this.stepDistanceAccum = Math.min(this.stepDistanceAccum, 0.45);
    }

    // 7. Dual-mode camera update
    this.updateCamera(safeDt, horizontalSpeed, false);

    return {
      movedDistance,
      jumped,
      stepped,
      isRunning: this.runningState,
    };
  }

  public getCameraMode(): CameraMode {
    return this.cameraMode;
  }

  public setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
  }

  public toggleCameraMode(): CameraMode {
    this.cameraMode =
      this.cameraMode === 'third-person' ? 'first-person' : 'third-person';
    return this.cameraMode;
  }

  public getPosition(): THREE.Vector3 {
    return this.position.clone();
  }

  public getYaw(): number {
    return this.cameraYaw;
  }

  public isRunning(): boolean {
    return this.runningState;
  }

  public teleport(x: number, z: number, yaw: number): void {
    const resolved = this.collision.resolvePosition(x, z, PLAYER_CONFIG.radius);
    const groundY = this.getGroundHeight(resolved.x, resolved.z);

    this.position.set(resolved.x, groundY, resolved.z);
    this.smoothAnchor.copy(this.position);
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.grounded = true;
    this.runningState = false;
    this.stepDistanceAccum = 0;

    this.cameraYaw = wrapAngle(yaw);
    this.characterFacingYaw = this.cameraYaw;
    this.character.group.position.copy(this.position);
    this.character.setYawImmediate(this.characterFacingYaw);

    this.updateCamera(0, 0, true);
  }

  public dispose(): void {
    this.scene.remove(this.character.group);
    this.character.dispose();
  }

  private updateCamera(dt: number, horizontalSpeed: number, snap: boolean): void {
    // Smooth blend factor between third-person (0) and first-person (1)
    const targetBlend = this.cameraMode === 'first-person' ? 1 : 0;
    if (snap) {
      this.cameraBlend = targetBlend;
      this.smoothAnchor.copy(this.position);
    } else {
      const blendAlpha = 1 - Math.exp(-CAMERA_BLEND_SPEED * dt);
      this.cameraBlend += (targetBlend - this.cameraBlend) * blendAlpha;
      if (Math.abs(targetBlend - this.cameraBlend) < 0.002) {
        this.cameraBlend = targetBlend;
      }

      // Gently damped follow anchor for silky third-person motion over steps & hops
      const followAlpha = 1 - Math.exp(-16 * dt);
      this.smoothAnchor.x += (this.position.x - this.smoothAnchor.x) * followAlpha;
      this.smoothAnchor.z += (this.position.z - this.smoothAnchor.z) * followAlpha;
      this.smoothAnchor.y += (this.position.y - this.smoothAnchor.y) * (1 - Math.exp(-12 * dt));
    }

    // Smoothly hide explorer mesh as camera enters eye-level first-person view
    this.character.setVisible(this.cameraBlend < 0.72);

    const sinYaw = Math.sin(this.cameraYaw);
    const cosYaw = Math.cos(this.cameraYaw);

    // --- Third-person orbit pose with wall-occlusion pullback ---
    this.tpTarget.set(
      this.smoothAnchor.x,
      this.smoothAnchor.y + 1.45,
      this.smoothAnchor.z,
    );

    const desiredHorizDist = this.thirdPersonDist * Math.cos(this.thirdPersonPitch);
    const desiredVertOffset = this.thirdPersonDist * Math.sin(this.thirdPersonPitch);
    const rawTpX = this.tpTarget.x + sinYaw * desiredHorizDist;
    const rawTpZ = this.tpTarget.z + cosYaw * desiredHorizDist;

    const sideX = cosYaw * 0.45;
    const sideZ = -sinYaw * 0.45;
    const hitCenter = this.collision.raycastWalls(
      this.tpTarget.x,
      this.tpTarget.z,
      rawTpX,
      rawTpZ,
      0.55,
    );
    const hitLeft = this.collision.raycastWalls(
      this.tpTarget.x - sideX,
      this.tpTarget.z - sideZ,
      rawTpX - sideX,
      rawTpZ - sideZ,
      0.42,
    );
    const hitRight = this.collision.raycastWalls(
      this.tpTarget.x + sideX,
      this.tpTarget.z + sideZ,
      rawTpX + sideX,
      rawTpZ + sideZ,
      0.42,
    );
    const wallHitT = Math.min(hitCenter, hitLeft, hitRight);
    // Keep a tiny comfortable minimum distance so camera never intersects the character's head
    const effectiveT = Math.max(0.26, wallHitT);
    const tpX = this.tpTarget.x + sinYaw * desiredHorizDist * effectiveT;
    const tpZ = this.tpTarget.z + cosYaw * desiredHorizDist * effectiveT;
    const camGroundY = this.getGroundHeight(tpX, tpZ);
    const tpY = Math.max(
      this.tpTarget.y + desiredVertOffset * Math.max(0.5, effectiveT),
      camGroundY + 0.65,
    );
    this.tpCamPos.set(tpX, tpY, tpZ);

    // --- First-person eye-level pose ---
    if (!snap && this.grounded && horizontalSpeed > 0.25) {
      this.headBobPhase += horizontalSpeed * dt * 1.4;
    }
    const bobFactor = this.grounded
      ? Math.min(1, horizontalSpeed / PLAYER_CONFIG.walkSpeed)
      : 0;
    const headBobY =
      Math.sin(this.headBobPhase * 2) *
      (this.runningState ? 0.052 : 0.03) *
      bobFactor;
    const headBobSide =
      Math.cos(this.headBobPhase) *
      (this.runningState ? 0.022 : 0.012) *
      bobFactor;

    this.fpCamPos.set(
      this.position.x + cosYaw * headBobSide,
      this.position.y + PLAYER_CONFIG.eyeHeight + headBobY,
      this.position.z - sinYaw * headBobSide,
    );

    const cosPitch = Math.cos(this.firstPersonPitch);
    const sinPitch = Math.sin(this.firstPersonPitch);
    this.fpLookTarget.set(
      this.fpCamPos.x - sinYaw * cosPitch * 10,
      this.fpCamPos.y + sinPitch * 10,
      this.fpCamPos.z - cosYaw * cosPitch * 10,
    );

    // --- Smoothstep blend between modes ---
    const t = this.cameraBlend * this.cameraBlend * (3 - 2 * this.cameraBlend);
    this.blendedCamPos.lerpVectors(this.tpCamPos, this.fpCamPos, t);
    this.blendedLookAt.lerpVectors(this.tpTarget, this.fpLookTarget, t);

    this.camera.position.copy(this.blendedCamPos);
    this.camera.lookAt(this.blendedLookAt);
  }
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function wrapAngle(rad: number): number {
  let a = ((rad + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (a < -Math.PI) {
    a += Math.PI * 2;
  }
  return a;
}
