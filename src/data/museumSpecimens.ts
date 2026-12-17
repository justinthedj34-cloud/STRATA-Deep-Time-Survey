/**
 * museumSpecimens.ts
 * Verified Field-Camp Museum Specimen Display Shelf catalog & localStorage persistence.
 * Unlocked by 3-stage [1] Hammer excavation + [5] Bio-Scanner extraction across eras.
 */

import { ExpeditionRegionId } from '../types/paleo';

export type MuseumSpecimenVisualKind =
  | 'bonebed_slab'
  | 'opal_ammonite'
  | 'ediacaran_cast'
  | 'triassic_skull'
  | 'jurassic_fish_shale'
  | 'eocene_jaw'
  | 'pleistocene_gypsum'
  | 'kpg_iridium_core';

export interface MuseumSpecimenRecord {
  id: string;
  name: string;
  subtitle: string;
  eraLabel: string;
  ageMaLabel: string;
  regionId: ExpeditionRegionId;
  visualKind: MuseumSpecimenVisualKind;
  linkedSpeciesId?: string;
  description: string;
  accentHex: string;
  unlockedAt?: number;
}

export const MUSEUM_SPECIMEN_CATALOG: MuseumSpecimenRecord[] = [
  {
    id: 'spec_winton_sauropod_slab',
    name: 'Winton Sauropod Articulated Slab',
    subtitle: 'Diamantinasaurus matildae · Winton Formation, QLD',
    eraLabel: 'Mid-Cretaceous Australia',
    ageMaLabel: '95 Ma',
    regionId: 'eromanga_winton',
    visualKind: 'bonebed_slab',
    linkedSpeciesId: 'diamantinasaurus',
    description:
      'Articulated titanosaur dorsal vertebrae and curved rib cage exposed from grey-buff Winton fluvial siltstone.',
    accentHex: '#d4a373',
  },
  {
    id: 'spec_opalized_ammonite',
    name: 'Opalized Eromanga Ammonite',
    subtitle: 'Bulldog Shale / Lightning Ridge Precious Opal',
    eraLabel: 'Early Cretaceous Inland Sea',
    ageMaLabel: '112 Ma',
    regionId: 'eromanga_winton',
    visualKind: 'opal_ammonite',
    linkedSpeciesId: 'eromanga_ammonite',
    description:
      'Iridescent blue-green-violet precious silica pseudomorph preserving a coiled Aptian–Albian ammonite phragmocone.',
    accentHex: '#38bdf8',
  },
  {
    id: 'spec_ediacaran_dickinsonia',
    name: 'Nilpena Dickinsonia Sandstone Cast',
    subtitle: 'Dickinsonia costata · Rawnsley Quartzite, SA',
    eraLabel: 'Ediacaran Seafloor',
    ageMaLabel: '555 Ma',
    regionId: 'ediacaran_nilpena',
    visualKind: 'ediacaran_cast',
    linkedSpeciesId: 'dickinsonia',
    description:
      'High-relief quilted soft-bodied macrofossil preserved on an ancient microbial mat sole surface before skeletons existed.',
    accentHex: '#2dd4bf',
  },
  {
    id: 'spec_triassic_paracyclotosaurus',
    name: 'Hawkesbury Paracyclotosaurus Skull Nodule',
    subtitle: 'Paracyclotosaurus davidi · Ashfield / Hawkesbury Basin',
    eraLabel: 'Middle Triassic Sydney Basin',
    ageMaLabel: '240 Ma',
    regionId: 'triassic_hawkesbury',
    visualKind: 'triassic_skull',
    linkedSpeciesId: 'paracyclotosaurus',
    description:
      'Broad, flat parabolic temnospondyl skull with deeply pitted dermal bone roof recovered from an ironstone nodule.',
    accentHex: '#f59e0b',
  },
  {
    id: 'spec_talbragar_fish_shale',
    name: 'Talbragar White Fish & Agathis Shale',
    subtitle: 'Cavenderichthys talbragarensis · Talbragar Fish Bed, NSW',
    eraLabel: 'Late Jurassic Australia',
    ageMaLabel: '151 Ma',
    regionId: 'jurassic_walloon_talbragar',
    visualKind: 'jurassic_fish_shale',
    linkedSpeciesId: 'cavenderichthys',
    description:
      'Silicified ochre-cream volcanic-ash lakebed slab preserving delicate schooling teleost fish beside Agathis conifer shoots.',
    accentHex: '#a3e635',
  },
  {
    id: 'spec_tingamarra_djarthia',
    name: 'Tingamarra Early Marsupial Claystone',
    subtitle: 'Djarthia murgonensis · Murgon Boat Mountain, QLD',
    eraLabel: 'Early Eocene Rainforest',
    ageMaLabel: '54.6 Ma',
    regionId: 'eocene_tingamarra',
    visualKind: 'eocene_jaw',
    linkedSpeciesId: 'djarthia',
    description:
      'Rare green-grey illite claystone matrix holding Australia’s oldest crown marsupial dental & ankle elements.',
    accentHex: '#34d399',
  },
  {
    id: 'spec_callabonna_diprotodon',
    name: 'Lake Callabonna Diprotodon Gypsum Cast',
    subtitle: 'Diprotodon optatum · Lake Callabonna Claypan, SA',
    eraLabel: 'Pleistocene Megafauna',
    ageMaLabel: '0.05 Ma (50 ka)',
    regionId: 'pleistocene_australia',
    visualKind: 'pleistocene_gypsum',
    linkedSpeciesId: 'diprotodon',
    description:
      'Complete giant marsupial cranium and incisor battery entombed in pale evaporitic salt-lake clay.',
    accentHex: '#fb923c',
  },
  {
    id: 'spec_kpg_iridium_core',
    name: '66.0 Ma K–Pg Iridium Boundary Core',
    subtitle: 'Chicxulub Ejecta Spherule & Grey-Rust Clay Horizon',
    eraLabel: 'End-Cretaceous Boundary Event',
    ageMaLabel: '66.0 Ma',
    regionId: 'lost_basin',
    visualKind: 'kpg_iridium_core',
    description:
      'Stratigraphic core spanning the dark Cretaceous coal seam, glassy golden impact spherules, and iridium-rich rust clay.',
    accentHex: '#ef4444',
  },
];

const STORAGE_KEY = 'strata_museum_specimens_v1';

export function loadUnlockedMuseumSpecimens(): Record<string, number> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, number>) : {};
  } catch {
    return {};
  }
}

export function saveUnlockedMuseumSpecimens(map: Record<string, number>): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetUnlockedMuseumSpecimens(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}

/**
 * Maps an excavated outcrop name + active region to a canonical Museum Specimen catalog ID.
 */
export function resolveMuseumSpecimenId(
  regionId: ExpeditionRegionId,
  specimenName: string,
  speciesId?: string
): MuseumSpecimenRecord {
  const lower = specimenName.toLowerCase();
  if (lower.includes('iridium') || lower.includes('k-pg') || lower.includes('k–pg') || lower.includes('boundary')) {
    return MUSEUM_SPECIMEN_CATALOG.find((m) => m.id === 'spec_kpg_iridium_core')!;
  }
  if (lower.includes('opal') || lower.includes('ammonite') || lower.includes('belemnite')) {
    return MUSEUM_SPECIMEN_CATALOG.find((m) => m.id === 'spec_opalized_ammonite')!;
  }
  if (regionId === 'ediacaran_nilpena' || lower.includes('dickinsonia') || lower.includes('ediacaran')) {
    return MUSEUM_SPECIMEN_CATALOG.find((m) => m.id === 'spec_ediacaran_dickinsonia')!;
  }
  if (regionId === 'triassic_hawkesbury' || lower.includes('paracyclotosaurus') || lower.includes('triassic')) {
    return MUSEUM_SPECIMEN_CATALOG.find((m) => m.id === 'spec_triassic_paracyclotosaurus')!;
  }
  if (regionId === 'jurassic_walloon_talbragar' || lower.includes('talbragar') || lower.includes('fish')) {
    return MUSEUM_SPECIMEN_CATALOG.find((m) => m.id === 'spec_talbragar_fish_shale')!;
  }
  if (regionId === 'eocene_tingamarra' || lower.includes('tingamarra') || lower.includes('djarthia')) {
    return MUSEUM_SPECIMEN_CATALOG.find((m) => m.id === 'spec_tingamarra_djarthia')!;
  }
  if (regionId === 'pleistocene_australia' || lower.includes('diprotodon') || lower.includes('callabonna')) {
    return MUSEUM_SPECIMEN_CATALOG.find((m) => m.id === 'spec_callabonna_diprotodon')!;
  }
  if (speciesId) {
    const bySpecies = MUSEUM_SPECIMEN_CATALOG.find((m) => m.linkedSpeciesId === speciesId);
    if (bySpecies) return bySpecies;
  }
  return MUSEUM_SPECIMEN_CATALOG[0];
}
