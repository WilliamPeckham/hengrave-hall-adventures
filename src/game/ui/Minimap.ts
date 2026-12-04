import { ESTATE_LAYOUT, PALETTE, WORLD_BOUNDS } from '../config';
import type { GameHUDState } from '../types';

const COMPACT_SIZE = 164;
const EXPANDED_SIZE = 300;
const TREASURE_HINT_RADIUS = 24;

function hex(color: number): string {
  return `#${color.toString(16).padStart(6, '0')}`;
}

interface MapTransform {
  size: number;
  scale: number;
  centerX: number;
  centerZ: number;
  toX: (wx: number) => number;
  toY: (wz: number) => number;
}

function createTransform(size: number): MapTransform {
  const worldW = WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX;
  const worldH = WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ;
  const worldSpan = Math.max(worldW, worldH);
  const pad = size * 0.055;
  const mapSpan = size - pad * 2;
  const scale = mapSpan / worldSpan;
  const centerX = (WORLD_BOUNDS.minX + WORLD_BOUNDS.maxX) * 0.5;
  const centerZ = (WORLD_BOUNDS.minZ + WORLD_BOUNDS.maxZ) * 0.5;
  const half = size * 0.5;

  return {
    size,
    scale,
    centerX,
    centerZ,
    toX: (wx: number) => half + (wx - centerX) * scale,
    toY: (wz: number) => half + (wz - centerZ) * scale,
  };
}

export class Minimap {
  private readonly buttonEl: HTMLButtonElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D | null;
  private readonly badgeEl: HTMLSpanElement;
  private readonly onExpandChange?: (expanded: boolean) => void;

  private expanded = false;
  private lastState: GameHUDState | null = null;
  private baseCanvas: HTMLCanvasElement | null = null;
  private cachedSize = 0;
  private cachedDpr = 0;
  private cachedExpanded = false;

  private readonly handleClick: (e: MouseEvent) => void;
  private readonly handlePointerDown: (e: PointerEvent) => void;

  constructor(parentEl: HTMLElement, onExpandChange?: (expanded: boolean) => void) {
    this.onExpandChange = onExpandChange;

    this.buttonEl = document.createElement('button');
    this.buttonEl.id = 'hha-minimap-btn';
    this.buttonEl.type = 'button';
    this.buttonEl.className = 'hha-minimap-btn';
    this.buttonEl.setAttribute('aria-label', 'Expand Hengrave Hall estate map (M)');
    this.buttonEl.setAttribute('aria-expanded', 'false');
    this.buttonEl.title = 'Toggle map size (M)';

    this.canvas = document.createElement('canvas');
    this.canvas.className = 'hha-minimap-canvas';
    this.ctx = this.canvas.getContext('2d');

    this.badgeEl = document.createElement('span');
    this.badgeEl.className = 'hha-minimap-badge';
    this.badgeEl.setAttribute('aria-hidden', 'true');
    this.badgeEl.textContent = 'M';

    this.buttonEl.append(this.canvas, this.badgeEl);
    parentEl.appendChild(this.buttonEl);

    this.handlePointerDown = (e: PointerEvent) => {
      e.stopPropagation();
    };
    this.handleClick = (e: MouseEvent) => {
      e.stopPropagation();
      this.toggleExpanded();
    };

    this.buttonEl.addEventListener('pointerdown', this.handlePointerDown);
    this.buttonEl.addEventListener('click', this.handleClick);

    this.syncCanvasMetrics();
    this.renderFrame(null);
  }

  public update(state: GameHUDState): void {
    this.lastState = state;
    this.syncCanvasMetrics();
    this.renderFrame(state);
  }

  public setExpanded(expanded: boolean): void {
    if (this.expanded === expanded) return;
    this.expanded = expanded;
    this.buttonEl.classList.toggle('is-expanded', expanded);
    this.buttonEl.setAttribute('aria-expanded', expanded ? 'true' : 'false');
    this.buttonEl.setAttribute(
      'aria-label',
      expanded ? 'Collapse Hengrave Hall estate map (M)' : 'Expand Hengrave Hall estate map (M)',
    );
    this.syncCanvasMetrics();
    this.renderFrame(this.lastState);
    this.onExpandChange?.(expanded);
  }

  public toggleExpanded(): boolean {
    this.setExpanded(!this.expanded);
    return this.expanded;
  }

  public isExpanded(): boolean {
    return this.expanded;
  }

  public dispose(): void {
    this.buttonEl.removeEventListener('pointerdown', this.handlePointerDown);
    this.buttonEl.removeEventListener('click', this.handleClick);
    this.buttonEl.remove();
    this.baseCanvas = null;
    this.lastState = null;
  }

  private getTargetCssSize(): number {
    return this.expanded ? EXPANDED_SIZE : COMPACT_SIZE;
  }

  private syncCanvasMetrics(): void {
    const cssSize = this.getTargetCssSize();
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);

    if (
      this.baseCanvas &&
      this.cachedSize === cssSize &&
      this.cachedDpr === dpr &&
      this.cachedExpanded === this.expanded
    ) {
      return;
    }

    this.cachedSize = cssSize;
    this.cachedDpr = dpr;
    this.cachedExpanded = this.expanded;

    const pixelSize = Math.round(cssSize * dpr);
    this.canvas.width = pixelSize;
    this.canvas.height = pixelSize;
    this.canvas.style.width = `${cssSize}px`;
    this.canvas.style.height = `${cssSize}px`;

    this.baseCanvas = this.buildStaticMapCanvas(cssSize, dpr, this.expanded);
  }

  private buildStaticMapCanvas(size: number, dpr: number, expanded: boolean): HTMLCanvasElement {
    const offscreen = document.createElement('canvas');
    offscreen.width = Math.round(size * dpr);
    offscreen.height = Math.round(size * dpr);
    const ctx = offscreen.getContext('2d');
    if (!ctx) return offscreen;

    ctx.save();
    ctx.scale(dpr, dpr);

    const t = createTransform(size);
    const s = t.scale;

    // 1. Warm estate parchment base
    const parchmentGrad = ctx.createRadialGradient(
      size * 0.5,
      size * 0.48,
      size * 0.08,
      size * 0.5,
      size * 0.5,
      size * 0.72,
    );
    parchmentGrad.addColorStop(0, '#e9dfc5');
    parchmentGrad.addColorStop(1, '#d3c4a2');
    ctx.fillStyle = parchmentGrad;
    ctx.fillRect(0, 0, size, size);

    // 2. Estate bounds & manicured lawn
    const bLeft = t.toX(WORLD_BOUNDS.minX);
    const bTop = t.toY(WORLD_BOUNDS.minZ);
    const bW = (WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX) * s;
    const bH = (WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ) * s;

    // Parkland woodland perimeter border
    ctx.fillStyle = '#8aa26c';
    this.roundRectPath(ctx, bLeft, bTop, bW, bH, Math.max(4, size * 0.03));
    ctx.fill();

    // Inner manicured estate lawn
    const parkInset = 7 * s;
    const lawnGrad = ctx.createLinearGradient(0, bTop, 0, bTop + bH);
    lawnGrad.addColorStop(0, '#b5c88f');
    lawnGrad.addColorStop(0.55, '#c1d09b');
    lawnGrad.addColorStop(1, '#b1c48a');
    ctx.fillStyle = lawnGrad;
    this.roundRectPath(
      ctx,
      bLeft + parkInset,
      bTop + parkInset,
      bW - parkInset * 2,
      bH - parkInset * 2,
      Math.max(3, size * 0.025),
    );
    ctx.fill();

    // Subtle vintage estate survey grid lines (very soft)
    ctx.strokeStyle = 'rgba(84, 70, 48, 0.06)';
    ctx.lineWidth = 0.75;
    for (let gx = -60; gx <= 60; gx += 30) {
      const px = t.toX(gx);
      ctx.beginPath();
      ctx.moveTo(px, bTop + parkInset);
      ctx.lineTo(px, bTop + bH - parkInset);
      ctx.stroke();
    }
    for (let gz = -60; gz <= 60; gz += 30) {
      const py = t.toY(gz);
      ctx.beginPath();
      ctx.moveTo(bLeft + parkInset, py);
      ctx.lineTo(bLeft + bW - parkInset, py);
      ctx.stroke();
    }

    // 3. Woodland groves (Oak Grove SW, Lime Tree Orchard N, subtle parkland trees)
    this.drawWoodlandClusters(ctx, t);

    // 4. Gravel Grand Avenue, South Forecourt, West Gardens, North Walled Garden & Connecting Paths
    this.drawPathsAndGardens(ctx, t);

    // 5. Ornamental Lake, Willow Island, Wooden Jetty, Stone Footbridge
    this.drawLakeAndStructures(ctx, t);

    // 6. Hengrave Hall (4-wing limestone courtyard + arches + fountain)
    this.drawHengraveHall(ctx, t);

    // 7. Church of St John Lateran (Round tower + nave)
    this.drawChurch(ctx, t);

    // 8. Inner cartographic hairline border & North compass marker
    const frameInset = Math.max(3, size * 0.022);
    ctx.strokeStyle = 'rgba(72, 55, 34, 0.34)';
    ctx.lineWidth = 1;
    this.roundRectPath(
      ctx,
      frameInset,
      frameInset,
      size - frameInset * 2,
      size - frameInset * 2,
      Math.max(6, size * 0.045),
    );
    ctx.stroke();

    this.drawCompassNorth(ctx, size, expanded);

    ctx.restore();
    return offscreen;
  }

  private drawWoodlandClusters(ctx: CanvasRenderingContext2D, t: MapTransform): void {
    const s = t.scale;
    const { oakGrove, walledGarden } = ESTATE_LAYOUT;

    // South-West Oak Grove
    const oakDots: Array<[number, number, number]> = [
      [oakGrove.x, oakGrove.z, 5.5],
      [oakGrove.x - 8, oakGrove.z - 5, 4.6],
      [oakGrove.x + 8, oakGrove.z - 4, 4.8],
      [oakGrove.x - 6, oakGrove.z + 8, 4.4],
      [oakGrove.x + 7, oakGrove.z + 7, 5.0],
      [oakGrove.x - 14, oakGrove.z + 4, 4.2],
      [oakGrove.x + 1, oakGrove.z - 11, 4.3],
    ];
    for (let i = 0; i < oakDots.length; i++) {
      const [ox, oz, r] = oakDots[i];
      ctx.fillStyle = i % 2 === 0 ? 'rgba(74, 118, 62, 0.56)' : 'rgba(92, 136, 72, 0.52)';
      ctx.beginPath();
      ctx.arc(t.toX(ox), t.toY(oz), r * s, 0, Math.PI * 2);
      ctx.fill();
    }

    // North Lime Tree Orchard (neat rows above Walled Garden)
    ctx.fillStyle = 'rgba(84, 128, 66, 0.58)';
    for (let ox = -20; ox <= 20; ox += 8) {
      for (const oz of [walledGarden.minZ - 5.5, walledGarden.minZ - 11]) {
        ctx.beginPath();
        ctx.arc(t.toX(ox), t.toY(oz), 2.1 * s, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private drawPathsAndGardens(ctx: CanvasRenderingContext2D, t: MapTransform): void {
    const s = t.scale;
    const { hall, forecourt, westGarden, walledGarden, church, lake } = ESTATE_LAYOUT;
    const gravel = hex(PALETTE.gravelPath);
    const gravelEdge = 'rgba(138, 118, 88, 0.42)';

    // Helper for crisp gravel rectangles
    const fillPathRect = (minX: number, maxX: number, minZ: number, maxZ: number) => {
      const x = t.toX(minX);
      const y = t.toY(minZ);
      const w = (maxX - minX) * s;
      const h = (maxZ - minZ) * s;
      ctx.fillStyle = gravel;
      ctx.fillRect(x, y, w, h);
    };

    // Grand Avenue (South Gate to Forecourt)
    fillPathRect(-4.6, 4.6, forecourt.islandZ, WORLD_BOUNDS.maxZ - 4);

    // South Forecourt broad gravel sweep
    ctx.fillStyle = gravel;
    this.roundRectPath(
      ctx,
      t.toX(-21),
      t.toY(hall.maxZ),
      42 * s,
      19.5 * s,
      4.5 * s,
    );
    ctx.fill();
    ctx.strokeStyle = gravelEdge;
    ctx.lineWidth = Math.max(0.6, 0.8 * s);
    ctx.stroke();

    // Central circular lawn island in South Forecourt
    ctx.fillStyle = '#b4c88c';
    ctx.beginPath();
    ctx.arc(t.toX(forecourt.islandX), t.toY(forecourt.islandZ), forecourt.islandRadius * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = gravelEdge;
    ctx.lineWidth = Math.max(0.7, 0.9 * s);
    ctx.stroke();

    // Estate South Gate piers
    ctx.fillStyle = hex(PALETTE.limestoneShadow);
    ctx.strokeStyle = 'rgba(72, 58, 42, 0.65)';
    ctx.lineWidth = 0.8;
    for (const gx of [-5.8, 5.8]) {
      ctx.beginPath();
      ctx.rect(t.toX(gx - 1.1), t.toY(forecourt.gateZ - 1.1), 2.2 * s, 2.2 * s);
      ctx.fill();
      ctx.stroke();
    }

    // West Garden Terrace & Cruciform Paths
    ctx.fillStyle = '#dfd3b9';
    ctx.fillRect(
      t.toX(westGarden.terraceMinX),
      t.toY(westGarden.terraceMinZ),
      (westGarden.terraceMaxX - westGarden.terraceMinX) * s,
      (westGarden.terraceMaxZ - westGarden.terraceMinZ) * s,
    );

    // Parterre hedge quadrants in West Gardens
    ctx.fillStyle = 'rgba(67, 114, 58, 0.42)';
    const parterreBoxes: Array<[number, number, number, number]> = [
      [-60, -49.5, -14, -3.5],
      [-42.5, -32, -14, -3.5],
      [-60, -49.5, 3.5, 14],
      [-42.5, -32, 3.5, 14],
    ];
    for (const [x1, x2, z1, z2] of parterreBoxes) {
      ctx.fillRect(t.toX(x1), t.toY(z1), (x2 - x1) * s, (z2 - z1) * s);
    }

    // West Garden cruciform gravel paths
    fillPathRect(westGarden.gazeboX, westGarden.terraceMinX, westGarden.centerZ - 2.2, westGarden.centerZ + 2.2);
    fillPathRect(westGarden.centerX - 2.2, westGarden.centerX + 2.2, -17, 17);

    // West Garden central rond-point
    ctx.fillStyle = gravel;
    ctx.beginPath();
    ctx.arc(t.toX(westGarden.centerX), t.toY(westGarden.centerZ), 4.2 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = gravelEdge;
    ctx.lineWidth = 0.7;
    ctx.stroke();

    // West Garden Gazebo
    ctx.fillStyle = hex(PALETTE.limestone);
    ctx.strokeStyle = '#5c4b37';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(t.toX(westGarden.gazeboX), t.toY(westGarden.gazeboZ), 3.1 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Connecting gravel walk from South Forecourt west side to West Gardens
    ctx.strokeStyle = gravel;
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(1.8, 3.2 * s);
    ctx.beginPath();
    ctx.moveTo(t.toX(-19), t.toY(16));
    ctx.quadraticCurveTo(t.toX(-30), t.toY(17), t.toX(westGarden.centerX), t.toY(15.5));
    ctx.stroke();

    // Church & Lake connecting paths
    ctx.strokeStyle = gravel;
    ctx.lineWidth = Math.max(1.8, 3.2 * s);
    // Forecourt East -> Church
    ctx.beginPath();
    ctx.moveTo(t.toX(19), t.toY(12));
    ctx.quadraticCurveTo(t.toX(27), t.toY(6), t.toX(church.towerX - 2.5), t.toY(church.towerZ + 2));
    ctx.stroke();

    // Forecourt South-East -> Lake Jetty
    ctx.beginPath();
    ctx.moveTo(t.toX(4.2), t.toY(34));
    ctx.quadraticCurveTo(t.toX(10), t.toY(43), t.toX(lake.jettyMinX + 1), t.toY((lake.jettyMinZ + lake.jettyMaxZ) * 0.5));
    ctx.stroke();

    // Church / East Lawn -> Stone Footbridge
    ctx.beginPath();
    ctx.moveTo(t.toX(church.towerX + 6), t.toY(church.naveMaxZ + 1.5));
    ctx.quadraticCurveTo(t.toX(50), t.toY(12), t.toX((lake.bridgeMinX + lake.bridgeMaxX) * 0.5), t.toY(lake.bridgeMinZ + 0.5));
    ctx.stroke();

    // North Walled Garden
    const wgLeft = t.toX(walledGarden.minX);
    const wgTop = t.toY(walledGarden.minZ);
    const wgW = (walledGarden.maxX - walledGarden.minX) * s;
    const wgH = (walledGarden.maxZ - walledGarden.minZ) * s;

    // Garden interior turf
    ctx.fillStyle = '#a8c284';
    ctx.fillRect(wgLeft, wgTop, wgW, wgH);

    // Floral parterre beds inside Walled Garden
    ctx.fillStyle = 'rgba(214, 128, 146, 0.34)';
    const beds: Array<[number, number, number, number]> = [
      [-21, -5, -63, -53.5],
      [5, 21, -63, -53.5],
      [-21, -5, -46.5, -37],
      [5, 21, -46.5, -37],
    ];
    for (const [x1, x2, z1, z2] of beds) {
      ctx.fillRect(t.toX(x1), t.toY(z1), (x2 - x1) * s, (z2 - z1) * s);
    }

    // Walled Garden paths (connecting from Hall North Archway through garden)
    fillPathRect(-2.2, 2.2, walledGarden.minZ - 4, hall.minZ);
    fillPathRect(walledGarden.minX + 1.5, walledGarden.maxX - 1.5, -52, -48);

    // Tudor brick walls around Walled Garden (with South & North gate gaps)
    ctx.strokeStyle = hex(PALETTE.tudorBrickDark);
    ctx.lineWidth = Math.max(1.5, 1.8 * s);
    const gateHalf = 2.6 * s;
    const midX = t.toX(0);
    ctx.beginPath();
    // South wall (left & right of gateway)
    ctx.moveTo(midX - gateHalf, wgTop + wgH);
    ctx.lineTo(wgLeft, wgTop + wgH);
    // West wall
    ctx.lineTo(wgLeft, wgTop);
    // North wall left
    ctx.lineTo(midX - gateHalf, wgTop);
    // North wall right
    ctx.moveTo(midX + gateHalf, wgTop);
    ctx.lineTo(wgLeft + wgW, wgTop);
    // East wall
    ctx.lineTo(wgLeft + wgW, wgTop + wgH);
    // South wall right
    ctx.lineTo(midX + gateHalf, wgTop + wgH);
    ctx.stroke();
  }

  private drawLakeAndStructures(ctx: CanvasRenderingContext2D, t: MapTransform): void {
    const s = t.scale;
    const { lake } = ESTATE_LAYOUT;

    const lcx = t.toX(lake.cx);
    const lcy = t.toY(lake.cz);
    const lrx = lake.rx * s;
    const lry = lake.rz * s;

    // Shore bank rim
    ctx.fillStyle = '#c8be99';
    ctx.beginPath();
    ctx.ellipse(lcx, lcy, lrx + 1.4 * s, lry + 1.4 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    // Lake water fill
    const waterGrad = ctx.createRadialGradient(lcx - lrx * 0.2, lcy - lry * 0.2, lrx * 0.1, lcx, lcy, lrx);
    waterGrad.addColorStop(0, '#62b6c7');
    waterGrad.addColorStop(0.75, hex(PALETTE.lakeWater));
    waterGrad.addColorStop(1, '#3b8ea2');
    ctx.fillStyle = waterGrad;
    ctx.beginPath();
    ctx.ellipse(lcx, lcy, lrx, lry, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle interior depth contour
    ctx.strokeStyle = 'rgba(248, 241, 225, 0.22)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.ellipse(lcx, lcy, lrx * 0.84, lry * 0.82, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Willow Island
    const ix = t.toX(lake.islandX);
    const iy = t.toY(lake.islandZ);
    const ir = lake.islandRadius * s;
    ctx.fillStyle = '#c8be99';
    ctx.beginPath();
    ctx.arc(ix, iy, ir + 0.9 * s, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#8cb66a';
    ctx.beginPath();
    ctx.arc(ix, iy, ir, 0, Math.PI * 2);
    ctx.fill();

    // Weeping willow tree canopies on island
    ctx.fillStyle = 'rgba(98, 148, 74, 0.72)';
    ctx.beginPath();
    ctx.arc(ix - 2.2 * s, iy - 1.2 * s, 3.0 * s, 0, Math.PI * 2);
    ctx.arc(ix + 2.5 * s, iy + 1.6 * s, 2.6 * s, 0, Math.PI * 2);
    ctx.fill();

    // Wooden Jetty (warm oak plank strip)
    const jx = t.toX(lake.jettyMinX);
    const jy = t.toY(lake.jettyMinZ);
    const jw = (lake.jettyMaxX - lake.jettyMinX) * s;
    const jh = (lake.jettyMaxZ - lake.jettyMinZ) * s;
    ctx.fillStyle = '#8b603d';
    ctx.fillRect(jx, jy, jw, jh);
    ctx.strokeStyle = '#4f341e';
    ctx.lineWidth = 0.75;
    ctx.strokeRect(jx, jy, jw, jh);

    // Stone Footbridge (pale limestone strip)
    const bx = t.toX(lake.bridgeMinX);
    const by = t.toY(lake.bridgeMinZ);
    const bw = (lake.bridgeMaxX - lake.bridgeMinX) * s;
    const bh = (lake.bridgeMaxZ - lake.bridgeMinZ) * s;
    ctx.fillStyle = hex(PALETTE.limestoneTrim);
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = '#6c5d49';
    ctx.lineWidth = 0.85;
    ctx.strokeRect(bx, by, bw, bh);
  }

  private drawHengraveHall(ctx: CanvasRenderingContext2D, t: MapTransform): void {
    const s = t.scale;
    const { hall } = ESTATE_LAYOUT;

    const hx = t.toX(hall.minX);
    const hy = t.toY(hall.minZ);
    const hw = (hall.maxX - hall.minX) * s;
    const hh = (hall.maxZ - hall.minZ) * s;

    const cx = t.toX(hall.courtyardMinX);
    const cy = t.toY(hall.courtyardMinZ);
    const cw = (hall.courtyardMaxX - hall.courtyardMinX) * s;
    const ch = (hall.courtyardMaxZ - hall.courtyardMinZ) * s;

    // Soft drop shadow beneath Hall
    ctx.fillStyle = 'rgba(42, 34, 24, 0.22)';
    ctx.fillRect(hx + 1.5, hy + 1.8, hw, hh);

    // Cobbled Inner Courtyard base
    ctx.fillStyle = hex(PALETTE.cobbleLight);
    ctx.fillRect(cx, cy, cw, ch);

    // Subtle courtyard cross-walks
    ctx.strokeStyle = 'rgba(130, 116, 94, 0.32)';
    ctx.lineWidth = Math.max(0.7, 1.2 * s);
    ctx.beginPath();
    ctx.moveTo(t.toX(0), cy);
    ctx.lineTo(t.toX(0), cy + ch);
    ctx.moveTo(cx, t.toY(hall.fountainZ));
    ctx.lineTo(cx + cw, t.toY(hall.fountainZ));
    ctx.stroke();

    // 4 Limestone Wings with visible South Gatehouse & North Archway passage gaps
    const wingFill = hex(PALETTE.limestone);
    const wingStroke = '#6d5c45';
    ctx.fillStyle = wingFill;
    ctx.strokeStyle = wingStroke;
    ctx.lineWidth = 0.9;

    const drawWing = (minX: number, maxX: number, minZ: number, maxZ: number) => {
      const rx = t.toX(minX);
      const ry = t.toY(minZ);
      const rw = (maxX - minX) * s;
      const rh = (maxZ - minZ) * s;
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeRect(rx, ry, rw, rh);
    };

    // West Wing
    drawWing(hall.minX, hall.courtyardMinX, hall.minZ, hall.maxZ);
    // East Wing
    drawWing(hall.courtyardMaxX, hall.maxX, hall.minZ, hall.maxZ);
    // South Wing (left & right of South Gatehouse Archway)
    drawWing(hall.courtyardMinX, -hall.southArchHalfWidth, hall.courtyardMaxZ, hall.maxZ);
    drawWing(hall.southArchHalfWidth, hall.courtyardMaxX, hall.courtyardMaxZ, hall.maxZ);
    // North Wing (left & right of North Archway)
    drawWing(hall.courtyardMinX, -hall.northArchHalfWidth, hall.minZ, hall.courtyardMinZ);
    drawWing(hall.northArchHalfWidth, hall.courtyardMaxX, hall.minZ, hall.courtyardMinZ);

    // Subtle archway threshold floor tones so gaps read as walkable Tudor archways
    ctx.fillStyle = 'rgba(203, 192, 171, 0.85)';
    ctx.fillRect(
      t.toX(-hall.southArchHalfWidth),
      t.toY(hall.courtyardMaxZ),
      hall.southArchHalfWidth * 2 * s,
      (hall.maxZ - hall.courtyardMaxZ) * s,
    );
    ctx.fillRect(
      t.toX(-hall.northArchHalfWidth),
      t.toY(hall.minZ),
      hall.northArchHalfWidth * 2 * s,
      (hall.courtyardMinZ - hall.minZ) * s,
    );

    // Courtyard Fountain (turquoise water dot with pale stone rim)
    const fx = t.toX(hall.fountainX);
    const fy = t.toY(hall.fountainZ);
    const fr = Math.max(2, hall.fountainRadius * s);
    ctx.fillStyle = hex(PALETTE.limestoneTrim);
    ctx.beginPath();
    ctx.arc(fx, fy, fr + 0.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#48b2c4';
    ctx.beginPath();
    ctx.arc(fx, fy, fr, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawChurch(ctx: CanvasRenderingContext2D, t: MapTransform): void {
    const s = t.scale;
    const { church } = ESTATE_LAYOUT;

    const nx = t.toX(church.naveMinX);
    const ny = t.toY(church.naveMinZ);
    const nw = (church.naveMaxX - church.naveMinX) * s;
    const nh = (church.naveMaxZ - church.naveMinZ) * s;

    const tx = t.toX(church.towerX);
    const ty = t.toY(church.towerZ);
    const tr = church.towerRadius * s;

    // Shadow
    ctx.fillStyle = 'rgba(42, 34, 24, 0.2)';
    ctx.fillRect(nx + 1.2, ny + 1.4, nw, nh);
    ctx.beginPath();
    ctx.arc(tx + 1.2, ty + 1.4, tr, 0, Math.PI * 2);
    ctx.fill();

    // Nave rectangle
    ctx.fillStyle = '#c5bfb0';
    ctx.strokeStyle = '#5a5347';
    ctx.lineWidth = 0.9;
    ctx.fillRect(nx, ny, nw, nh);
    ctx.strokeRect(nx, ny, nw, nh);

    // Roof ridge line
    ctx.strokeStyle = 'rgba(72, 66, 56, 0.45)';
    ctx.beginPath();
    ctx.moveTo(nx + 1, ny + nh * 0.5);
    ctx.lineTo(nx + nw - 1, ny + nh * 0.5);
    ctx.stroke();

    // Iconic Suffolk Round Tower
    ctx.fillStyle = '#d4ccb9';
    ctx.strokeStyle = '#5a5347';
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.arc(tx, ty, tr, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = hex(PALETTE.roofSlate);
    ctx.beginPath();
    ctx.arc(tx, ty, Math.max(1.2, tr * 0.34), 0, Math.PI * 2);
    ctx.fill();
  }

  private drawLandmarkLabels(ctx: CanvasRenderingContext2D, t: MapTransform): void {
    const labels: Array<{ text: string; x: number; z: number }> = [
      { text: 'Hengrave Hall', x: 0, z: 12.6 },
      { text: 'Courtyard', x: 0, z: -20.5 },
      { text: 'Church', x: 44, z: -15.5 },
      { text: 'West Gardens', x: -46, z: -22.5 },
      { text: 'Walled Garden', x: 0, z: -72.8 },
      { text: 'Lake', x: 35, z: 61.0 },
      { text: 'Willow Island', x: 52, z: 54.0 },
      { text: 'Oak Grove', x: -58, z: 66.0 },
    ];

    ctx.save();
    ctx.font = '600 9px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';

    for (const lbl of labels) {
      const lx = t.toX(lbl.x);
      const ly = t.toY(lbl.z);
      const w = ctx.measureText(lbl.text).width + 8;
      const h = 13;
      ctx.fillStyle = 'rgba(246, 239, 224, 0.84)';
      this.roundRectPath(ctx, lx - w * 0.5, ly - h * 0.5, w, h, 4);
      ctx.fill();
      ctx.fillStyle = '#2a2015';
      ctx.fillText(lbl.text, lx, ly + 0.3);
    }

    ctx.restore();
  }

  private drawCompassNorth(ctx: CanvasRenderingContext2D, size: number, expanded: boolean): void {
    const cx = size * 0.5;
    const cy = expanded ? 14 : 11;
    const r = expanded ? 9 : 7.5;

    ctx.save();
    ctx.fillStyle = 'rgba(30, 24, 18, 0.78)';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(232, 185, 72, 0.72)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#f8f1e1';
    ctx.font = `700 ${expanded ? 9.5 : 8}px "Cinzel", Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', cx, cy + 0.5);
    ctx.restore();
  }

  private renderFrame(state: GameHUDState | null): void {
    const ctx = this.ctx;
    if (!ctx || !this.baseCanvas) return;

    const size = this.cachedSize;
    const dpr = this.cachedDpr;

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.drawImage(this.baseCanvas, 0, 0);

    if (!state) {
      ctx.restore();
      return;
    }

    ctx.scale(dpr, dpr);
    const t = createTransform(size);
    const now = performance.now();

    // 1. Remaining Gold Coins
    const coinRadius = this.expanded ? 2.8 : 2.1;
    for (let i = 0; i < state.remainingCoins.length; i++) {
      const coin = state.remainingCoins[i];
      const cx = t.toX(coin.x);
      const cy = t.toY(coin.z);

      ctx.fillStyle = '#f6c744';
      ctx.strokeStyle = '#5a3b0e';
      ctx.lineWidth = this.expanded ? 1.1 : 0.9;
      ctx.beginPath();
      ctx.arc(cx, cy, coinRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (this.expanded) {
        ctx.fillStyle = 'rgba(255, 250, 224, 0.85)';
        ctx.beginPath();
        ctx.arc(cx - 0.7, cy - 0.7, 0.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 2. Treasures (Found = gold 4-point star; Unfound within 24m = soft pulsing gold ring)
    const pulsePhase = (now % 1800) / 1800; // 0..1
    for (let i = 0; i < state.treasures.length; i++) {
      const tr = state.treasures[i];
      const tx = t.toX(tr.x);
      const ty = t.toY(tr.z);

      if (tr.found) {
        this.drawFourPointStar(ctx, tx, ty, this.expanded ? 6.2 : 4.8, this.expanded ? 2.4 : 1.9);
      } else {
        const dist = Math.hypot(tr.x - state.playerX, tr.z - state.playerZ);
        if (dist <= TREASURE_HINT_RADIUS) {
          const proximity = 1 - dist / TREASURE_HINT_RADIUS;
          const baseR = this.expanded ? 4.5 : 3.5;
          const ringR = baseR + pulsePhase * (this.expanded ? 7.5 : 5.5);
          const alpha = (1 - pulsePhase) * (0.45 + proximity * 0.45);

          ctx.strokeStyle = `rgba(232, 185, 72, ${alpha.toFixed(3)})`;
          ctx.lineWidth = this.expanded ? 1.8 : 1.4;
          ctx.beginPath();
          ctx.arc(tx, ty, ringR, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = `rgba(255, 220, 108, ${(0.35 + proximity * 0.45).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(tx, ty, this.expanded ? 2.5 : 2.0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // 3. Expanded landmark labels (above coins/treasures, below player arrow)
    if (this.expanded) {
      this.drawLandmarkLabels(ctx, t);
    }

    // 4. Player indicator (view cone + directional arrow)
    this.drawPlayerMarker(ctx, t.toX(state.playerX), t.toY(state.playerZ), state.playerYaw);

    ctx.restore();
  }

  private drawFourPointStar(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    outerR: number,
    innerR: number,
  ): void {
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4 - Math.PI / 2;
      const r = i % 2 === 0 ? outerR : innerR;
      const px = cx + Math.cos(angle) * r;
      const py = cy + Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = '#ffd754';
    ctx.fill();
    ctx.strokeStyle = '#633f0d';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.restore();
  }

  private drawPlayerMarker(
    ctx: CanvasRenderingContext2D,
    px: number,
    py: number,
    playerYaw: number,
  ): void {
    // yaw = 0 faces North (-Z = up on minimap); Three.js positive yaw rotates CCW around +Y
    // Canvas rotation is CW, so rotate by -playerYaw.
    const coneLength = this.expanded ? 24 : 18;
    const coneHalfAngle = 0.46; // ~26 deg half-angle (~52 deg FOV wedge)
    const arrowLen = this.expanded ? 7.2 : 5.8;
    const arrowHalfW = this.expanded ? 5.0 : 4.1;

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-playerYaw);

    // Soft view-cone wedge pointing upward (-Y)
    const coneGrad = ctx.createRadialGradient(0, 0, 1, 0, 0, coneLength);
    coneGrad.addColorStop(0, 'rgba(255, 244, 210, 0.56)');
    coneGrad.addColorStop(0.65, 'rgba(232, 185, 72, 0.22)');
    coneGrad.addColorStop(1, 'rgba(232, 185, 72, 0)');

    ctx.fillStyle = coneGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, coneLength, -Math.PI / 2 - coneHalfAngle, -Math.PI / 2 + coneHalfAngle);
    ctx.closePath();
    ctx.fill();

    // Subtle ground halo behind arrow
    ctx.fillStyle = 'rgba(28, 22, 16, 0.35)';
    ctx.beginPath();
    ctx.arc(0, 0.6, arrowHalfW * 1.15, 0, Math.PI * 2);
    ctx.fill();

    // Crisp directional chevron arrow pointing North (-Y)
    ctx.beginPath();
    ctx.moveTo(0, -arrowLen);
    ctx.lineTo(arrowHalfW, arrowLen * 0.72);
    ctx.lineTo(0, arrowLen * 0.3);
    ctx.lineTo(-arrowHalfW, arrowLen * 0.72);
    ctx.closePath();

    ctx.fillStyle = '#c83e2b';
    ctx.fill();
    ctx.strokeStyle = '#fff8ea';
    ctx.lineWidth = this.expanded ? 1.7 : 1.45;
    ctx.lineJoin = 'round';
    ctx.stroke();

    ctx.restore();
  }

  private roundRectPath(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
  ): void {
    const radius = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }
}
