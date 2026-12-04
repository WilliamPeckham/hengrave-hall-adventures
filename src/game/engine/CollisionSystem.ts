import { WORLD_BOUNDS } from '../config';
import type { AABBCollider, CircleCollider, WaterZone } from '../types';

export interface CollisionResult {
  x: number;
  z: number;
  collided: boolean;
}

const SOLVER_PASSES = 3;
const EPSILON = 1e-6;
const PUSH_EPSILON = 1e-4;

/**
 * 2D sliding collision solver supporting world bounds, AABBs, circles, and
 * elliptical water zones with walkable bridge/jetty/island overrides.
 */
export class CollisionSystem {
  private readonly aabbs: AABBCollider[];
  private readonly circles: CircleCollider[];
  private readonly waterZones: WaterZone[];

  constructor(
    aabbs: AABBCollider[],
    circles: CircleCollider[],
    waterZones: WaterZone[],
  ) {
    this.aabbs = aabbs;
    this.circles = circles;
    this.waterZones = waterZones;
  }

  /**
   * 2D slab-method raycast from (fromX, fromZ) to (toX, toZ) against solid AABB walls.
   * Returns minimum hit fraction t in [0, 1] (1 = unobstructed).
   */
  public raycastWalls(
    fromX: number,
    fromZ: number,
    toX: number,
    toZ: number,
    pad = 0.42,
  ): number {
    const dx = toX - fromX;
    const dz = toZ - fromZ;
    let bestT = 1;

    for (let i = 0; i < this.aabbs.length; i++) {
      const b = this.aabbs[i];
      // Ignore very low curbs/hedges/rails that shouldn't yank the elevated 3rd-person camera
      if (
        b.id &&
        (b.id.startsWith('parterre-') ||
          b.id.startsWith('footbridge-rail-') ||
          b.id.startsWith('bench-') ||
          b.id.startsWith('churchyard-') ||
          b.id.startsWith('terrace-bal-'))
      ) {
        continue;
      }

      const minX = b.minX - pad;
      const maxX = b.maxX + pad;
      const minZ = b.minZ - pad;
      const maxZ = b.maxZ + pad;

      let tMin = 0;
      let tMax = bestT;

      if (Math.abs(dx) < EPSILON) {
        if (fromX < minX || fromX > maxX) continue;
      } else {
        const inv = 1 / dx;
        let t1 = (minX - fromX) * inv;
        let t2 = (maxX - fromX) * inv;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
        }
        tMin = Math.max(tMin, t1);
        tMax = Math.min(tMax, t2);
        if (tMin > tMax) continue;
      }

      if (Math.abs(dz) < EPSILON) {
        if (fromZ < minZ || fromZ > maxZ) continue;
      } else {
        const inv = 1 / dz;
        let t1 = (minZ - fromZ) * inv;
        let t2 = (maxZ - fromZ) * inv;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
        }
        tMin = Math.max(tMin, t1);
        tMax = Math.min(tMax, t2);
        if (tMin > tMax) continue;
      }

      if (tMin >= 0 && tMin < bestT) {
        bestT = tMin;
      }
    }

    return bestT;
  }

  public resolvePosition(
    x: number,
    z: number,
    radius: number,
    prevX?: number,
    prevZ?: number,
  ): CollisionResult {
    let rx = x;
    let rz = z;
    let collided = false;

    const hasPrev = prevX !== undefined && prevZ !== undefined;

    for (let pass = 0; pass < SOLVER_PASSES; pass++) {
      // 1. Clamp within world bounds
      const minX = WORLD_BOUNDS.minX + radius;
      const maxX = WORLD_BOUNDS.maxX - radius;
      const minZ = WORLD_BOUNDS.minZ + radius;
      const maxZ = WORLD_BOUNDS.maxZ - radius;

      if (rx < minX) {
        rx = minX;
        collided = true;
      } else if (rx > maxX) {
        rx = maxX;
        collided = true;
      }

      if (rz < minZ) {
        rz = minZ;
        collided = true;
      } else if (rz > maxZ) {
        rz = maxZ;
        collided = true;
      }

      // 2. Circle-vs-AABB resolution
      for (let i = 0; i < this.aabbs.length; i++) {
        const box = this.aabbs[i];
        const closestX = clamp(rx, box.minX, box.maxX);
        const closestZ = clamp(rz, box.minZ, box.maxZ);
        const dx = rx - closestX;
        const dz = rz - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq >= radius * radius) {
          continue;
        }

        if (distSq > EPSILON) {
          const dist = Math.sqrt(distSq);
          const overlap = radius - dist;
          rx += (dx / dist) * overlap;
          rz += (dz / dist) * overlap;
          collided = true;
        } else {
          // Center is inside or directly on the box boundary: push out along shallowest axis
          const dLeft = rx - box.minX;
          const dRight = box.maxX - rx;
          const dTop = rz - box.minZ;
          const dBottom = box.maxZ - rz;

          const minPen = Math.min(dLeft, dRight, dTop, dBottom);
          if (minPen === dLeft) {
            rx = box.minX - radius;
          } else if (minPen === dRight) {
            rx = box.maxX + radius;
          } else if (minPen === dTop) {
            rz = box.minZ - radius;
          } else {
            rz = box.maxZ + radius;
          }
          collided = true;
        }
      }

      // 3. Circle-vs-Circle resolution
      for (let i = 0; i < this.circles.length; i++) {
        const circle = this.circles[i];
        const dx = rx - circle.x;
        const dz = rz - circle.z;
        const minDist = radius + circle.radius;
        const distSq = dx * dx + dz * dz;

        if (distSq >= minDist * minDist) {
          continue;
        }

        if (distSq > EPSILON) {
          const dist = Math.sqrt(distSq);
          const overlap = minDist - dist;
          rx += (dx / dist) * overlap;
          rz += (dz / dist) * overlap;
        } else if (hasPrev) {
          const pdx = prevX - circle.x;
          const pdz = prevZ - circle.z;
          const pDist = Math.hypot(pdx, pdz);
          if (pDist > EPSILON) {
            rx = circle.x + (pdx / pDist) * minDist;
            rz = circle.z + (pdz / pDist) * minDist;
          } else {
            rz = circle.z + minDist;
          }
        } else {
          rz = circle.z + minDist;
        }
        collided = true;
      }

      // 4. WaterZone resolution (respecting walkable jetties, bridges, and islands)
      for (let i = 0; i < this.waterZones.length; i++) {
        const zone = this.waterZones[i];
        const waterHit = this.resolveWaterZone(
          rx,
          rz,
          radius,
          zone,
          hasPrev ? prevX : undefined,
          hasPrev ? prevZ : undefined,
        );
        if (waterHit.collided) {
          rx = waterHit.x;
          rz = waterHit.z;
          collided = true;
        }
      }
    }

    return { x: rx, z: rz, collided };
  }

  private resolveWaterZone(
    x: number,
    z: number,
    radius: number,
    zone: WaterZone,
    prevX?: number,
    prevZ?: number,
  ): CollisionResult {
    const shorePad = radius * 0.55;
    const rxEff = zone.rx + shorePad;
    const rzEff = zone.rz + shorePad;

    // Outside the water ellipse -> dry land
    if (!isInsideEllipse(x, z, zone.cx, zone.cz, rxEff, rzEff)) {
      return { x, z, collided: false };
    }

    // Subtle visual inset so the player's feet stay cleanly inside bridge/jetty/island edges
    const walkableMargin = Math.min(radius * 0.42, 0.24);

    // Check walkable boxes (jetties, bridges) and circles (islands)
    if (isOnAnyWalkable(x, z, zone, walkableMargin)) {
      return { x, z, collided: false };
    }

    // The player is inside the water ellipse and off all walkable surfaces.
    // Determine whether the previous position was on a walkable surface over water
    // or strictly on the outer dry shore.
    const hasPrev = prevX !== undefined && prevZ !== undefined;
    const prevWasOnShoreOnly =
      hasPrev &&
      !isInsideEllipse(prevX, prevZ, zone.cx, zone.cz, rxEff, rzEff) &&
      !isOnAnyWalkable(prevX, prevZ, zone, 0);

    // Candidate 1: push outward orthogonally to the outer lake shore
    const shorePoint = projectToEllipseBoundary(x, z, zone.cx, zone.cz, rxEff, rzEff);
    let bestX = shorePoint.x;
    let bestZ = shorePoint.z;
    let bestDistSq = distSq2D(x, z, bestX, bestZ);

    // If the player was walking strictly on the dry outer shore (not on a jetty/bridge),
    // always push back to the shore so they don't pop sideways onto a jetty railing.
    if (prevWasOnShoreOnly) {
      return { x: bestX, z: bestZ, collided: true };
    }

    // Candidate 2: clamp back onto the nearest walkable box (jetty / footbridge guardrails)
    for (let i = 0; i < zone.walkableBoxes.length; i++) {
      const box = zone.walkableBoxes[i];
      const insetX = Math.min(walkableMargin, (box.maxX - box.minX) * 0.25);
      const insetZ = Math.min(walkableMargin, (box.maxZ - box.minZ) * 0.25);
      const cx = clamp(x, box.minX + insetX, box.maxX - insetX);
      const cz = clamp(z, box.minZ + insetZ, box.maxZ - insetZ);
      const dSq = distSq2D(x, z, cx, cz);

      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestX = cx;
        bestZ = cz;
      }
    }

    // Candidate 3: clamp back onto the nearest walkable circle (Willow Island shore)
    for (let i = 0; i < zone.walkableCircles.length; i++) {
      const circle = zone.walkableCircles[i];
      const effR = Math.max(0.1, circle.radius - walkableMargin);
      const dx = x - circle.x;
      const dz = z - circle.z;
      const dist = Math.hypot(dx, dz);

      let cx: number;
      let cz: number;
      if (dist > EPSILON) {
        cx = circle.x + (dx / dist) * effR;
        cz = circle.z + (dz / dist) * effR;
      } else {
        cx = circle.x;
        cz = circle.z;
      }

      const dSq = distSq2D(x, z, cx, cz);
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestX = cx;
        bestZ = cz;
      }
    }

    return { x: bestX, z: bestZ, collided: true };
  }
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function distSq2D(ax: number, az: number, bx: number, bz: number): number {
  const dx = ax - bx;
  const dz = az - bz;
  return dx * dx + dz * dz;
}

function isInsideEllipse(
  x: number,
  z: number,
  cx: number,
  cz: number,
  rx: number,
  rz: number,
): boolean {
  const u = (x - cx) / rx;
  const v = (z - cz) / rz;
  return u * u + v * v < 1;
}

function isOnAnyWalkable(
  x: number,
  z: number,
  zone: WaterZone,
  margin: number,
): boolean {
  for (let i = 0; i < zone.walkableBoxes.length; i++) {
    const box = zone.walkableBoxes[i];
    const insetX = Math.min(margin, (box.maxX - box.minX) * 0.25);
    const insetZ = Math.min(margin, (box.maxZ - box.minZ) * 0.25);
    if (
      x >= box.minX + insetX &&
      x <= box.maxX - insetX &&
      z >= box.minZ + insetZ &&
      z <= box.maxZ - insetZ
    ) {
      return true;
    }
  }

  for (let i = 0; i < zone.walkableCircles.length; i++) {
    const circle = zone.walkableCircles[i];
    const effR = Math.max(0.1, circle.radius - margin);
    const dx = x - circle.x;
    const dz = z - circle.z;
    if (dx * dx + dz * dz <= effR * effR) {
      return true;
    }
  }

  return false;
}

/**
 * Projects an interior point outward along the ellipse gradient direction to the
 * exact boundary of the ellipse, giving smooth shoreline sliding.
 */
function projectToEllipseBoundary(
  x: number,
  z: number,
  cx: number,
  cz: number,
  rx: number,
  rz: number,
): { x: number; z: number } {
  const u = (x - cx) / rx;
  const v = (z - cz) / rz;
  const lenSq = u * u + v * v;

  if (lenSq < EPSILON) {
    return { x: cx, z: cz - rz - PUSH_EPSILON };
  }

  // Outward normal direction in world space
  const gx = u / rx;
  const gz = v / rz;

  // Same ray in normalized ellipse coordinates
  const du = gx / rx;
  const dv = gz / rz;

  const a = du * du + dv * dv;
  const b = 2 * (u * du + v * dv);
  const c = lenSq - 1;
  const disc = Math.max(0, b * b - 4 * a * c);
  const t = (-b + Math.sqrt(disc)) / (2 * a);

  const gLen = Math.hypot(gx, gz);
  const epsScale = gLen > EPSILON ? PUSH_EPSILON / gLen : 0;
  const totalT = t + epsScale;

  return {
    x: x + totalT * gx,
    z: z + totalT * gz,
  };
}
