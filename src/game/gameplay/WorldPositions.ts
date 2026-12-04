import type { CoinDef, TreasureDef } from '../types';

/**
 * Curated gold coin placements across the Hengrave Hall estate.
 * Every coordinate is verified against ESTATE_LAYOUT in src/game/config.ts
 * so no coin overlaps buildings, turrets, fountains, trees, or deep water.
 */
export const COINS: CoinDef[] = [
  // --- Forecourt & Grand Avenue (6 coins) ---
  { id: 'coin-01', x: 0, z: 66, zone: 'Grand Estate Gates' },
  { id: 'coin-02', x: 0, z: 56, zone: 'Grand Estate Gates' },
  { id: 'coin-03', x: 0, z: 44, zone: 'South Forecourt' },
  { id: 'coin-04', x: 0, z: 34, zone: 'South Forecourt' },
  { id: 'coin-05', x: -6.5, z: 18.5, zone: 'South Forecourt' },
  { id: 'coin-06', x: 6.5, z: 18.5, zone: 'South Forecourt' },

  // --- Gatehouse Arch & Inner Courtyard (6 coins) ---
  { id: 'coin-07', x: 0, z: 4.0, zone: 'Inner Tudor Courtyard' },
  { id: 'coin-08', x: -5.2, z: -8, zone: 'Inner Tudor Courtyard' },
  { id: 'coin-09', x: 5.2, z: -8, zone: 'Inner Tudor Courtyard' },
  { id: 'coin-10', x: 0, z: -2.5, zone: 'Inner Tudor Courtyard' },
  { id: 'coin-11', x: 0, z: -13.2, zone: 'Inner Tudor Courtyard' },
  { id: 'coin-12', x: 0, z: -20, zone: 'Inner Tudor Courtyard' },

  // --- West Formal Gardens & Gazebo (8 coins) ---
  { id: 'coin-13', x: -25.2, z: -7, zone: 'West Formal Gardens' },
  { id: 'coin-14', x: -25.2, z: 7, zone: 'West Formal Gardens' },
  { id: 'coin-15', x: -35, z: 0, zone: 'West Formal Gardens' },
  { id: 'coin-16', x: -54, z: 0, zone: 'West Formal Gardens' },
  { id: 'coin-17', x: -46, z: -12, zone: 'West Formal Gardens' },
  { id: 'coin-18', x: -46, z: 12, zone: 'West Formal Gardens' },
  { id: 'coin-19', x: -65, z: 0, zone: 'West Formal Gardens' },
  { id: 'coin-20', x: -38, z: 15, zone: 'West Formal Gardens' },

  // --- North Walled Garden & Lime Orchard (7 coins) ---
  { id: 'coin-21', x: 0, z: -37, zone: 'North Walled Garden' },
  { id: 'coin-22', x: -11, z: -50, zone: 'North Walled Garden' },
  { id: 'coin-23', x: 11, z: -50, zone: 'North Walled Garden' },
  { id: 'coin-24', x: 0, z: -61, zone: 'North Walled Garden' },
  { id: 'coin-25', x: 18, z: -42, zone: 'North Walled Garden' },
  { id: 'coin-26', x: -9, z: -74, zone: 'Lime Tree Orchard' },
  { id: 'coin-27', x: 9, z: -74, zone: 'Lime Tree Orchard' },

  // --- Church of St John Lateran (5 coins) ---
  { id: 'coin-28', x: 22, z: 12, zone: 'St John Lateran Church' },
  { id: 'coin-29', x: 28, z: 3, zone: 'St John Lateran Church' },
  { id: 'coin-30', x: 38.5, z: 6.2, zone: 'St John Lateran Church' },
  { id: 'coin-31', x: 33, z: -12.5, zone: 'St John Lateran Church' },
  { id: 'coin-32', x: 46, z: 8, zone: 'St John Lateran Church' },

  // --- Ornamental Lake, Jetty, Footbridge & Willow Island (5 coins) ---
  { id: 'coin-33', x: 12.5, z: 44.2, zone: 'Ornamental Lake & Jetty' },
  { id: 'coin-34', x: 21.5, z: 44.2, zone: 'Ornamental Lake & Jetty' },
  { id: 'coin-35', x: 28.0, z: 44.2, zone: 'Ornamental Lake & Jetty' },
  { id: 'coin-36', x: 52.0, z: 30.5, zone: 'Ornamental Lake & Jetty' },
  { id: 'coin-37', x: 48.5, z: 47.5, zone: 'Willow Island' },

  // --- South-West Meadow & Ancient Oak Grove (3 coins) ---
  { id: 'coin-38', x: -26, z: 36, zone: 'South-West Meadow' },
  { id: 'coin-39', x: -42, z: 48, zone: 'South-West Meadow' },
  { id: 'coin-40', x: -52, z: 52, zone: 'South-West Meadow' },
];

/**
 * Five hidden Tudor relics tucked across iconic corners of Hengrave Hall.
 */
export const TREASURES: TreasureDef[] = [
  {
    id: 'treasure-chalice',
    name: 'The Kitson Golden Chalice',
    subtitle: 'Inner Courtyard Alcove · 1538',
    hint: 'Glinting quietly in the north-east corner of the Inner Tudor Courtyard',
    x: 10.5,
    z: -14.2,
    facingYaw: -2.35,
    accentColor: 0xf5c84c,
  },
  {
    id: 'treasure-brooch',
    name: "Queen Elizabeth's Ruby Brooch",
    subtitle: 'North Walled Garden · 1578',
    hint: 'Tucked in the sheltered north-west corner of the North Walled Garden',
    x: -21.5,
    z: -63.5,
    facingYaw: 0.78,
    accentColor: 0xe64865,
  },
  {
    id: 'treasure-bell',
    name: 'The Saxon Tower Bell',
    subtitle: 'St John Lateran Church · Est. 11th C.',
    hint: 'Resting peacefully behind the eastern chancel of the round-tower church',
    x: 53.5,
    z: -4.5,
    facingYaw: -1.57,
    accentColor: 0x6bc5e8,
  },
  {
    id: 'treasure-locket',
    name: 'The Lakeside Wedding Locket',
    subtitle: 'Willow Island · Hengrave Lake',
    hint: 'Cross the arched stone footbridge to the shaded Willow Island',
    x: 54.0,
    z: 46.5,
    facingYaw: 2.4,
    accentColor: 0xf48fb1,
  },
  {
    id: 'treasure-crown',
    name: 'The Ancient Oak Crown',
    subtitle: 'South-West Meadow · Ancient Grove',
    hint: 'Nestled beneath the gnarled boughs of the great oak in the south-west meadow',
    x: -60.0,
    z: 58.0,
    facingYaw: 0.65,
    accentColor: 0x7ce08a,
  },
];
