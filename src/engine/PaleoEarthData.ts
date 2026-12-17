import { EraCategoryId, ExpeditionRegionId } from '../types/paleo';
import { PROMOTED_SITE_ROSTERS } from '../data/siteSchema';
import { ERA_WORLD_ORDER, getEraWorldSpec } from './EraWorldRegistry';
import type { UnifiedContinentId } from './EromangaBiome';

export type GtsPeriodCode = 'Q' | 'N' | 'Pg' | 'K' | 'J' | 'T' | 'P' | 'C' | 'D' | 'S' | 'O' | 'Є';

export interface GtsPeriodSpec {
  code: GtsPeriodCode;
  name: string;
  eraGroup: string;
  startMa: number;
  endMa: number;
  midMa: number;
  color: string;
  overview: string;
  climate: string;
  geography: string;
  flora: string;
  fauna: string;
  ttsNarration: string;
}

export interface MassExtinctionMarker {
  id: string;
  ma: number;
  label: string;
  shortLabel: string;
  summary: string;
}

export interface PaleoClimateReadout {
  ma: number;
  o2Pct: number;
  co2Ppm: number;
  tempC: number;
  period: GtsPeriodSpec;
  atmosphereHex: string;
  fogTintHex: number;
  sunWarmthHex: number;
  hazeOpacity: number;
}

export interface PaleoWorldPinSpec {
  regionId: ExpeditionRegionId;
  name: string;
  shortName: string;
  ma: number;
  modernLat: number;
  modernLon: number;
  paleoLat: number;
  paleoLon: number;
  eraCategory: EraCategoryId;
  accentHex: string;
  ageLabel: string;
  highlightSpecies: string;
}

export type LonLatRing = [number, number][]; // [lon, lat][]

// =========================================================================
// 540 Ma GEOLOGIC TIME SCALE (GTS) RIBBON & PERIOD ENCYCLOPEDIA
// =========================================================================
export const GTS_PERIODS: GtsPeriodSpec[] = [
  {
    code: 'Q',
    name: 'Quaternary',
    eraGroup: 'Cenozoic',
    startMa: 2.58,
    endMa: 0,
    midMa: 0.012,
    color: '#fef08a',
    overview:
      'Spanning the last 2.58 million years to the Present, the Quaternary alternates between vast continental Ice Ages and warm interglacials like today.',
    climate:
      'Atmospheric CO₂ oscillated between 180–280 ppm during glacial maxima and ~420 ppm today; global mean temperature spans ~10°C (Ice Age) to 14.7°C (Modern). Oxygen holds steady near 20.6–20.9%.',
    geography:
      'Continents rest in near-modern positions, with lower Ice Age sea levels exposing the Beringia land bridge and St. Mary Ice-Free Corridor.',
    flora:
      'Cold mammoth steppe grasses, sagebrush, boreal spruce corridors, and lush modern tropical rainforests on volcanic Pacific islands.',
    fauna:
      'Woolly mammoths, scimitar-toothed Homotherium, short-faced bears, western camels, horses, and modern sanctuary stewardship.',
    ttsNarration:
      'Quaternary Period, two point six million years ago to Today. Cycles of continental glaciers shaped the Mammoth Steppe alongside modern tropical sanctuaries.',
  },
  {
    code: 'N',
    name: 'Neogene',
    eraGroup: 'Cenozoic',
    startMa: 23.03,
    endMa: 2.58,
    midMa: 11,
    color: '#fde047',
    overview:
      'An epoch of expanding savannas, rising mountain belts, mega-wetlands in western Amazonia, and gigantic marine and freshwater predators.',
    climate:
      'Gradual cooling from the Middle Miocene Climatic Optimum (~18°C) toward cooler late Miocene conditions, with CO₂ around 350–500 ppm and O₂ near 21%.',
    geography:
      'Himalayas uplifted rapidly, South America formed the vast Pebas Mega-Marsh, and nutrient-rich upwelling along Peru fed productive coastal bays.',
    flora:
      'Spread of C4 grasslands, deciduous oak-cottonwood washes in New Mexico, and dense tropical gallery swamps.',
    fauna:
      'Bone-crushing Aelurodon canid packs, killer sperm whale Acrophyseter, duck-faced giant caiman Mourasuchus, and 10-meter gharial Rhamphosuchus.',
    ttsNarration:
      'Neogene Period, twenty-three to two point six million years ago. Rising mountains, expanding savannas, Amazonian mega-marshes, and giant river crocodilians defined the Miocene world.',
  },
  {
    code: 'Pg',
    name: 'Paleogene',
    eraGroup: 'Cenozoic',
    startMa: 66.0,
    endMa: 23.03,
    midMa: 37,
    color: '#fdba74',
    overview:
      'Following the K-Pg asteroid impact, mammals and birds radiated swiftly into warm hothouse forests and shallow Tethys mangrove coastlines.',
    climate:
      'Greenhouse warmth peaking in the Eocene (~22–25°C mean global temp), high CO₂ (~900–1,400 ppm), and ~21.5% oxygen supporting lush pole-to-pole jungles.',
    geography:
      'India collided with Asia while the shrinking Tethys Sea flooded northern Africa into the Fayum mangrove estuaries.',
    flora:
      'Tropical mangrove swamps along the Egyptian coast, palms, and emerging deciduous angiosperm canopies.',
    fauna:
      'Early whales, archaic hoofed mammals, and giant swooping Eocene bats like Aegyptonycteris knightae.',
    ttsNarration:
      'Paleogene Period, sixty-six to twenty-three million years ago. After the end-Cretaceous extinction, warm Eocene mangrove estuaries fostered an explosive radiation of mammals and giant bats.',
  },
  {
    code: 'K',
    name: 'Cretaceous',
    eraGroup: 'Mesozoic',
    startMa: 145.0,
    endMa: 66.0,
    midMa: 98,
    color: '#86efac',
    overview:
      'The zenith of dinosaur diversity, flooded epicontinental seaways, flowering plants, and colossal predators before the 66 Ma Chicxulub impact.',
    climate:
      'Warm greenhouse Earth (~20–24°C global mean), elevated CO₂ (1,000–1,800 ppm), and rich oxygen (21–24%) fueling towering forests and giant apex fauna.',
    geography:
      'High sea levels split North America with the Western Interior Seaway, turned Europe into the Ibero-Armorican islands, drowned North Africa in Kem Kem deltas, and flooded eastern mainland Australia under the fluctuating Eromanga continental inland sea bordered by the Whitsunday Volcanic Arc.',
    flora:
      'First flowering angiosperms mingling with Metasequoia redwoods, Austrosequoia, cypress swamps, Weichselia ferns, and polar Araucaria forests.',
    fauna:
      'Tyrannosaurus, Triceratops, Spinosaurus, Aegisuchus Shieldcroc, Deinosuchus, Borealopelta, Magnamanus, Adynomosaurus, Kronosaurus, crested Umoonasaurus, and polar Leaellynasaura.',
    ttsNarration:
      'Cretaceous Period, one hundred forty-five to sixty-six million years ago. High inland seas, rising flowering plants, and iconic dinosaurs like Tyrannosaurus and Spinosaurus ruled the globe.',
  },
  {
    code: 'J',
    name: 'Jurassic',
    eraGroup: 'Mesozoic',
    startMa: 201.4,
    endMa: 145.0,
    midMa: 150,
    color: '#38bdf8',
    overview:
      'Age of colossal sauropods and warm coral-rimmed archipelagos as Pangaea fractured into widening oceanic rifts.',
    climate:
      'Humid greenhouse climate averaging ~19–21°C, high CO₂ (~1,400–1,900 ppm), and moderate oxygen (~19–21%), free of polar ice caps.',
    geography:
      'The North Atlantic began unzipping; Europe formed tropical Solnhofen Plattenkalk lagoons while broad Morrison floodplains crossed western North America.',
    flora:
      'Dense Araucaria conifer canopies, ginkgos, cycads, and expansive fern savannas feeding colossal herbivores.',
    fauna:
      'Supersaurus, Brachiosaurus, Mamenchisaurus, Allosaurus, Stegosaurus, feathered Archaeopteryx, and Rhamphorhynchus pterosaurs.',
    ttsNarration:
      'Jurassic Period, two hundred one to one hundred forty-five million years ago. Breaking supercontinents and towering fern-conifer plains nourished giant sauropods and the earliest birds.',
  },
  {
    code: 'T',
    name: 'Triassic',
    eraGroup: 'Mesozoic',
    startMa: 251.9,
    endMa: 201.4,
    midMa: 215,
    color: '#c084fc',
    overview:
      'Recovery from the Great Dying ushered in fierce megamonsoons across unified Pangaea and the dawn of dinosaurs, pterosaurs, and mammals.',
    climate:
      'Hot, strongly seasonal megamonsoon climate (~21°C global mean), elevated CO₂ (~1,700–2,300 ppm), and low atmospheric oxygen (~15–18%).',
    geography:
      'All landmasses remained fused in the C-shaped supercontinent Pangaea bordering the vast Panthalassic Ocean and Tethys embayment.',
    flora:
      'Giant Chinle Araucarioxylon conifers, seed ferns, cycads, and streamside horsetails.',
    fauna:
      'Early theropod Coelophysis, armored aetosaur Desmatosuchus, terrestrial predator Postosuchus, and tiny proto-mammal Adelobasileus.',
    ttsNarration:
      'Triassic Period, two hundred fifty-two to two hundred one million years ago. Across supercontinent Pangaea, seasonal monsoons and painted river basins birthed the very first dinosaurs.',
  },
  {
    code: 'P',
    name: 'Permian',
    eraGroup: 'Paleozoic',
    startMa: 298.9,
    endMa: 251.9,
    midMa: 275,
    color: '#fb923c',
    overview:
      'Consolidation of Pangaea dried interior basins into sweeping red-bed deserts and deltas ruled by sail-backed synapsids before the P-Tr extinction.',
    climate:
      'Transitioned from late glacial coolness to arid continental heat (17–23°C mean), with oxygen surging to ~26–30% in the Early Permian before falling steeply at 252 Ma.',
    geography:
      'Appalachian and Ural orogenies welded northern Laurasia to southern Gondwana into one pole-to-pole Pangaean supercontinent.',
    flora:
      'Glossopteris tongue-ferns across southern Gondwana, walchian conifers, and Calamites reed thickets along Cutler oases.',
    fauna:
      'Sail-backed Dimetrodon and Edaphosaurus, boomerang-headed Diplocaulus, freshwater shark Orthacanthus, and Brazilian Bageherpeton.',
    ttsNarration:
      'Permian Period, two hundred ninety-nine to two hundred fifty-two million years ago. Unified Pangaea swung from oxygen-rich red-bed deltas to the catastrophic end-Permian extinction.',
  },
  {
    code: 'C',
    name: 'Carboniferous',
    eraGroup: 'Paleozoic',
    startMa: 358.9,
    endMa: 298.9,
    midMa: 325,
    color: '#67e8f9',
    overview:
      'Sprawling equatorial coal-forest swamps buried vast carbon reserves, driving atmospheric oxygen to the highest levels in Earth history.',
    climate:
      'Cooler late-Paleozoic icehouse (~13–15°C mean), low CO₂ (~350–450 ppm), and hyper-oxygenated air peaking near 31–33% O₂.',
    geography:
      'Colliding continental blocks raised towering mountain ranges and vast coastal deltaic peat basins.',
    flora:
      'Giant lycopsid scale-trees (Lepidodendron), Sigillaria, tree ferns, and towering Calamites.',
    fauna:
      'Colossal two-meter Arthropleura millipedes, giant Griffinfly insects, and early amniote reptiles.',
    ttsNarration:
      'Carboniferous Period, three hundred fifty-nine to two hundred ninety-nine million years ago. Vast coal swamps drove oxygen above thirty percent, fueling giant arthropods.',
  },
  {
    code: 'D',
    name: 'Devonian',
    eraGroup: 'Paleozoic',
    startMa: 419.2,
    endMa: 358.9,
    midMa: 388,
    color: '#d97706',
    overview:
      'The Age of Fishes witnessed the greening of continents by early vascular forests and the first four-limbed tetrapods stepping onto mudflats.',
    climate:
      'Warm greenhouse oceans (~20–22°C), falling CO₂ (~1,800–2,600 ppm as roots weathered rock), and rising oxygen (~18–22%).',
    geography:
      'Euramerica (Old Red Sandstone continent) straddled the equator north of southern supercontinent Gondwana.',
    flora:
      'First true rooted trees such as Archaeopteris forming the earliest terrestrial canopies.',
    fauna:
      'Armored Dunkleosteus placoderms, lobe-finned fishes, ammonoids, and pioneer tetrapods like Tiktaalik.',
    ttsNarration:
      'Devonian Period, four hundred nineteen to three hundred fifty-nine million years ago. Rooted forests greened the continents while lobe-finned vertebrates crawled ashore.',
  },
  {
    code: 'S',
    name: 'Silurian',
    eraGroup: 'Paleozoic',
    startMa: 443.8,
    endMa: 419.2,
    midMa: 432,
    color: '#99f6e4',
    overview:
      'Stable warm shallow seas rebuilt sprawling tabulate coral reefs as vascular plants and arthropods pioneered bare land.',
    climate:
      'Warming post-glacial climate (~18–20°C), high CO₂ (~2,500–3,500 ppm), and ~15–17% O₂.',
    geography:
      'Gondwana occupied high southern latitudes while Laurentia, Baltica, and Siberia drifted across warm tropical seas.',
    flora:
      'Minute leafless vascular pioneers such as Cooksonia colonizing damp shorelines.',
    fauna:
      'Giant sea scorpions (eurypterids), jawed acanthodian fishes, and crinoid gardens.',
    ttsNarration:
      'Silurian Period, four hundred forty-four to four hundred nineteen million years ago. Tropical reefs recovered as the earliest vascular plants gained a foothold on land.',
  },
  {
    code: 'O',
    name: 'Ordovician',
    eraGroup: 'Paleozoic',
    startMa: 485.4,
    endMa: 443.8,
    midMa: 465,
    color: '#14b8a6',
    overview:
      'An explosion of marine biodiversity packed warm epeiric oceans with trilobites, orthocone cephalopods, and early bryophyte land crusts.',
    climate:
      'Hot early seas cooling toward a sharp End-Ordovician glaciation; global temp ~16–22°C, CO₂ ~3,500–4,500 ppm, O₂ ~14%.',
    geography:
      'Extensive shallow carbonate platforms covered fragmented continents under high sea stands.',
    flora:
      'Marine algae and non-vascular liverwort mats creeping along tidal rock faces.',
    fauna:
      'Six-meter Cameroceras nautiloids, diverse trilobites, brachiopods, and jawless ostracoderms.',
    ttsNarration:
      'Ordovician Period, four hundred eighty-five to four hundred forty-four million years ago. Diverse coral-and-shell reefs thrived beneath immense orthocone cephalopods.',
  },
  {
    code: 'Є',
    name: 'Cambrian',
    eraGroup: 'Paleozoic',
    startMa: 541.0,
    endMa: 485.4,
    midMa: 515,
    color: '#65a30d',
    overview:
      'The Cambrian Explosion rapidly forged nearly every modern animal body plan across warm, barren-continent shallow seas.',
    climate:
      'Warm greenhouse oceans (~21–24°C), very high CO₂ (~4,500–5,500 ppm), and lower atmospheric oxygen (~12–13%).',
    geography:
      'Breakup of Rodinia scattered Laurentia, Baltica, Siberia, and Gondwana across equatorial waters devoid of land plants.',
    flora:
      'Microbial stromatolite reefs and marine phytoplankton meadows; continents remained bare rock.',
    fauna:
      'Apex predator Anomalocaris, five-eyed Opabinia, Burgess Shale arthropods, and armored trilobites.',
    ttsNarration:
      'Cambrian Period, five hundred forty-one to four hundred eighty-five million years ago. Complex eyes, shells, and predators erupted in Earth oceans during the Cambrian Explosion.',
  },
];

export const MASS_EXTINCTIONS: MassExtinctionMarker[] = [
  {
    id: 'kpg',
    ma: 66,
    label: '66 Ma · K–Pg Extinction',
    shortLabel: '66 Ma K–Pg',
    summary: 'Chicxulub bolide impact & Deccan volcanism ended non-avian dinosaurs, opening Cenozoic mammal dominance.',
  },
  {
    id: 'trj',
    ma: 201,
    label: '201 Ma · Tr–J Extinction',
    shortLabel: '201 Ma Tr–J',
    summary: 'Central Atlantic Magmatic Province rifting cleared rival pseudosuchians, allowing dinosaurs to dominate Jurassic land.',
  },
  {
    id: 'ptr',
    ma: 252,
    label: '252 Ma · P–Tr ("Great Dying")',
    shortLabel: '252 Ma P–Tr',
    summary: 'Siberian Traps flood basalts spiked CO₂ and dropped O₂, wiping ~90% of marine species at the Paleozoic-Mesozoic boundary.',
  },
];

export function getGtsPeriodAtMa(ma: number): GtsPeriodSpec {
  const clamped = Math.max(0, Math.min(540, ma));
  for (const p of GTS_PERIODS) {
    if (clamped >= p.endMa && clamped <= p.startMa) return p;
  }
  return GTS_PERIODS[0];
}

// Piecewise keyframe curve calibrated to Phanerozoic GEOCARB / paleoclimate estimates & prompt benchmarks
const CLIMATE_CURVE: { ma: number; o2: number; co2: number; temp: number }[] = [
  { ma: 0, o2: 20.6, co2: 420, temp: 14.7 },
  { ma: 0.012, o2: 20.7, co2: 200, temp: 10.0 }, // Last Glacial Maximum / Wally's Beach
  { ma: 2.6, o2: 20.9, co2: 320, temp: 13.8 },
  { ma: 12, o2: 21.1, co2: 380, temp: 17.5 },   // Miocene
  { ma: 37, o2: 21.5, co2: 1020, temp: 22.8 },  // Late Eocene (Fayum)
  { ma: 52, o2: 21.8, co2: 1450, temp: 25.0 },  // Early Eocene Optimum
  { ma: 66, o2: 22.6, co2: 1180, temp: 21.4 },  // Maastrichtian
  { ma: 98, o2: 23.4, co2: 1650, temp: 23.2 },  // Cenomanian Thermal Maximum (Kem Kem)
  { ma: 130, o2: 21.8, co2: 1320, temp: 20.5 }, // Early Cretaceous
  { ma: 150, o2: 20.4, co2: 1620, temp: 20.2 }, // Late Jurassic (Morrison / Solnhofen)
  { ma: 190, o2: 18.8, co2: 1780, temp: 20.6 },
  { ma: 215, o2: 16.5, co2: 1920, temp: 21.5 }, // Late Triassic (Chinle)
  { ma: 252, o2: 17.5, co2: 2250, temp: 23.8 }, // P-Tr Spike
  { ma: 265, o2: 25.8, co2: 880, temp: 20.4 },  // Late Permian (Rio do Rasto)
  { ma: 288, o2: 29.4, co2: 560, temp: 17.6 },  // Early Permian (Cutler)
  { ma: 325, o2: 32.0, co2: 390, temp: 13.6 },  // Carboniferous coal maximum
  { ma: 388, o2: 20.0, co2: 2100, temp: 21.0 }, // Devonian
  { ma: 432, o2: 16.2, co2: 2950, temp: 19.4 }, // Silurian
  { ma: 465, o2: 14.2, co2: 3850, temp: 18.5 }, // Ordovician
  { ma: 540, o2: 12.6, co2: 4950, temp: 22.2 }, // Cambrian
];

function hexLerp(c1: number, c2: number, t: number): number {
  const r1 = (c1 >> 16) & 0xff;
  const g1 = (c1 >> 8) & 0xff;
  const b1 = c1 & 0xff;
  const r2 = (c2 >> 16) & 0xff;
  const g2 = (c2 >> 8) & 0xff;
  const b2 = c2 & 0xff;
  const r = Math.round(r1 + (r2 - r1) * t);
  const g = Math.round(g1 + (g2 - g1) * t);
  const b = Math.round(b1 + (b2 - b1) * t);
  return (r << 16) | (g << 8) | b;
}

export function getClimateAtMa(ma: number): PaleoClimateReadout {
  const clamped = Math.max(0, Math.min(540, ma));
  let a = CLIMATE_CURVE[0];
  let b = CLIMATE_CURVE[CLIMATE_CURVE.length - 1];
  for (let i = 0; i < CLIMATE_CURVE.length - 1; i++) {
    if (clamped >= CLIMATE_CURVE[i].ma && clamped <= CLIMATE_CURVE[i + 1].ma) {
      a = CLIMATE_CURVE[i];
      b = CLIMATE_CURVE[i + 1];
      break;
    }
  }
  const span = Math.max(1e-6, b.ma - a.ma);
  const t = (clamped - a.ma) / span;
  const o2Pct = Number((a.o2 + (b.o2 - a.o2) * t).toFixed(1));
  const co2Ppm = Math.round(a.co2 + (b.co2 - a.co2) * t);
  const tempC = Number((a.temp + (b.temp - a.temp) * t).toFixed(1));
  const period = getGtsPeriodAtMa(clamped);

  // Compute subtle climate-driven atmosphere tint (icy cyan <=11.5°C, crisp azure ~15°C, golden amber greenhouse >=20°C, dusty copper high CO2)
  let atmosHexNum = 0x56b4f5;
  let fogTintHex = 0xc6e2f0;
  let sunWarmthHex = 0xfff5e4;
  if (tempC <= 12.2) {
    atmosHexNum = 0x7ad4ff;
    fogTintHex = 0xd2e8f6;
    sunWarmthHex = 0xf0f8ff;
  } else if (co2Ppm >= 1500 || tempC >= 21.5) {
    const heatT = Math.min(1, Math.max(0, (tempC - 18) / 7));
    atmosHexNum = hexLerp(0x4ba4eb, 0xf2a65a, heatT * 0.62);
    fogTintHex = hexLerp(0xc8dfea, 0xe8ccaa, heatT * 0.65);
    sunWarmthHex = hexLerp(0xfff4df, 0xffe4b8, heatT * 0.7);
  } else if (o2Pct >= 26) {
    atmosHexNum = 0x4ec4d4;
    fogTintHex = 0xd8b89c;
    sunWarmthHex = 0xffe8c6;
  }

  return {
    ma: Number(clamped.toFixed(3)),
    o2Pct,
    co2Ppm,
    tempC,
    period,
    atmosphereHex: `#${atmosHexNum.toString(16).padStart(6, '0')}`,
    fogTintHex,
    sunWarmthHex,
    hazeOpacity: Number((0.18 + Math.min(0.28, (co2Ppm / 4500) * 0.25)).toFixed(2)),
  };
}

// =========================================================================
// ALL 28 EXPEDITION WORLD GLOBE PINS & RECONSTRUCTED PALEOCOORDINATES
// =========================================================================
const PIN_PALEO_TABLE: Record<
  ExpeditionRegionId,
  { ma: number; paleoLat: number; paleoLon: number; highlightSpecies: string }
> = {
  costa_rica_sanctuary: { ma: 0, paleoLat: 9.8, paleoLon: -88.6, highlightSpecies: 'Sanctuary Residents (0 Wild)' },
  pleistocene_ice_age: { ma: 0.012, paleoLat: 49.3, paleoLon: -113.2, highlightSpecies: 'Woolly Mammoth · Homotherium · Western Camel' },
  tesuque_savanna: { ma: 12, paleoLat: 35.7, paleoLon: -104.2, highlightSpecies: 'Aelurodon ferox · Gomphotherium · Teleoceras' },
  pisco_coast: { ma: 8, paleoLat: -15.1, paleoLon: -73.8, highlightSpecies: 'Acrophyseter · Livyatan · Thalassocnus · Otodus' },
  pebas_basin: { ma: 11, paleoLat: -4.1, paleoLon: -71.0, highlightSpecies: 'Mourasuchus · Purussaurus · Stupendemys' },
  siwalik_foothills: { ma: 9, paleoLat: 28.4, paleoLon: 76.8, highlightSpecies: 'Rhamphosuchus · Sivatherium · Stegodon' },
  fayum_coast: { ma: 37, paleoLat: 24.8, paleoLon: 26.2, highlightSpecies: 'Aegyptonycteris · Basilosaurus · Arsinoitherium' },
  lost_basin: {
    ma: 75,
    paleoLat: 56.8,
    paleoLon: -88.5,
    highlightSpecies: 'Alberta 6 Horizons (84–66 Ma): Milk River · Oldman · Dinosaur Park · Bearpaw · Horseshoe Canyon · Scollard K–Pg',
  },
  tremp_basin: {
    ma: 68,
    paleoLat: 36.2,
    paleoLon: 1.5,
    highlightSpecies: PROMOTED_SITE_ROSTERS.tremp_basin.highlightSummary,
  },
  aguja_bayou: {
    ma: 78,
    paleoLat: 34.0,
    paleoLon: -84.2,
    highlightSpecies: PROMOTED_SITE_ROSTERS.aguja_bayou.highlightSummary,
  },
  kem_kem: {
    ma: 98,
    paleoLat: 15.2,
    paleoLon: -8.6,
    highlightSpecies: PROMOTED_SITE_ROSTERS.kem_kem.highlightSummary,
  },
  clearwater_coast: { ma: 110, paleoLat: 60.4, paleoLon: -82.0, highlightSpecies: 'Borealopelta · Nichollsia · Ruopodosaurus · Wabascanthus' },
  eromanga_winton: {
    ma: 108,
    paleoLat: -52.0,
    paleoLon: 136.5,
    highlightSpecies: 'Australia + PNG (130–90 Ma · Eromanga Sea-Level Slices): Kronosaurus · Platypterygius · Umoonasaurus · Diamantinasaurus · Steropodon · Chimbu PNG Shelf',
  },
  zealandia: {
    ma: 75,
    paleoLat: -58.5,
    paleoLon: 171.2,
    highlightSpecies: 'Zealandia (85–66 Ma): Taniwhasaurus · Moanasaurus · Alexandronectes · NZ Ankylosaur · New Caledonia Uplift',
  },
  solomon_islands: {
    ma: 105,
    paleoLat: -18.4,
    paleoLon: 164.5,
    highlightSpecies: 'Ontong Java Float (122–90 Ma · Pillow Basalts & Vents): Early Teleosts · Belemnites · Ammonites · Cretolamna · Platypterygius · Umoonasaurus · Radiolarians',
  },
  flat_rocks_victoria: {
    ma: 120,
    paleoLat: -74.5,
    paleoLon: 138.0,
    highlightSpecies: 'Flat Rocks Victoria (~126–113 Ma): Strzelecki Megaraptorid · Victorian Carcharodontosaur · Koolasuchus · Bishops · Leaellynasaura',
  },
  golmayo_basin: { ma: 130, paleoLat: 32.8, paleoLon: -6.4, highlightSpecies: 'Magnamanus soriaensis · Baryonyx · Iguanodon galvensis · Tastavinsaurus' },
  patagonia_neuquen: { ma: 92, paleoLat: -46.5, paleoLon: -44.0, highlightSpecies: 'Argentinosaurus · Giganotosaurus · Mapusaurus · Buitreraptor · Araripesuchus' },
  anacleto_patagonia: { ma: 81.5, paleoLat: -44.2, paleoLon: -49.5, highlightSpecies: 'Abelisaurus comahuensis · Anacleto FM (~83–80 Ma)' },
  laramidia_cedar_mountain: { ma: 96, paleoLat: 41.2, paleoLon: -90.5, highlightSpecies: 'Abydosaurus mcintoshi (UT ~104.5 Ma) · Acantholipan gonzalezi (Coahuila ~84 Ma)' },
  folkestone_chalk_uk: { ma: 97, paleoLat: 41.8, paleoLon: 4.5, highlightSpecies: 'Acanthopholis horrida · Folkestone Chalk Kent UK (~100–94 Ma)' },
  two_medicine_landslide_butte: { ma: 74.6, paleoLat: 51.8, paleoLon: -96.5, highlightSpecies: 'Achelousaurus horneri · Two Medicine Landslide Butte MT (~74.6 Ma)' },
  two_medicine_bynum: { ma: 79.3, paleoLat: 50.6, paleoLon: -96.0, highlightSpecies: 'Acristavus gagslarsoni · Two Medicine Bynum MT (~79.3 Ma)' },
  hell_creek_garfield: { ma: 67, paleoLat: 49.5, paleoLon: -92.5, highlightSpecies: 'Acheroraptor temertyorum · Hell Creek Garfield MT (~67 Ma)' },
  antlers_atoka_ok: { ma: 112, paleoLat: 34.5, paleoLon: -72.0, highlightSpecies: 'Acrocanthosaurus atokensis · Antlers FM Atoka OK (~112 Ma)' },
  paso_cordova_argentina: { ma: 85, paleoLat: -43.5, paleoLon: -48.5, highlightSpecies: 'Achillesaurus manazzonei · Paso Córdova Río Negro AR (~85 Ma)' },
  burkhant_dornogovi_mn: { ma: 92, paleoLat: 42.5, paleoLon: 112.8, highlightSpecies: 'Achillobator giganticus · Burkhant Dornogovi MN (~92 Ma)' },
  abdrant_nuru_gobi: { ma: 80, paleoLat: 42.8, paleoLon: 105.5, highlightSpecies: 'Abdarainurus barsboldi · Abdrant Nuru Gobi MN (~80 Ma)' },
  antarctica_james_ross: {
    ma: 75,
    paleoLat: -65.8,
    paleoLon: -48.5,
    highlightSpecies: 'Alexander Island & James Ross Basin (125–66 Ma): Antarctopelta · Imperobator · Trinisaura · Vegavis · Kaikaifilu',
  },
  wa_gingin_miria: {
    ma: 78,
    paleoLat: -46.2,
    paleoLon: 108.5,
    highlightSpecies: 'WA Gingin Chalk & Miria Marl (85–66 Ma): Inoceramus · Miria Ammonite · Coccolithophores · Umoonasaurus · Platypterygius',
  },
  tasman_rift_92ma: {
    ma: 88,
    paleoLat: -54.5,
    paleoLon: 158.0,
    highlightSpecies: 'Tasman Rift (92–83 Ma): Taniwhasaurus · Alexandronectes · Platypterygius · Rudist Reefs',
  },
  north_panthalassa_beringia: {
    ma: 76,
    paleoLat: 76.5,
    paleoLon: -142.0,
    highlightSpecies: 'North Panthalassa / Beringia Gateway (115–70 Ma): Pachyrhinosaurus perotorum · Nanuqsaurus · Ugrunaaluk · Hesperornis',
  },
  morrison_split_mountain: { ma: 150, paleoLat: 37.5, paleoLon: -72.0, highlightSpecies: 'Supersaurus · Brachiosaurus · Allosaurus · Stegosaurus' },
  shaximiao_sichuan: { ma: 160, paleoLat: 27.6, paleoLon: 98.4, highlightSpecies: 'Mamenchisaurus · Yangchuanosaurus · Huayangosaurus' },
  solnhofen_lagoons: { ma: 150, paleoLat: 34.8, paleoLon: 14.5, highlightSpecies: 'Archaeopteryx · Rhamphorhynchus · Mesolimulus · Compsognathus' },
  chinle_painted_desert: { ma: 215, paleoLat: 11.4, paleoLon: -36.5, highlightSpecies: 'Coelophysis · Postosuchus · Desmatosuchus · Adelobasileus' },
  cutler_permian: { ma: 285, paleoLat: 2.5, paleoLon: -24.0, highlightSpecies: 'Dimetrodon · Edaphosaurus · Diplocaulus · Orthacanthus' },
  rio_do_rasto_brazil: { ma: 260, paleoLat: -39.5, paleoLon: -28.0, highlightSpecies: 'Bageherpeton · Branchiosaurus · Pampaphoneus · Endothiodon' },
  ediacaran_nilpena: {
    ma: 555,
    paleoLat: 12.5,
    paleoLon: 138.6,
    highlightSpecies: 'Ediacaran Seafloor · Nilpena SA (~555 Ma): Dickinsonia · Spriggina · Charniodiscus · Microbial Mat (0 Plants/Bones)',
  },
  triassic_hawkesbury: {
    ma: 240,
    paleoLat: -61.5,
    paleoLon: 149.2,
    highlightSpecies: 'Triassic Hawkesbury · Sydney Basin (~240 Ma): Paracyclotosaurus · Dicroidium Seed-Ferns · Brookvalia',
  },
  jurassic_walloon_talbragar: {
    ma: 156,
    paleoLat: -56.0,
    paleoLon: 147.8,
    highlightSpecies: 'Late Jurassic Australia (162–151 Ma): Rhoetosaurus brownei · Cavenderichthys · Aphnelepis · Agathis jurassica',
  },
  eocene_tingamarra: {
    ma: 54.6,
    paleoLat: -53.8,
    paleoLon: 149.5,
    highlightSpecies: 'Early Eocene Tingamarra QLD (54.6 Ma): Djarthia murgonensis · Australonycteris · Kambara · 0 Non-Avian Dinos',
  },
  pleistocene_australia: {
    ma: 0.05,
    paleoLat: -29.8,
    paleoLon: 140.1,
    highlightSpecies: 'Pleistocene Megafauna (~50 ka · Lake Callabonna): Diprotodon optatum · Thylacoleo carnifex · Procoptodon · Megalania',
  },
  suncarved_canyons: {
    ma: 95,
    paleoLat: -24.2,
    paleoLon: 136.4,
    highlightSpecies: 'Suncarved Canyons (600km Island): Aerosteon · Alpkarakush · Dentaneosuchus · Arambourgiania · Aegyptosaurus',
  },
};

export const PALEO_WORLD_PINS: PaleoWorldPinSpec[] = ERA_WORLD_ORDER.map((regionId) => {
  const spec = getEraWorldSpec(regionId);
  const meta = PIN_PALEO_TABLE[regionId];
  return {
    regionId,
    name: spec.name,
    shortName: spec.shortName,
    ma: meta.ma,
    modernLat: spec.originLat,
    modernLon: spec.originLon,
    paleoLat: meta.paleoLat,
    paleoLon: meta.paleoLon,
    eraCategory: spec.eraCategory,
    accentHex: spec.accentHex,
    ageLabel: spec.ageMaLabel,
    highlightSpecies: meta.highlightSpecies,
  };
});

export interface UnifiedGlobeSectorPin {
  id: string;
  name: string;
  shortName: string;
  continent: UnifiedContinentId;
  continentLabel: string;
  ageLabel: string;
  ma: number;
  modernLat: number;
  modernLon: number;
  paleoLat: number;
  paleoLon: number;
  worldX: number;
  worldZ: number;
  accentHex: string;
  highlightSpecies: string;
}

/**
 * 3D Paleo Globe pins representing the continental sectors & offshore islands inside the
 * Expandable Cretaceous World Continental Atlas (Winton QLD heartland + global sectors).
 */
export const UNIFIED_GLOBE_SECTOR_PINS: ReadonlyArray<UnifiedGlobeSectorPin> = [
  {
    id: 'winton_qld',
    name: 'Australia + PNG Heartland · Winton QLD (Default Spawn)',
    shortName: 'Winton QLD',
    continent: 'australia_png',
    continentLabel: 'Australia + PNG Heartland',
    ageLabel: '130–90 Ma',
    ma: 98,
    modernLat: -22.39,
    modernLon: 143.04,
    paleoLat: -52.0,
    paleoLon: 138.0,
    worldX: 980,
    worldZ: -1420,
    accentHex: '#06b6d4',
    highlightSpecies: 'Diamantinasaurus · Australovenator · Muttaburrasaurus · Kronosaurus · Leaellynasaura (100% Australian/PNG Fauna)',
  },
  {
    id: 'antarctica_james_ross_polar',
    name: 'James Ross Island · Polar Antarctica',
    shortName: 'Antarctica',
    continent: 'antarctica',
    continentLabel: 'Antarctica · James Ross',
    ageLabel: '~80–67 Ma',
    ma: 72,
    modernLat: -64.15,
    modernLon: -57.75,
    paleoLat: -66.5,
    paleoLon: -48.0,
    worldX: -1450,
    worldZ: 6850,
    accentHex: '#38bdf8',
    highlightSpecies: 'Antarctopelta oliveroi · Imperobator · Trinisaura · Vegavis · Polar coastal conifers',
  },
  {
    id: 'redstone_plateau_island',
    name: 'Redstone Plateau & Canyon Island · East Sector',
    shortName: 'Redstone Island',
    continent: 'redstone_plateau',
    continentLabel: 'Offshore Islands · East',
    ageLabel: '~105–95 Ma',
    ma: 100,
    modernLat: -19.5,
    modernLon: 156.5,
    paleoLat: -46.0,
    paleoLon: 152.0,
    worldX: 3965,
    worldZ: 1565,
    accentHex: '#f97316',
    highlightSpecies: 'Spinosaurus · Baryonyx · Suchomimus · Deinosuchus · Tropical canyon mesas & mudflats',
  },
  {
    id: 'obsidian_caldera_island',
    name: 'Obsidian Caldera Island · SE Volcanic Sanctuary',
    shortName: 'Obsidian Caldera',
    continent: 'obsidian_caldera',
    continentLabel: 'Offshore Islands · SE',
    ageLabel: '~90–66 Ma',
    ma: 75,
    modernLat: -31.8,
    modernLon: 158.8,
    paleoLat: -54.0,
    paleoLon: 156.0,
    worldX: 4965,
    worldZ: 4425,
    accentHex: '#a855f7',
    highlightSpecies: 'Obsidian peak, geothermal springs, peat swamp & tropical volcanic lagoon sanctuary',
  },
  {
    id: 'anacleto_patagonia',
    name: 'Anacleto Patagonia · Río Negro, Argentina',
    shortName: 'Anacleto AR',
    continent: 'patagonia',
    continentLabel: 'South America · Patagonia',
    ageLabel: '~83–80 Ma',
    ma: 81.5,
    modernLat: -38.67,
    modernLon: -68.0,
    paleoLat: -42.5,
    paleoLon: -56.0,
    worldX: -7150,
    worldZ: 5250,
    accentHex: '#f97316',
    highlightSpecies: 'Abelisaurus comahuensis · Anacleto terracotta floodplains & araucaria groves',
  },
  {
    id: 'paso_cordova_argentina',
    name: 'Paso Córdova · Bajo de la Carpa, Argentina',
    shortName: 'Paso Córdova AR',
    continent: 'patagonia',
    continentLabel: 'South America · Patagonia',
    ageLabel: '~85 Ma',
    ma: 85,
    modernLat: -39.1119,
    modernLon: -67.6264,
    paleoLat: -43.5,
    paleoLon: -54.5,
    worldX: -5750,
    worldZ: 6150,
    accentHex: '#ea580c',
    highlightSpecies: 'Achillesaurus manazzonei · Semi-arid Patagonian braided river flats',
  },
  {
    id: 'patagonia_neuquen',
    name: 'Neuquén Basin · Patagonia, Argentina',
    shortName: 'Neuquén AR',
    continent: 'patagonia',
    continentLabel: 'South America · Patagonia',
    ageLabel: '~98–94 Ma',
    ma: 96,
    modernLat: -39.2,
    modernLon: -68.9,
    paleoLat: -44.2,
    paleoLon: -55.8,
    worldX: -8250,
    worldZ: 6450,
    accentHex: '#fb923c',
    highlightSpecies: 'Argentinosaurus · Giganotosaurus · Buitreraptor · Araripesuchus',
  },
  {
    id: 'burkhant_dornogovi_mn',
    name: 'Burkhant · Dornogovi, Mongolia',
    shortName: 'Burkhant MN',
    continent: 'mongolia_gobi',
    continentLabel: 'Asia · Mongolia Gobi',
    ageLabel: '~92 Ma',
    ma: 92,
    modernLat: 44.34,
    modernLon: 109.8591,
    paleoLat: 43.2,
    paleoLon: 106.5,
    worldX: -4050,
    worldZ: -4650,
    accentHex: '#ef4444',
    highlightSpecies: 'Achillobator giganticus · Bayan Shireh meandering river steppe',
  },
  {
    id: 'abdrant_nuru_gobi',
    name: 'Abdrant Nuru · Gobi Desert, Mongolia',
    shortName: 'Abdrant Nuru MN',
    continent: 'mongolia_gobi',
    continentLabel: 'Asia · Mongolia Gobi',
    ageLabel: '~80 Ma',
    ma: 80,
    modernLat: 44.5233,
    modernLon: 103.155,
    paleoLat: 44.0,
    paleoLon: 100.5,
    worldX: -5450,
    worldZ: -4150,
    accentHex: '#f59e0b',
    highlightSpecies: 'Abdarainurus barsboldi · Alagteeg terracotta desert washes',
  },
  {
    id: 'folkestone_chalk_uk',
    name: 'Folkestone Chalk · Kent, United Kingdom',
    shortName: 'Folkestone UK',
    continent: 'uk_chalk',
    continentLabel: 'Europe · UK Chalk',
    ageLabel: '~100–94 Ma',
    ma: 97,
    modernLat: 51.0817,
    modernLon: 1.1803,
    paleoLat: 43.5,
    paleoLon: 7.2,
    worldX: -7850,
    worldZ: -6250,
    accentHex: '#a3e635',
    highlightSpecies: 'Acanthopholis horrida · Coastal chalk cliffs & shallow greensand shelf',
  },
  {
    id: 'hell_creek_garfield',
    name: 'Hell Creek · Garfield County, Montana',
    shortName: 'Hell Creek MT',
    continent: 'north_america_laramidia',
    continentLabel: 'North America · Laramidia',
    ageLabel: '~67–66 Ma',
    ma: 67,
    modernLat: 47.3208,
    modernLon: -106.91,
    paleoLat: 51.2,
    paleoLon: -92.5,
    worldX: 5450,
    worldZ: -4750,
    accentHex: '#f87171',
    highlightSpecies: 'Acheroraptor · Tyrannosaurus · Triceratops · Edmontosaurus · Ankylosaurus',
  },
  {
    id: 'two_medicine_bynum',
    name: 'Two Medicine · Bynum / Choteau, Montana',
    shortName: 'Bynum MT',
    continent: 'north_america_laramidia',
    continentLabel: 'North America · Laramidia',
    ageLabel: '~79.3 Ma',
    ma: 79.3,
    modernLat: 47.9681,
    modernLon: -112.3164,
    paleoLat: 52.4,
    paleoLon: -96.8,
    worldX: 6650,
    worldZ: -5650,
    accentHex: '#34d399',
    highlightSpecies: 'Acristavus gagslarsoni · Middle Campanian coastal conifer floodplain',
  },
  {
    id: 'two_medicine_landslide_butte',
    name: 'Two Medicine · Landslide Butte, Montana',
    shortName: 'Landslide Butte MT',
    continent: 'north_america_laramidia',
    continentLabel: 'North America · Laramidia',
    ageLabel: '~74.6 Ma',
    ma: 74.6,
    modernLat: 48.9108,
    modernLon: -112.642,
    paleoLat: 53.5,
    paleoLon: -97.5,
    worldX: 7950,
    worldZ: -6450,
    accentHex: '#fbbf24',
    highlightSpecies: 'Achelousaurus horneri · Pachyrhinosaurus · Upper Campanian badlands',
  },
  {
    id: 'laramidia_cedar_mountain',
    name: 'Cedar Mountain · Utah, USA',
    shortName: 'Cedar Mtn UT',
    continent: 'north_america_laramidia',
    continentLabel: 'North America · Laramidia',
    ageLabel: '~104.5 Ma',
    ma: 104.5,
    modernLat: 40.44,
    modernLon: -109.31,
    paleoLat: 42.5,
    paleoLon: -88.2,
    worldX: 7850,
    worldZ: -4050,
    accentHex: '#22c55e',
    highlightSpecies: 'Abydosaurus mcintoshi · Western Interior Seaway delta uplands',
  },
  {
    id: 'antlers_atoka_ok',
    name: 'Antlers Formation · Atoka County, Oklahoma',
    shortName: 'Antlers OK',
    continent: 'north_america_laramidia',
    continentLabel: 'North America · Gulf Plain',
    ageLabel: '~112 Ma',
    ma: 112,
    modernLat: 34.3842,
    modernLon: -96.1275,
    paleoLat: 35.8,
    paleoLon: -74.5,
    worldX: 7950,
    worldZ: -1550,
    accentHex: '#eab308',
    highlightSpecies: 'Acrocanthosaurus atokensis · Gulf Coast cypress-conifer bayous',
  },
  {
    id: 'acantholipan_coahuila',
    name: 'Pen Formation · Coahuila, Mexico',
    shortName: 'Coahuila MX',
    continent: 'north_america_laramidia',
    continentLabel: 'North America · Southern Laramidia',
    ageLabel: '~84 Ma',
    ma: 84,
    modernLat: 28.5,
    modernLon: -102.5,
    paleoLat: 32.5,
    paleoLon: -85.4,
    worldX: 7850,
    worldZ: 1250,
    accentHex: '#10b981',
    highlightSpecies: 'Acantholipan gonzalezi · Southern Laramidia marl lagoons & scrublands',
  },
  {
    id: 'fort_a_la_corne_sk',
    name: 'Fort à la Corne · Cretaceous Kimberlite & Amber Delta (SK)',
    shortName: 'Fort à la Corne SK',
    continent: 'canadian_shield_manitoba',
    continentLabel: 'Canadian Shield · Saskatchewan Delta',
    ageLabel: '~105–92 Ma · Multi-Era',
    ma: 98,
    modernLat: 53.4484,
    modernLon: -105.3236,
    paleoLat: 56.6,
    paleoLon: -88.2,
    worldX: 4180,
    worldZ: -7520,
    accentHex: '#f59e0b',
    highlightSpecies: 'Terminonaris robusta · Pasquiaornis · Hesperornis · Kimberlite Amber & Diamond Pipes (Multi-Era: Devonian / Cretaceous / Ice Age)',
  },
  {
    id: 'candle_lake_sk',
    name: 'Candle Lake Basin · Unified Coastal Delta (SK)',
    shortName: 'Candle Lake SK',
    continent: 'canadian_shield_manitoba',
    continentLabel: 'Canadian Shield · Saskatchewan Delta',
    ageLabel: '~98–75 Ma · Multi-Era',
    ma: 86,
    modernLat: 53.815,
    modernLon: -105.1728,
    paleoLat: 57.0,
    paleoLon: -88.0,
    worldX: 4480,
    worldZ: -7920,
    accentHex: '#38bdf8',
    highlightSpecies: 'Terminonaris robusta · Pasquiaornis · Dolichorhynchops · Unified Candle Lake Basin (Merged North & East Bays)',
  },
  {
    id: 'bittern_waskesiu_sk',
    name: 'Bittern Lake · Torch–Garden Divide & Waskesiu (SK)',
    shortName: 'Bittern · Waskesiu SK',
    continent: 'canadian_shield_manitoba',
    continentLabel: 'Canadian Shield · Saskatchewan Uplands',
    ageLabel: '~95–75 Ma · Multi-Era',
    ma: 84,
    modernLat: 53.8302,
    modernLon: -105.5725,
    paleoLat: 57.0,
    paleoLon: -88.4,
    worldX: 3980,
    worldZ: -8020,
    accentHex: '#0ea5e9',
    highlightSpecies: 'Pasquiaornis · Hesperornis · Ichthyornis · Cool conifer upland divide (Devonian / Cretaceous / Ice Age)',
  },
  {
    id: 'south_montreal_molanosa_sk',
    name: 'South Montreal Lake · Molanosa Corridor (Unified SK)',
    shortName: 'Molanosa SK',
    continent: 'canadian_shield_manitoba',
    continentLabel: 'Canadian Shield · Montreal Lake Chain',
    ageLabel: '~95–75 Ma · Multi-Era',
    ma: 84,
    modernLat: 54.0238,
    modernLon: -105.8227,
    paleoLat: 57.2,
    paleoLon: -88.6,
    worldX: 4260,
    worldZ: -8440,
    accentHex: '#22d3ee',
    highlightSpecies: 'Terminonaris robusta · Dolichorhynchops · Pasquiaornis · Unified Molanosa Corridor',
  },
  {
    id: 'west_montreal_uplands_sk',
    name: 'West Montreal Lake Uplands · Boreal Seaway Rim (SK)',
    shortName: 'W. Montreal SK',
    continent: 'canadian_shield_manitoba',
    continentLabel: 'Canadian Shield · Montreal Lake Chain',
    ageLabel: '~95–75 Ma · Multi-Era',
    ma: 83,
    modernLat: 54.2191,
    modernLon: -105.9057,
    paleoLat: 57.4,
    paleoLon: -88.7,
    worldX: 4120,
    worldZ: -8920,
    accentHex: '#38bdf8',
    highlightSpecies: 'Pasquiaornis · Hesperornis · Enchodus · Cool-temperate Shield conifers & western seaway overlook',
  },
  {
    id: 'montreal_lake_sk',
    name: 'Central Montreal Lake · Timber Bay Seaway Margin (Unified SK)',
    shortName: 'Montreal Lake SK',
    continent: 'canadian_shield_manitoba',
    continentLabel: 'Canadian Shield · Western Interior Seaway',
    ageLabel: '~95–75 Ma · Multi-Era',
    ma: 82,
    modernLat: 54.15,
    modernLon: -105.7,
    paleoLat: 57.3,
    paleoLon: -88.5,
    worldX: 4860,
    worldZ: -8580,
    accentHex: '#38bdf8',
    highlightSpecies: 'Terminonaris robusta · Tylosaurus · Hesperornis · Unified Central Montreal Lake & Timber Bay',
  },
  {
    id: 'narrow_hills_sk',
    name: 'Narrow Hills · Whiteswan–Cub Hills Plateau (SK)',
    shortName: 'Narrow Hills SK',
    continent: 'canadian_shield_manitoba',
    continentLabel: 'Canadian Shield · SK–MB Bridge',
    ageLabel: '~95–75 Ma · Multi-Era',
    ma: 82,
    modernLat: 54.2331,
    modernLon: -104.6539,
    paleoLat: 57.4,
    paleoLon: -87.4,
    worldX: 5450,
    worldZ: -8180,
    accentHex: '#06b6d4',
    highlightSpecies: 'Terminonaris robusta · Dolichorhynchops · Pasquiaornis · Whiteswan–Cub Hills esker plateau',
  },
  {
    id: 'ruttan_greenstone_mb',
    name: 'Ruttan Greenstone Ridge · Leaf Rapids Corridor (Northern MB)',
    shortName: 'Ruttan Ridge MB',
    continent: 'canadian_shield_manitoba',
    continentLabel: 'Canadian Shield · Northern Manitoba',
    ageLabel: '~95–75 Ma · Multi-Era',
    ma: 82,
    modernLat: 56.4562,
    modernLon: -99.6964,
    paleoLat: 59.6,
    paleoLon: -83.1,
    worldX: 5960,
    worldZ: -8740,
    accentHex: '#f97316',
    highlightSpecies: 'Tylosaurus · Dolichorhynchops · Hesperornis · Rusty Lake VHMS Copper, Sulfur/Sulfide, Lead & Quartz/Flint',
  },
  {
    id: 'moak_lake_mb',
    name: 'Moak Lake · Northern Manitoba Shield Corridor (Unified)',
    shortName: 'Moak Lake MB',
    continent: 'canadian_shield_manitoba',
    continentLabel: 'Canadian Shield · Northern Manitoba',
    ageLabel: '~95–75 Ma · Multi-Era',
    ma: 82,
    modernLat: 55.923,
    modernLon: -97.5876,
    paleoLat: 59.1,
    paleoLon: -81.4,
    worldX: 6560,
    worldZ: -8260,
    accentHex: '#0ea5e9',
    highlightSpecies: 'Tylosaurus pembinensis · Dolichorhynchops · Hesperornis · Xiphactinus (Unified 55.9150/-97.5576)',
  },
  {
    id: 'gauer_chapman_mb',
    name: 'Gauer–Chapman Shield Basin · Northern Manitoba',
    shortName: 'Gauer-Chapman MB',
    continent: 'canadian_shield_manitoba',
    continentLabel: 'Canadian Shield · Northern Manitoba',
    ageLabel: '~95–75 Ma · Multi-Era',
    ma: 82,
    modernLat: 56.8088,
    modernLon: -97.9822,
    paleoLat: 60.0,
    paleoLon: -81.8,
    worldX: 6540,
    worldZ: -9060,
    accentHex: '#22d3ee',
    highlightSpecies: 'Dolichorhynchops · Hesperornis · Enchodus · Northern Shield granite lakes & cool conifer ridges',
  },
  {
    id: 'kelsey_split_lake_mb',
    name: 'Kelsey · West Split Lake Inlet (Northern Manitoba)',
    shortName: 'Kelsey MB',
    continent: 'canadian_shield_manitoba',
    continentLabel: 'Canadian Shield · Burntwood–Nelson Inlet',
    ageLabel: '~95–75 Ma · Multi-Era',
    ma: 82,
    modernLat: 56.0429,
    modernLon: -96.3621,
    paleoLat: 59.3,
    paleoLon: -80.2,
    worldX: 7340,
    worldZ: -8220,
    accentHex: '#0284c7',
    highlightSpecies: 'Tylosaurus pembinensis · Xiphactinus · Enchodus · Granite rapids, Copper, Iron & Quartz/Flint outcrops',
  },
  {
    id: 'south_split_lake_mb',
    name: 'South Split Lake · Pikwitoi-Witchai Shield Arm (Unified MB)',
    shortName: 'South Split MB',
    continent: 'canadian_shield_manitoba',
    continentLabel: 'Canadian Shield · Pikwitonei Gneiss Arm',
    ageLabel: '~95–75 Ma · Multi-Era',
    ma: 82,
    modernLat: 55.9077,
    modernLon: -96.1727,
    paleoLat: 59.1,
    paleoLon: -79.9,
    worldX: 7980,
    worldZ: -7920,
    accentHex: '#06b6d4',
    highlightSpecies: 'Dolichorhynchops · Tylosaurus pembinensis · Hesperornis · Unified Pikwitonei gneiss bluffs & coves',
  },
  {
    id: 'ilford_kettle_mb',
    name: 'Ilford–Kettle Seaway Margin · Lower Nelson (Northern MB)',
    shortName: 'Ilford–Kettle MB',
    continent: 'canadian_shield_manitoba',
    continentLabel: 'Canadian Shield · Hudson / Western Interior Seaway',
    ageLabel: '~95–75 Ma · Multi-Era',
    ma: 82,
    modernLat: 56.0789,
    modernLon: -95.3588,
    paleoLat: 59.3,
    paleoLon: -79.1,
    worldX: 8640,
    worldZ: -8080,
    accentHex: '#0284c7',
    highlightSpecies: 'Tylosaurus · Dolichorhynchops · Ordovician Isotelus & Endoceras · Ice Age Woolly Mammoth & Castoroides',
  },
  // ── Coast-to-Coast Canadian, Appalachia, Nova Scotia & Maritime Corridor (17 New Tiles) ──
  {
    id: 'delaronde_big_river_sk',
    name: 'Delaronde / Big River Uplands (SK)',
    shortName: 'Delaronde SK',
    continent: 'canadian_shield_manitoba',
    continentLabel: 'Saskatchewan Corridor · Boreal-Cretaceous Uplands',
    ageLabel: '~105–82 Ma · Multi-Era',
    ma: 88,
    modernLat: 53.8823,
    modernLon: -106.7957,
    paleoLat: 56.9,
    paleoLon: -89.8,
    worldX: 3020,
    worldZ: -8080,
    accentHex: '#38bdf8',
    highlightSpecies: 'Terminonaris robusta · Dolichorhynchops · Pasquiaornis · Cool conifer-fern lake uplands',
  },
  {
    id: 'emma_lake_spruce_home_sk',
    name: 'Emma Lake / Spruce Home (SK)',
    shortName: 'Emma Lake SK',
    continent: 'canadian_shield_manitoba',
    continentLabel: 'Saskatchewan Corridor · Prince Albert Belt',
    ageLabel: '~105–82 Ma · Multi-Era',
    ma: 88,
    modernLat: 53.5725,
    modernLon: -105.9802,
    paleoLat: 56.6,
    paleoLon: -89.0,
    worldX: 3480,
    worldZ: -7720,
    accentHex: '#0ea5e9',
    highlightSpecies: 'Terminonaris robusta · Pasquiaornis · Enchodus · Prince Albert conifer-fern lake belt',
  },
  {
    id: 'east_prince_albert_forks_sk',
    name: 'East Prince Albert / Forks (SK)',
    shortName: 'PA Forks SK',
    continent: 'canadian_shield_manitoba',
    continentLabel: 'Saskatchewan Corridor · River Confluence',
    ageLabel: '~105–82 Ma · Multi-Era',
    ma: 88,
    modernLat: 53.3874,
    modernLon: -105.6375,
    paleoLat: 56.4,
    paleoLon: -88.7,
    worldX: 3760,
    worldZ: -7360,
    accentHex: '#22d3ee',
    highlightSpecies: 'Terminonaris robusta · Dolichorhynchops · Enchodus · Links directly into Fort à la Corne',
  },
  {
    id: 'wakaw_south_sask_sk',
    name: 'Wakaw / South Saskatchewan Valley (SK)',
    shortName: 'Wakaw SK',
    continent: 'canadian_shield_manitoba',
    continentLabel: 'Saskatchewan Corridor · Cretaceous River Plains',
    ageLabel: '~95–75 Ma · Multi-Era',
    ma: 80,
    modernLat: 52.6562,
    modernLon: -106.1761,
    paleoLat: 55.6,
    paleoLon: -89.2,
    worldX: 3560,
    worldZ: -6820,
    accentHex: '#38bdf8',
    highlightSpecies: 'Dolichorhynchops · Hesperornis · Enchodus · South Saskatchewan Cretaceous river valley',
  },
  {
    id: 'weyburn_souris_sk',
    name: 'Weyburn / Souris Seaway Margin (SE SK)',
    shortName: 'Weyburn SK',
    continent: 'canadian_shield_manitoba',
    continentLabel: 'Saskatchewan Corridor · Bearpaw/Frenchman Flats',
    ageLabel: '~75–66 Ma · Multi-Era',
    ma: 72,
    modernLat: 49.6853,
    modernLon: -103.3845,
    paleoLat: 52.5,
    paleoLon: -86.4,
    worldX: 4320,
    worldZ: -6420,
    accentHex: '#0284c7',
    highlightSpecies: 'Tylosaurus · Dolichorhynchops · Hesperornis · Bearpaw/Frenchman seaway flats',
  },
  {
    id: 'neepawa_manitoba_escarpment_mb',
    name: 'Neepawa / Manitoba Cretaceous Escarpment (MB)',
    shortName: 'Neepawa MB',
    continent: 'canadian_shield_manitoba',
    continentLabel: 'Manitoba Escarpment · Pierre Shale Overlook',
    ageLabel: '~85–75 Ma · Multi-Era',
    ma: 80,
    modernLat: 50.2291,
    modernLon: -99.1428,
    paleoLat: 53.0,
    paleoLon: -82.0,
    worldX: 9320,
    worldZ: -7620,
    accentHex: '#0ea5e9',
    highlightSpecies: 'Tylosaurus pembinensis · Xiphactinus · Dolichorhynchops · Pierre Shale & Lake Agassiz escarpment',
  },
  {
    id: 'lake_superior_slate_islands_on',
    name: 'Lake Superior / Slate Islands Shield (ON)',
    shortName: 'Slate Islands ON',
    continent: 'canadian_shield_manitoba',
    continentLabel: 'Ontario Shield · Appalachia Western Highlands',
    ageLabel: '~90–75 Ma · Multi-Era',
    ma: 82,
    modernLat: 47.8286,
    modernLon: -88.2587,
    paleoLat: 49.8,
    paleoLon: -71.5,
    worldX: 10020,
    worldZ: -7680,
    accentHex: '#10b981',
    highlightSpecies: 'Appalachiosaurus · Ichthyornis · Hesperornis · Canadian Shield volcanic-gneiss highlands',
  },
  {
    id: 'halton_niagara_escarpment_on',
    name: 'Halton / Niagara Escarpment (ON)',
    shortName: 'Niagara Esc. ON',
    continent: 'canadian_shield_manitoba',
    continentLabel: 'Ontario Escarpment · Appalachia Ridge',
    ageLabel: '~90–75 Ma · Multi-Era',
    ma: 82,
    modernLat: 43.6045,
    modernLon: -80.1206,
    paleoLat: 45.2,
    paleoLon: -63.4,
    worldX: 10720,
    worldZ: -7380,
    accentHex: '#14b8a6',
    highlightSpecies: 'Appalachiosaurus · Ichthyornis · Paleozoic dolostone reef strata & Ice Age ridge',
  },
  {
    id: 'small_point_casco_me',
    name: 'Small Point / Casco Coast (Maine, USA)',
    shortName: 'Casco Coast ME',
    continent: 'canadian_shield_manitoba',
    continentLabel: 'Appalachia · Cretaceous Atlantic Rocky Coast',
    ageLabel: '~95–75 Ma · Multi-Era',
    ma: 82,
    modernLat: 43.6599,
    modernLon: -69.8253,
    paleoLat: 44.6,
    paleoLon: -53.2,
    worldX: 11420,
    worldZ: -7420,
    accentHex: '#0d9488',
    highlightSpecies: 'Appalachiosaurus · Ichthyornis · Hesperornis · Enchodus · Atlantic granite headlands',
  },
  {
    id: 'weymouth_st_marys_bay_ns',
    name: "Weymouth · St. Mary's Bay Margin (NS)",
    shortName: 'Weymouth NS',
    continent: 'canadian_shield_manitoba',
    continentLabel: 'Nova Scotia · St. Mary’s Bay Slate Coast',
    ageLabel: '~105–75 Ma · Multi-Era',
    ma: 85,
    modernLat: 44.3229,
    modernLon: -65.9185,
    paleoLat: 45.1,
    paleoLon: -49.5,
    worldX: 11980,
    worldZ: -7180,
    accentHex: '#0ea5e9',
    highlightSpecies: 'Appalachiosaurus · Ichthyornis · Enchodus · Meguma slate-greywacke coastal bay linking Gulf of Maine',
  },
  {
    id: 'digby_gut_annapolis_basin_ns',
    name: 'Digby Gut · Annapolis Basin (NS)',
    shortName: 'Digby Gut NS',
    continent: 'canadian_shield_manitoba',
    continentLabel: 'Nova Scotia · North Mountain Basalt & Fundy Rift',
    ageLabel: '~405 / ~201 / ~85 Ma',
    ma: 85,
    modernLat: 44.6463,
    modernLon: -65.7076,
    paleoLat: 45.4,
    paleoLon: -49.2,
    worldX: 12160,
    worldZ: -7660,
    accentHex: '#06b6d4',
    highlightSpecies: 'Appalachiosaurus · Ichthyornis · North Mountain columnar basalt, Fundy red rift sandstone & Bear River Paleozoic reef',
  },
  {
    id: 'annapolis_fundy_margin_ns',
    name: 'Annapolis / Fundy Margin (NS)',
    shortName: 'Annapolis NS',
    continent: 'canadian_shield_manitoba',
    continentLabel: 'Nova Scotia · Fundy Rift & Appalachia Margin',
    ageLabel: '~201 / ~85 Ma · Multi-Era',
    ma: 85,
    modernLat: 44.7707,
    modernLon: -65.398,
    paleoLat: 45.5,
    paleoLon: -48.9,
    worldX: 12640,
    worldZ: -7820,
    accentHex: '#14b8a6',
    highlightSpecies: 'Appalachiosaurus · Ichthyornis · Hesperornis · Annapolis Valley & Bay of Fundy rift margin',
  },
  {
    id: 'tobeatic_lake_rossignol_ns',
    name: 'Tobeatic · Lake Rossignol Granite Uplands (NS)',
    shortName: 'Tobeatic NS',
    continent: 'canadian_shield_manitoba',
    continentLabel: 'Nova Scotia · South Mountain Batholith Uplands',
    ageLabel: '~105–75 Ma · Multi-Era',
    ma: 88,
    modernLat: 44.249,
    modernLon: -65.3755,
    paleoLat: 45.0,
    paleoLon: -48.9,
    worldX: 12520,
    worldZ: -7120,
    accentHex: '#10b981',
    highlightSpecies: 'Appalachiosaurus · Meguma quartz veins with Copper Ore & Quartz/Flint outcrops, conifer-fern uplands',
  },
  {
    id: 'bridgewater_south_shore_ns',
    name: 'Bridgewater / South Shore Uplands (NS)',
    shortName: 'Bridgewater NS',
    continent: 'canadian_shield_manitoba',
    continentLabel: 'Nova Scotia · LaHave River & South Shore',
    ageLabel: '~110–75 Ma · Multi-Era',
    ma: 88,
    modernLat: 44.3871,
    modernLon: -64.7024,
    paleoLat: 45.1,
    paleoLon: -48.2,
    worldX: 13060,
    worldZ: -7320,
    accentHex: '#059669',
    highlightSpecies: 'Appalachiosaurus · Ichthyornis · Temperate Cretaceous conifer-Ginkgo-fern coastal river uplands',
  },
  {
    id: 'musquodoboit_chaswood_ns',
    name: 'Musquodoboit / Chaswood Basin (NS)',
    shortName: 'Chaswood NS',
    continent: 'canadian_shield_manitoba',
    continentLabel: 'Nova Scotia · Early Cretaceous Chaswood Formation',
    ageLabel: '~110 Ma · Multi-Era',
    ma: 110,
    modernLat: 44.6787,
    modernLon: -63.0935,
    paleoLat: 45.3,
    paleoLon: -46.6,
    worldX: 13680,
    worldZ: -7540,
    accentHex: '#f59e0b',
    highlightSpecies: 'Appalachiosaurus · Chaswood (~110 Ma) silica-sand, kaolin clay & lignite prehistoric river basin',
  },
  {
    id: 'chignecto_cumberland_coal_ns',
    name: 'Chignecto Isthmus · Cumberland Coal Basin (NS/NB)',
    shortName: 'Chignecto NS/NB',
    continent: 'canadian_shield_manitoba',
    continentLabel: 'Maritimes · Joggins Carboniferous Coal Swamps & Appalachia',
    ageLabel: '~312 Ma / ~85 Ma',
    ma: 312,
    modernLat: 45.838,
    modernLon: -64.0956,
    paleoLat: 46.4,
    paleoLon: -47.5,
    worldX: 13180,
    worldZ: -8220,
    accentHex: '#22c55e',
    highlightSpecies: 'Hylonomus lyelli (~20cm earliest reptile) · Arthropleura armata (~2m millipede) · Calamites coal swamps',
  },
  {
    id: 'northumberland_strait_pei_nb',
    name: 'Northumberland Strait · PEI–Tormentine Redbeds (NB/PEI)',
    shortName: 'PEI Redbeds',
    continent: 'canadian_shield_manitoba',
    continentLabel: 'Maritimes · Early Permian Redbeds & Coastal Strait',
    ageLabel: '~285 Ma / ~85 Ma',
    ma: 285,
    modernLat: 46.2564,
    modernLon: -63.8386,
    paleoLat: 46.8,
    paleoLon: -47.2,
    worldX: 13780,
    worldZ: -8620,
    accentHex: '#ea580c',
    highlightSpecies: 'Dimetrodon / Bathygnathus borealis (~3m Early Permian apex sail-backed synapsid) · Brick-red PEI cliffs',
  },
];

// =========================================================================
// GPLATES WEB SERVICE + CACHED OFFLINE CONTINENTAL DRIFT ENGINE
// =========================================================================
interface TectonicBlock {
  id: string;
  rings: LonLatRing[];
  // Offsets [dLon, dLat, rotDeg] relative to 0 Ma modern position at key snapshots
  driftKeyframes: { ma: number; dLon: number; dLat: number; rotDeg: number }[];
}

// Simplified authentic continental landmass polygons (North/South America, Eurasia, Africa, India, Australia, Antarctica, Greenland)
const CONTINENTAL_BLOCKS: TectonicBlock[] = [
  {
    id: 'north_america',
    rings: [
      [
        [-168, 65], [-162, 55], [-136, 58], [-125, 48], [-118, 33], [-105, 20],
        [-84, 9], [-78, 10], [-82, 24], [-80, 31], [-70, 42], [-53, 47],
        [-64, 62], [-78, 70], [-105, 74], [-145, 71], [-168, 65],
      ],
    ],
    driftKeyframes: [
      { ma: 0, dLon: 0, dLat: 0, rotDeg: 0 },
      { ma: 37, dLon: 6, dLat: -2, rotDeg: 2 },
      { ma: 75, dLon: 16, dLat: 3, rotDeg: 6 },
      { ma: 110, dLon: 24, dLat: 1, rotDeg: 8 },
      { ma: 150, dLon: 34, dLat: -4, rotDeg: 10 },
      { ma: 215, dLon: 52, dLat: -22, rotDeg: 18 },
      { ma: 270, dLon: 64, dLat: -34, rotDeg: 24 },
      { ma: 360, dLon: 72, dLat: -45, rotDeg: 30 },
      { ma: 540, dLon: 95, dLat: -48, rotDeg: 45 },
    ],
  },
  {
    id: 'greenland',
    rings: [[[-72, 77], [-60, 68], [-44, 60], [-22, 70], [-20, 82], [-56, 83], [-72, 77]]],
    driftKeyframes: [
      { ma: 0, dLon: 0, dLat: 0, rotDeg: 0 },
      { ma: 75, dLon: 12, dLat: -4, rotDeg: 6 },
      { ma: 150, dLon: 22, dLat: -10, rotDeg: 10 },
      { ma: 252, dLon: 36, dLat: -28, rotDeg: 18 },
      { ma: 540, dLon: 75, dLat: -46, rotDeg: 35 },
    ],
  },
  {
    id: 'south_america',
    rings: [
      [
        [-81, 9], [-76, 11], [-62, 10], [-50, 1], [-35, -6], [-39, -18],
        [-48, -28], [-58, -38], [-68, -54], [-74, -52], [-73, -38], [-71, -18],
        [-81, -5], [-81, 9],
      ],
    ],
    driftKeyframes: [
      { ma: 0, dLon: 0, dLat: 0, rotDeg: 0 },
      { ma: 37, dLon: 5, dLat: -1, rotDeg: 1 },
      { ma: 75, dLon: 14, dLat: -2, rotDeg: 4 },
      { ma: 110, dLon: 24, dLat: -4, rotDeg: 8 },
      { ma: 150, dLon: 34, dLat: -6, rotDeg: 12 },
      { ma: 215, dLon: 38, dLat: -10, rotDeg: 14 },
      { ma: 270, dLon: 44, dLat: -18, rotDeg: 18 },
      { ma: 380, dLon: 52, dLat: -34, rotDeg: 28 },
      { ma: 540, dLon: 65, dLat: -40, rotDeg: 38 },
    ],
  },
  {
    id: 'africa',
    rings: [
      [
        [-17, 15], [-13, 28], [-6, 36], [10, 37], [32, 31], [43, 12],
        [51, 11], [41, -2], [40, -16], [33, -27], [20, -35], [14, -22],
        [9, 4], [-8, 5], [-17, 15],
      ],
    ],
    driftKeyframes: [
      { ma: 0, dLon: 0, dLat: 0, rotDeg: 0 },
      { ma: 37, dLon: -4, dLat: -6, rotDeg: -2 },
      { ma: 75, dLon: -8, dLat: -12, rotDeg: -5 },
      { ma: 110, dLon: -12, dLat: -16, rotDeg: -8 },
      { ma: 150, dLon: -14, dLat: -20, rotDeg: -10 },
      { ma: 215, dLon: -18, dLat: -26, rotDeg: -14 },
      { ma: 270, dLon: -14, dLat: -34, rotDeg: -18 },
      { ma: 380, dLon: -10, dLat: -48, rotDeg: -24 },
      { ma: 540, dLon: 12, dLat: -42, rotDeg: -32 },
    ],
  },
  {
    id: 'eurasia',
    rings: [
      [
        [-9, 37], [-9, 43], [-2, 43], [-4, 48], [6, 54], [10, 58], [18, 69],
        [44, 68], [72, 73], [106, 77], [142, 72], [174, 66], [160, 54],
        [140, 44], [128, 35], [120, 23], [108, 12], [100, 3], [96, 16],
        [82, 22], [68, 24], [56, 26], [36, 32], [26, 39], [14, 38], [3, 42], [-9, 37],
      ],
    ],
    driftKeyframes: [
      { ma: 0, dLon: 0, dLat: 0, rotDeg: 0 },
      { ma: 37, dLon: -4, dLat: -4, rotDeg: -3 },
      { ma: 75, dLon: -8, dLat: -7, rotDeg: -6 },
      { ma: 110, dLon: -12, dLat: -9, rotDeg: -8 },
      { ma: 150, dLon: -16, dLat: -10, rotDeg: -12 },
      { ma: 215, dLon: -18, dLat: -14, rotDeg: -16 },
      { ma: 270, dLon: -14, dLat: -20, rotDeg: -18 },
      { ma: 380, dLon: -32, dLat: -28, rotDeg: -26 },
      { ma: 540, dLon: -48, dLat: -36, rotDeg: -34 },
    ],
  },
  {
    id: 'india',
    rings: [[[68, 24], [74, 34], [82, 30], [88, 22], [80, 10], [77, 8], [72, 18], [68, 24]]],
    driftKeyframes: [
      { ma: 0, dLon: 0, dLat: 0, rotDeg: 0 },
      { ma: 37, dLon: -6, dLat: -12, rotDeg: -6 },
      { ma: 66, dLon: -14, dLat: -34, rotDeg: -14 },
      { ma: 98, dLon: -22, dLat: -48, rotDeg: -20 },
      { ma: 150, dLon: -26, dLat: -58, rotDeg: -26 },
      { ma: 252, dLon: -28, dLat: -64, rotDeg: -30 },
      { ma: 540, dLon: -18, dLat: -62, rotDeg: -38 },
    ],
  },
  {
    id: 'australia_png',
    rings: [
      [
        [114, -22], [122, -16], [136, -12], [143, -11], [153, -26],
        [149, -37], [138, -36], [126, -33], [115, -34], [114, -22],
      ],
      // Papua New Guinea northern Sahul shelf margin
      [
        [132, -2], [141, -3], [150, -9], [147, -10], [139, -8], [132, -4], [132, -2],
      ],
    ],
    driftKeyframes: [
      { ma: 0, dLon: 0, dLat: 0, rotDeg: 0 },
      { ma: 37, dLon: -2, dLat: -16, rotDeg: -10 },
      { ma: 75, dLon: -6, dLat: -32, rotDeg: -22 },
      { ma: 126, dLon: -12, dLat: -44, rotDeg: -28 },
      { ma: 160, dLon: -20, dLat: -42, rotDeg: -32 },
      { ma: 252, dLon: -28, dLat: -46, rotDeg: -36 },
      { ma: 540, dLon: -40, dLat: -24, rotDeg: -42 },
    ],
  },
  {
    id: 'zealandia',
    rings: [
      [
        [167, -46], [174, -41], [178, -37], [173, -34], [164, -22], [167, -21],
        [179, -38], [171, -46], [167, -46],
      ],
    ],
    driftKeyframes: [
      { ma: 0, dLon: 0, dLat: 0, rotDeg: 0 },
      { ma: 37, dLon: -2, dLat: -8, rotDeg: -6 },
      { ma: 75, dLon: -5, dLat: -16, rotDeg: -14 },
      { ma: 100, dLon: -12, dLat: -22, rotDeg: -20 },
      { ma: 150, dLon: -20, dLat: -28, rotDeg: -26 },
      { ma: 540, dLon: -36, dLat: -20, rotDeg: -38 },
    ],
  },
  {
    id: 'madagascar',
    rings: [
      [
        [44, -25], [47, -25], [50, -15], [49, -12], [44, -18], [44, -25],
      ],
    ],
    driftKeyframes: [
      { ma: 0, dLon: 0, dLat: 0, rotDeg: 0 },
      { ma: 37, dLon: -2, dLat: -6, rotDeg: -3 },
      { ma: 75, dLon: -4, dLat: -14, rotDeg: -8 },
      { ma: 100, dLon: -5, dLat: -22, rotDeg: -12 },
      { ma: 150, dLon: -10, dLat: -26, rotDeg: -16 },
      { ma: 540, dLon: 4, dLat: -42, rotDeg: -28 },
    ],
  },
  {
    id: 'antarctica',
    rings: [
      [
        [-60, -64], [-40, -75], [10, -70], [70, -68], [135, -67], [170, -72],
        [-145, -75], [-95, -73], [-60, -64],
      ],
    ],
    driftKeyframes: [
      { ma: 0, dLon: 0, dLat: 0, rotDeg: 0 },
      { ma: 150, dLon: -8, dLat: 6, rotDeg: -10 },
      { ma: 270, dLon: -18, dLat: 12, rotDeg: -18 },
      { ma: 540, dLon: -30, dLat: 18, rotDeg: -28 },
    ],
  },
];

function sampleDriftAtMa(
  keyframes: { ma: number; dLon: number; dLat: number; rotDeg: number }[],
  ma: number
): { dLon: number; dLat: number; rotDeg: number } {
  if (ma <= keyframes[0].ma) return keyframes[0];
  const last = keyframes[keyframes.length - 1];
  if (ma >= last.ma) return last;
  for (let i = 0; i < keyframes.length - 1; i++) {
    const a = keyframes[i];
    const b = keyframes[i + 1];
    if (ma >= a.ma && ma <= b.ma) {
      const t = (ma - a.ma) / Math.max(1e-6, b.ma - a.ma);
      return {
        dLon: a.dLon + (b.dLon - a.dLon) * t,
        dLat: a.dLat + (b.dLat - a.dLat) * t,
        rotDeg: a.rotDeg + (b.rotDeg - a.rotDeg) * t,
      };
    }
  }
  return keyframes[0];
}

function transformRing(ring: LonLatRing, dLon: number, dLat: number, rotDeg: number): LonLatRing {
  let cLon = 0;
  let cLat = 0;
  for (const [lon, lat] of ring) {
    cLon += lon;
    cLat += lat;
  }
  cLon /= ring.length;
  cLat /= ring.length;
  const rad = (rotDeg * Math.PI) / 180;
  const cosR = Math.cos(rad);
  const sinR = Math.sin(rad);
  return ring.map(([lon, lat]) => {
    const dx = lon - cLon;
    const dy = lat - cLat;
    const rx = dx * cosR - dy * sinR;
    const ry = dx * sinR + dy * cosR;
    let outLon = cLon + rx + dLon;
    if (outLon > 180) outLon -= 360;
    if (outLon < -180) outLon += 360;
    const outLat = Math.max(-86, Math.min(86, cLat + ry + dLat));
    return [outLon, outLat];
  });
}

export function getModernBordersFallback(): LonLatRing[] {
  const out: LonLatRing[] = [];
  for (const b of CONTINENTAL_BLOCKS) {
    for (const r of b.rings) out.push(r);
  }
  // Add schematic country border cross-lines (US/CA, US/MX, EU, Andes/Brazil, Sahel) so Borders toggle looks crisp!
  out.push(
    [[-125, 49], [-95, 49], [-83, 42], [-67, 45]], // US-Canada border
    [[-117, 32.5], [-106, 31.7], [-97, 26]],       // US-Mexico border
    [[-9, 43], [-2, 43], [3, 42]],                 // Spain-France Pyrenees
    [[3, 49], [6, 46], [13, 47], [15, 51]],        // Central Europe borders
    [[-10, 31], [10, 32], [25, 31], [32, 22], [15, 14], [-14, 15]], // North Africa outlines
    [[-76, 1], [-68, -4], [-58, -16], [-53, -33]], // Amazon/Brazil borders
    [[73, 32], [78, 30], [88, 27], [92, 22], [68, 24]] // Himalaya/India northern line
  );
  return out;
}

export function getOfflineReconstructedCoastlines(ma: number): LonLatRing[] {
  const out: LonLatRing[] = [];
  for (const block of CONTINENTAL_BLOCKS) {
    const d = sampleDriftAtMa(block.driftKeyframes, ma);
    for (const r of block.rings) {
      out.push(transformRing(r, d.dLon, d.dLat, d.rotDeg));
    }
  }
  return out;
}

const coastlineCache = new Map<number, LonLatRing[]>();

function extractGeoJsonRings(geo: unknown): LonLatRing[] {
  const rings: LonLatRing[] = [];
  if (!geo || typeof geo !== 'object') return rings;
  const g = geo as { features?: Array<{ geometry?: { type?: string; coordinates?: unknown } }> };
  if (!Array.isArray(g.features)) return rings;

  for (const feat of g.features) {
    const geom = feat?.geometry;
    if (!geom || !geom.coordinates) continue;
    if (geom.type === 'Polygon' && Array.isArray(geom.coordinates)) {
      const outer = geom.coordinates[0];
      if (Array.isArray(outer) && outer.length >= 3) {
        rings.push(outer.map((pt: number[]) => [pt[0], pt[1]]));
      }
    } else if (geom.type === 'MultiPolygon' && Array.isArray(geom.coordinates)) {
      for (const poly of geom.coordinates) {
        if (Array.isArray(poly) && Array.isArray(poly[0]) && poly[0].length >= 3) {
          rings.push(poly[0].map((pt: number[]) => [pt[0], pt[1]]));
        }
      }
    } else if (geom.type === 'LineString' && Array.isArray(geom.coordinates)) {
      if (geom.coordinates.length >= 2) {
        rings.push((geom.coordinates as number[][]).map((pt) => [pt[0], pt[1]]));
      }
    } else if (geom.type === 'MultiLineString' && Array.isArray(geom.coordinates)) {
      for (const line of geom.coordinates) {
        if (Array.isArray(line) && line.length >= 2) {
          rings.push(line.map((pt: number[]) => [pt[0], pt[1]]));
        }
      }
    }
  }
  return rings;
}

/**
 * Fetch authentic GPlates paleocoastlines (PALEOMAP model) with fast timeout & automatic cached fallback.
 */
export async function fetchGPlatesCoastlines(ma: number): Promise<{ rings: LonLatRing[]; source: 'gplates' | 'cached_model' }> {
  const roundedMa = Math.max(0, Math.min(540, Math.round(ma)));
  if (coastlineCache.has(roundedMa)) {
    return { rings: coastlineCache.get(roundedMa)!, source: 'gplates' };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3200);
    const url = `https://gws.gplates.org/reconstruct/coastlines/?time=${roundedMa}&model=PALEOMAP`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (res.ok) {
      const json = await res.json();
      const rings = extractGeoJsonRings(json);
      if (rings.length > 0) {
        coastlineCache.set(roundedMa, rings);
        return { rings, source: 'gplates' };
      }
    }
  } catch {
    // Offline or CORS timeout — fall through gracefully to cached offline plate drift reconstruction
  }

  return { rings: getOfflineReconstructedCoastlines(ma), source: 'cached_model' };
}

/**
 * Reconstruct each expedition pin's geographic position on the globe at targetMa.
 */
export function getPinCoordsAtMa(pin: PaleoWorldPinSpec, targetMa: number): { lat: number; lon: number } {
  if (pin.ma <= 0.05) {
    // Costa Rica & Ice Age track tectonic block drift
    const block = CONTINENTAL_BLOCKS[0];
    const d = sampleDriftAtMa(block.driftKeyframes, targetMa);
    return {
      lat: Math.max(-85, Math.min(85, pin.modernLat + d.dLat * 0.72)),
      lon: pin.modernLon + d.dLon * 0.72,
    };
  }
  const f = Math.min(1.45, Math.max(0, targetMa / Math.max(1, pin.ma)));
  const lat = pin.modernLat + (pin.paleoLat - pin.modernLat) * f;
  const lon = pin.modernLon + (pin.paleoLon - pin.modernLon) * f;
  return {
    lat: Math.max(-85, Math.min(85, lat)),
    lon: ((lon + 540) % 360) - 180,
  };
}

export type MissingLinkCorridorId =
  | 'tasman_rift'
  | 'wa_gingin_miria'
  | 'antarctica_polar'
  | 'patagonia_neuquen'
  | 'tethys_madagascar'
  | 'north_panthalassa_beringia'
  | 'manitoba_shield_seaway'
  | 'appalachia_atlantic_corridor';

export interface MissingLinkCorridorSpec {
  id: MissingLinkCorridorId;
  name: string;
  shortLabel: string;
  ageWindow: string;
  focusMa: number;
  focusLat: number;
  focusLon: number;
  colorHex: string;
  summary: string;
  hubs: string[];
}

export const MISSING_LINK_CORRIDORS: ReadonlyArray<MissingLinkCorridorSpec> = [
  {
    id: 'tasman_rift',
    name: 'Australia + PNG Heartland (130–90 Ma)',
    shortLabel: 'Australia + PNG',
    ageWindow: '130–90 Ma',
    focusMa: 98,
    focusLat: -52,
    focusLon: 138,
    colorHex: '#2dd4bf',
    summary:
      'Unified Cretaceous heartland spanning Winton QLD, Eromanga Sea, Lightning Ridge, Dinosaur Cove polar rift, Broome WA, and PNG marine reefs.',
    hubs: ['eromanga_winton', 'winton_qld'],
  },
  {
    id: 'wa_gingin_miria',
    name: 'Gondwana Southern Shelf (100–80 Ma)',
    shortLabel: 'Gondwana Shelf',
    ageWindow: '100–80 Ma',
    focusMa: 88,
    focusLat: -46,
    focusLon: 72,
    colorHex: '#06b6d4',
    summary:
      'Southern Gondwanan link connecting Cretaceous Australia westward toward Patagonia’s Neuquén, Paso Córdova, and Anacleto basins.',
    hubs: ['eromanga_winton', 'patagonia_neuquen', 'anacleto_patagonia'],
  },
  {
    id: 'antarctica_polar',
    name: 'Australo-Patagonian Polar Bridge (125–80 Ma)',
    shortLabel: 'Polar Bridge',
    ageWindow: '125–80 Ma',
    focusMa: 92,
    focusLat: -62,
    focusLon: 35,
    colorHex: '#60a5fa',
    summary:
      'High-latitude Gondwanan corridor linking Victoria’s polar rift valley across Antarctica to Patagonia’s titanosaur and abelisaur plains.',
    hubs: ['eromanga_winton', 'patagonia_neuquen', 'paso_cordova_argentina'],
  },
  {
    id: 'patagonia_neuquen',
    name: 'Patagonia Neuquén–Anacleto Axis (98–80 Ma)',
    shortLabel: 'Patagonia AR',
    ageWindow: '98–80 Ma',
    focusMa: 85,
    focusLat: -43,
    focusLon: -55,
    colorHex: '#f97316',
    summary:
      'Patagonian Cretaceous floodplains uniting Neuquén titanosaurs, Bajo de la Carpa Achillesaurus, and Anacleto Abelisaurus.',
    hubs: ['patagonia_neuquen', 'paso_cordova_argentina', 'anacleto_patagonia'],
  },
  {
    id: 'tethys_madagascar',
    name: 'Eurasia · Gobi & Folkestone Chalk Corridor (100–80 Ma)',
    shortLabel: 'Gobi & UK Chalk',
    ageWindow: '100–80 Ma',
    focusMa: 92,
    focusLat: 44,
    focusLon: 62,
    colorHex: '#38bdf8',
    summary:
      'Northern Tethys–Eurasian transect connecting Mongolia’s Burkhant and Abdrant Nuru Gobi basins with Folkestone Chalk cliffs in Kent, UK.',
    hubs: ['burkhant_dornogovi_mn', 'abdrant_nuru_gobi', 'folkestone_chalk_uk'],
  },
  {
    id: 'north_panthalassa_beringia',
    name: 'Beringia & Laramidia Seaway Spine (112–66 Ma)',
    shortLabel: 'Laramidia Spine',
    ageWindow: '112–66 Ma',
    focusMa: 78,
    focusLat: 45,
    focusLon: -95,
    colorHex: '#fbbf24',
    summary:
      'Pacific-Beringian bridge linking Australia and Mongolia into Laramidia’s Two Medicine, Hell Creek, Cedar Mountain, Antlers Bayou, and Coahuila sectors.',
    hubs: [
      'eromanga_winton',
      'burkhant_dornogovi_mn',
      'two_medicine_landslide_butte',
      'two_medicine_bynum',
      'hell_creek_garfield',
      'laramidia_cedar_mountain',
      'antlers_atoka_ok',
      'acantholipan_coahuila',
    ],
  },
  {
    id: 'manitoba_shield_seaway',
    name: 'Canadian Shield · 13-Tile SK–MB Multi-Era Seaway Chain',
    shortLabel: 'SK–MB Chain (13)',
    ageWindow: '450 Ma / 95 Ma / 12 ka',
    focusMa: 85,
    focusLat: 55.2,
    focusLon: -100.8,
    colorHex: '#38bdf8',
    summary:
      'Interlocking 1:1 GPS Saskatchewan–Manitoba puzzle chain uniting Fort à la Corne, Candle Lake, Bittern/Waskesiu, Molanosa, West & Central Montreal Lake, Narrow Hills, Ruttan Greenstone Ridge, Moak Lake, Gauer–Chapman, Kelsey, South Split Lake, and Ilford–Kettle with Paleozoic / Cretaceous / Ice Age strata horizons.',
    hubs: [
      'fort_a_la_corne_sk',
      'candle_lake_sk',
      'bittern_waskesiu_sk',
      'south_montreal_molanosa_sk',
      'west_montreal_uplands_sk',
      'montreal_lake_sk',
      'narrow_hills_sk',
      'ruttan_greenstone_mb',
      'moak_lake_mb',
      'gauer_chapman_mb',
      'kelsey_split_lake_mb',
      'south_split_lake_mb',
      'ilford_kettle_mb',
    ],
  },
  {
    id: 'appalachia_atlantic_corridor',
    name: 'Coast-to-Coast Canada · Appalachia, Nova Scotia & Maritime Corridor',
    shortLabel: 'Appalachia & NS (17)',
    ageWindow: '312 Ma / 285 Ma / 110–75 Ma',
    focusMa: 88,
    focusLat: 45.1,
    focusLon: -65.2,
    colorHex: '#10b981',
    summary:
      'True 1:1 GPS Coast-to-Coast puzzle bridge linking Saskatchewan (Delaronde–Weyburn), Manitoba Escarpment (Neepawa), Ontario Shield & Niagara Escarpment, Maine Casco Coast, Southwestern Nova Scotia (Weymouth, Digby Gut, Annapolis, Tobeatic, Bridgewater, Chaswood), Chignecto Carboniferous Coal Basin (Hylonomus & Arthropleura), and Northumberland Strait PEI Permian Redbeds (Dimetrodon / Bathygnathus).',
    hubs: [
      'delaronde_big_river_sk',
      'emma_lake_spruce_home_sk',
      'east_prince_albert_forks_sk',
      'wakaw_south_sask_sk',
      'weyburn_souris_sk',
      'neepawa_manitoba_escarpment_mb',
      'lake_superior_slate_islands_on',
      'halton_niagara_escarpment_on',
      'small_point_casco_me',
      'weymouth_st_marys_bay_ns',
      'digby_gut_annapolis_basin_ns',
      'annapolis_fundy_margin_ns',
      'tobeatic_lake_rossignol_ns',
      'bridgewater_south_shore_ns',
      'musquodoboit_chaswood_ns',
      'chignecto_cumberland_coal_ns',
      'northumberland_strait_pei_nb',
    ],
  },
];

export interface CretaceousSeawayLink {
  from: string;
  to: string;
  corridorId: MissingLinkCorridorId;
  corridor: string;
  bidirectional: boolean;
  colorHex: string;
}

/**
 * Glowing 3D Cretaceous route bridges connecting the Australia+PNG heartland
 * with all outer continental sectors & the 13-tile SK–MB Puzzle Chain on the Paleo Globe.
 */
export const CRETACEOUS_SEAWAY_LINKS: ReadonlyArray<CretaceousSeawayLink> = [
  // Australia+PNG Heartland -> Patagonia (SW/S Gondwana Bridge)
  { from: 'eromanga_winton', to: 'patagonia_neuquen', corridorId: 'antarctica_polar', corridor: 'Australo-Patagonian Polar Bridge', bidirectional: true, colorHex: '#60a5fa' },
  { from: 'patagonia_neuquen', to: 'paso_cordova_argentina', corridorId: 'patagonia_neuquen', corridor: 'Paso Córdova · Bajo de la Carpa (~85 Ma)', bidirectional: true, colorHex: '#ea580c' },
  { from: 'paso_cordova_argentina', to: 'anacleto_patagonia', corridorId: 'patagonia_neuquen', corridor: 'Anacleto Redbeds (~83–80 Ma)', bidirectional: true, colorHex: '#f97316' },
  { from: 'anacleto_patagonia', to: 'eromanga_winton', corridorId: 'wa_gingin_miria', corridor: 'Southern Gondwana Shelf', bidirectional: true, colorHex: '#06b6d4' },

  // Australia+PNG -> Mongolia Gobi & Folkestone Chalk UK (NW Margin)
  { from: 'eromanga_winton', to: 'burkhant_dornogovi_mn', corridorId: 'tethys_madagascar', corridor: 'Asian–Gobi Corridor · Burkhant MN (~92 Ma)', bidirectional: true, colorHex: '#ef4444' },
  { from: 'burkhant_dornogovi_mn', to: 'abdrant_nuru_gobi', corridorId: 'tethys_madagascar', corridor: 'Gobi Basin · Abdrant Nuru (~80 Ma)', bidirectional: true, colorHex: '#f59e0b' },
  { from: 'abdrant_nuru_gobi', to: 'folkestone_chalk_uk', corridorId: 'tethys_madagascar', corridor: 'Eurasian Tethys · Folkestone Chalk UK (~100–94 Ma)', bidirectional: true, colorHex: '#a3e635' },

  // Mongolia / Australia -> North America Laramidia & Mexico (NE/E Bridge)
  { from: 'burkhant_dornogovi_mn', to: 'two_medicine_landslide_butte', corridorId: 'north_panthalassa_beringia', corridor: 'Beringia Gateway · Landslide Butte MT (~74.6 Ma)', bidirectional: true, colorHex: '#fbbf24' },
  { from: 'eromanga_winton', to: 'hell_creek_garfield', corridorId: 'north_panthalassa_beringia', corridor: 'Panthalassa Bridge · Hell Creek MT (~67 Ma)', bidirectional: true, colorHex: '#f87171' },
  { from: 'two_medicine_landslide_butte', to: 'two_medicine_bynum', corridorId: 'north_panthalassa_beringia', corridor: 'Two Medicine · Bynum MT (~79.3 Ma)', bidirectional: true, colorHex: '#34d399' },
  { from: 'two_medicine_bynum', to: 'hell_creek_garfield', corridorId: 'north_panthalassa_beringia', corridor: 'Northern Laramidia · Hell Creek (~67 Ma)', bidirectional: true, colorHex: '#f87171' },
  { from: 'hell_creek_garfield', to: 'laramidia_cedar_mountain', corridorId: 'north_panthalassa_beringia', corridor: 'Laramidia Spine · Cedar Mountain UT (~104.5 Ma)', bidirectional: true, colorHex: '#22c55e' },
  { from: 'laramidia_cedar_mountain', to: 'antlers_atoka_ok', corridorId: 'north_panthalassa_beringia', corridor: 'Gulf Bayou · Antlers OK (~112 Ma)', bidirectional: true, colorHex: '#eab308' },
  { from: 'antlers_atoka_ok', to: 'acantholipan_coahuila', corridorId: 'north_panthalassa_beringia', corridor: 'Southern Laramidia · Coahuila MX (~84 Ma)', bidirectional: true, colorHex: '#10b981' },

  // Complete 13-Tile Saskatchewan–Manitoba Canadian Shield Puzzle Chain
  { from: 'hell_creek_garfield', to: 'fort_a_la_corne_sk', corridorId: 'manitoba_shield_seaway', corridor: 'Seaway Entry · Fort à la Corne Kimberlite Delta SK', bidirectional: true, colorHex: '#f59e0b' },
  { from: 'fort_a_la_corne_sk', to: 'candle_lake_sk', corridorId: 'manitoba_shield_seaway', corridor: 'Amber Delta -> Candle Lake Basin SK', bidirectional: true, colorHex: '#38bdf8' },
  { from: 'candle_lake_sk', to: 'bittern_waskesiu_sk', corridorId: 'manitoba_shield_seaway', corridor: 'Torch–Garden Divide · Candle -> Bittern/Waskesiu SK', bidirectional: true, colorHex: '#0ea5e9' },
  { from: 'bittern_waskesiu_sk', to: 'south_montreal_molanosa_sk', corridorId: 'manitoba_shield_seaway', corridor: 'Waskesiu -> Molanosa South Montreal SK', bidirectional: true, colorHex: '#22d3ee' },
  { from: 'south_montreal_molanosa_sk', to: 'west_montreal_uplands_sk', corridorId: 'manitoba_shield_seaway', corridor: 'Molanosa -> West Montreal Uplands SK', bidirectional: true, colorHex: '#38bdf8' },
  { from: 'south_montreal_molanosa_sk', to: 'montreal_lake_sk', corridorId: 'manitoba_shield_seaway', corridor: 'Molanosa -> Central Montreal Lake SK', bidirectional: true, colorHex: '#38bdf8' },
  { from: 'west_montreal_uplands_sk', to: 'montreal_lake_sk', corridorId: 'manitoba_shield_seaway', corridor: 'West Uplands -> Central Montreal Lake SK', bidirectional: true, colorHex: '#38bdf8' },
  { from: 'montreal_lake_sk', to: 'narrow_hills_sk', corridorId: 'manitoba_shield_seaway', corridor: 'Montreal Lake -> Narrow Hills Plateau SK', bidirectional: true, colorHex: '#06b6d4' },
  { from: 'candle_lake_sk', to: 'narrow_hills_sk', corridorId: 'manitoba_shield_seaway', corridor: 'Candle Lake -> Narrow Hills SK', bidirectional: true, colorHex: '#06b6d4' },
  { from: 'narrow_hills_sk', to: 'ruttan_greenstone_mb', corridorId: 'manitoba_shield_seaway', corridor: 'SK–MB Shield Link · Narrow Hills -> Ruttan Ridge MB', bidirectional: true, colorHex: '#f97316' },
  { from: 'ruttan_greenstone_mb', to: 'moak_lake_mb', corridorId: 'manitoba_shield_seaway', corridor: 'Rusty Lake Greenstone -> Moak Lake MB', bidirectional: true, colorHex: '#0ea5e9' },
  { from: 'ruttan_greenstone_mb', to: 'gauer_chapman_mb', corridorId: 'manitoba_shield_seaway', corridor: 'Ruttan Ridge -> Gauer–Chapman Basin MB', bidirectional: true, colorHex: '#22d3ee' },
  { from: 'moak_lake_mb', to: 'gauer_chapman_mb', corridorId: 'manitoba_shield_seaway', corridor: 'Northern Shield · Moak Lake -> Gauer-Chapman MB', bidirectional: true, colorHex: '#22d3ee' },
  { from: 'moak_lake_mb', to: 'kelsey_split_lake_mb', corridorId: 'manitoba_shield_seaway', corridor: 'Burntwood–Nelson Inlet · Moak Lake -> Kelsey MB', bidirectional: true, colorHex: '#0284c7' },
  { from: 'gauer_chapman_mb', to: 'kelsey_split_lake_mb', corridorId: 'manitoba_shield_seaway', corridor: 'Shield Basin · Gauer-Chapman -> Kelsey MB', bidirectional: true, colorHex: '#38bdf8' },
  { from: 'kelsey_split_lake_mb', to: 'south_split_lake_mb', corridorId: 'manitoba_shield_seaway', corridor: 'Split Lake Arm · Kelsey -> South Split Lake MB', bidirectional: true, colorHex: '#06b6d4' },
  { from: 'south_split_lake_mb', to: 'ilford_kettle_mb', corridorId: 'manitoba_shield_seaway', corridor: 'Lower Nelson Margin · South Split -> Ilford–Kettle MB', bidirectional: true, colorHex: '#0284c7' },

  // Coast-to-Coast Canadian, Appalachia, Nova Scotia & Maritime Corridor (17 Connected Tiles)
  { from: 'delaronde_big_river_sk', to: 'emma_lake_spruce_home_sk', corridorId: 'appalachia_atlantic_corridor', corridor: 'SK Boreal Uplands · Delaronde -> Emma Lake SK', bidirectional: true, colorHex: '#38bdf8' },
  { from: 'delaronde_big_river_sk', to: 'bittern_waskesiu_sk', corridorId: 'appalachia_atlantic_corridor', corridor: 'Waskesiu Uplands · Delaronde -> Bittern/Waskesiu SK', bidirectional: true, colorHex: '#38bdf8' },
  { from: 'emma_lake_spruce_home_sk', to: 'east_prince_albert_forks_sk', corridorId: 'appalachia_atlantic_corridor', corridor: 'Prince Albert Belt · Emma Lake -> East PA Forks SK', bidirectional: true, colorHex: '#0ea5e9' },
  { from: 'east_prince_albert_forks_sk', to: 'fort_a_la_corne_sk', corridorId: 'appalachia_atlantic_corridor', corridor: 'Saskatchewan Forks -> Fort à la Corne Amber Delta SK', bidirectional: true, colorHex: '#f59e0b' },
  { from: 'east_prince_albert_forks_sk', to: 'wakaw_south_sask_sk', corridorId: 'appalachia_atlantic_corridor', corridor: 'South Saskatchewan Valley · PA Forks -> Wakaw SK', bidirectional: true, colorHex: '#22d3ee' },
  { from: 'wakaw_south_sask_sk', to: 'weyburn_souris_sk', corridorId: 'appalachia_atlantic_corridor', corridor: 'Bearpaw Seaway Margin · Wakaw -> Weyburn SE SK', bidirectional: true, colorHex: '#0284c7' },
  { from: 'weyburn_souris_sk', to: 'neepawa_manitoba_escarpment_mb', corridorId: 'appalachia_atlantic_corridor', corridor: 'Pierre Shale Bridge · Weyburn SK -> Neepawa Escarpment MB', bidirectional: true, colorHex: '#0ea5e9' },
  { from: 'neepawa_manitoba_escarpment_mb', to: 'moak_lake_mb', corridorId: 'appalachia_atlantic_corridor', corridor: 'Manitoba Seaway Link · Neepawa -> Moak Lake MB', bidirectional: true, colorHex: '#38bdf8' },
  { from: 'neepawa_manitoba_escarpment_mb', to: 'lake_superior_slate_islands_on', corridorId: 'appalachia_atlantic_corridor', corridor: 'Shield Crossing · Neepawa MB -> Lake Superior Slate Islands ON', bidirectional: true, colorHex: '#10b981' },
  { from: 'ilford_kettle_mb', to: 'lake_superior_slate_islands_on', corridorId: 'appalachia_atlantic_corridor', corridor: 'Northern Shield Bridge · Ilford–Kettle MB -> Slate Islands ON', bidirectional: true, colorHex: '#10b981' },
  { from: 'lake_superior_slate_islands_on', to: 'halton_niagara_escarpment_on', corridorId: 'appalachia_atlantic_corridor', corridor: 'Ontario Appalachia Ridge · Slate Islands -> Niagara Escarpment ON', bidirectional: true, colorHex: '#14b8a6' },
  { from: 'halton_niagara_escarpment_on', to: 'small_point_casco_me', corridorId: 'appalachia_atlantic_corridor', corridor: 'Appalachia Spine · Niagara Escarpment ON -> Casco Coast ME', bidirectional: true, colorHex: '#0d9488' },
  { from: 'small_point_casco_me', to: 'weymouth_st_marys_bay_ns', corridorId: 'appalachia_atlantic_corridor', corridor: 'Gulf of Maine Crossing · Casco Coast ME -> Weymouth NS', bidirectional: true, colorHex: '#0ea5e9' },
  { from: 'small_point_casco_me', to: 'digby_gut_annapolis_basin_ns', corridorId: 'appalachia_atlantic_corridor', corridor: 'Fundy Approach · Casco Coast ME -> Digby Gut NS', bidirectional: true, colorHex: '#06b6d4' },
  { from: 'weymouth_st_marys_bay_ns', to: 'digby_gut_annapolis_basin_ns', corridorId: 'appalachia_atlantic_corridor', corridor: 'St. Mary’s Bay -> Digby Gut Basalt Gap NS', bidirectional: true, colorHex: '#06b6d4' },
  { from: 'weymouth_st_marys_bay_ns', to: 'tobeatic_lake_rossignol_ns', corridorId: 'appalachia_atlantic_corridor', corridor: 'SW Nova Scotia · Weymouth -> Tobeatic Granite Uplands NS', bidirectional: true, colorHex: '#10b981' },
  { from: 'digby_gut_annapolis_basin_ns', to: 'annapolis_fundy_margin_ns', corridorId: 'appalachia_atlantic_corridor', corridor: 'Annapolis Basin · Digby Gut -> Annapolis Fundy Margin NS', bidirectional: true, colorHex: '#14b8a6' },
  { from: 'tobeatic_lake_rossignol_ns', to: 'bridgewater_south_shore_ns', corridorId: 'appalachia_atlantic_corridor', corridor: 'South Mountain Batholith · Tobeatic -> Bridgewater NS', bidirectional: true, colorHex: '#059669' },
  { from: 'annapolis_fundy_margin_ns', to: 'bridgewater_south_shore_ns', corridorId: 'appalachia_atlantic_corridor', corridor: 'Nova Scotia Divide · Annapolis -> Bridgewater NS', bidirectional: true, colorHex: '#059669' },
  { from: 'bridgewater_south_shore_ns', to: 'musquodoboit_chaswood_ns', corridorId: 'appalachia_atlantic_corridor', corridor: 'Chaswood River Basin · Bridgewater -> Musquodoboit NS (~110 Ma)', bidirectional: true, colorHex: '#f59e0b' },
  { from: 'annapolis_fundy_margin_ns', to: 'chignecto_cumberland_coal_ns', corridorId: 'appalachia_atlantic_corridor', corridor: 'Minas–Chignecto Rift · Annapolis -> Cumberland Coal Basin NS/NB', bidirectional: true, colorHex: '#22c55e' },
  { from: 'musquodoboit_chaswood_ns', to: 'chignecto_cumberland_coal_ns', corridorId: 'appalachia_atlantic_corridor', corridor: 'Cobequid–Cumberland Link · Chaswood -> Chignecto Coal Basin NS/NB', bidirectional: true, colorHex: '#22c55e' },
  { from: 'chignecto_cumberland_coal_ns', to: 'northumberland_strait_pei_nb', corridorId: 'appalachia_atlantic_corridor', corridor: 'Maritime Paleozoic Axis · Chignecto Coal (~312 Ma) -> PEI Redbeds (~285 Ma)', bidirectional: true, colorHex: '#ea580c' },
];


