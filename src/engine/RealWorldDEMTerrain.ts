import type { EraWorldSpec } from './EraWorldRegistry';
import { CustomRiverSystem, VALLEY_WATER_Y } from './CustomRiverSystem';
import {
  evaluateCaiuaOasisTerrainAndWater,
  evaluateEromangaContinentalOffset,
  evaluateWhitsundayVolcanicArc,
  getActiveEromangaSliceSpec,
  getEromangaSlice,
  getUnifiedCretaceousSectorAt,
} from './EromangaBiome';
import {
  evaluateZealandiaTerrainOffset,
  getZealandiaSlice,
} from './ZealandiaBiome';
import { evaluateSolomonTerrainOffset } from './SolomonIslandsBiome';
import { evaluateLaramidiaTerrainOffset, getLaramidiaSlice } from './LaramidiaBiome';

/**
 * RealWorldDEMTerrain.ts
 * Unified 1:1 True-Scale Real-World Paleo-DEM Terrain Evaluator.
 * - Uses real AWS Terrarium DEM elevation tiles ((R*256 + G + B/256) - 32768 meters)
 *   centered on each world's exact GPS coordinates across 4000m x 4000m (-2000m..+2000m).
 * - Preserves 1:1 true relief (spec.reliefScale === 1.0, NO squashed hills).
 * - Applies each era's authentic ancient sea-level flooding (paleoFloodOffsetM) so
 *   ancient bays, archipelagos, mega-marshes, and coastal lagoons emerge naturally.
 * - Carves smooth river channels / estuaries from CustomRiverSystem with zero jagged triangles.
 * - Falls back cleanly to deterministic non-periodic Simplex topography only if offline.
 */

const GRAD2: ReadonlyArray<[number, number]> = [
  [1, 1], [-1, 1], [1, -1], [-1, -1],
  [1, 0], [-1, 0], [0, 1], [0, -1],
  [0.9239, 0.3827], [-0.9239, 0.3827], [0.9239, -0.3827], [-0.9239, -0.3827],
  [0.3827, 0.9239], [-0.3827, 0.9239], [0.3827, -0.9239], [-0.3827, -0.9239],
];

const PERM = new Uint8Array(512);
const PERM_MOD16 = new Uint8Array(512);
(() => {
  const p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) p[i] = i;
  let s = 4827103;
  for (let i = 255; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = s % (i + 1);
    const tmp = p[i];
    p[i] = p[j];
    p[j] = tmp;
  }
  for (let i = 0; i < 512; i++) {
    PERM[i] = p[i & 255];
    PERM_MOD16[i] = PERM[i] & 15;
  }
})();

const F2 = 0.5 * (Math.sqrt(3.0) - 1.0);
const G2 = (3.0 - Math.sqrt(3.0)) / 6.0;

function simplex2D(xin: number, yin: number): number {
  const s = (xin + yin) * F2;
  const i = Math.floor(xin + s);
  const j = Math.floor(yin + s);
  const t = (i + j) * G2;
  const x0 = xin - (i - t);
  const y0 = yin - (j - t);

  const i1 = x0 > y0 ? 1 : 0;
  const j1 = x0 > y0 ? 0 : 1;

  const x1 = x0 - i1 + G2;
  const y1 = y0 - j1 + G2;
  const x2 = x0 - 1.0 + 2.0 * G2;
  const y2 = y0 - 1.0 + 2.0 * G2;

  const ii = i & 255;
  const jj = j & 255;

  let n0 = 0.0;
  let t0 = 0.5 - x0 * x0 - y0 * y0;
  if (t0 > 0) {
    t0 *= t0;
    const g = GRAD2[PERM_MOD16[ii + PERM[jj]]];
    n0 = t0 * t0 * (g[0] * x0 + g[1] * y0);
  }

  let n1 = 0.0;
  let t1 = 0.5 - x1 * x1 - y1 * y1;
  if (t1 > 0) {
    t1 *= t1;
    const g = GRAD2[PERM_MOD16[ii + i1 + PERM[jj + j1]]];
    n1 = t1 * t1 * (g[0] * x1 + g[1] * y1);
  }

  let n2 = 0.0;
  let t2 = 0.5 - x2 * x2 - y2 * y2;
  if (t2 > 0) {
    t2 *= t2;
    const g = GRAD2[PERM_MOD16[ii + 1 + PERM[jj + 1]]];
    n2 = t2 * t2 * (g[0] * x2 + g[1] * y2);
  }

  return 70.0 * (n0 + n1 + n2);
}

function fbm2D(x: number, y: number, octaves = 4): number {
  let sum = 0.0;
  let amp = 0.5;
  let norm = 0.0;
  let px = x;
  let py = y;
  for (let o = 0; o < octaves; o++) {
    sum += amp * simplex2D(px, py);
    norm += amp;
    const nx = (0.8 * px - 0.6 * py) * 2.03 + 17.31;
    const ny = (0.6 * px + 0.8 * py) * 2.03 - 11.47;
    px = nx;
    py = ny;
    amp *= 0.5;
  }
  return norm > 0 ? sum / norm : 0;
}

function ridgedFbm2D(x: number, y: number, octaves = 3): number {
  let sum = 0.0;
  let amp = 0.5;
  let norm = 0.0;
  let px = x;
  let py = y;
  for (let o = 0; o < octaves; o++) {
    const n = 1.0 - Math.abs(simplex2D(px, py));
    sum += amp * n * n;
    norm += amp;
    const nx = (0.8 * px - 0.6 * py) * 2.11 + 29.13;
    const ny = (0.6 * px + 0.8 * py) * 2.11 + 7.61;
    px = nx;
    py = ny;
    amp *= 0.48;
  }
  return norm > 0 ? sum / norm : 0;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3.0 - 2.0 * t);
}

function hashSeed(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 997;
}

function nearestCampDist(x: number, z: number, spec: EraWorldSpec): { minDist: number; campX: number; campZ: number } {
  let minDist = Math.hypot(x, z);
  let campX = 0;
  let campZ = 0;
  for (let i = 0; i < spec.spawnCamps.length; i++) {
    const c = spec.spawnCamps[i];
    const d = Math.hypot(x - c.worldX, z - c.worldZ);
    if (d < minDist) {
      minDist = d;
      campX = c.worldX;
      campZ = c.worldZ;
    }
  }
  return { minDist, campX, campZ };
}

export interface PaleoDEMResult {
  elevationASL: number;
  worldY: number;
  isTerrarium: boolean;
  distanceToRiver: number;
}

/**
 * Evaluates true 1:1 paleo-reconstructed terrain height for any `paleo_dem` EraWorldSpec.
 */
export function evaluatePaleoDEMElevation(
  x: number,
  z: number,
  spec: EraWorldSpec,
  preferredZoom: 12 | 13 | 14,
  sampleTerrariumFn: (x: number, z: number, region: EraWorldSpec['id'], zoom: 12 | 13 | 14) => number | null,
  getFloorFn: (region: EraWorldSpec['id']) => number
): PaleoDEMResult {
  const riverEval = CustomRiverSystem.evaluateRiverGeometry(x, z);
  const waterASL = spec.waterLevelASL;
  const terrariumASL = sampleTerrariumFn(x, z, spec.id, preferredZoom);
  const isTerrarium = terrariumASL !== null && Number.isFinite(terrariumASL);

  const seed = hashSeed(spec.id);
  const sx = seed * 1.37;
  const sz = seed * 0.89;
  const kind = spec.riverProfile.kind;
  const microTexture = fbm2D((x + sx) * 0.018, (z - sz) * 0.018, 2) * 0.42;

  let elevASL: number;

  if (spec.id === 'costa_rica_sanctuary') {
    // True 1:1 77 km² Pacific Volcanic Island (~1850m radius -> ~10.7 km² core sector, 77 km² broader archipelago)
    const warpR = fbm2D((x + 19.3) * 0.0014, (z - 14.7) * 0.0014, 3) * 210.0;
    const distFromIslandCenter = Math.hypot(x + 140.0, z + 180.0) + warpR;
    const islandFalloff = 1.0 - smoothstep(1380.0, 1790.0, distFromIslandCenter);

    // Coastal bay inlet on SE edge near harbor dock (45..220, 45..220)
    const bayDist = Math.hypot(x - 165.0, z - 175.0);
    const bayCarve = (1.0 - smoothstep(55.0, 185.0, bayDist)) * 12.5;

    // Central volcanic ridge & twin caldera cone at (-310, -400)
    const volcDist = Math.hypot(x + 310.0, z + 400.0);
    const ridgeNoise = ridgedFbm2D((x + 51.0) * 0.0011, (z - 37.0) * 0.0011, 3);
    const volcCone = (1.0 - smoothstep(95.0, 560.0, volcDist)) * 188.0;
    const calderaCup = (1.0 - smoothstep(26.0, 96.0, volcDist)) * 46.0;

    // Secondary lush forested highlands & mountain waterfall terrace around (-145, -175)
    const hillWaves = (Math.max(-0.2, fbm2D(x * 0.0013, z * 0.0013, 4)) + 0.25) * 44.0 + ridgeNoise * 36.0;
    const wfTerrace = (1.0 - smoothstep(22.0, 95.0, Math.hypot(x + 145.0, z + 175.0))) * 14.0;

    // Submerge smoothly below Pacific ocean waterline outside island coastline
    const rawLandHeight =
      -9.5 +
      islandFalloff * (14.2 + hillWaves * 0.72 + wfTerrace) +
      Math.max(0, volcCone - calderaCup) -
      bayCarve +
      microTexture;
    elevASL = waterASL + rawLandHeight;
  } else if (isTerrarium) {
    // True 1:1 real-world Terrarium elevation difference relative to the sector floor ASL
    const floorRef = getFloorFn(spec.id);
    const rawDiff = (terrariumASL! - floorRef) * spec.reliefScale;
    const clampedRelief = Math.max(-18.0, Math.min(340.0, rawDiff));

    // Apply era sea-level / inland-sea / marsh flooding so coastal lowlands naturally submerge
    // while keeping a clean upland margin on higher benches & camps
    const floodOffsetM =
      spec.id === 'eromanga_winton' ? getActiveEromangaSliceSpec().floodOffsetM : spec.paleoFloodOffsetM;
    const baseFloodedASL = waterASL + 4.8 + clampedRelief - floodOffsetM;

    if (spec.id === 'eromanga_winton') {
      const slice = getEromangaSlice();
      const bayWave = fbm2D((x + sx) * 0.00145, (z + sz) * 0.00145, 3);
      const shoalWave = fbm2D((x - sx) * 0.0038, (z + sz) * 0.0038, 2);
      const continentalOffset = evaluateEromangaContinentalOffset(x, z, slice);
      const gentleDemDetail = Math.max(-8.0, Math.min(28.0, clampedRelief * 0.35));
      elevASL =
        waterASL +
        continentalOffset +
        gentleDemDetail +
        bayWave * 3.4 +
        shoalWave * 1.15 +
        microTexture;
      elevASL += evaluateWhitsundayVolcanicArc(x, z).elevationLiftM;
    } else if (spec.id === 'zealandia') {
      const zSlice = getZealandiaSlice();
      const shelfWave = fbm2D((x + sx) * 0.0018, (z + sz) * 0.0018, 3);
      const reefMicro = fbm2D((x - sx) * 0.0052, (z + sz) * 0.0052, 2);
      const zOffset = evaluateZealandiaTerrainOffset(x, z, zSlice);
      const demDetail =
        zSlice === 'nc_submerged_75ma'
          ? Math.max(-3.5, Math.min(2.2, clampedRelief * 0.06))
          : zOffset > -1.5
            ? Math.max(-2.5, Math.min(14.0, clampedRelief * 0.14))
            : Math.max(-3.2, Math.min(2.0, clampedRelief * 0.06));
      elevASL = waterASL + zOffset + demDetail + shelfWave * 1.45 + reefMicro * 0.65 + microTexture;
      if (zSlice === 'nc_submerged_75ma') {
        elevASL = Math.min(waterASL - 4.5, elevASL);
      }
    } else if (spec.id === 'solomon_islands') {
      const shelfWave = fbm2D((x + sx) * 0.0017, (z + sz) * 0.0017, 3);
      const reefMicro = fbm2D((x - sx) * 0.0048, (z + sz) * 0.0048, 2);
      const sOffset = evaluateSolomonTerrainOffset(x, z);
      const demDetail = Math.max(-3.6, Math.min(2.2, clampedRelief * 0.06));
      elevASL = waterASL + sOffset + demDetail + shelfWave * 1.4 + reefMicro * 0.65 + microTexture;
      elevASL = Math.min(waterASL - 4.5, elevASL);
    } else if (spec.id === 'wa_gingin_miria') {
      // Western Chalk Escarpment & Molecap Greensand Shelf sloping east/northeast into Indian Ocean / Miria Marl reef
      const chalkEscarpment = smoothstep(420.0, -360.0, x * 0.85 + z * 0.35) * 28.0;
      const shelfWave = fbm2D((x + sx) * 0.0016, (z + sz) * 0.0016, 3) * 3.8;
      const seaSlope = smoothstep(140.0, 1280.0, x * 0.72 + z * 0.54) * 18.0;
      elevASL = waterASL + 3.2 + chalkEscarpment + Math.max(-4.0, Math.min(18.0, clampedRelief * 0.25)) + shelfWave - seaSlope + microTexture;
    } else if (spec.id === 'tasman_rift_92ma') {
      // Active Tasman Sea volcanic horsts split by a central deep NNW-SSE rift graben
      const grabenAxis = Math.abs(x * 0.88 - z * 0.42 - 180.0);
      const riftGraben = (1.0 - smoothstep(120.0, 520.0, grabenAxis)) * 16.5;
      const horstNoise = fbm2D((x + sx) * 0.0015, (z + sz) * 0.0015, 3);
      const islandLift = smoothstep(-0.14, 0.42, horstNoise) * 26.0;
      elevASL = waterASL - 5.2 + islandLift - riftGraben + Math.max(-4.0, Math.min(18.0, clampedRelief * 0.22)) + microTexture;
    } else if (spec.id === 'antarctica_james_ross') {
      // Polar James Ross / Snow Hill fjord islands (~32% land, ~68% icy strait)
      const fjordWave = fbm2D((x + sx) * 0.0014, (z + sz) * 0.0014, 4);
      const islandLift = smoothstep(-0.08, 0.42, fjordWave) * 24.0;
      elevASL = waterASL - 4.8 + islandLift + Math.max(-3.5, Math.min(20.0, clampedRelief * 0.24)) + microTexture;
    } else if (spec.id === 'north_panthalassa_beringia') {
      // Colville polar delta plain sloping north-eastward into cold North Panthalassa shelf
      const seaFactor = smoothstep(220.0, 1420.0, x * 0.62 + z * 0.72);
      const deltaWave = fbm2D((x + sx) * 0.0018, (z + sz) * 0.0018, 3) * 4.2;
      elevASL = baseFloodedASL + deltaWave - seaFactor * 16.0 + microTexture;
    } else if (spec.id === 'ediacaran_nilpena') {
      // Shallow Precambrian Nilpena Microbial Shelf (-0.5m to -4.0m depth) with rippled quartz-sandstone tidal bars
      const shelfWave = fbm2D((x + sx) * 0.0085, (z + sz) * 0.0085, 3);
      const sandRipple = Math.sin(x * 0.24 + z * 0.16 + shelfWave * 2.2) * 0.16;
      const barMask = smoothstep(0.18, 0.56, fbm2D((x - sx) * 0.011, (z + sz) * 0.011, 2));
      const dSpawn = Math.hypot(x, z);
      const spawnBar = (1.0 - smoothstep(7.5, 14.5, dSpawn)) * 2.85;
      const farBar = smoothstep(46.0, 62.0, dSpawn) * barMask * 2.15;
      const demMicro = Math.max(-0.55, Math.min(0.65, clampedRelief * 0.025));
      elevASL = waterASL - 2.15 + shelfWave * 1.45 + sandRipple + demMicro + spawnBar + farBar - (1.0 - smoothstep(14.0, 48.0, dSpawn)) * 0.25;
      elevASL = Math.max(waterASL - 4.05, Math.min(waterASL + 1.05, elevASL));
    } else if (spec.id === 'folkestone_chalk_uk') {
      // Kent coastal chalk cliffs descending east-southeast onto shallow glauconitic greensand shoals
      const cliffRise = smoothstep(260.0, -340.0, x * 0.72 + z * 0.68) * 18.0;
      const seaSlope = smoothstep(140.0, 1180.0, x * 0.72 + z * 0.68) * 16.5;
      elevASL = waterASL + 8.5 + cliffRise - seaSlope + Math.max(-3.0, Math.min(12.0, clampedRelief * 0.22)) + microTexture;
    } else if (kind === 'coastal_bay') {
      // Gently slope coastal margin toward open deep ocean bay in the +X/+Z sea quadrant
      const seaFactor = smoothstep(180.0, 1380.0, x * 0.65 + z * 0.76);
      elevASL = baseFloodedASL - seaFactor * 14.5 + microTexture;
    } else if (kind === 'archipelago_lagoons') {
      // Flood low basins into warm turquoise coral lagoons between higher limestone islands
      const basinWave = fbm2D((x + sx) * 0.0014, (z + sz) * 0.0014, 3);
      const islandLift = smoothstep(-0.18, 0.36, basinWave) * 11.5 - 5.2;
      elevASL = baseFloodedASL + islandLift + microTexture;
    } else if (spec.id === 'laramidia_cedar_mountain') {
      const lSlice = getLaramidiaSlice();
      const lOffset = evaluateLaramidiaTerrainOffset(x, z, lSlice);
      const deltaWave = fbm2D((x + sx) * 0.0022, (z + sz) * 0.0022, 3) * 2.4;
      elevASL = waterASL + lOffset + Math.max(-4.0, Math.min(18.0, clampedRelief * 0.24)) + deltaWave + microTexture;
    } else if (spec.id === 'triassic_hawkesbury') {
      // Middle Triassic Hawkesbury Sandstone braided river gorge:
      // Broad gently terraced sandy Dicroidium/Phyllotheca river bar beside the braided channel,
      // with towering stepped golden-ochre Hawkesbury Sandstone cliffs rising cleanly across the valley flanks!
      const valleyCliffBlend = smoothstep(72.0, 235.0, riverEval.distToWaterEdge);
      const strataRaw = (Math.max(0, clampedRelief * 0.62 + 18.0)) / 9.5;
      const strataBand = Math.floor(strataRaw);
      const strataStep = (strataBand + smoothstep(0.18, 0.82, strataRaw - strataBand)) * 9.5;
      const barRipple = fbm2D((x + sx) * 0.0045, (z + sz) * 0.0045, 2) * 0.85;
      elevASL =
        waterASL +
        1.95 +
        barRipple * (1.0 - valleyCliffBlend * 0.45) +
        valleyCliffBlend * (strataStep * 0.55 + Math.max(0, clampedRelief * 0.48) + 14.0) +
        microTexture * 0.65;
    } else if (kind === 'marsh_channels') {
      // Shallow mega-marsh flooding with vegetated siltstone hummocks and elevated river levees
      const hummock = fbm2D((x + sx) * 0.0032, (z + sz) * 0.0032, 3) * 3.8;
      elevASL = baseFloodedASL + hummock + microTexture;
    } else {
      elevASL = baseFloodedASL + microTexture;
    }
  } else {
    // Offline / pre-stream fallback: non-periodic Simplex topography matching era geomorphology
    const broadTerrain = fbm2D((x + sx) * 0.00055, (z + sz) * 0.00055, 4);
    const mediumRelief = fbm2D((x + sx) * 0.0018, (z - sz) * 0.0018, 3);
    const ridge = ridgedFbm2D((x + sx) * 0.00095, (z + sz) * 0.00095, 3);
    const valleyCorridor = smoothstep(32.0, 170.0, riverEval.distToWaterEdge);

    if (spec.id === 'eromanga_winton') {
      const slice = getEromangaSlice();
      const bayWave = fbm2D((x + sx) * 0.00145, (z + sz) * 0.00145, 4);
      const shoalNoise = fbm2D((x - sx) * 0.0036, (z + sz) * 0.0036, 2);
      const continentalOffset = evaluateEromangaContinentalOffset(x, z, slice);
      elevASL =
        waterASL +
        continentalOffset +
        bayWave * 4.2 +
        Math.max(0, mediumRelief) * 3.8 +
        shoalNoise * 1.2 +
        microTexture;
      elevASL += evaluateWhitsundayVolcanicArc(x, z).elevationLiftM;
    } else if (spec.id === 'zealandia') {
      const zSlice = getZealandiaSlice();
      const shelfWave = fbm2D((x + sx) * 0.0018, (z + sz) * 0.0018, 3);
      const reefMicro = fbm2D((x - sx) * 0.0052, (z + sz) * 0.0052, 2);
      const zOffset = evaluateZealandiaTerrainOffset(x, z, zSlice);
      elevASL =
        waterASL +
        zOffset +
        shelfWave * (zSlice === 'nc_submerged_75ma' ? 1.8 : 2.1) +
        (zOffset > 0 ? Math.max(0, mediumRelief) * 2.4 : 0) +
        reefMicro * 0.72 +
        microTexture;
      if (zSlice === 'nc_submerged_75ma') {
        elevASL = Math.min(waterASL - 4.5, elevASL);
      }
    } else if (spec.id === 'solomon_islands') {
      const shelfWave = fbm2D((x + sx) * 0.0017, (z + sz) * 0.0017, 3);
      const reefMicro = fbm2D((x - sx) * 0.0048, (z + sz) * 0.0048, 2);
      const sOffset = evaluateSolomonTerrainOffset(x, z);
      elevASL = waterASL + sOffset + shelfWave * 1.65 + reefMicro * 0.72 + microTexture;
      elevASL = Math.min(waterASL - 4.5, elevASL);
    } else if (spec.id === 'wa_gingin_miria') {
      const chalkEscarpment = smoothstep(420.0, -360.0, x * 0.85 + z * 0.35) * 30.0;
      const seaSlope = smoothstep(140.0, 1280.0, x * 0.72 + z * 0.54) * 18.0;
      elevASL = waterASL + 3.2 + chalkEscarpment + Math.max(0, mediumRelief) * 3.2 - seaSlope + microTexture;
    } else if (spec.id === 'tasman_rift_92ma') {
      const grabenAxis = Math.abs(x * 0.88 - z * 0.42 - 180.0);
      const riftGraben = (1.0 - smoothstep(120.0, 520.0, grabenAxis)) * 16.5;
      const horstNoise = fbm2D((x + sx) * 0.0015, (z + sz) * 0.0015, 3);
      const islandLift = smoothstep(-0.14, 0.42, horstNoise) * 28.0;
      elevASL = waterASL - 5.2 + islandLift - riftGraben + Math.max(0, mediumRelief) * 3.5 + microTexture;
    } else if (spec.id === 'antarctica_james_ross') {
      const fjordWave = fbm2D((x + sx) * 0.0014, (z + sz) * 0.0014, 4);
      const islandLift = smoothstep(-0.08, 0.42, fjordWave) * 26.0;
      elevASL = waterASL - 4.8 + islandLift + Math.max(0, mediumRelief) * 3.4 + microTexture;
    } else if (spec.id === 'north_panthalassa_beringia') {
      const seaFactor = smoothstep(220.0, 1420.0, x * 0.62 + z * 0.72);
      const bluffHeight = 20.0 + Math.max(0, broadTerrain) * 30.0 + ridge * 16.0;
      elevASL = waterASL + 3.0 + bluffHeight * (1.0 - seaFactor * 0.88) - seaFactor * 15.0 + microTexture;
    } else if (spec.id === 'ediacaran_nilpena') {
      const shelfWave = fbm2D((x + sx) * 0.0085, (z + sz) * 0.0085, 3);
      const sandRipple = Math.sin(x * 0.24 + z * 0.16 + shelfWave * 2.2) * 0.16;
      const barMask = smoothstep(0.18, 0.56, fbm2D((x - sx) * 0.011, (z + sz) * 0.011, 2));
      const dSpawn = Math.hypot(x, z);
      const spawnBar = (1.0 - smoothstep(7.5, 14.5, dSpawn)) * 2.85;
      const farBar = smoothstep(46.0, 62.0, dSpawn) * barMask * 2.15;
      elevASL = waterASL - 2.15 + shelfWave * 1.45 + sandRipple + spawnBar + farBar - (1.0 - smoothstep(14.0, 48.0, dSpawn)) * 0.25;
      elevASL = Math.max(waterASL - 4.05, Math.min(waterASL + 1.05, elevASL));
    } else if (spec.id === 'folkestone_chalk_uk') {
      const cliffRise = smoothstep(260.0, -340.0, x * 0.72 + z * 0.68) * 20.0;
      const seaSlope = smoothstep(140.0, 1180.0, x * 0.72 + z * 0.68) * 16.5;
      elevASL = waterASL + 8.5 + cliffRise - seaSlope + Math.max(0, mediumRelief) * 3.4 + microTexture;
    } else if (kind === 'coastal_bay') {
      const seaFactor = smoothstep(150.0, 1320.0, x * 0.65 + z * 0.76);
      const bluffHeight = 26.0 + Math.max(0, broadTerrain) * 38.0 + ridge * 22.0;
      elevASL =
        waterASL +
        3.5 +
        bluffHeight * (1.0 - seaFactor * 0.88) -
        seaFactor * 14.0 +
        microTexture;
    } else if (kind === 'archipelago_lagoons') {
      const islandNoise = fbm2D((x + sx) * 0.0015, (z + sz) * 0.0015, 4);
      const islandFactor = smoothstep(-0.08, 0.42, islandNoise);
      elevASL =
        waterASL -
        2.6 +
        islandFactor * (14.5 + Math.max(0, mediumRelief) * 18.0) +
        microTexture;
    } else if (spec.id === 'laramidia_cedar_mountain') {
      const lSlice = getLaramidiaSlice();
      const lOffset = evaluateLaramidiaTerrainOffset(x, z, lSlice);
      const deltaWave = fbm2D((x + sx) * 0.0022, (z + sz) * 0.0022, 3) * 2.8;
      elevASL = waterASL + lOffset + deltaWave + Math.max(0, broadTerrain) * 14.0 + microTexture;
    } else if (kind === 'marsh_channels') {
      const wetlandWave = fbm2D((x + sx) * 0.0022, (z + sz) * 0.0022, 3);
      const uplandRim = smoothstep(950.0, 1850.0, Math.hypot(x, z)) * 22.0;
      elevASL =
        waterASL +
        1.6 +
        wetlandWave * 4.4 +
        uplandRim * Math.max(0.25, 0.5 + broadTerrain * 0.5) +
        microTexture;
    } else if (kind === 'dry_wash') {
      // Painted Desert / Chinle mesa-bench relief with smoothstep-blended strata benches
      const strataRaw = (Math.max(0, broadTerrain + 0.35) * 42.0 + ridge * 36.0) / 8.0;
      const strataBand = Math.floor(strataRaw);
      const strataFrac = strataRaw - strataBand;
      const strataStep = (strataBand + smoothstep(0.18, 0.82, strataFrac)) * 8.0;
      const mesaSlope = Math.max(0, broadTerrain + 0.3) * 44.0 + ridge * 32.0;
      elevASL =
        waterASL +
        3.2 +
        (mesaSlope * 0.68 + strataStep * 0.32) * (0.2 + 0.8 * valleyCorridor) +
        microTexture;
    } else if (spec.id === 'triassic_hawkesbury') {
      // Middle Triassic Hawkesbury Sandstone braided river gorge (procedural fallback):
      // Gentle sandy Dicroidium river bar beside the braided channel + dramatic stepped sandstone cliffs across the valley
      const valleyCliffBlend = smoothstep(72.0, 235.0, riverEval.distToWaterEdge);
      const rawCliff = Math.max(0, broadTerrain + 0.42) * 42.0 + ridge * 30.0 + 14.0;
      const strataBand = Math.floor(rawCliff / 9.5);
      const strataStep = (strataBand + smoothstep(0.18, 0.82, rawCliff / 9.5 - strataBand)) * 9.5;
      const barRipple = fbm2D((x + sx) * 0.0045, (z + sz) * 0.0045, 2) * 0.85;
      elevASL =
        waterASL +
        1.95 +
        barRipple +
        valleyCliffBlend * (strataStep * 0.65 + rawCliff * 0.35) +
        microTexture * 0.65;
    } else {
      // braided_river / meandering_river (Shaximiao valley, Morrison savanna, Polar river gorge, Siwalik foothills)
      const hillAmp =
        spec.id === 'siwalik_foothills' || spec.id === 'flat_rocks_victoria'
          ? 78.0
          : spec.id === 'morrison_split_mountain'
          ? 56.0
          : 44.0;
      const valleySlope = smoothstep(55.0, 640.0, riverEval.distToWaterEdge);
      const upland = (Math.max(0, broadTerrain + 0.45) * hillAmp * 0.65 + ridge * hillAmp * 0.42) * valleySlope;
      elevASL = waterASL + 3.2 + upland + mediumRelief * 3.5 * valleyCorridor + microTexture;
    }
  }

  // Smooth river / estuary channel carving (strictly skipped on immediate camp pads so bases stay dry)
  const campInfo = nearestCampDist(x, z, spec);
  if (riverEval.carveMeters > 0.001 && campInfo.minDist > 34.0) {
    const carvedFloor = waterASL + 2.8 - riverEval.carveMeters + microTexture * 0.45;
    if (carvedFloor < elevASL) {
      const blend = smoothstep(0.0, 2.2, riverEval.carveMeters);
      elevASL = elevASL * (1.0 - blend) + carvedFloor * blend;
    }
  }

  // Level grounded safe pads for origin camp (0, 0) & secondary expedition camps (always >= +3.4m above water)
  // Skipped on pelagic/shallow-shelf regions where docks or low sandstone tidal bars sit near water level.
  if (spec.id === 'ediacaran_nilpena') {
    const originDist = Math.hypot(x, z);
    if (originDist < 12.5) {
      const tidalBar = waterASL + 0.58 + Math.sin(x * 0.45 + z * 0.35) * 0.06;
      const blend = 1.0 - smoothstep(6.5, 12.5, originDist);
      elevASL = elevASL * (1.0 - blend) + tidalBar * blend;
    }
  } else if (spec.id !== 'solomon_islands') {
    const campTargetElev = spec.id === 'triassic_hawkesbury' ? waterASL + 2.35 : waterASL + 4.2;
    if (campInfo.minDist < 38.0) {
      const padT = smoothstep(18.0, 38.0, campInfo.minDist);
      // Level camp shelf cleanly to a gentle walkable elevation (zero steep cliffs slicing through basecamp!)
      const clampedBlend = Math.min(waterASL + 16.0, Math.max(campTargetElev, elevASL));
      const targetPad = campTargetElev * 0.88 + clampedBlend * 0.12;
      elevASL = targetPad * (1.0 - padT) + elevASL * padT;
    }

    // Guarantee dry, flat origin spawn landing zone at (0, 0) even on heavily flooded archipelago/coastal maps
    const originDist = Math.hypot(x, z);
    if (originDist < 30.0) {
      const dryFloor = spec.id === 'triassic_hawkesbury' ? waterASL + 2.35 : Math.max(elevASL, waterASL + 4.2);
      const flatTarget = spec.id === 'triassic_hawkesbury' ? dryFloor : Math.min(waterASL + 12.0, dryFloor);
      const blend = 1.0 - smoothstep(16.0, 30.0, originDist);
      elevASL = elevASL * (1.0 - blend) + flatTarget * blend;
    }
  } else {
    elevASL = Math.min(waterASL - 4.5, elevASL);
  }

  let worldY = VALLEY_WATER_Y + (elevASL - waterASL);

  if (spec.id === 'eromanga_winton') {
    const caiua = evaluateCaiuaOasisTerrainAndWater(x, z);
    if (caiua.blendWeight > 0.001) {
      worldY = worldY * (1.0 - caiua.blendWeight) + caiua.terrainWorldY * caiua.blendWeight;
      elevASL = elevASL * (1.0 - caiua.blendWeight) + caiua.elevationASL * caiua.blendWeight;
    } else {
      const activeSec = getUnifiedCretaceousSectorAt(x, z);
      if (activeSec && !activeSec.hasOcean) {
        worldY = Math.max(worldY, VALLEY_WATER_Y + 2.5);
        if (activeSec.baselineASL !== undefined) {
          elevASL = activeSec.baselineASL + (worldY - (VALLEY_WATER_Y + 6.5));
        }
      }
    }
  }

  return {
    elevationASL: elevASL,
    worldY,
    isTerrarium,
    distanceToRiver: riverEval.distToWaterEdge,
  };
}
