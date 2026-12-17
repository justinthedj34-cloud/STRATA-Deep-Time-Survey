// ============================================================================
// SOLOMON ISLANDS · CRETACEOUS PELAGIC OCEAN & BASALTIC TERRANES
// 100% Submerged Open-Ocean Pelagic Ecosystem:
//   - ZERO dinosaurs, ZERO land plants, ZERO terrestrial animals
//   - Pelagic Sedimentary Facies:
//       * Early Cretaceous siliceous mudstone on Malaita (radiolarian ooze)
//       * Early Cretaceous–Eocene limestone with chert (calcareous coccolithophore & foraminifera ooze)
//       * Fine-grained tuffaceous volcanic ash beds fueling plankton blooms
//   - Three Cretaceous Basaltic Terranes:
//       1. Ontong Java Plateau Terrane (Malaita, Ulawa, N. Santa Isabel · ~122 Ma & ~90 Ma)
//       2. South Solomon MORB Terrane (Choiseul, Guadalcanal · mid-ocean ridge basalt)
//       3. Makira Terrane (mixed plume & MORB affinities)
// ============================================================================

export type SolomonTerraneId =
  | 'ontong_java_plateau'
  | 'south_solomon_morb'
  | 'makira_plume_morb';

export interface SolomonTerraneSpec {
  id: SolomonTerraneId;
  shortName: string;
  name: string;
  islandsLabel: string;
  ageMagmaLabel: string;
  dominantFacies: string;
  description: string;
  colorHex: string;
}

export const SOLOMON_TERRANES: Record<SolomonTerraneId, SolomonTerraneSpec> = {
  ontong_java_plateau: {
    id: 'ontong_java_plateau',
    shortName: 'Ontong Java Plateau',
    name: 'Ontong Java Plateau Terrane',
    islandsLabel: 'Malaita · Ulawa · N. Santa Isabel',
    ageMagmaLabel: '~122 Ma & ~90 Ma Oceanic Flood Basalt',
    dominantFacies: 'Siliceous Mudstone (Malaita) & Pelagic Limestone with Chert',
    description:
      'Vast Cretaceous oceanic plateau basalt (~122 Ma & ~90 Ma) overlain by Early Cretaceous radiolarian siliceous mudstone on Malaita and Early Cretaceous–Eocene chert-bearing calcareous ooze.',
    colorHex: '#38bdf8',
  },
  south_solomon_morb: {
    id: 'south_solomon_morb',
    shortName: 'South Solomon MORB',
    name: 'South Solomon MORB Terrane',
    islandsLabel: 'Choiseul · Guadalcanal',
    ageMagmaLabel: 'Mid-Ocean Ridge Basalt (MORB)',
    dominantFacies: 'MORB Pillow Basalt & Chert-Banded Calcareous Ooze',
    description:
      'Submarine mid-ocean ridge basalt basement (Choiseul & Guadalcanal) draped in lithified coccolithophore-foraminifera limestone with chert.',
    colorHex: '#2dd4bf',
  },
  makira_plume_morb: {
    id: 'makira_plume_morb',
    shortName: 'Makira Plume–MORB',
    name: 'Makira Terrane (Mixed Plume & MORB)',
    islandsLabel: 'Makira · Submarine Volcanic Arc',
    ageMagmaLabel: 'Mixed Mantle Plume & MORB Affinities',
    dominantFacies: 'Fine-Grained Tuffaceous Beds & Nutrient Plankton Blooms',
    description:
      'Mixed plume–MORB volcanic terrane where submarine eruptions deposited fine-grained tuffaceous beds, enriching waters with silica and minerals to fuel dense diatom, silicoflagellate & radiolarian blooms.',
    colorHex: '#a78bfa',
  },
};

export interface SolomonDockAnchor {
  id: string;
  label: string;
  terrane: SolomonTerraneId;
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  deckHeightAboveWater: number;
}

export const SOLOMON_DOCKS: ReadonlyArray<SolomonDockAnchor> = [
  {
    id: 'ontong_java_float',
    label: 'Ontong Java Pelagic Float (Malaita)',
    terrane: 'ontong_java_plateau',
    x: 0,
    z: 0,
    halfW: 9.0,
    halfD: 8.0,
    deckHeightAboveWater: 0.62,
  },
  {
    id: 'south_solomon_morb_float',
    label: 'Guadalcanal–Choiseul MORB Buoy',
    terrane: 'south_solomon_morb',
    x: -680,
    z: 560,
    halfW: 7.5,
    halfD: 6.5,
    deckHeightAboveWater: 0.58,
  },
  {
    id: 'makira_tuff_float',
    label: 'Makira Volcanic Tuff Platform',
    terrane: 'makira_plume_morb',
    x: 640,
    z: 520,
    halfW: 7.5,
    halfD: 6.5,
    deckHeightAboveWater: 0.58,
  },
];

export interface SolomonVolcanicVent {
  id: string;
  name: string;
  terrane: SolomonTerraneId;
  x: number;
  z: number;
  radius: number;
}

export const SOLOMON_VOLCANIC_VENTS: ReadonlyArray<SolomonVolcanicVent> = [
  {
    id: 'makira_plume_vent_main',
    name: 'Makira Submarine Tuff Vent',
    terrane: 'makira_plume_morb',
    x: 560,
    z: 360,
    radius: 190,
  },
  {
    id: 'makira_plume_vent_east',
    name: 'Eastern Plume–MORB Seamount Vent',
    terrane: 'makira_plume_morb',
    x: 920,
    z: -160,
    radius: 165,
  },
  {
    id: 'morb_ridge_vent_sw',
    name: 'South Solomon MORB Rift Vent',
    terrane: 'south_solomon_morb',
    x: -540,
    z: 420,
    radius: 170,
  },
];

/**
 * Classifies world (x, z) into one of the three Solomon Islands Cretaceous basaltic terranes:
 *   - North (z < 120): Ontong Java Plateau terrane (Malaita, Ulawa, northern Santa Isabel · ~122/90 Ma)
 *   - SW (x < 120, z >= 120): South Solomon MORB terrane (Choiseul, Guadalcanal)
 *   - SE (x >= 120, z >= 120): Makira terrane (mixed plume and MORB affinities + tuffaceous ash beds)
 */
export function classifySolomonTerrane(x: number, z: number): SolomonTerraneId {
  const undulation = Math.sin(x * 0.0022) * 95 + Math.cos(z * 0.0019) * 70;
  if (z + undulation < 120) {
    return 'ontong_java_plateau';
  }
  const splitX = 120 + Math.sin(z * 0.0024) * 85;
  return x < splitX ? 'south_solomon_morb' : 'makira_plume_morb';
}

export function getSolomonDockSurfaceY(
  x: number,
  z: number,
  waterLevel: number
): number | null {
  for (let i = 0; i < SOLOMON_DOCKS.length; i++) {
    const d = SOLOMON_DOCKS[i];
    if (Math.abs(x - d.x) <= d.halfW + 0.35 && Math.abs(z - d.z) <= d.halfD + 0.35) {
      return waterLevel + d.deckHeightAboveWater;
    }
  }
  return null;
}

/**
 * Deterministic 100%-submerged pelagic seabed topography (meters relative to waterASL)
 * across the 4000m × 4000m (-2000..+2000) Solomon Islands Cretaceous ocean basin.
 * Strictly <= -5.0m everywhere (ZERO dry land, ZERO terrestrial terrain!).
 */
export function evaluateSolomonTerrainOffset(x: number, z: number): number {
  const terrane = classifySolomonTerrane(x, z);

  // Broad pelagic ocean swells & seamount benches (-19m to -7m)
  const pelagicSwell =
    Math.sin(x * 0.0021 + z * 0.0018) * 2.4 +
    Math.cos(x * 0.0045 - z * 0.0038) * 1.35;

  if (terrane === 'ontong_java_plateau') {
    // Broad oceanic flood-basalt plateau benches (~122 Ma & ~90 Ma) draped in Malaita siliceous mudstone
    const malaitaBench =
      Math.exp(-(((x - 60) ** 2 + (z + 240) ** 2) / (560 * 560))) * 5.2;
    const ulawaStep =
      Math.exp(-(((x - -460) ** 2 + (z + 520) ** 2) / (440 * 440))) * 4.4;
    const steppedPlateau = Math.sin(x * 0.0034) * Math.cos(z * 0.0034) * 1.4;
    return Math.min(-5.8, -14.2 + pelagicSwell * 0.65 + malaitaBench + ulawaStep + steppedPlateau);
  }

  if (terrane === 'south_solomon_morb') {
    // Mid-ocean ridge basalt spreading axis running NW-SE with basaltic rift ridges & chert basins
    const ridgeAxis = Math.abs((x + 620) * 0.72 + (z - 540) * 0.69);
    const morbCrest = Math.exp(-((ridgeAxis * ridgeAxis) / (260 * 260))) * 5.6;
    const pillowUndulation = Math.sin(x * 0.0085 + z * 0.0072) * 1.5;
    return Math.min(-6.2, -16.4 + pelagicSwell * 0.7 + morbCrest + pillowUndulation);
  }

  // Makira terrane: mixed plume & MORB volcanic cones + surrounding tuffaceous plankton basins
  const makiraCone1 =
    Math.exp(-(((x - 560) ** 2 + (z - 360) ** 2) / (340 * 340))) * 6.8;
  const makiraCone2 =
    Math.exp(-(((x - 920) ** 2 + (z + 160) ** 2) / (310 * 310))) * 5.4;
  return Math.min(-5.6, -15.6 + pelagicSwell * 0.75 + makiraCone1 + makiraCone2);
}
