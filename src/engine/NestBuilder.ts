import * as THREE from 'three';
import { RealTerrainDEM } from './RealTerrainDEM';
import { CollisionSystem } from './CollisionSystem';
import { AssetCache } from './AssetCache';
import { CustomRiverSystem } from './CustomRiverSystem';
import { AquaticBoundaryAI } from './AquaticBoundaryAI';
import { getActiveRegion } from './PermianCutlerBiome';
import { getEraWorldSpec } from './EraWorldRegistry';
import { mergeStaticGroupMeshes } from './RigOptimizationUtils';

import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const UP_VEC = new THREE.Vector3(0, 1, 0);

export type NestStyle =
  | 'dirt_rim'
  | 'rock_sand_scrape'
  | 'bird_twig_nest'
  | 'oviraptorid_brood_ring'
  | 'vegetation_mound'
  | 'sauropod_sand_nest';

export type NestCladeBehavior =
  | 'oviraptorid_brooder'
  | 'sauropod_sand'
  | 'ornithischian_mound'
  | 'pterosaur_rookery'
  | 'general_theropod_croc';

export type EggPalette =
  | 'cream_speckled'
  | 'warm_olive'
  | 'terracotta_speckled'
  | 'blue_green_speckled'
  | 'pale_leathery';

export interface SpeciesNestProfile {
  speciesId: string;
  nestStyle: NestStyle;
  cladeBehavior: NestCladeBehavior;
  /** Nest outer footprint radius in meters */
  rimRadius: number;
  /** Overall mesh scale relative to standard hadrosaur/ceratopsian nest */
  nestScale: number;
  /** Number of proportional BoxGeometry cuboid eggs in clutch */
  eggCount: number;
  /** Relative egg size scale (1.0 ≈ 0.20m dinosaur egg; 0.34 ≈ 0.07m small reptile/pterosaur egg) */
  eggScale: number;
  /** Elongated ovaloid cuboid silhouette for theropods/raptors */
  elongatedEgg?: boolean;
  eggPalette: EggPalette;
  /** True for colonial herbivore dinosaurs that prefer valley groves */
  isColonialHerbivore: boolean;
}

/**
 * STRICT PALEONTOLOGICAL EGG-LAYING REGISTRY:
 * - ONLY true egg-laying dinosaurs, pterosaurs, early reptiles, and egg-laying Permian synapsids
 *   are listed here.
 * - ALL mammals (Woolly Mammoth, Homotherium, Muskox, Camelops, Equus, Arctodus, Bison antiquus,
 *   Parectypodus, Adelobasileus), ALL viviparous marine reptiles (Mosasaurus, Prognathodon,
 *   Plesiosaurus, Nichollsia, Ichthyosaurus), and ALL fish, sharks, amphibians & invertebrates
 *   (Orthacanthus, Xiphactinus, Eryops, Diplocaulus, Eocyclotosaurus, Seymouria, Diadectes,
 *   Arthropleura, Cordualadensa, etc.) are EXPLICITLY EXCLUDED (returns null -> ZERO eggs/nests!).
 */
const EGG_LAYING_SPECIES_PROFILES: Record<string, Omit<SpeciesNestProfile, 'speciesId' | 'cladeBehavior'>> = {
  // === OVIRAPTORID BROODERS: Circular Earth/Sand Ring Nests + Parent Crouches Directly Over Eggs ===
  citipati_osmolskae: {
    nestStyle: 'oviraptorid_brood_ring',
    rimRadius: 0.92,
    nestScale: 0.88,
    eggCount: 6,
    eggScale: 0.72,
    elongatedEgg: true,
    eggPalette: 'blue_green_speckled',
    isColonialHerbivore: true,
  },
  chirostenotes_pergracilis: {
    nestStyle: 'oviraptorid_brood_ring',
    rimRadius: 0.86,
    nestScale: 0.82,
    eggCount: 6,
    eggScale: 0.68,
    elongatedEgg: true,
    eggPalette: 'blue_green_speckled',
    isColonialHerbivore: true,
  },
  citipes_elegans: {
    nestStyle: 'oviraptorid_brood_ring',
    rimRadius: 0.68,
    nestScale: 0.65,
    eggCount: 6,
    eggScale: 0.52,
    elongatedEgg: true,
    eggPalette: 'blue_green_speckled',
    isColonialHerbivore: true,
  },

  // === HADROSAUR & ORNITHISCHIAN VEGETATION-MOUND NESTS ===
  parasaurolophus: {
    nestStyle: 'vegetation_mound',
    rimRadius: 1.08,
    nestScale: 1.0,
    eggCount: 6,
    eggScale: 1.0,
    eggPalette: 'warm_olive',
    isColonialHerbivore: true,
  },
  plesiolophus: {
    nestStyle: 'vegetation_mound',
    rimRadius: 1.04,
    nestScale: 0.96,
    eggCount: 6,
    eggScale: 0.95,
    eggPalette: 'warm_olive',
    isColonialHerbivore: true,
  },
  edmontosaurus: {
    nestStyle: 'vegetation_mound',
    rimRadius: 1.12,
    nestScale: 1.04,
    eggCount: 6,
    eggScale: 1.02,
    eggPalette: 'warm_olive',
    isColonialHerbivore: true,
  },
  corythosaurus: {
    nestStyle: 'vegetation_mound',
    rimRadius: 1.06,
    nestScale: 0.98,
    eggCount: 6,
    eggScale: 0.96,
    eggPalette: 'warm_olive',
    isColonialHerbivore: true,
  },
  muttaburrasaurus: {
    nestStyle: 'vegetation_mound',
    rimRadius: 1.08,
    nestScale: 1.02,
    eggCount: 6,
    eggScale: 0.96,
    eggPalette: 'warm_olive',
    isColonialHerbivore: true,
  },
  adelolophus: {
    nestStyle: 'vegetation_mound',
    rimRadius: 1.04,
    nestScale: 0.96,
    eggCount: 6,
    eggScale: 0.94,
    eggPalette: 'warm_olive',
    isColonialHerbivore: true,
  },
  acristavus: {
    nestStyle: 'vegetation_mound',
    rimRadius: 1.04,
    nestScale: 0.98,
    eggCount: 6,
    eggScale: 0.95,
    eggPalette: 'warm_olive',
    isColonialHerbivore: true,
  },
  brachylophosaurus_canadensis: {
    nestStyle: 'vegetation_mound',
    rimRadius: 1.08,
    nestScale: 1.0,
    eggCount: 6,
    eggScale: 0.98,
    eggPalette: 'warm_olive',
    isColonialHerbivore: true,
  },
  thescelosaurus_assiniboiensis: {
    nestStyle: 'vegetation_mound',
    rimRadius: 0.72,
    nestScale: 0.70,
    eggCount: 5,
    eggScale: 0.62,
    eggPalette: 'warm_olive',
    isColonialHerbivore: true,
  },
  bagaceratops_rozhdestvenskyi: {
    nestStyle: 'vegetation_mound',
    rimRadius: 0.62,
    nestScale: 0.60,
    eggCount: 5,
    eggScale: 0.48,
    eggPalette: 'cream_speckled',
    isColonialHerbivore: true,
  },
  chasmosaurus: {
    nestStyle: 'dirt_rim',
    rimRadius: 1.02,
    nestScale: 0.95,
    eggCount: 6,
    eggScale: 0.94,
    eggPalette: 'cream_speckled',
    isColonialHerbivore: true,
  },
  styracosaurus: {
    nestStyle: 'dirt_rim',
    rimRadius: 1.02,
    nestScale: 0.95,
    eggCount: 6,
    eggScale: 0.94,
    eggPalette: 'cream_speckled',
    isColonialHerbivore: true,
  },
  achelousaurus: {
    nestStyle: 'dirt_rim',
    rimRadius: 1.04,
    nestScale: 0.98,
    eggCount: 6,
    eggScale: 0.96,
    eggPalette: 'cream_speckled',
    isColonialHerbivore: true,
  },
  coahuilaceratops_magnacuerna: {
    nestStyle: 'dirt_rim',
    rimRadius: 1.12,
    nestScale: 1.05,
    eggCount: 6,
    eggScale: 1.02,
    eggPalette: 'cream_speckled',
    isColonialHerbivore: true,
  },
  triceratops: {
    nestStyle: 'dirt_rim',
    rimRadius: 1.15,
    nestScale: 1.08,
    eggCount: 6,
    eggScale: 1.06,
    eggPalette: 'cream_speckled',
    isColonialHerbivore: true,
  },
  // === SAUROPOD SUN-WARMED SAND NESTS ===
  brachiosaurus: {
    nestStyle: 'sauropod_sand_nest',
    rimRadius: 1.25,
    nestScale: 1.16,
    eggCount: 6,
    eggScale: 1.12,
    eggPalette: 'cream_speckled',
    isColonialHerbivore: true,
  },
  diplodocus: {
    nestStyle: 'sauropod_sand_nest',
    rimRadius: 1.22,
    nestScale: 1.12,
    eggCount: 6,
    eggScale: 1.08,
    eggPalette: 'cream_speckled',
    isColonialHerbivore: true,
  },
  australotitan: {
    nestStyle: 'sauropod_sand_nest',
    rimRadius: 1.54,
    nestScale: 1.42,
    eggCount: 6,
    eggScale: 1.26,
    eggPalette: 'cream_speckled',
    isColonialHerbivore: true,
  },
  choconsaurus_baileywillisi: {
    nestStyle: 'sauropod_sand_nest',
    rimRadius: 1.44,
    nestScale: 1.32,
    eggCount: 6,
    eggScale: 1.20,
    eggPalette: 'cream_speckled',
    isColonialHerbivore: true,
  },
  adamantisaurus: {
    nestStyle: 'sauropod_sand_nest',
    rimRadius: 1.36,
    nestScale: 1.24,
    eggCount: 6,
    eggScale: 1.16,
    eggPalette: 'cream_speckled',
    isColonialHerbivore: true,
  },
  abdarainurus: {
    nestStyle: 'sauropod_sand_nest',
    rimRadius: 1.34,
    nestScale: 1.22,
    eggCount: 6,
    eggScale: 1.14,
    eggPalette: 'cream_speckled',
    isColonialHerbivore: true,
  },
  euoplocephalus: {
    nestStyle: 'dirt_rim',
    rimRadius: 0.94,
    nestScale: 0.88,
    eggCount: 5,
    eggScale: 0.86,
    eggPalette: 'cream_speckled',
    isColonialHerbivore: false,
  },
  borealopelta: {
    nestStyle: 'dirt_rim',
    rimRadius: 0.90,
    nestScale: 0.84,
    eggCount: 5,
    eggScale: 0.82,
    eggPalette: 'cream_speckled',
    isColonialHerbivore: false,
  },
  kunbarrasaurus: {
    nestStyle: 'dirt_rim',
    rimRadius: 0.78,
    nestScale: 0.74,
    eggCount: 5,
    eggScale: 0.68,
    eggPalette: 'cream_speckled',
    isColonialHerbivore: false,
  },
  minmi: {
    nestStyle: 'dirt_rim',
    rimRadius: 0.72,
    nestScale: 0.68,
    eggCount: 5,
    eggScale: 0.60,
    eggPalette: 'cream_speckled',
    isColonialHerbivore: false,
  },
  antarctopelta: {
    nestStyle: 'dirt_rim',
    rimRadius: 0.88,
    nestScale: 0.82,
    eggCount: 5,
    eggScale: 0.78,
    eggPalette: 'cream_speckled',
    isColonialHerbivore: false,
  },
  acantholipan: {
    nestStyle: 'dirt_rim',
    rimRadius: 0.86,
    nestScale: 0.80,
    eggCount: 5,
    eggScale: 0.76,
    eggPalette: 'cream_speckled',
    isColonialHerbivore: false,
  },
  chungkingosaurus_jiangbeiensis: {
    nestStyle: 'dirt_rim',
    rimRadius: 0.90,
    nestScale: 0.84,
    eggCount: 5,
    eggScale: 0.80,
    eggPalette: 'cream_speckled',
    isColonialHerbivore: false,
  },
  ankylosaurus: {
    nestStyle: 'dirt_rim',
    rimRadius: 1.00,
    nestScale: 0.94,
    eggCount: 5,
    eggScale: 0.92,
    eggPalette: 'cream_speckled',
    isColonialHerbivore: false,
  },
  stegosaurus: {
    nestStyle: 'dirt_rim',
    rimRadius: 1.00,
    nestScale: 0.94,
    eggCount: 5,
    eggScale: 0.90,
    eggPalette: 'cream_speckled',
    isColonialHerbivore: false,
  },
  acrotholus: {
    nestStyle: 'dirt_rim',
    rimRadius: 0.64,
    nestScale: 0.62,
    eggCount: 5,
    eggScale: 0.54,
    eggPalette: 'cream_speckled',
    isColonialHerbivore: false,
  },
  ornithomimus: {
    nestStyle: 'dirt_rim',
    rimRadius: 0.72,
    nestScale: 0.68,
    eggCount: 5,
    eggScale: 0.58,
    elongatedEgg: true,
    eggPalette: 'blue_green_speckled',
    isColonialHerbivore: false,
  },
  gorgosaurus: {
    nestStyle: 'dirt_rim',
    rimRadius: 1.08,
    nestScale: 1.02,
    eggCount: 5,
    eggScale: 1.02,
    elongatedEgg: true,
    eggPalette: 'terracotta_speckled',
    isColonialHerbivore: false,
  },
  albertosaurus: {
    nestStyle: 'dirt_rim',
    rimRadius: 1.06,
    nestScale: 1.0,
    eggCount: 5,
    eggScale: 1.0,
    elongatedEgg: true,
    eggPalette: 'terracotta_speckled',
    isColonialHerbivore: false,
  },
  tromerosaurus: {
    nestStyle: 'dirt_rim',
    rimRadius: 1.06,
    nestScale: 1.0,
    eggCount: 5,
    eggScale: 1.0,
    elongatedEgg: true,
    eggPalette: 'terracotta_speckled',
    isColonialHerbivore: false,
  },
  tyrannosaurus: {
    nestStyle: 'dirt_rim',
    rimRadius: 1.18,
    nestScale: 1.10,
    eggCount: 5,
    eggScale: 1.12,
    elongatedEgg: true,
    eggPalette: 'terracotta_speckled',
    isColonialHerbivore: false,
  },
  allosaurus: {
    nestStyle: 'dirt_rim',
    rimRadius: 1.06,
    nestScale: 1.0,
    eggCount: 5,
    eggScale: 0.98,
    elongatedEgg: true,
    eggPalette: 'terracotta_speckled',
    isColonialHerbivore: false,
  },
  ceratosaurus: {
    nestStyle: 'dirt_rim',
    rimRadius: 0.92,
    nestScale: 0.86,
    eggCount: 5,
    eggScale: 0.84,
    elongatedEgg: true,
    eggPalette: 'terracotta_speckled',
    isColonialHerbivore: false,
  },
  saurornitholestes: {
    nestStyle: 'dirt_rim',
    rimRadius: 0.56,
    nestScale: 0.54,
    eggCount: 5,
    eggScale: 0.45,
    elongatedEgg: true,
    eggPalette: 'blue_green_speckled',
    isColonialHerbivore: false,
  },
  atrociraptor: {
    nestStyle: 'dirt_rim',
    rimRadius: 0.58,
    nestScale: 0.56,
    eggCount: 5,
    eggScale: 0.47,
    elongatedEgg: true,
    eggPalette: 'blue_green_speckled',
    isColonialHerbivore: false,
  },

  // === PTEROSAURS & EARLY REPTILES / SYNAPSIDS: Sheltered Rock-Ledge / Sand-Scrape Rookery Clutches ===
  bellubrunnus: {
    nestStyle: 'rock_sand_scrape',
    rimRadius: 0.42,
    nestScale: 0.44,
    eggCount: 4,
    eggScale: 0.34,
    eggPalette: 'pale_leathery',
    isColonialHerbivore: false,
  },
  rhamphorhynchus: {
    nestStyle: 'rock_sand_scrape',
    rimRadius: 0.46,
    nestScale: 0.48,
    eggCount: 4,
    eggScale: 0.36,
    eggPalette: 'pale_leathery',
    isColonialHerbivore: false,
  },
  campylognathoides: {
    nestStyle: 'rock_sand_scrape',
    rimRadius: 0.50,
    nestScale: 0.52,
    eggCount: 4,
    eggScale: 0.38,
    eggPalette: 'pale_leathery',
    isColonialHerbivore: false,
  },
  caiuajara_dobruskii: {
    nestStyle: 'rock_sand_scrape',
    rimRadius: 0.54,
    nestScale: 0.52,
    eggCount: 4,
    eggScale: 0.40,
    eggPalette: 'pale_leathery',
    isColonialHerbivore: true,
  },
  bennettazhia_oregonensis: {
    nestStyle: 'rock_sand_scrape',
    rimRadius: 0.56,
    nestScale: 0.54,
    eggCount: 4,
    eggScale: 0.42,
    eggPalette: 'pale_leathery',
    isColonialHerbivore: true,
  },
  aerodraco: {
    nestStyle: 'rock_sand_scrape',
    rimRadius: 0.58,
    nestScale: 0.56,
    eggCount: 4,
    eggScale: 0.44,
    eggPalette: 'pale_leathery',
    isColonialHerbivore: true,
  },
  ferrodraco: {
    nestStyle: 'rock_sand_scrape',
    rimRadius: 0.56,
    nestScale: 0.54,
    eggCount: 4,
    eggScale: 0.42,
    eggPalette: 'pale_leathery',
    isColonialHerbivore: true,
  },
  quetzalcoatlus: {
    nestStyle: 'rock_sand_scrape',
    rimRadius: 0.72,
    nestScale: 0.68,
    eggCount: 3,
    eggScale: 0.62,
    eggPalette: 'pale_leathery',
    isColonialHerbivore: false,
  },
  arizonasaurus: {
    nestStyle: 'rock_sand_scrape',
    rimRadius: 0.68,
    nestScale: 0.68,
    eggCount: 5,
    eggScale: 0.52,
    eggPalette: 'pale_leathery',
    isColonialHerbivore: false,
  },
  champsosaurus: {
    nestStyle: 'rock_sand_scrape',
    rimRadius: 0.50,
    nestScale: 0.50,
    eggCount: 5,
    eggScale: 0.38,
    eggPalette: 'pale_leathery',
    isColonialHerbivore: false,
  },
  dimetrodon: {
    nestStyle: 'rock_sand_scrape',
    rimRadius: 0.68,
    nestScale: 0.68,
    eggCount: 5,
    eggScale: 0.52,
    eggPalette: 'pale_leathery',
    isColonialHerbivore: false,
  },
  sphenacodon: {
    nestStyle: 'rock_sand_scrape',
    rimRadius: 0.64,
    nestScale: 0.64,
    eggCount: 5,
    eggScale: 0.48,
    eggPalette: 'pale_leathery',
    isColonialHerbivore: false,
  },
  edaphosaurus: {
    nestStyle: 'rock_sand_scrape',
    rimRadius: 0.70,
    nestScale: 0.70,
    eggCount: 5,
    eggScale: 0.54,
    eggPalette: 'pale_leathery',
    isColonialHerbivore: true,
  },
  halgaito_bolosaurid: {
    nestStyle: 'rock_sand_scrape',
    rimRadius: 0.36,
    nestScale: 0.36,
    eggCount: 4,
    eggScale: 0.28,
    eggPalette: 'pale_leathery',
    isColonialHerbivore: false,
  },
  // === LATE CRETACEOUS ALBERTA BIRDS: Grounded Twig/Mud Shore & Upland Nests + Speckled Eggs + Molted Feathers ===
  hesperornis: {
    nestStyle: 'bird_twig_nest',
    rimRadius: 0.44,
    nestScale: 0.48,
    eggCount: 4,
    eggScale: 0.34,
    eggPalette: 'warm_olive',
    isColonialHerbivore: false,
  },
  ichthyornis: {
    nestStyle: 'bird_twig_nest',
    rimRadius: 0.32,
    nestScale: 0.36,
    eggCount: 3,
    eggScale: 0.24,
    eggPalette: 'blue_green_speckled',
    isColonialHerbivore: false,
  },
  palintropus: {
    nestStyle: 'bird_twig_nest',
    rimRadius: 0.34,
    nestScale: 0.38,
    eggCount: 4,
    eggScale: 0.25,
    eggPalette: 'cream_speckled',
    isColonialHerbivore: false,
  },
  cimolopteryx: {
    nestStyle: 'bird_twig_nest',
    rimRadius: 0.28,
    nestScale: 0.32,
    eggCount: 3,
    eggScale: 0.21,
    eggPalette: 'cream_speckled',
    isColonialHerbivore: false,
  },
  alberta_enantiornithine: {
    nestStyle: 'bird_twig_nest',
    rimRadius: 0.30,
    nestScale: 0.34,
    eggCount: 3,
    eggScale: 0.22,
    eggPalette: 'blue_green_speckled',
    isColonialHerbivore: false,
  },

  // === MESOZOIC LAGOONS TRUE EGG-LAYERS ===
  archaeopteryx: {
    nestStyle: 'rock_sand_scrape',
    rimRadius: 0.42,
    nestScale: 0.44,
    eggCount: 3,
    eggScale: 0.34,
    eggPalette: 'cream_speckled',
    isColonialHerbivore: false,
  },
  deinosuchus: {
    nestStyle: 'rock_sand_scrape',
    rimRadius: 1.48,
    nestScale: 1.38,
    eggCount: 8,
    eggScale: 1.24,
    elongatedEgg: true,
    eggPalette: 'pale_leathery',
    isColonialHerbivore: false,
  },
  leaellynasaura: {
    nestStyle: 'vegetation_mound',
    rimRadius: 0.65,
    nestScale: 0.68,
    eggCount: 5,
    eggScale: 0.56,
    eggPalette: 'warm_olive',
    isColonialHerbivore: true,
  },
  gryposaurus: {
    nestStyle: 'vegetation_mound',
    rimRadius: 1.10,
    nestScale: 1.02,
    eggCount: 6,
    eggScale: 1.0,
    eggPalette: 'warm_olive',
    isColonialHerbivore: true,
  },
  zhejiangopterus: {
    nestStyle: 'rock_sand_scrape',
    rimRadius: 0.62,
    nestScale: 0.60,
    eggCount: 3,
    eggScale: 0.48,
    eggPalette: 'pale_leathery',
    isColonialHerbivore: false,
  },

  // === MIOCENE WETLANDS TRUE EGG-LAYERS ===
  rhamphosuchus: {
    nestStyle: 'rock_sand_scrape',
    rimRadius: 1.38,
    nestScale: 1.28,
    eggCount: 7,
    eggScale: 1.12,
    elongatedEgg: true,
    eggPalette: 'pale_leathery',
    isColonialHerbivore: false,
  },
  mourasuchus: {
    nestStyle: 'dirt_rim',
    rimRadius: 1.42,
    nestScale: 1.32,
    eggCount: 7,
    eggScale: 1.10,
    elongatedEgg: true,
    eggPalette: 'pale_leathery',
    isColonialHerbivore: false,
  },

  // === JURASSIC TITANS COLOSSAL SAUROPODS (Strictly flat dry riverbanks, slope <= 0.20) ===
  mamenchisaurus: {
    nestStyle: 'sauropod_sand_nest',
    rimRadius: 1.46,
    nestScale: 1.34,
    eggCount: 6,
    eggScale: 1.24,
    eggPalette: 'cream_speckled',
    isColonialHerbivore: true,
  },
  supersaurus: {
    nestStyle: 'sauropod_sand_nest',
    rimRadius: 1.52,
    nestScale: 1.40,
    eggCount: 6,
    eggScale: 1.28,
    eggPalette: 'cream_speckled',
    isColonialHerbivore: true,
  },
  camarasaurus: {
    nestStyle: 'sauropod_sand_nest',
    rimRadius: 1.32,
    nestScale: 1.22,
    eggCount: 6,
    eggScale: 1.14,
    eggPalette: 'cream_speckled',
    isColonialHerbivore: true,
  },

  // === LATE TRIASSIC CHINLE PAINTED DESERT EGG-LAYERS ===
  coelophysis: {
    nestStyle: 'dirt_rim',
    rimRadius: 0.62,
    nestScale: 0.58,
    eggCount: 5,
    eggScale: 0.46,
    elongatedEgg: true,
    eggPalette: 'terracotta_speckled',
    isColonialHerbivore: false,
  },
  postosuchus: {
    nestStyle: 'rock_sand_scrape',
    rimRadius: 0.92,
    nestScale: 0.88,
    eggCount: 5,
    eggScale: 0.78,
    elongatedEgg: true,
    eggPalette: 'pale_leathery',
    isColonialHerbivore: false,
  },
  desmatosuchus: {
    nestStyle: 'dirt_rim',
    rimRadius: 0.96,
    nestScale: 0.90,
    eggCount: 5,
    eggScale: 0.84,
    eggPalette: 'cream_speckled',
    isColonialHerbivore: false,
  },

  // === KEM KEM ESCARPMENT TRUE EGG-LAYERS ===
  spinosaurus: {
    nestStyle: 'rock_sand_scrape',
    rimRadius: 1.24,
    nestScale: 1.14,
    eggCount: 5,
    eggScale: 1.10,
    elongatedEgg: true,
    eggPalette: 'terracotta_speckled',
    isColonialHerbivore: false,
  },
  carcharodontosaurus: {
    nestStyle: 'dirt_rim',
    rimRadius: 1.18,
    nestScale: 1.10,
    eggCount: 5,
    eggScale: 1.12,
    elongatedEgg: true,
    eggPalette: 'terracotta_speckled',
    isColonialHerbivore: false,
  },
  alanqa: {
    nestStyle: 'rock_sand_scrape',
    rimRadius: 0.66,
    nestScale: 0.64,
    eggCount: 3,
    eggScale: 0.52,
    eggPalette: 'pale_leathery',
    isColonialHerbivore: false,
  },
  rebbachisaurus: {
    nestStyle: 'sauropod_sand_nest',
    rimRadius: 1.38,
    nestScale: 1.26,
    eggCount: 6,
    eggScale: 1.18,
    eggPalette: 'cream_speckled',
    isColonialHerbivore: true,
  },
  aegisuchus: {
    nestStyle: 'rock_sand_scrape',
    rimRadius: 1.44,
    nestScale: 1.32,
    eggCount: 8,
    eggScale: 0.92,
    elongatedEgg: true,
    eggPalette: 'pale_leathery',
    isColonialHerbivore: false,
  },

  // === GOLMAYO & TREMP BASIN (SPAIN) TRUE EGG-LAYERS ===
  magnamanus: {
    nestStyle: 'vegetation_mound',
    rimRadius: 1.12,
    nestScale: 1.06,
    eggCount: 6,
    eggScale: 1.02,
    eggPalette: 'warm_olive',
    isColonialHerbivore: true,
  },
  adynomosaurus: {
    nestStyle: 'vegetation_mound',
    rimRadius: 0.94,
    nestScale: 0.90,
    eggCount: 6,
    eggScale: 0.88,
    eggPalette: 'cream_speckled',
    isColonialHerbivore: true,
  },

  // === CRETACEOUS AUSTRALIA (FLAT ROCKS VIC & EROMANGA/WINTON QLD) TRUE EGG-LAYERS ===
  strzelecki_megaraptorid: {
    nestStyle: 'dirt_rim',
    rimRadius: 0.94,
    nestScale: 0.90,
    eggCount: 5,
    eggScale: 0.88,
    elongatedEgg: true,
    eggPalette: 'terracotta_speckled',
    isColonialHerbivore: false,
  },
  victorian_carcharodontosaur: {
    nestStyle: 'dirt_rim',
    rimRadius: 0.78,
    nestScale: 0.74,
    eggCount: 5,
    eggScale: 0.72,
    elongatedEgg: true,
    eggPalette: 'terracotta_speckled',
    isColonialHerbivore: false,
  },
  southern_raptor: {
    nestStyle: 'dirt_rim',
    rimRadius: 0.56,
    nestScale: 0.54,
    eggCount: 5,
    eggScale: 0.45,
    elongatedEgg: true,
    eggPalette: 'blue_green_speckled',
    isColonialHerbivore: false,
  },
  tenuicruris: {
    nestStyle: 'bird_twig_nest',
    rimRadius: 0.28,
    nestScale: 0.32,
    eggCount: 3,
    eggScale: 0.20,
    eggPalette: 'cream_speckled',
    isColonialHerbivore: false,
  },
  haliskia: {
    nestStyle: 'rock_sand_scrape',
    rimRadius: 0.62,
    nestScale: 0.60,
    eggCount: 3,
    eggScale: 0.48,
    eggPalette: 'pale_leathery',
    isColonialHerbivore: false,
  },
  diamantinasaurus: {
    nestStyle: 'sauropod_sand_nest',
    rimRadius: 1.38,
    nestScale: 1.26,
    eggCount: 6,
    eggScale: 1.18,
    eggPalette: 'cream_speckled',
    isColonialHerbivore: true,
  },
};

/**
 * Live-bearing mammals that NEVER lay eggs or build dirt nests —
 * instead they bear live calves/foals/cubs that walk beside adults!
 */
const LIVE_BEARING_MAMMAL_IDS = new Set<string>([
  'woolly_mammoth',
  'homotherium',
  'helmeted_muskox',
  'western_camel',
  'ice_age_horse',
  'short_faced_bear',
  'bison_antiquus',
  'parectypodus',
  'adelobasileus',
  'multituberculate',
  'bishops_whitmorei',
  'acrophyseter',
  'aegyptonycteris',
  'aelurodon',
]);

function deriveCladeBehavior(speciesId: string, style: NestStyle): NestCladeBehavior {
  if (style === 'oviraptorid_brood_ring') return 'oviraptorid_brooder';
  if (style === 'sauropod_sand_nest') return 'sauropod_sand';
  if (style === 'vegetation_mound') return 'ornithischian_mound';
  if (
    speciesId === 'haliskia' ||
    speciesId === 'ferrodraco' ||
    speciesId === 'aerodraco' ||
    speciesId === 'caiuajara_dobruskii' ||
    speciesId === 'bennettazhia_oregonensis' ||
    speciesId === 'quetzalcoatlus' ||
    speciesId === 'rhamphorhynchus' ||
    speciesId === 'bellubrunnus' ||
    speciesId === 'alanqa' ||
    speciesId === 'zhejiangopterus'
  ) {
    return 'pterosaur_rookery';
  }
  return 'general_theropod_croc';
}

export function getSpeciesNestProfile(speciesId: string): SpeciesNestProfile | null {
  const entry = EGG_LAYING_SPECIES_PROFILES[speciesId];
  if (!entry) return null;
  return {
    speciesId,
    cladeBehavior: deriveCladeBehavior(speciesId, entry.nestStyle),
    ...entry,
  };
}

export function getSpeciesNestCladeBehavior(speciesId: string): NestCladeBehavior {
  return getSpeciesNestProfile(speciesId)?.cladeBehavior ?? 'general_theropod_croc';
}

export function canSpeciesLayEggs(speciesId: string): boolean {
  return speciesId in EGG_LAYING_SPECIES_PROFILES;
}

export function isLiveBearingMammal(speciesId: string): boolean {
  return LIVE_BEARING_MAMMAL_IDS.has(speciesId);
}

export interface NestSiteOptions {
  /** Strictly require sheltered low-valley forest clearing (for < 4°C winter compost mounds) */
  requireShelteredCompost?: boolean;
  /** Prefer sheltered clearings near river valley cottonwood/spruce edges (colonial herbivores) */
  preferValleyColony?: boolean;
  /** Minimum clearance radius free of cacti, shrubs, boulders, hoodoos, and tree trunks (default 4.0m) */
  clearRadius?: number;
  /** Maximum search radius from anchor (default 48m) */
  searchRadius?: number;
  /** Outer nest footprint radius for cardinal edge grounding validation */
  footprintRadius?: number;
}

export interface ValidatedNestSite {
  x: number;
  y: number;
  z: number;
  /** Lowest cardinal/center elevation used to guarantee zero floating edges */
  groundAnchorY: number;
  normalX: number;
  normalY: number;
  normalZ: number;
  elevationASL: number;
  biome: string;
  isCompostMound: boolean;
  nearbyTreeCount: number;
}

export interface InstancedNestInstance {
  x: number;
  groundAnchorY: number;
  z: number;
  normalX: number;
  normalY: number;
  normalZ: number;
  speciesId: string;
  isCompostMound: boolean;
  biome: string;
  elevationASL: number;
}

const MAX_NEST_INSTANCES = 36;
const _instNestDummy = new THREE.Object3D();
const _instNestNorm = new THREE.Vector3();
const _instNestTilt = new THREE.Quaternion();
const _instNestYaw = new THREE.Quaternion();
const _instNestColor = new THREE.Color();

class NestBuilderService {
  private eggMaterials: Map<EggPalette, THREE.MeshStandardMaterial> = new Map();
  private fernDryMat: THREE.MeshStandardMaterial | null = null;
  private fernMossMat: THREE.MeshStandardMaterial | null = null;
  private twigMat: THREE.MeshStandardMaterial | null = null;
  private pebbleLightMat: THREE.MeshStandardMaterial | null = null;
  private pebbleDarkMat: THREE.MeshStandardMaterial | null = null;
  private soilMaterials: Map<string, THREE.MeshStandardMaterial> = new Map();

  // Pooled InstancedMesh buffers for all nest mounds & egg clutches (strictly castShadow = false -> <= 3 draw calls total)
  private poolScene: THREE.Scene | null = null;
  private sandDirtMoundPool: THREE.InstancedMesh | null = null;
  private vegMoundPool: THREE.InstancedMesh | null = null;
  private eggClutchPool: THREE.InstancedMesh | null = null;

  private ensureMaterials(): void {
    if (this.eggMaterials.size > 0) return;

    const makeSpeckledEggMat = (baseHex: string, spotHex: string, midHex: string) => {
      const canvas = document.createElement('canvas');
      canvas.width = 16;
      canvas.height = 16;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = baseHex;
        ctx.fillRect(0, 0, 16, 16);
        const spots = [
          [2, 3], [6, 2], [11, 4], [14, 7], [4, 9], [8, 6],
          [10, 12], [3, 13], [13, 13], [7, 11], [1, 8], [9, 2],
        ];
        ctx.fillStyle = spotHex;
        for (const [sx, sy] of spots) {
          ctx.fillRect(sx, sy, 2, 2);
        }
        ctx.fillStyle = midHex;
        for (let i = 0; i < 16; i += 3) {
          ctx.fillRect(i, (i * 5 + 1) % 15, 1, 2);
        }
      }
      const tex = new THREE.CanvasTexture(canvas);
      tex.magFilter = THREE.NearestFilter;
      tex.minFilter = THREE.NearestFilter;
      tex.generateMipmaps = false;
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;

      return new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.74,
        metalness: 0.02,
      });
    };

    this.eggMaterials.set('cream_speckled', makeSpeckledEggMat('#e7dbc1', '#7d5a3b', '#bfa582'));
    this.eggMaterials.set('warm_olive', makeSpeckledEggMat('#d8d2b6', '#5e6542', '#a69d78'));
    this.eggMaterials.set('terracotta_speckled', makeSpeckledEggMat('#d4baa0', '#6d3d28', '#a87d5c'));
    this.eggMaterials.set('blue_green_speckled', makeSpeckledEggMat('#b7cfc9', '#415d5a', '#85a6a0'));
    this.eggMaterials.set('pale_leathery', makeSpeckledEggMat('#e6dfc9', '#a69577', '#cec2a6'));

    this.fernDryMat = AssetCache.getPixelPaintMaterial('#7c6b42', 0.92, 0.02);
    this.fernMossMat = AssetCache.getPixelPaintMaterial('#55663b', 0.90, 0.02);
    this.twigMat = AssetCache.getPixelPaintMaterial('#56422c', 0.93, 0.02);
    this.pebbleLightMat = AssetCache.getPixelPaintMaterial('#a88d6d', 0.94, 0.02);
    this.pebbleDarkMat = AssetCache.getPixelPaintMaterial('#78634d', 0.95, 0.02);
  }

  private buildMergedMoundGeometry(kind: 'sand_dirt' | 'veg_compost'): THREE.BufferGeometry {
    const parts: THREE.BufferGeometry[] = [];
    const pushBox = (
      w: number,
      h: number,
      d: number,
      px: number,
      py: number,
      pz: number,
      rx = 0,
      ry = 0,
      rz = 0
    ) => {
      const g = new THREE.BoxGeometry(w, h, d);
      if (rx !== 0) g.rotateX(rx);
      if (ry !== 0) g.rotateY(ry);
      if (rz !== 0) g.rotateZ(rz);
      g.translate(px, py, pz);
      parts.push(g);
    };

    // Embedded wide earthen pad so zero rim quadrants ever hover above terrain
    pushBox(2.50, 0.36, 2.44, 0, -0.08, 0, 0, 0.18, 0);
    pushBox(1.66, 0.22, 1.66, 0, 0.01, 0, 0, 0.62, 0);

    const rimCount = 10;
    const rimRadius = 0.98;
    for (let i = 0; i < rimCount; i++) {
      const a = (i / rimCount) * Math.PI * 2;
      const jitterR = rimRadius + Math.sin(i * 2.7) * 0.05;
      const rx = Math.cos(a) * jitterR;
      const rz = Math.sin(a) * jitterR;
      const segH = kind === 'veg_compost' ? 0.24 + (i % 2) * 0.05 : 0.17 + (i % 3) * 0.03;
      pushBox(0.70, segH + 0.18, 0.46, rx * 1.04, segH * 0.5 - 0.08, rz * 1.04, 0.12, -a, 0);
      pushBox(0.56, segH, 0.32, rx * 0.88, segH * 0.5 + 0.03, rz * 0.88, -0.14, -a + 0.1, 0);
    }

    if (kind === 'veg_compost') {
      // Plant-lined compost mulch ring & leafy central cushion
      pushBox(1.36, 0.05, 1.24, 0, 0.12, 0, 0, 0.4, 0);
      pushBox(0.74, 0.06, 0.38, -0.22, 0.21, 0.14, 0.06, 0.45, -0.05);
      pushBox(0.68, 0.06, 0.36, 0.22, 0.20, -0.14, -0.05, -0.60, 0.05);
    }

    const merged = mergeGeometries(parts, false);
    for (const g of parts) g.dispose();
    return merged ?? new THREE.BoxGeometry(2.2, 0.32, 2.2);
  }

  private buildMergedEggClutchGeometry(): THREE.BufferGeometry {
    const parts: THREE.BufferGeometry[] = [];
    const baseEggPositions: [number, number, number, number, number][] = [
      [-0.27, -0.21, 0.18, 0.35, 0.10],
      [0.23, -0.19, -0.15, -0.52, 0.09],
      [0.01, 0.02, 0.10, 0.88, -0.08],
      [-0.23, 0.22, -0.16, -0.22, -0.11],
      [0.25, 0.19, 0.13, 0.68, 0.09],
      [-0.02, -0.31, 0.22, 1.25, 0.06],
    ];
    for (let i = 0; i < baseEggPositions.length; i++) {
      const [bx, bz, rx, ry, rz] = baseEggPositions[i];
      const ey = 0.145 + 0.08;
      const body = new THREE.BoxGeometry(0.19, 0.22, 0.17);
      body.rotateX(rx);
      body.rotateY(ry);
      body.rotateZ(rz);
      body.translate(bx, ey, bz);
      parts.push(body);

      const cap = new THREE.BoxGeometry(0.13, 0.06, 0.12);
      cap.rotateX(rx);
      cap.rotateY(ry);
      cap.rotateZ(rz);
      cap.translate(bx, ey + 0.11, bz);
      parts.push(cap);
    }
    const merged = mergeGeometries(parts, false);
    for (const g of parts) g.dispose();
    return merged ?? new THREE.BoxGeometry(0.2, 0.22, 0.2);
  }

  private ensureInstancedPools(scene: THREE.Scene): void {
    this.ensureMaterials();
    if (this.poolScene === scene && this.sandDirtMoundPool && this.vegMoundPool && this.eggClutchPool) {
      return;
    }
    if (this.poolScene && this.poolScene !== scene) {
      this.disposeInstancedPools();
    }
    this.poolScene = scene;

    const sandMat = AssetCache.getPixelPaintMaterial('#9d815d', 0.95, 0.01);
    const vegMat = AssetCache.getPixelPaintMaterial('#5e5336', 0.95, 0.01);
    const eggMat = this.eggMaterials.get('cream_speckled')!;

    this.sandDirtMoundPool = new THREE.InstancedMesh(
      this.buildMergedMoundGeometry('sand_dirt'),
      sandMat,
      MAX_NEST_INSTANCES
    );
    this.sandDirtMoundPool.name = 'InstancedNestMounds_SandDirt';
    this.sandDirtMoundPool.castShadow = false;
    this.sandDirtMoundPool.receiveShadow = true;
    this.sandDirtMoundPool.frustumCulled = false;
    this.sandDirtMoundPool.count = 0;
    this.sandDirtMoundPool.visible = false;
    scene.add(this.sandDirtMoundPool);

    this.vegMoundPool = new THREE.InstancedMesh(
      this.buildMergedMoundGeometry('veg_compost'),
      vegMat,
      MAX_NEST_INSTANCES
    );
    this.vegMoundPool.name = 'InstancedNestMounds_Vegetation';
    this.vegMoundPool.castShadow = false;
    this.vegMoundPool.receiveShadow = true;
    this.vegMoundPool.frustumCulled = false;
    this.vegMoundPool.count = 0;
    this.vegMoundPool.visible = false;
    scene.add(this.vegMoundPool);

    this.eggClutchPool = new THREE.InstancedMesh(
      this.buildMergedEggClutchGeometry(),
      eggMat,
      MAX_NEST_INSTANCES
    );
    this.eggClutchPool.name = 'InstancedNestEggClutches';
    this.eggClutchPool.castShadow = false;
    this.eggClutchPool.receiveShadow = false;
    this.eggClutchPool.frustumCulled = false;
    this.eggClutchPool.count = 0;
    this.eggClutchPool.visible = false;
    scene.add(this.eggClutchPool);
  }

  /**
   * Syncs all active nests into 3 pooled THREE.InstancedMesh draw calls (castShadow = false).
   * Uses scratch transforms with zero per-frame heap allocations.
   */
  public syncInstancedNests(scene: THREE.Scene, nests: Iterable<InstancedNestInstance>): void {
    this.ensureInstancedPools(scene);
    if (!this.sandDirtMoundPool || !this.vegMoundPool || !this.eggClutchPool) return;

    let sandIdx = 0;
    let vegIdx = 0;
    let eggIdx = 0;
    const region = getActiveRegion();
    const eraSpec = getEraWorldSpec(region);

    for (const nest of nests) {
      const profile = getSpeciesNestProfile(nest.speciesId);
      if (!profile) continue;
      if (sandIdx + vegIdx >= MAX_NEST_INSTANCES) break;

      _instNestNorm.set(nest.normalX, nest.normalY, nest.normalZ).normalize();
      _instNestTilt.setFromUnitVectors(UP_VEC, _instNestNorm);
      const yaw = (Math.sin(nest.x * 13.1 + nest.z * 29.7) * 43758.5453) % (Math.PI * 2);
      _instNestYaw.setFromAxisAngle(UP_VEC, yaw);

      _instNestDummy.position.set(nest.x, nest.groundAnchorY - 0.08, nest.z);
      _instNestDummy.quaternion.copy(_instNestTilt).multiply(_instNestYaw);
      const jitterScale = 0.92 + Math.abs(Math.sin(nest.x * 0.37 + nest.z * 0.61)) * 0.16;
      const s = profile.nestScale * jitterScale;
      _instNestDummy.scale.set(s, Math.max(0.65, s * 0.9), s);
      _instNestDummy.updateMatrix();

      const useVegPool =
        nest.isCompostMound ||
        profile.nestStyle === 'vegetation_mound' ||
        profile.nestStyle === 'bird_twig_nest';

      if (useVegPool && vegIdx < MAX_NEST_INSTANCES) {
        this.vegMoundPool.setMatrixAt(vegIdx, _instNestDummy.matrix);
        const shade = nest.isCompostMound ? 0.86 : 0.96 + (vegIdx % 3) * 0.04;
        _instNestColor.setRGB(shade * 0.94, shade * 0.98, shade * 0.84);
        this.vegMoundPool.setColorAt(vegIdx, _instNestColor);
        vegIdx++;
      } else if (sandIdx < MAX_NEST_INSTANCES) {
        this.sandDirtMoundPool.setMatrixAt(sandIdx, _instNestDummy.matrix);
        if (eraSpec.terrainMode === 'paleo_dem') {
          _instNestColor.set(eraSpec.shader.groundFlatA);
        } else if (region === 'cutler_permian' || region === 'kem_kem') {
          _instNestColor.set('#b46b48');
        } else if (profile.nestStyle === 'sauropod_sand_nest') {
          _instNestColor.set('#cbb082');
        } else {
          _instNestColor.set('#9c8260');
        }
        this.sandDirtMoundPool.setColorAt(sandIdx, _instNestColor);
        sandIdx++;
      }

      if (eggIdx < MAX_NEST_INSTANCES) {
        const es = profile.eggScale;
        const elong = profile.elongatedEgg ? 1.24 : 1.0;
        _instNestDummy.scale.set(es, es * elong, es);
        _instNestDummy.updateMatrix();
        this.eggClutchPool.setMatrixAt(eggIdx, _instNestDummy.matrix);
        if (profile.eggPalette === 'blue_green_speckled') {
          _instNestColor.set('#b7cfc9');
        } else if (profile.eggPalette === 'terracotta_speckled') {
          _instNestColor.set('#d4baa0');
        } else if (profile.eggPalette === 'warm_olive') {
          _instNestColor.set('#d8d2b6');
        } else {
          _instNestColor.set('#e7dbc1');
        }
        this.eggClutchPool.setColorAt(eggIdx, _instNestColor);
        eggIdx++;
      }
    }

    this.sandDirtMoundPool.count = sandIdx;
    this.sandDirtMoundPool.visible = sandIdx > 0;
    this.sandDirtMoundPool.instanceMatrix.needsUpdate = true;
    if (this.sandDirtMoundPool.instanceColor) this.sandDirtMoundPool.instanceColor.needsUpdate = true;

    this.vegMoundPool.count = vegIdx;
    this.vegMoundPool.visible = vegIdx > 0;
    this.vegMoundPool.instanceMatrix.needsUpdate = true;
    if (this.vegMoundPool.instanceColor) this.vegMoundPool.instanceColor.needsUpdate = true;

    this.eggClutchPool.count = eggIdx;
    this.eggClutchPool.visible = eggIdx > 0;
    this.eggClutchPool.instanceMatrix.needsUpdate = true;
    if (this.eggClutchPool.instanceColor) this.eggClutchPool.instanceColor.needsUpdate = true;
  }

  /**
   * Samples center and 4 cardinal footprint edges to ensure dry, gentle terrain (< 0.20 slope)
   * with zero floating rims or water submersion.
   */
  public sampleAndVerifyGround(
    x: number,
    z: number,
    footprintRadius = 0.95
  ): {
    valid: boolean;
    x: number;
    y: number;
    z: number;
    groundAnchorY: number;
    normalX: number;
    normalY: number;
    normalZ: number;
    elevationASL: number;
    biome: string;
  } {
    const center = RealTerrainDEM.sampleTerrain(x, z);
    const waterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(x, z);
    const nS = RealTerrainDEM.sampleTerrain(x, z - footprintRadius);
    const sS = RealTerrainDEM.sampleTerrain(x, z + footprintRadius);
    const eS = RealTerrainDEM.sampleTerrain(x + footprintRadius, z);
    const wS = RealTerrainDEM.sampleTerrain(x - footprintRadius, z);

    const minY = Math.min(center.y, nS.y, sS.y, eS.y, wS.y);
    const maxY = Math.max(center.y, nS.y, sS.y, eS.y, wS.y);
    const riverEval = CustomRiverSystem.evaluateRiverGeometry(x, z);
    const insideRiver = riverEval.zone !== 'dry' || riverEval.distToWaterEdge <= 0.6;

    const valid =
      !insideRiver &&
      minY > waterY + 0.95 &&
      center.slope <= 0.20 &&
      center.normalY >= 0.96 &&
      maxY - minY <= 0.36;

    return {
      valid,
      x,
      y: center.y,
      z,
      groundAnchorY: minY,
      normalX: center.normalX,
      normalY: center.normalY,
      normalZ: center.normalZ,
      elevationASL: center.elevationASL,
      biome: center.biome,
    };
  }

  /**
   * Searches radially around (anchorX, anchorZ) for a clear, dry, gentle slope (< 0.20)
   * suitable for grounding a colonial nest mound or compost mound.
   */
  public findBestNestSite(
    anchorX: number,
    anchorZ: number,
    opts?: NestSiteOptions
  ): ValidatedNestSite | null {
    const clearRadius = opts?.clearRadius ?? 3.6;
    const searchRadius = opts?.searchRadius ?? 46.0;
    const footprintRadius = opts?.footprintRadius ?? 0.95;
    const requireShelteredCompost = Boolean(opts?.requireShelteredCompost);
    const preferValleyColony = Boolean(opts?.preferValleyColony);

    let bestSite: ValidatedNestSite | null = null;
    let bestScore = -Infinity;

    const ringCount = 5;
    const baseAngle = Math.abs(Math.sin(anchorX * 0.17 + anchorZ * 0.23)) * Math.PI * 2;

    for (let ring = 0; ring <= ringCount; ring++) {
      const r = ring === 0 ? 0 : (ring / ringCount) * searchRadius;
      const steps = ring === 0 ? 1 : 8 + ring * 2;
      for (let i = 0; i < steps; i++) {
        const ang = baseAngle + (i / steps) * Math.PI * 2;
        const cx = anchorX + Math.cos(ang) * r;
        const cz = anchorZ + Math.sin(ang) * r;

        const g = this.sampleAndVerifyGround(cx, cz, footprintRadius);
        if (!g.valid) continue;
        if (!CollisionSystem.isSpotClearOfFloraAndProps(cx, cz, clearRadius)) continue;

        const nearbyTreeCount = CollisionSystem.countTreesInRing(cx, cz, clearRadius + 0.8, 22.0);
        if (requireShelteredCompost && (nearbyTreeCount < 1 || g.biome === 'cliff_overlook')) {
          continue;
        }

        let score = 100.0 - r * 0.45 - (1.0 - g.normalY) * 180.0;
        if (requireShelteredCompost || preferValleyColony) {
          score += Math.min(6, nearbyTreeCount) * 8.0;
          if (g.biome === 'floodplain_prairie' || g.biome === 'river_oxbow') {
            score += 12.0;
          }
        }

        if (score > bestScore) {
          bestScore = score;
          bestSite = {
            x: g.x,
            y: g.y,
            z: g.z,
            groundAnchorY: g.groundAnchorY,
            normalX: g.normalX,
            normalY: g.normalY,
            normalZ: g.normalZ,
            elevationASL: g.elevationASL,
            biome: g.biome,
            isCompostMound: requireShelteredCompost,
            nearbyTreeCount,
          };
        }
      }
      if (bestSite && ring >= 2) break;
    }

    return bestSite;
  }

  /**
   * Builds only optional lightweight interactive props (such as a bird's collectible molted feather)
   * while the nest mound & egg clutch itself is rendered in pooled InstancedMesh (castShadow = false).
   */
  public buildGroundedNestMesh(site: ValidatedNestSite, speciesId: string): THREE.Group | null {
    const profile = getSpeciesNestProfile(speciesId);
    if (!profile) return null;

    this.ensureMaterials();
    const group = new THREE.Group();
    group.position.set(site.x, site.groundAnchorY - 0.08, site.z);

    if (profile.nestStyle === 'bird_twig_nest') {
      const s = profile.nestScale;
      const featherQuillMat = AssetCache.getPixelPaintMaterial('#efe8d8', 0.72, 0.04);
      const featherVaneMat = AssetCache.getPixelPaintMaterial('#c9944c', 0.80, 0.04);
      const featherGroup = new THREE.Group();
      featherGroup.name = 'molted_feather_prop';
      featherGroup.position.set(0.72 * s + 0.14, 0.11, 0.26 * s);
      featherGroup.rotation.set(0.05, 0.65, 0.08);
      const qMesh = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.016, 0.34), featherQuillMat);
      const vMesh1 = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.014, 0.22), featherVaneMat);
      vMesh1.position.set(0, 0.004, 0.04);
      const vMesh2 = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.014, 0.11), featherQuillMat);
      vMesh2.position.set(0, 0.005, 0.13);
      featherGroup.add(qMesh, vMesh1, vMesh2);
      mergeStaticGroupMeshes(featherGroup, { forceCastShadow: false, namePrefix: 'MoltedFeather' });
      group.add(featherGroup);
    }

    return group;
  }

  private disposeInstancedPools(): void {
    const pools = [this.sandDirtMoundPool, this.vegMoundPool, this.eggClutchPool];
    for (const p of pools) {
      if (!p) continue;
      p.geometry.dispose();
      p.parent?.remove(p);
    }
    this.sandDirtMoundPool = null;
    this.vegMoundPool = null;
    this.eggClutchPool = null;
    this.poolScene = null;
  }

  public dispose(): void {
    this.disposeInstancedPools();
    for (const mat of this.eggMaterials.values()) {
      mat.map?.dispose();
      mat.dispose();
    }
    this.eggMaterials.clear();
    this.soilMaterials.clear();
  }
}

export const NestBuilder = new NestBuilderService();
