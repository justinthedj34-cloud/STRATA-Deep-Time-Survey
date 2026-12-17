import { EraCategoryId, ExpeditionRegionId } from '../types/paleo';
import promotedSiteRostersJson from './promotedSiteRosters.json';

export const PROMOTED_SITE_ROSTERS = promotedSiteRostersJson.verifiedSites;
export type CompletenessTier = 'bronze' | 'silver' | 'gold';

export const TIER_MIN_TAXA: Record<CompletenessTier, number> = {
  bronze: 5,
  silver: 12,
  gold: 20,
};

export interface StratigraphicHorizonRecord {
  id?: string;
  unitName: string;
  ageRangeMa: string;
  environment: string;
  waterLevelOffset: number;
  speciesRoster: string[];
  coordinates?: {
    lat: number;
    lon: number;
  };
  exclusionNotes?: string;
}

export interface SitePaleoclimateRecord {
  summary: string;
  meanTempC: number;
  precipitationMode: string;
}

export interface SiteRecord {
  id: ExpeditionRegionId;
  name: string;
  region: string;
  eraCategory: EraCategoryId;
  coordinates: {
    lat: number;
    lon: number;
  };
  demSource: string;
  completenessTier: CompletenessTier;
  paleoclimate: SitePaleoclimateRecord;
  stratigraphicHorizons: StratigraphicHorizonRecord[];
}

export const SITE_RECORDS: Record<ExpeditionRegionId, SiteRecord> = {
  // ===========================================================================
  // CENOZOIC SITES (Modern -> Late Eocene)
  // ===========================================================================
  costa_rica_sanctuary: {
    id: 'costa_rica_sanctuary',
    name: 'Costa Rica Pacific Island',
    region: 'Nicoya Peninsula · Guanacaste, Costa Rica',
    eraCategory: 'CENOZOIC',
    coordinates: { lat: 9.803, lon: -88.612 },
    demSource: 'Mapterhorn Global Terrarium WebP z13 (Copernicus WorldDEM-30)',
    completenessTier: 'bronze',
    paleoclimate: {
      summary: 'Humid tropical Pacific rainforest coves with seasonal wet trade winds.',
      meanTempC: 27.5,
      precipitationMode: 'Tropical Monsoon & Coastal Squalls',
    },
    stratigraphicHorizons: [
      {
        unitName: 'Nicoya Basalt & Holocene Volcanic Cove',
        ageRangeMa: '0.01–0.0 Ma (Modern)',
        environment: 'Volcanic emerald island bay, sea-turtle nesting beach, and coastal forest sanctuary',
        waterLevelOffset: 0,
        speciesRoster: [
          'green_sea_turtle',
          'scarlet_macaw',
          'bairds_tapir',
          'mantled_howler',
          'bull_shark',
        ],
        exclusionNotes: 'Zero wild prehistoric fauna spawns by default; populated strictly via Prehistoric Gate transfers.',
      },
    ],
  },

  pleistocene_ice_age: {
    id: 'pleistocene_ice_age',
    name: "Wally's Beach, Alberta",
    region: 'St. Mary River Reservoir · Southern Alberta, Canada',
    eraCategory: 'CENOZOIC',
    coordinates: { lat: 49.3208, lon: -113.2117 },
    demSource: 'Mapterhorn WebP z13 · NRCan CDEM / HRDEM (OGL – Canada)',
    completenessTier: 'bronze',
    paleoclimate: {
      summary: 'Sub-arctic glacial meltwater corridor bordering the Laurentide ice sheet.',
      meanTempC: -2.5,
      precipitationMode: 'Periglacial Snow Flurries & Katabatic Winds',
    },
    stratigraphicHorizons: [
      {
        unitName: "Wally's Beach Eolian Silt & Glacial Outwash",
        ageRangeMa: '0.013–0.011 Ma (13–11 ka)',
        environment: 'Braided turquoise meltwater flats, mammoth steppe loess, and spruce-kettle margins',
        waterLevelOffset: 2.0,
        speciesRoster: [
          'woolly_mammoth',
          'homotherium',
          'helmeted_muskox',
          'western_camel',
          'ice_age_horse',
          'short_faced_bear',
          'bison_antiquus',
        ],
      },
    ],
  },

  tesuque_savanna: {
    id: 'tesuque_savanna',
    name: 'Tesuque Miocene Savanna, NM',
    region: 'Española Basin · New Mexico, USA',
    eraCategory: 'CENOZOIC',
    coordinates: { lat: 35.87, lon: -106.03 },
    demSource: 'Mapterhorn WebP z13 (USGS 3DEP / Copernicus WorldDEM-30)',
    completenessTier: 'bronze',
    paleoclimate: {
      summary: 'Warm semi-arid rift-valley savanna with seasonal braided arroyos.',
      meanTempC: 21.0,
      precipitationMode: 'Semi-Arid Summer Cloudbursts',
    },
    stratigraphicHorizons: [
      {
        unitName: 'Pojoaque & Skull Ridge Members (Tesuque Fm)',
        ageRangeMa: '13.5–11.5 Ma',
        environment: 'Rift-basin alluvial fans, cottonwood washes, and C3/C4 open grassland',
        waterLevelOffset: 0,
        speciesRoster: [
          'aelurodon',
          'gomphotherium',
          'teleoceras',
          'merycodus',
          'dinohippus',
        ],
      },
    ],
  },

  pisco_coast: {
    id: 'pisco_coast',
    name: 'Pisco Coast, Peru',
    region: 'Sacaco & East Pisco Basin · Ica, Peru',
    eraCategory: 'CENOZOIC',
    coordinates: { lat: -14.7, lon: -75.5 },
    demSource: 'Mapterhorn WebP z13 (Copernicus WorldDEM-30)',
    completenessTier: 'bronze',
    paleoclimate: {
      summary: 'Nutrient-rich Humboldt upwelling coastline flanking arid coastal deserts.',
      meanTempC: 19.5,
      precipitationMode: 'Arid Coastal Marine Fog (Garúa)',
    },
    stratigraphicHorizons: [
      {
        unitName: 'Pisco Formation Diatomaceous Siltstone',
        ageRangeMa: '9.0–7.0 Ma',
        environment: 'Shallow pelagic bay, diatomite reefs, and sheltered rocky embayments',
        waterLevelOffset: 22.0,
        speciesRoster: [
          'acrophyseter',
          'livyatan',
          'thalassocnus',
          'pelagornis',
          'otodus_megalodon',
        ],
      },
    ],
  },

  pebas_basin: {
    id: 'pebas_basin',
    name: 'Pebas Mega-Marsh, Amazonia',
    region: 'Loreto / Pebas System · Western Amazonia, Peru',
    eraCategory: 'CENOZOIC',
    coordinates: { lat: -3.7437, lon: -73.2516 },
    demSource: 'Mapterhorn WebP z13 (Copernicus WorldDEM-30)',
    completenessTier: 'bronze',
    paleoclimate: {
      summary: 'Humid equatorial mega-wetland interconnected with brackish Caribbean incursions.',
      meanTempC: 28.5,
      precipitationMode: 'Equatorial Hyper-Humid Convective Rain',
    },
    stratigraphicHorizons: [
      {
        unitName: 'Pebas Formation Blue-Grey Clay & Lignite',
        ageRangeMa: '13.0–10.0 Ma',
        environment: 'Vast flooded lacustrine marsh, blackwater channels, and flooded palm swamps',
        waterLevelOffset: 10.0,
        speciesRoster: [
          'mourasuchus',
          'purussaurus',
          'stupendemys',
          'phoberomys',
          'astrapotere',
        ],
      },
    ],
  },

  siwalik_foothills: {
    id: 'siwalik_foothills',
    name: 'Siwalik Foothills, South Asia',
    region: 'Sub-Himalayan Foreland · Himachal Pradesh, India',
    eraCategory: 'CENOZOIC',
    coordinates: { lat: 30.4, lon: 77.6 },
    demSource: 'Mapterhorn WebP z13 (Copernicus WorldDEM-30)',
    completenessTier: 'bronze',
    paleoclimate: {
      summary: 'Warm monsoonal Himalayan foreland rivers and open woodland terraces.',
      meanTempC: 25.0,
      precipitationMode: 'Strong South Asian Monsoon',
    },
    stratigraphicHorizons: [
      {
        unitName: 'Middle Siwalik Dhok Pathan & Nagri Sandstone',
        ageRangeMa: '10.5–7.5 Ma',
        environment: 'Braided Himalayan foreland river plains and riparian woodland',
        waterLevelOffset: 0,
        speciesRoster: [
          'rhamphosuchus',
          'sivatherium',
          'stegodon',
          'bramatherium',
          'indarctos',
        ],
      },
    ],
  },

  fayum_coast: {
    id: 'fayum_coast',
    name: 'Fayum Mangrove Coast, Egypt (Tethys Seaway)',
    region: 'Birket Qarun & Wadi El Hitan · Western Desert, Egypt',
    eraCategory: 'CENOZOIC',
    coordinates: { lat: 29.45, lon: 30.65 },
    demSource: 'Mapterhorn WebP z13 (Copernicus WorldDEM-30)',
    completenessTier: 'bronze',
    paleoclimate: {
      summary: 'Greenhouse Late Eocene southern Tethys Seaway coast with lush mangrove estuaries.',
      meanTempC: 29.0,
      precipitationMode: 'Warm Tropical Coastal Monsoon',
    },
    stratigraphicHorizons: [
      {
        unitName: 'Birket Qarun & Qasr el Sagha Formations (Tethys Seaway)',
        ageRangeMa: '37.5–35.5 Ma',
        environment: 'Southern Tethys mangrove barrier lagoons, sea-grass shoals, and estuarine delta',
        waterLevelOffset: 12.0,
        speciesRoster: [
          'aegyptonycteris',
          'basilosaurus',
          'moeritherium',
          'arsinoitherium',
          'barytherium',
        ],
      },
    ],
  },

  // ===========================================================================
  // CRETACEOUS SITES
  // ===========================================================================
  lost_basin: {
    id: 'lost_basin',
    name: 'Alberta Cretaceous Corridor (6 Formations)',
    region: 'Milk River · Dinosaur Provincial Park · Drumheller, Alberta',
    eraCategory: 'CRETACEOUS',
    coordinates: { lat: 51.4644, lon: -112.7189 },
    demSource: 'Mapterhorn WebP z13 · NRCan CDEM / HRDEM (OGL – Canada)',
    completenessTier: 'gold',
    paleoclimate: {
      summary: 'Warm temperate-subtropical Western Interior Seaway foreland shifting from semi-arid Santonian coulees to Maastrichtian coal estuaries and K–Pg ash beds.',
      meanTempC: 22.0,
      precipitationMode: 'Seasonal Temperate Monsoon & Coastal Fog',
    },
    stratigraphicHorizons: [
      {
        id: 'milk_river',
        unitName: 'Milk River Formation (Deadhorse Coulee)',
        ageRangeMa: '84.1–83.6 Ma',
        environment: 'Golden cross-bedded sandstone hoodoo badlands & semi-arid braided coulees',
        waterLevelOffset: 0,
        coordinates: { lat: 49.085, lon: -111.615 },
        speciesRoster: [
          'acrotholus',
          'gryphoceratops',
          'saurornitholestes',
          'multituberculate',
          'albanerpetontid',
        ],
      },
      {
        id: 'oldman',
        unitName: 'Oldman Formation',
        ageRangeMa: '77.1–76.8 Ma',
        environment: 'Ochre braided river gravel bars & warm cypress-amber floodplains',
        waterLevelOffset: 0,
        coordinates: { lat: 49.685, lon: -110.892 },
        speciesRoster: [
          'albertaceratops',
          'daspletosaurus',
          'plesiolophus',
          'saurornitholestes',
          'champsosaurus',
        ],
      },
      {
        id: 'dinosaur_park',
        unitName: 'Dinosaur Park Formation',
        ageRangeMa: '76.5–74.4 Ma',
        environment: 'Lush alluvial oxbow floodplains, Equisetum marshes, and coastal river meanders',
        waterLevelOffset: 0,
        coordinates: { lat: 50.7524, lon: -111.518 },
        speciesRoster: [
          'chasmosaurus',
          'centrosaurus',
          'corythosaurus',
          'parasaurolophus',
          'daspletosaurus',
          'gorgosaurus',
          'euoplocephalus',
          'styracosaurus',
          'saurornitholestes',
          'struthiomimus',
        ],
        exclusionNotes: 'Strictly excludes Triceratops and Tyrannosaurus rex (younger Maastrichtian strata).',
      },
      {
        id: 'bearpaw',
        unitName: 'Bearpaw Formation (Marine Transgression)',
        ageRangeMa: '74.4–73.1 Ma onset',
        environment: 'Western Interior Seaway transgression flooding alluvial plains under dark bentonite shale',
        waterLevelOffset: 14.0,
        coordinates: { lat: 50.612, lon: -111.124 },
        speciesRoster: [
          'mosasaurus',
          'prosaurolophus',
          'lambeosaurus',
          'plesiosaurus',
          'prognathodon',
          'hesperornis',
          'ichthyornis',
        ],
      },
      {
        id: 'horseshoe_canyon',
        unitName: 'Horseshoe Canyon Formation (Drumheller)',
        ageRangeMa: '73.1–68.0 Ma',
        environment: 'Drumheller coal-seam estuaries, pale mudstone badlands, and misty bayous',
        waterLevelOffset: 0,
        coordinates: { lat: 51.4644, lon: -112.7189 },
        speciesRoster: [
          'saurolophus',
          'anchiceratops',
          'eotriceratops',
          'albertosaurus',
          'atrociraptor',
          'edmontosaurus',
          'ornithomimus',
          'pachyrhinosaurus',
        ],
      },
      {
        id: 'scollard_kpg',
        unitName: 'Battle & Scollard Formations (K–Pg Boundary)',
        ageRangeMa: '67.0–66.0 Ma',
        environment: 'Late Maastrichtian upland floodplains capped by volcanic ash, lignite coal, and iridium seam',
        waterLevelOffset: 0,
        coordinates: { lat: 51.918, lon: -113.065 },
        speciesRoster: [
          'tyrannosaurus',
          'triceratops',
          'ankylosaurus',
          'edmontosaurus',
          'champsosaurus',
          'multituberculate',
        ],
      },
    ],
  },

  tremp_basin: {
    id: 'tremp_basin',
    name: PROMOTED_SITE_ROSTERS.tremp_basin.displayName,
    region: 'South-Central Pyrenees · Lleida, Catalonia, Spain',
    eraCategory: 'CRETACEOUS',
    coordinates: { lat: 42.164, lon: 1.018 },
    demSource: 'Mapterhorn WebP z13 (Copernicus WorldDEM-30)',
    completenessTier: 'silver',
    paleoclimate: {
      summary: 'Warm subtropical Ibero-Armorican island estuary with seasonal dry/wet cycles.',
      meanTempC: 25.5,
      precipitationMode: 'Subtropical Island Estuary Monsoon',
    },
    stratigraphicHorizons: [
      {
        unitName: PROMOTED_SITE_ROSTERS.tremp_basin.unitName,
        ageRangeMa: PROMOTED_SITE_ROSTERS.tremp_basin.ageRangeMa,
        environment: PROMOTED_SITE_ROSTERS.tremp_basin.environment,
        waterLevelOffset: PROMOTED_SITE_ROSTERS.tremp_basin.waterLevelOffset,
        speciesRoster: [...PROMOTED_SITE_ROSTERS.tremp_basin.speciesRoster],
        exclusionNotes: PROMOTED_SITE_ROSTERS.tremp_basin.exclusionNotes,
      },
    ],
  },

  aguja_bayou: {
    id: 'aguja_bayou',
    name: PROMOTED_SITE_ROSTERS.aguja_bayou.displayName,
    region: 'Big Bend / Terlingua · West Texas, USA',
    eraCategory: 'CRETACEOUS',
    coordinates: { lat: 29.32, lon: -103.52 },
    demSource: 'Mapterhorn WebP z13 (USGS 3DEP / Copernicus WorldDEM-30)',
    completenessTier: 'silver',
    paleoclimate: {
      summary: 'Humid subtropical Gulf-margin coastal marsh & brackish estuarine delta.',
      meanTempC: 27.0,
      precipitationMode: 'Warm Coastal Monsoon',
    },
    stratigraphicHorizons: [
      {
        unitName: PROMOTED_SITE_ROSTERS.aguja_bayou.unitName,
        ageRangeMa: PROMOTED_SITE_ROSTERS.aguja_bayou.ageRangeMa,
        environment: PROMOTED_SITE_ROSTERS.aguja_bayou.environment,
        waterLevelOffset: PROMOTED_SITE_ROSTERS.aguja_bayou.waterLevelOffset,
        speciesRoster: [...PROMOTED_SITE_ROSTERS.aguja_bayou.speciesRoster],
        exclusionNotes: PROMOTED_SITE_ROSTERS.aguja_bayou.exclusionNotes,
      },
    ],
  },

  kem_kem: {
    id: 'kem_kem',
    name: PROMOTED_SITE_ROSTERS.kem_kem.displayName,
    region: 'Tafilalt / Gara Sbaa · Errachidia Province, Morocco',
    eraCategory: 'CRETACEOUS',
    coordinates: { lat: 30.9044, lon: -4.0167 },
    demSource: 'Mapterhorn WebP z13 (Copernicus WorldDEM-30)',
    completenessTier: 'silver',
    paleoclimate: {
      summary: 'Hot North African river-delta maze flowing into the Cenomanian Tethys margin.',
      meanTempC: 32.0,
      precipitationMode: 'Hot Arid-Monsoonal River Basin',
    },
    stratigraphicHorizons: [
      {
        unitName: PROMOTED_SITE_ROSTERS.kem_kem.unitName,
        ageRangeMa: PROMOTED_SITE_ROSTERS.kem_kem.ageRangeMa,
        environment: PROMOTED_SITE_ROSTERS.kem_kem.environment,
        waterLevelOffset: PROMOTED_SITE_ROSTERS.kem_kem.waterLevelOffset,
        speciesRoster: [...PROMOTED_SITE_ROSTERS.kem_kem.speciesRoster],
        exclusionNotes: PROMOTED_SITE_ROSTERS.kem_kem.exclusionNotes,
      },
    ],
  },

  clearwater_coast: {
    id: 'clearwater_coast',
    name: 'Clearwater Boreal Coast, Alberta',
    region: 'Athabasca Oil Sands · Northern Alberta, Canada',
    eraCategory: 'CRETACEOUS',
    coordinates: { lat: 57.0, lon: -111.5 },
    demSource: 'Mapterhorn WebP z13 · NRCan CDEM (OGL – Canada)',
    completenessTier: 'bronze',
    paleoclimate: {
      summary: 'Cool-temperate Boreal Sea shoreline bordered by coastal conifer deltas.',
      meanTempC: 14.5,
      precipitationMode: 'Cool Coastal Boreal Showers',
    },
    stratigraphicHorizons: [
      {
        unitName: 'Clearwater Formation Glauconitic Marine Shale',
        ageRangeMa: '112.0–109.0 Ma',
        environment: 'Boreal Seaway delta mouth, tar-sand shorelines, and offshore glauconitic shelf',
        waterLevelOffset: 11.0,
        speciesRoster: [
          'borealopelta',
          'nichollsia',
          'ruopodosaurus',
          'wabascanthus',
          'clearwater_ammonite',
        ],
      },
    ],
  },

  flat_rocks_victoria: {
    id: 'flat_rocks_victoria',
    name: 'Flat Rocks Polar Forest, Victoria',
    region: 'Wonthaggi / Bunurong Coast · Victoria, Australia',
    eraCategory: 'CRETACEOUS',
    coordinates: { lat: -38.65, lon: 145.65 },
    demSource: 'Mapterhorn WebP z13 (Copernicus WorldDEM-30)',
    completenessTier: 'bronze',
    paleoclimate: {
      summary: 'Antarctic-Circle rift-valley river forest experiencing polar winters and Aurora Australis.',
      meanTempC: 6.5,
      precipitationMode: 'Polar Temperate Snow & Braided Floods',
    },
    stratigraphicHorizons: [
      {
        unitName: 'Wonthaggi Formation (Strzelecki Group)',
        ageRangeMa: '126.0–113.0 Ma',
        environment: 'High-latitude Australo-Antarctic rift valley, fern banks, and icy gravel rivers',
        waterLevelOffset: 6.0,
        speciesRoster: [
          'strzelecki_megaraptorid',
          'victorian_carcharodontosaur',
          'southern_raptor',
          'koolasuchus',
          'bishops_whitmorei',
          'leaellynasaura',
        ],
      },
    ],
  },

  eromanga_winton: {
    id: 'eromanga_winton',
    name: 'Cretaceous World · Expandable Continental Atlas',
    region: 'Australia + PNG Heartland · S. America · Antarctica · Eurasia/Africa · N. America · Offshore Islands',
    eraCategory: 'CRETACEOUS',
    coordinates: { lat: -20.73, lon: 143.14 },
    demSource: 'Deterministic Expandable Continental Relief',
    completenessTier: 'gold',
    paleoclimate: {
      summary: 'Expandable Cretaceous World Continental Atlas centered on Australia + PNG with spacious global continents across South America, Antarctica, Asia, Europe, North Africa, North America / Laramidia, and Offshore Islands.',
      meanTempC: 19.0,
      precipitationMode: 'Latitudinal Polar-to-Tropical Monsoon',
    },
    stratigraphicHorizons: [
      {
        id: 'albian_high_sea',
        unitName: 'Wallumbilla, Toolebuc, Wonthaggi & Broome Formations',
        ageRangeMa: '130.0–100.0 Ma',
        environment: 'Albian high-sea Eromanga archipelago, Victorian polar rift, and Broome sandstone tidal tracks',
        waterLevelOffset: 4.5,
        speciesRoster: [
          'broome_stegosaur',
          'tenuicruris',
          'haliskia',
          'umoonasaurus',
          'platypterygius',
          'kronosaurus',
          'eromanga_ammonite',
          'eromanga_belemnite',
          'leaellynasaura',
          'qantassaurus',
          'timimus',
          'koolasuchus',
          'strzelecki_megaraptorid',
          'victorian_carcharodontosaur',
          'southern_raptor',
          'bishops_whitmorei',
          'steropodon',
          'koonwarra_pollinators',
          'chimbuites_ammonite',
          'png_shelf_fish',
          'png_belemnite',
        ],
        exclusionNotes: 'Zero dinosaurs spawn in Tasmania polar rainforest corridor or submerged PNG marine shelf.',
      },
      {
        id: 'cenomanian_winton',
        unitName: 'Winton Formation & Chimbu/Kondaku PNG Shelf',
        ageRangeMa: '98.0–90.0 Ma',
        environment: 'Draining Winton billabongs, Lightning Ridge opal rivers, and pelagic PNG seaways',
        waterLevelOffset: 2.0,
        speciesRoster: [
          'diamantinasaurus',
          'fostoria',
          'weewarrasaurus',
          'lightning_claw',
          'minmi',
          'steropodon',
          'koonwarra_pollinators',
          'turonian_ammonite',
          'holaster_urchin',
          'lamellibranch_bivalve',
          'inoceramus_clam',
          'rudist_bivalve',
          'hoploparia_lobster',
          'coccolithophore_bloom',
          'radiolarian_bloom',
          'foraminifera_cluster',
        ],
      },
    ],
  },

  zealandia: {
    id: 'zealandia',
    name: 'Zealandia (New Zealand & New Caledonia)',
    region: 'Mangahouanga Stream · Hawke’s Bay, New Zealand',
    eraCategory: 'CRETACEOUS',
    coordinates: { lat: -42.6, lon: 173.5 },
    demSource: 'Mapterhorn WebP z13 (Copernicus WorldDEM-30)',
    completenessTier: 'bronze',
    paleoclimate: {
      summary: 'Temperate high-latitude Gondwanan archipelago bordered by cool pelagic trenches.',
      meanTempC: 11.5,
      precipitationMode: 'Maritime Cool-Temperate Rainfall',
    },
    stratigraphicHorizons: [
      {
        unitName: 'Tahora & Conway Formations (Mangahouanga Member)',
        ageRangeMa: '85.0–66.0 Ma',
        environment: 'Podocarp-beech coastal archipelago, river estuaries, and marine mosasaur shelves',
        waterLevelOffset: 8.2,
        speciesRoster: [
          'taniwhasaurus',
          'moanasaurus',
          'alexandronectes',
          'mangahouanga_pterosaur',
          'nz_ankylosaur',
          'mangahouanga_ornithopod',
          'eromanga_ammonite',
        ],
      },
    ],
  },

  solomon_islands: {
    id: 'solomon_islands',
    name: 'Solomon Islands Pelagic Sea',
    region: 'Ontong Java Plateau & Malaita Terrane, Solomon Islands',
    eraCategory: 'CRETACEOUS',
    coordinates: { lat: -8.8, lon: 160.2 },
    demSource: 'Mapterhorn WebP z13 (Copernicus WorldDEM-30)',
    completenessTier: 'silver',
    paleoclimate: {
      summary: 'Warm equatorial open-ocean Pacific volcanic plateau above smoking hydrothermal vents and deep abyssal oozes.',
      meanTempC: 27.0,
      precipitationMode: 'Equatorial Pelagic Trade Winds',
    },
    stratigraphicHorizons: [
      {
        unitName: 'Malaita Volcanic Group, Radiolarian Chert, Foraminiferal Ooze & OAE1a Black Shale',
        ageRangeMa: '122.0–90.0 Ma',
        environment: 'Submerged Ontong Java Plateau pillow basalt ridges, hydrothermal vents, white calcareous ooze, and pelagic water column',
        waterLevelOffset: 0,
        speciesRoster: [
          'radiolarian_bloom',
          'coccolithophore_bloom',
          'foraminifera_cluster',
          'diatom_silicoflagellate',
          'png_shelf_fish',
          'png_belemnite',
          'chimbuites_ammonite',
          'turonian_ammonite',
          'cretolamna',
          'platypterygius',
          'umoonasaurus',
          'alexandronectes',
        ],
        exclusionNotes: 'Strictly 100% open-ocean pelagic facies: zero dinosaurs, zero land plants, and zero coastal coral reefs.',
      },
    ],
  },

  patagonia_neuquen: {
    id: 'patagonia_neuquen',
    name: 'Patagonia · Neuquén Basin',
    region: 'El Chocón & Plaza Huincul · Neuquén, Argentina',
    eraCategory: 'CRETACEOUS',
    coordinates: { lat: -39.42, lon: -68.92 },
    demSource: 'Mapterhorn WebP z13 (Copernicus WorldDEM-30)',
    completenessTier: 'bronze',
    paleoclimate: {
      summary: 'Warm seasonal Gondwanan floodplain crossed by wide braided Patagonian rivers.',
      meanTempC: 24.5,
      precipitationMode: 'Warm Semi-Arid Fluvial Seasonality',
    },
    stratigraphicHorizons: [
      {
        unitName: 'Candeleros & Huincul Formations (Río Limay Subgroup)',
        ageRangeMa: '100.0–85.0 Ma',
        environment: 'Red-bed alluvial terraces, braided rivers, and semi-arid conifer savannas',
        waterLevelOffset: 0,
        speciesRoster: [
          'argentinosaurus',
          'giganotosaurus',
          'mapusaurus',
          'buitreraptor',
          'araripesuchus',
        ],
      },
    ],
  },

  anacleto_patagonia: {
    id: 'anacleto_patagonia',
    name: 'Anacleto Patagonia · Argentina',
    region: 'Río Negro & Neuquén Basin, Argentina',
    eraCategory: 'CRETACEOUS',
    coordinates: { lat: -38.82, lon: -68.08 },
    demSource: 'Mapterhorn WebP z13 (Copernicus WorldDEM-30)',
    completenessTier: 'bronze',
    paleoclimate: {
      summary: 'Semi-arid Gondwanan floodplains and braided sandbar rivers fringed with Araucaria conifers and ferns.',
      meanTempC: 24.5,
      precipitationMode: 'Warm Semi-Arid Braided Floodplain',
    },
    stratigraphicHorizons: [
      {
        unitName: 'Anacleto Formation (Río Colorado Subgroup)',
        ageRangeMa: '83.0–80.0 Ma',
        environment: 'Red-bed alluvial floodplains, braided sandbar channels, and conifer ridges',
        waterLevelOffset: 0,
        speciesRoster: ['abelisaurus'],
        exclusionNotes: 'Strictly South American Campanian Cretaceous fauna — zero Australian or Laurasian species.',
      },
    ],
  },

  laramidia_cedar_mountain: {
    id: 'laramidia_cedar_mountain',
    name: 'Laramidia & Cedar Mountain · Utah / Coahuila',
    region: 'Eastern Utah (USA) & Coahuila (Mexico) · Western Interior Seaway Margin',
    eraCategory: 'CRETACEOUS',
    coordinates: { lat: 38.75, lon: -109.55 },
    demSource: 'Mapterhorn WebP z13 (Copernicus WorldDEM-30)',
    completenessTier: 'bronze',
    paleoclimate: {
      summary: 'Western Interior Seaway margin shifting from Albian conifer uplands (UT) to Santonian coastal delta marshes (Coahuila).',
      meanTempC: 25.5,
      precipitationMode: 'Subtropical Coastal Delta & Conifer Upland',
    },
    stratigraphicHorizons: [
      {
        unitName: 'Cedar Mountain Formation · Utah',
        ageRangeMa: '~104.5 Ma',
        environment: 'Conifer-clad uplands and braided Western Interior margin floodplains',
        waterLevelOffset: 0,
        speciesRoster: ['abydosaurus'],
      },
      {
        unitName: 'Pen Formation · Coahuila, Mexico',
        ageRangeMa: '~84.0 Ma',
        environment: 'Coastal delta marshes, brackish backwaters, and cypress-araucaria ridges',
        waterLevelOffset: 0,
        speciesRoster: ['acantholipan'],
      },
    ],
  },

  folkestone_chalk_uk: {
    id: 'folkestone_chalk_uk',
    name: 'Folkestone Chalk · Kent, UK',
    region: 'Folkestone, Kent, United Kingdom',
    eraCategory: 'CRETACEOUS',
    coordinates: { lat: 51.0817, lon: 1.1803 },
    demSource: 'Mapterhorn WebP z13 (Copernicus WorldDEM-30)',
    completenessTier: 'bronze',
    paleoclimate: {
      summary: 'Temperate-warm coastal chalk cliffs and shallow glauconitic greensand margins along Cenomanian Britain.',
      meanTempC: 20.5,
      precipitationMode: 'Coastal Maritime Mist & Greensand Showers',
    },
    stratigraphicHorizons: [
      {
        unitName: 'Folkestone Greensand & Lower Chalk',
        ageRangeMa: '100.0–94.0 Ma',
        environment: 'Coastal chalk bluffs, greensand shoals, and conifer-fern cliff terraces',
        waterLevelOffset: 0,
        speciesRoster: ['acanthopholis'],
        exclusionNotes: 'Strictly UK Albian–Cenomanian coastal fauna — zero Australian or American species.',
      },
    ],
  },

  two_medicine_landslide_butte: {
    id: 'two_medicine_landslide_butte',
    name: 'Two Medicine · Landslide Butte, MT',
    region: 'Landslide Butte, Glacier County, Montana, USA',
    eraCategory: 'CRETACEOUS',
    coordinates: { lat: 48.9108, lon: -112.6420 },
    demSource: 'Mapterhorn WebP z13 (Copernicus WorldDEM-30)',
    completenessTier: 'bronze',
    paleoclimate: {
      summary: 'Seasonal Upper Campanian badlands and conifer riverbanks east of the emerging Cordillera.',
      meanTempC: 22.0,
      precipitationMode: 'Seasonal Semi-Arid Foothill Showers',
    },
    stratigraphicHorizons: [
      {
        unitName: 'Upper Two Medicine Formation (Landslide Butte)',
        ageRangeMa: '~74.6 Ma',
        environment: 'Badland sandstone benches, braided channels, and conifer riverbanks',
        waterLevelOffset: 0,
        speciesRoster: ['achelousaurus'],
        exclusionNotes: 'Strictly Upper Campanian Montana fauna.',
      },
    ],
  },

  two_medicine_bynum: {
    id: 'two_medicine_bynum',
    name: 'Two Medicine · Bynum / Choteau, MT',
    region: 'Bynum / Choteau, Teton County, Montana, USA',
    eraCategory: 'CRETACEOUS',
    coordinates: { lat: 47.9681, lon: -112.3164 },
    demSource: 'Mapterhorn WebP z13 (Copernicus WorldDEM-30)',
    completenessTier: 'bronze',
    paleoclimate: {
      summary: 'Humid Middle Campanian coastal floodplain bordering the Western Interior Seaway.',
      meanTempC: 23.0,
      precipitationMode: 'Coastal Floodplain Showers',
    },
    stratigraphicHorizons: [
      {
        unitName: 'Middle Two Medicine Formation (Bynum / Choteau)',
        ageRangeMa: '~79.3 Ma',
        environment: 'Coastal floodplain flats, marsh channels, and cypress-fern riverbanks',
        waterLevelOffset: 0,
        speciesRoster: ['acristavus'],
        exclusionNotes: 'Strictly Middle Campanian Montana fauna.',
      },
    ],
  },

  hell_creek_garfield: {
    id: 'hell_creek_garfield',
    name: 'Hell Creek · Garfield County, MT',
    region: 'Garfield County (Jordan), Montana, USA',
    eraCategory: 'CRETACEOUS',
    coordinates: { lat: 47.3208, lon: -106.9100 },
    demSource: 'Mapterhorn WebP z13 (Copernicus WorldDEM-30)',
    completenessTier: 'bronze',
    paleoclimate: {
      summary: 'Warm humid Maastrichtian meandering river valley & dawn-redwood forest.',
      meanTempC: 24.0,
      precipitationMode: 'Subtropical Meandering River Mist',
    },
    stratigraphicHorizons: [
      {
        unitName: 'Hell Creek Formation (Garfield County)',
        ageRangeMa: '~67.0 Ma',
        environment: 'Meandering river channels, Metasequoia groves, and fern-flowered flats',
        waterLevelOffset: 0,
        speciesRoster: ['acheroraptor'],
        exclusionNotes: 'Strictly Latest Cretaceous Montana fauna.',
      },
    ],
  },

  antlers_atoka_ok: {
    id: 'antlers_atoka_ok',
    name: 'Antlers Formation · Atoka County, OK',
    region: 'Atoka County, Oklahoma, USA',
    eraCategory: 'CRETACEOUS',
    coordinates: { lat: 34.3842, lon: -96.1275 },
    demSource: 'Mapterhorn WebP z13 (Copernicus WorldDEM-30)',
    completenessTier: 'bronze',
    paleoclimate: {
      summary: 'Warm humid Gulf Coast bayous, cypress-conifer swamps, and deltaic backwaters.',
      meanTempC: 29.0,
      precipitationMode: 'Subtropical Gulf Bayou Rain',
    },
    stratigraphicHorizons: [
      {
        unitName: 'Antlers Formation (Atoka County)',
        ageRangeMa: '~112.0 Ma',
        environment: 'Cypress-conifer bayous, marsh deltas, and coastal sandbars',
        waterLevelOffset: 0,
        speciesRoster: ['acrocanthosaurus'],
        exclusionNotes: 'Strictly Early Cretaceous Gulf Coast fauna.',
      },
    ],
  },

  paso_cordova_argentina: {
    id: 'paso_cordova_argentina',
    name: 'Paso Córdova · Río Negro, Argentina',
    region: 'Paso Córdova, Río Negro, Argentina',
    eraCategory: 'CRETACEOUS',
    coordinates: { lat: -39.1119, lon: -67.6264 },
    demSource: 'Mapterhorn WebP z13 (Copernicus WorldDEM-30)',
    completenessTier: 'bronze',
    paleoclimate: {
      summary: 'Warm semi-arid Patagonian river flats framed by red Bajo de la Carpa sandstones.',
      meanTempC: 26.5,
      precipitationMode: 'Semi-Arid Patagonian River Flats',
    },
    stratigraphicHorizons: [
      {
        unitName: 'Bajo de la Carpa Formation (Paso Córdova)',
        ageRangeMa: '~85.0 Ma',
        environment: 'Red-bed river flats, braided channels, and open Araucaria scrub',
        waterLevelOffset: 0,
        speciesRoster: ['achillesaurus'],
        exclusionNotes: 'Strictly Santonian Patagonian fauna.',
      },
    ],
  },

  burkhant_dornogovi_mn: {
    id: 'burkhant_dornogovi_mn',
    name: 'Burkhant · Dornogovi, Mongolia',
    region: 'Burkhant, Dornogovi Province, Mongolia',
    eraCategory: 'CRETACEOUS',
    coordinates: { lat: 44.3400, lon: 109.8591 },
    demSource: 'Mapterhorn WebP z13 (Copernicus WorldDEM-30)',
    completenessTier: 'bronze',
    paleoclimate: {
      summary: 'Warm seasonal meandering river plain across eastern Mongolia during the Turonian.',
      meanTempC: 25.0,
      precipitationMode: 'Seasonal River Floodplain & Semi-Arid Plain',
    },
    stratigraphicHorizons: [
      {
        unitName: 'Bayan Shireh Formation (Burkhant)',
        ageRangeMa: '~92.0 Ma',
        environment: 'Meandering rivers, ginkgo riverbanks, and semi-arid plains',
        waterLevelOffset: 0,
        speciesRoster: ['achillobator'],
        exclusionNotes: 'Strictly Turonian Mongolian fauna.',
      },
    ],
  },

  abdrant_nuru_gobi: {
    id: 'abdrant_nuru_gobi',
    name: 'Abdrant Nuru · Gobi Desert, Mongolia',
    region: 'Abdrant Nuru, Gobi Desert, Mongolia',
    eraCategory: 'CRETACEOUS',
    coordinates: { lat: 44.5233, lon: 103.1550 },
    demSource: 'Mapterhorn WebP z13 (Copernicus WorldDEM-30)',
    completenessTier: 'bronze',
    paleoclimate: {
      summary: 'Warm semi-arid braided river floodplain bordered by red Gobi escarpments.',
      meanTempC: 25.5,
      precipitationMode: 'Semi-Arid Braided River Floodplain',
    },
    stratigraphicHorizons: [
      {
        unitName: 'Alagteeg Formation (Abdrant Nuru)',
        ageRangeMa: '~80.0 Ma',
        environment: 'Braided gravel floodplains, terracotta escarpments, and conifer islands',
        waterLevelOffset: 0,
        speciesRoster: ['abdarainurus'],
        exclusionNotes: 'Strictly Campanian Central Gobi fauna.',
      },
    ],
  },

  antarctica_james_ross: {
    id: 'antarctica_james_ross',
    name: 'Antarctica · James Ross Basin',
    region: 'James Ross & Vega Islands · Antarctic Peninsula',
    eraCategory: 'CRETACEOUS',
    coordinates: { lat: -64.05, lon: -57.65 },
    demSource: 'Mapterhorn WebP z13 (Copernicus WorldDEM-30)',
    completenessTier: 'bronze',
    paleoclimate: {
      summary: 'Cool temperate polar-island Nothofagus forests overlooking deep Cretaceous fjords.',
      meanTempC: 7.0,
      precipitationMode: 'Polar Maritime Sleet & Fog',
    },
    stratigraphicHorizons: [
      {
        unitName: 'Santa Marta, Snow Hill Island & López de Bertodano Fms',
        ageRangeMa: '125.0–66.0 Ma',
        environment: 'Polar volcanic island uplands, shelf sandstone bays, and cold ammonite fjords',
        waterLevelOffset: 22.0,
        speciesRoster: [
          'antarctopelta',
          'imperobator',
          'trinisaura',
          'vegavis',
          'kaikaifilu',
          'alexandronectes',
          'eromanga_ammonite',
        ],
      },
    ],
  },

  wa_gingin_miria: {
    id: 'wa_gingin_miria',
    name: 'WA Gingin Chalk & Miria Marl',
    region: 'Perth & Carnarvon Basins · Western Australia',
    eraCategory: 'CRETACEOUS',
    coordinates: { lat: -31.34, lon: 115.9 },
    demSource: 'Mapterhorn WebP z13 (Copernicus WorldDEM-30)',
    completenessTier: 'bronze',
    paleoclimate: {
      summary: 'Warm Indian Ocean carbonate chalk shelf & greensand marine transgression margin.',
      meanTempC: 21.5,
      precipitationMode: 'Warm Temperate Oceanic Breeze',
    },
    stratigraphicHorizons: [
      {
        unitName: 'Molecap Greensand, Gingin Chalk & Miria Marl',
        ageRangeMa: '85.0–66.0 Ma',
        environment: 'Coccolith chalk shelf, greensand tidal flats, and Indian Ocean pelagic margin',
        waterLevelOffset: 18.0,
        speciesRoster: [
          'inoceramus_clam',
          'coccolithophore_bloom',
          'miria_ammonite',
          'png_belemnite',
          'umoonasaurus',
          'platypterygius',
          'kronosaurus',
          'png_shelf_fish',
          'haliskia',
        ],
      },
    ],
  },

  tasman_rift_92ma: {
    id: 'tasman_rift_92ma',
    name: 'Tasman Rift · Lord Howe Margin',
    region: 'Lord Howe Rise / Tasman Sea Graben',
    eraCategory: 'CRETACEOUS',
    coordinates: { lat: -31.55, lon: 159.08 },
    demSource: 'Mapterhorn WebP z13 (Copernicus WorldDEM-30)',
    completenessTier: 'bronze',
    paleoclimate: {
      summary: 'Rifting volcanic horst archipelago flanked by opening South Pacific oceanic troughs.',
      meanTempC: 17.5,
      precipitationMode: 'Oceanic Rift Squalls',
    },
    stratigraphicHorizons: [
      {
        unitName: 'Lord Howe Rise Volcanics & Tasman Margin Shelf',
        ageRangeMa: '92.0–83.0 Ma',
        environment: 'Basaltic horst islands, rudist reefs, and deep pelagic spreading trenches',
        waterLevelOffset: 20.0,
        speciesRoster: [
          'taniwhasaurus',
          'alexandronectes',
          'platypterygius',
          'eromanga_ammonite',
          'png_belemnite',
          'rudist_bivalve',
          'png_shelf_fish',
          'mangahouanga_pterosaur',
        ],
      },
    ],
  },

  north_panthalassa_beringia: {
    id: 'north_panthalassa_beringia',
    name: 'North Panthalassa · Beringia Coast',
    region: 'Colville River / Prince Creek · North Slope, Alaska',
    eraCategory: 'CRETACEOUS',
    coordinates: { lat: 70.12, lon: -151.45 },
    demSource: 'Mapterhorn WebP z13 (USGS 3DEP / ArcticDEM)',
    completenessTier: 'bronze',
    paleoclimate: {
      summary: 'High-Arctic polar delta enduring four months of winter darkness and light snow.',
      meanTempC: 4.5,
      precipitationMode: 'Arctic Polar Snow & Summer Meltwater',
    },
    stratigraphicHorizons: [
      {
        unitName: 'Prince Creek & Nanushuk Formations',
        ageRangeMa: '115.0–70.0 Ma',
        environment: 'Arctic delta floodplains, deciduous polar Metasequoia groves, and Panthalassa bay',
        waterLevelOffset: 0,
        speciesRoster: [
          'pachyrhinosaurus_perotorum',
          'nanuqsaurus',
          'ugrunaaluk',
          'hesperornis',
          'png_shelf_fish',
          'eromanga_ammonite',
          'multituberculate',
        ],
      },
    ],
  },

  golmayo_basin: {
    id: 'golmayo_basin',
    name: 'Golmayo Basin, Spain',
    region: 'Cameros Basin · Soria, Castilla y León, Spain',
    eraCategory: 'CRETACEOUS',
    coordinates: { lat: 41.7666, lon: -2.479 },
    demSource: 'Mapterhorn WebP z13 (Copernicus WorldDEM-30)',
    completenessTier: 'bronze',
    paleoclimate: {
      summary: 'Warm Early Cretaceous freshwater lacustrine delta & conifer wetlands.',
      meanTempC: 23.0,
      precipitationMode: 'Warm Subtropical Wet/Dry Cycles',
    },
    stratigraphicHorizons: [
      {
        unitName: 'Golmayo Formation (Cameros Basin)',
        ageRangeMa: '132.0–125.0 Ma (Barremian)',
        environment: 'Freshwater carbonate lakes, fern marshes, and meandering fluvial sandbars',
        waterLevelOffset: 1.5,
        speciesRoster: [
          'magnamanus',
          'baryonyx',
          'iguanodon_galvensis',
          'tastavinsaurus',
          'polacanthus_golmayo',
        ],
      },
    ],
  },

  // ===========================================================================
  // JURASSIC SITES
  // ===========================================================================
  morrison_split_mountain: {
    id: 'morrison_split_mountain',
    name: 'Morrison Split Mountain, Utah',
    region: 'Dinosaur National Monument · Jensen, Utah, USA',
    eraCategory: 'JURASSIC',
    coordinates: { lat: 40.4407, lon: -109.3008 },
    demSource: 'Mapterhorn WebP z13 (USGS 3DEP / Copernicus WorldDEM-30)',
    completenessTier: 'silver',
    paleoclimate: {
      summary: 'Semi-arid Late Jurassic fern-savanna with seasonal river channels and drought oxbows.',
      meanTempC: 24.5,
      precipitationMode: 'Semi-Arid Seasonal Floods',
    },
    stratigraphicHorizons: [
      {
        unitName: 'Brushy Basin & Salt Wash Members (Morrison Fm)',
        ageRangeMa: '155.0–148.0 Ma',
        environment: 'Tilted sandstone hogbacks, open cycad-fern savannas, and bonebed riverbars',
        waterLevelOffset: 0,
        speciesRoster: [
          'supersaurus',
          'camarasaurus',
          'brachiosaurus',
          'diplodocus',
          'allosaurus',
          'stegosaurus',
          'ceratosaurus',
          'apatosaurus',
          'torvosaurus',
          'dryosaurus',
          'ornitholestes',
          'camptosaurus',
        ],
      },
    ],
  },

  shaximiao_sichuan: {
    id: 'shaximiao_sichuan',
    name: 'Shaximiao Valley, Sichuan',
    region: 'Dashanpu · Zigong, Sichuan Basin, China',
    eraCategory: 'JURASSIC',
    coordinates: { lat: 29.35, lon: 104.77 },
    demSource: 'Mapterhorn WebP z13 (Copernicus WorldDEM-30)',
    completenessTier: 'bronze',
    paleoclimate: {
      summary: 'Humid subtropical Middle–Late Jurassic inland river basin & ginkgo-fern woods.',
      meanTempC: 23.5,
      precipitationMode: 'Warm Monsoon Riverine Rain',
    },
    stratigraphicHorizons: [
      {
        unitName: 'Lower & Upper Shaximiao Formations (Dashanpu)',
        ageRangeMa: '165.0–157.0 Ma',
        environment: 'Red-purple lacustrine delta plains, ginkgo groves, and braided river channels',
        waterLevelOffset: 0,
        speciesRoster: [
          'mamenchisaurus',
          'yangchuanosaurus',
          'huayangosaurus',
          'tuojiangosaurus',
          'omeisaurus',
        ],
      },
    ],
  },

  solnhofen_lagoons: {
    id: 'solnhofen_lagoons',
    name: 'Solnhofen Archipelago, Germany',
    region: 'Altmühltal · Bavaria, Germany',
    eraCategory: 'JURASSIC',
    coordinates: { lat: 48.894, lon: 10.996 },
    demSource: 'Mapterhorn WebP z13 (Copernicus WorldDEM-30)',
    completenessTier: 'bronze',
    paleoclimate: {
      summary: 'Warm subtropical Tethyan coral archipelago with calm hypersaline carbonate lagoons.',
      meanTempC: 26.5,
      precipitationMode: 'Dry Subtropical Marine Breeze',
    },
    stratigraphicHorizons: [
      {
        unitName: 'Altmühltal Formation (Solnhofen Plattenkalk)',
        ageRangeMa: '150.8–148.5 Ma (Tithonian)',
        environment: 'Stagnant hypersaline coral lagoons ringed by scrubby cycad-bennettitalean islands',
        waterLevelOffset: 19.0,
        speciesRoster: [
          'archaeopteryx',
          'rhamphorhynchus',
          'mesolimulus',
          'compsognathus',
          'pterodactylus',
        ],
      },
    ],
  },

  // ===========================================================================
  // TRIASSIC SITE
  // ===========================================================================
  chinle_painted_desert: {
    id: 'chinle_painted_desert',
    name: 'Chinle Painted Desert, Arizona',
    region: 'Petrified Forest · Apache County, Arizona, USA',
    eraCategory: 'TRIASSIC',
    coordinates: { lat: 34.9099, lon: -109.8068 },
    demSource: 'Mapterhorn WebP z13 (USGS 3DEP / Copernicus WorldDEM-30)',
    completenessTier: 'bronze',
    paleoclimate: {
      summary: 'Equatorial Pangaean megamonsoonal river valley with bentonitic badlands.',
      meanTempC: 27.5,
      precipitationMode: 'Strong Pangaean Megamonsoon',
    },
    stratigraphicHorizons: [
      {
        unitName: 'Blue Mesa & Sonsela Members (Chinle Fm)',
        ageRangeMa: '223.0–211.0 Ma (Norian)',
        environment: 'Painted bentonite badlands, petrified Araucarioxylon logs, and seasonal rivers',
        waterLevelOffset: 0,
        speciesRoster: [
          'coelophysis',
          'postosuchus',
          'desmatosuchus',
          'adelobasileus',
          'placerias',
        ],
      },
    ],
  },

  // ===========================================================================
  // PERMIAN SITES
  // ===========================================================================
  cutler_permian: {
    id: 'cutler_permian',
    name: 'Cutler Basin, Utah',
    region: 'Valley of the Gods / Bears Ears · SE Utah, USA',
    eraCategory: 'PERMIAN',
    coordinates: { lat: 37.2569, lon: -109.8593 },
    demSource: 'Mapterhorn WebP z13 (USGS 3DEP / Copernicus WorldDEM-30)',
    completenessTier: 'silver',
    paleoclimate: {
      summary: 'Early Permian equatorial Pangaean red-bed basins shifting from Calamites oases to arid dune monoliths and the 252 Ma boundary.',
      meanTempC: 29.0,
      precipitationMode: 'Warm Arid-Monsoonal Red-Bed Washes',
    },
    stratigraphicHorizons: [
      {
        unitName: 'Halgaito Shale, Cedar Mesa Sandstone & Organ Rock Fm',
        ageRangeMa: '298.0–272.0 Ma',
        environment: 'Terracotta monoliths, cross-bedded dune sandstone, and Calamites river oases',
        waterLevelOffset: 0,
        speciesRoster: [
          'dimetrodon',
          'edaphosaurus',
          'eryops',
          'diplocaulus',
          'orthacanthus',
          'seymouria',
          'diadectes',
          'sphenacodon',
          'halgaito_bolosaurid',
          'arthropleura',
          'arizonasaurus',
          'eocyclotosaurus',
        ],
      },
    ],
  },

  rio_do_rasto_brazil: {
    id: 'rio_do_rasto_brazil',
    name: 'Rio do Rasto Basin, Brazil',
    region: 'Serra do Cadeado · Paraná, Brazil',
    eraCategory: 'PERMIAN',
    coordinates: { lat: -27.8, lon: -50.3 },
    demSource: 'Mapterhorn WebP z13 (Copernicus WorldDEM-30)',
    completenessTier: 'bronze',
    paleoclimate: {
      summary: 'Middle–Late Permian Gondwanan lacustrine wetlands bordered by Glossopteris floodplains.',
      meanTempC: 22.0,
      precipitationMode: 'Temperate-Subtropical Gondwanan Rain',
    },
    stratigraphicHorizons: [
      {
        unitName: 'Morro Pelado Member (Rio do Rasto Fm)',
        ageRangeMa: '264.0–258.0 Ma (Guadalupian–Lopingian)',
        environment: 'Glossopteris siltstone mudflats, terraced spring tarns, and inland lakes',
        waterLevelOffset: 6.0,
        speciesRoster: [
          'bageherpeton',
          'branchiosaurus',
          'pampaphoneus',
          'tiarajudens',
          'endothiodon',
        ],
      },
    ],
  },

  ediacaran_nilpena: {
    id: 'ediacaran_nilpena',
    name: 'Ediacaran Seafloor · Nilpena SA',
    region: 'Flinders Ranges · South Australia',
    eraCategory: 'EDIACARAN',
    coordinates: { lat: -31.14, lon: 138.28 },
    demSource: 'Paleo-DEM Bathymetry (Rawnsley Quartzite Microbial Mat Shelf)',
    completenessTier: 'bronze',
    paleoclimate: {
      summary: 'Cool sunlit shallow Precambrian marine shelf blanketed in textured cyanobacterial microbial mats.',
      meanTempC: 19.0,
      precipitationMode: 'Precambrian Marine Swell (Zero Land Life)',
    },
    stratigraphicHorizons: [
      {
        unitName: 'Rawnsley Quartzite · Ediacara Member',
        ageRangeMa: '~555 Ma (Late Ediacaran)',
        environment: 'Shallow sandy seafloor carpeted with microbial mats and soft-bodied quilted Ediacaran biota',
        waterLevelOffset: 8.0,
        speciesRoster: ['dickinsonia', 'spriggina', 'charniodiscus'],
        exclusionNotes: 'Strictly ZERO land plants, ZERO insects, ZERO fish, and ZERO bones.',
      },
    ],
  },

  triassic_hawkesbury: {
    id: 'triassic_hawkesbury',
    name: 'Triassic Hawkesbury · Sydney Basin',
    region: 'Sydney Basin · New South Wales, Australia',
    eraCategory: 'TRIASSIC',
    coordinates: { lat: -33.76, lon: 151.12 },
    demSource: 'Paleo-DEM Braided Sandstone River & Ashfield Shale',
    completenessTier: 'bronze',
    paleoclimate: {
      summary: 'Warm seasonal Gondwanan river valley framed by towering braided quartz sandstone cliffs and Dicroidium seed-ferns.',
      meanTempC: 23.0,
      precipitationMode: 'Seasonal Monsoon & Floodplain Mist',
    },
    stratigraphicHorizons: [
      {
        unitName: 'Hawkesbury Sandstone & Ashfield Shale',
        ageRangeMa: '~240 Ma (Middle Triassic)',
        environment: 'Braided sandbars, Dicroidium seed-fern riverbanks, horsetails, and freshwater channels',
        waterLevelOffset: 0,
        speciesRoster: ['paracyclotosaurus', 'hawkesbury_archosaur', 'eocyclotosaurus'],
        exclusionNotes: 'Strictly pre-flowering-plant flora (no angiosperms or grasses).',
      },
    ],
  },

  jurassic_walloon_talbragar: {
    id: 'jurassic_walloon_talbragar',
    name: 'Late Jurassic · Walloon & Talbragar',
    region: 'Walloon QLD & Talbragar Lake NSW, Australia',
    eraCategory: 'JURASSIC',
    coordinates: { lat: -32.16, lon: 149.68 },
    demSource: 'Paleo-DEM Volcanic-Ash Freshwater Lake & Conifer Basin',
    completenessTier: 'bronze',
    paleoclimate: {
      summary: 'Humid temperate-subtropical conifer and cycad forest encircling a clear volcanic-ash freshwater lake.',
      meanTempC: 21.5,
      precipitationMode: 'Humid Forest Mist & Periodic Ashfall',
    },
    stratigraphicHorizons: [
      {
        unitName: 'Walloon Coal Measures & Talbragar Fish Bed',
        ageRangeMa: '162–151 Ma (Middle–Late Jurassic)',
        environment: 'Agathis jurassica conifer forest, Pentoxylon, cycads, ferns, and freshwater ash lake',
        waterLevelOffset: 0,
        speciesRoster: ['rhoetosaurus', 'cavenderichthys'],
        exclusionNotes: 'Strictly pre-flowering-plant world (no magnolias, water lilies, or grasses).',
      },
    ],
  },

  eocene_tingamarra: {
    id: 'eocene_tingamarra',
    name: 'Early Eocene · Tingamarra QLD',
    region: 'Murgon · South Burnett, Queensland, Australia',
    eraCategory: 'CENOZOIC',
    coordinates: { lat: -26.24, lon: 151.94 },
    demSource: 'Paleo-DEM Greenhouse Gondwanan Rainforest & Shallow Swamp',
    completenessTier: 'bronze',
    paleoclimate: {
      summary: 'Warm Early Eocene Climatic Optimum greenhouse angiosperm rainforest with misty freshwater swamps.',
      meanTempC: 26.5,
      precipitationMode: 'Greenhouse Rainforest Showers',
    },
    stratigraphicHorizons: [
      {
        unitName: 'Tingamarra Local Fauna Claystone',
        ageRangeMa: '54.6 Ma (Early Eocene)',
        environment: 'Lush broad-leaf angiosperm rainforest, shallow freshwater swamps, and claystone basins',
        waterLevelOffset: 0,
        speciesRoster: ['kambara', 'djarthia', 'australonycteris', 'tingamarra_turtle', 'tingamarra_wader'],
        exclusionNotes: 'Strictly ZERO non-avian dinosaurs (post-K-Pg mammal & crocodilian radiation).',
      },
    ],
  },

  pleistocene_australia: {
    id: 'pleistocene_australia',
    name: 'Pleistocene Megafauna · Callabonna',
    region: 'Lake Callabonna SA & Darling Downs QLD, Australia',
    eraCategory: 'CENOZOIC',
    coordinates: { lat: -29.74, lon: 140.08 },
    demSource: 'Paleo-DEM Salt-Lake Claypans, Mound Springs & Outback Woodland',
    completenessTier: 'bronze',
    paleoclimate: {
      summary: 'Semi-arid Eucalyptus and Acacia woodland bordering shimmering seasonal salt-lake claypans and artesian mound springs.',
      meanTempC: 25.0,
      precipitationMode: 'Arid Outback Sun & Seasonal Lake Fill',
    },
    stratigraphicHorizons: [
      {
        unitName: 'Lake Callabonna Gypsum Claypan & Darling Downs Alluvium',
        ageRangeMa: '0.05 Ma (~50 ka Late Pleistocene)',
        environment: 'Semi-arid Eucalyptus/Acacia scrub, dry-ochre salt claypans, and permanent mound springs',
        waterLevelOffset: -1.2,
        speciesRoster: ['diprotodon', 'thylacoleo', 'procoptodon', 'megalania', 'genyornis'],
      },
    ],
  },

  suncarved_canyons: {
    id: 'suncarved_canyons',
    name: 'Suncarved Canyons & Crystal Dunes',
    region: '600km Multi-Era Desert Island (Basalt Gorge, Crater Oasis & Lost Temple)',
    eraCategory: 'CRETACEOUS',
    coordinates: { lat: -24.18, lon: 136.42 },
    demSource: 'Chunk-Streamed Procedural 600km Canyon, Dune, Crystal Cave & Oasis Terrain',
    completenessTier: 'bronze',
    paleoclimate: {
      summary: 'Sun-baked arid canyonlands with zero rainfall, hot magma vents, and cool underground aquifer oases.',
      meanTempC: 36.5,
      precipitationMode: 'Arid Zero-Rain Thermal Basin',
    },
    stratigraphicHorizons: [
      {
        unitName: 'Suncarved Red Sandstone, Crystal Caverns & Lost Oasis Temple',
        ageRangeMa: '166–36 Ma (Multi-Era Desert Sanctuary)',
        environment: 'Curved stratified red-ochre cliffs, basalt magma channels, three cave biomes, and crater oases',
        waterLevelOffset: 0,
        speciesRoster: [
          'aerosteon',
          'alpkarakush',
          'appalachiosaurus',
          'aegyptosaurus',
          'dentaneosuchus',
          'dzungarisuchus',
          'armadillosuchus',
          'arambourgiania',
          'ceoptera',
          'anurognathus',
          'agilodocodon',
          'borealestes',
        ],
      },
    ],
  },
};

export function getSiteRecord(regionId: ExpeditionRegionId): SiteRecord {
  return SITE_RECORDS[regionId] ?? SITE_RECORDS.lost_basin;
}

export function getUniqueSiteTaxa(site: SiteRecord): string[] {
  const unique = new Set<string>();
  for (const h of site.stratigraphicHorizons) {
    for (const spId of h.speciesRoster) {
      unique.add(spId);
    }
  }
  return Array.from(unique);
}

export interface SiteValidationIssue {
  siteId: string;
  message: string;
}

/**
 * Validates all 28 SiteRecords against completeness tier minimums and stratigraphic exclusion rules.
 */
export function validateSiteRecords(validCatalogIds?: Set<string>): {
  ok: boolean;
  siteCount: number;
  issues: SiteValidationIssue[];
} {
  const issues: SiteValidationIssue[] = [];
  const entries = Object.values(SITE_RECORDS);

  for (const site of entries) {
    const uniqueTaxa = getUniqueSiteTaxa(site);
    const minRequired = TIER_MIN_TAXA[site.completenessTier];
    if (uniqueTaxa.length < minRequired) {
      issues.push({
        siteId: site.id,
        message: `Tier '${site.completenessTier}' requires >= ${minRequired} taxa, got ${uniqueTaxa.length}.`,
      });
    }
    if (validCatalogIds) {
      for (const spId of uniqueTaxa) {
        if (!validCatalogIds.has(spId)) {
          issues.push({
            siteId: site.id,
            message: `Species '${spId}' missing from SPECIES_CATALOG.`,
          });
        }
      }
    }
  }

  // Strict stratigraphic exclusion rule 1: Dinosaur Park (76.5-74.4 Ma) must exclude Triceratops & T. rex
  const dp = SITE_RECORDS.lost_basin.stratigraphicHorizons.find(
    (h) => h.id === 'dinosaur_park'
  );
  if (!dp) {
    issues.push({ siteId: 'lost_basin', message: 'Missing dinosaur_park horizon.' });
  } else {
    if (dp.speciesRoster.includes('triceratops') || dp.speciesRoster.includes('tyrannosaurus')) {
      issues.push({
        siteId: 'lost_basin',
        message: 'Dinosaur Park horizon illegally contains Triceratops or Tyrannosaurus rex.',
      });
    }
  }

  // Strict stratigraphic exclusion rule 2: Aguja Coastal Bayou (~78 Ma) must omit Javelina titanosaurs
  for (const h of SITE_RECORDS.aguja_bayou.stratigraphicHorizons) {
    if (h.speciesRoster.some((id) => id.includes('alamosaurus') || id.includes('titanosaur'))) {
      issues.push({
        siteId: 'aguja_bayou',
        message: 'Aguja Coastal Bayou illegally contains Javelina titanosaurs.',
      });
    }
  }

  return {
    ok: issues.length === 0,
    siteCount: entries.length,
    issues,
  };
}
