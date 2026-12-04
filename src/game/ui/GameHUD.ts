import type { CameraMode, DiscoveryToast, GameHUDState } from '../types';
import { Minimap } from './Minimap';

export interface GameHUDHandlers {
  onToggleCamera: () => void;
  onToggleMute: () => void;
  onResetProgress: () => void;
  onTouchMove: (x: number, z: number) => void;
  onTouchRunning: (running: boolean) => void;
  onTouchJump: () => void;
  onTouchLook: (dx: number, dy: number) => void;
}

const TITLE_WHISPER_MS = 4200;
const TOAST_DURATION_MS = 4800;
const RESET_CONFIRM_MS = 3000;
const JOYSTICK_DEADZONE = 0.08;

const SVG_COIN = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true">
  <circle cx="12" cy="12" r="9.25" fill="#e8b948" stroke="#fff3cf" stroke-width="1.4"/>
  <circle cx="12" cy="12" r="6.3" stroke="#7d5314" stroke-width="1.2" stroke-dasharray="2.1 1.6"/>
  <path d="M12 8.1l1.2 2.55 2.7.35-2 1.85.5 2.65L12 14.2l-2.4 1.3.5-2.65-2-1.85 2.7-.35L12 8.1z" fill="#7d5314"/>
</svg>`;

const SVG_TREASURE = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true">
  <path d="M12 2.5l2.35 6.45L20.8 11.3l-6.45 2.35L12 20.1l-2.35-6.45L3.2 11.3l6.45-2.35L12 2.5z" fill="#f2c95c" stroke="#fff3cf" stroke-width="1.3" stroke-linejoin="round"/>
  <circle cx="12" cy="11.3" r="1.9" fill="#7d5314"/>
</svg>`;

const SVG_CAMERA_THIRD = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M2.5 12s3.5-6.2 9.5-6.2 9.5 6.2 9.5 6.2-3.5 6.2-9.5 6.2S2.5 12 2.5 12z"/>
  <circle cx="12" cy="12" r="2.8"/>
</svg>`;

const SVG_CAMERA_FIRST = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <rect x="3" y="6.5" width="18" height="11" rx="2.5"/>
  <circle cx="12" cy="12" r="2.7"/>
  <path d="M7 6.5l1.3-2h7.4l1.3 2"/>
</svg>`;

const SVG_SOUND_ON = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M11 5.5L6.5 9.2H3.5v5.6h3L11 18.5V5.5z"/>
  <path d="M15.4 8.6a4.8 4.8 0 010 6.8"/>
  <path d="M18.3 6a8.4 8.4 0 010 12"/>
</svg>`;

const SVG_SOUND_OFF = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M11 5.5L6.5 9.2H3.5v5.6h3L11 18.5V5.5z"/>
  <path d="M16 9.5l5 5"/>
  <path d="M21 9.5l-5 5"/>
</svg>`;

const SVG_HELP = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <circle cx="12" cy="12" r="9"/>
  <path d="M9.6 9.4a2.5 2.5 0 014.7 1.1c0 1.6-2.3 2.1-2.3 3.4"/>
  <circle cx="12" cy="17.1" r="0.7" fill="currentColor" stroke="none"/>
</svg>`;

const SVG_RESET = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M3.8 11a8.3 8.3 0 111.7 5.2"/>
  <path d="M3.5 6.2v4.9h4.9"/>
</svg>`;

const SVG_SPARKLE = `<svg viewBox="0 0 16 16" width="12" height="12" fill="currentColor" aria-hidden="true">
  <path d="M8 1l1.6 4.4L14 7l-4.4 1.6L8 13l-1.6-4.4L2 7l4.4-1.6L8 1z"/>
</svg>`;

const SVG_RUN = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M13 4.5l-5.5 8h5L10.5 20l7-9h-5l.5-6.5z"/>
</svg>`;

const SVG_HOP = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M12 18V6"/>
  <path d="M6.8 11.2L12 6l5.2 5.2"/>
</svg>`;

export class GameHUD {
  private readonly handlers: GameHUDHandlers;
  private readonly hudEl: HTMLDivElement;
  private readonly minimap: Minimap;

  // Title whisper
  private readonly titleWhisperEl: HTMLDivElement;
  private titleWhisperTimer: number | null = null;

  // Top-left cluster
  private readonly coinPillEl: HTMLDivElement;
  private readonly coinCountEl: HTMLSpanElement;
  private readonly treasurePillEl: HTMLDivElement;
  private readonly treasureCountEl: HTMLSpanElement;
  private readonly zoneNameEl: HTMLSpanElement;
  private readonly hintChipEl: HTMLDivElement;
  private readonly hintTextEl: HTMLSpanElement;

  // Top-right toolbar & help card
  private readonly cameraBtnEl: HTMLButtonElement;
  private readonly cameraIconEl: HTMLSpanElement;
  private readonly cameraLabelEl: HTMLSpanElement;
  private readonly muteBtnEl: HTMLButtonElement;
  private readonly helpBtnEl: HTMLButtonElement;
  private readonly resetBtnEl: HTMLButtonElement;
  private readonly resetLabelEl: HTMLSpanElement;
  private readonly helpCardEl: HTMLDivElement;

  // Toast
  private readonly toastEl: HTMLDivElement;
  private readonly toastBadgeEl: HTMLSpanElement;
  private readonly toastTitleEl: HTMLDivElement;
  private readonly toastSubtitleEl: HTMLDivElement;
  private toastTimer: number | null = null;
  private toastQueue: DiscoveryToast[] = [];
  private toastVisible = false;

  // Touch controls
  private readonly touchControlsEl: HTMLDivElement;
  private readonly lookPadEl: HTMLDivElement;
  private readonly joystickEl: HTMLDivElement;
  private readonly joystickThumbEl: HTMLDivElement;
  private readonly touchRunBtnEl: HTMLButtonElement;
  private readonly touchJumpBtnEl: HTMLButtonElement;
  private readonly touchCameraBtnEl: HTMLButtonElement;

  // Internal UI state & DOM-diff cache
  private helpOpen = false;
  private resetConfirming = false;
  private resetConfirmTimer: number | null = null;
  private touchRunning = false;

  private joystickPointerId: number | null = null;
  private lookPointerId: number | null = null;
  private lookLastX = 0;
  private lookLastY = 0;

  private lastCoinsCollected = -1;
  private lastCoinsTotal = -1;
  private lastTreasuresFound = -1;
  private lastTreasuresTotal = -1;
  private lastZone = '';
  private lastCameraMode: CameraMode | null = null;
  private lastMuted: boolean | null = null;
  private lastHint: string | null = '__init__';
  private lastAllComplete = false;

  // Cleanup registry
  private readonly cleanups: Array<() => void> = [];

  constructor(rootEl: HTMLElement, handlers: GameHUDHandlers) {
    this.handlers = handlers;
    rootEl.classList.add('hha-root');

    this.hudEl = document.createElement('div');
    this.hudEl.className = 'hha-hud';
    rootEl.appendChild(this.hudEl);

    // 1. Subtle Entrance Title Whisper (top-center, auto-fades after ~4.2s)
    this.titleWhisperEl = document.createElement('div');
    this.titleWhisperEl.className = 'hha-title-whisper';
    this.titleWhisperEl.setAttribute('aria-hidden', 'true');
    this.titleWhisperEl.innerHTML = `
      <div class="hha-title-whisper-main">Hengrave Hall Adventures</div>
      <div class="hha-title-whisper-sub">Suffolk &middot; Est. 1538</div>
    `;
    this.hudEl.appendChild(this.titleWhisperEl);

    this.titleWhisperTimer = window.setTimeout(() => {
      this.dismissTitleWhisper();
    }, TITLE_WHISPER_MS);

    // 2. Top-Left Progress Cluster
    const topLeftEl = document.createElement('div');
    topLeftEl.className = 'hha-top-left';

    const countersRow = document.createElement('div');
    countersRow.className = 'hha-counters-row';

    this.coinPillEl = document.createElement('div');
    this.coinPillEl.className = 'hha-pill hha-stat-pill';
    this.coinPillEl.title = 'Tudor Gold Coins collected';
    this.coinPillEl.innerHTML = `<span class="hha-stat-icon">${SVG_COIN}</span>`;
    this.coinCountEl = document.createElement('span');
    this.coinCountEl.id = 'hha-coin-count';
    this.coinCountEl.className = 'hha-stat-value';
    this.coinCountEl.textContent = '0 / 40';
    this.coinPillEl.appendChild(this.coinCountEl);

    this.treasurePillEl = document.createElement('div');
    this.treasurePillEl.className = 'hha-pill hha-stat-pill';
    this.treasurePillEl.title = 'Hidden Estate Relics discovered';
    this.treasurePillEl.innerHTML = `<span class="hha-stat-icon">${SVG_TREASURE}</span>`;
    this.treasureCountEl = document.createElement('span');
    this.treasureCountEl.id = 'hha-treasure-count';
    this.treasureCountEl.className = 'hha-stat-value';
    this.treasureCountEl.textContent = '0 / 5';
    this.treasurePillEl.appendChild(this.treasureCountEl);

    countersRow.append(this.coinPillEl, this.treasurePillEl);

    const zonePill = document.createElement('div');
    zonePill.className = 'hha-pill hha-zone-pill';
    const zoneDot = document.createElement('span');
    zoneDot.className = 'hha-zone-dot';
    zoneDot.setAttribute('aria-hidden', 'true');
    this.zoneNameEl = document.createElement('span');
    this.zoneNameEl.id = 'hha-zone-name';
    this.zoneNameEl.className = 'hha-zone-name';
    this.zoneNameEl.textContent = 'South Forecourt';
    zonePill.append(zoneDot, this.zoneNameEl);

    this.hintChipEl = document.createElement('div');
    this.hintChipEl.className = 'hha-hint-chip';
    this.hintChipEl.setAttribute('role', 'status');
    this.hintChipEl.setAttribute('aria-live', 'polite');
    const hintIcon = document.createElement('span');
    hintIcon.className = 'hha-hint-icon';
    hintIcon.innerHTML = SVG_SPARKLE;
    this.hintTextEl = document.createElement('span');
    this.hintTextEl.className = 'hha-hint-text';
    this.hintChipEl.append(hintIcon, this.hintTextEl);

    topLeftEl.append(countersRow, zonePill, this.hintChipEl);
    this.hudEl.appendChild(topLeftEl);

    // 3. Top-Right Cluster (Minimap + Compact Toolbar + Floating Help Card)
    const topRightEl = document.createElement('div');
    topRightEl.className = 'hha-top-right';

    const minimapSlot = document.createElement('div');
    minimapSlot.className = 'hha-minimap-slot';
    this.minimap = new Minimap(minimapSlot);

    const toolbarEl = document.createElement('div');
    toolbarEl.className = 'hha-toolbar';

    // Camera Toggle Button
    this.cameraBtnEl = document.createElement('button');
    this.cameraBtnEl.id = 'hha-btn-camera';
    this.cameraBtnEl.type = 'button';
    this.cameraBtnEl.className = 'hha-tool-btn hha-camera-btn';
    this.cameraBtnEl.title = 'Switch camera perspective (V)';
    this.cameraBtnEl.setAttribute('aria-label', 'Switch camera perspective (V)');

    this.cameraIconEl = document.createElement('span');
    this.cameraIconEl.className = 'hha-btn-icon';
    this.cameraIconEl.innerHTML = SVG_CAMERA_THIRD;

    this.cameraLabelEl = document.createElement('span');
    this.cameraLabelEl.className = 'hha-btn-label';
    this.cameraLabelEl.textContent = '3rd Person';

    const cameraKey = document.createElement('kbd');
    cameraKey.className = 'hha-key-badge';
    cameraKey.textContent = 'V';
    cameraKey.setAttribute('aria-hidden', 'true');

    this.cameraBtnEl.append(this.cameraIconEl, this.cameraLabelEl, cameraKey);

    // Sound Mute Toggle
    this.muteBtnEl = document.createElement('button');
    this.muteBtnEl.id = 'hha-btn-mute';
    this.muteBtnEl.type = 'button';
    this.muteBtnEl.className = 'hha-tool-btn hha-icon-btn';
    this.muteBtnEl.title = 'Toggle ambient sound';
    this.muteBtnEl.setAttribute('aria-label', 'Mute sound');
    this.muteBtnEl.setAttribute('aria-pressed', 'false');
    this.muteBtnEl.innerHTML = `<span class="hha-btn-icon">${SVG_SOUND_ON}</span>`;

    // Help Toggle
    this.helpBtnEl = document.createElement('button');
    this.helpBtnEl.id = 'hha-btn-help';
    this.helpBtnEl.type = 'button';
    this.helpBtnEl.className = 'hha-tool-btn hha-icon-btn';
    this.helpBtnEl.title = 'Controls & Guide';
    this.helpBtnEl.setAttribute('aria-label', 'Toggle controls guide');
    this.helpBtnEl.setAttribute('aria-expanded', 'false');
    this.helpBtnEl.innerHTML = `<span class="hha-btn-icon">${SVG_HELP}</span>`;

    // Reset Progress Button (two-step confirm)
    this.resetBtnEl = document.createElement('button');
    this.resetBtnEl.id = 'hha-btn-reset';
    this.resetBtnEl.type = 'button';
    this.resetBtnEl.className = 'hha-tool-btn hha-reset-btn';
    this.resetBtnEl.title = 'Reset saved progress';
    this.resetBtnEl.setAttribute('aria-label', 'Reset saved progress');

    const resetIcon = document.createElement('span');
    resetIcon.className = 'hha-btn-icon';
    resetIcon.innerHTML = SVG_RESET;
    this.resetLabelEl = document.createElement('span');
    this.resetLabelEl.className = 'hha-reset-label';
    this.resetLabelEl.textContent = '';
    this.resetBtnEl.append(resetIcon, this.resetLabelEl);

    toolbarEl.append(this.cameraBtnEl, this.muteBtnEl, this.helpBtnEl, this.resetBtnEl);

    // Tiny Floating Controls Card
    this.helpCardEl = document.createElement('div');
    this.helpCardEl.className = 'hha-help-card';
    this.helpCardEl.setAttribute('role', 'dialog');
    this.helpCardEl.setAttribute('aria-label', 'Controls and exploration guide');
    this.helpCardEl.innerHTML = `
      <div class="hha-help-header">
        <span class="hha-help-title">Estate Guide</span>
        <span class="hha-help-tag">Hengrave Hall</span>
      </div>
      <p class="hha-help-goal">Gather all 40 Tudor gold coins &amp; uncover 5 hidden estate relics across the courtyard, gardens, church &amp; lake.</p>
      <div class="hha-help-grid">
        <span class="hha-help-k">WASD / Arrows</span><span class="hha-help-v">Walk the grounds</span>
        <span class="hha-help-k">Shift</span><span class="hha-help-v">Brisk run</span>
        <span class="hha-help-k">Drag / Q &middot; E</span><span class="hha-help-v">Look around</span>
        <span class="hha-help-k">Scroll</span><span class="hha-help-v">Zoom camera</span>
        <span class="hha-help-k">Space</span><span class="hha-help-v">Hop</span>
        <span class="hha-help-k">V / M</span><span class="hha-help-v">Toggle view / map</span>
      </div>
    `;

    topRightEl.append(minimapSlot, toolbarEl, this.helpCardEl);
    this.hudEl.appendChild(topRightEl);

    // 4. Center-Top Discovery Toast
    this.toastEl = document.createElement('div');
    this.toastEl.id = 'hha-toast';
    this.toastEl.className = 'hha-toast';
    this.toastEl.setAttribute('role', 'status');
    this.toastEl.setAttribute('aria-live', 'polite');

    this.toastBadgeEl = document.createElement('span');
    this.toastBadgeEl.className = 'hha-toast-badge';
    this.toastTitleEl = document.createElement('div');
    this.toastTitleEl.className = 'hha-toast-title';
    this.toastSubtitleEl = document.createElement('div');
    this.toastSubtitleEl.className = 'hha-toast-subtitle';

    this.toastEl.append(this.toastBadgeEl, this.toastTitleEl, this.toastSubtitleEl);
    this.hudEl.appendChild(this.toastEl);

    // 5. Bottom-Center Desktop Controls Pill
    const controlsHintEl = document.createElement('div');
    controlsHintEl.id = 'hha-controls-hint';
    controlsHintEl.className = 'hha-controls-hint';
    controlsHintEl.innerHTML = `
      <span><kbd>WASD</kbd> Move</span>
      <span class="hha-hint-sep" aria-hidden="true">&middot;</span>
      <span><kbd>Shift</kbd> Run</span>
      <span class="hha-hint-sep" aria-hidden="true">&middot;</span>
      <span><kbd>Drag</kbd> / <kbd>Q-E</kbd> Look</span>
      <span class="hha-hint-sep" aria-hidden="true">&middot;</span>
      <span><kbd>Space</kbd> Hop</span>
      <span class="hha-hint-sep" aria-hidden="true">&middot;</span>
      <span><kbd>V</kbd> View</span>
      <span class="hha-hint-sep" aria-hidden="true">&middot;</span>
      <span><kbd>M</kbd> Map</span>
    `;
    this.hudEl.appendChild(controlsHintEl);

    // 6. Mobile / Touch Controls
    this.touchControlsEl = document.createElement('div');
    this.touchControlsEl.id = 'hha-touch-controls';
    this.touchControlsEl.className = 'hha-touch-controls';

    this.lookPadEl = document.createElement('div');
    this.lookPadEl.id = 'hha-look-pad';
    this.lookPadEl.className = 'hha-look-pad';
    this.lookPadEl.setAttribute('aria-hidden', 'true');

    this.joystickEl = document.createElement('div');
    this.joystickEl.id = 'hha-joystick';
    this.joystickEl.className = 'hha-joystick';
    this.joystickEl.setAttribute('aria-label', 'Virtual movement joystick');

    const joystickRing = document.createElement('div');
    joystickRing.className = 'hha-joystick-ring';
    this.joystickThumbEl = document.createElement('div');
    this.joystickThumbEl.className = 'hha-joystick-thumb';
    this.joystickEl.append(joystickRing, this.joystickThumbEl);

    const actionsCluster = document.createElement('div');
    actionsCluster.className = 'hha-touch-actions';

    this.touchCameraBtnEl = document.createElement('button');
    this.touchCameraBtnEl.id = 'hha-touch-camera';
    this.touchCameraBtnEl.type = 'button';
    this.touchCameraBtnEl.className = 'hha-touch-btn hha-touch-btn-sm';
    this.touchCameraBtnEl.setAttribute('aria-label', 'Toggle camera view');
    this.touchCameraBtnEl.innerHTML = `<span class="hha-touch-icon">${SVG_CAMERA_THIRD}</span><span class="hha-touch-lbl">View</span>`;

    this.touchRunBtnEl = document.createElement('button');
    this.touchRunBtnEl.id = 'hha-touch-run';
    this.touchRunBtnEl.type = 'button';
    this.touchRunBtnEl.className = 'hha-touch-btn hha-touch-btn-md';
    this.touchRunBtnEl.setAttribute('aria-label', 'Toggle run');
    this.touchRunBtnEl.setAttribute('aria-pressed', 'false');
    this.touchRunBtnEl.innerHTML = `<span class="hha-touch-icon">${SVG_RUN}</span><span class="hha-touch-lbl">Run</span>`;

    this.touchJumpBtnEl = document.createElement('button');
    this.touchJumpBtnEl.id = 'hha-touch-jump';
    this.touchJumpBtnEl.type = 'button';
    this.touchJumpBtnEl.className = 'hha-touch-btn hha-touch-btn-lg';
    this.touchJumpBtnEl.setAttribute('aria-label', 'Hop');
    this.touchJumpBtnEl.innerHTML = `<span class="hha-touch-icon">${SVG_HOP}</span><span class="hha-touch-lbl">Hop</span>`;

    actionsCluster.append(this.touchCameraBtnEl, this.touchRunBtnEl, this.touchJumpBtnEl);
    this.touchControlsEl.append(this.lookPadEl, this.joystickEl, actionsCluster);
    this.hudEl.appendChild(this.touchControlsEl);

    this.bindEvents();
  }

  public update(state: GameHUDState): void {
    // 1. Coins counter
    if (state.coinsCollected !== this.lastCoinsCollected || state.coinsTotal !== this.lastCoinsTotal) {
      const incremented = this.lastCoinsCollected >= 0 && state.coinsCollected > this.lastCoinsCollected;
      this.lastCoinsCollected = state.coinsCollected;
      this.lastCoinsTotal = state.coinsTotal;
      this.coinCountEl.textContent = `${state.coinsCollected} / ${state.coinsTotal}`;
      if (incremented) {
        this.triggerPop(this.coinPillEl);
      }
    }

    // 2. Treasures counter
    if (state.treasuresFound !== this.lastTreasuresFound || state.treasuresTotal !== this.lastTreasuresTotal) {
      const incremented = this.lastTreasuresFound >= 0 && state.treasuresFound > this.lastTreasuresFound;
      this.lastTreasuresFound = state.treasuresFound;
      this.lastTreasuresTotal = state.treasuresTotal;
      this.treasureCountEl.textContent = `${state.treasuresFound} / ${state.treasuresTotal}`;
      if (incremented) {
        this.triggerPop(this.treasurePillEl);
      }
    }

    // 3. Completion golden highlight
    if (state.allComplete !== this.lastAllComplete) {
      this.lastAllComplete = state.allComplete;
      this.coinPillEl.classList.toggle('is-complete', state.allComplete);
      this.treasurePillEl.classList.toggle('is-complete', state.allComplete);
    }

    // 4. Current estate zone
    if (state.currentZone !== this.lastZone) {
      this.lastZone = state.currentZone;
      this.zoneNameEl.textContent = state.currentZone || 'Hengrave Estate';
    }

    // 5. Nearby treasure proximity whisper
    if (state.nearbyTreasureHint !== this.lastHint) {
      this.lastHint = state.nearbyTreasureHint;
      if (state.nearbyTreasureHint) {
        const cleaned = state.nearbyTreasureHint.replace(/^✦\s*/, '');
        this.hintTextEl.textContent = cleaned;
        this.hintChipEl.classList.add('is-visible');
      } else {
        this.hintChipEl.classList.remove('is-visible');
      }
    }

    // 6. Camera mode label & icon
    if (state.cameraMode !== this.lastCameraMode) {
      this.lastCameraMode = state.cameraMode;
      const isFirst = state.cameraMode === 'first-person';
      this.cameraLabelEl.textContent = isFirst ? '1st Person' : '3rd Person';
      this.cameraIconEl.innerHTML = isFirst ? SVG_CAMERA_FIRST : SVG_CAMERA_THIRD;
      this.cameraBtnEl.setAttribute(
        'aria-label',
        isFirst ? 'Camera: 1st Person. Switch to 3rd Person (V)' : 'Camera: 3rd Person. Switch to 1st Person (V)',
      );
      this.touchCameraBtnEl.innerHTML = `<span class="hha-touch-icon">${isFirst ? SVG_CAMERA_FIRST : SVG_CAMERA_THIRD}</span><span class="hha-touch-lbl">${isFirst ? '1st' : '3rd'}</span>`;
    }

    // 7. Mute state
    if (state.muted !== this.lastMuted) {
      this.lastMuted = state.muted;
      this.muteBtnEl.innerHTML = `<span class="hha-btn-icon">${state.muted ? SVG_SOUND_OFF : SVG_SOUND_ON}</span>`;
      this.muteBtnEl.classList.toggle('is-muted', state.muted);
      this.muteBtnEl.setAttribute('aria-pressed', state.muted ? 'true' : 'false');
      this.muteBtnEl.setAttribute('aria-label', state.muted ? 'Unmute sound' : 'Mute sound');
      this.muteBtnEl.title = state.muted ? 'Unmute ambient sound' : 'Mute ambient sound';
    }

    // 8. Minimap live update
    this.minimap.update(state);
  }

  public showToast(toast: DiscoveryToast): void {
    this.dismissTitleWhisper();

    if (this.toastVisible) {
      this.toastQueue.push(toast);
      return;
    }

    this.presentToast(toast);
  }

  public toggleMinimap(): void {
    this.minimap.toggleExpanded();
  }

  public dispose(): void {
    if (this.titleWhisperTimer !== null) {
      window.clearTimeout(this.titleWhisperTimer);
      this.titleWhisperTimer = null;
    }
    if (this.toastTimer !== null) {
      window.clearTimeout(this.toastTimer);
      this.toastTimer = null;
    }
    if (this.resetConfirmTimer !== null) {
      window.clearTimeout(this.resetConfirmTimer);
      this.resetConfirmTimer = null;
    }

    for (const cleanup of this.cleanups) {
      cleanup();
    }
    this.cleanups.length = 0;

    this.minimap.dispose();
    this.hudEl.remove();
  }

  private bindEvents(): void {
    const listen = <T extends EventTarget>(
      target: T,
      type: string,
      listener: EventListenerOrEventListenerObject,
      options?: AddEventListenerOptions | boolean,
    ) => {
      target.addEventListener(type, listener, options);
      this.cleanups.push(() => target.removeEventListener(type, listener, options));
    };

    const stopPointerDown = (e: Event) => {
      e.stopPropagation();
    };

    // Prevent HUD toolbar/help clicks from dragging the 3D camera
    for (const el of [
      this.cameraBtnEl,
      this.muteBtnEl,
      this.helpBtnEl,
      this.resetBtnEl,
      this.helpCardEl,
      this.touchCameraBtnEl,
      this.touchRunBtnEl,
    ]) {
      listen(el, 'pointerdown', stopPointerDown);
    }

    // Camera toggle
    listen(this.cameraBtnEl, 'click', (e) => {
      e.stopPropagation();
      this.handlers.onToggleCamera();
    });

    // Mute toggle
    listen(this.muteBtnEl, 'click', (e) => {
      e.stopPropagation();
      this.handlers.onToggleMute();
    });

    // Help card toggle
    listen(this.helpBtnEl, 'click', (e) => {
      e.stopPropagation();
      this.setHelpOpen(!this.helpOpen);
    });

    // Close help card on Escape or outside click
    listen(window, 'keydown', (e) => {
      if ((e as KeyboardEvent).key === 'Escape' && this.helpOpen) {
        this.setHelpOpen(false);
      }
    });
    listen(window, 'pointerdown', (e) => {
      if (!this.helpOpen) return;
      const target = e.target as Node | null;
      if (target && !this.helpCardEl.contains(target) && !this.helpBtnEl.contains(target)) {
        this.setHelpOpen(false);
      }
    });

    // Two-step Reset Progress button
    listen(this.resetBtnEl, 'click', (e) => {
      e.stopPropagation();
      if (!this.resetConfirming) {
        this.enterResetConfirm();
      } else {
        this.clearResetConfirm();
        this.handlers.onResetProgress();
      }
    });

    // Mobile Touch Action Buttons
    listen(this.touchCameraBtnEl, 'click', (e) => {
      e.stopPropagation();
      this.handlers.onToggleCamera();
    });

    listen(this.touchRunBtnEl, 'click', (e) => {
      e.stopPropagation();
      this.touchRunning = !this.touchRunning;
      this.touchRunBtnEl.classList.toggle('is-active', this.touchRunning);
      this.touchRunBtnEl.setAttribute('aria-pressed', this.touchRunning ? 'true' : 'false');
      this.handlers.onTouchRunning(this.touchRunning);
    });

    listen(this.touchJumpBtnEl, 'pointerdown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      this.touchJumpBtnEl.classList.add('is-pressed');
      this.handlers.onTouchJump();
    });
    const releaseJumpVisual = () => {
      this.touchJumpBtnEl.classList.remove('is-pressed');
    };
    listen(this.touchJumpBtnEl, 'pointerup', releaseJumpVisual);
    listen(this.touchJumpBtnEl, 'pointercancel', releaseJumpVisual);
    listen(this.touchJumpBtnEl, 'pointerleave', releaseJumpVisual);

    // Virtual Joystick (multi-touch pointerId aware)
    const updateJoystickFromEvent = (pe: PointerEvent) => {
      const rect = this.joystickEl.getBoundingClientRect();
      const centerX = rect.left + rect.width * 0.5;
      const centerY = rect.top + rect.height * 0.5;
      const maxRadius = Math.max(24, rect.width * 0.36);

      const dx = pe.clientX - centerX;
      const dy = pe.clientY - centerY;
      const dist = Math.hypot(dx, dy);
      const clampedDist = Math.min(dist, maxRadius);
      const angle = dist > 0.0001 ? Math.atan2(dy, dx) : 0;

      const px = Math.cos(angle) * clampedDist;
      const py = Math.sin(angle) * clampedDist;
      this.joystickThumbEl.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0)`;

      const norm = clampedDist / maxRadius;
      if (norm < JOYSTICK_DEADZONE) {
        this.handlers.onTouchMove(0, 0);
      } else {
        const rescaled = (norm - JOYSTICK_DEADZONE) / (1 - JOYSTICK_DEADZONE);
        const moveX = Math.cos(angle) * rescaled;
        const moveZ = -Math.sin(angle) * rescaled; // Up on joystick => +Z forward
        this.handlers.onTouchMove(moveX, moveZ);
      }
    };

    const resetJoystick = () => {
      this.joystickPointerId = null;
      this.joystickEl.classList.remove('is-active');
      this.joystickThumbEl.style.transform = 'translate3d(0, 0, 0)';
      this.handlers.onTouchMove(0, 0);
    };

    listen(this.joystickEl, 'pointerdown', (e) => {
      const pe = e as PointerEvent;
      if (this.joystickPointerId !== null) return;
      pe.stopPropagation();
      pe.preventDefault();
      this.joystickPointerId = pe.pointerId;
      this.joystickEl.classList.add('is-active');
      try {
        this.joystickEl.setPointerCapture(pe.pointerId);
      } catch {
        // Ignore if capture not supported
      }
      updateJoystickFromEvent(pe);
    });

    listen(this.joystickEl, 'pointermove', (e) => {
      const pe = e as PointerEvent;
      if (pe.pointerId !== this.joystickPointerId) return;
      pe.stopPropagation();
      pe.preventDefault();
      updateJoystickFromEvent(pe);
    });

    const handleJoystickEnd = (e: Event) => {
      const pe = e as PointerEvent;
      if (pe.pointerId !== this.joystickPointerId) return;
      pe.stopPropagation();
      resetJoystick();
    };
    listen(this.joystickEl, 'pointerup', handleJoystickEnd);
    listen(this.joystickEl, 'pointercancel', handleJoystickEnd);
    listen(this.joystickEl, 'lostpointercapture', handleJoystickEnd);

    // Right Look Pad (multi-touch pointerId aware)
    listen(this.lookPadEl, 'pointerdown', (e) => {
      const pe = e as PointerEvent;
      if (this.lookPointerId !== null) return;
      pe.stopPropagation();
      this.lookPointerId = pe.pointerId;
      this.lookLastX = pe.clientX;
      this.lookLastY = pe.clientY;
      try {
        this.lookPadEl.setPointerCapture(pe.pointerId);
      } catch {
        // Ignore if capture not supported
      }
    });

    listen(this.lookPadEl, 'pointermove', (e) => {
      const pe = e as PointerEvent;
      if (pe.pointerId !== this.lookPointerId) return;
      pe.stopPropagation();
      const dx = pe.clientX - this.lookLastX;
      const dy = pe.clientY - this.lookLastY;
      this.lookLastX = pe.clientX;
      this.lookLastY = pe.clientY;
      if (dx !== 0 || dy !== 0) {
        this.handlers.onTouchLook(dx, dy);
      }
    });

    const handleLookEnd = (e: Event) => {
      const pe = e as PointerEvent;
      if (pe.pointerId !== this.lookPointerId) return;
      this.lookPointerId = null;
    };
    listen(this.lookPadEl, 'pointerup', handleLookEnd);
    listen(this.lookPadEl, 'pointercancel', handleLookEnd);
    listen(this.lookPadEl, 'lostpointercapture', handleLookEnd);
  }

  private dismissTitleWhisper(): void {
    if (this.titleWhisperTimer !== null) {
      window.clearTimeout(this.titleWhisperTimer);
      this.titleWhisperTimer = null;
    }
    this.titleWhisperEl.classList.add('is-faded');
  }

  private setHelpOpen(open: boolean): void {
    this.helpOpen = open;
    this.helpCardEl.classList.toggle('is-open', open);
    this.helpBtnEl.classList.toggle('is-active', open);
    this.helpBtnEl.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  private enterResetConfirm(): void {
    this.resetConfirming = true;
    this.resetBtnEl.classList.add('is-confirming');
    this.resetLabelEl.textContent = 'Confirm?';
    this.resetBtnEl.setAttribute('aria-label', 'Click again to confirm resetting progress');

    if (this.resetConfirmTimer !== null) {
      window.clearTimeout(this.resetConfirmTimer);
    }
    this.resetConfirmTimer = window.setTimeout(() => {
      this.clearResetConfirm();
    }, RESET_CONFIRM_MS);
  }

  private clearResetConfirm(): void {
    this.resetConfirming = false;
    this.resetBtnEl.classList.remove('is-confirming');
    this.resetLabelEl.textContent = '';
    this.resetBtnEl.setAttribute('aria-label', 'Reset saved progress');
    if (this.resetConfirmTimer !== null) {
      window.clearTimeout(this.resetConfirmTimer);
      this.resetConfirmTimer = null;
    }
  }

  private presentToast(toast: DiscoveryToast): void {
    this.toastVisible = true;
    this.toastEl.dataset.kind = toast.kind;

    if (toast.kind === 'complete') {
      this.toastBadgeEl.textContent = '✦ Estate Complete ✦';
    } else if (toast.kind === 'treasure') {
      this.toastBadgeEl.textContent = '✦ Hidden Relic Discovered ✦';
    } else {
      this.toastBadgeEl.textContent = '✦ Estate Landmark ✦';
    }

    this.toastTitleEl.textContent = toast.title;
    this.toastSubtitleEl.textContent = toast.subtitle;

    // Trigger entrance transition cleanly
    this.toastEl.classList.remove('is-visible');
    void this.toastEl.offsetWidth;
    this.toastEl.classList.add('is-visible');

    if (this.toastTimer !== null) {
      window.clearTimeout(this.toastTimer);
    }

    const duration = toast.kind === 'complete' ? TOAST_DURATION_MS + 1400 : TOAST_DURATION_MS;
    this.toastTimer = window.setTimeout(() => {
      this.toastEl.classList.remove('is-visible');
      this.toastTimer = window.setTimeout(() => {
        this.toastVisible = false;
        this.toastTimer = null;
        const next = this.toastQueue.shift();
        if (next) {
          this.presentToast(next);
        }
      }, 360);
    }, duration);
  }

  private triggerPop(el: HTMLElement): void {
    el.classList.remove('is-popping');
    void el.offsetWidth;
    el.classList.add('is-popping');
  }
}
