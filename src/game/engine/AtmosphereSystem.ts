import * as THREE from 'three';
import { ESTATE_LAYOUT, PALETTE } from '../config';
import type { WorldAnimatedHandles } from '../types';

interface CloudEntry {
  mesh: THREE.Group;
  speed: number;
  baseY: number;
  phase: number;
}

interface ButterflyEntry {
  root: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  centerX: number;
  centerZ: number;
  baseY: number;
  radiusX: number;
  radiusZ: number;
  speed: number;
  phase: number;
  flapSpeed: number;
}

interface PollenData {
  basePositions: Float32Array;
  phases: Float32Array;
  speeds: Float32Array;
}

function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createSoftParticleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255, 246, 200, 1)');
    grad.addColorStop(0.4, 'rgba(255, 232, 160, 0.7)');
    grad.addColorStop(1, 'rgba(255, 224, 140, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class AtmosphereSystem {
  private readonly scene: THREE.Scene;
  private readonly root: THREE.Group;
  private readonly skyDome: THREE.Mesh;
  private readonly sunLight: THREE.DirectionalLight;
  private readonly fillLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly sunOffset = new THREE.Vector3(56, 72, 48);
  private readonly sunDir: THREE.Vector3;
  private readonly shadowFrustumSize = 116;
  private readonly shadowMapSize = 2048;

  private readonly clouds: CloudEntry[] = [];
  private readonly butterflies: ButterflyEntry[] = [];
  private readonly pollenPoints: THREE.Points;
  private readonly pollenData: PollenData;
  private readonly disposables: Array<{ dispose: () => void }> = [];

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.root = new THREE.Group();
    this.root.name = 'AtmosphereRoot';
    this.sunDir = this.sunOffset.clone().normalize();

    // 1. Warm atmospheric miniature-world fog
    scene.background = new THREE.Color(PALETTE.skyHorizon);
    scene.fog = new THREE.FogExp2(PALETTE.fogColor, 0.0042);

    // 2. Golden-hour vertical gradient sky dome with soft sun glow
    const skyGeo = new THREE.SphereGeometry(235, 32, 20);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTopColor: { value: new THREE.Color(PALETTE.skyTop) },
        uHorizonColor: { value: new THREE.Color(PALETTE.skyHorizon) },
        uSunColor: { value: new THREE.Color(0xfff4d4) },
        uSunDir: { value: this.sunDir.clone() },
      },
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunColor;
        uniform vec3 uSunDir;
        varying vec3 vWorldDir;

        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = clamp(dir.y, 0.0, 1.0);
          float grad = pow(h, 0.58);
          vec3 col = mix(uHorizonColor, uTopColor, grad);

          // Soft warm afternoon sun halo & disc
          float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
          float halo = pow(sunDot, 10.0) * 0.36;
          float disc = smoothstep(0.994, 0.9985, sunDot) * 0.85;
          col += uSunColor * (halo + disc);

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.skyDome.renderOrder = -1;
    this.root.add(this.skyDome);
    this.disposables.push(skyGeo, skyMat);

    // 3. Golden-hour lighting rig
    this.hemiLight = new THREE.HemisphereLight(PALETTE.hemiSky, PALETTE.hemiGround, 0.95);
    this.root.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(PALETTE.sunLight, 1.85);
    this.sunLight.position.copy(this.sunOffset);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(this.shadowMapSize, this.shadowMapSize);
    const halfF = this.shadowFrustumSize * 0.5;
    this.sunLight.shadow.camera.left = -halfF;
    this.sunLight.shadow.camera.right = halfF;
    this.sunLight.shadow.camera.top = halfF;
    this.sunLight.shadow.camera.bottom = -halfF;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 220;
    this.sunLight.shadow.bias = -0.00045;
    this.sunLight.shadow.normalBias = 0.035;
    this.root.add(this.sunLight);
    this.root.add(this.sunLight.target);

    // Subtle warm bounce/fill directional light from opposite side without shadows
    this.fillLight = new THREE.DirectionalLight(0xffe6c2, 0.42);
    this.fillLight.position.set(-48, 36, -42);
    this.root.add(this.fillLight);

    // 4. 12 stylised puffy low-poly white-cream clouds drifting overhead
    const rand = seededRandom(55123);
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xfffbf2,
      emissive: 0xffe6c8,
      emissiveIntensity: 0.16,
      roughness: 0.95,
      metalness: 0.0,
      fog: true,
    });
    const puffGeo = new THREE.DodecahedronGeometry(1, 1);
    this.disposables.push(cloudMat, puffGeo);

    for (let i = 0; i < 12; i++) {
      const cloud = new THREE.Group();
      const lobes = 4 + Math.floor(rand() * 3);
      for (let l = 0; l < lobes; l++) {
        const puff = new THREE.Mesh(puffGeo, cloudMat);
        const rx = (l - (lobes - 1) * 0.5) * 3.0 + (rand() - 0.5) * 1.2;
        const ry = (rand() - 0.25) * 1.4;
        const rz = (rand() - 0.5) * 2.6;
        const s = 2.6 + rand() * 2.2;
        puff.position.set(rx, ry, rz);
        puff.scale.set(s * 1.25, s * 0.68, s * 0.95);
        cloud.add(puff);
      }

      const cx = -135 + (i / 12) * 270 + (rand() - 0.5) * 18;
      const cy = 44 + rand() * 18;
      const cz = -105 + rand() * 210;
      cloud.position.set(cx, cy, cz);
      cloud.rotation.y = rand() * Math.PI * 2;
      this.root.add(cloud);

      this.clouds.push({
        mesh: cloud,
        speed: 0.85 + rand() * 0.75,
        baseY: cy,
        phase: rand() * Math.PI * 2,
      });
    }

    // 5. 18 fluttering pastel butterflies over West Gardens, Walled Garden & SW Meadow
    const wingGeo = new THREE.PlaneGeometry(0.18, 0.14);
    const wingColors = [0xfff6dc, 0xffe37d, 0xa8dcff, 0xffc8dc];
    const wingMats = wingColors.map(
      (c) =>
        new THREE.MeshBasicMaterial({
          color: c,
          side: THREE.DoubleSide,
        }),
    );
    this.disposables.push(wingGeo, ...wingMats);

    const gardenZones: Array<{ x: number; z: number; rx: number; rz: number }> = [
      { x: -46, z: 0, rx: 14, rz: 14 }, // West Formal Gardens
      { x: 0, z: -50, rx: 16, rz: 12 }, // North Walled Garden
      { x: -40, z: 42, rx: 16, rz: 14 }, // South-West Meadow
    ];

    for (let i = 0; i < 18; i++) {
      const zone = gardenZones[i % gardenZones.length];
      const mat = wingMats[i % wingMats.length];
      const bRoot = new THREE.Group();

      const leftWing = new THREE.Mesh(wingGeo, mat);
      leftWing.position.x = -0.09;
      leftWing.rotation.x = Math.PI / 2;

      const rightWing = new THREE.Mesh(wingGeo, mat);
      rightWing.position.x = 0.09;
      rightWing.rotation.x = Math.PI / 2;

      bRoot.add(leftWing, rightWing);
      this.root.add(bRoot);

      this.butterflies.push({
        root: bRoot,
        leftWing,
        rightWing,
        centerX: zone.x + (rand() - 0.5) * zone.rx,
        centerZ: zone.z + (rand() - 0.5) * zone.rz,
        baseY: 1.05 + rand() * 1.45,
        radiusX: 1.6 + rand() * 2.8,
        radiusZ: 1.6 + rand() * 2.8,
        speed: 0.55 + rand() * 0.55,
        phase: rand() * Math.PI * 2,
        flapSpeed: 16 + rand() * 7,
      });
    }

    // 6. 90 floating sunlit golden pollen motes
    const moteCount = 90;
    const positions = new Float32Array(moteCount * 3);
    const basePositions = new Float32Array(moteCount * 3);
    const phases = new Float32Array(moteCount);
    const speeds = new Float32Array(moteCount);

    for (let i = 0; i < moteCount; i++) {
      const px = (rand() - 0.5) * 140;
      const py = 0.8 + rand() * 8.0;
      const pz = (rand() - 0.5) * 140;
      positions[i * 3] = px;
      positions[i * 3 + 1] = py;
      positions[i * 3 + 2] = pz;
      basePositions[i * 3] = px;
      basePositions[i * 3 + 1] = py;
      basePositions[i * 3 + 2] = pz;
      phases[i] = rand() * Math.PI * 2;
      speeds[i] = 0.35 + rand() * 0.45;
    }

    const pollenGeo = new THREE.BufferGeometry();
    pollenGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const pollenTex = createSoftParticleTexture();
    const pollenMat = new THREE.PointsMaterial({
      color: 0xffe9a6,
      map: pollenTex,
      size: 0.38,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.pollenPoints = new THREE.Points(pollenGeo, pollenMat);
    this.pollenData = { basePositions, phases, speeds };
    this.root.add(this.pollenPoints);
    this.disposables.push(pollenGeo, pollenMat, pollenTex);

    scene.add(this.root);
  }

  public update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    animated: WorldAnimatedHandles,
  ): void {
    // Keep sky dome centered on player so the horizon feels limitless
    this.skyDome.position.set(playerPos.x, 0, playerPos.z);

    // Gently track directional sun shadow frustum around player, snapped to texel increments
    const texelWorldSize = this.shadowFrustumSize / this.shadowMapSize;
    const snapStep = texelWorldSize * 8; // Coarse texel-aligned snap prevents any shadow swimming
    const targetX = Math.round(playerPos.x / snapStep) * snapStep;
    const targetZ = Math.round(playerPos.z / snapStep) * snapStep;
    this.sunLight.target.position.set(targetX, 0, targetZ);
    this.sunLight.position.set(
      targetX + this.sunOffset.x,
      this.sunOffset.y,
      targetZ + this.sunOffset.z,
    );
    this.sunLight.target.updateMatrixWorld();

    // 1. Drift stylised puffy clouds across the Suffolk sky
    for (const c of this.clouds) {
      c.mesh.position.x += c.speed * dt;
      if (c.mesh.position.x > 145) {
        c.mesh.position.x = -145;
      }
      c.mesh.position.y = c.baseY + Math.sin(elapsed * 0.35 + c.phase) * 0.45;
    }

    // 2. Flutter pastel butterflies over the gardens & meadow
    for (const b of this.butterflies) {
      const t = elapsed * b.speed + b.phase;
      const nx = b.centerX + Math.cos(t) * b.radiusX;
      const nz = b.centerZ + Math.sin(t * 1.5) * b.radiusZ;
      const ny = b.baseY + Math.sin(t * 2.8) * 0.35;

      const dx = nx - b.root.position.x;
      const dz = nz - b.root.position.z;
      b.root.position.set(nx, ny, nz);
      if (dx * dx + dz * dz > 1e-6) {
        b.root.rotation.y = Math.atan2(dx, dz);
      }

      const flap = Math.sin(elapsed * b.flapSpeed + b.phase) * 0.92;
      b.leftWing.rotation.y = flap;
      b.rightWing.rotation.y = -flap;
    }

    // 3. Drift golden afternoon pollen motes
    const posAttr = this.pollenPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    const { basePositions, phases, speeds } = this.pollenData;
    const count = phases.length;
    for (let i = 0; i < count; i++) {
      const p = elapsed * speeds[i] + phases[i];
      arr[i * 3] = basePositions[i * 3] + Math.sin(p) * 1.4;
      arr[i * 3 + 1] = basePositions[i * 3 + 1] + Math.cos(p * 0.85) * 0.65;
      arr[i * 3 + 2] = basePositions[i * 3 + 2] + Math.cos(p * 0.7) * 1.4;
    }
    posAttr.needsUpdate = true;

    // 4. Shimmer ornamental lake water surface
    if (animated.waterMesh) {
      animated.waterMesh.position.y =
        ESTATE_LAYOUT.lake.waterY + Math.sin(elapsed * 1.4) * 0.018;
      const waterMat = animated.waterMesh.material;
      if (waterMat instanceof THREE.MeshStandardMaterial && waterMat.map) {
        waterMat.map.offset.x = (elapsed * 0.014) % 1;
        waterMat.map.offset.y = Math.sin(elapsed * 0.35) * 0.035;
      }
    }

    // 5. Animate courtyard fountain arcing water droplets & splash ring
    if (animated.fountainStreams) {
      for (const child of animated.fountainStreams.children) {
        const data = child.userData as {
          kind?: string;
          angle?: number;
          phase?: number;
          tier?: string;
        };
        if (data.kind === 'arc' && data.angle !== undefined && data.phase !== undefined) {
          const u = (elapsed * 0.95 + data.phase) % 1;
          const isUpper = data.tier === 'upper';
          const startR = isUpper ? 0.16 : 0.72;
          const endR = isUpper ? 1.05 : 1.56;
          const startY = isUpper ? 3.1 : 2.02;
          const peakBoost = isUpper ? 0.52 : 0.32;
          const endY = 0.64;

          const r = startR + (endR - startR) * u;
          const y = startY + (endY - startY) * (u * u) + Math.sin(u * Math.PI) * peakBoost;
          child.position.set(Math.cos(data.angle) * r, y, Math.sin(data.angle) * r);
          const s = 0.75 + Math.sin(u * Math.PI) * 0.5;
          child.scale.setScalar(s);
        } else if (data.kind === 'ring') {
          const pulse = 0.94 + Math.sin(elapsed * 3.8) * 0.08;
          child.scale.set(pulse, pulse, 1);
        }
      }
    }

    // 6. Glide the 3 white swans smoothly along safe paths on the lake
    const waterY = ESTATE_LAYOUT.lake.waterY;
    for (let i = 0; i < animated.swans.length; i++) {
      const swan = animated.swans[i];
      let nx = swan.position.x;
      let nz = swan.position.z;

      if (i === 0) {
        // North-west lake cove smooth ellipse (clear of jetty & island)
        const a = elapsed * 0.22;
        nx = 34.5 + Math.cos(a) * 5.0;
        nz = 35.5 + Math.sin(a) * 3.5;
      } else if (i === 1) {
        // South-west bay graceful figure-8
        const a = elapsed * 0.18 + 1.4;
        nx = 37.5 + Math.cos(a) * 6.8;
        nz = 55.5 + Math.sin(a * 2) * 3.1;
      } else {
        // Eastern bay calm ellipse (clear of Willow Island)
        const a = elapsed * 0.2 + 2.8;
        nx = 64.8 + Math.cos(a) * 2.8;
        nz = 46.0 + Math.sin(a) * 6.5;
      }

      const dx = nx - swan.position.x;
      const dz = nz - swan.position.z;
      swan.position.set(nx, waterY + Math.sin(elapsed * 2.2 + i * 2.0) * 0.025, nz);
      if (dx * dx + dz * dz > 1e-8) {
        swan.rotation.y = Math.atan2(dx, dz);
      }
      swan.rotation.z = Math.sin(elapsed * 1.8 + i) * 0.035;
    }

    // 7. Gently sway trees & willows in the Suffolk afternoon breeze
    for (let i = 0; i < animated.treesToSway.length; i++) {
      const canopy = animated.treesToSway[i];
      const phase = i * 0.87;
      canopy.rotation.z = Math.sin(elapsed * 1.15 + phase) * 0.028;
      canopy.rotation.x = Math.cos(elapsed * 0.9 + phase * 1.3) * 0.018;
    }

    // 8. Gently turn the gilded Gatehouse weathervane in shifting breezes
    if (animated.weathervane) {
      animated.weathervane.rotation.y =
        0.65 + Math.sin(elapsed * 0.45) * 0.42 + Math.sin(elapsed * 0.19) * 0.25;
    }
  }

  public dispose(): void {
    this.scene.remove(this.root);
    this.scene.fog = null;
    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables.length = 0;
  }
}
