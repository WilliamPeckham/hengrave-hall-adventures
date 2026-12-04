import type * as THREE from 'three';

export type CameraMode = 'third-person' | 'first-person';

export interface Vec2 {
  x: number;
  z: number;
}

export interface AABBCollider {
  id?: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface CircleCollider {
  id?: string;
  x: number;
  z: number;
  radius: number;
}

export interface WaterZone {
  /** Ellipse center in world coordinates */
  cx: number;
  cz: number;
  /** Semi-axes in X and Z */
  rx: number;
  rz: number;
  /** Walkable rectangular zones (bridges, jetties) that override water collision */
  walkableBoxes: AABBCollider[];
  /** Walkable circular zones (islands) that override water collision */
  walkableCircles: CircleCollider[];
}

export interface LandmarkDef {
  id: string;
  name: string;
  x: number;
  z: number;
  radius: number;
  minimapColor?: string;
}

export interface CoinDef {
  id: string;
  x: number;
  z: number;
  y?: number;
  zone: string;
}

export interface TreasureDef {
  id: string;
  name: string;
  subtitle: string;
  hint: string;
  x: number;
  z: number;
  facingYaw: number;
  accentColor: number;
}

export interface WorldAnimatedHandles {
  waterMesh: THREE.Mesh;
  fountainStreams: THREE.Group;
  swans: THREE.Group[];
  treesToSway: THREE.Object3D[];
  weathervane?: THREE.Object3D;
}

export interface WorldData {
  root: THREE.Group;
  aabbs: AABBCollider[];
  circles: CircleCollider[];
  waterZones: WaterZone[];
  landmarks: LandmarkDef[];
  animated: WorldAnimatedHandles;
  /** Optional surface height lookup (e.g. slight arch on footbridge or west terrace steps) */
  getGroundHeight: (x: number, z: number) => number;
}

export interface InputState {
  moveX: number; // -1 (left) to +1 (right)
  moveZ: number; // -1 (backward) to +1 (forward)
  running: boolean;
  jumpPressed: boolean;
  lookDeltaX: number;
  lookDeltaY: number;
  zoomDelta: number;
}

export interface SaveData {
  version: number;
  collectedCoins: string[];
  foundTreasures: string[];
  playerX: number;
  playerZ: number;
  playerYaw: number;
  cameraMode: CameraMode;
  muted: boolean;
  elapsedSeconds: number;
  updatedAt: number;
}

export interface DiscoveryToast {
  id: string;
  kind: 'treasure' | 'landmark' | 'complete';
  title: string;
  subtitle: string;
}

export interface GameHUDState {
  coinsCollected: number;
  coinsTotal: number;
  treasuresFound: number;
  treasuresTotal: number;
  cameraMode: CameraMode;
  muted: boolean;
  currentZone: string;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  isRunning: boolean;
  allComplete: boolean;
  nearbyTreasureHint: string | null;
  remainingCoins: Array<{ id: string; x: number; z: number }>;
  treasures: Array<{ id: string; name: string; x: number; z: number; found: boolean }>;
}

export interface HengraveGameOptions {
  storageKey?: string;
  initialCameraMode?: CameraMode;
  onStateChange?: (state: GameHUDState) => void;
}
