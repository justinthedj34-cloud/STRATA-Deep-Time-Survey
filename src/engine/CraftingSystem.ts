import * as THREE from 'three';
import { RealTerrainDEM } from './RealTerrainDEM';
import { RealAudioEngine } from './RealAudioEngine';
import { AssetCache } from './AssetCache';
import { CollisionSystem } from './CollisionSystem';
import { bakeStaticGroupToAtlasMesh } from './RigOptimizationUtils';
import { getActiveRegion } from './PermianCutlerBiome';
import { AquaticBoundaryAI } from './AquaticBoundaryAI';

export type ResourceType =
  | 'scrap_metal'
  | 'flint_stone'
  | 'timber'
  | 'stick'
  | 'plant_fiber'
  | 'amber_resin'
  | 'fossil_bone'
  | 'hide'
  | 'lovellea_seeds'
  | 'fern_spores'
  | 'horsetail_shoots'
  | 'ginkgo_seeds'
  | 'cycad_bulb'
  | 'lotus_tuber'
  | 'podocarp_cutting'
  | 'paleo_fertilizer'
  | 'cut_stone_bricks'
  | 'iron_braced_timber'
  | 'sandstone_slate'
  | 'titanium_bauxite_ore'
  | 'amber_quartz_crystal'
  | 'magma_sun_crystal'
  | 'deep_tunnel_prism'
  | 'coal_ore'
  | 'metal_rebar_frame'
  | 'sulfur_ore'
  | 'obsidian_shard'
  | 'saltpeter_ore'
  | 'sharp_claws_fangs'
  | 'armor_plate_shards'
  | 'blubber_oil'
  | 'thick_fur_pelt'
  | 'ivory_tusk_shards'
  | 'chitin_shell'
  | 'venom_gland'
  | 'redwood_heartwood'
  | 'larch_polar_timber'
  | 'cedar_shingle_bark'
  | 'ginkgo_nut_oil'
  | 'czekanowskia_thatch';

export interface CraftingRecipe {
  id: string;
  name: string;
  category: 'tool' | 'weapon' | 'camp' | 'farming' | 'defense' | 'fort' | 'castle' | 'storage' | 'decor' | 'power' | 'vehicle_repair' | 'expedition' | 'beta_lab';
  description: string;
  ingredients: { [key in ResourceType]?: number };
  herbsCost?: number;
  opalCost?: number;
  crafted: boolean;
  isPlaceable?: boolean;
  buildPieceId?: string;
  slotCapacity?: number;
}

export interface PlacedProp {
  id: string;
  type: 'campfire' | 'field_tent';
  position: THREE.Vector3;
  meshGroup: THREE.Group;
  light?: THREE.PointLight;
  flameMesh?: THREE.Mesh;
}

export interface WorldResourceNode {
  id: string;
  type: ResourceType;
  name: string;
  position: THREE.Vector3;
  mesh: THREE.Object3D;
  respawnTime: number;
  isHarvested: boolean;
}

/**
 * CraftingSystem
 * Manages player inventory, gatherable world nodes, crafting recipes,
 * and 100% STRICT Blockbench BoxGeometry placeable 3D camp props
 * (flickering campfires, A-frame field tents, and signal flares).
 */
export class CraftingSystem {
  private scene: THREE.Scene;
  public inventory: { [key in ResourceType]: number } = {
    scrap_metal: 10,
    flint_stone: 6,
    timber: 8,
    stick: 6,
    plant_fiber: 12,
    amber_resin: 3,
    fossil_bone: 2,
    hide: 0,
    lovellea_seeds: 0,
    fern_spores: 0,
    horsetail_shoots: 0,
    ginkgo_seeds: 0,
    cycad_bulb: 0,
    lotus_tuber: 0,
    podocarp_cutting: 0,
    paleo_fertilizer: 0,
    cut_stone_bricks: 0,
    iron_braced_timber: 0,
    sandstone_slate: 0,
    titanium_bauxite_ore: 0,
    amber_quartz_crystal: 0,
    magma_sun_crystal: 0,
    deep_tunnel_prism: 0,
    coal_ore: 0,
    metal_rebar_frame: 0,
    sulfur_ore: 0,
    obsidian_shard: 0,
    saltpeter_ore: 0,
    sharp_claws_fangs: 0,
    armor_plate_shards: 0,
    blubber_oil: 0,
    thick_fur_pelt: 0,
    ivory_tusk_shards: 0,
    chitin_shell: 0,
    venom_gland: 0,
    redwood_heartwood: 0,
    larch_polar_timber: 0,
    cedar_shingle_bark: 0,
    ginkgo_nut_oil: 0,
    czekanowskia_thatch: 0,
  };

  public recipes: CraftingRecipe[] = [
    // --- Craftable Plant Fiber (never bottlenecked in rocky biomes!) ---
    {
      id: 'twisted_fiber_sticks',
      name: 'Twisted Plant Fiber (×3 · Bark Strip)',
      category: 'tool',
      description: 'Strip inner bast bark from 2 fallen Sticks and twist into 3 durable Plant Fiber cords.',
      ingredients: { stick: 2 },
      crafted: false,
    },
    {
      id: 'twisted_fiber_herbs',
      name: 'Twisted Plant Fiber (×3 · Crushed Herbs)',
      category: 'tool',
      description: 'Crush and weave 2 gathered Cretaceous Herbs (Fern Shoots / Lovellea Berries) into 3 Plant Fiber cords.',
      ingredients: {},
      herbsCost: 2,
      crafted: false,
    },
    {
      id: 'rock_hammer',
      name: 'Tier 1 Field Rock Hammer',
      category: 'tool',
      description: 'Sturdy hardened pickaxe ([1]) that harvests flint, ironstone, sandstone slate, titanium-bauxite & fossils twice as fast.',
      ingredients: { scrap_metal: 4, timber: 2 },
      crafted: false,
    },
    {
      id: 'coal_char_smelt',
      name: 'Kiln-Roasted Coal Ore (×3)',
      category: 'tool',
      description: 'Slow-roast timber inside a stone kiln to yield 3 Coal Ore for smelting Tier 2/3 pickaxes, Rebar steel, and Magnum rounds.',
      ingredients: { timber: 3, flint_stone: 1 },
      crafted: false,
    },
    {
      id: 'obsidian_iron_pickaxe',
      name: 'Tier 2 Obsidian-Iron Pickaxe',
      category: 'tool',
      description: 'Upgrades [1] Pickaxe to Tier 2 (2× mining speed) — unlocks mining glowing Amber-Quartz Crystals & reinforced canyon veins.',
      ingredients: { scrap_metal: 3, flint_stone: 3, coal_ore: 1, timber: 2 },
      crafted: false,
    },
    {
      id: 'titanium_core_pickaxe',
      name: 'Tier 3 Titanium-Core Pickaxe',
      category: 'tool',
      description: 'Apex Tier 3 Crystal-Titanium Pickaxe (3× mining speed) — unlocks Magma-Sun Crystals & Deep-Tunnel Prisms inside desert caverns.',
      ingredients: { titanium_bauxite_ore: 4, amber_quartz_crystal: 2, iron_braced_timber: 2, flint_stone: 2 },
      crafted: false,
    },
    {
      id: 'fishing_rod',
      name: 'Expedition Stick & Fiber Fishing Rod ([7] Rod)',
      category: 'tool',
      description: 'Flexible timber-and-fiber fishing rod with flint weight & cork float. Equip [7] Rod facing rivers or billabongs to cast [LMB]/[E]; [RMB] baits with Berries/Herbs.',
      ingredients: { stick: 3, plant_fiber: 4, flint_stone: 2 },
      crafted: false,
    },
    {
      id: 'campfire',
      name: 'Campfire Hearth (Placeable)',
      category: 'camp',
      description: 'Early-game fire built from Sticks & Stone/Flint. Emits warm light, cooks meals, and protects from cold.',
      ingredients: { stick: 4, flint_stone: 3 },
      crafted: false,
      isPlaceable: true,
    },
    {
      id: 'woven_fern_cot',
      name: 'Woven Fern Cot',
      category: 'camp',
      description: 'Sturdy Stick & Fiber camp cot ([B] Build -> [E] Rest) to restore HP and skip storms or dark nights.',
      ingredients: { stick: 4, plant_fiber: 6 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'sleeping_cot',
    },
    {
      id: 'field_tent',
      name: 'Expedition Field Tent',
      category: 'camp',
      description: 'Durable canvas shelter that sets up anywhere in the valley for field research campouts.',
      ingredients: { plant_fiber: 8, timber: 6 },
      crafted: false,
      isPlaceable: true,
    },
    {
      id: 'repair_kit',
      name: 'Vehicle Aviation Repair Kit',
      category: 'vehicle_repair',
      description: 'Engine gaskets, rotor bolts, and bio-fuel needed to restore the grounded Bush Helicopter.',
      ingredients: { scrap_metal: 8, timber: 4, amber_resin: 2 },
      crafted: false,
    },
    {
      id: 'signal_flare',
      name: 'High-Altitude Signal Flare',
      category: 'expedition',
      description: 'Shoots a brilliant glowing red parachute flare over the canyon to illuminate the terrain.',
      ingredients: { scrap_metal: 2, amber_resin: 2 },
      crafted: false,
    },
    {
      id: 'acoustic_lure',
      name: 'Bio-Acoustic Scent Lure',
      category: 'expedition',
      description: 'Emits gentle frequency pulses that draw nearby peaceful Chasmosaurus and hadrosaurs.',
      ingredients: { scrap_metal: 4, plant_fiber: 4 },
      crafted: false,
    },
    {
      id: 'expedition_skiff',
      name: 'Expedition Raft / Motor Skiff',
      category: 'expedition',
      description: 'Deployable water craft with Dive Anchor toggle for safe reef surveys above Wahgi & Coober Pedy — shields from Kronosaurus ambush.',
      ingredients: { timber: 6, flint_stone: 2 },
      crafted: false,
      isPlaceable: true,
    },
    {
      id: 'resin_torch',
      name: 'Resin Torch / Hand Lantern',
      category: 'tool',
      description: 'Handheld amber-resin flame ([F]) that illuminates dark VIC/TAS polar nights, warms your body, and deters nocturnal Unenlagiines.',
      ingredients: { timber: 1, amber_resin: 1 },
      crafted: false,
    },
    {
      id: 'freshwater_canteen',
      name: 'Freshwater Canteen',
      category: 'tool',
      description: 'Stores 3 clean freshwater sips ([U]) refilled at rivers, Campfire desalination pots, or built Rain Catcher Stills.',
      ingredients: { timber: 2, plant_fiber: 2 },
      crafted: false,
    },
    {
      id: 'polar_parka',
      name: 'Insulated Polar & Cold-Dive Parka',
      category: 'expedition',
      description: 'Weatherproof insulated coat that halves polar windchill in Victoria/Tasmania and doubles safe cold-water dive time in Coober Pedy.',
      ingredients: { plant_fiber: 4, amber_resin: 2 },
      crafted: false,
    },
    // --- Craftable Storage Containers ([C] Craft -> [B] Build -> [E] Open) ---
    {
      id: 'woven_fiber_basket',
      name: 'Woven Fiber Basket (10 Slots)',
      category: 'storage',
      description: 'Starter woven Stick & Fiber basket with 10 storage slots and animated lid. Craft here, then place on terrain or cabin decks in [B] Build Mode.',
      ingredients: { stick: 4, plant_fiber: 6 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'woven_fiber_basket',
      slotCapacity: 10,
    },
    {
      id: 'field_supply_crate',
      name: 'Field Supply Crate (12 Slots)',
      category: 'storage',
      description: 'Sturdy timber expedition crate with 12 storage slots. Craft here, then place on terrain or cabin decks in [B] Build Mode.',
      ingredients: { timber: 4, plant_fiber: 2 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'field_supply_crate',
      slotCapacity: 12,
    },
    {
      id: 'iron_banded_ore_chest',
      name: 'Iron-Banded Ore Chest (24 Slots)',
      category: 'storage',
      description: 'Reinforced steel-strapped expedition chest with 24 storage slots for bulk ore, timber, tools, and rations.',
      ingredients: { timber: 5, scrap_metal: 3, flint_stone: 2 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'iron_banded_ore_chest',
      slotCapacity: 24,
    },
    {
      id: 'fossil_specimen_cabinet',
      name: 'Fossil Specimen Cabinet (30 Slots)',
      category: 'storage',
      description: 'Glass-front paleontology museum cabinet with 30 storage slots for Opalized Specimens, cooked stew, and field gear.',
      ingredients: { timber: 6, scrap_metal: 3, amber_resin: 2 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'fossil_specimen_cabinet',
      slotCapacity: 30,
    },
    // --- Base & Paleontology Camp Decorations ([C] Craft -> [B] Build) ---
    {
      id: 'field_lantern_post',
      name: 'Field Lantern Post',
      category: 'decor',
      description: 'Tall timber post with warm amber-glowing expedition lantern for lighting camps and cabin decks.',
      ingredients: { timber: 2, amber_resin: 1, flint_stone: 1 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'field_lantern_post',
    },
    {
      id: 'paleo_drafting_desk',
      name: 'Paleo Drafting Desk',
      category: 'decor',
      description: 'Field drafting table topped with a rolled Australian stratigraphic chart and rock hammer.',
      ingredients: { timber: 4, plant_fiber: 2, amber_resin: 1 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'paleo_drafting_desk',
    },
    {
      id: 'opal_fossil_display_stand',
      name: 'Opal & Fossil Display Stand',
      category: 'decor',
      description: 'Carved stone-and-timber museum pedestal showcasing a glowing opalized Cretaceous specimen.',
      ingredients: { flint_stone: 3, timber: 2, fossil_bone: 1 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'opal_fossil_display_stand',
    },
    {
      id: 'timber_camp_bench_table',
      name: 'Timber Camp Bench & Table',
      category: 'decor',
      description: 'Rustic camp dining table with twin benches for pairing beside your Campfire & Cooking Pot.',
      ingredients: { timber: 5 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'timber_camp_bench_table',
    },
    {
      id: 'expedition_banner_skull_rack',
      name: 'Expedition Banner & Skull Rack',
      category: 'decor',
      description: 'Weathered STRATA field banner post with mounted prehistoric fossil skull trophy rack.',
      ingredients: { timber: 3, plant_fiber: 3, fossil_bone: 1 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'expedition_banner_skull_rack',
    },
    {
      id: 'sample_barrel_rock_crate',
      name: 'Sample Barrel & Rock Crate',
      category: 'decor',
      description: 'Iron-hooped field barrel paired with a geological core-sample sorting tray.',
      ingredients: { timber: 3, flint_stone: 3 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'sample_barrel_rock_crate',
    },
    // --- New Interactive Cabin Furniture & Deco ([C] Craft -> [B] Build -> [X] Safe Pick Up) ---
    {
      id: 'expedition_lounge_chair',
      name: 'Expedition Lounge Chair & Stool',
      category: 'decor',
      description: 'Cushioned hide & timber field chair with matching stool. Press [E] to sit comfortably and boost passive Stamina recovery!',
      ingredients: { timber: 2, stick: 2, plant_fiber: 2, hide: 1 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'expedition_lounge_chair',
    },
    {
      id: 'paleo_bookshelf',
      name: 'Paleo Bookshelf & Specimen Rack',
      category: 'decor',
      description: 'Tall cabin bookcase stocked with field journals, stratigraphy binders, rock cores, and fossil skull casts.',
      ingredients: { timber: 4, stick: 3, amber_resin: 1 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'paleo_bookshelf',
    },
    {
      id: 'woven_cabin_rug',
      name: 'Woven Pelt & Fiber Cabin Rug',
      category: 'decor',
      description: 'Warm patterned expedition floor rug dyed with Cretaceous herbs. Walks smoothly underfoot on decks or cabin floors.',
      ingredients: { plant_fiber: 4, hide: 2 },
      herbsCost: 1,
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'woven_cabin_rug',
    },
    {
      id: 'potted_fern_planter',
      name: 'Potted Cretaceous Fern Planter',
      category: 'decor',
      description: 'Stone-and-timber indoor planter growing a lush miniature Cretaceous fern frond cluster.',
      ingredients: { timber: 2, flint_stone: 2, fern_spores: 1 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'potted_fern_planter',
    },
    {
      id: 'cabin_gear_table',
      name: 'Cabin Table & Camp Gear Set',
      category: 'decor',
      description: 'Compact rustic cabin side table topped with an expedition enamel field mug and brass compass.',
      ingredients: { timber: 3, stick: 2, scrap_metal: 1 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'cabin_gear_table',
    },
    // --- Solar Power Rig & Interactive Lighting ([C] Craft -> [B] Build -> [E] Toggle) ---
    {
      id: 'solar_panel_rig',
      name: 'Expedition Solar Panel Rig',
      category: 'power',
      description: 'Angled PV solar panel & battery pack powering all solar lights and Drip Sprinklers within 28m. [E] toggles Auto Dusk-to-Dawn vs Always On.',
      ingredients: { scrap_metal: 4, fossil_bone: 2, timber: 2, amber_resin: 2 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'solar_panel_rig',
    },
    {
      id: 'solar_tripod_floodlight',
      name: 'Solar Tripod Floodlight',
      category: 'power',
      description: 'Tall tripod expedition work lamp for farm yards and fort perimeters. [E] cycles Auto-Night / Always On / Off.',
      ingredients: { scrap_metal: 3, stick: 3, amber_resin: 2, fossil_bone: 1 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'solar_tripod_floodlight',
    },
    {
      id: 'cabin_lantern_sconce',
      name: 'Cabin Wall / Ceiling Lantern Sconce',
      category: 'power',
      description: 'Compact cabin light fixture snapping to walls, roofs, posts, or decks. [E] cycles Warm Amber / Crisp White / Off.',
      ingredients: { scrap_metal: 2, timber: 2, amber_resin: 1 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'cabin_lantern_sconce',
    },
    {
      id: 'solar_path_bollard',
      name: 'Solar Path Bollard Light',
      category: 'power',
      description: 'Low solar trail stake light lining garden paths and fort entries; auto-glows at dusk or toggles with [E].',
      ingredients: { stick: 2, scrap_metal: 1, amber_resin: 1 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'solar_path_bollard',
    },
    // --- Craftable Field Weapons & Ammo ([C] Craft -> Hotbar [3]/[4]) ---
    {
      id: 'flint_spear',
      name: 'Flint-Tipped Spear',
      category: 'weapon',
      description: 'Longer-reach resin-lashed flint spear ([3]) with bonus stagger against charging predators & throwable [Hold RMB].',
      ingredients: { stick: 2, flint_stone: 2, plant_fiber: 2, amber_resin: 1 },
      crafted: false,
    },
    {
      id: 'ore_hunting_pike',
      name: 'Ore-Forged Hunting Pike',
      category: 'weapon',
      description: 'Heavy iron-forged polearm ([3]) with extended 5.2m reach, armor-piercing thrust & heavy stagger for tough Cretaceous carnivores.',
      ingredients: { timber: 3, scrap_metal: 3, hide: 2, amber_resin: 1 },
      crafted: false,
    },
    {
      id: 'expedition_field_bow',
      name: 'Expedition Field Bow',
      category: 'weapon',
      description: 'Resin-backed recurve hunting bow ([4]) with crisp aim reticle & reusable arrow pool (+5 starter Flint Arrows).',
      ingredients: { timber: 3, plant_fiber: 3, amber_resin: 1 },
      crafted: false,
    },
    {
      id: 'flint_arrows',
      name: 'Flint Arrows (×6)',
      category: 'weapon',
      description: 'Six knapped flint-tipped field arrows for the [4] Expedition Field Bow (cycle ammo with [R]).',
      ingredients: { stick: 2, flint_stone: 1, plant_fiber: 1 },
      crafted: false,
    },
    {
      id: 'ore_arrows',
      name: 'Ore-Tipped Arrows (×6)',
      category: 'weapon',
      description: 'Six heavy ore-forged bodkin arrows that punch cleanly through predator hide & ankylosaur armor ([4] Bow).',
      ingredients: { stick: 2, scrap_metal: 1, plant_fiber: 1 },
      crafted: false,
    },
    {
      id: 'crystal_desert_halberd',
      name: 'Crystal Desert Halberd ([3])',
      category: 'weapon',
      description: 'Long 5.6m titanium-hafted canyon polearm tipped with a glowing Magma-Sun Crystal blade for devastating melee thrusts.',
      ingredients: { titanium_bauxite_ore: 3, magma_sun_crystal: 1, stick: 3 },
      crafted: false,
    },
    {
      id: 'crystal_magnum_rifle',
      name: 'Crystal-Core Magnum Rifle ([8])',
      category: 'weapon',
      description: 'High-velocity titanium ballistic rifle chambered in Amber-Quartz magnum slugs (+6 starter rounds · [RMB] crystal optic zoom).',
      ingredients: { titanium_bauxite_ore: 4, scrap_metal: 3, amber_quartz_crystal: 2, coal_ore: 2 },
      crafted: false,
    },
    {
      id: 'magnum_ammo',
      name: 'Crystal Magnum Rounds (×6)',
      category: 'weapon',
      description: 'Six heavy armor-piercing Amber-Quartz & steel magnum cartridges for the [8] Crystal-Core Magnum Rifle.',
      ingredients: { scrap_metal: 1, amber_quartz_crystal: 1, coal_ore: 1 },
      crafted: false,
    },
    {
      id: 'cave_blackpowder_magnum_ammo',
      name: 'Cave-Mineral Magnum Rounds (×8)',
      category: 'weapon',
      description: 'Eight high-pressure obsidian & blackpowder cartridges smelted from Sulfur, Saltpeter & Obsidian shards for [8] Crystal Magnum.',
      ingredients: { sulfur_ore: 1, saltpeter_ore: 1, obsidian_shard: 1 },
      crafted: false,
    },
    // --- Prehistoric Carcass Clade Drop Recipes (Craftable from harvested fauna drops!) ---
    {
      id: 'claw_fletched_arrows',
      name: 'Predator-Claw Fletched Arrows (×8)',
      category: 'weapon',
      description: 'Eight razor-tipped arrows balanced with Sharp Claws/Fangs & Stick shafts ([4] Field Bow · Fletched Tier).',
      ingredients: { sharp_claws_fangs: 2, stick: 2, plant_fiber: 1 },
      crafted: false,
    },
    {
      id: 'ivory_flint_spear_bundle',
      name: 'Ivory-Pointed Throwing Spears (×3)',
      category: 'weapon',
      description: 'Three dense Pleistocene Ivory & Hide-bound spears ([3] Slot) with superior penetration and bone durability.',
      ingredients: { ivory_tusk_shards: 2, stick: 3, hide: 1 },
      crafted: false,
    },
    {
      id: 'venom_heavy_tranq_darts',
      name: 'Venom-Potent Heavy Tranq Darts (×5)',
      category: 'weapon',
      description: 'Five high-potency sedation darts brewed from Arthropod/Scorpion Venom Glands & Chitin needles ([6] Tranq Rifle · Heavy Tier).',
      ingredients: { venom_gland: 1, chitin_shell: 1, scrap_metal: 1 },
      crafted: false,
    },
    {
      id: 'fur_lined_expedition_parka',
      name: 'Mammoth-Fur Lined Polar Parka',
      category: 'expedition',
      description: 'Heavy arctic pelt coat sewn from Thick Fur Pelt & Hide — unlocks full Polar Parka cold protection & cold-dive endurance.',
      ingredients: { thick_fur_pelt: 3, hide: 2, plant_fiber: 2 },
      crafted: false,
    },
    {
      id: 'blubber_resin_torch',
      name: 'Marine Blubber Oil Torch',
      category: 'tool',
      description: 'Long-burning lantern torch fueled with refined Marine Blubber Oil ([F] Toggle) — radiates warmth & wards off night stalkers.',
      ingredients: { blubber_oil: 2, stick: 2 },
      crafted: false,
    },
    {
      id: 'armor_plate_fort_bricks',
      name: 'Osteoderm Armor Masonry (×4)',
      category: 'fort',
      description: 'Reinforce 4 Cut Stone Bricks from Ceratopsian/Ankylosaur Armor Plate Shards & Fossil Bone for fort walls.',
      ingredients: { armor_plate_shards: 2, fossil_bone: 2, plant_fiber: 1 },
      crafted: false,
    },
    {
      id: 'chitin_composite_rebar',
      name: 'Chitin-Laminated Rebar Frames (×4)',
      category: 'fort',
      description: 'Forge 4 lightweight high-tensile Rebar Frames from Arthropleura/Eurypterid Chitin Shell & Scrap Metal.',
      ingredients: { chitin_shell: 3, scrap_metal: 2 },
      crafted: false,
    },
    // --- Expanded Cretaceous Farming Structures ([C] Craft -> [B] Build -> [E] Interact) ---
    {
      id: 'timber_garden_plot',
      name: 'Timber Raised Garden Plot',
      category: 'farming',
      description: 'Snaps onto terrain or Timber Decks. Plant Lovellea Seeds, Fern Spores, Horsetails, or Podocarp Cuttings ([E]) and water or fertilize!',
      ingredients: { timber: 4, flint_stone: 2, plant_fiber: 2 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'timber_garden_plot',
    },
    {
      id: 'deep_orchard_planter',
      name: 'Deep Timber Orchard Planter',
      category: 'farming',
      description: 'Large deep-bed wooden orchard box required for dwarf Ginkgo wintonensis saplings and Cycad Palm rosettes (also fits Lovellea & Podocarp).',
      ingredients: { timber: 4, stick: 3, flint_stone: 3, plant_fiber: 2 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'deep_orchard_planter',
    },
    {
      id: 'aquatic_hydro_trough',
      name: 'Aquatic Hydro-Trough Basin',
      category: 'farming',
      description: 'Resin-sealed shallow water trough that stays continuously watered for Aquatic Lotus Tubers and Phyllotheca Horsetails!',
      ingredients: { timber: 4, flint_stone: 3, amber_resin: 2 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'aquatic_hydro_trough',
    },
    {
      id: 'timber_compost_bin',
      name: 'Timber Compost Bin',
      category: 'farming',
      description: 'Press [E] to drop surplus Fiber, Herbs, Berries, or Stick inside — converts organics into Paleo Fertilizer (2× faster crop growth + bonus yield!).',
      ingredients: { timber: 3, stick: 3, plant_fiber: 3 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'timber_compost_bin',
    },
    {
      id: 'rainwater_catcher_barrel',
      name: 'Rainwater Catcher Barrel',
      category: 'farming',
      description: 'Collects fresh H₂O passively (3× faster during rainstorms!). Press [E] to refill hydration, Canteen, or gather water for crops & cooking.',
      ingredients: { timber: 3, scrap_metal: 2, amber_resin: 2 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'rainwater_catcher_barrel',
    },
    {
      id: 'solar_drip_sprinkler',
      name: 'Solar Garden Drip Sprinkler',
      category: 'farming',
      description: 'When within 28m of an Expedition Solar Panel Rig, automatically keeps all Farm Plots within 12m watered with a gentle mist!',
      ingredients: { scrap_metal: 3, timber: 2, amber_resin: 2, fossil_bone: 1 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'solar_drip_sprinkler',
    },
    // --- Passive Aquatic Fishing Traps ([C] Craft -> [B] Build -> [E] Collect -> [X] Pick Up) ---
    {
      id: 'woven_fish_trap',
      name: 'Woven River Funnel Fish Trap',
      category: 'farming',
      description: 'Conical woven river-weir basket placed in shallow water (0.2m–2.5m depth). Passively catches Metaceratodus lungfish, Koonwarria & needle-gar; [E] Collects.',
      ingredients: { stick: 4, plant_fiber: 5, flint_stone: 2 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'woven_fish_trap',
    },
    {
      id: 'iron_reef_trap',
      name: 'Iron-Wire Deep Reef Trap',
      category: 'farming',
      description: 'Weighted iron-wire cage placed in deeper water (1.0m–8.0m depth). Passively catches Flindersichthys, marine fishes & rare shells/opal/fossil bits; [E] Collects.',
      ingredients: { scrap_metal: 3, timber: 3, plant_fiber: 3 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'iron_reef_trap',
    },
    // --- Fort Building Materials & Fortified Architecture ([C] Craft -> [B] Build) ---
    {
      id: 'cut_stone_bricks',
      name: 'Cut Stone Bricks (×2)',
      category: 'fort',
      description: 'High-durability dressed masonry bricks mortared with amber resin — core material for Fort Walls, Gatehouses & Bastions.',
      ingredients: { flint_stone: 3, amber_resin: 1 },
      crafted: false,
    },
    {
      id: 'iron_braced_timber',
      name: 'Iron-Braced Timber (×2)',
      category: 'fort',
      description: 'Heavy iron-strapped structural timber beams forged for Fort Gatehouses and Watchtower lookout frames.',
      ingredients: { timber: 2, stick: 2, scrap_metal: 2 },
      crafted: false,
    },
    {
      id: 'fort_gatehouse',
      name: 'Fortified Stone & Iron Gatehouse',
      category: 'fort',
      description: 'Tall arched compound gate with smooth animated swinging DOUBLE GATE DOORS ([E] open/close; blocks aggressive carnivores when shut!).',
      ingredients: { cut_stone_bricks: 4, iron_braced_timber: 3 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'fort_gatehouse',
    },
    {
      id: 'fort_crenellated_wall',
      name: 'Crenellated Stone Fort Wall',
      category: 'fort',
      description: 'Thick defensive masonry perimeter wall crowned with battlements for protecting your homestead against apex predators.',
      ingredients: { cut_stone_bricks: 3, scrap_metal: 2 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'fort_crenellated_wall',
    },
    {
      id: 'fort_watchtower',
      name: 'Fort Watchtower & Stairs',
      category: 'fort',
      description: 'Elevated two-level lookout platform with protective battlements & climbable timber stairs — ideal high ground for the [4] Field Bow!',
      ingredients: { iron_braced_timber: 3, timber: 4, stick: 4 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'fort_watchtower',
    },
    {
      id: 'fort_embrasure_wall',
      name: 'Fort Embrasure Wall with Shutter',
      category: 'fort',
      description: 'Armored stone defensive wall featuring an [E]-toggleable iron shooting-window shutter for firing arrows from cover.',
      ingredients: { cut_stone_bricks: 3, timber: 2, scrap_metal: 2 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'fort_embrasure_wall',
    },
    {
      id: 'fort_bastion_pillar',
      name: 'Stone Bastion Pillar & Rampart',
      category: 'fort',
      description: 'Sturdy masonry corner tower with elevated walkable rampart parapet connecting adjacent fort walls.',
      ingredients: { cut_stone_bricks: 3, timber: 2 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'fort_bastion_pillar',
    },
    // --- Fort & Expedition Deco Props ([C] Craft -> [B] Build) ---
    {
      id: 'mounted_fossil_skull_crest',
      name: 'Mounted Fossil Skull Crest',
      category: 'fort',
      description: 'Trophy dinosaur skull crest mounted on a hide-wrapped timber plaque for fort gatehouses or cabin walls.',
      ingredients: { flint_stone: 2, hide: 1, amber_resin: 1, timber: 2 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'mounted_fossil_skull_crest',
    },
    {
      id: 'fort_weapon_rack',
      name: 'Fort Weapon & Gear Wall Rack',
      category: 'fort',
      description: 'Armory display rack stocked with spare flint spears, rock hammers, and fletched arrows.',
      ingredients: { timber: 3, stick: 3, scrap_metal: 2 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'fort_weapon_rack',
    },
    {
      id: 'weather_radio_mast',
      name: 'Expedition Weather & Radio Mast',
      category: 'fort',
      description: 'Tall spinning cup-anemometer & opal transceiver antenna mast built for fort roofs and watchtowers.',
      ingredients: { scrap_metal: 3, stick: 3, fossil_bone: 1, amber_resin: 1 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'weather_radio_mast',
    },
    {
      id: 'iron_fire_brazier',
      name: 'Iron Fire Brazier',
      category: 'fort',
      description: 'Tall glowing fort torch & iron coal brazier toggleable with [E] — radiates warm light using the pooled PointLight system.',
      ingredients: { scrap_metal: 3, flint_stone: 2, timber: 2, amber_resin: 1 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'iron_fire_brazier',
    },
    {
      id: 'stone_gabion_banner',
      name: 'Stone Gabion & Pennant Banner',
      category: 'fort',
      description: 'Rugged wire-bound rock gabion barrier paired with a gently swaying STRATA expedition pennant flag.',
      ingredients: { flint_stone: 3, plant_fiber: 2, stick: 2, hide: 1 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'stone_gabion_banner',
    },
    // --- Castle Architecture, Rooms, Arches & Pillars ([C] Craft -> [B] Build) ---
    {
      id: 'castle_flagstone_floor',
      name: 'Castle Flagstone Room Tile',
      category: 'castle',
      description: 'Broad dressed-limestone & slate floor slab snapping edge-to-edge on terrain, Timber Decks, or Flagstone floors.',
      ingredients: { cut_stone_bricks: 2, flint_stone: 2 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'castle_flagstone_floor',
    },
    {
      id: 'castle_stone_archway',
      name: 'Grand Stone Castle Archway',
      category: 'castle',
      description: 'Tall Romanesque-Gothic dressed stone arch with carved keystone and open walk-through span; snaps cleanly between walls & pillars.',
      ingredients: { cut_stone_bricks: 3, timber: 1 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'castle_stone_archway',
    },
    {
      id: 'castle_fluted_pillar',
      name: 'Carved Fluted Stone Pillar',
      category: 'castle',
      description: 'Tall fluted stone column (2.8m) with stepped plinth base and corbelled capital for vaulted naves and great halls.',
      ingredients: { cut_stone_bricks: 2, flint_stone: 2 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'castle_fluted_pillar',
    },
    {
      id: 'castle_vaulted_wall',
      name: 'Castle Vaulted Wall',
      category: 'castle',
      description: 'Tall dressed-ashlar castle room wall with carved dado wainscoting and vertical pilasters; provides full interior shelter.',
      ingredients: { cut_stone_bricks: 3, flint_stone: 1 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'castle_vaulted_wall',
    },
    {
      id: 'castle_opal_lancet_window',
      name: 'Castle Opal Rose / Lancet Window',
      category: 'castle',
      description: 'Pointed stone lancet & rose tracery wall inlaid with translucent stained amber, cobalt, and emerald Cretaceous opal panes.',
      ingredients: { cut_stone_bricks: 3, scrap_metal: 2 },
      opalCost: 1,
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'castle_opal_lancet_window',
    },
    {
      id: 'castle_timber_vault_ceiling',
      name: 'Castle Timber-Vault Ceiling',
      category: 'castle',
      description: 'High beamed vaulted room ceiling & walkable upper floor deck; supports hanging chandeliers and shelters rooms below.',
      ingredients: { cut_stone_bricks: 2, timber: 3, iron_braced_timber: 1 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'castle_timber_vault_ceiling',
    },
    {
      id: 'castle_stone_staircase',
      name: 'Castle Stone Staircase',
      category: 'castle',
      description: 'Stepped dressed-stone staircase with carved balustrades ascending smoothly to upper castle floors & bell towers.',
      ingredients: { cut_stone_bricks: 4, flint_stone: 2, iron_braced_timber: 1 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'castle_stone_staircase',
    },
    // --- Chapel Pews, Altar, Chandeliers & Great Hall Furniture ([C] Craft -> [B] Build) ---
    {
      id: 'carved_oak_church_pew',
      name: 'Carved Oak Church Pew',
      category: 'castle',
      description: 'Long dark-oak chapel bench pew with gothic arched ends and crimson runner. Press [E] to sit comfortably (+2.4× Stamina Regen).',
      ingredients: { timber: 3, stick: 2, amber_resin: 1, plant_fiber: 2 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'carved_oak_church_pew',
    },
    {
      id: 'castle_stone_lectern',
      name: 'Carved Stone Lectern / Altar Stand',
      category: 'castle',
      description: 'Ornate stepped limestone pedestal holding an open field chronicle, glowing beeswax candle, and faceted opal crest.',
      ingredients: { cut_stone_bricks: 2, timber: 2 },
      opalCost: 1,
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'castle_stone_lectern',
    },
    {
      id: 'iron_candle_chandelier',
      name: 'Wrought-Iron Candle Chandelier',
      category: 'castle',
      description: 'Suspended forged-iron wheel chandelier snapping beneath vaulted ceilings or arches; [E] toggles warm flickering candlelight.',
      ingredients: { scrap_metal: 3, amber_resin: 2, timber: 1 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'iron_candle_chandelier',
    },
    {
      id: 'iron_candle_sconce',
      name: 'Wrought-Iron Candle Wall Sconce',
      category: 'castle',
      description: 'Wall-mounted Gothic iron bracket sconce snapping onto castle walls or pillars; [E] toggles warm flickering candlelight.',
      ingredients: { scrap_metal: 2, amber_resin: 1, timber: 1 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'iron_candle_sconce',
    },
    {
      id: 'grand_banquet_table',
      name: 'Grand Banquet Table',
      category: 'castle',
      description: 'Long carved dark-oak hall dining table dressed with a crimson-ochre cloth runner, goblets, and brass candlesticks.',
      ingredients: { timber: 4, plant_fiber: 2, hide: 1 },
      herbsCost: 1,
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'grand_banquet_table',
    },
    {
      id: 'woven_hall_tapestry',
      name: 'Woven Hall Tapestry',
      category: 'castle',
      description: 'Tall vertical ceremonial heraldic wall tapestry woven in amber, deep teal, and crimson; snaps flush to castle & cabin walls.',
      ingredients: { plant_fiber: 3, hide: 1, stick: 2 },
      herbsCost: 1,
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'woven_hall_tapestry',
    },
    // --- Base Defense Traps & Perimeter Protection ([C] Craft -> [B] Build) ---
    {
      id: 'spike_barricade',
      name: 'Sharpened Spike Barricade',
      category: 'defense',
      description: 'Low defensive palisade wall with outward-angled flint stakes; blocks predators and deals thorn damage + knockback on lunges.',
      ingredients: { stick: 4, flint_stone: 3, plant_fiber: 2 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'spike_barricade',
    },
    {
      id: 'ore_jaw_trap',
      name: 'Ore Snare / Jaw Trap',
      category: 'defense',
      description: 'Ground foothold trap that snaps shut on hostile carnivores (45 burst dmg + 5s immobilize). Peaceful creatures stay safe; [E] to re-arm.',
      ingredients: { scrap_metal: 3, timber: 2, amber_resin: 1 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'ore_jaw_trap',
    },
    {
      id: 'sonic_repellent_beacon',
      name: 'Sonic Perimeter Repellent Beacon',
      category: 'defense',
      description: 'Amber-pulsing camp boundary mast projecting a 22m Safe Sanctuary Radius that causes wild predators to steer around your base.',
      ingredients: { timber: 3, scrap_metal: 2, amber_resin: 2, fossil_bone: 1 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'sonic_repellent_beacon',
    },
    // --- Metal-Rebar Houses & Upgraded Traps ([C] Craft -> [B] Build) ---
    {
      id: 'metal_rebar_frame',
      name: 'Reinforced Metal Rebar Frame (×3)',
      category: 'fort',
      description: 'Smelted Titanium-Bauxite & scrap steel rebar truss beams (×3) — core structural frame for Rebar Houses & Canyon Traps.',
      ingredients: { titanium_bauxite_ore: 2, scrap_metal: 2, coal_ore: 1 },
      crafted: false,
    },
    {
      id: 'rebar_foundation_slab',
      name: 'Rebar Sandstone Foundation Slab',
      category: 'fort',
      description: 'Heavy brushed-steel Rebar & Sandstone Slate desert house foundation with elevated canyon footings.',
      ingredients: { sandstone_slate: 3, metal_rebar_frame: 1 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'rebar_foundation_slab',
    },
    {
      id: 'rebar_sandstone_wall',
      name: 'Rebar Reinforced Sandstone Wall',
      category: 'fort',
      description: 'Bolted Sandstone Slate & Metal-Rebar exterior desert wall providing thermal heat insulation and predator resistance.',
      ingredients: { sandstone_slate: 3, metal_rebar_frame: 1 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'rebar_sandstone_wall',
    },
    {
      id: 'rebar_sandstone_roof',
      name: 'Rebar Insulated Roof Canopy',
      category: 'fort',
      description: 'Reflective Rebar-trussed sandstone roof slab shielding interior rooms from desert sun and heat.',
      ingredients: { sandstone_slate: 3, metal_rebar_frame: 1 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'rebar_sandstone_roof',
    },
    {
      id: 'rebar_blast_door',
      name: 'Rebar Sliding Blast Door',
      category: 'fort',
      description: 'Heavy bolted Rebar compound door frame with animated steel-ribbed door ([E] Open/Close) for fortified desert outposts.',
      ingredients: { sandstone_slate: 2, metal_rebar_frame: 2, scrap_metal: 2 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'rebar_blast_door',
    },
    {
      id: 'rebar_reinforced_window',
      name: 'Rebar Amber-Glass Window Wall',
      category: 'fort',
      description: 'Sandstone & Rebar wall fitted with heat-shielded Amber-Quartz louvre shutters ([E] Open/Close).',
      ingredients: { sandstone_slate: 2, metal_rebar_frame: 1, amber_quartz_crystal: 1 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'rebar_reinforced_window',
    },
    {
      id: 'rebar_razor_barricade',
      name: 'Rebar Razor Perimeter Barricade',
      category: 'defense',
      description: 'Upgraded steel Rebar defensive barricade with serrated titanium cross-blades that shred lunging predators.',
      ingredients: { metal_rebar_frame: 2, scrap_metal: 2, stick: 2 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'rebar_razor_barricade',
    },
    {
      id: 'rebar_snap_clamp_trap',
      name: 'Rebar Heavy Snap-Clamp Trap',
      category: 'defense',
      description: 'Titanium-spring Rebar clamp trap dealing 85 burst damage + 7s heavy immobilize to charging carnivores ([E] Re-arm).',
      ingredients: { metal_rebar_frame: 1, titanium_bauxite_ore: 2, amber_resin: 1 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'rebar_snap_clamp_trap',
    },
    {
      id: 'crystal_thermal_pylon',
      name: 'Crystal Thermal-Arc Defense Pylon',
      category: 'defense',
      description: 'Glowing Magma-Sun & Amber-Quartz Rebar pylon that repels predators and zaps intruders within 14m using a pooled thermal arc.',
      ingredients: { titanium_bauxite_ore: 2, amber_quartz_crystal: 2, magma_sun_crystal: 1, metal_rebar_frame: 1 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'crystal_thermal_pylon',
    },
    // --- BETA LAB v1.2 EXPERIMENTAL PROTOTYPES ---
    {
      id: 'dna_sequencer_bench',
      name: 'Field DNA Sequencer Workbench',
      category: 'beta_lab',
      description: 'Placeable [B] bio-lab station ([E] Sequence) that refines Amber Resin, Fossil Bone & Venom/Chitin into Bio-Taming Kibble and Apex Scent Lures.',
      ingredients: { scrap_metal: 2, amber_quartz_crystal: 1, amber_resin: 2, timber: 2 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'dna_sequencer_bench',
    },
    {
      id: 'seismic_sonar_pod',
      name: 'Seismic & Acoustic Sonar Pod',
      category: 'beta_lab',
      description: 'Enables the compact corner HUD Sonar Ring tracking predators, dinosaur nests, and rare ore/crystal outcrops within 90m plus storm alerts.',
      ingredients: { scrap_metal: 2, amber_quartz_crystal: 1, flint_stone: 2 },
      crafted: false,
    },
    {
      id: 'grapple_hook',
      name: 'Kinetic Cliff Grapple Hook',
      category: 'beta_lab',
      description: 'Press [9] to equip a cliff-climbing grapple tether (≤32m range) that zips safely up canyon ledges, mesas & watchtowers.',
      ingredients: { scrap_metal: 3, plant_fiber: 4, titanium_bauxite_ore: 1 },
      crafted: false,
    },
    {
      id: 'thermal_recon_visor',
      name: 'Thermal Night-Vision Visor',
      category: 'beta_lab',
      description: 'Press [N] to toggle emerald/amber thermal goggles illuminating wildlife & ore veins in darkness, caves, and blizzards.',
      ingredients: { amber_quartz_crystal: 1, obsidian_shard: 2, scrap_metal: 2 },
      crafted: false,
    },
    {
      id: 'micro_recon_drone',
      name: 'Micro Recon Scout Drone',
      category: 'beta_lab',
      description: 'Press [Y] to deploy or recall a tethered scout drone (≤150m) for aerial canyon recon & remote [5] Bio-Scans.',
      ingredients: { titanium_bauxite_ore: 2, scrap_metal: 3, amber_resin: 1 },
      crafted: false,
    },
    {
      id: 'bio_taming_kibble',
      name: 'Bio-Taming Kibble (×2)',
      category: 'beta_lab',
      description: 'High-nutrition amber-infused dinosaur ration granting 2× taming efficiency and instant calming when fed via [E].',
      ingredients: { amber_resin: 1, fossil_bone: 1, plant_fiber: 2 },
      crafted: false,
    },
    {
      id: 'apex_scent_lure',
      name: 'Apex Scent Lure (×2)',
      category: 'beta_lab',
      description: 'Pheromone-stabilized carnivore attractant & sedation booster (2× taming/calming efficiency; apply with [E]).',
      ingredients: { venom_gland: 1, chitin_shell: 1, amber_resin: 1 },
      crafted: false,
    },
    // --- Expedition Field Bunk, Apothecary Mortar & Bio-Dome Greenhouse ---
    {
      id: 'field_bunk',
      name: 'Expedition Field Bunk',
      category: 'camp',
      description: 'Timber & pelt field cot placeable via [B] inside shelters or camps. Press [E] to open the Time-of-Day Rest Dial (Dawn/Midday/Dusk), restore HP/Stamina/Warmth & advance farm plots.',
      ingredients: { timber: 4, hide: 2 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'field_bunk',
    },
    {
      id: 'apothecary_mortar',
      name: 'Apothecary Mortar',
      category: 'camp',
      description: 'Carved stone & quartz mortar station placeable via [B]. Press [E] to brew Prehistoric Remedies (Poultice, Antivenom, Hearth Broth, Focus Tonic). +35% bonus yield inside a Bio-Dome!',
      ingredients: { flint_stone: 3, amber_quartz_crystal: 1, timber: 2 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'apothecary_mortar',
    },
    {
      id: 'bio_dome_greenhouse',
      name: 'Bio-Dome Greenhouse Frame',
      category: 'farming',
      description: 'Geodesic steel & glass greenhouse shelter placeable via [B]. Accelerates enclosed Farm Plot crop growth by 2× and grants Apothecary Mortars a 35% chance for +1 bonus remedy!',
      ingredients: { scrap_metal: 4, timber: 4, amber_quartz_crystal: 1 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'bio_dome_greenhouse',
    },
    // --- Phase 1 Boreal Conifer & Ginkgo Specialized Architecture & Stations ---
    {
      id: 'ginkgo_nut_oil_press',
      name: 'Pressed Ginkgo Nut Oil (×2)',
      category: 'camp',
      description: 'Cold-press 3 Ginkgo Seeds with 1 Stick to extract 2 bottles of amber Ginkgo Nut Oil for lanterns & wood sealing.',
      ingredients: { ginkgo_seeds: 3, stick: 1 },
      crafted: false,
    },
    {
      id: 'redwood_swamp_stilt_deck',
      name: 'Redwood Swamp Stilt Foundation',
      category: 'camp',
      description: 'Elevated rot-resistant redwood heartwood pilings snapping cleanly to peat mudflats & shallow water edges (-0.6m to +2m).',
      ingredients: { redwood_heartwood: 3, timber: 2 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'redwood_swamp_stilt_deck',
    },
    {
      id: 'cedar_shingle_pitched_roof',
      name: 'Cedar-Shingle Pitched Roof',
      category: 'camp',
      description: 'Weatherproof split-bark shingle pitched roof with Czekanowskia needle thatch ridge that blocks rain/snow chill.',
      ingredients: { cedar_shingle_bark: 3, stick: 2, czekanowskia_thatch: 2 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'cedar_shingle_pitched_roof',
    },
    {
      id: 'polar_larch_cabin_wall',
      name: 'Polar Larch Insulated Cabin Wall',
      category: 'camp',
      description: 'Thick high-latitude larch log wall caulked with amber resin & fiber; grants shelter and radiates nearby thermal warmth.',
      ingredients: { larch_polar_timber: 3, amber_resin: 1, plant_fiber: 2 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'polar_larch_cabin_wall',
    },
    {
      id: 'ginkgo_oil_lantern',
      name: 'Ginkgo-Oil Field Beacon Lantern',
      category: 'decor',
      description: 'Warm amber Ginkgo-Oil beacon lantern ([E] toggle); casts a golden perimeter glow over misty northern camps.',
      ingredients: { ginkgo_nut_oil: 2, scrap_metal: 1, stick: 2 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'ginkgo_oil_lantern',
    },
    {
      id: 'conifer_curing_rack',
      name: 'Resin & Bark Curing Rack',
      category: 'camp',
      description: 'Drying A-frame station ([E]) pressing Ginkgo Seeds + Sticks into Ginkgo Nut Oil & Amber Resin.',
      ingredients: { cedar_shingle_bark: 2, czekanowskia_thatch: 2, stick: 3 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'conifer_curing_rack',
    },
    {
      id: 'boreal_sapling_planter',
      name: 'Cold-Frame Boreal Sapling Planter',
      category: 'farming',
      description: 'Insulated larch & redwood nursery bed ([E]) tuned for growing Ginkgo, Dawn Redwood & Polar Larch saplings in cool biomes.',
      ingredients: { larch_polar_timber: 2, redwood_heartwood: 2, paleo_fertilizer: 1 },
      crafted: false,
      isPlaceable: true,
      buildPieceId: 'boreal_sapling_planter',
    },
  ];

  public worldNodes: Map<string, WorldResourceNode> = new Map();
  public placedProps: Map<string, PlacedProp> = new Map();
  public craftedKits: Record<string, number> = {};
  private propCounter = 1;
  private ownedMaterials: THREE.Material[] = [];
  private campCenter = { x: 0, z: 0 };

  // Active flying signal flares (frighten stalking predators within 38m!)
  private activeFlares: { mesh: THREE.Group; light: THREE.PointLight; velocityY: number; life: number; groundX: number; groundZ: number }[] = [];
  // Active deployed Bio-Acoustic Lures (distract predators & draw peaceful herbivores for 35s!)
  private activeLures: { id: string; mesh: THREE.Group; pulseCube: THREE.Mesh; light: THREE.PointLight; x: number; z: number; life: number }[] = [];

  constructor(scene: THREE.Scene, campCenter: { x: number; z: number } = { x: 0, z: 0 }) {
    this.scene = scene;
    this.campCenter = { x: campCenter.x, z: campCenter.z };
    this.loadCraftedKits();
    this.seedCrashSiteResourceNodes();
  }

  private loadCraftedKits(): void {
    try {
      const raw = window.localStorage.getItem('strata_crafted_build_kits_v1');
      if (!raw) return;
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      if (parsed && typeof parsed === 'object') {
        const clean: Record<string, number> = {};
        for (const [k, v] of Object.entries(parsed)) {
          if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
            clean[k] = Math.floor(v);
          }
        }
        this.craftedKits = clean;
      }
    } catch {
      // Ignore storage errors
    }
  }

  private saveCraftedKits(): void {
    try {
      window.localStorage.setItem('strata_crafted_build_kits_v1', JSON.stringify(this.craftedKits));
    } catch {
      // Ignore storage errors
    }
  }

  public getKitCount(buildPieceId: string): number {
    return this.craftedKits[buildPieceId] ?? 0;
  }

  public consumeKit(buildPieceId: string): boolean {
    const count = this.craftedKits[buildPieceId] ?? 0;
    if (count <= 0) return false;
    if (count === 1) {
      delete this.craftedKits[buildPieceId];
    } else {
      this.craftedKits[buildPieceId] = count - 1;
    }
    this.saveCraftedKits();
    return true;
  }

  public refundKit(buildPieceId: string): void {
    this.craftedKits[buildPieceId] = (this.craftedKits[buildPieceId] ?? 0) + 1;
    this.saveCraftedKits();
  }

  public addCraftedKit(kitId: string, qty = 1): void {
    if (qty <= 0) return;
    this.craftedKits[kitId] = (this.craftedKits[kitId] ?? 0) + Math.floor(qty);
    this.saveCraftedKits();
  }

  private addBox(
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    pos: [number, number, number],
    rot: [number, number, number],
    mat: THREE.Material
  ): THREE.Mesh {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(pos[0], pos[1], pos[2]);
    m.rotation.set(rot[0], rot[1], rot[2]);
    m.castShadow = false;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  // ==========================================
  // SEED STRICT BLOCKBENCH RESOURCE NODES
  // ==========================================
  private seedCrashSiteResourceNodes() {
    const scrapMat = AssetCache.getPixelPaintMaterial('#96a6b0', 0.36, 0.72);
    const rivetMat = AssetCache.getPixelPaintMaterial('#485259', 0.45, 0.65);
    const flintMat = AssetCache.getPixelPaintMaterial('#5e4336', 0.88, 0.08);
    const chertMat = AssetCache.getPixelPaintMaterial('#7d5a47', 0.84, 0.06);

    const isEdiacaran = getActiveRegion() === 'ediacaran_nilpena';

    const cx = this.campCenter.x;
    const cz = this.campCenter.z;

    // 1. Scrap Metal & Riveted Aluminum Panels near Base Camp / Plane (skipped in Ediacaran Time-Gate Tidal Bar)
    for (let i = 0; i < (isEdiacaran ? 0 : 6); i++) {
      const ang = (i / 6) * Math.PI * 2 + 0.3;
      const dist = 6 + (i % 3) * 2.8;
      const x = cx + Math.cos(ang) * dist;
      const z = cz + Math.sin(ang) * dist;
      const g = RealTerrainDEM.sampleFivePointGround(x, z, 0.55);
      const waterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(x, z);
      if (g.maxSlope > 0.30 || g.minEdgeY < waterY + 0.15) continue;

      const embedOffset = -0.12;
      const group = new THREE.Group();
      group.position.set(x, g.minEdgeY + embedOffset, z);
      group.rotation.y = i * 1.1;
      group.userData.sampleRadius = 0.55;
      group.userData.embedOffset = embedOffset;
      this.addBox(group, 0.82, 0.20, 0.64, [0, 0.14, 0], [0.12, 0, -0.08], scrapMat);
      this.addBox(group, 0.48, 0.24, 0.36, [0.14, 0.26, -0.08], [-0.15, 0.4, 0.1], rivetMat);
      bakeStaticGroupToAtlasMesh('basecamp_scrap_node', group, {
        forceCastShadow: false,
        forceReceiveShadow: true,
        namePrefix: 'Basecamp_ScrapNode',
      });
      group.name = 'Basecamp_ResourceNode';
      this.scene.add(group);

      const id = `node_scrap_${i}`;
      this.worldNodes.set(id, {
        id,
        type: 'scrap_metal',
        name: 'Expedition Ore & Alloy Scrap',
        position: new THREE.Vector3(x, g.centerY + 0.15, z),
        mesh: group,
        respawnTime: 0,
        isHarvested: false,
      });
    }

    // 2. Ironstone Nodules & Chert Outcrops along gentle benches (5-point maxSlope <= 0.30, embedded -0.38m into minEdgeY)
    for (let i = 0; i < 6; i++) {
      let offX = 18 + Math.sin(i * 1.5) * 12;
      let offZ = 14 + Math.cos(i * 1.5) * 12;
      let x = cx + offX;
      let z = cz + offZ;
      let g = RealTerrainDEM.sampleFivePointGround(x, z, 0.68);
      if (g.maxSlope > 0.30) {
        offX *= 0.45;
        offZ *= 0.45;
        x = cx + offX;
        z = cz + offZ;
        g = RealTerrainDEM.sampleFivePointGround(x, z, 0.68);
      }
      if (g.maxSlope > 0.30) {
        offX *= 0.55;
        offZ *= 0.55;
        x = cx + offX;
        z = cz + offZ;
        g = RealTerrainDEM.sampleFivePointGround(x, z, 0.68);
      }
      const waterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(x, z);
      if (g.maxSlope > 0.30 || g.minEdgeY < waterY + 0.15) continue;

      const embedOffset = -0.38;
      const group = new THREE.Group();
      group.position.set(x, g.minEdgeY + embedOffset, z);
      group.rotation.y = i * 0.9;
      group.userData.sampleRadius = 0.68;
      group.userData.embedOffset = embedOffset;
      // Extended deep base (-0.12 local -> -0.50m world below minEdgeY) so zero outcrops ever float on slopes
      this.addBox(group, 0.86, 0.64, 0.76, [0, 0.22, 0], [0, 0.2, 0], flintMat);
      this.addBox(group, 0.50, 0.38, 0.46, [0.16, 0.52, -0.1], [0.12, 0.7, -0.08], chertMat);
      this.addBox(group, 0.40, 0.32, 0.40, [-0.22, 0.40, 0.16], [-0.1, -0.4, 0.12], flintMat);
      bakeStaticGroupToAtlasMesh('basecamp_flint_node', group, {
        forceCastShadow: false,
        forceReceiveShadow: true,
        namePrefix: 'Basecamp_FlintNode',
      });
      group.name = 'Basecamp_ResourceNode';
      this.scene.add(group);

      const id = `node_flint_${i}`;
      this.worldNodes.set(id, {
        id,
        type: 'flint_stone',
        name: 'Ironstone Nodules & Chert',
        position: new THREE.Vector3(x, g.centerY + 0.18, z),
        mesh: group,
        respawnTime: 0,
        isHarvested: false,
      });
    }

    // 3. Seasoned Driftwood & Conifer Branch Bundles near Base Camp for immediate starter Wood
    const woodMat = AssetCache.getPixelPaintMaterial('#7c5333', 0.88, 0.03);
    const barkMat = AssetCache.getPixelPaintMaterial('#543721', 0.90, 0.02);
    for (let i = 0; i < (isEdiacaran ? 0 : 4); i++) {
      const ang = (i / 4) * Math.PI * 2 + 0.85;
      const dist = 8.5 + (i % 2) * 3.8;
      const x = cx + Math.cos(ang) * dist;
      const z = cz + Math.sin(ang) * dist;
      const g = RealTerrainDEM.sampleFivePointGround(x, z, 0.58);
      const waterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(x, z);
      if (g.maxSlope > 0.30 || g.minEdgeY < waterY + 0.18) continue;

      const embedOffset = -0.06;
      const group = new THREE.Group();
      group.position.set(x, g.minEdgeY + embedOffset, z);
      group.rotation.y = i * 1.35 + 0.4;
      group.userData.sampleRadius = 0.58;
      group.userData.embedOffset = embedOffset;
      this.addBox(group, 1.08, 0.16, 0.18, [0, 0.12, 0.06], [0, 0.18, 0.04], woodMat);
      this.addBox(group, 0.94, 0.14, 0.16, [0.06, 0.11, -0.10], [0, -0.22, -0.03], barkMat);
      this.addBox(group, 0.72, 0.13, 0.14, [-0.04, 0.22, -0.02], [0.06, 0.42, 0], woodMat);
      bakeStaticGroupToAtlasMesh('basecamp_timber_node', group, {
        forceCastShadow: false,
        forceReceiveShadow: true,
        namePrefix: 'Basecamp_TimberNode',
      });
      group.name = 'Basecamp_ResourceNode';
      this.scene.add(group);

      const id = `node_timber_${i}`;
      this.worldNodes.set(id, {
        id,
        type: 'timber',
        name: 'Seasoned Floodplain Timber',
        position: new THREE.Vector3(x, g.centerY + 0.16, z),
        mesh: group,
        respawnTime: 0,
        isHarvested: false,
      });
    }
  }

  public resnapWorldNodesToTerrain() {
    for (const node of this.worldNodes.values()) {
      const r = typeof node.mesh.userData?.sampleRadius === 'number' ? node.mesh.userData.sampleRadius : 0.68;
      const embed =
        typeof node.mesh.userData?.embedOffset === 'number'
          ? node.mesh.userData.embedOffset
          : node.type === 'flint_stone'
            ? -0.38
            : -0.12;
      const g = RealTerrainDEM.sampleFivePointGround(node.position.x, node.position.z, r);
      const waterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(node.position.x, node.position.z);
      node.position.y = g.centerY + 0.16;
      node.mesh.position.y = g.minEdgeY + embed;
      if (!node.isHarvested) {
        node.mesh.visible = g.maxSlope <= 0.34 && g.minEdgeY >= waterY + 0.1;
      }
    }
    for (const prop of this.placedProps.values()) {
      const py = RealTerrainDEM.getTerrainHeight(prop.position.x, prop.position.z);
      prop.position.y = py;
      prop.meshGroup.position.y = py;
    }
  }

  // ==========================================
  // HARVEST RESOURCE NODE
  // ==========================================
  public harvestNode(id: string): { type: ResourceType; amount: number } | null {
    const node = this.worldNodes.get(id);
    if (!node || node.isHarvested) return null;

    const amount = 2 + Math.floor(Math.random() * 3);
    this.inventory[node.type] = (this.inventory[node.type] || 0) + amount;
    node.isHarvested = true;
    node.mesh.visible = false;
    node.respawnTime = 120.0;

    RealAudioEngine.playAction('fossil_chime', 0);
    return { type: node.type, amount };
  }

  // ==========================================
  // CRAFT RECIPE
  // ==========================================
  public craft(
    recipeId: string,
    playerPos: THREE.Vector3,
    playerHeading: number,
    nearbyChestTotals?: Record<string, number>,
    consumeFromNearbyChest?: (itemId: string, amount: number) => number,
  ): { success: boolean; message: string } {
    const recipe = this.recipes.find(r => r.id === recipeId);
    if (!recipe) return { success: false, message: 'Recipe not found' };

    // Helper: Field Bunk accepts thick_fur_pelt as substitute for hide!
    const getAvailForIngredient = (res: string): number => {
      const invBase = this.inventory[res as ResourceType] || 0;
      const chestBase = nearbyChestTotals?.[res] || 0;
      if (recipe.id === 'field_bunk' && res === 'hide') {
        const invFur = this.inventory.thick_fur_pelt || 0;
        const chestFur = nearbyChestTotals?.thick_fur_pelt || 0;
        return invBase + chestBase + invFur + chestFur;
      }
      return invBase + chestBase;
    };

    for (const [res, count] of Object.entries(recipe.ingredients)) {
      const required = count as number;
      if (getAvailForIngredient(res) < required) {
        return { success: false, message: `Missing resources: need ${required} ${res.replace(/_/g, ' ')}` };
      }
    }

    // Deduct from Player Inventory first, then from nearby Base Storage Chests!
    const deductItem = (res: ResourceType, amount: number): number => {
      let rem = amount;
      const invHave = this.inventory[res] || 0;
      const takeInv = Math.min(invHave, rem);
      if (takeInv > 0) {
        this.inventory[res] = invHave - takeInv;
        rem -= takeInv;
      }
      if (rem > 0 && consumeFromNearbyChest) {
        const takenChest = consumeFromNearbyChest(res, rem);
        rem -= takenChest;
      }
      return rem;
    };

    for (const [res, count] of Object.entries(recipe.ingredients)) {
      const rem = deductItem(res as ResourceType, count as number);
      if (rem > 0 && recipe.id === 'field_bunk' && res === 'hide') {
        deductItem('thick_fur_pelt', rem);
      }
    }

    recipe.crafted = true;

    if (recipe.id === 'campfire') {
      const propPos = new THREE.Vector3(
        playerPos.x + Math.sin(playerHeading) * 2.5,
        playerPos.y,
        playerPos.z + Math.cos(playerHeading) * 2.5
      );
      const s = RealTerrainDEM.sampleTerrain(propPos.x, propPos.z);
      propPos.y = s.y;
      this.placeCampfire(propPos);
      return { success: true, message: 'Campfire deployed! Flickering fire warmth protects against cold.' };
    }

    if (recipe.id === 'field_tent') {
      const propPos = new THREE.Vector3(
        playerPos.x + Math.sin(playerHeading) * 3.5,
        playerPos.y,
        playerPos.z + Math.cos(playerHeading) * 3.5
      );
      const s = RealTerrainDEM.sampleTerrain(propPos.x, propPos.z);
      propPos.y = s.y;
      this.placeFieldTent(propPos, playerHeading);
      return { success: true, message: 'Field Tent pitched! Research shelter ready.' };
    }

    if (recipe.id === 'signal_flare') {
      this.launchFlare(playerPos);
      RealAudioEngine.playAction('scanner_lock', 0);
      return { success: true, message: 'Signal flare launched! Bright crimson glare startles stalking predators.' };
    }

    if (recipe.id === 'acoustic_lure') {
      const lurePos = new THREE.Vector3(
        playerPos.x + Math.sin(playerHeading) * 2.4,
        playerPos.y,
        playerPos.z + Math.cos(playerHeading) * 2.4
      );
      const s = RealTerrainDEM.sampleTerrain(lurePos.x, lurePos.z);
      lurePos.y = s.y;
      this.deployAcousticLure(lurePos);
      RealAudioEngine.playAction('scanner_lock', 0);
      return { success: true, message: 'Acoustic Lure deployed! Pulsing bio-signal distracts predators and draws herds.' };
    }

    if (recipe.id === 'repair_kit') {
      return { success: true, message: 'Aviation Repair Kit crafted! Walk up to the grounded Bush Helicopter to restore flight.' };
    }

    if (recipe.id === 'twisted_fiber_sticks' || recipe.id === 'twisted_fiber_herbs') {
      this.inventory.plant_fiber += 3;
      RealAudioEngine.playAction('door_toggle', 0);
      return {
        success: true,
        message: 'Crafted +3 Twisted Plant Fiber!',
      };
    }

    if (recipe.id === 'cut_stone_bricks') {
      this.inventory.cut_stone_bricks = (this.inventory.cut_stone_bricks ?? 0) + 2;
      RealAudioEngine.playAction('build_place', 0);
      return {
        success: true,
        message: 'Crafted +2 Cut Stone Bricks (Fort Masonry Material)!',
      };
    }

    if (recipe.id === 'iron_braced_timber') {
      this.inventory.iron_braced_timber = (this.inventory.iron_braced_timber ?? 0) + 2;
      RealAudioEngine.playAction('build_place', 0);
      return {
        success: true,
        message: 'Crafted +2 Iron-Braced Timber Beams (Fort Material)!',
      };
    }

    if (recipe.id === 'coal_char_smelt') {
      this.inventory.coal_ore = (this.inventory.coal_ore ?? 0) + 3;
      RealAudioEngine.playAction('build_place', 0);
      return {
        success: true,
        message: 'Kiln-Roasted +3 Coal Ore for smelting Tier 2/3 tools & Rebar!',
      };
    }

    if (recipe.id === 'metal_rebar_frame') {
      this.inventory.metal_rebar_frame = (this.inventory.metal_rebar_frame ?? 0) + 3;
      RealAudioEngine.playAction('build_place', 0);
      return {
        success: true,
        message: 'Forged +3 Reinforced Metal Rebar Frames (Desert Architecture & Traps)!',
      };
    }

    if (recipe.id === 'fishing_rod') {
      RealAudioEngine.playAction('scanner_lock', 0);
      return {
        success: true,
        message: 'Crafted Expedition Stick & Fiber Fishing Rod! Press [7] to equip at any river or billabong.',
      };
    }

    if (recipe.id === 'armor_plate_fort_bricks') {
      this.inventory.cut_stone_bricks = (this.inventory.cut_stone_bricks ?? 0) + 4;
      RealAudioEngine.playAction('build_place', 0);
      return {
        success: true,
        message: 'Forged +4 Osteoderm Armor Cut Stone Bricks (Fort Material)!',
      };
    }

    if (recipe.id === 'chitin_composite_rebar') {
      this.inventory.metal_rebar_frame = (this.inventory.metal_rebar_frame ?? 0) + 4;
      RealAudioEngine.playAction('build_place', 0);
      return {
        success: true,
        message: 'Laminated +4 Chitin-Composite Rebar Frames (Architecture & Traps)!',
      };
    }

    if (recipe.id === 'ginkgo_nut_oil_press') {
      this.inventory.ginkgo_nut_oil = (this.inventory.ginkgo_nut_oil ?? 0) + 2;
      RealAudioEngine.playAction('fossil_chime', 0);
      return {
        success: true,
        message: 'Cold-pressed +2 Ginkgo Nut Oil for lanterns & wood sealing!',
      };
    }

    if (
      recipe.id === 'seismic_sonar_pod' ||
      recipe.id === 'grapple_hook' ||
      recipe.id === 'thermal_recon_visor' ||
      recipe.id === 'micro_recon_drone'
    ) {
      this.craftedKits[recipe.id] = (this.craftedKits[recipe.id] ?? 0) + 1;
      this.saveCraftedKits();
      RealAudioEngine.playAction('scanner_lock', 0);
      const hint =
        recipe.id === 'grapple_hook'
          ? 'Press [9] to equip Kinetic Grapple Hook.'
          : recipe.id === 'thermal_recon_visor'
            ? 'Press [N] to toggle Thermal Night-Vision Visor.'
            : recipe.id === 'micro_recon_drone'
              ? 'Press [Y] to launch/recall Micro Recon Drone.'
              : 'Seismic Sonar Ring active on HUD (enable toggle in Options -> Beta Lab if hidden).';
      return {
        success: true,
        message: `Crafted ${recipe.name}! ${hint}`,
      };
    }

    if (recipe.id === 'bio_taming_kibble' || recipe.id === 'apex_scent_lure') {
      this.craftedKits[recipe.id] = (this.craftedKits[recipe.id] ?? 0) + 2;
      this.saveCraftedKits();
      RealAudioEngine.playAction('scanner_lock', 0);
      return {
        success: true,
        message: `Synthesized +2 ${recipe.name.replace(' (×2)', '')}! Press [E] near tameable wildlife for 2× efficiency.`,
      };
    }

    if (recipe.buildPieceId) {
      this.craftedKits[recipe.buildPieceId] = (this.craftedKits[recipe.buildPieceId] ?? 0) + 1;
      this.saveCraftedKits();
      RealAudioEngine.playAction('scanner_lock', 0);
      return {
        success: true,
        message: `Crafted ${recipe.name} kit! Press [B] Build Mode to place it.`,
      };
    }

    RealAudioEngine.playAction('scanner_lock', 0);
    return { success: true, message: `Crafted ${recipe.name}!` };
  }

  public getActiveFlares(): { x: number; z: number; life: number }[] {
    return this.activeFlares.map((f) => ({ x: f.groundX, z: f.groundZ, life: f.life }));
  }

  public getActiveLures(): { x: number; z: number; life: number }[] {
    return this.activeLures.map((l) => ({ x: l.x, z: l.z, life: l.life }));
  }

  public getActiveCampfires(): { id: string; x: number; y: number; z: number }[] {
    const out: { id: string; x: number; y: number; z: number }[] = [];
    for (const prop of this.placedProps.values()) {
      if (prop.type === 'campfire') {
        out.push({ id: prop.id, x: prop.position.x, y: prop.position.y, z: prop.position.z });
      }
    }
    return out;
  }

  /**
   * Returns true if the player is resting near any placed Campfire, Field Tent,
   * or the base Crash Camp supply shelter (enables gentle Health recovery).
   */
  public isNearCampRestZone(pos: THREE.Vector3): boolean {
    for (const prop of this.placedProps.values()) {
      const d = Math.hypot(prop.position.x - pos.x, prop.position.z - pos.z);
      if (d < 8.5) return true;
    }
    // Also allow gentle healing right next to the active Crash/Base Camp field shelter
    if (Math.hypot(pos.x - (this.campCenter.x + 0.5), pos.z - (this.campCenter.z + 1.0)) < 11.5) return true;
    return false;
  }

  public findAimedPlacedProp(
    camera: THREE.Camera,
    playerPos: THREE.Vector3,
    maxRange = 6.5
  ): PlacedProp | null {
    const camPos = new THREE.Vector3();
    const camDir = new THREE.Vector3();
    camera.getWorldPosition(camPos);
    camera.getWorldDirection(camDir);
    const toProp = new THREE.Vector3();

    let best: PlacedProp | null = null;
    let bestScore = Infinity;

    for (const prop of this.placedProps.values()) {
      const flatDist = Math.hypot(prop.position.x - playerPos.x, prop.position.z - playerPos.z);
      if (flatDist > maxRange) continue;
      if (Math.abs(prop.position.y - playerPos.y) > 3.2) continue;

      toProp.set(
        prop.position.x - camPos.x,
        prop.position.y + (prop.type === 'field_tent' ? 0.95 : 0.35) - camPos.y,
        prop.position.z - camPos.z
      );
      const len = toProp.length();
      if (len < 0.01) continue;
      const dot = toProp.dot(camDir) / len;
      if (dot < 0.72 && flatDist > 2.2) continue;

      const score = flatDist + (1 - Math.max(0, dot)) * 5.0;
      if (score < bestScore) {
        bestScore = score;
        best = prop;
      }
    }
    return best;
  }

  public pickupPlacedProp(id: string): {
    removed: boolean;
    propType?: 'campfire' | 'field_tent';
    message: string;
  } {
    const prop = this.placedProps.get(id);
    if (!prop) return { removed: false, message: '' };

    CollisionSystem.removeGlobalStaticCollider(prop.id);
    prop.meshGroup.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        (obj as THREE.Mesh).geometry.dispose();
      }
    });
    this.scene.remove(prop.meshGroup);
    this.placedProps.delete(id);

    // 100% exact ingredient refund (zero waste)
    const recipe = this.recipes.find((r) => r.id === prop.type);
    const refundedParts: string[] = [];
    if (recipe) {
      for (const [res, count] of Object.entries(recipe.ingredients)) {
        const qty = count as number;
        if (qty > 0) {
          this.inventory[res as ResourceType] = (this.inventory[res as ResourceType] || 0) + qty;
          refundedParts.push(`+${qty} ${res.replace('_', ' ')}`);
        }
      }
    }

    RealAudioEngine.playAction('build_remove', 0);
    const label = prop.type === 'campfire' ? 'Campfire' : 'Field Tent';
    return {
      removed: true,
      propType: prop.type,
      message: `Picked up ${label} (100% Refund: ${refundedParts.join(', ')})`,
    };
  }

  // ==========================================
  // PLACEABLE 100% STRICT BLOCKBENCH CAMP PROPS
  // ==========================================
  private placeCampfire(pos: THREE.Vector3) {
    const group = new THREE.Group();
    group.position.copy(pos);

    const stoneMat = AssetCache.getPixelPaintMaterial('#6c584c', 0.92, 0.04);
    const logMat = AssetCache.getPixelPaintMaterial('#2f221b', 0.94, 0.02);
    const emberMat = new THREE.MeshBasicMaterial({ color: 0xff5a12 });
    const flameMat = new THREE.MeshBasicMaterial({ color: 0xffb324 });
    this.ownedMaterials.push(emberMat, flameMat);

    // 8-stone Blockbench cuboid fire ring embedded into ground
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      this.addBox(group, 0.34, 0.24, 0.28, [Math.cos(a) * 0.72, 0.06, Math.sin(a) * 0.72], [0, -a, 0], stoneMat);
    }

    // Crossed charred timber cuboid logs
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI + 0.25;
      this.addBox(group, 0.16, 0.16, 1.18, [0, 0.14 + (i % 2) * 0.08, 0], [0.14, a, 0], logMat);
    }

    // Glowing cuboid ember bed & flickering cuboid flame spire
    this.addBox(group, 0.56, 0.16, 0.56, [0, 0.14, 0], [0, 0.4, 0], emberMat);
    const flameMesh = this.addBox(group, 0.32, 0.52, 0.32, [0, 0.42, 0], [0, 0.78, 0], flameMat);
    flameMesh.castShadow = false;

    bakeStaticGroupToAtlasMesh('crafted_campfire', group, {
      skipObjects: new Set<THREE.Object3D>([flameMesh]),
      forceCastShadow: false,
      forceReceiveShadow: true,
      namePrefix: 'Campfire',
    });

    const light = new THREE.PointLight(0xff7b00, 3.5, 24.0, 1.2);
    light.position.set(0, 0.75, 0);
    // Strictly keep ONLY 1 shadow-casting DirectionalLight in the scene (no 6-pass PointLight shadow cubemap!)
    light.castShadow = false;
    group.add(light);

    this.scene.add(group);
    const id = `prop_campfire_${this.propCounter++}`;
    this.placedProps.set(id, { id, type: 'campfire', position: pos.clone(), meshGroup: group, light, flameMesh });
    CollisionSystem.setGlobalStaticCollider(id, { x: pos.x, z: pos.z, radius: 0.92, kind: 'camp_prop' });
  }

  private placeFieldTent(pos: THREE.Vector3, heading: number) {
    const group = new THREE.Group();
    group.position.copy(pos);
    group.rotation.y = heading;

    const canvasMat = AssetCache.getPixelPaintMaterial('#d6a874', 0.84, 0.02);
    const trimMat = AssetCache.getPixelPaintMaterial('#7d5432', 0.86, 0.03);
    const poleMat = AssetCache.getPixelPaintMaterial('#4d4945', 0.55, 0.45);
    const floorMat = AssetCache.getPixelPaintMaterial('#455240', 0.90, 0.02);

    // Waterproof groundsheet tarp cuboid
    this.addBox(group, 2.35, 0.08, 3.1, [0, 0.02, 0], [0, 0, 0], floorMat);
    // Ridge pole & vertical A-frame end poles (strict cuboids)
    this.addBox(group, 0.10, 0.10, 3.2, [0, 1.82, 0], [0, 0, 0], poleMat);
    this.addBox(group, 0.10, 1.9, 0.10, [0, 0.90, 1.5], [0, 0, 0], poleMat);
    this.addBox(group, 0.10, 1.9, 0.10, [0, 0.90, -1.5], [0, 0, 0], poleMat);

    // Sloped A-frame left & right canvas roof slabs
    this.addBox(group, 0.10, 2.28, 3.16, [-0.66, 0.95, 0], [0, 0, -0.58], canvasMat);
    this.addBox(group, 0.10, 2.28, 3.16, [0.66, 0.95, 0], [0, 0, 0.58], canvasMat);
    // Back triangular-stepped canvas wall & top ridge cap
    this.addBox(group, 2.1, 0.95, 0.10, [0, 0.48, -1.5], [0, 0, 0], trimMat);
    this.addBox(group, 1.25, 0.72, 0.10, [0, 1.25, -1.5], [0, 0, 0], trimMat);
    this.addBox(group, 0.28, 0.12, 3.24, [0, 1.88, 0], [0, 0, 0], trimMat);

    bakeStaticGroupToAtlasMesh('crafted_field_tent', group, {
      forceCastShadow: true,
      forceReceiveShadow: true,
      namePrefix: 'FieldTent',
    });
    this.scene.add(group);
    const id = `prop_tent_${this.propCounter++}`;
    this.placedProps.set(id, { id, type: 'field_tent', position: pos.clone(), meshGroup: group });
    CollisionSystem.setGlobalStaticCollider(id, { x: pos.x, z: pos.z, radius: 1.55, kind: 'camp_prop' });
  }

  public updateNodeCulling(refX: number, refZ: number): void {
    const nodeMaxDistSq = 65.0 * 65.0;
    for (const node of this.worldNodes.values()) {
      if (node.isHarvested) continue;
      const dx = node.position.x - refX;
      const dz = node.position.z - refZ;
      const wantVis = dx * dx + dz * dz <= nodeMaxDistSq;
      if (node.mesh.visible !== wantVis) {
        node.mesh.visible = wantVis;
      }
    }
    const propShadowDistSq = 38.0 * 38.0;
    const propVisDistSq = 135.0 * 135.0;
    for (const prop of this.placedProps.values()) {
      const dx = prop.position.x - refX;
      const dz = prop.position.z - refZ;
      const dSq = dx * dx + dz * dz;
      const wantVis = dSq <= propVisDistSq;
      if (prop.meshGroup.visible !== wantVis) {
        prop.meshGroup.visible = wantVis;
      }
      if (prop.type === 'field_tent') {
        const allowShadow = wantVis && dSq <= propShadowDistSq;
        if (prop.meshGroup.userData._tentShadowOn !== allowShadow) {
          prop.meshGroup.userData._tentShadowOn = allowShadow;
          prop.meshGroup.traverse((o) => {
            const m = o as THREE.Mesh;
            if (m.isMesh) m.castShadow = allowShadow;
          });
        }
      }
    }
  }

  private launchFlare(playerPos: THREE.Vector3) {
    const group = new THREE.Group();
    const flareMat = new THREE.MeshBasicMaterial({ color: 0xff1744 });
    const chuteMat = AssetCache.getPixelPaintMaterial('#f2eee6', 0.85, 0.02);
    this.ownedMaterials.push(flareMat);

    // Cuboid glowing flare canister + cuboid parachute canopy
    this.addBox(group, 0.24, 0.42, 0.24, [0, 0, 0], [0, 0, 0], flareMat);
    this.addBox(group, 1.1, 0.14, 1.1, [0, 1.25, 0], [0, 0, 0], chuteMat);
    group.position.set(playerPos.x, playerPos.y + 2.0, playerPos.z);

    const light = new THREE.PointLight(0xff0044, 4.5, 95.0, 1.0);
    group.add(light);

    this.scene.add(group);
    this.activeFlares.push({
      mesh: group,
      light,
      velocityY: 28.0,
      life: 14.0,
      groundX: playerPos.x,
      groundZ: playerPos.z,
    });
  }

  private deployAcousticLure(pos: THREE.Vector3) {
    const group = new THREE.Group();
    group.position.copy(pos);

    const chassisMat = AssetCache.getPixelPaintMaterial('#39444a', 0.45, 0.55);
    const accentMat = AssetCache.getPixelPaintMaterial('#d48b28', 0.42, 0.35);
    const pulseMat = new THREE.MeshBasicMaterial({ color: 0x00f5d4 });
    this.ownedMaterials.push(pulseMat);

    // 100% Strict Blockbench BoxGeometry tripod & emitter tower
    this.addBox(group, 0.56, 0.14, 0.56, [0, 0.06, 0], [0, 0.4, 0], chassisMat);
    this.addBox(group, 0.24, 0.48, 0.24, [0, 0.36, 0], [0, 0, 0], accentMat);
    const pulseCube = this.addBox(group, 0.32, 0.24, 0.32, [0, 0.68, 0], [0, 0.78, 0], pulseMat);
    this.addBox(group, 0.06, 0.42, 0.06, [0.08, 0.94, 0], [0, 0, 0], chassisMat);

    const light = new THREE.PointLight(0x00f5d4, 2.8, 18.0, 1.2);
    light.position.set(0, 0.85, 0);
    group.add(light);

    this.scene.add(group);
    const id = `lure_${this.propCounter++}`;
    this.activeLures.push({
      id,
      mesh: group,
      pulseCube,
      light,
      x: pos.x,
      z: pos.z,
      life: 36.0,
    });
  }

  // ==========================================
  // UPDATE LOOP (FLICKERING LIGHTS, FLARES & LURES)
  // ==========================================
  public update(delta: number) {
    const time = performance.now() * 0.001;

    for (const prop of this.placedProps.values()) {
      if (prop.light) {
        prop.light.intensity = 3.2 + Math.sin(time * 12.0) * 0.4 + Math.cos(time * 7.5) * 0.3;
      }
      if (prop.flameMesh) {
        const sc = 0.9 + Math.sin(time * 14.0) * 0.18;
        prop.flameMesh.scale.set(sc, 0.85 + Math.cos(time * 11.0) * 0.24, sc);
        prop.flameMesh.rotation.y += delta * 2.2;
      }
    }

    for (let i = this.activeFlares.length - 1; i >= 0; i--) {
      const f = this.activeFlares[i];
      f.life -= delta;
      f.mesh.position.y += f.velocityY * delta;
      f.velocityY -= 9.8 * delta * 0.35;

      if (f.life <= 0) {
        f.mesh.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            (obj as THREE.Mesh).geometry.dispose();
          }
        });
        this.scene.remove(f.mesh);
        this.activeFlares.splice(i, 1);
      }
    }

    for (let i = this.activeLures.length - 1; i >= 0; i--) {
      const l = this.activeLures[i];
      l.life -= delta;
      const pulse = 0.85 + Math.sin(time * 8.0) * 0.22;
      l.pulseCube.scale.set(pulse, pulse, pulse);
      l.pulseCube.rotation.y += delta * 2.5;
      l.light.intensity = 1.8 + Math.sin(time * 8.0) * 1.1;

      if (l.life <= 0) {
        l.mesh.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            (obj as THREE.Mesh).geometry.dispose();
          }
        });
        this.scene.remove(l.mesh);
        this.activeLures.splice(i, 1);
      }
    }
  }

  public dispose() {
    for (const node of this.worldNodes.values()) {
      node.mesh.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry.dispose();
        }
      });
      this.scene.remove(node.mesh);
    }
    for (const prop of this.placedProps.values()) {
      CollisionSystem.removeGlobalStaticCollider(prop.id);
      prop.meshGroup.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry.dispose();
        }
      });
      this.scene.remove(prop.meshGroup);
    }
    for (const f of this.activeFlares) {
      f.mesh.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry.dispose();
        }
      });
      this.scene.remove(f.mesh);
    }
    for (const l of this.activeLures) {
      l.mesh.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry.dispose();
        }
      });
      this.scene.remove(l.mesh);
    }
    this.ownedMaterials.forEach((m) => m.dispose());
    this.ownedMaterials = [];
    this.activeFlares = [];
    this.activeLures = [];
    this.worldNodes.clear();
    this.placedProps.clear();
  }
}
