import {
  ExpeditionRegionId,
  QuestLineTabId,
  QuestObjectiveKind,
  QuestProgressState,
  QuestSpec,
} from '../types/paleo';
import { ERA_WORLD_ORDER, getEraWorldSpec } from './EraWorldRegistry';
import { RealAudioEngine } from './RealAudioEngine';

const QUEST_STORAGE_KEY = 'strata_quests_v1';

export interface QuestRewardEvent {
  questId: string;
  title: string;
  rewardXP: number;
  rewardDarts: number;
  rewardTimber: number;
  rewardStone: number;
  badgeId?: string;
  badgeTitle?: string;
}

export const WORLD_QUESTS: Record<ExpeditionRegionId, QuestSpec[]> = {
  // =========================================================================
  // CENOZOIC & MODERN SANCTUARY
  // =========================================================================
  costa_rica_sanctuary: [
    {
      id: 'cr_build_paddock',
      regionId: 'costa_rica_sanctuary',
      title: 'Perimeter Paddock Security',
      description: 'Place 6 Perimeter Fence segments ([B] Easy Build) to enclose a sanctuary habitat.',
      objectiveKind: 'build_enclosure',
      targetIds: ['perimeter_fence'],
      targetCount: 6,
      rewardXP: 240,
      rewardDarts: 5,
      rewardTimber: 6,
      rewardStone: 4,
    },
    {
      id: 'cr_build_lookout',
      regionId: 'costa_rica_sanctuary',
      title: 'Canopy Observation Tower',
      description: 'Construct an elevated +2.6m Observation Deck overlooking your Costa Rica sanctuary valley.',
      objectiveKind: 'build_enclosure',
      targetIds: ['observation_deck'],
      targetCount: 1,
      rewardXP: 180,
      rewardDarts: 4,
      rewardTimber: 4,
      rewardStone: 2,
    },
    {
      id: 'cr_caldera_survey',
      regionId: 'costa_rica_sanctuary',
      title: 'Caldera Falls & Basalt Survey',
      description: 'Visit Caldera Falls Valley and sample the Volcanic Basalt & Amber Nodules with [5] Rock Hammer.',
      objectiveKind: 'sample_outcrop',
      targetIds: ['costa_rica_basalt_core'],
      targetCount: 1,
      rewardXP: 210,
      rewardDarts: 5,
      rewardTimber: 4,
      rewardStone: 4,
    },
    {
      id: 'cr_release_first',
      regionId: 'costa_rica_sanctuary',
      title: 'Gate Sanctuary Founders',
      description: 'Transfer and release 2 tranquilized prehistoric specimens into Costa Rica Island via the Gate.',
      objectiveKind: 'release_sanctuary',
      targetIds: ['*'],
      targetCount: 2,
      rewardXP: 450,
      rewardDarts: 10,
      rewardTimber: 8,
      rewardStone: 6,
      badgeId: 'badge_costa_rica',
      badgeTitle: 'Isla Sanctuary Founder',
    },
  ],

  pleistocene_ice_age: [
    {
      id: 'ice_scan_megafauna',
      regionId: 'pleistocene_ice_age',
      title: 'Mammoth Steppe Census',
      description: 'Scan Woolly Mammoth, Homotherium, and Short-Faced Bear with [1] Field Scanner.',
      objectiveKind: 'scan_species',
      targetIds: ['woolly_mammoth', 'homotherium', 'short_faced_bear'],
      targetCount: 2,
      rewardXP: 260,
      rewardDarts: 5,
      rewardTimber: 4,
      rewardStone: 2,
    },
    {
      id: 'ice_trackway_survey',
      regionId: 'pleistocene_ice_age',
      title: 'Ice-Free Corridor Trackways',
      description: "Reach Wally's Beach Flats & chip the St. Mary Outwash Gravel Slab with Rock Hammer.",
      objectiveKind: 'sample_outcrop',
      targetIds: ['ice_tusk_matrix'],
      targetCount: 1,
      rewardXP: 240,
      rewardDarts: 4,
      rewardTimber: 4,
      rewardStone: 4,
    },
    {
      id: 'ice_capture_mammal',
      regionId: 'pleistocene_ice_age',
      title: 'Pleistocene Megafauna Rescue',
      description: 'Sedate with [6] Tranq Rifle and Gate-Capture a Woolly Mammoth, Camelops, or Ice Age Horse.',
      objectiveKind: 'tranq_capture',
      targetIds: ['woolly_mammoth', 'western_camel', 'ice_age_horse', 'helmeted_muskox', 'bison_antiquus'],
      targetCount: 1,
      rewardXP: 380,
      rewardDarts: 8,
      rewardTimber: 6,
      rewardStone: 4,
      badgeId: 'badge_ice_age',
      badgeTitle: 'Laurentide Corridor Ranger',
    },
  ],

  tesuque_savanna: [
    {
      id: 'tes_scan_pack',
      regionId: 'tesuque_savanna',
      title: 'Bone-Crushing Canids',
      description: 'Track and scan an Aelurodon ferox pack across the Rio Grande rift savanna.',
      objectiveKind: 'scan_species',
      targetIds: ['aelurodon'],
      targetCount: 1,
      rewardXP: 220,
      rewardDarts: 4,
      rewardTimber: 4,
      rewardStone: 2,
    },
    {
      id: 'tes_sample_jaw',
      regionId: 'tesuque_savanna',
      title: 'Pojoaque Sandstone Sampling',
      description: 'Excavate Tesuque Sandstone Jaw Conglomerate using the Rock Hammer.',
      objectiveKind: 'sample_outcrop',
      targetIds: ['tesuque_canid_jaw'],
      targetCount: 1,
      rewardXP: 250,
      rewardDarts: 5,
      rewardTimber: 3,
      rewardStone: 4,
    },
    {
      id: 'tes_den_bluffs',
      regionId: 'tesuque_savanna',
      title: 'Cottonwood Bluffs Recon',
      description: 'Survey the Cottonwood Den Bluffs sandstone alcoves.',
      objectiveKind: 'explore_landmark',
      targetIds: ['cottonwood_den_bluffs'],
      targetCount: 1,
      rewardXP: 190,
      rewardDarts: 4,
      rewardTimber: 4,
      rewardStone: 2,
    },
    {
      id: 'tes_capture_aelurodon',
      regionId: 'tesuque_savanna',
      title: 'Miocene Pack Transfer',
      description: 'Tranquilize and Gate-Capture an Aelurodon ferox specimen.',
      objectiveKind: 'tranq_capture',
      targetIds: ['aelurodon'],
      targetCount: 1,
      rewardXP: 340,
      rewardDarts: 6,
      rewardTimber: 5,
      rewardStone: 4,
      badgeId: 'badge_tesuque',
      badgeTitle: 'Rift Savanna Tracker',
    },
  ],

  pisco_coast: [
    {
      id: 'pis_scan_whale',
      regionId: 'pisco_coast',
      title: 'Miocene Apex Leviathan',
      description: 'Scan Acrophyseter deinodon patrolling the deep Peruvian upwelling bay.',
      objectiveKind: 'scan_species',
      targetIds: ['acrophyseter'],
      targetCount: 1,
      rewardXP: 240,
      rewardDarts: 5,
      rewardTimber: 4,
      rewardStone: 2,
    },
    {
      id: 'pis_sample_earbone',
      regionId: 'pisco_coast',
      title: 'Diatomite Earbone Horizon',
      description: 'Sample the Pisco Cetacean Earbone Bed along the coastal diatomite bluffs.',
      objectiveKind: 'sample_outcrop',
      targetIds: ['pisco_whale_earbone'],
      targetCount: 1,
      rewardXP: 250,
      rewardDarts: 5,
      rewardTimber: 3,
      rewardStone: 5,
    },
    {
      id: 'pis_capture_acro',
      regionId: 'pisco_coast',
      title: 'Pisco Sea Gate Transport',
      description: 'Tranquilize (Heavy Darts advised) and Gate-Capture an Acrophyseter.',
      objectiveKind: 'tranq_capture',
      targetIds: ['acrophyseter'],
      targetCount: 1,
      rewardXP: 400,
      rewardDarts: 8,
      rewardTimber: 6,
      rewardStone: 4,
      badgeId: 'badge_pisco',
      badgeTitle: 'Pisco Upwelling Navigator',
    },
  ],

  pebas_basin: [
    {
      id: 'peb_scan_moura',
      regionId: 'pebas_basin',
      title: 'Duck-Faced Giant Caiman',
      description: 'Scan Mourasuchus amazonensis filtering shallow Amazonian backwaters.',
      objectiveKind: 'scan_species',
      targetIds: ['mourasuchus'],
      targetCount: 1,
      rewardXP: 220,
      rewardDarts: 4,
      rewardTimber: 4,
      rewardStone: 2,
    },
    {
      id: 'peb_sample_lignite',
      regionId: 'pebas_basin',
      title: 'Pebas Blue-Clay Osteoderms',
      description: 'Sample the Pebas Lignite & Osteoderm Bed with your Rock Hammer.',
      objectiveKind: 'sample_outcrop',
      targetIds: ['pebas_caiman_osteoderm'],
      targetCount: 1,
      rewardXP: 230,
      rewardDarts: 5,
      rewardTimber: 4,
      rewardStone: 4,
    },
    {
      id: 'peb_capture_moura',
      regionId: 'pebas_basin',
      title: 'Mega-Marsh Specimen Extraction',
      description: 'Tranquilize and send a Mourasuchus to the Prehistoric Gate.',
      objectiveKind: 'tranq_capture',
      targetIds: ['mourasuchus'],
      targetCount: 1,
      rewardXP: 360,
      rewardDarts: 7,
      rewardTimber: 5,
      rewardStone: 4,
      badgeId: 'badge_pebas',
      badgeTitle: 'Pebas Wetland Explorer',
    },
  ],

  siwalik_foothills: [
    {
      id: 'siw_scan_gharial',
      regionId: 'siwalik_foothills',
      title: 'Ten-Meter River Gharial',
      description: 'Locate and scan Rhamphosuchus crassidens along the braided Siwalik channels.',
      objectiveKind: 'scan_species',
      targetIds: ['rhamphosuchus'],
      targetCount: 1,
      rewardXP: 230,
      rewardDarts: 4,
      rewardTimber: 4,
      rewardStone: 2,
    },
    {
      id: 'siw_sample_teeth',
      regionId: 'siwalik_foothills',
      title: 'Molasse Sandstone Survey',
      description: 'Sample the Siwalik Gharial Tooth Matrix outcrop.',
      objectiveKind: 'sample_outcrop',
      targetIds: ['siwalik_gharial_matrix'],
      targetCount: 1,
      rewardXP: 240,
      rewardDarts: 5,
      rewardTimber: 3,
      rewardStone: 4,
    },
    {
      id: 'siw_capture_rhampho',
      regionId: 'siwalik_foothills',
      title: 'Foothill Gharial Capture',
      description: 'Sedate and Gate-Capture a Rhamphosuchus crassidens.',
      objectiveKind: 'tranq_capture',
      targetIds: ['rhamphosuchus'],
      targetCount: 1,
      rewardXP: 380,
      rewardDarts: 7,
      rewardTimber: 6,
      rewardStone: 4,
      badgeId: 'badge_siwalik',
      badgeTitle: 'Siwalik River Warden',
    },
  ],

  fayum_coast: [
    {
      id: 'fay_scan_bat',
      regionId: 'fayum_coast',
      title: 'Eocene Dusk Flier',
      description: 'Scan the giant Eocene bat Aegyptonycteris knightae swooping near mangrove coves.',
      objectiveKind: 'scan_species',
      targetIds: ['aegyptonycteris'],
      targetCount: 1,
      rewardXP: 240,
      rewardDarts: 5,
      rewardTimber: 4,
      rewardStone: 2,
    },
    {
      id: 'fay_sample_limestone',
      regionId: 'fayum_coast',
      title: 'Birket Qarun Mangrove Bed',
      description: 'Hammer-sample Birket Qarun Mangrove Limestone along the Tethys ridge.',
      objectiveKind: 'sample_outcrop',
      targetIds: ['fayum_bat_limestone'],
      targetCount: 1,
      rewardXP: 260,
      rewardDarts: 5,
      rewardTimber: 3,
      rewardStone: 5,
    },
    {
      id: 'fay_visit_lagoon',
      regionId: 'fayum_coast',
      title: 'Priabonian Lagoon Recon',
      description: 'Reach Birket Qarun Lagoon along the mangrove estuary.',
      objectiveKind: 'explore_landmark',
      targetIds: ['wadi_mangrove_cove'],
      targetCount: 1,
      rewardXP: 200,
      rewardDarts: 4,
      rewardTimber: 4,
      rewardStone: 3,
    },
    {
      id: 'fay_capture_bat',
      regionId: 'fayum_coast',
      title: 'Tethys Chiropteran Capture',
      description: 'Tranquilize and Gate-Capture an Aegyptonycteris knightae.',
      objectiveKind: 'tranq_capture',
      targetIds: ['aegyptonycteris'],
      targetCount: 1,
      rewardXP: 350,
      rewardDarts: 6,
      rewardTimber: 5,
      rewardStone: 3,
      badgeId: 'badge_fayum',
      badgeTitle: 'Tethys Mangrove Naturalist',
    },
  ],

  // =========================================================================
  // CRETACEOUS
  // =========================================================================
  lost_basin: [
    {
      id: 'lb_scan_trio',
      regionId: 'lost_basin',
      title: 'Badlands Apex & Avian Survey',
      description: 'Scan Tromerosaurus, Hesperornis, and Parasaurolophus in the Alberta badlands.',
      objectiveKind: 'scan_species',
      targetIds: ['tromerosaurus', 'hesperornis', 'parasaurolophus'],
      targetCount: 2,
      rewardXP: 260,
      rewardDarts: 5,
      rewardTimber: 4,
      rewardStone: 3,
    },
    {
      id: 'lb_sample_bonebed',
      regionId: 'lost_basin',
      title: 'Ironstone Bonebed Matrix',
      description: 'Sample the Centrosaurine Bonebed Matrix with [5] Rock Hammer.',
      objectiveKind: 'sample_outcrop',
      targetIds: ['alberta_bonebed'],
      targetCount: 1,
      rewardXP: 230,
      rewardDarts: 5,
      rewardTimber: 4,
      rewardStone: 5,
    },
    {
      id: 'lb_great_bend',
      regionId: 'lost_basin',
      title: 'Great Bend Crossing',
      description: 'Scout the Great Bend Ford along the Dinosaur Park river.',
      objectiveKind: 'explore_landmark',
      targetIds: ['great_bend_ford'],
      targetCount: 1,
      rewardXP: 180,
      rewardDarts: 4,
      rewardTimber: 4,
      rewardStone: 2,
    },
    {
      id: 'lb_microfauna_survey',
      regionId: 'lost_basin',
      title: 'Undergrowth Mammals & Amphibians',
      description: 'Scan tiny Mesodma Multituberculates, Albanerpeton amphibians, or Adelobasileus along mossy riverbanks.',
      objectiveKind: 'scan_species',
      targetIds: ['multituberculate', 'albanerpetontid', 'adelobasileus', 'parectypodus'],
      targetCount: 2,
      rewardXP: 240,
      rewardDarts: 5,
      rewardTimber: 4,
      rewardStone: 3,
    },
    {
      id: 'lb_capture_hadrosaur',
      regionId: 'lost_basin',
      title: 'Prehistoric Gate Airlift',
      description: 'Tranquilize & Gate-Capture a Parasaurolophus, Triceratops, or Gorgosaurus.',
      objectiveKind: 'tranq_capture',
      targetIds: ['parasaurolophus', 'triceratops', 'chasmosaurus', 'gorgosaurus', 'tyrannosaurus'],
      targetCount: 1,
      rewardXP: 380,
      rewardDarts: 8,
      rewardTimber: 6,
      rewardStone: 4,
      badgeId: 'badge_lost_basin',
      badgeTitle: 'Drumheller Expedition Ace',
    },
  ],

  tremp_basin: [
    {
      id: 'trp_scan_adynomo',
      regionId: 'tremp_basin',
      title: 'Ibero-Armorican Island Duckbill',
      description: 'Scan an Adynomosaurus arcanus herd grazing the Catalan palm mudflats.',
      objectiveKind: 'scan_species',
      targetIds: ['adynomosaurus'],
      targetCount: 1,
      rewardXP: 220,
      rewardDarts: 4,
      rewardTimber: 4,
      rewardStone: 2,
    },
    {
      id: 'trp_sample_marl',
      regionId: 'tremp_basin',
      title: 'Basturs Poble Bonebed',
      description: 'Sample Basturs Poble Lambeosaurine Marl with your Rock Hammer.',
      objectiveKind: 'sample_outcrop',
      targetIds: ['tremp_hadrosaur_shale'],
      targetCount: 1,
      rewardXP: 240,
      rewardDarts: 5,
      rewardTimber: 4,
      rewardStone: 4,
    },
    {
      id: 'trp_capture_adynomo',
      regionId: 'tremp_basin',
      title: 'Archipelago Sanctuary Transfer',
      description: 'Sedate and Gate-Capture an Adynomosaurus arcanus.',
      objectiveKind: 'tranq_capture',
      targetIds: ['adynomosaurus'],
      targetCount: 1,
      rewardXP: 350,
      rewardDarts: 6,
      rewardTimber: 5,
      rewardStone: 4,
      badgeId: 'badge_tremp',
      badgeTitle: 'Pyrenean Lagoon Steward',
    },
  ],

  aguja_bayou: [
    {
      id: 'agj_scan_deino',
      regionId: 'aguja_bayou',
      title: 'Estuary Terror-Croc',
      description: 'Scan Deinosuchus schwimmeri and Gryposaurus along the Texas cypress channels.',
      objectiveKind: 'scan_species',
      targetIds: ['deinosuchus', 'gryposaurus'],
      targetCount: 2,
      rewardXP: 260,
      rewardDarts: 5,
      rewardTimber: 4,
      rewardStone: 2,
    },
    {
      id: 'agj_sample_scutes',
      regionId: 'aguja_bayou',
      title: 'Brackish Scute Horizon',
      description: 'Chip the Aguja Brackish Osteoderm Slab with the Rock Hammer.',
      objectiveKind: 'sample_outcrop',
      targetIds: ['aguja_scute_bed'],
      targetCount: 1,
      rewardXP: 240,
      rewardDarts: 5,
      rewardTimber: 3,
      rewardStone: 5,
    },
    {
      id: 'agj_capture_deino',
      regionId: 'aguja_bayou',
      title: 'Bayou Capture Operation',
      description: 'Tranquilize and Gate-Capture a Deinosuchus or Gryposaurus.',
      objectiveKind: 'tranq_capture',
      targetIds: ['deinosuchus', 'gryposaurus', 'zhejiangopterus'],
      targetCount: 1,
      rewardXP: 390,
      rewardDarts: 8,
      rewardTimber: 6,
      rewardStone: 4,
      badgeId: 'badge_aguja',
      badgeTitle: 'Aguja Bayou Wrangler',
    },
  ],

  kem_kem: [
    {
      id: 'kk_scan_river',
      regionId: 'kem_kem',
      title: 'River of Giants Survey',
      description: 'Scan Spinosaurus, Aegisuchus "Shieldcroc", and Onchopristis in the Kem Kem delta.',
      objectiveKind: 'scan_species',
      targetIds: ['spinosaurus', 'aegisuchus', 'onchopristis'],
      targetCount: 2,
      rewardXP: 280,
      rewardDarts: 6,
      rewardTimber: 4,
      rewardStone: 3,
    },
    {
      id: 'kk_sample_rostrum',
      regionId: 'kem_kem',
      title: 'Ifezouane Sawfish Rostrum Slab',
      description: 'Sample the Ifezouane Spinosaurus Conglomerate with the Rock Hammer.',
      objectiveKind: 'sample_outcrop',
      targetIds: ['kem_kem_spino_jaw'],
      targetCount: 1,
      rewardXP: 250,
      rewardDarts: 5,
      rewardTimber: 3,
      rewardStone: 5,
    },
    {
      id: 'kk_visit_gara',
      regionId: 'kem_kem',
      title: 'Gara Sbaa Delta Bend',
      description: 'Explore Gara Sbaa Delta Bend below the red Hamada sandstone cliffs.',
      objectiveKind: 'explore_landmark',
      targetIds: ['gara_sbaa_river_bend'],
      targetCount: 1,
      rewardXP: 200,
      rewardDarts: 4,
      rewardTimber: 4,
      rewardStone: 2,
    },
    {
      id: 'kk_capture_kem',
      regionId: 'kem_kem',
      title: 'Cenomanian Apex Transfer',
      description: 'Tranquilize & Gate-Capture an Alanqa, Aegisuchus, or Spinosaurus.',
      objectiveKind: 'tranq_capture',
      targetIds: ['alanqa', 'aegisuchus', 'spinosaurus', 'carcharodontosaurus', 'rebbachisaurus'],
      targetCount: 1,
      rewardXP: 420,
      rewardDarts: 8,
      rewardTimber: 6,
      rewardStone: 4,
      badgeId: 'badge_kem_kem',
      badgeTitle: 'Kem Kem Delta Specialist',
    },
  ],

  clearwater_coast: [
    {
      id: 'cw_scan_duo',
      regionId: 'clearwater_coast',
      title: 'Boreal Seaway Survey',
      description: 'Scan armored Borealopelta and offshore Nichollsia plesiosaurs.',
      objectiveKind: 'scan_species',
      targetIds: ['borealopelta', 'nichollsia'],
      targetCount: 2,
      rewardXP: 250,
      rewardDarts: 5,
      rewardTimber: 4,
      rewardStone: 2,
    },
    {
      id: 'cw_sample_glauconite',
      regionId: 'clearwater_coast',
      title: 'Wabiskaw Glauconite Core',
      description: 'Sample the Clearwater Glauconite Nodule outcrop.',
      objectiveKind: 'sample_outcrop',
      targetIds: ['clearwater_glauconite_nodule'],
      targetCount: 1,
      rewardXP: 240,
      rewardDarts: 5,
      rewardTimber: 3,
      rewardStone: 5,
    },
    {
      id: 'cw_capture_borealo',
      regionId: 'clearwater_coast',
      title: 'Armored Nodosaur Rescue',
      description: 'Tranquilize and Gate-Capture a Borealopelta markmitchelli.',
      objectiveKind: 'tranq_capture',
      targetIds: ['borealopelta', 'nichollsia'],
      targetCount: 1,
      rewardXP: 380,
      rewardDarts: 8,
      rewardTimber: 5,
      rewardStone: 4,
      badgeId: 'badge_clearwater',
      badgeTitle: 'Clearwater Sea Guardian',
    },
  ],

  flat_rocks_victoria: [
    {
      id: 'fr_scan_polar',
      regionId: 'flat_rocks_victoria',
      title: 'Polar Forest Pioneers',
      description: 'Scan Bishops whitmorei, Leaellynasaura, or Koolasuchus across the misty polar riverbanks.',
      objectiveKind: 'scan_species',
      targetIds: ['bishops_whitmorei', 'leaellynasaura', 'koolasuchus'],
      targetCount: 2,
      rewardXP: 250,
      rewardDarts: 5,
      rewardTimber: 4,
      rewardStone: 2,
    },
    {
      id: 'fr_scan_predators',
      regionId: 'flat_rocks_victoria',
      title: '2025 Polar Predator Hierarchy',
      description: 'Document the apex Strzelecki Megaraptorid, Victorian Carcharodontosaur, and Southern Raptor.',
      objectiveKind: 'scan_species',
      targetIds: ['strzelecki_megaraptorid', 'victorian_carcharodontosaur', 'southern_raptor'],
      targetCount: 2,
      rewardXP: 340,
      rewardDarts: 6,
      rewardTimber: 4,
      rewardStone: 3,
    },
    {
      id: 'fr_sample_wonthaggi',
      regionId: 'flat_rocks_victoria',
      title: 'Wonthaggi Mammal Matrix',
      description: 'Sample the Flat Rocks Sandstone Jaw Matrix outcrop.',
      objectiveKind: 'sample_outcrop',
      targetIds: ['flat_rocks_jaw_matrix'],
      targetCount: 1,
      rewardXP: 245,
      rewardDarts: 5,
      rewardTimber: 4,
      rewardStone: 4,
    },
    {
      id: 'fr_capture_polar',
      regionId: 'flat_rocks_victoria',
      title: 'Gondwanan Polar Transfer',
      description: 'Tranquilize & Gate-Capture a Leaellynasaura, Southern Raptor, or Megaraptorid.',
      objectiveKind: 'tranq_capture',
      targetIds: ['leaellynasaura', 'bishops_whitmorei', 'southern_raptor', 'strzelecki_megaraptorid'],
      targetCount: 1,
      rewardXP: 375,
      rewardDarts: 6,
      rewardTimber: 5,
      rewardStone: 4,
      badgeId: 'badge_flat_rocks',
      badgeTitle: 'Antarctic Rift Botanist',
    },
  ],

  eromanga_winton: [
    {
      id: 'ero_wa_broome',
      regionId: 'eromanga_winton',
      title: 'WA: Broome Tropical Trackways',
      description: 'Visit Far West Broome Sandstone beaches to scan a rare Broome Coastal Stegosaur or Diamantinasaurus along the tropical trackway flats.',
      objectiveKind: 'scan_species',
      targetIds: ['broome_stegosaur', 'diamantinasaurus', 'eromanga_ammonite'],
      targetCount: 2,
      rewardXP: 340,
      rewardDarts: 6,
      rewardTimber: 4,
      rewardStone: 4,
    },
    {
      id: 'ero_wa_marine_slab',
      regionId: 'eromanga_winton',
      title: 'WA: Broome, Carnarvon & Gingin Chalk',
      description: 'Sample a Broome Marine Slab, Carnarvon Birdrong/Miria Matrix, or SW Perth Gingin Chalk & Inoceramus Matrix.',
      objectiveKind: 'sample_outcrop',
      targetIds: ['broome_tropical_marine_slab', 'carnarvon_birdrong_matrix', 'gingin_chalk_bed'],
      targetCount: 1,
      rewardXP: 330,
      rewardDarts: 5,
      rewardTimber: 4,
      rewardStone: 5,
    },
    {
      id: 'ero_wa_carnarvon_perth',
      regionId: 'eromanga_winton',
      title: 'WA: Carnarvon & Perth Chalk Seas',
      description: 'Explore Mid-West Carnarvon & SW Perth Gingin Chalk to scan Giant Inoceramus Clams, Coccolithophore Chalk Blooms, or Dimitobelus Belemnites.',
      objectiveKind: 'scan_species',
      targetIds: ['inoceramus_clam', 'coccolithophore_bloom', 'png_belemnite', 'platypterygius', 'umoonasaurus'],
      targetCount: 2,
      rewardXP: 350,
      rewardDarts: 6,
      rewardTimber: 4,
      rewardStone: 4,
    },
    {
      id: 'ero_nt_darwin',
      regionId: 'eromanga_winton',
      title: 'NT: Darwin Tidal Trackways',
      description: 'Travel to NW Northern Territory and sample a Darwin Formation Fish & Ammonite Slab along the sauropod trackway coast.',
      objectiveKind: 'sample_outcrop',
      targetIds: ['darwin_fish_slab'],
      targetCount: 1,
      rewardXP: 310,
      rewardDarts: 5,
      rewardTimber: 4,
      rewardStone: 4,
    },
    {
      id: 'ero_scan_winton',
      regionId: 'eromanga_winton',
      title: 'QLD: Winton, Laura & Maryborough',
      description: 'Scan Queensland fauna across Winton, Cape York Laura, or Maryborough: Kronosaurus, Diamantinasaurus, Hoploparia Lobsters, or Haliskia.',
      objectiveKind: 'scan_species',
      targetIds: ['kronosaurus', 'haliskia', 'tenuicruris', 'diamantinasaurus', 'hoploparia_lobster', 'inoceramus_clam'],
      targetCount: 2,
      rewardXP: 340,
      rewardDarts: 6,
      rewardTimber: 4,
      rewardStone: 4,
    },
    {
      id: 'ero_qld_maryborough_bed',
      regionId: 'eromanga_winton',
      title: 'QLD: Maryborough Coal & Decapods',
      description: 'Excavate a Maryborough Coal & Decapod Bed (or Toolebuc Opal Sea-Bone Matrix) along eastern Queensland.',
      objectiveKind: 'sample_outcrop',
      targetIds: ['maryborough_coal_decapod_bed', 'toolebuc_opal_matrix'],
      targetCount: 1,
      rewardXP: 325,
      rewardDarts: 5,
      rewardTimber: 4,
      rewardStone: 5,
    },
    {
      id: 'ero_sa_coober_pedy',
      regionId: 'eromanga_winton',
      title: 'SA: Coober Pedy Opal Seas',
      description: 'Scan Umoonasaurus ("Eric"), Platypterygius, or spiral Eromanga Ammonites in cold ~70° S South Australia waters.',
      objectiveKind: 'scan_species',
      targetIds: ['umoonasaurus', 'platypterygius', 'eromanga_ammonite'],
      targetCount: 2,
      rewardXP: 360,
      rewardDarts: 6,
      rewardTimber: 4,
      rewardStone: 4,
    },
    {
      id: 'ero_sample_toolebuc',
      regionId: 'eromanga_winton',
      title: 'SA & NSW: Opal & Glendonite',
      description: 'Excavate a Glendonite Crystal Cluster, Coober Pedy Precious Opal Matrix, or Lightning Ridge Black Opal Bone Matrix.',
      objectiveKind: 'sample_outcrop',
      targetIds: ['glendonite_cluster', 'coober_pedy_opal_matrix', 'lightning_ridge_black_opal', 'toolebuc_opal_matrix'],
      targetCount: 1,
      rewardXP: 350,
      rewardDarts: 6,
      rewardTimber: 4,
      rewardStone: 5,
    },
    {
      id: 'ero_nsw_lightning_ridge',
      regionId: 'eromanga_winton',
      title: 'NSW: Lightning Ridge Opal Fauna',
      description: 'Scan Fostoria, Weewarrasaurus, Lightning Claw, Minmi, or paddling Steropodon in SE New South Wales.',
      objectiveKind: 'scan_species',
      targetIds: ['fostoria', 'weewarrasaurus', 'lightning_claw', 'minmi', 'steropodon'],
      targetCount: 3,
      rewardXP: 410,
      rewardDarts: 8,
      rewardTimber: 5,
      rewardStone: 4,
    },
    {
      id: 'ero_vic_polar_rift',
      regionId: 'eromanga_winton',
      title: 'VIC: Dinosaur Cove Polar Fauna',
      description: 'Survey the Antarctic-circle polar rift in Victoria: scan Leaellynasaura, Qantassaurus, Timimus, Koolasuchus, Strzelecki Megaraptorid, or Bishops.',
      objectiveKind: 'scan_species',
      targetIds: [
        'leaellynasaura',
        'qantassaurus',
        'timimus',
        'koolasuchus',
        'strzelecki_megaraptorid',
        'victorian_carcharodontosaur',
        'southern_raptor',
        'bishops_whitmorei',
      ],
      targetCount: 3,
      rewardXP: 420,
      rewardDarts: 8,
      rewardTimber: 5,
      rewardStone: 4,
    },
    {
      id: 'ero_tas_polar_forest',
      regionId: 'eromanga_winton',
      title: 'TAS: Dolerite & Tamar Rift Flora',
      description: 'Explore the zero-dinosaur Tasmanian polar rainforest peninsula and sample a Tasmanian Pollen Matrix or Tamar Rift & Columnar Dolerite Matrix.',
      objectiveKind: 'sample_outcrop',
      targetIds: ['tasmanian_pollen_leaf_matrix', 'tamar_dolerite_rift_bed', 'wonthaggi_polar_rift_matrix'],
      targetCount: 1,
      rewardXP: 360,
      rewardDarts: 6,
      rewardTimber: 6,
      rewardStone: 4,
    },
    {
      id: 'ero_png_chimbuites',
      regionId: 'eromanga_winton',
      title: 'PNG: Ammonites & Belemnite Swarms',
      description: 'Sail north to Papua New Guinea’s warm Chim/Kerabi/Ieru Reef Shelf and scan Chimbuites Ammonites, Turonian Ammonites, or Dimitobelus Belemnites.',
      objectiveKind: 'scan_species',
      targetIds: ['chimbuites_ammonite', 'turonian_ammonite', 'png_belemnite'],
      targetCount: 2,
      rewardXP: 380,
      rewardDarts: 6,
      rewardTimber: 5,
      rewardStone: 4,
    },
    {
      id: 'ero_png_wahgi_foram',
      regionId: 'eromanga_winton',
      title: 'PNG: Wahgi Foraminifera Chalk',
      description: 'Dive along the Wahgi Valley Deep Slope and sample a Wahgi Foraminifera Chalk Matrix (or Ieru-Chim Ammonite Matrix) with [1] Rock Hammer.',
      objectiveKind: 'sample_outcrop',
      targetIds: ['wahgi_foraminifera_matrix', 'ieru_chim_ammonite_matrix', 'mullens_echinoid_bivalve_bed'],
      targetCount: 1,
      rewardXP: 360,
      rewardDarts: 6,
      rewardTimber: 4,
      rewardStone: 5,
    },
    {
      id: 'ero_png_holaster',
      regionId: 'eromanga_winton',
      title: 'PNG: Rudist Reefs, Urchins & Bivalves',
      description: 'Survey Mullens Harbour & Wapenamanda reef shallows to scan cone-shaped Rudist Bivalves, Holaster Sea Urchins, or Lamellibranch Bivalves.',
      objectiveKind: 'scan_species',
      targetIds: ['rudist_bivalve', 'holaster_urchin', 'lamellibranch_bivalve'],
      targetCount: 2,
      rewardXP: 340,
      rewardDarts: 5,
      rewardTimber: 4,
      rewardStone: 4,
    },
    {
      id: 'ero_png_shelf_fish',
      regionId: 'eromanga_winton',
      title: 'PNG: Cretaceous Shelf Fish Schools',
      description: 'Scan schooling silver-blue PNG Cretaceous Shelf Fish gliding across Papua New Guinea’s submerged northern coral-tuff shelf.',
      objectiveKind: 'scan_species',
      targetIds: ['png_shelf_fish'],
      targetCount: 2,
      rewardXP: 320,
      rewardDarts: 5,
      rewardTimber: 4,
      rewardStone: 3,
    },
    {
      id: 'ero_capture_qld',
      regionId: 'eromanga_winton',
      title: 'Cretaceous Australia Transfer',
      description: 'Tranquilize & Gate-Capture any Cretaceous Australia species across WA, NT, QLD, SA, NSW, or VIC.',
      objectiveKind: 'tranq_capture',
      targetIds: [
        'broome_stegosaur',
        'umoonasaurus',
        'tenuicruris',
        'haliskia',
        'platypterygius',
        'kronosaurus',
        'diamantinasaurus',
        'fostoria',
        'weewarrasaurus',
        'lightning_claw',
        'minmi',
        'steropodon',
        'eromanga_ammonite',
        'leaellynasaura',
        'qantassaurus',
        'timimus',
        'koolasuchus',
        'strzelecki_megaraptorid',
        'victorian_carcharodontosaur',
        'southern_raptor',
        'bishops_whitmorei',
      ],
      targetCount: 1,
      rewardXP: 460,
      rewardDarts: 8,
      rewardTimber: 5,
      rewardStone: 5,
      badgeId: 'badge_eromanga',
      badgeTitle: '7-State Cretaceous Australia Explorer',
    },
  ],

  golmayo_basin: [
    {
      id: 'gol_scan_magna',
      regionId: 'golmayo_basin',
      title: 'Thumb-Spiked Iguanodontian',
      description: 'Scan a 9.5m Magnamanus soriaensis in the Spanish Weichselia fern floodplains.',
      objectiveKind: 'scan_species',
      targetIds: ['magnamanus'],
      targetCount: 1,
      rewardXP: 230,
      rewardDarts: 5,
      rewardTimber: 4,
      rewardStone: 2,
    },
    {
      id: 'gol_sample_thumb',
      regionId: 'golmayo_basin',
      title: 'Soria Pollex Limestone',
      description: 'Sample the Golmayo Limestone Forelimb Slab outcrop.',
      objectiveKind: 'sample_outcrop',
      targetIds: ['golmayo_thumb_matrix'],
      targetCount: 1,
      rewardXP: 245,
      rewardDarts: 5,
      rewardTimber: 3,
      rewardStone: 5,
    },
    {
      id: 'gol_capture_magna',
      regionId: 'golmayo_basin',
      title: 'Cameros Basin Transfer',
      description: 'Tranquilize and Gate-Capture a Magnamanus soriaensis.',
      objectiveKind: 'tranq_capture',
      targetIds: ['magnamanus'],
      targetCount: 1,
      rewardXP: 370,
      rewardDarts: 7,
      rewardTimber: 5,
      rewardStone: 4,
      badgeId: 'badge_golmayo',
      badgeTitle: 'Iberian Floodplain Scout',
    },
  ],

  zealandia: [
    {
      id: 'zea_marine_reptiles',
      regionId: 'zealandia',
      title: 'Submerged Shelf Marine Giants',
      description: 'Scan Taniwhasaurus, Moanasaurus, or filter-feeding Alexandronectes patrolling the submerged Zealandia shelf.',
      objectiveKind: 'scan_species',
      targetIds: ['taniwhasaurus', 'moanasaurus', 'alexandronectes'],
      targetCount: 2,
      rewardXP: 320,
      rewardDarts: 6,
      rewardTimber: 4,
      rewardStone: 3,
    },
    {
      id: 'zea_seabed_diving',
      regionId: 'zealandia',
      title: 'Conway & Kahuitara Seabed Diving',
      description: 'Dive and Rock-Hammer submerged Conway Marine Bed, Okarahia Sandstone Shelf, or Kahuitara Tuff Reef for marine-transition fossils.',
      objectiveKind: 'sample_outcrop',
      targetIds: ['conway_marine_bed', 'okarahia_sandstone_shelf', 'kahuitara_tuff_reef'],
      targetCount: 2,
      rewardXP: 340,
      rewardDarts: 6,
      rewardTimber: 4,
      rewardStone: 5,
    },
    {
      id: 'zea_rare_island_fauna',
      regionId: 'zealandia',
      title: 'Rare Gondwanan Upland Dinosaurs',
      description: 'Locate and scan a rare New Zealand Armored Ankylosaur, Mangahouanga Ornithopod, or Coastal Pterosaur on forested island uplands.',
      objectiveKind: 'scan_species',
      targetIds: ['nz_ankylosaur', 'mangahouanga_ornithopod', 'mangahouanga_pterosaur'],
      targetCount: 1,
      rewardXP: 360,
      rewardDarts: 6,
      rewardTimber: 5,
      rewardStone: 4,
    },
    {
      id: 'zea_nc_reemergence',
      regionId: 'zealandia',
      title: 'New Caledonia Post-Cretaceous Uplift',
      description: 'Toggle to Northern Zealandia: New Caledonia (~35–20 Ma Uplift) via [M] Map and sample the Re-Emergence Flora & Soil Matrix.',
      objectiveKind: 'sample_outcrop',
      targetIds: ['nc_reemergence_flora_matrix'],
      targetCount: 1,
      rewardXP: 350,
      rewardDarts: 6,
      rewardTimber: 5,
      rewardStone: 4,
    },
    {
      id: 'zea_gate_transfer',
      regionId: 'zealandia',
      title: 'Zealandia Gate Extraction',
      description: 'Tranquilize and Gate-Capture any Zealandia marine reptile or rare Gondwanan island dinosaur.',
      objectiveKind: 'tranq_capture',
      targetIds: [
        'taniwhasaurus',
        'moanasaurus',
        'alexandronectes',
        'mangahouanga_pterosaur',
        'nz_ankylosaur',
        'mangahouanga_ornithopod',
      ],
      targetCount: 1,
      rewardXP: 440,
      rewardDarts: 8,
      rewardTimber: 6,
      rewardStone: 5,
      badgeId: 'badge_zealandia',
      badgeTitle: 'Zealandia Marine & Gondwana Explorer',
    },
  ],

  solomon_islands: [
    {
      id: 'sol_plankton_blooms',
      regionId: 'solomon_islands',
      title: 'Cretaceous Pelagic Plankton Web',
      description: 'Scan 3 deep-ocean microfossil & plankton blooms (Radiolaria, Coccolithophores, Foraminifera, or Diatoms & Silicoflagellates).',
      objectiveKind: 'scan_species',
      targetIds: [
        'radiolarian_bloom',
        'coccolithophore_bloom',
        'foraminifera_cluster',
        'diatom_silicoflagellate',
      ],
      targetCount: 3,
      rewardXP: 280,
      rewardDarts: 5,
      rewardTimber: 4,
      rewardStone: 4,
    },
    {
      id: 'sol_pelagic_facies',
      regionId: 'solomon_islands',
      title: 'Malaita Mudstone & Chert Ooze',
      description: 'Dive to the seabed and Rock-Hammer Malaita Radiolarian Mudstone and Pelagic Limestone with Chert.',
      objectiveKind: 'sample_outcrop',
      targetIds: ['malaita_radiolarian_mudstone', 'solomon_chert_limestone'],
      targetCount: 2,
      rewardXP: 320,
      rewardDarts: 6,
      rewardTimber: 5,
      rewardStone: 5,
    },
    {
      id: 'sol_terranes_tuff',
      regionId: 'solomon_islands',
      title: 'Volcanic Tuff & MORB Terranes',
      description: 'Sample a fine-grained Makira Volcanic Tuffaceous Bed or South Solomon MORB Pillow Basalt outcrop.',
      objectiveKind: 'sample_outcrop',
      targetIds: ['makira_tuffaceous_bed', 'south_solomon_morb_pillow'],
      targetCount: 1,
      rewardXP: 300,
      rewardDarts: 5,
      rewardTimber: 4,
      rewardStone: 6,
    },
    {
      id: 'sol_pelagic_fauna',
      regionId: 'solomon_islands',
      title: 'Open-Ocean Pelagic Macrofauna',
      description: 'Scan 2 Cretaceous pelagic ammonites or oceanic bony fish across the Solomon terranes.',
      objectiveKind: 'scan_species',
      targetIds: ['chimbuites_ammonite', 'turonian_ammonite', 'png_shelf_fish'],
      targetCount: 2,
      rewardXP: 390,
      rewardDarts: 7,
      rewardTimber: 5,
      rewardStone: 5,
      badgeId: 'badge_solomon',
      badgeTitle: 'Solomon Pelagic Oceanographer',
    },
  ],

  patagonia_neuquen: [
    {
      id: 'pat_scan_titans',
      regionId: 'patagonia_neuquen',
      title: 'Gondwanan Giants of Neuquén',
      description: 'Scan Argentinosaurus, Giganotosaurus, Buitreraptor, or terrestrial crocodyliform Araripesuchus.',
      objectiveKind: 'scan_species',
      targetIds: ['argentinosaurus', 'giganotosaurus', 'buitreraptor', 'araripesuchus'],
      targetCount: 3,
      rewardXP: 320,
      rewardDarts: 6,
      rewardTimber: 4,
      rewardStone: 4,
    },
    {
      id: 'pat_sample_huincul',
      regionId: 'patagonia_neuquen',
      title: 'Huincul & Candeleros Bonebeds',
      description: 'Sample the Huincul Titan Bonebed and La Buitrera Aeolian Sandstone with your Rock Hammer.',
      objectiveKind: 'sample_outcrop',
      targetIds: ['patagonia_huincul_bonebed', 'candeleros_buitrera_sandstone'],
      targetCount: 2,
      rewardXP: 340,
      rewardDarts: 6,
      rewardTimber: 5,
      rewardStone: 5,
    },
    {
      id: 'pat_capture_south',
      regionId: 'patagonia_neuquen',
      title: 'South Atlantic Rift Transfer',
      description: 'Tranquilize and Gate-Capture a Patagonian giant or Buitreraptor / Araripesuchus specimen.',
      objectiveKind: 'tranq_capture',
      targetIds: ['argentinosaurus', 'giganotosaurus', 'buitreraptor', 'araripesuchus'],
      targetCount: 1,
      rewardXP: 450,
      rewardDarts: 9,
      rewardTimber: 6,
      rewardStone: 5,
      badgeId: 'badge_patagonia',
      badgeTitle: 'Neuquén Titan Paleontologist',
    },
  ],

  anacleto_patagonia: [
    {
      id: 'ana_scan_abelisaur',
      regionId: 'anacleto_patagonia',
      title: 'Abelisaur of the Anacleto Floodplain',
      description: 'Bio-Scan Abelisaurus comahuensis stalking across the braided Patagonian floodplains.',
      objectiveKind: 'scan_species',
      targetIds: ['abelisaurus'],
      targetCount: 1,
      rewardXP: 320,
      rewardDarts: 6,
      rewardTimber: 4,
      rewardStone: 4,
    },
    {
      id: 'ana_sample_outcrop',
      regionId: 'anacleto_patagonia',
      title: 'Anacleto Terracotta Skull Sandstone',
      description: 'Sample the Anacleto skull sandstone outcrop with your Rock Hammer.',
      objectiveKind: 'sample_outcrop',
      targetIds: ['anacleto_abelisaur_skull_bed'],
      targetCount: 1,
      rewardXP: 300,
      rewardDarts: 5,
      rewardTimber: 5,
      rewardStone: 5,
      badgeId: 'badge_anacleto',
      badgeTitle: 'Anacleto Gondwana Field Scout',
    },
  ],

  laramidia_cedar_mountain: [
    {
      id: 'lar_scan_abydo_acantho',
      regionId: 'laramidia_cedar_mountain',
      title: 'Laramidia Seaway Giants & Nodosaurs',
      description: 'Bio-Scan Abydosaurus mcintoshi (Cedar Mtn ~104.5 Ma) and Acantholipan gonzalezi (Pen FM ~84 Ma).',
      objectiveKind: 'scan_species',
      targetIds: ['abydosaurus', 'acantholipan'],
      targetCount: 2,
      rewardXP: 380,
      rewardDarts: 7,
      rewardTimber: 5,
      rewardStone: 5,
    },
    {
      id: 'lar_sample_quarries',
      regionId: 'laramidia_cedar_mountain',
      title: 'Cedar Mountain & Coahuila Horizons',
      description: 'Sample the Cedar Mountain Sauropod Quarry and Coahuila Pen Nodosaur Marl.',
      objectiveKind: 'sample_outcrop',
      targetIds: ['cedar_mtn_abydosaurus_quarry', 'coahuila_acantholipan_marl'],
      targetCount: 2,
      rewardXP: 360,
      rewardDarts: 6,
      rewardTimber: 6,
      rewardStone: 5,
      badgeId: 'badge_laramidia',
      badgeTitle: 'Laramidia Stratigraphic Surveyor',
    },
  ],

  folkestone_chalk_uk: [
    {
      id: 'folk_scan_acanthopholis',
      regionId: 'folkestone_chalk_uk',
      title: 'Chalk Cliffs Nodosaur',
      description: 'Bio-Scan Acanthopholis horrida browsing along the Kent greensand terraces.',
      objectiveKind: 'scan_species',
      targetIds: ['acanthopholis'],
      targetCount: 1,
      rewardXP: 320,
      rewardDarts: 6,
      rewardTimber: 4,
      rewardStone: 4,
    },
    {
      id: 'folk_sample_outcrop',
      regionId: 'folkestone_chalk_uk',
      title: 'Folkestone Greensand Scute Bed',
      description: 'Sample the Folkestone Greensand Scute Bed with your Rock Hammer.',
      objectiveKind: 'sample_outcrop',
      targetIds: ['folkestone_scute_marl'],
      targetCount: 1,
      rewardXP: 310,
      rewardDarts: 5,
      rewardTimber: 5,
      rewardStone: 5,
      badgeId: 'badge_folkestone',
      badgeTitle: 'Kent Chalk Coast Surveyor',
    },
  ],

  two_medicine_landslide_butte: [
    {
      id: 'tmlb_scan_achelousaurus',
      regionId: 'two_medicine_landslide_butte',
      title: 'Landslide Butte Centrosaurid',
      description: 'Bio-Scan Achelousaurus horneri roaming the Upper Campanian badlands.',
      objectiveKind: 'scan_species',
      targetIds: ['achelousaurus'],
      targetCount: 1,
      rewardXP: 330,
      rewardDarts: 6,
      rewardTimber: 4,
      rewardStone: 4,
    },
    {
      id: 'tmlb_sample_outcrop',
      regionId: 'two_medicine_landslide_butte',
      title: 'Landslide Butte Nasal-Boss Quarry',
      description: 'Sample the Landslide Butte Nasal-Boss Quarry with your Rock Hammer.',
      objectiveKind: 'sample_outcrop',
      targetIds: ['landslide_butte_boss_quarry'],
      targetCount: 1,
      rewardXP: 320,
      rewardDarts: 5,
      rewardTimber: 5,
      rewardStone: 5,
      badgeId: 'badge_landslide_butte',
      badgeTitle: 'Two Medicine Centrosaur Scout',
    },
  ],

  two_medicine_bynum: [
    {
      id: 'tmb_scan_acristavus',
      regionId: 'two_medicine_bynum',
      title: 'Crestless Hadrosaur of Choteau',
      description: 'Bio-Scan Acristavus gagslarsoni grazing across the Bynum coastal floodplain.',
      objectiveKind: 'scan_species',
      targetIds: ['acristavus'],
      targetCount: 1,
      rewardXP: 330,
      rewardDarts: 6,
      rewardTimber: 4,
      rewardStone: 4,
    },
    {
      id: 'tmb_sample_outcrop',
      regionId: 'two_medicine_bynum',
      title: 'Bynum Uncrested Skull Mudstone',
      description: 'Sample the Bynum Uncrested Skull Mudstone outcrop with your Rock Hammer.',
      objectiveKind: 'sample_outcrop',
      targetIds: ['bynum_acristavus_skull_bed'],
      targetCount: 1,
      rewardXP: 320,
      rewardDarts: 5,
      rewardTimber: 5,
      rewardStone: 5,
      badgeId: 'badge_bynum',
      badgeTitle: 'Choteau Floodplain Paleontologist',
    },
  ],

  hell_creek_garfield: [
    {
      id: 'hcg_scan_acheroraptor',
      regionId: 'hell_creek_garfield',
      title: 'Hell Creek Plumed Hunter',
      description: 'Bio-Scan Acheroraptor temertyorum darting through Garfield County ferns.',
      objectiveKind: 'scan_species',
      targetIds: ['acheroraptor'],
      targetCount: 1,
      rewardXP: 340,
      rewardDarts: 6,
      rewardTimber: 4,
      rewardStone: 4,
    },
    {
      id: 'hcg_sample_outcrop',
      regionId: 'hell_creek_garfield',
      title: 'Hell Creek Maxilla Sandstone',
      description: 'Sample the Hell Creek Maxilla Sandstone outcrop with your Rock Hammer.',
      objectiveKind: 'sample_outcrop',
      targetIds: ['hell_creek_acheroraptor_channel'],
      targetCount: 1,
      rewardXP: 330,
      rewardDarts: 5,
      rewardTimber: 5,
      rewardStone: 5,
      badgeId: 'badge_hell_creek_garfield',
      badgeTitle: 'Garfield County Maastrichtian Tracker',
    },
  ],

  antlers_atoka_ok: [
    {
      id: 'aao_scan_acrocanthosaurus',
      regionId: 'antlers_atoka_ok',
      title: 'High-Spined Bayou Apex',
      description: 'Bio-Scan Acrocanthosaurus atokensis stalking the Atoka cypress swamps.',
      objectiveKind: 'scan_species',
      targetIds: ['acrocanthosaurus'],
      targetCount: 1,
      rewardXP: 380,
      rewardDarts: 7,
      rewardTimber: 5,
      rewardStone: 5,
    },
    {
      id: 'aao_sample_outcrop',
      regionId: 'antlers_atoka_ok',
      title: 'Atoka Neural-Spine Sandstone',
      description: 'Sample the Atoka Neural-Spine Sandstone outcrop with your Rock Hammer.',
      objectiveKind: 'sample_outcrop',
      targetIds: ['atoka_acro_spine_quarry'],
      targetCount: 1,
      rewardXP: 350,
      rewardDarts: 6,
      rewardTimber: 5,
      rewardStone: 5,
      badgeId: 'badge_antlers_atoka',
      badgeTitle: 'Antlers Bayou Apex Explorer',
    },
  ],

  paso_cordova_argentina: [
    {
      id: 'pca_scan_achillesaurus',
      regionId: 'paso_cordova_argentina',
      title: 'Runner of Bajo de la Carpa',
      description: 'Bio-Scan Achillesaurus manazzonei sprinting across Patagonian river flats.',
      objectiveKind: 'scan_species',
      targetIds: ['achillesaurus'],
      targetCount: 1,
      rewardXP: 325,
      rewardDarts: 6,
      rewardTimber: 4,
      rewardStone: 4,
    },
    {
      id: 'pca_sample_outcrop',
      regionId: 'paso_cordova_argentina',
      title: 'Paso Córdova Tarsal Sandstone',
      description: 'Sample the Paso Córdova Tarsal Sandstone outcrop with your Rock Hammer.',
      objectiveKind: 'sample_outcrop',
      targetIds: ['paso_cordova_alvarezsaur_bed'],
      targetCount: 1,
      rewardXP: 315,
      rewardDarts: 5,
      rewardTimber: 5,
      rewardStone: 5,
      badgeId: 'badge_paso_cordova',
      badgeTitle: 'Río Negro Alvarezsaur Scout',
    },
  ],

  burkhant_dornogovi_mn: [
    {
      id: 'bdm_scan_achillobator',
      regionId: 'burkhant_dornogovi_mn',
      title: 'Giant Raptor of Bayan Shireh',
      description: 'Bio-Scan Achillobator giganticus patrolling the meandering Burkhant plains.',
      objectiveKind: 'scan_species',
      targetIds: ['achillobator'],
      targetCount: 1,
      rewardXP: 360,
      rewardDarts: 7,
      rewardTimber: 5,
      rewardStone: 5,
    },
    {
      id: 'bdm_sample_outcrop',
      regionId: 'burkhant_dornogovi_mn',
      title: 'Burkhant Sickle-Claw Sandstone',
      description: 'Sample the Burkhant Sickle-Claw Sandstone outcrop with your Rock Hammer.',
      objectiveKind: 'sample_outcrop',
      targetIds: ['burkhant_achillobator_bed'],
      targetCount: 1,
      rewardXP: 340,
      rewardDarts: 6,
      rewardTimber: 5,
      rewardStone: 5,
      badgeId: 'badge_burkhant',
      badgeTitle: 'Bayan Shireh Apex Paleontologist',
    },
  ],

  abdrant_nuru_gobi: [
    {
      id: 'ang_scan_abdarainurus',
      regionId: 'abdrant_nuru_gobi',
      title: 'Caudal-Ridged Gobi Titanosaur',
      description: 'Bio-Scan Abdarainurus barsboldi browsing the Alagteeg braided floodplains.',
      objectiveKind: 'scan_species',
      targetIds: ['abdarainurus'],
      targetCount: 1,
      rewardXP: 365,
      rewardDarts: 7,
      rewardTimber: 5,
      rewardStone: 5,
    },
    {
      id: 'ang_sample_outcrop',
      regionId: 'abdrant_nuru_gobi',
      title: 'Abdrant Nuru Caudal Ridge Quarry',
      description: 'Sample the Abdrant Nuru Caudal Ridge Quarry with your Rock Hammer.',
      objectiveKind: 'sample_outcrop',
      targetIds: ['abdrant_caudal_quarry'],
      targetCount: 1,
      rewardXP: 345,
      rewardDarts: 6,
      rewardTimber: 5,
      rewardStone: 5,
      badgeId: 'badge_abdrant_nuru',
      badgeTitle: 'Gobi Titanosaur Surveyor',
    },
  ],

  antarctica_james_ross: [
    {
      id: 'ant_polar_fauna',
      regionId: 'antarctica_james_ross',
      title: 'Polar Nothofagus Archipelago',
      description: 'Scan 3 Antarctic species: Antarctopelta, Imperobator, Trinisaura, or early waterfowl Vegavis.',
      objectiveKind: 'scan_species',
      targetIds: ['antarctopelta', 'imperobator', 'trinisaura', 'vegavis'],
      targetCount: 3,
      rewardXP: 320,
      rewardDarts: 6,
      rewardTimber: 4,
      rewardStone: 4,
    },
    {
      id: 'ant_sample_snow_hill',
      regionId: 'antarctica_james_ross',
      title: 'Snow Hill & Santa Marta Concretions',
      description: 'Chip Snow Hill Sandstone Concretions and the Santa Marta Polar Flora Bed.',
      objectiveKind: 'sample_outcrop',
      targetIds: ['antarctica_snow_hill_bed', 'santa_marta_nothofagus_bed'],
      targetCount: 2,
      rewardXP: 340,
      rewardDarts: 6,
      rewardTimber: 5,
      rewardStone: 5,
    },
    {
      id: 'ant_capture_polar',
      regionId: 'antarctica_james_ross',
      title: 'Weddell–Gondwana Polar Rescue',
      description: 'Tranquilize and Gate-Capture an Antarctic polar dinosaur, Vegavis, or Kaikaifilu marine reptile.',
      objectiveKind: 'tranq_capture',
      targetIds: ['antarctopelta', 'imperobator', 'trinisaura', 'vegavis', 'kaikaifilu', 'alexandronectes'],
      targetCount: 1,
      rewardXP: 440,
      rewardDarts: 8,
      rewardTimber: 6,
      rewardStone: 5,
      badgeId: 'badge_antarctica',
      badgeTitle: 'James Ross Polar Explorer',
    },
  ],

  wa_gingin_miria: [
    {
      id: 'wa_tethys_chalk',
      regionId: 'wa_gingin_miria',
      title: 'Eastern Tethys Chalk Micro-Web',
      description: 'Scan Inoceramus clams, Coccolithophore blooms, straight Miria ammonites, or Dimitobelus belemnites.',
      objectiveKind: 'scan_species',
      targetIds: ['inoceramus_clam', 'coccolithophore_bloom', 'miria_ammonite', 'png_belemnite'],
      targetCount: 3,
      rewardXP: 300,
      rewardDarts: 5,
      rewardTimber: 4,
      rewardStone: 4,
    },
    {
      id: 'wa_sample_marl',
      regionId: 'wa_gingin_miria',
      title: 'Gingin Chalk & Miria Marl Cores',
      description: 'Sample both the Miria Marl Cephalopod Seam and Molecap Greensand & Inoceramus Chalk.',
      objectiveKind: 'sample_outcrop',
      targetIds: ['wa_miria_marl_bed', 'gingin_greensand_bed'],
      targetCount: 2,
      rewardXP: 330,
      rewardDarts: 6,
      rewardTimber: 4,
      rewardStone: 5,
    },
    {
      id: 'wa_marine_reptiles',
      regionId: 'wa_gingin_miria',
      title: 'Chalk Sea Apex Reptiles',
      description: 'Scan Kronosaurus, Platypterygius, Umoonasaurus, or soaring coastal Haliskia.',
      objectiveKind: 'scan_species',
      targetIds: ['kronosaurus', 'platypterygius', 'umoonasaurus', 'haliskia'],
      targetCount: 2,
      rewardXP: 410,
      rewardDarts: 8,
      rewardTimber: 5,
      rewardStone: 5,
      badgeId: 'badge_wa_chalk',
      badgeTitle: 'Eastern Tethys Chalk Diver',
    },
  ],

  tasman_rift_92ma: [
    {
      id: 'tas_rift_marine',
      regionId: 'tasman_rift_92ma',
      title: 'Tasman Spreading Graben Patrol',
      description: 'Scan Taniwhasaurus, Alexandronectes, Platypterygius, or a coastal Lord Howe pterosaur.',
      objectiveKind: 'scan_species',
      targetIds: ['taniwhasaurus', 'alexandronectes', 'platypterygius', 'mangahouanga_pterosaur'],
      targetCount: 2,
      rewardXP: 320,
      rewardDarts: 6,
      rewardTimber: 4,
      rewardStone: 4,
    },
    {
      id: 'tas_sample_basalt',
      regionId: 'tasman_rift_92ma',
      title: 'Horst Basalt & Lord Howe Margin',
      description: 'Sample the Tasman Rift Horst Basalt & Rudist Crust and Lord Howe Margin Siltstone.',
      objectiveKind: 'sample_outcrop',
      targetIds: ['tasman_rift_basalt_bed', 'lord_howe_shelf_matrix'],
      targetCount: 2,
      rewardXP: 340,
      rewardDarts: 6,
      rewardTimber: 5,
      rewardStone: 5,
    },
    {
      id: 'tas_capture_rift',
      regionId: 'tasman_rift_92ma',
      title: '90 Ma Seafloor Rift Extraction',
      description: 'Tranquilize and Gate-Capture any Tasman Rift marine reptile or Lord Howe pterosaur.',
      objectiveKind: 'tranq_capture',
      targetIds: ['taniwhasaurus', 'alexandronectes', 'platypterygius', 'mangahouanga_pterosaur'],
      targetCount: 1,
      rewardXP: 430,
      rewardDarts: 8,
      rewardTimber: 6,
      rewardStone: 5,
      badgeId: 'badge_tasman_rift',
      badgeTitle: 'Tasman Rift Geophysicist',
    },
  ],

  north_panthalassa_beringia: [
    {
      id: 'ber_arctic_fauna',
      regionId: 'north_panthalassa_beringia',
      title: '76° N Polar Dinosaur Survey',
      description: 'Scan Pachyrhinosaurus perotorum, Arctic tyrannosaur Nanuqsaurus, Ugrunaaluk, or diving Hesperornis.',
      objectiveKind: 'scan_species',
      targetIds: ['pachyrhinosaurus_perotorum', 'nanuqsaurus', 'ugrunaaluk', 'hesperornis'],
      targetCount: 3,
      rewardXP: 320,
      rewardDarts: 6,
      rewardTimber: 4,
      rewardStone: 4,
    },
    {
      id: 'ber_sample_prince',
      regionId: 'north_panthalassa_beringia',
      title: 'Prince Creek & Nanushuk Strata',
      description: 'Sample the Prince Creek Polar Bonebed and Nanushuk Coastal Coal & Ammonite Bed.',
      objectiveKind: 'sample_outcrop',
      targetIds: ['beringia_prince_creek_bed', 'nanushuk_panthalassa_matrix'],
      targetCount: 2,
      rewardXP: 340,
      rewardDarts: 6,
      rewardTimber: 5,
      rewardStone: 5,
    },
    {
      id: 'ber_capture_arctic',
      regionId: 'north_panthalassa_beringia',
      title: 'Beringia Land-Bridge Transfer',
      description: 'Tranquilize and Gate-Capture a high-Arctic Beringia dinosaur or Hesperornis.',
      objectiveKind: 'tranq_capture',
      targetIds: ['pachyrhinosaurus_perotorum', 'nanuqsaurus', 'ugrunaaluk', 'hesperornis'],
      targetCount: 1,
      rewardXP: 440,
      rewardDarts: 8,
      rewardTimber: 6,
      rewardStone: 5,
      badgeId: 'badge_beringia',
      badgeTitle: 'Arctic Beringia Pathfinder',
    },
  ],

  // =========================================================================
  // JURASSIC
  // =========================================================================
  morrison_split_mountain: [
    {
      id: 'mor_scan_icons',
      regionId: 'morrison_split_mountain',
      title: 'Jurassic Giants & Plates',
      description: 'Scan Allosaurus, Stegosaurus, and a Morrison sauropod (Supersaurus / Brachiosaurus).',
      objectiveKind: 'scan_species',
      targetIds: ['allosaurus', 'stegosaurus', 'supersaurus', 'brachiosaurus', 'diplodocus', 'camarasaurus'],
      targetCount: 2,
      rewardXP: 270,
      rewardDarts: 6,
      rewardTimber: 4,
      rewardStone: 3,
    },
    {
      id: 'mor_sample_logjam',
      regionId: 'morrison_split_mountain',
      title: 'Brushy Basin Bonebed Matrix',
      description: 'Chip the Brushy Basin Sauropod Bonebed with your Rock Hammer.',
      objectiveKind: 'sample_outcrop',
      targetIds: ['morrison_titan_logjam'],
      targetCount: 1,
      rewardXP: 250,
      rewardDarts: 5,
      rewardTimber: 4,
      rewardStone: 5,
    },
    {
      id: 'mor_capture_stego',
      regionId: 'morrison_split_mountain',
      title: 'Split Mountain Gate Transfer',
      description: 'Tranquilize and Gate-Capture a Stegosaurus, Allosaurus, or Morrison sauropod.',
      objectiveKind: 'tranq_capture',
      targetIds: ['stegosaurus', 'allosaurus', 'ceratosaurus', 'camarasaurus', 'diplodocus', 'supersaurus', 'brachiosaurus'],
      targetCount: 1,
      rewardXP: 400,
      rewardDarts: 8,
      rewardTimber: 6,
      rewardStone: 4,
      badgeId: 'badge_morrison',
      badgeTitle: 'Morrison Quarry Marshal',
    },
  ],

  shaximiao_sichuan: [
    {
      id: 'shx_scan_mamenchi',
      regionId: 'shaximiao_sichuan',
      title: 'Neck Reaching the Canopy',
      description: 'Scan Mamenchisaurus sanjiangensis browsing the Sichuan Araucaria valleys.',
      objectiveKind: 'scan_species',
      targetIds: ['mamenchisaurus'],
      targetCount: 1,
      rewardXP: 250,
      rewardDarts: 5,
      rewardTimber: 4,
      rewardStone: 2,
    },
    {
      id: 'shx_sample_cervical',
      regionId: 'shaximiao_sichuan',
      title: 'Upper Shaximiao Cervical Bed',
      description: 'Sample the Upper Shaximiao Cervical Matrix outcrop.',
      objectiveKind: 'sample_outcrop',
      targetIds: ['shaximiao_cervical_slab'],
      targetCount: 1,
      rewardXP: 260,
      rewardDarts: 5,
      rewardTimber: 3,
      rewardStone: 5,
    },
    {
      id: 'shx_capture_mamenchi',
      regionId: 'shaximiao_sichuan',
      title: 'Titan Neck Gate Transport',
      description: 'Sedate with Heavy Tranq Darts and Gate-Capture a Mamenchisaurus.',
      objectiveKind: 'tranq_capture',
      targetIds: ['mamenchisaurus'],
      targetCount: 1,
      rewardXP: 430,
      rewardDarts: 8,
      rewardTimber: 6,
      rewardStone: 4,
      badgeId: 'badge_shaximiao',
      badgeTitle: 'Sichuan Sauropod Keeper',
    },
  ],

  solnhofen_lagoons: [
    {
      id: 'sol_scan_trio',
      regionId: 'solnhofen_lagoons',
      title: 'Plattenkalk Island Flyers',
      description: 'Scan Archaeopteryx and Rhamphorhynchus (or Mesolimulus) across the coral lagoons.',
      objectiveKind: 'scan_species',
      targetIds: ['archaeopteryx', 'rhamphorhynchus', 'mesolimulus'],
      targetCount: 2,
      rewardXP: 250,
      rewardDarts: 5,
      rewardTimber: 4,
      rewardStone: 2,
    },
    {
      id: 'sol_sample_litho',
      regionId: 'solnhofen_lagoons',
      title: 'Lithographic Wing Impression',
      description: 'Split the Solnhofen Lithographic Slab with the Rock Hammer.',
      objectiveKind: 'sample_outcrop',
      targetIds: ['solnhofen_litho_slab'],
      targetCount: 1,
      rewardXP: 260,
      rewardDarts: 5,
      rewardTimber: 3,
      rewardStone: 5,
    },
    {
      id: 'sol_capture_arch',
      regionId: 'solnhofen_lagoons',
      title: 'Urvogel Sanctuary Transfer',
      description: 'Tranquilize and Gate-Capture an Archaeopteryx or Rhamphorhynchus.',
      objectiveKind: 'tranq_capture',
      targetIds: ['archaeopteryx', 'rhamphorhynchus', 'mesolimulus'],
      targetCount: 1,
      rewardXP: 360,
      rewardDarts: 7,
      rewardTimber: 5,
      rewardStone: 4,
      badgeId: 'badge_solnhofen',
      badgeTitle: 'Plattenkalk Archipelago Ace',
    },
  ],

  // =========================================================================
  // TRIASSIC
  // =========================================================================
  chinle_painted_desert: [
    {
      id: 'ch_scan_triassic',
      regionId: 'chinle_painted_desert',
      title: 'Dawn of the Dinosaurs',
      description: 'Scan Coelophysis and Desmatosuchus (or Postosuchus) in the Painted Desert.',
      objectiveKind: 'scan_species',
      targetIds: ['coelophysis', 'desmatosuchus', 'postosuchus', 'adelobasileus'],
      targetCount: 2,
      rewardXP: 250,
      rewardDarts: 5,
      rewardTimber: 4,
      rewardStone: 2,
    },
    {
      id: 'ch_sample_quartz',
      regionId: 'chinle_painted_desert',
      title: 'Petrified Araucarioxylon Quartz',
      description: 'Sample the Blue Mesa Agate & Osteoderm Slab with [5] Rock Hammer.',
      objectiveKind: 'sample_outcrop',
      targetIds: ['chinle_petrified_matrix'],
      targetCount: 1,
      rewardXP: 245,
      rewardDarts: 5,
      rewardTimber: 3,
      rewardStone: 5,
    },
    {
      id: 'ch_capture_triassic',
      regionId: 'chinle_painted_desert',
      title: 'Norian Gate Extraction',
      description: 'Tranquilize and Gate-Capture a Coelophysis or Desmatosuchus.',
      objectiveKind: 'tranq_capture',
      targetIds: ['coelophysis', 'desmatosuchus', 'postosuchus'],
      targetCount: 1,
      rewardXP: 370,
      rewardDarts: 7,
      rewardTimber: 5,
      rewardStone: 4,
      badgeId: 'badge_chinle',
      badgeTitle: 'Chinle Painted Mesa Ranger',
    },
  ],

  // =========================================================================
  // PERMIAN
  // =========================================================================
  cutler_permian: [
    {
      id: 'cut_scan_synapsid',
      regionId: 'cutler_permian',
      title: 'Permian Sailbacks & Sharks',
      description: 'Scan Dimetrodon, Edaphosaurus, or Diplocaulus across the Cutler red-beds.',
      objectiveKind: 'scan_species',
      targetIds: ['dimetrodon', 'edaphosaurus', 'diplocaulus', 'eryops', 'orthacanthus'],
      targetCount: 2,
      rewardXP: 250,
      rewardDarts: 5,
      rewardTimber: 4,
      rewardStone: 2,
    },
    {
      id: 'cut_sample_halgaito',
      regionId: 'cutler_permian',
      title: 'Halgaito Shark & Sailback Bed',
      description: 'Sample the Halgaito Shale outcrop using your Rock Hammer.',
      objectiveKind: 'sample_outcrop',
      targetIds: ['cutler_sailback_matrix'],
      targetCount: 1,
      rewardXP: 230,
      rewardDarts: 5,
      rewardTimber: 3,
      rewardStone: 5,
    },
    {
      id: 'cut_oasis_visit',
      regionId: 'cutler_permian',
      title: 'Calamites Oasis Expedition',
      description: 'Reach the spring-fed Calamites Oasis Tarn.',
      objectiveKind: 'explore_landmark',
      targetIds: ['calamites_oasis'],
      targetCount: 1,
      rewardXP: 190,
      rewardDarts: 4,
      rewardTimber: 4,
      rewardStone: 2,
    },
    {
      id: 'cut_capture_permian',
      regionId: 'cutler_permian',
      title: 'Red-Bed Synapsid Capture',
      description: 'Tranquilize and Gate-Capture a Dimetrodon, Edaphosaurus, or Diplocaulus.',
      objectiveKind: 'tranq_capture',
      targetIds: ['dimetrodon', 'edaphosaurus', 'diplocaulus', 'eryops', 'arthropleura'],
      targetCount: 1,
      rewardXP: 380,
      rewardDarts: 7,
      rewardTimber: 5,
      rewardStone: 4,
      badgeId: 'badge_cutler',
      badgeTitle: 'Pangaean Red-Bed Pioneer',
    },
  ],

  rio_do_rasto_brazil: [
    {
      id: 'rio_scan_amphibians',
      regionId: 'rio_do_rasto_brazil',
      title: 'Gondwanan Ash-Spring Tarns',
      description: 'Scan Bageherpeton and gilled Branchiosaurus in the Brazilian Permian tarns.',
      objectiveKind: 'scan_species',
      targetIds: ['bageherpeton', 'branchiosaurus'],
      targetCount: 2,
      rewardXP: 245,
      rewardDarts: 5,
      rewardTimber: 4,
      rewardStone: 2,
    },
    {
      id: 'rio_sample_jaw',
      regionId: 'rio_do_rasto_brazil',
      title: 'Serra do Cadeado Siltstone',
      description: 'Sample the Rio-Rasto Siltstone Jaw Matrix outcrop.',
      objectiveKind: 'sample_outcrop',
      targetIds: ['rio_rasto_jaw_matrix'],
      targetCount: 1,
      rewardXP: 240,
      rewardDarts: 5,
      rewardTimber: 3,
      rewardStone: 5,
    },
    {
      id: 'rio_capture_bage',
      regionId: 'rio_do_rasto_brazil',
      title: 'Gondwana Specimen Extraction',
      description: 'Tranquilize and Gate-Capture a Bageherpeton longignathus.',
      objectiveKind: 'tranq_capture',
      targetIds: ['bageherpeton', 'branchiosaurus'],
      targetCount: 1,
      rewardXP: 360,
      rewardDarts: 7,
      rewardTimber: 5,
      rewardStone: 4,
      badgeId: 'badge_rio_rasto',
      badgeTitle: 'Gondwana Bayou Warden',
    },
  ],

  ediacaran_nilpena: [
    {
      id: 'edi_scan_biota',
      regionId: 'ediacaran_nilpena',
      title: 'Ediacara Microbial Mat Census',
      description: 'Scan soft-bodied Dickinsonia, Tribrachidium, Charniodiscus / Arborea, Spriggina, Kimberella, or Parvancorina on the Precambrian seafloor with [5].',
      objectiveKind: 'scan_species',
      targetIds: ['dickinsonia', 'tribrachidium', 'charniodiscus', 'spriggina', 'kimberella', 'parvancorina'],
      targetCount: 4,
      rewardXP: 320,
      rewardDarts: 0,
      rewardTimber: 4,
      rewardStone: 4,
    },
    {
      id: 'edi_excavate_mat',
      regionId: 'ediacaran_nilpena',
      title: 'Nilpena Sandstone Cast Excavation',
      description: 'Excavate an Ediacaran microbial-mat sandstone cast with [1] Hammer and scan with [5].',
      objectiveKind: 'sample_outcrop',
      targetIds: ['nilpena_dickinsonia_bed', 'ediacara_frond_slab'],
      targetCount: 1,
      rewardXP: 360,
      rewardDarts: 0,
      rewardTimber: 4,
      rewardStone: 6,
      badgeId: 'badge_ediacaran',
      badgeTitle: 'Precambrian Seafloor Pioneer',
    },
  ],

  triassic_hawkesbury: [
    {
      id: 'tri_scan_temnospondyl',
      regionId: 'triassic_hawkesbury',
      title: 'Sydney Basin River Ecology',
      description: 'Scan Paracyclotosaurus, Gosfordia lungfish, Brookvalia fish, or Triassic dragonflies along Dicroidium riverbanks with [5].',
      objectiveKind: 'scan_species',
      targetIds: ['paracyclotosaurus', 'gosfordia', 'brookvalia', 'triassic_dragonfly', 'hawkesbury_archosaur'],
      targetCount: 3,
      rewardXP: 280,
      rewardDarts: 4,
      rewardTimber: 5,
      rewardStone: 4,
    },
    {
      id: 'tri_excavate_shale',
      regionId: 'triassic_hawkesbury',
      title: 'Ashfield Ironstone Nodule Dig',
      description: 'Excavate a Triassic Hawkesbury Sandstone or Ashfield Shale fossil slab with [1] Hammer.',
      objectiveKind: 'sample_outcrop',
      targetIds: ['ashfield_paracyclotosaurus_nodule', 'hawkesbury_dicroidium_slab'],
      targetCount: 1,
      rewardXP: 340,
      rewardDarts: 5,
      rewardTimber: 5,
      rewardStone: 5,
      badgeId: 'badge_triassic_au',
      badgeTitle: 'Hawkesbury Basin Geologist',
    },
  ],

  jurassic_walloon_talbragar: [
    {
      id: 'jur_scan_rhoeto',
      regionId: 'jurassic_walloon_talbragar',
      title: 'Jurassic Conifer Browsers & Lake Fish',
      description: 'Scan Rhoetosaurus brownei and Talbragar Cavenderichthys fish in the volcanic-ash lake with [5].',
      objectiveKind: 'scan_species',
      targetIds: ['rhoetosaurus', 'cavenderichthys'],
      targetCount: 2,
      rewardXP: 300,
      rewardDarts: 4,
      rewardTimber: 5,
      rewardStone: 4,
    },
    {
      id: 'jur_excavate_talbragar',
      regionId: 'jurassic_walloon_talbragar',
      title: 'Talbragar White Fish-Shale Bed',
      description: 'Chip open a Talbragar white tuffaceous fish & Agathis leaf slab with [1] Hammer and scan with [5].',
      objectiveKind: 'sample_outcrop',
      targetIds: ['talbragar_fish_shale', 'walloon_coal_sauropod_bed'],
      targetCount: 1,
      rewardXP: 360,
      rewardDarts: 5,
      rewardTimber: 6,
      rewardStone: 5,
      badgeId: 'badge_jurassic_au',
      badgeTitle: 'Talbragar Ash-Lake Archivist',
    },
  ],

  eocene_tingamarra: [
    {
      id: 'eoc_scan_tingamarra',
      regionId: 'eocene_tingamarra',
      title: 'Dawn of Australian Marsupials & Bats',
      description: 'Scan Kambara, Djarthia murgonensis, and Australonycteris in the greenhouse rainforest with [5].',
      objectiveKind: 'scan_species',
      targetIds: ['kambara', 'djarthia', 'australonycteris', 'tingamarra_turtle', 'tingamarra_wader'],
      targetCount: 3,
      rewardXP: 310,
      rewardDarts: 4,
      rewardTimber: 5,
      rewardStone: 4,
    },
    {
      id: 'eoc_excavate_clay',
      regionId: 'eocene_tingamarra',
      title: 'Murgon Claystone Horizon',
      description: 'Excavate a Tingamarra Early Eocene claystone lens with [1] Hammer and scan with [5].',
      objectiveKind: 'sample_outcrop',
      targetIds: ['tingamarra_murgon_clay_lens', 'boat_mountain_croc_bed'],
      targetCount: 1,
      rewardXP: 350,
      rewardDarts: 5,
      rewardTimber: 5,
      rewardStone: 5,
      badgeId: 'badge_eocene_au',
      badgeTitle: 'Tingamarra Rainforest Naturalist',
    },
  ],

  pleistocene_australia: [
    {
      id: 'ple_scan_megafauna',
      regionId: 'pleistocene_australia',
      title: 'Outback Megafauna Census',
      description: 'Scan Diprotodon, Thylacoleo, Procoptodon, Megalania, and Genyornis across Lake Callabonna with [5].',
      objectiveKind: 'scan_species',
      targetIds: ['diprotodon', 'thylacoleo', 'procoptodon', 'megalania', 'genyornis'],
      targetCount: 4,
      rewardXP: 340,
      rewardDarts: 6,
      rewardTimber: 5,
      rewardStone: 4,
    },
    {
      id: 'ple_excavate_claypan',
      regionId: 'pleistocene_australia',
      title: 'Callabonna Gypsum Bonebed',
      description: 'Excavate a Lake Callabonna gypsum claypan or Darling Downs alluvial megafauna fossil with [1] Hammer.',
      objectiveKind: 'sample_outcrop',
      targetIds: ['callabonna_diprotodon_gypsum', 'darling_downs_megafauna_bed'],
      targetCount: 1,
      rewardXP: 390,
      rewardDarts: 6,
      rewardTimber: 6,
      rewardStone: 6,
      badgeId: 'badge_pleistocene_au',
      badgeTitle: 'Callabonna Megafauna Tracker',
    },
  ],

  suncarved_canyons: [
    {
      id: 'sc_scan_predators',
      regionId: 'suncarved_canyons',
      title: 'Suncarved Apex Predator Survey',
      description: 'Scan Aerosteon, Alpkarakush, Appalachiosaurus, Dentaneosuchus, and Arambourgiania across the canyons with [5].',
      objectiveKind: 'scan_species',
      targetIds: ['aerosteon', 'alpkarakush', 'appalachiosaurus', 'dentaneosuchus', 'arambourgiania'],
      targetCount: 3,
      rewardXP: 380,
      rewardDarts: 6,
      rewardTimber: 6,
      rewardStone: 6,
    },
    {
      id: 'sc_explore_temple_caves',
      regionId: 'suncarved_canyons',
      title: 'Lost Oasis Temple & Deep Caverns',
      description: 'Visit the Lost Oasis Temple and the Aquifer Grotto or Deep Geode Cavern across the desert island.',
      objectiveKind: 'explore_landmark',
      targetIds: ['suncarved_lost_temple', 'suncarved_aquifer_cave', 'suncarved_dry_mineral_cave'],
      targetCount: 2,
      rewardXP: 420,
      rewardDarts: 6,
      rewardTimber: 8,
      rewardStone: 8,
      badgeId: 'badge_suncarved_canyons',
      badgeTitle: 'Suncarved Canyon Explorer',
    },
  ],
};

export const EXPEDITION_QUEST_LINES: Record<QuestLineTabId, QuestSpec[]> = {
  homestead_fort: [
    {
      id: 'ql_early_gatherer',
      regionId: 'eromanga_winton',
      questLineTab: 'homestead_fort',
      title: 'Early Gatherer',
      description:
        'Pick up Loose Rocks & Fallen Sticks ([E]), craft Twisted Plant Fiber in [C] Craft, and craft/place an Animated Woven Fiber Basket.',
      objectiveKind: 'milestone',
      targetIds: ['pickup_rock', 'pickup_stick', 'craft_fiber', 'place_basket'],
      targetCount: 4,
      stepLabels: {
        pickup_rock: 'Pick up Loose Rock [E]',
        pickup_stick: 'Pick up Fallen Stick [E]',
        craft_fiber: 'Craft Twisted Plant Fiber [C]',
        place_basket: 'Place Woven Fiber Basket [B]',
      },
      rewardXP: 240,
      rewardDarts: 4,
      rewardTimber: 6,
      rewardStone: 4,
      badgeId: 'badge_ql_early_gatherer',
      badgeTitle: 'Homestead Pioneer',
    },
    {
      id: 'ql_solar_rancher',
      regionId: 'eromanga_winton',
      questLineTab: 'homestead_fort',
      title: 'Solar Rancher',
      description:
        'Build an Expedition Solar Panel Rig, place a Farm Plot / Orchard Planter / Hydro-Basin, and harvest 3 authentic Cretaceous crops.',
      objectiveKind: 'milestone',
      targetIds: ['place_solar_rig', 'place_farm_plot', 'harvest_crop_1', 'harvest_crop_2', 'harvest_crop_3'],
      targetCount: 5,
      stepLabels: {
        place_solar_rig: 'Build Expedition Solar Panel Rig',
        place_farm_plot: 'Place Farm Plot / Orchard / Hydro-Basin',
        harvest_crop_1: 'Harvest Cretaceous Crop (1/3)',
        harvest_crop_2: 'Harvest Cretaceous Crop (2/3)',
        harvest_crop_3: 'Harvest Cretaceous Crop (3/3)',
      },
      rewardXP: 360,
      rewardDarts: 6,
      rewardTimber: 8,
      rewardStone: 6,
      badgeId: 'badge_ql_solar_rancher',
      badgeTitle: 'Cretaceous Solar Rancher',
    },
    {
      id: 'ql_fort_commander',
      regionId: 'eromanga_winton',
      questLineTab: 'homestead_fort',
      title: 'Fort Commander',
      description:
        'Craft Cut Stone Bricks, build a Fort Gatehouse + Watchtower + Spike Barricade or Ore Jaw Trap, and repel/defeat a Cretaceous carnivore!',
      objectiveKind: 'milestone',
      targetIds: [
        'craft_stone_bricks',
        'place_fort_gatehouse',
        'place_fort_watchtower',
        'place_defense_trap',
        'defeat_carnivore',
      ],
      targetCount: 5,
      stepLabels: {
        craft_stone_bricks: 'Craft Cut Stone Bricks [C]',
        place_fort_gatehouse: 'Build Fortified Stone Gatehouse',
        place_fort_watchtower: 'Build Fort Watchtower & Stairs',
        place_defense_trap: 'Place Spike Barricade or Ore Jaw Trap',
        defeat_carnivore: 'Repel or Defeat a Carnivore',
      },
      rewardXP: 520,
      rewardDarts: 10,
      rewardTimber: 10,
      rewardStone: 10,
      badgeId: 'badge_ql_fort_commander',
      badgeTitle: 'Cretaceous Fort Commander',
    },
  ],

  survival_chef: [
    {
      id: 'ql_campfire_gourmet',
      regionId: 'eromanga_winton',
      questLineTab: 'survival_chef',
      title: 'Campfire Gourmet',
      description:
        'Deploy or use a lit Campfire Kitchen and cook Gondwana Harvest Stew, Spiced Podocarp Tonic, Roasted Ginkgo Nuts, or Seared Fish Glaze.',
      objectiveKind: 'milestone',
      targetIds: ['use_campfire_station', 'cook_hearty_stew'],
      targetCount: 2,
      stepLabels: {
        use_campfire_station: 'Light / Open Campfire Kitchen [E]',
        cook_hearty_stew: 'Cook Stew, Tonic, or Roasted Ginkgo Nuts',
      },
      rewardXP: 280,
      rewardDarts: 5,
      rewardTimber: 6,
      rewardStone: 4,
      badgeId: 'badge_ql_campfire_gourmet',
      badgeTitle: 'Mesozoic Field Chef',
    },
    {
      id: 'ql_polar_prep',
      regionId: 'eromanga_winton',
      questLineTab: 'survival_chef',
      title: 'Polar Expedition Prep',
      description:
        'Craft an Insulated Polar Parka and stay warm in Wonthaggi Polar Rift — or craft & rest in a Sleeping Cot / Field Bed.',
      objectiveKind: 'milestone',
      targetIds: ['craft_polar_parka', 'stay_warm_or_bed'],
      targetCount: 2,
      stepLabels: {
        craft_polar_parka: 'Craft Insulated Polar Parka [C]',
        stay_warm_or_bed: 'Warm up in Polar Rift or Rest in Field Bed',
      },
      rewardXP: 340,
      rewardDarts: 6,
      rewardTimber: 6,
      rewardStone: 5,
      badgeId: 'badge_ql_polar_prep',
      badgeTitle: 'Polar Rift Survivor',
    },
  ],

  cretaceous_survey: [
    {
      id: 'ql_australia_heartland',
      regionId: 'eromanga_winton',
      questLineTab: 'cretaceous_survey',
      title: 'Australia Heartland',
      description:
        'Scan Diamantinasaurus, Austrosequoia conifer, Kronosaurus, and a Broome Sandstone Trackway + excavate Lightning Ridge Opal.',
      objectiveKind: 'milestone',
      targetIds: [
        'scan_diamantinasaurus',
        'scan_austrosequoia',
        'scan_kronosaurus',
        'scan_broome_trackway',
        'mine_lightning_ridge_opal',
      ],
      targetCount: 5,
      stepLabels: {
        scan_diamantinasaurus: 'Scan Diamantinasaurus',
        scan_austrosequoia: 'Scan Austrosequoia / Winton Flora',
        scan_kronosaurus: 'Scan Kronosaurus',
        scan_broome_trackway: 'Scan Broome Sandstone Trackway',
        mine_lightning_ridge_opal: 'Mine Lightning Ridge Opal Outcrop',
      },
      rewardXP: 460,
      rewardDarts: 8,
      rewardTimber: 8,
      rewardStone: 6,
      badgeId: 'badge_ql_au_heartland',
      badgeTitle: 'Gondwana Heartland Surveyor',
    },
    {
      id: 'ql_reef_explorer',
      regionId: 'eromanga_winton',
      questLineTab: 'cretaceous_survey',
      title: 'Reef & Seafloor Explorer',
      description:
        'Dive into a living Cretaceous ocean reef to scan a Sea-Biscuit Echinoid, Cretaceous Coral Reef, and Cooyoo australis.',
      objectiveKind: 'milestone',
      targetIds: ['scan_sea_biscuit', 'scan_coral_reef', 'scan_cooyoo'],
      targetCount: 3,
      stepLabels: {
        scan_sea_biscuit: 'Scan Sea-Biscuit Echinoid',
        scan_coral_reef: 'Scan Cretaceous Coral Reef',
        scan_cooyoo: 'Scan Cooyoo australis',
      },
      rewardXP: 390,
      rewardDarts: 6,
      rewardTimber: 6,
      rewardStone: 6,
      badgeId: 'badge_ql_reef_explorer',
      badgeTitle: 'Eromanga Reef Diver',
    },
    {
      id: 'ql_global_frontiers',
      regionId: 'eromanga_winton',
      questLineTab: 'cretaceous_survey',
      title: 'Global Frontiers',
      description:
        'Travel across connected Universe Sectors on the Unified Map to scan Abelisaurus (Patagonia), Acrocanthosaurus (Oklahoma), Abydosaurus (Utah), Achillobator (Mongolia), and Balaur bondoc (Romania).',
      objectiveKind: 'milestone',
      targetIds: [
        'scan_abelisaurus',
        'scan_acrocanthosaurus',
        'scan_abydosaurus',
        'scan_achillobator',
        'scan_balaur',
      ],
      targetCount: 5,
      stepLabels: {
        scan_abelisaurus: 'Scan Abelisaurus (Patagonia)',
        scan_acrocanthosaurus: 'Scan Acrocanthosaurus (Oklahoma)',
        scan_abydosaurus: 'Scan Abydosaurus (Utah)',
        scan_achillobator: 'Scan Achillobator (Mongolia)',
        scan_balaur: 'Scan Balaur bondoc (Romania)',
      },
      rewardXP: 600,
      rewardDarts: 12,
      rewardTimber: 10,
      rewardStone: 10,
      badgeId: 'badge_ql_global_frontiers',
      badgeTitle: 'Global Cretaceous Cartographer',
    },
  ],
};

const ALL_EXPEDITION_LINE_QUESTS: QuestSpec[] = [
  ...EXPEDITION_QUEST_LINES.homestead_fort,
  ...EXPEDITION_QUEST_LINES.survival_chef,
  ...EXPEDITION_QUEST_LINES.cretaceous_survey,
];

class QuestSystemService {
  private state: QuestProgressState;
  private listeners: Set<() => void> = new Set();
  // Track distinct scanned targets per quest so scanning the same species doesn't double-count multi-species quests
  private distinctHitsKey = 'strata_quests_distinct_v1';
  private distinctHits: Record<string, string[]> = {};

  constructor() {
    this.state = this.loadState();
    this.distinctHits = this.loadDistinct();
  }

  private loadState(): QuestProgressState {
    try {
      const raw = localStorage.getItem(QUEST_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<QuestProgressState>;
        return {
          progressByQuestId: parsed.progressByQuestId ?? {},
          completedQuestIds: Array.isArray(parsed.completedQuestIds) ? parsed.completedQuestIds : [],
          unlockedBadgeIds: Array.isArray(parsed.unlockedBadgeIds) ? parsed.unlockedBadgeIds : [],
        };
      }
    } catch {
      // Ignore corrupt storage
    }
    return {
      progressByQuestId: {},
      completedQuestIds: [],
      unlockedBadgeIds: [],
    };
  }

  private loadDistinct(): Record<string, string[]> {
    try {
      const raw = localStorage.getItem(this.distinctHitsKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed as Record<string, string[]>;
      }
    } catch {
      // Ignore
    }
    return {};
  }

  private save(): void {
    try {
      localStorage.setItem(QUEST_STORAGE_KEY, JSON.stringify(this.state));
      localStorage.setItem(this.distinctHitsKey, JSON.stringify(this.distinctHits));
    } catch {
      // Ignore quota errors
    }
    this.listeners.forEach((cb) => cb());
  }

  public subscribe(cb: () => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  public getWorldQuests(regionId: ExpeditionRegionId): QuestSpec[] {
    return WORLD_QUESTS[regionId] ?? [];
  }

  public getQuestLineQuests(tab: QuestLineTabId): QuestSpec[] {
    return EXPEDITION_QUEST_LINES[tab] ?? [];
  }

  public getQuestLineSummary(tab: QuestLineTabId): { completed: number; total: number } {
    const list = EXPEDITION_QUEST_LINES[tab] ?? [];
    let completed = 0;
    for (const q of list) {
      if (this.state.completedQuestIds.includes(q.id)) completed++;
    }
    return { completed, total: list.length };
  }

  public getQuestCompletedSteps(questId: string): string[] {
    return this.distinctHits[questId] ?? [];
  }

  public getProgressState(): QuestProgressState {
    return this.state;
  }

  public getQuestProgress(questId: string): { current: number; target: number; completed: boolean } {
    const lineQ = ALL_EXPEDITION_LINE_QUESTS.find((item) => item.id === questId);
    if (lineQ) {
      const current = Math.min(lineQ.targetCount, this.state.progressByQuestId[questId] ?? 0);
      const completed = this.state.completedQuestIds.includes(questId) || current >= lineQ.targetCount;
      return { current, target: lineQ.targetCount, completed };
    }
    for (const regionId of ERA_WORLD_ORDER) {
      const q = (WORLD_QUESTS[regionId] ?? []).find((item) => item.id === questId);
      if (q) {
        const current = Math.min(q.targetCount, this.state.progressByQuestId[questId] ?? 0);
        const completed = this.state.completedQuestIds.includes(questId) || current >= q.targetCount;
        return { current, target: q.targetCount, completed };
      }
    }
    return { current: 0, target: 1, completed: false };
  }

  public getWorldSummary(regionId: ExpeditionRegionId): {
    completed: number;
    total: number;
    badgeUnlocked: boolean;
    badgeTitle?: string;
  } {
    const list = this.getWorldQuests(regionId);
    let completed = 0;
    let badgeUnlocked = false;
    let badgeTitle: string | undefined;
    for (const q of list) {
      if (this.state.completedQuestIds.includes(q.id)) completed++;
      if (q.badgeId) {
        badgeTitle = q.badgeTitle;
        if (this.state.unlockedBadgeIds.includes(q.badgeId)) {
          badgeUnlocked = true;
        }
      }
    }
    return { completed, total: list.length, badgeUnlocked, badgeTitle };
  }

  public getUnlockedBadges(): {
    badgeId: string;
    badgeTitle: string;
    regionId: ExpeditionRegionId;
    regionName: string;
  }[] {
    const out: {
      badgeId: string;
      badgeTitle: string;
      regionId: ExpeditionRegionId;
      regionName: string;
    }[] = [];
    for (const q of ALL_EXPEDITION_LINE_QUESTS) {
      if (q.badgeId && q.badgeTitle && this.state.unlockedBadgeIds.includes(q.badgeId)) {
        out.push({
          badgeId: q.badgeId,
          badgeTitle: q.badgeTitle,
          regionId: q.regionId,
          regionName: 'Expedition Contract',
        });
      }
    }
    for (const regionId of ERA_WORLD_ORDER) {
      const spec = getEraWorldSpec(regionId);
      for (const q of WORLD_QUESTS[regionId] ?? []) {
        if (q.badgeId && q.badgeTitle && this.state.unlockedBadgeIds.includes(q.badgeId)) {
          out.push({
            badgeId: q.badgeId,
            badgeTitle: q.badgeTitle,
            regionId,
            regionName: spec.shortName,
          });
        }
      }
    }
    return out;
  }

  private advanceMatchingQuests(
    regionScope: ExpeditionRegionId | 'all',
    kind: QuestObjectiveKind,
    targetId: string,
    requireDistinct = false
  ): QuestRewardEvent[] {
    const rewards: QuestRewardEvent[] = [];
    const regions = regionScope === 'all' ? ERA_WORLD_ORDER : [regionScope];
    let dirty = false;

    const candidateQuests: QuestSpec[] = [];
    if (kind === 'milestone') {
      candidateQuests.push(...ALL_EXPEDITION_LINE_QUESTS);
    } else {
      for (const rId of regions) {
        candidateQuests.push(...(WORLD_QUESTS[rId] ?? []));
      }
    }

    for (const q of candidateQuests) {
      if (q.objectiveKind !== kind) continue;
      if (this.state.completedQuestIds.includes(q.id)) continue;
      const matches = q.targetIds.includes('*') || q.targetIds.includes(targetId);
      if (!matches) continue;

      let nextCount = (this.state.progressByQuestId[q.id] ?? 0) + 1;
      if (requireDistinct && q.targetCount > 1 && q.targetIds.length > 1) {
        const seen = this.distinctHits[q.id] ?? [];
        if (seen.includes(targetId)) continue;
        this.distinctHits[q.id] = [...seen, targetId];
        nextCount = this.distinctHits[q.id].length;
      }

      this.state.progressByQuestId[q.id] = Math.min(q.targetCount, nextCount);
      dirty = true;

      if (this.state.progressByQuestId[q.id] >= q.targetCount) {
        this.state.completedQuestIds.push(q.id);
        if (q.badgeId && !this.state.unlockedBadgeIds.includes(q.badgeId)) {
          this.state.unlockedBadgeIds.push(q.badgeId);
        }
        rewards.push({
          questId: q.id,
          title: q.title,
          rewardXP: q.rewardXP,
          rewardDarts: q.rewardDarts,
          rewardTimber: q.rewardTimber,
          rewardStone: q.rewardStone,
          badgeId: q.badgeId,
          badgeTitle: q.badgeTitle,
        });
        RealAudioEngine.playAction('quest_complete', 0);
      }
    }

    if (dirty) {
      this.save();
    }
    return rewards;
  }

  public recordMilestone(milestoneId: string): QuestRewardEvent[] {
    // Support incremental crop harvests seamlessly (harvest_crop -> harvest_crop_1 / 2 / 3)
    if (milestoneId === 'harvest_crop') {
      const seen = this.distinctHits['ql_solar_rancher'] ?? [];
      if (!seen.includes('harvest_crop_1')) return this.advanceMatchingQuests('all', 'milestone', 'harvest_crop_1', true);
      if (!seen.includes('harvest_crop_2')) return this.advanceMatchingQuests('all', 'milestone', 'harvest_crop_2', true);
      if (!seen.includes('harvest_crop_3')) return this.advanceMatchingQuests('all', 'milestone', 'harvest_crop_3', true);
      return [];
    }
    return this.advanceMatchingQuests('all', 'milestone', milestoneId, true);
  }

  public recordScan(regionId: ExpeditionRegionId, speciesId: string): QuestRewardEvent[] {
    const out = this.advanceMatchingQuests(regionId, 'scan_species', speciesId, true);
    const low = speciesId.toLowerCase();
    // Auto-bridge scans into the 3-tab Cretaceous Universe Survey quest line!
    if (low === 'diamantinasaurus') out.push(...this.recordMilestone('scan_diamantinasaurus'));
    if (low === 'kronosaurus') out.push(...this.recordMilestone('scan_kronosaurus'));
    if (low.includes('austrosequoia') || low.includes('winton') || low.includes('lovellea') || low.includes('araucaria')) {
      out.push(...this.recordMilestone('scan_austrosequoia'));
    }
    if (low.includes('broome') || low.includes('trackway')) out.push(...this.recordMilestone('scan_broome_trackway'));
    if (low.includes('biscuit') || low.includes('echinoid') || low.includes('holaster')) {
      out.push(...this.recordMilestone('scan_sea_biscuit'));
    }
    if (low.includes('coral') || low.includes('rudist') || low.includes('reef')) {
      out.push(...this.recordMilestone('scan_coral_reef'));
    }
    if (low.includes('cooyoo')) out.push(...this.recordMilestone('scan_cooyoo'));
    if (low === 'abelisaurus') out.push(...this.recordMilestone('scan_abelisaurus'));
    if (low === 'acrocanthosaurus') out.push(...this.recordMilestone('scan_acrocanthosaurus'));
    if (low === 'abydosaurus') out.push(...this.recordMilestone('scan_abydosaurus'));
    if (low === 'achillobator') out.push(...this.recordMilestone('scan_achillobator'));
    if (low === 'balaur' || low === 'balaur_bondoc') out.push(...this.recordMilestone('scan_balaur'));
    return out;
  }

  public recordOutcropSample(regionId: ExpeditionRegionId, outcropId: string): QuestRewardEvent[] {
    const out = this.advanceMatchingQuests(regionId, 'sample_outcrop', outcropId, true);
    const low = outcropId.toLowerCase();
    if (low.includes('lightning_ridge') || low.includes('opal')) {
      out.push(...this.recordMilestone('mine_lightning_ridge_opal'));
    }
    if (low.includes('broome')) {
      out.push(...this.recordMilestone('scan_broome_trackway'));
    }
    return out;
  }

  public recordLandmarkVisit(regionId: ExpeditionRegionId, landmarkId: string): QuestRewardEvent[] {
    return this.advanceMatchingQuests(regionId, 'explore_landmark', landmarkId, true);
  }

  public recordTranqCapture(regionId: ExpeditionRegionId, speciesId: string): QuestRewardEvent[] {
    return this.advanceMatchingQuests(regionId, 'tranq_capture', speciesId, false);
  }

  public recordSanctuaryRelease(speciesId: string): QuestRewardEvent[] {
    return this.advanceMatchingQuests('costa_rica_sanctuary', 'release_sanctuary', speciesId, false);
  }

  public recordEnclosureBuilt(
    regionId: ExpeditionRegionId,
    pieceType: 'perimeter_fence' | 'observation_deck'
  ): QuestRewardEvent[] {
    return this.advanceMatchingQuests(regionId, 'build_enclosure', pieceType, false);
  }

  public exportState(): { state: QuestProgressState; distinctHits: Record<string, string[]> } {
    return {
      state: {
        progressByQuestId: { ...this.state.progressByQuestId },
        completedQuestIds: [...this.state.completedQuestIds],
        unlockedBadgeIds: [...this.state.unlockedBadgeIds],
      },
      distinctHits: JSON.parse(JSON.stringify(this.distinctHits)) as Record<string, string[]>,
    };
  }

  public restoreState(payload: {
    state?: Partial<QuestProgressState>;
    distinctHits?: Record<string, string[]>;
  }): void {
    const s = payload.state ?? {};
    this.state = {
      progressByQuestId: s.progressByQuestId ? { ...s.progressByQuestId } : {},
      completedQuestIds: Array.isArray(s.completedQuestIds) ? [...s.completedQuestIds] : [],
      unlockedBadgeIds: Array.isArray(s.unlockedBadgeIds) ? [...s.unlockedBadgeIds] : [],
    };
    this.distinctHits =
      payload.distinctHits && typeof payload.distinctHits === 'object'
        ? (JSON.parse(JSON.stringify(payload.distinctHits)) as Record<string, string[]>)
        : {};
    this.save();
  }
}

export const QuestSystem = new QuestSystemService();
