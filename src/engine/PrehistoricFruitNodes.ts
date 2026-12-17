import * as THREE from 'three';
import { ExpeditionRegionId } from '../types/paleo';
import { RealTerrainDEM } from './RealTerrainDEM';
import { AquaticBoundaryAI } from './AquaticBoundaryAI';
import { classifyEromangaState } from './EromangaBiome';
import { WorldCalendar } from './WorldCalendar';
import type { SurvivalFoodId } from './SurvivalSystem';
import { buildMergedVertexColoredBoxes } from './RigOptimizationUtils';

export type FruitKindId =
  | 'ginkgo_seed'
  | 'cycad_seed'
  | 'fern_fiddlehead'
  | 'podocarp_aril'
  | 'araucaria_cone'
  | 'ephedra_cone'
  | 'lovellea_berry'
  | 'waterlily_tuber'
  | 'magnolia_drupe'
  | 'cretaceous_rosehip'
  | 'date_palm_cluster'
  | 'wild_fig'
  | 'hackberry'
  | 'arctic_bearberry'
  | 'coconut'
  | 'papaya'
  | 'guava'
  | 'cacao_pod';

export interface PrehistoricFruitSpec {
  id: FruitKindId;
  name: string;
  scientificName: string;
  eraLabel: string;
  botanicalGroup: 'Gymnosperm Cone / Aril' | 'Pteridophyte / Seed-Fern' | 'Early Angiosperm True Fruit' | 'Modern / Cenozoic Angiosperm Fruit';
  foodItemId: SurvivalFoodId;
  edibleRaw: boolean;
  rawWarning?: string;
  herbivoreBait: boolean;
  primaryHex: number;
  secondaryHex: number;
  leafHex: number;
  stemHex: number;
  summary: string;
  paleoNote: string;
}

export const PREHISTORIC_FRUIT_CATALOG: Record<FruitKindId, PrehistoricFruitSpec> = {
  ginkgo_seed: {
    id: 'ginkgo_seed',
    name: 'Ginkgo Amber Seed-Husks',
    scientificName: 'Ginkgoales (Ginkgoites / Ginkgo wintonensis)',
    eraLabel: 'Permian – Cretaceous (290–66 Ma)',
    botanicalGroup: 'Gymnosperm Cone / Aril',
    foodItemId: 'ginkgoSeeds',
    edibleRaw: false,
    rawWarning: 'Bitter Raw — Roast at Campfire for hearty kernels!',
    herbivoreBait: false,
    primaryHex: 0xd99b26,
    secondaryHex: 0xf4c75c,
    leafHex: 0xa3c23a,
    stemHex: 0x6b5842,
    summary: 'Golden-amber fleshy seed coats dropped beneath Ginkgo fan-leaf trees. Acrid when eaten raw, but rich and nutty once roasted.',
    paleoNote: 'True Ginkgoales are gymnosperms with naked ovules wrapped in a fleshy sarcotesta—NOT flowering-plant fruits.',
  },
  cycad_seed: {
    id: 'cycad_seed',
    name: 'Cycad Scarlet Seeds',
    scientificName: 'Cycadales (Nilssonia / Bjuvia)',
    eraLabel: 'Permian – Jurassic (290–145 Ma)',
    botanicalGroup: 'Gymnosperm Cone / Aril',
    foodItemId: 'cycadSeeds',
    edibleRaw: false,
    rawWarning: 'Toxic Raw (cycasin) — Roast thoroughly at Campfire!',
    herbivoreBait: false,
    primaryHex: 0xc92a2a,
    secondaryHex: 0xf05438,
    leafHex: 0x2f5e36,
    stemHex: 0x5c4028,
    summary: 'Bright scarlet seed clusters emerging from low cycad rosettes. Toxic raw, but roasting neutralizes toxins into calorie-dense starch.',
    paleoNote: 'Cycads dominated Permian–Jurassic understories long before flowering plants evolved; sauropods and herbivorous therapsids browsed their crowns.',
  },
  fern_fiddlehead: {
    id: 'fern_fiddlehead',
    name: 'Fern Fiddleheads & Equisetites Pith',
    scientificName: 'Osmundales / Equisetites sp.',
    eraLabel: 'Permian – Cretaceous (295–66 Ma)',
    botanicalGroup: 'Pteridophyte / Seed-Fern',
    foodItemId: 'fernShoots',
    edibleRaw: true,
    herbivoreBait: true,
    primaryHex: 0x6fb844,
    secondaryHex: 0xa4d962,
    leafHex: 0x3b7a33,
    stemHex: 0x4b6e35,
    summary: 'Tender coiled fiddlehead fronds and juicy horsetail pith shoots. Safe raw for quick hydration and light calories, or to feed herbivores.',
    paleoNote: 'Spore-bearing ferns and horsetails formed the lush riverbank carpet of pre-angiosperm forests across Gondwana and Pangaea.',
  },
  podocarp_aril: {
    id: 'podocarp_aril',
    name: 'Podocarp Red "Plum-Pine" Arils',
    scientificName: 'Podocarpaceae (Podocarpus / Elatocladus)',
    eraLabel: 'Jurassic – Cretaceous (170–66 Ma)',
    botanicalGroup: 'Gymnosperm Cone / Aril',
    foodItemId: 'podocarpArils',
    edibleRaw: true,
    herbivoreBait: true,
    primaryHex: 0xd62839,
    secondaryHex: 0xff6b6b,
    leafHex: 0x2a573a,
    stemHex: 0x5a4230,
    summary: 'Sweet-tart crimson fleshy conifer arils (+12 FOOD / +8 H₂O raw) prized for fish glazes and calming ornithopod herbivores.',
    paleoNote: 'Podocarp "berries" are NOT true fruits—they are swollen, colourful gymnosperm cone scales (epimatia/receptacles) evolved to attract Jurassic–Cretaceous birds and small dinosaurs.',
  },
  araucaria_cone: {
    id: 'araucaria_cone',
    name: 'Araucaria Giant Pine-Cones / Bunya-Nuts',
    scientificName: 'Araucaria mirabilis / A. bidwillii lineage',
    eraLabel: 'Jurassic – Cretaceous (165–66 Ma)',
    botanicalGroup: 'Gymnosperm Cone / Aril',
    foodItemId: 'bunyaNuts',
    edibleRaw: true,
    herbivoreBait: true,
    primaryHex: 0x8a6436,
    secondaryHex: 0xcfa358,
    leafHex: 0x2c6138,
    stemHex: 0x5e4028,
    summary: 'Heavy scaled Araucaria cones packed with giant starchy pine nuts. Nutritious raw, and doubly filling when roasted over campfire embers.',
    paleoNote: 'Towering monkey-puzzle and bunya-pine conifers fed giant Jurassic and Cretaceous sauropods across Gondwana.',
  },
  ephedra_cone: {
    id: 'ephedra_cone',
    name: 'Red Ephedra Scrub Cones',
    scientificName: 'Ephedrales (Gnetophyta)',
    eraLabel: 'Early Cretaceous · Broome (~130 Ma)',
    botanicalGroup: 'Gymnosperm Cone / Aril',
    foodItemId: 'podocarpArils',
    edibleRaw: true,
    herbivoreBait: true,
    primaryHex: 0xe03e2d,
    secondaryHex: 0xf78c6b,
    leafHex: 0x627d44,
    stemHex: 0x7a6946,
    summary: 'Tart crimson fleshy gymnosperm cones growing on jointed coastal scrub in Early Cretaceous Western Australia—before true berries reached Broome.',
    paleoNote: 'Gnetophytes like Ephedra produced berry-like fleshy bracts in arid coastal flats ~130 Ma before flowering plants diversified.',
  },
  lovellea_berry: {
    id: 'lovellea_berry',
    name: 'Lovellea wintonensis Laurel Berries',
    scientificName: 'Lovellea wintonensis (Laurales)',
    eraLabel: 'Mid-Cretaceous · QLD / NSW / VIC (~102–94 Ma)',
    botanicalGroup: 'Early Angiosperm True Fruit',
    foodItemId: 'lovelleaBerries',
    edibleRaw: true,
    herbivoreBait: true,
    primaryHex: 0x4b1d52,
    secondaryHex: 0x9b2242,
    leafHex: 0x3b7a42,
    stemHex: 0x59422e,
    summary: 'Glossy ~1cm dark-crimson & indigo true flowering-plant berries (+15 FOOD / +10 H₂O raw) growing on Winton laurel shrubs.',
    paleoNote: 'Described from Queensland’s Winton Formation (~98 Ma), Lovellea wintonensis represents one of Australia’s earliest true angiosperm flowers and fleshy fruits—enclosed seeds inside a ripened ovary wall!',
  },
  waterlily_tuber: {
    id: 'waterlily_tuber',
    name: 'Water-Lily Lagoon Tubers',
    scientificName: 'Nymphaeales (Basal Angiosperm)',
    eraLabel: 'Early–Mid Cretaceous (125–90 Ma)',
    botanicalGroup: 'Early Angiosperm True Fruit',
    foodItemId: 'waterLilyTubers',
    edibleRaw: false,
    rawWarning: 'Starchy & gritty raw — Roast at Campfire for +35 FOOD!',
    herbivoreBait: true,
    primaryHex: 0xcbb389,
    secondaryHex: 0xf5ecd9,
    leafHex: 0x3a7d4c,
    stemHex: 0x4d6b43,
    summary: 'Plump pale-tan starchy rhizome tubers tucked along freshwater riverbank lily margins. Roast at a Campfire for hearty energy.',
    paleoNote: 'Water-lilies (Nymphaeales) were among the very first aquatic flowering plants to colonize Cretaceous Australian billabongs and gravel bars.',
  },
  magnolia_drupe: {
    id: 'magnolia_drupe',
    name: 'Early Magnolia / Laurel Drupes',
    scientificName: 'Magnoliales / Archaeanthus lineage',
    eraLabel: 'Late Cretaceous (85–66 Ma)',
    botanicalGroup: 'Early Angiosperm True Fruit',
    foodItemId: 'lovelleaBerries',
    edibleRaw: true,
    herbivoreBait: true,
    primaryHex: 0xb83358,
    secondaryHex: 0xf2a541,
    leafHex: 0x2f6939,
    stemHex: 0x5c4532,
    summary: 'Aromatic crimson-orange aggregate drupes borne on Late Cretaceous magnolia woodland shrubs (+15 FOOD / +10 H₂O raw).',
    paleoNote: 'By the Campanian–Maastrichtian, magnoliid and lauralean flowering trees were producing colourful fleshy fruits dispersed by early birds and mammals.',
  },
  cretaceous_rosehip: {
    id: 'cretaceous_rosehip',
    name: 'Wild Rosehips & Polar Hips',
    scientificName: 'Rosales / Boreal Rosa sp.',
    eraLabel: 'Late Cretaceous – Ice Age (76–0.01 Ma)',
    botanicalGroup: 'Early Angiosperm True Fruit',
    foodItemId: 'polarBerries',
    edibleRaw: true,
    herbivoreBait: true,
    primaryHex: 0xd93829,
    secondaryHex: 0xff7b47,
    leafHex: 0x3f6b3e,
    stemHex: 0x5e4332,
    summary: 'Vitamin-rich scarlet rosehips ideal for brewing Warming Polar Berry Tea at a Campfire for +180s cold resistance.',
    paleoNote: 'Hardy rosehips persisted through frosty polar autumns and Pleistocene tundras, offering vital winter calories.',
  },
  date_palm_cluster: {
    id: 'date_palm_cluster',
    name: 'Warm-Delta Date-Palm Clusters',
    scientificName: 'Arecaceae (Sabalites / Phoenix lineage)',
    eraLabel: 'Late Cretaceous – Miocene (95–10 Ma)',
    botanicalGroup: 'Modern / Cenozoic Angiosperm Fruit',
    foodItemId: 'wildFigsDates',
    edibleRaw: true,
    herbivoreBait: true,
    primaryHex: 0x9c5522,
    secondaryHex: 0xe6a139,
    leafHex: 0x457d3b,
    stemHex: 0x6e4d2e,
    summary: 'Honey-sweet golden-amber dates hanging from warm coastal and oasis palms (+18 FOOD / +6 H₂O).',
    paleoNote: 'Palms flourished in hot Tethyan deltas (Kem Kem, Tremp, Aguja) and Eocene North African mangroves (Fayum).',
  },
  wild_fig: {
    id: 'wild_fig',
    name: 'Wild Figs',
    scientificName: 'Ficus sp. (Moraceae)',
    eraLabel: 'Eocene – Miocene (37–5 Ma)',
    botanicalGroup: 'Modern / Cenozoic Angiosperm Fruit',
    foodItemId: 'wildFigsDates',
    edibleRaw: true,
    herbivoreBait: true,
    primaryHex: 0x6b2d5c,
    secondaryHex: 0x98b548,
    leafHex: 0x386e37,
    stemHex: 0x5e4733,
    summary: 'Sweet purple-green figs clustered on Cenozoic riverbanks (+18 FOOD / +8 H₂O raw; prized Sanctuary herbivore bait).',
    paleoNote: 'Fossil figs from Eocene Fayum and Miocene floodplains supported early primates, hyraxes, and browsing ungulates.',
  },
  hackberry: {
    id: 'hackberry',
    name: 'Savanna Hackberries',
    scientificName: 'Celtis sp. (Cannabaceae)',
    eraLabel: 'Miocene (20–5 Ma)',
    botanicalGroup: 'Modern / Cenozoic Angiosperm Fruit',
    foodItemId: 'wildFigsDates',
    edibleRaw: true,
    herbivoreBait: true,
    primaryHex: 0xc45a28,
    secondaryHex: 0x733219,
    leafHex: 0x5c7a38,
    stemHex: 0x69543f,
    summary: 'Crunchy sweet orange-brown drupes found along Miocene stream terraces.',
    paleoNote: 'Calcified Celtis hackberry endocarps are among the most common fossil seeds in Miocene North American and Asian badlands.',
  },
  arctic_bearberry: {
    id: 'arctic_bearberry',
    name: 'Arctic Bearberries',
    scientificName: 'Arctostaphylos uva-ursi',
    eraLabel: 'Pleistocene Ice Age (13 ka)',
    botanicalGroup: 'Modern / Cenozoic Angiosperm Fruit',
    foodItemId: 'polarBerries',
    edibleRaw: true,
    herbivoreBait: true,
    primaryHex: 0xd92638,
    secondaryHex: 0xff8a8a,
    leafHex: 0x3b634a,
    stemHex: 0x59483b,
    summary: 'Frost-sweetened scarlet tundra berries. Brew with Canteen Water at a Campfire for Warming Polar Berry Tea!',
    paleoNote: 'Low-growing heath mats survived mammoth-steppe winds and fed Ice Age bears, caribou, and early explorers.',
  },
  coconut: {
    id: 'coconut',
    name: 'Coastal Coconuts',
    scientificName: 'Cocos nucifera',
    eraLabel: 'Modern Costa Rica Sanctuary',
    botanicalGroup: 'Modern / Cenozoic Angiosperm Fruit',
    foodItemId: 'coconuts',
    edibleRaw: true,
    herbivoreBait: false,
    primaryHex: 0x6e4a2b,
    secondaryHex: 0x5d8c37,
    leafHex: 0x3c7d36,
    stemHex: 0x7d5d3b,
    summary: 'Heavy green-brown coastal coconuts—split raw for instant +25 H₂O & +10 FOOD, or chill at Campfire for Tropical Refresher!',
    paleoNote: 'Buoyant ocean-dispersed palm drupes thrive along Costa Rica’s Pacific beaches and coastal lagoons.',
  },
  papaya: {
    id: 'papaya',
    name: 'Wild Papayas',
    scientificName: 'Carica papaya',
    eraLabel: 'Modern Costa Rica Sanctuary',
    botanicalGroup: 'Modern / Cenozoic Angiosperm Fruit',
    foodItemId: 'tropicalFruits',
    edibleRaw: true,
    herbivoreBait: true,
    primaryHex: 0xe88a25,
    secondaryHex: 0xf7c948,
    leafHex: 0x367a38,
    stemHex: 0x6b5c43,
    summary: 'Juicy amber-gold Costa Rican papayas (+16 FOOD / +16 H₂O raw, or mix into Chilled Tropical Refresher).',
    paleoNote: 'Native to Central American rainforest clearings, wild papayas provide rapid hydration and natural electrolytes.',
  },
  guava: {
    id: 'guava',
    name: 'Tropical Guavas',
    scientificName: 'Psidium guajava',
    eraLabel: 'Modern Costa Rica Sanctuary',
    botanicalGroup: 'Modern / Cenozoic Angiosperm Fruit',
    foodItemId: 'tropicalFruits',
    edibleRaw: true,
    herbivoreBait: true,
    primaryHex: 0x91bf3e,
    secondaryHex: 0xf0788c,
    leafHex: 0x2f6b36,
    stemHex: 0x69513c,
    summary: 'Fragrant lime-skinned, rose-fleshed guavas (+16 FOOD / +14 H₂O raw; loved by sanctuary herbivores).',
    paleoNote: 'Neotropical myrtle fruits that anchor rainforest canopy and edge foraging webs in Costa Rica.',
  },
  cacao_pod: {
    id: 'cacao_pod',
    name: 'Wild Cacao Pods',
    scientificName: 'Theobroma cacao',
    eraLabel: 'Modern Costa Rica Sanctuary',
    botanicalGroup: 'Modern / Cenozoic Angiosperm Fruit',
    foodItemId: 'tropicalFruits',
    edibleRaw: true,
    herbivoreBait: true,
    primaryHex: 0x9e3229,
    secondaryHex: 0xe6a832,
    leafHex: 0x285e30,
    stemHex: 0x593d28,
    summary: 'Ribbed crimson-gold rainforest cacao pods with sweet white pulp (+16 FOOD / +12 H₂O + stamina boost).',
    paleoNote: 'Cauliflorous understory pods evolved in humid Central & South American rainforests.',
  },
};

export const BOTANICAL_GUIDE_LIST: PrehistoricFruitSpec[] = Object.values(PREHISTORIC_FRUIT_CATALOG);

export interface ActiveFruitNode {
  id: string;
  kind: FruitKindId;
  x: number;
  y: number;
  z: number;
  harvestedAtDay: number | null; // null = ripe & visible; otherwise respawns after +2.0 days
  mesh: THREE.Group;
}

const RESPAWN_DAYS = 2.0;

function hash2D(ix: number, iz: number, seed: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function createPixelFruitTexture(primaryHex: number, secondaryHex: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 16;
  const ctx = c.getContext('2d')!;
  const p = `#${primaryHex.toString(16).padStart(6, '0')}`;
  const s = `#${secondaryHex.toString(16).padStart(6, '0')}`;
  ctx.fillStyle = p;
  ctx.fillRect(0, 0, 16, 16);
  ctx.fillStyle = s;
  for (let y = 0; y < 16; y += 4) {
    for (let x = 0; x < 16; x += 4) {
      if ((x + y) % 8 === 0) {
        ctx.fillRect(x, y, 2, 2);
      }
    }
  }
  // Subtle highlight corner pixel for glossy Blockbench fruit read
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.fillRect(2, 2, 3, 2);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(0, 13, 16, 3);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  return tex;
}

const MAX_FRUIT_INSTANCES_PER_KIND = 96;

export class PrehistoricFruitNodeManager {
  private scene: THREE.Scene;
  private region: ExpeditionRegionId;
  private rootGroup: THREE.Group;
  private nodes = new Map<string, ActiveFruitNode & { yaw: number }>();
  private harvestedMemory = new Map<string, number>(); // cellKey -> day harvested
  private scannedFruitIds = new Set<FruitKindId>();
  private sharedPixelTex: THREE.CanvasTexture;
  private sharedFruitMat: THREE.MeshStandardMaterial;
  private instancedByKind = new Map<FruitKindId, THREE.InstancedMesh>();
  private templateGeoByKind = new Map<FruitKindId, THREE.BufferGeometry>();
  private readonly dummy = new THREE.Object3D();
  private lastStreamX = 999999;
  private lastStreamZ = 999999;

  constructor(scene: THREE.Scene, region: ExpeditionRegionId) {
    this.scene = scene;
    this.region = region;
    this.rootGroup = new THREE.Group();
    this.rootGroup.name = 'PrehistoricFruitNodes';
    this.scene.add(this.rootGroup);

    // Crisp monochrome pixel dither texture tinted by per-part vertexColors (1 shared material!)
    this.sharedPixelTex = createPixelFruitTexture(0xffffff, 0xe2e2e2);
    this.sharedFruitMat = new THREE.MeshStandardMaterial({
      map: this.sharedPixelTex,
      vertexColors: true,
      roughness: 0.62,
      metalness: 0.04,
    });
  }

  private getOrCreateKindTemplateGeo(kind: FruitKindId): THREE.BufferGeometry {
    const existing = this.templateGeoByKind.get(kind);
    if (existing) return existing;

    const spec = PREHISTORIC_FRUIT_CATALOG[kind];
    const parts: Array<{
      size: [number, number, number];
      pos: [number, number, number];
      rot?: [number, number, number];
      colorHex: number;
    }> = [];

    if (kind === 'coconut') {
      parts.push({ size: [1.15, 0.08, 0.32], pos: [0, 0.06, 0], colorHex: spec.leafHex });
      const offsets: [number, number, number][] = [
        [-0.22, 0.16, 0.08],
        [0.18, 0.15, -0.14],
        [0.04, 0.17, 0.2],
      ];
      for (let i = 0; i < offsets.length; i++) {
        parts.push({ size: [0.28, 0.26, 0.28], pos: offsets[i], rot: [0, i * 1.1, 0], colorHex: spec.primaryHex });
        parts.push({
          size: [0.14, 0.06, 0.14],
          pos: [offsets[i][0], offsets[i][1] + 0.14, offsets[i][2]],
          colorHex: spec.stemHex,
        });
      }
    } else if (kind === 'waterlily_tuber') {
      parts.push({ size: [0.68, 0.05, 0.62], pos: [-0.12, 0.04, 0.05], rot: [0, 0.4, 0], colorHex: spec.leafHex });
      parts.push({ size: [0.52, 0.05, 0.48], pos: [0.26, 0.05, -0.18], colorHex: spec.leafHex });
      parts.push({ size: [0.22, 0.14, 0.22], pos: [-0.1, 0.12, 0.04], colorHex: 0xfaf0d7 });
      for (let i = 0; i < 3; i++) {
        parts.push({
          size: [0.22, 0.14, 0.16],
          pos: [-0.18 + i * 0.22, 0.09, 0.28 - (i % 2) * 0.14],
          rot: [0, i * 0.7, 0],
          colorHex: spec.primaryHex,
        });
      }
    } else if (kind === 'araucaria_cone' || kind === 'ginkgo_seed') {
      parts.push({ size: [0.82, 0.09, 0.16], pos: [0, 0.05, 0], colorHex: spec.stemHex });
      parts.push({ size: [0.74, 0.12, 0.54], pos: [0, 0.12, 0], rot: [0, 0.5, 0], colorHex: spec.leafHex });
      const count = kind === 'araucaria_cone' ? 2 : 5;
      const sz = kind === 'araucaria_cone' ? 0.26 : 0.13;
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2;
        const rad = kind === 'araucaria_cone' ? 0.2 : 0.24;
        parts.push({
          size: [sz, sz * 1.15, sz],
          pos: [Math.cos(ang) * rad, sz * 0.65 + 0.08, Math.sin(ang) * rad],
          rot: [0.25, ang, 0.15],
          colorHex: spec.primaryHex,
        });
      }
    } else if (kind === 'fern_fiddlehead') {
      parts.push({ size: [0.46, 0.14, 0.46], pos: [0, 0.07, 0], colorHex: spec.stemHex });
      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2;
        parts.push({
          size: [0.08, 0.42, 0.08],
          pos: [Math.cos(ang) * 0.16, 0.26, Math.sin(ang) * 0.16],
          rot: [Math.sin(ang) * 0.22, 0, -Math.cos(ang) * 0.22],
          colorHex: spec.leafHex,
        });
        parts.push({
          size: [0.14, 0.14, 0.14],
          pos: [Math.cos(ang) * 0.21, 0.48, Math.sin(ang) * 0.21],
          colorHex: spec.primaryHex,
        });
      }
    } else {
      const isTallFruit = kind === 'papaya' || kind === 'cacao_pod' || kind === 'date_palm_cluster' || kind === 'wild_fig';
      const stemH = isTallFruit ? 1.15 : kind === 'arctic_bearberry' || kind === 'cycad_seed' ? 0.28 : 0.68;
      parts.push({ size: [0.14, stemH, 0.14], pos: [0, stemH * 0.5, 0], colorHex: spec.stemHex });

      const crownW = kind === 'arctic_bearberry' ? 0.92 : isTallFruit ? 1.05 : 0.84;
      const crownH = kind === 'arctic_bearberry' ? 0.22 : 0.46;
      parts.push({ size: [crownW, crownH, crownW * 0.92], pos: [0, stemH + crownH * 0.35, 0], colorHex: spec.leafHex });
      parts.push({
        size: [crownW * 0.72, crownH * 0.72, crownW * 0.72],
        pos: [0.08, stemH + crownH * 0.85, -0.06],
        rot: [0, 0.5, 0],
        colorHex: spec.leafHex,
      });

      const fruitSz = isTallFruit ? 0.18 : 0.12;
      const fruitH = kind === 'papaya' || kind === 'cacao_pod' ? 0.26 : fruitSz;
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const rad = crownW * 0.42;
        const fy = stemH + crownH * (0.25 + (i % 3) * 0.28);
        parts.push({
          size: [fruitSz, fruitH, fruitSz],
          pos: [Math.cos(ang) * rad, fy, Math.sin(ang) * rad],
          rot: [0, ang, 0],
          colorHex: i % 2 === 0 ? spec.primaryHex : spec.secondaryHex,
        });
      }
    }

    const geo = buildMergedVertexColoredBoxes(parts);
    this.templateGeoByKind.set(kind, geo);
    return geo;
  }

  private getOrCreateInstancedMesh(kind: FruitKindId): THREE.InstancedMesh {
    const existing = this.instancedByKind.get(kind);
    if (existing) return existing;
    const geo = this.getOrCreateKindTemplateGeo(kind);
    const mesh = new THREE.InstancedMesh(geo, this.sharedFruitMat, MAX_FRUIT_INSTANCES_PER_KIND);
    mesh.name = `FruitNodes_${kind}_Instanced`;
    mesh.count = 0;
    mesh.visible = false;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    this.rootGroup.add(mesh);
    this.instancedByKind.set(kind, mesh);
    return mesh;
  }

  private rebuildInstancedBuffers(): void {
    const countsByKind = new Map<FruitKindId, number>();
    for (const [kind, mesh] of this.instancedByKind.entries()) {
      countsByKind.set(kind, 0);
      mesh.count = 0;
      mesh.visible = false;
    }

    for (const node of this.nodes.values()) {
      if (!node.mesh.visible || node.harvestedAtDay !== null) continue;
      const inst = this.getOrCreateInstancedMesh(node.kind);
      const count = countsByKind.get(node.kind) ?? 0;
      if (count >= MAX_FRUIT_INSTANCES_PER_KIND) continue;
      this.dummy.position.set(node.x, node.y, node.z);
      this.dummy.rotation.set(0, node.yaw, 0);
      this.dummy.scale.set(1, 1, 1);
      this.dummy.updateMatrix();
      inst.setMatrixAt(count, this.dummy.matrix);
      countsByKind.set(node.kind, count + 1);
    }

    for (const [kind, count] of countsByKind.entries()) {
      const inst = this.instancedByKind.get(kind);
      if (!inst) continue;
      inst.count = count;
      inst.visible = count > 0;
      if (count > 0) {
        inst.instanceMatrix.needsUpdate = true;
      }
    }
  }

  private pickFruitPoolForLocation(wx: number, wz: number): FruitKindId[] {
    if (this.region === 'cutler_permian' || this.region === 'rio_do_rasto_brazil' || this.region === 'chinle_painted_desert') {
      // Permian & Triassic: strictly pre-angiosperm (NO true berries/flowers!)
      return ['ginkgo_seed', 'cycad_seed', 'fern_fiddlehead'];
    }
    if (
      this.region === 'morrison_split_mountain' ||
      this.region === 'shaximiao_sichuan' ||
      this.region === 'solnhofen_lagoons'
    ) {
      // Jurassic: Podocarp arils, Araucaria bunya-cones, Ginkgo, Cycad (NO flowers/apples!)
      return ['podocarp_aril', 'araucaria_cone', 'ginkgo_seed', 'cycad_seed'];
    }
    if (this.region === 'eromanga_winton') {
      const st = classifyEromangaState(wx, wz);
      if (st === 'wa') {
        // WA Broome (130 Ma): strictly gymnosperms & Ephedra cones (NO true angiosperm berries yet!)
        return ['araucaria_cone', 'podocarp_aril', 'ephedra_cone'];
      }
      if (st === 'png') {
        // PNG islets: sparse northern Gondwanan conifers & ferns only
        return ['araucaria_cone', 'podocarp_aril', 'fern_fiddlehead'];
      }
      // QLD Winton / NSW / VIC / TAS / NT / SA: Lovellea wintonensis true berries + gymnosperm cones + water-lily tubers
      return ['lovellea_berry', 'podocarp_aril', 'araucaria_cone', 'waterlily_tuber', 'fern_fiddlehead'];
    }
    if (
      this.region === 'flat_rocks_victoria' ||
      this.region === 'zealandia' ||
      this.region === 'antarctica_james_ross' ||
      this.region === 'tasman_rift_92ma'
    ) {
      return ['lovellea_berry', 'podocarp_aril', 'araucaria_cone', 'waterlily_tuber', 'fern_fiddlehead'];
    }
    if (this.region === 'patagonia_neuquen') {
      return ['araucaria_cone', 'podocarp_aril', 'date_palm_cluster', 'fern_fiddlehead'];
    }
    if (this.region === 'wa_gingin_miria') {
      return ['podocarp_aril', 'araucaria_cone', 'fern_fiddlehead'];
    }
    if (
      this.region === 'lost_basin' ||
      this.region === 'clearwater_coast' ||
      this.region === 'golmayo_basin' ||
      this.region === 'north_panthalassa_beringia'
    ) {
      return ['magnolia_drupe', 'cretaceous_rosehip', 'podocarp_aril', 'fern_fiddlehead'];
    }
    if (this.region === 'kem_kem' || this.region === 'aguja_bayou' || this.region === 'tremp_basin') {
      return ['date_palm_cluster', 'magnolia_drupe', 'waterlily_tuber', 'cretaceous_rosehip'];
    }
    if (
      this.region === 'fayum_coast' ||
      this.region === 'pisco_coast' ||
      this.region === 'pebas_basin' ||
      this.region === 'siwalik_foothills' ||
      this.region === 'tesuque_savanna'
    ) {
      return ['wild_fig', 'date_palm_cluster', 'hackberry'];
    }
    if (this.region === 'pleistocene_ice_age') {
      return ['arctic_bearberry', 'cretaceous_rosehip'];
    }
    if (this.region === 'costa_rica_sanctuary') {
      return ['coconut', 'papaya', 'guava', 'cacao_pod'];
    }
    if (this.region === 'solomon_islands' || this.region === 'ediacaran_nilpena') {
      return [];
    }
    return ['lovellea_berry', 'podocarp_aril', 'araucaria_cone'];
  }

  public resnapToTerrain(): void {
    if (this.region === 'solomon_islands' || this.region === 'ediacaran_nilpena') return;
    if (this.nodes.size === 0) return;
    for (const node of this.nodes.values()) {
      const groundY = RealTerrainDEM.getTerrainHeight(node.x, node.z);
      node.y = groundY;
      node.mesh.position.y = groundY;
    }
    this.rebuildInstancedBuffers();
  }

  public update(playerX: number, playerZ: number): void {
    if (this.region === 'solomon_islands' || this.region === 'ediacaran_nilpena') return;
    const curDay = WorldCalendar.getTotalDays();

    // Check respawns for visible nodes
    let dirty = false;
    for (const node of this.nodes.values()) {
      if (node.harvestedAtDay !== null && curDay - node.harvestedAtDay >= RESPAWN_DAYS) {
        node.harvestedAtDay = null;
        this.harvestedMemory.delete(node.id);
        node.mesh.visible = true;
        dirty = true;
      }
    }

    // Stream fruit/cone nodes on a 24m world cell grid within 78m of explorer
    if (Math.hypot(playerX - this.lastStreamX, playerZ - this.lastStreamZ) < 12.0 && this.nodes.size > 0) {
      if (dirty) this.rebuildInstancedBuffers();
      return;
    }
    this.lastStreamX = playerX;
    this.lastStreamZ = playerZ;

    const CELL = 24;
    const RADIUS_CELLS = 3;
    const centerCX = Math.floor(playerX / CELL);
    const centerCZ = Math.floor(playerZ / CELL);
    const desiredKeys = new Set<string>();

    for (let dz = -RADIUS_CELLS; dz <= RADIUS_CELLS; dz++) {
      for (let dx = -RADIUS_CELLS; dx <= RADIUS_CELLS; dx++) {
        const cx = centerCX + dx;
        const cz = centerCZ + dz;
        const hExist = hash2D(cx, cz, 411);
        if (hExist > 0.56) continue;
        const key = `${cx}_${cz}`;
        desiredKeys.add(key);
        if (this.nodes.has(key)) continue;

        const jitterX = (hash2D(cx, cz, 719) - 0.5) * (CELL * 0.72);
        const jitterZ = (hash2D(cx, cz, 947) - 0.5) * (CELL * 0.72);
        const wx = (cx + 0.5) * CELL + jitterX;
        const wz = (cz + 0.5) * CELL + jitterZ;

        const waterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(wx, wz);
        const groundY = RealTerrainDEM.getTerrainHeight(wx, wz);
        if (groundY < waterY + 0.38) continue;

        const pool = this.pickFruitPoolForLocation(wx, wz);
        if (pool.length === 0) continue;
        const pickIdx = Math.floor(hash2D(cx, cz, 1237) * pool.length) % pool.length;
        const kind = pool[pickIdx];
        const yaw = hash2D(cx, cz, 1597) * Math.PI * 2;
        const prevHarvestDay = this.harvestedMemory.get(key) ?? null;
        const stillHarvested = prevHarvestDay !== null && curDay - prevHarvestDay < RESPAWN_DAYS;

        const dummyGroup = new THREE.Group();
        dummyGroup.position.set(wx, groundY, wz);
        dummyGroup.visible = !stillHarvested;

        this.nodes.set(key, {
          id: key,
          kind,
          x: wx,
          y: groundY,
          z: wz,
          yaw,
          harvestedAtDay: stillHarvested ? prevHarvestDay : null,
          mesh: dummyGroup,
        });
        dirty = true;
      }
    }

    // Prune far nodes outside streaming radius
    for (const key of Array.from(this.nodes.keys())) {
      if (!desiredKeys.has(key)) {
        this.nodes.delete(key);
        dirty = true;
      }
    }

    if (dirty) {
      this.rebuildInstancedBuffers();
    }
  }

  public findNearestHarvestable(
    playerPos: { x: number; z: number },
    maxDist = 3.8
  ): { node: ActiveFruitNode; spec: PrehistoricFruitSpec; dist: number } | null {
    let best: { node: ActiveFruitNode; spec: PrehistoricFruitSpec; dist: number } | null = null;
    for (const node of this.nodes.values()) {
      if (node.harvestedAtDay !== null || !node.mesh.visible) continue;
      const d = Math.hypot(node.x - playerPos.x, node.z - playerPos.z);
      if (d <= maxDist && (!best || d < best.dist)) {
        best = { node, spec: PREHISTORIC_FRUIT_CATALOG[node.kind], dist: d };
      }
    }
    return best;
  }

  public harvestNode(node: ActiveFruitNode): PrehistoricFruitSpec {
    const curDay = WorldCalendar.getTotalDays();
    node.harvestedAtDay = curDay;
    node.mesh.visible = false;
    this.harvestedMemory.set(node.id, curDay);
    this.scannedFruitIds.add(node.kind);
    this.rebuildInstancedBuffers();
    return PREHISTORIC_FRUIT_CATALOG[node.kind];
  }

  public getScannedFruitIds(): FruitKindId[] {
    return Array.from(this.scannedFruitIds);
  }

  public dispose(): void {
    this.scene.remove(this.rootGroup);
    for (const inst of this.instancedByKind.values()) {
      inst.dispose();
    }
    for (const geo of this.templateGeoByKind.values()) {
      geo.dispose();
    }
    this.sharedPixelTex.dispose();
    this.sharedFruitMat.dispose();
    this.nodes.clear();
    this.instancedByKind.clear();
    this.templateGeoByKind.clear();
  }
}
