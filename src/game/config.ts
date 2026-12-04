import type { LandmarkDef } from './types';

export const WORLD_BOUNDS = {
  minX: -88,
  maxX: 88,
  minZ: -82,
  maxZ: 88,
} as const;

export const PLAYER_SPAWN = {
  x: 0,
  z: 31.5,
  yaw: 0, // 0 faces North (-Z), straight at Hengrave Hall's iconic south facade
} as const;

export const PLAYER_CONFIG = {
  radius: 0.55,
  walkSpeed: 6.2,
  runSpeed: 11.4,
  acceleration: 18,
  deceleration: 16,
  jumpVelocity: 5.8,
  gravity: 17.5,
  eyeHeight: 1.62,
  thirdPersonDistance: 7.6,
  thirdPersonMinDist: 4.0,
  thirdPersonMaxDist: 13.5,
  thirdPersonPitchDefault: 0.20, // radians (~11.5 deg tilt to frame Hengrave Hall's full cupola silhouette)
  thirdPersonPitchMin: 0.08,
  thirdPersonPitchMax: 0.92,
  firstPersonPitchMin: -0.68,
  firstPersonPitchMax: 0.68,
} as const;

/**
 * Architectural & Estate Layout Constants (Single Source of Truth)
 * Coordinate convention: North = -Z, South = +Z, East = +X, West = -X
 */
export const ESTATE_LAYOUT = {
  hall: {
    minX: -22,
    maxX: 22,
    minZ: -24,
    maxZ: 8,
    courtyardMinX: -13,
    courtyardMaxX: 13,
    courtyardMinZ: -16,
    courtyardMaxZ: 0,
    southArchHalfWidth: 3.2,
    northArchHalfWidth: 2.3,
    fountainX: 0,
    fountainZ: -8,
    fountainRadius: 2.35,
  },
  church: {
    towerX: 33.5,
    towerZ: -4,
    towerRadius: 3.3,
    naveMinX: 36.2,
    naveMaxX: 49.5,
    naveMinZ: -8.2,
    naveMaxZ: 0.2,
  },
  westGarden: {
    terraceMinX: -28.5,
    terraceMaxX: -22,
    terraceMinZ: -14,
    terraceMaxZ: 14,
    centerX: -46,
    centerZ: 0,
    gazeboX: -65,
    gazeboZ: 0,
  },
  walledGarden: {
    minX: -26,
    maxX: 26,
    minZ: -68,
    maxZ: -32,
  },
  lake: {
    cx: 45,
    cz: 45,
    rx: 27,
    rz: 20,
    waterY: -0.14,
    jettyMinX: 14.5,
    jettyMaxX: 30.0,
    jettyMinZ: 42.2,
    jettyMaxZ: 46.2,
    islandX: 52,
    islandZ: 45,
    islandRadius: 8.6,
    bridgeMinX: 49.6,
    bridgeMaxX: 54.4,
    bridgeMinZ: 23.0,
    bridgeMaxZ: 38.0,
  },
  forecourt: {
    islandX: 0,
    islandZ: 18.5,
    islandRadius: 4.1,
    gateZ: 74,
  },
  oakGrove: {
    x: -58,
    z: 55,
  },
} as const;

export const LANDMARKS: LandmarkDef[] = [
  { id: 'forecourt', name: 'South Forecourt', x: 0, z: 20, radius: 18 },
  { id: 'courtyard', name: 'Inner Tudor Courtyard', x: 0, z: -8, radius: 13 },
  { id: 'church', name: 'St John Lateran Church', x: 41, z: -4, radius: 16 },
  { id: 'west-garden', name: 'West Formal Gardens', x: -46, z: 0, radius: 22 },
  { id: 'walled-garden', name: 'North Walled Garden', x: 0, z: -50, radius: 22 },
  { id: 'orchard', name: 'Lime Tree Orchard', x: 0, z: -75, radius: 14 },
  { id: 'lake', name: 'Ornamental Lake & Jetty', x: 35, z: 45, radius: 22 },
  { id: 'island', name: 'Willow Island', x: 52, z: 45, radius: 10 },
  { id: 'meadow', name: 'South-West Meadow', x: -42, z: 46, radius: 24 },
  { id: 'gates', name: 'Grand Estate Gates', x: 0, z: 68, radius: 14 },
];

export const PALETTE = {
  // Hengrave Hall's signature pale Suffolk honey-limestone & warm Tudor brick
  limestone: 0xe9dec8,
  limestoneTrim: 0xf4ecd9,
  limestoneShadow: 0xd2c2a3,
  tudorBrick: 0xb9684e,
  tudorBrickDark: 0x934c38,
  flintStone: 0x8f8a7f,
  roofSlate: 0x5c636e,
  roofTerracotta: 0xa45742,
  cupolaLead: 0x677a78,
  goldFinial: 0xe8b948,
  windowGlass: 0x3b536b,
  windowWarmGlow: 0xf2c97d,
  oakWood: 0x6f4a2e,
  darkIron: 0x2c3035,

  // Landscape & nature
  lawnGrass: 0x6ea558,
  meadowGrass: 0x7cb35d,
  hedgeGreen: 0x3f7038,
  cypressGreen: 0x2f5a33,
  oakCanopy1: 0x548b44,
  oakCanopy2: 0x699e4b,
  oakCanopy3: 0x43733a,
  willowCanopy: 0x79ac5c,
  gravelPath: 0xdccaa8,
  cobbleLight: 0xcbc0ab,
  lakeWater: 0x4ca6b8,
  lakeDeep: 0x2e7b94,

  // Flowers
  rosePink: 0xe66f8d,
  roseCream: 0xf8ebd7,
  lavender: 0x9178c4,
  marigold: 0xf2b749,

  // Sky & atmosphere
  skyTop: 0x5fa2e6,
  skyHorizon: 0xf6dfc2,
  sunLight: 0xfff1d2,
  hemiSky: 0xa8d4ff,
  hemiGround: 0x6b7b4e,
  fogColor: 0xe9decb,
} as const;

export const STORAGE_KEY_DEFAULT = 'hengrave_hall_adventures_save_v1';
