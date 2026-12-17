import { IceAgeZoneId, IceAgeZoneSpec } from '../types/paleo';
import type { RealLocality } from './GeoProjection';

/**
 * IceAgeBiome.ts
 * Pleistocene Ice Age (~13,000–11,000 yrs BP) — Wally's Beach / St. Mary Glacial Corridor,
 * Southwestern Alberta (49.3208° N, -113.2117° W).
 *
 * Coordinate alignment with global engine water plane (VALLEY_WATER_Y = -118.0):
 *   ICE_AGE_BASE_WATER_ASL      = 1090.0 m (St. Mary glacial meltwater valley floor)
 *   ICE_AGE_ORIGIN_ELEVATION_ASL = 1208.0 m (1208 - 1090 = 118.0 -> matches VALLEY_WATER_Y = -118.0)
 *
 * 4 Discoverable Ice Age Sub-Zones:
 *   0. wallys_beach_flats   (~13.3–11.5 ka) Central braided icy turquoise meltwater flats & silt/loess trackways
 *   1. mammoth_steppe       (~13.0–11.2 ka) Sweeping golden-ochre frost-dusted steppe plains & gravel terraces
 *   2. boreal_kettle_ponds  (~12.2–11.0 ka) Snow-laden Picea spruce groves, tundra willows & frozen kettle ponds
 *   3. laurentide_glacier   (~13.5–11.8 ka) North Rim towering fractured blue-white glacial ice cliffs & crevasses
 */

export const ICE_AGE_ORIGIN_LAT = 49.3208;
export const ICE_AGE_ORIGIN_LON = -113.2117;
export const ICE_AGE_ORIGIN_ELEVATION_ASL = 1208.0;
export const ICE_AGE_BASE_WATER_ASL = 1090.0;

export const ICE_AGE_ZONES: IceAgeZoneSpec[] = [
  {
    id: 'wallys_beach_flats',
    order: 0,
    name: "Wally's Beach Meltwater Flats",
    shortName: "Wally's Beach Flats",
    ageLabel: '~13.3 ka BP',
    stageLabel: 'Late Pleistocene · Bølling–Allerød Corridor',
    tagline: 'Braided Turquoise Meltwater River & Loess Trackway Dunes',
    elevationRangeLabel: '1,090–1,112 m Valley',
    minASL: 1086,
    maxASL: 1114,
    hexColor: '#3aaec2',
    accentColor: '#7be3f0',
    specimenName: "Wally's Beach Equus & Mammoth Track Cast",
    specimenDescription:
      'Windblown St. Mary glacial silt & loess slab preserving crisp overlapping hoof prints of Equus conversidens, Camelops, and deep Mammuthus basins.',
    specimenXP: 200,
    targetX: -140,
    targetZ: 185,
    targetASL: 1094,
    landmarkName: "Wally's Beach Trackway",
  },
  {
    id: 'mammoth_steppe',
    order: 1,
    name: 'Mammoth Steppe Grasslands',
    shortName: 'Mammoth Steppe',
    ageLabel: '~12.8 ka BP',
    stageLabel: 'Late Pleistocene · Ice-Free Corridor',
    tagline: 'Sweeping Golden-Ochre Frost-Dusted Steppe & Gravel Terraces',
    elevationRangeLabel: '1,114–1,178 m West/South',
    minASL: 1114,
    maxASL: 1178,
    hexColor: '#c9a65b',
    accentColor: '#ebd08a',
    specimenName: 'Steppe Mammuthus Molar Lamellae',
    specimenDescription:
      'High-crowned ridged molar plate from Mammuthus primigenius adapted to grinding gritty frost-cured steppe sedges and sage.',
    specimenXP: 220,
    targetX: -840,
    targetZ: 540,
    targetASL: 1142,
    landmarkName: 'Golden Outwash Terrace',
  },
  {
    id: 'boreal_kettle_ponds',
    order: 2,
    name: 'Boreal Spruce & Kettle Ponds',
    shortName: 'Boreal Kettle Ponds',
    ageLabel: '~11.8 ka BP',
    stageLabel: 'Younger Dryas · Glacial Moraine',
    tagline: 'Snow-Laden Picea Spruce, Tundra Willows & Frozen Kettle Ponds',
    elevationRangeLabel: '1,126–1,185 m East',
    minASL: 1124,
    maxASL: 1185,
    hexColor: '#4e7a68',
    accentColor: '#98d6be',
    specimenName: 'Kettle Peat Spruce Cone & Muskox Horn Core',
    specimenDescription:
      'Permafrost-preserved Picea glauca cones and dense Bootherium horn-boss fragments recovered from a melting glacial kettle basin.',
    specimenXP: 240,
    targetX: 860,
    targetZ: 340,
    targetASL: 1146,
    landmarkName: 'Frozen Kettle Tarn',
  },
  {
    id: 'laurentide_glacier',
    order: 3,
    name: 'Laurentide Glacier Face',
    shortName: 'Laurentide Ice Wall',
    ageLabel: '~13.5 ka BP',
    stageLabel: 'Late Glacial Maximum · Ice Margin',
    tagline: 'Towering Fractured Blue-White Ice Cliffs, Crevasses & Erratics',
    elevationRangeLabel: '1,185–1,275 m North Rim',
    minASL: 1185,
    maxASL: 1278,
    hexColor: '#7ec8e8',
    accentColor: '#d9f6ff',
    specimenName: 'Laurentide Ice-Erratic Quartzite Core',
    specimenDescription:
      'Striated Precambrian quartzite erratic plucked from the Canadian Shield and dropped along the fractured blue-white Laurentide terminal ice wall.',
    specimenXP: 280,
    targetX: 90,
    targetZ: -960,
    targetASL: 1218,
    landmarkName: 'Laurentide Ice Cliff',
  },
];

export const ICE_AGE_ZONE_BY_ID: Record<IceAgeZoneId, IceAgeZoneSpec> = ICE_AGE_ZONES.reduce(
  (acc, z) => {
    acc[z.id] = z;
    return acc;
  },
  {} as Record<IceAgeZoneId, IceAgeZoneSpec>
);

// ============================================================================
// BRAIDED ST. MARY GLACIAL MELTWATER RIVER WAYPOINTS
// ============================================================================
export interface IceAgeRiverWaypoint {
  x: number;
  z: number;
  halfWidth: number;
  depth: number;
  speedMult: number;
  isFord?: boolean;
}

export const ICE_AGE_MAIN_RIVER_WAYPOINTS: IceAgeRiverWaypoint[] = [
  { x: -2050, z: 360, halfWidth: 32, depth: 3.1, speedMult: 1.25 },
  { x: -1460, z: 240, halfWidth: 36, depth: 2.8, speedMult: 1.18 },
  { x: -940, z: 120, halfWidth: 42, depth: 2.4, speedMult: 1.14 },
  { x: -480, z: 165, halfWidth: 46, depth: 1.8, speedMult: 1.08 },
  { x: -165, z: 195, halfWidth: 52, depth: 0.65, speedMult: 0.94, isFord: true }, // Wally's Beach Trackway Ford
  { x: 185, z: 135, halfWidth: 44, depth: 2.2, speedMult: 1.12 },
  { x: 520, z: 18, halfWidth: 38, depth: 2.7, speedMult: 1.22 },
  { x: 960, z: -115, halfWidth: 36, depth: 2.9, speedMult: 1.25 },
  { x: 1480, z: -210, halfWidth: 40, depth: 3.0, speedMult: 1.20 },
  { x: 2080, z: -280, halfWidth: 44, depth: 3.2, speedMult: 1.16 },
];

// North braided meltwater side-channel fed directly by glacial runoff from the Laurentide Ice Wall
export const ICE_AGE_BRAID_NORTH_WAYPOINTS: IceAgeRiverWaypoint[] = [
  { x: -320, z: -860, halfWidth: 16, depth: 2.4, speedMult: 1.48 }, // Glacial Ice Cave Outflow
  { x: -260, z: -560, halfWidth: 19, depth: 2.2, speedMult: 1.38 },
  { x: -210, z: -240, halfWidth: 22, depth: 1.9, speedMult: 1.28 },
  { x: -195, z: 10, halfWidth: 24, depth: 1.5, speedMult: 1.18 },
  { x: -165, z: 195, halfWidth: 28, depth: 0.72, speedMult: 1.02, isFord: true },
];

// Braided south bar loop creating sandy loess silt islands at Wally's Beach
export const ICE_AGE_BRAID_SOUTH_WAYPOINTS: IceAgeRiverWaypoint[] = [
  { x: -640, z: 145, halfWidth: 20, depth: 1.6, speedMult: 1.04 },
  { x: -360, z: 285, halfWidth: 26, depth: 1.4, speedMult: 0.96 },
  { x: -60, z: 320, halfWidth: 24, depth: 1.2, speedMult: 0.92, isFord: true },
  { x: 210, z: 230, halfWidth: 22, depth: 1.6, speedMult: 1.05 },
  { x: 380, z: 92, halfWidth: 20, depth: 1.9, speedMult: 1.15 },
];

// ============================================================================
// PERCHED FROZEN GLACIAL KETTLE PONDS (Boreal Spruce & Moraine Basin)
// ============================================================================
export interface IceAgeKettlePond {
  id: string;
  centerX: number;
  centerZ: number;
  radiusX: number;
  radiusZ: number;
  surfaceASL: number;
  depth: number;
}

export const ICE_AGE_KETTLE_PONDS: IceAgeKettlePond[] = [
  {
    id: 'kettle_pond_east_main',
    centerX: 830,
    centerZ: 310,
    radiusX: 52,
    radiusZ: 42,
    surfaceASL: 1138.4,
    depth: 3.4,
  },
  {
    id: 'kettle_pond_se_tarn',
    centerX: 1085,
    centerZ: 560,
    radiusX: 40,
    radiusZ: 34,
    surfaceASL: 1143.0,
    depth: 2.9,
  },
  {
    id: 'kettle_pond_ne_spruce',
    centerX: 690,
    centerZ: -380,
    radiusX: 34,
    radiusZ: 28,
    surfaceASL: 1136.5,
    depth: 2.6,
  },
];

// ============================================================================
// SELF-CONTAINED DETERMINISTIC NOISE FOR GLACIAL RELIEF & CREVASSES
// ============================================================================
function hash2(ix: number, iz: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + 2718281;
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

function iceFbm(x: number, z: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let px = x;
  let pz = z;
  for (let i = 0; i < octaves; i++) {
    sum += (valueNoise2D(px, pz) * 2 - 1) * amp;
    norm += amp;
    const nx = (0.8 * px - 0.6 * pz) * 2.04 + 13.7;
    const nz = (0.6 * px + 0.8 * pz) * 2.04 - 9.3;
    px = nx;
    pz = nz;
    amp *= 0.5;
  }
  return norm > 0 ? sum / norm : 0;
}

function iceRidged(x: number, z: number, octaves = 3): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let px = x;
  let pz = z;
  for (let i = 0; i < octaves; i++) {
    const v = 1.0 - Math.abs(valueNoise2D(px, pz) * 2 - 1);
    sum += v * v * amp;
    norm += amp;
    const nx = (0.8 * px - 0.6 * pz) * 2.13 + 21.1;
    const nz = (0.6 * px + 0.8 * pz) * 2.13 + 6.4;
    px = nx;
    pz = nz;
    amp *= 0.48;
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

/**
 * Evaluates Laurentide Glacier North Rim front edge Z coordinate (waves naturally between z = -720 and z = -880).
 */
export function getLaurentideFrontZ(x: number): number {
  const macroWave = iceFbm(x * 0.0012 + 2.4, 1.7, 3) * 145.0;
  const lobeNotch = Math.exp(-Math.pow((x + 310) / 145, 2)) * 95.0; // Ice meltwater portal notch near x=-310
  return -760.0 + macroWave - lobeNotch;
}

/**
 * Returns 0..1 ice-sheet weight (1 = on/inside Laurentide Glacier face & ice shelf).
 */
export function evaluateLaurentideIceMask(x: number, z: number): number {
  const frontZ = getLaurentideFrontZ(x);
  return 1.0 - smoothstep(frontZ - 140.0, frontZ + 45.0, z);
}

/**
 * Evaluates perched frozen kettle ponds in the Boreal Spruce moraine zone.
 */
export function evaluateIceAgeKettlePonds(x: number, z: number): {
  id: string;
  surfaceASL: number;
  surfaceY: number;
  bedASL: number;
  centerX: number;
  centerZ: number;
  edgeDist: number;
} | null {
  for (let i = 0; i < ICE_AGE_KETTLE_PONDS.length; i++) {
    const p = ICE_AGE_KETTLE_PONDS[i];
    const dx = (x - p.centerX) / p.radiusX;
    const dz = (z - p.centerZ) / p.radiusZ;
    const r = Math.hypot(dx, dz);
    if (r <= 1.0) {
      const bowl = Math.max(0.25, 1.0 - r * r);
      const bedASL = p.surfaceASL - p.depth * bowl;
      return {
        id: p.id,
        surfaceASL: p.surfaceASL,
        surfaceY: p.surfaceASL - ICE_AGE_ORIGIN_ELEVATION_ASL,
        bedASL,
        centerX: p.centerX,
        centerZ: p.centerZ,
        edgeDist: (1.0 - r) * Math.min(p.radiusX, p.radiusZ),
      };
    }
  }
  return null;
}

/**
 * Computes true 1:1 elevation (meters ASL) for the Wally's Beach / St. Mary Glacial Corridor.
 * Blends real AWS Mapzen Terrarium foothills elevation (when loaded) with authentic Late Pleistocene
 * glacial geomorphology: Laurentide Ice Cliff (North Rim), Wally's Beach braided meltwater flats,
 * sweeping Mammoth Steppe terraces (West/South), and Boreal Spruce & Kettle Moraine hills (East).
 */
export function computeIceAgeElevationASL(
  x: number,
  z: number,
  riverCarveMeters: number,
  distToWaterEdge: number,
  terrariumASL: number | null,
  terrariumFloorASL: number | null = null
): number {
  const waterASL = ICE_AGE_BASE_WATER_ASL;

  // 1. Wide braided meltwater valley floor around St. Mary River & Wally's Beach flats
  const valleyHalf = 140.0 + iceFbm(x * 0.0011, z * 0.0011, 2) * 30.0;
  const terraceSpan = 240.0;
  const bankT = smoothstep(valleyHalf, valleyHalf + terraceSpan, distToWaterEdge);

  // Subtle windswept silt & loess ripples along Wally's Beach flats (+2.4m..+6.5m above river)
  const loessDunes =
    (iceFbm(x * 0.0085 + 4.1, z * 0.0062 - 2.2, 3) * 0.5 + 0.5) * 3.0 * (1.0 - bankT);

  // Sweeping Mammoth Steppe & Boreal moraine relief: true AWS Terrarium DEM when available, seeded fallback when offline
  let steppeTerraceASL: number;
  if (terrariumASL !== null && Number.isFinite(terrariumASL)) {
    const floorRef =
      terrariumFloorASL !== null && Number.isFinite(terrariumFloorASL)
        ? terrariumFloorASL
        : 1088.0;
    const realRelief = Math.max(0.0, Math.min(240.0, terrariumASL - floorRef));
    const microGain = iceFbm(x * 0.015, z * 0.015, 2) * 0.4;
    steppeTerraceASL = waterASL + 3.2 + loessDunes + realRelief * (0.22 + 0.78 * bankT) + microGain;
  } else {
    const demFallback = iceFbm(x * 0.00055 + 3.2, z * 0.00055 - 1.9, 4) * 26.0;
    const eastMoraine = smoothstep(260.0, 740.0, x) * (1.0 - smoothstep(-620.0, -900.0, z));
    const moraineHummocks =
      (iceFbm(x * 0.0042 + 7.4, z * 0.0042 + 1.8, 3) * 14.0 +
        iceFbm(x * 0.011, z * 0.011, 2) * 4.5) *
      eastMoraine;
    steppeTerraceASL =
      waterASL +
      3.2 +
      loessDunes +
      bankT * 46.0 +
      demFallback * (0.28 + 0.72 * bankT) +
      moraineHummocks;
  }

  let elevASL = steppeTerraceASL;

  // 3. Boreal Frozen Kettle Pond basins carved smoothly into eastern glacial moraine
  for (let i = 0; i < ICE_AGE_KETTLE_PONDS.length; i++) {
    const p = ICE_AGE_KETTLE_PONDS[i];
    const dx = (x - p.centerX) / (p.radiusX * 1.48);
    const dz = (z - p.centerZ) / (p.radiusZ * 1.48);
    const r = Math.hypot(dx, dz);
    if (r < 1.0) {
      const innerR = Math.hypot((x - p.centerX) / p.radiusX, (z - p.centerZ) / p.radiusZ);
      const rimTarget = p.surfaceASL + 2.6;
      const bedTarget = p.surfaceASL - p.depth * Math.max(0, 1.0 - innerR * innerR);
      const target = innerR <= 1.0 ? bedTarget : rimTarget + (elevASL - rimTarget) * smoothstep(1.0, 1.48, innerR);
      const blend = 1.0 - smoothstep(0.62, 1.0, r);
      elevASL = elevASL * (1.0 - blend) + target * blend;
    }
  }

  // 4. Laurentide Glacier Face (North Rim): Towering fractured blue-white ice wall + deep crevasses
  const frontZ = getLaurentideFrontZ(x);
  if (z < frontZ + 95.0) {
    // Steep fractured ice cliff rising +85m to +145m above meltwater flats
    const cliffT = 1.0 - smoothstep(frontZ - 95.0, frontZ + 18.0, z);
    const backSlope = 1.0 - smoothstep(frontZ - 580.0, frontZ - 90.0, z);
    // Smoothly stepped glacier serac ledges (zero hard floor discontinuities)
    const seracNoise = iceRidged(x * 0.0085 + 1.3, z * 0.0095 - 4.7, 3);
    const seracScaled = seracNoise * 5.0;
    const seracBand = Math.floor(seracScaled);
    const seracFrac = seracScaled - seracBand;
    const facetStep = ((seracBand + smoothstep(0.18, 0.82, seracFrac)) / 5.0) * 14.0 + seracNoise * 12.0;

    // Deep blue glacial crevasses cutting across the upper ice sheet
    const crevLine = Math.abs(iceFbm(x * 0.011 + z * 0.003, z * 0.019 - x * 0.004, 2));
    const crevasseCut = (1.0 - smoothstep(0.02, 0.14, crevLine)) * 18.5 * smoothstep(0.45, 0.92, cliffT);

    const iceHeightASL =
      waterASL + 26.0 + cliffT * 96.0 + backSlope * 44.0 + facetStep * cliffT - crevasseCut;
    const iceBlend = smoothstep(frontZ + 70.0, frontZ - 12.0, z);
    elevASL = elevASL * (1.0 - iceBlend) + Math.max(elevASL, iceHeightASL) * iceBlend;
  }

  // 5. Expedition Basecamp Bench at (0, 0) overlooking Wally's Beach (~1126m ASL, crisp ramp down to river)
  const distCamp = Math.hypot(x, z);
  const rampSeg1 = distToSeg(x, z, 0, 18, -55, 86);
  const rampSeg2 = distToSeg(x, z, -55, 86, -110, 145);
  let rampW = 0;
  let rampASL = elevASL;
  if (rampSeg1.dist < 38) {
    const w = 1.0 - smoothstep(16, 38, rampSeg1.dist);
    rampW = w;
    rampASL = 1126.0 + (1107.0 - 1126.0) * rampSeg1.t;
  }
  if (rampSeg2.dist < 38) {
    const w = 1.0 - smoothstep(16, 38, rampSeg2.dist);
    if (w > rampW) {
      rampW = w;
      rampASL = 1107.0 + (1093.8 - 1107.0) * rampSeg2.t;
    }
  }
  if (rampW > 0.001) {
    elevASL = elevASL * (1.0 - rampW) + rampASL * rampW;
  }

  // Gentle elevated basecamp terrace at (0, 0) (~1126m ASL -> worldY = -82m, clear panoramic sightline!)
  if (distCamp < 82.0) {
    const padBlend = 1.0 - smoothstep(26.0, 82.0, distCamp);
    const padH = 1126.0 + iceFbm(x * 0.02, z * 0.02, 2) * 0.45;
    elevASL = elevASL * (1.0 - padBlend) + padH * padBlend;
  }

  // 6. Carve the braided St. Mary glacial meltwater channels
  if (riverCarveMeters > 0.001 && distCamp > 48.0) {
    const bedMicro = iceFbm(x * 0.036, z * 0.036, 2) * 0.22;
    const carvedFloor = waterASL + 2.8 - riverCarveMeters + bedMicro;
    if (carvedFloor < elevASL) {
      const blend = smoothstep(0.0, 2.0, riverCarveMeters);
      elevASL = elevASL * (1.0 - blend) + carvedFloor * blend;
    }
  }

  // Level 24m Arctic Outpost clearing right at (0, 0) for shelter, campfire & parked vehicles
  if (distCamp < 24.0) {
    const padT = smoothstep(12.0, 24.0, distCamp);
    elevASL = 1126.0 * (1.0 - padT) + elevASL * padT;
  }

  return elevASL;
}

/**
 * Classifies any (x, z, elevationASL) point into one of the 4 discoverable Pleistocene Ice Age sub-zones.
 */
export function classifyIceAgeZone(x: number, z: number, elevationASL: number): IceAgeZoneId {
  // 1. Laurentide Glacier Face on North Rim
  const frontZ = getLaurentideFrontZ(x);
  if (z < frontZ + 80.0 || elevationASL >= 1185.0) {
    return 'laurentide_glacier';
  }
  // 2. Wally's Beach Meltwater Flats along the central braided St. Mary valley
  if (elevationASL < 1114.0 && Math.abs(z - (165.0 - x * 0.18)) < 360.0) {
    return 'wallys_beach_flats';
  }
  // 3. Boreal Spruce & Frozen Kettle Ponds on the eastern glacial moraine
  if (x > 360.0 && z > frontZ + 60.0) {
    return 'boreal_kettle_ponds';
  }
  // 4. Sweeping Mammoth Steppe Grasslands across west & south outwash terraces
  return 'mammoth_steppe';
}

export function getNextUndiscoveredIceAgeZoneBearing(
  px: number,
  pz: number,
  currentASL: number,
  discovered: ReadonlySet<IceAgeZoneId>
): { zone: IceAgeZoneSpec; distanceMeters: number; bearingDeg: number; cardinal: string; hintText: string } | null {
  let best: IceAgeZoneSpec | null = null;
  let bestDist = Infinity;
  for (const zone of ICE_AGE_ZONES) {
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
  const distStr =
    bestDist >= 1000 ? `${(bestDist / 1000).toFixed(1)} km` : `${Math.round(bestDist)} m`;
  const elevDiff = best.targetASL - currentASL;
  const verticalVerb = elevDiff > 18 ? 'Climb' : elevDiff < -18 ? 'Descend' : 'Head';
  const hintText = `${verticalVerb} ${cardinal} (${distStr}) to ${best.shortName} (${best.ageLabel})`;
  return { zone: best, distanceMeters: bestDist, bearingDeg, cardinal, hintText };
}

// ============================================================================
// REAL-WORLD WALLY'S BEACH / ST. MARY GLACIAL CORRIDOR LOCALITIES
// ============================================================================
const EARTH_R = 6378137.0;
const ICE_COS_LAT = Math.cos((ICE_AGE_ORIGIN_LAT * Math.PI) / 180);

function makeIceLocality(
  id: string,
  name: string,
  worldX: number,
  worldZ: number,
  elevationASL: number,
  category: RealLocality['category'],
  description: string,
  historicalSignificance: string,
  iceAgeZoneId: IceAgeZoneId
): RealLocality {
  const lat = ICE_AGE_ORIGIN_LAT + (-worldZ / EARTH_R) * (180 / Math.PI);
  const lon = ICE_AGE_ORIGIN_LON + (worldX / (EARTH_R * ICE_COS_LAT)) * (180 / Math.PI);
  return {
    id,
    name,
    lat,
    lon,
    elevationASL,
    worldX,
    worldZ,
    category,
    description,
    historicalSignificance,
    iceAgeZoneId,
  };
}

export const ICE_AGE_LOCALITIES: RealLocality[] = [
  makeIceLocality(
    'ice_basecamp',
    'St. Mary Glacial Outpost (Camp)',
    0,
    0,
    1126,
    'crash_site',
    'Expedition polar camp perched on an outwash bench overlooking Wally\'s Beach Meltwater Flats with a blazing warmth campfire.',
    'Primary research station anchored at 49.3208° N, -113.2117° W in the Late Pleistocene Ice-Free Corridor.',
    'mammoth_steppe'
  ),
  makeIceLocality(
    'wallys_beach_trackway',
    "Wally's Beach Trackway Flats",
    -140,
    185,
    1094,
    'river',
    'Braided turquoise glacial meltwater ford bordered by wind-scoured loess flats preserving hundreds of Mammuthus, Equus, and Camelops tracks.',
    'World-famous 13,300-year-old southwestern Alberta megafauna tracksite and Clovis-era hunting locality.',
    'wallys_beach_flats'
  ),
  makeIceLocality(
    'laurentide_ice_wall',
    'Laurentide Glacier Face',
    90,
    -960,
    1218,
    'geological',
    'Towering fractured blue-white glacial ice cliffs, deep blue crevasses, and Canadian Shield erratic boulders lining the northern horizon.',
    'Retreating southwestern margin of the continental Laurentide Ice Sheet ~13,500–11,800 yrs BP.',
    'laurentide_glacier'
  ),
  makeIceLocality(
    'mammoth_steppe_terrace',
    'Mammoth Steppe Outwash Plains',
    -840,
    540,
    1142,
    'paleo_site',
    'Wide golden-ochre frost-dusted steppe grasslands swept by katabatic winds—prime grazing territory for Woolly Mammoths, Bison antiquus, and Helmeted Muskoxen.',
    'Productive herbaceous mammoth-steppe corridor connecting Beringia to southern Alberta.',
    'mammoth_steppe'
  ),
  makeIceLocality(
    'boreal_kettle_tarns',
    'Boreal Spruce & Frozen Kettle Ponds',
    860,
    340,
    1146,
    'swamp',
    'Snow-laden Picea spruce woods and tundra willow groves surrounding glass-frozen glacial kettle ponds left by melting buried ice blocks.',
    'Post-glacial Younger Dryas spruce refugium frequented by Homotherium ambush packs and Giant Short-Faced Bears.',
    'boreal_kettle_ponds'
  ),
  makeIceLocality(
    'glacial_outflow_portal',
    'St. Mary Subglacial Meltwater Portal',
    -310,
    -840,
    1148,
    'geological',
    'Roaring icy-blue braided channel emerging from a fractured ice notch at the base of the Laurentide Ice Wall.',
    'Primary glacial flour sediment source tinting Wally\'s Beach meltwater channels vivid glacial turquoise.',
    'laurentide_glacier'
  ),
];
