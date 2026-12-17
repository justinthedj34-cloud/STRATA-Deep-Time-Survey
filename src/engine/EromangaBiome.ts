// ============================================================================
// AUSTRALIA · CRETACEOUS CONTINENT (130–94 Ma) — Dynamic Paleogeography State
// Unified 8000m × 8000m (-4000..+4000) Cretaceous Australia in true compass layout:
//   - W (Far West):  Western Australia · Broome Sandstone Tropical Coast & Trackways (~130 Ma)
//   - NW:            Northern Territory · Darwin Coastal Inland Sea Edge & Trackways (~118–112 Ma)
//   - NE / E:        Queensland · Richmond, Winton Floodplain & Whitsunday Volcanic Arc (~112–94 Ma)
//   - SW:            South Australia · Coober Pedy Bulldog Shale & Cold ~70° S Opal Sea (~120–108 Ma)
//   - SE:            New South Wales · Lightning Ridge / Griman Creek Opal Lagoons (~105–98 Ma)
//   - S-SE (below NSW): Victoria · Dinosaur Cove & Wonthaggi Antarctic Polar Rift (~126–113 Ma)
//   - N (Top-Center): Papua New Guinea · Northern Australian Shelf, Wahgi/Ieru/Mullens Reefs (STRICT ZERO DINOSAURS! ~115–90 Ma)
// ============================================================================

import {
  getActiveHorizonSpecForZone,
  getActiveSiteStrataHorizon,
  resolvePuzzleZoneAtWorldPos,
} from './PrehistoricEarthAtlas';

export type EromangaTimeSliceId = 'albian_high_sea' | 'winton_regression';
export type EromangaSliceId = EromangaTimeSliceId;
export type EromangaStateId = 'wa' | 'nt' | 'qld' | 'sa' | 'nsw' | 'vic' | 'tas' | 'png';
export type PngSubSectorId = 'wahgi_slope' | 'ieru_chim_reef' | 'mullens_wapenamanda';
export type WaSubBasinId = 'broome' | 'carnarvon' | 'perth';
export type QldSubBasinId = 'richmond_winton' | 'laura_cape_york' | 'maryborough';

export interface EromangaTimeSliceSpec {
  id: EromangaTimeSliceId;
  shortLabel: string;
  title: string;
  ageLabel: string;
  seaLevelDeltaM: number; // Applied onto Eromanga terrain relief (positive = higher sea flooding lowlands)
  floodOffsetM: number; // Alias for RealWorldDEMTerrain flood offset
  treeDensityScale: number;
  summary: string;
}
export type EromangaSliceSpec = EromangaTimeSliceSpec;

export interface EromangaStateSpec {
  id: EromangaStateId;
  code: string;
  name: string;
  quadrantLabel: string;
  mapCornerLabel: string;
  gpsLabel: string;
  formationLabel: string;
  campId: string;
  accentHex: string;
  climateZone: 'tropical' | 'warm_temperate' | 'cold_marine' | 'subpolar' | 'polar_rift' | 'polar_rainforest';
}

export interface ExpandableAtlasBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  widthM: number;
  heightM: number;
  halfM: number;
}

export type UnifiedContinentId =
  | 'australia_png'
  | 'patagonia'
  | 'antarctica'
  | 'mongolia_gobi'
  | 'east_asia_jehol'
  | 'uk_chalk'
  | 'north_africa_tethys'
  | 'north_america_laramidia'
  | 'canadian_shield_manitoba'
  | 'obsidian_caldera'
  | 'redstone_plateau';

export type RedstonePlateauSubBiomeId =
  | 'tropical_beach'
  | 'tidal_mudflats'
  | 'redstone_cliffs'
  | 'jungle_plateau'
  | 'jurassic_canyon_pocket';

export type ObsidianCalderaSubBiomeId =
  | 'warm_jungle'
  | 'humid_swamp'
  | 'tropical_lagoon'
  | 'volcanic_crater';

export interface ObsidianCalderaWaterZone {
  id: 'ocean_inlet' | 'geothermal_spring' | 'peat_swamp' | 'freshwater_pool';
  name: string;
  x: number;
  z: number;
  radius: number;
  surfaceY: number;
  bedY: number;
  drinkable: boolean;
  isSaltwater: boolean;
  colorHex: number;
}

/**
 * Single source of truth for the fictional multi-era offshore volcanic island
 * "OBSIDIAN CALDERA · 100KM EXPEDITION SECTOR" placed cleanly in open SE Tasman Sea
 * waters of the Expandable Continental Atlas (zero overlap with Australia+PNG, Redstone Plateau, or Americas).
 */
export const OBSIDIAN_CALDERA_CONFIG = {
  centerX: 4950,
  centerZ: 4450,
  radiusM: 880,
  campX: 4965,
  campZ: 4425,
  waterZones: [
    {
      id: 'ocean_inlet',
      name: 'Deep Sapphire Ocean Inlet',
      x: 5250,
      z: 4450,
      radius: 145,
      surfaceY: -1.0,
      bedY: -12.5,
      drinkable: false,
      isSaltwater: true,
      colorHex: 0x0b4f8a,
    },
    {
      id: 'geothermal_spring',
      name: 'Geothermal Sulfur-Emerald Spring',
      x: 4830,
      z: 4290,
      radius: 82,
      surfaceY: 10.4,
      bedY: 7.0,
      drinkable: false,
      isSaltwater: false,
      colorHex: 0x26b58c,
    },
    {
      id: 'peat_swamp',
      name: 'Amber Peat-Swamp Lagoon',
      x: 5045,
      z: 4670,
      radius: 112,
      surfaceY: 3.4,
      bedY: 0.7,
      drinkable: false,
      isSaltwater: false,
      colorHex: 0x8d5b24,
    },
    {
      id: 'freshwater_pool',
      name: 'Crystal-Clear Tropical Freshwater Pool',
      x: 4755,
      z: 4575,
      radius: 74,
      surfaceY: 8.2,
      bedY: 5.0,
      drinkable: true,
      isSaltwater: false,
      colorHex: 0x24b9d8,
    },
  ] as ReadonlyArray<ObsidianCalderaWaterZone>,
} as const;

export function isInsideObsidianCaldera(x: number, z: number, marginM = 80): boolean {
  const dx = x - OBSIDIAN_CALDERA_CONFIG.centerX;
  const dz = z - OBSIDIAN_CALDERA_CONFIG.centerZ;
  const r = OBSIDIAN_CALDERA_CONFIG.radiusM + marginM;
  return dx * dx + dz * dz <= r * r;
}

export function getObsidianCalderaWaterZoneAt(x: number, z: number): ObsidianCalderaWaterZone | null {
  if (!isInsideObsidianCaldera(x, z, 120)) return null;
  for (let i = 0; i < OBSIDIAN_CALDERA_CONFIG.waterZones.length; i++) {
    const wz = OBSIDIAN_CALDERA_CONFIG.waterZones[i];
    const d = Math.hypot(x - wz.x, z - wz.z);
    if (d <= wz.radius + 10) return wz;
  }
  return null;
}

export function classifyObsidianCalderaSubBiome(x: number, z: number): ObsidianCalderaSubBiomeId {
  const dx = x - OBSIDIAN_CALDERA_CONFIG.centerX;
  const dz = z - OBSIDIAN_CALDERA_CONFIG.centerZ;
  const dist = Math.hypot(dx, dz);
  const peat = OBSIDIAN_CALDERA_CONFIG.waterZones[2];
  if (Math.hypot(x - peat.x, z - peat.z) < 250 || (dz > 140 && dx > -120 && dist < 700)) {
    return 'humid_swamp';
  }
  const inlet = OBSIDIAN_CALDERA_CONFIG.waterZones[0];
  if (Math.hypot(x - inlet.x, z - inlet.z) < 230 || dist > 620) {
    return 'tropical_lagoon';
  }
  const geo = OBSIDIAN_CALDERA_CONFIG.waterZones[1];
  if (Math.hypot(x - geo.x, z - geo.z) < 165 || (dx < -90 && dz < -60 && dist < 560)) {
    return 'volcanic_crater';
  }
  return 'warm_jungle';
}

/**
 * Single source of truth for the East-Side 50km-compressed-scale tropical island
 * "REDSTONE PLATEAU & CANYON ISLAND · 50KM EXPEDITION SECTOR" placed in open East
 * tropical waters of the Unified Cretaceous World Map (zero overlap with Australia,
 * Coahuila MX, or Obsidian Caldera).
 */
export const REDSTONE_PLATEAU_CONFIG = {
  centerX: 4350,
  centerZ: 1550,
  radiusM: 620,
  campX: 3965,
  campZ: 1565,
  mudflatsCenterX: 4005,
  mudflatsCenterZ: 1795,
  mudflatsRadius: 195,
  jurassicPocketX: 4430,
  jurassicPocketZ: 1510,
  jurassicPocketRadius: 215,
} as const;

export function isInsideRedstonePlateau(x: number, z: number, marginM = 80): boolean {
  const dx = x - REDSTONE_PLATEAU_CONFIG.centerX;
  const dz = z - REDSTONE_PLATEAU_CONFIG.centerZ;
  const r = REDSTONE_PLATEAU_CONFIG.radiusM + marginM;
  return dx * dx + dz * dz <= r * r;
}

export function classifyRedstonePlateauSubBiome(x: number, z: number): RedstonePlateauSubBiomeId {
  const dx = x - REDSTONE_PLATEAU_CONFIG.centerX;
  const dz = z - REDSTONE_PLATEAU_CONFIG.centerZ;
  const dist = Math.hypot(dx, dz);

  // Middle Jurassic Canyon Pocket carved into the central red-rock canyon field (strictly hosts Ozraptor)
  const dPocket = Math.hypot(
    x - REDSTONE_PLATEAU_CONFIG.jurassicPocketX,
    z - REDSTONE_PLATEAU_CONFIG.jurassicPocketZ
  );
  const canyonRibbon = Math.abs(dz - Math.sin(dx * 0.0085) * 62);
  if (dPocket < REDSTONE_PLATEAU_CONFIG.jurassicPocketRadius && canyonRibbon < 95) {
    return 'jurassic_canyon_pocket';
  }

  // Glistening SW coastal tidal mudflats & dark wet silt banks
  const dMud = Math.hypot(
    x - REDSTONE_PLATEAU_CONFIG.mudflatsCenterX,
    z - REDSTONE_PLATEAU_CONFIG.mudflatsCenterZ
  );
  if (dMud < REDSTONE_PLATEAU_CONFIG.mudflatsRadius) {
    return 'tidal_mudflats';
  }

  // Outer warm tropical beach ring
  if (dist > 455) {
    return 'tropical_beach';
  }

  // Stratified sandstone & red-sand canyon cliffs rimming the central plateau
  if (dist > 345 || (canyonRibbon >= 58 && canyonRibbon < 122 && dx > -340 && dx < 280)) {
    return 'redstone_cliffs';
  }

  return 'jungle_plateau';
}

export interface UnifiedCretaceousSectorSpec {
  id: string;
  title: string;
  shortName: string;
  continent: Exclude<UnifiedContinentId, 'australia_png'>;
  anchorX: number;
  anchorZ: number;
  radiusM: number;
  lat: number;
  lon: number;
  ageLabel: string;
  formationLabel: string;
  accentHex: string;
  speciesIds: ReadonlyArray<string>;
  /** True for marine shelves, coastal bays, islands & seaway margins; false for inland deserts & continental interiors */
  hasOcean: boolean;
  /** Authentic real-world sector baseline elevation (m ASL) displayed on GPS HUD while 3D worldY normalizes locally */
  baselineASL?: number;
}

const INLAND_CRETACEOUS_SECTOR_IDS: ReadonlySet<string> = new Set([
  'adamantina_brazil',
  'marilia_bauru_brazil',
  'anacleto_patagonia',
  'paso_cordova_argentina',
  'patagonia_neuquen',
  'allen_patagonia_ar',
  'huincul_el_chocon_ar',
  'huincul_pueblo_blanco_ar',
  'cerro_barcino_chubut_ar',
  'goio_ere_caiua_br',
  'ischigualasto_san_juan_ar',
  'bajo_de_la_carpa_rn_ar',
  'candeleros_la_buitrera_ar',
  'burkhant_dornogovi_mn',
  'abdrant_nuru_gobi',
  'nemegt_bugin_tsav_mn',
  'altan_uul_nemegt_mn',
  'bissekty_kyzylkum_uz',
  'khuren_dukh_choir_mn',
  'djadokhta_ukhaa_tolgod_mn',
  'hermiin_tsav_gobi_mn',
  'jehol_chaoyang_cn',
  'wangshi_zhucheng_cn',
  'yixian_jehol_lakes_cn',
  'xiaoxiong_linhai_cn',
  'fengjiahe_yongren_yunnan_cn',
  'lufeng_basin_yunnan_cn',
  'xiashaximiao_dazhou_sichuan_cn',
  'shangshaximiao_chongqing_cn',
  'hell_creek_garfield',
  'two_medicine_bynum',
  'two_medicine_landslide_butte',
  'two_medicine_upper_mt_usa',
  'laramidia_cedar_mountain',
  'wahweap_grand_staircase_ut',
  'dinosaur_park_alberta_ca',
  'nugget_sandstone_utah_usa',
  'chinle_petrified_forest_az_usa',
  'kirtland_bisti_nm_usa',
  'cerro_huerta_coahuila_mx',
  'lano_trevino_spain',
  'lo_hueco_cuenca_spain',
  'wessex_isle_of_wight_uk',
  'weald_smokejacks_surrey_uk',
  'ragunda_indalsalven_se',
  'kihnio_suomenselka_fi',
  'kangasniemi_savonia_fi',
  'kolchugino_moscow_ru',
  'kukmor_vyatka_kama_ru',
  'evenkia_tunguska_traps_ru',
  'nasielsk_mazovia_pl',
  'subacius_panevezys_lt',
]);

type RawUnifiedCretaceousSectorSpec = Omit<UnifiedCretaceousSectorSpec, 'hasOcean'> & {
  hasOcean?: boolean;
};

/**
 * Connected outer continental sectors surrounding the Australia+PNG heartland
 * across the dynamically expandable Cretaceous World Continental Atlas.
 * Wide ocean straits separate every continent so zero regions or labels overlap.
 */
const RAW_UNIFIED_CRETACEOUS_SECTORS: ReadonlyArray<RawUnifiedCretaceousSectorSpec> = [
  // FAR SW CONTINENT -> South America (Brazil Bauru Basin & Patagonia Argentina — wide ocean strait SW of WA Perth)
  {
    id: 'adamantina_brazil',
    title: 'Adamantina · Flórida Paulista, São Paulo, Brazil',
    shortName: 'Adamantina BR',
    continent: 'patagonia',
    anchorX: -7450,
    anchorZ: 3450,
    radiusM: 660,
    lat: -21.6147,
    lon: -51.1736,
    ageLabel: '~75 Ma',
    formationLabel: 'Adamantina Formation · Bauru Basin, São Paulo',
    accentHex: '#d97706',
    speciesIds: ['adamantisaurus', 'protoischnurus_axelrodorum'],
  },
  {
    id: 'marilia_bauru_brazil',
    title: 'Marília / Adamantina · São Paulo, Brazil',
    shortName: 'Marília BR',
    continent: 'patagonia',
    anchorX: -6150,
    anchorZ: 3650,
    radiusM: 520,
    lat: -22.3127,
    lon: -50.0302,
    ageLabel: '~80 Ma',
    formationLabel: 'Adamantina & Marília Formations · Bauru Basin, Brazil',
    accentHex: '#b45309',
    speciesIds: ['adamantinasuchus', 'protoischnurus_axelrodorum'],
  },
  {
    id: 'anacleto_patagonia',
    title: 'Anacleto Patagonia · Argentina',
    shortName: 'Anacleto AR',
    continent: 'patagonia',
    anchorX: -7150,
    anchorZ: 5250,
    radiusM: 760,
    lat: -38.67,
    lon: -68.0,
    ageLabel: '~83–80 Ma',
    formationLabel: 'Anacleto Formation · Río Negro',
    accentHex: '#f97316',
    speciesIds: ['abelisaurus'],
  },
  {
    id: 'paso_cordova_argentina',
    title: 'Paso Córdova · Río Negro, Argentina',
    shortName: 'Paso Córdova AR',
    continent: 'patagonia',
    anchorX: -5750,
    anchorZ: 6150,
    radiusM: 720,
    lat: -39.1119,
    lon: -67.6264,
    ageLabel: '~85 Ma',
    formationLabel: 'Bajo de la Carpa Formation',
    accentHex: '#ea580c',
    speciesIds: ['achillesaurus'],
  },
  {
    id: 'patagonia_neuquen',
    title: 'Patagonia Neuquén · Argentina',
    shortName: 'Neuquén AR',
    continent: 'patagonia',
    anchorX: -8250,
    anchorZ: 6450,
    radiusM: 800,
    lat: -39.2,
    lon: -68.9,
    ageLabel: '~98–94 Ma',
    formationLabel: 'Huincul & Candeleros Formations',
    accentHex: '#fb923c',
    speciesIds: ['argentinosaurus', 'giganotosaurus', 'buitreraptor', 'araripesuchus'],
  },
  {
    id: 'allen_patagonia_ar',
    title: 'Allen Formation · Cerro de Guerra, Argentina',
    shortName: 'Allen FM AR',
    continent: 'patagonia',
    anchorX: -4450,
    anchorZ: 6650,
    radiusM: 600,
    lat: -39.4633,
    lon: -67.3268,
    ageLabel: '~71 Ma',
    formationLabel: 'Allen Formation · Cerro de Guerra, Patagonia',
    accentHex: '#f59e0b',
    speciesIds: ['aerotitan'],
  },
  {
    id: 'huincul_el_chocon_ar',
    title: 'Huincul Fm · Villa El Chocón, Neuquén (Argentina)',
    shortName: 'El Chocón AR',
    continent: 'patagonia',
    anchorX: -9450,
    anchorZ: 5150,
    radiusM: 520,
    lat: -39.261,
    lon: -68.7843,
    ageLabel: '~95 Ma',
    formationLabel: 'Huincul Formation · Villa El Chocón, Neuquén (Argentina)',
    accentHex: '#c27848',
    speciesIds: ['choconsaurus_baileywillisi', 'cienciargentina_sanchezi'],
  },
  {
    id: 'huincul_pueblo_blanco_ar',
    title: 'Huincul Fm · Pueblo Blanco, Río Negro (Argentina)',
    shortName: 'Pueblo Blanco AR',
    continent: 'patagonia',
    anchorX: -9650,
    anchorZ: 6850,
    radiusM: 540,
    lat: -39.4,
    lon: -69.0,
    ageLabel: '~94 Ma',
    formationLabel: 'Huincul Formation · Pueblo Blanco, Río Negro (Argentina)',
    accentHex: '#b45309',
    speciesIds: ['chucarosaurus_diripienda'],
  },
  {
    id: 'cerro_barcino_chubut_ar',
    title: 'Cerro Barcino Fm · Paso de Indios, Chubut (Argentina)',
    shortName: 'Paso de Indios AR',
    continent: 'patagonia',
    anchorX: -7250,
    anchorZ: 7950,
    radiusM: 540,
    lat: -43.8644,
    lon: -69.0466,
    ageLabel: '~105 Ma',
    formationLabel: 'Cerro Barcino Formation · Paso de Indios, Chubut (Argentina)',
    accentHex: '#65a30d',
    speciesIds: ['chubutisaurus_insignis'],
  },
  // FAR SOUTH POLAR CONTINENT -> James Ross Island, Antarctica (~72 Ma Snow Hill Island Fm)
  {
    id: 'antarctica_james_ross_polar',
    title: 'James Ross Island · Snow Hill Antarctica',
    shortName: 'James Ross AQ',
    continent: 'antarctica',
    anchorX: -1450,
    anchorZ: 6850,
    radiusM: 780,
    lat: -63.9,
    lon: -57.9,
    ageLabel: '~72 Ma',
    formationLabel: 'Snow Hill Island Formation · James Ross Island, Antarctica',
    accentHex: '#7dd3fc',
    speciesIds: ['antarctopelta', 'antarcticavis', 'imperobator', 'trinisaura', 'vegavis'],
  },
  // FAR NORTH-NW CONTINENT -> Asia (Mongolia Gobi, Uzbekistan & East Asia China)
  {
    id: 'burkhant_dornogovi_mn',
    title: 'Burkhant · Dornogovi, Mongolia',
    shortName: 'Burkhant MN',
    continent: 'mongolia_gobi',
    anchorX: -4050,
    anchorZ: -4650,
    radiusM: 680,
    lat: 44.34,
    lon: 109.8591,
    ageLabel: '~92 Ma',
    formationLabel: 'Bayan Shireh Formation',
    accentHex: '#ef4444',
    speciesIds: ['achillobator'],
  },
  {
    id: 'abdrant_nuru_gobi',
    title: 'Abdrant Nuru · Gobi Desert, Mongolia',
    shortName: 'Abdrant Nuru MN',
    continent: 'mongolia_gobi',
    anchorX: -5450,
    anchorZ: -4150,
    radiusM: 680,
    lat: 44.5233,
    lon: 103.155,
    ageLabel: '~80 Ma',
    formationLabel: 'Alagteeg Formation · Gobi',
    accentHex: '#f59e0b',
    speciesIds: ['abdarainurus'],
  },
  {
    id: 'nemegt_bugin_tsav_mn',
    title: 'Nemegt · Bugin Tsav, Gobi, Mongolia',
    shortName: 'Nemegt MN',
    continent: 'mongolia_gobi',
    anchorX: -4750,
    anchorZ: -6450,
    radiusM: 660,
    lat: 43.8564,
    lon: 100.0189,
    ageLabel: '~70 Ma',
    formationLabel: 'Nemegt Formation · Bugin Tsav, Gobi',
    accentHex: '#dc2626',
    speciesIds: ['adasaurus'],
  },
  {
    id: 'altan_uul_nemegt_mn',
    title: 'Altan Uul · Nemegt, Gobi, Mongolia',
    shortName: 'Altan Uul MN',
    continent: 'mongolia_gobi',
    anchorX: -3650,
    anchorZ: -7050,
    radiusM: 520,
    lat: 43.5,
    lon: 101.0,
    ageLabel: '~70 Ma',
    formationLabel: 'Nemegt Formation · Altan Uul Wet Riverbanks',
    accentHex: '#4ade80',
    speciesIds: ['altanulia'],
  },
  {
    id: 'bissekty_kyzylkum_uz',
    title: 'Kyzylkum / Bissekty · Dzhyrakuduk, Uzbekistan',
    shortName: 'Bissekty UZ',
    continent: 'mongolia_gobi',
    anchorX: -5550,
    anchorZ: -5350,
    radiusM: 500,
    lat: 42.1,
    lon: 62.7,
    ageLabel: '~91 Ma',
    formationLabel: 'Bissekty Formation · Kyzylkum Riverbanks, Uzbekistan',
    accentHex: '#65a30d',
    speciesIds: ['aralobatrachus'],
  },
  {
    id: 'khuren_dukh_choir_mn',
    title: 'Khuren Dukh Fm · Choir, Govisümber (Mongolia)',
    shortName: 'Choir MN',
    continent: 'mongolia_gobi',
    anchorX: -4950,
    anchorZ: -7850,
    radiusM: 500,
    lat: 45.9,
    lon: 108.4,
    ageLabel: '~105 Ma',
    formationLabel: 'Khuren Dukh Formation · Choir Basin, Mongolia',
    accentHex: '#ca8a04',
    speciesIds: ['choyrodon_barsboldi'],
  },
  // EAST ASIA -> Jehol (Liaoning), Wangshi (Shandong) & Xiaoxiong (Zhejiang)
  {
    id: 'jehol_chaoyang_cn',
    title: 'Jehol · Chaoyang, Liaoning, China',
    shortName: 'Jehol CN',
    continent: 'east_asia_jehol',
    anchorX: -2450,
    anchorZ: -6150,
    radiusM: 560,
    lat: 41.5703,
    lon: 120.4586,
    ageLabel: '~122–121 Ma',
    formationLabel: 'Yixian & Jiufotang Formations · Jehol Group · Chaoyang Lakeside',
    accentHex: '#38bdf8',
    speciesIds: ['jixiangornis', 'boreopterus_cuiae', 'chuanqilong_chaoyangensis', 'beipiaosaurus_inexpectus', 'oregramma_illecebrosa'],
  },
  {
    id: 'wangshi_zhucheng_cn',
    title: 'Wangshi Group · Zhucheng, Shandong (China)',
    shortName: 'Zhucheng CN',
    continent: 'east_asia_jehol',
    anchorX: -1250,
    anchorZ: -4550,
    radiusM: 480,
    lat: 35.995,
    lon: 119.4101,
    ageLabel: '~73 Ma',
    formationLabel: 'Wangshi Group · Zhucheng Floodplain, Shandong (China)',
    accentHex: '#d97706',
    speciesIds: ['chingkankousaurus_fragilis'],
  },
  {
    id: 'yixian_jehol_lakes_cn',
    title: 'Yixian Lakes · Jehol Biota, Liaoning (China)',
    shortName: 'Yixian Lakes CN',
    continent: 'east_asia_jehol',
    anchorX: -1250,
    anchorZ: -5850,
    radiusM: 480,
    lat: 41.533,
    lon: 121.239,
    ageLabel: '~124.6 Ma',
    formationLabel: 'Yixian Formation · Jehol Forested Freshwater Lakes (Liaoning, China)',
    accentHex: '#0ea5e9',
    speciesIds: ['boreopterus_cuiae', 'jixiangornis', 'bolong_yixianensis', 'oregramma_illecebrosa'],
  },
  {
    id: 'xiaoxiong_linhai_cn',
    title: 'Xiaoxiong · Linhai, Zhejiang, China',
    shortName: 'Linhai CN',
    continent: 'east_asia_jehol',
    anchorX: -2350,
    anchorZ: -4750,
    radiusM: 540,
    lat: 28.8585,
    lon: 121.145,
    ageLabel: '~82 Ma',
    formationLabel: 'Tangshang / Xiaoxiong Formation · Zhejiang Hills',
    accentHex: '#fb923c',
    speciesIds: ['yandangornis'],
  },
  // FAR WEST / NW CONTINENT -> Europe (UK, Germany, Romania, Spain) & North Africa (Egypt)
  {
    id: 'folkestone_chalk_uk',
    title: 'Folkestone Chalk · Kent, UK',
    shortName: 'Folkestone UK',
    continent: 'uk_chalk',
    anchorX: -7850,
    anchorZ: -6250,
    radiusM: 700,
    lat: 51.0817,
    lon: 1.1803,
    ageLabel: '~100–94 Ma',
    formationLabel: 'Folkestone Chalk & Lower Chalk',
    accentHex: '#a3e635',
    speciesIds: ['acanthopholis'],
  },
  {
    id: 'cambridge_greensand_uk',
    title: 'Cambridge Greensand · Cambridgeshire, UK',
    shortName: 'Cambridge UK',
    continent: 'uk_chalk',
    anchorX: -8250,
    anchorZ: -4850,
    radiusM: 540,
    lat: 52.205,
    lon: 0.1225,
    ageLabel: '~102 Ma',
    formationLabel: 'Cambridge Greensand · Chalk Coastline',
    accentHex: '#60a5fa',
    speciesIds: ['aerodraco', 'camposipterus_nasutus'],
  },
  {
    id: 'cremlingen_speeton_shelf',
    title: 'Cremlingen / Speeton Marine Shelf · Germany/UK',
    shortName: 'Speeton Sea DE/UK',
    continent: 'uk_chalk',
    anchorX: -6450,
    anchorZ: -6850,
    radiusM: 560,
    lat: 52.2489,
    lon: 10.6542,
    ageLabel: '~129 Ma',
    formationLabel: 'Speeton Clay & Lower Saxony Marine Shelf',
    accentHex: '#06b6d4',
    speciesIds: ['acamptonectes'],
  },
  {
    id: 'purbeck_swanage_uk',
    title: 'Purbeck / Swanage · Dorset, UK',
    shortName: 'Purbeck UK',
    continent: 'uk_chalk',
    anchorX: -8150,
    anchorZ: -1950,
    radiusM: 540,
    lat: 50.6097,
    lon: -2.0002,
    ageLabel: '~142 Ma',
    formationLabel: 'Purbeck Limestone Group · Freshwater Lagoons',
    accentHex: '#84cc16',
    speciesIds: ['apricosiren', 'purbeckodon'],
  },
  {
    id: 'lano_trevino_spain',
    title: 'Laño Quarry · Treviño, Spain',
    shortName: 'Laño ES',
    continent: 'uk_chalk',
    anchorX: -8250,
    anchorZ: -650,
    radiusM: 480,
    lat: 42.6636,
    lon: -2.6219,
    ageLabel: '~72 Ma',
    formationLabel: 'Laño Beds · Basque-Cantabrian Basin, Spain',
    accentHex: '#10b981',
    speciesIds: ['acynodon'],
  },
  {
    id: 'lo_hueco_cuenca_spain',
    title: 'Lo Hueco · Cuenca, Spain',
    shortName: 'Lo Hueco ES',
    continent: 'uk_chalk',
    anchorX: -8250,
    anchorZ: 650,
    radiusM: 480,
    lat: 39.9497,
    lon: -2.0442,
    ageLabel: '~72 Ma',
    formationLabel: 'Villalba de la Sierra Formation · Lo Hueco Swamp, Spain',
    accentHex: '#059669',
    speciesIds: ['agaresuchus'],
  },
  // NORTH AFRICA / TETHYS MARGIN -> Bahariya Oasis, Egypt (south of Iberia across Mediterranean Tethys)
  {
    id: 'bahariya_oasis_egypt',
    title: 'Bahariya Oasis · Gebel el Dist, Egypt',
    shortName: 'Bahariya EG',
    continent: 'north_africa_tethys',
    anchorX: -8150,
    anchorZ: 2150,
    radiusM: 520,
    lat: 28.4311,
    lon: 28.9247,
    ageLabel: '~97 Ma',
    formationLabel: 'Bahariya Formation · Gebel el Dist Mangroves, Egypt',
    accentHex: '#d97706',
    speciesIds: ['aegyptosuchus'],
  },
  {
    id: 'sebes_hateg_romania',
    title: 'Sebeș · Hațeg Island, Transylvania, Romania',
    shortName: 'Hațeg RO',
    continent: 'uk_chalk',
    anchorX: -7950,
    anchorZ: -3350,
    radiusM: 580,
    lat: 45.9876,
    lon: 23.5562,
    ageLabel: '~69 Ma',
    formationLabel: 'Sebeș Formation · Hațeg Island, Transylvania',
    accentHex: '#c084fc',
    speciesIds: ['balaur'],
  },
  {
    id: 'rybushka_shelf_russia',
    title: 'Rybushka Shelf · Malaya Serdoba, Penza/Saratov (Russia)',
    shortName: 'Rybushka RU',
    continent: 'uk_chalk',
    anchorX: -6750,
    anchorZ: -4450,
    radiusM: 480,
    lat: 52.4664,
    lon: 44.9528,
    ageLabel: '~78 Ma',
    formationLabel: 'Rybushka Formation · Campanian Marine Shelf & Phosphorite Coast (Russia)',
    accentHex: '#b45309',
    speciesIds: ['bogolubovia_orientalis'],
  },
  {
    id: 'wessex_isle_of_wight_uk',
    title: 'Wessex Fm · Isle of Wight (United Kingdom)',
    shortName: 'Isle of Wight UK',
    continent: 'uk_chalk',
    anchorX: -6750,
    anchorZ: -2150,
    radiusM: 500,
    lat: 50.648,
    lon: -1.435,
    ageLabel: '~125 Ma',
    formationLabel: 'Wessex Formation · Wealden Fern-Conifer Riverbanks, Isle of Wight (UK)',
    accentHex: '#65a30d',
    speciesIds: ['chondrosteosaurus_gigas'],
  },
  // FAR NE / EAST CONTINENT -> North America / Laramidia & Mexico (wide Pacific strait east of Australia & Redstone)
  {
    id: 'hell_creek_garfield',
    title: 'Hell Creek · Garfield County, Montana',
    shortName: 'Hell Creek MT',
    continent: 'north_america_laramidia',
    anchorX: 5450,
    anchorZ: -4750,
    radiusM: 760,
    lat: 47.3208,
    lon: -106.91,
    ageLabel: '~67–66 Ma',
    formationLabel: 'Hell Creek Formation · Jordan MT',
    accentHex: '#f87171',
    speciesIds: [
      'acheroraptor',
      'tyrannosaurus',
      'triceratops',
      'edmontosaurus',
      'ankylosaurus',
      'ornithomimus',
      'champsosaurus',
    ],
  },
  {
    id: 'two_medicine_bynum',
    title: 'Two Medicine · Bynum / Choteau, Montana',
    shortName: 'Bynum MT',
    continent: 'north_america_laramidia',
    anchorX: 6650,
    anchorZ: -5650,
    radiusM: 680,
    lat: 47.9681,
    lon: -112.3164,
    ageLabel: '~79.3 Ma',
    formationLabel: 'Two Medicine Formation · Middle Campanian',
    accentHex: '#34d399',
    speciesIds: ['acristavus'],
  },
  {
    id: 'two_medicine_landslide_butte',
    title: 'Two Medicine · Landslide Butte, Montana',
    shortName: 'Landslide Butte MT',
    continent: 'north_america_laramidia',
    anchorX: 7950,
    anchorZ: -6450,
    radiusM: 760,
    lat: 48.9108,
    lon: -112.642,
    ageLabel: '~74.6 Ma',
    formationLabel: 'Two Medicine Formation · Upper Campanian',
    accentHex: '#fbbf24',
    speciesIds: ['achelousaurus', 'pachyrhinosaurus'],
  },
  {
    id: 'laramidia_cedar_mountain',
    title: 'Cedar Mountain · Utah, USA',
    shortName: 'Cedar Mtn UT',
    continent: 'north_america_laramidia',
    anchorX: 7850,
    anchorZ: -4050,
    radiusM: 780,
    lat: 40.44,
    lon: -109.31,
    ageLabel: '~104.5 Ma',
    formationLabel: 'Cedar Mountain Formation · Utah',
    accentHex: '#22c55e',
    speciesIds: ['abydosaurus'],
  },
  {
    id: 'wahweap_grand_staircase_ut',
    title: 'Wahweap · Grand Staircase, Utah, USA',
    shortName: 'Wahweap UT',
    continent: 'north_america_laramidia',
    anchorX: 6550,
    anchorZ: -2950,
    radiusM: 660,
    lat: 37.5,
    lon: -111.7,
    ageLabel: '~80 Ma',
    formationLabel: 'Wahweap Formation · Grand Staircase, Utah',
    accentHex: '#14b8a6',
    speciesIds: ['adelolophus'],
  },
  {
    id: 'antlers_atoka_ok',
    title: 'Antlers Formation · Atoka County, Oklahoma',
    shortName: 'Antlers OK',
    continent: 'north_america_laramidia',
    anchorX: 7950,
    anchorZ: -1550,
    radiusM: 760,
    lat: 34.3842,
    lon: -96.1275,
    ageLabel: '~112 Ma',
    formationLabel: 'Antlers Formation · Gulf Bayou',
    accentHex: '#eab308',
    speciesIds: ['acrocanthosaurus'],
  },
  {
    id: 'tarrant_texas_usa',
    title: 'Tarrant Formation · Tarrant County, Texas',
    shortName: 'Tarrant TX',
    continent: 'north_america_laramidia',
    anchorX: 8150,
    anchorZ: -250,
    radiusM: 580,
    lat: 32.935,
    lon: -97.0858,
    ageLabel: '~96 Ma',
    formationLabel: 'Tarrant Formation · Gulf Coastal Delta, Texas',
    accentHex: '#0ea5e9',
    speciesIds: ['aetodactylus'],
  },
  {
    id: 'acantholipan_coahuila',
    title: 'Pen Formation · Coahuila, Mexico',
    shortName: 'Coahuila MX',
    continent: 'north_america_laramidia',
    anchorX: 7850,
    anchorZ: 1250,
    radiusM: 680,
    lat: 28.5,
    lon: -102.5,
    ageLabel: '~84 Ma',
    formationLabel: 'Pen Formation · Southern Laramidia',
    accentHex: '#10b981',
    speciesIds: ['acantholipan'],
  },
  {
    id: 'hudspeth_coast_oregon_usa',
    title: 'Hudspeth Coast · Mitchell, Oregon (USA)',
    shortName: 'Hudspeth OR',
    continent: 'north_america_laramidia',
    anchorX: 5150,
    anchorZ: -1750,
    radiusM: 480,
    lat: 44.5668,
    lon: -120.1536,
    ageLabel: '~103 Ma',
    formationLabel: 'Hudspeth Formation · Mitchell, Oregon (Pacific Cliff & Ammonite Shingle Coast)',
    accentHex: '#d97706',
    speciesIds: ['bennettazhia_oregonensis'],
  },
  {
    id: 'jagua_lagoon_cuba',
    title: 'Jagua Lagoon · Viñales Valley, Pinar del Río (Cuba)',
    shortName: 'Jagua Lagoon CU',
    continent: 'north_america_laramidia',
    anchorX: 6250,
    anchorZ: 1450,
    radiusM: 500,
    lat: 22.6692,
    lon: -83.7094,
    ageLabel: 'Late Jurassic · ~156 Ma',
    formationLabel: 'Jagua Formation · Late Jurassic (~158–156 Ma) Tropical Carbonate Lagoon (Cuba)',
    accentHex: '#0d9488',
    speciesIds: [
      'cacibupteryx_caribensis',
      'vinialesaurus_caroli',
      'gallardosaurus_iturraldei',
      'cricosaurus_vignaudi',
      'nesodactylus_hesperius',
    ],
  },
  {
    id: 'greater_antilles_caribbean_seaway',
    title: 'Greater Antilles · Caribbean Seaway (Cuba–Hispaniola–Puerto Rico)',
    shortName: 'Greater Antilles',
    continent: 'north_america_laramidia',
    anchorX: 6850,
    anchorZ: 1750,
    radiusM: 580,
    lat: 21.1302,
    lon: -73.2871,
    ageLabel: '~158–156 Ma / ~29.8–26.5 Ma',
    formationLabel: 'Jagua Fm (Oxfordian, Cuba) & San Sebastián Fm (Oligocene, Puerto Rico)',
    accentHex: '#14b8a6',
    speciesIds: [
      'vinialesaurus_caroli',
      'gallardosaurus_iturraldei',
      'cricosaurus_vignaudi',
      'cacibupteryx_caribensis',
      'nesodactylus_hesperius',
      'aktiogavialis_puertoricensis',
      'priscosiren_atlantica',
      'borikenomys_praecursor',
    ],
  },
  {
    id: 'dinosaur_park_alberta_ca',
    title: 'Dinosaur Park Fm · Brooks Badlands, Alberta (Canada)',
    shortName: 'Dinosaur Park AB',
    continent: 'north_america_laramidia',
    anchorX: 9350,
    anchorZ: -5250,
    radiusM: 520,
    lat: 50.761,
    lon: -111.519,
    ageLabel: '~76 Ma',
    formationLabel: 'Dinosaur Park Formation · Campanian Badlands, Alberta (Canada)',
    accentHex: '#0d9488',
    speciesIds: ['chirostenotes_pergracilis', 'citipes_elegans', 'brachylophosaurus_canadensis'],
  },
  // SE OFFSHORE VOLCANIC ISLAND -> Obsidian Caldera · 100km Multi-Era Tropical Expedition Sector
  {
    id: 'obsidian_caldera_island',
    title: 'Obsidian Caldera · 100km Expedition Sector',
    shortName: 'Obsidian Caldera',
    continent: 'obsidian_caldera',
    anchorX: OBSIDIAN_CALDERA_CONFIG.campX,
    anchorZ: OBSIDIAN_CALDERA_CONFIG.campZ,
    radiusM: 920,
    lat: -32.45,
    lon: 158.85,
    ageLabel: 'Multi-Era · 430–66 Ma',
    formationLabel: 'Obsidian Caldera · Warm Jungle, Humid Swamp & 4-Water Crater',
    accentHex: '#10b981',
    speciesIds: [
      'beelzebufo',
      'zhyraornis',
      'argentinadraco',
      'balaenognathus',
      'adeopapposaurus',
      'adratiklit',
      'adamantisaurus',
      'adasaurus',
      'adelolophus',
      'meganeura_monyi',
      'pulmonoscorpius_kirktonensis',
      'chimerarachne_yingi',
    ],
  },
  // EAST-SIDE 50KM TROPICAL ISLAND -> Redstone Plateau & Canyon Island
  {
    id: 'redstone_plateau_island',
    title: 'Redstone Plateau & Canyon Island · 50km Expedition Sector',
    shortName: 'Redstone Plateau',
    continent: 'redstone_plateau',
    anchorX: REDSTONE_PLATEAU_CONFIG.campX,
    anchorZ: REDSTONE_PLATEAU_CONFIG.campZ,
    radiusM: 760,
    lat: -23.45,
    lon: 156.2,
    ageLabel: 'Cretaceous · Middle Jurassic Pocket',
    formationLabel: 'Redstone Plateau · Stratified Canyon Cliffs, Tidal Mudflats & Mesozoic Jungle',
    accentHex: '#ea580c',
    speciesIds: [
      'feitianius',
      'ozraptor',
      'haliskia',
      'tenuicruris',
      'aerodraco',
      'adelolophus',
      'mongolarachne_jurassica',
    ],
  },
  // FAR NE NORTHERN SHIELD CORRIDOR -> 13-Tile Saskatchewan–Manitoba Puzzle Chain (Multi-Era Strata: Paleozoic / Mesozoic / Cenozoic)
  {
    id: 'fort_a_la_corne_sk',
    title: 'Fort à la Corne · Cretaceous Kimberlite & Amber Delta (Saskatchewan)',
    shortName: 'Fort à la Corne SK',
    continent: 'canadian_shield_manitoba',
    anchorX: 4180,
    anchorZ: -7520,
    radiusM: 420,
    lat: 53.4484,
    lon: -105.3236,
    ageLabel: '~105–92 Ma · Multi-Era',
    formationLabel: 'Fort à la Corne Kimberlite Field & Western Interior Coastal Delta · Amber & Diamond-Bearing Pipes',
    accentHex: '#f59e0b',
    speciesIds: [
      'terminonaris_robusta',
      'pasquiaornis',
      'hesperornis',
      'ichthyornis',
      'xiphactinus',
      'enchodus',
    ],
  },
  {
    id: 'candle_lake_sk',
    title: 'Candle Lake Basin · Unified Coastal Delta (Saskatchewan)',
    shortName: 'Candle Lake SK',
    continent: 'canadian_shield_manitoba',
    anchorX: 4480,
    anchorZ: -7920,
    radiusM: 420,
    lat: 53.815,
    lon: -105.1728,
    ageLabel: '~98–75 Ma · Multi-Era',
    formationLabel: 'Torch River–Candle Lake Coastal Plain · Unified Basin (Auto-Merged North & East Bays)',
    accentHex: '#38bdf8',
    speciesIds: [
      'terminonaris_robusta',
      'pasquiaornis',
      'dolichorhynchops',
      'hesperornis',
      'ichthyornis',
      'enchodus',
    ],
  },
  {
    id: 'bittern_waskesiu_sk',
    title: 'Bittern Lake · Torch–Garden Divide & Waskesiu (Saskatchewan)',
    shortName: 'Bittern · Waskesiu SK',
    continent: 'canadian_shield_manitoba',
    anchorX: 3980,
    anchorZ: -8020,
    radiusM: 400,
    lat: 53.8302,
    lon: -105.5725,
    ageLabel: '~95–75 Ma · Multi-Era',
    formationLabel: 'Waskesiu Upland & Torch–Garden Divide · Cool Conifer Ridges & Seaway Marshes',
    accentHex: '#0ea5e9',
    speciesIds: [
      'terminonaris_robusta',
      'pasquiaornis',
      'hesperornis',
      'ichthyornis',
      'enchodus',
    ],
  },
  {
    id: 'south_montreal_molanosa_sk',
    title: 'South Montreal Lake · Molanosa Corridor (Unified Saskatchewan)',
    shortName: 'Molanosa SK',
    continent: 'canadian_shield_manitoba',
    anchorX: 4260,
    anchorZ: -8440,
    radiusM: 400,
    lat: 54.0238,
    lon: -105.8227,
    ageLabel: '~95–75 Ma · Multi-Era',
    formationLabel: 'Molanosa Headlands & South Montreal Bay · Unified Shoreline Corridor',
    accentHex: '#22d3ee',
    speciesIds: [
      'terminonaris_robusta',
      'pasquiaornis',
      'dolichorhynchops',
      'hesperornis',
      'ichthyornis',
      'enchodus',
    ],
  },
  {
    id: 'west_montreal_uplands_sk',
    title: 'West Montreal Lake Uplands · Boreal Seaway Rim (Saskatchewan)',
    shortName: 'W. Montreal SK',
    continent: 'canadian_shield_manitoba',
    anchorX: 4120,
    anchorZ: -8920,
    radiusM: 400,
    lat: 54.2191,
    lon: -105.9057,
    ageLabel: '~95–75 Ma · Multi-Era',
    formationLabel: 'West Montreal Lake Shield-Edge Bench & Cool Conifer Bluffs',
    accentHex: '#38bdf8',
    speciesIds: [
      'terminonaris_robusta',
      'pasquiaornis',
      'hesperornis',
      'ichthyornis',
      'enchodus',
    ],
  },
  {
    id: 'montreal_lake_sk',
    title: 'Central Montreal Lake · Timber Bay Seaway Margin (Unified SK)',
    shortName: 'Montreal Lake SK',
    continent: 'canadian_shield_manitoba',
    anchorX: 4860,
    anchorZ: -8580,
    radiusM: 430,
    lat: 54.15,
    lon: -105.7,
    ageLabel: '~95–75 Ma · Multi-Era',
    formationLabel: 'Central Montreal Lake & Timber Bay · Western Interior Seaway Margin',
    accentHex: '#38bdf8',
    speciesIds: [
      'tylosaurus_pembinensis',
      'dolichorhynchops',
      'terminonaris_robusta',
      'pasquiaornis',
      'hesperornis',
      'ichthyornis',
      'xiphactinus',
      'enchodus',
    ],
  },
  {
    id: 'narrow_hills_sk',
    title: 'Narrow Hills · Whiteswan–Cub Hills Plateau (Saskatchewan)',
    shortName: 'Narrow Hills SK',
    continent: 'canadian_shield_manitoba',
    anchorX: 5450,
    anchorZ: -8180,
    radiusM: 420,
    lat: 54.2331,
    lon: -104.6539,
    ageLabel: '~95–75 Ma · Multi-Era',
    formationLabel: 'Narrow Hills Esker & Kettle Plateau · Saskatchewan–Manitoba Seaway Bridge',
    accentHex: '#06b6d4',
    speciesIds: [
      'terminonaris_robusta',
      'pasquiaornis',
      'dolichorhynchops',
      'hesperornis',
      'ichthyornis',
      'enchodus',
    ],
  },
  {
    id: 'ruttan_greenstone_mb',
    title: 'Ruttan Greenstone Ridge · Leaf Rapids Corridor (Northern Manitoba)',
    shortName: 'Ruttan Ridge MB',
    continent: 'canadian_shield_manitoba',
    anchorX: 5960,
    anchorZ: -8740,
    radiusM: 430,
    lat: 56.4562,
    lon: -99.6964,
    ageLabel: '~95–75 Ma · Multi-Era',
    formationLabel: 'Rusty Lake Greenstone Belt · VHMS Copper, Sulfur/Sulfide, Lead & Quartz/Flint Outcrops',
    accentHex: '#f97316',
    speciesIds: [
      'tylosaurus_pembinensis',
      'dolichorhynchops',
      'hesperornis',
      'ichthyornis',
      'xiphactinus',
      'enchodus',
    ],
  },
  {
    id: 'moak_lake_mb',
    title: 'Moak Lake · Burntwood Shield Corridor (Unified Northern Manitoba)',
    shortName: 'Moak Lake MB',
    continent: 'canadian_shield_manitoba',
    anchorX: 6560,
    anchorZ: -8260,
    radiusM: 450,
    lat: 55.923,
    lon: -97.5876,
    ageLabel: '~95–75 Ma · Multi-Era',
    formationLabel: 'Burntwood–Moak Shield Lakes · Merged 55.9150° N / 97.5576° W Bay',
    accentHex: '#22d3ee',
    speciesIds: [
      'tylosaurus_pembinensis',
      'dolichorhynchops',
      'hesperornis',
      'ichthyornis',
      'xiphactinus',
      'enchodus',
    ],
  },
  {
    id: 'gauer_chapman_mb',
    title: 'Gauer–Chapman · North Shield Seaway Rim (Northern Manitoba)',
    shortName: 'Gauer–Chapman MB',
    continent: 'canadian_shield_manitoba',
    anchorX: 6540,
    anchorZ: -9060,
    radiusM: 430,
    lat: 56.8088,
    lon: -97.9822,
    ageLabel: '~95–75 Ma · Multi-Era',
    formationLabel: 'Northern Manitoba Granite Shield Headland · Western Interior Seaway',
    accentHex: '#67e8f9',
    speciesIds: [
      'tylosaurus_pembinensis',
      'dolichorhynchops',
      'hesperornis',
      'ichthyornis',
      'xiphactinus',
      'enchodus',
    ],
  },
  {
    id: 'kelsey_split_lake_mb',
    title: 'Kelsey · West Split Lake Inlet (Northern Manitoba)',
    shortName: 'Kelsey · W. Split Lake MB',
    continent: 'canadian_shield_manitoba',
    anchorX: 7340,
    anchorZ: -8220,
    radiusM: 450,
    lat: 56.0429,
    lon: -96.3621,
    ageLabel: '~95–75 Ma · Multi-Era',
    formationLabel: 'Canadian Shield Granite Rapids & Burntwood–Nelson Seaway Inlet · Copper, Iron & Quartz/Flint',
    accentHex: '#06b6d4',
    speciesIds: [
      'tylosaurus_pembinensis',
      'dolichorhynchops',
      'hesperornis',
      'ichthyornis',
      'xiphactinus',
      'enchodus',
    ],
  },
  {
    id: 'south_split_lake_mb',
    title: 'South Split Lake · Pikwitoi-Witchai Shield Arm (Unified Northern MB)',
    shortName: 'South Split Lake MB',
    continent: 'canadian_shield_manitoba',
    anchorX: 7980,
    anchorZ: -7920,
    radiusM: 450,
    lat: 55.9077,
    lon: -96.1727,
    ageLabel: '~95–75 Ma · Multi-Era',
    formationLabel: 'Pikwitonei Gneiss Bluffs & Boreal-Cretaceous Shield Coves · Merged 55.9135° N / 96.0900° W Arm',
    accentHex: '#0ea5e9',
    speciesIds: [
      'tylosaurus_pembinensis',
      'dolichorhynchops',
      'hesperornis',
      'ichthyornis',
      'xiphactinus',
      'enchodus',
    ],
  },
  {
    id: 'ilford_kettle_mb',
    title: 'Ilford–Kettle Seaway Margin · Lower Nelson (Northern Manitoba)',
    shortName: 'Ilford–Kettle MB',
    continent: 'canadian_shield_manitoba',
    anchorX: 8640,
    anchorZ: -8080,
    radiusM: 460,
    lat: 56.0789,
    lon: -95.3588,
    ageLabel: '~95–75 Ma · Multi-Era',
    formationLabel: 'Lower Nelson River · Hudson & Western Interior Seaway Margin · Limestone & Marine Shale Shelf',
    accentHex: '#0284c7',
    speciesIds: [
      'tylosaurus_pembinensis',
      'dolichorhynchops',
      'hesperornis',
      'ichthyornis',
      'xiphactinus',
      'enchodus',
      'protostega_gigas',
      'trinacromerum_kirki',
      'tusoteuthis_longa',
    ],
  },
  // Coast-to-Coast Saskatchewan -> Manitoba Escarpment -> Ontario -> Maine -> Nova Scotia & Maritimes (17 Tiles)
  {
    id: 'delaronde_big_river_sk',
    title: 'Delaronde / Big River Uplands (SK)',
    shortName: 'Delaronde · Big River SK',
    continent: 'canadian_shield_manitoba',
    anchorX: 3020,
    anchorZ: -8080,
    radiusM: 400,
    lat: 53.8823,
    lon: -106.7957,
    ageLabel: '~105–90 Ma · Multi-Era',
    formationLabel: 'Mannville Sandstone & Big River Boreal-Cretaceous Uplands (SK)',
    accentHex: '#38bdf8',
    speciesIds: ['terminonaris_robusta', 'pasquiaornis', 'enchodus'],
  },
  {
    id: 'emma_lake_spruce_home_sk',
    title: 'Emma Lake / Spruce Home (SK)',
    shortName: 'Emma Lake SK',
    continent: 'canadian_shield_manitoba',
    anchorX: 3480,
    anchorZ: -7720,
    radiusM: 390,
    lat: 53.5725,
    lon: -105.9802,
    ageLabel: '~105–90 Ma · Multi-Era',
    formationLabel: 'Prince Albert Conifer-Fern Belt · Mannville Group (SK)',
    accentHex: '#0ea5e9',
    speciesIds: ['terminonaris_robusta', 'pasquiaornis', 'enchodus'],
  },
  {
    id: 'east_prince_albert_forks_sk',
    title: 'East Prince Albert / Forks (SK)',
    shortName: 'E. Prince Albert SK',
    continent: 'canadian_shield_manitoba',
    anchorX: 3760,
    anchorZ: -7360,
    radiusM: 390,
    lat: 53.3874,
    lon: -105.6375,
    ageLabel: '~105–90 Ma · Multi-Era',
    formationLabel: 'Saskatchewan River Forks & Fort à la Corne Approach (SK)',
    accentHex: '#06b6d4',
    speciesIds: ['terminonaris_robusta', 'pasquiaornis', 'enchodus'],
  },
  {
    id: 'wakaw_south_sask_sk',
    title: 'Wakaw / South Saskatchewan Valley (SK)',
    shortName: 'Wakaw Valley SK',
    continent: 'canadian_shield_manitoba',
    anchorX: 3560,
    anchorZ: -6820,
    radiusM: 400,
    lat: 52.6562,
    lon: -106.1761,
    ageLabel: '~95–66 Ma · Multi-Era',
    formationLabel: 'Judith River / Lea Park & Frenchman Cretaceous River Plains (SK)',
    accentHex: '#22d3ee',
    speciesIds: ['terminonaris_robusta', 'pasquiaornis', 'enchodus', 'thescelosaurus_assiniboiensis'],
  },
  {
    id: 'weyburn_souris_sk',
    title: 'Weyburn / Souris Seaway Margin (SE SK)',
    shortName: 'Weyburn · Souris SK',
    continent: 'canadian_shield_manitoba',
    anchorX: 4320,
    anchorZ: -6420,
    radiusM: 420,
    lat: 49.6853,
    lon: -103.3845,
    ageLabel: '~75–66 Ma · Multi-Era',
    formationLabel: 'Bearpaw / Frenchman Western Interior Seaway Flats (SE SK)',
    accentHex: '#14b8a6',
    speciesIds: [
      'tylosaurus_pembinensis',
      'dolichorhynchops',
      'hesperornis',
      'ichthyornis',
      'xiphactinus',
      'enchodus',
      'thescelosaurus_assiniboiensis',
      'placenticeras_meeki',
    ],
  },
  {
    id: 'neepawa_manitoba_escarpment_mb',
    title: 'Neepawa / Manitoba Cretaceous Escarpment (MB)',
    shortName: 'Neepawa Escarpment MB',
    continent: 'canadian_shield_manitoba',
    anchorX: 9320,
    anchorZ: -7620,
    radiusM: 440,
    lat: 50.2291,
    lon: -99.1428,
    ageLabel: '~92–75 Ma · Multi-Era',
    formationLabel: 'Pierre Shale & Favel Formation Escarpment · Western Interior Seaway (MB)',
    accentHex: '#0284c7',
    speciesIds: [
      'tylosaurus_pembinensis',
      'dolichorhynchops',
      'hesperornis',
      'ichthyornis',
      'xiphactinus',
      'enchodus',
      'protostega_gigas',
      'trinacromerum_kirki',
      'tusoteuthis_longa',
    ],
  },
  {
    id: 'lake_superior_slate_islands_on',
    title: 'Lake Superior / Slate Islands Shield (ON)',
    shortName: 'Slate Islands ON',
    continent: 'canadian_shield_manitoba',
    anchorX: 10020,
    anchorZ: -7680,
    radiusM: 440,
    lat: 47.8286,
    lon: -88.2587,
    ageLabel: '~95–75 Ma · Multi-Era',
    formationLabel: 'Canadian Shield Highland & Midcontinent Rift Basalt (ON)',
    accentHex: '#10b981',
    speciesIds: ['appalachiosaurus', 'ichthyornis', 'hesperornis', 'enchodus'],
  },
  {
    id: 'halton_niagara_escarpment_on',
    title: 'Halton / Niagara Escarpment (ON)',
    shortName: 'Niagara Escarpment ON',
    continent: 'canadian_shield_manitoba',
    anchorX: 10720,
    anchorZ: -7380,
    radiusM: 440,
    lat: 43.6045,
    lon: -80.1206,
    ageLabel: '~95–75 Ma · Multi-Era',
    formationLabel: 'Appalachia Dolostone Ridge · Silurian Reef & Ice Age Strata (ON)',
    accentHex: '#34d399',
    speciesIds: ['appalachiosaurus', 'ichthyornis', 'hesperornis', 'enchodus'],
  },
  {
    id: 'small_point_casco_me',
    title: 'Small Point / Casco Coast (Maine, USA)',
    shortName: 'Casco Coast ME',
    continent: 'canadian_shield_manitoba',
    anchorX: 11420,
    anchorZ: -7420,
    radiusM: 430,
    lat: 43.6599,
    lon: -69.8253,
    ageLabel: '~100–75 Ma · Multi-Era',
    formationLabel: 'Cretaceous Atlantic Rocky Coast & Appalachia Headlands (ME)',
    accentHex: '#059669',
    speciesIds: ['appalachiosaurus', 'ichthyornis', 'hesperornis', 'enchodus'],
  },
  {
    id: 'weymouth_st_marys_bay_ns',
    title: "Weymouth · St. Mary's Bay Margin (NS)",
    shortName: "Weymouth · St. Mary's NS",
    continent: 'canadian_shield_manitoba',
    anchorX: 11980,
    anchorZ: -7180,
    radiusM: 390,
    lat: 44.3229,
    lon: -65.9185,
    ageLabel: '~198 Ma · Early Jurassic Fundy Rift',
    formationLabel: "McCoy Brook Formation · Early Jurassic Fundy Rift & St. Mary's Bay (NS)",
    accentHex: '#10b981',
    speciesIds: ['protosuchus_micmac', 'pachygenelus_monus', 'clevosaurus_bairdi'],
  },
  {
    id: 'digby_gut_annapolis_basin_ns',
    title: 'Digby Gut · Annapolis Basin (NS)',
    shortName: 'Digby Gut NS',
    continent: 'canadian_shield_manitoba',
    anchorX: 12160,
    anchorZ: -7660,
    radiusM: 390,
    lat: 44.6463,
    lon: -65.7076,
    ageLabel: '~198 Ma · Early Jurassic Fundy Rift',
    formationLabel: 'McCoy Brook Formation & North Mountain Basalt · Fundy Rift (NS)',
    accentHex: '#14b8a6',
    speciesIds: ['protosuchus_micmac', 'pachygenelus_monus', 'clevosaurus_bairdi'],
  },
  {
    id: 'annapolis_fundy_margin_ns',
    title: 'Annapolis / Fundy Margin (NS)',
    shortName: 'Annapolis · Fundy NS',
    continent: 'canadian_shield_manitoba',
    anchorX: 12640,
    anchorZ: -7820,
    radiusM: 400,
    lat: 44.7707,
    lon: -65.398,
    ageLabel: '~201–75 Ma · Multi-Era',
    formationLabel: 'Bay of Fundy Rift Margin & Appalachia Coastal Forest (NS)',
    accentHex: '#2dd4bf',
    speciesIds: ['appalachiosaurus', 'ichthyornis', 'hesperornis', 'enchodus'],
  },
  {
    id: 'tobeatic_lake_rossignol_ns',
    title: 'Tobeatic · Lake Rossignol Granite Uplands (NS)',
    shortName: 'Tobeatic Uplands NS',
    continent: 'canadian_shield_manitoba',
    anchorX: 12520,
    anchorZ: -7120,
    radiusM: 390,
    lat: 44.249,
    lon: -65.3755,
    ageLabel: '~110–75 Ma · Multi-Era',
    formationLabel: 'South Mountain Batholith Granite Lakes & Meguma Copper-Quartz Ridges (NS)',
    accentHex: '#34d399',
    speciesIds: ['appalachiosaurus', 'ichthyornis', 'hesperornis', 'enchodus'],
  },
  {
    id: 'bridgewater_south_shore_ns',
    title: 'Bridgewater / South Shore Uplands (NS)',
    shortName: 'Bridgewater NS',
    continent: 'canadian_shield_manitoba',
    anchorX: 13060,
    anchorZ: -7320,
    radiusM: 400,
    lat: 44.3871,
    lon: -64.7024,
    ageLabel: '~110–75 Ma · Multi-Era',
    formationLabel: 'Appalachia Granite-Slate Forest · South Shore Uplands (NS)',
    accentHex: '#10b981',
    speciesIds: ['appalachiosaurus', 'ichthyornis', 'hesperornis', 'enchodus'],
  },
  {
    id: 'musquodoboit_chaswood_ns',
    title: 'Musquodoboit / Chaswood Basin (NS)',
    shortName: 'Chaswood Basin NS',
    continent: 'canadian_shield_manitoba',
    anchorX: 13680,
    anchorZ: -7540,
    radiusM: 420,
    lat: 44.6787,
    lon: -63.0935,
    ageLabel: '~135–110 Ma · Multi-Era',
    formationLabel: 'Chaswood Formation · Pinus mundayi & Silica-Kaolin-Lignite River Basin (NS)',
    accentHex: '#f59e0b',
    speciesIds: ['appalachiosaurus', 'ichthyornis', 'hesperornis', 'enchodus'],
  },
  {
    id: 'chignecto_cumberland_coal_ns',
    title: 'Chignecto Isthmus · Cumberland Coal Basin (NS/NB)',
    shortName: 'Chignecto · Joggins NS/NB',
    continent: 'canadian_shield_manitoba',
    anchorX: 13180,
    anchorZ: -8220,
    radiusM: 430,
    lat: 45.838,
    lon: -64.0956,
    ageLabel: '~312 Ma / ~95 Ma · Multi-Era',
    formationLabel: 'Joggins / Cumberland Carboniferous Coal Swamps & Appalachia Lowlands (NS/NB)',
    accentHex: '#eab308',
    speciesIds: ['appalachiosaurus', 'ichthyornis', 'hesperornis', 'enchodus'],
  },
  {
    id: 'northumberland_strait_pei_nb',
    title: 'Northumberland Strait · PEI–Tormentine Redbeds (NB/PEI)',
    shortName: 'Northumberland · PEI NB/PEI',
    continent: 'canadian_shield_manitoba',
    anchorX: 13780,
    anchorZ: -8620,
    radiusM: 430,
    lat: 46.2564,
    lon: -63.8386,
    ageLabel: '~285 Ma / ~95 Ma · Multi-Era',
    formationLabel: 'PEI–Brule Early Permian Brick-Red Sandstone Cliffs & Appalachia Strait (NB/PEI)',
    accentHex: '#ef4444',
    speciesIds: ['appalachiosaurus', 'ichthyornis', 'hesperornis', 'enchodus'],
  },
  // 4 New Cretaceous Localities (Brazil, Mongolia, Kansas, Coahuila)
  {
    id: 'goio_ere_caiua_br',
    title: 'Goio-Erê Fm · Cruzeiro do Oeste, Paraná (Brazil)',
    shortName: 'Caiuá Oasis BR',
    continent: 'patagonia',
    anchorX: -4850,
    anchorZ: 3650,
    radiusM: 500,
    lat: -23.7853,
    lon: -53.0733,
    ageLabel: '~85 Ma',
    formationLabel: 'Goio-Erê Formation · Caiuá Desert Oasis Ponds (Paraná, Brazil)',
    accentHex: '#dc2626',
    speciesIds: ['caiuajara_dobruskii', 'protoischnurus_axelrodorum'],
    hasOcean: false,
    baselineASL: 181.0,
  },
  {
    id: 'djadokhta_ukhaa_tolgod_mn',
    title: 'Djadokhta Fm · Ukhaa Tolgod, Gobi (Mongolia)',
    shortName: 'Ukhaa Tolgod MN',
    continent: 'mongolia_gobi',
    anchorX: -3450,
    anchorZ: -8250,
    radiusM: 500,
    lat: 43.52,
    lon: 101.62,
    ageLabel: '~73 Ma',
    formationLabel: 'Djadokhta Formation · Ukhaa Tolgod Sand Dunes (Gobi, Mongolia)',
    accentHex: '#c2410c',
    speciesIds: ['citipati_osmolskae'],
  },
  {
    id: 'niobrara_chalk_kansas_usa',
    title: 'Niobrara Chalk · Logan County, Kansas (USA)',
    shortName: 'Niobrara KS',
    continent: 'north_america_laramidia',
    anchorX: 9350,
    anchorZ: -2550,
    radiusM: 500,
    lat: 38.91,
    lon: -101.1,
    ageLabel: '~85 Ma',
    formationLabel: 'Niobrara Chalk · Smoky Hill Member, Logan County (Kansas, USA)',
    accentHex: '#eab308',
    speciesIds: ['claosaurus_agilis'],
  },
  {
    id: 'cerro_huerta_coahuila_mx',
    title: 'Cerro Huerta Fm · Porvenir de Jalpa, Coahuila (Mexico)',
    shortName: 'Cerro Huerta MX',
    continent: 'north_america_laramidia',
    anchorX: 9350,
    anchorZ: 1450,
    radiusM: 500,
    lat: 25.565,
    lon: -101.65,
    ageLabel: '~71 Ma',
    formationLabel: 'Cerro Huerta Formation · Difunta Group, Coahuila (Mexico)',
    accentHex: '#b45309',
    speciesIds: ['coahuilaceratops_magnacuerna'],
  },
  // 7 Dedicated Triassic & Jurassic Localities (Strictly Isolated Horizons — ZERO Cretaceous Mix!)
  {
    id: 'nugget_sandstone_utah_usa',
    title: 'Nugget Sandstone · Uintah County, Utah (USA)',
    shortName: 'Nugget Oasis UT',
    continent: 'north_america_laramidia',
    anchorX: 10850,
    anchorZ: -3850,
    radiusM: 500,
    lat: 40.42,
    lon: -109.15,
    ageLabel: 'Late Triassic · ~205 Ma',
    formationLabel: 'Nugget Sandstone · Late Triassic Desert Oasis (Uintah County, Utah)',
    accentHex: '#ea580c',
    speciesIds: ['caelestiventus_hanseni'],
  },
  {
    id: 'chinle_petrified_forest_az_usa',
    title: 'Chinle Fm · Petrified Forest, Arizona (USA)',
    shortName: 'Chinle Forest AZ',
    continent: 'north_america_laramidia',
    anchorX: 10850,
    anchorZ: -2350,
    radiusM: 500,
    lat: 35.075,
    lon: -109.78,
    ageLabel: 'Late Triassic · ~215 Ma',
    formationLabel: 'Chinle Formation · Petrified Forest Araucarioxylon Riverbanks (AZ)',
    accentHex: '#c2410c',
    speciesIds: ['chindesaurus_bryansmalli'],
  },
  {
    id: 'ischigualasto_san_juan_ar',
    title: 'Ischigualasto Fm · San Juan (Argentina)',
    shortName: 'Ischigualasto AR',
    continent: 'patagonia',
    anchorX: -4850,
    anchorZ: 5150,
    radiusM: 500,
    lat: -30.1639,
    lon: -67.8419,
    ageLabel: 'Late Triassic · ~230 Ma',
    formationLabel: 'Ischigualasto Formation · Valley of the Moon (San Juan, Argentina)',
    accentHex: '#a16207',
    speciesIds: ['chromogisaurus_novasi'],
  },
  {
    id: 'fengjiahe_yongren_yunnan_cn',
    title: 'Fengjiahe Fm · Yongren, Yunnan (China)',
    shortName: 'Fengjiahe YN',
    continent: 'east_asia_jehol',
    anchorX: -1250,
    anchorZ: -7450,
    radiusM: 500,
    lat: 26.05,
    lon: 101.67,
    ageLabel: 'Early Jurassic · ~190 Ma',
    formationLabel: 'Fengjiahe Formation · Jinsha River Basin, Yongren (Yunnan, China)',
    accentHex: '#65a30d',
    speciesIds: ['chinshakiangosaurus_chunghoensis'],
  },
  {
    id: 'lufeng_basin_yunnan_cn',
    title: 'Lufeng Basin · Lufeng & Chuanjie Fms, Yunnan (China)',
    shortName: 'Lufeng Basin YN',
    continent: 'east_asia_jehol',
    anchorX: -2450,
    anchorZ: -7650,
    radiusM: 500,
    lat: 25.15,
    lon: 102.07,
    ageLabel: 'Early (~195 Ma) & Middle Jurassic (~165 Ma)',
    formationLabel: 'Lower Lufeng Fm (~195 Ma) & Chuanjie Fm (~165 Ma) · Yunnan (China)',
    accentHex: '#ca8a04',
    speciesIds: ['chuxiongosaurus_lufengensis', 'chuanjiesaurus_anaensis', 'mongolarachne_jurassica'],
  },
  {
    id: 'xiashaximiao_dazhou_sichuan_cn',
    title: 'Xiashaximiao Fm · Xuanhan/Dazhou, Sichuan (China)',
    shortName: 'Dazhou SC',
    continent: 'east_asia_jehol',
    anchorX: -1250,
    anchorZ: -8950,
    radiusM: 500,
    lat: 31.2167,
    lon: 107.5,
    ageLabel: 'Middle Jurassic · ~165 Ma',
    formationLabel: 'Lower Shaximiao (Xiashaximiao) Formation · Sichuan (China)',
    accentHex: '#4d7c0f',
    speciesIds: ['chuandongocoelurus_primitivus', 'mongolarachne_jurassica'],
  },
  {
    id: 'shangshaximiao_chongqing_cn',
    title: 'Shangshaximiao Fm · Chongqing (China)',
    shortName: 'Chongqing CQ',
    continent: 'east_asia_jehol',
    anchorX: -2450,
    anchorZ: -9150,
    radiusM: 500,
    lat: 29.6,
    lon: 106.55,
    ageLabel: 'Late Jurassic · ~158 Ma',
    formationLabel: 'Upper Shaximiao (Shangshaximiao) Formation · Chongqing (China)',
    accentHex: '#059669',
    speciesIds: ['chungkingosaurus_jiangbeiensis', 'mongolarachne_jurassica'],
  },
  // 2 New Central Saskatchewan River Corridor Tiles (Wakaw -> Vonda/Aberdeen -> Borden -> Alberta)
  {
    id: 'vonda_aberdeen_sk',
    title: 'Vonda / Aberdeen · South Saskatchewan Corridor (SK)',
    shortName: 'Vonda · Aberdeen SK',
    continent: 'canadian_shield_manitoba',
    anchorX: 2980,
    anchorZ: -6180,
    radiusM: 360,
    lat: 52.3481,
    lon: -106.2598,
    ageLabel: '~80–68 Ma · Multi-Era',
    formationLabel: 'Bearpaw / Lea Park River-Delta Bluffs & Coastal Bays (SK)',
    accentHex: '#0ea5e9',
    speciesIds: ['placenticeras_meeki', 'thescelosaurus_assiniboiensis', 'terminonaris_robusta', 'pasquiaornis'],
  },
  {
    id: 'borden_north_sask_sk',
    title: 'Borden · North Saskatchewan River Bend (SK)',
    shortName: 'Borden Bend SK',
    continent: 'canadian_shield_manitoba',
    anchorX: 2560,
    anchorZ: -7080,
    radiusM: 360,
    lat: 52.3887,
    lon: -107.2298,
    ageLabel: '~82–70 Ma · Multi-Era',
    formationLabel: 'Braided Judith River / North Saskatchewan Coastal Floodplain (SK)',
    accentHex: '#0284c7',
    speciesIds: ['placenticeras_meeki', 'thescelosaurus_assiniboiensis', 'terminonaris_robusta', 'pasquiaornis'],
  },
  // 7 New Arctic Canada (Nunavut) & Baffin Bay Puzzle Sectors
  {
    id: 'baker_lake_east_nu',
    title: 'Baker Lake East · Dubawnt Shield (NU)',
    shortName: 'Baker Lake NU',
    continent: 'canadian_shield_manitoba',
    anchorX: 5200,
    anchorZ: -10200,
    radiusM: 420,
    lat: 64.3684,
    lon: -95.32,
    ageLabel: '~14–10 ka · Multi-Era',
    formationLabel: 'Dubawnt Supergroup Quartz/Gold-Ore Ridges & Kivalliq Tundra (NU)',
    accentHex: '#a5b4fc',
    speciesIds: ['woolly_mammoth', 'bison_antiquus'],
  },
  {
    id: 'wager_bay_nu',
    title: 'Wager Bay · Ukkusiksalik Fjords (NU)',
    shortName: 'Wager Bay NU',
    continent: 'canadian_shield_manitoba',
    anchorX: 5400,
    anchorZ: -11200,
    radiusM: 420,
    lat: 65.8344,
    lon: -94.8676,
    ageLabel: '~14–10 ka · Multi-Era',
    formationLabel: 'Ukkusiksalik Shield Granite Fjord Headlands, South Inlets & Arctic Tundra (NU)',
    accentHex: '#93c5fd',
    speciesIds: ['woolly_mammoth', 'bison_antiquus'],
  },
  {
    id: 'rankin_inlet_nu',
    title: 'Rankin Inlet · NW Hudson Coast (NU)',
    shortName: 'Rankin Inlet NU',
    continent: 'canadian_shield_manitoba',
    anchorX: 6350,
    anchorZ: -10200,
    radiusM: 420,
    lat: 62.8199,
    lon: -91.1133,
    ageLabel: '~450 Ma / ~85 Ma · Multi-Era',
    formationLabel: 'Rankin Greenstone Copper Coast · Cretaceous Hudson Seaway & Ordovician Reef (NU)',
    accentHex: '#38bdf8',
    speciesIds: ['tylosaurus_pembinensis', 'dolichorhynchops', 'hesperornis', 'ichthyornis', 'xiphactinus', 'enchodus'],
  },
  {
    id: 'naujaat_melville_nu',
    title: 'Naujaat · Melville Peninsula (NU)',
    shortName: 'Naujaat NU',
    continent: 'canadian_shield_manitoba',
    anchorX: 7450,
    anchorZ: -10600,
    radiusM: 420,
    lat: 66.2638,
    lon: -85.3122,
    ageLabel: '~450 Ma / ~12 ka · Multi-Era',
    formationLabel: 'Melville Peninsula Kimberlite-Quartz Shield & Ordovician Foxe Basin Reef (NU)',
    accentHex: '#2dd4bf',
    speciesIds: ['isotelus', 'endoceras', 'carniodus', 'kockelella'],
  },
  {
    id: 'foxe_basin_shelf_nu',
    title: 'Foxe Basin · Prince Charles Shelf (NU)',
    shortName: 'Foxe Basin NU',
    continent: 'canadian_shield_manitoba',
    anchorX: 8550,
    anchorZ: -10600,
    radiusM: 420,
    lat: 66.3183,
    lon: -79.5902,
    ageLabel: '~455 Ma · Ordovician',
    formationLabel: 'Foxe Basin Paleozoic Ordovician Carbonate Sea & Coastal Islets (NU)',
    accentHex: '#14b8a6',
    speciesIds: ['isotelus', 'endoceras', 'carniodus', 'kockelella'],
  },
  {
    id: 'kinngait_cape_dorset_nu',
    title: 'Kinngait / Cape Dorset · SW Baffin (NU)',
    shortName: 'Kinngait NU',
    continent: 'canadian_shield_manitoba',
    anchorX: 9550,
    anchorZ: -10100,
    radiusM: 420,
    lat: 64.1993,
    lon: -76.1977,
    ageLabel: '~450 Ma / ~12 ka · Multi-Era',
    formationLabel: 'SW Baffin Iron & Carving-Stone Shield Headlands · Foxe Basin Margin (NU)',
    accentHex: '#2dd4bf',
    speciesIds: ['isotelus', 'endoceras', 'carniodus', 'kockelella'],
  },
  {
    id: 'north_baffin_bay_arctic',
    title: 'North Baffin Bay · Arctic Seaway',
    shortName: 'N. Baffin Bay',
    continent: 'canadian_shield_manitoba',
    anchorX: 10550,
    anchorZ: -11200,
    radiusM: 450,
    lat: 74.8592,
    lon: -68.2369,
    ageLabel: '~85–70 Ma · Arctic Seaway',
    formationLabel: 'Deep Cretaceous Labrador–Baffin Seaway Marine Corridor',
    accentHex: '#0284c7',
    speciesIds: ['tylosaurus_pembinensis', 'dolichorhynchops', 'hesperornis', 'ichthyornis', 'xiphactinus', 'enchodus'],
  },
  // 7 New Nordic Corridor Sectors (5 Jämtland Sweden + Bothnian Sea + Parkano Western Finland)
  {
    id: 'stromsund_risselassen_se',
    title: 'Strömsund · Risselåsen Basin (Jämtland, SE)',
    shortName: 'Strömsund SE',
    continent: 'uk_chalk',
    anchorX: -7650,
    anchorZ: -9650,
    radiusM: 420,
    lat: 63.8587,
    lon: 15.6843,
    ageLabel: '~485–460 Ma / ~12 ka · Multi-Era',
    formationLabel: 'Cambrian–Ordovician Alum Shale & Limestone Sea · Risselåsen (Jämtland, SE)',
    accentHex: '#2dd4bf',
    speciesIds: ['isotelus', 'endoceras', 'carniodus', 'kockelella'],
  },
  {
    id: 'hammerdal_storsjon_se',
    title: 'Hammerdal · North Storsjön (Jämtland, SE)',
    shortName: 'Hammerdal SE',
    continent: 'uk_chalk',
    anchorX: -6650,
    anchorZ: -9250,
    radiusM: 420,
    lat: 63.6362,
    lon: 15.3472,
    ageLabel: '~460 Ma / ~12 ka · Multi-Era',
    formationLabel: 'Middle Ordovician Andersö Shale Carbonate Sea · North Storsjön (Jämtland, SE)',
    accentHex: '#14b8a6',
    speciesIds: ['isotelus', 'endoceras', 'carniodus', 'kockelella'],
  },
  {
    id: 'krokom_lockne_se',
    title: 'Krokom · Storsjön Lockne Basin (Jämtland, SE)',
    shortName: 'Krokom Lockne SE',
    continent: 'uk_chalk',
    anchorX: -7250,
    anchorZ: -8250,
    radiusM: 420,
    lat: 63.3934,
    lon: 15.0984,
    ageLabel: '~458 Ma / ~12 ka · Multi-Era',
    formationLabel: 'Lockne Impact-Crater Limestone Rim & Andersö Black Shale Sea (Jämtland, SE)',
    accentHex: '#0d9488',
    speciesIds: ['isotelus', 'endoceras', 'carniodus', 'kockelella'],
  },
  {
    id: 'jarpen_morsil_se',
    title: 'Järpen / Mörsil · Caledonide Highlands (Jämtland, SE)',
    shortName: 'Järpen · Mörsil SE',
    continent: 'uk_chalk',
    anchorX: -8450,
    anchorZ: -8450,
    radiusM: 420,
    lat: 63.4792,
    lon: 14.0718,
    ageLabel: '~460 Ma / ~12 ka · Multi-Era',
    formationLabel: 'Caledonide Quartzite & Sulfide Shale Highlands · Ice Age Mountain Tundra (SE)',
    accentHex: '#6366f1',
    speciesIds: ['isotelus', 'endoceras', 'carniodus', 'kockelella'],
  },
  {
    id: 'ragunda_indalsalven_se',
    title: 'Ragunda · Indalsälven Granite Valley (Jämtland, SE)',
    shortName: 'Ragunda SE',
    continent: 'uk_chalk',
    anchorX: -6050,
    anchorZ: -8150,
    radiusM: 420,
    lat: 63.111,
    lon: 16.8327,
    ageLabel: '~1.5 Ga / ~12 ka · Post-Glacial',
    formationLabel: 'Mesoproterozoic Rapakivi Granite Gorge & Indalsälven Post-Glacial Terraces (SE)',
    accentHex: '#818cf8',
    speciesIds: ['woolly_mammoth', 'bison_antiquus'],
  },
  {
    id: 'bothnian_sea_finngrunden_se_fi',
    title: 'Bothnian Sea · Finngrunden Ordovician Shelf (SE/FI)',
    shortName: 'Bothnian Shelf',
    continent: 'uk_chalk',
    anchorX: -6650,
    anchorZ: -10450,
    radiusM: 420,
    lat: 62.1065,
    lon: 19.4397,
    ageLabel: '~465 Ma · Ordovician',
    formationLabel: 'Finngrunden Submerged Baltic Carbonate Shoals & Echinoderm Patch Reefs (SE/FI)',
    accentHex: '#06b6d4',
    speciesIds: ['isotelus', 'endoceras', 'carniodus', 'kockelella'],
  },
  {
    id: 'parkano_lauhanvuori_fi',
    title: 'Parkano · Lauhanvuori–Hämeenkangas Geopark (Western Finland)',
    shortName: 'Parkano FI',
    continent: 'uk_chalk',
    anchorX: -5550,
    anchorZ: -10250,
    radiusM: 420,
    lat: 61.8365,
    lon: 22.7337,
    ageLabel: '~470 Ma / ~10 ka · Multi-Era',
    formationLabel: 'Lauhanvuori Quartz-Sandstone Tors, Svecofennian Outcrops & Ancylus Lake Steppe (FI)',
    accentHex: '#38bdf8',
    speciesIds: ['isotelus', 'endoceras', 'carniodus', 'kockelella'],
  },
  // BATCH 1 CRETACEOUS 'B' DINOSAURS -> NEW GPS LOCALITIES
  {
    id: 'clearwater_fort_mcmurray_ab',
    title: 'Clearwater Fm · Fort McMurray, Alberta (Canada)',
    shortName: 'Fort McMurray AB',
    continent: 'north_america_laramidia',
    anchorX: 9350,
    anchorZ: -6450,
    radiusM: 480,
    lat: 56.98,
    lon: -111.35,
    ageLabel: '~112 Ma',
    formationLabel: 'Clearwater Formation · Albian Marine Glauconitic Sands, Alberta (Canada)',
    accentHex: '#b45309',
    speciesIds: ['borealopelta', 'nichollsia'],
  },
  {
    id: 'two_medicine_upper_mt_usa',
    title: 'Upper Two Medicine Fm · Glacier County, Montana (USA)',
    shortName: 'Upper Two Medicine MT',
    continent: 'north_america_laramidia',
    anchorX: 6450,
    anchorZ: -7050,
    radiusM: 480,
    lat: 48.72,
    lon: -112.9,
    ageLabel: '~75 Ma',
    formationLabel: 'Upper Two Medicine Formation · Campanian Uplands, Montana (USA)',
    accentHex: '#d97706',
    speciesIds: ['bambiraptor_feinbergi'],
  },
  {
    id: 'kirtland_bisti_nm_usa',
    title: 'Kirtland Fm · Bisti/De-Na-Zin Badlands, New Mexico (USA)',
    shortName: 'Bisti / Kirtland NM',
    continent: 'north_america_laramidia',
    anchorX: 9350,
    anchorZ: -1350,
    radiusM: 480,
    lat: 36.26,
    lon: -108.21,
    ageLabel: '~74.5 Ma',
    formationLabel: 'Kirtland Formation · San Juan Basin Coastal Swamps, New Mexico (USA)',
    accentHex: '#92400e',
    speciesIds: ['bistahieversor_sealeyi'],
  },
  {
    id: 'weald_smokejacks_surrey_uk',
    title: 'Upper Weald Clay · Smokejacks / Surrey (UK)',
    shortName: 'Smokejacks Surrey UK',
    continent: 'uk_chalk',
    anchorX: -6750,
    anchorZ: -3350,
    radiusM: 480,
    lat: 51.142,
    lon: -0.354,
    ageLabel: '~128 Ma',
    formationLabel: 'Upper Weald Clay Formation · Barremian River Floodplain, Surrey (UK)',
    accentHex: '#0f766e',
    speciesIds: ['baryonyx'],
  },
  {
    id: 'bajo_de_la_carpa_rn_ar',
    title: 'Bajo de la Carpa Fm · Río Negro (Argentina)',
    shortName: 'Río Negro AR',
    continent: 'patagonia',
    anchorX: -8450,
    anchorZ: 4650,
    radiusM: 480,
    lat: -39.17,
    lon: -68.52,
    ageLabel: '~85 Ma',
    formationLabel: 'Bajo de la Carpa Formation · Santonian Sandstone Flats, Río Negro (AR)',
    accentHex: '#ea580c',
    speciesIds: ['bonitasaura_salgadoi'],
  },
  {
    id: 'candeleros_la_buitrera_ar',
    title: 'Candeleros Fm · La Buitrera, Río Negro (Argentina)',
    shortName: 'La Buitrera AR',
    continent: 'patagonia',
    anchorX: -8650,
    anchorZ: 7750,
    radiusM: 480,
    lat: -39.5,
    lon: -68.9,
    ageLabel: '~94 Ma',
    formationLabel: 'Candeleros Formation · Cenomanian Kokorkom Erg, La Buitrera (Argentina)',
    accentHex: '#c2410c',
    speciesIds: ['buitreraptor', 'araripesuchus'],
  },
  {
    id: 'hermiin_tsav_gobi_mn',
    title: 'Barun Goyot Fm · Hermiin Tsav, Gobi (Mongolia)',
    shortName: 'Hermiin Tsav MN',
    continent: 'mongolia_gobi',
    anchorX: -4650,
    anchorZ: -9050,
    radiusM: 480,
    lat: 43.47,
    lon: 99.83,
    ageLabel: '~75 Ma',
    formationLabel: 'Barun Goyot & Djadokhta Formations · Hermiin Tsav Mesas, Gobi (MN)',
    accentHex: '#b45309',
    speciesIds: ['bagaceratops_rozhdestvenskyi'],
  },
  // FINLAND SOUTHWARD CORRIDOR + GULF OF FINLAND -> ESTONIA BALTIC KLINT
  {
    id: 'kihnio_suomenselka_fi',
    title: 'Kihniö · Suomenselkä Uplands (Western Finland)',
    shortName: 'Kihniö FI',
    continent: 'uk_chalk',
    anchorX: -5550,
    anchorZ: -11450,
    radiusM: 420,
    lat: 62.2136,
    lon: 23.2939,
    ageLabel: '~10 ka · Ice Age',
    formationLabel: 'Svecofennian Granite Hills, Esker Lakes & Boreal-Steppe Mires (FI)',
    accentHex: '#60a5fa',
    speciesIds: ['woolly_mammoth', 'bison_antiquus'],
  },
  {
    id: 'kokemaki_satakunta_fi',
    title: 'Kokemäki / Harjavalta · Satakunta Sandstone Basin (Western Finland)',
    shortName: 'Kokemäki FI',
    continent: 'uk_chalk',
    anchorX: -4550,
    anchorZ: -10050,
    radiusM: 420,
    lat: 61.4493,
    lon: 22.0247,
    ageLabel: '~1.35 Ga / ~465 Ma / ~10 ka',
    formationLabel: 'Satakunta Jotnian Sandstone Graben & Kokemäenjoki Diabase Cliffs (FI)',
    accentHex: '#e11d48',
    speciesIds: ['isotelus', 'endoceras', 'carniodus', 'kockelella'],
  },
  {
    id: 'salo_halikko_fi',
    title: 'Salo / Halikko · SW Archipelago Uplands (Varsinais-Suomi, Finland)',
    shortName: 'Salo · Halikko FI',
    continent: 'uk_chalk',
    anchorX: -3650,
    anchorZ: -10050,
    radiusM: 420,
    lat: 60.392,
    lon: 23.2471,
    ageLabel: '~465 Ma / ~10 ka · Multi-Era',
    formationLabel: 'Varsinais-Suomi Svecofennian Coastal Terraces & Baltic Shelf (FI)',
    accentHex: '#0ea5e9',
    speciesIds: ['isotelus', 'endoceras', 'carniodus', 'kockelella'],
  },
  {
    id: 'raseborg_ekenas_fi',
    title: 'Raseborg · Ekenäs Archipelago (FI)',
    shortName: 'Raseborg FI',
    continent: 'uk_chalk',
    anchorX: -2650,
    anchorZ: -10450,
    radiusM: 420,
    lat: 59.9804,
    lon: 23.556,
    ageLabel: '~10 ka · Ice Age',
    formationLabel: 'Ekenäs Granite Archipelago Inlets & Coastal Glacial Terraces (FI)',
    accentHex: '#38bdf8',
    speciesIds: ['woolly_mammoth', 'bison_antiquus'],
  },
  {
    id: 'hanko_peninsula_fi',
    title: 'Hanko Peninsula · Southern Cape (FI)',
    shortName: 'Hanko Cape FI',
    continent: 'uk_chalk',
    anchorX: -3850,
    anchorZ: -11050,
    radiusM: 420,
    lat: 59.8265,
    lon: 23.0922,
    ageLabel: '~10 ka · Ice Age',
    formationLabel: 'Hanko Granite Coastal Headlands & Salpausselkä Glacial Sand Spits (FI)',
    accentHex: '#2563eb',
    speciesIds: ['woolly_mammoth', 'bison_antiquus'],
  },
  {
    id: 'naissaar_island_ee',
    title: 'Naissaar Island · Cambrian Shelf (EE)',
    shortName: 'Naissaar EE',
    continent: 'uk_chalk',
    anchorX: -4650,
    anchorZ: -11650,
    radiusM: 420,
    lat: 59.563,
    lon: 24.498,
    ageLabel: '~500–465 Ma / ~10 ka',
    formationLabel: 'Cambrian Blue Clay Marine Shelf & Post-Glacial Island Shoals (EE)',
    accentHex: '#06b6d4',
    speciesIds: ['isotelus', 'endoceras', 'carniodus', 'kockelella'],
  },
  {
    id: 'tallinn_baltic_klint_ee',
    title: 'Tallinn · North Estonian Baltic Klint (EE)',
    shortName: 'Tallinn Klint EE',
    continent: 'uk_chalk',
    anchorX: -4050,
    anchorZ: -12450,
    radiusM: 420,
    lat: 59.4393,
    lon: 24.7368,
    ageLabel: '~470 Ma / ~10 ka · Multi-Era',
    formationLabel: 'North Estonian Ordovician Limestone & Sandstone Klint Escarpment (EE)',
    accentHex: '#14b8a6',
    speciesIds: ['isotelus', 'endoceras', 'carniodus', 'kockelella'],
  },
  {
    id: 'rebala_jagala_ee',
    title: 'Rebala / Jägala · Klint & Karst Plateau (EE)',
    shortName: 'Rebala · Jägala EE',
    continent: 'uk_chalk',
    anchorX: -3250,
    anchorZ: -11850,
    radiusM: 420,
    lat: 59.3725,
    lon: 25.1572,
    ageLabel: '~468 Ma / ~10 ka · Multi-Era',
    formationLabel: 'Rebala Karst & Maardu Phosphorite Beds, Jägala Klint Escarpment (EE)',
    accentHex: '#10b981',
    speciesIds: ['isotelus', 'endoceras', 'carniodus', 'kockelella'],
  },
  {
    id: 'aegna_viimsi_ee',
    title: 'Aegna & Viimsi Peninsula · Tallinn Bay (EE)',
    shortName: 'Aegna · Viimsi EE',
    continent: 'uk_chalk',
    anchorX: -4950,
    anchorZ: -13150,
    radiusM: 420,
    lat: 59.571,
    lon: 24.774,
    ageLabel: '~470 Ma / ~10 ka · Multi-Era',
    formationLabel: 'Aegna Glacial Erratic Coast, Viimsi Lubja Limestone Klint & Tallinn Bay Shelf (EE)',
    accentHex: '#0ea5e9',
    speciesIds: ['isotelus', 'endoceras', 'carniodus', 'kockelella'],
  },
  {
    id: 'lethbridge_oldman_bearpaw_ab',
    title: 'Lethbridge · Oldman & Bearpaw Coulees (Alberta, Canada)',
    shortName: 'Lethbridge AB',
    continent: 'north_america_laramidia',
    anchorX: 4800,
    anchorZ: -600,
    radiusM: 480,
    lat: 49.6938,
    lon: -112.7668,
    ageLabel: '~77–72 Ma',
    formationLabel: 'Oldman Formation (~77 Ma) & Bearpaw Marine Shale (~72 Ma) · Lethbridge Coulees (AB)',
    accentHex: '#7c3aed',
    speciesIds: [
      'placenticeras_meeki',
      'brachylophosaurus_canadensis',
      'chirostenotes_pergracilis',
      'citipes_elegans',
      'protostega_gigas',
      'tylosaurus_pembinensis',
    ],
  },
  {
    id: 'saue_harku_harju_ee',
    title: 'Saue / Harku · Harju Ordovician Terrace (EE)',
    shortName: 'Saue · Harku EE',
    continent: 'uk_chalk',
    anchorX: -4650,
    anchorZ: -11900,
    radiusM: 420,
    lat: 59.3449,
    lon: 24.5476,
    ageLabel: '~470 Ma / ~10 ka · Multi-Era',
    formationLabel: 'Harju Sub-Region Ordovician Limestone & Karst Alvar Terrace (EE)',
    accentHex: '#10b981',
    speciesIds: ['isotelus', 'endoceras', 'carniodus', 'kockelella'],
  },
  {
    id: 'imavere_koigi_jarva_ee',
    title: 'Imavere / Koigi · Järva Silurian Reef Basin (Central EE)',
    shortName: 'Imavere · Järva EE',
    continent: 'uk_chalk',
    anchorX: -2300,
    anchorZ: -8100,
    radiusM: 420,
    lat: 58.7077,
    lon: 25.7509,
    ageLabel: '~435 Ma / ~10 ka · Multi-Era',
    formationLabel: 'Tamsalu, Varbola & Imavere Silurian Dolomitic Reef Beds (Central EE)',
    accentHex: '#06b6d4',
    speciesIds: ['eurypterus_remipes', 'isotelus', 'endoceras', 'kockelella'],
  },
  {
    id: 'tanassilma_vortsjarv_ee',
    title: 'Tänassilma · Viljandi–Võrtsjärv Devonian Valley (Southern EE)',
    shortName: 'Tänassilma EE',
    continent: 'uk_chalk',
    anchorX: -2250,
    anchorZ: -6500,
    radiusM: 420,
    lat: 58.3839,
    lon: 25.7770,
    ageLabel: '~385 Ma / ~10 ka · Multi-Era',
    formationLabel: 'Burtnieki & Aruküla Middle Devonian Old Red Sandstone & Clays (Southern EE)',
    accentHex: '#f59e0b',
    speciesIds: ['elmosteus_lundarensis'],
  },
  {
    id: 'subacius_panevezys_lt',
    title: 'Subačius · Panevėžys Devonian Basin (Northern Lithuania)',
    shortName: 'Subačius LT',
    continent: 'uk_chalk',
    anchorX: -4200,
    anchorZ: -2200,
    radiusM: 420,
    lat: 55.7775,
    lon: 24.5779,
    ageLabel: '~380 Ma / ~10 ka · Multi-Era',
    formationLabel: 'Šventoji & Pamūšis Middle–Upper Devonian Sand, Marl & Clay Formations (LT)',
    accentHex: '#eab308',
    speciesIds: ['elmosteus_lundarensis'],
  },
  {
    id: 'vilhelmina_vasterbotten_se',
    title: 'Vilhelmina East · Västerbotten Uplands (Northern Sweden)',
    shortName: 'Vilhelmina SE',
    continent: 'uk_chalk',
    anchorX: -6850,
    anchorZ: -11400,
    radiusM: 420,
    lat: 64.5846,
    lon: 16.9958,
    ageLabel: '~12 ka · Ice Age',
    formationLabel: 'Västerbotten Caledonian Schist, Granite Upland & Volmån Glacial Outwash (SE)',
    accentHex: '#38bdf8',
    speciesIds: ['woolly_mammoth', 'bison_antiquus'],
  },
  {
    id: 'rondane_sollia_no',
    title: 'Rondane · Sollia Alpine Massif (Norway)',
    shortName: 'Rondane Sollia NO',
    continent: 'uk_chalk',
    anchorX: -8850,
    anchorZ: -10200,
    radiusM: 440,
    lat: 61.8128,
    lon: 10.0352,
    ageLabel: '~12 ka · Ice Age',
    formationLabel: 'Rondane Sparagmite Quartzite Massif & Sollia Glacial Terraces (NO)',
    accentHex: '#60a5fa',
    speciesIds: ['woolly_mammoth', 'bison_antiquus'],
  },
  {
    id: 'bogskar_aland_baltic_fi',
    title: 'Bogskär · Åland & Baltic Shelf (Åland/Finland)',
    shortName: 'Bogskär AX/FI',
    continent: 'uk_chalk',
    anchorX: -5250,
    anchorZ: -12200,
    radiusM: 420,
    lat: 59.4993,
    lon: 20.0411,
    ageLabel: '~465–435 Ma / ~10 ka · Multi-Era',
    formationLabel: 'Central Baltic Ordovician–Silurian Marine Shelf & Åland Rapakivi Granite (AX/FI)',
    accentHex: '#0ea5e9',
    speciesIds: ['isotelus', 'endoceras', 'kockelella', 'eurypterus_remipes'],
  },
  {
    id: 'kangasniemi_savonia_fi',
    title: 'Kangasniemi · Savonia Lake Shield (Eastern Finland)',
    shortName: 'Kangasniemi FI',
    continent: 'uk_chalk',
    anchorX: -2100,
    anchorZ: -11200,
    radiusM: 420,
    lat: 61.8714,
    lon: 26.6288,
    ageLabel: '~10 ka · Ice Age',
    formationLabel: 'Savonia Svecofennian Crystalline Shield & Puula Glacial Basin (FI)',
    accentHex: '#38bdf8',
    speciesIds: ['woolly_mammoth', 'bison_antiquus'],
  },
  {
    id: 'volkhov_syas_basin_ru',
    title: 'Volkhov–Syas · Ordovician Basin (NW Russia)',
    shortName: 'Volkhov–Syas RU',
    continent: 'uk_chalk',
    anchorX: -950,
    anchorZ: -12100,
    radiusM: 420,
    lat: 59.9069,
    lon: 32.6571,
    ageLabel: '~475–460 Ma / ~10 ka · Multi-Era',
    formationLabel: 'Volkhov Formation Lower–Middle Ordovician Limestone & Syas Shales (RU)',
    accentHex: '#14b8a6',
    speciesIds: ['isotelus', 'endoceras', 'carniodus', 'kockelella'],
  },
  {
    id: 'kolchugino_moscow_ru',
    title: 'Kolchugino · Moscow–Vladimir Basin (Central Russia)',
    shortName: 'Moscow Basin RU',
    continent: 'uk_chalk',
    anchorX: 450,
    anchorZ: -11800,
    radiusM: 420,
    lat: 56.1947,
    lon: 39.4313,
    ageLabel: '~310 Ma / ~10 ka · Multi-Era',
    formationLabel: 'Moscovian White Limestone & Peksha River Fluvial Terraces (RU)',
    accentHex: '#0ea5e9',
    speciesIds: ['isotelus', 'endoceras', 'eurypterus_remipes'],
  },
  {
    id: 'kukmor_vyatka_kama_ru',
    title: 'Kukmor · Vyatka–Kama Permian Redbeds (Tatarstan, Russia)',
    shortName: 'Kama Redbeds RU',
    continent: 'uk_chalk',
    anchorX: 1650,
    anchorZ: -12400,
    radiusM: 420,
    lat: 56.1255,
    lon: 51.1772,
    ageLabel: '~265 Ma / ~10 ka · Multi-Era',
    formationLabel: 'Biarmian & Tatarian Middle–Late Permian Red Sandstone Beds (RU)',
    accentHex: '#f97316',
    speciesIds: ['dimetrodon', 'edaphosaurus'],
  },
  {
    id: 'kangerlussuaq_inland_gl',
    title: 'Kangerlussuaq Inland · West Greenland Ice Sheet (Greenland)',
    shortName: 'Kangerlussuaq GL',
    continent: 'canadian_shield_manitoba',
    anchorX: 11500,
    anchorZ: -12200,
    radiusM: 450,
    lat: 66.5147,
    lon: -46.9662,
    ageLabel: '~12 ka · Ice Age',
    formationLabel: 'Greenland Inland Ice Margin & Archean Gneiss Basal Terraces (GL)',
    accentHex: '#7dd3fc',
    speciesIds: ['woolly_mammoth', 'bison_antiquus'],
  },
  {
    id: 'taltson_hill_island_nwt',
    title: 'Taltson–Hill Island Shield (South Slave, NWT, Canada)',
    shortName: 'Taltson Shield NWT',
    continent: 'canadian_shield_manitoba',
    anchorX: 4200,
    anchorZ: -4200,
    radiusM: 420,
    lat: 60.1542,
    lon: -110.0717,
    ageLabel: '~12 ka · Ice Age',
    formationLabel: 'Taltson Magmatic Granitoid Shield & Hill Island Metasediments (NWT)',
    accentHex: '#38bdf8',
    speciesIds: ['woolly_mammoth', 'bison_antiquus'],
  },
  {
    id: 'keller_lake_great_bear_nwt',
    title: 'Keller Lake · Johnny Hoe Great Bear Plain (Sahtu, NWT, Canada)',
    shortName: 'Keller Lake NWT',
    continent: 'canadian_shield_manitoba',
    anchorX: 4600,
    anchorZ: -5200,
    radiusM: 440,
    lat: 64.0930,
    lon: -120.2670,
    ageLabel: '~385 Ma / ~90 Ma / ~10 ka · Multi-Era',
    formationLabel: 'Hume & Keg River Devonian Limestone Reefs & Slater River Shale (NWT)',
    accentHex: '#0284c7',
    speciesIds: ['elmosteus_lundarensis', 'tylosaurus_pembinensis', 'woolly_mammoth', 'bison_antiquus'],
  },
  {
    id: 'peerless_red_earth_ab',
    title: 'Peerless–Red Earth Boreal Plain (Northern Alberta, Canada)',
    shortName: 'Peerless · Red Earth AB',
    continent: 'north_america_laramidia',
    anchorX: 3850,
    anchorZ: -2850,
    radiusM: 440,
    lat: 56.4714,
    lon: -114.8138,
    ageLabel: '~95 Ma / ~10 ka · Multi-Era',
    formationLabel: 'Shaftesbury & Dunvegan Formations (~95 Ma) · Peerless Lake (AB)',
    accentHex: '#0284c7',
    speciesIds: ['tylosaurus_pembinensis', 'hesperornis', 'ichthyornis', 'brachylophosaurus_canadensis'],
  },
  {
    id: 'eyjafjordur_sprengisandur_is',
    title: 'Northern Highlands · Eyjafjörður–Sprengisandur (Iceland)',
    shortName: 'Iceland Highlands IS',
    continent: 'uk_chalk',
    anchorX: -1800,
    anchorZ: -14200,
    radiusM: 440,
    lat: 65.1812,
    lon: -18.3440,
    ageLabel: '~12 ka · Ice Age',
    formationLabel: 'Sprengisandur Hyaloclastite Ridge & Eyjafjörður Basaltic Fjord Escarpments (IS)',
    accentHex: '#38bdf8',
    speciesIds: ['woolly_mammoth', 'bison_antiquus'],
  },
  {
    id: 'dicksonfjorden_spitsbergen_sj',
    title: 'Dicksonfjorden–Billefjorden · Spitsbergen (Svalbard)',
    shortName: 'Spitsbergen Svalbard',
    continent: 'uk_chalk',
    anchorX: -7200,
    anchorZ: -15800,
    radiusM: 440,
    lat: 78.6040,
    lon: 16.1127,
    ageLabel: '~385 Ma / ~150 Ma / ~12 ka · Multi-Era',
    formationLabel: 'Wood Bay Devonian Redbeds & Billefjorden Carboniferous Coal Basin (Svalbard)',
    accentHex: '#22d3ee',
    speciesIds: ['elmosteus_lundarensis', 'tylosaurus_pembinensis', 'woolly_mammoth', 'bison_antiquus'],
  },
  {
    id: 'evenkia_tunguska_traps_ru',
    title: 'Evenkia · Tunguska Basin & Siberian Traps (Central Siberia, Russia)',
    shortName: 'Central Siberia Traps RU',
    continent: 'mongolia_gobi',
    anchorX: 2800,
    anchorZ: -12800,
    radiusM: 450,
    lat: 62.2389,
    lon: 97.1474,
    ageLabel: '~252 Ma / ~12 ka · Multi-Era',
    formationLabel: 'Tunguska Basin Siberian Traps Flood Basalts (~252 Ma) & Coal Beds (RU)',
    accentHex: '#f97316',
    speciesIds: ['dimetrodon', 'edaphosaurus', 'woolly_mammoth', 'bison_antiquus'],
  },
  {
    id: 'nasielsk_mazovia_pl',
    title: 'Nasielsk–Nowy Dwór · Mazovia Basin (Central Poland)',
    shortName: 'Mazovia Basin PL',
    continent: 'uk_chalk',
    anchorX: -3600,
    anchorZ: -4800,
    radiusM: 420,
    lat: 52.6586,
    lon: 20.6826,
    ageLabel: '~12 ka · Ice Age',
    formationLabel: 'Mazovian Glacial Outwash Plain & Vistula Terraces (PL)',
    accentHex: '#38bdf8',
    speciesIds: ['woolly_mammoth', 'bison_antiquus'],
  },
];

export const UNIFIED_CRETACEOUS_SECTORS: ReadonlyArray<UnifiedCretaceousSectorSpec> =
  RAW_UNIFIED_CRETACEOUS_SECTORS.map((sec) => ({
    ...sec,
    hasOcean: sec.hasOcean ?? !INLAND_CRETACEOUS_SECTOR_IDS.has(sec.id),
  }));

/**
 * Dynamically computes the live Expandable Continental Atlas bounds from ALL registered
 * Australia+PNG heartland zones, global continental sectors, and offshore islands.
 * Adding new continents or islands automatically expands the world bounds with zero hardcoded limits.
 */
export function computeExpandableCretaceousBounds(marginM = 1150): ExpandableAtlasBounds {
  let minX = -3800;
  let maxX = 3200;
  let minZ = -4100;
  let maxZ = 4000;

  for (let i = 0; i < UNIFIED_CRETACEOUS_SECTORS.length; i++) {
    const s = UNIFIED_CRETACEOUS_SECTORS[i];
    if (s.anchorX - s.radiusM < minX) minX = s.anchorX - s.radiusM;
    if (s.anchorX + s.radiusM > maxX) maxX = s.anchorX + s.radiusM;
    if (s.anchorZ - s.radiusM < minZ) minZ = s.anchorZ - s.radiusM;
    if (s.anchorZ + s.radiusM > maxZ) maxZ = s.anchorZ + s.radiusM;
  }

  minX = Math.min(minX, OBSIDIAN_CALDERA_CONFIG.centerX - OBSIDIAN_CALDERA_CONFIG.radiusM);
  maxX = Math.max(maxX, OBSIDIAN_CALDERA_CONFIG.centerX + OBSIDIAN_CALDERA_CONFIG.radiusM);
  minZ = Math.min(minZ, OBSIDIAN_CALDERA_CONFIG.centerZ - OBSIDIAN_CALDERA_CONFIG.radiusM);
  maxZ = Math.max(maxZ, OBSIDIAN_CALDERA_CONFIG.centerZ + OBSIDIAN_CALDERA_CONFIG.radiusM);

  minX = Math.min(minX, REDSTONE_PLATEAU_CONFIG.centerX - REDSTONE_PLATEAU_CONFIG.radiusM);
  maxX = Math.max(maxX, REDSTONE_PLATEAU_CONFIG.centerX + REDSTONE_PLATEAU_CONFIG.radiusM);
  minZ = Math.min(minZ, REDSTONE_PLATEAU_CONFIG.centerZ - REDSTONE_PLATEAU_CONFIG.radiusM);
  maxZ = Math.max(maxZ, REDSTONE_PLATEAU_CONFIG.centerZ + REDSTONE_PLATEAU_CONFIG.radiusM);

  const padMinX = Math.floor((minX - marginM) / 250) * 250;
  const padMaxX = Math.ceil((maxX + marginM) / 250) * 250;
  const padMinZ = Math.floor((minZ - marginM) / 250) * 250;
  const padMaxZ = Math.ceil((maxZ + marginM) / 250) * 250;
  const widthM = padMaxX - padMinX;
  const heightM = padMaxZ - padMinZ;
  const halfM = Math.max(Math.abs(padMinX), Math.abs(padMaxX), Math.abs(padMinZ), Math.abs(padMaxZ));

  return {
    minX: padMinX,
    maxX: padMaxX,
    minZ: padMinZ,
    maxZ: padMaxZ,
    widthM,
    heightM,
    halfM,
  };
}

export const EROMANGA_ATLAS_BOUNDS = computeExpandableCretaceousBounds();
export const EROMANGA_WORLD_HALF_M = EROMANGA_ATLAS_BOUNDS.halfM;

export function getUnifiedCretaceousSectorAt(x: number, z: number): UnifiedCretaceousSectorSpec | null {
  let best: UnifiedCretaceousSectorSpec | null = null;
  let bestRatio = 1.0001;
  for (let i = 0; i < UNIFIED_CRETACEOUS_SECTORS.length; i++) {
    const sec = UNIFIED_CRETACEOUS_SECTORS[i];
    const dist = Math.hypot(x - sec.anchorX, z - sec.anchorZ);
    if (dist <= sec.radiusM) {
      const ratio = dist / sec.radiusM;
      if (ratio < bestRatio) {
        bestRatio = ratio;
        best = sec;
      }
    }
  }
  return best;
}

/**
 * Returns false when (x, z) lies inside an inland continental sector/biome (hasOcean: false)
 * so global ocean planes, ocean water shaders, and sea-level transgression never flood dry deserts or basins.
 */
export function getEromangaSectorHasOceanAt(x: number, z: number): boolean {
  let best: UnifiedCretaceousSectorSpec | null = null;
  let bestRatio = 1.3501;
  for (let i = 0; i < UNIFIED_CRETACEOUS_SECTORS.length; i++) {
    const sec = UNIFIED_CRETACEOUS_SECTORS[i];
    const dist = Math.hypot(x - sec.anchorX, z - sec.anchorZ);
    const ratio = dist / sec.radiusM;
    if (ratio <= 1.35 && ratio < bestRatio) {
      bestRatio = ratio;
      best = sec;
    }
  }
  return best ? best.hasOcean : true;
}

// ============================================================================
// CAIUÁ DESERT OASIS (GOIO-ERÊ FM · ~85 MA · PARANÁ, BRAZIL)
// Dry aeolian barchan/transverse sand dunes normalized above sea level, with
// shallow freshwater oasis ponds and shallow braided channels ONLY inside
// localized interdune depressions. Real-world baseline ASL = 181.0m.
// ============================================================================
export interface CaiuaOasisPondSpec {
  id: string;
  cx: number;
  cz: number;
  rx: number;
  rz: number;
  rot: number;
  surfaceY: number;
  maxDepth: number;
}

export const CAIUA_OASIS_CONFIG = {
  sectorId: 'goio_ere_caiua_br',
  centerX: -4850,
  centerZ: 3650,
  radiusM: 500,
  blendOuterM: 660,
  baselineASL: 181.0,
  /** Locally normalized 3D interdune baseline (+6.5m above -118.0 global ocean plane) */
  baseWorldY: -111.5,
} as const;

export const CAIUA_OASIS_PONDS: ReadonlyArray<CaiuaOasisPondSpec> = [
  {
    id: 'caiua_main_oasis',
    cx: -4806,
    cz: 3592,
    rx: 34,
    rz: 23,
    rot: 0.36,
    surfaceY: CAIUA_OASIS_CONFIG.baseWorldY - 1.35, // -112.85m
    maxDepth: 1.45,
  },
  {
    id: 'caiua_west_oasis',
    cx: -4928,
    cz: 3704,
    rx: 26,
    rz: 18,
    rot: -0.42,
    surfaceY: CAIUA_OASIS_CONFIG.baseWorldY - 1.25, // -112.75m
    maxDepth: 1.25,
  },
  {
    id: 'caiua_north_oasis',
    cx: -4754,
    cz: 3732,
    rx: 23,
    rz: 17,
    rot: 0.62,
    surfaceY: CAIUA_OASIS_CONFIG.baseWorldY - 1.2, // -112.70m
    maxDepth: 1.15,
  },
  {
    id: 'caiua_south_oasis',
    cx: -4908,
    cz: 3526,
    rx: 25,
    rz: 18,
    rot: 0.14,
    surfaceY: CAIUA_OASIS_CONFIG.baseWorldY - 1.3, // -112.80m
    maxDepth: 1.3,
  },
];

export interface CaiuaOasisSample {
  inSector: boolean;
  blendWeight: number;
  terrainWorldY: number;
  elevationASL: number;
  inWater: boolean;
  waterKind: 'pond' | 'braided_channel' | 'dry';
  waterSurfaceY: number;
  waterDepth: number;
  nearestWaterX: number;
  nearestWaterZ: number;
  shoreWetMask: number;
}

function caiuaSmoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function evalBraidedSegment(
  px: number,
  pz: number,
  ax: number,
  az: number,
  ay: number,
  bx: number,
  bz: number,
  by: number
): { minDist: number; halfWidth: number; surfaceY: number; cx: number; cz: number } {
  const dx = bx - ax;
  const dz = bz - az;
  const segLen = Math.hypot(dx, dz) || 1;
  const ux = dx / segLen;
  const uz = dz / segLen;
  const nx = -uz;
  const nz = ux;

  const rawT = ((px - ax) * dx + (pz - az) * dz) / (segLen * segLen);
  const t = Math.max(0, Math.min(1, rawT));

  // Gentle wadi meander + dual braided sub-channels separated by a low sandy bar
  const meander = Math.sin(t * Math.PI * 2.0 + 0.5) * 9.5 * Math.sin(t * Math.PI);
  const braidSplit = (4.2 + Math.sin(t * Math.PI * 3.0) * 2.4) * Math.sin(t * Math.PI);

  const midX = ax + dx * t + nx * meander;
  const midZ = az + dz * t + nz * meander;

  const b1x = midX + nx * braidSplit;
  const b1z = midZ + nz * braidSplit;
  const b2x = midX - nx * braidSplit;
  const b2z = midZ - nz * braidSplit;

  const d1 = Math.hypot(px - b1x, pz - b1z);
  const d2 = Math.hypot(px - b2x, pz - b2z);
  const surfY = ay + (by - ay) * t;
  const hw = 3.25 + Math.sin(t * Math.PI * 4.0) * 0.45;

  if (d1 <= d2) {
    return { minDist: d1, halfWidth: hw, surfaceY: surfY, cx: b1x, cz: b1z };
  }
  return { minDist: d2, halfWidth: hw, surfaceY: surfY, cx: b2x, cz: b2z };
}

export function evaluateCaiuaOasisTerrainAndWater(x: number, z: number): CaiuaOasisSample {
  const dxS = x - CAIUA_OASIS_CONFIG.centerX;
  const dzS = z - CAIUA_OASIS_CONFIG.centerZ;
  const distS = Math.hypot(dxS, dzS);
  if (distS >= CAIUA_OASIS_CONFIG.blendOuterM) {
    return {
      inSector: false,
      blendWeight: 0,
      terrainWorldY: CAIUA_OASIS_CONFIG.baseWorldY,
      elevationASL: CAIUA_OASIS_CONFIG.baselineASL,
      inWater: false,
      waterKind: 'dry',
      waterSurfaceY: -198.0,
      waterDepth: 0,
      nearestWaterX: CAIUA_OASIS_CONFIG.centerX,
      nearestWaterZ: CAIUA_OASIS_CONFIG.centerZ,
      shoreWetMask: 0,
    };
  }

  const blendWeight =
    distS <= CAIUA_OASIS_CONFIG.radiusM
      ? 1.0
      : 1.0 - caiuaSmoothstep(CAIUA_OASIS_CONFIG.radiusM, CAIUA_OASIS_CONFIG.blendOuterM, distS);

  // Aeolian cross-bedded sand dunes across the Caiuá desert (strictly dry above interdune ponds)
  const wX = x * 0.011 + z * 0.0045;
  const wZ = -x * 0.004 + z * 0.0125;
  const warp = Math.sin(x * 0.0042 - z * 0.0038) * 1.15;
  const mainDune = Math.pow(Math.max(0, Math.sin(wX + warp) * 0.5 + 0.5), 1.45) * 8.6;
  const crossDune = Math.pow(Math.max(0, Math.cos(wZ * 1.35 - warp * 0.6) * 0.5 + 0.5), 1.5) * 4.4;
  const windRipple =
    Math.sin(x * 0.075 + z * 0.032) * 0.28 + Math.cos(x * 0.038 - z * 0.068) * 0.22;
  // Slightly taller outer desert dune rim toward the periphery, keeping central basin gentle
  const outerDuneRim = caiuaSmoothstep(95.0, 380.0, distS) * 3.8;
  let terrainWorldY =
    CAIUA_OASIS_CONFIG.baseWorldY + 0.65 + mainDune + crossDune + windRipple + outerDuneRim;

  // Flat, dry camp sanctuary pad around anchor (-4850, 3650) overlooking the main oasis pond
  if (distS < 68.0) {
    const campPadT = 1.0 - caiuaSmoothstep(26.0, 68.0, distS);
    const campElevation = CAIUA_OASIS_CONFIG.baseWorldY + 1.35 + windRipple * 0.15;
    terrainWorldY = terrainWorldY * (1 - campPadT) + campElevation * campPadT;
  }

  // Evaluate localized freshwater oasis ponds
  let bestWaterSurfaceY = -198.0;
  let bestWaterKind: 'pond' | 'braided_channel' | 'dry' = 'dry';
  let nearestWaterX = CAIUA_OASIS_PONDS[0].cx;
  let nearestWaterZ = CAIUA_OASIS_PONDS[0].cz;
  let minWaterDistM = Infinity;
  let shoreWetMask = 0;

  for (let i = 0; i < CAIUA_OASIS_PONDS.length; i++) {
    const p = CAIUA_OASIS_PONDS[i];
    const dpx = x - p.cx;
    const dpz = z - p.cz;
    const cosR = Math.cos(p.rot);
    const sinR = Math.sin(p.rot);
    const lx = dpx * cosR + dpz * sinR;
    const lz = -dpx * sinR + dpz * cosR;
    // Subtle organic shoreline wobble
    const ang = Math.atan2(lz, lx);
    const shoreWobble = 1.0 + Math.sin(ang * 3.0 + i * 1.7) * 0.08 + Math.cos(ang * 5.0 - i) * 0.05;
    const q = Math.hypot(lx / (p.rx * shoreWobble), lz / (p.rz * shoreWobble));
    const approxEdgeM = (q - 1.0) * Math.min(p.rx, p.rz);

    if (approxEdgeM < minWaterDistM) {
      minWaterDistM = approxEdgeM;
      nearestWaterX = p.cx;
      nearestWaterZ = p.cz;
    }

    if (q < 1.68) {
      // Lower surrounding dunes down to low oasis sandbank (+1.05m above water) before sculpting pond basin
      const apronT = 1.0 - caiuaSmoothstep(0.95, 1.68, q);
      const bankLevel = p.surfaceY + 1.05 + windRipple * 0.12;
      terrainWorldY = terrainWorldY * (1 - apronT) + Math.min(terrainWorldY, bankLevel) * apronT;

      if (q < 1.12) {
        const rimT = 1.0 - caiuaSmoothstep(0.86, 1.12, q);
        const bowlDepth = q < 1.0 ? p.maxDepth * Math.pow(Math.max(0, 1.0 - q * q), 1.15) : 0.0;
        const shoreRise = q >= 1.0 ? (q - 1.0) * 3.4 : 0.0;
        const pondBedY = p.surfaceY - bowlDepth + shoreRise + windRipple * 0.04;
        terrainWorldY = terrainWorldY * (1 - rimT) + pondBedY * rimT;
      }

      if (q < 1.0) {
        bestWaterSurfaceY = Math.max(bestWaterSurfaceY, p.surfaceY);
        bestWaterKind = 'pond';
      }
      if (q < 1.16) {
        shoreWetMask = Math.max(shoreWetMask, 1.0 - caiuaSmoothstep(0.95, 1.16, q));
      }
    }
  }

  // Evaluate shallow braided freshwater channels between South -> Main -> North ponds (avoiding camp!)
  const southP = CAIUA_OASIS_PONDS[3];
  const mainP = CAIUA_OASIS_PONDS[0];
  const northP = CAIUA_OASIS_PONDS[2];
  const segA = evalBraidedSegment(
    x,
    z,
    southP.cx,
    southP.cz,
    southP.surfaceY,
    mainP.cx,
    mainP.cz,
    mainP.surfaceY
  );
  const segB = evalBraidedSegment(
    x,
    z,
    mainP.cx,
    mainP.cz,
    mainP.surfaceY,
    northP.cx,
    northP.cz,
    northP.surfaceY
  );
  const activeSeg = segA.minDist <= segB.minDist ? segA : segB;
  const chEdgeM = activeSeg.minDist - activeSeg.halfWidth;
  if (chEdgeM < minWaterDistM) {
    minWaterDistM = chEdgeM;
    nearestWaterX = activeSeg.cx;
    nearestWaterZ = activeSeg.cz;
  }

  if (activeSeg.minDist < activeSeg.halfWidth * 3.4) {
    const chApronT =
      1.0 - caiuaSmoothstep(activeSeg.halfWidth * 1.1, activeSeg.halfWidth * 3.4, activeSeg.minDist);
    const chBank = activeSeg.surfaceY + 0.85 + windRipple * 0.1;
    terrainWorldY = terrainWorldY * (1 - chApronT) + Math.min(terrainWorldY, chBank) * chApronT;

    if (activeSeg.minDist < activeSeg.halfWidth * 1.32) {
      const nDist = activeSeg.minDist / activeSeg.halfWidth;
      const carveT = 1.0 - caiuaSmoothstep(0.88, 1.32, nDist);
      const bedDepth = nDist < 1.0 ? 0.56 * Math.pow(Math.max(0, 1.0 - nDist * nDist), 1.1) : 0.0;
      const bankSlope = nDist >= 1.0 ? (nDist - 1.0) * 1.8 : 0.0;
      const braidBedY = activeSeg.surfaceY - bedDepth + bankSlope;
      terrainWorldY = terrainWorldY * (1 - carveT) + Math.min(terrainWorldY, braidBedY) * carveT;
    }

    if (activeSeg.minDist < activeSeg.halfWidth) {
      bestWaterSurfaceY = Math.max(bestWaterSurfaceY, activeSeg.surfaceY);
      if (bestWaterKind === 'dry') bestWaterKind = 'braided_channel';
    }
    if (activeSeg.minDist < activeSeg.halfWidth * 1.45) {
      shoreWetMask = Math.max(
        shoreWetMask,
        1.0 - caiuaSmoothstep(activeSeg.halfWidth * 0.92, activeSeg.halfWidth * 1.45, activeSeg.minDist)
      );
    }
  }

  const waterDepth = bestWaterKind !== 'dry' ? Math.max(0, bestWaterSurfaceY - terrainWorldY) : 0;
  const inWater = waterDepth > 0.015;
  const elevationASL =
    CAIUA_OASIS_CONFIG.baselineASL + (terrainWorldY - CAIUA_OASIS_CONFIG.baseWorldY);

  return {
    inSector: distS <= CAIUA_OASIS_CONFIG.radiusM,
    blendWeight,
    terrainWorldY,
    elevationASL,
    inWater,
    waterKind: inWater ? bestWaterKind : 'dry',
    waterSurfaceY: inWater ? bestWaterSurfaceY : -198.0,
    waterDepth,
    nearestWaterX,
    nearestWaterZ,
    shoreWetMask,
  };
}

export function getNearestUnifiedSectorForContinent(
  x: number,
  z: number,
  continent: UnifiedContinentId
): UnifiedCretaceousSectorSpec | null {
  const exact = getUnifiedCretaceousSectorAt(x, z);
  if (exact) return exact;
  if (
    continent === 'australia_png' ||
    continent === 'obsidian_caldera' ||
    continent === 'redstone_plateau'
  ) {
    return null;
  }
  let best: UnifiedCretaceousSectorSpec | null = null;
  let bestDist = Infinity;
  for (let i = 0; i < UNIFIED_CRETACEOUS_SECTORS.length; i++) {
    const sec = UNIFIED_CRETACEOUS_SECTORS[i];
    if (sec.continent !== continent) continue;
    const dist = Math.hypot(x - sec.anchorX, z - sec.anchorZ);
    if (dist < bestDist) {
      bestDist = dist;
      best = sec;
    }
  }
  return best;
}

export function classifyUnifiedContinentRegion(x: number, z: number): UnifiedContinentId {
  if (isInsideRedstonePlateau(x, z, 110)) return 'redstone_plateau';
  if (isInsideObsidianCaldera(x, z, 120)) return 'obsidian_caldera';
  const sec = getUnifiedCretaceousSectorAt(x, z);
  if (sec) return sec.continent;
  if (x >= -2950 && x <= 450 && z > 5350) return 'antarctica';
  if (x < -4150 && z > 2750) return 'patagonia';
  if (x < -6450 && z >= 1350 && z <= 2750) return 'north_africa_tethys';
  if (x < -5950 && z < 1350) return 'uk_chalk';
  if (x >= -3350 && x <= -1100 && z < -4100) return 'east_asia_jehol';
  if (x >= -6400 && x < -3100 && z < -3600) return 'mongolia_gobi';
  if (x >= 2500 && x <= 14550 && z <= -5950) return 'canadian_shield_manitoba';
  if (x > 4600 && z < 2350) return 'north_america_laramidia';
  return 'australia_png';
}

export const EROMANGA_STATES: Record<EromangaStateId, EromangaStateSpec> = {
  wa: {
    id: 'wa',
    code: 'WA',
    name: 'Western Australia',
    quadrantLabel: 'W · Broome, Carnarvon Rift & Perth Gingin Chalk',
    mapCornerLabel: 'WESTERN AUSTRALIA · BROOME · CARNARVON · PERTH',
    gpsLabel: '17.9°–31.3° S, 114°–122° E',
    formationLabel: 'Broome (~130 Ma) · Birdrong/Miria (~130–66 Ma) · Gingin Chalk (~99–83 Ma)',
    campId: 'broome_trackway_camp',
    accentHex: '#f97316',
    climateZone: 'tropical',
  },
  nt: {
    id: 'nt',
    code: 'NT',
    name: 'Northern Territory',
    quadrantLabel: 'NW · Coastal Inland Sea Edge',
    mapCornerLabel: 'NORTHERN TERRITORY · SHORELINE TRACKS',
    gpsLabel: '12.4° S, 130.8° E',
    formationLabel: 'Darwin Formation (~118–112 Ma)',
    campId: 'darwin_trackway_camp',
    accentHex: '#f59e0b',
    climateZone: 'warm_temperate',
  },
  qld: {
    id: 'qld',
    code: 'QLD',
    name: 'Queensland',
    quadrantLabel: 'NE / E · Laura, Winton, Maryborough & Whitsunday Arc',
    mapCornerLabel: 'QUEENSLAND · LAURA · WINTON · MARYBOROUGH',
    gpsLabel: '15.4°–25.5° S, 143°–152° E',
    formationLabel: 'Laura · Toolebuc · Winton · Maryborough (~112–94 Ma)',
    campId: 'richmond_sea_cliffs',
    accentHex: '#06b6d4',
    climateZone: 'warm_temperate',
  },
  sa: {
    id: 'sa',
    code: 'SA',
    name: 'South Australia',
    quadrantLabel: 'SW · Coober Pedy & Bulldog Shale',
    mapCornerLabel: 'SOUTH AUSTRALIA · COOBER PEDY OPAL SEA',
    gpsLabel: '29.0° S, 134.7° E',
    formationLabel: 'Bulldog Shale (~120–108 Ma · ~70° S)',
    campId: 'coober_pedy_station',
    accentHex: '#38bdf8',
    climateZone: 'cold_marine',
  },
  nsw: {
    id: 'nsw',
    code: 'NSW',
    name: 'New South Wales',
    quadrantLabel: 'SE · Lightning Ridge & Griman Creek',
    mapCornerLabel: 'NEW SOUTH WALES · LIGHTNING RIDGE',
    gpsLabel: '29.4° S, 147.7° E',
    formationLabel: 'Griman Creek Formation (~105–98 Ma)',
    campId: 'lightning_ridge_camp',
    accentHex: '#a855f7',
    climateZone: 'subpolar',
  },
  vic: {
    id: 'vic',
    code: 'VIC',
    name: 'Victoria',
    quadrantLabel: 'S-SE · Dinosaur Cove & Wonthaggi Polar Rift',
    mapCornerLabel: 'VICTORIA · DINOSAUR COVE & WONTHAGGI',
    gpsLabel: '38.65° S, 145.65° E',
    formationLabel: 'Wonthaggi & Eumeralla (~126–113 Ma · Polar)',
    campId: 'dinosaur_cove_station',
    accentHex: '#34d399',
    climateZone: 'polar_rift',
  },
  tas: {
    id: 'tas',
    code: 'TAS',
    name: 'Tasmania',
    quadrantLabel: 'Far S-SE · Dolerite Ridges & Tamar Rift (No Dinosaurs)',
    mapCornerLabel: 'TASMANIA · DOLERITE & TAMAR RIFT',
    gpsLabel: '41.4°–42.9° S, 147.1°–147.3° E',
    formationLabel: 'Tasmanian Polar Flora, Dolerite Escarpments & Tamar Rift (~115–100 Ma)',
    campId: 'tasmanian_forest_outpost',
    accentHex: '#10b981',
    climateZone: 'polar_rainforest',
  },
  png: {
    id: 'png',
    code: 'PNG',
    name: 'Papua New Guinea',
    quadrantLabel: 'N · Northern Australian Shelf (Warm Shallow Sea · No Dinosaurs)',
    mapCornerLabel: 'PAPUA NEW GUINEA · NORTHERN SHELF',
    gpsLabel: '5.8°–8.5° S, 143.5°–148.0° E',
    formationLabel: 'Wahgi · Chim · Ieru · Mullens (~115–90 Ma)',
    campId: 'wahgi_marine_float',
    accentHex: '#14b8a6',
    climateZone: 'tropical',
  },
};

export const EROMANGA_TIME_SLICES: Record<EromangaTimeSliceId, EromangaTimeSliceSpec> = {
  albian_high_sea: {
    id: 'albian_high_sea',
    shortLabel: 'Albian High-Sea (~112–105 Ma)',
    title: 'Albian High-Sea Archipelago (~112–105 Ma)',
    ageLabel: '~112–105 Ma',
    seaLevelDeltaM: 5.5,
    floodOffsetM: 6.2,
    treeDensityScale: 0.72,
    summary:
      'Higher Eromanga inland sea levels flood central Australia into cool-water bays, WA & NT tidal trackway beaches, deep ~70° S South Australian opal waters, and polar Victoria/Tasmania coastlines.',
  },
  winton_regression: {
    id: 'winton_regression',
    shortLabel: 'Winton Regression (~98–94 Ma)',
    title: 'Winton Floodplain Regression (~98–94 Ma)',
    ageLabel: '~98–94 Ma',
    seaLevelDeltaM: -6.2,
    floodOffsetM: 1.4,
    treeDensityScale: 1.32,
    summary:
      'Falling continental seas expose broad Austrosequoia redwood floodplains in QLD, dry WA Broome trackway shelves, Lightning Ridge opal deltas in NSW, and continuous Victoria–Tasmania polar forest corridors.',
  },
};
export const EROMANGA_SLICES = EROMANGA_TIME_SLICES;

let activeEromangaSlice: EromangaTimeSliceId = 'winton_regression';
const sliceListeners = new Set<(slice: EromangaTimeSliceId) => void>();

export function getActiveEromangaSlice(): EromangaTimeSliceId {
  return activeEromangaSlice;
}
export const getEromangaSlice = getActiveEromangaSlice;

export function getActiveEromangaSliceSpec(): EromangaTimeSliceSpec {
  return EROMANGA_TIME_SLICES[activeEromangaSlice];
}

export function setActiveEromangaSlice(slice: EromangaTimeSliceId): boolean {
  if (activeEromangaSlice === slice) return false;
  activeEromangaSlice = slice;
  for (const fn of sliceListeners) {
    try {
      fn(slice);
    } catch {
      // ignore listener errors
    }
  }
  return true;
}
export const setEromangaSlice = setActiveEromangaSlice;

export function subscribeEromangaSlice(fn: (slice: EromangaTimeSliceId) => void): () => void {
  sliceListeners.add(fn);
  return () => {
    sliceListeners.delete(fn);
  };
}

/**
 * Classifies any world coordinate on the 8000×8000m (-4000..+4000) Cretaceous Australia continent
 * into its exact real-world Australian state compass position:
 *   W   (x < -2150)                            -> Western Australia (Broome Sandstone Tropical Coast)
 *   NW  (-2150 <= x < 0, z < 120)              -> Northern Territory (Darwin coastal trackways)
 *   NE  (x >= 0, z < 120) or East volcanic arc -> Queensland (Richmond, Winton & Whitsunday Arc)
 *   SW  (-2150 <= x < 100, z >= 120)           -> South Australia (Coober Pedy & Bulldog Shale)
 *   SE  (x >= 100, 120 <= z < 2150)            -> New South Wales (Lightning Ridge / Griman Creek)
 *   S-SE (x >= 100, 2150 <= z < 3120)          -> Victoria (Dinosaur Cove & Wonthaggi Polar Rift)
 *   Far S-SE (x >= 450, z >= 3120)             -> Tasmania (Polar Forest Corridor · ZERO Dinosaurs!)
 */
export function classifyEromangaState(x: number, z: number): EromangaStateId {
  // Far North margin above NT & QLD -> Papua New Guinea Northern Australian Shelf (strictly zero dinosaurs!)
  if (z < -2250) return 'png';
  if (x < -2150) return 'wa';
  // Far Southern Peninsula below Victoria -> Tasmania (strict zero-dinosaur polar rainforest)
  if (z >= 3120 && x >= 450) return 'tas';
  // S-SE below NSW -> Victoria Polar Rift Valley (Dinosaur Cove & Wonthaggi)
  if (z >= 2150 && x >= 100) return 'vic';
  // East volcanic margin stays Queensland even slightly south of z=120
  if (x > 2050 && z < 900) return 'qld';
  if (z < 120) {
    return x < 0 ? 'nt' : 'qld';
  }
  return x < 100 ? 'sa' : 'nsw';
}

export function classifyPngSubSector(x: number, z: number): PngSubSectorId {
  // Wahgi Valley Deep Slope (NW/W deep open-ocean foraminifera chalk margin)
  if (x < -120 || (z < -3550 && x < 420)) return 'wahgi_slope';
  // Mullens Harbour & Wapenamanda Shallows (E warm sandy echinoid & bivalve beds)
  if (x >= 920) return 'mullens_wapenamanda';
  // Chim, Kerabi & Ieru Reef Shelf (central volcanic-tuff ammonite reef)
  return 'ieru_chim_reef';
}

export function classifyWaSubBasin(_x: number, z: number): WaSubBasinId {
  // Far West NW: Broome Sandstone Tropical Coast (~130 Ma)
  if (z < -300) return 'broome';
  // Mid-West WA: Southern Carnarvon Basin · Birdrong Sandstone & Winning Group (~130–95 Ma) + Miria Marl (~68–66 Ma)
  if (z < 850) return 'carnarvon';
  // Southwest WA: Perth Basin · Gingin Chalk & Molecap Greensand (~99–83 Ma)
  return 'perth';
}

export function classifyQldSubBasin(x: number, z: number): QldSubBasinId {
  // Far North QLD: Laura Basin / Cape York fluvial deltas & coal swamps
  if (z < -1720 && x > 650) return 'laura_cape_york';
  // Southeast QLD: Maryborough Basin volcanic back-arc swamp & fossil decapod coast
  if (x > 1880 && z > -780) return 'maryborough';
  // Central/NW QLD: Richmond Eromanga cliffs & Winton redwood floodplains
  return 'richmond_winton';
}

export function getEromangaStateSpec(x: number, z: number): EromangaStateSpec {
  return EROMANGA_STATES[classifyEromangaState(x, z)];
}

/**
 * Deterministic Whitsunday Volcanic Arc caldera peaks along the eastern Queensland margin
 * of the 8000×8000m (-4000..+4000) Cretaceous Australia continent.
 */
export const WHITSUNDAY_CALDERAS: ReadonlyArray<{
  x: number;
  z: number;
  radius: number;
  height: number;
  craterRadius: number;
  craterDepth: number;
}> = [
  { x: 2520, z: -980, radius: 520, height: 185, craterRadius: 112, craterDepth: 40 },
  { x: 2580, z: 540, radius: 480, height: 162, craterRadius: 100, craterDepth: 34 },
  { x: 3320, z: -1860, radius: 560, height: 210, craterRadius: 120, craterDepth: 46 },
];

export function evaluateWhitsundayVolcanicArc(x: number, z: number): {
  elevationM: number;
  elevationLiftM: number;
  basaltMask: number;
} {
  // Volcanic arc runs along eastern Queensland & northern NSW margin (fades east into open Coral Sea past x=3150)
  const southFade = Math.max(0, Math.min(1, (1650 - z) / 680));
  const eastFade = Math.max(0, Math.min(1, (3250 - x) / 650));
  const northFade = Math.max(0, Math.min(1, (z + 2450) / 550));
  const ridgeT = Math.max(0, Math.min(1, (x - 1780) / 960)) * southFade * eastFade * northFade;
  if (ridgeT <= 0.001) {
    return { elevationM: 0, elevationLiftM: 0, basaltMask: 0 };
  }
  const smoothRidge = ridgeT * ridgeT * (3 - 2 * ridgeT);
  const undulation =
    Math.sin(z * 0.0034 + 0.6) * 26.0 +
    Math.cos(z * 0.0072 - x * 0.0041) * 16.0 +
    Math.sin(x * 0.011 + z * 0.0088) * 7.5;

  let elev = smoothRidge * (62.0 + Math.max(0, undulation));

  for (let i = 0; i < WHITSUNDAY_CALDERAS.length; i++) {
    const c = WHITSUNDAY_CALDERAS[i];
    const d = Math.hypot(x - c.x, z - c.z);
    if (d < c.radius * 1.65) {
      const cone = Math.exp(-((d * d) / (c.radius * c.radius * 0.56)));
      let peakH = cone * c.height;
      if (d < c.craterRadius * 1.4) {
        const bowl = Math.exp(-((d * d) / (c.craterRadius * c.craterRadius * 0.52)));
        peakH -= bowl * c.craterDepth;
      }
      elev += Math.max(0, peakH);
    }
  }

  return {
    elevationM: elev,
    elevationLiftM: elev,
    basaltMask: Math.min(1, smoothRidge * 1.25),
  };
}

/**
 * Computes the continental macro-topography offset (in meters, relative to water plane)
 * across the unified 8000×8000m Cretaceous Australia continent:
 *   - W (WA): Warm red Broome Sandstone tidal beaches, flat trackway shelves & western tropical ocean bay
 *   - NW (NT): Gently sloping tidal coastal mudflats & sandstone trackway shelves
 *   - NE (QLD): Richmond limestone bluff, Winton redwood floodplain & Eastern Whitsunday Volcanic Arc
 *   - SW (SA): Deep cold ~70° S opal sea basin bordered in the SW by pale Bulldog Shale cliffs
 *   - SE (NSW): Braided Lightning Ridge coastal lagoons & pale Griman Creek sandstone ridges
 *   - S-SE (VIC): Antarctic-Circle Polar Rift Valley (Dinosaur Cove & Wonthaggi) with braided frost creeks
 *   - Far S-SE (TAS): Misty cool-temperate Tasmanian Polar Forest Corridor peninsula & highland ridges
 */
export function evaluateEromangaContinentalOffset(
  x: number,
  z: number,
  sliceId: EromangaTimeSliceId
): number {
  const slice = EROMANGA_TIME_SLICES[sliceId];

  // Central Eromanga Inland Sea trough running roughly NNW -> SSW with meandering bays
  const seaAxisX = -460 + Math.sin(z * 0.00115) * 420 + Math.cos(z * 0.00058 + 0.4) * 260;
  const distFromSeaAxis = Math.abs(x - seaAxisX);
  // Taper inland sea south of z = 2250 so Victoria & Tasmania form dry polar rift highlands
  const seaSouthTaper = Math.max(0, Math.min(1, (2650 - z) / 800));
  const seawayDep = -17.5 * Math.exp(-((distFromSeaAxis * distFromSeaAxis) / (780 * 780))) * seaSouthTaper;

  // 0. FAR WEST — Western Australia:
  //    - NW WA (Broome Sandstone, ~130 Ma): Warm red tidal beaches & trackway shelves
  //    - Mid-West WA (Southern Carnarvon Basin, ~130–95 Ma + Miria Marl): Opening Indian Ocean rift coast
  //    - SW WA (Perth Basin, ~99–83 Ma): Gingin Chalk & Molecap Greensand coccolithophore chalk cliffs & bays
  let waOffset = 0;
  if (x < -1850) {
    // Western Indian Ocean basin west of x = -3420 (carving gently west of coastal cliffs)
    const westOceanT = Math.max(0, Math.min(1, (-x - 3420) / 560));
    const westOceanDep = -21.0 * westOceanT * westOceanT;
    // Broad coastal sandstone headland & trackway shelf around Broome Trackway Camp (-3120, -1080)
    const broomeCampDist = Math.hypot(x - -3120, z - -1080);
    const broomeBluff = Math.exp(-((broomeCampDist * broomeCampDist) / (760 * 760))) * 15.5;
    // Wide gently sloping red Broome Sandstone tidal beach bench (-3340..-2240, -1950..+450)
    const beachBandX = Math.exp(-(((x - -2780) ** 2) / (680 * 680)));
    const beachBandZ = Math.exp(-(((z - -720) ** 2) / (1350 * 1350)));
    const broomeTidalShelf = beachBandX * beachBandZ * 8.6;
    // Warm tropical coral-reef inlet around (-3360, -620) keeping Broome Marine Slab right on shoreline
    const coralBayDist = Math.hypot(x - -3360, z - -620);
    const coralLagoon = -10.5 * Math.exp(-((coralBayDist * coralBayDist) / (460 * 460)));
    // Mid-West WA: Southern Carnarvon Basin · Birdrong Indian Ocean rift headland (-3160, 260) & rift bay (-3480, 380)
    const carnarvonDist = Math.hypot(x - -3160, z - 260);
    const carnarvonBluff = Math.exp(-((carnarvonDist * carnarvonDist) / (580 * 580))) * 15.2;
    const birdrongBayDist = Math.hypot(x - -3480, z - 380);
    const birdrongRiftBay = -10.8 * Math.exp(-((birdrongBayDist * birdrongBayDist) / (420 * 420)));
    // SW WA: Perth Basin · Gingin Chalk & Molecap Greensand cliff (-3160, 1460) & chalk sea bay (-3520, 1360)
    const perthDist = Math.hypot(x - -3160, z - 1460);
    const perthChalkCliff = Math.exp(-((perthDist * perthDist) / (620 * 620))) * 16.8;
    const ginginBayDist = Math.hypot(x - -3520, z - 1360);
    const ginginChalkBay = -11.4 * Math.exp(-((ginginBayDist * ginginBayDist) / (450 * 450)));
    // Southern WA coastal plateau connecting cleanly east toward SA
    const swWaPlateau =
      Math.max(0, Math.min(1, (-x - 2100) / 850)) *
      Math.max(0, Math.min(1, (z - 250) / 1100)) *
      (1.0 - westOceanT) *
      13.0;
    waOffset =
      westOceanDep +
      broomeBluff +
      broomeTidalShelf +
      coralLagoon +
      carnarvonBluff +
      birdrongRiftBay +
      perthChalkCliff +
      ginginChalkBay +
      swWaPlateau;
  }

  // 1. NW — Northern Territory: Coastal tidal sandstone flats & warm-cool northern shoreline
  let ntLift = 0;
  if (x < 0 && x > -2450 && z < 200) {
    const ntDist = Math.hypot(x - -1720, z - -1620);
    const shelf = Math.exp(-((ntDist * ntDist) / (1150 * 1150)));
    const tidalTerrace =
      Math.exp(-((Math.hypot(x - -1380, z - -1240) ** 2) / (680 * 680))) * 5.8;
    ntLift = shelf * 13.5 + tidalTerrace;
  }

  // 2. NE / E — Queensland: Richmond coastal cliffs, Winton uplands, Far North Laura/Cape York delta & SE Maryborough back-arc bay
  let qldLift = 0;
  if (x > -420 && z < 980) {
    const richmondBluff = Math.exp(-((x * x + z * z) / (360 * 360))) * 14.5;
    const wintonUpland =
      Math.exp(-(((x - 980) ** 2 + (z - -1420) ** 2) / (1120 * 1120))) * 19.5;
    const lauraDeltaBluff =
      Math.exp(-(((x - 1280) ** 2 + (z - -1960) ** 2) / (480 * 480))) * 16.5;
    const maryboroughBluff =
      Math.exp(-(((x - 2320) ** 2 + (z - -320) ** 2) / (460 * 460))) * 14.8;
    const maryboroughBay =
      -9.6 * Math.exp(-(((x - 2160) ** 2 + (z - -160) ** 2) / (340 * 340)));
    const nePlateau =
      Math.max(0, Math.min(1, (x + 150) / 1400)) *
      Math.max(0, Math.min(1, (-z + 300) / 1400)) *
      11.0;
    qldLift = richmondBluff + wintonUpland + lauraDeltaBluff + maryboroughBluff + maryboroughBay + nePlateau;
  }

  // 3. SW — South Australia: Deep cold high-latitude Eromanga Sea basin + Bulldog Shale opal cliffs
  let saOffset = 0;
  if (x < 200 && x > -2450 && z > -100 && z < 3200) {
    const deepSeaDist = Math.hypot(x - -760, z - 940);
    const saDeepBasin = -16.5 * Math.exp(-((deepSeaDist * deepSeaDist) / (860 * 860)));
    const cpDist = Math.hypot(x - -1760, z - 1680);
    const bulldogMesa = Math.exp(-((cpDist * cpDist) / (880 * 880))) * 28.0;
    const farSwRim =
      Math.max(0, Math.min(1, (-x - 1200) / 1100)) *
      Math.max(0, Math.min(1, (z - 1050) / 1100)) *
      Math.max(0, Math.min(1, (2650 - z) / 700)) *
      16.0;
    // Great Australian Bight cold Southern Ocean south of SA (z > 2500, x < 400)
    const bightT = Math.max(0, Math.min(1, (z - 2550) / 750)) * Math.max(0, Math.min(1, (520 - x) / 700));
    const bightDep = -20.0 * bightT;
    saOffset = saDeepBasin + bulldogMesa + farSwRim + bightDep;
  }

  // 4. SE — New South Wales: Lightning Ridge coastal lagoons & Griman Creek sandstone ridges
  let nswOffset = 0;
  if (x > -100 && z > 0 && z < 2450) {
    const lrDist = Math.hypot(x - 1580, z - 1680);
    const grimanRidge = Math.exp(-((lrDist * lrDist) / (980 * 980))) * 22.0;
    const seShelf =
      Math.max(0, Math.min(1, (x - 180) / 1200)) *
      Math.max(0, Math.min(1, (z - 220) / 1200)) *
      Math.max(0, Math.min(1, (2420 - z) / 520)) *
      12.5;
    const lagoonWaveA = Math.sin(x * 0.0056 + z * 0.0044) * Math.cos(z * 0.0038 - x * 0.0029);
    const lagoonCarve =
      lagoonWaveA > 0.36
        ? -Math.min(11.0, (lagoonWaveA - 0.36) * 19.5) *
          Math.max(0, Math.min(1, (x - 240) / 500)) *
          Math.max(0, Math.min(1, (z - 280) / 500)) *
          Math.max(0, Math.min(1, (2260 - z) / 420)) *
          (1.0 - Math.exp(-((lrDist * lrDist) / (260 * 260))))
        : 0;
    nswOffset = grimanRidge + seShelf + lagoonCarve;
  }

  // 5. S-SE (below NSW) — Victoria: Dinosaur Cove & Wonthaggi Antarctic-Circle Polar Rift Valley
  let vicOffset = 0;
  if (x > -100 && z > 1950 && z < 3400) {
    const dcDist = Math.hypot(x - 1320, z - 2660);
    const wonDist = Math.hypot(x - 1960, z - 2540);
    const vicUpland =
      Math.exp(-((dcDist * dcDist) / (1050 * 1050))) * 21.5 +
      Math.exp(-((wonDist * wonDist) / (960 * 960))) * 19.0;
    // Polar rift valley floor & braided meltwater river meandering across Dinosaur Cove -> Wonthaggi
    const riftRiverZ = 2580 + Math.sin(x * 0.0032) * 155 + Math.cos(x * 0.0068) * 65;
    const distFromRiftRiver = Math.abs(z - riftRiverZ);
    const riftValleyCarve =
      distFromRiftRiver < 165
        ? -9.5 *
          Math.exp(-((distFromRiftRiver * distFromRiftRiver) / (78 * 78))) *
          Math.max(0, Math.min(1, (x - 320) / 450)) *
          (1.0 - Math.exp(-((dcDist * dcDist) / (190 * 190)))) *
          (1.0 - Math.exp(-((wonDist * wonDist) / (190 * 190))))
        : 0;
    // Rift escarpment ridges along northern Victorian border
    const riftEscarpment =
      Math.exp(-(((z - 2240) ** 2) / (210 * 210))) *
      Math.max(0, Math.min(1, (x - 250) / 700)) *
      Math.max(0, Math.min(1, (3100 - x) / 700)) *
      13.5;
    vicOffset = vicUpland + riftValleyCarve + riftEscarpment;
  }

  // 6. FAR S-SE PENINSULA (below Victoria) — Tasmania:
  //    Stepped Jurassic–Cretaceous Columnar Dolerite Cliff Ridges + Tamar/Bass Rift Graben (ZERO Dinosaurs!)
  let tasOffset = 0;
  if (z > 2920) {
    const tasDist = Math.hypot(x - 1620, z - 3560);
    const tasCore = Math.exp(-((tasDist * tasDist) / (920 * 920))) * 34.0;
    // Connected forested Bass land-bridge corridor linking Victoria to Tasmania around x = 1580
    const bridgeX = Math.exp(-(((x - 1560) ** 2) / (460 * 460)));
    const bridgeZ = Math.exp(-(((z - 3150) ** 2) / (300 * 300)));
    const polarCorridor = bridgeX * bridgeZ * 17.5;
    // Tamar / Bass Rift Graben trough along northern Tasmania (1440, 3290)
    const tamarGrabenX = Math.exp(-(((x - 1440) ** 2) / (260 * 260)));
    const tamarGrabenZ = Math.exp(-(((z - 3290) ** 2) / (140 * 140)));
    const tamarRiftTrough = -13.5 * tamarGrabenX * tamarGrabenZ;
    // Dramatic stepped columnar dolerite plateau cliffs flanking Tasmania's rainforest highlands
    const rawDoleriteWave =
      Math.sin(x * 0.0085 + z * 0.0068) * 14.0 + Math.cos(x * 0.0054 - z * 0.0094) * 11.0;
    const steppedDolerite = Math.round(Math.max(0, rawDoleriteWave) / 4.2) * 4.2;
    const campFlatGuard = 1.0 - Math.exp(-((tasDist * tasDist) / (155 * 155)));
    const tasRidges =
      Math.exp(-((tasDist * tasDist) / (780 * 780))) * steppedDolerite * 1.45 * campFlatGuard;
    // Deep Southern Ocean flanking Tasmania to the west (x < 680) and far east (x > 2750)
    const westStrait = Math.max(0, Math.min(1, (820 - x) / 560)) * Math.max(0, Math.min(1, (z - 3020) / 380));
    const eastStrait = Math.max(0, Math.min(1, (x - 2620) / 620)) * Math.max(0, Math.min(1, (z - 3020) / 380));
    const southernOceanDep = -24.0 * Math.max(westStrait, eastStrait);
    tasOffset = tasCore + polarCorridor + tamarRiftTrough + tasRidges + southernOceanDep;
  }

  // 7. FAR NORTH (North of NT & QLD, z < -2050) — Papua New Guinea · Northern Australian Shelf:
  //    Overwhelmingly submerged warm shallow continental shelf & volcanic reef margin (~92% water, ZERO dinosaurs!)
  //    with Wahgi Valley Deep Slope, Chim/Kerabi/Ieru Reef Shelf, Mullens Harbour/Wapenamanda Shallows,
  //    and sparse volcanic-sediment reef islets (including fast-travel research buoys across all 3 PNG sub-sectors).
  let pngOffset = 0;
  let pngIsletGuard = 1.0;
  if (z < -1950) {
    const northShelfT = Math.max(0, Math.min(1, (-z - 1950) / 520));
    const smoothNorth = northShelfT * northShelfT * (3 - 2 * northShelfT);

    // Broad warm shallow open shelf (-7.5m to -11.5m), deepening along the Wahgi Valley Deep Slope (-17m)
    const wahgiSlopeDist = Math.hypot(x - -540, z - -3720);
    const wahgiTrench = -11.5 * Math.exp(-((wahgiSlopeDist * wahgiSlopeDist) / (980 * 980)));
    const shelfBasin = -15.5 * smoothNorth + wahgiTrench;

    // Gentle sandy reef shoals at Chim/Kerabi/Ieru (480, -3040) & Mullens/Wapenamanda (1420, -3380)
    // Stay submerged (-1.8m to -4.5m) for shallow reef diving & benthic urchins/bivalves!
    const ieruShoal = 8.4 * Math.exp(-(((x - 480) ** 2 + (z - -3040) ** 2) / (580 * 580)));
    const mullensShoal = 9.2 * Math.exp(-(((x - 1420) ** 2 + (z - -3380) ** 2) / (620 * 620)));

    // Small volcanic-sediment coastal islets & PNG fast-travel buoy tuff atolls (safe dry spawns!)
    const wahgiFloatIslet = 23.5 * Math.exp(-(((x - 120) ** 2 + (z - -3180) ** 2) / (150 * 150)));
    const wahgiBuoyIslet = 25.0 * Math.exp(-(((x - -420) ** 2 + (z - -3560) ** 2) / (135 * 135)));
    const ieruBuoyIslet = 22.0 * Math.exp(-(((x - 600) ** 2 + (z - -3160) ** 2) / (130 * 130)));
    const mullensBuoyIslet = 22.0 * Math.exp(-(((x - 1560) ** 2 + (z - -3280) ** 2) / (130 * 130)));
    const isletWest = 21.0 * Math.exp(-(((x - -1240) ** 2 + (z - -2980) ** 2) / (135 * 135)));
    const isletEast = 22.0 * Math.exp(-(((x - 1860) ** 2 + (z - -2880) ** 2) / (145 * 145)));
    const isletNorth = 20.5 * Math.exp(-(((x - 760) ** 2 + (z - -3860) ** 2) / (130 * 130)));

    const maxIslet = Math.max(
      wahgiFloatIslet,
      wahgiBuoyIslet,
      ieruBuoyIslet,
      mullensBuoyIslet,
      isletWest,
      isletEast,
      isletNorth
    );
    if (maxIslet > 8.0) {
      pngIsletGuard = 0.28; // Keep the Wahgi Float & reef islets safely above high tide in both slices
    }

    pngOffset = shelfBasin + ieruShoal + mullensShoal + maxIslet;
  }

  // Natural braided channels & coastal shoals modulated by the active sea-level slice
  const microShoals =
    Math.sin(x * 0.0045 - z * 0.0037) * 5.2 +
    Math.cos(x * 0.0092 + z * 0.0078) * 2.8;

  // Deep open ocean channels separating Australia+PNG heartland from outer continents & offshore islands
  const hasOceanHere = getEromangaSectorHasOceanAt(x, z);
  let outerOceanDep = 0;
  const eastOpenT = Math.max(0, Math.min(1, (x - 2750) / 650));
  const southOpenT = Math.max(0, Math.min(1, (z - 4050) / 600));
  const northOpenT = Math.max(0, Math.min(1, (-z - 4050) / 600));
  const westOpenT = Math.max(0, Math.min(1, (-x - 3650) / 600));
  const openOceanMask = Math.max(eastOpenT, southOpenT, northOpenT, westOpenT);
  if (openOceanMask > 0.001 && hasOceanHere) {
    outerOceanDep = -19.5 * openOceanMask * openOceanMask;
  }

  // Connected outer continental plateaus, coastal lagoons & deep Tethys marine shelf
  let outerContinentLift = 0;
  let outerMarineCarve = 0;
  let outerLandGuard = hasOceanHere ? 1.0 : 0.0;
  const continent = classifyUnifiedContinentRegion(x, z);
  if (continent !== 'australia_png') {
    for (let i = 0; i < UNIFIED_CRETACEOUS_SECTORS.length; i++) {
      const sec = UNIFIED_CRETACEOUS_SECTORS[i];
      if (sec.id === 'obsidian_caldera_island' || sec.id === 'redstone_plateau_island') continue;
      const dx = x - sec.anchorX;
      const dz = z - sec.anchorZ;
      const d2 = dx * dx + dz * dz;
      const r2 = sec.radiusM * sec.radiusM;
      if (sec.id === 'cremlingen_speeton_shelf') {
        // Deep Tethys coastal marine shelf (-12m) for Acamptonectes with a dry reef islet at the exact camp anchor
        if (d2 < r2 * 1.4) {
          const basin = Math.exp(-d2 / (r2 * 0.65));
          outerMarineCarve = Math.min(outerMarineCarve, -13.5 * basin);
        }
        if (d2 < 110 * 110) {
          const reefIslet = 38.0 * Math.exp(-d2 / (64 * 64));
          outerContinentLift = Math.max(outerContinentLift, reefIslet);
        }
        continue;
      }
      if (d2 < r2 * 2.8) {
        const plateau = Math.exp(-d2 / (r2 * 1.05));
        const ridge =
          (Math.sin(x * 0.0062 + z * 0.0041) * 4.5 + Math.cos(x * 0.0033 - z * 0.0072) * 3.5) *
          plateau;
        const baseLift =
          sec.id === 'purbeck_swanage_uk' ||
          sec.id === 'altan_uul_nemegt_mn' ||
          sec.id === 'bissekty_kyzylkum_uz' ||
          sec.id === 'lo_hueco_cuenca_spain'
            ? 32.0
            : sec.continent === 'antarctica'
              ? 36.0
              : sec.continent === 'north_africa_tethys'
                ? 36.5
                : sec.continent === 'uk_chalk'
                  ? 38.5
                  : sec.continent === 'east_asia_jehol'
                    ? 36.0
                    : sec.continent === 'patagonia'
                      ? 37.5
                      : sec.continent === 'mongolia_gobi'
                        ? 37.5
                        : 37.0;
        outerContinentLift = Math.max(outerContinentLift, baseLift * plateau + ridge);
        // Ensure inland sectors (hasOcean: false) never slump below sea level at outer sector margins
        if (!sec.hasOcean && d2 < r2 * 1.65) {
          const inlandFloor = 31.5 * Math.exp(-d2 / (r2 * 2.4));
          outerContinentLift = Math.max(outerContinentLift, inlandFloor);
        }
      }
    }
    // Spacious continental landmasses joining adjacent formations within each continent (never crossing into Australia)
    if (continent === 'patagonia') {
      const patCore = 33.5 * Math.exp(-(((x + 6550) / 2150) ** 2 + ((z - 5450) / 1750) ** 2));
      const brazilCore = 32.5 * Math.exp(-(((x + 6150) / 2100) ** 2 + ((z - 3650) / 1250) ** 2));
      outerContinentLift = Math.max(outerContinentLift, patCore, brazilCore);
    } else if (continent === 'antarctica') {
      const antCore = 34.5 * Math.exp(-(((x + 1450) / 1280) ** 2 + ((z - 6850) / 960) ** 2));
      outerContinentLift = Math.max(outerContinentLift, antCore);
    } else if (continent === 'north_africa_tethys') {
      const bahariyaShelf = 34.5 * Math.exp(-(((x + 8150) / 920) ** 2 + ((z - 2150) / 860) ** 2));
      outerContinentLift = Math.max(outerContinentLift, bahariyaShelf);
    } else if (continent === 'east_asia_jehol') {
      const eastAsiaCore = 33.0 * Math.exp(-(((x + 2400) / 920) ** 2 + ((z + 5450) / 1320) ** 2));
      outerContinentLift = Math.max(outerContinentLift, eastAsiaCore);
    } else if (continent === 'mongolia_gobi') {
      const gobiCore = 34.0 * Math.exp(-(((x + 4750) / 1650) ** 2 + ((z + 5550) / 1750) ** 2));
      outerContinentLift = Math.max(outerContinentLift, gobiCore);
    } else if (continent === 'uk_chalk') {
      const europeNorth = 34.5 * Math.exp(-(((x + 7950) / 1150) ** 2 + ((z + 4750) / 2150) ** 2));
      const iberiaSouth = 33.5 * Math.exp(-(((x + 8200) / 980) ** 2 + ((z + 750) / 2150) ** 2));
      outerContinentLift = Math.max(outerContinentLift, europeNorth, iberiaSouth);
    } else if (continent === 'north_america_laramidia') {
      const laramidiaNorth = 34.0 * Math.exp(-(((x - 6850) / 2050) ** 2 + ((z + 4550) / 2350) ** 2));
      const gulfMexicoSouth = 33.0 * Math.exp(-(((x - 7900) / 1350) ** 2 + ((z + 550) / 2450) ** 2));
      outerContinentLift = Math.max(outerContinentLift, laramidiaNorth, gulfMexicoSouth);
    } else if (continent === 'canadian_shield_manitoba') {
      // Interconnected Saskatchewan Corridor -> Manitoba Shield & Escarpment
      // -> Ontario Shield & Niagara Escarpment -> Maine -> Nova Scotia & Maritime Corridor
      const skWestSouth = 31.0 * Math.exp(-(((x - 3650) / 1450) ** 2 + ((z + 7320) / 1450) ** 2));
      const skBasin = 31.2 * Math.exp(-(((x - 4550) / 1350) ** 2 + ((z + 8220) / 1080) ** 2));
      const shieldWest = 32.0 * Math.exp(-(((x - 6350) / 1550) ** 2 + ((z + 8350) / 980) ** 2));
      const shieldNorth = 31.0 * Math.exp(-(((x - 6450) / 1050) ** 2 + ((z + 9050) / 680) ** 2));
      const shieldEast = 30.2 * Math.exp(-(((x - 8050) / 1180) ** 2 + ((z + 8020) / 760) ** 2));
      const ontarioEscarpment = 32.2 * Math.exp(-(((x - 10050) / 1650) ** 2 + ((z + 7560) / 1180) ** 2));
      const appalachiaNovaScotia = 31.8 * Math.exp(-(((x - 12650) / 1950) ** 2 + ((z + 7620) / 1420) ** 2));
      const maritimeNorth = 31.4 * Math.exp(-(((x - 13480) / 1150) ** 2 + ((z + 8450) / 950) ** 2));
      let shieldLift = Math.max(
        skWestSouth,
        skBasin,
        shieldWest,
        shieldNorth,
        shieldEast,
        ontarioEscarpment,
        appalachiaNovaScotia,
        maritimeNorth
      );

      // Rugged Precambrian granite / Ruttan greenstone / Pikwitonei gneiss / North Mountain basalt & escarpment ridges
      const gneissRidge =
        Math.sin(x * 0.0095 - z * 0.0062) * 3.8 +
        Math.cos(x * 0.017 + z * 0.014) * 2.1;
      shieldLift += gneissRidge * Math.min(1, shieldLift / 22.0);

      // Fort à la Corne (~100 Ma) weathered volcanic kimberlite tuff craters & rimmed delta pools around (4180, -7520)
      const dKimb = Math.hypot(x - 4275, z + 7465);
      if (dKimb < 135) {
        const rim = Math.exp(-(((dKimb - 62) / 24) ** 2)) * 6.8;
        const bowl = Math.exp(-((dKimb / 42) ** 2)) * -7.5;
        shieldLift += rim + bowl;
      }

      // Carve Western Interior Seaway inlets, Saskatchewan lakes, Great Lakes / Atlantic coves & Bay of Fundy estuaries
      const inlets = [
        [3180, -8020, 130, 100], // Delaronde / Big River Lake Cove
        [3630, -7660, 125, 100], // Emma Lake Basin
        [3900, -7310, 125, 95],  // East Prince Albert River Forks
        [3710, -6760, 135, 105], // Wakaw Valley River Channel
        [4480, -6360, 155, 115], // Weyburn / Souris Seaway Margin
        [4320, -7480, 145, 110], // Fort à la Corne Brackish Amber Delta Channel
        [4630, -7870, 140, 115], // Candle Lake Basin Cove
        [4120, -7980, 130, 105], // Bittern / Waskesiu Lake
        [4410, -8400, 130, 105], // South Montreal / Molanosa Shore
        [4260, -8880, 125, 100], // West Montreal Lake Bay
        [5020, -8520, 145, 110], // Central Montreal Lake / Timber Bay
        [5610, -8120, 135, 105], // Narrow Hills Esker Lake Chain
        [6120, -8680, 140, 110], // Ruttan Greenstone / Leaf Rapids Cove
        [6720, -8200, 140, 110], // Moak Lake East Cove
        [6700, -8990, 135, 105], // Gauer-Chapman North Lake Bay
        [7490, -8130, 150, 115], // Kelsey West Split Lake Inlet
        [8140, -7840, 180, 135], // South Split Lake Eastern Seaway Arm
        [8820, -8020, 220, 165], // Ilford-Kettle Open Hudson / Western Interior Seaway Shelf
        [9490, -7560, 165, 120], // Neepawa / Manitoba Escarpment Seaway Margin
        [10180, -7620, 155, 115], // Lake Superior / Slate Islands Cove
        [10890, -7320, 140, 105], // Halton / Niagara Escarpment Gorge
        [11580, -7360, 160, 120], // Small Point / Casco Coast Atlantic Bay
        [12120, -7110, 145, 110], // Weymouth / St. Mary's Bay Margin
        [12310, -7610, 145, 105], // Digby Gut / Annapolis Basin Estuary
        [12800, -7760, 155, 115], // Annapolis / Fundy Rift Bay
        [12670, -7060, 135, 105], // Tobeatic / Lake Rossignol Granite Basin
        [13210, -7260, 140, 105], // Bridgewater / LaHave River Estuary
        [13850, -7480, 150, 110], // Musquodoboit / Chaswood Fluvial Basin
        [13340, -8160, 155, 115], // Chignecto Isthmus Tidal Margin / Coal Swamp Lagoon
        [13950, -8560, 175, 125], // Northumberland Strait / PEI Redbed Channel
      ];
      let lakeCarve = 0;
      for (let k = 0; k < inlets.length; k++) {
        const c = Math.exp(
          -(((x - inlets[k][0]) / inlets[k][2]) ** 2 + ((z - inlets[k][1]) / inlets[k][3]) ** 2)
        );
        if (c > lakeCarve) lakeCarve = c;
      }
      if (lakeCarve > 0.05) {
        shieldLift = shieldLift * (1 - lakeCarve * 0.92) - 8.5 * lakeCarve;
      }

      // Site-Authentic Multi-Era Strata Horizon Water-Level Modulation:
      // Marine Ordovician/Devonian/Silurian carbonate reef zones (waterLevelOffsetM > 2m) flood into
      // warm tropical reef seas, while terrestrial Carboniferous Coal Swamps (Chignecto) &
      // Early Permian Redbeds (Northumberland Strait / PEI) stay DRY GROUNDED LAND!
      const activeHorizon = getActiveSiteStrataHorizon();
      if (activeHorizon === 'paleozoic') {
        const pz = resolvePuzzleZoneAtWorldPos('eromanga_winton', x, z);
        const hSpec = getActiveHorizonSpecForZone(pz, 'paleozoic');
        if (hSpec.waterLevelOffsetM > 2.0) {
          const reefMounds = Math.sin(x * 0.028) * Math.cos(z * 0.028) * 1.45;
          shieldLift = Math.min(shieldLift - hSpec.waterLevelOffsetM + reefMounds, 21.8 + reefMounds);
        } else {
          // Terrestrial Carboniferous Coal Swamp / Early Permian Redbed Banks (gentle coastal relief)
          shieldLift += 0.65;
        }
      } else if (activeHorizon === 'cenozoic') {
        // AFTER DINOS (Pleistocene ~15–10 ka): Glacial Lake Agassiz benches & broad flat mammoth steppe
        shieldLift += 1.2;
      }

      // Flatten scenic grounded lakeside camp & vehicle terraces at all 13 SK-MB puzzle anchors
      // (In Paleozoic reef mode, leaves a flat shallow carbonate shoal cay at the camp anchor!)
      const mbAnchors = [
        [4180, -7520],
        [4480, -7920],
        [3980, -8020],
        [4260, -8440],
        [4120, -8920],
        [4860, -8580],
        [5450, -8180],
        [5960, -8740],
        [6560, -8260],
        [6540, -9060],
        [7340, -8220],
        [7980, -7920],
        [8640, -8080],
      ];
      const padTarget = activeHorizon === 'paleozoic' ? 25.0 : 27.5;
      const padRadius = activeHorizon === 'paleozoic' ? 48 : 86;
      const padSigma = activeHorizon === 'paleozoic' ? 28 : 52;
      for (let m = 0; m < mbAnchors.length; m++) {
        const dCamp = Math.hypot(x - mbAnchors[m][0], z - mbAnchors[m][1]);
        if (dCamp < padRadius) {
          const tCamp = Math.exp(-((dCamp * dCamp) / (padSigma * padSigma)));
          shieldLift = shieldLift * (1 - tCamp) + padTarget * tCamp;
        }
      }

      outerContinentLift = Math.max(outerContinentLift, shieldLift);
    }
    if (outerMarineCarve < -4.0 && outerContinentLift < 18.0) {
      outerContinentLift = outerMarineCarve;
    } else if (outerContinentLift > 5.0) {
      outerLandGuard = 0.25;
    }
  }

  // 8. SE OFFSHORE VOLCANIC ISLAND — OBSIDIAN CALDERA · 100KM EXPEDITION SECTOR
  //    Steep volcanic caldera ridges (obsidian + coal seams), warm jungle slopes, humid swamp shelf,
  //    and 4 distinct crater water basins (Deep Sapphire Ocean Inlet, Geothermal Sulfur-Emerald Spring,
  //    Amber Peat-Swamp Lagoon, and Crystal-Clear Tropical Freshwater Pool).
  const ocDx = x - OBSIDIAN_CALDERA_CONFIG.centerX;
  const ocDz = z - OBSIDIAN_CALDERA_CONFIG.centerZ;
  const ocDist = Math.hypot(ocDx, ocDz);
  if (ocDist < OBSIDIAN_CALDERA_CONFIG.radiusM + 260) {
    const islandT = Math.max(0, Math.min(1, 1 - (ocDist - (OBSIDIAN_CALDERA_CONFIG.radiusM - 180)) / 360));
    const smoothIsland = islandT * islandT * (3 - 2 * islandT);

    // Base volcanic island shield rising cleanly from deep Tasman ocean (-18m) up to +16m lush plateau
    const coastNoise =
      Math.sin(Math.atan2(ocDz, ocDx) * 5.0 + 0.7) * 55 +
      Math.cos(Math.atan2(ocDz, ocDx) * 3.0 - 1.1) * 42;
    const effR = Math.max(0, ocDist + coastNoise * 0.45);
    const shieldLift = 33.5 * Math.exp(-((effR * effR) / (680 * 680)));

    // Horseshoe volcanic caldera mountain rim peaking on N / W / SW arcs (leaving E open for Ocean Inlet!)
    const angle = Math.atan2(ocDz, ocDx); // 0 = East (ocean inlet breach)
    const eastBreach = Math.exp(-((angle * angle) / (0.48 * 0.48)));
    const rimBand = Math.exp(-(((ocDist - 430) * (ocDist - 430)) / (195 * 195)));
    const ridgeSteps =
      Math.sin(x * 0.011 + z * 0.0085) * 6.5 +
      Math.cos(x * 0.0072 - z * 0.012) * 5.2;
    const steppedBasalt = Math.round(Math.max(0, 14 + ridgeSteps) / 3.2) * 3.2;
    const calderaRim = rimBand * (1.0 - eastBreach * 0.94) * (24.0 + steppedBasalt * 0.85);

    // Towering NW obsidian peak overlooking the geothermal spring (relative to center)
    const peakDist = Math.hypot(
      x - (OBSIDIAN_CALDERA_CONFIG.centerX - 350),
      z - (OBSIDIAN_CALDERA_CONFIG.centerZ - 330)
    );
    const nwObsidianPeak = 34.0 * Math.exp(-((peakDist * peakDist) / (240 * 240)));

    let calderaElev = -17.5 + shieldLift + calderaRim + nwObsidianPeak + microShoals * 0.42;

    // Carve the 4 distinct coastal volcanic crater water zones
    const [inlet, geo, swamp, fresh] = OBSIDIAN_CALDERA_CONFIG.waterZones;

    // 1) Deep Sapphire Ocean Inlet (east breach straight into open ocean)
    const dInlet = Math.hypot(x - inlet.x, z - inlet.z);
    if (dInlet < inlet.radius * 1.65) {
      const tIn = Math.exp(-((dInlet * dInlet) / (inlet.radius * inlet.radius * 0.65)));
      calderaElev = calderaElev * (1 - tIn) + inlet.bedY * tIn;
    }
    // Extend sea-channel east from inlet to open ocean so boats can sail directly in!
    if (x > inlet.x - 40 && Math.abs(z - inlet.z) < 115) {
      const chT = Math.exp(-(((z - inlet.z) * (z - inlet.z)) / (72 * 72))) *
        Math.max(0, Math.min(1, (x - (inlet.x - 40)) / 140));
      calderaElev = calderaElev * (1 - chT * 0.88) + -11.5 * (chT * 0.88);
    }

    // 2) Geothermal Sulfur-Emerald Crater Spring (elevated crater rim thermal basin)
    const dGeo = Math.hypot(x - geo.x, z - geo.z);
    if (dGeo < geo.radius * 1.55) {
      const tGeo = Math.exp(-((dGeo * dGeo) / (geo.radius * geo.radius * 0.56)));
      calderaElev = calderaElev * (1 - tGeo) + geo.bedY * tGeo;
    }

    // 3) Amber Peat-Swamp Lagoon (lush low southern swamp basin)
    const dSwamp = Math.hypot(x - swamp.x, z - swamp.z);
    if (dSwamp < swamp.radius * 1.65) {
      const tSwamp = Math.exp(-((dSwamp * dSwamp) / (swamp.radius * swamp.radius * 0.62)));
      calderaElev = calderaElev * (1 - tSwamp) + swamp.bedY * tSwamp;
    }

    // 4) Crystal-Clear Tropical Freshwater Pool (clear mountain-fed drinkable pool)
    const dFresh = Math.hypot(x - fresh.x, z - fresh.z);
    if (dFresh < fresh.radius * 1.55) {
      const tFresh = Math.exp(-((dFresh * dFresh) / (fresh.radius * fresh.radius * 0.56)));
      calderaElev = calderaElev * (1 - tFresh) + fresh.bedY * tFresh;
    }

    // Safe dry volcanic overlook camp terrace around (campX, campZ)
    const dCamp = Math.hypot(x - OBSIDIAN_CALDERA_CONFIG.campX, z - OBSIDIAN_CALDERA_CONFIG.campZ);
    if (dCamp < 85) {
      const tCamp = Math.exp(-((dCamp * dCamp) / (54 * 54)));
      calderaElev = calderaElev * (1 - tCamp) + 13.5 * tCamp;
    }

    const baseWorldElev =
      seawayDep +
      waOffset +
      ntLift +
      qldLift +
      saOffset +
      nswOffset +
      vicOffset +
      tasOffset +
      pngOffset +
      outerContinentLift +
      microShoals +
      -slice.seaLevelDeltaM * 0.85 * Math.min(pngIsletGuard, outerLandGuard);

    return baseWorldElev * (1 - smoothIsland) + calderaElev * smoothIsland;
  }

  // 9. EAST-SIDE 50KM TROPICAL ISLAND — REDSTONE PLATEAU & CANYON ISLAND
  //    Warm sandy beaches + glistening SW coastal tidal mudflats, towering stratified red-sandstone
  //    & golden-ochre cliffs, lush flat-topped Mesozoic jungle plateau, deep winding red-rock canyon
  //    & sunny open canyon field (hosting the labeled Middle Jurassic Canyon Pocket for Ozraptor),
  //    plus a flat safe open coastal terrace at (campX, campZ) overlooking both bay and canyon mouth.
  const rpDx = x - REDSTONE_PLATEAU_CONFIG.centerX;
  const rpDz = z - REDSTONE_PLATEAU_CONFIG.centerZ;
  const rpDist = Math.hypot(rpDx, rpDz);
  if (rpDist < REDSTONE_PLATEAU_CONFIG.radiusM + 220) {
    const islandT = Math.max(0, Math.min(1, 1 - (rpDist - (REDSTONE_PLATEAU_CONFIG.radiusM - 130)) / 310));
    const smoothIsland = islandT * islandT * (3 - 2 * islandT);

    // Organic tropical island shoreline rising gently from warm coral-sea floor (-15m) to soft beach (+3.6m)
    const ang = Math.atan2(rpDz, rpDx);
    const coastWarp =
      Math.sin(ang * 4.0 + 0.5) * 42 +
      Math.cos(ang * 7.0 - 0.9) * 24;
    const effR = Math.max(0, rpDist + coastWarp * 0.45);
    const beachShelf = 21.5 * Math.exp(-((effR * effR) / (530 * 530)));

    // Dramatic stepped stratified red-sandstone & golden-ochre plateau cliffs rising sharply above coast
    // Plateau top spans inner r < 375m at +34m..+39m with subtle mesa terraces
    const plateauMask = 1.0 - Math.max(0, Math.min(1, (effR - 325) / 82));
    const smoothPlateau = plateauMask * plateauMask * (3 - 2 * plateauMask);
    const rawMesaLift = smoothPlateau * 34.5;
    // Quantize cliff ledges subtly along the steep transition band for realistic stratified sandstone benches
    const cliffBand = smoothPlateau * (1.0 - smoothPlateau) * 4.0;
    const mesaStepped =
      rawMesaLift * (1.0 - cliffBand * 0.45) +
      Math.round(rawMesaLift / 4.2) * 4.2 * (cliffBand * 0.45);
    const plateauRipple =
      (Math.sin(x * 0.011 + z * 0.008) * 1.6 + Math.cos(x * 0.007 - z * 0.013) * 1.4) * smoothPlateau;

    let rpElev = -15.5 + beachShelf + mesaStepped + plateauRipple + microShoals * 0.25;

    // Deep winding red-rock canyon & sunny open canyon field cutting W -> E through the plateau
    // Opens toward the west coastal camp terrace so explorer sees canyon mouth & sandstone cliffs immediately
    const canyonCenterZ = REDSTONE_PLATEAU_CONFIG.centerZ + Math.sin(rpDx * 0.0085) * 62;
    const dCanyonAxis = Math.abs(z - canyonCenterZ);
    const canyonEastWestGate =
      Math.max(0, Math.min(1, (rpDx + 430) / 95)) *
      Math.max(0, Math.min(1, (295 - rpDx) / 110));
    if (canyonEastWestGate > 0.01 && dCanyonAxis < 130) {
      // Flat sunny canyon floor (+9.5m..+11.5m) with steep stratified walls on north & south sides
      const wallT = Math.max(0, Math.min(1, (dCanyonAxis - 54) / 48));
      const carveFactor = (1.0 - wallT * wallT * (3 - 2 * wallT)) * canyonEastWestGate;
      const canyonFloorElev = 9.4 + Math.sin(x * 0.014) * 0.9 + Math.cos(z * 0.018) * 0.6;
      rpElev = rpElev * (1 - carveFactor) + canyonFloorElev * carveFactor;
    }

    // Glistening SW coastal tidal mudflats (low flat wet silt shelf at +0.25m..+1.1m)
    const dMud = Math.hypot(
      x - REDSTONE_PLATEAU_CONFIG.mudflatsCenterX,
      z - REDSTONE_PLATEAU_CONFIG.mudflatsCenterZ
    );
    if (dMud < REDSTONE_PLATEAU_CONFIG.mudflatsRadius * 1.35) {
      const mT = Math.max(0, Math.min(1, 1 - (dMud - 95) / (REDSTONE_PLATEAU_CONFIG.mudflatsRadius * 0.9)));
      const smoothMud = mT * mT * (3 - 2 * mT);
      const mudBed = 0.55 + Math.sin(x * 0.032 + z * 0.025) * 0.28;
      rpElev = rpElev * (1 - smoothMud) + mudBed * smoothMud;
    }

    // Safe flat open scenic coastal camp terrace at (campX, campZ) (+6.2m ASL)
    // Overlooks both the west tropical bay/mudflats AND the glowing redstone canyon mouth to the east!
    const dCamp = Math.hypot(x - REDSTONE_PLATEAU_CONFIG.campX, z - REDSTONE_PLATEAU_CONFIG.campZ);
    if (dCamp < 82) {
      const cT = Math.exp(-((dCamp * dCamp) / (52 * 52)));
      rpElev = rpElev * (1 - cT) + 6.2 * cT;
    }

    const baseWorldElev =
      seawayDep +
      waOffset +
      ntLift +
      qldLift +
      saOffset +
      nswOffset +
      vicOffset +
      tasOffset +
      pngOffset +
      outerOceanDep +
      outerContinentLift +
      microShoals +
      -slice.seaLevelDeltaM * 0.85 * Math.min(pngIsletGuard, outerLandGuard);

    return baseWorldElev * (1 - smoothIsland) + rpElev * smoothIsland;
  }

  // Sea-level delta shifts terrain downward during Albian High-Sea (+5.5m water -> -5.5m ground)
  // and exposes connected floodplains during Winton Regression (-6.2m water -> +6.2m ground)
  // Strictly disabled (0) on inland sectors (hasOcean: false) so interior deserts & basins never flood!
  const polarLandGuard = z > 2200 && x > 400 ? 0.42 : Math.min(pngIsletGuard, outerLandGuard);
  const sliceShift = hasOceanHere ? -slice.seaLevelDeltaM * 0.85 * polarLandGuard : 0.0;
  const effSeawayDep = hasOceanHere ? seawayDep : 0.0;

  return (
    effSeawayDep +
    waOffset +
    ntLift +
    qldLift +
    saOffset +
    nswOffset +
    vicOffset +
    tasOffset +
    pngOffset +
    outerOceanDep +
    outerContinentLift +
    microShoals +
    sliceShift
  );
}
