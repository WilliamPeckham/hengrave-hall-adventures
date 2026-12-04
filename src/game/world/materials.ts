import * as THREE from 'three';
import { PALETTE } from '../config';

export interface WorldMaterials {
  // Architectural materials
  limestone: THREE.MeshStandardMaterial;
  limestoneTrim: THREE.MeshStandardMaterial;
  limestoneShadow: THREE.MeshStandardMaterial;
  tudorBrick: THREE.MeshStandardMaterial;
  tudorBrickDark: THREE.MeshStandardMaterial;
  flintStone: THREE.MeshStandardMaterial;
  roofSlate: THREE.MeshStandardMaterial;
  roofTerracotta: THREE.MeshStandardMaterial;
  cupolaLead: THREE.MeshStandardMaterial;
  goldFinial: THREE.MeshStandardMaterial;
  windowGlass: THREE.MeshStandardMaterial;
  windowWarmGlow: THREE.MeshStandardMaterial;
  oakWood: THREE.MeshStandardMaterial;
  oakWoodLight: THREE.MeshStandardMaterial;
  darkIron: THREE.MeshStandardMaterial;
  terracottaPot: THREE.MeshStandardMaterial;
  heraldicCrimson: THREE.MeshStandardMaterial;
  stainedGlassWarm: THREE.MeshStandardMaterial;
  stainedGlassCobalt: THREE.MeshStandardMaterial;

  // Ground & water
  lawn: THREE.MeshStandardMaterial;
  meadow: THREE.MeshStandardMaterial;
  gravel: THREE.MeshStandardMaterial;
  courtyardCobble: THREE.MeshStandardMaterial;
  lakeWater: THREE.MeshStandardMaterial;
  lakeBed: THREE.MeshStandardMaterial;
  fountainWater: THREE.MeshStandardMaterial;
  waterDroplet: THREE.MeshStandardMaterial;

  // Foliage & flowers
  hedge: THREE.MeshStandardMaterial;
  cypress: THREE.MeshStandardMaterial;
  oakCanopy1: THREE.MeshStandardMaterial;
  oakCanopy2: THREE.MeshStandardMaterial;
  oakCanopy3: THREE.MeshStandardMaterial;
  willowCanopy: THREE.MeshStandardMaterial;
  blossomCream: THREE.MeshStandardMaterial;
  blossomPink: THREE.MeshStandardMaterial;
  bark: THREE.MeshStandardMaterial;
  birchBark: THREE.MeshStandardMaterial;
  rosePink: THREE.MeshStandardMaterial;
  roseCream: THREE.MeshStandardMaterial;
  lavender: THREE.MeshStandardMaterial;
  marigold: THREE.MeshStandardMaterial;
  reedGreen: THREE.MeshStandardMaterial;
  lilyPad: THREE.MeshStandardMaterial;

  // Props & details
  swanWhite: THREE.MeshStandardMaterial;
  swanBeak: THREE.MeshStandardMaterial;
  lanternGlow: THREE.MeshStandardMaterial;
  croquetWhite: THREE.MeshStandardMaterial;
  croquetRed: THREE.MeshStandardMaterial;
  croquetBlue: THREE.MeshStandardMaterial;
  croquetYellow: THREE.MeshStandardMaterial;
  croquetBlack: THREE.MeshStandardMaterial;

  /** Textures kept for animation / disposal */
  lakeWaterTexture: THREE.CanvasTexture;
  dispose: () => void;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvasTexture(
  size: number,
  draw: (ctx: CanvasRenderingContext2D, size: number) => void,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    draw(ctx, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createLimestoneTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(
    512,
    (ctx, s) => {
      const rand = mulberry32(1525);
      // Warm honey-cream base mortar
      ctx.fillStyle = '#d3c4a7';
      ctx.fillRect(0, 0, s, s);

      const rows = 8;
      const cols = 4;
      const rowH = s / rows;
      const colW = s / cols;
      const mortar = 3;

      for (let r = 0; r < rows; r++) {
        const offset = (r % 2) * (colW * 0.5);
        for (let c = -1; c <= cols; c++) {
          const x = c * colW + offset;
          const y = r * rowH;
          const v = Math.floor((rand() - 0.5) * 14);
          const red = Math.min(255, Math.max(0, 235 + v));
          const green = Math.min(255, Math.max(0, 224 + v - 1));
          const blue = Math.min(255, Math.max(0, 200 + v - 2));
          ctx.fillStyle = `rgb(${red},${green},${blue})`;
          ctx.fillRect(x + mortar * 0.5, y + mortar * 0.5, colW - mortar, rowH - mortar);

          // Subtle top bevel highlight
          ctx.fillStyle = 'rgba(255, 250, 240, 0.25)';
          ctx.fillRect(x + mortar * 0.5, y + mortar * 0.5, colW - mortar, 2.5);
          // Subtle bottom shadow
          ctx.fillStyle = 'rgba(130, 112, 85, 0.14)';
          ctx.fillRect(x + mortar * 0.5, y + rowH - mortar * 0.5 - 2.5, colW - mortar, 2.5);
        }
      }

      // Fine warm stone grain
      for (let i = 0; i < 1600; i++) {
        const px = rand() * s;
        const py = rand() * s;
        ctx.fillStyle = rand() > 0.5 ? 'rgba(150,132,102,0.09)' : 'rgba(255,252,244,0.12)';
        ctx.fillRect(px, py, 2, 2);
      }
    },
    2,
    2,
  );
}

function createTudorBrickTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(
    512,
    (ctx, s) => {
      const rand = mulberry32(1538);
      // Warm cream-sand lime mortar
      ctx.fillStyle = '#d6c6ae';
      ctx.fillRect(0, 0, s, s);

      const rows = 14;
      const cols = 6;
      const rowH = s / rows;
      const colW = s / cols;
      const mortar = 3.2;

      for (let r = 0; r < rows; r++) {
        const offset = (r % 2) * (colW * 0.5);
        for (let c = -1; c <= cols; c++) {
          const x = c * colW + offset;
          const y = r * rowH;
          const tone = rand();
          let red = 186;
          let green = 104;
          let blue = 78;
          if (tone < 0.22) {
            red = 158;
            green = 84;
            blue = 64;
          } else if (tone > 0.78) {
            red = 201;
            green = 118;
            blue = 86;
          } else {
            const j = Math.floor((rand() - 0.5) * 16);
            red += j;
            green += Math.floor(j * 0.6);
            blue += Math.floor(j * 0.5);
          }
          ctx.fillStyle = `rgb(${red},${green},${blue})`;
          ctx.fillRect(x + mortar * 0.5, y + mortar * 0.5, colW - mortar, rowH - mortar);

          ctx.fillStyle = 'rgba(255, 224, 196, 0.14)';
          ctx.fillRect(x + mortar * 0.5, y + mortar * 0.5, colW - mortar, 2);
        }
      }

      for (let i = 0; i < 1400; i++) {
        ctx.fillStyle = rand() > 0.5 ? 'rgba(70,30,20,0.08)' : 'rgba(245,220,195,0.08)';
        ctx.fillRect(rand() * s, rand() * s, 2.5, 2);
      }
    },
    2,
    2,
  );
}

function createFlintTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(
    512,
    (ctx, s) => {
      const rand = mulberry32(1086);
      // Warm Suffolk lime mortar background
      ctx.fillStyle = '#c8beaa';
      ctx.fillRect(0, 0, s, s);

      const rows = 14;
      const cols = 12;
      const cellH = s / rows;
      const cellW = s / cols;

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const cx = (c + 0.5 + (rand() - 0.5) * 0.34) * cellW;
          const cy = (r + 0.5 + (rand() - 0.5) * 0.34) * cellH;
          const rx = cellW * (0.32 + rand() * 0.16);
          const ry = cellH * (0.30 + rand() * 0.16);
          const rot = (rand() - 0.5) * 0.6;

          const shade = rand();
          let fill = '#7e7b74';
          if (shade < 0.25) fill = '#5f6162';
          else if (shade < 0.55) fill = '#878379';
          else if (shade < 0.8) fill = '#a19888';
          else fill = '#6e6a63';

          // Wrap-safe drawing across edges
          for (const ox of [-s, 0, s]) {
            for (const oy of [-s, 0, s]) {
              const px = cx + ox;
              const py = cy + oy;
              if (px < -rx * 2 || px > s + rx * 2 || py < -ry * 2 || py > s + ry * 2) continue;
              ctx.save();
              ctx.translate(px, py);
              ctx.rotate(rot);
              ctx.fillStyle = fill;
              ctx.beginPath();
              ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
              ctx.fill();

              // Subtle flint sheen highlight
              ctx.fillStyle = 'rgba(245, 240, 228, 0.22)';
              ctx.beginPath();
              ctx.ellipse(-rx * 0.22, -ry * 0.22, rx * 0.42, ry * 0.32, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }
          }
        }
      }
    },
    2,
    2,
  );
}

function createCourtyardCobbleTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(
    512,
    (ctx, s) => {
      const rand = mulberry32(1540);
      ctx.fillStyle = '#9e9381';
      ctx.fillRect(0, 0, s, s);

      const rows = 10;
      const cols = 10;
      const rw = s / cols;
      const rh = s / rows;
      const gap = 3.5;

      for (let r = 0; r < rows; r++) {
        const offset = (r % 2) * (rw * 0.5);
        for (let c = -1; c <= cols; c++) {
          const x = c * rw + offset;
          const y = r * rh;
          const delta = Math.floor((rand() - 0.5) * 20);
          const rr = 204 + delta;
          const gg = 192 + delta;
          const bb = 170 + delta;
          ctx.fillStyle = `rgb(${rr},${gg},${bb})`;

          const bx = x + gap * 0.5;
          const by = y + gap * 0.5;
          const bw = rw - gap;
          const bh = rh - gap;
          const rad = 5;

          ctx.beginPath();
          ctx.roundRect(bx, by, bw, bh, rad);
          ctx.fill();

          ctx.fillStyle = 'rgba(255, 250, 238, 0.24)';
          ctx.fillRect(bx + 3, by + 2, bw - 6, 3);
        }
      }
    },
    7,
    5,
  );
}

function createLawnTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(
    512,
    (ctx, s) => {
      const rand = mulberry32(2026);
      ctx.fillStyle = '#6ea558';
      ctx.fillRect(0, 0, s, s);

      // Subtle English garden mowing stripes
      const stripes = 8;
      const sw = s / stripes;
      for (let i = 0; i < stripes; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(130, 184, 96, 0.26)' : 'rgba(72, 122, 56, 0.16)';
        ctx.fillRect(i * sw, 0, sw, s);
      }

      // Soft organic dapple & tiny clover/blade hints
      for (let i = 0; i < 3200; i++) {
        const x = rand() * s;
        const y = rand() * s;
        const light = rand() > 0.45;
        ctx.fillStyle = light ? 'rgba(155, 206, 112, 0.18)' : 'rgba(56, 98, 44, 0.14)';
        ctx.fillRect(x, y, 2 + rand() * 3, 2 + rand() * 3);
      }
    },
    26,
    26,
  );
}

function createGravelTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(
    512,
    (ctx, s) => {
      const rand = mulberry32(8844);
      ctx.fillStyle = '#dccaa8';
      ctx.fillRect(0, 0, s, s);

      // Subtle raked warmth
      for (let i = 0; i < 4200; i++) {
        const x = rand() * s;
        const y = rand() * s;
        const r = 1.2 + rand() * 2.4;
        const t = rand();
        if (t < 0.35) ctx.fillStyle = 'rgba(248, 240, 220, 0.42)';
        else if (t < 0.7) ctx.fillStyle = 'rgba(182, 158, 122, 0.38)';
        else ctx.fillStyle = 'rgba(156, 136, 108, 0.26)';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    10,
    10,
  );
}

function createSlateRoofTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(
    256,
    (ctx, s) => {
      const rand = mulberry32(4112);
      ctx.fillStyle = '#4e5560';
      ctx.fillRect(0, 0, s, s);

      const rows = 12;
      const cols = 8;
      const rw = s / cols;
      const rh = s / rows;
      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * (rw * 0.5);
        for (let c = -1; c <= cols; c++) {
          const v = Math.floor((rand() - 0.5) * 14);
          ctx.fillStyle = `rgb(${88 + v},${95 + v},${106 + v})`;
          ctx.fillRect(c * rw + off + 1, r * rh + 1, rw - 2, rh - 2);
        }
      }
    },
    3,
    2,
  );
}

function createLakeWaterTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(
    512,
    (ctx, s) => {
      const rand = mulberry32(7711);
      ctx.fillStyle = '#4ca6b8';
      ctx.fillRect(0, 0, s, s);

      // Soft stylised sun-dappled ripples
      for (let i = 0; i < 95; i++) {
        const x = rand() * s;
        const y = rand() * s;
        const w = 22 + rand() * 48;
        const h = 4 + rand() * 7;
        const col = rand() > 0.4 ? 'rgba(176, 236, 242, 0.24)' : 'rgba(38, 118, 142, 0.22)';
        ctx.fillStyle = col;
        for (const ox of [-s, 0, s]) {
          ctx.beginPath();
          ctx.ellipse(x + ox, y, w * 0.5, h * 0.5, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    },
    3,
    3,
  );
}

export function createWorldMaterials(): WorldMaterials {
  const limestoneTex = createLimestoneTexture();
  const tudorBrickTex = createTudorBrickTexture();
  const flintTex = createFlintTexture();
  const courtyardCobbleTex = createCourtyardCobbleTexture();
  const lawnTex = createLawnTexture();
  const gravelTex = createGravelTexture();
  const slateRoofTex = createSlateRoofTexture();
  const lakeWaterTexture = createLakeWaterTexture();

  const textures: THREE.Texture[] = [
    limestoneTex,
    tudorBrickTex,
    flintTex,
    courtyardCobbleTex,
    lawnTex,
    gravelTex,
    slateRoofTex,
    lakeWaterTexture,
  ];

  const materials: THREE.Material[] = [];
  const reg = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const limestone = reg(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: limestoneTex,
      roughness: 0.86,
      metalness: 0.02,
    }),
  );

  const limestoneTrim = reg(
    new THREE.MeshStandardMaterial({
      color: PALETTE.limestoneTrim,
      roughness: 0.82,
      metalness: 0.02,
    }),
  );

  const limestoneShadow = reg(
    new THREE.MeshStandardMaterial({
      color: PALETTE.limestoneShadow,
      roughness: 0.88,
      metalness: 0.02,
    }),
  );

  const tudorBrick = reg(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tudorBrickTex,
      roughness: 0.88,
      metalness: 0.02,
    }),
  );

  const tudorBrickDark = reg(
    new THREE.MeshStandardMaterial({
      color: PALETTE.tudorBrickDark,
      roughness: 0.9,
      metalness: 0.02,
    }),
  );

  const flintStone = reg(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: flintTex,
      roughness: 0.9,
      metalness: 0.04,
    }),
  );

  const roofSlate = reg(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: slateRoofTex,
      roughness: 0.78,
      metalness: 0.08,
    }),
  );

  const roofTerracotta = reg(
    new THREE.MeshStandardMaterial({
      color: PALETTE.roofTerracotta,
      roughness: 0.84,
      metalness: 0.03,
    }),
  );

  const cupolaLead = reg(
    new THREE.MeshStandardMaterial({
      color: PALETTE.cupolaLead,
      roughness: 0.56,
      metalness: 0.28,
    }),
  );

  const goldFinial = reg(
    new THREE.MeshStandardMaterial({
      color: PALETTE.goldFinial,
      emissive: 0x6b470c,
      emissiveIntensity: 0.22,
      roughness: 0.3,
      metalness: 0.78,
    }),
  );

  const windowGlass = reg(
    new THREE.MeshStandardMaterial({
      color: PALETTE.windowGlass,
      emissive: 0x302410,
      emissiveIntensity: 0.22,
      roughness: 0.28,
      metalness: 0.22,
    }),
  );

  const windowWarmGlow = reg(
    new THREE.MeshStandardMaterial({
      color: PALETTE.windowWarmGlow,
      emissive: 0xf4bd64,
      emissiveIntensity: 0.55,
      roughness: 0.32,
      metalness: 0.1,
    }),
  );

  const oakWood = reg(
    new THREE.MeshStandardMaterial({
      color: PALETTE.oakWood,
      roughness: 0.86,
      metalness: 0.02,
    }),
  );

  const oakWoodLight = reg(
    new THREE.MeshStandardMaterial({
      color: 0x9c724c,
      roughness: 0.84,
      metalness: 0.02,
    }),
  );

  const darkIron = reg(
    new THREE.MeshStandardMaterial({
      color: PALETTE.darkIron,
      roughness: 0.52,
      metalness: 0.58,
    }),
  );

  const terracottaPot = reg(
    new THREE.MeshStandardMaterial({
      color: 0xc26e4b,
      roughness: 0.82,
      metalness: 0.02,
    }),
  );

  const heraldicCrimson = reg(
    new THREE.MeshStandardMaterial({
      color: 0x9e3438,
      roughness: 0.72,
      metalness: 0.08,
    }),
  );

  const stainedGlassWarm = reg(
    new THREE.MeshStandardMaterial({
      color: 0xd99b43,
      emissive: 0x9c5a18,
      emissiveIntensity: 0.45,
      roughness: 0.3,
      metalness: 0.15,
    }),
  );

  const stainedGlassCobalt = reg(
    new THREE.MeshStandardMaterial({
      color: 0x4573b3,
      emissive: 0x24427a,
      emissiveIntensity: 0.38,
      roughness: 0.3,
      metalness: 0.15,
    }),
  );

  const lawn = reg(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: lawnTex,
      roughness: 0.92,
      metalness: 0.0,
    }),
  );

  const meadow = reg(
    new THREE.MeshStandardMaterial({
      color: PALETTE.meadowGrass,
      roughness: 0.92,
      metalness: 0.0,
    }),
  );

  const gravel = reg(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: gravelTex,
      roughness: 0.92,
      metalness: 0.0,
    }),
  );

  const courtyardCobble = reg(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: courtyardCobbleTex,
      roughness: 0.86,
      metalness: 0.02,
    }),
  );

  const lakeWater = reg(
    new THREE.MeshStandardMaterial({
      color: 0xe6f8fa,
      map: lakeWaterTexture,
      roughness: 0.24,
      metalness: 0.14,
      transparent: true,
      opacity: 0.86,
    }),
  );

  const lakeBed = reg(
    new THREE.MeshStandardMaterial({
      color: PALETTE.lakeDeep,
      roughness: 0.95,
      metalness: 0.0,
    }),
  );

  const fountainWater = reg(
    new THREE.MeshStandardMaterial({
      color: 0x62cad8,
      emissive: 0x1b6d7c,
      emissiveIntensity: 0.32,
      roughness: 0.22,
      metalness: 0.1,
      transparent: true,
      opacity: 0.88,
    }),
  );

  const waterDroplet = reg(
    new THREE.MeshStandardMaterial({
      color: 0xd9f8ff,
      emissive: 0x7fd8ec,
      emissiveIntensity: 0.45,
      roughness: 0.2,
      metalness: 0.05,
      transparent: true,
      opacity: 0.82,
    }),
  );

  const hedge = reg(
    new THREE.MeshStandardMaterial({
      color: PALETTE.hedgeGreen,
      roughness: 0.9,
      metalness: 0.0,
    }),
  );

  const cypress = reg(
    new THREE.MeshStandardMaterial({
      color: PALETTE.cypressGreen,
      roughness: 0.88,
      metalness: 0.0,
    }),
  );

  const oakCanopy1 = reg(
    new THREE.MeshStandardMaterial({
      color: PALETTE.oakCanopy1,
      roughness: 0.88,
      metalness: 0.0,
    }),
  );

  const oakCanopy2 = reg(
    new THREE.MeshStandardMaterial({
      color: PALETTE.oakCanopy2,
      roughness: 0.88,
      metalness: 0.0,
    }),
  );

  const oakCanopy3 = reg(
    new THREE.MeshStandardMaterial({
      color: PALETTE.oakCanopy3,
      roughness: 0.9,
      metalness: 0.0,
    }),
  );

  const willowCanopy = reg(
    new THREE.MeshStandardMaterial({
      color: PALETTE.willowCanopy,
      roughness: 0.88,
      metalness: 0.0,
    }),
  );

  const blossomCream = reg(
    new THREE.MeshStandardMaterial({
      color: 0xfff3df,
      roughness: 0.84,
      metalness: 0.0,
    }),
  );

  const blossomPink = reg(
    new THREE.MeshStandardMaterial({
      color: 0xf7bfd0,
      roughness: 0.84,
      metalness: 0.0,
    }),
  );

  const bark = reg(
    new THREE.MeshStandardMaterial({
      color: 0x6b4f3a,
      roughness: 0.94,
      metalness: 0.0,
    }),
  );

  const birchBark = reg(
    new THREE.MeshStandardMaterial({
      color: 0xe3ddd2,
      roughness: 0.88,
      metalness: 0.0,
    }),
  );

  const rosePink = reg(
    new THREE.MeshStandardMaterial({
      color: PALETTE.rosePink,
      roughness: 0.78,
      metalness: 0.0,
    }),
  );

  const roseCream = reg(
    new THREE.MeshStandardMaterial({
      color: PALETTE.roseCream,
      roughness: 0.78,
      metalness: 0.0,
    }),
  );

  const lavender = reg(
    new THREE.MeshStandardMaterial({
      color: PALETTE.lavender,
      roughness: 0.82,
      metalness: 0.0,
    }),
  );

  const marigold = reg(
    new THREE.MeshStandardMaterial({
      color: PALETTE.marigold,
      roughness: 0.78,
      metalness: 0.0,
    }),
  );

  const reedGreen = reg(
    new THREE.MeshStandardMaterial({
      color: 0x4f7d3f,
      roughness: 0.88,
      metalness: 0.0,
    }),
  );

  const lilyPad = reg(
    new THREE.MeshStandardMaterial({
      color: 0x4f9147,
      roughness: 0.74,
      metalness: 0.02,
    }),
  );

  const swanWhite = reg(
    new THREE.MeshStandardMaterial({
      color: 0xfbf8f1,
      roughness: 0.72,
      metalness: 0.02,
    }),
  );

  const swanBeak = reg(
    new THREE.MeshStandardMaterial({
      color: 0xe87b2d,
      roughness: 0.6,
      metalness: 0.02,
    }),
  );

  const lanternGlow = reg(
    new THREE.MeshStandardMaterial({
      color: 0xfff0be,
      emissive: 0xffc65c,
      emissiveIntensity: 1.15,
      roughness: 0.3,
      metalness: 0.0,
    }),
  );

  const croquetWhite = reg(
    new THREE.MeshStandardMaterial({
      color: 0xf7f5ef,
      roughness: 0.55,
      metalness: 0.15,
    }),
  );

  const croquetRed = reg(
    new THREE.MeshStandardMaterial({
      color: 0xd94444,
      roughness: 0.42,
      metalness: 0.05,
    }),
  );

  const croquetBlue = reg(
    new THREE.MeshStandardMaterial({
      color: 0x3b6dc4,
      roughness: 0.42,
      metalness: 0.05,
    }),
  );

  const croquetYellow = reg(
    new THREE.MeshStandardMaterial({
      color: 0xebc234,
      roughness: 0.42,
      metalness: 0.05,
    }),
  );

  const croquetBlack = reg(
    new THREE.MeshStandardMaterial({
      color: 0x2a2d33,
      roughness: 0.42,
      metalness: 0.08,
    }),
  );

  return {
    limestone,
    limestoneTrim,
    limestoneShadow,
    tudorBrick,
    tudorBrickDark,
    flintStone,
    roofSlate,
    roofTerracotta,
    cupolaLead,
    goldFinial,
    windowGlass,
    windowWarmGlow,
    oakWood,
    oakWoodLight,
    darkIron,
    terracottaPot,
    heraldicCrimson,
    stainedGlassWarm,
    stainedGlassCobalt,
    lawn,
    meadow,
    gravel,
    courtyardCobble,
    lakeWater,
    lakeBed,
    fountainWater,
    waterDroplet,
    hedge,
    cypress,
    oakCanopy1,
    oakCanopy2,
    oakCanopy3,
    willowCanopy,
    blossomCream,
    blossomPink,
    bark,
    birchBark,
    rosePink,
    roseCream,
    lavender,
    marigold,
    reedGreen,
    lilyPad,
    swanWhite,
    swanBeak,
    lanternGlow,
    croquetWhite,
    croquetRed,
    croquetBlue,
    croquetYellow,
    croquetBlack,
    lakeWaterTexture,
    dispose: () => {
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
    },
  };
}
