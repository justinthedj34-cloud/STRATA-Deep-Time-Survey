import * as THREE from 'three';
import { AssetCache } from './AssetCache';
import { mergeStaticGroupMeshes } from './RigOptimizationUtils';
import {
  getActiveRegion,
  CUTLER_MAIN_RIVER_WAYPOINTS,
  LIME_CREEK_WASH_WAYPOINTS,
  HONAKER_TRIB_WASH_WAYPOINTS,
  CALAMITES_OASIS_WAYPOINTS,
  evaluateCutlerElevatedWater,
  MOENKOPI_TIDAL_POOLS,
  PANGAEAN_BAYOU_TARNS,
  CUTLER_ORIGIN_ELEVATION_ASL,
} from './PermianCutlerBiome';
import { evaluateAlbertaElevatedWater, evaluateBearpawBay } from './AlbertaCanyonBiome';
import {
  ICE_AGE_MAIN_RIVER_WAYPOINTS,
  ICE_AGE_BRAID_NORTH_WAYPOINTS,
  ICE_AGE_BRAID_SOUTH_WAYPOINTS,
  ICE_AGE_KETTLE_PONDS,
  ICE_AGE_ORIGIN_ELEVATION_ASL,
  evaluateIceAgeKettlePonds,
} from './IceAgeBiome';
import {
  getKemKemSectorIndex,
  getKemKemMainRiverWaypoints,
  getKemKemBraidNorthWaypoints,
  getKemKemSouthDistributaryWaypoints,
  evaluateTethysDeltaMouthWeight,
} from './KemKemBiome';
import { getEraWorldSpec, type EraWorldSpec } from './EraWorldRegistry';
import { evaluateCaiuaOasisTerrainAndWater } from './EromangaBiome';

export type CustomWaterZone =
  | 'dry'
  | 'main_river'
  | 'ford_crossing'
  | 'tributary_creek'
  | 'oxbow_lagoon'
  | 'plunge_pool'
  | 'upper_cascade'
  | 'bearpaw_seaway';

export interface CustomRiverEvaluation {
  /** Signed distance inside channel (<= halfWidth means inside water channel) */
  distToCenterline: number;
  /** Distance outside wetted edge (0 inside water) */
  distToWaterEdge: number;
  /** Closest point on the nearest active water spline */
  nearestX: number;
  nearestZ: number;
  /** Unit downstream flow tangent along that channel */
  dirX: number;
  dirZ: number;
  /** Signed lateral offset from centerline (+ = right/NE bank, - = left/SW bank) */
  signedOffset: number;
  /** Cumulative downstream meters along main river (or relative local distance) */
  alongMeters: number;
  /** Local wetted half-width of the channel */
  channelHalfWidth: number;
  /** Target thalweg carve depth in meters (2.5m - 6.0m, shallower 0.55-0.75m at fords) */
  targetDepth: number;
  /** Computed smooth river/bank carve depth to subtract from local terrain height (>= 0) */
  carveMeters: number;
  /** Local water zone classification */
  zone: CustomWaterZone;
  /** Speed factor multiplier (faster in narrows/below waterfall, calm in oxbows) */
  speedFactor: number;
  /** True when inside the elevated upper-coulee stream shelf above Cascade Gorge */
  isUpperCascade: boolean;
  /** True when inside the braided Great Bend Ford */
  isFord: boolean;
}

export interface SplineMapPoint {
  x: number;
  z: number;
  halfWidth: number;
  isFord?: boolean;
}

export interface RiverMapPaths {
  mainRiver: SplineMapPoint[];
  tributary: SplineMapPoint[];
  tributarySecondary?: SplineMapPoint[];
  upperCreek: SplineMapPoint[];
  oxbowEast: SplineMapPoint[];
  oxbowSouth: SplineMapPoint[];
  plungePool: { x: number; z: number; radius: number };
  waterfall: { x: number; z: number; dirX: number; dirZ: number };
  ford: { x: number; z: number; radius: number };
}

interface WaypointSpec {
  x: number;
  z: number;
  halfWidth: number;
  depth: number;
  speedMult: number;
  isFord?: boolean;
}

interface PolySegment {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  dx: number;
  dz: number;
  len: number;
  lenSq: number;
  dirX: number;
  dirZ: number;
  cumDistStart: number;
  wA: number;
  wB: number;
  dA: number;
  dB: number;
  sA: number;
  sB: number;
  isFord: boolean;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export const VALLEY_WATER_Y = -118.0;
export const UPPER_CASCADE_WATER_Y = -104.0;

export const CASCADE_WATERFALL_LIP = { x: -214, z: -172 };
export const CASCADE_PLUNGE_POOL = { x: -194, z: -160, radius: 26.0, depth: 5.4 };
export const GREAT_BEND_FORD = { x: 145, z: -35, radius: 30.0 };

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3.0 - 2.0 * t);
}

function catmullRomVal(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2.0 * p1 +
      (-p0 + p2) * t +
      (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * t2 +
      (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * t3)
  );
}

function sampleCatmullPolyline(waypoints: WaypointSpec[], samplesPerSpan: number): WaypointSpec[] {
  const out: WaypointSpec[] = [];
  const n = waypoints.length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = waypoints[Math.max(0, i - 1)];
    const p1 = waypoints[i];
    const p2 = waypoints[i + 1];
    const p3 = waypoints[Math.min(n - 1, i + 2)];
    const steps = i === n - 2 ? samplesPerSpan + 1 : samplesPerSpan;
    for (let s = 0; s < steps; s++) {
      const t = s / samplesPerSpan;
      const clampedT = Math.min(1, t);
      out.push({
        x: catmullRomVal(p0.x, p1.x, p2.x, p3.x, clampedT),
        z: catmullRomVal(p0.z, p1.z, p2.z, p3.z, clampedT),
        halfWidth: p1.halfWidth + (p2.halfWidth - p1.halfWidth) * clampedT,
        depth: p1.depth + (p2.depth - p1.depth) * clampedT,
        speedMult: p1.speedMult + (p2.speedMult - p1.speedMult) * clampedT,
        isFord: !!(p1.isFord && p2.isFord) || (!!p1.isFord && clampedT < 0.45) || (!!p2.isFord && clampedT > 0.55),
      });
    }
  }
  return out;
}

function buildSegments(points: WaypointSpec[]): PolySegment[] {
  const segs: PolySegment[] = [];
  let cum = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const lenSq = dx * dx + dz * dz;
    const len = Math.sqrt(lenSq);
    if (len < 0.001) continue;
    const pad = Math.max(a.halfWidth, b.halfWidth) * 1.9 + 18.0;
    segs.push({
      ax: a.x,
      az: a.z,
      bx: b.x,
      bz: b.z,
      dx,
      dz,
      len,
      lenSq,
      dirX: dx / len,
      dirZ: dz / len,
      cumDistStart: cum,
      wA: a.halfWidth,
      wB: b.halfWidth,
      dA: a.depth,
      dB: b.depth,
      sA: a.speedMult,
      sB: b.speedMult,
      isFord: !!(a.isFord || b.isFord),
      minX: Math.min(a.x, b.x) - pad,
      maxX: Math.max(a.x, b.x) + pad,
      minZ: Math.min(a.z, b.z) - pad,
      maxZ: Math.max(a.z, b.z) + pad,
    });
    cum += len;
  }
  return segs;
}

// ============================================================================
// CUSTOM PREHISTORIC CANYON RIVER NETWORK (S-CURVING RIVER + 2 TRIBUTARIES + 2 OXBOWS + CASCADE)
// ============================================================================
const MAIN_WAYPOINTS: WaypointSpec[] = [
  { x: -2150, z: -1780, halfWidth: 27, depth: 3.8, speedMult: 1.05 },
  { x: -1420, z: -1720, halfWidth: 25, depth: 3.9, speedMult: 1.10 },
  { x: -880, z: -1360, halfWidth: 24, depth: 4.0, speedMult: 1.16 },  // Sweeping north meander
  { x: -640, z: -760, halfWidth: 24, depth: 4.1, speedMult: 1.14 },   // Deep S-bend south
  { x: -260, z: -490, halfWidth: 25, depth: 3.9, speedMult: 1.08 },
  { x: -105, z: -315, halfWidth: 28, depth: 4.4, speedMult: 1.02 },
  { x: 42, z: -175, halfWidth: 26, depth: 3.6, speedMult: 1.15 },    // Cascade tributary confluence
  { x: 145, z: -35, halfWidth: 34, depth: 0.64, speedMult: 0.92, isFord: true }, // Great Bend Ford
  { x: 215, z: 118, halfWidth: 27, depth: 4.2, speedMult: 1.04 },    // East Bend near Cypress Oxbow
  { x: 110, z: 225, halfWidth: 25, depth: 3.9, speedMult: 1.08 },
  { x: -55, z: 318, halfWidth: 26, depth: 4.0, speedMult: 1.05 },    // Near Southern Oxbow
  { x: -220, z: 620, halfWidth: 26, depth: 4.2, speedMult: 1.10 },   // Wide SW valley meander
  { x: -310, z: 940, halfWidth: 28, depth: 4.3, speedMult: 1.08 },   // Milk River Coulee confluence
  { x: -180, z: 1180, halfWidth: 30, depth: 4.1, speedMult: 1.04 },  // Oldman River Delta loop
  { x: 280, z: 1280, halfWidth: 32, depth: 4.2, speedMult: 1.02 },   // Sweeping east S-curve
  { x: 720, z: 1060, halfWidth: 34, depth: 4.4, speedMult: 0.98 },   // Approach toward Bearpaw Bay
  { x: 1120, z: 1040, halfWidth: 38, depth: 4.6, speedMult: 0.94 },  // Bearpaw Delta Mouth
  { x: 1440, z: 1280, halfWidth: 42, depth: 4.8, speedMult: 0.90 },
  { x: 1780, z: 1660, halfWidth: 46, depth: 5.0, speedMult: 0.88 },
];

const TRIBUTARY_WAYPOINTS: WaypointSpec[] = [
  { x: -194, z: -160, halfWidth: 20, depth: 4.6, speedMult: 1.38 }, // Outflow from emerald plunge pool
  { x: -142, z: -150, halfWidth: 13, depth: 2.8, speedMult: 1.45 }, // Fast rapids below waterfall
  { x: -72, z: -158, halfWidth: 14, depth: 2.6, speedMult: 1.28 },
  { x: 2, z: -168, halfWidth: 15, depth: 2.7, speedMult: 1.18 },
  { x: 42, z: -175, halfWidth: 18, depth: 3.2, speedMult: 1.12 },   // Joins main river
];

// Second curving tributary creek draining the SW Milk River Hoodoo Badlands into the southern S-bend
const MILK_RIVER_CREEK_WAYPOINTS: WaypointSpec[] = [
  { x: -1680, z: 1460, halfWidth: 11, depth: 2.3, speedMult: 1.12 },
  { x: -1280, z: 1180, halfWidth: 12.5, depth: 2.5, speedMult: 1.18 },
  { x: -840, z: 1320, halfWidth: 14, depth: 2.7, speedMult: 1.15 },
  { x: -480, z: 1120, halfWidth: 15.5, depth: 2.9, speedMult: 1.12 },
  { x: -310, z: 940, halfWidth: 18, depth: 3.3, speedMult: 1.08 },  // Confluence with main river
];

const UPPER_CREEK_WAYPOINTS: WaypointSpec[] = [
  { x: -560, z: -315, halfWidth: 9.5, depth: 2.4, speedMult: 1.15 },
  { x: -410, z: -255, halfWidth: 10.5, depth: 2.5, speedMult: 1.22 },
  { x: -295, z: -202, halfWidth: 11.0, depth: 2.6, speedMult: 1.34 },
  { x: -214, z: -172, halfWidth: 11.5, depth: 2.7, speedMult: 1.55 }, // Waterfall cliff crest
];

const OXBOW_EAST_WAYPOINTS: WaypointSpec[] = [
  { x: 208, z: 68, halfWidth: 13, depth: 2.2, speedMult: 0.25 },
  { x: 268, z: 96, halfWidth: 18, depth: 2.7, speedMult: 0.16 },
  { x: 288, z: 148, halfWidth: 20, depth: 2.9, speedMult: 0.14 },
  { x: 256, z: 192, halfWidth: 17, depth: 2.6, speedMult: 0.16 },
  { x: 204, z: 162, halfWidth: 13, depth: 2.1, speedMult: 0.22 },
];

const OXBOW_SOUTH_WAYPOINTS: WaypointSpec[] = [
  { x: -48, z: 294, halfWidth: 12, depth: 2.1, speedMult: 0.24 },
  { x: -102, z: 274, halfWidth: 17, depth: 2.6, speedMult: 0.16 },
  { x: -124, z: 224, halfWidth: 19, depth: 2.7, speedMult: 0.14 },
  { x: -90, z: 184, halfWidth: 15, depth: 2.3, speedMult: 0.16 },
  { x: -50, z: 206, halfWidth: 11, depth: 1.9, speedMult: 0.20 },
];

const MAIN_POINTS = sampleCatmullPolyline(MAIN_WAYPOINTS, 10);
const TRIBUTARY_POINTS = sampleCatmullPolyline(TRIBUTARY_WAYPOINTS, 8);
const MILK_CREEK_POINTS = sampleCatmullPolyline(MILK_RIVER_CREEK_WAYPOINTS, 8);
const UPPER_CREEK_POINTS = sampleCatmullPolyline(UPPER_CREEK_WAYPOINTS, 8);
const OXBOW_EAST_POINTS = sampleCatmullPolyline(OXBOW_EAST_WAYPOINTS, 7);
const OXBOW_SOUTH_POINTS = sampleCatmullPolyline(OXBOW_SOUTH_WAYPOINTS, 7);

const MAIN_SEGS = buildSegments(MAIN_POINTS);
const TRIBUTARY_SEGS = buildSegments(TRIBUTARY_POINTS);
const MILK_CREEK_SEGS = buildSegments(MILK_CREEK_POINTS);
const UPPER_CREEK_SEGS = buildSegments(UPPER_CREEK_POINTS);
const OXBOW_EAST_SEGS = buildSegments(OXBOW_EAST_POINTS);
const OXBOW_SOUTH_SEGS = buildSegments(OXBOW_SOUTH_POINTS);

// Early Permian Cutler Red-Beds River, Lime Creek Wash, Honaker Creek Wash & Calamites Oasis
const CUTLER_MAIN_POINTS = sampleCatmullPolyline(CUTLER_MAIN_RIVER_WAYPOINTS, 10);
const CUTLER_WASH_POINTS = sampleCatmullPolyline(LIME_CREEK_WASH_WAYPOINTS, 8);
const CUTLER_WASH2_POINTS = sampleCatmullPolyline(HONAKER_TRIB_WASH_WAYPOINTS, 8);
const CUTLER_OASIS_POINTS = sampleCatmullPolyline(CALAMITES_OASIS_WAYPOINTS, 7);

const CUTLER_MAIN_SEGS = buildSegments(CUTLER_MAIN_POINTS);
const CUTLER_WASH_SEGS = buildSegments(CUTLER_WASH_POINTS);
const CUTLER_WASH2_SEGS = buildSegments(CUTLER_WASH2_POINTS);
const CUTLER_OASIS_SEGS = buildSegments(CUTLER_OASIS_POINTS);

// Pleistocene Ice Age Wally's Beach Braided St. Mary Glacial Meltwater Channels
const ICE_MAIN_POINTS = sampleCatmullPolyline(ICE_AGE_MAIN_RIVER_WAYPOINTS, 10);
const ICE_NORTH_POINTS = sampleCatmullPolyline(ICE_AGE_BRAID_NORTH_WAYPOINTS, 8);
const ICE_SOUTH_POINTS = sampleCatmullPolyline(ICE_AGE_BRAID_SOUTH_WAYPOINTS, 8);

const ICE_MAIN_SEGS = buildSegments(ICE_MAIN_POINTS);
const ICE_NORTH_SEGS = buildSegments(ICE_NORTH_POINTS);
const ICE_SOUTH_SEGS = buildSegments(ICE_SOUTH_POINTS);

// Region 7: Kem Kem Escarpment (Sector-Dynamic Braided Delta & Brackish Tethys Distributaries)
let cachedKemKemSector = -1;
let KEM_MAIN_POINTS: WaypointSpec[] = [];
let KEM_NORTH_POINTS: WaypointSpec[] = [];
let KEM_SOUTH_POINTS: WaypointSpec[] = [];
let KEM_MAIN_SEGS: PolySegment[] = [];
let KEM_NORTH_SEGS: PolySegment[] = [];
let KEM_SOUTH_SEGS: PolySegment[] = [];

function ensureKemKemSplinesFresh(): void {
  const sec = getKemKemSectorIndex();
  if (sec === cachedKemKemSector && KEM_MAIN_SEGS.length > 0) return;
  cachedKemKemSector = sec;
  KEM_MAIN_POINTS = sampleCatmullPolyline(getKemKemMainRiverWaypoints(), 10);
  KEM_NORTH_POINTS = sampleCatmullPolyline(getKemKemBraidNorthWaypoints(), 8);
  KEM_SOUTH_POINTS = sampleCatmullPolyline(getKemKemSouthDistributaryWaypoints(), 8);
  KEM_MAIN_SEGS = buildSegments(KEM_MAIN_POINTS);
  KEM_NORTH_SEGS = buildSegments(KEM_NORTH_POINTS);
  KEM_SOUTH_SEGS = buildSegments(KEM_SOUTH_POINTS);
}
ensureKemKemSplinesFresh();

// ============================================================================
// PROCEDURAL CHANNEL SPLINE BUILDER FOR ALL 11 PALEO-DEM ERA WORLDS
// ============================================================================
interface ProceduralWorldChannels {
  mainPoints: WaypointSpec[];
  tribPoints: WaypointSpec[];
  mainSegs: PolySegment[];
  tribSegs: PolySegment[];
  ford: { x: number; z: number; radius: number };
  plungePool: { x: number; z: number; radius: number };
}

const proceduralWorldCache = new Map<string, ProceduralWorldChannels>();

function hashEraSeed(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 10000;
}

function getProceduralWorldChannels(spec: EraWorldSpec): ProceduralWorldChannels {
  const existing = proceduralWorldCache.get(spec.id);
  if (existing) return existing;

  const seed = hashEraSeed(spec.id);
  const rad = (spec.riverProfile.flowAngleDeg * Math.PI) / 180;
  const fwdX = Math.sin(rad);
  const fwdZ = Math.cos(rad);
  const rightX = fwdZ;
  const rightZ = -fwdX;

  const baseHalfW = Math.max(10, spec.riverProfile.channelWidthM * 0.5);
  const baseDepth = Math.max(0.45, spec.riverProfile.channelDepthM);
  const isDry = spec.riverProfile.kind === 'dry_wash';
  const isBraided = spec.riverProfile.kind === 'braided_river' || spec.riverProfile.kind === 'marsh_channels';

  // Shift channel slightly off (0,0) so origin camp sits on clean dry river terrace overlooking water
  // For Triassic Hawkesbury NSW, bring the braided river channel close (~56m) beside the Dicroidium sandbar!
  const campOffset = spec.id === 'triassic_hawkesbury' ? 56.0 : 145.0 + (seed % 55);
  const mainWaypoints: WaypointSpec[] = [];
  const stepCount = 14;
  for (let i = 0; i <= stepCount; i++) {
    const u = i / stepCount; // 0..1
    const along = -2150.0 + u * 4300.0;
    const meander =
      Math.sin(u * Math.PI * 3.2 + seed * 0.017) * 260.0 +
      Math.cos(u * Math.PI * 5.6 - seed * 0.011) * 95.0;
    const lat = campOffset + meander;
    // Slight widening downstream
    const widen = 0.85 + u * 0.45;
    const isFord = i === 7 && !isDry;
    mainWaypoints.push({
      x: fwdX * along + rightX * lat,
      z: fwdZ * along + rightZ * lat,
      halfWidth: isFord ? baseHalfW * 1.25 : baseHalfW * widen,
      depth: isFord ? 0.65 : baseDepth * (0.9 + u * 0.25),
      speedMult: isFord ? 0.9 : isDry ? 0.4 : 1.05,
      isFord,
    });
  }

  // Secondary tributary / braided channel joining around mid-course
  const tribWaypoints: WaypointSpec[] = [];
  const tribSteps = 6;
  const joinPt = mainWaypoints[7];
  for (let i = 0; i <= tribSteps; i++) {
    const u = i / tribSteps;
    const branchDist = (1.0 - u) * (isBraided ? 1250.0 : 980.0);
    const sweep = Math.sin(u * Math.PI * 1.6 + seed * 0.023) * 180.0;
    const px = joinPt.x - rightX * branchDist - fwdX * (branchDist * 0.55 + sweep);
    const pz = joinPt.z - rightZ * branchDist - fwdZ * (branchDist * 0.55 + sweep);
    tribWaypoints.push({
      x: px,
      z: pz,
      halfWidth: Math.max(8, baseHalfW * (0.48 + u * 0.22)),
      depth: Math.max(0.35, baseDepth * (0.62 + u * 0.2)),
      speedMult: isDry ? 0.35 : 0.95,
    });
  }

  const mainPoints = sampleCatmullPolyline(mainWaypoints, 10);
  const tribPoints = sampleCatmullPolyline(tribWaypoints, 8);
  const entry: ProceduralWorldChannels = {
    mainPoints,
    tribPoints,
    mainSegs: buildSegments(mainPoints),
    tribSegs: buildSegments(tribPoints),
    ford: { x: Math.round(joinPt.x), z: Math.round(joinPt.z), radius: Math.round(baseHalfW * 1.4) },
    plungePool: {
      x: Math.round(mainWaypoints[11].x),
      z: Math.round(mainWaypoints[11].z),
      radius: Math.round(baseHalfW * 2.1),
    },
  };
  proceduralWorldCache.set(spec.id, entry);
  return entry;
}

interface ClosestSegHit {
  distSq: number;
  dist: number;
  px: number;
  pz: number;
  dirX: number;
  dirZ: number;
  signedOffset: number;
  along: number;
  halfWidth: number;
  depth: number;
  speedMult: number;
  isFord: boolean;
}

function queryPolylineClosest(x: number, z: number, segs: PolySegment[], maxBoxCheck = false): ClosestSegHit {
  let bestDistSq = Infinity;
  let bestSeg = segs[0];
  let bestT = 0;

  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    if (maxBoxCheck && (x < s.minX || x > s.maxX || z < s.minZ || z > s.maxZ)) {
      continue;
    }
    let t = ((x - s.ax) * s.dx + (z - s.az) * s.dz) / s.lenSq;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
    const px = s.ax + s.dx * t;
    const pz = s.az + s.dz * t;
    const ddx = x - px;
    const ddz = z - pz;
    const dSq = ddx * ddx + ddz * ddz;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestSeg = s;
      bestT = t;
    }
  }

  // If bounding-box filter skipped all segments, run full fallback scan so distance queries always succeed
  if (!Number.isFinite(bestDistSq)) {
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      let t = ((x - s.ax) * s.dx + (z - s.az) * s.dz) / s.lenSq;
      if (t < 0) t = 0;
      else if (t > 1) t = 1;
      const px = s.ax + s.dx * t;
      const pz = s.az + s.dz * t;
      const ddx = x - px;
      const ddz = z - pz;
      const dSq = ddx * ddx + ddz * ddz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestSeg = s;
        bestT = t;
      }
    }
  }

  const px = bestSeg.ax + bestSeg.dx * bestT;
  const pz = bestSeg.az + bestSeg.dz * bestT;
  const dist = Math.sqrt(bestDistSq);
  const perpX = bestSeg.dirZ;
  const perpZ = -bestSeg.dirX;
  const signedOffset = (x - px) * perpX + (z - pz) * perpZ;

  return {
    distSq: bestDistSq,
    dist,
    px,
    pz,
    dirX: bestSeg.dirX,
    dirZ: bestSeg.dirZ,
    signedOffset,
    along: bestSeg.cumDistStart + bestT * bestSeg.len,
    halfWidth: bestSeg.wA + (bestSeg.wB - bestSeg.wA) * bestT,
    depth: bestSeg.dA + (bestSeg.dB - bestSeg.dA) * bestT,
    speedMult: bestSeg.sA + (bestSeg.sB - bestSeg.sA) * bestT,
    isFord: bestSeg.isFord,
  };
}

function computeChannelCarve(
  dist: number,
  halfWidth: number,
  targetDepth: number,
  isFord: boolean,
  bankHeight = 3.1
): number {
  // Generous sculpted sandy/pebble bank apron so turquoise water sits cleanly below smooth banks
  // and never cuts sharp jagged triangles into grassy hills
  const bankOuter = halfWidth * 1.92;
  if (dist >= bankOuter) return 0;

  if (dist <= halfWidth) {
    const radial = dist / Math.max(1, halfWidth);
    const bowl = 1.0 - Math.pow(radial, isFord ? 2.6 : 2.25);
    const edgeFloor = isFord ? 0.42 : 0.88;
    // Subtract valley floodplain base + smooth underwater riverbed depth
    const fullCarve = bankHeight + edgeFloor + bowl * Math.max(0.22, targetDepth - edgeFloor);
    return fullCarve;
  }

  // Soft S-curve sandy/pebble beach slope from submerged edge up to floodplain floor
  const bankT = smoothstep(bankOuter, halfWidth, dist);
  const easedBank = bankT * bankT * (3.0 - 2.0 * bankT);
  return easedBank * (bankHeight + (isFord ? 0.42 : 0.88));
}

export interface WaterfallController {
  update: (delta: number, time: number, playerPos: THREE.Vector3) => void;
  dispose: () => void;
}

class CustomRiverService {
  /**
   * Evaluates all channels, oxbow lagoons, plunge pool, ford, and upper cascade creek at (x, z).
   */
  public evaluateRiverGeometry(x: number, z: number): CustomRiverEvaluation {
    const activeRegion = getActiveRegion();
    if (activeRegion === 'kem_kem') {
      ensureKemKemSplinesFresh();
      const mainHit = queryPolylineClosest(x, z, KEM_MAIN_SEGS, true);
      let bestCarve = computeChannelCarve(mainHit.dist, mainHit.halfWidth, mainHit.depth, mainHit.isFord, 3.2);
      let bestZone: CustomWaterZone = mainHit.dist <= mainHit.halfWidth
        ? mainHit.isFord ? 'ford_crossing' : 'main_river'
        : 'dry';
      let bestHit = mainHit;
      let bestEdgeDist = Math.max(0, mainHit.dist - mainHit.halfWidth);

      const northHit = queryPolylineClosest(x, z, KEM_NORTH_SEGS, false);
      const northCarve = computeChannelCarve(northHit.dist, northHit.halfWidth, northHit.depth, northHit.isFord, 3.2);
      const northEdge = Math.max(0, northHit.dist - northHit.halfWidth);
      if (northCarve > bestCarve || northEdge < bestEdgeDist) {
        bestCarve = Math.max(bestCarve, northCarve);
        if (northEdge < bestEdgeDist || northHit.dist <= northHit.halfWidth) {
          bestHit = northHit;
          bestEdgeDist = northEdge;
          if (northHit.dist <= northHit.halfWidth) bestZone = 'tributary_creek';
        }
      }

      const southHit = queryPolylineClosest(x, z, KEM_SOUTH_SEGS, false);
      const southCarve = computeChannelCarve(southHit.dist, southHit.halfWidth, southHit.depth, southHit.isFord, 3.2);
      const southEdge = Math.max(0, southHit.dist - southHit.halfWidth);
      if (southCarve > bestCarve || southEdge < bestEdgeDist) {
        bestCarve = Math.max(bestCarve, southCarve);
        if (southEdge < bestEdgeDist || southHit.dist <= southHit.halfWidth) {
          bestHit = southHit;
          bestEdgeDist = southEdge;
          if (southHit.dist <= southHit.halfWidth) bestZone = 'oxbow_lagoon';
        }
      }

      const tethysW = evaluateTethysDeltaMouthWeight(x, z);
      if (tethysW > 0.28) {
        bestZone = 'bearpaw_seaway';
        bestEdgeDist = 0;
        bestCarve = Math.max(bestCarve, 3.2 + tethysW * 9.0);
      }

      return {
        distToCenterline: bestHit.dist,
        distToWaterEdge: bestEdgeDist,
        nearestX: bestHit.px,
        nearestZ: bestHit.pz,
        dirX: bestHit.dirX,
        dirZ: bestHit.dirZ,
        signedOffset: bestHit.signedOffset,
        alongMeters: bestHit.along,
        channelHalfWidth: bestHit.halfWidth,
        targetDepth: bestHit.depth,
        carveMeters: bestCarve,
        zone: bestZone,
        speedFactor: bestHit.speedMult,
        isUpperCascade: false,
        isFord: bestHit.isFord,
      };
    }

    const eraSpec = getEraWorldSpec(activeRegion);
    if (eraSpec.terrainMode === 'paleo_dem') {
      const ch = getProceduralWorldChannels(eraSpec);
      const bankH = eraSpec.riverProfile.kind === 'dry_wash' ? 1.4 : 2.8;
      const mainHit = queryPolylineClosest(x, z, ch.mainSegs, true);
      let bestCarve = computeChannelCarve(mainHit.dist, mainHit.halfWidth, mainHit.depth, mainHit.isFord, bankH);
      let bestZone: CustomWaterZone =
        mainHit.dist <= mainHit.halfWidth
          ? mainHit.isFord
            ? 'ford_crossing'
            : eraSpec.riverProfile.kind === 'coastal_bay' || eraSpec.riverProfile.kind === 'archipelago_lagoons'
            ? 'oxbow_lagoon'
            : 'main_river'
          : 'dry';
      let bestHit = mainHit;
      let bestEdgeDist = Math.max(0, mainHit.dist - mainHit.halfWidth);

      const tribHit = queryPolylineClosest(x, z, ch.tribSegs, false);
      const tribCarve = computeChannelCarve(tribHit.dist, tribHit.halfWidth, tribHit.depth, tribHit.isFord, bankH);
      const tribEdge = Math.max(0, tribHit.dist - tribHit.halfWidth);
      if (tribCarve > bestCarve || tribEdge < bestEdgeDist) {
        bestCarve = Math.max(bestCarve, tribCarve);
        if (tribEdge < bestEdgeDist || tribHit.dist <= tribHit.halfWidth) {
          bestHit = tribHit;
          bestEdgeDist = tribEdge;
          if (tribHit.dist <= tribHit.halfWidth) {
            bestZone = 'tributary_creek';
          }
        }
      }

      return {
        distToCenterline: bestHit.dist,
        distToWaterEdge: bestEdgeDist,
        nearestX: bestHit.px,
        nearestZ: bestHit.pz,
        dirX: bestHit.dirX,
        dirZ: bestHit.dirZ,
        signedOffset: bestHit.signedOffset,
        alongMeters: bestHit.along,
        channelHalfWidth: bestHit.halfWidth,
        targetDepth: bestHit.depth,
        carveMeters: bestCarve,
        zone: bestZone,
        speedFactor: bestHit.speedMult,
        isUpperCascade: false,
        isFord: bestHit.isFord,
      };
    }

    if (activeRegion === 'pleistocene_ice_age') {
      const mainHit = queryPolylineClosest(x, z, ICE_MAIN_SEGS, true);
      let bestCarve = computeChannelCarve(mainHit.dist, mainHit.halfWidth, mainHit.depth, mainHit.isFord, 2.8);
      let bestZone: CustomWaterZone = mainHit.dist <= mainHit.halfWidth
        ? mainHit.isFord ? 'ford_crossing' : 'main_river'
        : 'dry';
      let bestHit = mainHit;
      let bestEdgeDist = Math.max(0, mainHit.dist - mainHit.halfWidth);

      // North subglacial meltwater outflow channel from the Laurentide Glacier notch
      if (x >= -420 && x <= -60 && z >= -920 && z <= 270) {
        const northHit = queryPolylineClosest(x, z, ICE_NORTH_SEGS, false);
        const northCarve = computeChannelCarve(northHit.dist, northHit.halfWidth, northHit.depth, northHit.isFord, 2.8);
        const northEdge = Math.max(0, northHit.dist - northHit.halfWidth);
        if (northCarve > bestCarve || northEdge < bestEdgeDist) {
          bestCarve = Math.max(bestCarve, northCarve);
          if (northEdge < bestEdgeDist || northHit.dist <= northHit.halfWidth) {
            bestHit = northHit;
            bestEdgeDist = northEdge;
            if (northHit.dist <= northHit.halfWidth) {
              bestZone = northHit.isFord ? 'ford_crossing' : 'tributary_creek';
            }
          }
        }
      }

      // South braided Wally's Beach silt bar loop
      if (x >= -720 && x <= 460 && z >= 20 && z <= 410) {
        const southHit = queryPolylineClosest(x, z, ICE_SOUTH_SEGS, false);
        const southCarve = computeChannelCarve(southHit.dist, southHit.halfWidth, southHit.depth, southHit.isFord, 2.8);
        const southEdge = Math.max(0, southHit.dist - southHit.halfWidth);
        if (southCarve > bestCarve || southEdge < bestEdgeDist) {
          bestCarve = Math.max(bestCarve, southCarve);
          if (southEdge < bestEdgeDist || southHit.dist <= southHit.halfWidth) {
            bestHit = southHit;
            bestEdgeDist = southEdge;
            if (southHit.dist <= southHit.halfWidth) {
              bestZone = southHit.isFord ? 'ford_crossing' : 'oxbow_lagoon';
            }
          }
        }
      }

      return {
        distToCenterline: bestHit.dist,
        distToWaterEdge: bestEdgeDist,
        nearestX: bestHit.px,
        nearestZ: bestHit.pz,
        dirX: bestHit.dirX,
        dirZ: bestHit.dirZ,
        signedOffset: bestHit.signedOffset,
        alongMeters: bestHit.along,
        channelHalfWidth: bestHit.halfWidth,
        targetDepth: bestHit.depth,
        carveMeters: bestCarve,
        zone: bestZone,
        speedFactor: bestHit.speedMult,
        isUpperCascade: false,
        isFord: bestHit.isFord,
      };
    }

    if (activeRegion === 'cutler_permian') {
      const mainHit = queryPolylineClosest(x, z, CUTLER_MAIN_SEGS, true);
      let bestCarve = computeChannelCarve(mainHit.dist, mainHit.halfWidth, mainHit.depth, mainHit.isFord, 2.6);
      let bestZone: CustomWaterZone = mainHit.dist <= mainHit.halfWidth
        ? mainHit.isFord ? 'ford_crossing' : 'main_river'
        : 'dry';
      let bestHit = mainHit;
      let bestEdgeDist = Math.max(0, mainHit.dist - mainHit.halfWidth);

      // Calamites Oasis spring-fed lagoon east of main channel
      if (x >= 135 && x <= 275 && z >= 80 && z <= 230) {
        const oasisHit = queryPolylineClosest(x, z, CUTLER_OASIS_SEGS, false);
        const oasisCarve = computeChannelCarve(oasisHit.dist, oasisHit.halfWidth, oasisHit.depth, false, 2.6);
        bestCarve = Math.max(bestCarve, oasisCarve);
        const oasisEdge = Math.max(0, oasisHit.dist - oasisHit.halfWidth);
        if (oasisHit.dist <= oasisHit.halfWidth && (bestZone === 'dry' || oasisCarve >= bestCarve)) {
          bestZone = 'oxbow_lagoon';
          bestHit = oasisHit;
          bestEdgeDist = oasisEdge;
        } else if (oasisEdge < bestEdgeDist) {
          bestEdgeDist = oasisEdge;
        }
      }

      // Lime Creek Wash & Honaker Creek Wash (normally dry salt-crusted washes, rush during monsoon flash floods!)
      if (x >= -1320 && x <= 740 && z >= 120 && z <= 1350) {
        if (x <= -160 && z <= 540) {
          const washHit = queryPolylineClosest(x, z, CUTLER_WASH_SEGS, false);
          const washEdge = Math.max(0, washHit.dist - washHit.halfWidth);
          if (washHit.dist <= washHit.halfWidth && bestZone === 'dry') {
            bestZone = 'tributary_creek';
            bestHit = washHit;
            bestEdgeDist = washEdge;
          } else if (washEdge < bestEdgeDist && bestZone === 'dry') {
            bestEdgeDist = washEdge;
          }
        }
        if (x >= -240 && z >= 900) {
          const wash2Hit = queryPolylineClosest(x, z, CUTLER_WASH2_SEGS, false);
          const wash2Edge = Math.max(0, wash2Hit.dist - wash2Hit.halfWidth);
          if (wash2Hit.dist <= wash2Hit.halfWidth && bestZone === 'dry') {
            bestZone = 'tributary_creek';
            bestHit = wash2Hit;
            bestEdgeDist = wash2Edge;
          } else if (wash2Edge < bestEdgeDist && bestZone === 'dry') {
            bestEdgeDist = wash2Edge;
          }
        }
      }

      return {
        distToCenterline: bestHit.dist,
        distToWaterEdge: bestEdgeDist,
        nearestX: bestHit.px,
        nearestZ: bestHit.pz,
        dirX: bestHit.dirX,
        dirZ: bestHit.dirZ,
        signedOffset: bestHit.signedOffset,
        alongMeters: bestHit.along,
        channelHalfWidth: bestHit.halfWidth,
        targetDepth: bestHit.depth,
        carveMeters: bestCarve,
        zone: bestZone,
        speedFactor: bestHit.speedMult,
        isUpperCascade: false,
        isFord: bestHit.isFord,
      };
    }
    // 1. Main river spine
    const mainHit = queryPolylineClosest(x, z, MAIN_SEGS, true);
    const mainCarve = computeChannelCarve(mainHit.dist, mainHit.halfWidth, mainHit.depth, mainHit.isFord);

    // 2. Tributary Creeks (Cascade Gorge Creek + SW Milk River Coulee Creek)
    let bestZone: CustomWaterZone = mainHit.dist <= mainHit.halfWidth
      ? mainHit.isFord ? 'ford_crossing' : 'main_river'
      : 'dry';
    let bestHit = mainHit;
    let bestCarve = mainCarve;
    let bestEdgeDist = Math.max(0, mainHit.dist - mainHit.halfWidth);

    if (x >= -260 && x <= 110 && z >= -240 && z <= -90) {
      const tribHit = queryPolylineClosest(x, z, TRIBUTARY_SEGS, true);
      const tribCarve = computeChannelCarve(tribHit.dist, tribHit.halfWidth, tribHit.depth, false);
      const tribEdge = Math.max(0, tribHit.dist - tribHit.halfWidth);
      if (tribCarve > bestCarve || tribEdge < bestEdgeDist) {
        bestCarve = Math.max(bestCarve, tribCarve);
        if (tribEdge < bestEdgeDist || tribHit.dist <= tribHit.halfWidth) {
          bestHit = tribHit;
          bestEdgeDist = tribEdge;
          if (tribHit.dist <= tribHit.halfWidth) bestZone = 'tributary_creek';
        }
      }
    }

    if (x >= -1760 && x <= -260 && z >= 880 && z <= 1540) {
      const milkHit = queryPolylineClosest(x, z, MILK_CREEK_SEGS, true);
      const milkCarve = computeChannelCarve(milkHit.dist, milkHit.halfWidth, milkHit.depth, false);
      const milkEdge = Math.max(0, milkHit.dist - milkHit.halfWidth);
      if (milkCarve > bestCarve || milkEdge < bestEdgeDist) {
        bestCarve = Math.max(bestCarve, milkCarve);
        if (milkEdge < bestEdgeDist || milkHit.dist <= milkHit.halfWidth) {
          bestHit = milkHit;
          bestEdgeDist = milkEdge;
          if (milkHit.dist <= milkHit.halfWidth) bestZone = 'tributary_creek';
        }
      }
    }

    // 3. Emerald Cascade Gorge Plunge Pool
    const dxPool = x - CASCADE_PLUNGE_POOL.x;
    const dzPool = z - CASCADE_PLUNGE_POOL.z;
    const distPool = Math.hypot(dxPool, dzPool);
    if (distPool < CASCADE_PLUNGE_POOL.radius * 1.7) {
      const poolCarve = computeChannelCarve(
        distPool,
        CASCADE_PLUNGE_POOL.radius,
        CASCADE_PLUNGE_POOL.depth,
        false
      );
      bestCarve = Math.max(bestCarve, poolCarve);
      const poolEdge = Math.max(0, distPool - CASCADE_PLUNGE_POOL.radius);
      if (distPool <= CASCADE_PLUNGE_POOL.radius || poolEdge < bestEdgeDist) {
        bestEdgeDist = poolEdge;
        bestZone = distPool <= CASCADE_PLUNGE_POOL.radius ? 'plunge_pool' : bestZone;
        bestHit = {
          distSq: distPool * distPool,
          dist: distPool,
          px: CASCADE_PLUNGE_POOL.x,
          pz: CASCADE_PLUNGE_POOL.z,
          dirX: 0.94,
          dirZ: 0.34,
          signedOffset: 0,
          along: 0,
          halfWidth: CASCADE_PLUNGE_POOL.radius,
          depth: CASCADE_PLUNGE_POOL.depth,
          speedMult: 1.25,
          isFord: false,
        };
      }
    }

    // 4. Calm Oxbow Lagoons (East Cypress Oxbow & Southern Tyrant Oxbow)
    if (x >= 160 && x <= 345 && z >= 25 && z <= 245) {
      const oxE = queryPolylineClosest(x, z, OXBOW_EAST_SEGS, false);
      const oxECarve = computeChannelCarve(oxE.dist, oxE.halfWidth, oxE.depth, false);
      bestCarve = Math.max(bestCarve, oxECarve);
      const oxEdge = Math.max(0, oxE.dist - oxE.halfWidth);
      if (oxE.dist <= oxE.halfWidth && (bestZone === 'dry' || oxECarve >= mainCarve)) {
        bestZone = 'oxbow_lagoon';
        bestHit = oxE;
        bestEdgeDist = oxEdge;
      } else if (oxEdge < bestEdgeDist) {
        bestEdgeDist = oxEdge;
      }
    }

    if (x >= -175 && x <= -5 && z >= 145 && z <= 345) {
      const oxS = queryPolylineClosest(x, z, OXBOW_SOUTH_SEGS, false);
      const oxSCarve = computeChannelCarve(oxS.dist, oxS.halfWidth, oxS.depth, false);
      bestCarve = Math.max(bestCarve, oxSCarve);
      const oxEdge = Math.max(0, oxS.dist - oxS.halfWidth);
      if (oxS.dist <= oxS.halfWidth && (bestZone === 'dry' || oxSCarve >= mainCarve)) {
        bestZone = 'oxbow_lagoon';
        bestHit = oxS;
        bestEdgeDist = oxEdge;
      } else if (oxEdge < bestEdgeDist) {
        bestEdgeDist = oxEdge;
      }
    }

    // 5. Elevated Upper Coulee Creek above Cascade Gorge Waterfall (Y = -104m)
    let isUpperCascade = false;
    if (x >= -620 && x <= -206 && z >= -360 && z <= -135) {
      const upHit = queryPolylineClosest(x, z, UPPER_CREEK_SEGS, false);
      if (upHit.dist < upHit.halfWidth * 1.45) {
        isUpperCascade = true;
        if (upHit.dist <= upHit.halfWidth && bestZone === 'dry') {
          bestZone = 'upper_cascade';
          bestHit = upHit;
          bestEdgeDist = 0;
        }
      }
    }

    // 6. SE Bearpaw Marine Seaway (Western Interior Seaway saltwater bay)
    const bearpaw = evaluateBearpawBay(x, z);
    if (bearpaw.bayDepthMeters > 0.05) {
      bestZone = 'bearpaw_seaway';
      bestEdgeDist = 0;
      bestCarve = Math.max(bestCarve, 3.1 + bearpaw.bayDepthMeters);
      return {
        distToCenterline: 0,
        distToWaterEdge: 0,
        nearestX: x,
        nearestZ: z,
        dirX: 0.76,
        dirZ: 0.64,
        signedOffset: 0,
        alongMeters: bestHit.along,
        channelHalfWidth: 450,
        targetDepth: bearpaw.bayDepthMeters,
        carveMeters: bestCarve,
        zone: 'bearpaw_seaway',
        speedFactor: 0.22,
        isUpperCascade: false,
        isFord: false,
      };
    }

    return {
      distToCenterline: bestHit.dist,
      distToWaterEdge: bestEdgeDist,
      nearestX: bestHit.px,
      nearestZ: bestHit.pz,
      dirX: bestHit.dirX,
      dirZ: bestHit.dirZ,
      signedOffset: bestHit.signedOffset,
      alongMeters: bestHit.along,
      channelHalfWidth: bestHit.halfWidth,
      targetDepth: bestHit.depth,
      carveMeters: bestCarve,
      zone: bestZone,
      speedFactor: bestHit.speedMult,
      isUpperCascade,
      isFord: bestHit.isFord,
    };
  }

  /**
   * Evaluates the elevated upper-coulee stream carve (0..3.6m) for terrain above the Cascade Gorge cliff.
   */
  public getUpperCascadeCarve(x: number, z: number): number {
    if (x < -620 || x > -206 || z < -360 || z > -135) return 0;
    const hit = queryPolylineClosest(x, z, UPPER_CREEK_SEGS, false);
    const outer = hit.halfWidth * 1.55;
    if (hit.dist >= outer) return 0;
    const t = smoothstep(outer, 0, hit.dist);
    return t * 3.4;
  }

  /**
   * Exports all river/tributary/oxbow splines & landmarks for the Expedition Survey Map.
   */
  public getRiverSplinePaths(): RiverMapPaths {
    const toMap = (pts: WaypointSpec[]): SplineMapPoint[] =>
      pts.map((p) => ({ x: p.x, z: p.z, halfWidth: p.halfWidth, isFord: p.isFord }));

    const activeRegion = getActiveRegion();
    if (activeRegion === 'kem_kem') {
      ensureKemKemSplinesFresh();
      return {
        mainRiver: toMap(KEM_MAIN_POINTS),
        tributary: toMap(KEM_NORTH_POINTS),
        tributarySecondary: toMap(KEM_SOUTH_POINTS),
        upperCreek: [],
        oxbowEast: [],
        oxbowSouth: [],
        plungePool: { x: 1360, z: 860, radius: 180 },
        waterfall: { x: 99999, z: 99999, dirX: 0, dirZ: 1 },
        ford: { x: 185, z: 110, radius: 66 },
      };
    }
    const eraSpec = getEraWorldSpec(activeRegion);
    if (eraSpec.terrainMode === 'paleo_dem') {
      const ch = getProceduralWorldChannels(eraSpec);
      return {
        mainRiver: toMap(ch.mainPoints),
        tributary: toMap(ch.tribPoints),
        tributarySecondary: [],
        upperCreek: [],
        oxbowEast: [],
        oxbowSouth: [],
        plungePool: ch.plungePool,
        waterfall: { x: 99999, z: 99999, dirX: 0, dirZ: 1 },
        ford: ch.ford,
      };
    }
    if (activeRegion === 'pleistocene_ice_age') {
      return {
        mainRiver: toMap(ICE_MAIN_POINTS),
        tributary: toMap(ICE_NORTH_POINTS),
        tributarySecondary: toMap(ICE_SOUTH_POINTS),
        upperCreek: [],
        oxbowEast: [],
        oxbowSouth: [],
        plungePool: { x: 830, z: 310, radius: 46 },
        waterfall: { x: 99999, z: 99999, dirX: 0, dirZ: 1 },
        ford: { x: -165, z: 195, radius: 42 },
      };
    }
    if (activeRegion === 'cutler_permian') {
      return {
        mainRiver: toMap(CUTLER_MAIN_POINTS),
        tributary: toMap(CUTLER_WASH_POINTS),
        tributarySecondary: toMap(CUTLER_WASH2_POINTS),
        upperCreek: [],
        oxbowEast: toMap(CUTLER_OASIS_POINTS),
        oxbowSouth: [],
        plungePool: { x: 215, z: 150, radius: 18 },
        waterfall: { x: 99999, z: 99999, dirX: 0, dirZ: 1 },
        ford: { x: 145, z: -25, radius: 28 },
      };
    }

    const wfDx = CASCADE_PLUNGE_POOL.x - CASCADE_WATERFALL_LIP.x;
    const wfDz = CASCADE_PLUNGE_POOL.z - CASCADE_WATERFALL_LIP.z;
    const wfLen = Math.hypot(wfDx, wfDz) || 1;
    return {
      mainRiver: toMap(MAIN_POINTS),
      tributary: toMap(TRIBUTARY_POINTS),
      tributarySecondary: toMap(MILK_CREEK_POINTS),
      upperCreek: toMap(UPPER_CREEK_POINTS),
      oxbowEast: toMap(OXBOW_EAST_POINTS),
      oxbowSouth: toMap(OXBOW_SOUTH_POINTS),
      plungePool: {
        x: CASCADE_PLUNGE_POOL.x,
        z: CASCADE_PLUNGE_POOL.z,
        radius: CASCADE_PLUNGE_POOL.radius,
      },
      waterfall: {
        x: (CASCADE_WATERFALL_LIP.x + CASCADE_PLUNGE_POOL.x) * 0.5,
        z: (CASCADE_WATERFALL_LIP.z + CASCADE_PLUNGE_POOL.z) * 0.5,
        dirX: wfDx / wfLen,
        dirZ: wfDz / wfLen,
      },
      ford: { ...GREAT_BEND_FORD },
    };
  }

  /**
   * Unified evaluator for all elevated perched water bodies above VALLEY_WATER_Y:
   * - Alberta Clearwater Boreal Sea Channel (~735.5m ASL -> Y = -62.5m)
   * - Alberta Paleocene Recovery Pond (~823.4m ASL -> Y = +25.4m)
   * - Utah Moenkopi Tidal Pools (~1753.6–1754.2m ASL -> Y = +95.6–96.2m)
   */
  public evaluateElevatedWater(x: number, z: number): {
    id: string;
    surfaceY: number;
    bedY: number;
    depth: number;
    centerX: number;
    centerZ: number;
  } | null {
    const activeRegion = getActiveRegion();
    const eraSpec = getEraWorldSpec(activeRegion);
    if (activeRegion === 'eromanga_winton') {
      const caiua = evaluateCaiuaOasisTerrainAndWater(x, z);
      if (caiua.inSector && caiua.inWater) {
        return {
          id: caiua.waterKind === 'pond' ? 'caiua_oasis_pond' : 'caiua_braided_channel',
          surfaceY: caiua.waterSurfaceY,
          bedY: caiua.terrainWorldY,
          depth: caiua.waterDepth,
          centerX: caiua.nearestWaterX,
          centerZ: caiua.nearestWaterZ,
        };
      }
      return null;
    }
    if (eraSpec.terrainMode === 'paleo_dem' || activeRegion === 'kem_kem') {
      return null;
    }
    if (activeRegion === 'pleistocene_ice_age') {
      const k = evaluateIceAgeKettlePonds(x, z);
      if (!k) return null;
      const bedY = k.bedASL - ICE_AGE_ORIGIN_ELEVATION_ASL;
      return {
        id: k.id,
        surfaceY: k.surfaceY,
        bedY,
        depth: k.surfaceY - bedY,
        centerX: k.centerX,
        centerZ: k.centerZ,
      };
    }
    if (activeRegion === 'cutler_permian') {
      const m = evaluateCutlerElevatedWater(x, z);
      if (!m) return null;
      const bedY = m.bedASL - CUTLER_ORIGIN_ELEVATION_ASL;
      return {
        id: m.id,
        surfaceY: m.surfaceY,
        bedY,
        depth: m.surfaceY - bedY,
        centerX: m.centerX,
        centerZ: m.centerZ,
      };
    }
    const a = evaluateAlbertaElevatedWater(x, z);
    if (!a) return null;
    const bedY = a.bedASL - 798.0;
    return {
      id: a.id,
      surfaceY: a.surfaceY,
      bedY,
      depth: a.surfaceY - bedY,
      centerX: a.centerX,
      centerZ: a.centerZ,
    };
  }

  /**
   * Builds the strict Blockbench (BoxGeometry ONLY) Cascade Gorge Waterfall feature PLUS
   * elevated perched water slabs (Clearwater Boreal Channel, Paleocene Recovery Pond, Moenkopi Tidal Pools,
   * and Pleistocene Frozen Glacial Kettle Ponds).
   */
  public buildWaterfallFeature(
    scene: THREE.Scene,
    getTerrainHeight: (x: number, z: number) => number = () => 0
  ): WaterfallController {
    const activeRegion = getActiveRegion();
    if (activeRegion === 'kem_kem') {
      // Strict Blockbench Sahara Shade Canopy at Taouz Oasis Camp & Gara Sbaa River Bend Dock
      const kemGroup = new THREE.Group();
      const postGeo = new THREE.BoxGeometry(0.28, 3.3, 0.28);
      const roofGeo = new THREE.BoxGeometry(5.6, 0.2, 4.4);
      const woodMat = AssetCache.getPixelPaintMaterial('#785236', 0.92, 0.02);
      const canvasMat = AssetCache.getPixelPaintMaterial('#d8c094', 0.88, 0.02);
      const makeOutpostShade = (ox: number, oy: number, oz: number) => {
        const g = new THREE.Group();
        g.position.set(ox, oy, oz);
        for (const px of [-2.4, 2.4]) {
          for (const pz of [-1.8, 1.8]) {
            const post = new THREE.Mesh(postGeo, woodMat);
            post.position.set(px, 1.65, pz);
            post.castShadow = true;
            g.add(post);
          }
        }
        const roof = new THREE.Mesh(roofGeo, canvasMat);
        roof.position.set(0, 3.35, 0);
        roof.castShadow = true;
        g.add(roof);
        return g;
      };
      kemGroup.add(makeOutpostShade(-668, VALLEY_WATER_Y + 5.2, 552));
      kemGroup.add(makeOutpostShade(-808, VALLEY_WATER_Y + 43.5, -772));
      mergeStaticGroupMeshes(kemGroup, { namePrefix: 'KemKemShade' });
      scene.add(kemGroup);
      return {
        update: () => {},
        dispose: () => {
          scene.remove(kemGroup);
          kemGroup.traverse((o) => {
            if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).geometry.dispose();
          });
          postGeo.dispose();
          roofGeo.dispose();
        },
      };
    }
    const eraSpec = getEraWorldSpec(activeRegion);
    if (eraSpec.terrainMode === 'paleo_dem') {
      if (activeRegion === 'solnhofen_lagoons') {
        const coralGroup = new THREE.Group();
        const coralGeo = new THREE.BoxGeometry(1.15, 0.55, 1.15);
        const coralMat = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          roughness: 0.84,
          metalness: 0.04,
        });
        const coralColors = [
          new THREE.Color('#e88a6e'),
          new THREE.Color('#d9b66b'),
          new THREE.Color('#c97088'),
        ];
        const coralSpots: [number, number][] = [
          [-115, 108], [-150, 145], [-85, 165], [-210, 95], [-180, -78],
          [-285, 125], [-125, -135], [110, 142], [-60, 210], [-360, 185],
        ];
        const coralInst = new THREE.InstancedMesh(coralGeo, coralMat, coralSpots.length * 4);
        coralInst.name = 'SolnhofenCorals_Instanced';
        coralInst.castShadow = false;
        coralInst.receiveShadow = true;
        const coralDummy = new THREE.Object3D();
        let cIdx = 0;
        for (let i = 0; i < coralSpots.length; i++) {
          const [cx, cz] = coralSpots[i];
          for (let b = 0; b < 4; b++) {
            const s = 0.65 + ((i * 7 + b * 3) % 5) * 0.16;
            coralDummy.position.set(
              cx + Math.cos(b * 1.6 + i) * 1.25,
              VALLEY_WATER_Y - 1.15 + 0.2 + b * 0.14,
              cz + Math.sin(b * 1.6 + i) * 1.25
            );
            coralDummy.rotation.set(0, (i + b) * 0.6, 0);
            coralDummy.scale.set(s, s * (0.8 + b * 0.28), s);
            coralDummy.updateMatrix();
            coralInst.setMatrixAt(cIdx, coralDummy.matrix);
            coralInst.setColorAt(cIdx, coralColors[(i + b) % coralColors.length]);
            cIdx++;
          }
        }
        coralInst.instanceMatrix.needsUpdate = true;
        if (coralInst.instanceColor) coralInst.instanceColor.needsUpdate = true;
        coralGroup.add(coralInst);
        scene.add(coralGroup);
        return {
          update: () => {},
          dispose: () => {
            scene.remove(coralGroup);
            coralGeo.dispose();
            coralMat.dispose();
            coralInst.dispose();
          },
        };
      }
      if (activeRegion === 'eromanga_winton') {
        const minX = -4962;
        const maxX = -4724;
        const minZ = 3502;
        const maxZ = 3758;
        const step = 2.0;
        const nx = Math.ceil((maxX - minX) / step) + 1;
        const nz = Math.ceil((maxZ - minZ) / step) + 1;
        const samples = new Array(nx * nz);
        for (let iz = 0; iz < nz; iz++) {
          const wz = minZ + iz * step;
          for (let ix = 0; ix < nx; ix++) {
            const wx = minX + ix * step;
            samples[iz * nx + ix] = evaluateCaiuaOasisTerrainAndWater(wx, wz);
          }
        }
        const positions: number[] = [];
        const normals: number[] = [];
        for (let iz = 0; iz < nz - 1; iz++) {
          const z0 = minZ + iz * step;
          const z1 = z0 + step;
          for (let ix = 0; ix < nx - 1; ix++) {
            const x0 = minX + ix * step;
            const x1 = x0 + step;
            const s00 = samples[iz * nx + ix];
            const s10 = samples[iz * nx + ix + 1];
            const s01 = samples[(iz + 1) * nx + ix];
            const s11 = samples[(iz + 1) * nx + ix + 1];
            if (!s00.inWater && !s10.inWater && !s01.inWater && !s11.inWater) continue;
            let sumY = 0;
            let cnt = 0;
            for (const s of [s00, s10, s01, s11]) {
              if (s.inWater) {
                sumY += s.waterSurfaceY;
                cnt++;
              }
            }
            const fallbackY = sumY / Math.max(1, cnt);
            const y00 = s00.inWater ? s00.waterSurfaceY : fallbackY;
            const y10 = s10.inWater ? s10.waterSurfaceY : fallbackY;
            const y01 = s01.inWater ? s01.waterSurfaceY : fallbackY;
            const y11 = s11.inWater ? s11.waterSurfaceY : fallbackY;
            positions.push(
              x0, y00, z0,
              x0, y01, z1,
              x1, y10, z0,
              x1, y10, z0,
              x0, y01, z1,
              x1, y11, z1
            );
            for (let k = 0; k < 6; k++) normals.push(0, 1, 0);
          }
        }
        if (positions.length === 0) {
          return { update: () => {}, dispose: () => {} };
        }
        const caiuaGeo = new THREE.BufferGeometry();
        caiuaGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        caiuaGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
        const caiuaMat = new THREE.MeshStandardMaterial({
          color: 0x2ca396,
          roughness: 0.16,
          metalness: 0.08,
          transparent: true,
          opacity: 0.82,
          side: THREE.DoubleSide,
        });
        const caiuaMesh = new THREE.Mesh(caiuaGeo, caiuaMat);
        caiuaMesh.name = 'CaiuaOasisFreshwater';
        caiuaMesh.receiveShadow = true;
        scene.add(caiuaMesh);
        return {
          update: (_delta: number, time: number) => {
            caiuaMesh.position.y = Math.sin(time * 1.15) * 0.012;
          },
          dispose: () => {
            scene.remove(caiuaMesh);
            caiuaGeo.dispose();
            caiuaMat.dispose();
          },
        };
      }
      return { update: () => {}, dispose: () => {} };
    }

    if (activeRegion === 'pleistocene_ice_age') {
      const iceGroup = new THREE.Group();
      const iceDisposables: { geo: THREE.BufferGeometry; mat?: THREE.Material }[] = [];

      // Crisp frozen kettle-pond glacial ice sheet + rim frost shelf (strict BoxGeometry ONLY)
      const iceCanvas = document.createElement('canvas');
      iceCanvas.width = 64;
      iceCanvas.height = 64;
      const ictx = iceCanvas.getContext('2d');
      if (ictx) {
        ictx.fillStyle = '#9dd8ea';
        ictx.fillRect(0, 0, 64, 64);
        for (let y = 0; y < 64; y += 2) {
          for (let x = 0; x < 64; x += 2) {
            const h = ((x * 73 + y * 139) % 29) / 29;
            ictx.fillStyle = h > 0.72 ? '#d9f4fc' : h < 0.25 ? '#6db7cf' : '#95d2e4';
            ictx.fillRect(x, y, 2, 2);
          }
        }
        // Crisp angular pressure-crack lines across the frozen kettle surface
        ictx.fillStyle = '#eefbff';
        for (let i = 0; i < 64; i += 2) {
          ictx.fillRect(i, (i * 2) % 64, 2, 2);
          ictx.fillRect((62 - i), (i + 18) % 64, 2, 2);
        }
      }
      const iceTex = new THREE.CanvasTexture(iceCanvas);
      iceTex.magFilter = THREE.NearestFilter;
      iceTex.minFilter = THREE.NearestFilter;
      iceTex.wrapS = THREE.RepeatWrapping;
      iceTex.wrapT = THREE.RepeatWrapping;
      iceTex.repeat.set(8, 8);
      iceTex.colorSpace = THREE.SRGBColorSpace;

      const frozenPondMat = new THREE.MeshStandardMaterial({
        map: iceTex,
        color: 0xc8eef9,
        roughness: 0.14,
        metalness: 0.12,
        transparent: true,
        opacity: 0.88,
      });
      const snowRimMat = new THREE.MeshStandardMaterial({
        color: 0xe6f2f7,
        roughness: 0.88,
        metalness: 0.02,
      });
      iceDisposables.push({ geo: new THREE.BoxGeometry(0.01, 0.01, 0.01), mat: frozenPondMat });
      iceDisposables.push({ geo: new THREE.BoxGeometry(0.01, 0.01, 0.01), mat: snowRimMat });

      const slabs: { mesh: THREE.Mesh; baseY: number }[] = [];
      for (const pond of ICE_AGE_KETTLE_PONDS) {
        const surfY = pond.surfaceASL - ICE_AGE_ORIGIN_ELEVATION_ASL;
        const mainGeo = new THREE.BoxGeometry(pond.radiusX * 1.94, 0.26, pond.radiusZ * 1.94);
        const mainMesh = new THREE.Mesh(mainGeo, frozenPondMat);
        mainMesh.position.set(pond.centerX, surfY - 0.12, pond.centerZ);
        mainMesh.receiveShadow = true;
        iceGroup.add(mainMesh);
        iceDisposables.push({ geo: mainGeo });
        slabs.push({ mesh: mainMesh, baseY: surfY - 0.12 });

        // Crisp angular frost-ice pressure plates around pond edges
        for (let k = 0; k < 6; k++) {
          const ang = (k / 6) * Math.PI * 2 + 0.4;
          const plateGeo = new THREE.BoxGeometry(8.5 + (k % 3) * 3.0, 0.22, 6.0 + (k % 2) * 2.5);
          const plate = new THREE.Mesh(plateGeo, snowRimMat);
          plate.position.set(
            pond.centerX + Math.cos(ang) * pond.radiusX * 0.72,
            surfY + 0.04,
            pond.centerZ + Math.sin(ang) * pond.radiusZ * 0.72
          );
          plate.rotation.y = ang * 1.3;
          plate.receiveShadow = true;
          iceGroup.add(plate);
          iceDisposables.push({ geo: plateGeo });
        }
      }
      mergeStaticGroupMeshes(iceGroup, {
        skipObjects: new Set<THREE.Object3D>(slabs.map((s) => s.mesh)),
        forceCastShadow: false,
        namePrefix: 'IceAgeKettleRims',
      });
      scene.add(iceGroup);
      return {
        update: (_delta: number, time: number) => {
          for (let i = 0; i < slabs.length; i++) {
            slabs[i].mesh.position.y = slabs[i].baseY + Math.sin(time * 0.6 + i * 1.5) * 0.008;
          }
        },
        dispose: () => {
          scene.remove(iceGroup);
          iceGroup.traverse((o) => {
            if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).geometry.dispose();
          });
          iceTex.dispose();
          for (const d of iceDisposables) {
            d.geo.dispose();
            d.mat?.dispose();
          }
        },
      };
    }

    if (activeRegion === 'costa_rica_sanctuary') {
      const crGroup = new THREE.Group();
      const crDisposables: { geo: THREE.BufferGeometry; mat?: THREE.Material }[] = [];
      const crWaterMat = new THREE.MeshStandardMaterial({
        color: 0x26b4b8,
        roughness: 0.14,
        metalness: 0.08,
        transparent: true,
        opacity: 0.85,
      });
      const crFoamMat = new THREE.MeshStandardMaterial({
        color: 0xecfeff,
        roughness: 0.35,
        metalness: 0.02,
        transparent: true,
        opacity: 0.88,
      });
      const crBasaltMat = AssetCache.getPixelPaintMaterial('#484d54', 0.9, 0.05);
      const crSteamMat = new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.95,
        metalness: 0.0,
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
      });
      crDisposables.push(
        { geo: new THREE.BoxGeometry(0.01, 0.01, 0.01), mat: crWaterMat },
        { geo: new THREE.BoxGeometry(0.01, 0.01, 0.01), mat: crFoamMat },
        { geo: new THREE.BoxGeometry(0.01, 0.01, 0.01), mat: crSteamMat }
      );

      // Emerald Mountain Waterfall at (-145, -175) grounded on the gorge slope
      const wfX = -145;
      const wfZ = -175;
      const baseGroundY = getTerrainHeight(wfX, wfZ);
      const topY = baseGroundY + 18.0;
      const botY = baseGroundY - 0.8;

      const cliffBackGeo = new THREE.BoxGeometry(11.5, 21.0, 5.2);
      const cliffBack = new THREE.Mesh(cliffBackGeo, crBasaltMat);
      cliffBack.position.set(wfX - 2.2, botY + 9.5, wfZ - 2.4);
      cliffBack.rotation.y = Math.PI * 0.25;
      cliffBack.castShadow = true;
      cliffBack.receiveShadow = true;
      crGroup.add(cliffBack);
      crDisposables.push({ geo: cliffBackGeo });

      const sheetGeo = new THREE.BoxGeometry(7.6, topY - botY, 0.45);
      const sheetMesh = new THREE.Mesh(sheetGeo, crWaterMat);
      sheetMesh.position.set(wfX, (topY + botY) * 0.5, wfZ);
      sheetMesh.rotation.y = Math.PI * 0.25;
      crGroup.add(sheetMesh);
      crDisposables.push({ geo: sheetGeo });

      const poolGeo = new THREE.BoxGeometry(22.0, 0.32, 18.0);
      const poolMesh = new THREE.Mesh(poolGeo, crWaterMat);
      poolMesh.position.set(wfX + 6.0, botY + 0.3, wfZ + 6.0);
      poolMesh.rotation.y = Math.PI * 0.25;
      poolMesh.receiveShadow = true;
      crGroup.add(poolMesh);
      crDisposables.push({ geo: poolGeo });

      // Animated BoxGeometry falling foam bars
      const crFallCount = 42;
      const crFallGeo = new THREE.BoxGeometry(0.68, 1.35, 0.3);
      const crFallMesh = new THREE.InstancedMesh(crFallGeo, crFoamMat, crFallCount);
      crFallMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      crFallMesh.frustumCulled = false;
      crGroup.add(crFallMesh);
      crDisposables.push({ geo: crFallGeo });

      // Smoking volcanic caldera steam plumes above (-310, -400)
      const calderaY = getTerrainHeight(-310, -400);
      const steamCount = 26;
      const steamGeo = new THREE.BoxGeometry(4.6, 3.2, 4.6);
      const steamMesh = new THREE.InstancedMesh(steamGeo, crSteamMat, steamCount);
      steamMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      steamMesh.frustumCulled = false;
      crGroup.add(steamMesh);
      crDisposables.push({ geo: steamGeo });

      const dummyCr = new THREE.Object3D();
      scene.add(crGroup);
      return {
        update: (_delta: number, time: number) => {
          for (let i = 0; i < crFallCount; i++) {
            const p = (time * 0.95 + i * 0.13) % 1.0;
            const lane = ((i % 7) - 3) * 1.05;
            const cosA = Math.cos(Math.PI * 0.25);
            const sinA = Math.sin(Math.PI * 0.25);
            dummyCr.position.set(
              wfX + cosA * lane + sinA * 0.35,
              topY - p * (topY - botY),
              wfZ - sinA * lane + cosA * 0.35
            );
            dummyCr.rotation.set(0, Math.PI * 0.25, 0);
            dummyCr.scale.setScalar(1.0);
            dummyCr.updateMatrix();
            crFallMesh.setMatrixAt(i, dummyCr.matrix);
          }
          crFallMesh.instanceMatrix.needsUpdate = true;

          for (let i = 0; i < steamCount; i++) {
            const sp = (time * 0.14 + i * 0.087) % 1.0;
            const ang = i * 2.3999;
            const rad = 4.0 + sp * 22.0;
            dummyCr.position.set(
              -310 + Math.cos(ang) * rad * 0.65 + sp * 14.0,
              calderaY + 4.0 + sp * 78.0,
              -400 + Math.sin(ang) * rad * 0.65
            );
            dummyCr.rotation.set(0, sp * 1.4, 0);
            const sc = 0.7 + sp * 2.1;
            dummyCr.scale.set(sc, sc * 0.8, sc);
            dummyCr.updateMatrix();
            steamMesh.setMatrixAt(i, dummyCr.matrix);
          }
          steamMesh.instanceMatrix.needsUpdate = true;
        },
        dispose: () => {
          scene.remove(crGroup);
          for (const d of crDisposables) {
            d.geo.dispose();
            d.mat?.dispose();
          }
        },
      };
    }

    if (activeRegion === 'cutler_permian') {
      const permGroup = new THREE.Group();
      const permDisposables: { geo: THREE.BufferGeometry; mat?: THREE.Material }[] = [];
      const permTextures: THREE.Texture[] = [];

      const moenWaterMat = new THREE.MeshStandardMaterial({
        color: 0x357d76,
        roughness: 0.16,
        metalness: 0.08,
        transparent: true,
        opacity: 0.82,
      });
      permDisposables.push({ geo: new THREE.BoxGeometry(0.01, 0.01, 0.01), mat: moenWaterMat });

      const slabs: { mesh: THREE.Mesh; baseY: number }[] = [];
      for (const pool of MOENKOPI_TIDAL_POOLS) {
        const surfY = pool.surfaceASL - CUTLER_ORIGIN_ELEVATION_ASL;
        const mainGeo = new THREE.BoxGeometry(pool.radiusX * 1.92, 0.22, pool.radiusZ * 1.92);
        const mainMesh = new THREE.Mesh(mainGeo, moenWaterMat);
        mainMesh.position.set(pool.centerX, surfY - 0.11, pool.centerZ);
        mainMesh.receiveShadow = true;
        permGroup.add(mainMesh);
        permDisposables.push({ geo: mainGeo });
        slabs.push({ mesh: mainMesh, baseY: surfY - 0.11 });
      }

      // === PANGAEAN SILTSTONE BAYOU TERRACED TURQUOISE-GREEN ASH-SPRING TARNS (~260 Ma) ===
      // Crisp NearestFilter turquoise-green mineral spring ripple texture
      const tarnCanvas = document.createElement('canvas');
      tarnCanvas.width = 64;
      tarnCanvas.height = 64;
      const tctx = tarnCanvas.getContext('2d');
      if (tctx) {
        tctx.fillStyle = '#257c70';
        tctx.fillRect(0, 0, 64, 64);
        for (let y = 0; y < 64; y += 2) {
          for (let x = 0; x < 64; x += 2) {
            const wave = Math.sin((x + y * 0.5) * 0.35) + Math.cos((y - x * 0.3) * 0.45);
            tctx.fillStyle = wave > 1.15 ? '#59bda8' : wave > 0.35 ? '#359889' : wave < -0.95 ? '#1b5f58' : '#267c70';
            tctx.fillRect(x, y, 2, 2);
          }
        }
      }
      const tarnTex = new THREE.CanvasTexture(tarnCanvas);
      tarnTex.magFilter = THREE.NearestFilter;
      tarnTex.minFilter = THREE.NearestFilter;
      tarnTex.wrapS = THREE.RepeatWrapping;
      tarnTex.wrapT = THREE.RepeatWrapping;
      tarnTex.repeat.set(9, 9);
      tarnTex.colorSpace = THREE.SRGBColorSpace;
      permTextures.push(tarnTex);

      const bayouWaterMat = new THREE.MeshStandardMaterial({
        map: tarnTex,
        color: 0x3eb39f,
        roughness: 0.14,
        metalness: 0.08,
        transparent: true,
        opacity: 0.84,
      });
      permDisposables.push({ geo: new THREE.BoxGeometry(0.01, 0.01, 0.01), mat: bayouWaterMat });

      // Crisp NearestFilter green pixel algae mat texture (for calm backwaters!)
      const algaeCanvas = document.createElement('canvas');
      algaeCanvas.width = 16;
      algaeCanvas.height = 16;
      const actx = algaeCanvas.getContext('2d');
      if (actx) {
        actx.fillStyle = '#477a32';
        actx.fillRect(0, 0, 16, 16);
        for (let y = 0; y < 16; y++) {
          for (let x = 0; x < 16; x++) {
            const h = ((x * 53 + y * 97) % 19) / 19;
            actx.fillStyle = h > 0.72 ? '#78aa46' : h < 0.25 ? '#2f5724' : '#538a39';
            actx.fillRect(x, y, 1, 1);
          }
        }
      }
      const algaeTex = new THREE.CanvasTexture(algaeCanvas);
      algaeTex.magFilter = THREE.NearestFilter;
      algaeTex.minFilter = THREE.NearestFilter;
      algaeTex.colorSpace = THREE.SRGBColorSpace;
      permTextures.push(algaeTex);

      const algaeMat = new THREE.MeshStandardMaterial({
        map: algaeTex,
        roughness: 0.88,
        metalness: 0.02,
      });
      const tarnFoamMat = new THREE.MeshStandardMaterial({
        color: 0xdff5ee,
        roughness: 0.72,
        metalness: 0.02,
        transparent: true,
        opacity: 0.86,
      });
      const mossyStoneMat = new THREE.MeshStandardMaterial({
        color: 0x3b4d34,
        roughness: 0.92,
        metalness: 0.02,
      });
      permDisposables.push({ geo: new THREE.BoxGeometry(0.01, 0.01, 0.01), mat: algaeMat });
      permDisposables.push({ geo: new THREE.BoxGeometry(0.01, 0.01, 0.01), mat: tarnFoamMat });
      permDisposables.push({ geo: new THREE.BoxGeometry(0.01, 0.01, 0.01), mat: mossyStoneMat });

      const algaeSpecs: { x: number; baseY: number; z: number; sx: number; sz: number; ry: number; phase: number }[] = [];
      const foamSpecs: { x: number; baseY: number; z: number; sy: number; ry: number; phase: number }[] = [];

      for (let ti = 0; ti < PANGAEAN_BAYOU_TARNS.length; ti++) {
        const tarn = PANGAEAN_BAYOU_TARNS[ti];
        const surfY = tarn.surfaceASL - CUTLER_ORIGIN_ELEVATION_ASL;

        const tarnGeo = new THREE.PlaneGeometry(tarn.radiusX * 2.18, tarn.radiusZ * 2.18, 28, 28);
        tarnGeo.rotateX(-Math.PI / 2);
        const posAttr = tarnGeo.attributes.position;
        for (let vi = 0; vi < posAttr.count; vi++) {
          const lx = posAttr.getX(vi);
          const lz = posAttr.getZ(vi);
          const coveWarp =
            Math.sin(lx * 0.055 + ti * 2.1) * 0.08 +
            Math.cos(lz * 0.062 - ti * 1.4) * 0.08;
          const waterR = Math.hypot(lx / tarn.radiusX, lz / tarn.radiusZ) + coveWarp;
          if (waterR > 0.98) {
            const drop = Math.min(1.6, (waterR - 0.98) * 4.5);
            posAttr.setY(vi, -drop);
          }
        }
        tarnGeo.computeVertexNormals();
        const tarnMesh = new THREE.Mesh(tarnGeo, bayouWaterMat);
        tarnMesh.position.set(tarn.centerX, surfY, tarn.centerZ);
        tarnMesh.receiveShadow = true;
        permGroup.add(tarnMesh);
        permDisposables.push({ geo: tarnGeo });
        slabs.push({ mesh: tarnMesh, baseY: surfY });

        // Collect floating green pixel algae mats for 1 InstancedMesh draw call!
        const matCount = ti === 1 ? 26 : 18;
        for (let ai = 0; ai < matCount; ai++) {
          const ang = (ai * 2.39996 + ti * 1.7) % (Math.PI * 2);
          const rFrac = 0.36 + ((ai * 37 + ti * 13) % 100) / 210;
          const ax = tarn.centerX + Math.cos(ang) * tarn.radiusX * rFrac;
          const az = tarn.centerZ + Math.sin(ang) * tarn.radiusZ * rFrac;
          const mw = 1.15 + ((ai * 17) % 10) * 0.16;
          const md = 0.95 + ((ai * 23) % 10) * 0.14;
          algaeSpecs.push({ x: ax, baseY: surfY + 0.025, z: az, sx: mw, sz: md, ry: ang * 1.7, phase: ai * 0.85 + ti * 2.1 });
        }
      }

      const algaeUnitGeo = new THREE.BoxGeometry(1, 0.045, 1);
      const algaeInstMesh = new THREE.InstancedMesh(algaeUnitGeo, algaeMat, Math.max(1, algaeSpecs.length));
      algaeInstMesh.name = 'PermianAlgaeMats_Instanced';
      algaeInstMesh.castShadow = false;
      algaeInstMesh.receiveShadow = true;
      algaeInstMesh.frustumCulled = false;
      permGroup.add(algaeInstMesh);
      permDisposables.push({ geo: algaeUnitGeo });

      const cascadePairs: Array<[number, number]> = [
        [0, 1],
        [1, 2],
      ];
      for (let pi = 0; pi < cascadePairs.length; pi++) {
        const upper = PANGAEAN_BAYOU_TARNS[cascadePairs[pi][0]];
        const lower = PANGAEAN_BAYOU_TARNS[cascadePairs[pi][1]];
        const midX = (upper.centerX + lower.centerX) * 0.5;
        const midZ = (upper.centerZ + lower.centerZ) * 0.5;
        const topY = upper.surfaceASL - CUTLER_ORIGIN_ELEVATION_ASL;
        const botY = lower.surfaceASL - CUTLER_ORIGIN_ELEVATION_ASL;
        const yaw = Math.atan2(lower.centerX - upper.centerX, lower.centerZ - upper.centerZ);

        const ledgeGeo = new THREE.BoxGeometry(8.2, 1.4, 4.4);
        const ledgeMesh = new THREE.Mesh(ledgeGeo, mossyStoneMat);
        ledgeMesh.position.set(midX, (topY + botY) * 0.5 - 0.35, midZ);
        ledgeMesh.rotation.y = yaw;
        ledgeMesh.receiveShadow = true;
        permGroup.add(ledgeMesh);
        permDisposables.push({ geo: ledgeGeo });

        for (let fi = -2; fi <= 2; fi++) {
          const offSide = fi * 1.35;
          const sx = midX + Math.cos(yaw) * offSide;
          const sz = midZ - Math.sin(yaw) * offSide;
          foamSpecs.push({
            x: sx,
            baseY: (topY + botY) * 0.5,
            z: sz,
            sy: Math.max(0.9, topY - botY + 0.25),
            ry: yaw,
            phase: fi * 1.2 + pi * 2.5,
          });
        }
      }

      const foamUnitGeo = new THREE.BoxGeometry(0.95, 1.0, 0.35);
      const foamInstMesh = new THREE.InstancedMesh(foamUnitGeo, tarnFoamMat, Math.max(1, foamSpecs.length));
      foamInstMesh.name = 'PermianCascadeFoam_Instanced';
      foamInstMesh.castShadow = false;
      foamInstMesh.receiveShadow = false;
      foamInstMesh.frustumCulled = false;
      permGroup.add(foamInstMesh);
      permDisposables.push({ geo: foamUnitGeo });

      const permDummy = new THREE.Object3D();
      scene.add(permGroup);
      return {
        update: (delta: number, time: number) => {
          tarnTex.offset.x = (tarnTex.offset.x + delta * 0.045) % 1;
          tarnTex.offset.y = (tarnTex.offset.y + delta * 0.028) % 1;
          for (let i = 0; i < slabs.length; i++) {
            slabs[i].mesh.position.y = slabs[i].baseY + Math.sin(time * 1.3 + i * 1.7) * 0.018;
          }
          for (let i = 0; i < algaeSpecs.length; i++) {
            const a = algaeSpecs[i];
            permDummy.position.set(a.x, a.baseY + Math.sin(time * 1.5 + a.phase) * 0.016, a.z);
            permDummy.rotation.set(0, a.ry, 0);
            permDummy.scale.set(a.sx, 1, a.sz);
            permDummy.updateMatrix();
            algaeInstMesh.setMatrixAt(i, permDummy.matrix);
          }
          algaeInstMesh.instanceMatrix.needsUpdate = true;
          for (let i = 0; i < foamSpecs.length; i++) {
            const f = foamSpecs[i];
            permDummy.position.set(f.x, f.baseY + Math.sin(time * 7.5 + f.phase) * 0.07, f.z);
            permDummy.rotation.set(0, f.ry, 0);
            permDummy.scale.set(1, f.sy, 1);
            permDummy.updateMatrix();
            foamInstMesh.setMatrixAt(i, permDummy.matrix);
          }
          foamInstMesh.instanceMatrix.needsUpdate = true;
        },
        dispose: () => {
          scene.remove(permGroup);
          algaeInstMesh.dispose();
          foamInstMesh.dispose();
          for (const t of permTextures) t.dispose();
          for (const d of permDisposables) {
            d.geo.dispose();
            d.mat?.dispose();
          }
        },
      };
    }
    const group = new THREE.Group();
    const disposables: { geo: THREE.BufferGeometry; mat?: THREE.Material }[] = [];

    // 0. Elevated Alberta Water Surfaces: Clearwater Boreal Channel & Paleocene Recovery Pond (BoxGeometry slabs)
    const borealWaterMat = new THREE.MeshStandardMaterial({
      color: 0x1b5c6e,
      roughness: 0.16,
      metalness: 0.08,
      transparent: true,
      opacity: 0.86,
    });
    const pondWaterMat = new THREE.MeshStandardMaterial({
      color: 0x2c6e68,
      roughness: 0.18,
      metalness: 0.06,
      transparent: true,
      opacity: 0.84,
    });
    disposables.push({ geo: new THREE.BoxGeometry(0.01, 0.01, 0.01), mat: borealWaterMat });
    disposables.push({ geo: new THREE.BoxGeometry(0.01, 0.01, 0.01), mat: pondWaterMat });

    const clearwaterY = 735.5 - 798.0;
    const zSteps = 16;
    const zStart = -1950;
    const zEnd = -1310;
    const zSegLen = (zEnd - zStart) / zSteps;
    for (let i = 0; i < zSteps; i++) {
      const zA = zStart + i * zSegLen;
      const zB = zA + zSegLen;
      const zMid = (zA + zB) * 0.5;
      const xA = 278.0 + Math.sin(zA * 0.0052) * 58.0;
      const xB = 278.0 + Math.sin(zB * 0.0052) * 58.0;
      const segDx = xB - xA;
      const segDz = zB - zA;
      const segLen = Math.hypot(segDx, segDz);
      const cwGeo = new THREE.BoxGeometry(56.0, 0.28, segLen + 2.5);
      const cwMesh = new THREE.Mesh(cwGeo, borealWaterMat);
      cwMesh.position.set((xA + xB) * 0.5, clearwaterY - 0.14, zMid);
      cwMesh.rotation.y = Math.atan2(segDx, segDz);
      cwMesh.receiveShadow = true;
      group.add(cwMesh);
      disposables.push({ geo: cwGeo });
    }

    const paleocenePondY = 823.4 - 798.0;
    const pondGeo = new THREE.BoxGeometry(66.0, 0.24, 54.0);
    const pondMesh = new THREE.Mesh(pondGeo, pondWaterMat);
    pondMesh.position.set(-1445.0, paleocenePondY - 0.12, -1355.0);
    pondMesh.receiveShadow = true;
    group.add(pondMesh);
    disposables.push({ geo: pondGeo });

    const wfDx = CASCADE_PLUNGE_POOL.x - CASCADE_WATERFALL_LIP.x;
    const wfDz = CASCADE_PLUNGE_POOL.z - CASCADE_WATERFALL_LIP.z;
    const wfYaw = Math.atan2(wfDx, wfDz);

    // 1. Elevated Upper-Coulee Creek Water Surface (BoxGeometry slabs at Y = -104.0m)
    const upperWaterMat = new THREE.MeshStandardMaterial({
      color: 0x247d86,
      roughness: 0.18,
      metalness: 0.08,
      transparent: true,
      opacity: 0.84,
    });
    for (let i = 0; i < UPPER_CREEK_SEGS.length; i++) {
      const s = UPPER_CREEK_SEGS[i];
      const slabGeo = new THREE.BoxGeometry(s.wA * 1.9, 0.25, s.len + 1.2);
      const slab = new THREE.Mesh(slabGeo, upperWaterMat);
      slab.position.set((s.ax + s.bx) * 0.5, UPPER_CASCADE_WATER_Y - 0.12, (s.az + s.bz) * 0.5);
      slab.rotation.y = Math.atan2(s.dirX, s.dirZ);
      slab.receiveShadow = true;
      group.add(slab);
      disposables.push({ geo: slabGeo });
    }
    disposables.push({ geo: new THREE.BoxGeometry(0.01, 0.01, 0.01), mat: upperWaterMat });

    // 2. Stepped Sandstone Pool Terraces & Side Buttresses (strict BoxGeometry — ZERO diagonal water slides!)
    const rockMat = AssetCache.getPixelPaintMaterial('#7d6148', 0.88, 0.04);
    const darkWetRockMat = AssetCache.getPixelPaintMaterial('#554334', 0.56, 0.06);
    const lipRightX = Math.cos(wfYaw);
    const lipRightZ = -Math.sin(wfYaw);
    const lipFwdX = Math.sin(wfYaw);
    const lipFwdZ = Math.cos(wfYaw);

    const placeLocalBox = (
      w: number,
      h: number,
      d: number,
      lx: number,
      ly: number,
      lz: number,
      mat: THREE.Material,
      castShadow = true
    ) => {
      const geo = new THREE.BoxGeometry(w, h, d);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(
        CASCADE_WATERFALL_LIP.x + lipRightX * lx + lipFwdX * lz,
        ly,
        CASCADE_WATERFALL_LIP.z + lipRightZ * lx + lipFwdZ * lz
      );
      mesh.rotation.y = wfYaw;
      mesh.castShadow = castShadow;
      mesh.receiveShadow = true;
      group.add(mesh);
      disposables.push({ geo });
      return mesh;
    };

    // 3 flat stepped calm pool terraces stepping cleanly from UPPER_CASCADE_WATER_Y (-104m) -> VALLEY_WATER_Y (-118m)
    const terraceWaterMat = new THREE.MeshStandardMaterial({
      color: 0x268996,
      roughness: 0.16,
      metalness: 0.08,
      transparent: true,
      opacity: 0.86,
    });
    disposables.push({ geo: new THREE.BoxGeometry(0.01, 0.01, 0.01), mat: terraceWaterMat });

    const cascadeSteps = [
      // Top drop: -104.0m -> -108.6m at lz = 1.4
      { dropZ: 1.4, topY: UPPER_CASCADE_WATER_Y, botY: UPPER_CASCADE_WATER_Y - 4.6, width: 8.6, poolLen: 4.8 },
      // Middle drop: -108.6m -> -113.3m at lz = 6.2
      { dropZ: 6.2, topY: UPPER_CASCADE_WATER_Y - 4.6, botY: UPPER_CASCADE_WATER_Y - 9.3, width: 9.2, poolLen: 4.8 },
      // Final plunge drop: -113.3m -> VALLEY_WATER_Y (-118.0m) at lz = 11.0
      { dropZ: 11.0, topY: UPPER_CASCADE_WATER_Y - 9.3, botY: VALLEY_WATER_Y, width: 9.8, poolLen: 0 },
    ];

    // Flanking canyon rock buttresses framing the stepped cascade cleanly
    placeLocalBox(4.4, 15.6, 13.4, -7.2, (UPPER_CASCADE_WATER_Y + VALLEY_WATER_Y) * 0.5 - 0.5, 5.8, rockMat, true);
    placeLocalBox(4.4, 15.6, 13.4, 7.2, (UPPER_CASCADE_WATER_Y + VALLEY_WATER_Y) * 0.5 - 0.5, 5.8, rockMat, true);

    const verticalCoreMat = new THREE.MeshStandardMaterial({
      color: 0x76d6e2,
      roughness: 0.22,
      metalness: 0.04,
      transparent: true,
      opacity: 0.82,
    });
    disposables.push({ geo: new THREE.BoxGeometry(0.01, 0.01, 0.01), mat: verticalCoreMat });

    for (let sIdx = 0; sIdx < cascadeSteps.length; sIdx++) {
      const st = cascadeSteps[sIdx];
      const stepDrop = st.topY - st.botY;
      // Solid sandstone rock riser directly behind each vertical cascade face
      placeLocalBox(st.width + 2.4, stepDrop + 1.6, 2.0, 0, st.botY + stepDrop * 0.5 - 0.8, st.dropZ - 0.9, darkWetRockMat, true);
      // Crisp vertical translucent aqua curtain sheet (strictly vertical — zero tilted slide!)
      placeLocalBox(st.width, stepDrop + 0.15, 0.42, 0, st.botY + stepDrop * 0.5, st.dropZ + 0.15, verticalCoreMat, false);

      // Flat calm intermediate pool terrace holding water between vertical drops
      if (st.poolLen > 0) {
        const poolCenterZ = st.dropZ + st.poolLen * 0.5;
        // Rock basin floor + front lip weir rim
        placeLocalBox(st.width + 2.0, 2.2, st.poolLen + 0.8, 0, st.botY - 1.25, poolCenterZ, darkWetRockMat, true);
        placeLocalBox(st.width + 1.6, 0.45, 0.75, 0, st.botY - 0.24, st.dropZ + st.poolLen - 0.2, darkWetRockMat, true);
        // Flat horizontal calm pool water slab
        placeLocalBox(st.width + 0.6, 0.26, st.poolLen + 0.2, 0, st.botY - 0.13, poolCenterZ, terraceWaterMat, false);
      }
    }

    // 4. Instanced Vertical White-Foam Cascade Strips (90 animated BoxGeometry foam bars hugging each vertical drop!)
    const fallCount = 90;
    const fallGeo = new THREE.BoxGeometry(0.72, 1.05, 0.22);
    const fallMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.24,
      metalness: 0.02,
      transparent: true,
      opacity: 0.9,
    });
    const fallMesh = new THREE.InstancedMesh(fallGeo, fallMat, fallCount);
    fallMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    fallMesh.frustumCulled = false;

    const fallColors = [
      new THREE.Color('#f7fdff'),
      new THREE.Color('#dbf5fa'),
      new THREE.Color('#a4e3ee'),
      new THREE.Color('#eefbff'),
    ];
    const fallStepIdx: number[] = [];
    const fallPhases: number[] = [];
    const fallLanes: number[] = [];
    for (let i = 0; i < fallCount; i++) {
      const sIdx = i % 3;
      const st = cascadeSteps[sIdx];
      fallMesh.setColorAt(i, fallColors[i % fallColors.length]);
      fallStepIdx.push(sIdx);
      fallPhases.push(((i / fallCount) * 2.3 + (i % 7) * 0.11) % 1.0);
      const laneSlot = Math.floor(i / 3) % 10;
      fallLanes.push(((laneSlot / 9) - 0.5) * (st.width - 0.75));
    }
    if (fallMesh.instanceColor) fallMesh.instanceColor.needsUpdate = true;
    group.add(fallMesh);
    disposables.push({ geo: fallGeo, mat: fallMat });

    // 5. Tight Surface Pixel Foam Blocks & Subtle Base Spray Mist at Each Terrace & Plunge Pool Base
    const mistCount = 54;
    const mistGeo = new THREE.BoxGeometry(0.68, 0.24, 0.68);
    const mistMat = new THREE.MeshStandardMaterial({
      color: 0xf0fbff,
      roughness: 0.85,
      metalness: 0.0,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    const mistMesh = new THREE.InstancedMesh(mistGeo, mistMat, mistCount);
    mistMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mistMesh.frustumCulled = false;

    const mistSeeds: { stepIdx: number; lateral: number; fwdJitter: number; phase: number; speed: number; isMist: boolean }[] = [];
    for (let i = 0; i < mistCount; i++) {
      const isMist = i >= 36;
      const stepIdx = isMist ? 2 : i % 3;
      const st = cascadeSteps[stepIdx];
      mistSeeds.push({
        stepIdx,
        lateral: (((i * 37) % 100) / 100 - 0.5) * (st.width - 0.4),
        fwdJitter: 0.35 + (((i * 19) % 100) / 100) * 1.45,
        phase: (i * 0.173) % 1.0,
        speed: isMist ? 0.45 + (i % 3) * 0.12 : 0.75 + (i % 4) * 0.18,
        isMist,
      });
    }
    group.add(mistMesh);
    disposables.push({ geo: mistGeo, mat: mistMat });

    mergeStaticGroupMeshes(group, {
      skipObjects: new Set<THREE.Object3D>([fallMesh, mistMesh]),
      namePrefix: 'AlbertaWaterfall',
    });
    scene.add(group);

    const dummy = new THREE.Object3D();

    return {
      update: (_delta: number, time: number, playerPos: THREE.Vector3) => {
        const distCascadeSq =
          (playerPos.x - CASCADE_PLUNGE_POOL.x) ** 2 +
          (playerPos.z - CASCADE_PLUNGE_POOL.z) ** 2;
        const nearClearwater = playerPos.z < -850 && Math.abs(playerPos.x - 278) < 620;
        const nearPaleocenePond =
          (playerPos.x + 1445) ** 2 + (playerPos.z + 1355) ** 2 < 650 * 650;
        group.visible = distCascadeSq <= 550 * 550 || nearClearwater || nearPaleocenePond;
        if (distCascadeSq > 550 * 550) {
          return;
        }

        // Animate crisp vertical pixel-foam cascade strips tightly hugging each step face
        for (let i = 0; i < fallCount; i++) {
          const st = cascadeSteps[fallStepIdx[i]];
          const p = (fallPhases[i] + time * 1.45) % 1.0;
          const pAccel = p * p * 0.38 + p * 0.62;
          const stepDrop = st.topY - st.botY;
          const y = st.topY - 0.25 - pAccel * Math.max(0.5, stepDrop - 0.35);
          const lz = st.dropZ + 0.34 + p * 0.16;
          const lat = fallLanes[i] + Math.sin(time * 3.4 + i) * 0.08;

          dummy.position.set(
            CASCADE_WATERFALL_LIP.x + lipRightX * lat + lipFwdX * lz,
            y,
            CASCADE_WATERFALL_LIP.z + lipRightZ * lat + lipFwdZ * lz
          );
          dummy.rotation.set(0, wfYaw, 0);
          dummy.scale.set(0.88 + (i % 3) * 0.12, 0.72 + pAccel * 0.65, 0.9);
          dummy.updateMatrix();
          fallMesh.setMatrixAt(i, dummy.matrix);
        }
        fallMesh.instanceMatrix.needsUpdate = true;

        // Animate crisp surface foam blocks right at each cascade splash line + compact low mist at plunge base
        for (let i = 0; i < mistCount; i++) {
          const ms = mistSeeds[i];
          const st = cascadeSteps[ms.stepIdx];
          const life = (ms.phase + time * ms.speed) % 1.0;
          if (!ms.isMist) {
            // Flat pixel foam blocks drifting smoothly forward on the terrace/plunge water surface
            const lz = st.dropZ + 0.45 + life * (ms.stepIdx === 2 ? 4.2 : 2.8);
            const sc = (1.0 - life * 0.62) * (0.85 + (i % 3) * 0.18);
            dummy.position.set(
              CASCADE_WATERFALL_LIP.x + lipRightX * ms.lateral + lipFwdX * lz,
              st.botY + 0.06 + Math.sin(time * 5.2 + i) * 0.025,
              CASCADE_WATERFALL_LIP.z + lipRightZ * ms.lateral + lipFwdZ * lz
            );
            dummy.rotation.set(0, wfYaw, 0);
            dummy.scale.set(sc * 1.25, 0.65, sc * 0.95);
          } else {
            // Subtle compact splash mist rising max 1.8m right at the plunge pool splash base
            const lz = st.dropZ + ms.fwdJitter + life * 2.2;
            const rise = life * 1.75;
            const sc = Math.sin(life * Math.PI) * 1.15;
            dummy.position.set(
              CASCADE_WATERFALL_LIP.x + lipRightX * ms.lateral + lipFwdX * lz,
              st.botY + 0.18 + rise,
              CASCADE_WATERFALL_LIP.z + lipRightZ * ms.lateral + lipFwdZ * lz
            );
            dummy.rotation.set(0, wfYaw + time * 0.3, 0);
            dummy.scale.set(sc, sc * 1.2, sc);
          }
          dummy.updateMatrix();
          mistMesh.setMatrixAt(i, dummy.matrix);
        }
        mistMesh.instanceMatrix.needsUpdate = true;
      },
      dispose: () => {
        scene.remove(group);
        group.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).geometry.dispose();
        });
        for (const d of disposables) {
          d.geo.dispose();
          d.mat?.dispose();
        }
      },
    };
  }
}

export const CustomRiverSystem = new CustomRiverService();
