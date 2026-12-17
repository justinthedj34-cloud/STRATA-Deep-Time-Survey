import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Compass,
  Crosshair,
  Eye,
  EyeOff,
  Globe,
  Layers,
  MapPin,
  Mountain,
  Navigation,
  Plane,
  ShieldCheck,
  Sparkles,
  Trees,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  COAST_TO_COAST_APPALACHIA_ZONE_IDS,
  computeTrueGpsBearingDeg,
  computeTrueGpsDistanceKm,
  formatTrueDistanceKm,
  getActiveHorizonSpecForZone,
  getActiveSiteStrataHorizon,
  getAllowedFloraForHabitat,
  getPuzzleZoneById,
  MANITOBA_CORRIDOR_ZONE_IDS,
  METERS_PER_DEG_LAT,
  metersPerDegLon,
  PREHISTORIC_EARTH_PUZZLE_ZONES,
  type PuzzleZoneSpec,
  resolvePuzzleZoneAtWorldPos,
  resolvePuzzleZoneAtGps,
  PREHISTORIC_EARTH_TERRITORIES,
  getCountryTerritoryAtGps,
  setActiveSiteStrataHorizon,
  SITE_STRATA_HORIZON_META,
  SITE_STRATA_HORIZON_ORDER,
  type SiteStrataHorizonId,
  subscribeSiteStrataHorizon,
} from '../engine/PrehistoricEarthAtlas';
import { GeoProjection } from '../engine/GeoProjection';
import { SPECIES_CATALOG } from '../data/speciesCatalog';
import type { ExpeditionRegionId } from '../types/paleo';

export type AtlasTerritoryFilterId =
  | 'all'
  | 'australia_png'
  | 'canada_usa'
  | 'nordic_baltics'
  | 'eurasia_russia'
  | 'africa_tethys'
  | 'south_america'
  | 'greenland_arctic'
  | 'offshore_islands';

interface AtlasTerritoryFilterSpec {
  id: AtlasTerritoryFilterId;
  label: string;
  focusView: { centerLon: number; centerLat: number; zoom: number };
  defaultZoneId: string;
}

const ATLAS_TERRITORY_FILTERS: readonly AtlasTerritoryFilterSpec[] = [
  {
    id: 'all',
    label: 'All Globe',
    focusView: { centerLon: 12, centerLat: 24, zoom: 1.15 },
    defaultZoneId: 'australia_winton_qld',
  },
  {
    id: 'australia_png',
    label: 'Australia + PNG',
    focusView: { centerLon: 141, centerLat: -22, zoom: 4.1 },
    defaultZoneId: 'australia_winton_qld',
  },
  {
    id: 'canada_usa',
    label: 'Canada & USA',
    focusView: { centerLon: -96, centerLat: 47, zoom: 3.1 },
    defaultZoneId: 'montreal_lake_sk',
  },
  {
    id: 'nordic_baltics',
    label: 'Nordic & Baltics',
    focusView: { centerLon: 18, centerLat: 61, zoom: 4.4 },
    defaultZoneId: 'tallinn_baltic_klint_ee',
  },
  {
    id: 'eurasia_russia',
    label: 'Eurasia & Russia',
    focusView: { centerLon: 54, centerLat: 49, zoom: 2.3 },
    defaultZoneId: 'kukmor_vyatka_kama_ru',
  },
  {
    id: 'africa_tethys',
    label: 'North Africa',
    focusView: { centerLon: 12, centerLat: 24, zoom: 2.8 },
    defaultZoneId: 'bahariya_farafra_eg',
  },
  {
    id: 'south_america',
    label: 'South America',
    focusView: { centerLon: -62, centerLat: -27, zoom: 3.5 },
    defaultZoneId: 'patagonia_neuquen_ar',
  },
  {
    id: 'greenland_arctic',
    label: 'Greenland & Arctic',
    focusView: { centerLon: -38, centerLat: 70, zoom: 3.1 },
    defaultZoneId: 'dicksonfjorden_spitsbergen_sj',
  },
  {
    id: 'offshore_islands',
    label: 'Offshore Islands',
    focusView: { centerLon: -42, centerLat: 16, zoom: 1.35 },
    defaultZoneId: 'greater_antilles_caribbean_seaway',
  },
];

const FEATURED_START_EXPEDITIONS: ReadonlyArray<{
  zoneId: string;
  label: string;
  sublabel: string;
  horizon?: SiteStrataHorizonId;
}> = [
  { zoneId: 'australia_winton_qld', label: 'Winton QLD Default', sublabel: '100 Ma · Australia', horizon: 'mesozoic' },
  { zoneId: 'greater_antilles_caribbean_seaway', label: 'Greater Antilles Seaway', sublabel: 'Jagua / San Sebastián · CU–PR', horizon: 'mesozoic' },
  { zoneId: 'bahariya_farafra_eg', label: 'Bahariya–Farafra Egypt', sublabel: '98 Ma · Bahariya Fm', horizon: 'mesozoic' },
  { zoneId: 'wadi_milk_humar_sd', label: 'Wadi Milk Basin Sudan', sublabel: '83–68 Ma · Fluvial Lakes', horizon: 'mesozoic' },
  { zoneId: 'tarfaya_boujdour_ma', label: 'Tarfaya–Boujdour Margin', sublabel: '100–68 Ma · Atlantic Shelf', horizon: 'mesozoic' },
  { zoneId: 'montreal_lake_sk', label: 'Saskatchewan–Manitoba Seaway', sublabel: 'Multi-Era · SK–MB', horizon: 'mesozoic' },
  { zoneId: 'tallinn_baltic_klint_ee', label: 'Estonia Baltic Klint', sublabel: 'Baltic Shelf · EE', horizon: 'paleozoic' },
  { zoneId: 'eyjafjordur_sprengisandur_is', label: 'Iceland Highlands (IS)', sublabel: 'Basalt Plateau · IS', horizon: 'cenozoic' },
  { zoneId: 'dicksonfjorden_spitsbergen_sj', label: 'Svalbard Multi-Era Fjords', sublabel: 'High Arctic · SJ', horizon: 'paleozoic' },
  { zoneId: 'suncarved_canyons_desert', label: '600km Suncarved Canyons', sublabel: 'Arid Canyonlands', horizon: 'mesozoic' },
];

function zoneMatchesTerritoryFilter(zone: PuzzleZoneSpec, filterId: AtlasTerritoryFilterId): boolean {
  if (filterId === 'all') return true;
  const id = zone.id;
  const grp = zone.continentGroup.toLowerCase();
  switch (filterId) {
    case 'australia_png':
      return (
        id.startsWith('australia_') ||
        id === 'australia' ||
        id.includes('papua_new_guinea') ||
        id === 'ediacaran_nilpena_sa'
      );
    case 'canada_usa':
      return (
        grp.includes('canada') ||
        grp.includes('saskatchewan') ||
        grp.includes('manitoba') ||
        grp.includes('ontario') ||
        grp.includes('nova scotia') ||
        grp.includes('maritime') ||
        grp.includes('appalachia') ||
        grp.includes('north america') ||
        grp.includes('laramidia') ||
        grp.includes('pangaea · early permian') ||
        grp.includes('pangaea · late triassic') ||
        grp.includes('quaternary · laurentide') ||
        id === 'canada' ||
        id === 'usa' ||
        id === 'suncarved_canyons_desert'
      );
    case 'nordic_baltics':
      return (
        id.endsWith('_no') ||
        id.endsWith('_se') ||
        id.endsWith('_fi') ||
        id.endsWith('_ee') ||
        id.endsWith('_lt') ||
        id.endsWith('_is') ||
        id.endsWith('_sj') ||
        id.includes('_se_fi') ||
        id === 'estonia' ||
        id === 'lithuania' ||
        id === 'sweden' ||
        id === 'norway' ||
        id === 'finland' ||
        id === 'iceland' ||
        id === 'svalbard'
      );
    case 'eurasia_russia':
      return (
        id.endsWith('_uk') ||
        id.endsWith('_pl') ||
        id.endsWith('_ru') ||
        id.endsWith('_ro') ||
        id.endsWith('_mn') ||
        id.endsWith('_cn') ||
        id === 'united_kingdom' ||
        id === 'spain' ||
        id === 'poland' ||
        id === 'russia' ||
        id === 'mongolia' ||
        id === 'china' ||
        grp.includes('europe') ||
        grp.includes('asia') ||
        grp.includes('east european') ||
        grp.includes('volga') ||
        grp.includes('siberian')
      );
    case 'africa_tethys':
      return (
        id === 'kem_kem_morocco' ||
        id === 'bahariya_farafra_eg' ||
        id === 'wadi_milk_humar_sd' ||
        id === 'tarfaya_boujdour_ma' ||
        id === 'morocco' ||
        id === 'egypt' ||
        id === 'sudan' ||
        grp.includes('africa')
      );
    case 'south_america':
      return id.endsWith('_ar') || id.endsWith('_br') || id === 'argentina' || id === 'brazil' || grp.includes('south america');
    case 'greenland_arctic':
      return (
        id.endsWith('_gl') ||
        id === 'greenland' ||
        id.endsWith('_sj') ||
        id === 'svalbard' ||
        id.endsWith('_nu') ||
        (id !== 'eyjafjordur_sprengisandur_is' && (id.includes('arctic') || id.includes('antarctica') || grp.includes('arctic') || grp.includes('greenland')))
      );
    case 'offshore_islands':
      return (
        id === 'greater_antilles_caribbean_seaway' ||
        id === 'obsidian_caldera_island' ||
        id === 'redstone_plateau_island' ||
        id === 'solomon_islands_pelagic' ||
        id === 'zealandia_mangahouanga' ||
        id === 'jagua_lagoon_cuba' ||
        id === 'hateg_island_ro' ||
        id === 'wessex_isle_of_wight_uk' ||
        id === 'naissaar_island_ee' ||
        id === 'aegna_viimsi_ee' ||
        id === 'bogskar_aland_baltic_fi' ||
        id === 'papua_new_guinea_shelf' ||
        id === 'eyjafjordur_sprengisandur_is' ||
        id === 'dicksonfjorden_spitsbergen_sj'
      );
  }
}

function getDefaultHorizonForZone(zone: PuzzleZoneSpec): SiteStrataHorizonId {
  if (zone.horizons && zone.horizons.length > 0) {
    if (zone.horizons.includes('mesozoic')) return 'mesozoic';
    return zone.horizons[0];
  }
  if (zone.eraCategory === 'EDIACARAN' || zone.eraCategory === 'PERMIAN') return 'paleozoic';
  if (zone.eraCategory === 'CENOZOIC') return 'cenozoic';
  return 'mesozoic';
}

interface PrehistoricEarthPuzzleMapProps {
  activeRegion: ExpeditionRegionId;
  playerGps: { lat: number; lon: number };
  playerPos: { x: number; z: number };
  onFastTravelSameRegion: (worldX: number, worldZ: number, label: string) => void;
  onCharterOtherRegion: (regionId: ExpeditionRegionId) => void;
  onSwitchToLocalTopo: () => void;
  mode?: 'in_game' | 'start_menu';
  onBackFromStartMenu?: () => void;
  onDeployFromStartMenu?: (zone: PuzzleZoneSpec, horizon: SiteStrataHorizonId) => void;
}

// Simplified accurate WGS-84 modern landmass reference outlines ([lon, lat]) — toggled via "Show Modern Outline"
const MODERN_CONTINENT_OUTLINES: ReadonlyArray<ReadonlyArray<[number, number]>> = [
  // North America
  [
    [-168, 66], [-140, 70], [-115, 70], [-95, 68], [-80, 62], [-62, 52], [-56, 47],
    [-67, 44], [-75, 35], [-81, 25], [-88, 30], [-97, 26], [-96, 19], [-87, 21],
    [-83, 10], [-92, 15], [-105, 20], [-115, 31], [-124, 41], [-126, 49], [-136, 58],
    [-152, 60], [-164, 55],
  ],
  // Greenland
  [[-52, 60], [-42, 60], [-20, 72], [-24, 82], [-54, 82], [-70, 76], [-56, 68]],
  // Iceland
  [[-24.4, 65.5], [-22.4, 66.4], [-15.2, 66.4], [-13.6, 65.1], [-15.8, 63.9], [-20.5, 63.4], [-22.7, 64.0]],
  // Greater Antilles — Cuba
  [[-84.9, 21.8], [-83.0, 23.0], [-80.5, 23.2], [-77.5, 22.0], [-74.1, 20.2], [-75.2, 19.9], [-77.7, 19.9], [-78.8, 21.3], [-81.2, 22.1], [-83.6, 22.1]],
  // Greater Antilles — Hispaniola
  [[-74.4, 18.4], [-72.8, 19.9], [-70.2, 19.7], [-68.3, 18.6], [-68.9, 18.2], [-71.6, 17.6], [-72.6, 18.3], [-74.3, 18.1]],
  // Greater Antilles — Puerto Rico
  [[-67.25, 18.45], [-66.1, 18.48], [-65.62, 18.35], [-65.75, 18.02], [-66.6, 17.95], [-67.22, 18.05]],
  // South America
  [
    [-80, 9], [-62, 10], [-50, 0], [-35, -6], [-39, -18], [-48, -26], [-57, -38],
    [-66, -44], [-68, -55], [-74, -52], [-72, -38], [-71, -18], [-81, -5],
  ],
  // Europe
  [
    [-9, 37], [4, 43], [16, 41], [24, 38], [29, 41], [40, 47], [42, 66],
    [28, 70], [16, 68], [6, 60], [8, 54], [2, 51], [-5, 48], [-9, 43],
  ],
  // Africa
  [
    [-17, 15], [-6, 36], [10, 37], [32, 31], [43, 12], [51, 11], [40, -10],
    [35, -25], [20, -35], [15, -26], [12, -6], [8, 4], [-7, 5], [-16, 11],
  ],
  // Asia
  [
    [40, 47], [52, 41], [68, 25], [77, 8], [88, 22], [100, 14], [108, 12],
    [122, 24], [122, 38], [130, 42], [142, 54], [160, 62], [178, 66],
    [140, 73], [104, 76], [72, 72], [56, 68],
  ],
  // Australia
  [
    [114, -22], [122, -17], [131, -12], [136, -12], [142, -11], [146, -18],
    [153, -27], [150, -37], [141, -38], [136, -34], [129, -32], [115, -34], [113, -26],
  ],
  // New Guinea
  [[131, -2], [141, -3], [150, -10], [144, -8], [136, -5]],
  // New Zealand
  [[173, -35], [178, -38], [174, -41], [168, -46], [166, -45], [172, -41]],
  // Antarctica
  [
    [-180, -74], [-140, -74], [-90, -72], [-62, -63], [-56, -65], [-30, -73],
    [10, -70], [60, -68], [110, -66], [150, -68], [175, -72], [180, -75], [180, -83], [-180, -83],
  ],
];

// Authentic Mid–Late Cretaceous (~100–75 Ma) Paleogeography Landmasses anchored onto true 1:1 GPS coordinates
// Shows Laramidia & Appalachia/Canadian Shield divided by the Western Interior & Hudson Seaways,
// flooded Eromanga Inland Sea in Australia, and Tethys Archipelago across Europe.
const CRETACEOUS_LANDMASS_POLYGONS: ReadonlyArray<{
  label?: string;
  labelCoord?: [number, number];
  poly: ReadonlyArray<[number, number]>;
}> = [
  // Western North America — LARAMIDIA (Cordilleran island-continent west of the Seaway)
  {
    label: 'LARAMIDIA',
    labelCoord: [-118, 43],
    poly: [
      [-166, 66], [-145, 70], [-131, 68], [-122, 62], [-116, 55], [-111, 49],
      [-109, 42], [-107, 35], [-105, 27], [-103, 21], [-109, 24], [-116, 32],
      [-124, 41], [-126, 49], [-136, 58], [-152, 61], [-164, 56],
    ],
  },
  // Eastern North America — APPALACHIA & CANADIAN SHIELD (east of the Western Interior Seaway, rimming SK/MB)
  {
    label: 'APPALACHIA & SHIELD',
    labelCoord: [-78, 48],
    poly: [
      [-94, 58], [-86, 56], [-78, 60], [-65, 58], [-58, 50], [-63, 44],
      [-74, 37], [-81, 31], [-88, 33], [-92, 39], [-94, 46], [-95, 52],
      [-97, 56], [-101, 57], [-99, 60],
    ],
  },
  // Greenland / North Atlantic Shield
  {
    poly: [[-54, 61], [-42, 61], [-22, 72], [-25, 81], [-54, 81], [-68, 75], [-57, 68]],
  },
  // Greater Antilles — Proto-Antillean Volcanic & Carbonate Island Arc (Cuba, Hispaniola, Puerto Rico)
  {
    label: 'GREATER ANTILLES',
    labelCoord: [-73.3, 21.3],
    poly: [[-84.6, 21.8], [-82.8, 22.9], [-80.3, 23.1], [-77.4, 21.9], [-74.3, 20.2], [-75.4, 19.9], [-77.8, 20.0], [-79.1, 21.3], [-81.4, 22.0], [-83.5, 22.0]],
  },
  {
    poly: [[-74.2, 18.5], [-72.7, 19.8], [-70.2, 19.6], [-68.4, 18.6], [-69.0, 18.2], [-71.5, 17.7], [-72.6, 18.3]],
  },
  {
    poly: [[-67.2, 18.45], [-66.1, 18.47], [-65.65, 18.33], [-65.8, 18.04], [-66.6, 17.98], [-67.18, 18.08]],
  },
  // South America (Cretaceous Gondwana — Patagonia & Andean seaway margin)
  {
    label: 'SOUTH AMERICA',
    labelCoord: [-59, -15],
    poly: [
      [-79, 8], [-64, 9], [-50, 0], [-36, -6], [-40, -18], [-49, -27],
      [-58, -38], [-66, -45], [-68, -54], [-74, -51], [-72, -37], [-71, -18], [-79, -5],
    ],
  },
  // Africa (split by Trans-Saharan Seaway into NW Atlas & main Afro-Arabian block)
  {
    label: 'AFRICA',
    labelCoord: [20, 4],
    poly: [
      [-15, 14], [-8, 22], [2, 25], [14, 29], [30, 29], [42, 13], [50, 11],
      [40, -10], [34, -25], [20, -34], [15, -25], [12, -5], [8, 5], [-7, 6],
    ],
  },
  // Tethys European Archipelago Islands (Ibero-Armorican, Anglo-Brabant, Hațeg)
  {
    poly: [[-8, 38], [-2, 43], [3, 43], [2, 39], [-5, 37]], // Iberia
  },
  {
    poly: [[-3, 50], [3, 52], [6, 50], [2, 48]], // Anglo-Brabant / Folkestone Shelf
  },
  {
    poly: [[14, 48], [26, 48], [28, 44], [18, 43], [12, 45]], // Central Euro / Hațeg Island
  },
  {
    poly: [[8, 59], [28, 69], [38, 66], [34, 57], [16, 56]], // Fennoscandian Shield
  },
  // Asia / Mongolia Gobi & Siberian Highlands
  {
    label: 'ASIA · GOBI',
    labelCoord: [96, 48],
    poly: [
      [44, 50], [56, 45], [74, 34], [92, 26], [108, 16], [121, 25], [122, 38],
      [130, 44], [142, 54], [162, 62], [176, 66], [138, 72], [102, 74], [72, 70], [52, 65],
    ],
  },
  // India (drifting mid-Indian Ocean island in Mid–Late Cretaceous)
  {
    poly: [[62, -6], [70, 2], [75, -6], [69, -16], [63, -12]],
  },
  // Australia + PNG (Rim around the flooded Eromanga Inland Sea)
  {
    label: 'AUSTRALIA',
    labelCoord: [122.5, -26.5],
    poly: [
      [114, -22], [122, -16], [131, -13], [136, -14], [142, -13], [148, -20],
      [153, -27], [150, -37], [141, -38], [135, -34], [128, -32], [115, -34], [113, -26],
    ],
  },
  // New Guinea / Sahul Northern Arc
  {
    poly: [[132, -3], [141, -4], [149, -10], [143, -8], [136, -5]],
  },
  // Zealandia
  {
    poly: [[172, -35], [178, -38], [174, -42], [168, -46], [166, -44], [171, -40]],
  },
  // Antarctica (Cretaceous forested polar continent)
  {
    label: 'POLAR ANTARCTICA',
    labelCoord: [12, -74],
    poly: [
      [-180, -74], [-140, -74], [-90, -72], [-62, -63], [-56, -65], [-30, -73],
      [10, -70], [60, -68], [110, -66], [150, -68], [175, -72], [180, -75], [180, -83], [-180, -83],
    ],
  },
];

// Authentic Mid–Late Cretaceous (~100–75 Ma) Epicontinental Shallow Turquoise Seaways
const CRETACEOUS_SEAWAY_POLYGONS: ReadonlyArray<{
  label: string;
  labelCoord: [number, number];
  poly: ReadonlyArray<[number, number]>;
}> = [
  // WESTERN INTERIOR & HUDSON SEAWAY — divides Laramidia from Appalachia/Shield, sweeping through SK & MB!
  {
    label: 'WESTERN INTERIOR & HUDSON SEAWAY',
    labelCoord: [-103.5, 48.5],
    poly: [
      [-136, 70], [-115, 70], [-88, 66], [-79, 60], [-82, 54], [-91, 55],
      [-95.2, 56.2], [-96.8, 55.6], [-99.5, 55.5], [-103.5, 53.5], [-100.5, 48],
      [-94.5, 41], [-91, 33], [-95, 25], [-104, 24], [-106, 33], [-108, 41],
      [-111, 49], [-115, 55], [-121, 61], [-131, 68],
    ],
  },
  // EROMANGA INLAND SEA — floods central Queensland, SA & NSW!
  {
    label: 'EROMANGA INLAND SEA',
    labelCoord: [140.5, -24.5],
    poly: [
      [135, -15], [142, -14], [146, -21], [148, -28], [143, -32], [137, -31],
      [133, -27], [132, -21],
    ],
  },
  // TETHYS ARCHIPELAGO SEA — floods southern & central Europe
  {
    label: 'TETHYS ARCHIPELAGO',
    labelCoord: [12, 41],
    poly: [
      [-10, 44], [8, 54], [32, 52], [44, 46], [36, 33], [16, 32], [-6, 35],
    ],
  },
  // TRANS-SAHARAN SEAWAY — Kem Kem delta & shallow North African embayment
  {
    label: 'TRANS-SAHARAN SEA',
    labelCoord: [3, 18],
    poly: [
      [-6, 34], [14, 34], [11, 20], [8, 7], [1, 7], [-2, 20],
    ],
  },
  // CARIBBEAN / HISPANIC CORRIDOR SEAWAY — connects Proto-Atlantic & Pacific across Greater Antilles
  {
    label: 'CARIBBEAN SEAWAY',
    labelCoord: [-75.0, 16.4],
    poly: [
      [-86.0, 23.6], [-78.8, 24.4], [-71.5, 22.8], [-65.2, 21.0],
      [-63.8, 16.8], [-71.5, 13.8], [-82.5, 14.6], [-86.2, 19.5],
    ],
  },
];

// Paleozoic (~450–387 Ma) Flooded Tropical Carbonate Reef Sea over Saskatchewan & Manitoba
const PALEOZOIC_REEF_SEA_POLYGON: ReadonlyArray<[number, number]> = [
  [-116, 61], [-94, 62], [-82, 57], [-88, 49], [-102, 48], [-112, 51], [-116, 56],
];

// Cenozoic / Pleistocene (~15–10 ka) Laurentide Ice Sheet Margin & Glacial Lake Agassiz
const ICE_AGE_GLACIAL_POLYGONS: ReadonlyArray<{
  label: string;
  labelCoord: [number, number];
  fill: string;
  stroke: string;
  poly: ReadonlyArray<[number, number]>;
}> = [
  {
    label: 'LAURENTIDE ICE SHEET MARGIN',
    labelCoord: [-92, 63.2],
    fill: 'rgba(224, 242, 254, 0.34)',
    stroke: 'rgba(186, 230, 253, 0.72)',
    poly: [
      [-128, 70], [-64, 68], [-66, 55], [-82, 53], [-94, 56.6], [-103, 57.5], [-116, 61],
    ],
  },
  {
    label: 'GLACIAL LAKE AGASSIZ BASIN',
    labelCoord: [-98.5, 51.2],
    fill: 'rgba(56, 189, 248, 0.36)',
    stroke: 'rgba(125, 211, 252, 0.85)',
    poly: [
      [-106.2, 55.2], [-99.2, 56.4], [-94.5, 56.2], [-94.8, 51.0], [-99.5, 49.0], [-104.5, 52.0],
    ],
  },
];

const FLORA_DISPLAY_LABELS: Record<string, string> = {
  metasequoia: 'Metasequoia (Dawn Redwood)',
  araucaria: 'Araucaria Conifer',
  austrosequoia: 'Austrosequoia Conifer',
  ginkgo: 'Prehistoric Ginkgo',
  ground_fern: 'Ground Fern',
  phyllopteroides: 'Phyllopteroides Fern',
  equisetum: 'Equisetum Horsetail',
  phyllotheca: 'Phyllotheca Horsetail',
  clubmoss: 'Lycophyte Clubmoss',
  sphagnum_moss: 'Sphagnum Moss',
  saguaro_cactus: 'Saguaro Cactus',
  organ_pipe_cactus: 'Organ Pipe Cactus',
  prickly_pear: 'Prickly Pear',
  yucca: 'Desert Yucca',
  joshua_tree: 'Joshua Tree',
  date_palm: 'Oasis Date Palm',
  saxaul: 'Desert Saxaul',
  walchia: 'Walchia Conifer',
  calamites: 'Calamites',
  picea_spruce: 'Boreal Picea Spruce',
};

export const PrehistoricEarthPuzzleMap: React.FC<PrehistoricEarthPuzzleMapProps> = ({
  activeRegion,
  playerGps,
  playerPos,
  onFastTravelSameRegion,
  onCharterOtherRegion,
  onSwitchToLocalTopo,
  mode = 'in_game',
  onBackFromStartMenu,
  onDeployFromStartMenu,
}) => {
  const isStartMenuMode = mode === 'start_menu';
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [size, setSize] = useState({ width: 720, height: 500 });
  const [showModernOutline, setShowModernOutline] = useState<boolean>(false);
  const [territoryFilter, setTerritoryFilter] = useState<AtlasTerritoryFilterId>('all');
  const [activeHorizon, setActiveHorizon] = useState<SiteStrataHorizonId>(() =>
    getActiveSiteStrataHorizon()
  );

  useEffect(() => {
    return subscribeSiteStrataHorizon((next) => setActiveHorizon(next));
  }, []);

  // View state in true WGS-84 degrees (centerLon, centerLat, zoom)
  const [view, setView] = useState<{ centerLon: number; centerLat: number; zoom: number }>({
    centerLon: isStartMenuMode ? 14 : -18,
    centerLat: isStartMenuMode ? 22 : 18,
    zoom: isStartMenuMode ? 1.15 : 1.08,
  });
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    startLon: number;
    startLat: number;
    moved: boolean;
  }>({ active: false, startX: 0, startY: 0, startLon: 0, startLat: 0, moved: false });

  const currentZone = useMemo(
    () => resolvePuzzleZoneAtWorldPos(activeRegion, playerPos.x, playerPos.z),
    [activeRegion, playerPos.x, playerPos.z]
  );

  const [selectedZoneId, setSelectedZoneId] = useState<string>(currentZone.id);
  const selectedZone: PuzzleZoneSpec = useMemo(
    () => getPuzzleZoneById(selectedZoneId) ?? currentZone,
    [selectedZoneId, currentZone]
  );

  const availableHorizons: readonly SiteStrataHorizonId[] = useMemo(() => {
    if (selectedZone.horizons && selectedZone.horizons.length > 0) {
      return selectedZone.horizons;
    }
    return [getDefaultHorizonForZone(selectedZone)];
  }, [selectedZone]);

  // Snap activeHorizon onto a horizon valid for the newly selected zone
  useEffect(() => {
    if (!availableHorizons.includes(activeHorizon)) {
      setActiveSiteStrataHorizon(availableHorizons[0]);
    }
  }, [availableHorizons, activeHorizon]);

  const activeHorizonSpec = useMemo(
    () => getActiveHorizonSpecForZone(selectedZone, activeHorizon),
    [selectedZone, activeHorizon]
  );

  const hasMultiHorizons = availableHorizons.length > 1;

  // Resize observer
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 40 && r.height > 40) {
        setSize({ width: Math.floor(r.width), height: Math.floor(r.height) });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Equirectangular 1:1 GPS projection helpers (exact 111,320 m/deg lat scale)
  const project = (lon: number, lat: number) => {
    const degSpanLon = 360 / view.zoom;
    const degSpanLat = (degSpanLon * size.height) / Math.max(1, size.width);
    const x = size.width * 0.5 + ((lon - view.centerLon) / degSpanLon) * size.width;
    const y = size.height * 0.5 - ((lat - view.centerLat) / degSpanLat) * size.height;
    return { x, y, degSpanLon, degSpanLat };
  };

  // Native wheel zoom
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.24 : 0.81;
      setView((prev) => ({
        ...prev,
        zoom: Math.max(1.0, Math.min(36, prev.zoom * factor)),
      }));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  // Draw 1:1 True-Scale Prehistoric Earth Paleogeography & Puzzle Atlas Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.floor(size.width * dpr);
    canvas.height = Math.floor(size.height * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);

    // Unified HUD-aware label collision boxes (pre-seeded with HUD exclusion zones so NO labels ever overlap UI boxes!)
    const placedBoxes: { x1: number; y1: number; x2: number; y2: number }[] = [
      // Top-right zoom controls
      { x1: size.width - 108, y1: 0, x2: size.width, y2: 56 },
      // Bottom-left 1:1 GPS scale & synced strata legend box
      { x1: 0, y1: size.height - 62, x2: Math.min(size.width, 396), y2: size.height },
      // Left & bottom graticule margin rails
      { x1: 0, y1: 0, x2: 34, y2: size.height },
      { x1: 0, y1: size.height - 22, x2: size.width, y2: size.height },
    ];
    if (!isStartMenuMode) {
      // Top-left preset buttons & site strata switcher
      placedBoxes.push({ x1: 0, y1: 0, x2: Math.min(size.width - 110, 660), y2: 96 });
      // Bottom-right SK-MB chain bar (visible on xl viewports)
      if (size.width >= 1180) {
        placedBoxes.push({ x1: 244, y1: size.height - 64, x2: size.width, y2: size.height });
      }
    }

    const intersectsPlaced = (x1: number, y1: number, x2: number, y2: number, pad = 5) =>
      x1 < 6 ||
      x2 > size.width - 6 ||
      y1 < 6 ||
      y2 > size.height - 6 ||
      placedBoxes.some((b) => !(x2 + pad < b.x1 || x1 - pad > b.x2 || y2 + pad < b.y1 || y1 - pad > b.y2));

    interface DeferredRegionLabel {
      text: string;
      x: number;
      y: number;
      font: string;
      color: string;
      align: CanvasTextAlign;
      priority: number;
      bgFill?: string;
    }
    const deferredRegionLabels: DeferredRegionLabel[] = [];

    // 1. Deep Panthalassic / Cretaceous Ocean Bathymetry Gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 0, size.height);
    if (activeHorizon === 'paleozoic') {
      bgGrad.addColorStop(0, '#051d24');
      bgGrad.addColorStop(0.5, '#092f39');
      bgGrad.addColorStop(1, '#04171d');
    } else if (activeHorizon === 'cenozoic') {
      bgGrad.addColorStop(0, '#0c1c2e');
      bgGrad.addColorStop(0.5, '#0f2740');
      bgGrad.addColorStop(1, '#081523');
    } else {
      bgGrad.addColorStop(0, '#061a29');
      bgGrad.addColorStop(0.5, '#0a2b40');
      bgGrad.addColorStop(1, '#061826');
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, size.width, size.height);

    // 2. True WGS-84 Graticule (dynamic step based on zoom)
    const gridStep = view.zoom >= 18 ? 1 : view.zoom >= 7 ? 5 : view.zoom >= 2.5 ? 15 : 30;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.13)';
    ctx.lineWidth = 1;
    ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = 'rgba(148, 197, 224, 0.45)';

    for (let lon = -180; lon <= 180; lon += gridStep) {
      const p = project(lon, 0);
      if (p.x < -20 || p.x > size.width + 20) continue;
      ctx.beginPath();
      ctx.moveTo(p.x, 0);
      ctx.lineTo(p.x, size.height);
      ctx.stroke();
      ctx.fillText(`${Math.abs(lon)}°${lon >= 0 ? 'E' : 'W'}`, p.x + 3, size.height - 8);
    }
    for (let lat = -75; lat <= 75; lat += gridStep) {
      const p = project(0, lat);
      if (p.y < -20 || p.y > size.height + 20) continue;
      ctx.beginPath();
      ctx.moveTo(0, p.y);
      ctx.lineTo(size.width, p.y);
      ctx.stroke();
      ctx.fillText(`${Math.abs(lat)}°${lat >= 0 ? 'N' : 'S'}`, 6, p.y - 3);
    }

    // Equator highlight
    const eqY = project(0, 0).y;
    if (eqY >= 0 && eqY <= size.height) {
      ctx.strokeStyle = 'rgba(244, 162, 97, 0.28)';
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(0, eqY);
      ctx.lineTo(size.width, eqY);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 3. Authentic Mid–Late Cretaceous Paleogeography Landmasses (~100–75 Ma)
    ctx.save();
    ctx.fillStyle =
      activeHorizon === 'cenozoic'
        ? 'rgba(46, 79, 86, 0.78)'
        : activeHorizon === 'paleozoic'
          ? 'rgba(58, 72, 66, 0.65)'
          : 'rgba(49, 88, 70, 0.78)';
    ctx.strokeStyle =
      activeHorizon === 'cenozoic'
        ? 'rgba(147, 197, 253, 0.45)'
        : 'rgba(134, 212, 164, 0.42)';
    ctx.lineWidth = 1.3;
    for (const land of CRETACEOUS_LANDMASS_POLYGONS) {
      ctx.beginPath();
      land.poly.forEach(([lon, lat], idx) => {
        const pt = project(lon, lat);
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (land.label && land.labelCoord && view.zoom <= 5.5) {
        // Only show Greater Antilles landmass label when zoomed >= 1.8 (to avoid crowding Caribbean pin in All Globe)
        if (land.label === 'GREATER ANTILLES' && view.zoom < 1.8) continue;
        const lp = project(land.labelCoord[0], land.labelCoord[1]);
        deferredRegionLabels.push({
          text: land.label,
          x: lp.x,
          y: lp.y,
          font: 'bold 9.5px ui-monospace, SFMono-Regular, Menlo, monospace',
          color: 'rgba(217, 249, 219, 0.62)',
          align: 'center',
          priority: 42,
        });
      }
    }
    ctx.restore();

    // 4. Authentic Cretaceous Epicontinental Turquoise Seaways (Western Interior / Hudson, Eromanga, Tethys, Trans-Saharan, Caribbean)
    ctx.save();
    for (const sea of CRETACEOUS_SEAWAY_POLYGONS) {
      ctx.beginPath();
      sea.poly.forEach(([lon, lat], idx) => {
        const pt = project(lon, lat);
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.closePath();
      ctx.fillStyle =
        activeHorizon === 'mesozoic'
          ? 'rgba(20, 184, 166, 0.36)'
          : 'rgba(20, 184, 166, 0.16)';
      ctx.fill();
      ctx.strokeStyle =
        activeHorizon === 'mesozoic'
          ? 'rgba(94, 234, 212, 0.65)'
          : 'rgba(94, 234, 212, 0.25)';
      ctx.lineWidth = 1.25;
      ctx.stroke();

      // Suppress Mesozoic Western Interior Seaway label when Cenozoic Ice Sheet/Agassiz overlays are active or at ultra-low zoom
      const suppressInCenozoic = activeHorizon === 'cenozoic' && sea.label.includes('WESTERN INTERIOR');
      const skipLowZoomSeaway =
        view.zoom < 1.55 &&
        (sea.label === 'EROMANGA INLAND SEA' || sea.label === 'CARIBBEAN SEAWAY');
      if (view.zoom <= 9.0 && !suppressInCenozoic && !skipLowZoomSeaway) {
        const lp = project(sea.labelCoord[0], sea.labelCoord[1]);
        deferredRegionLabels.push({
          text: view.zoom < 1.55 && sea.label === 'WESTERN INTERIOR & HUDSON SEAWAY' ? 'WESTERN INTERIOR SEAWAY' : sea.label,
          x: lp.x,
          y: lp.y,
          font: 'italic bold 9px ui-monospace, SFMono-Regular, Menlo, monospace',
          color:
            activeHorizon === 'mesozoic'
              ? 'rgba(153, 246, 228, 0.86)'
              : 'rgba(153, 246, 228, 0.42)',
          align: 'center',
          priority: activeHorizon === 'mesozoic' ? 56 : 36,
        });
      }
    }
    ctx.restore();

    // 4b. Horizon-Specific SK–MB Strata Overlay (Paleozoic Carbonate Reef Sea OR Cenozoic Laurentide Ice Age)
    if (activeHorizon === 'paleozoic') {
      ctx.save();
      ctx.beginPath();
      PALEOZOIC_REEF_SEA_POLYGON.forEach(([lon, lat], idx) => {
        const pt = project(lon, lat);
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.closePath();
      ctx.fillStyle = 'rgba(45, 212, 191, 0.38)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(94, 234, 212, 0.9)';
      ctx.setLineDash([6, 4]);
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.setLineDash([]);
      const lbl = project(-101.5, 58.6);
      deferredRegionLabels.push({
        text: view.zoom < 1.8 ? 'PALEOZOIC REEF SEA' : 'PALEOZOIC CARBONATE REEF SEA (450–387 Ma)',
        x: lbl.x,
        y: lbl.y,
        font: 'bold 9.5px ui-monospace, SFMono-Regular, Menlo, monospace',
        color: '#99f6e4',
        align: 'center',
        priority: 64,
        bgFill: 'rgba(5, 29, 36, 0.72)',
      });
      ctx.restore();
    } else if (activeHorizon === 'cenozoic') {
      ctx.save();
      for (const glacial of ICE_AGE_GLACIAL_POLYGONS) {
        ctx.beginPath();
        glacial.poly.forEach(([lon, lat], idx) => {
          const pt = project(lon, lat);
          if (idx === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.closePath();
        ctx.fillStyle = glacial.fill;
        ctx.fill();
        ctx.strokeStyle = glacial.stroke;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        // Suppress Agassiz label below zoom 2.0 and keep Laurentide concise in All Globe so labels never overlap!
        if (glacial.label.includes('AGASSIZ') && view.zoom < 2.05) continue;
        if (glacial.label.includes('LAURENTIDE') && view.zoom < 1.35) continue;
        const lp = project(glacial.labelCoord[0], glacial.labelCoord[1]);
        deferredRegionLabels.push({
          text: view.zoom < 1.9 && glacial.label.includes('LAURENTIDE') ? 'LAURENTIDE ICE SHEET' : glacial.label,
          x: lp.x,
          y: lp.y,
          font: 'bold 9px ui-monospace, SFMono-Regular, Menlo, monospace',
          color: '#e0f2fe',
          align: 'center',
          priority: glacial.label.includes('LAURENTIDE') ? 65 : 62,
          bgFill: 'rgba(12, 28, 46, 0.72)',
        });
      }
      ctx.restore();
    }

    // 4c. Optional Modern Reference Coastline Outline Toggle
    if (showModernOutline) {
      ctx.save();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.58)';
      ctx.lineWidth = 1.15;
      ctx.setLineDash([4, 3]);
      for (const poly of MODERN_CONTINENT_OUTLINES) {
        ctx.beginPath();
        poly.forEach(([lon, lat], idx) => {
          const pt = project(lon, lat);
          if (idx === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.closePath();
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 5. Interlocking Puzzle Corridor Stitch Lines
    const drawnPairs = new Set<string>();
    for (const zone of PREHISTORIC_EARTH_PUZZLE_ZONES) {
      const p1 = project(zone.lon, zone.lat);
      for (const targetId of zone.connectedZoneIds) {
        const key = zone.id < targetId ? `${zone.id}|${targetId}` : `${targetId}|${zone.id}`;
        if (drawnPairs.has(key)) continue;
        drawnPairs.add(key);
        const other = getPuzzleZoneById(targetId);
        if (!other) continue;
        const p2 = project(other.lon, other.lat);
        if (Math.abs(zone.lon - other.lon) > 190) continue;

        const isCanadianChain =
          zone.corridorId === 'manitoba_shield_seaway' && other.corridorId === 'manitoba_shield_seaway';
        const isAppalachiaChain =
          (zone.corridorId === 'appalachia_atlantic_corridor' ||
            other.corridorId === 'appalachia_atlantic_corridor') &&
          (zone.corridorId === 'appalachia_atlantic_corridor' ||
            zone.corridorId === 'manitoba_shield_seaway') &&
          (other.corridorId === 'appalachia_atlantic_corridor' ||
            other.corridorId === 'manitoba_shield_seaway');
        const isHighlightedCorridor = isCanadianChain || isAppalachiaChain;
        ctx.save();
        ctx.strokeStyle = isAppalachiaChain
          ? activeHorizon === 'paleozoic'
            ? 'rgba(52, 211, 153, 0.92)'
            : activeHorizon === 'cenozoic'
              ? 'rgba(186, 230, 253, 0.92)'
              : 'rgba(16, 185, 129, 0.92)'
          : isCanadianChain
            ? activeHorizon === 'paleozoic'
              ? 'rgba(45, 212, 191, 0.92)'
              : activeHorizon === 'cenozoic'
                ? 'rgba(186, 230, 253, 0.92)'
                : 'rgba(34, 211, 238, 0.92)'
            : 'rgba(148, 210, 235, 0.32)';
        ctx.lineWidth = isHighlightedCorridor ? 2.2 : 1.2;
        if (!isHighlightedCorridor) ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();

        // Draw true km distance label on Canadian/Appalachia chain links when zoomed in
        if (isHighlightedCorridor && view.zoom >= 13) {
          const segPx = Math.hypot(p2.x - p1.x, p2.y - p1.y);
          if (segPx >= 52) {
            const km = computeTrueGpsDistanceKm(zone.lat, zone.lon, other.lat, other.lon);
            const mx = (p1.x + p2.x) * 0.5;
            const my = (p1.y + p2.y) * 0.5;
            ctx.fillStyle = 'rgba(6, 18, 28, 0.85)';
            ctx.fillRect(mx - 22, my - 7, 44, 14);
            ctx.fillStyle = isAppalachiaChain ? '#6ee7b7' : '#67e8f9';
            ctx.font = 'bold 8.5px ui-monospace, SFMono-Regular, Menlo, monospace';
            ctx.textAlign = 'center';
            ctx.fillText(`${Math.round(km)} km`, mx, my + 3);
            ctx.textAlign = 'left';
          }
        }
        ctx.restore();
      }
    }

    // 5b. Render Full Country & Territory Regional Coverage Footprints & Boundaries
    for (const territory of PREHISTORIC_EARTH_TERRITORIES) {
      const tl = project(territory.lonMin, territory.latMax);
      const br = project(territory.lonMax, territory.latMin);
      const tw = br.x - tl.x;
      const th = br.y - tl.y;
      if (tw <= 0 || th <= 0) continue;

      const isTerritoryActive = territory.hubIds.includes(selectedZone.id);
      ctx.save();
      ctx.fillStyle = isTerritoryActive
        ? 'rgba(45, 212, 191, 0.09)'
        : 'rgba(56, 189, 248, 0.03)';
      ctx.strokeStyle = isTerritoryActive
        ? 'rgba(45, 212, 191, 0.72)'
        : 'rgba(56, 189, 248, 0.22)';
      ctx.lineWidth = isTerritoryActive ? 1.8 : 1.0;
      ctx.setLineDash(isTerritoryActive ? [6, 4] : [4, 6]);
      ctx.fillRect(tl.x, tl.y, tw, th);
      ctx.strokeRect(tl.x, tl.y, tw, th);
      ctx.setLineDash([]);
      ctx.restore();

      // Defer territory box labels with strict zoom threshold (prevents CHINA/MONGOLIA/AUSTRALIA overlap in All Globe view!)
      if ((isTerritoryActive && tw >= 52) || (view.zoom >= 2.35 && tw >= 88 && view.zoom <= 8.5)) {
        deferredRegionLabels.push({
          text: territory.name.toUpperCase(),
          x: tl.x + 6,
          y: tl.y + 12,
          font: 'bold 8.5px ui-monospace, SFMono-Regular, Menlo, monospace',
          color: isTerritoryActive ? 'rgba(94, 234, 212, 0.95)' : 'rgba(186, 230, 253, 0.56)',
          align: 'left',
          priority: isTerritoryActive ? 54 : 28,
        });
      }
    }

    // 6. Render Puzzle-Piece Zone Footprints & Pins first, then Labels with strict non-overlap collision rejection
    const labelCandidates: {
      zone: PuzzleZoneSpec;
      cx: number;
      cy: number;
      priority: number;
      isSelected: boolean;
    }[] = [];

    for (const zone of PREHISTORIC_EARTH_PUZZLE_ZONES) {
      const tl = project(zone.lonMin, zone.latMax);
      const br = project(zone.lonMax, zone.latMin);
      const center = project(zone.lon, zone.lat);
      const isSelected = zone.id === selectedZone.id;
      const isCurrent = zone.id === currentZone.id;
      const isCanadian =
        zone.corridorId === 'manitoba_shield_seaway' ||
        zone.corridorId === 'appalachia_atlantic_corridor';
      const isAppalachia = zone.corridorId === 'appalachia_atlantic_corridor';

      const isFilteredOut = isStartMenuMode && territoryFilter !== 'all' && !zoneMatchesTerritoryFilter(zone, territoryFilter);
      const w = Math.max(7, br.x - tl.x);
      const h = Math.max(7, br.y - tl.y);

      ctx.save();
      if (isFilteredOut) ctx.globalAlpha = 0.24;
      ctx.fillStyle = isSelected
        ? `${zone.accentHex}4c`
        : isAppalachia
          ? 'rgba(16, 185, 129, 0.22)'
          : isCanadian
            ? 'rgba(34, 211, 238, 0.22)'
            : `${zone.accentHex}20`;
      ctx.strokeStyle = isSelected ? '#facc15' : zone.accentHex;
      ctx.lineWidth = isSelected ? 2.4 : isCanadian ? 1.45 : 1.0;
      ctx.fillRect(tl.x, tl.y, w, h);
      ctx.strokeRect(tl.x, tl.y, w, h);

      // Center pin
      ctx.beginPath();
      ctx.arc(center.x, center.y, isSelected ? 6.5 : isCurrent ? 5.2 : 3.8, 0, Math.PI * 2);
      ctx.fillStyle = isSelected ? '#ffffff' : zone.accentHex;
      ctx.fill();
      ctx.strokeStyle = '#07141f';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();

      const isGlobalAnchor =
        zone.id === 'australia_winton_qld' ||
        zone.id === 'greater_antilles_caribbean_seaway' ||
        zone.id === 'bahariya_farafra_eg' ||
        zone.id === 'wadi_milk_humar_sd' ||
        zone.id === 'tarfaya_boujdour_ma' ||
        zone.id === 'eyjafjordur_sprengisandur_is' ||
        zone.id === 'patagonia_neuquen_ar' ||
        zone.id === 'antarctica_james_ross' ||
        zone.id === 'folkestone_chalk_uk' ||
        zone.id === 'mongolia_gobi_burkhant' ||
        zone.id === 'suncarved_canyons_desert';
      const isCorridorAnchor =
        zone.id === 'fort_a_la_corne_sk' ||
        zone.id === 'montreal_lake_sk' ||
        zone.id === 'moak_lake_mb' ||
        zone.id === 'ilford_kettle_mb' ||
        zone.id === 'neepawa_manitoba_escarpment_mb' ||
        zone.id === 'lake_superior_slate_islands_on' ||
        zone.id === 'halton_niagara_escarpment_on' ||
        zone.id === 'small_point_casco_me' ||
        zone.id === 'digby_gut_annapolis_basin_ns' ||
        zone.id === 'musquodoboit_chaswood_ns' ||
        zone.id === 'chignecto_cumberland_coal_ns' ||
        zone.id === 'northumberland_strait_pei_nb';

      const eligible =
        !isFilteredOut &&
        (isSelected ||
          isCurrent ||
          isGlobalAnchor ||
          view.zoom >= 7.5 ||
          (isCorridorAnchor && view.zoom >= 2.2) ||
          (!isCanadian && view.zoom >= 3.0));

      if (eligible) {
        const priority = isSelected
          ? 120
          : isCurrent
            ? 95
            : isGlobalAnchor
              ? 82
              : isCorridorAnchor
                ? 60
                : 30;
        labelCandidates.push({ zone, cx: center.x, cy: center.y, priority, isSelected });
      }
    }

    // 6b. Place highest-priority pin labels FIRST (always keeping active selectedZone legible & never overlapping HUD)
    labelCandidates.sort((a, b) => b.priority - a.priority);
    for (const cand of labelCandidates) {
      if (cand.cx < -80 || cand.cx > size.width + 80 || cand.cy < -30 || cand.cy > size.height + 30) {
        continue;
      }
      ctx.save();
      const label = cand.zone.shortName;
      ctx.font = cand.isSelected
        ? 'bold 11px ui-monospace, SFMono-Regular, Menlo, monospace'
        : '600 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
      const tw = ctx.measureText(label).width;
      const boxW = tw + 8;
      const boxH = 14;

      // Try 4 clean placements around the pin (top-right, bottom-right, top-left, bottom-left)
      const offsets: [number, number][] = [
        [10, -16],
        [10, 5],
        [-boxW - 8, -16],
        [-boxW - 8, 5],
      ];
      let chosen: { x1: number; y1: number } | null = null;
      for (const [ox, oy] of offsets) {
        const x1 = cand.cx + ox;
        const y1 = cand.cy + oy;
        const x2 = x1 + boxW;
        const y2 = y1 + boxH;
        if (!intersectsPlaced(x1, y1, x2, y2, 4)) {
          chosen = { x1, y1 };
          break;
        }
      }
      // Selected zone always renders (clamped away from edges if needed)
      if (!chosen && cand.isSelected) {
        const clampedX = Math.max(38, Math.min(size.width - boxW - 12, cand.cx + 10));
        const clampedY = Math.max(12, Math.min(size.height - 68 - boxH, cand.cy - 16));
        chosen = { x1: clampedX, y1: clampedY };
      }
      if (chosen) {
        placedBoxes.push({
          x1: chosen.x1,
          y1: chosen.y1,
          x2: chosen.x1 + boxW,
          y2: chosen.y1 + boxH,
        });
        ctx.fillStyle = cand.isSelected ? 'rgba(6, 16, 26, 0.96)' : 'rgba(8, 18, 28, 0.84)';
        ctx.fillRect(chosen.x1, chosen.y1, boxW, boxH);
        if (cand.isSelected) {
          ctx.strokeStyle = 'rgba(250, 204, 21, 0.78)';
          ctx.lineWidth = 1;
          ctx.strokeRect(chosen.x1, chosen.y1, boxW, boxH);
        }
        ctx.fillStyle = cand.isSelected ? '#fef08a' : '#e2f4ff';
        ctx.fillText(label, chosen.x1 + 4, chosen.y1 + 10.5);
      }
      ctx.restore();
    }

    // 6c. Place Landmass, Seaway, Glacial & Territory Labels through the EXACT SAME collision & HUD avoidance boxes!
    deferredRegionLabels.sort((a, b) => b.priority - a.priority);
    for (const rl of deferredRegionLabels) {
      ctx.save();
      ctx.font = rl.font;
      const tw = ctx.measureText(rl.text).width;
      const boxH = 12;
      const x1 = rl.align === 'center' ? rl.x - tw * 0.5 - 3 : rl.x - 2;
      const y1 = rl.y - 9.5;
      const x2 = x1 + tw + 6;
      const y2 = y1 + boxH;
      if (!intersectsPlaced(x1, y1, x2, y2, 6)) {
        placedBoxes.push({ x1, y1, x2, y2 });
        if (rl.bgFill) {
          ctx.fillStyle = rl.bgFill;
          ctx.fillRect(x1, y1, x2 - x1, boxH);
        }
        ctx.fillStyle = rl.color;
        ctx.textAlign = rl.align;
        ctx.fillText(rl.text, rl.x, rl.y);
      }
      ctx.restore();
    }

    // 7. Active Yellow Target Reticle — ALWAYS 100% synced to selectedZone!
    const selectedPt = project(selectedZone.lon, selectedZone.lat);
    ctx.save();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(selectedPt.x, selectedPt.y, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(selectedPt.x - 15, selectedPt.y);
    ctx.lineTo(selectedPt.x - 5, selectedPt.y);
    ctx.moveTo(selectedPt.x + 5, selectedPt.y);
    ctx.lineTo(selectedPt.x + 15, selectedPt.y);
    ctx.moveTo(selectedPt.x, selectedPt.y - 15);
    ctx.lineTo(selectedPt.x, selectedPt.y - 5);
    ctx.moveTo(selectedPt.x, selectedPt.y + 5);
    ctx.lineTo(selectedPt.x, selectedPt.y + 15);
    ctx.stroke();
    ctx.restore();

    // In-game secondary live explorer GPS marker (distinct cyan beacon when explorer stands elsewhere)
    if (!isStartMenuMode) {
      const playerPt = project(playerGps.lon, playerGps.lat);
      if (Math.hypot(playerPt.x - selectedPt.x, playerPt.y - selectedPt.y) > 14) {
        ctx.save();
        ctx.strokeStyle = '#38bdf8';
        ctx.fillStyle = '#0ea5e9';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(playerPt.x, playerPt.y, 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(playerPt.x, playerPt.y, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // 8. True 1:1 GPS Scale Bar & Selected-Site Synced Strata Legend (bottom-left)
    const latScaleMPerDeg = METERS_PER_DEG_LAT;
    const lonScaleMPerDeg = metersPerDegLon(view.centerLat);
    const degPerPx = 360 / view.zoom / Math.max(1, size.width);
    const kmPer100Px = (degPerPx * 100 * lonScaleMPerDeg) / 1000;
    const barKm =
      kmPer100Px >= 2000
        ? 2000
        : kmPer100Px >= 1000
          ? 1000
          : kmPer100Px >= 500
            ? 500
            : kmPer100Px >= 200
              ? 200
              : kmPer100Px >= 100
                ? 100
                : kmPer100Px >= 50
                  ? 50
                  : kmPer100Px >= 20
                    ? 20
                    : 10;
    const barPx = (barKm * 1000) / (degPerPx * lonScaleMPerDeg);

    ctx.save();
    const shortFormation = activeHorizonSpec.formation.split('·')[0].trim();
    const rawStrataText = `${selectedZone.shortName} · ${shortFormation} (${activeHorizonSpec.ageLabel})`;
    const strataText = rawStrataText.length > 52 ? `${rawStrataText.slice(0, 50)}…` : rawStrataText;
    ctx.font = '9px ui-monospace, SFMono-Regular, Menlo, monospace';
    const strataW = ctx.measureText(strataText).width;
    const boxW = Math.min(Math.max(236, barPx + 28, strataW + 24), Math.max(240, size.width - 28));
    ctx.fillStyle = 'rgba(7, 17, 27, 0.92)';
    ctx.fillRect(14, size.height - 50, boxW, 38);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.strokeRect(14, size.height - 50, boxW, 38);
    ctx.fillStyle = '#2dd4bf';
    ctx.fillRect(24, size.height - 19, Math.min(180, barPx), 3);
    ctx.fillStyle = '#e0f2fe';
    ctx.font = 'bold 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(
      `1:1 GPS · ${barKm.toLocaleString()} km (${Math.round(latScaleMPerDeg / 1000)} km/° lat)`,
      24,
      size.height - 35
    );
    ctx.fillStyle = '#fef08a';
    ctx.font = '9px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(strataText, 24, size.height - 23);
    ctx.restore();

    ctx.restore();
  }, [size, view, selectedZone, activeHorizonSpec, currentZone, playerGps, showModernOutline, activeHorizon, isStartMenuMode, territoryFilter]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('[data-atlas-control="true"]')) return;
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      startLon: view.centerLon,
      startLat: view.centerLat,
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) dragRef.current.moved = true;
    const degSpanLon = 360 / view.zoom;
    const degSpanLat = (degSpanLon * size.height) / Math.max(1, size.width);
    const nextLon = Math.max(-180, Math.min(180, dragRef.current.startLon - (dx / size.width) * degSpanLon));
    const nextLat = Math.max(-78, Math.min(78, dragRef.current.startLat + (dy / size.height) * degSpanLat));
    setView((prev) => ({ ...prev, centerLon: nextLon, centerLat: nextLat }));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const wasClick = dragRef.current.active && !dragRef.current.moved;
    dragRef.current.active = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (!wasClick || !containerRef.current) return;

    const rect = containerRef.current.getBoundingClientRect();
    const cx = e.clientX - rect.left;
    const cy = e.clientY - rect.top;

    let best: PuzzleZoneSpec | null = null;
    let bestPx = 28;
    for (const zone of PREHISTORIC_EARTH_PUZZLE_ZONES) {
      const p = project(zone.lon, zone.lat);
      const d = Math.hypot(cx - p.x, cy - p.y);
      if (d < bestPx) {
        bestPx = d;
        best = zone;
      }
    }
    if (best) {
      setSelectedZoneId(best.id);
    } else {
      // Full Country / Territory Resolution on click:
      // Clicking ANYWHERE inside a mapped country smoothly resolves the nearest matching zone
      const degSpanLon = 360 / view.zoom;
      const degSpanLat = (degSpanLon * size.height) / Math.max(1, size.width);
      const clickLon = view.centerLon + ((cx - size.width * 0.5) / size.width) * degSpanLon;
      const clickLat = view.centerLat - ((cy - size.height * 0.5) / size.height) * degSpanLat;
      const resolved = resolvePuzzleZoneAtGps(clickLat, clickLon);
      if (resolved) {
        setSelectedZoneId(resolved.id);
      }
    }
  };

  const distanceKm = computeTrueGpsDistanceKm(
    playerGps.lat,
    playerGps.lon,
    selectedZone.lat,
    selectedZone.lon
  );
  const bearingDeg = Math.round(
    computeTrueGpsBearingDeg(playerGps.lat, playerGps.lon, selectedZone.lat, selectedZone.lon)
  );
  const allowedFlora = useMemo(
    () => getAllowedFloraForHabitat(activeHorizonSpec.habitat, activeHorizonSpec.eraCategory),
    [activeHorizonSpec.habitat, activeHorizonSpec.eraCategory]
  );
  const speciesList = useMemo(
    () =>
      activeHorizonSpec.speciesIds
        .map((id) => SPECIES_CATALOG.find((s) => s.id === id))
        .filter((s): s is NonNullable<typeof s> => Boolean(s)),
    [activeHorizonSpec.speciesIds]
  );

  const focusZone = (zone: PuzzleZoneSpec, targetZoom = 14) => {
    setSelectedZoneId(zone.id);
    setView({ centerLon: zone.lon, centerLat: zone.lat, zoom: targetZoom });
  };

  const handleWarpToSelected = () => {
    if (selectedZone.regionId === activeRegion) {
      onFastTravelSameRegion(selectedZone.worldX, selectedZone.worldZ, selectedZone.name);
    } else if (selectedZone.regionId === 'eromanga_winton') {
      onCharterOtherRegion('eromanga_winton');
    } else {
      onCharterOtherRegion(selectedZone.regionId);
    }
  };

  const applyTerritoryFilter = (spec: AtlasTerritoryFilterSpec) => {
    setTerritoryFilter(spec.id);
    setView(spec.focusView);
    const z = getPuzzleZoneById(spec.defaultZoneId);
    if (z) setSelectedZoneId(z.id);
  };

  if (isStartMenuMode) {
    const terr = getCountryTerritoryAtGps(selectedZone.lat, selectedZone.lon, selectedZone.id);
    return (
      <div className="fixed inset-0 z-45 flex flex-col bg-[#06111b] text-white font-['Inter'] select-none overflow-hidden strata-fade-panel">
        {/* TOP FILTER BAR */}
        <header className="shrink-0 bg-[#080f17] border-b border-white/12 px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2 strata-safe-top">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <button
              type="button"
              onClick={onBackFromStartMenu}
              className="min-h-[34px] px-3 py-1 rounded-lg bg-[#121d29] hover:bg-[#1a2838] border border-white/16 text-[#fdf0d5] text-xs font-['Chakra_Petch'] font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#f4a261]" />
              <span>Back</span>
            </button>

            <div className="h-4 w-px bg-white/12 mx-0.5 hidden sm:block" aria-hidden="true" />

            <div className="flex flex-wrap items-center gap-1">
              {ATLAS_TERRITORY_FILTERS.map((f) => {
                const isAct = territoryFilter === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => applyTerritoryFilter(f)}
                    className={`min-h-[30px] px-2.5 py-1 rounded-md text-[10.5px] font-['Chakra_Petch'] font-bold uppercase tracking-wide cursor-pointer transition-all whitespace-nowrap ${
                      isAct
                        ? 'bg-[#2dd4bf] text-[#05141c] shadow-sm'
                        : 'bg-white/5 hover:bg-white/12 text-stone-300 border border-white/10'
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Paleogeography vs Modern Coastlines Mode Toggle */}
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="flex items-center rounded-lg bg-[#0d1924] border border-white/14 p-0.5">
              <button
                type="button"
                onClick={() => setShowModernOutline(false)}
                className={`px-2.5 py-1 rounded-md text-[10px] font-mono font-bold cursor-pointer transition-colors ${
                  !showModernOutline ? 'bg-cyan-400 text-[#05141c]' : 'text-stone-300 hover:text-white'
                }`}
              >
                Cretaceous Seaways
              </button>
              <button
                type="button"
                onClick={() => setShowModernOutline(true)}
                className={`px-2.5 py-1 rounded-md text-[10px] font-mono font-bold cursor-pointer transition-colors ${
                  showModernOutline ? 'bg-amber-400 text-[#05141c]' : 'text-stone-300 hover:text-white'
                }`}
              >
                Modern Coastlines
              </button>
            </div>
          </div>
        </header>

        {/* CENTER INTERACTIVE VECTOR MAP + RIGHT COMPACT BRIEFING CARD */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          <div
            ref={containerRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="flex-1 min-h-[240px] lg:min-h-0 relative overflow-hidden select-none touch-none cursor-grab active:cursor-grabbing"
          >
            <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />

            {/* Compact Zoom Controls */}
            <div
              data-atlas-control="true"
              className="absolute top-3 right-3 z-20 flex items-center gap-1"
            >
              <button
                type="button"
                onClick={() => setView((v) => ({ ...v, zoom: Math.min(36, v.zoom * 1.45) }))}
                className="p-2 rounded-lg bg-[#091826]/92 hover:bg-white/15 border border-white/16 text-cyan-100 cursor-pointer"
                title="Zoom In"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setView((v) => ({ ...v, zoom: Math.max(1.0, v.zoom / 1.45) }))}
                className="p-2 rounded-lg bg-[#091826]/92 hover:bg-white/15 border border-white/16 text-cyan-100 cursor-pointer"
                title="Zoom Out"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* RIGHT DARK-GLASS BRIEFING CARD */}
          <aside className="w-full lg:w-[360px] xl:w-[390px] max-h-[46vh] lg:max-h-none bg-[#0a121b] border-t lg:border-t-0 lg:border-l border-white/12 flex flex-col min-h-0 overflow-y-auto paleo-scrollbar p-4 gap-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div
                  className="text-[10px] font-mono font-bold uppercase tracking-wider truncate"
                  style={{ color: selectedZone.accentHex }}
                >
                  {selectedZone.continentGroup}
                </div>
                <h2 className="font-['Cinzel'] font-bold text-lg text-[#fdf0d5] leading-snug mt-0.5">
                  {selectedZone.name}
                </h2>
                <div className="text-[11px] font-mono text-cyan-300 mt-0.5 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  <span>{GeoProjection.formatCoordinates(selectedZone.lat, selectedZone.lon)}</span>
                </div>
              </div>
              {terr && (
                <span className="px-2 py-0.5 rounded bg-emerald-950/90 border border-emerald-400/45 text-[9.5px] font-mono font-bold text-emerald-200 shrink-0">
                  {terr.code} · {terr.name}
                </span>
              )}
            </div>

            {/* Available-Only Horizon Picker */}
            <div className="p-2.5 rounded-xl bg-[#0e1a26] border border-teal-400/35 flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-teal-300">
                <span className="font-bold flex items-center gap-1">
                  <Layers className="w-3.5 h-3.5" />
                  <span>Geological Horizon</span>
                </span>
                <span className="text-stone-300">{activeHorizonSpec.ageLabel}</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {availableHorizons.map((hId) => {
                  const meta = SITE_STRATA_HORIZON_META[hId];
                  const isAct = activeHorizon === hId;
                  return (
                    <button
                      key={hId}
                      type="button"
                      onClick={() => setActiveSiteStrataHorizon(hId)}
                      className={`flex-1 min-w-[92px] py-1.5 px-2 rounded-lg text-[10px] font-mono font-bold cursor-pointer transition-all text-center ${
                        isAct
                          ? 'text-[#05141c] shadow-sm'
                          : 'bg-white/5 text-stone-300 hover:bg-white/12 border border-white/10'
                      }`}
                      style={isAct ? { backgroundColor: meta.accentHex } : undefined}
                    >
                      {meta.shortLabel}
                    </button>
                  );
                })}
              </div>
              <div className="text-[11px] font-semibold text-white">{activeHorizonSpec.eraLabel}</div>
              <div className="text-[10.5px] text-stone-300 leading-snug">{activeHorizonSpec.formation}</div>
            </div>

            {/* Biome & Formation Summary */}
            <p className="text-xs text-stone-300 leading-relaxed">
              {hasMultiHorizons ? `${activeHorizonSpec.floraSummary}. ` : ''}
              {selectedZone.summary}
            </p>

            {/* Fauna / Flora / Mineral Tags */}
            <div className="flex flex-col gap-2">
              {speciesList.length > 0 && (
                <div>
                  <div className="text-[9.5px] font-mono uppercase tracking-wider text-sky-300 mb-1">
                    Local Fossil Fauna ({speciesList.length})
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {speciesList.slice(0, 10).map((sp) => (
                      <span
                        key={sp.id}
                        className="px-1.5 py-0.5 rounded bg-sky-950/80 border border-sky-400/35 text-[9.5px] font-mono text-sky-100"
                      >
                        {sp.name}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <div className="text-[9.5px] font-mono uppercase tracking-wider text-emerald-300 mb-1">
                  Flora Contract · {activeHorizonSpec.habitatLabel}
                </div>
                <div className="flex flex-wrap gap-1">
                  {allowedFlora.length === 0 ? (
                    <span className="px-1.5 py-0.5 rounded bg-teal-950/80 border border-teal-400/40 text-[9.5px] font-mono text-teal-200">
                      Marine Reef / Pre-Land-Plant
                    </span>
                  ) : (
                    allowedFlora.slice(0, 6).map((fk) => (
                      <span
                        key={fk}
                        className="px-1.5 py-0.5 rounded bg-emerald-950/75 border border-emerald-500/35 text-[9.5px] font-mono text-emerald-200"
                      >
                        {FLORA_DISPLAY_LABELS[fk] ?? fk}
                      </span>
                    ))
                  )}
                </div>
              </div>

              {selectedZone.mineralOutcrops.length > 0 && (
                <div>
                  <div className="text-[9.5px] font-mono uppercase tracking-wider text-amber-300 mb-1">
                    Local Ores &amp; Strata Minerals
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {selectedZone.mineralOutcrops.slice(0, 6).map((m) => (
                      <span
                        key={m}
                        className="px-1.5 py-0.5 rounded bg-amber-950/70 border border-amber-500/35 text-[9.5px] font-mono text-amber-200"
                      >
                        {m}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="mt-auto pt-2">
              <button
                type="button"
                onClick={() => onDeployFromStartMenu?.(selectedZone, activeHorizon)}
                className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#2dd4bf] to-[#f4a261] hover:brightness-110 text-[#05141c] font-['Chakra_Petch'] font-extrabold text-xs sm:text-sm uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-all shadow-lg"
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>Spawn Here · Deploy Expedition</span>
              </button>
            </div>
          </aside>
        </div>

        {/* BOTTOM FEATURED EXPEDITIONS STRIP */}
        <footer className="shrink-0 bg-[#080f17] border-t border-white/12 px-3 sm:px-5 py-2 flex items-center gap-2 overflow-x-auto paleo-scrollbar strata-safe-bottom">
          <span className="text-[10px] font-mono uppercase tracking-wider text-amber-300 shrink-0 mr-1">
            Featured Expeditions:
          </span>
          {FEATURED_START_EXPEDITIONS.map((feat) => {
            const z = getPuzzleZoneById(feat.zoneId);
            if (!z) return null;
            const isAct = selectedZone.id === z.id;
            return (
              <button
                key={feat.zoneId}
                type="button"
                onClick={() => {
                  setTerritoryFilter('all');
                  focusZone(z, 6.2);
                  if (feat.horizon) {
                    setActiveSiteStrataHorizon(feat.horizon);
                  }
                }}
                className={`px-3 py-1.5 rounded-lg border text-left cursor-pointer transition-all shrink-0 ${
                  isAct
                    ? 'bg-cyan-400/18 border-cyan-300 text-white'
                    : 'bg-white/5 hover:bg-white/12 border-white/12 text-stone-200'
                }`}
              >
                <div className="text-[11px] font-['Chakra_Petch'] font-bold leading-tight whitespace-nowrap">
                  {feat.label}
                </div>
                <div className="text-[9.5px] font-mono text-stone-400 leading-tight whitespace-nowrap">
                  {feat.sublabel}
                </div>
              </button>
            );
          })}
        </footer>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden bg-[#081520]">
      {/* Left Interactive 1:1 GPS Cretaceous Paleogeography & Puzzle Atlas */}
      <div
        ref={containerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="flex-1 min-h-[260px] md:min-h-0 relative overflow-hidden border-b md:border-b-0 md:border-r border-cyan-500/20 select-none touch-none cursor-grab active:cursor-grabbing"
      >
        <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />

        {/* Top Preset Navigation Strip + Modern Outline Toggle */}
        <div
          data-atlas-control="true"
          className="absolute top-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none"
        >
          <div className="flex flex-wrap items-center gap-1.5 pointer-events-auto">
            <button
              onClick={() => {
                setSelectedZoneId('australia_winton_qld');
                setView({ centerLon: 15, centerLat: 48, zoom: 1.35 });
              }}
              className="px-2.5 py-1 rounded-lg bg-[#091826]/92 hover:bg-cyan-950 border border-cyan-400/45 text-cyan-100 text-[10.5px] font-mono font-bold cursor-pointer flex items-center gap-1"
              title="View Complete 1:1 Prehistoric Earth Full-Country Atlas"
            >
              <Globe className="w-3.5 h-3.5 text-cyan-300" />
              <span>Full Atlas</span>
            </button>
            <button
              onClick={() => {
                setSelectedZoneId('tallinn_baltic_klint_ee');
                setView({ centerLon: 24.5, centerLat: 58.8, zoom: 5.2 });
              }}
              className="px-2.5 py-1 rounded-lg bg-emerald-950/90 hover:bg-emerald-900 border border-emerald-400/50 text-emerald-100 text-[10.5px] font-mono font-bold cursor-pointer flex items-center gap-1"
              title="Focus Eurasia: Estonia, Lithuania, Poland, Russia, Sweden & Norway"
            >
              <Globe className="w-3.5 h-3.5 text-emerald-300" />
              <span>Eurasia</span>
            </button>
            <button
              onClick={() => {
                setSelectedZoneId('stromsund_risselassen_se');
                setView({ centerLon: 17.5, centerLat: 63.8, zoom: 5.6 });
              }}
              className="px-2.5 py-1 rounded-lg bg-sky-950/90 hover:bg-sky-900 border border-sky-400/50 text-sky-100 text-[10.5px] font-mono font-bold cursor-pointer flex items-center gap-1"
              title="Focus Nordic & Arctic: Sweden, Norway, Finland, Svalbard & Iceland"
            >
              <Layers className="w-3.5 h-3.5 text-sky-300" />
              <span>Nordic</span>
            </button>
            <button
              onClick={() => {
                setSelectedZoneId('greater_antilles_caribbean_seaway');
                setView({ centerLon: -84, centerLat: 30, zoom: 2.85 });
              }}
              className="px-2.5 py-1 rounded-lg bg-teal-950/90 hover:bg-teal-900 border border-teal-400/50 text-teal-100 text-[10.5px] font-mono font-bold cursor-pointer"
              title="Focus Americas, Caribbean Seaway, Western Interior Seaway & Canada"
            >
              Americas
            </button>
            <button
              onClick={() => {
                setSelectedZoneId('montreal_lake_sk');
                setView({ centerLon: -100.4, centerLat: 55.1, zoom: 11.5 });
              }}
              className="px-2.5 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-400/35 border border-cyan-300 text-cyan-100 text-[10.5px] font-mono font-bold cursor-pointer flex items-center gap-1"
            >
              <Layers className="w-3.5 h-3.5 text-cyan-300" />
              <span>SK–MB ({MANITOBA_CORRIDOR_ZONE_IDS.length})</span>
            </button>
            <button
              onClick={() => {
                setSelectedZoneId('digby_gut_annapolis_basin_ns');
                setView({ centerLon: -64.8, centerLat: 45.1, zoom: 16 });
              }}
              className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-400/35 border border-emerald-300 text-emerald-100 text-[10.5px] font-mono font-bold cursor-pointer flex items-center gap-1"
              title="Focus Nova Scotia, Fundy Rift, Chignecto Coal Basin & PEI Permian Redbeds"
            >
              <Layers className="w-3.5 h-3.5 text-emerald-300" />
              <span>Appalachia · NS</span>
            </button>
            <button
              onClick={() => {
                const au = getPuzzleZoneById('australia_winton_qld');
                if (au) focusZone(au, 4.5);
              }}
              className="px-2.5 py-1 rounded-lg bg-[#091826]/92 hover:bg-amber-950/80 border border-amber-400/45 text-amber-200 text-[10.5px] font-mono font-bold cursor-pointer"
            >
              Australia
            </button>
            <button
              onClick={() => {
                setSelectedZoneId(currentZone.id);
                setView({ centerLon: playerGps.lon, centerLat: playerGps.lat, zoom: Math.max(view.zoom, 6) });
              }}
              className="px-2 py-1 rounded-lg bg-[#091826]/92 hover:bg-white/10 border border-yellow-400/45 text-yellow-200 text-[10.5px] font-mono font-bold cursor-pointer flex items-center gap-1"
              title="Center on Explorer Live GPS"
            >
              <Crosshair className="w-3.5 h-3.5" />
              <span>My GPS</span>
            </button>
            <button
              onClick={() => setShowModernOutline((v) => !v)}
              className={`px-2 py-1 rounded-lg border text-[10px] font-mono font-bold cursor-pointer flex items-center gap-1 transition-colors ${
                showModernOutline
                  ? 'bg-amber-500/25 border-amber-300 text-amber-200'
                  : 'bg-[#091826]/92 hover:bg-white/10 border-white/20 text-stone-300'
              }`}
              title="Toggle Modern Coastline Reference Outline over Cretaceous Paleogeography"
            >
              {showModernOutline ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>Modern Outline</span>
            </button>
          </div>

          <div className="flex items-center gap-1 pointer-events-auto">
            <button
              onClick={() => setView((v) => ({ ...v, zoom: Math.min(36, v.zoom * 1.45) }))}
              className="p-1.5 rounded-lg bg-[#091826]/92 hover:bg-white/10 border border-white/15 text-cyan-100 cursor-pointer"
              title="Zoom In"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              onClick={() => setView((v) => ({ ...v, zoom: Math.max(1.0, v.zoom / 1.45) }))}
              className="p-1.5 rounded-lg bg-[#091826]/92 hover:bg-white/10 border border-white/15 text-cyan-100 cursor-pointer"
              title="Zoom Out"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Floating Multi-Era Strata Horizon Switcher (synced live with HUD & 3D World!) */}
        <div
          data-atlas-control="true"
          className="absolute top-13 left-3 z-20 flex items-center gap-1 bg-[#07131e]/92 border border-teal-400/40 rounded-lg px-2 py-1 shadow-xl"
        >
          <span className="text-[9px] font-mono uppercase tracking-wider text-teal-300 mr-0.5 hidden sm:inline">
            Site Strata:
          </span>
          {SITE_STRATA_HORIZON_ORDER.map((hId) => {
            const meta = SITE_STRATA_HORIZON_META[hId];
            const isAct = activeHorizon === hId;
            return (
              <button
                key={hId}
                onClick={() => setActiveSiteStrataHorizon(hId)}
                className={`px-2 py-0.5 rounded text-[9.5px] font-mono font-bold cursor-pointer transition-colors ${
                  isAct
                    ? 'text-black shadow-sm'
                    : 'bg-white/5 text-stone-300 hover:bg-white/15'
                }`}
                style={isAct ? { backgroundColor: meta.accentHex } : undefined}
                title={`${meta.pillLabel} · ${meta.subtitle}`}
              >
                {meta.shortLabel}
              </button>
            );
          })}
        </div>

        {/* Bottom-Right 13-Tile SK–MB Interlocking Chain Quick Selector */}
        <div
          data-atlas-control="true"
          className="absolute bottom-3 right-3 left-[250px] z-20 hidden xl:flex flex-wrap items-center justify-end gap-1 bg-[#07131e]/92 border border-cyan-400/35 rounded-xl px-2.5 py-1.5 shadow-xl"
        >
          <span className="text-[9px] font-mono uppercase tracking-wider text-cyan-300 mr-1">
            SK–MB 13-Tile Chain:
          </span>
          {MANITOBA_CORRIDOR_ZONE_IDS.map((zId) => {
            const z = getPuzzleZoneById(zId);
            if (!z) return null;
            const active = selectedZone.id === z.id;
            return (
              <button
                key={z.id}
                onClick={() => focusZone(z, 18)}
                className={`px-1.5 py-0.5 rounded text-[9px] font-mono cursor-pointer transition-colors ${
                  active
                    ? 'bg-cyan-400 text-black font-bold'
                    : 'bg-white/5 text-cyan-100 hover:bg-cyan-400/20'
                }`}
              >
                {z.shortName.replace(' (MB)', '').replace(' (SK)', '')}
              </button>
            );
          })}
        </div>
      </div>

      {/* Right Puzzle Zone Validation, Multi-Era Strata & Warp Inspector */}
      <div className="w-full md:w-84 lg:w-96 max-h-[45%] md:max-h-none bg-[#0d141d] flex flex-col min-h-0 overflow-y-auto paleo-scrollbar p-4 gap-3 text-stone-200">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div
              className="text-[10px] font-mono font-bold uppercase tracking-wider"
              style={{ color: selectedZone.accentHex }}
            >
              {selectedZone.continentGroup} · {activeHorizonSpec.ageLabel}
            </div>
            <h3 className="text-base font-bold font-['Chakra_Petch'] text-white leading-snug mt-0.5">
              {selectedZone.name}
            </h3>
            <div className="text-[11px] font-mono text-cyan-300 mt-0.5 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 shrink-0" />
              <span>{GeoProjection.formatCoordinates(selectedZone.lat, selectedZone.lon)}</span>
            </div>
          </div>
          <div className="flex flex-col items-end gap-1 shrink-0">
            <span className="px-2 py-0.5 rounded bg-cyan-950/90 border border-cyan-400/45 text-[10px] font-mono font-bold text-cyan-200">
              1:1 GPS
            </span>
            {(() => {
              const terr = getCountryTerritoryAtGps(selectedZone.lat, selectedZone.lon, selectedZone.id);
              return terr ? (
                <span className="px-1.5 py-0.5 rounded bg-emerald-950/80 border border-emerald-400/40 text-[9px] font-mono font-bold text-emerald-300">
                  {terr.code} · {terr.name}
                </span>
              ) : null;
            })()}
          </div>
        </div>

        {/* Multi-Era Site Strata Switcher Card (Before Dinos · Age of Dinos · After Dinos) */}
        {hasMultiHorizons && (
          <div className="p-2.5 rounded-lg bg-[#0d1a26] border border-teal-400/40 flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-teal-300 flex items-center gap-1">
                <Layers className="w-3.5 h-3.5" />
                <span>Site-Authentic Multi-Era Strata</span>
              </span>
              <span className="text-[9.5px] font-mono text-stone-400">
                {activeHorizonSpec.ageLabel}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1">
              {SITE_STRATA_HORIZON_ORDER.map((hId) => {
                const meta = SITE_STRATA_HORIZON_META[hId];
                const isAct = activeHorizon === hId;
                return (
                  <button
                    key={hId}
                    onClick={() => setActiveSiteStrataHorizon(hId)}
                    className={`py-1 px-1.5 rounded text-[9.5px] font-mono font-bold cursor-pointer transition-all text-center ${
                      isAct
                        ? 'text-black shadow'
                        : 'bg-white/5 text-stone-300 hover:bg-white/12 border border-white/10'
                    }`}
                    style={isAct ? { backgroundColor: meta.accentHex } : undefined}
                  >
                    {meta.shortLabel}
                  </button>
                );
              })}
            </div>
            <div className="text-[10.5px] font-semibold text-white">
              {activeHorizonSpec.eraLabel}
            </div>
            <div className="text-[10px] text-stone-300 leading-snug">
              {activeHorizonSpec.formation}
            </div>
          </div>
        )}

        {/* True Great-Circle Distance & Bearing Card */}
        <div className="grid grid-cols-2 gap-2">
          <div className="bg-black/40 border border-white/10 rounded-lg px-2.5 py-2">
            <div className="text-[9.5px] font-mono uppercase text-stone-400">True 1:1 Distance</div>
            <div className="text-sm font-mono font-bold text-amber-300 tabular-nums">
              {formatTrueDistanceKm(distanceKm)}
            </div>
          </div>
          <div className="bg-black/40 border border-white/10 rounded-lg px-2.5 py-2">
            <div className="text-[9.5px] font-mono uppercase text-stone-400">True Bearing</div>
            <div className="text-sm font-mono font-bold text-sky-300 tabular-nums flex items-center gap-1">
              <Compass className="w-3.5 h-3.5" />
              <span>{bearingDeg}°</span>
            </div>
          </div>
        </div>

        <p className="text-xs text-stone-300 leading-relaxed">
          {hasMultiHorizons ? `${activeHorizonSpec.floraSummary}. ${selectedZone.summary}` : selectedZone.summary}
        </p>

        {/* Seamless <=12km Deduplication Alias Confirmation (Zero Duplicate Pins!) */}
        {selectedZone.mergedAliases && selectedZone.mergedAliases.length > 0 && (
          <div className="p-2.5 rounded-lg bg-emerald-950/60 border border-emerald-400/45 text-[10.5px] font-mono text-emerald-200">
            <div className="font-bold flex items-center gap-1 text-emerald-300">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>UNIFIED PUZZLE ZONE (≤12 KM DEDUP GUARD)</span>
            </div>
            {selectedZone.mergedAliases.map((a, idx) => (
              <div key={idx} className="mt-0.5 text-emerald-100/90">
                Merged {GeoProjection.formatCoordinates(a.lat, a.lon)} ({a.label}) into this single pin.
              </div>
            ))}
          </div>
        )}

        {/* Strict Habitat-Pure Flora Validation Contract */}
        <div className="p-2.5 rounded-lg bg-[#111c28] border border-cyan-500/30 flex flex-col gap-1.5">
          <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
            <Trees className="w-3.5 h-3.5" />
            <span>Habitat-Pure Flora Contract</span>
          </div>
          <div className="text-[11px] font-semibold text-white">{activeHorizonSpec.habitatLabel}</div>
          <div className="flex flex-wrap gap-1 mt-0.5">
            {allowedFlora.length === 0 ? (
              <span className="px-1.5 py-0.5 rounded bg-teal-950/80 border border-teal-400/45 text-[10px] font-mono text-teal-200">
                0 Land Plants (Marine Reef / Pre-Land-Plant Contract)
              </span>
            ) : (
              allowedFlora.slice(0, 8).map((fk) => (
                <span
                  key={fk}
                  className="px-1.5 py-0.5 rounded bg-emerald-950/70 border border-emerald-500/35 text-[9.5px] font-mono text-emerald-200"
                >
                  {FLORA_DISPLAY_LABELS[fk] ?? fk}
                </span>
              ))
            )}
          </div>
          {activeHorizonSpec.habitat === 'canadian_shield_cool_coast' && (
            <div className="text-[9.5px] font-mono text-rose-300/90 mt-0.5">
              Blocked: Cacti, yucca, date palms, tropical jungle palms, swamp cypress &amp; modern grass
            </div>
          )}
        </div>

        {/* Mineral Outcrops */}
        {selectedZone.mineralOutcrops.length > 0 && (
          <div className="p-2.5 rounded-lg bg-[#121923] border border-amber-400/25">
            <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5 mb-1">
              <Mountain className="w-3.5 h-3.5" />
              <span>Geological &amp; Mineral Outcrops</span>
            </div>
            <div className="flex flex-wrap gap-1">
              {selectedZone.mineralOutcrops.map((m) => (
                <span
                  key={m}
                  className="px-1.5 py-0.5 rounded bg-amber-950/70 border border-amber-500/35 text-[10px] font-mono text-amber-200"
                >
                  {m}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Strictly Horizon-Isolated Fauna List (Zero Cross-Era Mixing!) */}
        {speciesList.length > 0 && (
          <div className="p-2.5 rounded-lg bg-[#101924] border border-sky-400/25">
            <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-sky-300 mb-1">
              Horizon-Isolated Site Fauna ({speciesList.length})
            </div>
            <div className="flex flex-wrap gap-1">
              {speciesList.map((sp) => (
                <span
                  key={sp.id}
                  className="px-1.5 py-0.5 rounded bg-sky-950/80 border border-sky-400/35 text-[10px] font-mono text-sky-100"
                >
                  {sp.name}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Interlocking Connected Puzzle Neighbors */}
        {selectedZone.connectedZoneIds.length > 0 && (
          <div>
            <div className="text-[10px] font-mono uppercase tracking-wider text-stone-400 mb-1">
              Interlocking Puzzle Neighbors
            </div>
            <div className="flex flex-wrap gap-1.5">
              {selectedZone.connectedZoneIds.map((nid) => {
                const nb = getPuzzleZoneById(nid);
                if (!nb) return null;
                const dKm = computeTrueGpsDistanceKm(selectedZone.lat, selectedZone.lon, nb.lat, nb.lon);
                return (
                  <button
                    key={nb.id}
                    onClick={() => focusZone(nb, nb.corridorId === 'manitoba_shield_seaway' ? 16 : 6)}
                    className="px-2 py-1 rounded-lg bg-white/5 hover:bg-cyan-400/20 border border-white/15 hover:border-cyan-400/50 text-[10px] font-mono text-cyan-100 cursor-pointer transition-colors"
                  >
                    {nb.shortName} · {formatTrueDistanceKm(dKm)}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="mt-auto pt-2 flex flex-col gap-2">
          <button
            onClick={handleWarpToSelected}
            className="w-full py-2.5 px-3 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-black font-['Chakra_Petch'] font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-lg shadow-cyan-500/20"
          >
            {selectedZone.regionId === activeRegion ? (
              <>
                <Plane className="w-4 h-4" />
                <span>Bush Plane Fast-Travel Here</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Charter / Chrono-Warp to Era Zone</span>
              </>
            )}
          </button>

          <button
            onClick={onSwitchToLocalTopo}
            className="w-full py-2 px-3 rounded-xl bg-white/5 hover:bg-white/12 border border-white/15 text-stone-200 font-mono text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <Navigation className="w-3.5 h-3.5 text-amber-300" />
            <span>Switch to Local 1:1 Terrain Topo</span>
          </button>
        </div>
      </div>
    </div>
  );
};
