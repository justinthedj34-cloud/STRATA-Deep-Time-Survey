import { KemKemZoneId, KemKemZoneSpec } from '../types/paleo';
import type { RealLocality } from './GeoProjection';

/**
 * KemKemBiome.ts
 * Region 7: KEM KEM ESCARPMENT (MOROCCO · 100–94 Ma · Cenomanian)
 * Click-to-Generate 4000m × 4000m (-2000m to +2000m) Real-World Map anchored at
 * Taouz / Kem Kem Escarpment, Eastern Morocco (30.9044° N, -4.0167° W).
 *
 * Coordinate alignment with global engine water plane (VALLEY_WATER_Y = -118.0):
 *   KEM_KEM_BASE_WATER_ASL       = 668.0 m  (Braided Kem Kem delta & brackish Tethys sea level)
 *   KEM_KEM_ORIGIN_ELEVATION_ASL = 786.0 m  (786.0 - 668.0 = 118.0 -> matches VALLEY_WATER_Y = -118.0)
 *
 * Zero-Duplicate Non-Repeating Sector Generator:
 *   Clicking KEM KEM or "Generate New Sector" advances through distinct escarpment sector seeds
 *   without repeating, shifting mesa ridges, sandstone hoodoo mesas, and river meander phases across
 *   the full 4000m × 4000m (-2000..+2000) bounds while keeping all 3 safe spawn camps grounded & flat.
 */

export const KEM_KEM_ORIGIN_LAT = 30.9044;
export const KEM_KEM_ORIGIN_LON = -4.0167;
export const KEM_KEM_ORIGIN_ELEVATION_ASL = 786.0;
export const KEM_KEM_BASE_WATER_ASL = 668.0;
export const KEM_KEM_HALF_EXTENT = 2000.0; // Full 4000m × 4000m (-2000m to +2000m)

export interface KemKemSectorPreset {
  index: number;
  code: string;
  name: string;
  seedOffsetX: number;
  seedOffsetZ: number;
  riverPhase: number;
  mesaShiftAngle: number;
  shiftEastM: number;
  shiftSouthM: number;
  latJitter: number;
  lonJitter: number;
}

const KEM_COS_LAT = Math.cos((KEM_KEM_ORIGIN_LAT * Math.PI) / 180);
const KEM_M_TO_LAT = (dz: number) => (-dz / 6378137.0) * (180 / Math.PI);
const KEM_M_TO_LON = (dx: number) => (dx / (6378137.0 * KEM_COS_LAT)) * (180 / Math.PI);

export const KEM_KEM_SECTOR_PRESETS: ReadonlyArray<KemKemSectorPreset> = [
  {
    index: 0,
    code: 'KK-01',
    name: 'Taouz Escarpment Prime',
    seedOffsetX: 0.0,
    seedOffsetZ: 0.0,
    riverPhase: 0.0,
    mesaShiftAngle: 0.0,
    shiftEastM: 0,
    shiftSouthM: 0,
    latJitter: 0.0,
    lonJitter: 0.0,
  },
  {
    index: 1,
    code: 'KK-02',
    name: 'Gara Sbaa (+2 km East Along Strike)',
    seedOffsetX: 437.5,
    seedOffsetZ: -281.2,
    riverPhase: 0.95,
    mesaShiftAngle: 0.34,
    shiftEastM: 2000,
    shiftSouthM: 0,
    latJitter: KEM_M_TO_LAT(0),
    lonJitter: KEM_M_TO_LON(2000),
  },
  {
    index: 2,
    code: 'KK-03',
    name: 'Ifezouane Rim (+2 km North Escarpment)',
    seedOffsetX: -592.1,
    seedOffsetZ: 344.8,
    riverPhase: 1.88,
    mesaShiftAngle: -0.28,
    shiftEastM: 0,
    shiftSouthM: -2000,
    latJitter: KEM_M_TO_LAT(-2000),
    lonJitter: KEM_M_TO_LON(0),
  },
  {
    index: 3,
    code: 'KK-04',
    name: 'Douira Braids (-2 km West Corridor)',
    seedOffsetX: 814.3,
    seedOffsetZ: 618.4,
    riverPhase: 2.74,
    mesaShiftAngle: 0.52,
    shiftEastM: -2000,
    shiftSouthM: 0,
    latJitter: KEM_M_TO_LAT(0),
    lonJitter: KEM_M_TO_LON(-2000),
  },
  {
    index: 4,
    code: 'KK-05',
    name: 'Begaa Hamada (+2 km South Basin)',
    seedOffsetX: -948.7,
    seedOffsetZ: -512.6,
    riverPhase: 3.65,
    mesaShiftAngle: -0.46,
    shiftEastM: 0,
    shiftSouthM: 2000,
    latJitter: KEM_M_TO_LAT(2000),
    lonJitter: KEM_M_TO_LON(0),
  },
  {
    index: 5,
    code: 'KK-06',
    name: 'Tafilalt Margin (+2 km NE Wing)',
    seedOffsetX: 263.9,
    seedOffsetZ: 974.1,
    riverPhase: 4.52,
    mesaShiftAngle: 0.19,
    shiftEastM: 2000,
    shiftSouthM: -2000,
    latJitter: KEM_M_TO_LAT(-2000),
    lonJitter: KEM_M_TO_LON(2000),
  },
];

let activeKemKemSectorIdx = 0;
const visitedSectorHistory: number[] = [0];

export function getActiveKemKemSector(): KemKemSectorPreset {
  return KEM_KEM_SECTOR_PRESETS[activeKemKemSectorIdx] ?? KEM_KEM_SECTOR_PRESETS[0];
}

export function getKemKemSectorIndex(): number {
  return activeKemKemSectorIdx;
}

/**
 * Rolls a fresh non-repeating Kem Kem Escarpment sector variation so consecutive
 * clicks on "Generate New Sector" NEVER produce the same layout twice in a row.
 */
export function rollNextKemKemSector(): KemKemSectorPreset {
  const total = KEM_KEM_SECTOR_PRESETS.length;
  const available: number[] = [];
  for (let i = 0; i < total; i++) {
    if (!visitedSectorHistory.includes(i)) {
      available.push(i);
    }
  }
  let nextIdx: number;
  if (available.length > 0) {
    // Deterministic-feeling fresh pick from unvisited sectors
    nextIdx = available[0];
  } else {
    // All 6 visited: reset history keeping only the current one excluded so it never repeats back-to-back
    const last = activeKemKemSectorIdx;
    visitedSectorHistory.length = 0;
    visitedSectorHistory.push(last);
    nextIdx = (last + 1) % total;
  }
  activeKemKemSectorIdx = nextIdx;
  if (!visitedSectorHistory.includes(nextIdx)) {
    visitedSectorHistory.push(nextIdx);
  }
  return getActiveKemKemSector();
}

export function setKemKemSectorIndex(idx: number): KemKemSectorPreset {
  const clamped = ((Math.floor(idx) % KEM_KEM_SECTOR_PRESETS.length) + KEM_KEM_SECTOR_PRESETS.length) % KEM_KEM_SECTOR_PRESETS.length;
  activeKemKemSectorIdx = clamped;
  if (!visitedSectorHistory.includes(clamped)) {
    visitedSectorHistory.push(clamped);
  }
  return getActiveKemKemSector();
}

// ============================================================================
// 4 DISCOVERABLE KEM KEM SUB-ZONES (ZERO-OVERLAP ACROSS 4000m × 4000m)
// ============================================================================
export const KEM_KEM_ZONES: KemKemZoneSpec[] = [
  {
    id: 'taouz_oasis_flats',
    order: 0,
    name: 'Taouz Oasis Floodplains',
    shortName: 'Taouz Oasis',
    ageLabel: '~98 Ma',
    stageLabel: 'Cenomanian · Ifezouane Delta Oasis',
    tagline: 'Wet Reed & Weichselia Fern Floodplains, Ancient Date Palms & Rebbachisaurus Herds',
    elevationRangeLabel: '668–688 m Oasis Plains',
    minASL: 666,
    maxASL: 690,
    hexColor: '#c9884b',
    accentColor: '#5ea864',
    specimenName: 'Ifezouane Sauropod Spine',
    specimenDescription:
      'High-ridged dorsal neural arch of Rebbachisaurus garasbae weathered out of ferruginous red-ochre Kem Kem floodplain sandstone.',
    specimenXP: 290,
    targetX: 0,
    targetZ: 0,
    targetASL: 676,
    landmarkName: 'Taouz Oasis Camp',
    discoveryBannerLabel: 'NEW ZONE DISCOVERED: Taouz Oasis Floodplains · ~98 Ma — Kem Kem Delta Gallery',
  },
  {
    id: 'gara_sbaa_delta',
    order: 1,
    name: 'Gara Sbaa Braided Delta',
    shortName: 'Gara Sbaa Delta',
    ageLabel: '~96 Ma',
    stageLabel: 'Cenomanian · Giant River Channels',
    tagline: 'Broad Braided Delta Channels Patrolled by Spinosaurus & Onchopristis Sawfish',
    elevationRangeLabel: '662–676 m Braided Channels',
    minASL: 660,
    maxASL: 678,
    hexColor: '#b56038',
    accentColor: '#3ea89c',
    specimenName: 'Kem Kem Sawfish Rostrum Slab',
    specimenDescription:
      'Cross-bedded Cenomanian river sandstone preserving a 1.4-meter barbed rostrum of Onchopristis numidus beside shed conical Spinosaurus crowns.',
    specimenXP: 320,
    targetX: -680,
    targetZ: 560,
    targetASL: 673,
    landmarkName: 'Gara Sbaa River Bend',
    discoveryBannerLabel: 'NEW ZONE DISCOVERED: Gara Sbaa Braided Delta · ~96 Ma — Spinosaurus Hunting Grounds',
  },
  {
    id: 'hamada_red_cliffs',
    order: 2,
    name: 'Hamada Crimson Sandstone Cliffs',
    shortName: 'Hamada Red Cliffs',
    ageLabel: '~100 Ma',
    stageLabel: 'Early Cenomanian · Kem Kem Escarpment',
    tagline: 'Towering Crimson-Ochre Sandstone Mesas Patrolled by Carcharodontosaurus & Alanqa',
    elevationRangeLabel: '690–768 m Escarpment Mesas',
    minASL: 690,
    maxASL: 775,
    hexColor: '#a63e28',
    accentColor: '#e89658',
    specimenName: 'Hamada Carnosaur Tooth Matrix',
    specimenDescription:
      'Crimson-ochre Kem Kem cliff conglomerate encasing a 15-centimeter serrated shark-like blade tooth of Carcharodontosaurus saharicus.',
    specimenXP: 335,
    targetX: -820,
    targetZ: -780,
    targetASL: 712,
    landmarkName: 'Hamada Cliff Outpost',
    discoveryBannerLabel: 'NEW ZONE DISCOVERED: Hamada Red Cliffs · ~100 Ma — Carcharodontosaurus Escarpment',
  },
  {
    id: 'tethys_delta_mouth',
    order: 3,
    name: 'Brackish Tethys Sea Delta Mouth',
    shortName: 'Tethys Delta Mouth',
    ageLabel: '~94 Ma',
    stageLabel: 'Late Cenomanian · Akrabou Marine Margin',
    tagline: 'Wide Brackish Tethys Seaway Shoals, Tidal Gravel Bars & Soaring Azhdarchids',
    elevationRangeLabel: '656–674 m Brackish Estuary',
    minASL: 654,
    maxASL: 676,
    hexColor: '#367a73',
    accentColor: '#76d4c4',
    specimenName: 'Tethys Spinosaur Spine Slab',
    specimenDescription:
      'Estuarine marlstone slab preserving elongated dorsal sail spines of Spinosaurus aegyptiacus alongside brackish bivalves and azhdarchid wing bones.',
    specimenXP: 345,
    targetX: 1080,
    targetZ: 740,
    targetASL: 672,
    landmarkName: 'Tethys Delta Shoals',
    discoveryBannerLabel: 'NEW ZONE DISCOVERED: Brackish Tethys Delta Mouth · ~94 Ma — Marine Transgression',
  },
];

export const KEM_KEM_ZONE_BY_ID: Record<KemKemZoneId, KemKemZoneSpec> =
  KEM_KEM_ZONES.reduce((acc, z) => {
    acc[z.id] = z;
    return acc;
  }, {} as Record<KemKemZoneId, KemKemZoneSpec>);

// ============================================================================
// SAFE SPAWN CAMPS (3 GROUNDED POINTS ACROSS 4000m × 4000m)
// ============================================================================
export const KEM_KEM_SAFE_SPAWNS = [
  { id: 'taouz_oasis_camp', name: 'Taouz Oasis Camp', x: 0, z: 0, asl: 676.0, zone: 'taouz_oasis_flats' as KemKemZoneId },
  { id: 'gara_sbaa_river_bend', name: 'Gara Sbaa River Bend', x: -680, z: 560, asl: 673.2, zone: 'gara_sbaa_delta' as KemKemZoneId },
  { id: 'hamada_cliff_outpost', name: 'Hamada Cliff Outpost', x: -820, z: -780, asl: 711.5, zone: 'hamada_red_cliffs' as KemKemZoneId },
] as const;

// ============================================================================
// BRAIDED DELTA RIVER WAYPOINTS (SECTOR-VARIED, NEVER CUTTING SAFE SPAWN PADS)
// ============================================================================
export interface KemKemWaterWaypoint {
  x: number;
  z: number;
  halfWidth: number;
  depth: number;
  speedMult: number;
  isFord?: boolean;
}

export function getKemKemMainRiverWaypoints(): KemKemWaterWaypoint[] {
  const sec = getActiveKemKemSector();
  const s1 = Math.sin(sec.riverPhase) * 65;
  const s2 = Math.cos(sec.riverPhase * 1.3) * 70;
  return [
    { x: -1980, z: 1280 + s1 * 0.6, halfWidth: 58, depth: 4.4, speedMult: 1.06 },
    { x: -1460, z: 1020 - s2 * 0.5, halfWidth: 64, depth: 4.7, speedMult: 1.02 },
    { x: -1020, z: 760 + s1 * 0.4, halfWidth: 72, depth: 4.9, speedMult: 0.96 },
    // Curves neatly just south-east of Gara Sbaa River Bend (-680, 560)
    { x: -510, z: 710, halfWidth: 78, depth: 5.2, speedMult: 0.92 },
    { x: -120, z: 420 + s2 * 0.35, halfWidth: 74, depth: 4.8, speedMult: 0.94 },
    // Shallow gravel bar ford east of Taouz Oasis Camp (0, 0)
    { x: 185, z: 110, halfWidth: 66, depth: 1.45, speedMult: 0.88, isFord: true },
    { x: 480, z: 240 - s1 * 0.45, halfWidth: 82, depth: 5.0, speedMult: 0.86 },
    { x: 860, z: 540 + s2 * 0.4, halfWidth: 118, depth: 6.2, speedMult: 0.72 },
    { x: 1360, z: 860, halfWidth: 185, depth: 8.6, speedMult: 0.56 },
    { x: 1980, z: 1180, halfWidth: 260, depth: 10.5, speedMult: 0.44 },
  ];
}

export function getKemKemBraidNorthWaypoints(): KemKemWaterWaypoint[] {
  const sec = getActiveKemKemSector();
  const s = Math.sin(sec.riverPhase + 1.1) * 58;
  return [
    { x: -1020, z: 760, halfWidth: 42, depth: 3.4, speedMult: 0.96 },
    { x: -780, z: 240 + s * 0.4, halfWidth: 46, depth: 3.6, speedMult: 0.92 },
    { x: -340, z: -160 - s * 0.5, halfWidth: 48, depth: 3.5, speedMult: 0.90 },
    { x: 160, z: -260 + s * 0.45, halfWidth: 52, depth: 3.8, speedMult: 0.88 },
    { x: 640, z: -80 - s * 0.35, halfWidth: 62, depth: 4.4, speedMult: 0.82 },
    { x: 1020, z: 320, halfWidth: 96, depth: 5.8, speedMult: 0.68 },
    { x: 1360, z: 860, halfWidth: 165, depth: 8.2, speedMult: 0.54 },
  ];
}

export function getKemKemSouthDistributaryWaypoints(): KemKemWaterWaypoint[] {
  const sec = getActiveKemKemSector();
  const c = Math.cos(sec.riverPhase + 0.7) * 55;
  return [
    { x: -510, z: 710, halfWidth: 46, depth: 3.8, speedMult: 0.90 },
    { x: -160, z: 1080 + c * 0.5, halfWidth: 56, depth: 4.3, speedMult: 0.84 },
    { x: 340, z: 1220 - c * 0.4, halfWidth: 70, depth: 4.9, speedMult: 0.78 },
    { x: 880, z: 1120 + c * 0.3, halfWidth: 104, depth: 6.4, speedMult: 0.65 },
    { x: 1360, z: 860, halfWidth: 170, depth: 8.4, speedMult: 0.52 },
  ];
}

// ============================================================================
// DETERMINISTIC NOISE HELPERS
// ============================================================================
function hash2(ix: number, iz: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + 9182731;
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function valueNoise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function kemFbm(x: number, z: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let px = x;
  let pz = z;
  for (let i = 0; i < octaves; i++) {
    sum += (valueNoise2D(px, pz) * 2 - 1) * amp;
    norm += amp;
    const nx = (0.8 * px - 0.6 * pz) * 2.04 + 17.3;
    const nz = (0.6 * px + 0.8 * pz) * 2.04 - 11.9;
    px = nx;
    pz = nz;
    amp *= 0.5;
  }
  return norm > 0 ? sum / norm : 0;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function distToSeg(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number
): { dist: number; t: number } {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 0.0001) return { dist: Math.hypot(px - ax, pz - az), t: 0 };
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lenSq));
  return { dist: Math.hypot(px - (ax + dx * t), pz - (az + dz * t)), t };
}

// ============================================================================
// HAMADA SANDSTONE MESAS & TETHYS DELTA MOUTH EVALUATORS
// ============================================================================
interface KemKemMesa {
  x: number;
  z: number;
  rx: number;
  rz: number;
  angle: number;
  topASL: number;
  talusSpread: number;
}

const BASE_HAMADA_MESAS: ReadonlyArray<KemKemMesa> = [
  // Towering northern & northwestern Hamada du Guir crimson-ochre sandstone mesas
  { x: -1420, z: -1340, rx: 310, rz: 210, angle: 0.24, topASL: 766.0, talusSpread: 175 },
  { x: -460, z: -1380, rx: 280, rz: 190, angle: -0.18, topASL: 758.0, talusSpread: 165 },
  { x: 420, z: -1340, rx: 295, rz: 185, angle: 0.32, topASL: 752.0, talusSpread: 160 },
  { x: 1320, z: -1220, rx: 320, rz: 220, angle: -0.26, topASL: 762.0, talusSpread: 175 },
  // Western escarpment rim behind Hamada Cliff Outpost (-820, -780)
  { x: -1480, z: -480, rx: 245, rz: 220, angle: 0.12, topASL: 748.0, talusSpread: 155 },
  { x: -1580, z: 320, rx: 225, rz: 195, angle: -0.35, topASL: 738.0, talusSpread: 150 },
  // Iconic mid-basin red-sandstone sentinel buttes (Gara Sbaa & Ifezouane)
  { x: -1160, z: -160, rx: 130, rz: 92, angle: 0.44, topASL: 732.0, talusSpread: 112 },
  { x: 960, z: -640, rx: 175, rz: 120, angle: -0.22, topASL: 736.0, talusSpread: 124 },
  { x: -1280, z: 1560, rx: 280, rz: 195, angle: 0.18, topASL: 744.0, talusSpread: 165 },
  { x: -240, z: 1680, rx: 260, rz: 170, angle: -0.14, topASL: 738.0, talusSpread: 155 },
  { x: 560, z: 1720, rx: 240, rz: 165, angle: 0.25, topASL: 726.0, talusSpread: 145 },
];

function evaluateHamadaMesas(x: number, z: number, baseFloorASL: number, sec: KemKemSectorPreset): number {
  let bestASL = baseFloorASL;
  const shiftCos = Math.cos(sec.mesaShiftAngle);
  const shiftSin = Math.sin(sec.mesaShiftAngle);

  for (let i = 0; i < BASE_HAMADA_MESAS.length; i++) {
    const m = BASE_HAMADA_MESAS[i];
    // Subtle sector-driven lateral shift so each generated sector sculpts fresh cliff faces
    // while keeping central safe spawns untouched
    const sx = m.x + ((i % 2 === 0 ? 1 : -1) * shiftSin * 68);
    const sz = m.z + ((i % 3 === 0 ? -1 : 1) * (shiftCos - 1.0) * 85);

    const dx = x - sx;
    const dz = z - sz;
    const c = Math.cos(m.angle + sec.mesaShiftAngle * 0.35);
    const s = Math.sin(m.angle + sec.mesaShiftAngle * 0.35);
    const lx = (dx * c + dz * s) / m.rx;
    const lz = (-dx * s + dz * c) / m.rz;
    const warp = kemFbm((x + sec.seedOffsetX) * 0.0085 + i * 3.7, (z + sec.seedOffsetZ) * 0.0085 - i * 2.9, 3) * 0.24;
    const radial = Math.hypot(lx, lz) + warp;
    const maxNorm = 1.0 + m.talusSpread / Math.min(m.rx, m.rz);
    if (radial > maxNorm) continue;

    // Stepped Kem Kem sandstone benching: lower red marl skirt -> vertical ochre sandstone cliff -> flat Hamada limestone cap
    const skirtT = 1.0 - smoothstep(1.22, maxNorm, radial);
    const benchT = 1.0 - smoothstep(0.98, 1.38, radial);
    const cliffT = 1.0 - smoothstep(0.74, 1.06, radial);

    const relief = m.topASL - baseFloorASL;
    const sculpted =
      baseFloorASL +
      skirtT * relief * 0.20 +
      benchT * relief * 0.28 +
      cliffT * relief * 0.52 +
      kemFbm((x + sec.seedOffsetX) * 0.025, (z + sec.seedOffsetZ) * 0.025, 2) * 1.4 * cliffT;

    if (sculpted > bestASL) bestASL = sculpted;
  }
  return bestASL;
}

/**
 * Evaluates brackish Tethys Sea delta mouth open-water weight (0 = inland delta, 1 = brackish Tethys bay)
 * spanning the east/southeast margin around (1080..2000, 380..1680).
 */
export function evaluateTethysDeltaMouthWeight(x: number, z: number): number {
  const sec = getActiveKemKemSector();
  const warp = kemFbm((x + sec.seedOffsetX) * 0.0020 + 4.1, (z + sec.seedOffsetZ) * 0.0020 - 3.3, 3) * 155;
  const mouthAxis = (x - 980) * 0.78 + (z - 520) * 0.62 + warp;
  const openBay = smoothstep(85, 560, mouthAxis);
  const pocketD = Math.hypot((x - 1480) / 620, (z - 940) / 540);
  const pocket = 1.0 - smoothstep(0.40, 1.12, pocketD);
  return Math.max(openBay, pocket * 0.94);
}

/**
 * Computes full 4000m × 4000m (-2000m to +2000m) Kem Kem Escarpment elevation in meters ASL.
 * Blends real AWS Terrarium DEM from Eastern Morocco (30.9044° N, -4.0167° W) with towering
 * crimson-ochre Hamada sandstone mesas, smoothly carved braided delta rivers, oasis flats,
 * and a brackish Tethys Sea delta mouth.
 */
export function computeKemKemElevationASL(
  x: number,
  z: number,
  riverCarveMeters = 0,
  distToWaterEdge = 260,
  terrariumASL: number | null = null,
  terrariumFloorASL: number | null = null
): number {
  const sec = getActiveKemKemSector();
  const sx = x + sec.seedOffsetX;
  const sz = z + sec.seedOffsetZ;

  const macro = kemFbm(sx * 0.00095 + 1.7, sz * 0.00095 - 2.4, 4);
  const med = kemFbm(sx * 0.0038 - 4.2, sz * 0.0038 + 5.1, 3);
  const fine = kemFbm(sx * 0.015 + 8.3, sz * 0.015 - 6.7, 2);

  const tethysW = evaluateTethysDeltaMouthWeight(x, z);
  const valleyCorridor = smoothstep(45.0, 220.0, distToWaterEdge);

  // 1. Primary Moroccan oasis & Kem Kem Escarpment relief: real Terrarium DEM when decoded, seeded noise only as offline fallback
  let baseFloorASL: number;
  if (terrariumASL !== null && Number.isFinite(terrariumASL)) {
    const floorRef =
      terrariumFloorASL !== null && Number.isFinite(terrariumFloorASL)
        ? terrariumFloorASL
        : KEM_KEM_BASE_WATER_ASL;
    const realRelief = Math.max(0.0, Math.min(220.0, terrariumASL - floorRef));
    baseFloorASL =
      KEM_KEM_BASE_WATER_ASL +
      3.5 +
      realRelief * (0.20 + 0.80 * valleyCorridor) +
      fine * 0.34;
  } else {
    baseFloorASL =
      KEM_KEM_BASE_WATER_ASL +
      3.6 +
      valleyCorridor * (10.5 + (macro * 0.5 + 0.5) * 9.0 + med * 2.8) +
      fine * 0.38;
  }

  // 2. Sculpt NW Hamada Escarpment Terrace around Hamada Cliff Outpost (-820, -780)
  const hamadaAxis = -(x * 0.58 + z * 0.81) - 620.0 + macro * 135.0;
  if (hamadaAxis > 0.0) {
    const bench1 = smoothstep(0.0, 210.0, hamadaAxis);
    const bench2 = smoothstep(380.0, 620.0, hamadaAxis);
    const escarpmentASL = KEM_KEM_BASE_WATER_ASL + 18.0 + bench1 * 26.0 + bench2 * 36.0 + med * 3.2;
    const blend = smoothstep(0.0, 165.0, hamadaAxis);
    baseFloorASL = Math.max(baseFloorASL, baseFloorASL * (1.0 - blend) + escarpmentASL * blend);
  }

  // 3. Apply crimson-ochre Hamada sandstone mesas across full 4000×4000 bounds
  let elevASL =
    terrariumASL !== null && Number.isFinite(terrariumASL)
      ? Math.max(baseFloorASL, baseFloorASL * 0.65 + evaluateHamadaMesas(x, z, baseFloorASL, sec) * 0.35)
      : evaluateHamadaMesas(x, z, baseFloorASL, sec);

  // 4. Sculpt smooth brackish Tethys Sea delta mouth shelf (SE/East) with zero jagged shoreline edges
  if (tethysW > 0.005) {
    const seaFloorASL = KEM_KEM_BASE_WATER_ASL - 9.8 + macro * 1.8 + med * 0.7;
    const shelfT = smoothstep(0.06, 0.76, tethysW);
    elevASL = elevASL * (1.0 - shelfT) + seaFloorASL * shelfT;
  }

  // 5. Smooth drivable desert trails linking all 3 grounded Safe Spawn Camps & Tethys Delta overlook
  const applyTrail = (ax: number, az: number, bx: number, bz: number, aslA: number, aslB: number, halfW: number) => {
    const seg = distToSeg(x, z, ax, az, bx, bz);
    if (seg.dist < halfW) {
      const w = 1.0 - smoothstep(halfW * 0.42, halfW, seg.dist);
      const target = aslA + (aslB - aslA) * seg.t;
      elevASL = elevASL * (1.0 - w) + target * w;
    }
  };
  // Taouz Oasis Camp (0, 0) <-> Gara Sbaa River Bend (-680, 560)
  applyTrail(0, 0, -340, 290, 676.0, 674.8, 44);
  applyTrail(-340, 290, -680, 560, 674.8, 673.2, 46);
  // Taouz Oasis Camp (0, 0) <-> Hamada Cliff Outpost (-820, -780)
  applyTrail(0, 0, -420, -390, 676.0, 693.5, 48);
  applyTrail(-420, -390, -820, -780, 693.5, 711.5, 52);
  // Taouz Oasis Camp (0, 0) <-> Tethys Delta Shoals overlook (960, 620)
  applyTrail(0, 0, 520, 300, 676.0, 674.5, 44);

  // 6. Smooth braided delta river channel carving (never cutting into any of the 3 safe spawn camps!)
  const dSpawn1 = Math.hypot(x, z);
  const dSpawn2 = Math.hypot(x + 680, z - 560);
  const dSpawn3 = Math.hypot(x + 820, z + 780);
  if (riverCarveMeters > 0.001 && dSpawn1 > 62 && dSpawn2 > 62 && dSpawn3 > 74) {
    const bedMicro = fine * 0.16;
    const carvedFloor = KEM_KEM_BASE_WATER_ASL + 3.2 - riverCarveMeters + bedMicro;
    if (carvedFloor < elevASL) {
      const blend = smoothstep(0.0, 2.2, riverCarveMeters);
      elevASL = elevASL * (1.0 - blend) + carvedFloor * blend;
    }
  }

  // 7. Crisp grounded flat camp benches at all 3 safe spawn points
  if (dSpawn1 < 48) {
    const w = 1.0 - smoothstep(20, 48, dSpawn1);
    elevASL = elevASL * (1.0 - w) + (676.0 + fine * 0.14) * w;
  }
  if (dSpawn2 < 46) {
    const w = 1.0 - smoothstep(18, 46, dSpawn2);
    elevASL = elevASL * (1.0 - w) + (673.2 + fine * 0.14) * w;
  }
  if (dSpawn3 < 50) {
    const w = 1.0 - smoothstep(20, 50, dSpawn3);
    elevASL = elevASL * (1.0 - w) + (711.5 + fine * 0.16) * w;
  }

  return elevASL;
}

/**
 * Classifies any coordinate in Region 7 (Kem Kem Escarpment) into one of its 4 discoverable sub-zones.
 */
export function classifyKemKemZone(x: number, z: number, elevASL = 676): KemKemZoneId {
  if (evaluateTethysDeltaMouthWeight(x, z) > 0.16 || (x > 760 && z > 280)) {
    return 'tethys_delta_mouth';
  }
  if (elevASL >= 696.0 || (x < -420 && z < -320)) {
    return 'hamada_red_cliffs';
  }
  if (x < -280 && z > 180) {
    return 'gara_sbaa_delta';
  }
  return 'taouz_oasis_flats';
}

export function getNextUndiscoveredKemKemZoneBearing(
  px: number,
  pz: number,
  currentASL: number,
  discovered: Set<KemKemZoneId>
): { zone: KemKemZoneSpec; distanceMeters: number; bearingDeg: number; cardinal: string; hintText: string } | null {
  let best: KemKemZoneSpec | null = null;
  let bestDist = Infinity;
  for (const zone of KEM_KEM_ZONES) {
    if (discovered.has(zone.id)) continue;
    const d = Math.hypot(zone.targetX - px, zone.targetZ - pz);
    if (d < bestDist) {
      bestDist = d;
      best = zone;
    }
  }
  if (!best) return null;
  const dx = best.targetX - px;
  const dz = best.targetZ - pz;
  const bearingDeg = ((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360;
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const cardinal = dirs[Math.round(bearingDeg / 45) % 8];
  const distStr = bestDist >= 1000 ? `${(bestDist / 1000).toFixed(1)} km` : `${Math.round(bestDist)} m`;
  const elevDiff = best.targetASL - currentASL;
  const verb = elevDiff > 16 ? 'Climb' : elevDiff < -16 ? 'Descend' : 'Head';
  return {
    zone: best,
    distanceMeters: bestDist,
    bearingDeg,
    cardinal,
    hintText: `${verb} ${cardinal} (${distStr}) to ${best.shortName} (${best.ageLabel})`,
  };
}

// ============================================================================
// DEDUPLICATED, NON-OVERLAPPING KEM KEM SURVEY MAP LOCALITIES (4000m × 4000m)
// ============================================================================
const EARTH_R = 6378137.0;

function makeKemKemLocality(
  id: string,
  name: string,
  worldX: number,
  worldZ: number,
  elevationASL: number,
  category: RealLocality['category'],
  description: string,
  historicalSignificance: string,
  kemKemZoneId: KemKemZoneId
): RealLocality {
  return {
    id,
    name,
    lat: KEM_KEM_ORIGIN_LAT + (-worldZ / EARTH_R) * (180 / Math.PI),
    lon: KEM_KEM_ORIGIN_LON + (worldX / (EARTH_R * KEM_COS_LAT)) * (180 / Math.PI),
    elevationASL,
    worldX,
    worldZ,
    category,
    description,
    historicalSignificance,
    kemKemZoneId,
  };
}

const RAW_KEM_KEM_LOCALITIES: RealLocality[] = [
  makeKemKemLocality(
    'taouz_oasis_camp',
    'Taouz Oasis Camp (Spawn)',
    0,
    0,
    676,
    'crash_site',
    'Grounded central oasis camp surrounded by wet Weichselia fern floodplains, choppable ancient date palms, and Rebbachisaurus herds.',
    'Safe Spawn Point 1 — Taouz / Kem Kem Escarpment anchor (30.9044° N, -4.0167° W).',
    'taouz_oasis_flats'
  ),
  makeKemKemLocality(
    'gara_sbaa_river_bend',
    'Gara Sbaa River Bend (Spawn)',
    -680,
    560,
    673,
    'river',
    'Broad braided Cenomanian delta riverbend where 15-meter Spinosaurus aegyptiacus wade deep channels hunting 5-meter Onchopristis sawfish.',
    'Safe Spawn Point 2 — Famous Gara Sbaa bonebed yielding Kem Kem Sawfish Rostrum Slabs.',
    'gara_sbaa_delta'
  ),
  makeKemKemLocality(
    'hamada_cliff_outpost',
    'Hamada Cliff Outpost (Spawn)',
    -820,
    -780,
    712,
    'paleo_site',
    'High crimson-ochre sandstone escarpment overlook patrolled by Carcharodontosaurus saharicus while Alanqa saharica launch off cliff rims.',
    'Safe Spawn Point 3 — Upper Kem Kem escarpment rim exposing early Cenomanian red-beds.',
    'hamada_red_cliffs'
  ),
  makeKemKemLocality(
    'tethys_delta_shoals',
    'Tethys Delta Mouth (~94 Ma)',
    1080,
    740,
    670,
    'swamp',
    'Brackish Tethys Sea delta mouth & gravel shoals where river channels fan into emerald-ochre coastal waters teeming with giant sawfish.',
    'Akrabou marine transgression margin capping the 100–94 Ma Kem Kem Group.',
    'tethys_delta_mouth'
  ),
  makeKemKemLocality(
    'weichselia_palm_gallery',
    'Weichselia Palm Gallery',
    560,
    -520,
    684,
    'geological',
    'Lush subtropical gallery forest of Weichselia tree-ferns, ancient palms, and tall conifers grazed by high-spined Rebbachisaurus herds.',
    'Prime Cenomanian riverside woodland corridor bridging Taouz Oasis and northern mesas.',
    'taouz_oasis_flats'
  ),
  makeKemKemLocality(
    'ifezouane_mesa_rim',
    'Ifezouane Crimson Buttes',
    1260,
    -1160,
    756,
    'geological',
    'Towering northeastern crimson-ochre Hamada sandstone mesas offering sweeping 4-kilometer views across the braided Kem Kem valley.',
    'Classic cross-bedded fluvial sandstone escarpment of southeastern Morocco.',
    'hamada_red_cliffs'
  ),
];

/**
 * Strictly deduplicated Kem Kem locality list (unique IDs + minimum pin separation guard)
 * so Survey Map pins can NEVER duplicate or overlap.
 */
export const KEM_KEM_LOCALITIES: RealLocality[] = (() => {
  const seen = new Set<string>();
  const out: RealLocality[] = [];
  for (const loc of RAW_KEM_KEM_LOCALITIES) {
    if (seen.has(loc.id)) continue;
    const overlaps = out.some((other) => Math.hypot(other.worldX - loc.worldX, other.worldZ - loc.worldZ) < 280);
    if (overlaps) continue;
    seen.add(loc.id);
    out.push(loc);
  }
  return out;
})();
