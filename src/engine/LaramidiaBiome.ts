export type LaramidiaSliceId = 'cedar_mountain_104ma' | 'coahuila_pen_84ma';

export interface LaramidiaSliceSpec {
  id: LaramidiaSliceId;
  label: string;
  shortLabel: string;
  ageMa: number;
  ageLabel: string;
  formation: string;
  lat: number;
  lon: number;
  expectedFloorASL: number;
  originElevationASL: number;
  waterLevelASL: number;
  accentHex: string;
  nativeSpeciesIds: string[];
  campName: string;
  summary: string;
}

export const LARAMIDIA_SLICES: Record<LaramidiaSliceId, LaramidiaSliceSpec> = {
  cedar_mountain_104ma: {
    id: 'cedar_mountain_104ma',
    label: 'Cedar Mountain FM · Utah (~104.5 Ma)',
    shortLabel: 'Cedar Mtn UT · 104.5 Ma',
    ageMa: 104.5,
    ageLabel: '~104.5 Ma',
    formation: 'Cedar Mountain Formation (Mussentuchit / Ruby Ranch)',
    lat: 38.75,
    lon: -109.55,
    expectedFloorASL: 1292.0,
    originElevationASL: 1318.0,
    waterLevelASL: 1296.0,
    accentHex: '#22c55e',
    nativeSpeciesIds: ['abydosaurus'],
    campName: 'Cedar Mountain Conifer Terrace',
    summary:
      'Early Cretaceous Western Interior Seaway western margin in eastern Utah (~104.5 Ma): coastal conifer uplands and braided delta channels browsed by Abydosaurus mcintoshi.',
  },
  coahuila_pen_84ma: {
    id: 'coahuila_pen_84ma',
    label: 'Pen Formation · Coahuila (~84 Ma)',
    shortLabel: 'Coahuila Pen · 84 Ma',
    ageMa: 84.0,
    ageLabel: '~84 Ma',
    formation: 'Pen Formation · Coahuila, Mexico',
    lat: 25.55,
    lon: -101.85,
    expectedFloorASL: 1088.0,
    originElevationASL: 1114.0,
    waterLevelASL: 1094.0,
    accentHex: '#f59e0b',
    nativeSpeciesIds: ['acantholipan'],
    campName: 'Coahuila Delta Marsh Outpost',
    summary:
      'Late Cretaceous Santonian coastal delta marshes and cypress-conifer ridges of Coahuila, Mexico (~84 Ma) — home to the armored nodosaurid Acantholipan gonzalezi.',
  },
};

export const LARAMIDIA_SLICE_ORDER: ReadonlyArray<LaramidiaSliceId> = [
  'cedar_mountain_104ma',
  'coahuila_pen_84ma',
];

let activeLaramidiaSlice: LaramidiaSliceId = 'cedar_mountain_104ma';

export function getLaramidiaSlice(): LaramidiaSliceId {
  return activeLaramidiaSlice;
}

export function setLaramidiaSlice(slice: LaramidiaSliceId): void {
  activeLaramidiaSlice = slice in LARAMIDIA_SLICES ? slice : 'cedar_mountain_104ma';
}

export function getActiveLaramidiaSliceSpec(): LaramidiaSliceSpec {
  return LARAMIDIA_SLICES[activeLaramidiaSlice];
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3.0 - 2.0 * t);
}

/**
 * Deterministic terrain offset relative to waterLevelASL for Laramidia & Cedar Mountain:
 * shapes coastal delta marshes sloping SE toward the Western Interior Seaway margin
 * alongside elevated conifer benches to the NW.
 */
export function evaluateLaramidiaTerrainOffset(
  x: number,
  z: number,
  slice: LaramidiaSliceId = activeLaramidiaSlice
): number {
  const marshAxis = x * 0.68 + z * 0.72;
  const seawaySlope = smoothstep(-220.0, 1280.0, marshAxis) * 8.5;
  const uplandBench = smoothstep(140.0, -780.0, marshAxis) * (slice === 'cedar_mountain_104ma' ? 24.0 : 14.5);
  const deltaBraids =
    Math.sin(x * 0.0042 + z * 0.0029) * 1.95 +
    Math.cos(x * 0.0075 - z * 0.0061) * 1.15;
  const baseElevation = slice === 'coahuila_pen_84ma' ? 2.4 : 4.2;
  return baseElevation + uplandBench - seawaySlope + deltaBraids;
}
