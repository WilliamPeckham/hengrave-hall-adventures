import * as THREE from 'three';
import { PALETTE } from '../config';

/**
 * Charming, stylised articulated miniature explorer (~1.72m tall).
 * Faces -Z when rotation.y === 0 (so yaw = 0 faces North toward Hengrave Hall).
 */
export class CharacterModel {
  public readonly group: THREE.Group;

  private readonly bodyRoot: THREE.Group;
  private readonly torsoGroup: THREE.Group;
  private readonly headGroup: THREE.Group;
  private readonly leftLegPivot: THREE.Group;
  private readonly rightLegPivot: THREE.Group;
  private readonly leftArmPivot: THREE.Group;
  private readonly rightArmPivot: THREE.Group;
  private readonly scarfTailPivot: THREE.Group;
  private readonly featherPivot: THREE.Group;
  private readonly shadowDisc: THREE.Mesh;
  private readonly shadowMaterial: THREE.MeshBasicMaterial;

  private currentYaw = 0;
  private walkPhase = 0;
  private idleTime = 0;
  private runBlend = 0;
  private moveBlend = 0;
  private airBlend = 0;

  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'ExplorerCharacter';

    // Soft ground contact shadow disc
    const shadowGeo = new THREE.CircleGeometry(0.45, 24);
    shadowGeo.rotateX(-Math.PI / 2);
    this.shadowMaterial = new THREE.MeshBasicMaterial({
      color: 0x162018,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    this.shadowDisc = new THREE.Mesh(shadowGeo, this.shadowMaterial);
    this.shadowDisc.position.y = 0.02;
    this.shadowDisc.castShadow = false;
    this.shadowDisc.receiveShadow = false;
    this.group.add(this.shadowDisc);

    // Rotating body root (faces -Z when rotation.y === 0)
    this.bodyRoot = new THREE.Group();
    this.group.add(this.bodyRoot);

    // Shared stylised materials
    const matTrousers = makeToonishMaterial(0x2c394a, 0.85);
    const matBoots = makeToonishMaterial(0x693f24, 0.72);
    const matSole = makeToonishMaterial(0x362216, 0.9);
    const matTunic = makeToonishMaterial(0x2e5e3f, 0.8);
    const matTunicTrim = makeToonishMaterial(0x244c33, 0.85);
    const matCream = makeToonishMaterial(PALETTE.limestoneTrim, 0.82);
    const matLeather = makeToonishMaterial(0x9b6436, 0.7);
    const matLeatherDark = makeToonishMaterial(0x744723, 0.78);
    const matGold = new THREE.MeshStandardMaterial({
      color: PALETTE.goldFinial,
      roughness: 0.32,
      metalness: 0.55,
    });
    const matScarf = makeToonishMaterial(0x962e3d, 0.82);
    const matSkin = makeToonishMaterial(0xf5c8a5, 0.75);
    const matCheek = makeToonishMaterial(0xea918a, 0.85);
    const matEye = new THREE.MeshStandardMaterial({
      color: 0x1b1f27,
      roughness: 0.2,
      metalness: 0.05,
    });
    const matEyeSpec = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const matHair = makeToonishMaterial(0x5b351f, 0.82);
    const matBeret = makeToonishMaterial(0x832336, 0.85);
    const matBeretBand = makeToonishMaterial(0x521523, 0.9);
    const matRoll = makeToonishMaterial(0xe6d7bc, 0.88);

    // --- Articulated Legs (hip height y = 0.62) ---
    this.leftLegPivot = this.createLeg(-0.115, matTrousers, matBoots, matSole);
    this.rightLegPivot = this.createLeg(0.115, matTrousers, matBoots, matSole);
    this.bodyRoot.add(this.leftLegPivot, this.rightLegPivot);

    // --- Torso Group (pivots at hip y = 0.62 for natural forward lean) ---
    this.torsoGroup = new THREE.Group();
    this.torsoGroup.position.set(0, 0.62, 0);
    this.bodyRoot.add(this.torsoGroup);

    // Tunic lower flared skirt
    const skirtMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.175, 0.225, 0.23, 12),
      matTunic,
    );
    skirtMesh.position.y = 0.06;
    this.torsoGroup.add(skirtMesh);

    // Subtle hem trim band
    const hemMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.222, 0.23, 0.035, 12),
      matTunicTrim,
    );
    hemMesh.position.y = -0.045;
    this.torsoGroup.add(hemMesh);

    // Main tailored tunic chest
    const chestMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.168, 0.18, 0.36, 12),
      matTunic,
    );
    chestMesh.position.y = 0.31;
    this.torsoGroup.add(chestMesh);

    // Rounded shoulders cap
    const shouldersMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.175, 12, 10),
      matTunic,
    );
    shouldersMesh.scale.set(1.18, 0.45, 0.9);
    shouldersMesh.position.y = 0.46;
    this.torsoGroup.add(shouldersMesh);

    // Cream Tudor-countryside collar & lapels
    const collarRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.12, 0.032, 8, 16),
      matCream,
    );
    collarRing.rotation.x = Math.PI / 2;
    collarRing.position.set(0, 0.495, -0.005);
    this.torsoGroup.add(collarRing);

    const lapelFront = new THREE.Mesh(
      new THREE.BoxGeometry(0.085, 0.12, 0.04),
      matCream,
    );
    lapelFront.position.set(0, 0.43, -0.155);
    this.torsoGroup.add(lapelFront);

    // Tiny gold coat buttons down front (-Z)
    for (let i = 0; i < 3; i++) {
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 8), matGold);
      btn.position.set(0, 0.36 - i * 0.075, -0.175);
      this.torsoGroup.add(btn);
    }

    // Tan leather belt & gleaming gold buckle
    const beltMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.186, 0.19, 0.068, 14),
      matLeather,
    );
    beltMesh.position.y = 0.165;
    this.torsoGroup.add(beltMesh);

    const buckleOuter = new THREE.Mesh(
      new THREE.BoxGeometry(0.085, 0.078, 0.025),
      matGold,
    );
    buckleOuter.position.set(0, 0.165, -0.19);
    this.torsoGroup.add(buckleOuter);

    const buckleInner = new THREE.Mesh(
      new THREE.BoxGeometry(0.042, 0.038, 0.028),
      matLeatherDark,
    );
    buckleInner.position.set(0, 0.165, -0.192);
    this.torsoGroup.add(buckleInner);

    // Burgundy explorer scarf around neck + fluttering rear tail (+Z)
    const scarfRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.115, 0.036, 8, 16),
      matScarf,
    );
    scarfRing.rotation.x = Math.PI / 2;
    scarfRing.position.set(0, 0.515, 0.005);
    this.torsoGroup.add(scarfRing);

    this.scarfTailPivot = new THREE.Group();
    this.scarfTailPivot.position.set(0.04, 0.5, 0.115);
    this.torsoGroup.add(this.scarfTailPivot);

    const scarfTail = new THREE.Mesh(
      new THREE.BoxGeometry(0.075, 0.22, 0.026),
      matScarf,
    );
    scarfTail.position.set(0, -0.1, 0.03);
    scarfTail.rotation.x = 0.24;
    this.scarfTailPivot.add(scarfTail);

    // Tiny explorer satchel / backpack on the back (+Z)
    const packGroup = new THREE.Group();
    packGroup.position.set(0, 0.31, 0.205);
    this.torsoGroup.add(packGroup);

    const packBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.25, 0.12),
      matLeather,
    );
    packGroup.add(packBody);

    const packFlap = new THREE.Mesh(
      new THREE.BoxGeometry(0.25, 0.095, 0.132),
      matLeatherDark,
    );
    packFlap.position.set(0, 0.085, 0.005);
    packGroup.add(packFlap);

    // Twin tiny brass satchel clasps
    for (const side of [-0.065, 0.065]) {
      const strap = new THREE.Mesh(
        new THREE.BoxGeometry(0.026, 0.14, 0.02),
        matLeatherDark,
      );
      strap.position.set(side, 0.01, 0.064);
      packGroup.add(strap);

      const clasp = new THREE.Mesh(
        new THREE.BoxGeometry(0.028, 0.028, 0.024),
        matGold,
      );
      clasp.position.set(side, 0.025, 0.068);
      packGroup.add(clasp);
    }

    // Rolled cream map / bedroll strapped atop the pack
    const bedroll = new THREE.Mesh(
      new THREE.CylinderGeometry(0.046, 0.046, 0.26, 10),
      matRoll,
    );
    bedroll.rotation.z = Math.PI / 2;
    bedroll.position.set(0, 0.155, -0.005);
    packGroup.add(bedroll);

    // --- Articulated Arms ---
    this.leftArmPivot = this.createArm(-0.22, matTunic, matCream, matSkin);
    this.rightArmPivot = this.createArm(0.22, matTunic, matCream, matSkin);
    this.torsoGroup.add(this.leftArmPivot, this.rightArmPivot);

    // --- Head Group (child of torso, sits at neck y = 0.54) ---
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 0.54, 0);
    this.torsoGroup.add(this.headGroup);

    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.062, 0.072, 0.09, 10),
      matSkin,
    );
    neck.position.y = 0.025;
    this.headGroup.add(neck);

    const headSphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 18, 16),
      matSkin,
    );
    headSphere.scale.set(1.0, 1.04, 0.98);
    headSphere.position.y = 0.245;
    this.headGroup.add(headSphere);

    // Subtle cute button nose (-Z)
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), matSkin);
    nose.position.set(0, 0.225, -0.215);
    this.headGroup.add(nose);

    // Expressive dark eyes + white specular highlights (-Z)
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 10), matEye);
      eye.position.set(side * 0.078, 0.26, -0.195);
      this.headGroup.add(eye);

      const spec = new THREE.Mesh(
        new THREE.SphereGeometry(0.01, 8, 8),
        matEyeSpec,
      );
      spec.position.set(side * 0.078 - 0.009, 0.27, -0.218);
      this.headGroup.add(spec);

      // Subtle rosy cheeks
      const cheek = new THREE.Mesh(
        new THREE.SphereGeometry(0.034, 8, 8),
        matCheek,
      );
      cheek.scale.set(1.15, 0.65, 0.35);
      cheek.position.set(side * 0.125, 0.205, -0.175);
      this.headGroup.add(cheek);

      // Cute ears
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), matSkin);
      ear.scale.set(0.55, 0.9, 0.8);
      ear.position.set(side * 0.215, 0.24, 0.01);
      this.headGroup.add(ear);
    }

    // Warm chestnut hair (back cap + cheerful forehead tufts)
    const hairBack = new THREE.Mesh(
      new THREE.SphereGeometry(0.228, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
      matHair,
    );
    hairBack.position.set(0, 0.255, 0.018);
    hairBack.rotation.x = 0.25;
    this.headGroup.add(hairBack);

    const hairTuft1 = new THREE.Mesh(
      new THREE.SphereGeometry(0.068, 10, 8),
      matHair,
    );
    hairTuft1.scale.set(1.25, 0.7, 0.85);
    hairTuft1.position.set(-0.06, 0.405, -0.155);
    this.headGroup.add(hairTuft1);

    const hairTuft2 = new THREE.Mesh(
      new THREE.SphereGeometry(0.056, 10, 8),
      matHair,
    );
    hairTuft2.scale.set(1.2, 0.68, 0.82);
    hairTuft2.position.set(0.055, 0.395, -0.165);
    this.headGroup.add(hairTuft2);

    // Jaunty burgundy explorer beret with gold feather
    const beretGroup = new THREE.Group();
    beretGroup.position.set(0, 0.43, 0.01);
    beretGroup.rotation.z = -0.14;
    beretGroup.rotation.x = 0.08;
    this.headGroup.add(beretGroup);

    const beretBand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.205, 0.21, 0.048, 16),
      matBeretBand,
    );
    beretBand.position.y = -0.015;
    beretGroup.add(beretBand);

    const beretCrown = new THREE.Mesh(
      new THREE.SphereGeometry(0.255, 16, 12),
      matBeret,
    );
    beretCrown.scale.set(1.08, 0.42, 1.06);
    beretCrown.position.set(0.03, 0.05, 0.01);
    beretGroup.add(beretCrown);

    const beretStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.018, 0.045, 8),
      matBeretBand,
    );
    beretStem.position.set(0.03, 0.155, 0.01);
    beretGroup.add(beretStem);

    // Tiny gold feather tucked on the left side of the beret
    this.featherPivot = new THREE.Group();
    this.featherPivot.position.set(-0.18, 0.03, -0.02);
    this.featherPivot.rotation.z = 0.45;
    this.featherPivot.rotation.x = 0.25;
    beretGroup.add(this.featherPivot);

    const featherBlade = new THREE.Mesh(
      new THREE.ConeGeometry(0.032, 0.19, 8),
      matGold,
    );
    featherBlade.scale.set(0.45, 1.0, 1.0);
    featherBlade.position.y = 0.095;
    this.featherPivot.add(featherBlade);

    // Enable shadow casting & receiving across all character body meshes
    this.bodyRoot.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
  }

  private createLeg(
    xOffset: number,
    matTrousers: THREE.Material,
    matBoots: THREE.Material,
    matSole: THREE.Material,
  ): THREE.Group {
    const pivot = new THREE.Group();
    pivot.position.set(xOffset, 0.62, 0);

    const trouser = new THREE.Mesh(
      new THREE.CylinderGeometry(0.076, 0.062, 0.38, 10),
      matTrousers,
    );
    trouser.position.y = -0.19;
    pivot.add(trouser);

    const bootShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.066, 0.19, 10),
      matBoots,
    );
    bootShaft.position.y = -0.455;
    pivot.add(bootShaft);

    const bootFoot = new THREE.Mesh(
      new THREE.BoxGeometry(0.125, 0.095, 0.21),
      matBoots,
    );
    bootFoot.position.set(0, -0.555, -0.038);
    pivot.add(bootFoot);

    const bootToe = new THREE.Mesh(
      new THREE.SphereGeometry(0.062, 10, 8),
      matBoots,
    );
    bootToe.scale.set(1.0, 0.74, 0.95);
    bootToe.position.set(0, -0.558, -0.135);
    pivot.add(bootToe);

    const sole = new THREE.Mesh(
      new THREE.BoxGeometry(0.132, 0.028, 0.24),
      matSole,
    );
    sole.position.set(0, -0.606, -0.045);
    pivot.add(sole);

    return pivot;
  }

  private createArm(
    xOffset: number,
    matTunic: THREE.Material,
    matCream: THREE.Material,
    matSkin: THREE.Material,
  ): THREE.Group {
    const pivot = new THREE.Group();
    pivot.position.set(xOffset, 0.44, 0);

    const sleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.062, 0.052, 0.31, 10),
      matTunic,
    );
    sleeve.position.y = -0.15;
    pivot.add(sleeve);

    const cuff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.058, 0.058, 0.052, 10),
      matCream,
    );
    cuff.position.y = -0.315;
    pivot.add(cuff);

    const hand = new THREE.Mesh(
      new THREE.SphereGeometry(0.052, 10, 10),
      matSkin,
    );
    hand.position.y = -0.375;
    pivot.add(hand);

    return pivot;
  }

  /**
   * Immediately snaps the explorer's facing yaw (useful on spawn or teleport).
   */
  public setYawImmediate(yaw: number): void {
    this.currentYaw = yaw;
    this.bodyRoot.rotation.y = yaw;
  }

  public updateAnimation(
    dt: number,
    horizontalSpeed: number,
    isRunning: boolean,
    isAirborne: boolean,
    facingYaw: number,
  ): void {
    const safeDt = Math.min(Math.max(dt, 0), 0.05);
    this.idleTime += safeDt;

    // Smooth shortest-angle yaw interpolation
    const turnAlpha = 1 - Math.exp(-12 * safeDt);
    this.currentYaw = lerpAngle(this.currentYaw, facingYaw, turnAlpha);
    this.bodyRoot.rotation.y = this.currentYaw;

    // Smooth animation state blends
    const speedNorm = Math.min(1, horizontalSpeed / 5.5);
    const blendAlpha = 1 - Math.exp(-10 * safeDt);
    this.moveBlend += (speedNorm - this.moveBlend) * blendAlpha;
    this.runBlend += ((isRunning && speedNorm > 0.25 ? 1 : 0) - this.runBlend) * blendAlpha;
    this.airBlend += ((isAirborne ? 1 : 0) - this.airBlend) * (1 - Math.exp(-14 * safeDt));

    // Advance stride phase proportional to actual horizontal speed
    if (horizontalSpeed > 0.15 && !isAirborne) {
      const cadenceMultiplier = 1.48 + this.runBlend * 0.14;
      this.walkPhase += horizontalSpeed * cadenceMultiplier * safeDt;
    }

    const s = Math.sin(this.walkPhase);
    const c2 = Math.cos(this.walkPhase * 2);

    // --- Ground locomotion swing ---
    const legAmp = (0.58 + this.runBlend * 0.36) * this.moveBlend;
    const armAmp = (0.52 + this.runBlend * 0.44) * this.moveBlend;

    const groundLeftLegX = s * legAmp;
    const groundRightLegX = -s * legAmp;
    const groundLeftArmX = -s * armAmp + Math.sin(this.idleTime * 1.8) * 0.04 * (1 - this.moveBlend);
    const groundRightArmX = s * armAmp - Math.sin(this.idleTime * 1.8) * 0.04 * (1 - this.moveBlend);

    // --- Airborne joyful hop pose ---
    const airLeftLegX = 0.42;
    const airRightLegX = -0.34;
    const airLeftArmX = 0.55;
    const airRightArmX = 0.45;

    // Final leg & arm angles
    this.leftLegPivot.rotation.x = lerp(groundLeftLegX, airLeftLegX, this.airBlend);
    this.rightLegPivot.rotation.x = lerp(groundRightLegX, airRightLegX, this.airBlend);

    this.leftArmPivot.rotation.x = lerp(groundLeftArmX, airLeftArmX, this.airBlend);
    this.rightArmPivot.rotation.x = lerp(groundRightArmX, airRightArmX, this.airBlend);

    // Slight outward arm flare (natural stance + cheerful hop lift)
    const baseFlare = 0.09 + this.runBlend * 0.06;
    const airFlare = 0.58;
    const armFlare = lerp(baseFlare, airFlare, this.airBlend);
    this.leftArmPivot.rotation.z = -armFlare;
    this.rightArmPivot.rotation.z = armFlare;

    // --- Torso bob, breathing, forward lean & hip counter-twist ---
    const breathBob = Math.sin(this.idleTime * 2.4) * 0.016 * (1 - this.moveBlend);
    const strideBob = Math.abs(Math.sin(this.walkPhase)) * (0.045 + this.runBlend * 0.045) * this.moveBlend;
    const bounceY = lerp(breathBob + strideBob, 0.02, this.airBlend);
    this.torsoGroup.position.y = 0.62 + bounceY;

    // Forward lean (negative rotation.x leans chest toward -Z)
    const forwardLean = -(0.04 * this.moveBlend + 0.16 * this.runBlend) * (1 - this.airBlend * 0.6);
    this.torsoGroup.rotation.x = forwardLean;
    this.torsoGroup.rotation.y = s * (0.07 + this.runBlend * 0.05) * this.moveBlend * (1 - this.airBlend);
    this.torsoGroup.rotation.z = -s * 0.035 * this.moveBlend * (1 - this.airBlend);

    // --- Head cheerful micro-tilt & counter-stabilisation ---
    const idleHeadYaw = Math.sin(this.idleTime * 0.9) * 0.11 * (1 - this.moveBlend);
    const idleHeadTilt = Math.sin(this.idleTime * 1.45) * 0.05 * (1 - this.moveBlend);
    this.headGroup.rotation.y = idleHeadYaw - this.torsoGroup.rotation.y * 0.5;
    this.headGroup.rotation.z = idleHeadTilt;
    this.headGroup.rotation.x = -forwardLean * 0.65 + (c2 * 0.025 * this.moveBlend * (1 - this.airBlend));

    // --- Scarf tail & beret feather lively flutter ---
    const flutterSpeed = 4.0 + horizontalSpeed * 1.6;
    const flutterAmp = 0.05 + this.moveBlend * 0.18 + this.runBlend * 0.25 + this.airBlend * 0.22;
    this.scarfTailPivot.rotation.x =
      0.12 +
      this.moveBlend * 0.35 +
      this.runBlend * 0.45 +
      Math.sin(this.idleTime * flutterSpeed) * flutterAmp;
    this.featherPivot.rotation.z =
      0.45 + Math.sin(this.idleTime * (2.6 + horizontalSpeed * 0.8)) * (0.04 + this.moveBlend * 0.08);

    // --- Contact shadow subtle shrink & fade while hopping ---
    const shadowScale = 1 - this.airBlend * 0.26;
    this.shadowDisc.scale.set(shadowScale, 1, shadowScale);
    this.shadowMaterial.opacity = 0.28 * (1 - this.airBlend * 0.45);
  }

  public setVisible(visible: boolean): void {
    this.group.visible = visible;
  }

  public dispose(): void {
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();

    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        geometries.add(obj.geometry);
        if (Array.isArray(obj.material)) {
          for (const mat of obj.material) {
            materials.add(mat);
          }
        } else {
          materials.add(obj.material);
        }
      }
    });

    for (const geo of geometries) {
      geo.dispose();
    }
    for (const mat of materials) {
      mat.dispose();
    }
  }
}

function makeToonishMaterial(color: number, roughness: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness: 0.04,
  });
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpAngle(current: number, target: number, t: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) {
    diff += Math.PI * 2;
  }
  return current + diff * t;
}
