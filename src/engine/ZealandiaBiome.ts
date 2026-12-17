// ============================================================================
// ZEALANDIA (NEW ZEALAND & NEW CALEDONIA · 85–66 Ma & 35–20 Ma Uplift)
// Dynamic Paleogeography & Tectonic Time-Slice State:
//   1. nz_late_cretaceous  — Zealandia: New Zealand Shelf (85–66 Ma)
//      ~90–94% submerged temperate continental shelf ocean, smooth shoals, and
//      volcanic Kahuitara Tuff reefs + ~6–10% low-lying forested Gondwanan uplands
//      (Mangahouanga Island Camp & Conway Coastal Research Float/Dock).
//   2. nc_submerged_75ma   — Northern Zealandia: New Caledonia (~75 Ma Submerged)
//      100% deep open ocean with ZERO land and ZERO dinosaurs — deep pelagic
//      sediments & marine fish/ammonites only.
//   3. nc_reemergence_30ma — Northern Zealandia: New Caledonia (~35–20 Ma Uplift)
//      Tectonic uplift raises lush volcanic green islands with ZERO dinosaurs,
//      dense ancient conifer/plant forests, buzzing insect swarms, and
//      New Caledonia Re-Emergence Flora & Soil Matrix outcrops!
// ============================================================================

export type ZealandiaTimeSliceId =
  | 'nz_late_cretaceous'
  | 'nc_submerged_75ma'
  | 'nc_reemergence_30ma';

export type ZealandiaSliceId = ZealandiaTimeSliceId;

export interface ZealandiaTimeSliceSpec {
  id: ZealandiaTimeSliceId;
  shortLabel: string;
  title: string;
  ageLabel: string;
  gpsLabel: string;
  originLat: number;
  originLon: number;
  waterFractionLabel: string;
  hasDinosaurs: boolean;
  hasMarineReptiles: boolean;
  hasInsectSwarms: boolean;
  treeDensityScale: number;
  summary: string;
}

export const ZEALANDIA_TIME_SLICES: Record<ZealandiaTimeSliceId, ZealandiaTimeSliceSpec> = {
  nz_late_cretaceous: {
    id: 'nz_late_cretaceous',
    shortLabel: 'NZ Shelf · 85–66 Ma',
    title: 'Zealandia: New Zealand Shelf (85–66 Ma)',
    ageLabel: '85–66 Ma · Late Cretaceous',
    gpsLabel: '42.60° S, 173.50° E · 39.00° S, 176.80° E',
    originLat: -42.6,
    originLon: 173.5,
    waterFractionLabel: '~92% Submerged Shelf · ~8% Forested Uplands',
    hasDinosaurs: true,
    hasMarineReptiles: true,
    hasInsectSwarms: false,
    treeDensityScale: 1.25,
    summary:
      'Mostly submerged temperate Gondwanan continental shelf (~92% ocean, smooth shoals & volcanic Kahuitara Tuff reefs) ruled by Taniwhasaurus, Moanasaurus, and filter-feeding Alexandronectes, with sparse forested uplands hosting rare island dinosaurs.',
  },
  nc_submerged_75ma: {
    id: 'nc_submerged_75ma',
    shortLabel: 'New Caledonia · ~75 Ma Sea',
    title: 'Northern Zealandia: New Caledonia (~75 Ma Submerged)',
    ageLabel: '~75 Ma · Late Cretaceous',
    gpsLabel: '21.50° S, 165.50° E',
    originLat: -21.5,
    originLon: 165.5,
    waterFractionLabel: '100% Deep Open Ocean · Zero Land',
    hasDinosaurs: false,
    hasMarineReptiles: false,
    hasInsectSwarms: false,
    treeDensityScale: 0.0,
    summary:
      'Northern Zealandia (New Caledonia) fully drowned beneath deep pelagic seas (~75 Ma): 100% open ocean with ZERO land and ZERO dinosaurs—only deep pelagic sediments, marine fish, and ammonites.',
  },
  nc_reemergence_30ma: {
    id: 'nc_reemergence_30ma',
    shortLabel: 'New Caledonia · ~35–20 Ma Uplift',
    title: 'Northern Zealandia: New Caledonia (~35–20 Ma Re-Emergence)',
    ageLabel: '~35–20 Ma · Oligo–Miocene Uplift',
    gpsLabel: '21.50° S, 165.50° E',
    originLat: -21.5,
    originLon: 165.5,
    waterFractionLabel: 'Tectonic Volcanic Islands · Zero Dinosaurs',
    hasDinosaurs: false,
    hasMarineReptiles: false,
    hasInsectSwarms: true,
    treeDensityScale: 1.55,
    summary:
      'Post-Cretaceous tectonic uplift raises lush volcanic green New Caledonia islands with ZERO dinosaurs—colonized by dense ancient conifer & southern beech forests (leaves, cones, stems), buzzing insect swarms, and re-emergence soil fossil beds.',
  },
};

export interface ZealandiaDockAnchor {
  id: string;
  label: string;
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  deckHeightAboveWater: number;
}

/**
 * Conway Coastal Research Float/Dock anchored over shallow Conway Formation Marine Bed,
 * plus an emergency pelagic float at (0, 0) when in 100% submerged New Caledonia ~75 Ma mode.
 */
export const ZEALANDIA_DOCKS: Record<ZealandiaTimeSliceId, ReadonlyArray<ZealandiaDockAnchor>> = {
  nz_late_cretaceous: [
    {
      id: 'conway_research_float',
      label: 'Conway Coastal Research Float',
      x: 540,
      z: 380,
      halfW: 7.5,
      halfD: 6.5,
      deckHeightAboveWater: 0.58,
    },
  ],
  nc_submerged_75ma: [
    {
      id: 'nc_pelagic_float_primary',
      label: 'New Caledonia Pelagic Research Float',
      x: 0,
      z: 0,
      halfW: 8.5,
      halfD: 7.5,
      deckHeightAboveWater: 0.62,
    },
    {
      id: 'conway_research_float',
      label: 'Northern Zealandia Diving Platform',
      x: 540,
      z: 380,
      halfW: 7.5,
      halfD: 6.5,
      deckHeightAboveWater: 0.58,
    },
  ],
  nc_reemergence_30ma: [
    {
      id: 'conway_research_float',
      label: 'New Caledonia Reef Survey Pier',
      x: 540,
      z: 380,
      halfW: 7.5,
      halfD: 6.5,
      deckHeightAboveWater: 0.58,
    },
  ],
};

let activeZealandiaSlice: ZealandiaTimeSliceId = 'nz_late_cretaceous';
const sliceListeners = new Set<(slice: ZealandiaTimeSliceId) => void>();

export function getActiveZealandiaSlice(): ZealandiaTimeSliceId {
  return activeZealandiaSlice;
}
export const getZealandiaSlice = getActiveZealandiaSlice;

export function getActiveZealandiaSliceSpec(): ZealandiaTimeSliceSpec {
  return ZEALANDIA_TIME_SLICES[activeZealandiaSlice];
}

export function setActiveZealandiaSlice(slice: ZealandiaTimeSliceId): boolean {
  if (activeZealandiaSlice === slice) return false;
  activeZealandiaSlice = slice;
  for (const fn of sliceListeners) {
    try {
      fn(slice);
    } catch {
      // ignore listener errors
    }
  }
  return true;
}
export const setZealandiaSlice = setActiveZealandiaSlice;

export function subscribeZealandiaSlice(fn: (slice: ZealandiaTimeSliceId) => void): () => void {
  sliceListeners.add(fn);
  return () => {
    sliceListeners.delete(fn);
  };
}

/**
 * Returns the deck Y elevation if (x, z) lies on a Zealandia Research Float/Dock,
 * otherwise null so normal seabed/island terrain collision applies.
 */
export function getZealandiaDockSurfaceY(
  x: number,
  z: number,
  waterLevel: number,
  sliceId: ZealandiaTimeSliceId = activeZealandiaSlice
): number | null {
  const docks = ZEALANDIA_DOCKS[sliceId];
  for (let i = 0; i < docks.length; i++) {
    const d = docks[i];
    if (Math.abs(x - d.x) <= d.halfW + 0.35 && Math.abs(z - d.z) <= d.halfD + 0.35) {
      return waterLevel + d.deckHeightAboveWater;
    }
  }
  return null;
}

/**
 * Classifies Zealandia sub-sectors for outcrop rewards, seabed shader tints, and HUD labels.
 */
export type ZealandiaSectorId =
  | 'mangahouanga_upland'
  | 'conway_shelf'
  | 'okarahia_shelf'
  | 'kahuitara_reef'
  | 'nc_pelagic_abyss'
  | 'nc_volcanic_uplift';

export function classifyZealandiaSector(
  x: number,
  z: number,
  sliceId: ZealandiaTimeSliceId = activeZealandiaSlice
): ZealandiaSectorId {
  if (sliceId === 'nc_submerged_75ma') return 'nc_pelagic_abyss';
  if (sliceId === 'nc_reemergence_30ma') return 'nc_volcanic_uplift';
  if (Math.hypot(x, z) < 250) return 'mangahouanga_upland';
  if (Math.hypot(x - -560, z - 740) < 480 || (x < -180 && z > 240)) return 'kahuitara_reef';
  if (z < -120 && x > 60) return 'okarahia_shelf';
  return 'conway_shelf';
}

/**
 * Deterministic macro-topography offset (meters relative to waterASL) across the
 * 4000m × 4000m (-2000..+2000) Zealandia map:
 *   - nz_late_cretaceous: ~92% submerged temperate continental shelf (-13m to -2.5m),
 *     smooth diveable shoals, volcanic Kahuitara Tuff reefs, and ~8% low-lying forested
 *     Gondwanan island uplands (Mangahouanga, Tahora, Okarahia, Chatham Islets).
 *   - nc_submerged_75ma:  100% deep open ocean (-11m to -25m everywhere, ZERO dry land!).
 *   - nc_reemergence_30ma: Tectonically uplifted lush volcanic green islands (+12m to +48m)
 *     surrounded by clear emerald tropical-subtropical Pacific reefs (ZERO dinosaurs!).
 */
export function evaluateZealandiaTerrainOffset(
  x: number,
  z: number,
  sliceId: ZealandiaTimeSliceId = activeZealandiaSlice
): number {
  if (sliceId === 'nc_submerged_75ma') {
    // 100% deep open pelagic ocean — ZERO land anywhere!
    const pelagicWave =
      Math.sin(x * 0.0022 + z * 0.0017) * 3.4 +
      Math.cos(x * 0.0048 - z * 0.0039) * 1.9;
    const ridgeMound =
      Math.exp(-(((x - 240) ** 2 + (z + 180) ** 2) / (640 * 640))) * 4.5;
    return -18.5 + pelagicWave + ridgeMound; // strictly <= -8m below waterline
  }

  if (sliceId === 'nc_reemergence_30ma') {
    // Post-Cretaceous Oligo-Miocene tectonic uplift: lush volcanic green New Caledonia islands!
    // Main Grande Terre spine running NW -> SE right through (0, 0)
    const rotX = x * 0.78 + z * 0.62;
    const rotZ = -x * 0.62 + z * 0.78;
    const mainSpine =
      Math.exp(-((rotX * rotX) / (1080 * 1080) + (rotZ * rotZ) / (410 * 410))) * 46.0;
    const northVolcano =
      Math.exp(-(((x - -680) ** 2 + (z - -640) ** 2) / (360 * 360))) * 34.0;
    const eastAtoll =
      Math.exp(-(((x - 840) ** 2 + (z - -460) ** 2) / (310 * 310))) * 24.0;
    const southIsle =
      Math.exp(-(((x - -560) ** 2 + (z - 720) ** 2) / (300 * 300))) * 26.0;
    // Keep Conway/Reef Survey Pier (540, 380) in clear shallow emerald reef water (~-3.2m)
    const pierBayDist = Math.hypot(x - 540, z - 380);
    const pierLagoon = -12.0 * Math.exp(-((pierBayDist * pierBayDist) / (210 * 210)));
    const volcanicFolds =
      Math.sin(x * 0.0068 + z * 0.0051) * 5.2 +
      Math.cos(x * 0.011 - z * 0.0085) * 2.6;
    const landLift = mainSpine + northVolcano + eastAtoll + southIsle;
    const baseDepth = -11.5;
    return baseDepth + landLift + pierLagoon + (landLift > 9.0 ? volcanicFolds : volcanicFolds * 0.35);
  }

  // Default: nz_late_cretaceous (85–66 Ma)
  // Mostly submerged temperate continental shelf (~92% ocean, ~8% low-lying forested uplands)
  const shelfUndulation =
    Math.sin(x * 0.0021 - z * 0.0019) * 2.8 +
    Math.cos(x * 0.0046 + z * 0.0052) * 1.5;

  // Base shelf depth: gentle -8.5m continental shelf dipping deeper toward outer edges (-16m)
  const edgeDist = Math.hypot(x, z);
  const outerSlope = Math.max(0, Math.min(1, (edgeDist - 1250) / 720)) * -8.5;
  let elev = -8.2 + shelfUndulation + outerSlope;

  // 1. Mangahouanga Island (primary low forested Gondwanan upland at 0, 0 — hosts Mangahouanga Island Camp)
  const dManga = Math.hypot(x, z);
  if (dManga < 380) {
    elev += Math.exp(-((dManga * dManga) / (178 * 178))) * 22.8;
  }

  // 2. Tahora Volcanic Islet (NW forested upland)
  const dTahora = Math.hypot(x - -680, z - -520);
  if (dTahora < 320) {
    elev += Math.exp(-((dTahora * dTahora) / (138 * 138))) * 20.5;
  }

  // 3. Okarahia Shoal Islet + broad submerged Okarahia Sandstone Shelf (NE diveable shoal ~-3m..-5m)
  const dOkarahia = Math.hypot(x - 780, z - -680);
  if (dOkarahia < 560) {
    elev += Math.exp(-((dOkarahia * dOkarahia) / (120 * 120))) * 16.5;
    elev += Math.exp(-((dOkarahia * dOkarahia) / (360 * 360))) * 4.2;
  }

  // 4. Kahuitara Tuff Volcanic Reef & tiny sea-stack islets (SW reef shoals ~-2.2m..-5.5m)
  const dKahuitara = Math.hypot(x - -560, z - 740);
  if (dKahuitara < 580) {
    elev += Math.exp(-((dKahuitara * dKahuitara) / (102 * 102))) * 15.2;
    elev += Math.exp(-((dKahuitara * dKahuitara) / (340 * 340))) * 4.8;
  }

  // 5. Conway Formation Marine Shelf around Conway Coastal Research Float/Dock (540, 380)
  //    Keep smoothly submerged around -4.8m for crisp diving & seabed Rock Hammer excavation!
  const dConway = Math.hypot(x - 540, z - 380);
  if (dConway < 420) {
    const shelfPad = Math.exp(-((dConway * dConway) / (260 * 260)));
    elev = elev * (1 - shelfPad * 0.72) + -4.8 * (shelfPad * 0.72);
  }

  return elev;
}
