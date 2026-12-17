import { ExpeditionRegionId, PermianEraSpec, PermianStrataEraId } from '../types/paleo';
import type { RealLocality } from './GeoProjection';
import {
  ERA_WORLD_ORDER,
  ERA_WORLD_REGISTRY,
  normalizeExpeditionRegionId,
} from './EraWorldRegistry';

/**
 * PermianCutlerBiome.ts
 * Seamless Open-World Late Pennsylvanian -> Early Triassic Expedition (Valley of the Gods / Cutler Group ->
 * Honaker Trail Gorge -> White Rim -> 252 Ma Boundary -> Moenkopi Ripple Flats, Southeastern Utah):
 *   Origin (0, 0) = 37.2569° N, -109.8593° W
 *   Base Origin ASL = 1658.0m -> World water level Y = -118.0 corresponds to 1540.0m ASL
 */

export const CUTLER_ORIGIN_LAT = 37.2569;
export const CUTLER_ORIGIN_LON = -109.8593;
export const CUTLER_ORIGIN_ELEVATION_ASL = 1658.0;
export const CUTLER_BASE_WATER_ASL = 1540.0;

export const LOST_BASIN_ORIGIN_LAT = 51.5128;
export const LOST_BASIN_ORIGIN_LON = -112.8615;
export const LOST_BASIN_ORIGIN_ELEVATION_ASL = 798.0;

const ACTIVE_REGION_STORAGE_KEY = 'strata_active_region_v1';

function readInitialActiveRegion(): ExpeditionRegionId {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(ACTIVE_REGION_STORAGE_KEY);
      if (saved) return normalizeExpeditionRegionId(saved);
    }
  } catch {
    // Ignore storage errors
  }
  return 'eromanga_winton';
}

let activeRegionId: ExpeditionRegionId = readInitialActiveRegion();

export function getActiveRegion(): ExpeditionRegionId {
  return activeRegionId;
}

export function setActiveRegion(region: ExpeditionRegionId | string): void {
  const normalized = normalizeExpeditionRegionId(region);
  activeRegionId = normalized;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(ACTIVE_REGION_STORAGE_KEY, normalized);
    }
  } catch {
    // Ignore storage errors
  }
}

export type MapDataKind = 'real_dem' | 'composite';

export interface ExpeditionRegionSpec {
  id: ExpeditionRegionId;
  name: string;
  shortName: string;
  eraLabel: string;
  strataLabel: string;
  locationLabel: string;
  originLat: number;
  originLon: number;
  originElevationASL: number;
  waterLevelASL: number;
  flightTimeLabel: string;
  mapDataKind: MapDataKind;
  summary: string;
}

export interface RealSectorWindow {
  index: number;
  code: string;
  label: string;
  shiftEastM: number;
  shiftSouthM: number;
}

const REAL_FORMATION_SECTOR_WINDOWS: ReadonlyArray<RealSectorWindow> = [
  { index: 0, code: 'S-01', label: 'Primary Formation Core (0, 0 km)', shiftEastM: 0, shiftSouthM: 0 },
  { index: 1, code: 'S-02', label: '+2.0 km East Along Formation', shiftEastM: 2000, shiftSouthM: 0 },
  { index: 2, code: 'S-03', label: '+2.0 km North Escarpment Strip', shiftEastM: 0, shiftSouthM: -2000 },
  { index: 3, code: 'S-04', label: '-2.0 km West Corridor', shiftEastM: -2000, shiftSouthM: 0 },
  { index: 4, code: 'S-05', label: '+2.0 km South Basin Extension', shiftEastM: 0, shiftSouthM: 2000 },
  { index: 5, code: 'S-06', label: '+2.0 km NE Neighboring Patch', shiftEastM: 2000, shiftSouthM: -2000 },
];

const activeSectorByRegion: Partial<Record<ExpeditionRegionId, number>> = {};
const visitedSectorHistoryByRegion: Partial<Record<ExpeditionRegionId, number[]>> = {};

for (const regId of ERA_WORLD_ORDER) {
  activeSectorByRegion[regId] = 0;
  visitedSectorHistoryByRegion[regId] = [0];
}

export function isRealDemRegion(region: ExpeditionRegionId = activeRegionId): boolean {
  const spec = EXPEDITION_REGIONS[normalizeExpeditionRegionId(region)];
  return spec.mapDataKind === 'real_dem';
}

export function getActiveRealLocationSector(region: ExpeditionRegionId = activeRegionId): RealSectorWindow {
  const norm = normalizeExpeditionRegionId(region);
  const idx = activeSectorByRegion[norm] ?? 0;
  return REAL_FORMATION_SECTOR_WINDOWS[idx] ?? REAL_FORMATION_SECTOR_WINDOWS[0];
}

export function getRealLocationSectorIndex(region: ExpeditionRegionId = activeRegionId): number {
  const norm = normalizeExpeditionRegionId(region);
  return activeSectorByRegion[norm] ?? 0;
}

export function rollNextRealLocationSector(region: ExpeditionRegionId = activeRegionId): RealSectorWindow {
  const norm = normalizeExpeditionRegionId(region);
  const total = REAL_FORMATION_SECTOR_WINDOWS.length;
  const current = activeSectorByRegion[norm] ?? 0;
  let history = visitedSectorHistoryByRegion[norm];
  if (!history) {
    history = [current];
    visitedSectorHistoryByRegion[norm] = history;
  }
  const available: number[] = [];
  for (let i = 0; i < total; i++) {
    if (!history.includes(i)) available.push(i);
  }
  let nextIdx: number;
  if (available.length > 0) {
    nextIdx = available[0];
  } else {
    history.length = 0;
    history.push(current);
    nextIdx = (current + 1) % total;
  }
  activeSectorByRegion[norm] = nextIdx;
  if (!history.includes(nextIdx)) {
    history.push(nextIdx);
  }
  return REAL_FORMATION_SECTOR_WINDOWS[nextIdx] ?? REAL_FORMATION_SECTOR_WINDOWS[0];
}

export function setRealLocationSectorIndex(region: ExpeditionRegionId, idx: number): RealSectorWindow {
  const norm = normalizeExpeditionRegionId(region);
  const total = REAL_FORMATION_SECTOR_WINDOWS.length;
  const clamped = ((Math.floor(idx) % total) + total) % total;
  activeSectorByRegion[norm] = clamped;
  const history = visitedSectorHistoryByRegion[norm] ?? [];
  if (!history.includes(clamped)) {
    history.push(clamped);
    visitedSectorHistoryByRegion[norm] = history;
  }
  return REAL_FORMATION_SECTOR_WINDOWS[clamped] ?? REAL_FORMATION_SECTOR_WINDOWS[0];
}

export const EXPEDITION_REGIONS: Record<ExpeditionRegionId, ExpeditionRegionSpec> = Object.fromEntries(
  ERA_WORLD_ORDER.map((id) => {
    const w = ERA_WORLD_REGISTRY[id];
    const spec: ExpeditionRegionSpec = {
      id: w.id,
      name: w.name,
      shortName: w.shortName,
      eraLabel: w.eraLabel,
      strataLabel: w.strataLabel,
      locationLabel: w.locationLabel,
      originLat: w.originLat,
      originLon: w.originLon,
      originElevationASL: w.originElevationASL,
      waterLevelASL: w.waterLevelASL,
      flightTimeLabel: w.flightTimeLabel,
      mapDataKind: w.mapDataKind,
      summary: w.summary,
    };
    return [id, spec];
  })
) as Record<ExpeditionRegionId, ExpeditionRegionSpec>;

// ============================================================================
// 7 UTAH GEOLOGICAL FORMATIONS ("ERAS TO FIND") — OLDEST (BOTTOM) -> YOUNGEST (TOP)
// Targets spaced >= 820m apart across the full +-2050m world!
// ============================================================================
export const PERMIAN_STRATA_ERAS: PermianEraSpec[] = [
  {
    id: 'honaker_trail',
    order: 0,
    name: 'Honaker Trail Marine Canyon',
    shortName: 'Honaker Trail Gorge',
    ageLabel: '~305 Ma',
    stageLabel: 'Late Pennsylvanian · Kasimovian–Gzhelian',
    tagline: 'Deepest Blue-Grey Crinoid & Coral Limestone Canyon Gorge',
    elevationRangeLabel: '1,531–1,546 m S Gorge',
    minASL: 1528,
    maxASL: 1546,
    hexColor: '#566470',
    accentColor: '#98aab8',
    specimenName: 'Honaker Crinoid Limestone',
    specimenDescription: 'Dense blue-grey fossiliferous limestone packed with Pennsylvanian crinoid columnals, rugose corals, and productid brachiopods.',
    specimenXP: 210,
    targetX: -180,
    targetZ: 1280,
    targetASL: 1542,
    landmarkName: 'Honaker Trail Gorge',
  },
  {
    id: 'halgaito',
    order: 1,
    name: 'Halgaito Shale Riverbeds',
    shortName: 'Halgaito Riverbeds',
    ageLabel: '~295 Ma',
    stageLabel: 'Earliest Permian · Asselian–Sakmarian',
    tagline: 'Maroon Shale Channels & Calamites Mudflats',
    elevationRangeLabel: '1,540–1,554 m ASL',
    minASL: 1534,
    maxASL: 1554,
    hexColor: '#7a2921',
    accentColor: '#d96b43',
    specimenName: 'Halgaito Shark Spine',
    specimenDescription: 'Calcified cephalic dorsal spine of Orthacanthus preserved in dark maroon floodplain siltstone.',
    specimenXP: 150,
    targetX: -740,
    targetZ: 420,
    targetASL: 1546,
    landmarkName: 'Halgaito Bonebed',
  },
  {
    id: 'cedar_mesa',
    order: 2,
    name: 'Cedar Mesa Spire Fields',
    shortName: 'Cedar Mesa Dunes',
    ageLabel: '~280 Ma',
    stageLabel: 'Early Permian · Artinskian Dunes',
    tagline: 'Cross-Bedded Salmon Spires, Fins & Natural Arches',
    elevationRangeLabel: '1,554–1,595 m ASL',
    minASL: 1554,
    maxASL: 1595,
    hexColor: '#dca977',
    accentColor: '#f1c794',
    specimenName: 'Cedar Mesa Track Slab',
    specimenDescription: 'Cross-bedded eolian sandstone slab bearing raised five-toed tetrapod trackway casts.',
    specimenXP: 175,
    targetX: 880,
    targetZ: 520,
    targetASL: 1584,
    landmarkName: 'Cedar Mesa Arch',
  },
  {
    id: 'organ_rock',
    order: 3,
    name: 'Organ Rock Crimson Cliffs',
    shortName: 'Organ Rock Cliffs',
    ageLabel: '~274 Ma',
    stageLabel: 'Late Early Permian · Kungurian',
    tagline: 'Vermilion Siltstone Benches & Synapsid Dens',
    elevationRangeLabel: '1,595–1,648 m ASL',
    minASL: 1595,
    maxASL: 1648,
    hexColor: '#c94426',
    accentColor: '#f06b42',
    specimenName: 'Organ Rock Sail Fragment',
    specimenDescription: 'Articulated neural spine segment from a crimson Organ Rock siltstone Dimetrodon bonebed.',
    specimenXP: 200,
    targetX: -1160,
    targetZ: -380,
    targetASL: 1622,
    landmarkName: 'Organ Rock Cliffs',
  },
  {
    id: 'kaibab_white_rim',
    order: 4,
    name: 'Kaibab / White Rim Sea Shelf',
    shortName: 'White Rim Sea Shelf',
    ageLabel: '~270 Ma',
    stageLabel: 'Middle Permian · Roadian Shallow Sea',
    tagline: 'Bleached Limestone Caprock & Marine Fossil Beds',
    elevationRangeLabel: '1,648–1,702 m ASL',
    minASL: 1648,
    maxASL: 1702,
    hexColor: '#ebe5d5',
    accentColor: '#a8d5cf',
    specimenName: 'Kaibab Sea Shell Matrix',
    specimenDescription: 'Chalk-white dolomitic limestone matrix packed with spiriferid brachiopods, crinoid ossicles, and coiled nautiloids.',
    specimenXP: 225,
    targetX: 360,
    targetZ: -1360,
    targetASL: 1668,
    landmarkName: 'White Rim Sea Shelf',
  },
  {
    id: 'pangaean_bayou',
    order: 5,
    name: 'Pangaean Siltstone Bayou & Ash-Spring Tarns',
    shortName: 'Pangaean Bayou',
    ageLabel: '~260 Ma',
    stageLabel: 'Late Permian Wetlands · ~265–254 Ma',
    tagline: 'Dark Olive-Charcoal Siltstone Mudflats, Terraced Turquoise Tarns & Glossopteris Groves',
    discoveryBannerLabel: 'NEW BIOME DISCOVERED: Pangaean Bayou · ~260 Ma — Late Permian Wetlands',
    elevationRangeLabel: '1,628–1,646 m N-NW Basin',
    minASL: 1626,
    maxASL: 1648,
    hexColor: '#354534',
    accentColor: '#48c4a6',
    specimenName: 'Rio-Rasto Siltstone Jaw Matrix',
    specimenDescription: 'Dark olive-charcoal Late Permian bayou siltstone preserving slender gharial-like Bageherpeton jaw rami and glossy Glossopteris tongue-fern impressions.',
    specimenXP: 255,
    targetX: -420,
    targetZ: -820,
    targetASL: 1633,
    landmarkName: 'Pangaean Bayou Tarns',
  },
  {
    id: 'end_permian_252',
    order: 6,
    name: '252 Ma End-Permian Boundary Ridge',
    shortName: '252 Ma Extinction Ridge',
    ageLabel: '~252 Ma',
    stageLabel: 'Permian–Triassic Contact · Great Dying',
    tagline: 'Dark Ash-Grey Pyrite Cliffs Along Boundary Escarpment',
    elevationRangeLabel: '1,702–1,742 m ASL NW',
    minASL: 1702,
    maxASL: 1742,
    hexColor: '#484b54',
    accentColor: '#d9b44a',
    specimenName: '252 Ma Extinction Pyrite Core',
    specimenDescription: 'Dark anoxic boundary mudstone flecked with brassy pyrite crystals marking the 252 Ma Great Dying cliff contact.',
    specimenXP: 275,
    targetX: -920,
    targetZ: -1280,
    targetASL: 1718,
    landmarkName: '252 Ma Boundary Ridge',
  },
  {
    id: 'moenkopi_triassic',
    order: 7,
    name: 'Moenkopi Triassic Ripple Flats',
    shortName: 'Moenkopi Ripple Flats',
    ageLabel: '~245 Ma',
    stageLabel: 'Early–Middle Triassic · Tidal Recovery',
    tagline: 'Crimson Tidal Ripple-Rock Sandstone & Early Archosaur Tracks',
    elevationRangeLabel: '1,742–1,778 m Far NW Bench',
    minASL: 1742,
    maxASL: 1785,
    hexColor: '#b34230',
    accentColor: '#e88766',
    specimenName: 'Moenkopi Ripple-Rock Slab',
    specimenDescription: 'Crimson tidal-flat sandstone slab preserving symmetric wave ripples and slender Triassic archosaur track casts.',
    specimenXP: 295,
    targetX: -1680,
    targetZ: -1620,
    targetASL: 1756,
    landmarkName: 'Moenkopi Ripple Flats',
  },
];

export const PERMIAN_STRATA_BY_ID: Record<PermianStrataEraId, PermianEraSpec> = {
  honaker_trail: PERMIAN_STRATA_ERAS[0],
  halgaito: PERMIAN_STRATA_ERAS[1],
  cedar_mesa: PERMIAN_STRATA_ERAS[2],
  organ_rock: PERMIAN_STRATA_ERAS[3],
  kaibab_white_rim: PERMIAN_STRATA_ERAS[4],
  pangaean_bayou: PERMIAN_STRATA_ERAS[5],
  end_permian_252: PERMIAN_STRATA_ERAS[6],
  moenkopi_triassic: PERMIAN_STRATA_ERAS[7],
};

export const PANGAEAN_BAYOU_CENTER = { x: -420, z: -820 } as const;

/**
 * Deterministic organic mask (0..1) for the Pangaean Siltstone Bayou & Ash-Spring Tarns basin (~265-254 Ma)
 * nestled in the open north-northwest corridor bridging Organ Rock Cliffs, Kaibab White Rim, and the 252 Ma Ridge.
 */
export function evaluatePangaeanBayouMask(x: number, z: number): number {
  const dx = x - PANGAEAN_BAYOU_CENTER.x;
  const dz = z - PANGAEAN_BAYOU_CENTER.z;
  if (Math.abs(dx) > 330 || Math.abs(dz) > 330) return 0;
  // Slight NW-SE elongation aligned with the 3 terraced ash-spring tarns
  const c = 0.788; // cos(-38deg)
  const s = -0.616; // sin(-38deg)
  const lx = (dx * c + dz * s) / 235.0;
  const lz = (-dx * s + dz * c) / 185.0;
  const warp = Math.sin(x * 0.013 + z * 0.009) * 0.11 + Math.cos(x * 0.008 - z * 0.015) * 0.09;
  const normR = Math.hypot(lx, lz) + warp;
  return 1.0 - smoothstep(0.68, 1.18, normR);
}

/**
 * Deterministic classification of any Cutler world coordinate (x, z, elevationASL)
 * into one of the 8 Utah Permian–Triassic rock formations & wetland basins.
 */
export function classifyCutlerStrataEra(
  x: number,
  z: number,
  elevationASL: number
): PermianStrataEraId {
  // 1. Far NW Moenkopi Triassic Ripple Flats (~245 Ma) above 252 Ma Boundary Ridge
  if (x < -1220 && z < -1180 && elevationASL >= 1742.0) {
    return 'moenkopi_triassic';
  }
  // 2. NW 252 Ma End-Permian Boundary Ridge (Temple Mountain contact)
  if (x < -520 && z < -720 && elevationASL >= 1702.0) {
    return 'end_permian_252';
  }
  // 3. Pangaean Siltstone Bayou & Ash-Spring Tarns (~265-254 Ma) bridging Organ Rock/White Rim & 252 Ma Ridge
  if (evaluatePangaeanBayouMask(x, z) > 0.34 && elevationASL < 1664.0) {
    return 'pangaean_bayou';
  }
  // 4. Kaibab / White Rim Sea Shelf
  if (elevationASL >= 1648.0) {
    return 'kaibab_white_rim';
  }
  // 5. Organ Rock Crimson Cliffs
  if (elevationASL >= 1595.0) {
    return 'organ_rock';
  }
  // 6. Cedar Mesa Spire Fields
  if (elevationASL >= 1554.0) {
    return 'cedar_mesa';
  }
  // 7. Deepest South-Central Honaker Trail Marine Canyon Gorge (~305 Ma)
  if (
    elevationASL < 1536.0 ||
    (z > 980.0 && x > -560.0 && x < 260.0 && elevationASL < 1546.5)
  ) {
    return 'honaker_trail';
  }
  // 8. Halgaito Shale Riverbeds
  return 'halgaito';
}

/**
 * Computes a concise compass + elevation directional hint toward the lowest-order
 * undiscovered Utah formation so explorers always know where to drive or hike next.
 */
export function getNextUndiscoveredEraBearing(
  playerX: number,
  playerZ: number,
  playerASL: number,
  discoveredIds: Set<PermianStrataEraId> | string[]
): {
  targetEra: PermianEraSpec;
  distanceMeters: number;
  cardinal: string;
  hintText: string;
} | null {
  const discovered = discoveredIds instanceof Set ? discoveredIds : new Set(discoveredIds);
  const nextEra = PERMIAN_STRATA_ERAS.find((e) => !discovered.has(e.id));
  if (!nextEra) return null;

  const dx = nextEra.targetX - playerX;
  const dz = nextEra.targetZ - playerZ;
  const dist = Math.round(Math.hypot(dx, dz));

  const angleRad = Math.atan2(dx, -dz);
  let deg = (angleRad * 180) / Math.PI;
  if (deg < 0) deg += 360;
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW', 'N'];
  const cardinal = dirs[Math.round(deg / 45) % 8];

  const distLabel = dist >= 1000 ? `${(dist / 1000).toFixed(1)} km` : `${dist} m`;
  const elevDelta = nextEra.targetASL - playerASL;
  const verb =
    elevDelta > 28
      ? 'Ascend'
      : elevDelta < -18
      ? 'Descend into gorge'
      : 'Head';

  const hintText = `${verb} ${cardinal} (${distLabel}) for ${nextEra.ageLabel} ${nextEra.shortName}`;
  return {
    targetEra: nextEra,
    distanceMeters: dist,
    cardinal,
    hintText,
  };
}

const EARTH_RADIUS = 6378137.0;
const COS_CUTLER_LAT = Math.cos((CUTLER_ORIGIN_LAT * Math.PI) / 180);

function makeCutlerLocality(spec: {
  id: string;
  name: string;
  worldX: number;
  worldZ: number;
  elevationASL: number;
  category: RealLocality['category'];
  description: string;
  historicalSignificance: string;
  permianEraId?: PermianStrataEraId;
}): RealLocality {
  const dLat = (-spec.worldZ / EARTH_RADIUS) * (180 / Math.PI);
  const dLon = (spec.worldX / (EARTH_RADIUS * COS_CUTLER_LAT)) * (180 / Math.PI);
  return {
    ...spec,
    lat: CUTLER_ORIGIN_LAT + dLat,
    lon: CUTLER_ORIGIN_LON + dLon,
  };
}

/**
 * Widely spaced geological landmarks across the full 4.1 km x 4.1 km Utah expedition map [M]
 */
export const CUTLER_LOCALITIES: RealLocality[] = [
  makeCutlerLocality({
    id: 'cutler_basecamp',
    name: 'Expedition Basecamp',
    worldX: 0,
    worldZ: 0,
    elevationASL: 1559,
    category: 'crash_site',
    permianEraId: 'cedar_mesa',
    description: 'Flat cross-bedded sandstone terrace & dirt airstrip with Dirtbike and 4x4 Rover ready for the Utah transect.',
    historicalSignificance: 'Primary field camp linking Cretaceous Lost Basin flights with the 305–245 Ma Utah Permian–Triassic stratigraphy trail.',
  }),
  makeCutlerLocality({
    id: 'honaker_trail_gorge',
    name: 'Honaker Trail Marine Canyon (~305 Ma)',
    worldX: -180,
    worldZ: 1280,
    elevationASL: 1542,
    category: 'geological',
    permianEraId: 'honaker_trail',
    description: 'Deepest southern gorge carved into ancient blue-grey Pennsylvanian crinoid & coral limestone beds below Halgaito shale.',
    historicalSignificance: 'Oldest exposed formation in the canyon (~305 Ma) preserving marine crinoid stems, bryozoans, and rugose corals.',
  }),
  makeCutlerLocality({
    id: 'red_bed_bonebed',
    name: 'Halgaito Red-Bed Bonebed (~295 Ma)',
    worldX: -740,
    worldZ: 420,
    elevationASL: 1546,
    category: 'paleo_site',
    permianEraId: 'halgaito',
    description: 'Dark maroon Halgaito Shale quarry & Lime Creek mudflats preserving xenacanth shark spines, bolosaurid micro-reptiles, and Eryops.',
    historicalSignificance: 'Earliest Permian (298–290 Ma) fluvial bonebed horizon at the base of the Cutler Group.',
  }),
  makeCutlerLocality({
    id: 'calamites_oasis',
    name: 'Calamites Oasis',
    worldX: 215,
    worldZ: 150,
    elevationASL: 1543,
    category: 'swamp',
    permianEraId: 'halgaito',
    description: 'Spring-fed Halgaito lagoon ringed by ribbed Calamites horsetails, Diplocaulus mudbars, and basking synapsids.',
    historicalSignificance: 'Perennial Permian desert oasis sustaining lush Paleozoic wetland flora.',
  }),
  makeCutlerLocality({
    id: 'goosenecks_channel',
    name: 'Goosenecks Channel',
    worldX: -180,
    worldZ: 620,
    elevationASL: 1540,
    category: 'river',
    permianEraId: 'halgaito',
    description: 'Deeply incised meandering Cutler gorge curving south toward the San Juan Goosenecks & Honaker Trail Canyon.',
    historicalSignificance: 'Deep freshwater corridor patrolled by Orthacanthus freshwater sharks.',
  }),
  makeCutlerLocality({
    id: 'cedar_mesa_arch',
    name: 'Cedar Mesa Spire Arch (~280 Ma)',
    worldX: 880,
    worldZ: 520,
    elevationASL: 1584,
    category: 'geological',
    permianEraId: 'cedar_mesa',
    description: 'Towering pale-buff and salmon cross-bedded sandstone spires, sandstone fins, and natural arches with fossil trackways.',
    historicalSignificance: '286–275 Ma coastal erg dune complex preserved between Halgaito mudflats and Organ Rock red-beds.',
  }),
  makeCutlerLocality({
    id: 'castle_butte_monolith',
    name: 'Castle Butte Monolith',
    worldX: 740,
    worldZ: -560,
    elevationASL: 1737,
    category: 'geological',
    permianEraId: 'organ_rock',
    description: 'Towering 1,737m ASL Valley of the Gods monolith rising nearly 200m sheer above the northeastern basin floor.',
    historicalSignificance: 'Iconic desert sentinel exposing uninterrupted Cedar Mesa and Organ Rock cross-strata.',
  }),
  makeCutlerLocality({
    id: 'organ_rock_cliffs',
    name: 'Organ Rock Crimson Cliffs (~274 Ma)',
    worldX: -1160,
    worldZ: -380,
    elevationASL: 1622,
    category: 'paleo_site',
    permianEraId: 'organ_rock',
    description: 'Bright vermilion siltstone ledges & shaded Psaronius fern alcoves dotted with Dimetrodon dens and Diadectes tracks.',
    historicalSignificance: '275–272 Ma Kungurian flood-basin bench ascending cleanly toward the White Rim.',
  }),
  makeCutlerLocality({
    id: 'white_rim_sea_shelf',
    name: 'White Rim Sea Shelf (~270 Ma)',
    worldX: 360,
    worldZ: -1360,
    elevationASL: 1668,
    category: 'paleo_site',
    permianEraId: 'kaibab_white_rim',
    description: 'Bleached white limestone caprock overlooking the northern canyons, encrusted with crinoids, ammonoids, and brachiopods.',
    historicalSignificance: '272–268 Ma Middle Permian marine transgression shelf of the Kaibab & White Rim seaway.',
  }),
  makeCutlerLocality({
    id: 'pangaean_bayou_tarns',
    name: 'Pangaean Siltstone Bayou (~260 Ma)',
    worldX: -420,
    worldZ: -820,
    elevationASL: 1633,
    category: 'swamp',
    permianEraId: 'pangaean_bayou',
    description: 'Dark olive-charcoal Late Permian siltstone wetland & terraced turquoise ash-spring tarns shaded by Glossopteris tongue-ferns and giant Calamites.',
    historicalSignificance: 'Guadalupian–Lopingian (~265–254 Ma) Pangaean wetland refugium inhabited by gharial-snouted Bageherpeton and gilled Branchiosaurus schools.',
  }),
  makeCutlerLocality({
    id: 'end_permian_ridge',
    name: '252 Ma Extinction Ridge',
    worldX: -920,
    worldZ: -1280,
    elevationASL: 1718,
    category: 'geological',
    permianEraId: 'end_permian_252',
    description: 'Stepped dark ash-grey & pyrite-flecked cliff break marking the Permian–Triassic extinction horizon.',
    historicalSignificance: 'Temple-Mountain-style boundary escarpment marking the 252 Ma Great Dying.',
  }),
  makeCutlerLocality({
    id: 'moenkopi_ripple_flats',
    name: 'Moenkopi Ripple Flats (~245 Ma)',
    worldX: -1680,
    worldZ: -1620,
    elevationASL: 1756,
    category: 'geological',
    permianEraId: 'moenkopi_triassic',
    description: 'High far-northwest bench above the 252 Ma cliff break showcasing crimson tidal ripple-rock and slender Triassic archosaur trackways.',
    historicalSignificance: 'Early–Middle Triassic Moenkopi tidal-flat recovery horizon above the end-Permian boundary.',
  }),
];

// ============================================================================
// DETERMINISTIC NON-PERIODIC SIMPLEX NOISE FOR CUTLER MONOLITHS & MESAS
// ============================================================================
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
  let s = 29927201;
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
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let px = x;
  let py = y;
  for (let o = 0; o < octaves; o++) {
    sum += amp * simplex2D(px, py);
    norm += amp;
    const nx = (0.8 * px - 0.6 * py) * 2.05 + 13.7;
    const ny = (0.6 * px + 0.8 * py) * 2.05 - 9.4;
    px = nx;
    py = ny;
    amp *= 0.5;
  }
  return norm > 0 ? sum / norm : 0;
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3.0 - 2.0 * t);
}

function distToSegment(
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
  return {
    dist: Math.hypot(px - (ax + dx * t), pz - (az + dz * t)),
    t,
  };
}

export interface CutlerMesaSpec {
  x: number;
  z: number;
  rx: number;
  rz: number;
  angle: number;
  topASL: number;
  talusSpread: number;
}

/**
 * Expanded Valley of the Gods monoliths, Cedar Mesa spires, Organ Rock amphitheaters,
 * White Rim sea cliffs, and outer escarpments filling the entire +-2050m world.
 */
const CUTLER_MESAS: CutlerMesaSpec[] = [
  // Castle Butte Monolith (1737m ASL) northeast of Expedition Basecamp
  { x: 740, z: -560, rx: 64, rz: 48, angle: 0.42, topASL: 1737.0, talusSpread: 110 },
  // Cedar Mesa Spire Amphitheater (Southeast dune spires & benches around Cedar Mesa Arch)
  { x: 1020, z: 540, rx: 92, rz: 58, angle: -0.32, topASL: 1628.0, talusSpread: 108 },
  { x: 1180, z: 240, rx: 82, rz: 52, angle: 0.65, topASL: 1642.0, talusSpread: 102 },
  // Western Sentinel Spire behind Halgaito Bonebed
  { x: -1180, z: 480, rx: 110, rz: 74, angle: -0.35, topASL: 1678.0, talusSpread: 128 },
  // Northern White Rim Escarpment Wing
  { x: 360, z: -1460, rx: 320, rz: 160, angle: 0.14, topASL: 1682.0, talusSpread: 205 },
  // Far Northeast Wing Mesa
  { x: 1360, z: -1160, rx: 280, rz: 185, angle: -0.22, topASL: 1692.0, talusSpread: 190 },
  // Southern Goosenecks Rim Plateaus framing Honaker Trail Canyon
  { x: -780, z: 1060, rx: 240, rz: 175, angle: -0.46, topASL: 1665.0, talusSpread: 170 },
  { x: 640, z: 1180, rx: 260, rz: 175, angle: 0.35, topASL: 1672.0, talusSpread: 175 },
  // Far Southwest & Southeast Canyon Monoliths
  { x: -1540, z: 1280, rx: 260, rz: 180, angle: 0.28, topASL: 1694.0, talusSpread: 180 },
  { x: 1580, z: -180, rx: 240, rz: 170, angle: -0.45, topASL: 1686.0, talusSpread: 170 },
];

export interface CutlerWaySpec {
  x: number;
  z: number;
  halfWidth: number;
  depth: number;
  speedMult: number;
  isFord?: boolean;
}

/**
 * Wide, natural S-curving Cutler Red-Bed River entering from the West canyon,
 * sweeping past Basecamp & Calamites Oasis down through the incised Goosenecks &
 * Honaker Trail Marine Canyon (+-2050m map).
 */
export const CUTLER_MAIN_RIVER_WAYPOINTS: CutlerWaySpec[] = [
  { x: -2150, z: 260, halfWidth: 28, depth: 3.7, speedMult: 1.0 },
  { x: -1580, z: -85, halfWidth: 26, depth: 3.8, speedMult: 1.04 },
  { x: -1020, z: 110, halfWidth: 24, depth: 3.9, speedMult: 1.08 },
  { x: -580, z: -230, halfWidth: 23, depth: 3.8, speedMult: 1.06 },
  { x: -240, z: -245, halfWidth: 22, depth: 3.6, speedMult: 1.04 },
  { x: 70, z: -155, halfWidth: 24, depth: 3.4, speedMult: 1.08 },
  { x: 145, z: -25, halfWidth: 28, depth: 0.66, speedMult: 0.90, isFord: true }, // Sandstone ford east of Basecamp
  { x: 185, z: 125, halfWidth: 25, depth: 3.9, speedMult: 0.96 }, // Beside Calamites Oasis
  { x: 65, z: 285, halfWidth: 24, depth: 4.1, speedMult: 1.05 },
  { x: -220, z: 460, halfWidth: 25, depth: 4.3, speedMult: 1.08 }, // Goosenecks west meander (Lime Creek confluence)
  { x: -180, z: 620, halfWidth: 27, depth: 4.6, speedMult: 1.05 }, // Goosenecks Channel overlook
  { x: 120, z: 810, halfWidth: 26, depth: 4.5, speedMult: 1.12 },  // Sweeping east gooseneck loop
  { x: -210, z: 1030, halfWidth: 28, depth: 4.6, speedMult: 1.05 },
  { x: -180, z: 1280, halfWidth: 30, depth: 5.2, speedMult: 1.02 }, // Deep Honaker Trail Marine Canyon
  { x: 240, z: 1580, halfWidth: 34, depth: 4.9, speedMult: 0.98 },
  { x: 840, z: 2150, halfWidth: 39, depth: 5.0, speedMult: 0.94 },
];

/**
 * Tributary Wash 1 — Lime Creek Wash: curving salt-crusted desert wash winding past the
 * Halgaito Red-Bed Bonebed (-740, 420) into Cutler River.
 */
export const LIME_CREEK_WASH_WAYPOINTS: CutlerWaySpec[] = [
  { x: -1240, z: 180, halfWidth: 11, depth: 0.25, speedMult: 1.18 },
  { x: -960, z: 330, halfWidth: 12, depth: 0.28, speedMult: 1.22 },
  { x: -740, z: 420, halfWidth: 13, depth: 0.30, speedMult: 1.20 }, // Passes Halgaito Bonebed
  { x: -490, z: 360, halfWidth: 14, depth: 0.34, speedMult: 1.15 },
  { x: -220, z: 460, halfWidth: 17, depth: 1.9, speedMult: 1.05 },  // Confluence with Cutler River
];

/**
 * Tributary Wash 2 — Honaker Limestone Creek Wash: second curving canyon tributary feeding
 * down into the deep Honaker Trail Marine Canyon (-180, 1280).
 */
export const HONAKER_TRIB_WASH_WAYPOINTS: CutlerWaySpec[] = [
  { x: 680, z: 960, halfWidth: 10, depth: 0.25, speedMult: 1.14 },
  { x: 420, z: 1150, halfWidth: 11.5, depth: 0.28, speedMult: 1.18 },
  { x: 140, z: 1220, halfWidth: 13, depth: 0.36, speedMult: 1.16 },
  { x: -180, z: 1280, halfWidth: 16, depth: 2.0, speedMult: 1.06 }, // Joins Honaker Trail Gorge
];

/**
 * Calamites Oasis Spring Lagoon (calm fertile horsetail cove east of river)
 */
export const CALAMITES_OASIS_WAYPOINTS: CutlerWaySpec[] = [
  { x: 182, z: 112, halfWidth: 12, depth: 2.0, speedMult: 0.22 },
  { x: 218, z: 138, halfWidth: 18, depth: 2.5, speedMult: 0.14 },
  { x: 230, z: 175, halfWidth: 17, depth: 2.3, speedMult: 0.12 },
  { x: 196, z: 192, halfWidth: 13, depth: 1.9, speedMult: 0.18 },
  { x: 166, z: 162, halfWidth: 11, depth: 1.7, speedMult: 0.22 },
];

function evaluateMesaElevation(x: number, z: number, baseFloorASL: number): number {
  let maxMesaASL = baseFloorASL;
  for (let i = 0; i < CUTLER_MESAS.length; i++) {
    const m = CUTLER_MESAS[i];
    const dx = x - m.x;
    const dz = z - m.z;
    const c = Math.cos(m.angle);
    const s = Math.sin(m.angle);
    const lx = (dx * c + dz * s) / m.rx;
    const lz = (-dx * s + dz * c) / m.rz;
    const warp = fbm2D(x * 0.011 + i * 7.3, z * 0.011 - i * 4.1, 3) * 0.25;
    const radial = Math.hypot(lx, lz) + warp;

    const maxNorm = 1.0 + m.talusSpread / Math.min(m.rx, m.rz);
    if (radial > maxNorm) continue;

    const capT = 1.0 - smoothstep(0.76, 1.18, radial);
    const benchT = 1.0 - smoothstep(1.08, 1.55, radial);
    const skirtT = 1.0 - smoothstep(1.32, maxNorm, radial);

    const relief = m.topASL - baseFloorASL;
    const sculpted =
      baseFloorASL +
      skirtT * relief * 0.24 +
      benchT * relief * 0.28 +
      capT * relief * 0.48 +
      fbm2D(x * 0.032, z * 0.032, 2) * 1.4 * capT;

    if (sculpted > maxMesaASL) {
      maxMesaASL = sculpted;
    }
  }
  return maxMesaASL;
}

function getWashFactorForPoints(x: number, z: number, pts: CutlerWaySpec[]): number {
  let minDist = 9999;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const lenSq = dx * dx + dz * dz;
    const t = lenSq > 0 ? Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / lenSq)) : 0;
    const px = a.x + dx * t;
    const pz = a.z + dz * t;
    const hw = a.halfWidth + (b.halfWidth - a.halfWidth) * t;
    const d = Math.hypot(x - px, z - pz) - hw;
    if (d < minDist) minDist = d;
  }
  return 1.0 - smoothstep(0.0, 9.5, Math.max(0, minDist));
}

/**
 * Evaluates Lime Creek & Honaker Creek dry wash distances so Terrain & Shader paint salt-crusted wash beds
 */
export function getLimeCreekWashFactor(x: number, z: number): number {
  return Math.max(
    getWashFactorForPoints(x, z, LIME_CREEK_WASH_WAYPOINTS),
    getWashFactorForPoints(x, z, HONAKER_TRIB_WASH_WAYPOINTS)
  );
}

/**
 * Computes Open-World Utah elevation in meters ASL across all 7 rock formations,
 * filling 100% of +-2050m bounds with continuous terrain + drivable canyon ramps.
 */
export function computeCutlerElevationASL(
  x: number,
  z: number,
  riverCarveMeters: number,
  riverDistEdge: number,
  terrariumASL: number | null,
  terrariumFloorASL: number | null = null,
  chinleTerrariumASL: number | null = null
): number {
  const waterASL = CUTLER_BASE_WATER_ASL; // 1540.0m ASL
  const valleyCorridor = smoothstep(42.0, 195.0, riverDistEdge);

  // 1. Primary Valley of the Gods pediment floor: real Terrarium DEM when available, seeded noise only on offline fallback
  let baseFloorASL: number;
  if (terrariumASL !== null && Number.isFinite(terrariumASL)) {
    const floorRef =
      terrariumFloorASL !== null && Number.isFinite(terrariumFloorASL)
        ? terrariumFloorASL
        : 1475.0;
    const realRelief = Math.max(0.0, Math.min(285.0, terrariumASL - floorRef));
    const microTexture = fbm2D(x * 0.018, z * 0.018, 2) * 0.45;
    baseFloorASL = waterASL + 2.6 + realRelief * (0.16 + 0.84 * valleyCorridor) + microTexture;

    // Far NW Chinle Painted Desert / Triassic corner blends real Painted Desert DEM relief when streamed
    if (x < -1050.0 && z < -1050.0 && chinleTerrariumASL !== null && Number.isFinite(chinleTerrariumASL)) {
      const chinleWeight = smoothstep(-1050.0, -1480.0, x) * smoothstep(-1050.0, -1480.0, z);
      const chinleRelief = Math.max(0.0, Math.min(180.0, chinleTerrariumASL - 1645.0));
      const chinleFloor = 1720.0 + chinleRelief * 0.72 + microTexture;
      baseFloorASL = baseFloorASL * (1.0 - chinleWeight * 0.55) + chinleFloor * (chinleWeight * 0.55);
    }
  } else {
    // Offline/loading seeded noise fallback ONLY when Terrarium tile fetch is unavailable
    const broadRolling = fbm2D(x * 0.00045 + 2.7, z * 0.00045 - 5.1, 3) * 8.4;
    const rockBenchStep = Math.sin(fbm2D(x * 0.0019, z * 0.0019, 2) * 3.1) * 1.8;
    baseFloorASL = waterASL + 2.5 + valleyCorridor * (15.5 + broadRolling + rockBenchStep);

    const cedarDist = Math.hypot((x - 880) * 0.82, (z - 520) * 0.95) + fbm2D(x * 0.006, z * 0.006, 2) * 48.0;
    if (cedarDist < 420.0) {
      const cedarT = 1.0 - smoothstep(130.0, 420.0, cedarDist);
      const duneHeight = 1584.0 + fbm2D(x * 0.009, z * 0.009, 2) * 6.5;
      baseFloorASL = baseFloorASL * (1.0 - cedarT * 0.82) + duneHeight * (cedarT * 0.82);
    }
  }

  // Deepest Honaker Trail Marine Canyon Gorge (~305 Ma) incised in South-Central valley (-180, 1280)
  if (z > 920.0 && x > -640.0 && x < 340.0) {
    const dHonaker = Math.hypot((x + 180) * 0.85, (z - 1280) * 0.88) + fbm2D(x * 0.008, z * 0.008, 2) * 42.0;
    const honakerT = 1.0 - smoothstep(140.0, 380.0, dHonaker);
    if (honakerT > 0.001) {
      const benchTarget = waterASL + 1.85 + Math.sin(x * 0.024 + z * 0.018) * 1.1;
      if (benchTarget < baseFloorASL) {
        baseFloorASL = baseFloorASL * (1.0 - honakerT * 0.85) + benchTarget * (honakerT * 0.85);
      }
    }
  }

  // Subtle flat sandstone basking ledges at gentle heights
  const slabNoise = fbm2D(x * 0.021 - 4.2, z * 0.021 + 8.1, 2);
  if (slabNoise > 0.28) {
    baseFloorASL += smoothstep(0.28, 0.55, slabNoise) * 1.15;
  }

  // Outer canyon walls & rising strata escarpments: added subtly on offline fallback, light containment on real DEM
  const rimDist = Math.hypot(x * 0.80, z * 0.85) + fbm2D(x * 0.0007, z * 0.0007, 3) * 190.0;
  const rimWall = smoothstep(1180.0, 1950.0, rimDist);
  let elevASL =
    terrariumASL !== null && Number.isFinite(terrariumASL)
      ? baseFloorASL + rimWall * 28.0
      : baseFloorASL + rimWall * 114.0;

  // 2. Organ Rock Crimson Bench (~1618-1632m ASL) centered West/NW around (-1160, -380)
  const organWarp = fbm2D(x * 0.007 + 4.1, z * 0.007 - 2.3, 3) * 62.0;
  const organRad = Math.hypot((x + 1160) * 0.82, (z + 380) * 0.90) + organWarp;
  if (organRad < 390.0) {
    const organPlateau = 1.0 - smoothstep(140.0, 390.0, organRad);
    const organTarget = 1622.0 + fbm2D(x * 0.014, z * 0.014, 2) * 4.5;
    elevASL = Math.max(elevASL, elevASL * (1.0 - organPlateau) + organTarget * organPlateau);
  }

  // 3. Kaibab / White Rim Sea Shelf (~1664-1682m ASL) across Northern bench around (360, -1360)
  const rimWarp = fbm2D(x * 0.006 - 7.3, z * 0.006 + 5.9, 3) * 68.0;
  const whiteRimRad = Math.hypot((x - 360) * 0.72, (z + 1360) * 0.84) + rimWarp;
  if (whiteRimRad < 480.0) {
    const shelfT = 1.0 - smoothstep(190.0, 480.0, whiteRimRad);
    const shelfTarget = 1669.0 + fbm2D(x * 0.011, z * 0.011, 2) * 5.2;
    elevASL = Math.max(elevASL, elevASL * (1.0 - shelfT) + shelfTarget * shelfT);
  }

  // 4. Stepped NW 252 Ma Extinction Escarpment + 245 Ma Moenkopi Triassic Bench (NO circular fried-egg cones!)
  if (x < -460.0 && z < -620.0) {
    const scarpAxis = -(x * 0.62 + z * 0.78) - 1480.0;
    const scarpFingers =
      fbm2D(x * 0.0045 + 9.2, z * 0.0045 - 6.4, 3) * 145.0 +
      Math.sin(x * 0.007 - z * 0.005) * 65.0;
    const scarpSigned = scarpAxis + scarpFingers;
    if (scarpSigned > 0.0) {
      const step252 = smoothstep(0.0, 120.0, scarpSigned);
      const stepMoenkopi = smoothstep(460.0, 620.0, scarpSigned);
      const benchDetail = fbm2D(x * 0.015, z * 0.015, 2) * 3.0;
      const scarpTarget = 1694.0 + step252 * 26.0 + stepMoenkopi * 36.0 + benchDetail;
      const blend = smoothstep(0.0, 110.0, scarpSigned);
      elevASL = Math.max(elevASL, elevASL * (1.0 - blend) + scarpTarget * blend);
    }
  }

  // 5. Sculpt Castle Butte (1737m ASL) and Valley of the Gods monoliths & mesas
  elevASL = Math.max(elevASL, evaluateMesaElevation(x, z, baseFloorASL));

  // 6. Carve smooth, continuous, drivable canyon ascent trails across all 7 eras!
  const applyTrailRamp = (
    ax: number,
    az: number,
    bx: number,
    bz: number,
    aslA: number,
    aslB: number,
    halfWidth: number
  ) => {
    const seg = distToSegment(x, z, ax, az, bx, bz);
    if (seg.dist < halfWidth) {
      const w = 1.0 - smoothstep(halfWidth * 0.38, halfWidth, seg.dist);
      const target = aslA + (aslB - aslA) * seg.t;
      elevASL = elevASL * (1.0 - w) + target * w;
    }
  };
  // Basecamp (0,0, 1559m) -> Halgaito Bonebed (-740, 420, 1546m) -> Honaker Trail Gorge (-180, 1280, 1542m)
  applyTrailRamp(-60, 20, -420, 240, 1557.0, 1550.0, 56.0);
  applyTrailRamp(-420, 240, -740, 420, 1550.0, 1546.0, 58.0);
  applyTrailRamp(-740, 420, -480, 880, 1546.0, 1545.0, 56.0);
  applyTrailRamp(-480, 880, -180, 1280, 1545.0, 1542.0, 60.0);

  // Basecamp -> Cedar Mesa Arch (880, 520, 1584m)
  applyTrailRamp(45, 35, 480, 290, 1560.0, 1574.0, 56.0);
  applyTrailRamp(480, 290, 880, 520, 1574.0, 1584.0, 58.0);

  // Halgaito/Basecamp -> Organ Rock (-1160,-380, 1622m) -> 252 Ma (-920,-1280, 1718m) -> Moenkopi (-1680,-1620, 1756m)
  applyTrailRamp(-60, -55, -620, -220, 1559.0, 1592.0, 58.0);
  applyTrailRamp(-620, -220, -1160, -380, 1592.0, 1622.0, 62.0);
  applyTrailRamp(-1160, -380, -1040, -840, 1622.0, 1672.0, 62.0);
  applyTrailRamp(-1040, -840, -920, -1280, 1672.0, 1718.0, 64.0);
  applyTrailRamp(-920, -1280, -1300, -1450, 1718.0, 1738.0, 60.0);
  applyTrailRamp(-1300, -1450, -1680, -1620, 1738.0, 1756.0, 62.0);

  // 252 Ma Escarpment -> Northern White Rim Shelf (360, -1360, 1668m)
  applyTrailRamp(-920, -1280, -280, -1320, 1718.0, 1684.0, 62.0);
  applyTrailRamp(-280, -1320, 360, -1360, 1684.0, 1668.0, 62.0);

  // 6b. Sculpt Pangaean Siltstone Bayou & Ash-Spring Tarns (~265-254 Ma) terraced wetland basin around (-420, -820)
  const bayouMask = evaluatePangaeanBayouMask(x, z);
  if (bayouMask > 0.001) {
    // Gentle NW->SE terraced wetland floor stepping across the 3 ash-spring tarn benches (1634.8 -> 1633.2 -> 1631.6)
    const terraceAxis = smoothstep(-955.0, -685.0, z);
    const terraceBench =
      1634.7 -
      smoothstep(0.24, 0.42, terraceAxis) * 1.55 -
      smoothstep(0.60, 0.78, terraceAxis) * 1.55;
    const mudHummocks = fbm2D(x * 0.018 + 3.1, z * 0.018 - 6.7, 3) * 1.35;
    const bayouTarget = terraceBench + mudHummocks;
    const blend = smoothstep(0.0, 0.72, bayouMask);
    elevASL = elevASL * (1.0 - blend) + bayouTarget * blend;
  }

  // Smooth drivable expedition trails linking Basecamp, Organ Rock, White Rim & 252 Ma Ridge into Pangaean Bayou
  applyTrailRamp(-110, -260, -265, -540, 1564.0, 1602.0, 52.0);
  applyTrailRamp(-265, -540, -340, -695, 1602.0, 1631.8, 54.0);
  applyTrailRamp(-1160, -380, -790, -610, 1622.0, 1630.0, 56.0);
  applyTrailRamp(-790, -610, -520, -775, 1630.0, 1634.0, 56.0);
  applyTrailRamp(-485, -935, -700, -1110, 1635.0, 1678.0, 58.0);
  applyTrailRamp(-700, -1110, -920, -1280, 1678.0, 1718.0, 58.0);
  applyTrailRamp(-260, -920, 60, -1140, 1636.0, 1654.0, 56.0);
  applyTrailRamp(60, -1140, 360, -1360, 1654.0, 1668.0, 58.0);

  // 7. Carve Lime Creek & Honaker Creek dry washes cleanly into floor
  const washFactor = getLimeCreekWashFactor(x, z);
  if (washFactor > 0.001) {
    const washFloorASL = waterASL + 0.36 + fbm2D(x * 0.05, z * 0.05, 2) * 0.16;
    if (washFloorASL < elevASL) {
      elevASL = elevASL * (1.0 - washFactor * 0.92) + washFloorASL * (washFactor * 0.92);
    }
  }

  // 8. Carve Cutler Red-Bed River, Calamites Oasis & Goosenecks/Honaker Canyon
  const basecampDist = Math.hypot(x, z);
  if (riverCarveMeters > 0.001 && basecampDist > 48.0) {
    const edgeMicro = fbm2D(x * 0.032, z * 0.032, 2) * 0.22;
    const honakerExtra = z > 980.0 ? smoothstep(980.0, 1280.0, z) * 4.5 : 0.0;
    const carvedFloor = waterASL + 2.6 - riverCarveMeters - honakerExtra + edgeMicro;
    if (carvedFloor < elevASL) {
      const blend = smoothstep(0.0, 2.0, riverCarveMeters);
      elevASL = elevASL * (1.0 - blend) + carvedFloor * blend;
    }
  }

  // 9. Carve Moenkopi Triassic Tidal Pools (~245 Ma) & Pangaean Bayou Terraced Spring Tarns (~260 Ma)
  const elevPool = evaluateCutlerElevatedWater(x, z);
  if (elevPool) {
    const w = smoothstep(0.0, 1.0, elevPool.carveWeight);
    elevASL = elevASL * (1.0 - w) + elevPool.bedASL * w;
  }

  // 10. Flat Expedition Basecamp sandstone bench & bush plane landing strip around (0, 0) at 1559m ASL
  if (basecampDist < 38.0) {
    const padT = smoothstep(20.0, 38.0, basecampDist);
    elevASL = 1559.0 * (1.0 - padT) + elevASL * padT;
  }

  return elevASL;
}

export type CutlerElevatedPoolId =
  | 'moenkopi_pool_east'
  | 'moenkopi_pool_west'
  | 'bayou_tarn_upper'
  | 'bayou_tarn_central'
  | 'bayou_tarn_south';

export interface CutlerElevatedWaterEval {
  id: CutlerElevatedPoolId;
  surfaceASL: number;
  surfaceY: number;
  bedASL: number;
  centerX: number;
  centerZ: number;
  radiusX: number;
  radiusZ: number;
  carveWeight: number;
  isBayouTarn?: boolean;
}

export const MOENKOPI_TIDAL_POOLS: ReadonlyArray<{
  id: 'moenkopi_pool_east' | 'moenkopi_pool_west';
  centerX: number;
  centerZ: number;
  radiusX: number;
  radiusZ: number;
  surfaceASL: number;
  maxDepth: number;
}> = [
  {
    id: 'moenkopi_pool_east',
    centerX: -1585.0,
    centerZ: -1585.0,
    radiusX: 30.0,
    radiusZ: 24.0,
    surfaceASL: 1753.6,
    maxDepth: 1.75,
  },
  {
    id: 'moenkopi_pool_west',
    centerX: -1755.0,
    centerZ: -1695.0,
    radiusX: 32.0,
    radiusZ: 26.0,
    surfaceASL: 1754.2,
    maxDepth: 1.75,
  },
];

/**
 * 3 Terraced Shallow Turquoise-Green Ash-Spring Tarns inside the Pangaean Siltstone Bayou (~260 Ma):
 * Smooth wide mossy shoreline aprons eliminate jagged bank triangles and create ideal shallows for
 * Branchiosaurus schools & Bageherpeton ambush channels!
 */
export const PANGAEAN_BAYOU_TARNS: ReadonlyArray<{
  id: 'bayou_tarn_upper' | 'bayou_tarn_central' | 'bayou_tarn_south';
  centerX: number;
  centerZ: number;
  radiusX: number;
  radiusZ: number;
  surfaceASL: number;
  maxDepth: number;
}> = [
  {
    id: 'bayou_tarn_upper',
    centerX: -485.0,
    centerZ: -905.0,
    radiusX: 44.0,
    radiusZ: 34.0,
    surfaceASL: 1633.2,
    maxDepth: 2.15,
  },
  {
    id: 'bayou_tarn_central',
    centerX: -410.0,
    centerZ: -815.0,
    radiusX: 56.0,
    radiusZ: 44.0,
    surfaceASL: 1631.6,
    maxDepth: 2.65,
  },
  {
    id: 'bayou_tarn_south',
    centerX: -335.0,
    centerZ: -725.0,
    radiusX: 42.0,
    radiusZ: 34.0,
    surfaceASL: 1630.0,
    maxDepth: 2.05,
  },
];

/**
 * Evaluates shallow crimson Moenkopi Triassic tidal pools AND terraced Pangaean Bayou ash-spring tarns.
 */
export function evaluateCutlerElevatedWater(x: number, z: number): CutlerElevatedWaterEval | null {
  // 1. Check Pangaean Bayou Terraced Spring Tarns (-565..-265, -970..-665)
  if (x >= -565 && x <= -265 && z >= -975 && z <= -660) {
    let bestTarn: CutlerElevatedWaterEval | null = null;
    for (let i = 0; i < PANGAEAN_BAYOU_TARNS.length; i++) {
      const p = PANGAEAN_BAYOU_TARNS[i];
      // Organic low-frequency cove warp so tarns feel like real spring-fed bayou basins (not rigid ovals)
      const coveWarp =
        Math.sin((x - p.centerX) * 0.055 + i * 2.1) * 0.08 +
        Math.cos((z - p.centerZ) * 0.062 - i * 1.4) * 0.08;
      const normR =
        Math.hypot((x - p.centerX) / (p.radiusX + 16.0), (z - p.centerZ) / (p.radiusZ + 16.0)) +
        coveWarp;
      if (normR < 1.0) {
        const waterR =
          Math.hypot((x - p.centerX) / p.radiusX, (z - p.centerZ) / p.radiusZ) + coveWarp;
        const carveWeight = 1.0 - smoothstep(0.55, 1.0, normR);
        // Gentle shelving mossy creek bank into calm swimming tarn floor
        const depthT = 1.0 - smoothstep(0.24, 1.04, waterR);
        const bedASL = p.surfaceASL + 0.55 - depthT * (p.maxDepth + 0.55);
        const candidate: CutlerElevatedWaterEval = {
          id: p.id,
          surfaceASL: p.surfaceASL,
          surfaceY: p.surfaceASL - CUTLER_ORIGIN_ELEVATION_ASL,
          bedASL,
          centerX: p.centerX,
          centerZ: p.centerZ,
          radiusX: p.radiusX,
          radiusZ: p.radiusZ,
          carveWeight,
          isBayouTarn: true,
        };
        if (!bestTarn || candidate.carveWeight > bestTarn.carveWeight) {
          bestTarn = candidate;
        }
      }
    }
    if (bestTarn) return bestTarn;
  }

  // 2. Check Far NW Moenkopi Triassic Tidal Pools
  if (x > -1480 || z > -1480) return null;
  for (let i = 0; i < MOENKOPI_TIDAL_POOLS.length; i++) {
    const p = MOENKOPI_TIDAL_POOLS[i];
    const normR = Math.hypot((x - p.centerX) / (p.radiusX + 11.0), (z - p.centerZ) / (p.radiusZ + 11.0));
    if (normR < 1.0) {
      const waterR = Math.hypot((x - p.centerX) / p.radiusX, (z - p.centerZ) / p.radiusZ);
      const carveWeight = 1.0 - smoothstep(0.60, 1.0, normR);
      const depthT = 1.0 - smoothstep(0.32, 1.04, waterR);
      const bedASL = p.surfaceASL + 0.45 - depthT * (p.maxDepth + 0.45);
      return {
        id: p.id,
        surfaceASL: p.surfaceASL,
        surfaceY: p.surfaceASL - CUTLER_ORIGIN_ELEVATION_ASL,
        bedASL,
        centerX: p.centerX,
        centerZ: p.centerZ,
        radiusX: p.radiusX,
        radiusZ: p.radiusZ,
        carveWeight,
      };
    }
  }
  return null;
}
