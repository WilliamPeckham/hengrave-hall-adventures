import * as THREE from 'three';
import { ESTATE_LAYOUT, WORLD_BOUNDS } from '../config';
import type { AABBCollider, CircleCollider, WaterZone } from '../types';
import type { WorldMaterials } from './materials';

export interface GroundsBuildResult {
  group: THREE.Group;
  aabbs: AABBCollider[];
  circles: CircleCollider[];
  waterZones: WaterZone[];
  waterMesh: THREE.Mesh;
  swans: THREE.Group[];
  treesToSway: THREE.Object3D[];
  getGroundHeight: (x: number, z: number) => number;
}

function seededRand(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Helper to lay a flat gravel path strip between two world points */
function addGravelSegment(
  parent: THREE.Group,
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  width: number,
  mats: WorldMaterials,
  y = 0.018,
): void {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dz);
  if (len < 0.1) return;

  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, len + width * 0.45), mats.gravel);
  mesh.rotation.order = 'YXZ';
  mesh.rotation.x = -Math.PI / 2;
  mesh.rotation.y = Math.atan2(dx, dz);
  mesh.position.set((x1 + x2) * 0.5, y, (z1 + z2) * 0.5);
  mesh.receiveShadow = true;
  parent.add(mesh);
}

/** Builds a stylised miniature-world English oak / beech / birch tree */
function buildParkTree(
  variant: 'oak' | 'beech' | 'birch' | 'lime' | 'orchard',
  scale: number,
  mats: WorldMaterials,
  rand: () => number,
): { tree: THREE.Group; canopy: THREE.Group } {
  const tree = new THREE.Group();

  const trunkMat = variant === 'birch' ? mats.birchBark : mats.bark;
  const trunkH = variant === 'orchard' ? 2.1 : variant === 'lime' ? 2.5 : 3.2;
  const trunkRTop = variant === 'birch' ? 0.14 : variant === 'orchard' ? 0.18 : 0.28;
  const trunkRBot = trunkRTop * 1.45;

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(trunkRTop, trunkRBot, trunkH, 7),
    trunkMat,
  );
  trunk.position.y = trunkH * 0.5;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  tree.add(trunk);

  const canopy = new THREE.Group();
  canopy.position.y = trunkH;

  const foliageChoices = [mats.oakCanopy1, mats.oakCanopy2, mats.oakCanopy3];
  const baseMat =
    variant === 'lime'
      ? mats.oakCanopy2
      : variant === 'birch'
        ? mats.willowCanopy
        : foliageChoices[Math.floor(rand() * foliageChoices.length)];

  if (variant === 'lime') {
    // Tidy rounded pleached/estate avenue lime crown
    const main = new THREE.Mesh(new THREE.DodecahedronGeometry(1.75, 1), baseMat);
    main.position.y = 1.4;
    main.scale.set(1, 1.18, 1);
    main.castShadow = true;
    main.receiveShadow = true;
    canopy.add(main);

    const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15, 1), mats.oakCanopy1);
    puff.position.set(0.55, 1.95, 0.3);
    puff.castShadow = true;
    canopy.add(puff);
  } else if (variant === 'orchard') {
    // Blooming orchard tree with green foliage + cream/pink blossom puffs
    const core = new THREE.Mesh(new THREE.DodecahedronGeometry(1.55, 1), mats.oakCanopy2);
    core.position.y = 1.1;
    core.castShadow = true;
    core.receiveShadow = true;
    canopy.add(core);

    const blossomMat = rand() > 0.45 ? mats.blossomCream : mats.blossomPink;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + rand() * 0.6;
      const b = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 1), blossomMat);
      b.position.set(Math.cos(a) * 1.05, 1.15 + (rand() - 0.3) * 0.55, Math.sin(a) * 1.05);
      b.castShadow = true;
      canopy.add(b);
    }
  } else {
    // Multi-lobed charming English parkland oak/beech/birch crown
    const lobeCount = variant === 'birch' ? 3 : 5;
    const coreR = variant === 'birch' ? 1.55 : 2.15;
    const core = new THREE.Mesh(new THREE.DodecahedronGeometry(coreR, 1), baseMat);
    core.position.y = 1.65;
    core.scale.set(1.08, 0.92, 1.05);
    core.castShadow = true;
    core.receiveShadow = true;
    canopy.add(core);

    for (let i = 0; i < lobeCount; i++) {
      const a = (i / lobeCount) * Math.PI * 2 + rand() * 0.5;
      const r = coreR * (0.58 + rand() * 0.16);
      const lobeMat = foliageChoices[Math.floor(rand() * foliageChoices.length)];
      const lobe = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), lobeMat);
      lobe.position.set(
        Math.cos(a) * (coreR * 0.65),
        1.25 + rand() * 1.05,
        Math.sin(a) * (coreR * 0.65),
      );
      lobe.castShadow = true;
      lobe.receiveShadow = true;
      canopy.add(lobe);
    }
  }

  tree.add(canopy);
  tree.scale.setScalar(scale);
  return { tree, canopy };
}

/** Builds a tall slender Italian cypress tree */
function buildCypress(height: number, mats: WorldMaterials): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.9, 6), mats.bark);
  trunk.position.y = 0.45;
  g.add(trunk);

  const lower = new THREE.Mesh(
    new THREE.ConeGeometry(0.88, height * 0.58, 8),
    mats.cypress,
  );
  lower.position.y = height * 0.34;
  lower.castShadow = true;
  lower.receiveShadow = true;
  g.add(lower);

  const upper = new THREE.Mesh(
    new THREE.ConeGeometry(0.66, height * 0.56, 8),
    mats.cypress,
  );
  upper.position.y = height * 0.68;
  upper.castShadow = true;
  g.add(upper);

  return g;
}

/** Builds a charming wooden garden bench */
function buildGardenBench(mats: WorldMaterials): THREE.Group {
  const g = new THREE.Group();

  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.1, 0.58), mats.oakWoodLight);
  seat.position.y = 0.48;
  seat.castShadow = true;
  seat.receiveShadow = true;
  g.add(seat);

  const back = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.42, 0.08), mats.oakWoodLight);
  back.position.set(0, 0.78, -0.25);
  back.rotation.x = -0.14;
  back.castShadow = true;
  g.add(back);

  for (const lx of [-0.88, 0.88]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.48, 0.52), mats.darkIron);
    leg.position.set(lx, 0.24, 0);
    leg.castShadow = true;
    g.add(leg);
  }
  return g;
}

/** Builds a warm stone-and-iron garden lantern bollard */
function buildLanternBollard(mats: WorldMaterials): THREE.Group {
  const g = new THREE.Group();

  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 1.35, 8), mats.limestoneShadow);
  post.position.y = 0.675;
  post.castShadow = true;
  g.add(post);

  const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.13, 0.32, 6), mats.lanternGlow);
  glow.position.y = 1.5;
  g.add(glow);

  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.2, 6), mats.darkIron);
  cap.position.y = 1.75;
  g.add(cap);

  return g;
}

/** Populates a rectangular flower bed with vibrant roses, lavender & marigolds */
function populateFlowerCluster(
  parent: THREE.Group,
  cx: number,
  cz: number,
  w: number,
  d: number,
  count: number,
  mats: WorldMaterials,
  rand: () => number,
  baseY = 0.2,
): void {
  const flowerMats = [mats.rosePink, mats.roseCream, mats.lavender, mats.marigold];
  const bushGeo = new THREE.DodecahedronGeometry(0.38, 0);
  const bloomGeo = new THREE.SphereGeometry(0.15, 6, 5);

  for (let i = 0; i < count; i++) {
    const fx = cx + (rand() - 0.5) * w;
    const fz = cz + (rand() - 0.5) * d;
    const bush = new THREE.Mesh(bushGeo, mats.hedge);
    bush.position.set(fx, baseY, fz);
    bush.scale.set(1 + rand() * 0.4, 0.65 + rand() * 0.35, 1 + rand() * 0.4);
    bush.castShadow = true;
    parent.add(bush);

    const fMat = flowerMats[Math.floor(rand() * flowerMats.length)];
    for (let b = 0; b < 3; b++) {
      const bloom = new THREE.Mesh(bloomGeo, fMat);
      bloom.position.set(
        fx + (rand() - 0.5) * 0.38,
        baseY + 0.22 + rand() * 0.16,
        fz + (rand() - 0.5) * 0.38,
      );
      parent.add(bloom);
    }
  }
}

/** Builds a charming stylised white swan floating on the lake */
function buildSwan(mats: WorldMaterials): THREE.Group {
  const swan = new THREE.Group();

  // Plump oval body
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), mats.swanWhite);
  body.scale.set(0.85, 0.62, 1.38);
  body.position.y = 0.16;
  body.castShadow = true;
  swan.add(body);

  // Folded wings
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 6), mats.swanWhite);
    wing.scale.set(0.45, 0.65, 1.32);
    wing.position.set(side * 0.28, 0.26, -0.05);
    wing.rotation.z = side * -0.22;
    swan.add(wing);
  }

  // Tail plume
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.48, 6), mats.swanWhite);
  tail.position.set(0, 0.32, -0.64);
  tail.rotation.x = -1.0;
  swan.add(tail);

  // Curved neck segments
  const neck1 = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.12, 0.48, 7), mats.swanWhite);
  neck1.position.set(0, 0.46, 0.46);
  neck1.rotation.x = 0.25;
  swan.add(neck1);

  const neck2 = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.42, 7), mats.swanWhite);
  neck2.position.set(0, 0.8, 0.56);
  neck2.rotation.x = -0.18;
  swan.add(neck2);

  // Head & orange beak
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), mats.swanWhite);
  head.position.set(0, 0.98, 0.6);
  swan.add(head);

  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.22, 6), mats.swanBeak);
  beak.rotation.x = Math.PI / 2 + 0.15;
  beak.position.set(0, 0.95, 0.76);
  swan.add(beak);

  return swan;
}

/** Builds a wooden rose-covered pergola arbour straddling a north-south path */
function buildRosePergola(mats: WorldMaterials, rand: () => number): THREE.Group {
  const g = new THREE.Group();

  // Four upright oak posts at X = ±2.55, Z = ±0.8
  for (const px of [-2.55, 2.55]) {
    for (const pz of [-0.85, 0.85]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.15, 0.18), mats.oakWood);
      post.position.set(px, 1.575, pz);
      post.castShadow = true;
      g.add(post);
    }
    // Side tie beam
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 2.2), mats.oakWood);
    tie.position.set(px, 3.12, 0);
    tie.castShadow = true;
    g.add(tie);
  }

  // Overhead cross rafters
  for (const rz of [-0.85, 0, 0.85]) {
    const rafter = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.16, 0.16), mats.oakWood);
    rafter.position.set(0, 3.24, rz);
    rafter.castShadow = true;
    g.add(rafter);
  }

  // Climbing greenery & rose blossoms draped across the top & side posts
  for (let i = 0; i < 10; i++) {
    const x = -2.4 + (i / 9) * 4.8;
    const z = (rand() - 0.5) * 1.4;
    const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), mats.hedge);
    leaf.position.set(x, 3.36 + (rand() - 0.5) * 0.18, z);
    leaf.castShadow = true;
    g.add(leaf);

    const rose = new THREE.Mesh(
      new THREE.SphereGeometry(0.15, 6, 5),
      i % 2 === 0 ? mats.rosePink : mats.roseCream,
    );
    rose.position.set(x + (rand() - 0.5) * 0.25, 3.55, z + (rand() - 0.5) * 0.25);
    g.add(rose);
  }

  return g;
}

/** Builds the Church of St John Lateran (iconic Suffolk round flint tower + nave + chancel) */
function buildChurchOfStJohnLateran(
  parent: THREE.Group,
  aabbs: AABBCollider[],
  circles: CircleCollider[],
  mats: WorldMaterials,
  rand: () => number,
): void {
  const { towerX, towerZ, towerRadius, naveMinX, naveMaxX, naveMinZ, naveMaxZ } =
    ESTATE_LAYOUT.church;

  const church = new THREE.Group();
  church.name = 'StJohnLateranChurch';

  // 1. Iconic Saxon Round Flint Tower
  const towerH = 14.8;
  const towerPlinth = new THREE.Mesh(
    new THREE.CylinderGeometry(3.38, 3.5, 0.85, 20),
    mats.limestoneShadow,
  );
  towerPlinth.position.set(towerX, 0.425, towerZ);
  towerPlinth.castShadow = true;
  towerPlinth.receiveShadow = true;
  church.add(towerPlinth);

  const towerShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(3.15, 3.25, towerH, 20),
    mats.flintStone,
  );
  towerShaft.position.set(towerX, towerH * 0.5, towerZ);
  towerShaft.castShadow = true;
  towerShaft.receiveShadow = true;
  church.add(towerShaft);

  // Limestone string courses & crenellated crown on round tower
  for (const bandY of [6.5, 11.4, towerH - 0.15]) {
    const ring = new THREE.Mesh(
      new THREE.CylinderGeometry(3.32, 3.3, 0.28, 20),
      mats.limestoneTrim,
    );
    ring.position.set(towerX, bandY, towerZ);
    church.add(ring);
  }

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.72, 0.38), mats.limestoneTrim);
    m.position.set(
      towerX + Math.cos(a) * 3.05,
      towerH + 0.36,
      towerZ + Math.sin(a) * 3.05,
    );
    m.rotation.y = -a + Math.PI / 2;
    m.castShadow = true;
    church.add(m);
  }

  // Conical lead cap + small gold cross finial
  const cap = new THREE.Mesh(new THREE.ConeGeometry(2.75, 2.4, 16), mats.cupolaLead);
  cap.position.set(towerX, towerH + 1.2, towerZ);
  cap.castShadow = true;
  church.add(cap);

  const crossStem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.4, 6), mats.goldFinial);
  crossStem.position.set(towerX, towerH + 2.9, towerZ);
  church.add(crossStem);

  const crossBar = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.1, 0.1), mats.goldFinial);
  crossBar.position.set(towerX, towerH + 3.15, towerZ);
  church.add(crossBar);

  // Narrow Gothic lancet slits & upper belfry openings around round tower
  for (const wy of [4.2, 8.8, 12.6]) {
    const nSlits = wy > 11 ? 6 : 4;
    for (let i = 0; i < nSlits; i++) {
      const a = (i / nSlits) * Math.PI * 2 + 0.3;
      const slit = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, wy > 11 ? 1.4 : 1.15, 0.22),
        wy > 11 ? mats.darkIron : mats.stainedGlassWarm,
      );
      slit.position.set(towerX + Math.cos(a) * 3.16, wy, towerZ + Math.sin(a) * 3.16);
      slit.rotation.y = -a + Math.PI / 2;
      church.add(slit);
    }
  }

  circles.push({ id: 'church-round-tower', x: towerX, z: towerZ, radius: towerRadius });

  // 2. Flint Nave & Chancel with steeply pitched terracotta-tiled roof
  const naveW = naveMaxX - naveMinX;
  const naveD = naveMaxZ - naveMinZ;
  const naveCX = (naveMinX + naveMaxX) * 0.5;
  const naveCZ = (naveMinZ + naveMaxZ) * 0.5;
  const wallH = 6.2;

  const naveBody = new THREE.Mesh(new THREE.BoxGeometry(naveW, wallH, naveD), mats.flintStone);
  naveBody.position.set(naveCX, wallH * 0.5, naveCZ);
  naveBody.castShadow = true;
  naveBody.receiveShadow = true;
  church.add(naveBody);

  // Limestone quoins & stepped buttresses along north & south walls
  for (const bx of [38.2, 42.8, 47.4]) {
    for (const bz of [naveMinZ - 0.15, naveMaxZ + 0.15]) {
      const buttress = new THREE.Mesh(
        new THREE.BoxGeometry(0.62, wallH - 0.5, 0.55),
        mats.limestoneTrim,
      );
      buttress.position.set(bx, (wallH - 0.5) * 0.5, bz);
      buttress.castShadow = true;
      church.add(buttress);
    }
  }

  // Steep pitched gable roof using ExtrudeGeometry for a crisp triangular church gable
  const gableShape = new THREE.Shape();
  const halfD = naveD * 0.5 + 0.35;
  const roofPeak = 4.2;
  gableShape.moveTo(-halfD, 0);
  gableShape.lineTo(halfD, 0);
  gableShape.lineTo(0, roofPeak);
  gableShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(gableShape, {
    depth: naveW + 0.4,
    bevelEnabled: false,
  });
  // Orient extrusion along X axis
  roofGeo.rotateY(Math.PI / 2);
  const roof = new THREE.Mesh(roofGeo, mats.roofTerracotta);
  roof.position.set(naveMinX - 0.2, wallH - 0.05, naveCZ);
  roof.castShadow = true;
  roof.receiveShadow = true;
  church.add(roof);

  // East Chancel Gable limestone coping & finial cross
  const eastCross = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.1, 0.14), mats.limestoneTrim);
  eastCross.position.set(naveMaxX + 0.05, wallH + roofPeak + 0.45, naveCZ);
  church.add(eastCross);
  const eastCrossArm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.65), mats.limestoneTrim);
  eastCrossArm.position.set(naveMaxX + 0.05, wallH + roofPeak + 0.65, naveCZ);
  church.add(eastCrossArm);

  // Gothic pointed stained-glass windows on south, north & grand east wall
  const addGothicWindow = (
    wx: number,
    wy: number,
    wz: number,
    rotY: number,
    w: number,
    h: number,
    mat: THREE.Material,
  ) => {
    const wg = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.28, h + 0.32, 0.2), mats.limestoneTrim);
    wg.add(frame);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), mat);
    pane.position.z = 0.09;
    wg.add(pane);
    const archCap = new THREE.Mesh(new THREE.ConeGeometry(w * 0.62, 0.72, 4), mats.limestoneTrim);
    archCap.position.set(0, h * 0.5 + 0.34, 0.04);
    archCap.rotation.y = Math.PI / 4;
    wg.add(archCap);
    wg.position.set(wx, wy, wz);
    wg.rotation.y = rotY;
    church.add(wg);
  };

  for (const wx of [40.5, 45.1]) {
    addGothicWindow(wx, 3.1, naveMaxZ + 0.06, 0, 1.35, 2.4, mats.stainedGlassWarm);
    addGothicWindow(wx, 3.1, naveMinZ - 0.06, Math.PI, 1.35, 2.4, mats.stainedGlassCobalt);
  }
  // Grand East Chancel window overlooking the eastern garden alcove
  addGothicWindow(naveMaxX + 0.06, 3.3, naveCZ, Math.PI / 2, 2.4, 3.1, mats.stainedGlassWarm);

  // Charming South Church Porch at X = 40.5, Z = 0.2..2.0
  const porch = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.0, 1.75), mats.flintStone);
  porch.position.set(40.5, 1.5, naveMaxZ + 0.85);
  porch.castShadow = true;
  porch.receiveShadow = true;
  church.add(porch);

  const porchRoof = new THREE.Mesh(new THREE.ConeGeometry(2.05, 1.35, 4), mats.roofTerracotta);
  porchRoof.rotation.y = Math.PI / 4;
  porchRoof.position.set(40.5, 3.65, naveMaxZ + 0.85);
  porchRoof.castShadow = true;
  church.add(porchRoof);

  const porchDoor = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.1, 0.16), mats.oakWood);
  porchDoor.position.set(40.5, 1.05, naveMaxZ + 1.72);
  church.add(porchDoor);

  aabbs.push({ id: 'church-nave', minX: naveMinX, maxX: naveMaxX, minZ: naveMinZ, maxZ: naveMaxZ });
  aabbs.push({ id: 'church-porch', minX: 39.1, maxX: 41.9, minZ: naveMaxZ, maxZ: naveMaxZ + 1.8 });

  // 3. Flint Churchyard Boundary Wall with wide open West Lychgate (27.5, 4) and South garden opening
  const addLowFlintWall = (id: string, x1: number, z1: number, x2: number, z2: number) => {
    const cx = (x1 + x2) * 0.5;
    const cz = (z1 + z2) * 0.5;
    const dx = x2 - x1;
    const dz = z2 - z1;
    const totalLen = Math.hypot(dx, dz);
    const sx = Math.max(0.55, Math.abs(dx));
    const sz = Math.max(0.55, Math.abs(dz));
    const horizontal = Math.abs(dx) >= Math.abs(dz);
    const segCount = Math.max(1, Math.round(totalLen / 3.8));
    const segLen = totalLen / segCount;

    for (let i = 0; i < segCount; i++) {
      const t = (i + 0.5) / segCount;
      const px = x1 + dx * t;
      const pz = z1 + dz * t;
      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(horizontal ? segLen : 0.55, 1.25, horizontal ? 0.55 : segLen),
        mats.flintStone,
      );
      wall.position.set(px, 0.625, pz);
      wall.castShadow = true;
      wall.receiveShadow = true;
      church.add(wall);
    }

    // Subtle limestone end/buttress piers along the wall
    for (let i = 0; i <= segCount; i++) {
      const t = i / segCount;
      const pier = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 1.38, 0.68),
        mats.limestoneShadow,
      );
      pier.position.set(x1 + dx * t, 0.69, z1 + dz * t);
      pier.castShadow = true;
      church.add(pier);
    }

    const coping = new THREE.Mesh(
      new THREE.BoxGeometry(sx + 0.14, 0.16, sz + 0.14),
      mats.limestoneTrim,
    );
    coping.position.set(cx, 1.32, cz);
    church.add(coping);

    aabbs.push({
      id,
      minX: cx - sx * 0.5,
      maxX: cx + sx * 0.5,
      minZ: cz - sz * 0.5,
      maxZ: cz + sz * 0.5,
    });
  };

  // West wall split for wide Lychgate opening Z in [1.5, 6.5]
  addLowFlintWall('churchyard-w1', 27.5, -13.0, 27.5, 1.5);
  addLowFlintWall('churchyard-w2', 27.5, 6.5, 27.5, 9.5);
  // North wall
  addLowFlintWall('churchyard-n', 27.5, -13.0, 57.5, -13.0);
  // East wall (plenty of clearance around (53.5, -4.5)!)
  addLowFlintWall('churchyard-e', 57.5, -13.0, 57.5, 9.5);
  // South wall split for a south exit toward the lake & bridge X in [43, 47.5]
  addLowFlintWall('churchyard-s1', 27.5, 9.5, 43.0, 9.5);
  addLowFlintWall('churchyard-s2', 47.5, 9.5, 57.5, 9.5);

  // Charming Timber Lychgate crowning the West entrance at (27.5, 4.0)
  const lych = new THREE.Group();
  lych.position.set(27.5, 0, 4.0);
  for (const lz of [-2.15, 2.15]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.1, 0.24), mats.oakWood);
    post.position.set(0, 1.55, lz);
    post.castShadow = true;
    lych.add(post);
  }
  const lychBeam = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.26, 4.7), mats.oakWood);
  lychBeam.position.y = 3.1;
  lych.add(lychBeam);

  const lychRoof = new THREE.Mesh(new THREE.ConeGeometry(3.2, 1.4, 4), mats.roofTerracotta);
  lychRoof.rotation.y = Math.PI / 4;
  lychRoof.scale.set(0.55, 1, 1.15);
  lychRoof.position.y = 3.85;
  lychRoof.castShadow = true;
  lych.add(lychRoof);
  church.add(lych);

  // A few picturesque weathered headstones tucked away from paths and (53.5, -4.5)
  const stoneSpots = [
    { x: 31.2, z: -10.5 },
    { x: 33.8, z: -10.9 },
    { x: 36.2, z: -10.6 },
    { x: 49.5, z: 6.2 },
    { x: 52.5, z: 6.0 },
  ];
  for (const st of stoneSpots) {
    const hs = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.05, 0.16), mats.limestoneShadow);
    hs.position.set(st.x, 0.5, st.z);
    hs.rotation.z = (rand() - 0.5) * 0.12;
    hs.rotation.y = (rand() - 0.5) * 0.18;
    hs.castShadow = true;
    church.add(hs);
  }

  parent.add(church);
}

/** Builds the West Terrace, Formal Parterre Gardens, Sundial, Cypresses & Open Circular Gazebo */
function buildWestFormalGardens(
  parent: THREE.Group,
  aabbs: AABBCollider[],
  circles: CircleCollider[],
  mats: WorldMaterials,
  rand: () => number,
): void {
  const { terraceMinX, terraceMaxX, terraceMinZ, terraceMaxZ, centerX, centerZ, gazeboX, gazeboZ } =
    ESTATE_LAYOUT.westGarden;

  const wg = new THREE.Group();
  wg.name = 'WestFormalGardens';

  // 1. Raised Stone West Terrace (height 0.50m)
  const tW = terraceMaxX - terraceMinX;
  const tD = terraceMaxZ - terraceMinZ;
  const tCX = (terraceMinX + terraceMaxX) * 0.5;
  const tCZ = (terraceMinZ + terraceMaxZ) * 0.5;

  const terrace = new THREE.Mesh(new THREE.BoxGeometry(tW, 0.5, tD), mats.limestone);
  terrace.position.set(tCX, 0.25, tCZ);
  terrace.castShadow = true;
  terrace.receiveShadow = true;
  wg.add(terrace);

  // Terrace stone coping edge & ornamental balustrades leaving wide central steps Z in [-3.2, 3.2]
  const addBalustrade = (id: string, x1: number, z1: number, x2: number, z2: number) => {
    const cx = (x1 + x2) * 0.5;
    const cz = (z1 + z2) * 0.5;
    const len = Math.hypot(x2 - x1, z2 - z1);
    const angle = Math.atan2(x2 - x1, z2 - z1);

    const railTop = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, len), mats.limestoneTrim);
    railTop.position.set(cx, 1.18, cz);
    railTop.rotation.y = angle;
    railTop.castShadow = true;
    wg.add(railTop);

    const railBot = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, len), mats.limestoneTrim);
    railBot.position.set(cx, 0.58, cz);
    railBot.rotation.y = angle;
    wg.add(railBot);

    const balusters = Math.max(2, Math.floor(len / 0.85));
    for (let i = 0; i <= balusters; i++) {
      const t = i / balusters;
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.55, 6), mats.limestoneTrim);
      b.position.set(x1 + (x2 - x1) * t, 0.88, z1 + (z2 - z1) * t);
      b.castShadow = true;
      wg.add(b);
    }

    const sx = Math.max(0.4, Math.abs(x2 - x1));
    const sz = Math.max(0.4, Math.abs(z2 - z1));
    aabbs.push({
      id,
      minX: cx - sx * 0.5,
      maxX: cx + sx * 0.5,
      minZ: cz - sz * 0.5,
      maxZ: cz + sz * 0.5,
    });
  };

  addBalustrade('terrace-rail-n', terraceMinX, terraceMinZ + 0.18, terraceMaxX, terraceMinZ + 0.18);
  addBalustrade('terrace-rail-s', terraceMinX, terraceMaxZ - 0.18, terraceMaxX, terraceMaxZ - 0.18);
  addBalustrade('terrace-rail-wn', terraceMinX + 0.18, terraceMinZ, terraceMinX + 0.18, -3.2);
  addBalustrade('terrace-rail-ws', terraceMinX + 0.18, 3.2, terraceMinX + 0.18, terraceMaxZ);

  // Broad stepped stone staircase descending smoothly from X = -28.5 (y=0.50) to X = -30.5 (y=0)
  for (let s = 0; s < 4; s++) {
    const stepH = 0.5 * (1 - s / 4);
    const stepX = -28.5 - (s + 0.5) * 0.5;
    const step = new THREE.Mesh(new THREE.BoxGeometry(0.55, stepH, 6.4), mats.limestoneTrim);
    step.position.set(stepX, stepH * 0.5, 0);
    step.receiveShadow = true;
    step.castShadow = true;
    wg.add(step);
  }
  // Low urn piers flanking the terrace steps
  for (const sz of [-3.4, 3.4]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.05, 0.65), mats.limestoneTrim);
    pier.position.set(-28.7, 0.525, sz);
    pier.castShadow = true;
    wg.add(pier);
    const urn = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), mats.limestoneTrim);
    urn.position.set(-28.7, 1.24, sz);
    wg.add(urn);
  }

  // 2. Cruciform Gravel Paths & Perimeter Parterre Walks
  addGravelSegment(wg, -30.0, 0, -62.5, 0, 4.4, mats, 0.018);
  addGravelSegment(wg, centerX, -22.5, centerX, 22.5, 4.4, mats, 0.018);
  // Perimeter formal garden rectangle paths so all 4 parterre beds have gravel walks around them
  addGravelSegment(wg, -31.8, -19.2, -60.2, -19.2, 3.0, mats, 0.017);
  addGravelSegment(wg, -31.8, 19.2, -60.2, 19.2, 3.0, mats, 0.017);
  addGravelSegment(wg, -31.8, -19.2, -31.8, 19.2, 3.0, mats, 0.017);
  addGravelSegment(wg, -60.2, -19.2, -60.2, 19.2, 3.0, mats, 0.017);

  // Central Circular Stone Plaza & Classical Sundial at (-46, 0)
  const plaza = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 0.05, 24), mats.limestoneShadow);
  plaza.position.set(centerX, 0.025, centerZ);
  plaza.receiveShadow = true;
  wg.add(plaza);

  const sundial = new THREE.Group();
  sundial.position.set(centerX, 0, centerZ);
  const sdBase = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.9, 0.25, 10), mats.limestoneTrim);
  sdBase.position.y = 0.125;
  sundial.add(sdBase);
  const sdCol = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 1.15, 10), mats.limestoneTrim);
  sdCol.position.y = 0.8;
  sdCol.castShadow = true;
  sundial.add(sdCol);
  const sdTop = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.42, 0.14, 12), mats.limestoneTrim);
  sdTop.position.y = 1.42;
  sundial.add(sdTop);
  const gnomon = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.44, 3), mats.goldFinial);
  gnomon.position.set(0, 1.66, 0);
  gnomon.rotation.x = 0.35;
  sundial.add(gnomon);
  wg.add(sundial);

  circles.push({ id: 'west-sundial', x: centerX, z: centerZ, radius: 0.9 });

  // 3. Four Manicured Boxwood-Bordered Parterre Flower Beds
  const bedCenters = [
    { id: 'parterre-nw', x: -53.2, z: -10.8 },
    { id: 'parterre-ne', x: -38.8, z: -10.8 },
    { id: 'parterre-sw', x: -53.2, z: 10.8 },
    { id: 'parterre-se', x: -38.8, z: 10.8 },
  ];
  const bedW = 8.4;
  const bedD = 10.4;

  for (const bed of bedCenters) {
    // Low clipped boxwood frame (4 hedge strips)
    const hw = bedW * 0.5;
    const hd = bedD * 0.5;
    const hedgeT = 0.6;
    const hedgeH = 0.58;

    const borders: Array<[number, number, number, number]> = [
      [bed.x, bed.z - hd, bedW + hedgeT, hedgeT],
      [bed.x, bed.z + hd, bedW + hedgeT, hedgeT],
      [bed.x - hw, bed.z, hedgeT, bedD],
      [bed.x + hw, bed.z, hedgeT, bedD],
    ];
    for (const [bx, bz, sw, sd] of borders) {
      const hMesh = new THREE.Mesh(new THREE.BoxGeometry(sw, hedgeH, sd), mats.hedge);
      hMesh.position.set(bx, hedgeH * 0.5, bz);
      hMesh.castShadow = true;
      hMesh.receiveShadow = true;
      wg.add(hMesh);
    }

    // Corner sculpted topiary spheres
    for (const sx of [-hw, hw]) {
      for (const sz of [-hd, hd]) {
        const top = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 6), mats.cypress);
        top.position.set(bed.x + sx, 0.85, bed.z + sz);
        top.castShadow = true;
        wg.add(top);
      }
    }

    // Vibrant roses & lavender inside the parterre bed
    populateFlowerCluster(wg, bed.x, bed.z, bedW - 1.4, bedD - 1.4, 14, mats, rand, 0.24);

    aabbs.push({
      id: bed.id,
      minX: bed.x - hw - 0.3,
      maxX: bed.x + hw + 0.3,
      minZ: bed.z - hd - 0.3,
      maxZ: bed.z + hd + 0.3,
    });
  }

  // 4. Sculpted Italian Cypress Trees framing garden entrances & gazebo
  const cypressCoords: Array<[number, number, number]> = [
    [-61.5, -5.8, 5.4],
    [-61.5, 5.8, 5.4],
    [-50.2, -21.2, 5.8],
    [-41.8, -21.2, 5.8],
    [-50.2, 21.2, 5.8],
    [-41.8, 21.2, 5.8],
    [-69.8, -4.5, 5.2],
    [-69.8, 4.5, 5.2],
  ];
  for (let i = 0; i < cypressCoords.length; i++) {
    const [cx, cz, ch] = cypressCoords[i];
    const cy = buildCypress(ch, mats);
    cy.position.set(cx, 0, cz);
    wg.add(cy);
    circles.push({ id: `west-cypress-${i}`, x: cx, z: cz, radius: 0.55 });
  }

  // 5. Charming Oak Garden Benches along outer walkways
  const benchSpecs: Array<{ id: string; x: number; z: number; rotY: number }> = [
    { id: 'west-bench-n', x: -38.8, z: -21.2, rotY: 0 },
    { id: 'west-bench-s', x: -38.8, z: 21.2, rotY: Math.PI },
    { id: 'west-bench-e1', x: -30.0, z: -8.5, rotY: -Math.PI / 2 },
    { id: 'west-bench-e2', x: -30.0, z: 8.5, rotY: -Math.PI / 2 },
  ];
  for (const bs of benchSpecs) {
    const b = buildGardenBench(mats);
    b.position.set(bs.x, 0, bs.z);
    b.rotation.y = bs.rotY;
    wg.add(b);
    const alongX = Math.abs(Math.sin(bs.rotY)) < 0.5;
    aabbs.push({
      id: bs.id,
      minX: bs.x - (alongX ? 1.05 : 0.35),
      maxX: bs.x + (alongX ? 1.05 : 0.35),
      minZ: bs.z - (alongX ? 0.35 : 1.05),
      maxZ: bs.z + (alongX ? 0.35 : 1.05),
    });
  }

  // 6. Open Circular Limestone Gazebo at (-65, 0) — fully walkable inside!
  const gazebo = new THREE.Group();
  gazebo.position.set(gazeboX, 0, gazeboZ);

  const gPlinth = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.85, 0.16, 18), mats.limestoneTrim);
  gPlinth.position.y = 0.08;
  gPlinth.receiveShadow = true;
  gazebo.add(gPlinth);

  // 6 slender columns at 30°, 90°, 150°, 210°, 270°, 330° (leaving 0° East entrance completely clear!)
  const colR = 3.15;
  const colH = 3.45;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const colX = Math.cos(a) * colR;
    const colZ = Math.sin(a) * colR;

    const col = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.22, colH, 10),
      mats.limestoneTrim,
    );
    col.position.set(colX, 0.16 + colH * 0.5, colZ);
    col.castShadow = true;
    col.receiveShadow = true;
    gazebo.add(col);

    // Column capital
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.2, 0.2, 10), mats.limestoneTrim);
    cap.position.set(colX, 0.16 + colH, colZ);
    gazebo.add(cap);

    circles.push({
      id: `gazebo-col-${i}`,
      x: gazeboX + colX,
      z: gazeboZ + colZ,
      radius: 0.26,
    });
  }

  // Circular entablature ring
  const entab = new THREE.Mesh(
    new THREE.TorusGeometry(colR, 0.24, 8, 24),
    mats.limestoneTrim,
  );
  entab.rotation.x = Math.PI / 2;
  entab.position.y = 0.16 + colH + 0.18;
  entab.castShadow = true;
  gazebo.add(entab);

  // Graceful domed lead/copper gazebo roof
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(3.4, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
    mats.cupolaLead,
  );
  dome.scale.set(1, 0.72, 1);
  dome.position.y = 0.16 + colH + 0.22;
  dome.castShadow = true;
  gazebo.add(dome);

  const gFinial = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.9, 8), mats.goldFinial);
  gFinial.position.y = 0.16 + colH + 2.95;
  gazebo.add(gFinial);

  wg.add(gazebo);
  parent.add(wg);
}

/** Builds the North Walled Garden & Lime Tree Orchard */
function buildNorthWalledGardenAndOrchard(
  parent: THREE.Group,
  aabbs: AABBCollider[],
  circles: CircleCollider[],
  treesToSway: THREE.Object3D[],
  mats: WorldMaterials,
  rand: () => number,
): void {
  const { minX, maxX, minZ, maxZ } = ESTATE_LAYOUT.walledGarden;
  const g = new THREE.Group();
  g.name = 'NorthWalledGarden';

  const wallH = 2.85;
  const wallT = 0.7;

  const addBrickWall = (id: string, x1: number, z1: number, x2: number, z2: number) => {
    const cx = (x1 + x2) * 0.5;
    const cz = (z1 + z2) * 0.5;
    const sx = Math.max(wallT, Math.abs(x2 - x1));
    const sz = Math.max(wallT, Math.abs(z2 - z1));

    const wall = new THREE.Mesh(new THREE.BoxGeometry(sx, wallH, sz), mats.tudorBrick);
    wall.position.set(cx, wallH * 0.5, cz);
    wall.castShadow = true;
    wall.receiveShadow = true;
    g.add(wall);

    const coping = new THREE.Mesh(
      new THREE.BoxGeometry(sx + 0.14, 0.18, sz + 0.14),
      mats.limestoneTrim,
    );
    coping.position.set(cx, wallH + 0.08, cz);
    g.add(coping);

    aabbs.push({
      id,
      minX: cx - sx * 0.5,
      maxX: cx + sx * 0.5,
      minZ: cz - sz * 0.5,
      maxZ: cz + sz * 0.5,
    });
  };

  // Brick arch lintel over each open gateway (overhead only — walkable underneath!)
  const addBrickArchwayOverhead = (cx: number, cz: number, span: number, alongX: boolean) => {
    const ag = new THREE.Group();
    ag.position.set(cx, 0, cz);
    if (!alongX) ag.rotation.y = Math.PI / 2;

    const topLintel = new THREE.Mesh(new THREE.BoxGeometry(span + 1.2, 1.05, 0.95), mats.tudorBrick);
    topLintel.position.y = wallH + 0.45;
    topLintel.castShadow = true;
    ag.add(topLintel);

    const topCap = new THREE.Mesh(new THREE.BoxGeometry(span + 1.4, 0.22, 1.12), mats.limestoneTrim);
    topCap.position.y = wallH + 1.05;
    ag.add(topCap);

    // Decorative side piers framing the opening (positioned outside the clear span)
    for (const side of [-1, 1]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(0.6, wallH + 0.65, 0.95), mats.limestoneTrim);
      pier.position.set(side * (span * 0.5 + 0.28), (wallH + 0.65) * 0.5, 0);
      pier.castShadow = true;
      ag.add(pier);
    }
    g.add(ag);
  };

  // South wall (Z = -32) with wide South Archway X in [-3.2, 3.2]
  addBrickWall('wg-south-w', minX, maxZ, -3.2, maxZ);
  addBrickWall('wg-south-e', 3.2, maxZ, maxX, maxZ);
  addBrickArchwayOverhead(0, maxZ, 6.4, true);

  // North wall (Z = -68) with wide North Archway X in [-3.2, 3.2]
  addBrickWall('wg-north-w', minX, minZ, -3.2, minZ);
  addBrickWall('wg-north-e', 3.2, minZ, maxX, minZ);
  addBrickArchwayOverhead(0, minZ, 6.4, true);

  // West wall (X = -26) with wide West Archway Z in [-52, -48]
  addBrickWall('wg-west-n', minX, minZ, minX, -52.0);
  addBrickWall('wg-west-s', minX, -48.0, minX, maxZ);
  addBrickArchwayOverhead(minX, -50.0, 4.0, false);

  // East wall (X = 26)
  addBrickWall('wg-east', maxX, minZ, maxX, maxZ);

  // Interior cross gravel paths & outer perimeter walk
  addGravelSegment(g, 0, -24.0, 0, -72.0, 4.4, mats, 0.018);
  addGravelSegment(g, -30.5, -50.0, 22.5, -50.0, 4.2, mats, 0.018);
  addGravelSegment(g, -22.2, -35.2, 22.2, -35.2, 2.8, mats, 0.016);
  addGravelSegment(g, -22.2, -64.8, 22.2, -64.8, 2.8, mats, 0.016);
  addGravelSegment(g, -22.2, -64.8, -22.2, -35.2, 2.8, mats, 0.016);
  addGravelSegment(g, 22.2, -64.8, 22.2, -35.2, 2.8, mats, 0.016);

  // Circular gravel surround around central sunken lily basin at (0, -50)
  const basinPlaza = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 5.5, 0.04, 24), mats.gravel);
  basinPlaza.position.set(0, 0.02, -50);
  basinPlaza.receiveShadow = true;
  g.add(basinPlaza);

  // Sunken Circular Lily Basin at (0, -50), radius = 2.6
  const basinRim = new THREE.Mesh(new THREE.TorusGeometry(2.55, 0.22, 8, 24), mats.limestoneTrim);
  basinRim.rotation.x = Math.PI / 2;
  basinRim.position.set(0, 0.24, -50);
  basinRim.castShadow = true;
  g.add(basinRim);

  const basinWater = new THREE.Mesh(
    new THREE.CylinderGeometry(2.45, 2.45, 0.14, 20),
    mats.fountainWater,
  );
  basinWater.position.set(0, 0.18, -50);
  g.add(basinWater);

  // Floating lily pads & cream water lilies in the walled garden basin
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.4;
    const dist = 0.65 + (i % 2) * 0.9;
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.04, 10), mats.lilyPad);
    pad.position.set(Math.cos(a) * dist, 0.27, -50 + Math.sin(a) * dist);
    g.add(pad);
    if (i % 2 === 0) {
      const lotus = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.16, 6), mats.roseCream);
      lotus.position.set(Math.cos(a) * dist, 0.35, -50 + Math.sin(a) * dist);
      g.add(lotus);
    }
  }
  circles.push({ id: 'walled-garden-basin', x: 0, z: -50, radius: 2.65 });

  // Wooden Rose-Covered Pergola Arbours along central North-South gravel path
  for (const pz of [-38.5, -42.5, -57.5, -61.5]) {
    const perg = buildRosePergola(mats, rand);
    perg.position.set(0, 0, pz);
    g.add(perg);
  }

  // Geometric Clipped Hedges & Rose Beds in the 4 quadrants
  // Note: NW quadrant pulled slightly inward so the secret nook (-21.5, -63.5) is wide open!
  const quadrants: Array<{ id: string; minX: number; maxX: number; minZ: number; maxZ: number }> = [
    { id: 'wg-bed-sw', minX: -18.5, maxX: -6.8, minZ: -45.5, maxZ: -38.0 },
    { id: 'wg-bed-se', minX: 6.8, maxX: 18.5, minZ: -45.5, maxZ: -38.0 },
    { id: 'wg-bed-ne', minX: 6.8, maxX: 18.5, minZ: -62.0, maxZ: -54.5 },
    { id: 'wg-bed-nw', minX: -16.8, maxX: -6.8, minZ: -60.5, maxZ: -54.5 },
  ];

  for (const q of quadrants) {
    const cx = (q.minX + q.maxX) * 0.5;
    const cz = (q.minZ + q.maxZ) * 0.5;
    const qw = q.maxX - q.minX;
    const qd = q.maxZ - q.minZ;

    const hedgeBase = new THREE.Mesh(new THREE.BoxGeometry(qw, 0.62, qd), mats.hedge);
    hedgeBase.position.set(cx, 0.31, cz);
    hedgeBase.castShadow = true;
    hedgeBase.receiveShadow = true;
    g.add(hedgeBase);

    populateFlowerCluster(g, cx, cz, qw - 1.2, qd - 1.2, 12, mats, rand, 0.58);

    aabbs.push({ id: q.id, minX: q.minX, maxX: q.maxX, minZ: q.minZ, maxZ: q.maxZ });
  }

  // Lush Lime & Apple Orchard north of the Walled Garden (Z in [-80, -70])
  const orchardLawn = new THREE.Mesh(new THREE.PlaneGeometry(58, 13.5), mats.meadow);
  orchardLawn.rotation.x = -Math.PI / 2;
  orchardLawn.position.set(0, 0.009, -74.5);
  orchardLawn.receiveShadow = true;
  g.add(orchardLawn);

  const orchardRows = [-72.5, -78.2];
  const orchardCols = [-22, -14.5, -7, 7, 14.5, 22];
  for (const oz of orchardRows) {
    for (const ox of orchardCols) {
      const { tree, canopy } = buildParkTree('orchard', 0.92 + rand() * 0.2, mats, rand);
      tree.position.set(ox, 0, oz);
      tree.rotation.y = rand() * Math.PI * 2;
      g.add(tree);
      treesToSway.push(canopy);
      circles.push({ id: `orchard-tree-${ox}-${oz}`, x: ox, z: oz, radius: 0.45 });
    }
  }

  parent.add(g);
}

/** Builds the Ornamental Lake, Wooden Ceremony Jetty, Arched Stone Footbridge, Willow Island & Swans */
function buildLakeAndIsland(
  parent: THREE.Group,
  aabbs: AABBCollider[],
  circles: CircleCollider[],
  waterZones: WaterZone[],
  swans: THREE.Group[],
  treesToSway: THREE.Object3D[],
  mats: WorldMaterials,
  rand: () => number,
): THREE.Mesh {
  const {
    cx,
    cz,
    rx,
    rz,
    waterY,
    jettyMinX,
    jettyMaxX,
    jettyMinZ,
    jettyMaxZ,
    islandX,
    islandZ,
    islandRadius,
    bridgeMinX,
    bridgeMaxX,
    bridgeMinZ,
    bridgeMaxZ,
  } = ESTATE_LAYOUT.lake;

  const lakeGroup = new THREE.Group();
  lakeGroup.name = 'OrnamentalLake';

  // 1. Recessed Lakebed & Sloped Grassy Embankment
  const bed = new THREE.Mesh(new THREE.CircleGeometry(1, 48), mats.lakeBed);
  bed.rotation.x = -Math.PI / 2;
  bed.scale.set(rx + 1.2, rz + 1.2, 1);
  bed.position.set(cx, -1.2, cz);
  bed.receiveShadow = true;
  lakeGroup.add(bed);

  // Sloped bank wall around elliptical shoreline bridging y = 0 down to y = -1.2
  const bankSteps = 56;
  const bankGeo = new THREE.BufferGeometry();
  const bankVerts: number[] = [];
  const bankIndices: number[] = [];
  for (let i = 0; i <= bankSteps; i++) {
    const a = (i / bankSteps) * Math.PI * 2;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    // Outer rim right at grass level (slightly overlapping cutout edge)
    bankVerts.push(cx + cos * (rx + 0.25), 0.01, cz + sin * (rz + 0.25));
    // Inner submerged shelf down to lakebed
    bankVerts.push(cx + cos * (rx - 2.2), -1.22, cz + sin * (rz - 2.2));
  }
  for (let i = 0; i < bankSteps; i++) {
    const p0 = i * 2;
    const p1 = p0 + 1;
    const p2 = p0 + 2;
    const p3 = p0 + 3;
    bankIndices.push(p0, p1, p2, p1, p3, p2);
  }
  bankGeo.setAttribute('position', new THREE.Float32BufferAttribute(bankVerts, 3));
  bankGeo.setIndex(bankIndices);
  bankGeo.computeVertexNormals();
  const bankMesh = new THREE.Mesh(bankGeo, mats.meadow);
  bankMesh.receiveShadow = true;
  lakeGroup.add(bankMesh);

  // 2. Shimmering Lake Water Surface Mesh (animated in AtmosphereSystem)
  const waterGeo = new THREE.CircleGeometry(1, 56);
  waterGeo.rotateX(-Math.PI / 2);
  waterGeo.scale(rx + 0.1, 1, rz + 0.1);
  const waterMesh = new THREE.Mesh(waterGeo, mats.lakeWater);
  waterMesh.position.set(cx, waterY, cz);
  waterMesh.receiveShadow = true;
  lakeGroup.add(waterMesh);

  // 3. Organic Shoreline Boulders, Cattail Reeds & Floating Water Lilies
  const rockGeo = new THREE.DodecahedronGeometry(0.55, 0);
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const sx = cx + Math.cos(a) * (rx + 0.2);
    const sz = cz + Math.sin(a) * (rz + 0.2);
    // Keep jetty entrance & footbridge approach clean
    if (sx < 21 && sz > 40 && sz < 48.5) continue;
    if (sx > 48 && sx < 56 && sz < 28) continue;

    if (i % 2 === 0) {
      const rock = new THREE.Mesh(rockGeo, mats.flintStone);
      rock.position.set(sx, -0.04, sz);
      rock.scale.set(1.2 + rand() * 0.9, 0.5 + rand() * 0.4, 1.0 + rand() * 0.8);
      rock.rotation.y = rand() * Math.PI;
      rock.receiveShadow = true;
      lakeGroup.add(rock);
    }

    // Cattail reed tufts along marshy edge
    if (i % 3 === 0) {
      const reedCluster = new THREE.Group();
      reedCluster.position.set(cx + Math.cos(a) * (rx - 0.8), -0.15, cz + Math.sin(a) * (rz - 0.8));
      for (let r = 0; r < 5; r++) {
        const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 1.15, 5), mats.reedGreen);
        blade.position.set((rand() - 0.5) * 0.55, 0.52, (rand() - 0.5) * 0.55);
        blade.rotation.z = (rand() - 0.5) * 0.24;
        reedCluster.add(blade);
      }
      lakeGroup.add(reedCluster);
    }
  }

  // Floating lily pad clusters on the lake surface
  const lilySpots: Array<[number, number]> = [
    [29, 34],
    [32, 33],
    [34, 55],
    [37, 56],
    [62, 53],
    [65, 49],
    [40, 31],
    [62, 36],
  ];
  for (const [lx, lz] of lilySpots) {
    for (let k = 0; k < 3; k++) {
      const px = lx + (rand() - 0.5) * 2.2;
      const pz = lz + (rand() - 0.5) * 2.2;
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(0.35 + rand() * 0.22, 0.35 + rand() * 0.22, 0.04, 10),
        mats.lilyPad,
      );
      pad.position.set(px, waterY + 0.03, pz);
      lakeGroup.add(pad);
      if (k === 0) {
        const flower = new THREE.Mesh(
          new THREE.ConeGeometry(0.16, 0.18, 6),
          rand() > 0.5 ? mats.rosePink : mats.roseCream,
        );
        flower.position.set(px, waterY + 0.12, pz);
        lakeGroup.add(flower);
      }
    }
  }

  // 4. Three Charming Stylised White Swans gliding on the lake
  const swanStarts: Array<[number, number]> = [
    [34, 38],
    [38, 53],
    [63, 44],
  ];
  for (const [sx, sz] of swanStarts) {
    const swan = buildSwan(mats);
    swan.position.set(sx, waterY, sz);
    lakeGroup.add(swan);
    swans.push(swan);
  }

  // 5. Walkable Wooden Ceremony Jetty (X in [14.5, 30.0], Z in [42.2, 46.2], deck y = 0.14)
  const jettyLen = jettyMaxX - jettyMinX;
  const jettyW = jettyMaxZ - jettyMinZ;
  const jettyCX = (jettyMinX + jettyMaxX) * 0.5;
  const jettyCZ = (jettyMinZ + jettyMaxZ) * 0.5;

  const jettyDeck = new THREE.Mesh(
    new THREE.BoxGeometry(jettyLen, 0.18, jettyW),
    mats.oakWoodLight,
  );
  jettyDeck.position.set(jettyCX, 0.05, jettyCZ);
  jettyDeck.castShadow = true;
  jettyDeck.receiveShadow = true;
  lakeGroup.add(jettyDeck);

  // Individual plank bevel strips & supporting pilings + warm string-light bollards
  for (let px = jettyMinX + 0.6; px <= jettyMaxX - 0.3; px += 2.8) {
    for (const pz of [jettyMinZ + 0.18, jettyMaxZ - 0.18]) {
      const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.85, 8), mats.oakWood);
      piling.position.set(px, -0.32, pz);
      piling.castShadow = true;
      lakeGroup.add(piling);

      // Warm mini lantern bulb atop every second piling
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), mats.lanternGlow);
      bulb.position.set(px, 0.68, pz);
      lakeGroup.add(bulb);
    }
  }

  // Floral Wedding Ceremony Arch near the tip of the jetty at X = 28.8 (posts at Z = 42.4, 46.0)
  const archX = 28.8;
  for (const az of [42.4, 46.0]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 2.85, 8), mats.oakWood);
    post.position.set(archX, 0.14 + 1.425, az);
    post.castShadow = true;
    lakeGroup.add(post);
  }
  // Curved overhead floral arch
  const archTorus = new THREE.Mesh(
    new THREE.TorusGeometry(1.8, 0.13, 8, 18, Math.PI),
    mats.oakWood,
  );
  archTorus.rotation.y = Math.PI / 2;
  archTorus.position.set(archX, 2.8, 44.2);
  archTorus.castShadow = true;
  lakeGroup.add(archTorus);

  for (let f = 0; f <= 10; f++) {
    const a = (f / 10) * Math.PI;
    const fy = 2.8 + Math.sin(a) * 1.82;
    const fz = 44.2 + Math.cos(a) * 1.82;
    const foliage = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), mats.hedge);
    foliage.position.set(archX, fy, fz);
    lakeGroup.add(foliage);

    const bloom = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 6, 5),
      f % 2 === 0 ? mats.rosePink : mats.roseCream,
    );
    bloom.position.set(archX + (f % 2 === 0 ? 0.14 : -0.14), fy + 0.1, fz);
    lakeGroup.add(bloom);
  }

  // 6. Walkable Arched Stone Footbridge (X in [49.6, 54.4], Z in [23.0, 38.0])
  const bridgeLen = bridgeMaxZ - bridgeMinZ; // 15.0m
  const bridgeW = bridgeMaxX - bridgeMinX; // 4.8m
  const bridgeCX = (bridgeMinX + bridgeMaxX) * 0.5; // 52.0
  const segments = 15;
  const segLen = bridgeLen / segments;

  for (let i = 0; i < segments; i++) {
    const z0 = bridgeMinZ + i * segLen;
    const z1 = z0 + segLen;
    const zm = (z0 + z1) * 0.5;
    const t0 = (z0 - bridgeMinZ) / bridgeLen;
    const t1 = (z1 - bridgeMinZ) / bridgeLen;
    const tm = (zm - bridgeMinZ) / bridgeLen;

    const y0 = 0.08 + 1.07 * Math.sin(Math.PI * t0);
    const y1 = 0.08 + 1.07 * Math.sin(Math.PI * t1);
    const ym = 0.08 + 1.07 * Math.sin(Math.PI * tm);
    const pitch = Math.atan2(y1 - y0, segLen);
    const slabLen = Math.hypot(segLen, y1 - y0) + 0.08;

    // Arched limestone deck segment
    const deck = new THREE.Mesh(new THREE.BoxGeometry(bridgeW, 0.34, slabLen), mats.limestone);
    deck.position.set(bridgeCX, ym - 0.17, zm);
    deck.rotation.x = -pitch;
    deck.castShadow = true;
    deck.receiveShadow = true;
    lakeGroup.add(deck);

    // Low limestone parapet walls along west & east edges of bridge
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.78, slabLen), mats.limestoneTrim);
      rail.position.set(bridgeCX + side * (bridgeW * 0.5 - 0.18), ym + 0.36, zm);
      rail.rotation.x = -pitch;
      rail.castShadow = true;
      lakeGroup.add(rail);
    }
  }

  // Bridge stone piers descending into water at quarters
  for (const pz of [25.5, 35.5]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(bridgeW + 0.2, 1.9, 0.85), mats.limestoneShadow);
    pier.position.set(bridgeCX, -0.35, pz);
    pier.castShadow = true;
    lakeGroup.add(pier);
  }

  // Register narrow bridge side-rail AABBs so player stays cleanly on the bridge
  aabbs.push({
    id: 'footbridge-rail-w',
    minX: bridgeMinX,
    maxX: bridgeMinX + 0.4,
    minZ: bridgeMinZ,
    maxZ: bridgeMaxZ,
  });
  aabbs.push({
    id: 'footbridge-rail-e',
    minX: bridgeMaxX - 0.4,
    maxX: bridgeMaxX,
    minZ: bridgeMinZ,
    maxZ: bridgeMaxZ,
  });

  // 7. Willow Island at (52, 45), radius = 8.6, top y = 0.08
  const islandMound = new THREE.Mesh(
    new THREE.CylinderGeometry(islandRadius, islandRadius + 1.4, 1.32, 24),
    mats.meadow,
  );
  islandMound.position.set(islandX, -0.58, islandZ);
  islandMound.receiveShadow = true;
  lakeGroup.add(islandMound);

  // Subtle decorative stone border stones on island shore
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const rxPos = islandX + Math.cos(a) * (islandRadius - 0.3);
    const rzPos = islandZ + Math.sin(a) * (islandRadius - 0.3);
    if (rzPos < 38.5 && rxPos > 49 && rxPos < 55) continue; // Keep bridge landing clear
    const st = new THREE.Mesh(rockGeo, mats.flintStone);
    st.position.set(rxPos, 0.02, rzPos);
    st.scale.set(0.9, 0.42, 0.85);
    lakeGroup.add(st);
  }

  // Graceful Weeping Willow at (50.5, 42.5) leaving (54.0, 46.5) wide open!
  const willow = new THREE.Group();
  willow.position.set(50.5, 0.08, 42.5);

  const wTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.85, 3.8, 9), mats.bark);
  wTrunk.position.y = 1.9;
  wTrunk.rotation.z = 0.08;
  wTrunk.castShadow = true;
  wTrunk.receiveShadow = true;
  willow.add(wTrunk);

  const willowCrown = new THREE.Group();
  willowCrown.position.set(-0.2, 3.7, 0);

  const wTop = new THREE.Mesh(new THREE.DodecahedronGeometry(3.2, 1), mats.willowCanopy);
  wTop.position.y = 1.5;
  wTop.scale.set(1.15, 0.85, 1.15);
  wTop.castShadow = true;
  wTop.receiveShadow = true;
  willowCrown.add(wTop);

  // Hanging weeping willow bough curtains around the perimeter
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const curtain = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.14, 3.1, 6),
      mats.willowCanopy,
    );
    curtain.position.set(Math.cos(a) * 2.6, 0.1, Math.sin(a) * 2.6);
    curtain.castShadow = true;
    willowCrown.add(curtain);
  }
  willow.add(willowCrown);
  treesToSway.push(willowCrown);
  lakeGroup.add(willow);

  circles.push({ id: 'willow-island-tree', x: 50.5, z: 42.5, radius: 0.9 });

  // Wildflower tufts tucked around west/south rim of Willow Island (away from (54.0, 46.5))
  populateFlowerCluster(lakeGroup, 47.0, 46.5, 3.5, 3.5, 6, mats, rand, 0.14);

  // Register WaterZone with walkable overrides for Jetty, Footbridge & Willow Island
  waterZones.push({
    cx,
    cz,
    rx,
    rz,
    walkableBoxes: [
      {
        id: 'jetty-walkable',
        minX: jettyMinX - 0.4,
        maxX: jettyMaxX + 0.1,
        minZ: jettyMinZ - 0.15,
        maxZ: jettyMaxZ + 0.15,
      },
      {
        id: 'footbridge-walkable',
        minX: bridgeMinX - 0.1,
        maxX: bridgeMaxX + 0.1,
        minZ: bridgeMinZ - 0.5,
        maxZ: bridgeMaxZ + 0.6,
      },
    ],
    walkableCircles: [
      {
        id: 'willow-island-walkable',
        x: islandX,
        z: islandZ,
        radius: islandRadius,
      },
    ],
  });

  parent.add(lakeGroup);
  return waterMesh;
}

/** Builds the South-West Meadow, Croquet Lawn & Majestic Ancient Tudor Oak */
function buildSouthWestMeadow(
  parent: THREE.Group,
  circles: CircleCollider[],
  treesToSway: THREE.Object3D[],
  mats: WorldMaterials,
  rand: () => number,
): void {
  const g = new THREE.Group();
  g.name = 'SouthWestMeadow';

  // Soft sunlit meadow carpet
  const meadowPatch = new THREE.Mesh(new THREE.CircleGeometry(30, 32), mats.meadow);
  meadowPatch.rotation.x = -Math.PI / 2;
  meadowPatch.position.set(-44, 0.008, 46);
  meadowPatch.receiveShadow = true;
  g.add(meadowPatch);

  // Croquet Lawn setup around (-28, 38)
  const croquetGroup = new THREE.Group();
  croquetGroup.position.set(-28, 0, 38);

  // White boundary lines subtly painted on lawn
  const lineW = 11.5;
  const lineD = 15.0;
  const borderSpecs: Array<[number, number, number, number]> = [
    [0, -lineD * 0.5, lineW, 0.12],
    [0, lineD * 0.5, lineW, 0.12],
    [-lineW * 0.5, 0, 0.12, lineD],
    [lineW * 0.5, 0, 0.12, lineD],
  ];
  for (const [lx, lz, sw, sd] of borderSpecs) {
    const line = new THREE.Mesh(new THREE.PlaneGeometry(sw, sd), mats.croquetWhite);
    line.rotation.x = -Math.PI / 2;
    line.position.set(lx, 0.014, lz);
    croquetGroup.add(line);
  }

  // 6 miniature white wire croquet hoops
  const hoopCoords: Array<[number, number]> = [
    [-3.4, -4.5],
    [3.4, -4.5],
    [-3.4, 4.5],
    [3.4, 4.5],
    [0, -2.0],
    [0, 2.0],
  ];
  const hoopGeo = new THREE.TorusGeometry(0.32, 0.032, 6, 14, Math.PI);
  for (const [hx, hz] of hoopCoords) {
    const hoop = new THREE.Mesh(hoopGeo, mats.croquetWhite);
    hoop.position.set(hx, 0.3, hz);
    hoop.castShadow = true;
    croquetGroup.add(hoop);
  }

  // Center peg & 4 bright wooden croquet balls
  const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.72, 8), mats.croquetWhite);
  peg.position.set(0, 0.36, 0);
  croquetGroup.add(peg);

  const balls: Array<[number, number, THREE.Material]> = [
    [-2.4, -3.6, mats.croquetRed],
    [2.9, -4.0, mats.croquetBlue],
    [-2.8, 3.9, mats.croquetYellow],
    [1.1, 1.4, mats.croquetBlack],
  ];
  const ballGeo = new THREE.SphereGeometry(0.14, 10, 8);
  for (const [bx, bz, bMat] of balls) {
    const ball = new THREE.Mesh(ballGeo, bMat);
    ball.position.set(bx, 0.14, bz);
    ball.castShadow = true;
    croquetGroup.add(ball);
  }
  g.add(croquetGroup);

  // Majestic Ancient Tudor Oak at (-58, 55) — leaving (-60, 58) completely open underneath!
  const { x: oakX, z: oakZ } = ESTATE_LAYOUT.oakGrove;
  const oak = new THREE.Group();
  oak.position.set(oakX, 0, oakZ);

  // Wide gnarled multi-buttressed trunk
  const mainTrunk = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.55, 4.6, 10), mats.bark);
  mainTrunk.position.y = 2.3;
  mainTrunk.castShadow = true;
  mainTrunk.receiveShadow = true;
  oak.add(mainTrunk);

  // Spreading root buttresses tucked tight within radius 1.5
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const root = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.45, 1.7, 6), mats.bark);
    root.position.set(Math.cos(a) * 1.0, 0.5, Math.sin(a) * 1.0);
    root.rotation.z = -Math.cos(a) * 0.55;
    root.rotation.x = Math.sin(a) * 0.55;
    root.castShadow = true;
    oak.add(root);
  }

  // Thick sweeping limbs above head height (y > 3.6)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.5;
    const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.45, 4.2, 7), mats.bark);
    limb.position.set(Math.cos(a) * 1.8, 4.7, Math.sin(a) * 1.8);
    limb.rotation.z = -Math.cos(a) * 0.95;
    limb.rotation.x = Math.sin(a) * 0.95;
    limb.castShadow = true;
    oak.add(limb);
  }

  // Warm hanging iron lantern suspended from a south-west bough (clear above head height y = 3.25)
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.25, 5), mats.darkIron);
  chain.position.set(-1.6, 4.0, 2.2);
  oak.add(chain);
  const hangLantern = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.14, 0.42, 6),
    mats.lanternGlow,
  );
  hangLantern.position.set(-1.6, 3.25, 2.2);
  oak.add(hangLantern);
  const hangCap = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.22, 6), mats.darkIron);
  hangCap.position.set(-1.6, 3.55, 2.2);
  oak.add(hangCap);

  // Huge sunlit multi-lobed ancient canopy
  const oakCanopy = new THREE.Group();
  oakCanopy.position.y = 5.4;

  const canopySpecs: Array<[number, number, number, number, THREE.Material]> = [
    [0, 2.0, 0, 4.2, mats.oakCanopy1],
    [-3.1, 1.0, 1.8, 3.1, mats.oakCanopy2],
    [3.2, 1.1, 1.4, 3.0, mats.oakCanopy1],
    [-2.4, 1.2, -2.6, 3.0, mats.oakCanopy3],
    [2.6, 1.3, -2.4, 3.1, mats.oakCanopy2],
    [0.2, 3.8, -0.3, 2.9, mats.oakCanopy2],
  ];
  for (const [cx, cy, cz, cr, mat] of canopySpecs) {
    const lobe = new THREE.Mesh(new THREE.DodecahedronGeometry(cr, 1), mat);
    lobe.position.set(cx, cy, cz);
    lobe.scale.set(1.12, 0.85, 1.12);
    lobe.castShadow = true;
    lobe.receiveShadow = true;
    oakCanopy.add(lobe);
  }
  oak.add(oakCanopy);
  treesToSway.push(oakCanopy);
  g.add(oak);

  circles.push({ id: 'ancient-tudor-oak', x: oakX, z: oakZ, radius: 1.5 });

  // Scattered charming meadow wildflowers (kept clear of croquet lawn and oak hollow)
  populateFlowerCluster(g, -46, 34, 14, 10, 12, mats, rand, 0.1);
  populateFlowerCluster(g, -38, 58, 16, 10, 14, mats, rand, 0.1);
  populateFlowerCluster(g, -64, 36, 10, 14, 10, mats, rand, 0.1);

  parent.add(g);
}

/** Builds the Base Lawn (with clean elliptical Lake cutout), South Forecourt, Grand Avenue & Estate Gates */
function buildBaseLawnAndForecourt(
  parent: THREE.Group,
  aabbs: AABBCollider[],
  circles: CircleCollider[],
  treesToSway: THREE.Object3D[],
  mats: WorldMaterials,
  rand: () => number,
): void {
  const { cx: lakeX, cz: lakeZ, rx: lakeRX, rz: lakeRZ } = ESTATE_LAYOUT.lake;
  const { islandX, islandZ, islandRadius, gateZ } = ESTATE_LAYOUT.forecourt;

  // 1. Base 240×240 Manicured English Lawn with clean elliptical cutout for the Ornamental Lake
  const half = 120;
  const lawnShape = new THREE.Shape();
  lawnShape.moveTo(-half, -half);
  lawnShape.lineTo(half, -half);
  lawnShape.lineTo(half, half);
  lawnShape.lineTo(-half, half);
  lawnShape.closePath();

  // Note: when rotated x = -PI/2, shape (sx, sy) maps to world (sx, 0, -sy)
  const lakeHole = new THREE.Path();
  lakeHole.absellipse(lakeX, -lakeZ, lakeRX, lakeRZ, 0, Math.PI * 2, true, 0);
  lawnShape.holes.push(lakeHole);

  const lawnGeo = new THREE.ShapeGeometry(lawnShape, 48);
  // Normalize UVs across the 240x240 lawn so lawnTex tiles uniformly
  const posAttr = lawnGeo.getAttribute('position');
  const uvArr = new Float32Array(posAttr.count * 2);
  for (let i = 0; i < posAttr.count; i++) {
    uvArr[i * 2] = (posAttr.getX(i) + half) / (half * 2);
    uvArr[i * 2 + 1] = (posAttr.getY(i) + half) / (half * 2);
  }
  lawnGeo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
  lawnGeo.rotateX(-Math.PI / 2);

  const lawnMesh = new THREE.Mesh(lawnGeo, mats.lawn);
  lawnMesh.receiveShadow = true;
  parent.add(lawnMesh);

  // Soft rolling Suffolk countryside backdrop hills outside the estate perimeter
  const hillSpecs: Array<[number, number, number, number]> = [
    [-112, -88, 34, 9],
    [0, -112, 42, 10],
    [108, -90, 36, 9],
    [116, 12, 38, 8],
    [106, 98, 34, 8],
    [-108, 96, 36, 9],
    [-116, 4, 38, 9],
  ];
  for (const [hx, hz, hr, hh] of hillSpecs) {
    const hill = new THREE.Mesh(
      new THREE.SphereGeometry(hr, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
      mats.meadow,
    );
    hill.scale.set(1.2, hh / hr, 1.0);
    hill.position.set(hx, -0.4, hz);
    hill.receiveShadow = true;
    parent.add(hill);
  }

  // 2. Sweeping South Gravel Carriage Forecourt (X in [-24, 24], Z in [8, 30])
  const forecourt = new THREE.Mesh(new THREE.PlaneGeometry(48, 22), mats.gravel);
  forecourt.rotation.x = -Math.PI / 2;
  forecourt.position.set(0, 0.018, 19.0);
  forecourt.receiveShadow = true;
  parent.add(forecourt);

  // Central Circular Raised Flowerbed Island at (0, 18.5), radius = 4.1
  const island = new THREE.Group();
  island.position.set(islandX, 0, islandZ);

  const curb = new THREE.Mesh(
    new THREE.CylinderGeometry(islandRadius, islandRadius + 0.15, 0.36, 28),
    mats.limestoneTrim,
  );
  curb.position.y = 0.18;
  curb.castShadow = true;
  curb.receiveShadow = true;
  island.add(curb);

  const turf = new THREE.Mesh(
    new THREE.CylinderGeometry(islandRadius - 0.25, islandRadius - 0.25, 0.16, 24),
    mats.meadow,
  );
  turf.position.y = 0.35;
  turf.receiveShadow = true;
  island.add(turf);

  // Clipped low boxwood border ring
  const boxRing = new THREE.Mesh(
    new THREE.TorusGeometry(islandRadius - 0.65, 0.28, 8, 24),
    mats.hedge,
  );
  boxRing.rotation.x = Math.PI / 2;
  boxRing.position.y = 0.52;
  boxRing.castShadow = true;
  island.add(boxRing);

  // Vibrant rose & lavender floral ring inside forecourt island
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const dist = 1.65 + (i % 2) * 0.9;
    const fMat = i % 3 === 0 ? mats.rosePink : i % 3 === 1 ? mats.roseCream : mats.lavender;
    const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), mats.hedge);
    bush.position.set(Math.cos(a) * dist, 0.52, Math.sin(a) * dist);
    island.add(bush);
    const bloom = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 5), fMat);
    bloom.position.set(Math.cos(a) * dist, 0.78, Math.sin(a) * dist);
    island.add(bloom);
  }

  // Ornate classical limestone urn on pedestal in center of forecourt island
  const urnPed = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.15, 1.15), mats.limestoneTrim);
  urnPed.position.y = 0.92;
  urnPed.castShadow = true;
  island.add(urnPed);
  const urnBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.34, 0.75, 12), mats.limestoneTrim);
  urnBowl.position.y = 1.85;
  urnBowl.castShadow = true;
  island.add(urnBowl);
  const urnTop = new THREE.Mesh(new THREE.SphereGeometry(0.46, 10, 8), mats.rosePink);
  urnTop.position.y = 2.28;
  island.add(urnTop);

  parent.add(island);
  circles.push({ id: 'forecourt-island', x: islandX, z: islandZ, radius: islandRadius });

  // 3. Sweeping Grand Gravel Avenue leading south to the Estate Gates (Z = 74)
  addGravelSegment(parent, 0, 29.0, 0, 86.0, 9.2, mats, 0.017);

  // Avenue Pleached Lime Trees & Warm Lantern Bollards
  for (const az of [38, 48, 58, 66]) {
    for (const side of [-1, 1]) {
      const tx = side * 7.6;
      const { tree, canopy } = buildParkTree('lime', 0.95, mats, rand);
      tree.position.set(tx, 0, az);
      parent.add(tree);
      treesToSway.push(canopy);
      circles.push({ id: `avenue-lime-${side}-${az}`, x: tx, z: az, radius: 0.52 });
    }
  }
  for (const lz of [34, 46, 58, 70]) {
    for (const side of [-1, 1]) {
      const bollard = buildLanternBollard(mats);
      bollard.position.set(side * 5.4, 0, lz);
      parent.add(bollard);
      circles.push({ id: `avenue-bollard-${side}-${lz}`, x: side * 5.4, z: lz, radius: 0.25 });
    }
  }

  // 4. Grand Estate Gate Piers, Open Wrought-Iron Gates & Flanking Walls at Z = 74
  for (const side of [-1, 1]) {
    const px = side * 5.0;
    const pier = new THREE.Group();
    pier.position.set(px, 0, gateZ);

    const shaft = new THREE.Mesh(new THREE.BoxGeometry(1.15, 3.4, 1.15), mats.tudorBrick);
    shaft.position.y = 1.7;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    pier.add(shaft);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.3, 1.38), mats.limestoneTrim);
    cap.position.y = 3.5;
    pier.add(cap);

    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), mats.limestoneTrim);
    ball.position.y = 4.02;
    ball.castShadow = true;
    pier.add(ball);

    // Open wrought-iron gate leaf swung wide inward (north) so carriage gap X in [-4.4, 4.4] is clear!
    const gateLeaf = new THREE.Group();
    gateLeaf.position.set(-side * 0.55, 0, -0.45);
    gateLeaf.rotation.y = side * 1.38; // Swung cleanly open northward

    const frameTop = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.1, 0.08), mats.darkIron);
    frameTop.position.set(-side * 1.7, 2.35, 0);
    gateLeaf.add(frameTop);
    const frameBot = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.1, 0.08), mats.darkIron);
    frameBot.position.set(-side * 1.7, 0.35, 0);
    gateLeaf.add(frameBot);
    for (let b = 0; b <= 8; b++) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.25, 5), mats.darkIron);
      bar.position.set(-side * (0.2 + b * 0.38), 1.35, 0);
      gateLeaf.add(bar);
      const spear = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.22, 4), mats.goldFinial);
      spear.position.set(-side * (0.2 + b * 0.38), 2.55, 0);
      gateLeaf.add(spear);
    }
    pier.add(gateLeaf);
    parent.add(pier);

    aabbs.push({
      id: side < 0 ? 'gate-pier-w' : 'gate-pier-e',
      minX: px - 0.6,
      maxX: px + 0.6,
      minZ: gateZ - 0.6,
      maxZ: gateZ + 0.6,
    });

    // Low brick & limestone flanking wing wall
    const wallCX = side * 10.6;
    const wingWall = new THREE.Mesh(new THREE.BoxGeometry(10.0, 1.55, 0.65), mats.tudorBrick);
    wingWall.position.set(wallCX, 0.775, gateZ);
    wingWall.castShadow = true;
    wingWall.receiveShadow = true;
    parent.add(wingWall);

    const wingCap = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.18, 0.8), mats.limestoneTrim);
    wingCap.position.set(wallCX, 1.62, gateZ);
    parent.add(wingCap);

    aabbs.push({
      id: side < 0 ? 'gate-wall-w' : 'gate-wall-e',
      minX: wallCX - 5.0,
      maxX: wallCX + 5.0,
      minZ: gateZ - 0.35,
      maxZ: gateZ + 0.35,
    });
  }
}

/** Builds connecting gravel paths between all zones + lush perimeter English woodland */
function buildConnectingPathsAndWoodland(
  parent: THREE.Group,
  circles: CircleCollider[],
  treesToSway: THREE.Object3D[],
  mats: WorldMaterials,
  rand: () => number,
): void {
  // 1. Connecting gravel estate footpaths linking every landmark smoothly
  // Forecourt East -> Church Lychgate (27.5, 4)
  addGravelSegment(parent, 21.0, 14.0, 27.5, 4.0, 3.2, mats, 0.016);
  // Through Lychgate along South Churchyard -> South exit -> Stone Footbridge (52, 23)
  addGravelSegment(parent, 27.5, 4.0, 45.2, 4.0, 2.8, mats, 0.016);
  addGravelSegment(parent, 45.2, 4.0, 45.2, 16.5, 2.8, mats, 0.016);
  addGravelSegment(parent, 45.2, 16.5, 52.0, 23.2, 3.2, mats, 0.016);
  // Church South path wrapping around east side toward East Chancel alcove
  addGravelSegment(parent, 45.2, 4.0, 52.2, 4.0, 2.4, mats, 0.016);
  addGravelSegment(parent, 52.2, 4.0, 52.2, -4.5, 2.4, mats, 0.016);

  // Forecourt South-East -> Wooden Ceremony Jetty (14.5, 44.2)
  addGravelSegment(parent, 6.5, 28.5, 11.5, 37.5, 3.2, mats, 0.016);
  addGravelSegment(parent, 11.5, 37.5, 15.0, 44.2, 3.2, mats, 0.016);

  // Forecourt West -> West Formal Garden South entrance (-46, 22) & SW Meadow -> Oak Grove
  addGravelSegment(parent, -22.0, 18.0, -34.0, 22.0, 3.2, mats, 0.016);
  addGravelSegment(parent, -34.0, 22.0, -46.0, 22.0, 3.2, mats, 0.016);
  addGravelSegment(parent, -21.0, 26.0, -35.0, 32.0, 2.8, mats, 0.016);
  addGravelSegment(parent, -35.0, 32.0, -46.0, 46.0, 2.8, mats, 0.016);
  addGravelSegment(parent, -46.0, 46.0, -54.5, 54.5, 2.8, mats, 0.016);

  // West Garden North entrance (-46, -22) -> North Walled Garden West Archway (-26, -50)
  addGravelSegment(parent, -46.0, -21.0, -38.0, -38.0, 3.0, mats, 0.016);
  addGravelSegment(parent, -38.0, -38.0, -29.5, -50.0, 3.0, mats, 0.016);

  // 2. Perimeter Parkland Woodland Ring (mostly outside ±76 so the estate feels wide & inviting)
  const treePoints: Array<[number, number, 'oak' | 'beech' | 'birch']> = [];

  // West woodland border
  for (let z = -76; z <= 82; z += 11) {
    treePoints.push([-80 - rand() * 5, z + (rand() - 0.5) * 4, z % 2 === 0 ? 'oak' : 'beech']);
    if (Math.abs(z) > 14) {
      treePoints.push([-73 - rand() * 4, z + 5, 'birch']);
    }
  }
  // East woodland border (avoiding lake ellipse at (45,45) rx=27, rz=20 -> east edge ~72)
  for (let z = -76; z <= 82; z += 11) {
    const x = 80 + rand() * 5;
    treePoints.push([x, z + (rand() - 0.5) * 4, z % 2 === 0 ? 'oak' : 'beech']);
    if (z < 18 || z > 68) {
      treePoints.push([71 + rand() * 5, z + 4, 'birch']);
    }
  }
  // North woodland backdrop behind orchard & walled garden
  for (let x = -72; x <= 72; x += 11) {
    if (Math.abs(x) < 28) continue; // Keep orchard open behind walled garden
    treePoints.push([x + (rand() - 0.5) * 4, -76 - rand() * 4, x % 2 === 0 ? 'oak' : 'birch']);
  }
  // South parkland border flanking the grand drive gates
  for (let x = -72; x <= 72; x += 11) {
    if (Math.abs(x) < 15) continue; // Keep grand avenue entrance open
    treePoints.push([x + (rand() - 0.5) * 4, 80 + rand() * 5, x % 2 === 0 ? 'beech' : 'oak']);
  }
  // A few scenic accent trees inside parkland corners (far from landmarks, paths & lake)
  const accents: Array<[number, number, 'oak' | 'beech' | 'birch']> = [
    [62, -26, 'oak'],
    [54, -44, 'beech'],
    [40, -56, 'birch'],
    [66, -58, 'oak'],
    [-58, -46, 'oak'],
    [-64, -30, 'birch'],
    [-16, 56, 'oak'],
    [-22, 68, 'beech'],
    [22, 68, 'oak'],
    [66, 70, 'birch'],
  ];
  treePoints.push(...accents);

  for (let i = 0; i < treePoints.length; i++) {
    const [tx, tz, variant] = treePoints[i];
    // Respect WORLD_BOUNDS padding
    if (
      tx < WORLD_BOUNDS.minX - 6 ||
      tx > WORLD_BOUNDS.maxX + 6 ||
      tz < WORLD_BOUNDS.minZ - 6 ||
      tz > WORLD_BOUNDS.maxZ + 6
    ) {
      continue;
    }
    const scale = 0.92 + rand() * 0.42;
    const { tree, canopy } = buildParkTree(variant, scale, mats, rand);
    tree.position.set(tx, 0, tz);
    tree.rotation.y = rand() * Math.PI * 2;
    parent.add(tree);
    treesToSway.push(canopy);
    circles.push({ id: `park-tree-${i}`, x: tx, z: tz, radius: 0.65 * scale });
  }
}

export function buildGrounds(mats: WorldMaterials): GroundsBuildResult {
  const group = new THREE.Group();
  group.name = 'HengraveEstateGrounds';

  const aabbs: AABBCollider[] = [];
  const circles: CircleCollider[] = [];
  const waterZones: WaterZone[] = [];
  const swans: THREE.Group[] = [];
  const treesToSway: THREE.Object3D[] = [];
  const rand = seededRand(152509);

  buildBaseLawnAndForecourt(group, aabbs, circles, treesToSway, mats, rand);
  buildChurchOfStJohnLateran(group, aabbs, circles, mats, rand);
  buildWestFormalGardens(group, aabbs, circles, mats, rand);
  buildNorthWalledGardenAndOrchard(group, aabbs, circles, treesToSway, mats, rand);
  const waterMesh = buildLakeAndIsland(group, aabbs, circles, waterZones, swans, treesToSway, mats, rand);
  buildSouthWestMeadow(group, circles, treesToSway, mats, rand);
  buildConnectingPathsAndWoodland(group, circles, treesToSway, mats, rand);

  const {
    terraceMinX,
    terraceMaxX,
    terraceMinZ,
    terraceMaxZ,
    gazeboX,
    gazeboZ,
  } = ESTATE_LAYOUT.westGarden;
  const {
    jettyMinX,
    jettyMaxX,
    jettyMinZ,
    jettyMaxZ,
    islandX,
    islandZ,
    islandRadius,
    bridgeMinX,
    bridgeMaxX,
    bridgeMinZ,
    bridgeMaxZ,
  } = ESTATE_LAYOUT.lake;

  const getGroundHeight = (x: number, z: number): number => {
    // West Terrace top
    if (x >= terraceMinX && x <= terraceMaxX && z >= terraceMinZ && z <= terraceMaxZ) {
      return 0.5;
    }
    // Smooth ramp along West Terrace central steps (X in [-30.5, -28.5], Z in [-3.2, 3.2])
    if (x >= -30.5 && x < terraceMinX && z >= -3.2 && z <= 3.2) {
      const t = (x - -30.5) / (terraceMinX - -30.5);
      return 0.5 * Math.max(0, Math.min(1, t));
    }
    // Arched Stone Footbridge
    if (x >= bridgeMinX && x <= bridgeMaxX && z >= bridgeMinZ && z <= bridgeMaxZ) {
      const t = (z - bridgeMinZ) / (bridgeMaxZ - bridgeMinZ);
      return 0.08 + 1.07 * Math.sin(Math.PI * Math.max(0, Math.min(1, t)));
    }
    // Wooden Ceremony Jetty
    if (x >= jettyMinX && x <= jettyMaxX && z >= jettyMinZ && z <= jettyMaxZ) {
      return 0.14;
    }
    // Willow Island
    const dxI = x - islandX;
    const dzI = z - islandZ;
    if (dxI * dxI + dzI * dzI <= islandRadius * islandRadius) {
      return 0.08;
    }
    // Circular Gazebo Plinth
    const dxG = x - gazeboX;
    const dzG = z - gazeboZ;
    if (dxG * dxG + dzG * dzG <= 3.6 * 3.6) {
      return 0.08;
    }
    return 0;
  };

  return {
    group,
    aabbs,
    circles,
    waterZones,
    waterMesh,
    swans,
    treesToSway,
    getGroundHeight,
  };
}
