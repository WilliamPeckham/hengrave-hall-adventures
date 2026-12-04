import * as THREE from 'three';
import {
  LANDMARKS,
  PLAYER_SPAWN,
  STORAGE_KEY_DEFAULT,
} from './config';
import { AtmosphereSystem } from './engine/AtmosphereSystem';
import { AudioSystem } from './engine/AudioSystem';
import { CollisionSystem } from './engine/CollisionSystem';
import { SaveSystem } from './engine/SaveSystem';
import { CollectibleSystem } from './gameplay/CollectibleSystem';
import { COINS, TREASURES } from './gameplay/WorldPositions';
import { InputManager } from './player/InputManager';
import { PlayerController } from './player/PlayerController';
import type {
  CameraMode,
  GameHUDState,
  HengraveGameOptions,
  SaveData,
} from './types';
import { GameHUD } from './ui/GameHUD';
import { buildWorld } from './world/buildWorld';

export type {
  CameraMode,
  DiscoveryToast,
  GameHUDState,
  HengraveGameOptions,
  SaveData,
} from './types';

const AUTOSAVE_INTERVAL_SEC = 4.0;
const MAX_DELTA_SEC = 0.05;

/**
 * Self-contained, framework-agnostic 3D exploration game for Hengrave Hall.
 * Designed for standalone use or clean integration into a Next.js / React component:
 *
 * ```ts
 * const game = new HengraveGame(containerElement);
 * game.mount();
 * // on unmount:
 * game.destroy();
 * ```
 */
export class HengraveGame {
  private readonly hostContainer: HTMLElement;
  private readonly options: HengraveGameOptions;

  private rootEl: HTMLDivElement | null = null;
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.PerspectiveCamera | null = null;

  private disposeWorld: (() => void) | null = null;
  private worldAnimated: ReturnType<typeof buildWorld>['world']['animated'] | null = null;
  private atmosphere: AtmosphereSystem | null = null;
  private audio: AudioSystem | null = null;
  private saveSystem: SaveSystem | null = null;
  private input: InputManager | null = null;
  private player: PlayerController | null = null;
  private collectibles: CollectibleSystem | null = null;
  private hud: GameHUD | null = null;

  private resizeObserver: ResizeObserver | null = null;
  private rafId: number | null = null;
  private lastFrameMs = 0;
  private elapsedSeconds = 0;
  private totalPlaySeconds = 0;
  private autosaveTimer = 0;
  private coinCombo = 0;
  private lastCoinTime = -10;
  private lastZoneName = 'South Forecourt';
  private mounted = false;
  private disposed = false;

  private readonly handleWindowResize = (): void => {
    this.updateViewportSize();
  };

  private readonly handlePageHide = (): void => {
    this.saveProgress();
  };

  private readonly handleUnlockAudio = (): void => {
    this.audio?.unlock();
  };

  constructor(container: HTMLElement, options: HengraveGameOptions = {}) {
    this.hostContainer = container;
    this.options = options;
  }

  public mount(): void {
    if (this.mounted || this.disposed) return;
    this.mounted = true;

    // Scoped root container for canvas + HUD overlay
    const rootEl = document.createElement('div');
    rootEl.className = 'hha-root';
    this.hostContainer.appendChild(rootEl);
    this.rootEl = rootEl;

    // Renderer
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    const width = Math.max(1, rootEl.clientWidth || window.innerWidth);
    const height = Math.max(1, rootEl.clientHeight || window.innerHeight);
    renderer.setSize(width, height, false);
    rootEl.appendChild(renderer.domElement);
    this.renderer = renderer;

    // Scene & Camera
    const scene = new THREE.Scene();
    this.scene = scene;

    const camera = new THREE.PerspectiveCamera(56, width / height, 0.15, 290);
    this.camera = camera;

    // Save & Audio systems
    const saveSystem = new SaveSystem(this.options.storageKey ?? STORAGE_KEY_DEFAULT);
    this.saveSystem = saveSystem;
    const saved = saveSystem.load();

    this.totalPlaySeconds = saved?.elapsedSeconds ?? 0;

    const audio = new AudioSystem(saved?.muted ?? false);
    this.audio = audio;

    // World & Atmosphere
    const built = buildWorld();
    scene.add(built.world.root);
    this.disposeWorld = built.dispose;
    this.worldAnimated = built.world.animated;

    const atmosphere = new AtmosphereSystem(scene);
    this.atmosphere = atmosphere;

    // Collision & Player Controller
    const collision = new CollisionSystem(
      built.world.aabbs,
      built.world.circles,
      built.world.waterZones,
    );

    const initialCameraMode: CameraMode =
      saved?.cameraMode ?? this.options.initialCameraMode ?? 'third-person';

    const player = new PlayerController(
      scene,
      camera,
      collision,
      built.world.getGroundHeight,
      {
        x: saved?.playerX ?? PLAYER_SPAWN.x,
        z: saved?.playerZ ?? PLAYER_SPAWN.z,
        yaw: saved?.playerYaw ?? PLAYER_SPAWN.yaw,
        cameraMode: initialCameraMode,
      },
    );
    this.player = player;

    // Input manager bound to the WebGL canvas for drag-to-look & scroll-zoom
    const input = new InputManager(renderer.domElement);
    this.input = input;

    // Collectibles (40 Gold Coins + 5 Hidden Tudor Treasures)
    const collectibles = new CollectibleSystem(
      scene,
      built.world.getGroundHeight,
      saved?.collectedCoins ?? [],
      saved?.foundTreasures ?? [],
      {
        onCoinCollected: (_coin, _total) => {
          const now = this.elapsedSeconds;
          if (now - this.lastCoinTime < 2.4) {
            this.coinCombo = Math.min(this.coinCombo + 1, 10);
          } else {
            this.coinCombo = 0;
          }
          this.lastCoinTime = now;
          audio.playCoin(this.coinCombo);
          this.saveProgress();
        },
        onTreasureFound: (treasure, totalFound) => {
          audio.playTreasure();
          this.hud?.showToast({
            id: `treasure-${treasure.id}`,
            kind: 'treasure',
            title: treasure.name,
            subtitle: `${treasure.subtitle} · ${totalFound} of ${TREASURES.length} relics found`,
          });
          this.saveProgress();
        },
        onAllComplete: () => {
          audio.playComplete();
          this.hud?.showToast({
            id: 'estate-complete',
            kind: 'complete',
            title: 'Master of Hengrave Hall!',
            subtitle: `All ${COINS.length} gold coins and ${TREASURES.length} Tudor treasures discovered!`,
          });
          this.saveProgress();
        },
      },
    );
    this.collectibles = collectibles;

    // HUD & Interactive Minimap
    const hud = new GameHUD(rootEl, {
      onToggleCamera: () => {
        audio.unlock();
        player.toggleCameraMode();
        this.saveProgress();
      },
      onToggleMute: () => {
        audio.unlock();
        audio.toggleMute();
        this.saveProgress();
      },
      onResetProgress: () => {
        this.resetProgress();
      },
      onTouchMove: (x, z) => {
        audio.unlock();
        input.setTouchMove(x, z);
      },
      onTouchRunning: (running) => {
        input.setTouchRunning(running);
      },
      onTouchJump: () => {
        audio.unlock();
        input.triggerJump();
      },
      onTouchLook: (dx, dy) => {
        audio.unlock();
        input.addTouchLookDelta(dx, dy);
      },
    });
    this.hud = hud;

    // Keyboard shortcuts -> actions
    input.onToggleCamera(() => {
      audio.unlock();
      player.toggleCameraMode();
      this.saveProgress();
    });
    input.onToggleMinimap(() => {
      hud.toggleMinimap();
    });
    input.onToggleMute(() => {
      audio.unlock();
      audio.toggleMute();
      this.saveProgress();
    });

    // Audio unlock on first gesture
    window.addEventListener('pointerdown', this.handleUnlockAudio, { passive: true });
    window.addEventListener('keydown', this.handleUnlockAudio, { passive: true });
    window.addEventListener('resize', this.handleWindowResize);
    window.addEventListener('pagehide', this.handlePageHide);
    window.addEventListener('beforeunload', this.handlePageHide);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.updateViewportSize());
      this.resizeObserver.observe(rootEl);
    }

    // Initial HUD sync & first frame
    const initialPos = player.getPosition();
    this.lastZoneName = this.resolveZoneName(initialPos.x, initialPos.z);
    this.pushHUDState();

    this.lastFrameMs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  public setCameraMode(mode: CameraMode): void {
    this.player?.setCameraMode(mode);
    this.saveProgress();
    this.pushHUDState();
  }

  public toggleCameraMode(): CameraMode {
    const mode = this.player?.toggleCameraMode() ?? 'third-person';
    this.saveProgress();
    this.pushHUDState();
    return mode;
  }

  public resetProgress(): void {
    this.saveSystem?.clear();
    this.collectibles?.reset();
    this.player?.teleport(PLAYER_SPAWN.x, PLAYER_SPAWN.z, PLAYER_SPAWN.yaw);
    this.totalPlaySeconds = 0;
    this.coinCombo = 0;
    this.lastZoneName = this.resolveZoneName(PLAYER_SPAWN.x, PLAYER_SPAWN.z);
    this.hud?.showToast({
      id: `reset-${Date.now()}`,
      kind: 'landmark',
      title: 'Adventure Reset',
      subtitle: 'All coins and Tudor treasures restored across the estate.',
    });
    this.saveProgress();
    this.pushHUDState();
  }

  public teleport(x: number, z: number, yaw = 0): void {
    this.player?.teleport(x, z, yaw);
    this.pushHUDState();
  }

  public getState(): GameHUDState {
    const pos = this.player?.getPosition() ?? new THREE.Vector3(PLAYER_SPAWN.x, 0, PLAYER_SPAWN.z);
    const collected = this.collectibles?.getCollectedCoinIds().length ?? 0;
    const found = this.collectibles?.getFoundTreasureIds().length ?? 0;
    return {
      coinsCollected: collected,
      coinsTotal: COINS.length,
      treasuresFound: found,
      treasuresTotal: TREASURES.length,
      cameraMode: this.player?.getCameraMode() ?? 'third-person',
      muted: this.audio?.isMuted() ?? false,
      currentZone: this.lastZoneName,
      playerX: pos.x,
      playerZ: pos.z,
      playerYaw: this.player?.getYaw() ?? 0,
      isRunning: this.player?.isRunning() ?? false,
      allComplete: collected >= COINS.length && found >= TREASURES.length,
      nearbyTreasureHint: this.collectibles?.getNearestTreasureHint(pos) ?? null,
      remainingCoins: this.collectibles?.getRemainingCoins() ?? [],
      treasures: this.collectibles?.getTreasureStates() ?? [],
    };
  }

  public destroy(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.mounted = false;

    this.saveProgress();

    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    window.removeEventListener('pointerdown', this.handleUnlockAudio);
    window.removeEventListener('keydown', this.handleUnlockAudio);
    window.removeEventListener('resize', this.handleWindowResize);
    window.removeEventListener('pagehide', this.handlePageHide);
    window.removeEventListener('beforeunload', this.handlePageHide);

    this.resizeObserver?.disconnect();
    this.resizeObserver = null;

    this.hud?.dispose();
    this.hud = null;

    this.input?.dispose();
    this.input = null;

    this.player?.dispose();
    this.player = null;

    this.collectibles?.dispose();
    this.collectibles = null;

    this.atmosphere?.dispose();
    this.atmosphere = null;

    this.audio?.dispose();
    this.audio = null;

    this.disposeWorld?.();
    this.disposeWorld = null;
    this.worldAnimated = null;

    if (this.renderer) {
      this.renderer.dispose();
      this.renderer.domElement.remove();
      this.renderer = null;
    }

    if (this.rootEl) {
      this.rootEl.remove();
      this.rootEl = null;
    }

    this.scene = null;
    this.camera = null;
  }

  private readonly loop = (nowMs: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);

    const rawDt = (nowMs - this.lastFrameMs) / 1000;
    this.lastFrameMs = nowMs;
    const dt = Math.min(MAX_DELTA_SEC, Math.max(0.001, rawDt));

    this.elapsedSeconds += dt;
    this.totalPlaySeconds += dt;

    if (!this.input || !this.player || !this.collectibles || !this.atmosphere || !this.renderer || !this.scene || !this.camera || !this.worldAnimated) {
      return;
    }

    const inputState = this.input.getState();
    const moveResult = this.player.update(dt, inputState);
    this.input.consumeFrameDeltas();

    if (moveResult.jumped) {
      this.audio?.playJump();
    }
    if (moveResult.stepped) {
      this.audio?.playStep(moveResult.isRunning);
    }

    const playerPos = this.player.getPosition();

    // Update collectibles & world atmosphere
    this.collectibles.update(dt, this.elapsedSeconds, playerPos);
    this.atmosphere.update(dt, this.elapsedSeconds, playerPos, this.worldAnimated);

    // Track current estate zone
    this.lastZoneName = this.resolveZoneName(playerPos.x, playerPos.z);

    // Periodic autosave while exploring
    this.autosaveTimer += dt;
    if (this.autosaveTimer >= AUTOSAVE_INTERVAL_SEC) {
      this.autosaveTimer = 0;
      this.saveProgress();
    }

    // Update HUD & minimap
    this.pushHUDState();

    // Render frame
    this.renderer.render(this.scene, this.camera);
  };

  private resolveZoneName(x: number, z: number): string {
    let bestName = 'Hengrave Parkland';
    let bestNormDist = Infinity;

    for (const landmark of LANDMARKS) {
      const d = Math.hypot(x - landmark.x, z - landmark.z);
      if (d <= landmark.radius) {
        const norm = d / landmark.radius;
        if (norm < bestNormDist) {
          bestNormDist = norm;
          bestName = landmark.name;
        }
      }
    }

    return bestName;
  }

  private pushHUDState(): void {
    const state = this.getState();
    this.hud?.update(state);
    this.options.onStateChange?.(state);
  }

  private saveProgress(): void {
    if (!this.saveSystem || !this.player || !this.collectibles) return;
    const pos = this.player.getPosition();
    const data: SaveData = {
      version: 1,
      collectedCoins: this.collectibles.getCollectedCoinIds(),
      foundTreasures: this.collectibles.getFoundTreasureIds(),
      playerX: Number(pos.x.toFixed(2)),
      playerZ: Number(pos.z.toFixed(2)),
      playerYaw: Number(this.player.getYaw().toFixed(3)),
      cameraMode: this.player.getCameraMode(),
      muted: this.audio?.isMuted() ?? false,
      elapsedSeconds: Math.round(this.totalPlaySeconds),
      updatedAt: Date.now(),
    };
    this.saveSystem.save(data);
  }

  private updateViewportSize(): void {
    if (!this.rootEl || !this.renderer || !this.camera) return;
    const width = Math.max(1, this.rootEl.clientWidth || window.innerWidth);
    const height = Math.max(1, this.rootEl.clientHeight || window.innerHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }
}
