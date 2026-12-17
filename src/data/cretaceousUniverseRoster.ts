import type { CladeType, DietType, ExpeditionRegionId, RigTemplate, Species } from '../types/paleo';
import type { LaramidiaSliceId } from '../engine/LaramidiaBiome';
import {
  classifyUnifiedContinentRegion,
  getNearestUnifiedSectorForContinent,
  getUnifiedCretaceousSectorAt,
} from '../engine/EromangaBiome';
import {
  getActiveHorizonSpecForZone,
  getActiveSiteStrataHorizon,
  resolvePuzzleZoneAtWorldPos,
} from '../engine/PrehistoricEarthAtlas';
import {
  CAMPYLOGNATHOIDES_COASTAL_WHITELIST_REGIONS,
  CoastalFlightNetwork,
} from '../engine/CoastalFlightNetwork';

export type GlobalCretaceousSectorId =
  | 'anacleto_patagonia'
  | 'laramidia_cedar_mountain'
  | 'folkestone_chalk_uk'
  | 'two_medicine_landslide_butte'
  | 'two_medicine_bynum'
  | 'hell_creek_garfield'
  | 'antlers_atoka_ok'
  | 'paso_cordova_argentina'
  | 'burkhant_dornogovi_mn'
  | 'abdrant_nuru_gobi'
  | 'adamantina_brazil'
  | 'nemegt_bugin_tsav_mn'
  | 'wahweap_grand_staircase_ut'
  | 'sebes_hateg_romania'
  | 'jehol_chaoyang_cn'
  | 'xiaoxiong_linhai_cn'
  | 'cambridge_greensand_uk'
  | 'cremlingen_speeton_shelf'
  | 'purbeck_swanage_uk'
  | 'allen_patagonia_ar'
  | 'tarrant_texas_usa'
  | 'altan_uul_nemegt_mn'
  | 'bissekty_kyzylkum_uz'
  | 'lano_trevino_spain'
  | 'lo_hueco_cuenca_spain'
  | 'marilia_bauru_brazil'
  | 'bahariya_oasis_egypt';

export interface CretaceousUniverseRosterEntry {
  id: string;
  species: string;
  commonName: string;
  era: 'Cretaceous';
  ageMa: number;
  ageRangeLabel: string;
  formation: string;
  country: string;
  continent: string;
  coordinates: { lat: number; lon: number };
  sectorId: GlobalCretaceousSectorId;
  laramidiaSlice?: LaramidiaSliceId;
  clade: CladeType;
  cladeDisplayLabel?: string;
  diet: DietType;
  lengthMeters: number;
  heightMeters: number;
  weightTonnes: number;
  colors: {
    primary: string;
    secondary: string;
    accent: string;
    underbelly: string;
    specular: string;
    eye: string;
  };
  rigTemplate: RigTemplate;
  description: string;
}

/**
 * Extensible A-Z Global Cretaceous Universe Dinosaur Roster.
 * Adding B, C, D... Z Cretaceous species later only requires appending new entries here
 * and wiring their species definitions in speciesCatalog.ts.
 */
export const CRETACEOUS_UNIVERSE_ROSTER: ReadonlyArray<CretaceousUniverseRosterEntry> = [
  {
    id: 'abelisaurus',
    species: 'Abelisaurus comahuensis',
    commonName: 'Abelisaurus',
    era: 'Cretaceous',
    ageMa: 81.5,
    ageRangeLabel: '~83–80 Ma',
    formation: 'Anacleto Formation · Río Negro',
    country: 'Argentina',
    continent: 'South America (Patagonia)',
    coordinates: { lat: -38.82, lon: -68.08 },
    sectorId: 'anacleto_patagonia',
    clade: 'Theropoda',
    diet: 'carnivore',
    lengthMeters: 8.0,
    heightMeters: 2.8,
    weightTonnes: 2.3,
    colors: {
      primary: '#8f4629',
      secondary: '#262321',
      accent: '#c46a3a',
      underbelly: '#cfb496',
      specular: '#542d1d',
      eye: '#f59e0b',
    },
    rigTemplate: 'theropod',
    description:
      '~8m bipedal abelisaurid predator with a short, deep, heavily sculpted snout, rough brow ridges, tiny vestigial forelimbs, and dark terracotta-ochre & charcoal striped skin.',
  },
  {
    id: 'abydosaurus',
    species: 'Abydosaurus mcintoshi',
    commonName: 'Abydosaurus',
    era: 'Cretaceous',
    ageMa: 104.5,
    ageRangeLabel: '~104.5 Ma',
    formation: 'Cedar Mountain Formation · Utah',
    country: 'United States',
    continent: 'North America (Western Laramidia)',
    coordinates: { lat: 38.75, lon: -109.55 },
    sectorId: 'laramidia_cedar_mountain',
    laramidiaSlice: 'cedar_mountain_104ma',
    clade: 'Sauropodomorpha',
    diet: 'herbivore',
    lengthMeters: 14.0,
    heightMeters: 7.4,
    weightTonnes: 16.5,
    colors: {
      primary: '#5d6647',
      secondary: '#3b422d',
      accent: '#b89f72',
      underbelly: '#d9c8a3',
      specular: '#484f37',
      eye: '#eab308',
    },
    rigTemplate: 'sauropod',
    description:
      '~14m Early Cretaceous brachiosaurid sauropod with longer forelimbs than hindlimbs, a steeply sloping back, sweeping upward neck, and high boxy skull with a raised nasal arch.',
  },
  {
    id: 'acantholipan',
    species: 'Acantholipan gonzalezi',
    commonName: 'Acantholipan',
    era: 'Cretaceous',
    ageMa: 84.0,
    ageRangeLabel: '~84 Ma',
    formation: 'Pen Formation · Coahuila',
    country: 'Mexico',
    continent: 'North America (Southern Laramidia)',
    coordinates: { lat: 25.55, lon: -101.85 },
    sectorId: 'laramidia_cedar_mountain',
    laramidiaSlice: 'coahuila_pen_84ma',
    clade: 'Thyreophora',
    diet: 'herbivore',
    lengthMeters: 5.0,
    heightMeters: 1.55,
    weightTonnes: 2.1,
    colors: {
      primary: '#636846',
      secondary: '#6b422a',
      accent: '#a36b43',
      underbelly: '#b5a888',
      specular: '#474a33',
      eye: '#facc15',
    },
    rigTemplate: 'thyreophoran',
    description:
      '~5m Late Cretaceous nodosaurid ankylosaur armored in osteoderm plates and prominent lateral shoulder/flank spikes with a tapered armored tail (no tail club).',
  },
  {
    id: 'acanthopholis',
    species: 'Acanthopholis horrida',
    commonName: 'Acanthopholis',
    era: 'Cretaceous',
    ageMa: 97.0,
    ageRangeLabel: '~100–94 Ma',
    formation: 'Folkestone Chalk & Lower Chalk · Kent',
    country: 'United Kingdom',
    continent: 'Europe (Anglo-Belgian Shelf)',
    coordinates: { lat: 51.0817, lon: 1.1803 },
    sectorId: 'folkestone_chalk_uk',
    clade: 'Nodosauridae',
    diet: 'herbivore',
    lengthMeters: 5.5,
    heightMeters: 1.65,
    weightTonnes: 2.4,
    colors: {
      primary: '#576253',
      secondary: '#8f8772',
      accent: '#c2b99b',
      underbelly: '#cec7b0',
      specular: '#3f473c',
      eye: '#eab308',
    },
    rigTemplate: 'thyreophoran',
    description:
      '5.5m UK coastal nodosaurid clad in keeled oval back scutes and neck/shoulder spines with mossy-slate & chalk-tan countershaded skin.',
  },
  {
    id: 'achelousaurus',
    species: 'Achelousaurus horneri',
    commonName: 'Achelousaurus',
    era: 'Cretaceous',
    ageMa: 74.6,
    ageRangeLabel: '~74.6 Ma',
    formation: 'Two Medicine Formation · Landslide Butte, Montana',
    country: 'United States',
    continent: 'North America (Northern Laramidia)',
    coordinates: { lat: 48.9108, lon: -112.6420 },
    sectorId: 'two_medicine_landslide_butte',
    clade: 'Ceratopsidae',
    diet: 'herbivore',
    lengthMeters: 6.0,
    heightMeters: 2.35,
    weightTonnes: 3.2,
    colors: {
      primary: '#7c4028',
      secondary: '#4a291c',
      accent: '#d9a45b',
      underbelly: '#e6d3ad',
      specular: '#592d1c',
      eye: '#f59e0b',
    },
    rigTemplate: 'ceratopsian',
    description:
      '6m centrosaurine ceratopsid bearing thick furrowed nasal & brow bosses instead of a pointed nasal horn, plus two long sweeping curved frill spikes and russet-brown & amber-cream skin.',
  },
  {
    id: 'acristavus',
    species: 'Acristavus gagslarsoni',
    commonName: 'Acristavus',
    era: 'Cretaceous',
    ageMa: 79.3,
    ageRangeLabel: '~79.3 Ma',
    formation: 'Two Medicine Formation · Bynum / Choteau, Montana',
    country: 'United States',
    continent: 'North America (Northern Laramidia)',
    coordinates: { lat: 47.9681, lon: -112.3164 },
    sectorId: 'two_medicine_bynum',
    clade: 'Hadrosauridae',
    diet: 'herbivore',
    lengthMeters: 8.5,
    heightMeters: 3.1,
    weightTonnes: 3.8,
    colors: {
      primary: '#5d744d',
      secondary: '#6b533b',
      accent: '#98a67c',
      underbelly: '#d1c7a7',
      specular: '#435237',
      eye: '#facc15',
    },
    rigTemplate: 'ornithopod',
    description:
      '8.5m basal saurolophine hadrosaurid distinguished by its completely flat, uncrested duck-billed skull, strong brow ridges, and sage-green & mottled brown skin.',
  },
  {
    id: 'acheroraptor',
    species: 'Acheroraptor temertyorum',
    commonName: 'Acheroraptor',
    era: 'Cretaceous',
    ageMa: 67.0,
    ageRangeLabel: '~67 Ma',
    formation: 'Hell Creek Formation · Garfield County (Jordan), Montana',
    country: 'United States',
    continent: 'North America (Eastern Laramidia)',
    coordinates: { lat: 47.3208, lon: -106.9100 },
    sectorId: 'hell_creek_garfield',
    clade: 'Dromaeosauridae',
    diet: 'carnivore',
    lengthMeters: 2.5,
    heightMeters: 0.95,
    weightTonnes: 0.04,
    colors: {
      primary: '#353130',
      secondary: '#8c3b25',
      accent: '#c4633c',
      underbelly: '#c2b29f',
      specular: '#221f1e',
      eye: '#f59e0b',
    },
    rigTemplate: 'theropod',
    description:
      '2.5m agile Maastrichtian feathered dromaeosaurid with a long slender snout, plumed wing vanes, banded chevron tail fan, raised sickle claw, and charcoal-rust plumage.',
  },
  {
    id: 'acrocanthosaurus',
    species: 'Acrocanthosaurus atokensis',
    commonName: 'Acrocanthosaurus',
    era: 'Cretaceous',
    ageMa: 112.0,
    ageRangeLabel: '~112 Ma',
    formation: 'Antlers Formation · Atoka County, Oklahoma',
    country: 'United States',
    continent: 'North America (Gulf Coastal Plain)',
    coordinates: { lat: 34.3842, lon: -96.1275 },
    sectorId: 'antlers_atoka_ok',
    clade: 'Carcharodontosauridae',
    diet: 'carnivore',
    lengthMeters: 11.5,
    heightMeters: 3.9,
    weightTonnes: 6.2,
    colors: {
      primary: '#465236',
      secondary: '#262922',
      accent: '#c78c38',
      underbelly: '#b8b093',
      specular: '#323828',
      eye: '#ef4444',
    },
    rigTemplate: 'carcharodontosaur',
    description:
      '11.5m Early Cretaceous apex carcharodontosaurid crowned with an iconic tall neural-spine ridge/sail extending from its neck down its back onto the anterior tail, clad in swampy olive-charcoal & ochre stripe skin.',
  },
  {
    id: 'achillesaurus',
    species: 'Achillesaurus manazzonei',
    commonName: 'Achillesaurus',
    era: 'Cretaceous',
    ageMa: 85.0,
    ageRangeLabel: '~85 Ma',
    formation: 'Bajo de la Carpa Formation · Paso Córdova, Río Negro',
    country: 'Argentina',
    continent: 'South America (Patagonia)',
    coordinates: { lat: -39.1119, lon: -67.6264 },
    sectorId: 'paso_cordova_argentina',
    clade: 'Alvarezsauridae',
    diet: 'insectivore',
    lengthMeters: 4.0,
    heightMeters: 1.4,
    weightTonnes: 0.35,
    colors: {
      primary: '#b57b43',
      secondary: '#523a28',
      accent: '#d6a469',
      underbelly: '#e6d3b3',
      specular: '#7d542d',
      eye: '#eab308',
    },
    rigTemplate: 'theropod',
    description:
      '4m cursorial Patagonian alvarezsaurid built for desert sprints with long swift legs, ultra-short stubby single-clawed forelimbs, a slender dark-barred tail, and ochre-sandstone skin.',
  },
  {
    id: 'achillobator',
    species: 'Achillobator giganticus',
    commonName: 'Achillobator',
    era: 'Cretaceous',
    ageMa: 92.0,
    ageRangeLabel: '~92 Ma',
    formation: 'Bayan Shireh Formation · Burkhant, Dornogovi',
    country: 'Mongolia',
    continent: 'Asia (Eastern Gobi)',
    coordinates: { lat: 44.3400, lon: 109.8591 },
    sectorId: 'burkhant_dornogovi_mn',
    clade: 'Dromaeosauridae',
    diet: 'carnivore',
    lengthMeters: 5.5,
    heightMeters: 2.05,
    weightTonnes: 0.38,
    colors: {
      primary: '#323a45',
      secondary: '#8f2e28',
      accent: '#d6c39c',
      underbelly: '#dcd2bd',
      specular: '#22272e',
      eye: '#f59e0b',
    },
    rigTemplate: 'theropod',
    description:
      '5.5m heavy-built feathered apex dromaeosaurid armed with a deep snapping skull, broad plumed arms, and an oversized curved Digit-II sickle claw in deep slate-crimson & buff plumage.',
  },
  {
    id: 'abdarainurus',
    species: 'Abdarainurus barsboldi',
    commonName: 'Abdarainurus',
    era: 'Cretaceous',
    ageMa: 80.0,
    ageRangeLabel: '~80 Ma',
    formation: 'Alagteeg Formation · Abdrant Nuru, Gobi Desert',
    country: 'Mongolia',
    continent: 'Asia (Central Gobi)',
    coordinates: { lat: 44.5233, lon: 103.1550 },
    sectorId: 'abdrant_nuru_gobi',
    clade: 'Titanosauria',
    diet: 'herbivore',
    lengthMeters: 13.0,
    heightMeters: 5.8,
    weightTonnes: 11.5,
    colors: {
      primary: '#a66846',
      secondary: '#6e422b',
      accent: '#d6ad7e',
      underbelly: '#e6d6bd',
      specular: '#78482f',
      eye: '#eab308',
    },
    rigTemplate: 'sauropod',
    description:
      '13m Gobi titanosaur sauropod featuring a long neck, sloping back, pronounced vertebral ridge along the anterior tail, and warm Gobi-terracotta & cream skin.',
  },
  {
    id: 'adamantisaurus',
    species: 'Adamantisaurus mezzalirai',
    commonName: 'Adamantisaurus',
    era: 'Cretaceous',
    ageMa: 75.0,
    ageRangeLabel: '~75 Ma',
    formation: 'Adamantina Formation · Bauru Basin, Flórida Paulista, São Paulo',
    country: 'Brazil',
    continent: 'South America (Bauru Basin)',
    coordinates: { lat: -21.6147, lon: -51.1736 },
    sectorId: 'adamantina_brazil',
    clade: 'Titanosauria',
    diet: 'herbivore',
    lengthMeters: 13.0,
    heightMeters: 5.9,
    weightTonnes: 12.0,
    colors: {
      primary: '#b8844c',
      secondary: '#454f34',
      accent: '#6b7548',
      underbelly: '#dec89e',
      specular: '#7a5732',
      eye: '#eab308',
    },
    rigTemplate: 'sauropod',
    description:
      '13m Brazilian titanosaur sauropod featuring a long neck, sloping back, forward-angled caudal spines along an elevated sigmoidal tail, and warm ochre-sandstone & dark-olive mottled skin.',
  },
  {
    id: 'adasaurus',
    species: 'Adasaurus mongoliensis',
    commonName: 'Adasaurus',
    era: 'Cretaceous',
    ageMa: 70.0,
    ageRangeLabel: '~70 Ma',
    formation: 'Nemegt Formation · Bugin Tsav, Gobi Desert',
    country: 'Mongolia',
    continent: 'Asia (Nemegt Basin, Gobi)',
    coordinates: { lat: 43.8564, lon: 100.0189 },
    sectorId: 'nemegt_bugin_tsav_mn',
    clade: 'Dromaeosauridae',
    diet: 'carnivore',
    lengthMeters: 2.0,
    heightMeters: 0.85,
    weightTonnes: 0.025,
    colors: {
      primary: '#a64d32',
      secondary: '#e3d2b0',
      accent: '#c97649',
      underbelly: '#ebdcb9',
      specular: '#6e3220',
      eye: '#f59e0b',
    },
    rigTemplate: 'theropod',
    description:
      '2m feathered Nemegt dromaeosaurid agile desert raptor distinguished by a noticeably smaller/reduced sickle claw on toe II, feathered wings & tail fan, and rust-terracotta & cream-barred plumage.',
  },
  {
    id: 'adelolophus',
    species: 'Adelolophus hutchisoni',
    commonName: 'Adelolophus',
    era: 'Cretaceous',
    ageMa: 80.0,
    ageRangeLabel: '~80 Ma',
    formation: 'Wahweap Formation · Grand Staircase, Utah',
    country: 'United States',
    continent: 'North America (Southern Laramidia)',
    coordinates: { lat: 37.5, lon: -111.7 },
    sectorId: 'wahweap_grand_staircase_ut',
    clade: 'Hadrosauridae',
    diet: 'herbivore',
    lengthMeters: 8.5,
    heightMeters: 3.15,
    weightTonnes: 3.9,
    colors: {
      primary: '#b0865c',
      secondary: '#3c6e63',
      accent: '#52877a',
      underbelly: '#dec9a8',
      specular: '#735539',
      eye: '#facc15',
    },
    rigTemplate: 'ornithopod',
    description:
      '8.5m lambeosaurine hadrosaurid stout duck-billed browser crowned with a swept-back emerging parasaurolophin hollow head crest and canyon-tan & mossy-teal striped skin.',
  },
  {
    id: 'balaur',
    species: 'Balaur bondoc',
    commonName: 'Balaur',
    era: 'Cretaceous',
    ageMa: 69.0,
    ageRangeLabel: '~69 Ma',
    formation: 'Sebeș Formation · Hațeg Island, Transylvania',
    country: 'Romania',
    continent: 'Europe (Tethys Archipelago · Hațeg Island)',
    coordinates: { lat: 45.9876, lon: 23.5562 },
    sectorId: 'sebes_hateg_romania',
    clade: 'Paraves',
    diet: 'omnivore',
    lengthMeters: 2.0,
    heightMeters: 0.82,
    weightTonnes: 0.022,
    colors: {
      primary: '#2d3748',
      secondary: '#b86235',
      accent: '#4a6b78',
      underbelly: '#9ca8b0',
      specular: '#c4723d',
      eye: '#f59e0b',
    },
    rigTemplate: 'theropod',
    description:
      '2m Hațeg Island paravian "Stocky Dragon" featuring heavily built stocky feathered legs, distinctive DOUBLE sickle claws (digits I + II) on each foot, short stout 2-fingered arms, and iridescent dark-slate & copper island plumage.',
  },
  {
    id: 'jixiangornis',
    species: 'Jixiangornis orientalis',
    commonName: 'Jixiangornis',
    era: 'Cretaceous',
    ageMa: 122.0,
    ageRangeLabel: '~122 Ma',
    formation: 'Yixian / Jehol Group · Chaoyang, Liaoning',
    country: 'China',
    continent: 'East Asia (Jehol Forested Lakeside)',
    coordinates: { lat: 41.5703, lon: 120.4586 },
    sectorId: 'jehol_chaoyang_cn',
    clade: 'Avialae',
    cladeDisplayLabel: 'Avian Dinosaur / Bird (Avialae)',
    diet: 'omnivore',
    lengthMeters: 0.72,
    heightMeters: 0.34,
    weightTonnes: 0.0012,
    colors: {
      primary: '#253242',
      secondary: '#cdb892',
      accent: '#3e586e',
      underbelly: '#e4d5b7',
      specular: '#4a708b',
      eye: '#f59e0b',
    },
    rigTemplate: 'archaeopteryx',
    description:
      'Crow-sized Early Cretaceous Jehol avialan bird with a long bony feathered tail, clawed wingtips, toothless agile beak, and dark iridescent slate & buff plumage.',
  },
  {
    id: 'yandangornis',
    species: 'Yandangornis longicaudus',
    commonName: 'Yandangornis',
    era: 'Cretaceous',
    ageMa: 82.0,
    ageRangeLabel: '~82 Ma',
    formation: 'Xiaoxiong / Tangshang Formation · Linhai, Zhejiang',
    country: 'China',
    continent: 'East Asia (Zhejiang Coastal Hills)',
    coordinates: { lat: 28.8585, lon: 121.145 },
    sectorId: 'xiaoxiong_linhai_cn',
    clade: 'Avialae',
    cladeDisplayLabel: 'Avian Dinosaur / Bird (Avialae)',
    diet: 'omnivore',
    lengthMeters: 0.68,
    heightMeters: 0.44,
    weightTonnes: 0.0011,
    colors: {
      primary: '#7c4328',
      secondary: '#e2d2b5',
      accent: '#4a291a',
      underbelly: '#efe3cc',
      specular: '#9a5a38',
      eye: '#eab308',
    },
    rigTemplate: 'archaeopteryx',
    description:
      'Swift Late Cretaceous long-legged, long-tailed ground and forest paravian bird from warm Zhejiang coastal hills with mottled chestnut & cream plumage.',
  },
  {
    id: 'aerodraco',
    species: 'Aerodraco sedgwickii',
    commonName: 'Aerodraco',
    era: 'Cretaceous',
    ageMa: 102.0,
    ageRangeLabel: '~102 Ma',
    formation: 'Cambridge Greensand · Cambridgeshire',
    country: 'United Kingdom',
    continent: 'Europe (Tethys Chalk Coast)',
    coordinates: { lat: 52.205, lon: 0.1225 },
    sectorId: 'cambridge_greensand_uk',
    clade: 'Anhangueria',
    cladeDisplayLabel: 'Pterosaur (Anhangueria)',
    diet: 'piscivore',
    lengthMeters: 4.5,
    heightMeters: 1.5,
    weightTonnes: 0.036,
    colors: {
      primary: '#4f6272',
      secondary: '#b8c4cc',
      accent: '#c25938',
      underbelly: '#dfe5e8',
      specular: '#6c8294',
      eye: '#facc15',
    },
    rigTemplate: 'pterosaur',
    description:
      '4.5m wingspan anhanguerid pterosaur soaring over the Cambridge Greensand chalk coastline with a bulbous premaxillary snout crest and interlocking fish-catching teeth.',
  },
  {
    id: 'acamptonectes',
    species: 'Acamptonectes densus',
    commonName: 'Acamptonectes',
    era: 'Cretaceous',
    ageMa: 129.0,
    ageRangeLabel: '~129 Ma',
    formation: 'Cremlingen / Speeton Marine Shelf · Germany/UK',
    country: 'Germany / United Kingdom',
    continent: 'Europe (North Tethys Marine Shelf)',
    coordinates: { lat: 52.2489, lon: 10.6542 },
    sectorId: 'cremlingen_speeton_shelf',
    clade: 'Ichthyosauria',
    cladeDisplayLabel: 'Ichthyosaur (Ichthyosauria)',
    diet: 'piscivore',
    lengthMeters: 3.0,
    heightMeters: 0.95,
    weightTonnes: 0.38,
    colors: {
      primary: '#233b4d',
      secondary: '#4d6f82',
      accent: '#7e9fb0',
      underbelly: '#d8e3e8',
      specular: '#3a5d73',
      eye: '#38bdf8',
    },
    rigTemplate: 'marine_reptile',
    description:
      '3m streamlined dolphin-like ophthalmosaurid ichthyosaur cruising deep Early Cretaceous European coastal seas with oversized sclerotic-ringed eyes and a tall crescent tail fin.',
  },
  {
    id: 'apricosiren',
    species: 'Apricosiren ensomi',
    commonName: 'Apricosiren',
    era: 'Cretaceous',
    ageMa: 142.0,
    ageRangeLabel: '~142 Ma',
    formation: 'Purbeck Limestone Group · Swanage, Dorset',
    country: 'United Kingdom',
    continent: 'Europe (Purbeck Freshwater Lagoons)',
    coordinates: { lat: 50.6097, lon: -2.0002 },
    sectorId: 'purbeck_swanage_uk',
    clade: 'Urodela',
    cladeDisplayLabel: 'Amphibian Salamander (Urodela)',
    diet: 'insectivore',
    lengthMeters: 0.15,
    heightMeters: 0.04,
    weightTonnes: 0.00004,
    colors: {
      primary: '#353c34',
      secondary: '#d49a38',
      accent: '#b87624',
      underbelly: '#b5ab8a',
      specular: '#4c574a',
      eye: '#f59e0b',
    },
    rigTemplate: 'gilled_amphibian',
    description:
      'Small 15cm spotted Purbeck lagoon salamander sheltering along Early Cretaceous Dorset freshwater margins with low sprawling legs, smooth swimming tail, and amber-spotted dark olive skin.',
  },
  {
    id: 'aerotitan',
    species: 'Aerotitan sudamericanus',
    commonName: 'Aerotitan',
    era: 'Cretaceous',
    ageMa: 71.0,
    ageRangeLabel: '~71 Ma',
    formation: 'Allen Formation · Cerro de Guerra, Patagonia',
    country: 'Argentina',
    continent: 'South America (Patagonia)',
    coordinates: { lat: -39.4633, lon: -67.3268 },
    sectorId: 'allen_patagonia_ar',
    clade: 'Azhdarchidae',
    cladeDisplayLabel: 'Pterosaur (Azhdarchidae)',
    diet: 'carnivore',
    lengthMeters: 5.0,
    heightMeters: 2.35,
    weightTonnes: 0.048,
    colors: {
      primary: '#a3896b',
      secondary: '#524034',
      accent: '#b54c2e',
      underbelly: '#d8c9b4',
      specular: '#7a634b',
      eye: '#f59e0b',
    },
    rigTemplate: 'azhdarchid_pterosaur',
    description:
      '5m wingspan Patagonian azhdarchid pterosaur gliding above the Allen Formation badlands with a long toothless spear-like beak and tall rigid neck.',
  },
  {
    id: 'aetodactylus',
    species: 'Aetodactylus halli',
    commonName: 'Aetodactylus',
    era: 'Cretaceous',
    ageMa: 96.0,
    ageRangeLabel: '~96 Ma',
    formation: 'Tarrant Formation · Tarrant County, Texas',
    country: 'United States',
    continent: 'North America (Gulf Coastal Delta · Texas)',
    coordinates: { lat: 32.935, lon: -97.0858 },
    sectorId: 'tarrant_texas_usa',
    clade: 'Pterosauria',
    cladeDisplayLabel: 'Pterosaur (Pterosauria)',
    diet: 'piscivore',
    lengthMeters: 3.0,
    heightMeters: 1.05,
    weightTonnes: 0.016,
    colors: {
      primary: '#5d707f',
      secondary: '#d4b88c',
      accent: '#2c4152',
      underbelly: '#e6decb',
      specular: '#7d92a3',
      eye: '#fbbf24',
    },
    rigTemplate: 'pterosaur',
    description:
      '3m wingspan slender-jawed, crestless toothed ornithocheiroid pterosaur skimming warm Cenomanian Texas Gulf coastal delta waters.',
  },
  {
    id: 'altanulia',
    species: 'Altanulia alifanovi',
    commonName: 'Altanulia',
    era: 'Cretaceous',
    ageMa: 70.0,
    ageRangeLabel: '~70 Ma',
    formation: 'Nemegt Formation · Altan Uul, Gobi',
    country: 'Mongolia',
    continent: 'Asia (Mongolia · Nemegt Basin)',
    coordinates: { lat: 43.5, lon: 101.0 },
    sectorId: 'altan_uul_nemegt_mn',
    clade: 'Anura',
    cladeDisplayLabel: 'Amphibian Frog (Anura)',
    diet: 'insectivore',
    lengthMeters: 0.12,
    heightMeters: 0.06,
    weightTonnes: 0.00006,
    colors: {
      primary: '#4b7a3c',
      secondary: '#2f5228',
      accent: '#8ab84e',
      underbelly: '#d5ddb4',
      specular: '#649950',
      eye: '#fbbf24',
    },
    rigTemplate: 'gilled_amphibian',
    description:
      'Small 12cm olive-emerald Late Cretaceous discoglossid frog hopping along wet Nemegt Basin river margins at Altan Uul with powerful folded hind legs and vocal sac.',
  },
  {
    id: 'aralobatrachus',
    species: 'Aralobatrachus robustus',
    commonName: 'Aralobatrachus',
    era: 'Cretaceous',
    ageMa: 91.0,
    ageRangeLabel: '~91 Ma',
    formation: 'Bissekty Formation · Kyzylkum / Dzhyrakuduk',
    country: 'Uzbekistan',
    continent: 'Central Asia (Kyzylkum · Bissekty)',
    coordinates: { lat: 42.1, lon: 62.7 },
    sectorId: 'bissekty_kyzylkum_uz',
    clade: 'Anura',
    cladeDisplayLabel: 'Amphibian Frog (Anura)',
    diet: 'insectivore',
    lengthMeters: 0.18,
    heightMeters: 0.08,
    weightTonnes: 0.00018,
    colors: {
      primary: '#6b7540',
      secondary: '#454a28',
      accent: '#b88642',
      underbelly: '#dcd4b6',
      specular: '#859153',
      eye: '#f59e0b',
    },
    rigTemplate: 'gilled_amphibian',
    description:
      'Sturdy 18cm Late Cretaceous frog with a broad muscular frame and olive-ochre riverside camouflage inhabiting Turonian Bissekty riverbanks in Uzbekistan.',
  },
  {
    id: 'purbeckodon',
    species: 'Purbeckodon batei',
    commonName: 'Purbeckodon',
    era: 'Cretaceous',
    ageMa: 142.0,
    ageRangeLabel: '~142 Ma',
    formation: 'Purbeck Limestone Group · Swanage, Dorset',
    country: 'United Kingdom',
    continent: 'Europe (Tethys / Purbeck Lagoons)',
    coordinates: { lat: 50.6097, lon: -2.0002 },
    sectorId: 'purbeck_swanage_uk',
    clade: 'Morganucodonta',
    cladeDisplayLabel: 'Early Mammaliaform (Morganucodonta)',
    diet: 'insectivore',
    lengthMeters: 0.15,
    heightMeters: 0.055,
    weightTonnes: 0.00008,
    colors: {
      primary: '#594230',
      secondary: '#36271c',
      accent: '#946d4c',
      underbelly: '#c9b59d',
      specular: '#755840',
      eye: '#1c1917',
    },
    rigTemplate: 'gondwanan_mammal',
    description:
      'Tiny 15cm shrew-like Early Cretaceous mammaliaform foraging through Purbeck lagoon leaf litter—the youngest known Cretaceous survivor of the Morganucodonta lineage.',
  },
  {
    id: 'acynodon',
    species: 'Acynodon iberoccitanus',
    commonName: 'Acynodon',
    era: 'Cretaceous',
    ageMa: 72.0,
    ageRangeLabel: '~72 Ma',
    formation: 'Laño Beds · Treviño',
    country: 'Spain',
    continent: 'Europe (Iberian / Tethys Coast)',
    coordinates: { lat: 42.6636, lon: -2.6219 },
    sectorId: 'lano_trevino_spain',
    clade: 'Eusuchia',
    cladeDisplayLabel: 'Crocodyliform (Eusuchia)',
    diet: 'omnivore',
    lengthMeters: 1.0,
    heightMeters: 0.28,
    weightTonnes: 0.025,
    colors: {
      primary: '#4e5d3e',
      secondary: '#2f3a26',
      accent: '#8a9966',
      underbelly: '#c8c39d',
      specular: '#687a52',
      eye: '#eab308',
    },
    rigTemplate: 'terror_croc',
    description:
      '~1m short, broad-snouted Iberian shell-crushing crocodyliform with flattened molariform rear teeth specialized for bivalves, snails, and freshwater turtles.',
  },
  {
    id: 'agaresuchus',
    species: 'Agaresuchus fontisensis',
    commonName: 'Agaresuchus',
    era: 'Cretaceous',
    ageMa: 72.0,
    ageRangeLabel: '~72 Ma',
    formation: 'Villalba de la Sierra Formation · Lo Hueco, Cuenca',
    country: 'Spain',
    continent: 'Europe (Iberian / Tethys Coast)',
    coordinates: { lat: 39.9497, lon: -2.0442 },
    sectorId: 'lo_hueco_cuenca_spain',
    clade: 'Eusuchia',
    cladeDisplayLabel: 'Crocodyliform (Eusuchia)',
    diet: 'carnivore',
    lengthMeters: 2.5,
    heightMeters: 0.48,
    weightTonnes: 0.14,
    colors: {
      primary: '#3f523a',
      secondary: '#232e21',
      accent: '#786c48',
      underbelly: '#bfb693',
      specular: '#566e4f',
      eye: '#f59e0b',
    },
    rigTemplate: 'terror_croc',
    description:
      '~2.5m Late Cretaceous Iberian swamp crocodyliform cruising the coastal marshes of Lo Hueco with broad armored back scutes and raised orbital rims.',
  },
  {
    id: 'adamantinasuchus',
    species: 'Adamantinasuchus navae',
    commonName: 'Adamantinasuchus',
    era: 'Cretaceous',
    ageMa: 80.0,
    ageRangeLabel: '~80 Ma',
    formation: 'Adamantina & Marília Formations · Bauru Basin',
    country: 'Brazil',
    continent: 'South America (Brazil · Bauru Basin)',
    coordinates: { lat: -22.3127, lon: -50.0302 },
    sectorId: 'marilia_bauru_brazil',
    clade: 'Notosuchia',
    cladeDisplayLabel: 'Notosuchian Crocodyliform (Notosuchia)',
    diet: 'omnivore',
    lengthMeters: 0.6,
    heightMeters: 0.26,
    weightTonnes: 0.008,
    colors: {
      primary: '#9e6238',
      secondary: '#59331c',
      accent: '#d99852',
      underbelly: '#dfc9a4',
      specular: '#ba7747',
      eye: '#fbbf24',
    },
    rigTemplate: 'terror_croc',
    description:
      '~60cm nimble terrestrial notosuchian crocodyliform from the Bauru Basin with huge nocturnal eyes, mammal-like heterodont teeth, and an upright dog-like stride.',
  },
  {
    id: 'aegyptosuchus',
    species: 'Aegyptosuchus peyeri',
    commonName: 'Aegyptosuchus',
    era: 'Cretaceous',
    ageMa: 97.0,
    ageRangeLabel: '~97 Ma',
    formation: 'Bahariya Formation · Gebel el Dist, Bahariya Oasis',
    country: 'Egypt',
    continent: 'North Africa (Tethys Margin · Egypt)',
    coordinates: { lat: 28.4311, lon: 28.9247 },
    sectorId: 'bahariya_oasis_egypt',
    clade: 'Eusuchia',
    cladeDisplayLabel: 'Crocodyliform (Eusuchia)',
    diet: 'carnivore',
    lengthMeters: 4.0,
    heightMeters: 0.72,
    weightTonnes: 0.48,
    colors: {
      primary: '#786240',
      secondary: '#453823',
      accent: '#b59259',
      underbelly: '#cfc09e',
      specular: '#967c52',
      eye: '#f59e0b',
    },
    rigTemplate: 'terror_croc',
    description:
      '~4.0m heavily armored North African mangrove crocodyliform with a thick, exceptionally flat skull table and elevated eyes built for ambushing Cenomanian delta prey.',
  },
];

/**
 * Explicitly blocked / excluded non-Cretaceous or non-dinosaur taxa:
 * - Actiosaurus: Late Triassic non-dinosaur taxon — MUST NEVER spawn in Cretaceous sectors.
 * - Aegirosaurus: Late Jurassic (Tithonian) ichthyosaur — MUST NEVER spawn in Cretaceous sectors.
 * - Morganucodon: Late Triassic–Early Jurassic mammaliaform — MUST NEVER spawn in Cretaceous sectors (Purbeckodon represents the youngest Cretaceous survivor).
 */
export const EXCLUDED_NON_CRETACEOUS_TAXA: ReadonlySet<string> = new Set([
  'actiosaurus',
  'aegirosaurus',
  'morganucodon',
  'morganucodonta_triassic',
]);

export const CRETACEOUS_UNIVERSE_SPECIES_MAP: ReadonlyMap<string, CretaceousUniverseRosterEntry> = new Map(
  CRETACEOUS_UNIVERSE_ROSTER.map((entry) => [entry.id, entry])
);

export const GLOBAL_CRETACEOUS_SECTOR_IDS: ReadonlyArray<ExpeditionRegionId> = [
  'anacleto_patagonia',
  'laramidia_cedar_mountain',
  'folkestone_chalk_uk',
  'two_medicine_landslide_butte',
  'two_medicine_bynum',
  'hell_creek_garfield',
  'antlers_atoka_ok',
  'paso_cordova_argentina',
  'burkhant_dornogovi_mn',
  'abdrant_nuru_gobi',
];

const GLOBAL_SECTOR_SET: ReadonlySet<ExpeditionRegionId> = new Set<ExpeditionRegionId>(
  GLOBAL_CRETACEOUS_SECTOR_IDS
);

/**
 * Authentic Australian & Papua New Guinea regions that MUST strictly block
 * any non-Australian dinosaurs (100% Australian/PNG fauna purity).
 */
export const AUTHENTIC_AUSTRALIAN_PNG_REGIONS: ReadonlySet<ExpeditionRegionId> = new Set<ExpeditionRegionId>([
  'eromanga_winton',
  'flat_rocks_victoria',
  'wa_gingin_miria',
  'ediacaran_nilpena',
  'triassic_hawkesbury',
  'jurassic_walloon_talbragar',
  'eocene_tingamarra',
  'pleistocene_australia',
]);

export const CRETACEOUS_SECTOR_REGION_IDS: ReadonlySet<ExpeditionRegionId> = new Set<ExpeditionRegionId>([
  'lost_basin',
  'tremp_basin',
  'aguja_bayou',
  'kem_kem',
  'clearwater_coast',
  'eromanga_winton',
  'zealandia',
  'solomon_islands',
  'flat_rocks_victoria',
  'golmayo_basin',
  'patagonia_neuquen',
  'antarctica_james_ross',
  'wa_gingin_miria',
  'tasman_rift_92ma',
  'north_panthalassa_beringia',
  'anacleto_patagonia',
  'laramidia_cedar_mountain',
  'folkestone_chalk_uk',
  'two_medicine_landslide_butte',
  'two_medicine_bynum',
  'hell_creek_garfield',
  'antlers_atoka_ok',
  'paso_cordova_argentina',
  'burkhant_dornogovi_mn',
  'abdrant_nuru_gobi',
]);

/**
 * Parses approximate Ma bounds from a species' timePeriod / formation string if present.
 */
function extractSpeciesMaBounds(species: Species): { maxMa: number; minMa: number } | null {
  const text = `${species.timePeriod} ${species.formation}`;
  const rangeMatch = text.match(/(\d+(?:\.\d+)?)\s*[–-]\s*(\d+(?:\.\d+)?)\s*Ma/i);
  if (rangeMatch) {
    const a = Number(rangeMatch[1]);
    const b = Number(rangeMatch[2]);
    if (Number.isFinite(a) && Number.isFinite(b)) {
      return { maxMa: Math.max(a, b), minMa: Math.min(a, b) };
    }
  }
  const singleMatch = text.match(/~?(\d+(?:\.\d+)?)\s*Ma/i);
  if (singleMatch) {
    const val = Number(singleMatch[1]);
    if (Number.isFinite(val)) {
      return { maxMa: val, minMa: val };
    }
  }
  return null;
}

/**
 * Strict Era + Origin Purity Filter enforced across SmartSpawner and registry lookups:
 * 1. ONLY Cretaceous species (145.0–66.0 Ma) may spawn in Cretaceous sectors.
 * 2. Authentic Australian/PNG sites NEVER spawn non-Australian Cretaceous Universe dinosaurs.
 * 3. Non-Australian Cretaceous Universe sectors strictly spawn their sector's authentic fauna
 *    (and Laramidia sub-horizons stay separated between Cedar Mountain ~104.5 Ma & Pen ~84 Ma).
 */
export function validateCretaceousSectorSpawn(
  species: Species,
  regionId: ExpeditionRegionId,
  laramidiaSlice?: LaramidiaSliceId,
  worldX?: number,
  worldZ?: number
): boolean {
  if (EXCLUDED_NON_CRETACEOUS_TAXA.has(species.id.toLowerCase())) {
    return false;
  }
  // Multi-biome coastal whitelist for Campylognathoides zitteli covering coastal cliffs,
  // beaches, wetlands, floodplains, and island margins across maritime expeditions.
  if (species.id === 'campylognathoides') {
    if (!CAMPYLOGNATHOIDES_COASTAL_WHITELIST_REGIONS.has(regionId)) return false;
    if (typeof worldX === 'number' && typeof worldZ === 'number') {
      if (regionId === 'eromanga_winton' && classifyUnifiedContinentRegion(worldX, worldZ) === 'canadian_shield_manitoba') {
        const activeHorizon = getActiveSiteStrataHorizon();
        const pz = resolvePuzzleZoneAtWorldPos('eromanga_winton', worldX, worldZ);
        const hSpec = getActiveHorizonSpecForZone(pz, activeHorizon);
        if (
          activeHorizon === 'paleozoic' ||
          hSpec.eraCategory === 'PERMIAN' ||
          hSpec.eraCategory === 'EDIACARAN'
        ) {
          return false;
        }
      }
      return CoastalFlightNetwork.isCoastalBiomeOrMargin(worldX, worldZ, regionId);
    }
    return true;
  }
  const universeEntry = CRETACEOUS_UNIVERSE_SPECIES_MAP.get(species.id);

  // Rule 0A: Fictional multi-era offshore island "Obsidian Caldera" on Unified Map
  // Explicitly permits its curated multi-era fauna (Jurassic + Cretaceous + cross-linked trio)
  // STRICTLY inside the island perimeter — zero bleed into Australia+PNG or Cretaceous continents!
  if (
    regionId === 'eromanga_winton' &&
    typeof worldX === 'number' &&
    typeof worldZ === 'number'
  ) {
    const continentEarly = classifyUnifiedContinentRegion(worldX, worldZ);
    if (continentEarly === 'obsidian_caldera') {
      const sector = getUnifiedCretaceousSectorAt(worldX, worldZ);
      return Boolean(sector && sector.id === 'obsidian_caldera_island' && sector.speciesIds.includes(species.id));
    }
    if (continentEarly === 'redstone_plateau') {
      const sector = getUnifiedCretaceousSectorAt(worldX, worldZ);
      return Boolean(sector && sector.id === 'redstone_plateau_island' && sector.speciesIds.includes(species.id));
    }
  }

  // Rule 0B: Chunk-streamed 600km Suncarved Canyons & Crystal Dunes Desert Island
  // Explicitly permits its curated carnivore-heavy multi-era desert fauna (14 new + existing Allosaurus).
  if (regionId === 'suncarved_canyons') {
    const SUNCARVED_ALLOW = new Set([
      'catenoleimus',
      'elbretornis',
      'caipirasuchus',
      'dentaneosuchus',
      'dzungarisuchus',
      'agilodocodon',
      'borealestes',
      'anurognathus',
      'ceoptera',
      'arambourgiania',
      'allosaurus',
      'aerosteon',
      'alpkarakush',
      'appalachiosaurus',
      'aegyptosaurus',
      'protoischnurus_axelrodorum',
    ]);
    return SUNCARVED_ALLOW.has(species.id);
  }

  // Site-Authentic Multi-Era Strata Rule (Central SK & Northern MB Shield Corridor):
  // Allows genuinely discovered local Paleozoic (Ordovician/Devonian), Mesozoic (Cretaceous),
  // and Cenozoic (Pleistocene Ice Age) species strictly matched to the active horizon & tile —
  // NEVER mixing eras and NEVER cross-bleeding into Australia or unrelated continents!
  if (
    regionId === 'eromanga_winton' &&
    typeof worldX === 'number' &&
    typeof worldZ === 'number' &&
    classifyUnifiedContinentRegion(worldX, worldZ) === 'canadian_shield_manitoba'
  ) {
    const puzzleZone = resolvePuzzleZoneAtWorldPos('eromanga_winton', worldX, worldZ);
    const horizonSpec = getActiveHorizonSpecForZone(puzzleZone, getActiveSiteStrataHorizon());
    return horizonSpec.speciesIds.includes(species.id);
  }

  // Dedicated Triassic, Jurassic, and Multi-Era Nordic/Paleozoic/Ice-Age Puzzle Zones:
  // Strictly isolated to each zone's active geological horizon — ZERO leakage into Cretaceous biomes!
  if (
    regionId === 'eromanga_winton' &&
    typeof worldX === 'number' &&
    typeof worldZ === 'number'
  ) {
    const continent = classifyUnifiedContinentRegion(worldX, worldZ);
    const earlySector =
      getUnifiedCretaceousSectorAt(worldX, worldZ) ??
      getNearestUnifiedSectorForContinent(worldX, worldZ, continent);
    if (earlySector?.id === 'jagua_lagoon_cuba') {
      return species.id === 'cacibupteryx_caribensis';
    }
    if (earlySector) {
      const puzzleZone = resolvePuzzleZoneAtWorldPos('eromanga_winton', worldX, worldZ);
      if (puzzleZone && puzzleZone.id === earlySector.id && puzzleZone.horizonSpecs) {
        const horizonSpec = getActiveHorizonSpecForZone(puzzleZone, getActiveSiteStrataHorizon());
        if (horizonSpec.eraCategory !== 'CRETACEOUS') {
          return horizonSpec.speciesIds.includes(species.id);
        }
      }
    }
  }

  // Rule 0: Cretaceous maps strictly reject any non-Cretaceous species outside 145.0–66.0 Ma.
  if (CRETACEOUS_SECTOR_REGION_IDS.has(regionId)) {
    if (species.era !== 'cretaceous') {
      return false;
    }
    const maBounds = extractSpeciesMaBounds(species);
    if (maBounds && (maBounds.minMa > 145.0 || maBounds.maxMa < 66.0)) {
      return false;
    }
  }

  // Rule 1: Expandable Cretaceous World Continental Atlas coordinate-aware continent isolation
  if (
    regionId === 'eromanga_winton' &&
    typeof worldX === 'number' &&
    typeof worldZ === 'number'
  ) {
    const continent = classifyUnifiedContinentRegion(worldX, worldZ);
    if (continent === 'australia_png') {
      // Heartland stays strictly 100% Australian/PNG fauna ONLY
      if (universeEntry) return false;
      if (species.regionId && !AUTHENTIC_AUSTRALIAN_PNG_REGIONS.has(species.regionId)) {
        return false;
      }
      return true;
    }
    // Outer connected continental sectors strictly allow ONLY their authentic locality species
    const sector =
      getUnifiedCretaceousSectorAt(worldX, worldZ) ??
      getNearestUnifiedSectorForContinent(worldX, worldZ, continent);
    if (!sector) return false;
    return sector.speciesIds.includes(species.id);
  }

  // Rule 2: Authentic Australian & PNG sites keep strictly 100% Australian/PNG fauna.
  if (AUTHENTIC_AUSTRALIAN_PNG_REGIONS.has(regionId)) {
    if (universeEntry) return false;
    if (species.regionId && !AUTHENTIC_AUSTRALIAN_PNG_REGIONS.has(species.regionId)) {
      return false;
    }
  }

  // Rule 3: Dedicated Cretaceous Universe Global Sectors stay 100% isolated by locality & sub-horizon.
  if (GLOBAL_SECTOR_SET.has(regionId)) {
    if (universeEntry?.sectorId !== regionId) return false;
    if (
      regionId === 'laramidia_cedar_mountain' &&
      laramidiaSlice &&
      universeEntry.laramidiaSlice &&
      universeEntry.laramidiaSlice !== laramidiaSlice
    ) {
      return false;
    }
    return true;
  }

  return true;
}
