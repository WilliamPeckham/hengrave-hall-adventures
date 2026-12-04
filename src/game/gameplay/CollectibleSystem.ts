import * as THREE from 'three';
import { PALETTE } from '../config';
import type { CoinDef, TreasureDef } from '../types';
import { COINS, TREASURES } from './WorldPositions';

export interface CollectibleCallbacks {
  onCoinCollected: (coin: CoinDef, totalCollected: number) => void;
  onTreasureFound: (treasure: TreasureDef, totalFound: number) => void;
  onAllComplete: () => void;
}

interface CoinRuntime {
  def: CoinDef;
  group: THREE.Group;
  spinner: THREE.Group;
  groundHalo: THREE.Mesh;
  baseY: number;
  phase: number;
  collected: boolean;
}

interface TreasureRuntime {
  def: TreasureDef;
  group: THREE.Group;
  lidPivot: THREE.Group;
  relicGroup: THREE.Group;
  beaconGroup: THREE.Group;
  beaconBeam: THREE.Mesh;
  beaconMotes: THREE.Mesh[];
  interiorGlow: THREE.Mesh;
  baseY: number;
  found: boolean;
  openProgress: number;
}

interface BurstParticle {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  active: boolean;
  age: number;
  maxAge: number;
  baseScale: number;
  vx: number;
  vy: number;
  vz: number;
  spinX: number;
  spinY: number;
  spinZ: number;
}

const COIN_PICKUP_RADIUS = 1.55;
const COIN_PICKUP_RADIUS_SQ = COIN_PICKUP_RADIUS * COIN_PICKUP_RADIUS;
const COIN_HOVER_HEIGHT = 0.95;

const TREASURE_OPEN_RADIUS = 2.4;
const TREASURE_OPEN_RADIUS_SQ = TREASURE_OPEN_RADIUS * TREASURE_OPEN_RADIUS;
const TREASURE_HINT_RADIUS = 14.0;
const TREASURE_CLOSE_HINT_RADIUS = 6.5;
const TREASURE_LID_OPEN_ANGLE = -1.7;
const TREASURE_OPEN_DURATION = 0.95;

const PARTICLE_POOL_SIZE = 112;
const PARTICLE_GRAVITY = -9.6;

function easeOutBack(t: number): number {
  const c1 = 1.5;
  const c3 = c1 + 1;
  const x = Math.max(0, Math.min(1, t));
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

function easeOutCubic(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - x, 3);
}

export class CollectibleSystem {
  private readonly scene: THREE.Scene;
  private readonly callbacks: CollectibleCallbacks;
  private readonly root: THREE.Group;

  private readonly coins: CoinRuntime[] = [];
  private readonly treasures: TreasureRuntime[] = [];
  private readonly particles: BurstParticle[] = [];

  private readonly ownedGeometries = new Set<THREE.BufferGeometry>();
  private readonly ownedMaterials = new Set<THREE.Material>();

  private collectedCoinIds = new Set<string>();
  private foundTreasureIds = new Set<string>();
  private allCompleteNotified = false;
  private particleCursor = 0;

  // Shared coin resources
  private readonly coinBodyGeo: THREE.CylinderGeometry;
  private readonly coinRimGeo: THREE.TorusGeometry;
  private readonly coinReliefGeo: THREE.CylinderGeometry;
  private readonly coinCrestGeo: THREE.OctahedronGeometry;
  private readonly coinHaloGeo: THREE.RingGeometry;
  private readonly coinGoldMat: THREE.MeshStandardMaterial;
  private readonly coinRimMat: THREE.MeshStandardMaterial;
  private readonly coinHaloMat: THREE.MeshBasicMaterial;

  // Shared chest resources
  private readonly chestOakMat: THREE.MeshStandardMaterial;
  private readonly chestOakDarkMat: THREE.MeshStandardMaterial;
  private readonly chestBrassMat: THREE.MeshStandardMaterial;
  private readonly chestGoldClaspMat: THREE.MeshStandardMaterial;
  private readonly chestInteriorMat: THREE.MeshBasicMaterial;
  private readonly beaconBeamGeo: THREE.CylinderGeometry;
  private readonly beaconMoteGeo: THREE.OctahedronGeometry;

  // Shared particle geometry
  private readonly particleGeo: THREE.OctahedronGeometry;

  constructor(
    scene: THREE.Scene,
    getGroundHeight: (x: number, z: number) => number,
    initialCoinIds: string[],
    initialTreasureIds: string[],
    callbacks: CollectibleCallbacks
  ) {
    this.scene = scene;
    this.callbacks = callbacks;

    this.root = new THREE.Group();
    this.root.name = 'CollectiblesRoot';
    this.scene.add(this.root);

    // Filter initial save IDs to known definitions
    const validCoinIds = new Set(COINS.map((c) => c.id));
    for (const id of initialCoinIds) {
      if (validCoinIds.has(id)) {
        this.collectedCoinIds.add(id);
      }
    }

    const validTreasureIds = new Set(TREASURES.map((t) => t.id));
    for (const id of initialTreasureIds) {
      if (validTreasureIds.has(id)) {
        this.foundTreasureIds.add(id);
      }
    }

    // Prevent re-firing completion toast immediately if loading an already 100% completed save
    this.allCompleteNotified =
      this.collectedCoinIds.size === COINS.length &&
      this.foundTreasureIds.size === TREASURES.length;

    // Shared coin geometries & materials
    this.coinBodyGeo = this.trackGeo(new THREE.CylinderGeometry(0.41, 0.41, 0.085, 20));
    this.coinRimGeo = this.trackGeo(new THREE.TorusGeometry(0.405, 0.048, 10, 24));
    this.coinReliefGeo = this.trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.11, 12));
    this.coinCrestGeo = this.trackGeo(new THREE.OctahedronGeometry(0.085, 0));
    this.coinHaloGeo = this.trackGeo(new THREE.RingGeometry(0.24, 0.56, 24));

    this.coinGoldMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf7c948,
        emissive: 0x805308,
        emissiveIntensity: 0.34,
        metalness: 0.86,
        roughness: 0.22,
      })
    );
    this.coinRimMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffe484,
        emissive: 0x996b10,
        emissiveIntensity: 0.3,
        metalness: 0.92,
        roughness: 0.16,
      })
    );
    this.coinHaloMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffdf78,
        transparent: true,
        opacity: 0.36,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );

    // Shared chest materials & beacon geometries
    this.chestOakMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: PALETTE.oakWood,
        roughness: 0.78,
        metalness: 0.08,
      })
    );
    this.chestOakDarkMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x4b301b,
        roughness: 0.82,
        metalness: 0.06,
      })
    );
    this.chestBrassMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd4a43b,
        emissive: 0x422d06,
        emissiveIntensity: 0.18,
        metalness: 0.84,
        roughness: 0.28,
      })
    );
    this.chestGoldClaspMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf9d86c,
        emissive: 0x7d580a,
        emissiveIntensity: 0.28,
        metalness: 0.9,
        roughness: 0.2,
      })
    );
    this.chestInteriorMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffe694,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
      })
    );

    this.beaconBeamGeo = this.trackGeo(new THREE.CylinderGeometry(0.14, 0.44, 2.35, 12, 1, true));
    this.beaconMoteGeo = this.trackGeo(new THREE.OctahedronGeometry(0.065, 0));

    // Shared burst particle geometry
    this.particleGeo = this.trackGeo(new THREE.OctahedronGeometry(0.095, 0));

    this.buildCoins(getGroundHeight);
    this.buildTreasures(getGroundHeight);
    this.buildParticlePool();
  }

  private trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.ownedGeometries.add(geo);
    return geo;
  }

  private trackMat<T extends THREE.Material>(mat: T): T {
    this.ownedMaterials.add(mat);
    return mat;
  }

  private buildCoins(getGroundHeight: (x: number, z: number) => number): void {
    COINS.forEach((def, index) => {
      const baseY = def.y !== undefined ? def.y : getGroundHeight(def.x, def.z);
      const collected = this.collectedCoinIds.has(def.id);

      const group = new THREE.Group();
      group.name = def.id;
      group.position.set(def.x, baseY, def.z);
      group.visible = !collected;

      // Ground golden halo ring
      const groundHalo = new THREE.Mesh(this.coinHaloGeo, this.coinHaloMat);
      groundHalo.rotation.x = -Math.PI / 2;
      groundHalo.position.y = 0.04;
      group.add(groundHalo);

      // Spinning bevelled Tudor coin assembly
      const spinner = new THREE.Group();
      spinner.position.y = COIN_HOVER_HEIGHT;

      const body = new THREE.Mesh(this.coinBodyGeo, this.coinGoldMat);
      body.rotation.x = Math.PI / 2;
      body.castShadow = true;
      spinner.add(body);

      const rim = new THREE.Mesh(this.coinRimGeo, this.coinRimMat);
      spinner.add(rim);

      const relief = new THREE.Mesh(this.coinReliefGeo, this.coinRimMat);
      relief.rotation.x = Math.PI / 2;
      spinner.add(relief);

      const crest = new THREE.Mesh(this.coinCrestGeo, this.coinRimMat);
      crest.scale.set(1, 1, 0.72);
      spinner.add(crest);

      group.add(spinner);
      this.root.add(group);

      this.coins.push({
        def,
        group,
        spinner,
        groundHalo,
        baseY,
        phase: index * 0.67,
        collected,
      });
    });
  }

  private buildTreasures(getGroundHeight: (x: number, z: number) => number): void {
    // Chest shared local geometries
    const basePlinthGeo = this.trackGeo(new THREE.BoxGeometry(1.24, 0.08, 0.82));
    const chestBodyGeo = this.trackGeo(new THREE.BoxGeometry(1.16, 0.54, 0.74));
    const bodyBandGeo = this.trackGeo(new THREE.BoxGeometry(0.11, 0.56, 0.78));
    const sideHandleGeo = this.trackGeo(new THREE.TorusGeometry(0.09, 0.022, 8, 14));
    const lockPlateGeo = this.trackGeo(new THREE.BoxGeometry(0.22, 0.22, 0.05));
    const keyholeGeo = this.trackGeo(new THREE.OctahedronGeometry(0.055, 0));

    const lidRimGeo = this.trackGeo(new THREE.BoxGeometry(1.18, 0.07, 0.76));
    const lidVaultGeo = this.trackGeo(
      new THREE.CylinderGeometry(0.37, 0.37, 1.16, 14, 1, false, 0, Math.PI)
    );
    const lidBandGeo = this.trackGeo(
      new THREE.CylinderGeometry(0.386, 0.386, 0.11, 14, 1, false, 0, Math.PI)
    );
    const lidClaspGeo = this.trackGeo(new THREE.BoxGeometry(0.14, 0.17, 0.06));
    const interiorGlowGeo = this.trackGeo(new THREE.PlaneGeometry(1.02, 0.6));

    for (const def of TREASURES) {
      const baseY = getGroundHeight(def.x, def.z);
      const found = this.foundTreasureIds.has(def.id);

      const group = new THREE.Group();
      group.name = def.id;
      group.position.set(def.x, baseY, def.z);
      group.rotation.y = def.facingYaw;

      // Plinth & main oak chest box
      const plinth = new THREE.Mesh(basePlinthGeo, this.chestOakDarkMat);
      plinth.position.y = 0.04;
      plinth.castShadow = true;
      plinth.receiveShadow = true;
      group.add(plinth);

      const body = new THREE.Mesh(chestBodyGeo, this.chestOakMat);
      body.position.y = 0.31;
      body.castShadow = true;
      body.receiveShadow = true;
      group.add(body);

      // Decorative brass straps
      for (const offsetX of [-0.36, 0.36]) {
        const strap = new THREE.Mesh(bodyBandGeo, this.chestBrassMat);
        strap.position.set(offsetX, 0.31, 0);
        group.add(strap);
      }

      // Side carrying rings
      for (const side of [-1, 1]) {
        const handle = new THREE.Mesh(sideHandleGeo, this.chestBrassMat);
        handle.rotation.y = Math.PI / 2;
        handle.position.set(side * 0.6, 0.34, 0);
        group.add(handle);
      }

      // Ornate front lockplate
      const lockPlate = new THREE.Mesh(lockPlateGeo, this.chestGoldClaspMat);
      lockPlate.position.set(0, 0.44, 0.375);
      group.add(lockPlate);

      const keyhole = new THREE.Mesh(keyholeGeo, this.chestOakDarkMat);
      keyhole.position.set(0, 0.43, 0.405);
      group.add(keyhole);

      // Warm golden interior radiance revealed when opened
      const interiorGlow = new THREE.Mesh(interiorGlowGeo, this.chestInteriorMat);
      interiorGlow.rotation.x = -Math.PI / 2;
      interiorGlow.position.y = 0.585;
      interiorGlow.visible = found;
      group.add(interiorGlow);

      // Curved lid hinged at rear top edge (z = -0.37, y = 0.58)
      const lidPivot = new THREE.Group();
      lidPivot.position.set(0, 0.58, -0.37);

      const lidRim = new THREE.Mesh(lidRimGeo, this.chestOakDarkMat);
      lidRim.position.set(0, 0.035, 0.37);
      lidRim.castShadow = true;
      lidPivot.add(lidRim);

      const lidVault = new THREE.Mesh(lidVaultGeo, this.chestOakMat);
      lidVault.rotation.z = Math.PI / 2;
      lidVault.position.set(0, 0.06, 0.37);
      lidVault.castShadow = true;
      lidPivot.add(lidVault);

      for (const offsetX of [-0.36, 0.36]) {
        const lidBand = new THREE.Mesh(lidBandGeo, this.chestBrassMat);
        lidBand.rotation.z = Math.PI / 2;
        lidBand.position.set(offsetX, 0.06, 0.37);
        lidPivot.add(lidBand);
      }

      const clasp = new THREE.Mesh(lidClaspGeo, this.chestGoldClaspMat);
      clasp.position.set(0, 0.04, 0.75);
      lidPivot.add(clasp);

      lidPivot.rotation.x = found ? TREASURE_LID_OPEN_ANGLE : 0;
      group.add(lidPivot);

      // Subtle golden light beacon + floating sparkles while unopened
      const beaconGroup = new THREE.Group();
      const beaconBeamMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xffe48a,
          transparent: true,
          opacity: 0.16,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      const beaconBeam = new THREE.Mesh(this.beaconBeamGeo, beaconBeamMat);
      beaconBeam.position.y = 1.65;
      beaconGroup.add(beaconBeam);

      const moteMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: def.accentColor,
          transparent: true,
          opacity: 0.85,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      const beaconMotes: THREE.Mesh[] = [];
      for (let i = 0; i < 4; i++) {
        const mote = new THREE.Mesh(this.beaconMoteGeo, moteMat);
        beaconGroup.add(mote);
        beaconMotes.push(mote);
      }
      beaconGroup.visible = !found;
      group.add(beaconGroup);

      // Miniature rising 3D Tudor relic
      const relicGroup = this.buildRelicMesh(def);
      relicGroup.visible = found;
      if (found) {
        relicGroup.position.set(0, 1.48, 0);
        relicGroup.scale.setScalar(1);
      } else {
        relicGroup.position.set(0, 0.45, 0);
        relicGroup.scale.setScalar(0.01);
      }
      group.add(relicGroup);

      this.root.add(group);

      this.treasures.push({
        def,
        group,
        lidPivot,
        relicGroup,
        beaconGroup,
        beaconBeam,
        beaconMotes,
        interiorGlow,
        baseY,
        found,
        openProgress: found ? 1 : 0,
      });
    }
  }

  private buildRelicMesh(def: TreasureDef): THREE.Group {
    const relic = new THREE.Group();

    const accentMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: def.accentColor,
        emissive: def.accentColor,
        emissiveIntensity: 0.55,
        metalness: 0.65,
        roughness: 0.2,
      })
    );
    const goldMat = this.coinRimMat;

    // Soft halo orb behind every relic so it shimmers warmly in daylight
    const haloGeo = this.trackGeo(new THREE.SphereGeometry(0.42, 14, 12));
    const haloMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: def.accentColor,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    const halo = new THREE.Mesh(haloGeo, haloMat);
    relic.add(halo);

    switch (def.id) {
      case 'treasure-chalice': {
        const foot = new THREE.Mesh(
          this.trackGeo(new THREE.CylinderGeometry(0.11, 0.2, 0.08, 14)),
          goldMat
        );
        foot.position.y = -0.24;
        relic.add(foot);

        const stem = new THREE.Mesh(
          this.trackGeo(new THREE.CylinderGeometry(0.045, 0.055, 0.22, 10)),
          goldMat
        );
        stem.position.y = -0.1;
        relic.add(stem);

        const cup = new THREE.Mesh(
          this.trackGeo(new THREE.CylinderGeometry(0.24, 0.13, 0.28, 16)),
          accentMat
        );
        cup.position.y = 0.13;
        relic.add(cup);

        const rim = new THREE.Mesh(
          this.trackGeo(new THREE.TorusGeometry(0.24, 0.028, 8, 18)),
          goldMat
        );
        rim.rotation.x = Math.PI / 2;
        rim.position.y = 0.27;
        relic.add(rim);
        break;
      }

      case 'treasure-brooch': {
        const gem = new THREE.Mesh(
          this.trackGeo(new THREE.OctahedronGeometry(0.24, 0)),
          accentMat
        );
        gem.scale.set(1, 1.2, 0.58);
        relic.add(gem);

        const bezel = new THREE.Mesh(
          this.trackGeo(new THREE.TorusGeometry(0.26, 0.042, 10, 20)),
          goldMat
        );
        bezel.scale.set(1, 1.18, 1);
        relic.add(bezel);
        break;
      }

      case 'treasure-bell': {
        const skirt = new THREE.Mesh(
          this.trackGeo(new THREE.CylinderGeometry(0.14, 0.28, 0.34, 16)),
          accentMat
        );
        skirt.position.y = 0.02;
        relic.add(skirt);

        const crown = new THREE.Mesh(
          this.trackGeo(new THREE.TorusGeometry(0.085, 0.028, 8, 14)),
          goldMat
        );
        crown.position.y = 0.24;
        relic.add(crown);

        const clapper = new THREE.Mesh(
          this.trackGeo(new THREE.SphereGeometry(0.075, 10, 10)),
          goldMat
        );
        clapper.position.y = -0.18;
        relic.add(clapper);
        break;
      }

      case 'treasure-locket': {
        const disc = new THREE.Mesh(
          this.trackGeo(new THREE.CylinderGeometry(0.25, 0.25, 0.09, 18)),
          goldMat
        );
        disc.rotation.x = Math.PI / 2;
        relic.add(disc);

        const jewel = new THREE.Mesh(
          this.trackGeo(new THREE.OctahedronGeometry(0.14, 0)),
          accentMat
        );
        jewel.scale.set(1, 1.15, 0.75);
        relic.add(jewel);

        const bail = new THREE.Mesh(
          this.trackGeo(new THREE.TorusGeometry(0.075, 0.022, 8, 14)),
          goldMat
        );
        bail.position.y = 0.3;
        relic.add(bail);
        break;
      }

      case 'treasure-crown':
      default: {
        const band = new THREE.Mesh(
          this.trackGeo(new THREE.CylinderGeometry(0.25, 0.23, 0.14, 18, 1, true)),
          goldMat
        );
        band.position.y = -0.05;
        relic.add(band);

        const ring = new THREE.Mesh(
          this.trackGeo(new THREE.TorusGeometry(0.24, 0.032, 8, 20)),
          goldMat
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.y = -0.11;
        relic.add(ring);

        const spireGeo = this.trackGeo(new THREE.ConeGeometry(0.058, 0.22, 6));
        const gemGeo = this.trackGeo(new THREE.OctahedronGeometry(0.055, 0));
        for (let i = 0; i < 6; i++) {
          const angle = (i / 6) * Math.PI * 2;
          const spire = new THREE.Mesh(spireGeo, goldMat);
          spire.position.set(Math.cos(angle) * 0.23, 0.11, Math.sin(angle) * 0.23);
          relic.add(spire);

          const jewel = new THREE.Mesh(gemGeo, accentMat);
          jewel.position.set(Math.cos(angle) * 0.25, -0.04, Math.sin(angle) * 0.25);
          relic.add(jewel);
        }
        break;
      }
    }

    return relic;
  }

  private buildParticlePool(): void {
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const material = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xffe478,
          transparent: true,
          opacity: 1,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      const mesh = new THREE.Mesh(this.particleGeo, material);
      mesh.visible = false;
      this.root.add(mesh);

      this.particles.push({
        mesh,
        material,
        active: false,
        age: 0,
        maxAge: 0.8,
        baseScale: 1,
        vx: 0,
        vy: 0,
        vz: 0,
        spinX: 0,
        spinY: 0,
        spinZ: 0,
      });
    }
  }

  private spawnBurst(
    x: number,
    y: number,
    z: number,
    count: number,
    primaryColor: number,
    secondaryColor: number
  ): void {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.particles.length;

      const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
      const horizSpeed = 1.4 + Math.random() * 2.9;

      p.active = true;
      p.age = 0;
      p.maxAge = 0.62 + Math.random() * 0.48;
      p.baseScale = 0.65 + Math.random() * 0.85;
      p.vx = Math.cos(angle) * horizSpeed;
      p.vy = 3.2 + Math.random() * 3.4;
      p.vz = Math.sin(angle) * horizSpeed;
      p.spinX = (Math.random() - 0.5) * 10;
      p.spinY = (Math.random() - 0.5) * 10;
      p.spinZ = (Math.random() - 0.5) * 10;

      const colorHex = i % 3 === 0 ? secondaryColor : primaryColor;
      p.material.color.setHex(colorHex);
      p.material.opacity = 1;

      p.mesh.position.set(
        x + (Math.random() - 0.5) * 0.25,
        y + (Math.random() - 0.5) * 0.2,
        z + (Math.random() - 0.5) * 0.25
      );
      p.mesh.scale.setScalar(p.baseScale);
      p.mesh.visible = true;
    }
  }

  public update(dt: number, elapsed: number, playerPos: THREE.Vector3): void {
    const clampedDt = Math.min(dt, 0.1);

    // 1. Animate & check gold coins
    for (const coin of this.coins) {
      if (coin.collected) continue;

      coin.spinner.rotation.y = elapsed * 2.15 + coin.phase;
      const bob = Math.sin(elapsed * 2.6 + coin.phase);
      coin.spinner.position.y = COIN_HOVER_HEIGHT + bob * 0.13;

      const haloScale = 0.92 + 0.14 * Math.sin(elapsed * 2.6 + coin.phase + 0.8);
      coin.groundHalo.scale.setScalar(haloScale);

      const dx = playerPos.x - coin.def.x;
      const dz = playerPos.z - coin.def.z;
      if (dx * dx + dz * dz <= COIN_PICKUP_RADIUS_SQ) {
        coin.collected = true;
        coin.group.visible = false;
        this.collectedCoinIds.add(coin.def.id);

        this.spawnBurst(
          coin.def.x,
          coin.baseY + COIN_HOVER_HEIGHT,
          coin.def.z,
          14,
          0xffe270,
          0xfff6c4
        );

        this.callbacks.onCoinCollected(coin.def, this.collectedCoinIds.size);
        this.checkAllComplete();
      }
    }

    // 2. Animate & check hidden Tudor treasure chests
    for (const treasure of this.treasures) {
      if (!treasure.found) {
        // Subtle pulsing golden beacon & rising ambient sparkles
        const pulse = 0.78 + 0.22 * Math.sin(elapsed * 2.4 + treasure.def.x);
        const beamMat = treasure.beaconBeam.material as THREE.MeshBasicMaterial;
        beamMat.opacity = 0.13 * pulse;

        treasure.beaconMotes.forEach((mote, i) => {
          const cycle = (elapsed * 0.55 + i * 0.25) % 1;
          const orbitAngle = elapsed * 1.4 + i * (Math.PI * 0.5);
          const orbitRadius = 0.22 + 0.22 * Math.sin(cycle * Math.PI);
          mote.position.set(
            Math.cos(orbitAngle) * orbitRadius,
            0.75 + cycle * 1.9,
            Math.sin(orbitAngle) * orbitRadius
          );
          const s = Math.sin(cycle * Math.PI) * 1.1;
          mote.scale.setScalar(Math.max(0.01, s));
          mote.rotation.y = elapsed * 3 + i;
        });

        // Proximity trigger to open chest
        const dx = playerPos.x - treasure.def.x;
        const dz = playerPos.z - treasure.def.z;
        if (dx * dx + dz * dz <= TREASURE_OPEN_RADIUS_SQ) {
          treasure.found = true;
          treasure.openProgress = 0;
          treasure.beaconGroup.visible = false;
          treasure.interiorGlow.visible = true;
          treasure.relicGroup.visible = true;
          this.foundTreasureIds.add(treasure.def.id);

          this.spawnBurst(
            treasure.def.x,
            treasure.baseY + 0.85,
            treasure.def.z,
            28,
            0xffdf6b,
            treasure.def.accentColor
          );

          this.callbacks.onTreasureFound(treasure.def, this.foundTreasureIds.size);
          this.checkAllComplete();
        }
      } else {
        // Smooth lid swing & rising relic animation
        if (treasure.openProgress < 1) {
          treasure.openProgress = Math.min(1, treasure.openProgress + clampedDt / TREASURE_OPEN_DURATION);
          const lidEase = easeOutBack(treasure.openProgress);
          treasure.lidPivot.rotation.x = Math.max(
            TREASURE_LID_OPEN_ANGLE - 0.14,
            TREASURE_LID_OPEN_ANGLE * lidEase
          );

          const relicEase = easeOutCubic(treasure.openProgress);
          treasure.relicGroup.position.y = 0.45 + 1.03 * relicEase;
          treasure.relicGroup.scale.setScalar(Math.max(0.01, relicEase));
        } else {
          treasure.lidPivot.rotation.x = TREASURE_LID_OPEN_ANGLE;
          treasure.relicGroup.position.y = 1.48 + Math.sin(elapsed * 2.2 + treasure.def.z) * 0.085;
          treasure.relicGroup.scale.setScalar(1);
        }

        treasure.relicGroup.rotation.y += clampedDt * 1.45;
      }
    }

    // 3. Update active burst particles
    for (const p of this.particles) {
      if (!p.active) continue;

      p.age += clampedDt;
      if (p.age >= p.maxAge) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }

      const lifeT = p.age / p.maxAge;
      p.vy += PARTICLE_GRAVITY * clampedDt;
      p.mesh.position.x += p.vx * clampedDt;
      p.mesh.position.y += p.vy * clampedDt;
      p.mesh.position.z += p.vz * clampedDt;

      p.mesh.rotation.x += p.spinX * clampedDt;
      p.mesh.rotation.y += p.spinY * clampedDt;
      p.mesh.rotation.z += p.spinZ * clampedDt;

      const scaleFactor =
        lifeT < 0.16 ? lifeT / 0.16 : Math.max(0.01, 1 - (lifeT - 0.16) / 0.84);
      p.mesh.scale.setScalar(p.baseScale * scaleFactor);
      p.material.opacity = Math.max(0, 1 - lifeT * lifeT);
    }
  }

  private checkAllComplete(): void {
    if (
      !this.allCompleteNotified &&
      this.collectedCoinIds.size === COINS.length &&
      this.foundTreasureIds.size === TREASURES.length
    ) {
      this.allCompleteNotified = true;
      this.callbacks.onAllComplete();
    }
  }

  public reset(): void {
    this.collectedCoinIds.clear();
    this.foundTreasureIds.clear();
    this.allCompleteNotified = false;

    for (const coin of this.coins) {
      coin.collected = false;
      coin.group.visible = true;
    }

    for (const treasure of this.treasures) {
      treasure.found = false;
      treasure.openProgress = 0;
      treasure.lidPivot.rotation.x = 0;
      treasure.beaconGroup.visible = true;
      treasure.interiorGlow.visible = false;
      treasure.relicGroup.visible = false;
      treasure.relicGroup.position.set(0, 0.45, 0);
      treasure.relicGroup.scale.setScalar(0.01);
    }

    for (const p of this.particles) {
      p.active = false;
      p.mesh.visible = false;
    }
  }

  public getCollectedCoinIds(): string[] {
    return Array.from(this.collectedCoinIds);
  }

  public getFoundTreasureIds(): string[] {
    return Array.from(this.foundTreasureIds);
  }

  public getRemainingCoins(): Array<{ id: string; x: number; z: number }> {
    const remaining: Array<{ id: string; x: number; z: number }> = [];
    for (const coin of this.coins) {
      if (!coin.collected) {
        remaining.push({ id: coin.def.id, x: coin.def.x, z: coin.def.z });
      }
    }
    return remaining;
  }

  public getTreasureStates(): Array<{ id: string; name: string; x: number; z: number; found: boolean }> {
    return this.treasures.map((t) => ({
      id: t.def.id,
      name: t.def.name,
      x: t.def.x,
      z: t.def.z,
      found: t.found,
    }));
  }

  public getNearestTreasureHint(playerPos: THREE.Vector3): string | null {
    let closestDistSq = TREASURE_HINT_RADIUS * TREASURE_HINT_RADIUS;
    let foundNear = false;

    for (const treasure of this.treasures) {
      if (treasure.found) continue;
      const dx = playerPos.x - treasure.def.x;
      const dz = playerPos.z - treasure.def.z;
      const distSq = dx * dx + dz * dz;
      if (distSq <= closestDistSq) {
        closestDistSq = distSq;
        foundNear = true;
      }
    }

    if (!foundNear) {
      return null;
    }

    if (closestDistSq <= TREASURE_CLOSE_HINT_RADIUS * TREASURE_CLOSE_HINT_RADIUS) {
      return 'A Tudor treasure gleams very close by...';
    }
    return 'Something gleams nearby...';
  }

  public dispose(): void {
    this.scene.remove(this.root);

    for (const geo of this.ownedGeometries) {
      geo.dispose();
    }
    this.ownedGeometries.clear();

    for (const mat of this.ownedMaterials) {
      mat.dispose();
    }
    this.ownedMaterials.clear();
  }
}
