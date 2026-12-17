import { ExpeditionRegionId } from '../types/paleo';
import {
  classifyEromangaState,
  classifyUnifiedContinentRegion,
  WHITSUNDAY_CALDERAS,
} from './EromangaBiome';

export type SurvivalWeatherKind = 'clear' | 'rain' | 'storm' | 'snow' | 'fog' | 'monsoon_rain' | 'ash_storm';

export type BuildMaterialTier = 'timber' | 'stone_basalt' | 'lab_steel';

export type TrophySpecimenId = 'opal' | 'glendonite' | 'chimbuites' | 'quartz';

export type SurvivalFoodId =
  | 'rawFish'
  | 'fishMetaceratodus'
  | 'fishBelonostomus'
  | 'fishFlindersichthys'
  | 'fishKoonwarria'
  | 'marineFillet'
  | 'rawClams'
  | 'rawMeat'
  | 'primeMeat'
  | 'cookedFish'
  | 'cookedMarineFillet'
  | 'skeweredFish'
  | 'billabongFishChowder'
  | 'smokedFlindersichthys'
  | 'ginkgoPolarFishRoast'
  | 'cookedClams'
  | 'cookedMeat'
  | 'cookedPrimeMeat'
  | 'bunyaNuts'
  | 'fernShoots'
  | 'ginkgoSeeds'
  | 'ginkgoNuts'
  | 'cycadSeeds'
  | 'cycadHeart'
  | 'podocarpArils'
  | 'lovelleaBerries'
  | 'waterLilyTubers'
  | 'lotusRoot'
  | 'polarBerries'
  | 'wildFigsDates'
  | 'coconuts'
  | 'tropicalFruits'
  | 'roastedKernelMix'
  | 'roastedGinkgoNuts'
  | 'gondwanaHarvestStew'
  | 'spicedPodocarpTonic'
  | 'glazedFishPlatter'
  | 'polarBerryTea'
  | 'tropicalRefresher'
  | 'algalRation';

export type CampfireRecipeId =
  | 'fish'
  | 'marine_fillet'
  | 'skewered_fish'
  | 'billabong_fish_chowder'
  | 'smoked_flindersichthys'
  | 'ginkgo_polar_fish_roast'
  | 'clams'
  | 'meat'
  | 'prime_meat'
  | 'roast_nuts_tubers'
  | 'roasted_ginkgo_nuts'
  | 'gondwana_harvest_stew'
  | 'spiced_podocarp_tonic'
  | 'fish_fruit_glaze'
  | 'polar_berry_tea'
  | 'tropical_refresher'
  | 'algal_ration';

export type StorageItemId =
  | 'timber'
  | 'flint_stone'
  | 'scrap_metal'
  | 'plant_fiber'
  | 'amber_resin'
  | 'tranqDarts'
  | 'heavyTranqDarts'
  | 'woodArrows'
  | 'cookedFish'
  | 'cookedClams'
  | 'cookedMeat'
  | 'bunyaNuts'
  | 'trophyOpals'
  | 'trophyGlendonites'
  | 'trophyChimbuites'
  | 'trophyQuartz';

export interface StorageItemMeta {
  id: StorageItemId;
  label: string;
  category: 'resource' | 'ammo' | 'food' | 'trophy';
}

export const STORAGE_ITEM_CATALOG: StorageItemMeta[] = [
  { id: 'timber', label: 'Timber', category: 'resource' },
  { id: 'flint_stone', label: 'Stone / Flint', category: 'resource' },
  { id: 'scrap_metal', label: 'Scrap Steel', category: 'resource' },
  { id: 'plant_fiber', label: 'Plant Fiber', category: 'resource' },
  { id: 'amber_resin', label: 'Amber Resin', category: 'resource' },
  { id: 'tranqDarts', label: 'Tranq Darts', category: 'ammo' },
  { id: 'heavyTranqDarts', label: 'Heavy Darts', category: 'ammo' },
  { id: 'woodArrows', label: 'Wood Arrows', category: 'ammo' },
  { id: 'cookedFish', label: 'Grilled Shelf Fish', category: 'food' },
  { id: 'cookedClams', label: 'Roasted Clams', category: 'food' },
  { id: 'cookedMeat', label: 'Seared Steak', category: 'food' },
  { id: 'bunyaNuts', label: 'Araucaria Bunya-Nuts', category: 'food' },
  { id: 'trophyOpals', label: 'Coober Pedy Opal', category: 'trophy' },
  { id: 'trophyGlendonites', label: 'Glendonite Cluster', category: 'trophy' },
  { id: 'trophyChimbuites', label: 'Chimbuites Ammonite', category: 'trophy' },
  { id: 'trophyQuartz', label: 'Petrified Quartz', category: 'trophy' },
];

export type FieldStorageItemCategory = 'resource' | 'ammo' | 'food' | 'trophy';

export interface FieldStorageItemMeta {
  id: string;
  label: string;
  category: FieldStorageItemCategory;
}

export const FIELD_STORAGE_ITEM_CATALOG: FieldStorageItemMeta[] = [
  { id: 'timber', label: 'Wood / Timber', category: 'resource' },
  { id: 'stick', label: 'Sticks & Branches', category: 'resource' },
  { id: 'flint_stone', label: 'Stone / Flint', category: 'resource' },
  { id: 'scrap_metal', label: 'Ore / Scrap Alloy', category: 'resource' },
  { id: 'plant_fiber', label: 'Plant Fiber', category: 'resource' },
  { id: 'amber_resin', label: 'Amber Resin', category: 'resource' },
  { id: 'fossil_bone', label: 'Opal / Fossil Bone', category: 'resource' },
  { id: 'hide', label: 'Hide / Leather', category: 'resource' },
  { id: 'sharp_claws_fangs', label: 'Sharp Claws / Fangs', category: 'resource' },
  { id: 'armor_plate_shards', label: 'Armor / Horn Shards', category: 'resource' },
  { id: 'blubber_oil', label: 'Blubber Oil', category: 'resource' },
  { id: 'thick_fur_pelt', label: 'Thick Fur Pelt', category: 'resource' },
  { id: 'ivory_tusk_shards', label: 'Ivory Tusk Shards', category: 'resource' },
  { id: 'chitin_shell', label: 'Chitin Shell', category: 'resource' },
  { id: 'venom_gland', label: 'Venom Gland', category: 'resource' },
  { id: 'lovellea_seeds', label: 'Lovellea Berry Seeds', category: 'resource' },
  { id: 'fern_spores', label: 'Fern Spores', category: 'resource' },
  { id: 'horsetail_shoots', label: 'Horsetail Shoots', category: 'resource' },
  { id: 'ginkgo_seeds', label: 'Ginkgo Seeds', category: 'resource' },
  { id: 'cycad_bulb', label: 'Cycad Bulb', category: 'resource' },
  { id: 'lotus_tuber', label: 'Aquatic Lotus Tuber', category: 'resource' },
  { id: 'podocarp_cutting', label: 'Podocarp Cutting', category: 'resource' },
  { id: 'paleo_fertilizer', label: 'Paleo Fertilizer', category: 'resource' },
  { id: 'cut_stone_bricks', label: 'Cut Stone Bricks', category: 'resource' },
  { id: 'iron_braced_timber', label: 'Iron-Braced Timber', category: 'resource' },
  { id: 'sandstone_slate', label: 'Sandstone Slate', category: 'resource' },
  { id: 'titanium_bauxite_ore', label: 'Titanium-Bauxite Ore', category: 'resource' },
  { id: 'amber_quartz_crystal', label: 'Amber-Quartz Crystal', category: 'resource' },
  { id: 'magma_sun_crystal', label: 'Magma-Sun Crystal', category: 'resource' },
  { id: 'deep_tunnel_prism', label: 'Deep-Tunnel Prism', category: 'resource' },
  { id: 'coal_ore', label: 'Coal Ore', category: 'resource' },
  { id: 'metal_rebar_frame', label: 'Metal Rebar Frame', category: 'resource' },
  { id: 'sulfur_ore', label: 'Sulfur Ore', category: 'resource' },
  { id: 'obsidian_shard', label: 'Obsidian Shard', category: 'resource' },
  { id: 'saltpeter_ore', label: 'Saltpeter Ore', category: 'resource' },
  { id: 'redwood_heartwood', label: 'Redwood Heartwood', category: 'resource' },
  { id: 'larch_polar_timber', label: 'Polar Larch Timber', category: 'resource' },
  { id: 'cedar_shingle_bark', label: 'Cedar Shingle Bark', category: 'resource' },
  { id: 'ginkgo_nut_oil', label: 'Ginkgo Nut Oil', category: 'resource' },
  { id: 'czekanowskia_thatch', label: 'Czekanowskia Thatch', category: 'resource' },
  { id: 'tranqDarts', label: 'Tranq Darts', category: 'ammo' },
  { id: 'heavyTranqDarts', label: 'Heavy / Venom Darts', category: 'ammo' },
  { id: 'magnumAmmo', label: 'Crystal Magnum Rounds', category: 'ammo' },
  { id: 'woodArrows', label: 'Wood Arrows', category: 'ammo' },
  { id: 'stoneArrows', label: 'Flint Arrows', category: 'ammo' },
  { id: 'oreArrows', label: 'Ore-Tipped Arrows', category: 'ammo' },
  { id: 'fletchedStoneArrows', label: 'Fletched Arrows', category: 'ammo' },
  { id: 'feathers', label: 'Feathers', category: 'ammo' },
  { id: 'woodSpears', label: 'Wood Spears', category: 'ammo' },
  { id: 'stoneSpears', label: 'Flint Spears', category: 'ammo' },
  { id: 'trophyOpals', label: 'Coober Pedy Opal', category: 'trophy' },
  { id: 'trophyGlendonites', label: 'Glendonite Cluster', category: 'trophy' },
  { id: 'trophyChimbuites', label: 'Chimbuites Ammonite', category: 'trophy' },
  { id: 'trophyQuartz', label: 'Petrified Quartz', category: 'trophy' },
  { id: 'cookedPrimeMeat', label: 'Seared Prime Cut', category: 'food' },
  { id: 'cookedMarineFillet', label: 'Charred Marine Fillet', category: 'food' },
  { id: 'gondwanaHarvestStew', label: 'Gondwana Harvest Stew', category: 'food' },
  { id: 'spicedPodocarpTonic', label: 'Spiced Podocarp Tonic', category: 'food' },
  { id: 'roastedGinkgoNuts', label: 'Roasted Ginkgo Nuts', category: 'food' },
  { id: 'glazedFishPlatter', label: 'Fish & Fruit Glaze', category: 'food' },
  { id: 'cookedMeat', label: 'Seared Steak', category: 'food' },
  { id: 'billabongFishChowder', label: 'Winton Billabong Fish Chowder', category: 'food' },
  { id: 'smokedFlindersichthys', label: 'Smoked Flindersichthys Fillet', category: 'food' },
  { id: 'ginkgoPolarFishRoast', label: 'Ginkgo-Glazed Polar Fish Roast', category: 'food' },
  { id: 'skeweredFish', label: 'Flame-Skewered Prehistoric Fish', category: 'food' },
  { id: 'cookedFish', label: 'Grilled Shelf Fish', category: 'food' },
  { id: 'cookedClams', label: 'Roasted Clams', category: 'food' },
  { id: 'roastedKernelMix', label: 'Roasted Bunya-Nuts', category: 'food' },
  { id: 'algalRation', label: 'Algal Ration Stew', category: 'food' },
  { id: 'polarBerryTea', label: 'Polar Berry Tea', category: 'food' },
  { id: 'tropicalRefresher', label: 'Tropical Refresher', category: 'food' },
  { id: 'ginkgoNuts', label: 'Ginkgo Nuts', category: 'food' },
  { id: 'cycadHeart', label: 'Cycad Heart', category: 'food' },
  { id: 'lotusRoot', label: 'Lotus Root', category: 'food' },
  { id: 'lovelleaBerries', label: 'Lovellea Berries', category: 'food' },
  { id: 'podocarpArils', label: 'Podocarp Arils', category: 'food' },
  { id: 'bunyaNuts', label: 'Araucaria Bunya-Nuts', category: 'food' },
  { id: 'fernShoots', label: 'Fern Shoots', category: 'food' },
  { id: 'ginkgoSeeds', label: 'Ginkgo Seed Husks', category: 'food' },
  { id: 'cycadSeeds', label: 'Cycad Seeds', category: 'food' },
  { id: 'waterLilyTubers', label: 'Water-Lily Tubers', category: 'food' },
  { id: 'polarBerries', label: 'Polar Berries', category: 'food' },
  { id: 'wildFigsDates', label: 'Wild Figs & Dates', category: 'food' },
  { id: 'coconuts', label: 'Coconuts', category: 'food' },
  { id: 'tropicalFruits', label: 'Tropical Fruits', category: 'food' },
  { id: 'fishMetaceratodus', label: 'Metaceratodus Lungfish (Raw)', category: 'food' },
  { id: 'fishBelonostomus', label: 'Belonostomus Needle-Gar (Raw)', category: 'food' },
  { id: 'fishFlindersichthys', label: 'Flindersichthys Predator (Raw)', category: 'food' },
  { id: 'fishKoonwarria', label: 'Koonwarria Polar Fish (Raw)', category: 'food' },
  { id: 'rawFish', label: 'Raw Shelf Fish', category: 'food' },
  { id: 'marineFillet', label: 'Raw Marine Fillet', category: 'food' },
  { id: 'rawClams', label: 'Raw Clams', category: 'food' },
  { id: 'rawMeat', label: 'Raw Meat', category: 'food' },
  { id: 'primeMeat', label: 'Raw Prime Meat', category: 'food' },
  { id: 'amber_herb_poultice', label: 'Amber-Herb Poultice', category: 'food' },
  { id: 'scorpion_antivenom', label: 'Scorpion Antivenom Serum', category: 'food' },
  { id: 'spiced_hearth_broth', label: 'Spiced Hearth Broth', category: 'food' },
  { id: 'ginkgo_focus_tonic', label: 'Ginkgo Focus Tonic', category: 'food' },
];

export type RemedyId =
  | 'amber_herb_poultice'
  | 'scorpion_antivenom'
  | 'spiced_hearth_broth'
  | 'ginkgo_focus_tonic';

export interface ApothecaryRecipeDef {
  id: RemedyId;
  name: string;
  shortLabel: string;
  effectSummary: string;
  description: string;
  ingredients: Array<{ poolKey: string; label: string; amount: number }>;
}

export const APOTHECARY_RECIPES: ApothecaryRecipeDef[] = [
  {
    id: 'amber_herb_poultice',
    name: 'Amber-Herb Poultice',
    shortLabel: 'Poultice',
    effectSummary: 'Cures Bleeding · +36 HP over 6s',
    description:
      'Crushed Mesozoic fern shoots & prehistoric flowers bound in antiseptic amber resin to seal lacerations fast.',
    ingredients: [
      { poolKey: 'herbs_or_flora', label: 'Herbs / Flowers', amount: 2 },
      { poolKey: 'amber_resin', label: 'Amber Resin / Quartz', amount: 1 },
    ],
  },
  {
    id: 'scorpion_antivenom',
    name: 'Scorpion Antivenom Serum',
    shortLabel: 'Antivenom',
    effectSummary: 'Cures Venom · 90s Poison Resist',
    description:
      'Filtered venom-gland antitoxin steeped with ginkgo & herbs. Instantly purges arthropod venom and shields against further stings.',
    ingredients: [
      { poolKey: 'venom_gland', label: 'Venom Gland / Chitin', amount: 1 },
      { poolKey: 'herbs_or_flora', label: 'Herbs / Ginkgo', amount: 1 },
      { poolKey: 'water', label: 'Clean Water', amount: 1 },
    ],
  },
  {
    id: 'spiced_hearth_broth',
    name: 'Spiced Hearth Broth',
    shortLabel: 'Hearth Broth',
    effectSummary: '+35% H₂O · 120s Cold & Stamina',
    description:
      'Rich seared meat & spiced cycad-herb broth that restores hydration, warms chilled explorers, and accelerates stamina recovery.',
    ingredients: [
      { poolKey: 'cooked_meat', label: 'Cooked Meat', amount: 1 },
      { poolKey: 'herbs_or_flora', label: 'Herbs / Cycad', amount: 1 },
      { poolKey: 'water', label: 'Clean Water', amount: 1 },
    ],
  },
  {
    id: 'ginkgo_focus_tonic',
    name: 'Ginkgo Focus Tonic',
    shortLabel: 'Focus Tonic',
    effectSummary: '60s +18% Sprint & Faster Reload',
    description:
      'Concentrated ginkgo nut & prehistoric berry extract sharpening field reflexes, sprint pace, and bow/firearm handling.',
    ingredients: [
      { poolKey: 'ginkgo_seeds', label: 'Ginkgo Nuts / Seeds', amount: 1 },
      { poolKey: 'herbs_or_flora', label: 'Prehistoric Berries / Flowers', amount: 1 },
      { poolKey: 'water', label: 'Clean Water', amount: 1 },
    ],
  },
];

export const PREHISTORIC_RAW_FISH_FOOD_IDS: SurvivalFoodId[] = [
  'fishMetaceratodus',
  'fishBelonostomus',
  'fishFlindersichthys',
  'fishKoonwarria',
  'rawFish',
];

export type ThermalStatusLabel =
  | 'FREEZING'
  | 'CHILLED'
  | 'COOL'
  | 'COMFORTABLE'
  | 'WARM'
  | 'VOLCANIC HEAT';

export interface SurvivalSnapshot {
  bodyWarmth: number; // 0..100 (50 = optimal neutral)
  ambientTempC: number;
  thermalLabel: ThermalStatusLabel;
  hydration: number; // 0..100
  hunger: number; // 0..100
  isSheltered: boolean;
  shelterTier: BuildMaterialTier | null;
  nearWarmthSource: boolean;
  volcanicHeatHaze: number; // 0..1
  inColdWater: boolean;
  // Gear
  hasResinTorch: boolean;
  torchLit: boolean;
  hasCanteen: boolean;
  canteenSips: number; // 0..3
  hasPolarParka: boolean;
  parkaEquipped: boolean;
  hasSkiffCrafted: boolean;
  hasFishingRod: boolean;
  // Active Food/Tea Buffs (seconds remaining)
  warmthTeaBuffSec: number;
  coolRefresherBuffSec: number;
  staminaStewBuffSec: number;
  // Tactical Combat Debuffs & Bio-Dome Apothecary Buffs (seconds remaining)
  bleedSec: number;
  venomSec: number;
  poulticeHealSec: number;
  poisonResistSec: number;
  hearthBrothSec: number;
  ginkgoFocusSec: number;
  remedies: Record<RemedyId, number>;
  // Foods & Trophies
  foods: Record<SurvivalFoodId, number>;
  trophies: Record<TrophySpecimenId, number>;
  // Persistent containers
  storageChest: Record<StorageItemId, number>;
  vehicleTrunk: Record<StorageItemId, number>;
}

export interface SurvivalUpdateContext {
  region: ExpeditionRegionId;
  playerX: number;
  playerZ: number;
  isSprinting: boolean;
  isSwimming: boolean;
  isUnderwater: boolean;
  isInVehicle: boolean;
  timeOfDayHours: number;
  weather: SurvivalWeatherKind;
  isSheltered: boolean;
  shelterTier: BuildMaterialTier | null;
  nearCampfire: boolean;
  inOasisWater?: boolean;
  inWaterCave?: boolean;
  inLavaCave?: boolean;
  lavaProximity?: number;
}

export interface SurvivalTickEffect {
  healthDelta: number;
  staminaPenaltyMult: number;
  staminaDrainPerSec: number;
  sprintSpeedMult: number;
  aimRecoveryMult: number;
  warningToast: string | null;
}

const SURVIVAL_STORAGE_KEY = 'strata_paleoclimate_survival_v1';

function createEmptyStorage(): Record<StorageItemId, number> {
  return {
    timber: 0,
    flint_stone: 0,
    scrap_metal: 0,
    plant_fiber: 0,
    amber_resin: 0,
    tranqDarts: 0,
    heavyTranqDarts: 0,
    woodArrows: 0,
    cookedFish: 0,
    cookedClams: 0,
    cookedMeat: 0,
    bunyaNuts: 0,
    trophyOpals: 0,
    trophyGlendonites: 0,
    trophyChimbuites: 0,
    trophyQuartz: 0,
  };
}

export interface PersistedSurvivalState {
  bodyWarmth: number;
  hydration: number;
  hunger: number;
  hasResinTorch: boolean;
  torchLit: boolean;
  hasCanteen: boolean;
  canteenSips: number;
  hasPolarParka: boolean;
  parkaEquipped: boolean;
  hasSkiffCrafted: boolean;
  hasFishingRod?: boolean;
  foods: Record<SurvivalFoodId, number>;
  remedies?: Record<RemedyId, number>;
  trophies: Record<TrophySpecimenId, number>;
  storageChest: Record<StorageItemId, number>;
  vehicleTrunk: Record<StorageItemId, number>;
}

function createInitialRemedies(): Record<RemedyId, number> {
  return {
    amber_herb_poultice: 1,
    scorpion_antivenom: 1,
    spiced_hearth_broth: 0,
    ginkgo_focus_tonic: 0,
  };
}

function sanitizeRemediesRecord(
  raw?: Partial<Record<RemedyId, unknown>> | null,
): Record<RemedyId, number> {
  const base: Record<RemedyId, number> = {
    amber_herb_poultice: 0,
    scorpion_antivenom: 0,
    spiced_hearth_broth: 0,
    ginkgo_focus_tonic: 0,
  };
  if (!raw) return createInitialRemedies();
  for (const k of Object.keys(base) as RemedyId[]) {
    const val = raw[k];
    if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
      base[k] = Math.floor(val);
    }
  }
  return base;
}

function createInitialFoods(): Record<SurvivalFoodId, number> {
  return {
    rawFish: 0,
    fishMetaceratodus: 0,
    fishBelonostomus: 0,
    fishFlindersichthys: 0,
    fishKoonwarria: 0,
    marineFillet: 0,
    rawClams: 0,
    rawMeat: 0,
    primeMeat: 0,
    cookedFish: 1,
    cookedMarineFillet: 0,
    skeweredFish: 0,
    billabongFishChowder: 0,
    smokedFlindersichthys: 0,
    ginkgoPolarFishRoast: 0,
    cookedClams: 0,
    cookedMeat: 0,
    cookedPrimeMeat: 0,
    bunyaNuts: 2,
    fernShoots: 1,
    ginkgoSeeds: 0,
    ginkgoNuts: 0,
    cycadSeeds: 0,
    cycadHeart: 0,
    podocarpArils: 1,
    lovelleaBerries: 1,
    waterLilyTubers: 0,
    lotusRoot: 0,
    polarBerries: 0,
    wildFigsDates: 0,
    coconuts: 0,
    tropicalFruits: 0,
    roastedKernelMix: 0,
    roastedGinkgoNuts: 0,
    gondwanaHarvestStew: 0,
    spicedPodocarpTonic: 0,
    glazedFishPlatter: 0,
    polarBerryTea: 0,
    tropicalRefresher: 0,
    algalRation: 1,
  };
}

function sanitizeFoodsRecord(raw?: Partial<Record<SurvivalFoodId, unknown>> | null): Record<SurvivalFoodId, number> {
  const base = createInitialFoods();
  if (!raw) return base;
  for (const k of Object.keys(base) as SurvivalFoodId[]) {
    const val = raw[k];
    if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
      base[k] = Math.floor(val);
    }
  }
  return base;
}

export class SurvivalSystem {
  private bodyWarmth = 52;
  private ambientTempC = 19;
  private thermalLabel: ThermalStatusLabel = 'COMFORTABLE';
  private hydration = 100;
  private hunger = 100;
  private isSheltered = false;
  private shelterTier: BuildMaterialTier | null = null;
  private nearWarmthSource = false;
  private volcanicHeatHaze = 0;
  private inColdWater = false;

  private hasResinTorch = false;
  private torchLit = false;
  private hasCanteen = false;
  private canteenSips = 0;
  private hasPolarParka = false;
  private parkaEquipped = false;
  private hasSkiffCrafted = false;
  private hasFishingRod = false;
  private warmthTeaBuffSec = 0;
  private coolRefresherBuffSec = 0;
  private staminaStewBuffSec = 0;

  // Combat Status Debuffs & Apothecary Remedy Buffs
  private bleedSec = 0;
  private venomSec = 0;
  private poulticeHealSec = 0;
  private poisonResistSec = 0;
  private hearthBrothSec = 0;
  private ginkgoFocusSec = 0;
  private remedies: Record<RemedyId, number> = createInitialRemedies();

  private foods: Record<SurvivalFoodId, number> = createInitialFoods();

  private trophies: Record<TrophySpecimenId, number> = {
    opal: 2,
    glendonite: 0,
    chimbuites: 0,
    quartz: 0,
  };

  private storageChest: Record<StorageItemId, number> = createEmptyStorage();
  private vehicleTrunk: Record<StorageItemId, number> = createEmptyStorage();

  private warningCooldown = 0;
  private saveTimer = 0;

  constructor() {
    this.loadFromStorage();
  }

  private loadFromStorage(): void {
    try {
      const raw = window.localStorage.getItem(SURVIVAL_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<PersistedSurvivalState>;
      if (typeof parsed.bodyWarmth === 'number') this.bodyWarmth = Math.max(8, Math.min(95, parsed.bodyWarmth));
      if (typeof parsed.hydration === 'number') this.hydration = Math.max(12, Math.min(100, parsed.hydration));
      if (typeof parsed.hunger === 'number') this.hunger = Math.max(12, Math.min(100, parsed.hunger));
      if (typeof parsed.hasResinTorch === 'boolean') this.hasResinTorch = parsed.hasResinTorch;
      if (typeof parsed.torchLit === 'boolean') this.torchLit = parsed.torchLit && this.hasResinTorch;
      if (typeof parsed.hasCanteen === 'boolean') this.hasCanteen = parsed.hasCanteen;
      if (typeof parsed.canteenSips === 'number') this.canteenSips = Math.max(0, Math.min(3, parsed.canteenSips));
      if (typeof parsed.hasPolarParka === 'boolean') this.hasPolarParka = parsed.hasPolarParka;
      if (typeof parsed.parkaEquipped === 'boolean') this.parkaEquipped = parsed.parkaEquipped && this.hasPolarParka;
      if (typeof parsed.hasSkiffCrafted === 'boolean') this.hasSkiffCrafted = parsed.hasSkiffCrafted;
      if (typeof parsed.hasFishingRod === 'boolean') this.hasFishingRod = parsed.hasFishingRod;
      if (parsed.foods) {
        this.foods = sanitizeFoodsRecord(parsed.foods);
      }
      if (parsed.remedies) {
        this.remedies = sanitizeRemediesRecord(parsed.remedies);
      }
      if (parsed.trophies) {
        this.trophies = { ...this.trophies, ...parsed.trophies };
      }
      if (parsed.storageChest) {
        this.storageChest = { ...createEmptyStorage(), ...parsed.storageChest };
      }
      if (parsed.vehicleTrunk) {
        this.vehicleTrunk = { ...createEmptyStorage(), ...parsed.vehicleTrunk };
      }
    } catch {
      // Ignore storage errors
    }
  }

  public exportPersistedState(): PersistedSurvivalState {
    return {
      bodyWarmth: Math.round(this.bodyWarmth * 10) / 10,
      hydration: Math.round(this.hydration * 10) / 10,
      hunger: Math.round(this.hunger * 10) / 10,
      hasResinTorch: this.hasResinTorch,
      torchLit: this.torchLit,
      hasCanteen: this.hasCanteen,
      canteenSips: this.canteenSips,
      hasPolarParka: this.hasPolarParka,
      parkaEquipped: this.parkaEquipped,
      hasSkiffCrafted: this.hasSkiffCrafted,
      hasFishingRod: this.hasFishingRod,
      foods: sanitizeFoodsRecord(this.foods),
      remedies: { ...this.remedies },
      trophies: { ...this.trophies },
      storageChest: { ...this.storageChest },
      vehicleTrunk: { ...this.vehicleTrunk },
    };
  }

  public restorePersistedState(parsed: Partial<PersistedSurvivalState>): void {
    if (typeof parsed.bodyWarmth === 'number') this.bodyWarmth = Math.max(8, Math.min(95, parsed.bodyWarmth));
    if (typeof parsed.hydration === 'number') this.hydration = Math.max(12, Math.min(100, parsed.hydration));
    if (typeof parsed.hunger === 'number') this.hunger = Math.max(12, Math.min(100, parsed.hunger));
    if (typeof parsed.hasResinTorch === 'boolean') this.hasResinTorch = parsed.hasResinTorch;
    if (typeof parsed.torchLit === 'boolean') this.torchLit = parsed.torchLit && this.hasResinTorch;
    if (typeof parsed.hasCanteen === 'boolean') this.hasCanteen = parsed.hasCanteen;
    if (typeof parsed.canteenSips === 'number') this.canteenSips = Math.max(0, Math.min(3, parsed.canteenSips));
    if (typeof parsed.hasPolarParka === 'boolean') this.hasPolarParka = parsed.hasPolarParka;
    if (typeof parsed.parkaEquipped === 'boolean') this.parkaEquipped = parsed.parkaEquipped && this.hasPolarParka;
    if (typeof parsed.hasSkiffCrafted === 'boolean') this.hasSkiffCrafted = parsed.hasSkiffCrafted;
    if (typeof parsed.hasFishingRod === 'boolean') this.hasFishingRod = parsed.hasFishingRod;
    if (parsed.foods) this.foods = sanitizeFoodsRecord(parsed.foods);
    if (parsed.remedies) this.remedies = sanitizeRemediesRecord(parsed.remedies);
    if (parsed.trophies) this.trophies = { ...this.trophies, ...parsed.trophies };
    if (parsed.storageChest) this.storageChest = { ...createEmptyStorage(), ...parsed.storageChest };
    if (parsed.vehicleTrunk) this.vehicleTrunk = { ...createEmptyStorage(), ...parsed.vehicleTrunk };
    this.bleedSec = 0;
    this.venomSec = 0;
    this.saveToStorage();
  }

  public saveToStorage(): void {
    try {
      const payload: PersistedSurvivalState = this.exportPersistedState();
      window.localStorage.setItem(SURVIVAL_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota errors
    }
  }

  public grantCraftedGear(
    gear: 'resin_torch' | 'freshwater_canteen' | 'polar_parka' | 'expedition_skiff' | 'fishing_rod'
  ): string {
    if (gear === 'fishing_rod') {
      this.hasFishingRod = true;
      this.saveToStorage();
      return 'Crafted Expedition Stick & Fiber Fishing Rod! Equip [7] Rod near rivers or billabongs to cast [LMB]/[E].';
    }
    if (gear === 'resin_torch') {
      this.hasResinTorch = true;
      this.torchLit = true;
      this.saveToStorage();
      return 'Crafted Resin Torch! Press [F] to toggle flame (warms you & deters nocturnal Unenlagiines).';
    }
    if (gear === 'freshwater_canteen') {
      this.hasCanteen = true;
      this.canteenSips = 3;
      this.saveToStorage();
      return 'Crafted Freshwater Canteen (3/3 clean sips)! Press [U] to drink; refill at rivers or Stills.';
    }
    if (gear === 'polar_parka') {
      this.hasPolarParka = true;
      this.parkaEquipped = true;
      this.saveToStorage();
      return 'Equipped Insulated Polar & Cold-Dive Parka! Halves VIC/TAS chill & doubles safe SA dive time.';
    }
    this.hasSkiffCrafted = true;
    this.saveToStorage();
    return 'Deployed Expedition Motor Skiff! Board with [E] & press [Space] to drop Dive Anchor.';
  }

  public toggleTorch(): { lit: boolean; message: string } {
    if (!this.hasResinTorch) {
      return { lit: false, message: 'Craft a Resin Torch in [C] Crafting (1 Timber + 1 Amber Resin) first.' };
    }
    this.torchLit = !this.torchLit;
    this.saveToStorage();
    return {
      lit: this.torchLit,
      message: this.torchLit
        ? 'Resin Torch lit — radiates warmth & deters nocturnal predators.'
        : 'Resin Torch extinguished.',
    };
  }

  public toggleParka(): boolean {
    if (!this.hasPolarParka) return false;
    this.parkaEquipped = !this.parkaEquipped;
    this.saveToStorage();
    return this.parkaEquipped;
  }

  public isTorchLit(): boolean {
    return this.hasResinTorch && this.torchLit;
  }

  public isParkaActive(): boolean {
    return this.hasPolarParka && this.parkaEquipped;
  }

  public update(dt: number, ctx: SurvivalUpdateContext): SurvivalTickEffect {
    const safeDt = Math.min(0.25, Math.max(0.001, dt));
    this.warningCooldown = Math.max(0, this.warningCooldown - safeDt);
    this.isSheltered = ctx.isSheltered;
    this.shelterTier = ctx.shelterTier;
    this.nearWarmthSource = ctx.nearCampfire || (this.hasResinTorch && this.torchLit);

    // 1. Evaluate regional paleoclimate ambient temperature (°C)
    const isNight = ctx.timeOfDayHours < 6.0 || ctx.timeOfDayHours > 19.5;
    const stormCool = ctx.weather === 'monsoon_rain' || ctx.weather === 'ash_storm' ? -3.5 : 0;
    const nightDelta = isNight ? -5.5 : 0;

    let baseTempC = 20;
    let isPolarZone = false;
    let isColdMarineSA = false;
    let isHotDryOrTropical = false;
    let volcanicFactor = 0;

    if (ctx.region === 'eromanga_winton') {
      const unifiedContinent = classifyUnifiedContinentRegion(ctx.playerX, ctx.playerZ);
      if (unifiedContinent === 'obsidian_caldera') {
        // Obsidian Caldera Island: strictly warm-to-tropical jungle/swamp/lagoon climate (NEVER freezing!)
        baseTempC = 30.5;
        isHotDryOrTropical = true;
      } else if (unifiedContinent === 'redstone_plateau') {
        // Redstone Plateau & Canyon Island: warm tropical beach, mudflats & Mesozoic jungle plateau
        baseTempC = 28.5;
        isHotDryOrTropical = true;
      } else if (unifiedContinent === 'patagonia') {
        baseTempC = 25.5;
        isHotDryOrTropical = true;
      } else if (unifiedContinent === 'antarctica') {
        baseTempC = 2.0;
        isPolarZone = true;
      } else if (unifiedContinent === 'mongolia_gobi') {
        baseTempC = 25.2;
        isHotDryOrTropical = true;
      } else if (unifiedContinent === 'east_asia_jehol') {
        baseTempC = 19.0;
      } else if (unifiedContinent === 'north_africa_tethys') {
        baseTempC = 30.5;
        isHotDryOrTropical = true;
      } else if (unifiedContinent === 'uk_chalk') {
        baseTempC = 20.5;
      } else if (unifiedContinent === 'north_america_laramidia') {
        const isOkBayou = ctx.playerX > 3650 && ctx.playerZ > -1550 && ctx.playerZ < 100;
        baseTempC = isOkBayou ? 29.0 : 24.5;
        if (isOkBayou) isHotDryOrTropical = true;
      } else {
        const state = classifyEromangaState(ctx.playerX, ctx.playerZ);
        if (state === 'vic' || state === 'tas') {
          baseTempC = state === 'tas' ? 1.0 : 3.5;
          isPolarZone = true;
        } else if (state === 'sa') {
          baseTempC = 11.5;
          isColdMarineSA = true;
        } else if (state === 'wa') {
          baseTempC = 31.5;
          isHotDryOrTropical = true;
        } else if (state === 'png') {
          baseTempC = 29.5;
          isHotDryOrTropical = true;
        } else if (state === 'nt') {
          baseTempC = 27.0;
          isHotDryOrTropical = true;
        } else if (state === 'nsw') {
          baseTempC = 17.5;
        } else {
          baseTempC = 21.0;
          // Check QLD Whitsunday Volcanic Caldera heat
          for (const caldera of WHITSUNDAY_CALDERAS) {
            const d = Math.hypot(ctx.playerX - caldera.x, ctx.playerZ - caldera.z);
            if (d < caldera.radius * 1.18) {
              const prox = Math.max(0, 1 - d / (caldera.radius * 1.18));
              volcanicFactor = Math.max(volcanicFactor, prox);
            }
          }
          if (volcanicFactor > 0.05) {
            baseTempC += volcanicFactor * 26.0;
          }
        }
      }
    } else if (
      ctx.region === 'flat_rocks_victoria' ||
      ctx.region === 'pleistocene_ice_age' ||
      ctx.region === 'antarctica_james_ross' ||
      ctx.region === 'north_panthalassa_beringia'
    ) {
      baseTempC = ctx.region === 'pleistocene_ice_age' ? 1.5 : 3.5;
      isPolarZone = true;
    } else if (ctx.region === 'kem_kem' || ctx.region === 'cutler_permian' || ctx.region === 'costa_rica_sanctuary') {
      baseTempC = 30.5;
      isHotDryOrTropical = true;
    } else if (ctx.region === 'zealandia' || ctx.region === 'tasman_rift_92ma') {
      baseTempC = ctx.region === 'tasman_rift_92ma' ? 16.5 : 14.0;
    } else if (ctx.region === 'patagonia_neuquen' || ctx.region === 'anacleto_patagonia') {
      baseTempC = 24.5;
    } else if (ctx.region === 'laramidia_cedar_mountain') {
      baseTempC = 25.5;
    } else if (ctx.region === 'folkestone_chalk_uk') {
      baseTempC = 20.5;
    } else if (ctx.region === 'two_medicine_landslide_butte') {
      baseTempC = 22.0;
    } else if (ctx.region === 'two_medicine_bynum') {
      baseTempC = 23.0;
    } else if (ctx.region === 'hell_creek_garfield') {
      baseTempC = 24.0;
    } else if (ctx.region === 'antlers_atoka_ok') {
      baseTempC = 29.0;
    } else if (ctx.region === 'paso_cordova_argentina') {
      baseTempC = 26.5;
    } else if (ctx.region === 'burkhant_dornogovi_mn') {
      baseTempC = 25.0;
    } else if (ctx.region === 'abdrant_nuru_gobi') {
      baseTempC = 25.5;
    } else if (ctx.region === 'wa_gingin_miria') {
      baseTempC = 21.5;
    } else if (ctx.region === 'solomon_islands') {
      baseTempC = 28.5;
      isHotDryOrTropical = true;
    } else if (ctx.region === 'suncarved_canyons') {
      const desertHeatBoost = Math.max(ctx.lavaProximity ?? 0, ctx.inLavaCave ? 0.65 : 0);
      if (desertHeatBoost > 0.05) {
        volcanicFactor = Math.max(volcanicFactor, desertHeatBoost);
      }
      baseTempC = (isNight ? 21.5 : 34.5) + desertHeatBoost * 24.0;
      isHotDryOrTropical = true;
    }

    const parkaActive = this.hasPolarParka && this.parkaEquipped;
    if (this.warmthTeaBuffSec > 0) this.warmthTeaBuffSec = Math.max(0, this.warmthTeaBuffSec - safeDt);
    if (this.coolRefresherBuffSec > 0) this.coolRefresherBuffSec = Math.max(0, this.coolRefresherBuffSec - safeDt);
    if (this.staminaStewBuffSec > 0) this.staminaStewBuffSec = Math.max(0, this.staminaStewBuffSec - safeDt);
    if (this.bleedSec > 0) this.bleedSec = Math.max(0, this.bleedSec - safeDt);
    if (this.venomSec > 0) this.venomSec = Math.max(0, this.venomSec - safeDt);
    if (this.poulticeHealSec > 0) this.poulticeHealSec = Math.max(0, this.poulticeHealSec - safeDt);
    if (this.poisonResistSec > 0) this.poisonResistSec = Math.max(0, this.poisonResistSec - safeDt);
    if (this.hearthBrothSec > 0) this.hearthBrothSec = Math.max(0, this.hearthBrothSec - safeDt);
    if (this.ginkgoFocusSec > 0) this.ginkgoFocusSec = Math.max(0, this.ginkgoFocusSec - safeDt);
    // Stone & Basalt or Lab Steel shelters resist volcanic caldera heat!
    const volcanicHeatBlocked =
      ctx.isSheltered && (ctx.shelterTier === 'stone_basalt' || ctx.shelterTier === 'lab_steel');
    this.volcanicHeatHaze = volcanicHeatBlocked
      ? volcanicFactor * 0.12
      : ctx.inWaterCave || ctx.inOasisWater
        ? 0
        : this.coolRefresherBuffSec > 0
          ? volcanicFactor * 0.35
          : volcanicFactor;

    const cabinOrShelter = ctx.isSheltered || ctx.isInVehicle;
    let effectiveTempC = baseTempC + nightDelta + stormCool;
    if (ctx.inWaterCave || ctx.inOasisWater) {
      effectiveTempC -= 9.5;
    }
    if (cabinOrShelter) {
      // Enclosed cabin blocks windchill & buffers extreme outdoor temps
      effectiveTempC = effectiveTempC * 0.35 + 18.5 * 0.65;
    }
    if (ctx.nearCampfire) {
      effectiveTempC += 16.0;
    } else if (this.hasResinTorch && this.torchLit) {
      effectiveTempC += 8.0;
    }
    if ((this.warmthTeaBuffSec > 0 || this.hearthBrothSec > 0) && effectiveTempC < 16) {
      effectiveTempC += this.hearthBrothSec > 0 ? 12.0 : 10.5;
    }
    if (this.coolRefresherBuffSec > 0 && effectiveTempC > 24) {
      effectiveTempC -= 9.5;
    }
    if (!ctx.isInVehicle && (ctx.isSwimming || ctx.isUnderwater)) {
      effectiveTempC -= isColdMarineSA || isPolarZone ? 9.5 : 3.0;
    }
    this.ambientTempC = Math.round(effectiveTempC * 10) / 10;
    this.inColdWater = !ctx.isInVehicle && (ctx.isSwimming || ctx.isUnderwater) && (isColdMarineSA || isPolarZone);

    // 2. Integrate Body Warmth (0..100, neutral = 50)
    let targetWarmth = 50;
    let warmthRate = 1.1;

    if (volcanicFactor > 0.12 && !volcanicHeatBlocked && !ctx.isInVehicle) {
      targetWarmth = 58 + volcanicFactor * 39;
      warmthRate = 2.6;
    } else if (ctx.nearCampfire) {
      targetWarmth = 56;
      warmthRate = 6.5;
    } else if (cabinOrShelter) {
      targetWarmth = 50;
      warmthRate = 3.8;
    } else if (this.inColdWater) {
      targetWarmth = 6;
      // SA Coober Pedy cold waters drain warmth 2x faster unless wearing Polar/Cold-Dive Parka
      warmthRate = (isColdMarineSA ? 3.8 : 2.6) * (parkaActive ? 0.48 : 1.0);
    } else if (effectiveTempC < 7.0) {
      targetWarmth = Math.max(8, 28 + (effectiveTempC - 6.0) * 3.0);
      warmthRate = (isPolarZone ? 1.85 : 1.25) * (parkaActive ? 0.5 : 1.0);
      if (this.hasResinTorch && this.torchLit) {
        targetWarmth = Math.max(targetWarmth, 42);
        warmthRate *= 0.55;
      }
    } else if (effectiveTempC > 30.0) {
      targetWarmth = 64 + Math.min(18, (effectiveTempC - 30.0) * 1.4);
      warmthRate = 0.8;
    }

    this.bodyWarmth += (targetWarmth - this.bodyWarmth) * Math.min(1, safeDt * warmthRate * 0.18);
    this.bodyWarmth = Math.max(0, Math.min(100, this.bodyWarmth));

    if (this.bodyWarmth < 15) this.thermalLabel = 'FREEZING';
    else if (this.bodyWarmth < 30) this.thermalLabel = 'CHILLED';
    else if (this.bodyWarmth < 42) this.thermalLabel = 'COOL';
    else if (this.bodyWarmth > 80) this.thermalLabel = 'VOLCANIC HEAT';
    else if (this.bodyWarmth > 66) this.thermalLabel = 'WARM';
    else this.thermalLabel = 'COMFORTABLE';

    // 3. Hydration drain (gentle baseline, faster when sprinting in WA Broome / PNG / volcanic heat)
    const sprintMult = ctx.isSprinting && !ctx.isInVehicle ? 2.15 : 1.0;
    const heatHydrationMult =
      volcanicFactor > 0.15 && !volcanicHeatBlocked && !ctx.isInVehicle
        ? 2.2
        : isHotDryOrTropical
          ? 1.55
          : 0.9;
    const shelterHydrationMult = cabinOrShelter ? 0.45 : 1.0;
    const isRaining = ctx.weather === 'monsoon_rain' || ctx.weather === 'rain' || ctx.weather === 'storm';
    if (isRaining && !cabinOrShelter) {
      // Monsoon rain gently refills explorer H2O while outdoors!
      this.hydration = Math.min(100, this.hydration + safeDt * 2.2);
    } else {
      this.hydration = Math.max(
        0,
        this.hydration - safeDt * 0.14 * sprintMult * heatHydrationMult * shelterHydrationMult
      );
    }

    // 4. Hunger drain (fair, gradual exploration pacing)
    const hungerRate = (ctx.isSprinting && !ctx.isInVehicle ? 0.095 : 0.052) * (this.bodyWarmth < 25 ? 1.25 : 1.0);
    this.hunger = Math.max(0, this.hunger - safeDt * hungerRate);

    // 5. Mild health/stamina effects + non-spammy warning toast
    let healthDelta = 0;
    let staminaPenaltyMult = 1.0;
    let warningToast: string | null = null;

    if (this.bodyWarmth < 12) {
      healthDelta -= 1.6 * safeDt;
      staminaPenaltyMult *= 0.72;
      if (this.warningCooldown <= 0) {
        warningToast = this.inColdWater
          ? 'Coober Pedy freezing water! Surface, craft a Polar Parka, or warm at a Campfire.'
          : 'Hypothermia risk! Light your Resin Torch [F], build a Campfire, or enter Shelter.';
        this.warningCooldown = 14;
      }
    } else if (this.bodyWarmth > 86 && !volcanicHeatBlocked) {
      healthDelta -= 1.2 * safeDt;
      staminaPenaltyMult *= 0.8;
      if (this.warningCooldown <= 0) {
        warningToast = 'Whitsunday volcanic heat! Step back or shelter inside Stone & Basalt walls.';
        this.warningCooldown = 14;
      }
    }

    if (this.hydration < 10) {
      healthDelta -= 0.7 * safeDt;
      staminaPenaltyMult *= 0.78;
      if (this.warningCooldown <= 0) {
        warningToast = 'Dehydrated! Drink from a freshwater river [E], Rain Catcher Still, or Canteen [U].';
        this.warningCooldown = 15;
      }
    }
    if (this.hunger < 10) {
      healthDelta -= 0.55 * safeDt;
      staminaPenaltyMult *= 0.84;
      if (this.warningCooldown <= 0) {
        warningToast = 'Hungry! Forage Bunya-Nuts/Fiddleheads [E] or cook Shelf Fish & Clams at a Campfire.';
        this.warningCooldown = 15;
      }
    }

    // 6. Tactical Combat Status Effects & Prehistoric Remedies
    let staminaDrainPerSec = 0;
    if (this.bleedSec > 0) {
      healthDelta -= 2.0 * safeDt;
    }
    if (this.venomSec > 0) {
      staminaDrainPerSec += 5.2;
      staminaPenaltyMult *= 0.72;
    }
    if (this.poulticeHealSec > 0) {
      healthDelta += 6.0 * safeDt; // +36 HP over 6s
    }
    if (this.hearthBrothSec > 0) {
      staminaPenaltyMult *= 1.28; // faster stamina regen & cold insulation
    }
    const sprintSpeedMult = this.ginkgoFocusSec > 0 ? 1.18 : 1.0;
    const aimRecoveryMult = this.ginkgoFocusSec > 0 ? 1.38 : 1.0;

    this.saveTimer += safeDt;
    if (this.saveTimer >= 6.0) {
      this.saveTimer = 0;
      this.saveToStorage();
    }

    return {
      healthDelta,
      staminaPenaltyMult,
      staminaDrainPerSec,
      sprintSpeedMult,
      aimRecoveryMult,
      warningToast,
    };
  }

  public drinkWorldWater(isSaltwater: boolean): { ok: boolean; healthDelta: number; message: string } {
    if (isSaltwater) {
      this.hydration = Math.max(0, this.hydration - 14);
      this.saveToStorage();
      return {
        ok: false,
        healthDelta: -4,
        message: 'Saltwater! Hurts hydration — boil/desalinate at a Campfire or Rain Catcher Still.',
      };
    }
    this.hydration = 100;
    if (this.hasCanteen) {
      this.canteenSips = 3;
    }
    this.saveToStorage();
    return {
      ok: true,
      healthDelta: 3,
      message: this.hasCanteen
        ? 'Drank cool freshwater (+100% H₂O) & refilled Freshwater Canteen (3/3 sips)!'
        : 'Drank clean freshwater (+100% H₂O)!',
    };
  }

  public sipCanteen(): { ok: boolean; message: string } {
    if (!this.hasCanteen) {
      return { ok: false, message: 'Craft a Freshwater Canteen in [C] Crafting (2 Timber + 2 Plant Fiber).' };
    }
    if (this.canteenSips <= 0) {
      return {
        ok: false,
        message: 'Canteen empty! Refill at a freshwater river [E], Campfire desalination, or Rain Catcher Still.',
      };
    }
    this.canteenSips -= 1;
    this.hydration = Math.min(100, this.hydration + 38);
    this.saveToStorage();
    return {
      ok: true,
      message: `Drank from Freshwater Canteen (+38% H₂O · ${this.canteenSips}/3 sips left).`,
    };
  }

  public hydrateFromForage(amount: number): void {
    if (amount <= 0) return;
    this.hydration = Math.min(100, this.hydration + amount);
    this.saveToStorage();
  }

  public refillCanteenFromStill(sipsAvailable: number): { consumed: number; message: string } {
    this.hydration = 100;
    let consumed = 1;
    if (this.hasCanteen && this.canteenSips < 3 && sipsAvailable > 1) {
      const needed = Math.min(3 - this.canteenSips, sipsAvailable - 1);
      this.canteenSips += needed;
      consumed += needed;
    }
    this.saveToStorage();
    return {
      consumed,
      message: this.hasCanteen
        ? `Refreshed from Rain Catcher Still (+100% H₂O · Canteen ${this.canteenSips}/3 sips)!`
        : 'Drank clean desalinated freshwater from Rain Catcher Still (+100% H₂O)!',
    };
  }

  public desalinateAtCampfire(): { ok: boolean; message: string } {
    this.hydration = Math.min(100, this.hydration + 45);
    if (this.hasCanteen) {
      this.canteenSips = 3;
    }
    this.bodyWarmth = Math.max(this.bodyWarmth, 55);
    this.saveToStorage();
    return {
      ok: true,
      message: this.hasCanteen
        ? 'Boiled & desalinated clean water at Campfire (+45% H₂O & Canteen refilled 3/3)!'
        : 'Boiled & desalinated clean water at Campfire (+45% H₂O)!',
    };
  }

  private findPreferredRawFish(preferredOrder: SurvivalFoodId[]): SurvivalFoodId | null {
    for (const key of preferredOrder) {
      if ((this.foods[key] ?? 0) > 0) return key;
    }
    for (const key of PREHISTORIC_RAW_FISH_FOOD_IDS) {
      if ((this.foods[key] ?? 0) > 0) return key;
    }
    return null;
  }

  public cookAtCampfire(
    kind: CampfireRecipeId,
    opts?: { sticksAvailable?: number; consumeStick?: (count: number) => boolean }
  ): { ok: boolean; message: string } {
    if (kind === 'skewered_fish') {
      const fishSrc = this.findPreferredRawFish(PREHISTORIC_RAW_FISH_FOOD_IDS);
      if (!fishSrc) {
        return { ok: false, message: 'Need any Prehistoric Fish in your pack to skewer over the flame!' };
      }
      if ((opts?.sticksAvailable ?? 1) < 1) {
        return { ok: false, message: 'Need 1 Stick to skewer Prehistoric Fish!' };
      }
      if (opts?.consumeStick && !opts.consumeStick(1)) {
        return { ok: false, message: 'Need 1 Stick to skewer Prehistoric Fish!' };
      }
      this.foods[fishSrc] -= 1;
      this.foods.skeweredFish = (this.foods.skeweredFish ?? 0) + 1;
      this.saveToStorage();
      return {
        ok: true,
        message: 'Roasted Flame-Skewered Prehistoric Fish (+1 · +42 FOOD, +15 HP)!',
      };
    }
    if (kind === 'billabong_fish_chowder') {
      const fishSrc = this.findPreferredRawFish([
        'fishMetaceratodus',
        'fishBelonostomus',
        'fishKoonwarria',
        'fishFlindersichthys',
        'rawFish',
      ]);
      const lotusSrc: SurvivalFoodId | null =
        (this.foods.lotusRoot ?? 0) > 0
          ? 'lotusRoot'
          : (this.foods.waterLilyTubers ?? 0) > 0
            ? 'waterLilyTubers'
            : null;
      const herbSrc: SurvivalFoodId | null =
        (this.foods.fernShoots ?? 0) > 0
          ? 'fernShoots'
          : (this.foods.lovelleaBerries ?? 0) > 0
            ? 'lovelleaBerries'
            : null;
      if (!fishSrc || !lotusSrc || !herbSrc) {
        return {
          ok: false,
          message: 'Need 1 Fish (Metaceratodus preferred) + 1 Lotus Root/Water-Lily Tuber + 1 Herbs + H₂O!',
        };
      }
      const waterRes = this.consumeWaterForGardenPlot();
      if (!waterRes.ok) {
        return { ok: false, message: 'Need clean H₂O (Canteen or Hydration > 14%) for Winton Billabong Fish Chowder!' };
      }
      this.foods[fishSrc] -= 1;
      this.foods[lotusSrc] -= 1;
      this.foods[herbSrc] -= 1;
      this.foods.billabongFishChowder = (this.foods.billabongFishChowder ?? 0) + 1;
      this.saveToStorage();
      return {
        ok: true,
        message: 'Simmered Winton Billabong Fish Chowder (+1 · +60 FOOD, +30 H₂O, +180s Warmth)!',
      };
    }
    if (kind === 'smoked_flindersichthys') {
      const fishSrc = this.findPreferredRawFish([
        'fishFlindersichthys',
        'fishBelonostomus',
        'fishMetaceratodus',
        'fishKoonwarria',
        'rawFish',
      ]);
      const herbSrc: SurvivalFoodId | null =
        (this.foods.fernShoots ?? 0) > 0
          ? 'fernShoots'
          : (this.foods.lovelleaBerries ?? 0) > 0
            ? 'lovelleaBerries'
            : null;
      if (!fishSrc || !herbSrc) {
        return {
          ok: false,
          message: 'Need 1 Flindersichthys (or Fish) + 1 Herbs + 1 Stick for Smoked Flindersichthys Fillet!',
        };
      }
      if ((opts?.sticksAvailable ?? 1) < 1) {
        return { ok: false, message: 'Need 1 Stick to smoke Flindersichthys Fillet!' };
      }
      if (opts?.consumeStick && !opts.consumeStick(1)) {
        return { ok: false, message: 'Need 1 Stick to smoke Flindersichthys Fillet!' };
      }
      this.foods[fishSrc] -= 1;
      this.foods[herbSrc] -= 1;
      this.foods.smokedFlindersichthys = (this.foods.smokedFlindersichthys ?? 0) + 1;
      this.saveToStorage();
      return {
        ok: true,
        message: 'Smoked Flindersichthys Fillet (+1 · +55 FOOD, +35 Stamina, +18 HP)!',
      };
    }
    if (kind === 'ginkgo_polar_fish_roast') {
      const fishSrc = this.findPreferredRawFish([
        'fishKoonwarria',
        'fishBelonostomus',
        'fishMetaceratodus',
        'fishFlindersichthys',
        'rawFish',
      ]);
      const ginkgoSrc: SurvivalFoodId | null =
        (this.foods.ginkgoNuts ?? 0) > 0
          ? 'ginkgoNuts'
          : (this.foods.ginkgoSeeds ?? 0) > 0
            ? 'ginkgoSeeds'
            : null;
      const herbSrc: SurvivalFoodId | null =
        (this.foods.fernShoots ?? 0) > 0
          ? 'fernShoots'
          : (this.foods.lovelleaBerries ?? 0) > 0
            ? 'lovelleaBerries'
            : null;
      if (!fishSrc || !ginkgoSrc || !herbSrc) {
        return {
          ok: false,
          message: 'Need 1 Koonwarria/Belonostomus (or Fish) + 1 Ginkgo Nuts + 1 Herbs!',
        };
      }
      this.foods[fishSrc] -= 1;
      this.foods[ginkgoSrc] -= 1;
      this.foods[herbSrc] -= 1;
      this.foods.ginkgoPolarFishRoast = (this.foods.ginkgoPolarFishRoast ?? 0) + 1;
      this.saveToStorage();
      return {
        ok: true,
        message: 'Roasted Ginkgo-Glazed Polar Fish (+1 · +52 FOOD, +25 HP, +150s Cold Resist)!',
      };
    }
    if (kind === 'fish') {
      const fishSrc = this.findPreferredRawFish(['rawFish', ...PREHISTORIC_RAW_FISH_FOOD_IDS]);
      if (!fishSrc) return { ok: false, message: 'No raw Fish to grill.' };
      this.foods[fishSrc] -= 1;
      this.foods.cookedFish += 1;
      this.saveToStorage();
      return { ok: true, message: 'Grilled Shelf Fish over the campfire (+1 Grilled Shelf Fish)!' };
    }
    if (kind === 'marine_fillet') {
      if ((this.foods.marineFillet ?? 0) <= 0) return { ok: false, message: 'No raw Marine Fillet to char.' };
      this.foods.marineFillet -= 1;
      this.foods.cookedMarineFillet = (this.foods.cookedMarineFillet ?? 0) + 1;
      this.saveToStorage();
      return {
        ok: true,
        message: 'Charred Marine Fillet over campfire embers (+1 · +56 FOOD, +34 HP, +24 Stamina)!',
      };
    }
    if (kind === 'clams') {
      if (this.foods.rawClams <= 0) return { ok: false, message: 'No raw Lamellibranch Clams to roast.' };
      this.foods.rawClams -= 1;
      this.foods.cookedClams += 1;
      this.saveToStorage();
      return { ok: true, message: 'Roasted Wapenamanda Clams over embers (+1 Roasted Clams)!' };
    }
    if (kind === 'meat') {
      if (this.foods.rawMeat <= 0) return { ok: false, message: 'No raw Meat to sear.' };
      this.foods.rawMeat -= 1;
      this.foods.cookedMeat += 1;
      this.saveToStorage();
      return { ok: true, message: 'Seared Expedition Steak over campfire (+1 Seared Steak · +50 FOOD, +32 HP)!' };
    }
    if (kind === 'prime_meat') {
      if ((this.foods.primeMeat ?? 0) <= 0) return { ok: false, message: 'No raw Prime Meat to sear.' };
      this.foods.primeMeat -= 1;
      this.foods.cookedPrimeMeat = (this.foods.cookedPrimeMeat ?? 0) + 1;
      this.saveToStorage();
      return {
        ok: true,
        message: 'Seared Prime Cut over glowing coals (+1 · +68 FOOD, +48 HP, +32 Stamina)!',
      };
    }
    if (kind === 'roast_nuts_tubers') {
      const source: SurvivalFoodId | null =
        this.foods.bunyaNuts > 0
          ? 'bunyaNuts'
          : this.foods.ginkgoSeeds > 0
            ? 'ginkgoSeeds'
            : this.foods.cycadSeeds > 0
              ? 'cycadSeeds'
              : this.foods.waterLilyTubers > 0
                ? 'waterLilyTubers'
                : null;
      if (!source) {
        return {
          ok: false,
          message: 'Need Bunya-Nuts, Ginkgo Seeds, Cycad Seeds, or Water-Lily Tubers to roast!',
        };
      }
      this.foods[source] -= 1;
      this.foods.roastedKernelMix += 1;
      this.saveToStorage();
      return {
        ok: true,
        message: 'Roasted Bunya-Nuts / Ginkgo Kernels / Tubers (+1 Hearty Roasted Mix · +35 FOOD)!',
      };
    }
    if (kind === 'roasted_ginkgo_nuts') {
      const nutSrc: SurvivalFoodId | null =
        (this.foods.ginkgoNuts ?? 0) > 0
          ? 'ginkgoNuts'
          : (this.foods.ginkgoSeeds ?? 0) > 0
            ? 'ginkgoSeeds'
            : null;
      if (!nutSrc) {
        return {
          ok: false,
          message: 'Need Ginkgo Nuts (harvest from Ginkgo Sapling Orchard Plot) to roast!',
        };
      }
      this.foods[nutSrc] -= 1;
      this.foods.roastedGinkgoNuts = (this.foods.roastedGinkgoNuts ?? 0) + 1;
      this.saveToStorage();
      return {
        ok: true,
        message: 'Roasted Ginkgo Nuts over campfire embers (+1 Roasted Ginkgo Nuts · +25 FOOD, +15 Stamina)!',
      };
    }
    if (kind === 'gondwana_harvest_stew') {
      const cycadSrc: SurvivalFoodId | null =
        (this.foods.cycadHeart ?? 0) > 0
          ? 'cycadHeart'
          : (this.foods.cycadSeeds ?? 0) > 0
            ? 'cycadSeeds'
            : null;
      const lotusSrc: SurvivalFoodId | null =
        (this.foods.lotusRoot ?? 0) > 0
          ? 'lotusRoot'
          : (this.foods.waterLilyTubers ?? 0) > 0
            ? 'waterLilyTubers'
            : null;
      const herbSrc: SurvivalFoodId | null =
        (this.foods.fernShoots ?? 0) > 0
          ? 'fernShoots'
          : (this.foods.lovelleaBerries ?? 0) > 0
            ? 'lovelleaBerries'
            : null;
      if (!cycadSrc || !lotusSrc || !herbSrc) {
        return {
          ok: false,
          message: 'Need 1 Cycad Heart + 1 Lotus Root + 1 Herbs (Fern Shoots / Lovellea) + H₂O for Gondwana Harvest Stew!',
        };
      }
      const waterRes = this.consumeWaterForGardenPlot();
      if (!waterRes.ok) {
        return { ok: false, message: 'Need clean H₂O (Canteen or Hydration > 14%) to simmer Gondwana Harvest Stew!' };
      }
      this.foods[cycadSrc] -= 1;
      this.foods[lotusSrc] -= 1;
      this.foods[herbSrc] -= 1;
      this.foods.gondwanaHarvestStew = (this.foods.gondwanaHarvestStew ?? 0) + 1;
      this.saveToStorage();
      return {
        ok: true,
        message: 'Simmered Gondwana Harvest Stew (+1 · +55 FOOD + 180s Stamina Recovery Buff)!',
      };
    }
    if (kind === 'spiced_podocarp_tonic') {
      const berrySrc: SurvivalFoodId | null =
        (this.foods.podocarpArils ?? 0) > 0
          ? 'podocarpArils'
          : (this.foods.lovelleaBerries ?? 0) > 0
            ? 'lovelleaBerries'
            : (this.foods.polarBerries ?? 0) > 0
              ? 'polarBerries'
              : null;
      const lotusSrc: SurvivalFoodId | null =
        (this.foods.lotusRoot ?? 0) > 0
          ? 'lotusRoot'
          : (this.foods.waterLilyTubers ?? 0) > 0
            ? 'waterLilyTubers'
            : null;
      const herbSrc: SurvivalFoodId | null =
        (this.foods.fernShoots ?? 0) > 0
          ? 'fernShoots'
          : (this.foods.lovelleaBerries ?? 0) > 1
            ? 'lovelleaBerries'
            : null;
      if (!berrySrc || !lotusSrc || !herbSrc) {
        return {
          ok: false,
          message: 'Need 1 Podocarp/Lovellea Berries + 1 Lotus Root + 1 Herbs (Fern Shoots) + H₂O for Spiced Podocarp Tonic!',
        };
      }
      const waterRes = this.consumeWaterForGardenPlot();
      if (!waterRes.ok) {
        return { ok: false, message: 'Need clean H₂O to brew Spiced Podocarp Tonic!' };
      }
      this.foods[berrySrc] -= 1;
      this.foods[lotusSrc] -= 1;
      this.foods[herbSrc] -= 1;
      this.foods.spicedPodocarpTonic = (this.foods.spicedPodocarpTonic ?? 0) + 1;
      this.saveToStorage();
      return {
        ok: true,
        message: 'Brewed Spiced Podocarp Tonic (+1 · +45 HP, +35 H₂O, Mild Warmth)!',
      };
    }
    if (kind === 'fish_fruit_glaze') {
      const hasFish = this.foods.rawFish > 0 || this.foods.cookedFish > 0;
      const fruitSrc: SurvivalFoodId | null =
        this.foods.lovelleaBerries > 0
          ? 'lovelleaBerries'
          : this.foods.podocarpArils > 0
            ? 'podocarpArils'
            : this.foods.wildFigsDates > 0
              ? 'wildFigsDates'
              : null;
      if (!hasFish || !fruitSrc) {
        return {
          ok: false,
          message: 'Need 1 Shelf Fish + 1 Lovellea Berry or Podocarp Aril for Seared Fish & Fruit Glaze!',
        };
      }
      if (this.foods.rawFish > 0) this.foods.rawFish -= 1;
      else this.foods.cookedFish -= 1;
      this.foods[fruitSrc] -= 1;
      this.foods.glazedFishPlatter += 1;
      this.saveToStorage();
      return {
        ok: true,
        message: 'Crafted Seared Fish & Fruit Glaze (+55 FOOD · +25 HP)!',
      };
    }
    if (kind === 'polar_berry_tea') {
      const berrySrc: SurvivalFoodId | null =
        this.foods.polarBerries > 0
          ? 'polarBerries'
          : this.foods.lovelleaBerries > 0
            ? 'lovelleaBerries'
            : this.foods.podocarpArils > 0
              ? 'podocarpArils'
              : null;
      if (!berrySrc) {
        return {
          ok: false,
          message: 'Need Bearberries, Rosehips, Lovellea Berries, or Podocarp Arils for Polar Berry Tea!',
        };
      }
      this.foods[berrySrc] -= 1;
      this.foods.polarBerryTea += 1;
      this.saveToStorage();
      return {
        ok: true,
        message: 'Brewed Warming Polar Berry Tea (+30 H₂O · +180s Cold Resistance)!',
      };
    }
    if (kind === 'algal_ration') {
      // Dry & press freshwater algae/fern shoots over campfire embers into compact field rations!
      if (this.foods.fernShoots > 0) this.foods.fernShoots -= 1;
      else if (this.foods.waterLilyTubers > 0) this.foods.waterLilyTubers -= 1;
      this.foods.algalRation = (this.foods.algalRation ?? 0) + 1;
      this.saveToStorage();
      return {
        ok: true,
        message: 'Pressed & dried Algal Field Ration over campfire (+38 FOOD · +12 H₂O)!',
      };
    }
    // tropical_refresher
    const tropSrc: SurvivalFoodId | null =
      this.foods.coconuts > 0
        ? 'coconuts'
        : this.foods.tropicalFruits > 0
          ? 'tropicalFruits'
          : this.foods.wildFigsDates > 0
            ? 'wildFigsDates'
            : null;
    if (!tropSrc) {
      return {
        ok: false,
        message: 'Need Coconuts, Papayas, Guavas, Cacao, or Wild Figs for Chilled Tropical Refresher!',
      };
    }
    this.foods[tropSrc] -= 1;
    this.foods.tropicalRefresher += 1;
    this.saveToStorage();
    return {
      ok: true,
      message: 'Prepared Chilled Coconut / Tropical Refresher (+32 H₂O · Heat Relief & Stamina Boost)!',
    };
  }

  public eatFood(kind: SurvivalFoodId): { ok: boolean; healthDelta: number; staminaDelta?: number; message: string } {
    if ((this.foods[kind] ?? 0) <= 0) {
      return { ok: false, healthDelta: 0, message: 'None available in pack.' };
    }
    this.foods[kind] -= 1;
    let foodGain = 0;
    let hydroGain = 0;
    let healthDelta = 0;
    let staminaDelta = 0;
    let message = '';

    if (kind === 'billabongFishChowder') {
      foodGain = 60;
      hydroGain = 30;
      healthDelta = 20;
      staminaDelta = 24;
      this.warmthTeaBuffSec = Math.max(this.warmthTeaBuffSec, 180);
      this.bodyWarmth = Math.max(this.bodyWarmth, 60);
      message = 'Ate Winton Billabong Fish Chowder (+60% Food, +30% H₂O, +20 HP, +180s Warmth)!';
    } else if (kind === 'smokedFlindersichthys') {
      foodGain = 55;
      healthDelta = 18;
      staminaDelta = 35;
      message = 'Ate Smoked Flindersichthys Fillet (+55% Food, +35 Stamina, +18 HP)!';
    } else if (kind === 'ginkgoPolarFishRoast') {
      foodGain = 52;
      healthDelta = 25;
      staminaDelta = 20;
      this.warmthTeaBuffSec = Math.max(this.warmthTeaBuffSec, 150);
      this.bodyWarmth = Math.max(this.bodyWarmth, 58);
      message = 'Ate Ginkgo-Glazed Polar Fish Roast (+52% Food, +25 HP, +150s Cold Resist)!';
    } else if (kind === 'skeweredFish') {
      foodGain = 42;
      healthDelta = 15;
      staminaDelta = 14;
      message = 'Ate Flame-Skewered Prehistoric Fish (+42% Food, +15 HP)!';
    } else if (kind === 'gondwanaHarvestStew') {
      foodGain = 55;
      hydroGain = 14;
      healthDelta = 24;
      staminaDelta = 35;
      this.staminaStewBuffSec = 180;
      message = 'Ate Gondwana Harvest Stew (+55% Food, +24 HP, +180s Stamina Recovery Buff)!';
    } else if (kind === 'spicedPodocarpTonic') {
      foodGain = 12;
      hydroGain = 35;
      healthDelta = 45;
      staminaDelta = 15;
      this.warmthTeaBuffSec = Math.max(this.warmthTeaBuffSec, 90);
      this.bodyWarmth = Math.max(this.bodyWarmth, 58);
      message = 'Drank Spiced Podocarp Tonic (+45 HP, +35% H₂O, Mild Warmth)!';
    } else if (kind === 'roastedGinkgoNuts') {
      foodGain = 25;
      healthDelta = 6;
      staminaDelta = 15;
      message = 'Ate Roasted Ginkgo Nuts (+25% Food, +15 Stamina)!';
    } else if (kind === 'glazedFishPlatter') {
      foodGain = 55;
      hydroGain = 10;
      healthDelta = 25;
      staminaDelta = 25;
      message = 'Ate Seared Fish & Fruit Glaze (+55% Food, +25 HP)!';
    } else if (kind === 'roastedKernelMix') {
      foodGain = 35;
      healthDelta = 10;
      staminaDelta = 24;
      message = 'Ate Roasted Bunya-Nuts / Ginkgo Kernels (+35% Food, +Stamina Regen)!';
    } else if (kind === 'polarBerryTea') {
      foodGain = 8;
      hydroGain = 30;
      healthDelta = 8;
      this.warmthTeaBuffSec = 180;
      this.bodyWarmth = Math.max(this.bodyWarmth, 62);
      message = 'Drank Warming Polar Berry Tea (+30% H₂O · +180s Polar Warmth Resistance)!';
    } else if (kind === 'tropicalRefresher') {
      foodGain = 14;
      hydroGain = 34;
      healthDelta = 8;
      staminaDelta = 35;
      this.coolRefresherBuffSec = 150;
      this.bodyWarmth = Math.min(this.bodyWarmth, 50);
      message = 'Drank Chilled Coconut / Tropical Refresher (+34% H₂O · Heat Cooled & +Stamina)!';
    } else if (kind === 'cookedPrimeMeat') {
      foodGain = 68;
      healthDelta = 48;
      staminaDelta = 32;
      message = 'Ate Seared Prime Cut (+68% Food, +48 HP, +32 Stamina)!';
    } else if (kind === 'cookedMarineFillet') {
      foodGain = 56;
      hydroGain = 8;
      healthDelta = 34;
      staminaDelta = 24;
      message = 'Ate Charred Marine Fillet (+56% Food, +34 HP, +24 Stamina)!';
    } else if (kind === 'cookedFish') {
      foodGain = 42;
      healthDelta = 26;
      message = 'Ate Grilled Shelf Fish (+42% Food, +26 HP)!';
    } else if (kind === 'cookedClams') {
      foodGain = 36;
      hydroGain = 8;
      healthDelta = 22;
      message = 'Ate Roasted Lamellibranch Clams (+36% Food, +22 HP)!';
    } else if (kind === 'algalRation') {
      foodGain = 38;
      hydroGain = 12;
      healthDelta = 14;
      staminaDelta = 22;
      message = 'Ate Campfire Algal Ration (+38% Food, +12% H₂O, +14 HP)!';
    } else if (kind === 'cookedMeat') {
      foodGain = 50;
      healthDelta = 32;
      staminaDelta = 16;
      message = 'Ate Seared Expedition Steak (+50% Food, +32 HP, +16 Stamina)!';
    } else if (kind === 'lovelleaBerries') {
      foodGain = 15;
      hydroGain = 10;
      healthDelta = 6;
      message = 'Ate Lovellea wintonensis Laurel Berries (+15% Food, +10% H₂O)!';
    } else if (kind === 'podocarpArils') {
      foodGain = 12;
      hydroGain = 8;
      healthDelta = 5;
      message = 'Ate sweet-tart Podocarp Plum-Pine Arils (+12% Food, +8% H₂O)!';
    } else if (kind === 'polarBerries') {
      foodGain = 12;
      hydroGain = 8;
      staminaDelta = 18;
      message = 'Ate Wild Rosehips / Arctic Bearberries (+12% Food, +Stamina)!';
    } else if (kind === 'wildFigsDates') {
      foodGain = 18;
      hydroGain = 8;
      healthDelta = 6;
      message = 'Ate Wild Figs / Dates (+18% Food, +8% H₂O)!';
    } else if (kind === 'coconuts') {
      foodGain = 10;
      hydroGain = 25;
      staminaDelta = 15;
      message = 'Split fresh Coconut (+25% H₂O, +10% Food)!';
    } else if (kind === 'tropicalFruits') {
      foodGain = 16;
      hydroGain = 15;
      staminaDelta = 14;
      message = 'Ate Tropical Papaya / Guava / Cacao (+16% Food, +15% H₂O)!';
    } else if (kind === 'bunyaNuts') {
      foodGain = 18;
      healthDelta = 6;
      message = 'Ate Araucaria Bunya-Nuts (+18% Food — roast at Campfire for +35%!).';
    } else if (kind === 'fernShoots') {
      foodGain = 14;
      hydroGain = 10;
      healthDelta = 5;
      message = 'Ate fresh Fiddlehead Fern Shoots (+14% Food, +10% H₂O).';
    } else if (kind === 'ginkgoSeeds') {
      foodGain = 8;
      healthDelta = -4;
      message = 'Bitter Raw Ginkgo Seed-Husk (+8% Food, -4 HP — Roast at Campfire for hearty kernels!).';
    } else if (kind === 'cycadSeeds') {
      foodGain = 6;
      healthDelta = -12;
      message = 'Toxic Raw Cycad Seed (-12 HP cycasin toxin — ALWAYS Roast at Campfire!).';
    } else if (kind === 'ginkgoNuts') {
      foodGain = 14;
      staminaDelta = 6;
      message = 'Ate fresh Ginkgo Nuts (+14% Food — Roast at Campfire for +25% & +15 Stamina!).';
    } else if (kind === 'cycadHeart') {
      foodGain = 18;
      healthDelta = 4;
      message = 'Ate starchy Cycad Heart (+18% Food — Simmer in Gondwana Harvest Stew for +55%!).';
    } else if (kind === 'lotusRoot') {
      foodGain = 14;
      hydroGain = 12;
      healthDelta = 6;
      message = 'Ate crisp Aquatic Lotus Root (+14% Food, +12% H₂O)!';
    } else if (kind === 'waterLilyTubers') {
      foodGain = 10;
      hydroGain = 4;
      message = 'Ate gritty raw Water-Lily Tuber (+10% Food — Roast at Campfire for +35%!).';
    } else {
      // Raw meat/fish/clams
      foodGain = 9;
      healthDelta = -5;
      message = 'Ate raw catch (+9% Food, -5 HP — cook at a Campfire next time!).';
    }

    this.hunger = Math.min(100, this.hunger + foodGain);
    this.hydration = Math.min(100, this.hydration + hydroGain);
    this.saveToStorage();
    return { ok: true, healthDelta, staminaDelta, message };
  }

  public eatBestAvailableFood(): { ok: boolean; healthDelta: number; staminaDelta?: number; message: string } {
    const priority: SurvivalFoodId[] = [
      'cookedPrimeMeat',
      'cookedMarineFillet',
      'billabongFishChowder',
      'smokedFlindersichthys',
      'ginkgoPolarFishRoast',
      'gondwanaHarvestStew',
      'glazedFishPlatter',
      'cookedMeat',
      'skeweredFish',
      'cookedFish',
      'roastedKernelMix',
      'roastedGinkgoNuts',
      'spicedPodocarpTonic',
      'cookedClams',
      'wildFigsDates',
      'tropicalFruits',
      'cycadHeart',
      'lotusRoot',
      'ginkgoNuts',
      'lovelleaBerries',
      'podocarpArils',
      'polarBerries',
      'bunyaNuts',
      'fernShoots',
      'coconuts',
      'polarBerryTea',
      'tropicalRefresher',
      'waterLilyTubers',
      'fishMetaceratodus',
      'fishBelonostomus',
      'fishFlindersichthys',
      'fishKoonwarria',
      'marineFillet',
      'rawFish',
      'rawClams',
      'primeMeat',
      'rawMeat',
    ];
    for (const id of priority) {
      if ((this.foods[id] ?? 0) > 0) {
        return this.eatFood(id);
      }
    }
    return {
      ok: false,
      healthDelta: 0,
      message: 'No food in pack! Press [E] near prehistoric fruits, cones, ferns, or shelf fish to forage.',
    };
  }

  public consumeHerbivoreBait(): { ok: boolean; baitLabel: string } {
    const baitOrder: Array<[SurvivalFoodId, string]> = [
      ['fernShoots', 'Fern Fiddleheads'],
      ['lovelleaBerries', 'Lovellea Laurel Berries'],
      ['podocarpArils', 'Podocarp Plum-Pine Arils'],
      ['wildFigsDates', 'Wild Figs & Dates'],
      ['tropicalFruits', 'Tropical Fruits'],
      ['bunyaNuts', 'Araucaria Bunya-Nuts'],
    ];
    for (const [id, label] of baitOrder) {
      if ((this.foods[id] ?? 0) > 0) {
        this.foods[id] -= 1;
        this.saveToStorage();
        return { ok: true, baitLabel: label };
      }
    }
    return { ok: false, baitLabel: '' };
  }

  public harvestFood(kind: SurvivalFoodId, amount = 1): void {
    this.foods[kind] = (this.foods[kind] ?? 0) + amount;
    this.saveToStorage();
  }

  public awardTrophy(kind: TrophySpecimenId, amount = 1): void {
    this.trophies[kind] = (this.trophies[kind] ?? 0) + amount;
    this.saveToStorage();
  }

  public getTrophyCount(kind: TrophySpecimenId): number {
    return this.trophies[kind] ?? 0;
  }

  public restAndRecover(): void {
    this.bodyWarmth = 52;
    this.hydration = Math.max(this.hydration, 75);
    this.hunger = Math.max(this.hunger, 72);
    this.bleedSec = 0;
    this.venomSec = 0;
    this.saveToStorage();
  }

  public applyCombatDebuff(
    kind: 'bleed' | 'venom',
    durationSec = 12,
  ): { applied: boolean; message: string | null } {
    if (kind === 'venom') {
      if (this.poisonResistSec > 0) {
        return { applied: false, message: 'Poison Resistance blocked arthropod venom!' };
      }
      const wasActive = this.venomSec > 0;
      this.venomSec = Math.max(this.venomSec, durationSec);
      return {
        applied: true,
        message: wasActive
          ? null
          : 'Venomized! Stamina draining — press [Q] for Scorpion Antivenom Serum.',
      };
    }
    const wasActive = this.bleedSec > 0;
    this.bleedSec = Math.max(this.bleedSec, durationSec);
    return {
      applied: true,
      message: wasActive
        ? null
        : 'Bleeding! Losing HP slowly — press [Q] to apply Amber-Herb Poultice.',
    };
  }

  public addRemedy(id: RemedyId, count = 1): void {
    this.remedies[id] = Math.max(0, (this.remedies[id] ?? 0) + count);
    this.saveToStorage();
  }

  public getRemedyCount(id: RemedyId): number {
    return this.remedies[id] ?? 0;
  }

  public getRemedies(): Record<RemedyId, number> {
    return { ...this.remedies };
  }

  public useRemedy(
    id: RemedyId,
  ): { ok: boolean; healthDelta: number; staminaDelta: number; message: string } {
    const qty = this.remedies[id] ?? 0;
    if (qty <= 0) {
      return {
        ok: false,
        healthDelta: 0,
        staminaDelta: 0,
        message: `No ${id.replace(/_/g, ' ')} available — brew at an Apothecary Mortar!`,
      };
    }
    this.remedies[id] = qty - 1;
    let healthDelta = 0;
    let staminaDelta = 0;
    let message = '';

    if (id === 'amber_herb_poultice') {
      const curedBleed = this.bleedSec > 0;
      this.bleedSec = 0;
      this.poulticeHealSec = Math.max(this.poulticeHealSec, 6);
      healthDelta = 8;
      message = curedBleed
        ? 'Applied Amber-Herb Poultice — Bleeding Cured & healing +36 HP over 6s!'
        : 'Applied Amber-Herb Poultice — healing +36 HP over 6s!';
    } else if (id === 'scorpion_antivenom') {
      const curedVenom = this.venomSec > 0;
      this.venomSec = 0;
      this.poisonResistSec = Math.max(this.poisonResistSec, 90);
      staminaDelta = 18;
      message = curedVenom
        ? 'Injected Scorpion Antivenom — Venom Cured & +90s Poison Resistance!'
        : 'Injected Scorpion Antivenom — +90s Poison Resistance active!';
    } else if (id === 'spiced_hearth_broth') {
      this.hydration = Math.min(100, this.hydration + 35);
      this.hunger = Math.min(100, this.hunger + 18);
      this.bodyWarmth = Math.max(this.bodyWarmth, 54);
      this.hearthBrothSec = Math.max(this.hearthBrothSec, 120);
      this.warmthTeaBuffSec = Math.max(this.warmthTeaBuffSec, 120);
      staminaDelta = 28;
      healthDelta = 12;
      message = 'Drank Spiced Hearth Broth — +35% H₂O, +120s Cold Insulation & Stamina Regen!';
    } else if (id === 'ginkgo_focus_tonic') {
      this.ginkgoFocusSec = Math.max(this.ginkgoFocusSec, 60);
      staminaDelta = 25;
      message = 'Drank Ginkgo Focus Tonic — 60s +18% Sprint Speed & Faster Bow/Firearm Handling!';
    }

    this.saveToStorage();
    return { ok: true, healthDelta, staminaDelta, message };
  }

  public useSmartQuickMed(
    currentHp: number,
    maxHp: number,
  ): { ok: boolean; usedId?: RemedyId; healthDelta: number; staminaDelta: number; message: string } {
    // Priority 1: Venom -> Antivenom
    if (this.venomSec > 0 && (this.remedies.scorpion_antivenom ?? 0) > 0) {
      const res = this.useRemedy('scorpion_antivenom');
      return { ...res, usedId: 'scorpion_antivenom' };
    }
    // Priority 2: Bleed -> Amber-Herb Poultice
    if (this.bleedSec > 0 && (this.remedies.amber_herb_poultice ?? 0) > 0) {
      const res = this.useRemedy('amber_herb_poultice');
      return { ...res, usedId: 'amber_herb_poultice' };
    }
    // Priority 3: Low HP (< 75%) -> Poultice or Hearth Broth
    if (currentHp < maxHp * 0.75) {
      if ((this.remedies.amber_herb_poultice ?? 0) > 0) {
        const res = this.useRemedy('amber_herb_poultice');
        return { ...res, usedId: 'amber_herb_poultice' };
      }
      if ((this.remedies.spiced_hearth_broth ?? 0) > 0) {
        const res = this.useRemedy('spiced_hearth_broth');
        return { ...res, usedId: 'spiced_hearth_broth' };
      }
    }
    // Priority 4: Chilled or Dehydrated -> Spiced Hearth Broth
    if ((this.bodyWarmth < 34 || this.hydration < 55) && (this.remedies.spiced_hearth_broth ?? 0) > 0) {
      const res = this.useRemedy('spiced_hearth_broth');
      return { ...res, usedId: 'spiced_hearth_broth' };
    }
    // Fallback: Ginkgo Focus Tonic or any available tonic if player tapped [Q] proactively
    if ((this.remedies.ginkgo_focus_tonic ?? 0) > 0 && this.ginkgoFocusSec <= 5) {
      const res = this.useRemedy('ginkgo_focus_tonic');
      return { ...res, usedId: 'ginkgo_focus_tonic' };
    }
    if ((this.remedies.spiced_hearth_broth ?? 0) > 0) {
      const res = this.useRemedy('spiced_hearth_broth');
      return { ...res, usedId: 'spiced_hearth_broth' };
    }
    if ((this.remedies.amber_herb_poultice ?? 0) > 0 && currentHp < maxHp) {
      const res = this.useRemedy('amber_herb_poultice');
      return { ...res, usedId: 'amber_herb_poultice' };
    }
    return {
      ok: false,
      healthDelta: 0,
      staminaDelta: 0,
      message: 'No matching remedies in pouch! Craft & use an Apothecary Mortar to brew remedies.',
    };
  }

  public isGinkgoFocusActive(): boolean {
    return this.ginkgoFocusSec > 0;
  }

  public getAimRecoveryMultiplier(): number {
    return this.ginkgoFocusSec > 0 ? 1.38 : 1.0;
  }

  public getSprintSpeedMultiplier(): number {
    return this.ginkgoFocusSec > 0 ? 1.18 : 1.0;
  }

  public consumeWaterForGardenPlot(): { ok: boolean; sourceLabel: string } {
    if (this.hasCanteen && this.canteenSips > 0) {
      this.canteenSips -= 1;
      this.saveToStorage();
      return { ok: true, sourceLabel: `Canteen (${this.canteenSips}/3 sips left)` };
    }
    if (this.hydration >= 14) {
      this.hydration = Math.max(10, this.hydration - 6);
      this.saveToStorage();
      return { ok: true, sourceLabel: 'Field H₂O (-6%)' };
    }
    return { ok: false, sourceLabel: 'Low H₂O! Refill Canteen or wait for rain.' };
  }

  public getHerbsCount(): number {
    return (this.foods.fernShoots ?? 0) + (this.foods.lovelleaBerries ?? 0) + (this.foods.podocarpArils ?? 0);
  }

  public consumeHerbs(amount: number): boolean {
    if (amount <= 0) return true;
    if (this.getHerbsCount() < amount) return false;
    let remaining = amount;
    const sources: SurvivalFoodId[] = ['fernShoots', 'lovelleaBerries', 'podocarpArils'];
    for (const k of sources) {
      if (remaining <= 0) break;
      const avail = this.foods[k] ?? 0;
      const take = Math.min(avail, remaining);
      if (take > 0) {
        this.foods[k] = avail - take;
        remaining -= take;
      }
    }
    this.saveToStorage();
    return true;
  }

  public getOpalCount(): number {
    return this.trophies.opal ?? 0;
  }

  public consumeOpals(amount: number): boolean {
    if (amount <= 0) return true;
    const avail = this.trophies.opal ?? 0;
    if (avail < amount) return false;
    this.trophies.opal = avail - amount;
    this.saveToStorage();
    return true;
  }

  public isStaminaStewBuffActive(): boolean {
    return this.staminaStewBuffSec > 0;
  }

  public getContainerQty(container: 'chest' | 'trunk', item: StorageItemId): number {
    return container === 'chest' ? (this.storageChest[item] ?? 0) : (this.vehicleTrunk[item] ?? 0);
  }

  public adjustContainerQty(container: 'chest' | 'trunk', item: StorageItemId, delta: number): boolean {
    const map = container === 'chest' ? this.storageChest : this.vehicleTrunk;
    const next = (map[item] ?? 0) + delta;
    if (next < 0) return false;
    map[item] = next;
    this.saveToStorage();
    return true;
  }

  public adjustPlayerFoodOrTrophy(item: string, delta: number): boolean {
    if (item in this.remedies) {
      const rKey = item as RemedyId;
      const next = (this.remedies[rKey] ?? 0) + delta;
      if (next < 0) return false;
      this.remedies[rKey] = next;
      this.saveToStorage();
      return true;
    }
    if (item in this.foods) {
      const fKey = item as SurvivalFoodId;
      const next = (this.foods[fKey] ?? 0) + delta;
      if (next < 0) return false;
      this.foods[fKey] = next;
      this.saveToStorage();
      return true;
    }
    const trophyMap: Partial<Record<string, TrophySpecimenId>> = {
      trophyOpals: 'opal',
      trophyGlendonites: 'glendonite',
      trophyChimbuites: 'chimbuites',
      trophyQuartz: 'quartz',
    };
    const tid = trophyMap[item];
    if (tid) {
      const next = (this.trophies[tid] ?? 0) + delta;
      if (next < 0) return false;
      this.trophies[tid] = next;
      this.saveToStorage();
      return true;
    }
    return false;
  }

  public getPlayerFoodOrTrophyQty(item: string): number {
    if (item in this.remedies) {
      return this.remedies[item as RemedyId] ?? 0;
    }
    if (item in this.foods) {
      return this.foods[item as SurvivalFoodId] ?? 0;
    }
    if (item === 'trophyOpals') return this.trophies.opal ?? 0;
    if (item === 'trophyGlendonites') return this.trophies.glendonite ?? 0;
    if (item === 'trophyChimbuites') return this.trophies.chimbuites ?? 0;
    if (item === 'trophyQuartz') return this.trophies.quartz ?? 0;
    return 0;
  }

  public getSnapshot(): SurvivalSnapshot {
    return {
      bodyWarmth: Math.round(this.bodyWarmth),
      ambientTempC: this.ambientTempC,
      thermalLabel: this.thermalLabel,
      hydration: Math.round(this.hydration),
      hunger: Math.round(this.hunger),
      isSheltered: this.isSheltered,
      shelterTier: this.shelterTier,
      nearWarmthSource: this.nearWarmthSource,
      volcanicHeatHaze: this.volcanicHeatHaze,
      inColdWater: this.inColdWater,
      hasResinTorch: this.hasResinTorch,
      torchLit: this.torchLit,
      hasCanteen: this.hasCanteen,
      canteenSips: this.canteenSips,
      hasPolarParka: this.hasPolarParka,
      parkaEquipped: this.parkaEquipped,
      hasSkiffCrafted: this.hasSkiffCrafted,
      hasFishingRod: this.hasFishingRod,
      warmthTeaBuffSec: Math.round(this.warmthTeaBuffSec),
      coolRefresherBuffSec: Math.round(this.coolRefresherBuffSec),
      staminaStewBuffSec: Math.round(this.staminaStewBuffSec),
      bleedSec: Math.ceil(this.bleedSec),
      venomSec: Math.ceil(this.venomSec),
      poulticeHealSec: Math.ceil(this.poulticeHealSec),
      poisonResistSec: Math.ceil(this.poisonResistSec),
      hearthBrothSec: Math.ceil(this.hearthBrothSec),
      ginkgoFocusSec: Math.ceil(this.ginkgoFocusSec),
      remedies: { ...this.remedies },
      foods: sanitizeFoodsRecord(this.foods),
      trophies: { ...this.trophies },
      storageChest: { ...this.storageChest },
      vehicleTrunk: { ...this.vehicleTrunk },
    };
  }
}
