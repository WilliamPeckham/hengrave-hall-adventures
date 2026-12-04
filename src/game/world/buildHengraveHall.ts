import * as THREE from 'three';
import { ESTATE_LAYOUT } from '../config';
import type { AABBCollider, CircleCollider } from '../types';
import type { WorldMaterials } from './materials';

export interface HengraveHallBuildResult {
  group: THREE.Group;
  aabbs: AABBCollider[];
  circles: CircleCollider[];
  fountainStreams: THREE.Group;
  weathervane: THREE.Object3D;
}

/** Creates an iconic Tudor ogee / onion-shaped cupola dome via LatheGeometry */
function createOgeeCupolaGeometry(baseRadius: number, height: number): THREE.LatheGeometry {
  const points: THREE.Vector2[] = [];
  const steps = 16;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = t * height;
    // Bulges gently above the base then inflects smoothly inward to a graceful spire neck
    let r: number;
    if (t < 0.35) {
      const u = t / 0.35;
      r = baseRadius * (0.95 + 0.14 * Math.sin(u * Math.PI));
    } else {
      const u = (t - 0.35) / 0.65;
      r = baseRadius * 0.95 * Math.pow(1 - u, 1.55) + 0.04 * (1 - u);
    }
    points.push(new THREE.Vector2(Math.max(0.01, r), y));
  }
  return new THREE.LatheGeometry(points, 12);
}

/** Builds a Tudor octagonal turret with string-courses, lancets, ogee cupola, and gold spire */
function buildOctagonalTurret(
  radius: number,
  shaftHeight: number,
  cupolaHeight: number,
  mats: WorldMaterials,
): THREE.Group {
  const turret = new THREE.Group();

  // Base plinth
  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 1.12, radius * 1.16, 0.9, 8),
    mats.limestoneShadow,
  );
  plinth.position.y = 0.45;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  turret.add(plinth);

  // Main octagonal limestone shaft
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius * 1.03, shaftHeight, 8),
    mats.limestone,
  );
  shaft.position.y = shaftHeight * 0.5;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  turret.add(shaft);

  // Horizontal string-course bands
  for (const bandY of [4.75, shaftHeight - 0.35]) {
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 1.12, radius * 1.1, 0.32, 8),
      mats.limestoneTrim,
    );
    band.position.y = bandY;
    band.castShadow = true;
    turret.add(band);
  }

  // Miniature battlements around turret crown
  const crownY = shaftHeight + 0.2;
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const merlon = new THREE.Mesh(
      new THREE.BoxGeometry(radius * 0.56, 0.55, 0.24),
      mats.limestoneTrim,
    );
    merlon.position.set(
      Math.cos(angle) * (radius * 0.96),
      crownY,
      Math.sin(angle) * (radius * 0.96),
    );
    merlon.rotation.y = -angle + Math.PI / 2;
    merlon.castShadow = true;
    turret.add(merlon);
  }

  // Tiny recessed turret lancet windows at two levels
  for (const wy of [3.0, 7.1]) {
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const slit = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 1.05, 0.14),
        mats.windowGlass,
      );
      slit.position.set(Math.cos(a) * (radius * 0.96), wy, Math.sin(a) * (radius * 0.96));
      slit.rotation.y = -a + Math.PI / 2;
      turret.add(slit);
    }
  }

  // Ogee lead cupola dome
  const cupola = new THREE.Mesh(
    createOgeeCupolaGeometry(radius * 0.96, cupolaHeight),
    mats.cupolaLead,
  );
  cupola.position.y = shaftHeight + 0.05;
  cupola.castShadow = true;
  cupola.receiveShadow = true;
  turret.add(cupola);

  // Gleaming gold finial orb & spire
  const finialBaseY = shaftHeight + cupolaHeight + 0.05;
  const orb = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.16, 10, 8), mats.goldFinial);
  orb.position.y = finialBaseY + 0.14;
  turret.add(orb);

  const spire = new THREE.Mesh(
    new THREE.ConeGeometry(radius * 0.09, 0.9, 8),
    mats.goldFinial,
  );
  spire.position.y = finialBaseY + 0.65;
  spire.castShadow = true;
  turret.add(spire);

  return turret;
}

/** Builds a Tudor mullioned & transomed window unit facing +Z in local coordinates */
function buildTudorWindow(
  width: number,
  height: number,
  mats: WorldMaterials,
  warmGlow = false,
): THREE.Group {
  const win = new THREE.Group();

  // Limestone surround frame
  const surround = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.28, height + 0.28, 0.18),
    mats.limestoneTrim,
  );
  surround.position.z = 0.04;
  win.add(surround);

  // Hood mould dripstone across top
  const hood = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.5, 0.14, 0.28),
    mats.limestoneTrim,
  );
  hood.position.set(0, height * 0.5 + 0.16, 0.1);
  win.add(hood);

  // Recessed glass backing
  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, 0.08),
    warmGlow ? mats.windowWarmGlow : mats.windowGlass,
  );
  glass.position.z = 0.11;
  win.add(glass);

  // Stone transom (horizontal crossbar)
  const transom = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.06, 0.12, 0.14),
    mats.limestoneTrim,
  );
  transom.position.set(0, height * 0.08, 0.14);
  win.add(transom);

  // Vertical stone mullions (2 for wide windows, 1 for narrow)
  const mullionCount = width >= 2.0 ? 2 : 1;
  for (let i = 1; i <= mullionCount; i++) {
    const mx = -width * 0.5 + (i / (mullionCount + 1)) * width;
    const mullion = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, height + 0.04, 0.14),
      mats.limestoneTrim,
    );
    mullion.position.set(mx, 0, 0.14);
    win.add(mullion);
  }

  return win;
}

/** Builds a clustered pair or trio of tall octagonal Tudor red-brick chimneys */
function buildTudorChimneyCluster(count: number, mats: WorldMaterials): THREE.Group {
  const cluster = new THREE.Group();

  // Brick base breast
  const baseW = count * 0.72 + 0.4;
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(baseW, 1.5, 1.15),
    mats.tudorBrick,
  );
  base.position.y = 0.75;
  base.castShadow = true;
  base.receiveShadow = true;
  cluster.add(base);

  const baseCap = new THREE.Mesh(
    new THREE.BoxGeometry(baseW + 0.22, 0.22, 1.32),
    mats.limestoneTrim,
  );
  baseCap.position.y = 1.55;
  cluster.add(baseCap);

  // Tall octagonal Tudor shafts
  for (let i = 0; i < count; i++) {
    const sx = (i - (count - 1) * 0.5) * 0.76;
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.27, 2.8, 8),
      mats.tudorBrick,
    );
    shaft.position.set(sx, 2.95, 0);
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    cluster.add(shaft);

    // Decorative diagonal collar ring
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.31, 0.28, 0.18, 8),
      mats.tudorBrickDark,
    );
    collar.position.set(sx, 3.85, 0);
    cluster.add(collar);

    // Corbelled chimney pot cap
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.26, 0.34, 8),
      mats.limestoneTrim,
    );
    cap.position.set(sx, 4.35, 0);
    cap.castShadow = true;
    cluster.add(cap);
  }

  return cluster;
}

/** Builds a row of crenellated limestone merlons along an X-aligned or Z-aligned parapet */
function addBattlementRun(
  parent: THREE.Group,
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  baseY: number,
  mats: WorldMaterials,
): void {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dz);
  if (len < 0.8) return;

  const spacing = 1.65;
  const count = Math.max(1, Math.floor(len / spacing));
  const angle = Math.atan2(dx, dz);

  // Continuous low parapet coping beneath merlons
  const coping = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.3, len),
    mats.limestoneTrim,
  );
  coping.position.set((x1 + x2) * 0.5, baseY + 0.15, (z1 + z2) * 0.5);
  coping.rotation.y = angle;
  coping.castShadow = true;
  coping.receiveShadow = true;
  parent.add(coping);

  const merlonGeo = new THREE.BoxGeometry(0.48, 0.62, 0.92);
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const mx = x1 + dx * t;
    const mz = z1 + dz * t;
    const merlon = new THREE.Mesh(merlonGeo, mats.limestone);
    merlon.position.set(mx, baseY + 0.58, mz);
    merlon.rotation.y = angle;
    merlon.castShadow = true;
    merlon.receiveShadow = true;
    parent.add(merlon);
  }
}

/** Builds a two-storey canted Tudor bay window facing +Z */
function buildCantedBayWindow(mats: WorldMaterials, height = 9.3): THREE.Group {
  const bay = new THREE.Group();

  // Polygonal bay body (6-sided cylinder sliced visually against wall)
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(2.15, 2.2, height, 6),
    mats.limestone,
  );
  body.position.set(0, height * 0.5, 0.15);
  body.rotation.y = Math.PI / 6;
  body.castShadow = true;
  body.receiveShadow = true;
  bay.add(body);

  // String course & crown trim
  for (const y of [0.35, 4.75, height - 0.12]) {
    const trim = new THREE.Mesh(
      new THREE.CylinderGeometry(2.28, 2.26, 0.28, 6),
      mats.limestoneTrim,
    );
    trim.position.set(0, y, 0.15);
    trim.rotation.y = Math.PI / 6;
    bay.add(trim);
  }

  // Miniature battlements on bay crown
  for (let i = -1; i <= 1; i++) {
    const angle = i * (Math.PI / 3);
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 0.3), mats.limestoneTrim);
    m.position.set(Math.sin(angle) * 2.02, height + 0.28, 0.15 + Math.cos(angle) * 2.02);
    m.rotation.y = angle;
    bay.add(m);
  }

  // Windows on front and canted cheeks (ground & upper storey)
  for (const wy of [2.45, 7.0]) {
    const frontWin = buildTudorWindow(1.55, 2.2, mats, wy > 5);
    frontWin.position.set(0, wy, 2.02);
    bay.add(frontWin);

    for (const side of [-1, 1]) {
      const sideWin = buildTudorWindow(1.05, 2.15, mats, false);
      const a = side * (Math.PI / 3);
      sideWin.position.set(Math.sin(a) * 1.98, wy, 0.15 + Math.cos(a) * 1.98);
      sideWin.rotation.y = a;
      bay.add(sideWin);
    }
  }

  return bay;
}

/** Builds a wrought-iron wall lantern with glowing warm amber glass */
function buildWallLantern(mats: WorldMaterials): THREE.Group {
  const lantern = new THREE.Group();

  const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.42), mats.darkIron);
  bracket.position.set(0, 0.22, 0.2);
  lantern.add(bracket);

  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.34, 6), mats.lanternGlow);
  glass.position.set(0, 0.02, 0.36);
  lantern.add(glass);

  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.18, 6), mats.darkIron);
  cap.position.set(0, 0.26, 0.36);
  lantern.add(cap);

  return lantern;
}

/** Builds a terracotta planter with a sculpted lollipop bay tree */
function buildCourtyardPlanter(mats: WorldMaterials): THREE.Group {
  const g = new THREE.Group();

  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.62, 0.46, 0.78, 10),
    mats.terracottaPot,
  );
  pot.position.y = 0.39;
  pot.castShadow = true;
  pot.receiveShadow = true;
  g.add(pot);

  const rim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.68, 0.65, 0.12, 10),
    mats.terracottaPot,
  );
  rim.position.y = 0.78;
  g.add(rim);

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 1.35, 7), mats.bark);
  trunk.position.y = 1.35;
  trunk.castShadow = true;
  g.add(trunk);

  const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(0.72, 1), mats.hedge);
  crown.position.y = 2.28;
  crown.scale.set(1, 1.12, 1);
  crown.castShadow = true;
  crown.receiveShadow = true;
  g.add(crown);

  return g;
}

/** Builds the iconic Italian-style limestone courtyard fountain with animated arcing water streams */
function buildCourtyardFountain(
  mats: WorldMaterials,
): { fountain: THREE.Group; fountainStreams: THREE.Group } {
  const fountain = new THREE.Group();

  // Stepped circular stone base apron
  const apron = new THREE.Mesh(
    new THREE.CylinderGeometry(2.38, 2.5, 0.14, 16),
    mats.limestoneShadow,
  );
  apron.position.y = 0.07;
  apron.receiveShadow = true;
  fountain.add(apron);

  // Outer basin rim built from ring of stone blocks / hollow lathe so water sits inside
  const rimProfile: THREE.Vector2[] = [
    new THREE.Vector2(1.88, 0.12),
    new THREE.Vector2(2.26, 0.12),
    new THREE.Vector2(2.28, 0.68),
    new THREE.Vector2(2.34, 0.78),
    new THREE.Vector2(1.9, 0.78),
    new THREE.Vector2(1.88, 0.56),
  ];
  const basin = new THREE.Mesh(new THREE.LatheGeometry(rimProfile, 16), mats.limestoneTrim);
  basin.castShadow = true;
  basin.receiveShadow = true;
  fountain.add(basin);

  // Glowing turquoise water in lower basin
  const lowerWater = new THREE.Mesh(
    new THREE.CylinderGeometry(1.92, 1.92, 0.16, 16),
    mats.fountainWater,
  );
  lowerWater.position.y = 0.56;
  lowerWater.receiveShadow = true;
  fountain.add(lowerWater);

  // Fluted central pedestal
  const ped1 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.52, 1.35, 10),
    mats.limestoneTrim,
  );
  ped1.position.y = 1.15;
  ped1.castShadow = true;
  fountain.add(ped1);

  // Mid sculpted bowl
  const midBowl = new THREE.Mesh(
    new THREE.CylinderGeometry(1.08, 0.38, 0.36, 14),
    mats.limestoneTrim,
  );
  midBowl.position.y = 1.88;
  midBowl.castShadow = true;
  fountain.add(midBowl);

  const midWater = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 0.95, 0.08, 14),
    mats.fountainWater,
  );
  midWater.position.y = 2.04;
  fountain.add(midWater);

  // Upper pedestal & bowl
  const ped2 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.3, 0.72, 10),
    mats.limestoneTrim,
  );
  ped2.position.y = 2.38;
  ped2.castShadow = true;
  fountain.add(ped2);

  const topBowl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.2, 0.24, 12),
    mats.limestoneTrim,
  );
  topBowl.position.y = 2.82;
  topBowl.castShadow = true;
  fountain.add(topBowl);

  // Finial jet spout
  const spout = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.4, 8), mats.goldFinial);
  spout.position.y = 3.12;
  fountain.add(spout);

  // Animated water droplet streams (8 arcing streams from upper tier + 4 central top crown drops)
  const fountainStreams = new THREE.Group();
  const dropGeo = new THREE.SphereGeometry(0.065, 6, 6);

  // 8 radial arcs falling from mid bowl / top spout into the lower basin
  const streamCount = 8;
  const dropsPerStream = 5;
  for (let s = 0; s < streamCount; s++) {
    const angle = (s / streamCount) * Math.PI * 2;
    for (let d = 0; d < dropsPerStream; d++) {
      const droplet = new THREE.Mesh(dropGeo, mats.waterDroplet);
      droplet.userData = {
        kind: 'arc',
        angle,
        phase: d / dropsPerStream,
        tier: s % 2 === 0 ? 'upper' : 'mid',
      };
      fountainStreams.add(droplet);
    }
  }

  // Sparkling splash ring at basin surface
  const splashRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.18, 0.04, 6, 20),
    mats.waterDroplet,
  );
  splashRing.rotation.x = Math.PI / 2;
  splashRing.position.y = 0.66;
  splashRing.userData = { kind: 'ring' };
  fountainStreams.add(splashRing);

  fountain.add(fountainStreams);
  return { fountain, fountainStreams };
}

/** Builds a decorative Tudor arch portal frame on the Z face of an archway */
function addTudorArchTrim(
  parent: THREE.Group,
  halfWidth: number,
  archHeight: number,
  zPos: number,
  facingSign: 1 | -1,
  mats: WorldMaterials,
): void {
  const g = new THREE.Group();
  g.position.set(0, 0, zPos);

  // Jamb piers tucked right inside wall opening edges
  for (const side of [-1, 1]) {
    const jamb = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, archHeight, 0.42),
      mats.limestoneTrim,
    );
    jamb.position.set(side * (halfWidth - 0.14), archHeight * 0.5, facingSign * 0.08);
    g.add(jamb);
  }

  // Moulded arch spandrel lintel
  const lintel = new THREE.Mesh(
    new THREE.BoxGeometry(halfWidth * 2 + 0.5, 0.52, 0.45),
    mats.limestoneTrim,
  );
  lintel.position.set(0, archHeight + 0.12, facingSign * 0.1);
  g.add(lintel);

  // Angled corner spandrel haunches giving a crisp Tudor four-centred arch silhouette
  for (const side of [-1, 1]) {
    const haunch = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.9, 0.36),
      mats.limestoneTrim,
    );
    haunch.position.set(
      side * (halfWidth - 0.52),
      archHeight - 0.36,
      facingSign * 0.06,
    );
    haunch.rotation.z = side * 0.48;
    g.add(haunch);
  }

  // Carved heraldic keystone at arch crown
  const keystone = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 0.65, 0.52),
    mats.limestoneTrim,
  );
  keystone.position.set(0, archHeight + 0.05, facingSign * 0.16);
  g.add(keystone);

  parent.add(g);
}

/** Builds the iconic triple-bay cantilevered oriel window above the South Gatehouse */
function buildTripleOrielWindow(mats: WorldMaterials): THREE.Group {
  const oriel = new THREE.Group();

  // Stepped stone cantilever corbel base (y = 0..0.95 relative to oriel origin at y = 4.95)
  const corbel1 = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 0.28, 0.65),
    mats.limestoneShadow,
  );
  corbel1.position.set(0, 0.14, 0.28);
  oriel.add(corbel1);

  const corbel2 = new THREE.Mesh(
    new THREE.BoxGeometry(4.95, 0.32, 1.05),
    mats.limestoneTrim,
  );
  corbel2.position.set(0, 0.44, 0.48);
  oriel.add(corbel2);

  // Carved heraldic frieze band with crimson & gold Tudor shields
  const frieze = new THREE.Mesh(
    new THREE.BoxGeometry(5.15, 0.62, 1.2),
    mats.limestoneTrim,
  );
  frieze.position.set(0, 0.9, 0.54);
  frieze.castShadow = true;
  oriel.add(frieze);

  for (const sx of [-1.65, 0, 1.65]) {
    const shield = new THREE.Mesh(
      new THREE.BoxGeometry(0.52, 0.46, 0.14),
      mats.heraldicCrimson,
    );
    shield.position.set(sx, 0.9, 1.15);
    oriel.add(shield);

    const crest = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.22, 0.16),
      mats.goldFinial,
    );
    crest.position.set(sx, 0.94, 1.17);
    oriel.add(crest);
  }

  // Three curved/polygonal bay lobes side by side
  const lobeSpecs = [
    { x: -1.65, r: 0.92, z: 0.68 },
    { x: 0, r: 1.08, z: 0.86 },
    { x: 1.65, r: 0.92, z: 0.68 },
  ];

  for (const lobe of lobeSpecs) {
    // Stone base apron of lobe
    const apron = new THREE.Mesh(
      new THREE.CylinderGeometry(lobe.r, lobe.r * 0.94, 0.55, 8),
      mats.limestone,
    );
    apron.position.set(lobe.x, 1.48, lobe.z);
    apron.castShadow = true;
    oriel.add(apron);

    // Warm golden glowing leaded glass cylinder
    const glass = new THREE.Mesh(
      new THREE.CylinderGeometry(lobe.r * 0.93, lobe.r * 0.93, 2.0, 8),
      mats.windowWarmGlow,
    );
    glass.position.set(lobe.x, 2.72, lobe.z);
    oriel.add(glass);

    // Horizontal stone transom ring
    const transom = new THREE.Mesh(
      new THREE.CylinderGeometry(lobe.r * 0.99, lobe.r * 0.99, 0.12, 8),
      mats.limestoneTrim,
    );
    transom.position.set(lobe.x, 2.8, lobe.z);
    oriel.add(transom);

    // Vertical stone mullions around front arc
    for (let m = -2; m <= 2; m++) {
      const a = m * 0.48;
      const mullion = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 2.05, 0.12),
        mats.limestoneTrim,
      );
      mullion.position.set(
        lobe.x + Math.sin(a) * (lobe.r * 0.95),
        2.72,
        lobe.z + Math.cos(a) * (lobe.r * 0.95),
      );
      mullion.rotation.y = a;
      oriel.add(mullion);
    }

    // Embattled lobe crown cap
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(lobe.r * 1.04, lobe.r * 1.0, 0.34, 8),
      mats.limestoneTrim,
    );
    cap.position.set(lobe.x, 3.88, lobe.z);
    cap.castShadow = true;
    oriel.add(cap);

    // Little gold finial on each lobe crest
    const pin = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.45, 6), mats.goldFinial);
    pin.position.set(lobe.x, 4.26, lobe.z + lobe.r * 0.55);
    oriel.add(pin);
  }

  return oriel;
}

/** Builds a charming Tudor bell-cupola housing the rotating gilded weathervane */
function buildGatehouseCupolaAndWeathervane(
  mats: WorldMaterials,
): { cupola: THREE.Group; weathervane: THREE.Object3D } {
  const cupola = new THREE.Group();

  // Octagonal timber-and-lead lantern drum
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(1.15, 1.25, 0.6, 8),
    mats.limestoneTrim,
  );
  base.position.y = 0.3;
  base.castShadow = true;
  cupola.add(base);

  // 8 slender columns framing the bell lantern
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const col = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 1.2, 6),
      mats.limestoneTrim,
    );
    col.position.set(Math.cos(a) * 0.88, 1.2, Math.sin(a) * 0.88);
    cupola.add(col);
  }

  // Little bronze bell inside
  const bell = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.45, 8), mats.goldFinial);
  bell.position.y = 1.25;
  cupola.add(bell);

  // Miniature ogee lead dome
  const dome = new THREE.Mesh(createOgeeCupolaGeometry(1.05, 1.75), mats.cupolaLead);
  dome.position.y = 1.8;
  dome.castShadow = true;
  cupola.add(dome);

  // Vertical weathervane mast
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.45, 6), mats.goldFinial);
  mast.position.y = 4.15;
  cupola.add(mast);

  // Rotating weathervane arrow assembly
  const weathervane = new THREE.Group();
  weathervane.position.y = 4.55;

  const arrowShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.03, 1.45, 6),
    mats.goldFinial,
  );
  arrowShaft.rotation.z = Math.PI / 2;
  weathervane.add(arrowShaft);

  const arrowHead = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.36, 4), mats.goldFinial);
  arrowHead.rotation.z = -Math.PI / 2;
  arrowHead.position.x = 0.78;
  weathervane.add(arrowHead);

  const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.05), mats.goldFinial);
  tailFin.position.set(-0.62, 0.05, 0);
  weathervane.add(tailFin);

  const centerOrb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), mats.goldFinial);
  weathervane.add(centerOrb);

  cupola.add(weathervane);

  return { cupola, weathervane };
}

export function buildHengraveHall(mats: WorldMaterials): HengraveHallBuildResult {
  const group = new THREE.Group();
  group.name = 'HengraveHall';

  const aabbs: AABBCollider[] = [];
  const circles: CircleCollider[] = [];

  const H = 9.6; // Main Tudor wing cornice height
  const {
    minX,
    maxX,
    minZ,
    maxZ,
    courtyardMinX,
    courtyardMaxX,
    courtyardMinZ,
    courtyardMaxZ,
    southArchHalfWidth,
    northArchHalfWidth,
    fountainX,
    fountainZ,
    fountainRadius,
  } = ESTATE_LAYOUT.hall;

  // Helper to construct a wing block + plinth + string course + cornice + pitched roof + AABB collider
  const addWingBlock = (
    id: string,
    x1: number,
    x2: number,
    z1: number,
    z2: number,
    ridgeAlongX: boolean,
  ) => {
    const w = x2 - x1;
    const d = z2 - z1;
    const cx = (x1 + x2) * 0.5;
    const cz = (z1 + z2) * 0.5;

    // Main limestone block
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, H, d), mats.limestone);
    body.position.set(cx, H * 0.5, cz);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    // Moulded stone plinth
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.16, 0.72, d + 0.16),
      mats.limestoneShadow,
    );
    plinth.position.set(cx, 0.36, cz);
    plinth.receiveShadow = true;
    group.add(plinth);

    // Mid-storey string course
    const midBand = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.18, 0.24, d + 0.18),
      mats.limestoneTrim,
    );
    midBand.position.set(cx, 4.78, cz);
    group.add(midBand);

    // Upper cornice
    const cornice = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.24, 0.32, d + 0.24),
      mats.limestoneTrim,
    );
    cornice.position.set(cx, H - 0.1, cz);
    group.add(cornice);

    // Pitched slate roof tucked cleanly inside parapet walls
    const roofH = 1.95;
    const roofInset = 0.9;
    const span = (ridgeAlongX ? d : w) - roofInset;
    const ridgeLen = (ridgeAlongX ? w : d) - roofInset;
    if (span > 0.5 && ridgeLen > 0.5) {
      const roofShape = new THREE.Shape();
      roofShape.moveTo(-span * 0.5, 0);
      roofShape.lineTo(span * 0.5, 0);
      roofShape.lineTo(0, roofH);
      roofShape.closePath();

      const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
        depth: ridgeLen,
        bevelEnabled: false,
      });
      roofGeo.translate(0, 0, -ridgeLen * 0.5);
      if (ridgeAlongX) {
        roofGeo.rotateY(Math.PI / 2);
      }

      const roof = new THREE.Mesh(roofGeo, mats.roofSlate);
      roof.position.set(cx, H - 0.05, cz);
      roof.castShadow = true;
      roof.receiveShadow = true;
      group.add(roof);
    }

    aabbs.push({ id, minX: x1, maxX: x2, minZ: z1, maxZ: z2 });
  };

  // 1. Six Tudor wing blocks surrounding the courtyard, leaving South & North archways open
  addWingBlock('hall-sw', minX, -southArchHalfWidth, courtyardMaxZ, maxZ, true);
  addWingBlock('hall-se', southArchHalfWidth, maxX, courtyardMaxZ, maxZ, true);
  addWingBlock('hall-nw', minX, -northArchHalfWidth, minZ, courtyardMinZ, true);
  addWingBlock('hall-ne', northArchHalfWidth, maxX, minZ, courtyardMinZ, true);
  addWingBlock('hall-west', minX, courtyardMinX, courtyardMinZ, courtyardMaxZ, false);
  addWingBlock('hall-east', courtyardMaxX, maxX, courtyardMinZ, courtyardMaxZ, false);

  // 2. Iconic Central South Gatehouse bridge (X in [-3.2, 3.2], Z in [0, 8], above y = 4.6)
  const gateCeilingY = 4.6;
  const gateTopY = 10.7;
  const gateUpperH = gateTopY - gateCeilingY;
  const gateUpper = new THREE.Mesh(
    new THREE.BoxGeometry(southArchHalfWidth * 2 + 0.08, gateUpperH, maxZ - courtyardMaxZ),
    mats.limestone,
  );
  gateUpper.position.set(0, gateCeilingY + gateUpperH * 0.5, (courtyardMaxZ + maxZ) * 0.5);
  gateUpper.castShadow = true;
  gateUpper.receiveShadow = true;
  group.add(gateUpper);

  // Gatehouse upper cornice & recessed roof cap
  const gateCornice = new THREE.Mesh(
    new THREE.BoxGeometry(southArchHalfWidth * 2 + 0.36, 0.34, maxZ - courtyardMaxZ + 0.32),
    mats.limestoneTrim,
  );
  gateCornice.position.set(0, gateTopY - 0.1, 4.0);
  group.add(gateCornice);

  const gateRoof = new THREE.Mesh(
    new THREE.BoxGeometry(southArchHalfWidth * 2 - 0.6, 0.45, maxZ - courtyardMaxZ - 0.8),
    mats.roofSlate,
  );
  gateRoof.position.set(0, gateTopY + 0.18, 4.0);
  group.add(gateRoof);

  // Gatehouse battlements
  addBattlementRun(group, -southArchHalfWidth, maxZ - 0.2, southArchHalfWidth, maxZ - 0.2, gateTopY, mats);
  addBattlementRun(group, -southArchHalfWidth, courtyardMaxZ + 0.2, southArchHalfWidth, courtyardMaxZ + 0.2, gateTopY, mats);

  // Vaulted stone tunnel ceiling ribs inside South Gatehouse
  for (const rz of [1.2, 4.0, 6.8]) {
    const rib = new THREE.Mesh(
      new THREE.BoxGeometry(southArchHalfWidth * 2 - 0.1, 0.22, 0.36),
      mats.limestoneTrim,
    );
    rib.position.set(0, gateCeilingY - 0.08, rz);
    group.add(rib);
  }

  // Moulded Tudor archways on both South and Courtyard faces of Gatehouse
  addTudorArchTrim(group, southArchHalfWidth, gateCeilingY, maxZ, 1, mats);
  addTudorArchTrim(group, southArchHalfWidth, gateCeilingY, courtyardMaxZ, -1, mats);

  // Heavy oak timber-studded doors pinned wide open against the inside archway walls
  for (const side of [-1, 1]) {
    const door = new THREE.Group();
    const slab = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.65, 2.35), mats.oakWood);
    slab.position.y = 1.825;
    slab.castShadow = true;
    slab.receiveShadow = true;
    door.add(slab);

    // Decorative wrought-iron strap hinges
    for (const hy of [0.85, 1.85, 2.85]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 1.95), mats.darkIron);
      strap.position.set(0, hy, 0);
      door.add(strap);
    }
    door.position.set(side * (southArchHalfWidth - 0.12), 0, 5.85);
    group.add(door);
  }

  // Famous Triple-Bay Cantilevered Oriel Window directly above South Gatehouse arch
  const tripleOriel = buildTripleOrielWindow(mats);
  tripleOriel.position.set(0, 5.05, maxZ);
  group.add(tripleOriel);

  // Courtyard-facing Gatehouse window above inner arch
  const innerGateWin = buildTudorWindow(2.5, 2.25, mats, true);
  innerGateWin.position.set(0, 7.25, courtyardMaxZ - 0.04);
  innerGateWin.rotation.y = Math.PI;
  group.add(innerGateWin);

  // Charming bell-cupola & animated gilded weathervane crowning the Gatehouse
  const { cupola, weathervane } = buildGatehouseCupolaAndWeathervane(mats);
  cupola.position.set(0, gateTopY + 0.35, 4.0);
  group.add(cupola);

  // 3. Flanking Slender Octagonal Gatehouse Turrets (X = ±3.8, Z = 8.4)
  for (const side of [-1, 1]) {
    const gx = side * 3.8;
    const gz = 8.4;
    const gTurret = buildOctagonalTurret(1.12, 10.6, 2.85, mats);
    gTurret.position.set(gx, 0, gz);
    group.add(gTurret);
    circles.push({
      id: side < 0 ? 'gatehouse-turret-w' : 'gatehouse-turret-e',
      x: gx,
      z: gz,
      radius: 1.15,
    });
  }

  // 4. Four Corner Octagonal Turrets with ogee cupola domes & gold finials
  const cornerTurrets: Array<{ id: string; x: number; z: number }> = [
    { id: 'turret-sw', x: -22.1, z: 8.1 },
    { id: 'turret-se', x: 22.1, z: 8.1 },
    { id: 'turret-nw', x: -22.1, z: -24.1 },
    { id: 'turret-ne', x: 22.1, z: -24.1 },
  ];
  for (const ct of cornerTurrets) {
    const turret = buildOctagonalTurret(1.52, 10.1, 3.05, mats);
    turret.position.set(ct.x, 0, ct.z);
    group.add(turret);
    circles.push({ id: ct.id, x: ct.x, z: ct.z, radius: 1.58 });
  }

  // 5. North Garden Archway bridge (X in [-2.3, 2.3], Z in [-24, -16], above y = 4.2)
  const northCeilingY = 4.2;
  const northUpperH = H - northCeilingY;
  const northBridge = new THREE.Mesh(
    new THREE.BoxGeometry(northArchHalfWidth * 2 + 0.08, northUpperH, courtyardMinZ - minZ),
    mats.limestone,
  );
  northBridge.position.set(0, northCeilingY + northUpperH * 0.5, (minZ + courtyardMinZ) * 0.5);
  northBridge.castShadow = true;
  northBridge.receiveShadow = true;
  group.add(northBridge);

  const northBridgeCornice = new THREE.Mesh(
    new THREE.BoxGeometry(northArchHalfWidth * 2 + 0.16, 0.32, courtyardMinZ - minZ + 0.24),
    mats.limestoneTrim,
  );
  northBridgeCornice.position.set(0, H - 0.1, -20);
  group.add(northBridgeCornice);

  addTudorArchTrim(group, northArchHalfWidth, northCeilingY, minZ, -1, mats);
  addTudorArchTrim(group, northArchHalfWidth, northCeilingY, courtyardMinZ, 1, mats);

  // Windows above North Archway on both courtyard & north garden sides
  const northArchWinOut = buildTudorWindow(2.1, 2.2, mats, true);
  northArchWinOut.position.set(0, 7.0, minZ - 0.04);
  northArchWinOut.rotation.y = Math.PI;
  group.add(northArchWinOut);

  const northArchWinIn = buildTudorWindow(2.1, 2.2, mats, true);
  northArchWinIn.position.set(0, 7.0, courtyardMinZ + 0.04);
  group.add(northArchWinIn);

  // 6. Crenellated Battlements around all exterior & courtyard rooflines
  // South exterior roofline
  addBattlementRun(group, -20.5, maxZ - 0.22, -4.9, maxZ - 0.22, H, mats);
  addBattlementRun(group, 4.9, maxZ - 0.22, 20.5, maxZ - 0.22, H, mats);
  // North exterior roofline
  addBattlementRun(group, -20.5, minZ + 0.22, 20.5, minZ + 0.22, H, mats);
  // West & East exterior rooflines
  addBattlementRun(group, minX + 0.22, minZ + 1.5, minX + 0.22, maxZ - 1.5, H, mats);
  addBattlementRun(group, maxX - 0.22, minZ + 1.5, maxX - 0.22, maxZ - 1.5, H, mats);
  // Inner Courtyard rooflines
  addBattlementRun(group, courtyardMinX + 0.22, courtyardMinZ + 0.22, courtyardMaxX - 0.22, courtyardMinZ + 0.22, H, mats);
  addBattlementRun(group, courtyardMinX + 0.22, courtyardMaxZ - 0.22, -3.4, courtyardMaxZ - 0.22, H, mats);
  addBattlementRun(group, 3.4, courtyardMaxZ - 0.22, courtyardMaxX - 0.22, courtyardMaxZ - 0.22, H, mats);
  addBattlementRun(group, courtyardMinX + 0.22, courtyardMinZ + 0.22, courtyardMinX + 0.22, courtyardMaxZ - 0.22, H, mats);
  addBattlementRun(group, courtyardMaxX - 0.22, courtyardMinZ + 0.22, courtyardMaxX - 0.22, courtyardMaxZ - 0.22, H, mats);

  // 7. Grand Canted Bay Windows (South facade ±13.5 & Inner Courtyard Great Hall at X = -7.5)
  for (const bx of [-13.5, 13.5]) {
    const bay = buildCantedBayWindow(mats, 9.45);
    bay.position.set(bx, 0, maxZ);
    group.add(bay);
    aabbs.push({
      id: bx < 0 ? 'south-bay-w' : 'south-bay-e',
      minX: bx - 2.1,
      maxX: bx + 2.1,
      minZ: maxZ,
      maxZ: maxZ + 2.1,
    });
  }

  // Great Hall Grand Bay Window projecting gently into the North-West side of Inner Courtyard
  const greatHallBay = buildCantedBayWindow(mats, 9.35);
  greatHallBay.scale.set(0.86, 1, 0.72);
  greatHallBay.position.set(-7.5, 0, courtyardMinZ);
  group.add(greatHallBay);
  aabbs.push({
    id: 'courtyard-greathall-bay',
    minX: -9.4,
    maxX: -5.6,
    minZ: courtyardMinZ,
    maxZ: courtyardMinZ + 1.55,
  });

  // 8. Symmetrical Mullioned & Transomed Tudor Windows across all facades
  // South exterior facade (flanking bays & gatehouse)
  for (const wx of [-18.5, -8.2, 8.2, 18.5]) {
    for (const wy of [2.45, 7.0]) {
      const win = buildTudorWindow(2.15, 2.25, mats, wy > 5 && Math.abs(wx) < 10);
      win.position.set(wx, wy, maxZ + 0.04);
      group.add(win);
    }
  }

  // North exterior facade (facing North Walled Garden)
  for (const wx of [-17.5, -12.0, -6.5, 6.5, 12.0, 17.5]) {
    for (const wy of [2.45, 7.0]) {
      const win = buildTudorWindow(2.15, 2.25, mats, wy < 4 && Math.abs(wx) < 8);
      win.position.set(wx, wy, minZ - 0.04);
      win.rotation.y = Math.PI;
      group.add(win);
    }
  }

  // West exterior facade (overlooking West Terrace & Formal Gardens)
  for (const wz of [-19.5, -13.5, -8.0, -2.5, 3.5]) {
    for (const wy of [2.55, 7.0]) {
      const win = buildTudorWindow(2.2, 2.25, mats, wz === -8.0);
      win.position.set(minX - 0.04, wy, wz);
      win.rotation.y = -Math.PI / 2;
      group.add(win);
    }
  }

  // East exterior facade (facing St John Lateran Church)
  for (const wz of [-19.5, -13.5, -8.0, -2.5, 3.5]) {
    for (const wy of [2.45, 7.0]) {
      const win = buildTudorWindow(2.2, 2.25, mats, wz === -8.0 && wy > 5);
      win.position.set(maxX + 0.04, wy, wz);
      win.rotation.y = Math.PI / 2;
      group.add(win);
    }
  }

  // Inner Courtyard windows
  // North courtyard wall (east of archway, since Great Hall bay is at -7.5)
  for (const wx of [6.5, 10.6]) {
    for (const wy of [2.45, 7.0]) {
      const win = buildTudorWindow(1.9, 2.2, mats, wy < 4);
      win.position.set(wx, wy, courtyardMinZ + 0.04);
      group.add(win);
    }
  }
  // South courtyard wall (flanking South Gatehouse arch)
  for (const wx of [-9.5, -6.0, 6.0, 9.5]) {
    for (const wy of [2.45, 7.0]) {
      const win = buildTudorWindow(1.85, 2.15, mats, false);
      win.position.set(wx, wy, courtyardMaxZ - 0.04);
      win.rotation.y = Math.PI;
      group.add(win);
    }
  }
  // West & East courtyard walls
  for (const wz of [-12.5, -8.0, -3.5]) {
    for (const wy of [2.45, 7.0]) {
      const winW = buildTudorWindow(2.0, 2.2, mats, wz === -8.0 && wy < 4);
      winW.position.set(courtyardMinX + 0.04, wy, wz);
      winW.rotation.y = Math.PI / 2;
      group.add(winW);

      const winE = buildTudorWindow(2.0, 2.2, mats, wz === -8.0 && wy < 4);
      winE.position.set(courtyardMaxX - 0.04, wy, wz);
      winE.rotation.y = -Math.PI / 2;
      group.add(winE);
    }
  }

  // 9. Tall Clustered Octagonal Tudor Brick Chimneys along all 4 wings
  const chimneySpecs: Array<{ x: number; z: number; count: number; rotY: number }> = [
    { x: -16.5, z: 3.6, count: 3, rotY: 0 },
    { x: 16.5, z: 3.6, count: 3, rotY: 0 },
    { x: -17.5, z: -12.0, count: 2, rotY: Math.PI / 2 },
    { x: -17.5, z: -4.0, count: 2, rotY: Math.PI / 2 },
    { x: 17.5, z: -12.0, count: 2, rotY: Math.PI / 2 },
    { x: 17.5, z: -4.0, count: 2, rotY: Math.PI / 2 },
    { x: -13.0, z: -20.2, count: 3, rotY: 0 },
    { x: 13.0, z: -20.2, count: 3, rotY: 0 },
  ];
  for (const ch of chimneySpecs) {
    const stack = buildTudorChimneyCluster(ch.count, mats);
    stack.position.set(ch.x, H + 0.35, ch.z);
    stack.rotation.y = ch.rotY;
    group.add(stack);
  }

  // 10. Inner Courtyard Cobblestone Floor, Curb, Central Fountain, Planters & Lanterns
  const cobbleFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(courtyardMaxX - courtyardMinX + 0.2, courtyardMaxZ - courtyardMinZ + 0.2),
    mats.courtyardCobble,
  );
  cobbleFloor.rotation.x = -Math.PI / 2;
  cobbleFloor.position.set(0, 0.03, (courtyardMinZ + courtyardMaxZ) * 0.5);
  cobbleFloor.receiveShadow = true;
  group.add(cobbleFloor);

  // Gravel/cobble strips bridging cleanly through South and North arch tunnels
  const southArchFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(southArchHalfWidth * 2 + 0.2, maxZ - courtyardMaxZ + 0.4),
    mats.courtyardCobble,
  );
  southArchFloor.rotation.x = -Math.PI / 2;
  southArchFloor.position.set(0, 0.028, (courtyardMaxZ + maxZ) * 0.5);
  southArchFloor.receiveShadow = true;
  group.add(southArchFloor);

  const northArchFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(northArchHalfWidth * 2 + 0.2, courtyardMinZ - minZ + 0.4),
    mats.courtyardCobble,
  );
  northArchFloor.rotation.x = -Math.PI / 2;
  northArchFloor.position.set(0, 0.028, (minZ + courtyardMinZ) * 0.5);
  northArchFloor.receiveShadow = true;
  group.add(northArchFloor);

  // Central Tiered Italian-Style Limestone Fountain at (0, 0, -8)
  const { fountain, fountainStreams } = buildCourtyardFountain(mats);
  fountain.position.set(fountainX, 0, fountainZ);
  group.add(fountain);
  circles.push({
    id: 'courtyard-fountain',
    x: fountainX,
    z: fountainZ,
    radius: fountainRadius,
  });

  // 3 Terracotta Planters with sculpted bay trees in tight corners (leaving NE alcove (10.5, -14.2) completely clear!)
  const planterPositions: Array<{ id: string; x: number; z: number }> = [
    { id: 'courtyard-planter-sw', x: -11.4, z: -1.6 },
    { id: 'courtyard-planter-se', x: 11.4, z: -1.6 },
    { id: 'courtyard-planter-nw', x: -11.4, z: -14.4 },
  ];
  for (const pp of planterPositions) {
    const planter = buildCourtyardPlanter(mats);
    planter.position.set(pp.x, 0, pp.z);
    group.add(planter);
    circles.push({ id: pp.id, x: pp.x, z: pp.z, radius: 0.72 });
  }

  // Warm wrought-iron wall lanterns flanking South Gatehouse (outside & inside) and North Archway
  const lanternSpecs: Array<{ x: number; y: number; z: number; rotY: number }> = [
    { x: -3.7, y: 3.1, z: maxZ + 0.06, rotY: 0 },
    { x: 3.7, y: 3.1, z: maxZ + 0.06, rotY: 0 },
    { x: -3.7, y: 3.1, z: courtyardMaxZ - 0.06, rotY: Math.PI },
    { x: 3.7, y: 3.1, z: courtyardMaxZ - 0.06, rotY: Math.PI },
    { x: -2.85, y: 3.0, z: courtyardMinZ + 0.06, rotY: 0 },
    { x: 2.85, y: 3.0, z: courtyardMinZ + 0.06, rotY: 0 },
    { x: -2.85, y: 3.0, z: minZ - 0.06, rotY: Math.PI },
    { x: 2.85, y: 3.0, z: minZ - 0.06, rotY: Math.PI },
  ];
  for (const ls of lanternSpecs) {
    const lantern = buildWallLantern(mats);
    lantern.position.set(ls.x, ls.y, ls.z);
    lantern.rotation.y = ls.rotY;
    group.add(lantern);
  }

  return {
    group,
    aabbs,
    circles,
    fountainStreams,
    weathervane,
  };
}
