import * as THREE from 'three';
import { RealTerrainDEM } from './RealTerrainDEM';
import { AssetCache } from './AssetCache';
import { CollisionSystem } from './CollisionSystem';
import { RealAudioEngine } from './RealAudioEngine';
import { AquaticBoundaryAI } from './AquaticBoundaryAI';
import { ExpeditionRegionId } from '../types/paleo';
import { BuildMaterialTier, TrophySpecimenId } from './SurvivalSystem';
import { getRealLocationSectorIndex } from './PermianCutlerBiome';
import { getActiveAlbertaHorizon } from './AlbertaCanyonBiome';
import { getEromangaSlice } from './EromangaBiome';
import { getZealandiaSlice } from './ZealandiaBiome';
import { getLaramidiaSlice } from './LaramidiaBiome';
import { bakeStaticGroupToAtlasMesh } from './RigOptimizationUtils';
import { normalizeExpeditionRegionId } from './EraWorldRegistry';

export function getActiveBuildEraId(region: ExpeditionRegionId): string {
  const norm = normalizeExpeditionRegionId(region);
  const sec = getRealLocationSectorIndex(norm);
  if (norm === 'lost_basin') return `${getActiveAlbertaHorizon()}__sec${sec}`;
  if (norm === 'eromanga_winton') return `${getEromangaSlice()}__sec${sec}`;
  if (norm === 'zealandia') return `${getZealandiaSlice()}__sec${sec}`;
  if (norm === 'laramidia_cedar_mountain') return `${getLaramidiaSlice()}__sec${sec}`;
  return `${norm}__sec${sec}`;
}

export function getBaseStructuresStorageKey(
  region: ExpeditionRegionId,
  eraId: string = getActiveBuildEraId(region)
): string {
  const norm = normalizeExpeditionRegionId(region);
  return `strata_base_structures_v1_${norm}__${eraId}`;
}

export type { BuildMaterialTier, TrophySpecimenId };

export type BuildPieceId =
  | 'timber_foundation'
  | 'stone_foundation'
  | 'log_wall'
  | 'doorway'
  | 'window_wall'
  | 'sloped_roof'
  | 'flat_deck_roof'
  | 'stairs_ramp'
  | 'sleeping_cot'
  | 'storage_chest'
  | 'wall_lantern'
  | 'floor_campfire'
  | 'perimeter_fence'
  | 'observation_deck'
  | 'floating_pontoon'
  | 'pier_piling_ramp'
  | 'skiff_mooring_post'
  | 'porch_railing'
  | 'roof_gable_ridge'
  | 'chimney_vent'
  | 'double_paddock_gate'
  | 'rain_catcher_still'
  | 'fossil_trophy_pedestal'
  | 'feeding_trough'
  | 'vehicle_garage_pad'
  | 'field_beacon'
  | 'woven_fiber_basket'
  | 'field_supply_crate'
  | 'iron_banded_ore_chest'
  | 'fossil_specimen_cabinet'
  | 'field_lantern_post'
  | 'paleo_drafting_desk'
  | 'opal_fossil_display_stand'
  | 'timber_camp_bench_table'
  | 'expedition_banner_skull_rack'
  | 'sample_barrel_rock_crate'
  | 'timber_garden_plot'
  | 'spike_barricade'
  | 'ore_jaw_trap'
  | 'sonic_repellent_beacon'
  | 'expedition_lounge_chair'
  | 'paleo_bookshelf'
  | 'woven_cabin_rug'
  | 'potted_fern_planter'
  | 'cabin_gear_table'
  | 'solar_panel_rig'
  | 'solar_tripod_floodlight'
  | 'cabin_lantern_sconce'
  | 'solar_path_bollard'
  | 'deep_orchard_planter'
  | 'aquatic_hydro_trough'
  | 'timber_compost_bin'
  | 'rainwater_catcher_barrel'
  | 'solar_drip_sprinkler'
  | 'fort_gatehouse'
  | 'fort_crenellated_wall'
  | 'fort_watchtower'
  | 'fort_embrasure_wall'
  | 'fort_bastion_pillar'
  | 'mounted_fossil_skull_crest'
  | 'fort_weapon_rack'
  | 'weather_radio_mast'
  | 'iron_fire_brazier'
  | 'stone_gabion_banner'
  | 'castle_flagstone_floor'
  | 'castle_stone_archway'
  | 'castle_fluted_pillar'
  | 'castle_vaulted_wall'
  | 'castle_opal_lancet_window'
  | 'castle_timber_vault_ceiling'
  | 'castle_stone_staircase'
  | 'carved_oak_church_pew'
  | 'castle_stone_lectern'
  | 'iron_candle_chandelier'
  | 'iron_candle_sconce'
  | 'grand_banquet_table'
  | 'woven_hall_tapestry'
  | 'woven_fish_trap'
  | 'iron_reef_trap'
  | 'rebar_foundation_slab'
  | 'rebar_sandstone_wall'
  | 'rebar_sandstone_roof'
  | 'rebar_blast_door'
  | 'rebar_reinforced_window'
  | 'rebar_razor_barricade'
  | 'rebar_snap_clamp_trap'
  | 'crystal_thermal_pylon'
  | 'dna_sequencer_bench'
  | 'field_bunk'
  | 'apothecary_mortar'
  | 'bio_dome_greenhouse'
  | 'redwood_swamp_stilt_deck'
  | 'cedar_shingle_pitched_roof'
  | 'polar_larch_cabin_wall'
  | 'ginkgo_oil_lantern'
  | 'conifer_curing_rack'
  | 'boreal_sapling_planter';

export type ChestCategoryTag =
  | 'all'
  | 'ores_gems'
  | 'fossils_amber'
  | 'hide_bone_chitin'
  | 'food_herbs';

export const CHEST_CATEGORY_OPTIONS: Array<{ id: ChestCategoryTag; label: string; shortLabel: string }> = [
  { id: 'all', label: 'All / General', shortLabel: 'All' },
  { id: 'ores_gems', label: 'Ores & Gems', shortLabel: 'Ores' },
  { id: 'fossils_amber', label: 'Fossils & Amber', shortLabel: 'Fossils' },
  { id: 'hide_bone_chitin', label: 'Hide, Bone & Chitin', shortLabel: 'Hide/Bone' },
  { id: 'food_herbs', label: 'Food & Herbs', shortLabel: 'Food/Herbs' },
];

export function itemMatchesChestCategory(itemId: string, tag?: ChestCategoryTag): boolean {
  if (!tag || tag === 'all') return true;
  if (tag === 'ores_gems') {
    return (
      itemId === 'flint_stone' ||
      itemId === 'scrap_metal' ||
      itemId === 'cut_stone_bricks' ||
      itemId === 'sandstone_slate' ||
      itemId === 'titanium_bauxite_ore' ||
      itemId === 'amber_quartz_crystal' ||
      itemId === 'magma_sun_crystal' ||
      itemId === 'deep_tunnel_prism' ||
      itemId === 'coal_ore' ||
      itemId === 'metal_rebar_frame' ||
      itemId === 'sulfur_ore' ||
      itemId === 'obsidian_shard' ||
      itemId === 'saltpeter_ore' ||
      itemId === 'trophyOpals' ||
      itemId === 'trophyQuartz'
    );
  }
  if (tag === 'fossils_amber') {
    return (
      itemId === 'amber_resin' ||
      itemId === 'amber_quartz_crystal' ||
      itemId === 'fossil_bone' ||
      itemId === 'ivory_tusk_shards' ||
      itemId === 'trophyOpals' ||
      itemId === 'trophyGlendonites' ||
      itemId === 'trophyChimbuites' ||
      itemId === 'trophyQuartz'
    );
  }
  if (tag === 'hide_bone_chitin') {
    return (
      itemId === 'hide' ||
      itemId === 'thick_fur_pelt' ||
      itemId === 'fossil_bone' ||
      itemId === 'sharp_claws_fangs' ||
      itemId === 'armor_plate_shards' ||
      itemId === 'blubber_oil' ||
      itemId === 'ivory_tusk_shards' ||
      itemId === 'chitin_shell' ||
      itemId === 'venom_gland' ||
      itemId === 'feathers'
    );
  }
  if (tag === 'food_herbs') {
    return (
      itemId === 'plant_fiber' ||
      itemId === 'lovellea_seeds' ||
      itemId === 'fern_spores' ||
      itemId === 'horsetail_shoots' ||
      itemId === 'ginkgo_seeds' ||
      itemId === 'cycad_bulb' ||
      itemId === 'lotus_tuber' ||
      itemId === 'podocarp_cutting' ||
      itemId === 'paleo_fertilizer' ||
      itemId === 'amber_herb_poultice' ||
      itemId === 'scorpion_antivenom' ||
      itemId === 'spiced_hearth_broth' ||
      itemId === 'ginkgo_focus_tonic' ||
      itemId.startsWith('cooked') ||
      itemId.startsWith('raw') ||
      itemId.startsWith('fish') ||
      itemId === 'primeMeat' ||
      itemId === 'marineFillet' ||
      itemId === 'skeweredFish' ||
      itemId === 'billabongFishChowder' ||
      itemId === 'smokedFlindersichthys' ||
      itemId === 'ginkgoPolarFishRoast' ||
      itemId === 'gondwanaHarvestStew' ||
      itemId === 'spicedPodocarpTonic' ||
      itemId === 'roastedGinkgoNuts' ||
      itemId === 'glazedFishPlatter' ||
      itemId === 'roastedKernelMix' ||
      itemId === 'algalRation' ||
      itemId === 'polarBerryTea' ||
      itemId === 'tropicalRefresher' ||
      itemId === 'ginkgoNuts' ||
      itemId === 'cycadHeart' ||
      itemId === 'lotusRoot' ||
      itemId === 'lovelleaBerries' ||
      itemId === 'podocarpArils' ||
      itemId === 'bunyaNuts' ||
      itemId === 'fernShoots' ||
      itemId === 'ginkgoSeeds' ||
      itemId === 'cycadSeeds' ||
      itemId === 'waterLilyTubers' ||
      itemId === 'polarBerries' ||
      itemId === 'wildFigsDates' ||
      itemId === 'coconuts' ||
      itemId === 'tropicalFruits' ||
      itemId === 'ginkgo_nut_oil' ||
      itemId === 'czekanowskia_thatch'
    );
  }
  return true;
}

export type FarmCropType =
  | 'lovellea'
  | 'fern'
  | 'horsetail'
  | 'ginkgo'
  | 'cycad'
  | 'lotus'
  | 'podocarp';

export interface BuildPieceDef {
  id: BuildPieceId;
  name: string;
  shortName: string;
  category:
    | 'structure'
    | 'ocean'
    | 'interior'
    | 'station'
    | 'storage'
    | 'decor'
    | 'farming'
    | 'defense'
    | 'power'
    | 'fort'
    | 'castle';
  timberCost: number;
  stoneCost: number;
  slotCapacity?: number;
  craftIngredients?: Record<string, number>;
  description: string;
}

export function isFarmPlotPiece(type: BuildPieceId): boolean {
  return (
    type === 'timber_garden_plot' ||
    type === 'deep_orchard_planter' ||
    type === 'aquatic_hydro_trough' ||
    type === 'boreal_sapling_planter'
  );
}

export function isInteractiveLightPiece(type: BuildPieceId): boolean {
  return (
    type === 'field_lantern_post' ||
    type === 'solar_tripod_floodlight' ||
    type === 'cabin_lantern_sconce' ||
    type === 'solar_path_bollard' ||
    type === 'iron_fire_brazier' ||
    type === 'iron_candle_chandelier' ||
    type === 'iron_candle_sconce' ||
    type === 'ginkgo_oil_lantern'
  );
}

export function isManualFlameLightPiece(type: BuildPieceId): boolean {
  return (
    type === 'iron_fire_brazier' ||
    type === 'iron_candle_chandelier' ||
    type === 'iron_candle_sconce' ||
    type === 'ginkgo_oil_lantern'
  );
}

export function isFortWallLikePiece(type: BuildPieceId): boolean {
  return type === 'fort_crenellated_wall' || type === 'fort_embrasure_wall';
}

export function isCastleWallLikePiece(type: BuildPieceId): boolean {
  return type === 'castle_vaulted_wall' || type === 'castle_opal_lancet_window';
}

export function isFishTrapPiece(type: BuildPieceId): boolean {
  return type === 'woven_fish_trap' || type === 'iron_reef_trap';
}

export function isRebarWallLikePiece(type: BuildPieceId): boolean {
  return (
    type === 'rebar_sandstone_wall' ||
    type === 'rebar_blast_door' ||
    type === 'rebar_reinforced_window'
  );
}

export function isStorageContainerPiece(type: BuildPieceId): boolean {
  return (
    type === 'woven_fiber_basket' ||
    type === 'field_supply_crate' ||
    type === 'iron_banded_ore_chest' ||
    type === 'fossil_specimen_cabinet'
  );
}

export function getStorageCapacity(type: BuildPieceId): number {
  if (type === 'woven_fiber_basket') return 10;
  if (type === 'field_supply_crate') return 12;
  if (type === 'iron_banded_ore_chest') return 24;
  if (type === 'fossil_specimen_cabinet') return 30;
  return 0;
}

export function getDefaultStorageLabel(type: BuildPieceId): string {
  if (type === 'woven_fiber_basket') return 'Woven Fiber Basket';
  if (type === 'field_supply_crate') return 'Field Supply Crate';
  if (type === 'iron_banded_ore_chest') return 'Iron-Banded Ore Chest';
  if (type === 'fossil_specimen_cabinet') return 'Fossil Specimen Cabinet';
  return 'Field Storage';
}

export const BUILD_PIECES: BuildPieceDef[] = [
  {
    id: 'timber_foundation',
    name: 'Timber Foundation (2×2m)',
    shortName: 'Wood Floor',
    category: 'structure',
    timberCost: 2,
    stoneCost: 0,
    description: '2m × 2m log deck with auto-extending hillside support stilts.',
  },
  {
    id: 'stone_foundation',
    name: 'Stone Foundation (2×2m)',
    shortName: 'Stone Floor',
    category: 'structure',
    timberCost: 0,
    stoneCost: 2,
    description: '2m × 2m dressed cut-stone plinth extending solidly into slopes.',
  },
  {
    id: 'log_wall',
    name: 'Log Wall (2×2.5m)',
    shortName: 'Log Wall',
    category: 'structure',
    timberCost: 2,
    stoneCost: 0,
    description: 'Notched timber wall snapping to foundation edges or upper stories.',
  },
  {
    id: 'doorway',
    name: 'Doorway + Hinged Door',
    shortName: 'Doorway',
    category: 'structure',
    timberCost: 2,
    stoneCost: 0,
    description: 'Walk through when open ([E]); shut to lock out predators.',
  },
  {
    id: 'window_wall',
    name: 'Window Wall',
    shortName: 'Window',
    category: 'structure',
    timberCost: 2,
    stoneCost: 1,
    description: 'Timber wall with semi-transparent expedition glass panes.',
  },
  {
    id: 'sloped_roof',
    name: 'Sloped Roof',
    shortName: 'Slope Roof',
    category: 'structure',
    timberCost: 2,
    stoneCost: 0,
    description: 'Stepped timber shingle slope with overhang eaves.',
  },
  {
    id: 'flat_deck_roof',
    name: 'Flat Deck Roof',
    shortName: 'Flat Roof',
    category: 'structure',
    timberCost: 2,
    stoneCost: 0,
    description: 'Walkable 2nd-story floor & lookout deck with eaves.',
  },
  {
    id: 'stairs_ramp',
    name: 'Stairs / Porch Ramp',
    shortName: 'Stairs',
    category: 'structure',
    timberCost: 2,
    stoneCost: 0,
    description: 'Snaps to foundation edges for smooth walk-up entry.',
  },
  {
    id: 'sleeping_cot',
    name: 'Sleeping Cot',
    shortName: 'Cot',
    category: 'interior',
    timberCost: 2,
    stoneCost: 0,
    description: 'Press [E] to rest, restore HP/stamina, and skip storm/night.',
  },
  {
    id: 'storage_chest',
    name: 'Research Storage Chest',
    shortName: 'Chest',
    category: 'interior',
    timberCost: 2,
    stoneCost: 1,
    description: 'Banded field trunk snapping neatly onto floor tiles.',
  },
  {
    id: 'wall_lantern',
    name: 'Wall Lantern',
    shortName: 'Lantern',
    category: 'interior',
    timberCost: 1,
    stoneCost: 1,
    description: 'Snaps to walls and casts warm amber light at night.',
  },
  {
    id: 'floor_campfire',
    name: 'Hearth Campfire',
    shortName: 'Campfire',
    category: 'interior',
    timberCost: 2,
    stoneCost: 2,
    description: 'Snaps onto floors or earth; warms explorer & heals at camp.',
  },
  {
    id: 'perimeter_fence',
    name: 'Perimeter Fence (3×2m)',
    shortName: 'Fence',
    category: 'structure',
    timberCost: 2,
    stoneCost: 1,
    description: '3m × 2m spiked paddock barrier blocking creatures in enclosures.',
  },
  {
    id: 'observation_deck',
    name: 'Observation Deck (+2.6m)',
    shortName: 'Obs. Deck',
    category: 'structure',
    timberCost: 3,
    stoneCost: 1,
    description: 'Walkable 2×2m elevated viewing tower with ramp and guardrails.',
  },
  {
    id: 'floating_pontoon',
    name: 'Floating Pontoon Deck (2×2m)',
    shortName: 'Pontoon',
    category: 'ocean',
    timberCost: 3,
    stoneCost: 0,
    description: 'Buoyant 2×2m raft deck snapping cleanly to ocean & reef water surface.',
  },
  {
    id: 'pier_piling_ramp',
    name: 'Pier Piling Ramp (Depth ≤ 5m)',
    shortName: 'Pier Ramp',
    category: 'ocean',
    timberCost: 3,
    stoneCost: 1,
    description: 'Deep-piling dock ramp connecting shorelines cleanly to floating pontoons.',
  },
  {
    id: 'skiff_mooring_post',
    name: 'Skiff Mooring Post',
    shortName: 'Mooring',
    category: 'ocean',
    timberCost: 2,
    stoneCost: 1,
    description: 'Dock bollard with lantern; press [E] to moor or release your Motor Skiff.',
  },
  {
    id: 'porch_railing',
    name: 'Porch & Dock Railing (2m)',
    shortName: 'Railing',
    category: 'structure',
    timberCost: 1,
    stoneCost: 0,
    description: 'Safety handrail snapping to foundation, pontoon, or balcony edges.',
  },
  {
    id: 'roof_gable_ridge',
    name: 'Roof Gable Ridge Cap (2×2m)',
    shortName: 'Gable Cap',
    category: 'structure',
    timberCost: 2,
    stoneCost: 0,
    description: 'Peaked cabin ridge roof capping walls cleanly against polar storms.',
  },
  {
    id: 'chimney_vent',
    name: 'Chimney Smoke Vent',
    shortName: 'Chimney',
    category: 'structure',
    timberCost: 0,
    stoneCost: 2,
    description: 'Stone/steel roof flue venting Campfire smoke cleanly through cabin roofs.',
  },
  {
    id: 'double_paddock_gate',
    name: 'Double Paddock Gate (4m Wide)',
    shortName: '4m Gate',
    category: 'structure',
    timberCost: 4,
    stoneCost: 2,
    description: '4m-wide double hinged gate ([E]) built for Land Cruiser 4×4 & sanctuary dinos.',
  },
  {
    id: 'rain_catcher_still',
    name: 'Rain Catcher & Desalination Still',
    shortName: 'Water Still',
    category: 'station',
    timberCost: 3,
    stoneCost: 2,
    description: 'Collects clean rain or boils seawater ([E]) to refill Hydration & Canteen.',
  },
  {
    id: 'fossil_trophy_pedestal',
    name: 'Fossil Trophy Pedestal',
    shortName: 'Trophy Stand',
    category: 'station',
    timberCost: 2,
    stoneCost: 2,
    description: 'Press [E] to mount 3D Coober Pedy Opals, Glendonites, Chimbuites & Quartz.',
  },
  {
    id: 'feeding_trough',
    name: 'Sanctuary Feeding Trough',
    shortName: 'Feed Trough',
    category: 'station',
    timberCost: 3,
    stoneCost: 1,
    description: 'Keeps rescued Costa Rica sanctuary dinosaurs calm and fed inside paddocks.',
  },
  {
    id: 'vehicle_garage_pad',
    name: 'Vehicle Garage Pad (4×4m)',
    shortName: 'Garage Pad',
    category: 'station',
    timberCost: 3,
    stoneCost: 3,
    description: 'Repairs parked Land Cruiser, Dirtbike & Skiff and unlocks [I] Cargo Trunk.',
  },
  {
    id: 'field_beacon',
    name: 'Field Locator Beacon (3.2m)',
    shortName: 'Beacon',
    category: 'station',
    timberCost: 1,
    stoneCost: 2,
    description: 'Tall glowing amber waypoint mast visible across valleys & during night.',
  },
  {
    id: 'woven_fiber_basket',
    name: 'Woven Fiber Basket',
    shortName: 'Basket (10)',
    category: 'storage',
    timberCost: 2,
    stoneCost: 0,
    slotCapacity: 10,
    craftIngredients: { plant_fiber: 6, timber: 2 },
    description: '10-slot starter woven reed & twig basket with animated lid. Snaps to decks or earth; press [E] to open.',
  },
  {
    id: 'field_supply_crate',
    name: 'Field Supply Crate',
    shortName: 'Crate (12)',
    category: 'storage',
    timberCost: 4,
    stoneCost: 0,
    slotCapacity: 12,
    craftIngredients: { timber: 4, plant_fiber: 2 },
    description: '12-slot expedition supply crate. Snaps to decks or earth; press [E] to store gear.',
  },
  {
    id: 'iron_banded_ore_chest',
    name: 'Iron-Banded Ore Chest',
    shortName: 'Ore Chest (24)',
    category: 'storage',
    timberCost: 5,
    stoneCost: 2,
    slotCapacity: 24,
    craftIngredients: { timber: 5, scrap_metal: 3, flint_stone: 2 },
    description: '24-slot reinforced ore & timber chest. Snaps to decks or earth; press [E] to open.',
  },
  {
    id: 'fossil_specimen_cabinet',
    name: 'Fossil Specimen Cabinet',
    shortName: 'Cabinet (30)',
    category: 'storage',
    timberCost: 6,
    stoneCost: 0,
    slotCapacity: 30,
    craftIngredients: { timber: 6, scrap_metal: 3, amber_resin: 2 },
    description: '30-slot glass-front museum cabinet for Opals, Stew & surplus resources ([E] Open).',
  },
  {
    id: 'field_lantern_post',
    name: 'Field Lantern Post',
    shortName: 'Lantern Post',
    category: 'decor',
    timberCost: 2,
    stoneCost: 1,
    craftIngredients: { timber: 2, amber_resin: 1, flint_stone: 1 },
    description: 'Timber post with warm amber emissive camp lantern illuminating paths & decks.',
  },
  {
    id: 'paleo_drafting_desk',
    name: 'Paleo Drafting Desk',
    shortName: 'Draft Desk',
    category: 'decor',
    timberCost: 4,
    stoneCost: 0,
    craftIngredients: { timber: 4, plant_fiber: 2, amber_resin: 1 },
    description: 'Wooden field table with rolled Australian stratigraphic map & rock hammer prop.',
  },
  {
    id: 'opal_fossil_display_stand',
    name: 'Opal & Fossil Display Stand',
    shortName: 'Opal Stand',
    category: 'decor',
    timberCost: 2,
    stoneCost: 3,
    craftIngredients: { flint_stone: 3, timber: 2, fossil_bone: 1 },
    description: 'Carved stone-and-timber display pedestal showcasing a glowing opalized fossil.',
  },
  {
    id: 'timber_camp_bench_table',
    name: 'Timber Camp Bench & Table',
    shortName: 'Bench Table',
    category: 'decor',
    timberCost: 5,
    stoneCost: 0,
    craftIngredients: { timber: 5 },
    description: 'Rustic timber table & twin camp benches beside your Campfire & Cooking Pot.',
  },
  {
    id: 'expedition_banner_skull_rack',
    name: 'Expedition Banner & Skull Rack',
    shortName: 'Skull Banner',
    category: 'decor',
    timberCost: 3,
    stoneCost: 0,
    craftIngredients: { timber: 3, plant_fiber: 3, fossil_bone: 1 },
    description: 'Weathered STRATA field banner pole with mounted prehistoric skull rack.',
  },
  {
    id: 'sample_barrel_rock_crate',
    name: 'Sample Barrel & Rock Crate',
    shortName: 'Sample Crate',
    category: 'decor',
    timberCost: 3,
    stoneCost: 3,
    craftIngredients: { timber: 3, flint_stone: 3 },
    description: 'Iron-hooped expedition barrel paired with a geological core-sample crate.',
  },
  {
    id: 'timber_garden_plot',
    name: 'Timber Raised Garden Plot',
    shortName: 'Garden Plot',
    category: 'farming',
    timberCost: 3,
    stoneCost: 2,
    craftIngredients: { timber: 3, flint_stone: 2, plant_fiber: 2 },
    description: 'Cretaceous planter for Lovellea Berries, Fern Spores & Horsetails ([E] Plant / Water / Harvest; rain auto-waters).',
  },
  {
    id: 'spike_barricade',
    name: 'Sharpened Spike Barricade',
    shortName: 'Spike Wall',
    category: 'defense',
    timberCost: 3,
    stoneCost: 2,
    craftIngredients: { timber: 3, flint_stone: 2, plant_fiber: 1 },
    description: 'Outward-angled flint-stake palisade that blocks predators and inflicts thorn damage + knockback on lunging carnivores.',
  },
  {
    id: 'ore_jaw_trap',
    name: 'Ore Snare / Jaw Trap',
    shortName: 'Jaw Trap',
    category: 'defense',
    timberCost: 1,
    stoneCost: 0,
    craftIngredients: { scrap_metal: 2, timber: 1, amber_resin: 1 },
    description: 'Ground foothold trap snapping shut on hostile carnivores (burst damage + 5s immobilize; peaceful fauna safe; [E] re-arm).',
  },
  {
    id: 'sonic_repellent_beacon',
    name: 'Sonic Perimeter Repellent Beacon',
    shortName: 'Repel Beacon',
    category: 'defense',
    timberCost: 2,
    stoneCost: 0,
    craftIngredients: { timber: 2, scrap_metal: 2, amber_resin: 1 },
    description: 'Amber-pulsing camp perimeter mast projecting a 22m Safe Sanctuary Radius that makes wild predators steer around camp.',
  },
  // --- CABIN FURNITURE & DECO ---
  {
    id: 'expedition_lounge_chair',
    name: 'Expedition Lounge Chair & Stool',
    shortName: 'Lounge Chair',
    category: 'decor',
    timberCost: 2,
    stoneCost: 0,
    craftIngredients: { timber: 2, stick: 2, plant_fiber: 2, hide: 1 },
    description: 'Hand-crafted timber camp chair with warm hide cushions and footrest. Press [E] to sit and recover Stamina faster.',
  },
  {
    id: 'paleo_bookshelf',
    name: 'Paleo Bookshelf & Specimen Rack',
    shortName: 'Bookshelf',
    category: 'decor',
    timberCost: 4,
    stoneCost: 0,
    craftIngredients: { timber: 4, stick: 2, flint_stone: 2 },
    description: 'Tall cabin bookcase stocked with field journals, stratigraphy ledgers, and mineral specimens.',
  },
  {
    id: 'woven_cabin_rug',
    name: 'Woven Cabin Rug',
    shortName: 'Cabin Rug',
    category: 'decor',
    timberCost: 0,
    stoneCost: 0,
    craftIngredients: { plant_fiber: 4, hide: 1 },
    description: 'Warm Gondwanan ochre-and-indigo woven floor rug. Fully walkable with zero clipping.',
  },
  {
    id: 'potted_fern_planter',
    name: 'Potted Cretaceous Fern Planter',
    shortName: 'Potted Fern',
    category: 'decor',
    timberCost: 1,
    stoneCost: 2,
    craftIngredients: { flint_stone: 2, timber: 1, plant_fiber: 2 },
    description: 'Carved stone cabin pot displaying lush Mesozoic fronds for natural camp ambience.',
  },
  {
    id: 'cabin_gear_table',
    name: 'Cabin Gear Side Table',
    shortName: 'Gear Table',
    category: 'decor',
    timberCost: 2,
    stoneCost: 0,
    craftIngredients: { timber: 2, stick: 2, ore_ingots: 1 },
    description: 'Compact expedition side table topped with an enamel mug, compass, and field radio.',
  },
  // --- SOLAR POWER & INTERACTIVE LIGHTS ---
  {
    id: 'solar_panel_rig',
    name: 'Expedition Solar Panel Rig',
    shortName: 'Solar Panel',
    category: 'power',
    timberCost: 2,
    stoneCost: 2,
    craftIngredients: { ore_ingots: 3, flint_stone: 2, timber: 2 },
    description: 'Angled photovoltaic array & battery pack powering all solar lights and sprinklers within 28m. [E] toggles Auto Dusk-to-Dawn vs Always On.',
  },
  {
    id: 'solar_tripod_floodlight',
    name: 'Solar Tripod Floodlight',
    shortName: 'Floodlight',
    category: 'power',
    timberCost: 1,
    stoneCost: 0,
    craftIngredients: { ore_ingots: 2, stick: 2, flint_stone: 1 },
    description: 'Adjustable expedition work light on a tripod. Press [E] to toggle Warm Amber / Cool White / Off.',
  },
  {
    id: 'cabin_lantern_sconce',
    name: 'Cabin Wall Lantern Sconce',
    shortName: 'Wall Sconce',
    category: 'power',
    timberCost: 0,
    stoneCost: 0,
    craftIngredients: { ore_ingots: 1, stick: 2, plant_fiber: 1 },
    description: 'Snaps cleanly onto cabin walls or fort posts. Press [E] to toggle cozy amber glow On/Off.',
  },
  {
    id: 'solar_path_bollard',
    name: 'Solar Path Bollard',
    shortName: 'Path Bollard',
    category: 'power',
    timberCost: 0,
    stoneCost: 1,
    craftIngredients: { flint_stone: 1, ore_ingots: 1, stick: 1 },
    description: 'Compact low-profile camp trail marker light. Auto-illuminates at dusk when powered or toggled via [E].',
  },
  // --- EXPANDED CRETACEOUS FARMING ---
  {
    id: 'deep_orchard_planter',
    name: 'Deep Orchard Planter',
    shortName: 'Orchard Plot',
    category: 'farming',
    timberCost: 4,
    stoneCost: 3,
    craftIngredients: { timber: 4, flint_stone: 3, stick: 2 },
    description: 'Stone-edged deep root bed required for dwarf Ginkgo wintonensis saplings, Cycad palms, and Podocarp shrubs.',
  },
  {
    id: 'aquatic_hydro_trough',
    name: 'Aquatic Hydro-Trough',
    shortName: 'Hydro-Trough',
    category: 'farming',
    timberCost: 4,
    stoneCost: 2,
    craftIngredients: { timber: 4, flint_stone: 2, ore_ingots: 1 },
    description: 'Water-filled Cretaceous wetland basin that stays permanently watered for Nelumbites Lotus Tubers & Horsetails.',
  },
  {
    id: 'timber_compost_bin',
    name: 'Timber Compost Bin',
    shortName: 'Compost Bin',
    category: 'farming',
    timberCost: 3,
    stoneCost: 0,
    craftIngredients: { timber: 3, stick: 3, plant_fiber: 2 },
    description: 'Converts surplus Fiber, Herbs, or Sticks into rich Paleo-Fertilizer (2× growth speed + bonus harvest yield).',
  },
  {
    id: 'rainwater_catcher_barrel',
    name: 'Rainwater Catcher Barrel',
    shortName: 'Rain Barrel',
    category: 'farming',
    timberCost: 3,
    stoneCost: 0,
    craftIngredients: { timber: 3, ore_ingots: 1, plant_fiber: 2 },
    description: 'Passively collects clean H₂O (3× faster in rain). Press [E] to refill your canteen or water crops.',
  },
  {
    id: 'solar_drip_sprinkler',
    name: 'Solar Drip Sprinkler',
    shortName: 'Sprinkler',
    category: 'farming',
    timberCost: 1,
    stoneCost: 1,
    craftIngredients: { ore_ingots: 2, flint_stone: 1, stick: 2 },
    description: 'When within 28m of a Solar Panel Rig, automatically waters every farm plot within 12m with a gentle mist.',
  },
  // --- FORT ARCHITECTURE & DECO ---
  {
    id: 'fort_gatehouse',
    name: 'Fortified Gatehouse Arch (4m)',
    shortName: 'Fort Gatehouse',
    category: 'fort',
    timberCost: 6,
    stoneCost: 8,
    craftIngredients: { cut_stone_bricks: 4, iron_braced_timber: 3, ore_ingots: 2 },
    description: 'Twin crenellated stone towers with animated swinging iron-banded double gates. Blocks predators when shut ([E] Open/Close).',
  },
  {
    id: 'fort_crenellated_wall',
    name: 'Fort Crenellated Battlement Wall',
    shortName: 'Fort Wall',
    category: 'fort',
    timberCost: 2,
    stoneCost: 5,
    craftIngredients: { cut_stone_bricks: 3, iron_braced_timber: 1 },
    description: 'Thick dressed-stone perimeter wall crowned with classic merlon battlements.',
  },
  {
    id: 'fort_watchtower',
    name: 'Fort Corner Watchtower',
    shortName: 'Watchtower',
    category: 'fort',
    timberCost: 6,
    stoneCost: 8,
    craftIngredients: { cut_stone_bricks: 4, iron_braced_timber: 3, timber: 2 },
    description: 'Elevated fortified lookout with climbable rear stairs and a walkable crenellated archery parapet (+2.6m).',
  },
  {
    id: 'fort_embrasure_wall',
    name: 'Fort Arrow-Slit / Embrasure Wall',
    shortName: 'Embrasure Wall',
    category: 'fort',
    timberCost: 2,
    stoneCost: 5,
    craftIngredients: { cut_stone_bricks: 3, iron_braced_timber: 1, ore_ingots: 1 },
    description: 'Reinforced firing wall with an armored iron shutter ([E] Open/Close) for shooting arrows safely from cover.',
  },
  {
    id: 'fort_bastion_pillar',
    name: 'Fort Bastion Corner Pillar',
    shortName: 'Bastion Pillar',
    category: 'fort',
    timberCost: 1,
    stoneCost: 4,
    craftIngredients: { cut_stone_bricks: 2, iron_braced_timber: 1 },
    description: 'Heavy square masonry bastion anchoring fort corners with a walkable rampart cap (+2.5m).',
  },
  {
    id: 'mounted_fossil_skull_crest',
    name: 'Mounted Fossil Skull Crest',
    shortName: 'Skull Crest',
    category: 'fort',
    timberCost: 1,
    stoneCost: 2,
    craftIngredients: { timber: 2, cut_stone_bricks: 1, ore_ingots: 1 },
    description: 'Trophy wall plaque displaying a sculpted Cretaceous predator skull & bronze shield. Snaps to fort/cabin walls.',
  },
  {
    id: 'fort_weapon_rack',
    name: 'Fort Weapon & Tool Rack',
    shortName: 'Weapon Rack',
    category: 'fort',
    timberCost: 3,
    stoneCost: 0,
    craftIngredients: { iron_braced_timber: 1, stick: 3, ore_ingots: 1 },
    description: 'Standing armory rack neatly displaying expedition spears, field bow, and geology picks.',
  },
  {
    id: 'weather_radio_mast',
    name: 'Expedition Weather & Radio Mast',
    shortName: 'Radio Mast',
    category: 'fort',
    timberCost: 1,
    stoneCost: 2,
    craftIngredients: { ore_ingots: 3, cut_stone_bricks: 1, stick: 2 },
    description: 'Fort communication antenna with a continuously spinning cup anemometer and amber beacon tip.',
  },
  {
    id: 'iron_fire_brazier',
    name: 'Iron Fire Brazier',
    shortName: 'Fire Brazier',
    category: 'fort',
    timberCost: 1,
    stoneCost: 2,
    craftIngredients: { cut_stone_bricks: 1, ore_ingots: 2, stick: 3 },
    description: 'Wrought-iron fort sentry cauldron with crackling coals. Press [E] to ignite/extinguish for warmth & torchlight.',
  },
  {
    id: 'stone_gabion_banner',
    name: 'Stone Gabion & Fort Pennant',
    shortName: 'Fort Pennant',
    category: 'fort',
    timberCost: 1,
    stoneCost: 2,
    craftIngredients: { cut_stone_bricks: 1, stick: 2, plant_fiber: 2 },
    description: 'Fortified gabion bollard flying a gently swaying crimson-and-ochre expedition pennant.',
  },
  {
    id: 'castle_flagstone_floor',
    name: 'Castle Flagstone Room Tile',
    shortName: 'Flagstone Floor',
    category: 'castle',
    timberCost: 0,
    stoneCost: 3,
    craftIngredients: { cut_stone_bricks: 2, flint_stone: 2 },
    description: 'Dressed limestone & dark slate flagstone room slab snapping edge-to-edge on terrain or decks.',
  },
  {
    id: 'castle_stone_archway',
    name: 'Grand Stone Castle Archway',
    shortName: 'Stone Archway',
    category: 'castle',
    timberCost: 1,
    stoneCost: 4,
    craftIngredients: { cut_stone_bricks: 3, timber: 1 },
    description: 'Tall carved Romanesque-Gothic stone archway with keystone and open walk-through span.',
  },
  {
    id: 'castle_fluted_pillar',
    name: 'Carved Fluted Stone Pillar',
    shortName: 'Fluted Pillar',
    category: 'castle',
    timberCost: 0,
    stoneCost: 3,
    craftIngredients: { cut_stone_bricks: 2, flint_stone: 2 },
    description: 'Carved fluted limestone column with stepped base plinth and corbelled capital for vaulted halls.',
  },
  {
    id: 'castle_vaulted_wall',
    name: 'Castle Vaulted Wall',
    shortName: 'Vaulted Wall',
    category: 'castle',
    timberCost: 1,
    stoneCost: 3,
    craftIngredients: { cut_stone_bricks: 3, flint_stone: 1 },
    description: 'Dressed ashlar castle room wall with carved oak wainscoting, pilasters, and full shelter.',
  },
  {
    id: 'castle_opal_lancet_window',
    name: 'Castle Opal Lancet Window',
    shortName: 'Opal Window',
    category: 'castle',
    timberCost: 0,
    stoneCost: 4,
    craftIngredients: { cut_stone_bricks: 3, scrap_metal: 2 },
    description: 'Pointed stone lancet & rose tracery wall inlaid with translucent stained amber, cobalt & emerald opal.',
  },
  {
    id: 'castle_timber_vault_ceiling',
    name: 'Castle Timber-Vault Ceiling',
    shortName: 'Vault Ceiling',
    category: 'castle',
    timberCost: 3,
    stoneCost: 2,
    craftIngredients: { cut_stone_bricks: 2, timber: 3, iron_braced_timber: 1 },
    description: 'Beamed vaulted castle ceiling & walkable upper deck; supports hanging chandeliers and shelters rooms below.',
  },
  {
    id: 'castle_stone_staircase',
    name: 'Castle Stone Staircase',
    shortName: 'Stone Stairs',
    category: 'castle',
    timberCost: 1,
    stoneCost: 5,
    craftIngredients: { cut_stone_bricks: 4, flint_stone: 2, iron_braced_timber: 1 },
    description: 'Stepped dressed-stone staircase with carved balustrades ascending smoothly to 2nd-story keeps.',
  },
  {
    id: 'carved_oak_church_pew',
    name: 'Carved Oak Church Pew',
    shortName: 'Church Pew',
    category: 'castle',
    timberCost: 3,
    stoneCost: 0,
    craftIngredients: { timber: 3, stick: 2, amber_resin: 1, plant_fiber: 2 },
    description: 'Dark-oak chapel pew with gothic arched ends & crimson runner. Press [E] to sit (+2.4× Stamina Regen).',
  },
  {
    id: 'castle_stone_lectern',
    name: 'Carved Stone Lectern / Altar',
    shortName: 'Stone Lectern',
    category: 'castle',
    timberCost: 2,
    stoneCost: 3,
    craftIngredients: { cut_stone_bricks: 2, timber: 2 },
    description: 'Stepped limestone lectern holding an open parchment chronicle, beeswax candle, and Cretaceous opal crest.',
  },
  {
    id: 'iron_candle_chandelier',
    name: 'Wrought-Iron Candle Chandelier',
    shortName: 'Chandelier',
    category: 'castle',
    timberCost: 1,
    stoneCost: 1,
    craftIngredients: { scrap_metal: 3, amber_resin: 2, timber: 1 },
    description: 'Suspended iron wheel chandelier snapping beneath ceilings or arches. Press [E] to light/extinguish candles.',
  },
  {
    id: 'iron_candle_sconce',
    name: 'Wrought-Iron Candle Sconce',
    shortName: 'Candle Sconce',
    category: 'castle',
    timberCost: 1,
    stoneCost: 1,
    craftIngredients: { scrap_metal: 2, amber_resin: 1, timber: 1 },
    description: 'Wall-mounted Gothic iron twin-candle sconce. Press [E] to light/extinguish warm flickering candlelight.',
  },
  {
    id: 'grand_banquet_table',
    name: 'Grand Banquet Table',
    shortName: 'Banquet Table',
    category: 'castle',
    timberCost: 4,
    stoneCost: 0,
    craftIngredients: { timber: 4, plant_fiber: 2, hide: 1 },
    description: 'Long dark-oak castle hall dining table with crimson-ochre runner, goblets, and brass candlesticks.',
  },
  {
    id: 'woven_hall_tapestry',
    name: 'Woven Hall Tapestry',
    shortName: 'Hall Tapestry',
    category: 'castle',
    timberCost: 1,
    stoneCost: 0,
    craftIngredients: { plant_fiber: 3, hide: 1, stick: 2 },
    description: 'Tall vertical ceremonial heraldic wall tapestry snapping flush onto castle, fort, or cabin walls.',
  },
  // --- PASSIVE FISHING TRAPS ---
  {
    id: 'woven_fish_trap',
    name: 'Woven Reed Funnel Fish Trap',
    shortName: 'Fish Trap',
    category: 'ocean',
    timberCost: 2,
    stoneCost: 0,
    craftIngredients: { stick: 4, plant_fiber: 5 },
    description: 'Place in shallow river or billabong water (0.2m–2.5m depth). Passively catches prehistoric fishes; [E] Collects.',
  },
  {
    id: 'iron_reef_trap',
    name: 'Iron-Wire Deep Reef Trap',
    shortName: 'Reef Trap',
    category: 'ocean',
    timberCost: 3,
    stoneCost: 0,
    craftIngredients: { scrap_metal: 3, timber: 3, plant_fiber: 3 },
    description: 'Weighted iron-wire cage placed in deeper water (1.0m–8.0m depth). Passively catches Flindersichthys, clams & fossil bits; [E] Collects.',
  },
  // --- METAL-REBAR HOUSES & UPGRADED TRAPS ---
  {
    id: 'rebar_foundation_slab',
    name: 'Rebar Sandstone Foundation Slab',
    shortName: 'Rebar Floor',
    category: 'fort',
    timberCost: 0,
    stoneCost: 3,
    craftIngredients: { sandstone_slate: 3, metal_rebar_frame: 1 },
    description: 'Heavy brushed-steel Rebar & Sandstone Slate desert house foundation with elevated canyon footings.',
  },
  {
    id: 'rebar_sandstone_wall',
    name: 'Rebar Reinforced Sandstone Wall',
    shortName: 'Rebar Wall',
    category: 'fort',
    timberCost: 0,
    stoneCost: 3,
    craftIngredients: { sandstone_slate: 3, metal_rebar_frame: 1 },
    description: 'Bolted Sandstone Slate & Metal-Rebar exterior desert wall providing thermal heat insulation and predator resistance.',
  },
  {
    id: 'rebar_sandstone_roof',
    name: 'Rebar Insulated Roof Canopy',
    shortName: 'Rebar Roof',
    category: 'fort',
    timberCost: 0,
    stoneCost: 3,
    craftIngredients: { sandstone_slate: 3, metal_rebar_frame: 1 },
    description: 'Reflective Rebar-trussed sandstone roof slab shielding interior rooms from desert sun and heat.',
  },
  {
    id: 'rebar_blast_door',
    name: 'Rebar Sliding Blast Door',
    shortName: 'Blast Door',
    category: 'fort',
    timberCost: 0,
    stoneCost: 2,
    craftIngredients: { sandstone_slate: 2, metal_rebar_frame: 2, scrap_metal: 2 },
    description: 'Heavy bolted Rebar compound door frame with animated steel-ribbed door ([E] Open/Close) for fortified desert outposts.',
  },
  {
    id: 'rebar_reinforced_window',
    name: 'Rebar Amber-Glass Window Wall',
    shortName: 'Rebar Window',
    category: 'fort',
    timberCost: 0,
    stoneCost: 2,
    craftIngredients: { sandstone_slate: 2, metal_rebar_frame: 1, amber_quartz_crystal: 1 },
    description: 'Sandstone & Rebar wall fitted with heat-shielded Amber-Quartz louvre shutters ([E] Open/Close).',
  },
  {
    id: 'rebar_razor_barricade',
    name: 'Rebar Razor Perimeter Barricade',
    shortName: 'Razor Wall',
    category: 'defense',
    timberCost: 2,
    stoneCost: 0,
    craftIngredients: { metal_rebar_frame: 2, scrap_metal: 2, stick: 2 },
    description: 'Upgraded steel Rebar defensive barricade with serrated titanium cross-blades that shred lunging predators.',
  },
  {
    id: 'rebar_snap_clamp_trap',
    name: 'Rebar Heavy Snap-Clamp Trap',
    shortName: 'Snap Clamp',
    category: 'defense',
    timberCost: 0,
    stoneCost: 0,
    craftIngredients: { metal_rebar_frame: 1, titanium_bauxite_ore: 2, amber_resin: 1 },
    description: 'Titanium-spring Rebar clamp trap dealing 85 burst damage + 7s immobilize to charging carnivores ([E] Re-arm).',
  },
  {
    id: 'crystal_thermal_pylon',
    name: 'Crystal Thermal-Arc Defense Pylon',
    shortName: 'Thermal Pylon',
    category: 'defense',
    timberCost: 0,
    stoneCost: 2,
    craftIngredients: { titanium_bauxite_ore: 2, amber_quartz_crystal: 2, magma_sun_crystal: 1, metal_rebar_frame: 1 },
    description: 'Glowing Magma-Sun & Amber-Quartz Rebar pylon that repels predators and zaps intruders within 14m using a pooled thermal arc.',
  },
  {
    id: 'dna_sequencer_bench',
    name: 'Field DNA Sequencer Workbench',
    shortName: 'DNA Bench',
    category: 'station',
    timberCost: 2,
    stoneCost: 0,
    craftIngredients: { scrap_metal: 2, amber_quartz_crystal: 1, amber_resin: 2, timber: 2 },
    description: 'BETA v1.2 bio-lab bench ([E]) converting Amber Resin, Fossil Bone & Venom/Chitin into Bio-Taming Kibble & Apex Scent Lures.',
  },
  {
    id: 'field_bunk',
    name: 'Expedition Field Bunk',
    shortName: 'Field Bunk',
    category: 'interior',
    timberCost: 4,
    stoneCost: 0,
    craftIngredients: { timber: 4, hide: 2 },
    description: 'Timber & pelt field bunk ([E] Time-of-Day Rest Dial: Dawn/Midday/Dusk). Restores HP/Stamina/Warmth & advances farm timers.',
  },
  {
    id: 'apothecary_mortar',
    name: 'Apothecary Mortar',
    shortName: 'Apothecary',
    category: 'station',
    timberCost: 2,
    stoneCost: 3,
    craftIngredients: { flint_stone: 3, amber_quartz_crystal: 1, timber: 2 },
    description: 'Carved basalt & quartz brewing station ([E]) for Prehistoric Remedies & Buff Tonics. +35% bonus brew inside a Bio-Dome!',
  },
  {
    id: 'bio_dome_greenhouse',
    name: 'Bio-Dome Greenhouse Frame',
    shortName: 'Bio-Dome',
    category: 'farming',
    timberCost: 4,
    stoneCost: 0,
    craftIngredients: { scrap_metal: 4, timber: 4, amber_quartz_crystal: 1 },
    description: 'Geodesic glass & steel greenhouse enclosure. Doubles enclosed Farm Plot growth speed (2×) & boosts Apothecary Mortar yield (+35%).',
  },
  {
    id: 'redwood_swamp_stilt_deck',
    name: 'Redwood Swamp Stilt Foundation',
    shortName: 'Swamp Stilt Deck',
    category: 'structure',
    timberCost: 2,
    stoneCost: 0,
    craftIngredients: { redwood_heartwood: 3, timber: 2 },
    description: 'Elevated rot-resistant Sequoites redwood pilings snapping cleanly to peat mudflats & shallow swamp edges (-0.6m to +2.1m).',
  },
  {
    id: 'cedar_shingle_pitched_roof',
    name: 'Cedar-Shingle Pitched Roof',
    shortName: 'Cedar Roof',
    category: 'structure',
    timberCost: 2,
    stoneCost: 0,
    craftIngredients: { cedar_shingle_bark: 3, stick: 2, czekanowskia_thatch: 2 },
    description: 'Weatherproof split-bark shingle pitched roof with Czekanowskia needle thatch ridge sealing northern shelters from rain & chill.',
  },
  {
    id: 'polar_larch_cabin_wall',
    name: 'Polar Larch Insulated Cabin Wall',
    shortName: 'Larch Wall',
    category: 'structure',
    timberCost: 2,
    stoneCost: 0,
    craftIngredients: { larch_polar_timber: 3, amber_resin: 1, plant_fiber: 2 },
    description: 'Heavy resin-caulked high-latitude larch log wall granting cabin shelter and nearby cold-biome warmth.',
  },
  {
    id: 'ginkgo_oil_lantern',
    name: 'Ginkgo-Oil Field Beacon Lantern',
    shortName: 'Ginkgo Lantern',
    category: 'decor',
    timberCost: 1,
    stoneCost: 0,
    craftIngredients: { ginkgo_nut_oil: 2, scrap_metal: 1, stick: 2 },
    description: 'Standalone amber Ginkgo-Oil beacon lantern ([E] light/extinguish) radiating warm light & cold-weather comfort.',
  },
  {
    id: 'conifer_curing_rack',
    name: 'Resin & Bark Curing Rack',
    shortName: 'Curing Rack',
    category: 'station',
    timberCost: 2,
    stoneCost: 0,
    craftIngredients: { cedar_shingle_bark: 2, czekanowskia_thatch: 2, stick: 3 },
    description: 'Boreal drying trestle & copper press ([E]) pressing Ginkgo Seeds + Sticks into Ginkgo Nut Oil & curing Cedar Bark into Amber Resin.',
  },
  {
    id: 'boreal_sapling_planter',
    name: 'Cold-Frame Boreal Sapling Planter',
    shortName: 'Boreal Planter',
    category: 'farming',
    timberCost: 2,
    stoneCost: 0,
    craftIngredients: { larch_polar_timber: 2, redwood_heartwood: 2, paleo_fertilizer: 1 },
    description: 'Insulated cold-frame conifer & ginkgo nursery bed ([E]) granting +25% faster growth & +1 bonus harvest yield.',
  },
];

export const BUILD_PIECE_BY_ID: Record<BuildPieceId, BuildPieceDef> = BUILD_PIECES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<BuildPieceId, BuildPieceDef>
);

export const MATERIAL_TIER_LABELS: Record<BuildMaterialTier, string> = {
  timber: 'Timber Cabin',
  stone_basalt: 'Stone & Basalt',
  lab_steel: 'Lab Steel & Glass',
};

export interface PlacedBuildPiece {
  id: string;
  type: BuildPieceId;
  tier: BuildMaterialTier;
  siteId: ExpeditionRegionId;
  eraId: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
  rotSteps: number; // 0, 1, 2, 3 (multiples of PI/2)
  meshGroup: THREE.Group;
  colliderIds: string[];
  /** For doorways & double paddock gates */
  isOpen?: boolean;
  doorPivot?: THREE.Group;
  doorPivotRight?: THREE.Group;
  doorOpenAngle?: number;
  /** For storage chests & animated storage containers */
  lidPivot?: THREE.Group;
  lidAxis?: 'x' | 'y';
  lidBaseY?: number;
  chestOpenAngle?: number;
  /** For lanterns, mooring posts, hearth campfires & chimneys */
  light?: THREE.PointLight;
  flameMesh?: THREE.Mesh;
  /** For Rain Catcher Still (0..6 clean sips stored) */
  waterSips?: number;
  /** For Fossil Trophy Pedestal */
  trophyId?: TrophySpecimenId | null;
  trophyMount?: THREE.Group;
  /** For Craftable Storage Containers */
  label?: string;
  categoryTag?: ChestCategoryTag;
  storageItems?: Record<string, number>;
  /** For Cretaceous Farming Plots */
  cropType?: FarmCropType | null;
  growthStage?: number; // 0 = empty, 1 = sprout, 2 = growing, 3 = harvestable
  watered?: boolean;
  fertilized?: boolean;
  plantedAt?: number;
  cropMeshGroup?: THREE.Group;
  wetSoilMesh?: THREE.Mesh;
  fertilizedSoilMesh?: THREE.Mesh;
  /** For Compost Bin & Rainwater Catcher Barrel */
  compostCount?: number;
  compostStartedAt?: number;
  fertilizerReady?: number;
  barrelWater?: number; // 0..10 clean H2O units
  /** For Solar Power Rig & Interactive Lights */
  lightOn?: boolean;
  autoNight?: boolean;
  lightMode?: 'warm' | 'white';
  solarBatteryPct?: number;
  lightBulbMesh?: THREE.Mesh;
  lightHaloMesh?: THREE.Mesh;
  solarLedMesh?: THREE.Mesh;
  /** For Fort Embrasure Shutter, Radio Mast Anemometer, Swaying Pennant */
  shutterPivot?: THREE.Group;
  shutterOpenAngle?: number;
  anemometerPivot?: THREE.Group;
  bannerPivot?: THREE.Group;
  /** For Base Defense Traps */
  trapArmed?: boolean;
  trapArmedGroup?: THREE.Group;
  trapSprungGroup?: THREE.Group;
  sonicGlowMesh?: THREE.Mesh;
  /** For Crystal Thermal-Arc Pylon */
  pylonArcMesh?: THREE.Mesh;
  pylonArcTimer?: number;
  /** For Passive Fishing Traps */
  caughtFishItems?: Record<string, number>;
  trapLastCatchAt?: number;
  /** True if placed from a [C] crafted kit (refunded to kit count on demolish) */
  placedWithKit?: boolean;
  /** Player UID who placed the piece for anti-grief protection */
  ownerId?: string;
}

export interface SerializedBuildPiece {
  id?: string;
  type: BuildPieceId;
  siteId?: ExpeditionRegionId;
  eraId?: string;
  tier?: BuildMaterialTier;
  x: number;
  y: number;
  z: number;
  rotY?: number;
  rotSteps: number;
  isOpen?: boolean;
  waterSips?: number;
  trophyId?: TrophySpecimenId | null;
  label?: string;
  categoryTag?: ChestCategoryTag;
  storageItems?: Record<string, number>;
  cropType?: FarmCropType | null;
  growthStage?: number;
  watered?: boolean;
  fertilized?: boolean;
  plantedAt?: number;
  compostCount?: number;
  compostStartedAt?: number;
  fertilizerReady?: number;
  barrelWater?: number;
  lightOn?: boolean;
  autoNight?: boolean;
  lightMode?: 'warm' | 'white';
  solarBatteryPct?: number;
  trapArmed?: boolean;
  caughtFishItems?: Record<string, number>;
  placedWithKit?: boolean;
  ownerId?: string;
}

export interface BuildCraftHook {
  getKitCount: (pieceId: string) => number;
  consumeKit: (pieceId: string) => boolean;
  refundKit: (pieceId: string) => void;
}

export type StorageDemolishTransferFn = (
  items: Record<string, number>
) => { ok: boolean; returnedCount: number; reason?: string };

export type FarmPickupRefundFn = (
  cropType: FarmCropType,
  growthStage: number
) => string;

export interface BuildPlacementPreview {
  valid: boolean;
  affordable: boolean;
  snapped: boolean;
  snapLabel: string;
  x: number;
  y: number;
  z: number;
  rotSteps: number;
  reason?: string;
}

interface BuildDustParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  scale: number;
  life: number;
  maxLife: number;
}

const GRID_STEP = 2.0;
const WALL_HEIGHT = 2.5;
const FOUNDATION_DECK_THICKNESS = 0.28;
const MAX_BUILD_DUST = 48;

const _rayDir = new THREE.Vector3();
const _rayOrigin = new THREE.Vector3();
const _rayPos = new THREE.Vector3();
const _dustDummy = new THREE.Object3D();
const _trapOrigin = new THREE.Vector3();
const _arcDir = new THREE.Vector3();

function normalizeRotSteps(steps: number): number {
  return ((steps % 4) + 4) % 4;
}

/**
 * BaseBuilderSystem.ts
 * 100% STRICT Blockbench (THREE.BoxGeometry ONLY + NearestFilter pixel textures) Base Building Engine:
 * - 2m × 2m magnetic snapping (Foundations edge-to-edge, Walls on edges or stacked multi-story,
 *   Roofs on top of walls, Stairs on foundation edges, Lanterns on wall faces, Interior props on floors).
 * - Automatic terrain-extending stilts/plinths on Foundations & Stairs so zero cabins float on hillsides.
 * - Solid CollisionSystem integration so closed Doors & Walls block stalking predators while opened Doors
 *   ([E]) let the player walk smoothly indoors.
 * - Walkable deck & smooth stair-ramp elevation queries.
 * - Per-region localStorage persistence.
 */
export class BaseBuilderSystem {
  private scene: THREE.Scene;
  private region: ExpeditionRegionId;
  private eraId: string;
  public pieces: Map<string, PlacedBuildPiece> = new Map();
  private pieceCounter = 1;

  // Interactive build mode state
  public isBuildMode = false;
  public selectedPieceIndex = 0;
  public rotSteps = 0;
  public freeBuild = false;
  public materialTier: BuildMaterialTier = 'timber';
  private undoStack: string[] = [];

  // Ghost preview group & visual damping
  private ghostRoot: THREE.Group;
  private ghostPieceType: BuildPieceId | null = null;
  private ghostTier: BuildMaterialTier = 'timber';
  private ghostDisplayYaw = 0;
  private lastPreview: BuildPlacementPreview = {
    valid: false,
    affordable: true,
    snapped: false,
    snapLabel: '',
    x: 0,
    y: 0,
    z: 0,
    rotSteps: 0,
  };

  // Shared procedural pixel materials (NearestFilter)
  private logMat!: THREE.MeshStandardMaterial;
  private plankMat!: THREE.MeshStandardMaterial;
  private darkTimberMat!: THREE.MeshStandardMaterial;
  private stoneMat!: THREE.MeshStandardMaterial;
  private stoneTrimMat!: THREE.MeshStandardMaterial;
  private basaltMat!: THREE.MeshStandardMaterial;
  private basaltTrimMat!: THREE.MeshStandardMaterial;
  private labSteelMat!: THREE.MeshStandardMaterial;
  private labTrimMat!: THREE.MeshStandardMaterial;
  private pontoonDrumMat!: THREE.MeshStandardMaterial;
  private copperMat!: THREE.MeshStandardMaterial;
  private waterTankMat!: THREE.MeshStandardMaterial;
  private foliageMat!: THREE.MeshStandardMaterial;
  private opalMat!: THREE.MeshStandardMaterial;
  private glendoniteMat!: THREE.MeshStandardMaterial;
  private chimbuitesMat!: THREE.MeshStandardMaterial;
  private quartzMat!: THREE.MeshStandardMaterial;
  private shingleMat!: THREE.MeshStandardMaterial;
  private ironMat!: THREE.MeshStandardMaterial;
  private canvasMat!: THREE.MeshStandardMaterial;
  private blanketMat!: THREE.MeshStandardMaterial;
  private glassMat!: THREE.MeshStandardMaterial;
  private lanternGlowMat!: THREE.MeshStandardMaterial;
  private wovenFiberMat!: THREE.MeshStandardMaterial;
  private darkTwigMat!: THREE.MeshStandardMaterial;
  private gardenSoilMat!: THREE.MeshStandardMaterial;
  private wetSoilMat!: THREE.MeshStandardMaterial;
  private berryRedMat!: THREE.MeshStandardMaterial;
  private horsetailMat!: THREE.MeshStandardMaterial;
  private flintStakeMat!: THREE.MeshStandardMaterial;
  private sonicPulseMat!: THREE.MeshStandardMaterial;
  private hideCushionMat!: THREE.MeshStandardMaterial;
  private rugPatternMat!: THREE.MeshStandardMaterial;
  private solarCellMat!: THREE.MeshStandardMaterial;
  private bookRedMat!: THREE.MeshStandardMaterial;
  private bookBlueMat!: THREE.MeshStandardMaterial;
  private bookOchreMat!: THREE.MeshStandardMaterial;
  private enamelMugMat!: THREE.MeshStandardMaterial;
  private bulbWarmOnMat!: THREE.MeshStandardMaterial;
  private bulbWhiteOnMat!: THREE.MeshStandardMaterial;
  private bulbOffMat!: THREE.MeshStandardMaterial;
  private lightHaloWarmMat!: THREE.MeshBasicMaterial;
  private lightHaloWhiteMat!: THREE.MeshBasicMaterial;
  private solarLedDayMat!: THREE.MeshStandardMaterial;
  private solarLedNightMat!: THREE.MeshStandardMaterial;
  private solarLedIdleMat!: THREE.MeshStandardMaterial;
  private fertilizedSoilMat!: THREE.MeshStandardMaterial;
  private ginkgoGoldMat!: THREE.MeshStandardMaterial;
  private lotusPinkMat!: THREE.MeshStandardMaterial;
  private podocarpCrimsonMat!: THREE.MeshStandardMaterial;
  private fortBrickMat!: THREE.MeshStandardMaterial;
  private ironTimberMat!: THREE.MeshStandardMaterial;
  private castleLimestoneMat!: THREE.MeshStandardMaterial;
  private castleSlateMat!: THREE.MeshStandardMaterial;
  private castleOakMat!: THREE.MeshStandardMaterial;
  private castleCrimsonMat!: THREE.MeshStandardMaterial;
  private castleParchmentMat!: THREE.MeshStandardMaterial;
  private castleBeeswaxMat!: THREE.MeshStandardMaterial;
  private castleTapestryMat!: THREE.MeshStandardMaterial;
  private opalGlassAmberMat!: THREE.MeshStandardMaterial;
  private opalGlassCobaltMat!: THREE.MeshStandardMaterial;
  private opalGlassEmeraldMat!: THREE.MeshStandardMaterial;
  private sandstoneMat!: THREE.MeshStandardMaterial;
  private sandstoneRoofMat!: THREE.MeshStandardMaterial;
  private rebarSteelMat!: THREE.MeshStandardMaterial;
  private magmaCrystalMat!: THREE.MeshStandardMaterial;
  private amberCrystalMat!: THREE.MeshStandardMaterial;
  private thermalArcMat!: THREE.MeshBasicMaterial;
  private emberMat!: THREE.MeshBasicMaterial;
  private flameMat!: THREE.MeshBasicMaterial;
  private redwoodTimberMat!: THREE.MeshStandardMaterial;
  private polarLarchMat!: THREE.MeshStandardMaterial;
  private cedarShingleMat!: THREE.MeshStandardMaterial;
  private ghostValidMat!: THREE.MeshStandardMaterial;
  private ghostInvalidMat!: THREE.MeshStandardMaterial;
  private ownedMaterials: THREE.Material[] = [];
  private ownedTextures: THREE.Texture[] = [];

  // Pooled Blockbench dust puffs on placement / removal
  private dustMesh: THREE.InstancedMesh;
  private dustParticles: BuildDustParticle[] = [];
  private dustCursor = 0;

  // Shared 1-draw-call pooled Cretaceous pollinators over mature plots & mist droplets around active sprinklers
  private pollinatorMesh: THREE.InstancedMesh;
  private sprinklerMistMesh: THREE.InstancedMesh;
  private _pieceShadowCandidates: Array<{ id: string; distSq: number }> = [];
  private _allowedPieceShadowIds = new Set<string>();

  // Max 3 pooled PointLights shared dynamically across ALL active camp lights & braziers (castShadow = false)
  private lanternLightPool: THREE.PointLight[] = [];

  // Active animating storage container IDs (zero per-frame work on idle containers!)
  private activeAnimatedStorageIds = new Set<string>();
  // Per-creature cooldown map for Spike Barricade thorn damage
  private spikeCooldownByCreature = new Map<string, number>();
  // Per-pylon fire cooldown map for Crystal Thermal-Arc Pylon
  private pylonCooldownByPylon = new Map<string, number>();

  // Shared baked BufferGeometry + Material cache for placed storage & deco props (zero duplicate geometry/material per instance)
  private propPrefabCache = new Map<
    string,
    Array<{
      geo: THREE.BufferGeometry;
      mat: THREE.Material | THREE.Material[];
      castShadow: boolean;
      receiveShadow: boolean;
      renderOrder: number;
      name: string;
    }>
  >();

  constructor(scene: THREE.Scene, region: ExpeditionRegionId, eraId?: string) {
    this.scene = scene;
    this.region = region;
    this.eraId = eraId ?? getActiveBuildEraId(region);
    this.initMaterials();

    for (let i = 0; i < 3; i++) {
      const pl = new THREE.PointLight(0xffb44c, 2.8, 17.0, 1.35);
      pl.castShadow = false;
      pl.visible = false;
      this.scene.add(pl);
      this.lanternLightPool.push(pl);
    }

    // Shared 1-draw-call ambient Cretaceous pollinators orbiting mature flowering plots (castShadow = false)
    const pollGeo = new THREE.BoxGeometry(0.055, 0.032, 0.07);
    const pollMat = new THREE.MeshStandardMaterial({
      color: 0xe6b84c,
      emissive: 0x996515,
      emissiveIntensity: 0.35,
      roughness: 0.55,
      metalness: 0.08,
    });
    this.ownedMaterials.push(pollMat);
    this.pollinatorMesh = new THREE.InstancedMesh(pollGeo, pollMat, 24);
    this.pollinatorMesh.castShadow = false;
    this.pollinatorMesh.receiveShadow = false;
    this.pollinatorMesh.frustumCulled = false;
    this.pollinatorMesh.count = 0;
    this.pollinatorMesh.visible = false;
    this.scene.add(this.pollinatorMesh);

    // Shared 1-draw-call subtle mist droplets around solar-powered drip sprinklers (castShadow = false)
    const mistGeo = new THREE.BoxGeometry(0.05, 0.05, 0.05);
    const mistMat = new THREE.MeshBasicMaterial({
      color: 0x8fd3e8,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    this.ownedMaterials.push(mistMat);
    this.sprinklerMistMesh = new THREE.InstancedMesh(mistGeo, mistMat, 32);
    this.sprinklerMistMesh.castShadow = false;
    this.sprinklerMistMesh.receiveShadow = false;
    this.sprinklerMistMesh.frustumCulled = false;
    this.sprinklerMistMesh.count = 0;
    this.sprinklerMistMesh.visible = false;
    this.scene.add(this.sprinklerMistMesh);

    this.ghostRoot = new THREE.Group();
    this.ghostRoot.visible = false;
    this.scene.add(this.ghostRoot);

    // Pooled placement/removal dust cubes
    const dustGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
    const dustMat = new THREE.MeshStandardMaterial({
      color: 0xd4c3a3,
      roughness: 0.96,
      metalness: 0.0,
    });
    this.ownedMaterials.push(dustMat);
    this.dustMesh = new THREE.InstancedMesh(dustGeo, dustMat, MAX_BUILD_DUST);
    this.dustMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.dustMesh.frustumCulled = false;
    this.dustMesh.visible = false;
    _dustDummy.position.set(0, -9999, 0);
    _dustDummy.scale.set(0, 0, 0);
    _dustDummy.updateMatrix();
    for (let i = 0; i < MAX_BUILD_DUST; i++) {
      this.dustMesh.setMatrixAt(i, _dustDummy.matrix);
      this.dustParticles.push({
        active: false,
        x: 0,
        y: -9999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        scale: 1,
        life: 0,
        maxLife: 0.6,
      });
    }
    this.dustMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.dustMesh);

    this.loadSavedPieces();
  }

  private createPixelTexture(draw: (ctx: CanvasRenderingContext2D, s: number) => void, size = 16): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    draw(ctx, size);
    const tex = new THREE.CanvasTexture(canvas);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    this.ownedTextures.push(tex);
    return tex;
  }

  private initMaterials(): void {
    const plankTex = this.createPixelTexture((ctx, s) => {
      ctx.fillStyle = '#8b623c';
      ctx.fillRect(0, 0, s, s);
      // Plank grain & horizontal seams
      for (let y = 0; y < s; y += 4) {
        ctx.fillStyle = '#5e3f23';
        ctx.fillRect(0, y, s, 1);
        ctx.fillStyle = y % 8 === 0 ? '#996e46' : '#7f5734';
        ctx.fillRect(0, y + 1, s, 2);
      }
      ctx.fillStyle = '#6b492b';
      ctx.fillRect(5, 0, 1, 4);
      ctx.fillRect(11, 4, 1, 4);
      ctx.fillRect(3, 8, 1, 4);
      ctx.fillRect(13, 12, 1, 4);
    });

    const logTex = this.createPixelTexture((ctx, s) => {
      ctx.fillStyle = '#6c492d';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 4) {
        ctx.fillStyle = '#472e1b';
        ctx.fillRect(0, y, s, 1);
        ctx.fillStyle = '#7e5838';
        ctx.fillRect(0, y + 1, s, 1);
        ctx.fillStyle = '#5f3f26';
        ctx.fillRect(0, y + 3, s, 1);
      }
      ctx.fillStyle = '#523620';
      for (let i = 0; i < 10; i++) {
        ctx.fillRect((i * 5) % s, (i * 3 + 1) % s, 3, 1);
      }
    });

    const stoneTex = this.createPixelTexture((ctx, s) => {
      ctx.fillStyle = '#76726a';
      ctx.fillRect(0, 0, s, s);
      // Dressed ashlar mortar grid
      ctx.fillStyle = '#534f49';
      for (let y = 0; y < s; y += 4) {
        ctx.fillRect(0, y, s, 1);
      }
      ctx.fillRect(4, 0, 1, 4);
      ctx.fillRect(12, 0, 1, 4);
      ctx.fillRect(8, 4, 1, 4);
      ctx.fillRect(2, 8, 1, 4);
      ctx.fillRect(10, 8, 1, 4);
      ctx.fillRect(6, 12, 1, 4);
      ctx.fillRect(14, 12, 1, 4);
      // Subtle stone block tonal variation
      ctx.fillStyle = '#87837a';
      ctx.fillRect(5, 1, 6, 2);
      ctx.fillRect(11, 9, 4, 2);
      ctx.fillStyle = '#69655d';
      ctx.fillRect(1, 5, 6, 2);
      ctx.fillRect(7, 13, 6, 2);
    });

    const shingleTex = this.createPixelTexture((ctx, s) => {
      ctx.fillStyle = '#5a4331';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 4) {
        ctx.fillStyle = '#3b2a1d';
        ctx.fillRect(0, y, s, 1);
        const offset = (y / 4) % 2 === 0 ? 0 : 2;
        for (let x = offset; x < s; x += 4) {
          ctx.fillStyle = (x + y) % 8 === 0 ? '#6b503a' : '#533c2a';
          ctx.fillRect(x, y + 1, 3, 3);
        }
      }
    });

    this.plankMat = new THREE.MeshStandardMaterial({ map: plankTex, roughness: 0.84, metalness: 0.03 });
    this.logMat = new THREE.MeshStandardMaterial({ map: logTex, roughness: 0.88, metalness: 0.02 });
    this.stoneMat = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.92, metalness: 0.04 });
    this.shingleMat = new THREE.MeshStandardMaterial({ map: shingleTex, roughness: 0.88, metalness: 0.02 });

    this.darkTimberMat = AssetCache.getPixelPaintMaterial('#4b3320', 0.88, 0.03);
    this.stoneTrimMat = AssetCache.getPixelPaintMaterial('#5e5a54', 0.90, 0.05);
    this.basaltMat = AssetCache.getPixelPaintMaterial('#383c42', 0.86, 0.14);
    this.basaltTrimMat = AssetCache.getPixelPaintMaterial('#24282e', 0.82, 0.22);
    this.labSteelMat = AssetCache.getPixelPaintMaterial('#c9d5de', 0.34, 0.64);
    this.labTrimMat = AssetCache.getPixelPaintMaterial('#3b4e5e', 0.40, 0.58);
    this.pontoonDrumMat = AssetCache.getPixelPaintMaterial('#cf6c22', 0.55, 0.18);
    this.copperMat = AssetCache.getPixelPaintMaterial('#b86e3b', 0.36, 0.72);
    this.waterTankMat = AssetCache.getPixelPaintMaterial('#3988a8', 0.32, 0.25);
    this.foliageMat = AssetCache.getPixelPaintMaterial('#497538', 0.88, 0.02);
    this.opalMat = new THREE.MeshStandardMaterial({
      color: 0x5eead4,
      emissive: 0x2563eb,
      emissiveIntensity: 0.55,
      roughness: 0.18,
      metalness: 0.25,
    });
    this.glendoniteMat = AssetCache.getPixelPaintMaterial('#c49b58', 0.62, 0.12);
    this.chimbuitesMat = AssetCache.getPixelPaintMaterial('#8f7b62', 0.78, 0.08);
    this.quartzMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      emissive: 0x94a3b8,
      emissiveIntensity: 0.22,
      roughness: 0.20,
      metalness: 0.12,
    });
    this.ironMat = AssetCache.getPixelPaintMaterial('#383e44', 0.42, 0.72);
    this.canvasMat = AssetCache.getPixelPaintMaterial('#d6c49e', 0.88, 0.02);
    this.blanketMat = AssetCache.getPixelPaintMaterial('#a84d32', 0.90, 0.02);

    // Semi-transparent expedition window glass (opacity 0.35 as requested!)
    this.glassMat = new THREE.MeshStandardMaterial({
      color: 0xaad6e8,
      roughness: 0.14,
      metalness: 0.18,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    });

    this.lanternGlowMat = new THREE.MeshStandardMaterial({
      color: 0xffd27a,
      emissive: 0xff9a24,
      emissiveIntensity: 1.6,
      roughness: 0.25,
    });

    // Crisscrossed warm ochre/tan woven reed & twig basket PBR texture
    const wovenTex = this.createPixelTexture((ctx, s) => {
      ctx.fillStyle = '#a97b42';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 2) {
        const shift = (y % 4 === 0) ? 0 : 2;
        for (let x = 0; x < s; x += 4) {
          ctx.fillStyle = '#c69a5c';
          ctx.fillRect((x + shift) % s, y, 2, 1);
          ctx.fillStyle = '#8b6132';
          ctx.fillRect((x + shift + 2) % s, y, 2, 1);
          ctx.fillStyle = '#734d25';
          ctx.fillRect((x + shift + 1) % s, y + 1, 2, 1);
        }
      }
    });
    this.wovenFiberMat = new THREE.MeshStandardMaterial({
      map: wovenTex,
      roughness: 0.92,
      metalness: 0.02,
    });
    this.darkTwigMat = AssetCache.getPixelPaintMaterial('#5c3e24', 0.90, 0.02);
    this.gardenSoilMat = AssetCache.getPixelPaintMaterial('#4d3826', 0.96, 0.01);
    this.wetSoilMat = AssetCache.getPixelPaintMaterial('#2f2217', 0.80, 0.04);
    this.berryRedMat = AssetCache.getPixelPaintMaterial('#b83842', 0.62, 0.04);
    this.horsetailMat = AssetCache.getPixelPaintMaterial('#648244', 0.84, 0.02);
    this.flintStakeMat = AssetCache.getPixelPaintMaterial('#505760', 0.56, 0.24);
    this.sonicPulseMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 1.35,
      roughness: 0.22,
      metalness: 0.14,
    });

    this.emberMat = new THREE.MeshBasicMaterial({ color: 0xff5a12 });
    this.flameMat = new THREE.MeshBasicMaterial({ color: 0xffb82e });

    // Cabin furniture, solar, farming & fort shared PBR materials (zero undefined maps, zero plain #ffffff)
    this.hideCushionMat = AssetCache.getPixelPaintMaterial('#9c6844', 0.88, 0.02);
    this.bookRedMat = AssetCache.getPixelPaintMaterial('#8f342d', 0.82, 0.04);
    this.bookBlueMat = AssetCache.getPixelPaintMaterial('#2f5373', 0.82, 0.04);
    this.bookOchreMat = AssetCache.getPixelPaintMaterial('#b8893c', 0.80, 0.04);
    this.enamelMugMat = AssetCache.getPixelPaintMaterial('#2d6c75', 0.36, 0.22);
    this.fertilizedSoilMat = AssetCache.getPixelPaintMaterial('#241910', 0.92, 0.02);
    this.ginkgoGoldMat = AssetCache.getPixelPaintMaterial('#c99a32', 0.78, 0.03);
    this.lotusPinkMat = AssetCache.getPixelPaintMaterial('#d67a93', 0.74, 0.03);
    this.podocarpCrimsonMat = AssetCache.getPixelPaintMaterial('#a82e3b', 0.64, 0.04);
    this.redwoodTimberMat = AssetCache.getPixelPaintMaterial('#6e2f23', 0.86, 0.03);
    this.polarLarchMat = AssetCache.getPixelPaintMaterial('#8f6d46', 0.85, 0.03);
    this.cedarShingleMat = AssetCache.getPixelPaintMaterial('#5e432c', 0.90, 0.02);

    const rugTex = this.createPixelTexture((ctx, s) => {
      ctx.fillStyle = '#9c4c2e';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#d4a65c';
      ctx.fillRect(1, 1, s - 2, 1);
      ctx.fillRect(1, s - 2, s - 2, 1);
      ctx.fillRect(1, 1, 1, s - 2);
      ctx.fillRect(s - 2, 1, 1, s - 2);
      ctx.fillStyle = '#2d4559';
      ctx.fillRect(4, 4, s - 8, s - 8);
      ctx.fillStyle = '#c98842';
      ctx.fillRect(6, 6, s - 12, s - 12);
      ctx.fillStyle = '#d6c29a';
      ctx.fillRect(7, 7, 2, 2);
    });
    this.rugPatternMat = new THREE.MeshStandardMaterial({
      map: rugTex,
      roughness: 0.94,
      metalness: 0.01,
    });

    const solarTex = this.createPixelTexture((ctx, s) => {
      ctx.fillStyle = '#182b47';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#223d66';
      for (let y = 1; y < s; y += 4) {
        for (let x = 1; x < s; x += 4) {
          ctx.fillRect(x, y, 3, 3);
        }
      }
      ctx.fillStyle = '#6f8ea8';
      for (let i = 0; i < s; i += 4) {
        ctx.fillRect(0, i, s, 1);
        ctx.fillRect(i, 0, 1, s);
      }
    });
    this.solarCellMat = new THREE.MeshStandardMaterial({
      map: solarTex,
      roughness: 0.24,
      metalness: 0.52,
    });

    const fortBrickTex = this.createPixelTexture((ctx, s) => {
      ctx.fillStyle = '#686660';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#474540';
      for (let y = 0; y < s; y += 4) {
        ctx.fillRect(0, y, s, 1);
        const shift = (y / 4) % 2 === 0 ? 0 : 4;
        for (let x = shift; x < s; x += 8) {
          ctx.fillRect(x, y, 1, 4);
        }
      }
      ctx.fillStyle = '#7a7770';
      ctx.fillRect(1, 1, 6, 2);
      ctx.fillRect(5, 5, 6, 2);
      ctx.fillRect(9, 9, 6, 2);
      ctx.fillStyle = '#5a5852';
      ctx.fillRect(9, 1, 5, 2);
      ctx.fillRect(1, 13, 6, 2);
    });
    this.fortBrickMat = new THREE.MeshStandardMaterial({
      map: fortBrickTex,
      roughness: 0.90,
      metalness: 0.05,
    });

    const ironTimberTex = this.createPixelTexture((ctx, s) => {
      ctx.fillStyle = '#5c4128';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#432d1b';
      for (let y = 0; y < s; y += 4) ctx.fillRect(0, y, s, 1);
      ctx.fillStyle = '#383e45';
      ctx.fillRect(0, 2, s, 2);
      ctx.fillRect(0, 12, s, 2);
      ctx.fillStyle = '#7d858e';
      ctx.fillRect(3, 2, 1, 1);
      ctx.fillRect(11, 2, 1, 1);
      ctx.fillRect(3, 12, 1, 1);
      ctx.fillRect(11, 12, 1, 1);
    });
    this.ironTimberMat = new THREE.MeshStandardMaterial({
      map: ironTimberTex,
      roughness: 0.68,
      metalness: 0.28,
    });

    this.bulbWarmOnMat = new THREE.MeshStandardMaterial({
      color: 0xffd27a,
      emissive: 0xff9a24,
      emissiveIntensity: 1.75,
      roughness: 0.22,
    });
    this.bulbWhiteOnMat = new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      emissive: 0xbae6fd,
      emissiveIntensity: 1.85,
      roughness: 0.20,
    });
    this.bulbOffMat = new THREE.MeshStandardMaterial({
      color: 0x5c646d,
      roughness: 0.45,
      metalness: 0.12,
    });
    this.lightHaloWarmMat = new THREE.MeshBasicMaterial({
      color: 0xffba52,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    this.lightHaloWhiteMat = new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
    });
    this.solarLedDayMat = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 1.4,
      roughness: 0.25,
    });
    this.solarLedNightMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 1.4,
      roughness: 0.25,
    });
    this.solarLedIdleMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.55,
    });

    this.ghostValidMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x15803d,
      emissiveIntensity: 0.55,
      roughness: 0.5,
      transparent: true,
      opacity: 0.46,
      depthWrite: false,
    });
    this.ghostInvalidMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xb91c1c,
      emissiveIntensity: 0.55,
      roughness: 0.5,
      transparent: true,
      opacity: 0.46,
      depthWrite: false,
    });

    const castleLimestoneTex = this.createPixelTexture((ctx, s) => {
      ctx.fillStyle = '#a39b8d';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#787166';
      for (let y = 0; y < s; y += 4) {
        ctx.fillRect(0, y, s, 1);
        const shift = (y / 4) % 2 === 0 ? 0 : 4;
        for (let x = shift; x < s; x += 8) {
          ctx.fillRect(x, y, 1, 4);
        }
      }
      ctx.fillStyle = '#b4ac9d';
      ctx.fillRect(1, 1, 6, 2);
      ctx.fillRect(5, 5, 6, 2);
      ctx.fillRect(9, 9, 6, 2);
      ctx.fillStyle = '#91897b';
      ctx.fillRect(9, 1, 5, 2);
      ctx.fillRect(1, 13, 6, 2);
    });
    this.castleLimestoneMat = new THREE.MeshStandardMaterial({
      map: castleLimestoneTex,
      roughness: 0.88,
      metalness: 0.04,
    });
    this.castleSlateMat = AssetCache.getPixelPaintMaterial('#545a63', 0.84, 0.08);
    this.castleOakMat = AssetCache.getPixelPaintMaterial('#483020', 0.84, 0.04);
    this.castleCrimsonMat = AssetCache.getPixelPaintMaterial('#8b2e26', 0.90, 0.02);
    this.castleParchmentMat = AssetCache.getPixelPaintMaterial('#d8cab0', 0.88, 0.01);
    this.castleBeeswaxMat = AssetCache.getPixelPaintMaterial('#dfd0a8', 0.72, 0.02);

    const tapestryTex = this.createPixelTexture((ctx, s) => {
      ctx.fillStyle = '#7d2822';
      ctx.fillRect(0, 0, s, s);
      // Gold-ochre border frame
      ctx.fillStyle = '#c9933c';
      ctx.fillRect(1, 1, s - 2, 1);
      ctx.fillRect(1, s - 2, s - 2, 1);
      ctx.fillRect(1, 1, 1, s - 2);
      ctx.fillRect(s - 2, 1, 1, s - 2);
      // Deep teal central heraldic diamond & parchment crest
      ctx.fillStyle = '#1f5c63';
      ctx.fillRect(4, 3, 8, 10);
      ctx.fillStyle = '#d49a42';
      ctx.fillRect(6, 5, 4, 6);
      ctx.fillStyle = '#d8cab0';
      ctx.fillRect(7, 6, 2, 4);
      ctx.fillStyle = '#c9933c';
      ctx.fillRect(3, 13, 2, 2);
      ctx.fillRect(7, 13, 2, 2);
      ctx.fillRect(11, 13, 2, 2);
    });
    this.castleTapestryMat = new THREE.MeshStandardMaterial({
      map: tapestryTex,
      roughness: 0.94,
      metalness: 0.01,
    });

    this.opalGlassAmberMat = new THREE.MeshStandardMaterial({
      color: 0xd98a2b,
      emissive: 0x995314,
      emissiveIntensity: 0.36,
      roughness: 0.16,
      metalness: 0.12,
      transparent: true,
      opacity: 0.74,
      depthWrite: false,
    });
    this.opalGlassCobaltMat = new THREE.MeshStandardMaterial({
      color: 0x2b6cb0,
      emissive: 0x1d4ed8,
      emissiveIntensity: 0.34,
      roughness: 0.16,
      metalness: 0.14,
      transparent: true,
      opacity: 0.74,
      depthWrite: false,
    });
    this.opalGlassEmeraldMat = new THREE.MeshStandardMaterial({
      color: 0x2d8a68,
      emissive: 0x0f766e,
      emissiveIntensity: 0.34,
      roughness: 0.16,
      metalness: 0.14,
      transparent: true,
      opacity: 0.74,
      depthWrite: false,
    });

    const sandstoneTex = this.createPixelTexture((ctx, s) => {
      ctx.fillStyle = '#c58d58';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#ad7240';
      for (let y = 0; y < s; y += 4) {
        ctx.fillRect(0, y, s, 1);
      }
      ctx.fillStyle = '#d4a16e';
      ctx.fillRect(1, 1, 6, 2);
      ctx.fillRect(9, 9, 6, 2);
      ctx.fillStyle = '#995f33';
      ctx.fillRect(7, 5, 7, 2);
      ctx.fillRect(2, 13, 5, 2);
    });
    this.sandstoneMat = new THREE.MeshStandardMaterial({
      map: sandstoneTex,
      roughness: 0.88,
      metalness: 0.04,
    });
    this.sandstoneRoofMat = AssetCache.getPixelPaintMaterial('#d9b68c', 0.80, 0.06);
    this.rebarSteelMat = AssetCache.getPixelPaintMaterial('#59636e', 0.42, 0.68);
    this.magmaCrystalMat = new THREE.MeshStandardMaterial({
      color: 0xff7b29,
      emissive: 0xd9480f,
      emissiveIntensity: 1.15,
      roughness: 0.22,
      metalness: 0.14,
    });
    this.amberCrystalMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xb45309,
      emissiveIntensity: 0.85,
      roughness: 0.20,
      metalness: 0.14,
    });
    this.thermalArcMat = new THREE.MeshBasicMaterial({
      color: 0xffa94d,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });

    this.ownedMaterials.push(
      this.plankMat,
      this.logMat,
      this.stoneMat,
      this.shingleMat,
      this.opalMat,
      this.quartzMat,
      this.glassMat,
      this.lanternGlowMat,
      this.wovenFiberMat,
      this.sonicPulseMat,
      this.rugPatternMat,
      this.solarCellMat,
      this.fortBrickMat,
      this.ironTimberMat,
      this.castleLimestoneMat,
      this.castleTapestryMat,
      this.opalGlassAmberMat,
      this.opalGlassCobaltMat,
      this.opalGlassEmeraldMat,
      this.sandstoneMat,
      this.sandstoneRoofMat,
      this.rebarSteelMat,
      this.magmaCrystalMat,
      this.amberCrystalMat,
      this.thermalArcMat,
      this.bulbWarmOnMat,
      this.bulbWhiteOnMat,
      this.bulbOffMat,
      this.lightHaloWarmMat,
      this.lightHaloWhiteMat,
      this.solarLedDayMat,
      this.solarLedNightMat,
      this.solarLedIdleMat,
      this.emberMat,
      this.flameMat,
      this.ghostValidMat,
      this.ghostInvalidMat
    );
  }

  public getSelectedPieceDef(): BuildPieceDef {
    return BUILD_PIECES[this.selectedPieceIndex] ?? BUILD_PIECES[0];
  }

  public toggleBuildMode(force?: boolean): boolean {
    this.isBuildMode = force !== undefined ? force : !this.isBuildMode;
    this.ghostRoot.visible = this.isBuildMode;
    if (this.isBuildMode) {
      this.rebuildGhostMesh(this.getSelectedPieceDef().id);
    }
    return this.isBuildMode;
  }

  public selectPieceByIndex(index: number): void {
    const wrapped = ((index % BUILD_PIECES.length) + BUILD_PIECES.length) % BUILD_PIECES.length;
    this.selectedPieceIndex = wrapped;
    if (this.isBuildMode) {
      this.rebuildGhostMesh(this.getSelectedPieceDef().id);
    }
  }

  public cyclePiece(delta: number): void {
    this.selectPieceByIndex(this.selectedPieceIndex + delta);
  }

  public rotatePiece90(): void {
    this.rotSteps = normalizeRotSteps(this.rotSteps + 1);
  }

  public toggleFreeBuild(): boolean {
    this.freeBuild = !this.freeBuild;
    return this.freeBuild;
  }

  public cycleMaterialTier(): BuildMaterialTier {
    const order: BuildMaterialTier[] = ['timber', 'stone_basalt', 'lab_steel'];
    const idx = order.indexOf(this.materialTier);
    this.materialTier = order[(idx + 1) % order.length];
    if (this.isBuildMode) {
      this.rebuildGhostMesh(this.getSelectedPieceDef().id);
    }
    return this.materialTier;
  }

  public setMaterialTier(tier: BuildMaterialTier): void {
    this.materialTier = tier;
    if (this.isBuildMode) {
      this.rebuildGhostMesh(this.getSelectedPieceDef().id);
    }
  }

  public getLastPreview(): BuildPlacementPreview {
    return this.lastPreview;
  }

  private getTierMaterials(tier: BuildMaterialTier): {
    primary: THREE.Material;
    trim: THREE.Material;
    roof: THREE.Material;
    deck: THREE.Material;
  } {
    if (tier === 'stone_basalt') {
      return {
        primary: this.basaltMat,
        trim: this.basaltTrimMat,
        roof: this.stoneMat,
        deck: this.stoneMat,
      };
    }
    if (tier === 'lab_steel') {
      return {
        primary: this.labSteelMat,
        trim: this.labTrimMat,
        roof: this.labTrimMat,
        deck: this.labSteelMat,
      };
    }
    return {
      primary: this.logMat,
      trim: this.darkTimberMat,
      roof: this.shingleMat,
      deck: this.plankMat,
    };
  }

  private populateTrophyMount(mount: THREE.Group, trophyId: TrophySpecimenId | null): void {
    while (mount.children.length > 0) {
      const ch = mount.children[0];
      ch.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).geometry.dispose();
      });
      mount.remove(ch);
    }
    if (!trophyId) return;
    if (trophyId === 'opal') {
      // Rainbow shimmering Coober Pedy Opal crystal cluster (strict BoxGeometry)
      this.addBox(mount, 0.30, 0.16, 0.24, [0, 0.08, 0], [0, 0.25, 0], this.stoneTrimMat);
      this.addBox(mount, 0.14, 0.34, 0.14, [0, 0.24, 0], [0.12, 0.4, -0.08], this.opalMat);
      this.addBox(mount, 0.10, 0.24, 0.10, [0.11, 0.19, 0.06], [-0.18, 0.2, 0.22], this.opalMat);
      this.addBox(mount, 0.09, 0.22, 0.09, [-0.10, 0.18, -0.05], [0.22, -0.4, -0.18], this.opalMat);
    } else if (trophyId === 'glendonite') {
      // Polar Coober Pedy Glendonite starburst calcite cluster
      this.addBox(mount, 0.30, 0.12, 0.30, [0, 0.06, 0], [0, 0.2, 0], this.stoneMat);
      this.addBox(mount, 0.10, 0.42, 0.10, [0, 0.24, 0], [0.25, 0, 0.35], this.glendoniteMat);
      this.addBox(mount, 0.10, 0.40, 0.10, [0, 0.24, 0], [-0.35, 0.5, -0.25], this.glendoniteMat);
      this.addBox(mount, 0.40, 0.10, 0.10, [0, 0.22, 0], [0.2, 0.4, -0.35], this.glendoniteMat);
    } else if (trophyId === 'chimbuites') {
      // Giant Papua New Guinea Chimbuites spiral ammonite shell (layered BoxGeometry spiral)
      this.addBox(mount, 0.42, 0.42, 0.16, [0, 0.26, 0], [0, 0, 0], this.chimbuitesMat);
      this.addBox(mount, 0.32, 0.32, 0.20, [0.04, 0.28, 0], [0, 0, 0.38], this.stoneMat);
      this.addBox(mount, 0.18, 0.18, 0.22, [-0.04, 0.24, 0], [0, 0, 0.78], this.glendoniteMat);
    } else if (trophyId === 'quartz') {
      // Crystalline Petrified Quartz prism cluster
      this.addBox(mount, 0.28, 0.14, 0.28, [0, 0.07, 0], [0, 0, 0], this.basaltMat, false);
      this.addBox(mount, 0.12, 0.42, 0.12, [0, 0.28, 0], [0.05, 0.2, -0.05], this.quartzMat, false);
      this.addBox(mount, 0.09, 0.30, 0.09, [-0.11, 0.22, 0.06], [-0.15, 0.3, 0.24], this.quartzMat, false);
      this.addBox(mount, 0.09, 0.26, 0.09, [0.11, 0.20, -0.04], [0.18, -0.2, -0.22], this.quartzMat, false);
    }
    bakeStaticGroupToAtlasMesh(`trophy_${trophyId}`, mount, {
      forceCastShadow: false,
      forceReceiveShadow: true,
      namePrefix: `Trophy_${trophyId}`,
    });
  }

  // =========================================================================
  // STRICT BLOCKBENCH BUILDING PIECE GEOMETRY BUILDERS (BoxGeometry ONLY!)
  // =========================================================================
  private addBox(
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    pos: [number, number, number],
    rot: [number, number, number],
    mat: THREE.Material,
    castShadow = true
  ): THREE.Mesh {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(pos[0], pos[1], pos[2]);
    m.rotation.set(rot[0], rot[1], rot[2]);
    m.castShadow = castShadow;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  private buildOrCloneCachedProp(
    cacheKey: string,
    group: THREE.Group,
    isGhost: boolean,
    castShadow: boolean,
    populate: () => void
  ): void {
    if (isGhost) {
      populate();
      return;
    }
    let cached = this.propPrefabCache.get(cacheKey);
    if (!cached) {
      populate();
      bakeStaticGroupToAtlasMesh(cacheKey, group, {
        forceCastShadow: castShadow,
        forceReceiveShadow: true,
        namePrefix: cacheKey,
      });
      cached = [];
      for (const child of group.children) {
        const m = child as THREE.Mesh;
        if (m.isMesh) {
          const mat = Array.isArray(m.material) ? m.material[0] : m.material;
          m.castShadow = castShadow && !mat?.transparent;
          m.receiveShadow = true;
          m.userData.__sharedCachedGeo = true;
          cached.push({
            geo: m.geometry,
            mat: m.material,
            castShadow: m.castShadow,
            receiveShadow: m.receiveShadow,
            renderOrder: m.renderOrder,
            name: m.name,
          });
        }
      }
      this.propPrefabCache.set(cacheKey, cached);
      return;
    }
    for (const part of cached) {
      const m = new THREE.Mesh(part.geo, part.mat);
      m.castShadow = part.castShadow;
      m.receiveShadow = part.receiveShadow;
      m.renderOrder = part.renderOrder;
      m.name = part.name;
      m.userData.__sharedCachedGeo = true;
      group.add(m);
    }
  }

  private buildPieceMesh(
    type: BuildPieceId,
    worldX: number,
    worldY: number,
    worldZ: number,
    rotSteps: number,
    isGhost = false,
    tier: BuildMaterialTier = this.materialTier,
    trophyId: TrophySpecimenId | null = null
  ): {
    group: THREE.Group;
    doorPivot?: THREE.Group;
    doorPivotRight?: THREE.Group;
    lidPivot?: THREE.Group;
    lidAxis?: 'x' | 'y';
    lidBaseY?: number;
    light?: THREE.PointLight;
    flameMesh?: THREE.Mesh;
    trophyMount?: THREE.Group;
    cropMeshGroup?: THREE.Group;
    wetSoilMesh?: THREE.Mesh;
    fertilizedSoilMesh?: THREE.Mesh;
    lightBulbMesh?: THREE.Mesh;
    lightHaloMesh?: THREE.Mesh;
    solarLedMesh?: THREE.Mesh;
    shutterPivot?: THREE.Group;
    anemometerPivot?: THREE.Group;
    bannerPivot?: THREE.Group;
    trapArmedGroup?: THREE.Group;
    trapSprungGroup?: THREE.Group;
    sonicGlowMesh?: THREE.Mesh;
    pylonArcMesh?: THREE.Mesh;
  } {
    const group = new THREE.Group();
    const yaw = rotSteps * (Math.PI * 0.5);
    let doorPivot: THREE.Group | undefined;
    let doorPivotRight: THREE.Group | undefined;
    let lidPivot: THREE.Group | undefined;
    let lidAxis: 'x' | 'y' | undefined;
    let lidBaseY: number | undefined;
    let light: THREE.PointLight | undefined;
    let flameMesh: THREE.Mesh | undefined;
    let trophyMount: THREE.Group | undefined;
    let cropMeshGroup: THREE.Group | undefined;
    let wetSoilMesh: THREE.Mesh | undefined;
    let fertilizedSoilMesh: THREE.Mesh | undefined;
    let lightBulbMesh: THREE.Mesh | undefined;
    let lightHaloMesh: THREE.Mesh | undefined;
    let solarLedMesh: THREE.Mesh | undefined;
    let shutterPivot: THREE.Group | undefined;
    let anemometerPivot: THREE.Group | undefined;
    let bannerPivot: THREE.Group | undefined;
    let trapArmedGroup: THREE.Group | undefined;
    let trapSprungGroup: THREE.Group | undefined;
    let sonicGlowMesh: THREE.Mesh | undefined;
    let pylonArcMesh: THREE.Mesh | undefined;
    const tm = this.getTierMaterials(tier);

    const add = (
      parent: THREE.Object3D,
      w: number,
      h: number,
      d: number,
      pos: [number, number, number],
      rot: [number, number, number],
      mat: THREE.Material
    ) => this.addBox(parent, w, h, d, pos, rot, isGhost ? this.ghostValidMat : mat, !isGhost);

    if (type === 'timber_foundation') {
      // 2m × 2m timber deck top sits at local Y = 0.0 (deck spans [-0.28, 0.0])
      add(group, 2.0, FOUNDATION_DECK_THICKNESS, 2.0, [0, -FOUNDATION_DECK_THICKNESS * 0.5, 0], [0, 0, 0], this.plankMat);
      // Heavy perimeter rim joists
      add(group, 2.04, 0.22, 0.14, [0, -0.18, 0.95], [0, 0, 0], this.darkTimberMat);
      add(group, 2.04, 0.22, 0.14, [0, -0.18, -0.95], [0, 0, 0], this.darkTimberMat);
      add(group, 0.14, 0.22, 1.84, [0.95, -0.18, 0], [0, 0, 0], this.darkTimberMat);
      add(group, 0.14, 0.22, 1.84, [-0.95, -0.18, 0], [0, 0, 0], this.darkTimberMat);

      // Automatic hillside & shallow-pier support stilts extending down to groundY - 0.5m (up to 12m)!
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      const corners: [number, number][] = [
        [-0.84, -0.84],
        [0.84, -0.84],
        [-0.84, 0.84],
        [0.84, 0.84],
      ];
      for (const [lx, lz] of corners) {
        const wx = worldX + lx * cosY + lz * sinY;
        const wz = worldZ - lx * sinY + lz * cosY;
        const groundY = isGhost ? worldY - 1.6 : RealTerrainDEM.getTerrainHeight(wx, wz);
        const drop = THREE.MathUtils.clamp(worldY - groundY + 0.50, 0.60, 12.0);
        add(group, 0.24, drop, 0.24, [lx, -FOUNDATION_DECK_THICKNESS - drop * 0.5 + 0.06, lz], [0, 0, 0], this.logMat);
        // Stone pier footing collar on tall stilts
        if (drop > 0.9 && !isGhost) {
          add(group, 0.34, 0.32, 0.34, [lx, -FOUNDATION_DECK_THICKNESS - drop + 0.38, lz], [0, 0, 0], this.stoneTrimMat);
        }
      }
    } else if (type === 'stone_foundation') {
      // 2m × 2m dressed stone hearth slab (top at local Y = 0.0)
      add(group, 2.0, 0.30, 2.0, [0, -0.15, 0], [0, 0, 0], this.stoneMat);
      // Corner dressed stone quoins + 4-corner deep stone pier pilings (down to groundY - 0.5m, up to 12m!)
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      let lowestGround = worldY - 0.6;
      for (const [lx, lz] of [[-0.86, -0.86], [0.86, -0.86], [-0.86, 0.86], [0.86, 0.86]] as [number, number][]) {
        add(group, 0.30, 0.32, 0.30, [lx, -0.16, lz], [0, 0, 0], this.stoneTrimMat);
        const wx = worldX + lx * cosY + lz * sinY;
        const wz = worldZ - lx * sinY + lz * cosY;
        const gy = isGhost ? worldY - 1.4 : RealTerrainDEM.getTerrainHeight(wx, wz);
        if (gy < lowestGround) lowestGround = gy;
        const pierDrop = THREE.MathUtils.clamp(worldY - gy + 0.50, 0.60, 12.0);
        add(group, 0.32, pierDrop, 0.32, [lx, -0.28 - pierDrop * 0.5 + 0.05, lz], [0, 0, 0], this.stoneTrimMat);
      }
      const skirtH = THREE.MathUtils.clamp(worldY - lowestGround + 0.50, 0.60, 12.0);
      add(group, 1.88, skirtH, 1.88, [0, -0.28 - skirtH * 0.5 + 0.05, 0], [0, 0, 0], this.stoneMat);
    } else if (type === 'log_wall') {
      // 2.0m wide (X) × 2.5m tall (Y) × 0.24m thick (Z) stacked notched timber wall
      const courses = 8;
      const logH = WALL_HEIGHT / courses;
      for (let i = 0; i < courses; i++) {
        const ly = (i + 0.5) * logH;
        const thick = i % 2 === 0 ? 0.24 : 0.21;
        add(group, 2.04, logH - 0.015, thick, [0, ly, 0], [0, 0, 0], this.logMat);
      }
      // Sturdy corner posts & top/bottom sill plates
      add(group, 0.22, WALL_HEIGHT + 0.04, 0.28, [-0.94, WALL_HEIGHT * 0.5, 0], [0, 0, 0], this.darkTimberMat);
      add(group, 0.22, WALL_HEIGHT + 0.04, 0.28, [0.94, WALL_HEIGHT * 0.5, 0], [0, 0, 0], this.darkTimberMat);
      add(group, 2.06, 0.12, 0.28, [0, WALL_HEIGHT - 0.06, 0], [0, 0, 0], this.darkTimberMat);
      add(group, 2.06, 0.10, 0.28, [0, 0.05, 0], [0, 0, 0], this.darkTimberMat);
    } else if (type === 'doorway') {
      // 2.0m × 2.5m doorway frame with 1.12m clear opening (walkable!) + hinged wooden door leaf
      // Left & right log wall piers
      add(group, 0.44, WALL_HEIGHT, 0.24, [-0.78, WALL_HEIGHT * 0.5, 0], [0, 0, 0], this.logMat);
      add(group, 0.44, WALL_HEIGHT, 0.24, [0.78, WALL_HEIGHT * 0.5, 0], [0, 0, 0], this.logMat);
      // Heavy header beam above 2.06m door opening
      add(group, 2.04, 0.44, 0.26, [0, WALL_HEIGHT - 0.22, 0], [0, 0, 0], this.logMat);
      // Door jamb trim & threshold sill
      add(group, 0.10, 2.08, 0.28, [-0.55, 1.04, 0], [0, 0, 0], this.darkTimberMat);
      add(group, 0.10, 2.08, 0.28, [0.55, 1.04, 0], [0, 0, 0], this.darkTimberMat);
      add(group, 1.24, 0.10, 0.30, [0, 2.08, 0], [0, 0, 0], this.darkTimberMat);
      add(group, 1.16, 0.05, 0.28, [0, 0.025, 0], [0, 0, 0], this.darkTimberMat);

      // Pivoted hinged door leaf mounted on left jamb (-0.50, 0, 0)
      doorPivot = new THREE.Group();
      doorPivot.position.set(-0.50, 0.05, 0);
      group.add(doorPivot);
      // Plank door slab (1.00m wide × 1.98m tall)
      add(doorPivot, 0.98, 1.98, 0.10, [0.50, 0.99, 0], [0, 0, 0], this.plankMat);
      // Cross-batten Z-bracing & wrought iron hinge straps + door latch handle
      add(doorPivot, 0.92, 0.12, 0.13, [0.50, 1.68, 0], [0, 0, 0], this.darkTimberMat);
      add(doorPivot, 0.92, 0.12, 0.13, [0.50, 0.32, 0], [0, 0, 0], this.darkTimberMat);
      add(doorPivot, 0.26, 0.06, 0.14, [0.14, 1.68, 0], [0, 0, 0], this.ironMat);
      add(doorPivot, 0.26, 0.06, 0.14, [0.14, 0.32, 0], [0, 0, 0], this.ironMat);
      // Latch handles on both sides
      add(doorPivot, 0.12, 0.06, 0.20, [0.86, 0.98, 0], [0, 0, 0], this.ironMat);
    } else if (type === 'window_wall') {
      // Lower wainscot & upper lintel logs + left/right wall piers
      add(group, 2.04, 0.92, 0.24, [0, 0.46, 0], [0, 0, 0], this.logMat);
      add(group, 2.04, 0.56, 0.24, [0, WALL_HEIGHT - 0.28, 0], [0, 0, 0], this.logMat);
      add(group, 0.42, 1.06, 0.24, [-0.81, 1.44, 0], [0, 0, 0], this.logMat);
      add(group, 0.42, 1.06, 0.24, [0.81, 1.44, 0], [0, 0, 0], this.logMat);
      // Timber window sill, header & mullion crossbars
      add(group, 1.32, 0.10, 0.32, [0, 0.94, 0], [0, 0, 0], this.darkTimberMat);
      add(group, 1.32, 0.09, 0.30, [0, 1.96, 0], [0, 0, 0], this.darkTimberMat);
      add(group, 0.07, 1.02, 0.14, [0, 1.45, 0], [0, 0, 0], this.darkTimberMat);
      add(group, 1.22, 0.07, 0.14, [0, 1.45, 0], [0, 0, 0], this.darkTimberMat);
      // Semi-transparent glass pane (transparent: true, opacity: 0.35!)
      add(group, 1.18, 0.96, 0.04, [0, 1.45, 0], [0, 0, 0], this.glassMat);
    } else if (type === 'sloped_roof') {
      // Stepped Blockbench shingle slope rising +1.25m from +Z eave to -Z ridge, with overhang eaves!
      const steps = 6;
      const spanZ = 2.38;
      const stepD = spanZ / steps + 0.08;
      for (let i = 0; i < steps; i++) {
        const f = i / (steps - 1);
        const z = THREE.MathUtils.lerp(1.06, -0.98, f);
        const y = THREE.MathUtils.lerp(0.06, 1.24, f);
        add(group, 2.26, 0.18, stepD, [0, y, z], [-0.46, 0, 0], this.shingleMat);
      }
      // Exposed timber rafters & ridge/eave fascia beams
      for (const rx of [-0.90, 0, 0.90]) {
        add(group, 0.14, 0.18, 2.52, [rx, 0.56, 0.04], [-0.48, 0, 0], this.darkTimberMat);
      }
      add(group, 2.28, 0.16, 0.16, [0, 1.26, -0.96], [0, 0, 0], this.darkTimberMat);
      add(group, 2.28, 0.16, 0.16, [0, 0.04, 1.08], [0, 0, 0], this.darkTimberMat);
    } else if (type === 'flat_deck_roof') {
      // Walkable flat roof & 2nd-story floor deck (top sits at local Y = 0.24 so walls/props sit cleanly on top!)
      add(group, 2.24, 0.16, 2.24, [0, 0.16, 0], [0, 0, 0], this.plankMat);
      add(group, 2.12, 0.12, 0.14, [0, 0.04, 0.96], [0, 0, 0], this.darkTimberMat);
      add(group, 2.12, 0.12, 0.14, [0, 0.04, -0.96], [0, 0, 0], this.darkTimberMat);
      add(group, 0.14, 0.12, 1.96, [0.96, 0.04, 0], [0, 0, 0], this.darkTimberMat);
      add(group, 0.14, 0.12, 1.96, [-0.96, 0.04, 0], [0, 0, 0], this.darkTimberMat);
      add(group, 0.14, 0.12, 1.96, [0, 0.04, 0], [0, 0, 0], this.darkTimberMat);
    } else if (type === 'stairs_ramp') {
      // 2.0m wide × 2.0m deep porch ramp/staircase:
      // Top landing sits at -Z edge (y = 0.0), descending smoothly toward +Z edge (y = -1.25m)
      const steps = 6;
      const totalDrop = 1.26;
      for (let i = 0; i < steps; i++) {
        const f = i / (steps - 1);
        const treadY = -f * totalDrop - 0.07;
        const treadZ = -0.82 + f * 1.64;
        add(group, 1.92, 0.14, 0.38, [0, treadY, treadZ], [0, 0, 0], this.plankMat);
      }
      // Left & right angled timber stringers + handrail posts
      add(group, 0.14, 0.24, 2.38, [-0.94, -0.68, 0.0], [0.56, 0, 0], this.darkTimberMat);
      add(group, 0.14, 0.24, 2.38, [0.94, -0.68, 0.0], [0.56, 0, 0], this.darkTimberMat);
      // Handrails
      add(group, 0.10, 0.10, 2.25, [-0.94, 0.22, 0.0], [0.56, 0, 0], this.darkTimberMat);
      add(group, 0.10, 0.10, 2.25, [0.94, 0.22, 0.0], [0.56, 0, 0], this.darkTimberMat);
      add(group, 0.12, 0.96, 0.12, [-0.94, 0.36, -0.86], [0, 0, 0], this.darkTimberMat);
      add(group, 0.12, 0.96, 0.12, [0.94, 0.36, -0.86], [0, 0, 0], this.darkTimberMat);
      add(group, 0.12, 0.96, 0.12, [-0.94, -0.82, 0.86], [0, 0, 0], this.darkTimberMat);
      add(group, 0.12, 0.96, 0.12, [0.94, -0.82, 0.86], [0, 0, 0], this.darkTimberMat);

      // Auto-extending front footing posts down to terrain so stairs never hover on steep banks
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      for (const sx of [-0.88, 0.88]) {
        const wx = worldX + sx * cosY + 0.86 * sinY;
        const wz = worldZ - sx * sinY + 0.86 * cosY;
        const groundY = isGhost ? worldY - 1.6 : RealTerrainDEM.getTerrainHeight(wx, wz);
        const drop = THREE.MathUtils.clamp(worldY - totalDrop - groundY + 0.35, 0.35, 4.5);
        add(group, 0.18, drop, 0.18, [sx, -totalDrop - drop * 0.5, 0.86], [0, 0, 0], this.logMat);
      }
    } else if (type === 'sleeping_cot') {
      // Folding timber expedition cot (0.95m × 1.95m) resting flush on floor Y = 0
      // Side rails & folding legs
      add(group, 0.08, 0.08, 1.92, [-0.42, 0.42, 0], [0, 0, 0], this.darkTimberMat);
      add(group, 0.08, 0.08, 1.92, [0.42, 0.42, 0], [0, 0, 0], this.darkTimberMat);
      for (const sz of [-0.74, 0, 0.74]) {
        add(group, 0.07, 0.44, 0.07, [-0.38, 0.22, sz], [0, 0, 0.16], this.darkTimberMat);
        add(group, 0.07, 0.44, 0.07, [0.38, 0.22, sz], [0, 0, -0.16], this.darkTimberMat);
      }
      // Canvas bed mattress + rolled pillow + folded wool field blanket
      add(group, 0.88, 0.10, 1.86, [0, 0.48, 0], [0, 0, 0], this.canvasMat);
      add(group, 0.72, 0.14, 0.34, [0, 0.56, -0.68], [0, 0, 0], this.canvasMat);
      add(group, 0.90, 0.12, 1.18, [0, 0.54, 0.30], [0, 0, 0], this.blanketMat);
    } else if (type === 'storage_chest') {
      // Banded expedition research chest (1.10m × 0.68m × 0.62m)
      add(group, 1.06, 0.46, 0.60, [0, 0.23, 0], [0, 0, 0], this.plankMat);
      // Iron corner straps
      for (const sx of [-0.49, 0.49]) {
        add(group, 0.09, 0.48, 0.63, [sx, 0.24, 0], [0, 0, 0], this.ironMat);
      }
      add(group, 0.14, 0.16, 0.06, [0, 0.42, 0.31], [0, 0, 0], this.ironMat); // lock plate
      // Hinged lid pivot at rear edge
      lidPivot = new THREE.Group();
      lidPivot.position.set(0, 0.46, -0.30);
      group.add(lidPivot);
      add(lidPivot, 1.10, 0.18, 0.64, [0, 0.09, 0.30], [0, 0, 0], this.darkTimberMat);
      add(lidPivot, 0.10, 0.20, 0.66, [-0.48, 0.09, 0.30], [0, 0, 0], this.ironMat);
      add(lidPivot, 0.10, 0.20, 0.66, [0.48, 0.09, 0.30], [0, 0, 0], this.ironMat);
    } else if (type === 'wall_lantern') {
      // Wall mounting plate (-Z side touches wall), iron arm & glowing amber cuboid lantern
      add(group, 0.14, 0.34, 0.06, [0, 0, 0.03], [0, 0, 0], this.ironMat);
      add(group, 0.06, 0.06, 0.30, [0, 0.10, 0.18], [0, 0, 0], this.ironMat);
      add(group, 0.06, 0.08, 0.06, [0, 0.04, 0.30], [0, 0, 0], this.ironMat);
      // Lantern hood, glowing glass core & base
      add(group, 0.24, 0.06, 0.24, [0, 0.0, 0.30], [0, 0, 0], this.ironMat);
      add(group, 0.18, 0.24, 0.18, [0, -0.15, 0.30], [0, 0, 0], this.lanternGlowMat);
      add(group, 0.24, 0.06, 0.24, [0, -0.29, 0.30], [0, 0, 0], this.ironMat);
      if (!isGhost) {
        light = new THREE.PointLight(0xffb44c, 2.8, 16.0, 1.4);
        light.position.set(0, -0.15, 0.38);
        light.castShadow = false;
        group.add(light);
      }
    } else if (type === 'floor_campfire') {
      // Stone hearth fire ring + crossed logs + embers + flickering cuboid flame
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        add(group, 0.30, 0.20, 0.24, [Math.cos(a) * 0.64, 0.10, Math.sin(a) * 0.64], [0, -a, 0], this.stoneTrimMat);
      }
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI + 0.25;
        add(group, 0.14, 0.14, 1.02, [0, 0.14 + (i % 2) * 0.06, 0], [0.14, a, 0], this.darkTimberMat);
      }
      add(group, 0.48, 0.12, 0.48, [0, 0.12, 0], [0, 0.4, 0], this.emberMat);
      flameMesh = add(group, 0.28, 0.46, 0.28, [0, 0.38, 0], [0, 0.78, 0], this.flameMat);
      if (!isGhost) {
        light = new THREE.PointLight(0xff7d1a, 3.4, 22.0, 1.25);
        light.position.set(0, 0.72, 0);
        light.castShadow = false;
        group.add(light);
      }
    } else if (type === 'perimeter_fence') {
      // 3.0m wide (X) x 2.0m tall (Y) reinforced sanctuary paddock barrier
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      for (const px of [-1.42, 0, 1.42]) {
        const wx = worldX + px * cosY;
        const wz = worldZ - px * sinY;
        const groundY = isGhost ? worldY : RealTerrainDEM.getTerrainHeight(wx, wz);
        const drop = THREE.MathUtils.clamp(worldY - groundY + 0.35, 0.28, 3.2);
        const h = 2.05 + drop - 0.28;
        add(group, 0.24, h, 0.24, [px, h * 0.5 - drop + 0.22, 0], [0, 0, 0], this.darkTimberMat);
        // Stone pier collar at post base
        add(group, 0.34, 0.26, 0.34, [px, -drop + 0.32, 0], [0, 0, 0], this.stoneTrimMat);
        // Iron cap & anti-climb angled finial spike
        add(group, 0.28, 0.12, 0.28, [px, 2.02, 0], [0, 0, 0], this.ironMat);
        add(group, 0.10, 0.28, 0.10, [px, 2.16, 0], [0.24, 0, 0], this.ironMat);
      }
      // Three heavy horizontal rails + top spiked iron security rail
      for (const ry of [0.42, 1.02, 1.62]) {
        add(group, 3.02, 0.16, 0.14, [0, ry, 0], [0, 0, 0], this.logMat);
      }
      add(group, 3.04, 0.10, 0.16, [0, 1.94, 0], [0, 0, 0], this.ironMat);
      // Vertical steel/timber pickets along the span
      for (const vx of [-1.05, -0.70, -0.35, 0.35, 0.70, 1.05]) {
        add(group, 0.10, 1.72, 0.08, [vx, 1.06, 0], [0, 0, 0], this.plankMat);
        add(group, 0.08, 0.22, 0.08, [vx, 2.04, 0], [0.18, 0, 0], this.ironMat);
      }
    } else if (type === 'observation_deck') {
      // Walkable 2m x 2m elevated platform at local Y = +2.60m with auto-extending stilts, 3-sided rails, and +Z ramp
      const deckY = 2.6;
      add(group, 2.10, 0.24, 2.10, [0, deckY - 0.12, 0], [0, 0, 0], this.plankMat);
      add(group, 2.16, 0.16, 0.14, [0, deckY - 0.16, 1.02], [0, 0, 0], this.darkTimberMat);
      add(group, 2.16, 0.16, 0.14, [0, deckY - 0.16, -1.02], [0, 0, 0], this.darkTimberMat);
      add(group, 0.14, 0.16, 1.96, [1.02, deckY - 0.16, 0], [0, 0, 0], this.darkTimberMat);
      add(group, 0.14, 0.16, 1.96, [-1.02, deckY - 0.16, 0], [0, 0, 0], this.darkTimberMat);

      // 4 full-drop corner stilts + X cross-bracing
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      for (const [lx, lz] of [[-0.88, -0.88], [0.88, -0.88], [-0.88, 0.88], [0.88, 0.88]] as [number, number][]) {
        const wx = worldX + lx * cosY + lz * sinY;
        const wz = worldZ - lx * sinY + lz * cosY;
        const groundY = isGhost ? worldY - 0.6 : RealTerrainDEM.getTerrainHeight(wx, wz);
        const legBottom = groundY - worldY - 0.45;
        const legTop = deckY + 0.96;
        const legH = THREE.MathUtils.clamp(legTop - legBottom, 3.2, 14.0);
        add(group, 0.22, legH, 0.22, [lx, legTop - legH * 0.5, lz], [0, 0, 0], this.logMat);
        if (!isGhost) {
          add(group, 0.34, 0.30, 0.34, [lx, legBottom + 0.35, lz], [0, 0, 0], this.stoneTrimMat);
        }
      }
      // Mid-height cross ties
      add(group, 1.88, 0.12, 0.12, [0, 1.25, -0.88], [0, 0, 0], this.darkTimberMat);
      add(group, 0.12, 0.12, 1.88, [-0.88, 1.25, 0], [0, 0, 0], this.darkTimberMat);
      add(group, 0.12, 0.12, 1.88, [0.88, 1.25, 0], [0, 0, 0], this.darkTimberMat);

      // Guardrails on -Z (back), -X (left), +X (right); +Z stays open for entry ramp!
      add(group, 1.96, 0.10, 0.10, [0, deckY + 0.92, -0.92], [0, 0, 0], this.darkTimberMat);
      add(group, 1.96, 0.08, 0.08, [0, deckY + 0.48, -0.92], [0, 0, 0], this.plankMat);
      add(group, 0.10, 0.10, 1.96, [-0.92, deckY + 0.92, 0], [0, 0, 0], this.darkTimberMat);
      add(group, 0.08, 0.08, 1.96, [-0.92, deckY + 0.48, 0], [0, 0, 0], this.plankMat);
      add(group, 0.10, 0.10, 1.96, [0.92, deckY + 0.92, 0], [0, 0, 0], this.darkTimberMat);
      add(group, 0.08, 0.08, 1.96, [0.92, deckY + 0.48, 0], [0, 0, 0], this.plankMat);

      // Walkable rear-entry stair/ramp on +Z side (z = 1.04 .. 2.74, descending +2.60 -> 0.0)
      const rampSteps = 8;
      for (let i = 0; i < rampSteps; i++) {
        const f = i / (rampSteps - 1);
        const tz = 1.10 + f * 1.60;
        const ty = deckY * (1 - f) - 0.14;
        add(group, 1.20, 0.14, 0.32, [0, Math.max(0.08, ty), tz], [0, 0, 0], this.plankMat);
      }
      add(group, 0.12, 0.18, 3.06, [-0.62, deckY * 0.5 - 0.06, 1.88], [0.98, 0, 0], this.darkTimberMat);
      add(group, 0.12, 0.18, 3.06, [0.62, deckY * 0.5 - 0.06, 1.88], [0.98, 0, 0], this.darkTimberMat);
    } else if (type === 'floating_pontoon') {
      // 2m × 2m buoyant pontoon raft deck with 4 strapped barrel-pontoon cuboids underneath!
      add(group, 2.0, 0.22, 2.0, [0, -0.11, 0], [0, 0, 0], tm.deck);
      add(group, 2.04, 0.16, 0.14, [0, -0.14, 0.94], [0, 0, 0], tm.trim);
      add(group, 2.04, 0.16, 0.14, [0, -0.14, -0.94], [0, 0, 0], tm.trim);
      for (const [bx, bz] of [[-0.62, -0.62], [0.62, -0.62], [-0.62, 0.62], [0.62, 0.62]] as [number, number][]) {
        add(group, 0.54, 0.42, 0.58, [bx, -0.40, bz], [0, 0, 0], this.pontoonDrumMat);
        add(group, 0.58, 0.08, 0.10, [bx, -0.36, bz], [0, 0, 0], this.ironMat);
      }
    } else if (type === 'pier_piling_ramp') {
      // Deep-water pier ramp (depth <= 5m) with extended seabed pilings and stepped deck
      const steps = 6;
      for (let i = 0; i < steps; i++) {
        const f = i / (steps - 1);
        const tz = -0.82 + f * 1.64;
        const ty = -0.10 - f * 1.05;
        add(group, 1.94, 0.16, 0.38, [0, ty, tz], [0, 0, 0], tm.deck);
      }
      add(group, 0.14, 0.22, 2.28, [-0.92, -0.62, 0], [0.54, 0, 0], tm.trim);
      add(group, 0.14, 0.22, 2.28, [0.92, -0.62, 0], [0.54, 0, 0], tm.trim);
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      for (const [lx, lz] of [[-0.86, -0.82], [0.86, -0.82], [-0.86, 0.82], [0.86, 0.82]] as [number, number][]) {
        const wx = worldX + lx * cosY + lz * sinY;
        const wz = worldZ - lx * sinY + lz * cosY;
        const gy = isGhost ? worldY - 2.6 : RealTerrainDEM.getTerrainHeight(wx, wz);
        const drop = THREE.MathUtils.clamp(worldY - gy + 0.55, 1.2, 8.5);
        add(group, 0.24, drop, 0.24, [lx, -0.15 - drop * 0.5, lz], [0, 0, 0], tm.primary);
      }
    } else if (type === 'skiff_mooring_post') {
      // Heavy coastal dock mooring bollard with coiled rope & warm beacon lantern
      add(group, 0.34, 1.35, 0.34, [0, 0.62, 0], [0, 0, 0], tm.primary);
      add(group, 0.44, 0.14, 0.44, [0, 1.28, 0], [0, 0, 0], this.ironMat);
      add(group, 0.42, 0.22, 0.42, [0, 0.84, 0], [0, 0.3, 0], this.canvasMat); // mooring rope coil
      add(group, 0.18, 0.22, 0.18, [0, 1.46, 0], [0, 0, 0], this.lanternGlowMat);
      if (!isGhost) {
        light = new THREE.PointLight(0xffba42, 2.4, 16.0, 1.2);
        light.position.set(0, 1.56, 0);
        group.add(light);
      }
    } else if (type === 'porch_railing') {
      // 2m safety handrail along foundation/dock edge
      add(group, 2.02, 0.10, 0.12, [0, 0.96, 0], [0, 0, 0], tm.trim);
      add(group, 1.96, 0.07, 0.08, [0, 0.52, 0], [0, 0, 0], tm.deck);
      for (const px of [-0.90, -0.30, 0.30, 0.90]) {
        add(group, 0.10, 0.98, 0.10, [px, 0.49, 0], [0, 0, 0], tm.primary);
      }
    } else if (type === 'roof_gable_ridge') {
      // Peaked twin-slope gable ridge cap (2m × 2m)
      add(group, 2.18, 0.18, 1.26, [0, 0.48, -0.52], [-0.52, 0, 0], tm.roof);
      add(group, 2.18, 0.18, 1.26, [0, 0.48, 0.52], [0.52, 0, 0], tm.roof);
      add(group, 2.22, 0.20, 0.26, [0, 0.86, 0], [0, 0, 0], tm.trim);
      // Gable end fill triangles (stepped cuboids)
      for (const gx of [-0.94, 0.94]) {
        add(group, 0.12, 0.42, 1.62, [gx, 0.22, 0], [0, 0, 0], tm.primary);
        add(group, 0.12, 0.34, 0.88, [gx, 0.58, 0], [0, 0, 0], tm.primary);
      }
    } else if (type === 'chimney_vent') {
      // Stone/steel chimney flue stack venting Campfire smoke safely through cabin roofs
      const flueMat = tier === 'lab_steel' ? this.labTrimMat : this.stoneMat;
      add(group, 0.62, 1.95, 0.62, [0, 0.92, 0], [0, 0, 0], flueMat);
      add(group, 0.74, 0.16, 0.74, [0, 1.88, 0], [0, 0, 0], this.ironMat);
      add(group, 0.48, 0.14, 0.48, [0, 2.02, 0], [0, 0, 0], this.basaltTrimMat);
      // Rising pixel smoke puff cuboid animated in update()
      flameMesh = add(group, 0.26, 0.26, 0.26, [0, 2.34, 0], [0.2, 0.5, 0.2], this.canvasMat);
    } else if (type === 'double_paddock_gate') {
      // 4m-wide heavy sanctuary double gate for Land Cruiser 4x4 & captured Costa Rica dinosaurs!
      add(group, 0.32, 3.0, 0.32, [-1.96, 1.45, 0], [0, 0, 0], tm.trim);
      add(group, 0.32, 3.0, 0.32, [1.96, 1.45, 0], [0, 0, 0], tm.trim);
      add(group, 4.24, 0.26, 0.34, [0, 2.95, 0], [0, 0, 0], tm.trim); // overhead lintel bar

      doorPivot = new THREE.Group();
      doorPivot.position.set(-1.82, 0, 0);
      group.add(doorPivot);
      add(doorPivot, 1.78, 2.52, 0.14, [0.89, 1.32, 0], [0, 0, 0], tm.primary);
      add(doorPivot, 1.78, 0.18, 0.18, [0.89, 0.62, 0], [0, 0, 0], this.ironMat);
      add(doorPivot, 1.78, 0.18, 0.18, [0.89, 2.04, 0], [0, 0, 0], this.ironMat);

      doorPivotRight = new THREE.Group();
      doorPivotRight.position.set(1.82, 0, 0);
      group.add(doorPivotRight);
      add(doorPivotRight, 1.78, 2.52, 0.14, [-0.89, 1.32, 0], [0, 0, 0], tm.primary);
      add(doorPivotRight, 1.78, 0.18, 0.18, [-0.89, 0.62, 0], [0, 0, 0], this.ironMat);
      add(doorPivotRight, 1.78, 0.18, 0.18, [-0.89, 2.04, 0], [0, 0, 0], this.ironMat);
    } else if (type === 'rain_catcher_still') {
      // Rain Catcher funnel + translucent/blue freshwater barrel + copper desalination condenser coil
      add(group, 1.18, 0.16, 1.18, [0, 0.08, 0], [0, 0, 0], this.stoneTrimMat);
      add(group, 0.86, 0.86, 0.86, [-0.12, 0.58, 0], [0, 0, 0], this.waterTankMat);
      add(group, 0.94, 0.10, 0.94, [-0.12, 0.36, 0], [0, 0, 0], this.ironMat);
      add(group, 0.94, 0.10, 0.94, [-0.12, 0.82, 0], [0, 0, 0], this.ironMat);
      // Wide catchment basin funnel on top
      add(group, 1.24, 0.14, 1.24, [-0.12, 1.18, 0], [0, 0, 0], this.labSteelMat);
      // Copper desalination boiler + tap spigot on side
      add(group, 0.38, 0.56, 0.38, [0.44, 0.44, 0], [0, 0, 0], this.copperMat);
      add(group, 0.42, 0.10, 0.10, [0.22, 0.82, 0], [0, 0, 0], this.copperMat);
      add(group, 0.10, 0.10, 0.24, [-0.12, 0.42, 0.52], [0, 0, 0], this.copperMat);
    } else if (type === 'fossil_trophy_pedestal') {
      // Museum display plinth with live 3D BoxGeometry trophy mount!
      add(group, 0.92, 0.18, 0.92, [0, 0.09, 0], [0, 0, 0], this.stoneTrimMat);
      add(group, 0.66, 0.78, 0.66, [0, 0.56, 0], [0, 0, 0], tm.primary);
      add(group, 0.82, 0.14, 0.82, [0, 0.98, 0], [0, 0, 0], this.basaltTrimMat);
      add(group, 0.42, 0.14, 0.05, [0, 0.74, 0.35], [0, 0, 0], this.copperMat); // brass museum plaque
      trophyMount = new THREE.Group();
      trophyMount.position.set(0, 1.05, 0);
      group.add(trophyMount);
      if (!isGhost && trophyId) {
        this.populateTrophyMount(trophyMount, trophyId);
      }
    } else if (type === 'feeding_trough') {
      // Sanctuary Feeding Trough filled with prehistoric conifer & fern greens
      add(group, 1.72, 0.14, 0.86, [0, 0.14, 0], [0, 0, 0], tm.trim);
      add(group, 1.76, 0.56, 0.12, [0, 0.46, 0.42], [0, 0, 0], tm.primary);
      add(group, 1.76, 0.56, 0.12, [0, 0.46, -0.42], [0, 0, 0], tm.primary);
      add(group, 0.12, 0.56, 0.84, [-0.84, 0.46, 0], [0, 0, 0], tm.primary);
      add(group, 0.12, 0.56, 0.84, [0.84, 0.46, 0], [0, 0, 0], tm.primary);
      // Prehistoric fern/conifer forage mound inside crib
      add(group, 1.48, 0.30, 0.64, [0, 0.58, 0], [0, 0, 0], this.foliageMat);
      add(group, 1.08, 0.18, 0.44, [0.12, 0.76, 0.04], [0, 0.2, 0], this.foliageMat);
    } else if (type === 'vehicle_garage_pad') {
      // 4m × 4m reinforced vehicle service pad with yellow/steel corner bollards & tool chest
      add(group, 4.0, 0.24, 4.0, [0, -0.10, 0], [0, 0, 0], this.basaltMat);
      add(group, 4.06, 0.14, 0.20, [0, 0.04, 1.94], [0, 0, 0], this.pontoonDrumMat);
      add(group, 4.06, 0.14, 0.20, [0, 0.04, -1.94], [0, 0, 0], this.pontoonDrumMat);
      for (const [bx, bz] of [[-1.84, -1.84], [1.84, -1.84], [-1.84, 1.84], [1.84, 1.84]] as [number, number][]) {
        add(group, 0.22, 0.84, 0.22, [bx, 0.42, bz], [0, 0, 0], this.pontoonDrumMat);
        add(group, 0.26, 0.16, 0.26, [bx, 0.86, bz], [0, 0, 0], this.ironMat);
      }
      // Side mechanic workbench + wrench cabinet
      add(group, 0.58, 1.08, 1.32, [-1.72, 0.56, 0], [0, 0, 0], this.labTrimMat);
      add(group, 0.62, 0.14, 1.36, [-1.72, 1.12, 0], [0, 0, 0], this.labSteelMat);
    } else if (type === 'field_beacon') {
      // Tall 3.2m Field Locator Beacon mast with tripod base & glowing amber signal lantern
      add(group, 0.88, 0.24, 0.88, [0, 0.12, 0], [0, 0, 0], this.basaltMat);
      add(group, 0.18, 2.85, 0.18, [0, 1.52, 0], [0, 0, 0], this.labSteelMat);
      add(group, 0.44, 0.12, 0.44, [0, 2.84, 0], [0, 0, 0], this.ironMat);
      const beaconGlow = add(group, 0.34, 0.42, 0.34, [0, 3.08, 0], [0, 0, 0], this.lanternGlowMat);
      beaconGlow.castShadow = false;
      flameMesh = beaconGlow;
      add(group, 0.48, 0.10, 0.48, [0, 3.34, 0], [0, 0, 0], this.ironMat);
      if (!isGhost) {
        light = new THREE.PointLight(0xffb84d, 3.2, 22, 1.6);
        light.position.set(0, 3.1, 0);
        light.castShadow = false;
        group.add(light);
      }
    } else if (type === 'woven_fiber_basket') {
      // 10-slot starter woven reed & twig basket: 2 cached meshes total (body + animated lidPivot, castShadow=false on lid!)
      this.buildOrCloneCachedProp(`prop_${type}_body`, group, isGhost, true, () => {
        // Tapered 3-tier woven reed body
        add(group, 0.54, 0.14, 0.54, [0, 0.07, 0], [0, 0, 0], this.wovenFiberMat);
        add(group, 0.62, 0.18, 0.62, [0, 0.22, 0], [0, 0, 0], this.wovenFiberMat);
        add(group, 0.68, 0.16, 0.68, [0, 0.39, 0], [0, 0, 0], this.wovenFiberMat);
        // Dark twig rim collar & woven horizontal band
        add(group, 0.72, 0.06, 0.72, [0, 0.47, 0], [0, 0, 0], this.darkTwigMat);
        add(group, 0.65, 0.05, 0.65, [0, 0.24, 0], [0, 0, 0], this.darkTwigMat);
        // Twin side twig carry handles
        for (const sx of [-0.37, 0.37]) {
          add(group, 0.05, 0.14, 0.18, [sx, 0.39, 0], [0, 0, 0], this.darkTwigMat);
        }
      });
      lidPivot = new THREE.Group();
      lidPivot.position.set(0, 0.50, -0.34);
      lidAxis = 'x';
      lidBaseY = 0.50;
      group.add(lidPivot);
      this.buildOrCloneCachedProp(`prop_${type}_lid`, lidPivot, isGhost, false, () => {
        add(lidPivot!, 0.70, 0.06, 0.70, [0, 0.03, 0.34], [0, 0, 0], this.wovenFiberMat);
        add(lidPivot!, 0.74, 0.04, 0.74, [0, 0.01, 0.34], [0, 0, 0], this.darkTwigMat);
        add(lidPivot!, 0.14, 0.08, 0.14, [0, 0.09, 0.34], [0, 0, 0], this.darkTwigMat);
      });
    } else if (type === 'field_supply_crate') {
      // 12-slot banded field supply crate: static body + animated lidPivot (2 draw calls, castShadow=false on lid)
      this.buildOrCloneCachedProp(`prop_${type}_body`, group, isGhost, true, () => {
        add(group, 1.04, 0.54, 0.68, [0, 0.27, 0], [0, 0, 0], this.plankMat);
        for (const sx of [-0.46, 0.46]) {
          add(group, 0.08, 0.56, 0.74, [sx, 0.28, 0], [0, 0, 0], this.darkTimberMat);
        }
        add(group, 0.14, 0.14, 0.06, [0, 0.44, 0.36], [0, 0, 0], this.ironMat);
        add(group, 0.28, 0.08, 0.04, [-0.24, 0.30, 0.35], [0, 0, 0], this.canvasMat);
      });
      lidPivot = new THREE.Group();
      lidPivot.position.set(0, 0.54, -0.34);
      lidAxis = 'x';
      lidBaseY = 0.54;
      group.add(lidPivot);
      this.buildOrCloneCachedProp(`prop_${type}_lid`, lidPivot, isGhost, false, () => {
        add(lidPivot!, 1.08, 0.12, 0.72, [0, 0.06, 0.34], [0, 0, 0], this.darkTimberMat);
        for (const sx of [-0.46, 0.46]) {
          add(lidPivot!, 0.09, 0.13, 0.74, [sx, 0.06, 0.34], [0, 0, 0], this.ironMat);
        }
      });
    } else if (type === 'iron_banded_ore_chest') {
      // 24-slot iron-banded ore chest: static body + animated lidPivot (2 draw calls, castShadow=false on lid)
      this.buildOrCloneCachedProp(`prop_${type}_body`, group, isGhost, true, () => {
        add(group, 1.24, 0.62, 0.74, [0, 0.31, 0], [0, 0, 0], this.logMat);
        for (const sx of [-0.56, 0, 0.56]) {
          add(group, 0.09, 0.64, 0.80, [sx, 0.32, 0], [0, 0, 0], this.ironMat);
        }
        add(group, 1.32, 0.08, 0.80, [0, 0.05, 0], [0, 0, 0], this.basaltTrimMat);
        add(group, 0.22, 0.18, 0.08, [0, 0.54, 0.39], [0, 0, 0], this.copperMat);
      });
      lidPivot = new THREE.Group();
      lidPivot.position.set(0, 0.62, -0.37);
      lidAxis = 'x';
      lidBaseY = 0.62;
      group.add(lidPivot);
      this.buildOrCloneCachedProp(`prop_${type}_lid`, lidPivot, isGhost, false, () => {
        add(lidPivot!, 1.28, 0.18, 0.78, [0, 0.09, 0.37], [0, 0, 0], this.darkTimberMat);
        for (const sx of [-0.56, 0, 0.56]) {
          add(lidPivot!, 0.10, 0.20, 0.81, [sx, 0.09, 0.37], [0, 0, 0], this.ironMat);
        }
      });
    } else if (type === 'fossil_specimen_cabinet') {
      // 30-slot glass-front museum cabinet: static body + hinged swinging glass door (castShadow=false on door)
      this.buildOrCloneCachedProp(`prop_${type}_body`, group, isGhost, true, () => {
        add(group, 1.28, 0.14, 0.56, [0, 0.07, 0], [0, 0, 0], this.darkTimberMat);
        add(group, 1.28, 0.12, 0.56, [0, 1.88, 0], [0, 0, 0], this.darkTimberMat);
        add(group, 1.22, 1.72, 0.08, [0, 1.00, -0.23], [0, 0, 0], this.plankMat);
        add(group, 0.10, 1.74, 0.52, [-0.58, 1.00, 0], [0, 0, 0], this.darkTimberMat);
        add(group, 0.10, 1.74, 0.52, [0.58, 1.00, 0], [0, 0, 0], this.darkTimberMat);
        for (const sy of [0.64, 1.24]) {
          add(group, 1.10, 0.06, 0.44, [0, sy, 0], [0, 0, 0], this.plankMat);
        }
        add(group, 0.22, 0.18, 0.16, [-0.28, 0.78, 0.02], [0, 0.3, 0], this.opalMat);
        add(group, 0.24, 0.20, 0.18, [0.24, 1.38, 0.02], [0, -0.2, 0], this.glendoniteMat);
        add(group, 0.20, 0.14, 0.20, [-0.24, 1.35, 0.02], [0, 0.5, 0], this.chimbuitesMat);
      });
      lidPivot = new THREE.Group();
      lidPivot.position.set(-0.53, 1.00, 0.24);
      lidAxis = 'y';
      lidBaseY = 1.00;
      group.add(lidPivot);
      this.buildOrCloneCachedProp(`prop_${type}_lid`, lidPivot, isGhost, false, () => {
        add(lidPivot!, 0.06, 1.68, 0.05, [0.03, 0, 0], [0, 0, 0], this.darkTimberMat);
        add(lidPivot!, 0.06, 1.68, 0.05, [1.03, 0, 0], [0, 0, 0], this.darkTimberMat);
        add(lidPivot!, 1.06, 0.06, 0.05, [0.53, 0.81, 0], [0, 0, 0], this.darkTimberMat);
        add(lidPivot!, 1.06, 0.06, 0.05, [0.53, -0.81, 0], [0, 0, 0], this.darkTimberMat);
        add(lidPivot!, 0.08, 0.16, 0.06, [0.96, -0.04, 0.04], [0, 0, 0], this.copperMat);
        add(lidPivot!, 0.96, 1.56, 0.03, [0.53, 0, 0], [0, 0, 0], this.glassMat);
      });
    } else if (type === 'field_lantern_post') {
      // Warm amber camp lantern post with toggleable bulb + soft halo (shared cached geometry + castShadow=false + pooled PointLight)
      this.buildOrCloneCachedProp(`prop_${type}_body`, group, isGhost, false, () => {
        add(group, 0.42, 0.16, 0.42, [0, 0.08, 0], [0, 0, 0], this.stoneTrimMat);
        add(group, 0.16, 2.04, 0.16, [0, 1.10, 0], [0, 0, 0], this.darkTimberMat);
        add(group, 0.12, 0.12, 0.54, [0, 2.02, 0.18], [0, 0, 0], this.ironMat);
        add(group, 0.28, 0.08, 0.28, [0, 1.94, 0.40], [0, 0, 0], this.ironMat);
        add(group, 0.26, 0.06, 0.26, [0, 1.59, 0.40], [0, 0, 0], this.ironMat);
      });
      lightBulbMesh = this.addBox(group, 0.20, 0.28, 0.20, [0, 1.76, 0.40], [0, 0, 0], isGhost ? this.ghostValidMat : this.bulbWarmOnMat, false);
      if (!isGhost) {
        lightHaloMesh = this.addBox(group, 0.36, 0.38, 0.36, [0, 1.76, 0.40], [0, 0.4, 0], this.lightHaloWarmMat, false);
      }
    } else if (type === 'paleo_drafting_desk') {
      // Wooden field drafting table with rolled Australian stratigraphic map & rock hammer prop (shared cached geometry, castShadow=false)
      this.buildOrCloneCachedProp(`prop_${type}`, group, isGhost, false, () => {
        for (const [lx, lz] of [[-0.68, -0.36], [0.68, -0.36], [-0.68, 0.36], [0.68, 0.36]] as [number, number][]) {
          add(group, 0.10, 0.78, 0.10, [lx, 0.39, lz], [0, 0, 0], this.darkTimberMat);
        }
        add(group, 1.56, 0.09, 0.92, [0, 0.80, 0], [0, 0, 0], this.plankMat);
        add(group, 1.38, 0.06, 0.10, [0, 0.28, -0.36], [0, 0, 0], this.darkTimberMat);
        add(group, 0.76, 0.03, 0.54, [-0.14, 0.86, 0.02], [0, 0.12, 0], this.canvasMat);
        add(group, 0.14, 0.12, 0.56, [-0.50, 0.90, 0.02], [0, 0.12, 0], this.canvasMat);
        add(group, 0.10, 0.05, 0.10, [0.16, 0.89, -0.14], [0, 0.4, 0], this.copperMat);
        add(group, 0.05, 0.05, 0.42, [0.46, 0.87, 0.08], [0, -0.35, 0], this.logMat);
        add(group, 0.22, 0.07, 0.08, [0.39, 0.88, -0.10], [0, -0.35, 0], this.ironMat);
      });
    } else if (type === 'opal_fossil_display_stand') {
      // Stone-and-timber display pedestal with glowing Coober Pedy opalized bone cluster (shared cached geometry, castShadow=false)
      this.buildOrCloneCachedProp(`prop_${type}`, group, isGhost, false, () => {
        add(group, 0.78, 0.16, 0.78, [0, 0.08, 0], [0, 0, 0], this.stoneMat);
        add(group, 0.46, 0.72, 0.46, [0, 0.52, 0], [0, 0, 0], this.darkTimberMat);
        add(group, 0.64, 0.12, 0.64, [0, 0.94, 0], [0, 0, 0], this.basaltTrimMat);
        add(group, 0.34, 0.10, 0.05, [0, 0.68, 0.25], [0, 0, 0], this.copperMat);
        add(group, 0.32, 0.14, 0.28, [0, 1.07, 0], [0, 0.2, 0], this.stoneTrimMat);
        add(group, 0.16, 0.34, 0.14, [-0.04, 1.24, 0], [0.1, 0.4, -0.1], this.opalMat);
        add(group, 0.12, 0.24, 0.11, [0.10, 1.18, 0.05], [-0.15, 0.2, 0.22], this.opalMat);
      });
    } else if (type === 'timber_camp_bench_table') {
      // Rustic timber table with twin camp benches (shared cached geometry, castShadow=false)
      this.buildOrCloneCachedProp(`prop_${type}`, group, isGhost, false, () => {
        add(group, 1.66, 0.10, 0.86, [0, 0.74, 0], [0, 0, 0], this.plankMat);
        add(group, 0.14, 0.70, 0.66, [-0.60, 0.35, 0], [0, 0, 0], this.darkTimberMat);
        add(group, 0.14, 0.70, 0.66, [0.60, 0.35, 0], [0, 0, 0], this.darkTimberMat);
        for (const bz of [-0.74, 0.74]) {
          add(group, 1.54, 0.08, 0.36, [0, 0.42, bz], [0, 0, 0], this.plankMat);
          add(group, 0.12, 0.38, 0.28, [-0.56, 0.19, bz], [0, 0, 0], this.darkTimberMat);
          add(group, 0.12, 0.38, 0.28, [0.56, 0.19, bz], [0, 0, 0], this.darkTimberMat);
        }
        add(group, 0.16, 0.14, 0.16, [-0.30, 0.86, 0.10], [0, 0.3, 0], this.copperMat);
        add(group, 0.32, 0.04, 0.24, [0.22, 0.81, -0.05], [0, -0.2, 0], this.canvasMat);
      });
    } else if (type === 'expedition_banner_skull_rack') {
      // Tall weathered STRATA field banner post with mounted prehistoric fossil skull rack (shared cached geometry)
      this.buildOrCloneCachedProp(`prop_${type}`, group, isGhost, true, () => {
        add(group, 0.56, 0.16, 0.46, [0, 0.08, 0], [0, 0, 0], this.stoneTrimMat);
        add(group, 0.16, 2.38, 0.16, [0, 1.24, 0], [0, 0, 0], this.darkTimberMat);
        add(group, 0.96, 0.10, 0.10, [0, 2.24, 0.04], [0, 0, 0], this.darkTimberMat);
        add(group, 0.78, 1.18, 0.05, [0, 1.60, 0.08], [0, 0, 0], this.blanketMat);
        add(group, 0.52, 0.20, 0.06, [0, 1.76, 0.09], [0, 0, 0], this.copperMat);
        add(group, 0.52, 0.10, 0.10, [0, 1.06, 0.12], [0, 0, 0], this.plankMat);
        add(group, 0.26, 0.22, 0.32, [0, 1.12, 0.26], [0.15, 0, 0], this.canvasMat);
        add(group, 0.12, 0.26, 0.08, [-0.14, 1.24, 0.18], [-0.25, 0, 0.3], this.chimbuitesMat);
        add(group, 0.12, 0.26, 0.08, [0.14, 1.24, 0.18], [-0.25, 0, -0.3], this.chimbuitesMat);
      });
    } else if (type === 'sample_barrel_rock_crate') {
      // Iron-hooped wooden barrel paired with geological core-sample crate (shared cached geometry, castShadow=false)
      this.buildOrCloneCachedProp(`prop_${type}`, group, isGhost, false, () => {
        add(group, 0.62, 0.88, 0.62, [-0.36, 0.44, 0], [0, 0, 0], this.logMat);
        add(group, 0.66, 0.08, 0.66, [-0.36, 0.22, 0], [0, 0, 0], this.ironMat);
        add(group, 0.66, 0.08, 0.66, [-0.36, 0.66, 0], [0, 0, 0], this.ironMat);
        add(group, 0.62, 0.42, 0.54, [0.34, 0.21, 0.04], [0, 0.15, 0], this.plankMat);
        add(group, 0.16, 0.22, 0.16, [0.22, 0.46, 0.02], [0.1, 0.2, 0], this.stoneMat);
        add(group, 0.16, 0.26, 0.16, [0.42, 0.48, -0.02], [-0.1, 0.5, 0], this.basaltMat);
        add(group, 0.12, 0.20, 0.12, [0.34, 0.45, 0.12], [0, -0.3, 0.15], this.glendoniteMat);
      });
    } else if (type === 'timber_garden_plot') {
      // Raised timber Cretaceous planter box + rich soil bed (1 merged draw call + 1 optional active crop stage mesh)
      this.buildOrCloneCachedProp(`prop_${type}_body`, group, isGhost, false, () => {
        // Perimeter timber crib walls + corner posts
        add(group, 1.64, 0.36, 0.14, [0, 0.18, 0.75], [0, 0, 0], this.plankMat);
        add(group, 1.64, 0.36, 0.14, [0, 0.18, -0.75], [0, 0, 0], this.plankMat);
        add(group, 0.14, 0.36, 1.38, [0.75, 0.18, 0], [0, 0, 0], this.plankMat);
        add(group, 0.14, 0.36, 1.38, [-0.75, 0.18, 0], [0, 0, 0], this.plankMat);
        for (const [cx, cz] of [[-0.78, -0.78], [0.78, -0.78], [-0.78, 0.78], [0.78, 0.78]] as [number, number][]) {
          add(group, 0.18, 0.44, 0.18, [cx, 0.22, cz], [0, 0, 0], this.darkTimberMat);
        }
        // Loamy soil bed + stone corner border accents
        add(group, 1.38, 0.26, 1.38, [0, 0.17, 0], [0, 0, 0], this.gardenSoilMat);
        add(group, 1.44, 0.05, 0.10, [0, 0.31, -0.36], [0, 0, 0], this.darkTwigMat);
        add(group, 1.44, 0.05, 0.10, [0, 0.31, 0.36], [0, 0, 0], this.darkTwigMat);
      });
      if (!isGhost) {
        wetSoilMesh = this.addBox(group, 1.34, 0.04, 1.34, [0, 0.305, 0], [0, 0, 0], this.wetSoilMat, false);
        wetSoilMesh.visible = false;
        fertilizedSoilMesh = this.addBox(group, 1.36, 0.045, 1.36, [0, 0.312, 0], [0, 0, 0], this.fertilizedSoilMat, false);
        fertilizedSoilMesh.visible = false;
        cropMeshGroup = new THREE.Group();
        cropMeshGroup.position.set(0, 0.32, 0);
        group.add(cropMeshGroup);
      }
    } else if (type === 'spike_barricade') {
      // Low defensive palisade with outward-angled sharpened flint stakes (1 merged draw call)
      this.buildOrCloneCachedProp(`prop_${type}`, group, isGhost, true, () => {
        add(group, 2.36, 0.22, 0.34, [0, 0.11, 0], [0, 0, 0], this.logMat);
        add(group, 2.28, 0.14, 0.16, [0, 0.62, 0.04], [0, 0, 0], this.darkTimberMat);
        for (const sx of [-0.96, -0.48, 0, 0.48, 0.96]) {
          // Braced vertical strut + angled outward stake + flint tip
          add(group, 0.14, 0.72, 0.14, [sx, 0.36, -0.14], [0.22, 0, 0], this.darkTimberMat);
          add(group, 0.12, 1.24, 0.12, [sx, 0.56, 0.18], [0.58, 0, 0], this.logMat);
          add(group, 0.09, 0.28, 0.09, [sx, 1.06, 0.50], [0.58, 0, 0], this.flintStakeMat);
        }
      });
    } else if (type === 'ore_jaw_trap') {
      // Foothold iron jaw trap: 2 cached variants (armed vs sprung) toggled in-place, castShadow=false
      trapArmedGroup = new THREE.Group();
      group.add(trapArmedGroup);
      this.buildOrCloneCachedProp(`prop_${type}_armed`, trapArmedGroup, isGhost, false, () => {
        add(trapArmedGroup!, 0.76, 0.06, 0.76, [0, 0.03, 0], [0, 0, 0], this.ironMat);
        add(trapArmedGroup!, 0.30, 0.07, 0.30, [0, 0.07, 0], [0, 0, 0], this.copperMat); // pressure trigger plate
        add(trapArmedGroup!, 0.72, 0.09, 0.12, [0, 0.08, 0.32], [0, 0, 0], this.labSteelMat);
        add(trapArmedGroup!, 0.72, 0.09, 0.12, [0, 0.08, -0.32], [0, 0, 0], this.labSteelMat);
        for (const tx of [-0.24, 0, 0.24]) {
          add(trapArmedGroup!, 0.08, 0.12, 0.06, [tx, 0.14, 0.28], [-0.25, 0, 0], this.flintStakeMat);
          add(trapArmedGroup!, 0.08, 0.12, 0.06, [tx, 0.14, -0.28], [0.25, 0, 0], this.flintStakeMat);
        }
      });
      if (!isGhost) {
        trapSprungGroup = new THREE.Group();
        trapSprungGroup.visible = false;
        group.add(trapSprungGroup);
        this.buildOrCloneCachedProp(`prop_${type}_sprung`, trapSprungGroup, false, false, () => {
          add(trapSprungGroup!, 0.76, 0.06, 0.76, [0, 0.03, 0], [0, 0, 0], this.ironMat);
          // Jaws snapped vertically closed!
          add(trapSprungGroup!, 0.72, 0.34, 0.10, [0, 0.22, 0.08], [-0.24, 0, 0], this.labSteelMat);
          add(trapSprungGroup!, 0.72, 0.34, 0.10, [0, 0.22, -0.08], [0.24, 0, 0], this.labSteelMat);
          for (const tx of [-0.22, 0, 0.22]) {
            add(trapSprungGroup!, 0.08, 0.14, 0.08, [tx, 0.39, 0], [0, 0, 0], this.flintStakeMat);
          }
        });
      }
    } else if (type === 'sonic_repellent_beacon') {
      // Camp perimeter repellent mast: 1 cached static body + 1 emissive-only amber dome (NO extra PointLight!)
      this.buildOrCloneCachedProp(`prop_${type}_body`, group, isGhost, true, () => {
        add(group, 0.64, 0.18, 0.64, [0, 0.09, 0], [0, 0, 0], this.stoneTrimMat);
        add(group, 0.18, 1.92, 0.18, [0, 1.06, 0], [0, 0, 0], this.darkTimberMat);
        add(group, 0.34, 0.10, 0.34, [0, 1.62, 0], [0, 0, 0], this.ironMat);
        add(group, 0.44, 0.08, 0.44, [0, 1.98, 0], [0, 0, 0], this.copperMat);
        add(group, 0.42, 0.08, 0.42, [0, 2.44, 0], [0, 0, 0], this.ironMat);
      });
      sonicGlowMesh = this.addBox(
        group,
        0.28,
        0.34,
        0.28,
        [0, 2.21, 0],
        [0, Math.PI * 0.25, 0],
        isGhost ? this.ghostValidMat : this.sonicPulseMat,
        false
      );
    } else if (type === 'expedition_lounge_chair') {
      // Hand-crafted timber lounge chair with warm hide cushion + footrest stool (merged, castShadow=false)
      this.buildOrCloneCachedProp(`prop_${type}`, group, isGhost, false, () => {
        for (const [lx, lz] of [[-0.34, -0.30], [0.34, -0.30], [-0.34, 0.26], [0.34, 0.26]] as [number, number][]) {
          add(group, 0.08, 0.42, 0.08, [lx, 0.21, lz], [0, 0, 0], this.darkTimberMat);
        }
        add(group, 0.78, 0.08, 0.68, [0, 0.42, -0.02], [-0.06, 0, 0], this.plankMat);
        add(group, 0.68, 0.12, 0.58, [0, 0.50, -0.02], [-0.06, 0, 0], this.hideCushionMat);
        // Reclined backrest + hide pillow
        add(group, 0.76, 0.68, 0.08, [0, 0.76, -0.34], [-0.22, 0, 0], this.plankMat);
        add(group, 0.66, 0.56, 0.10, [0, 0.78, -0.28], [-0.22, 0, 0], this.hideCushionMat);
        // Armrests
        for (const ax of [-0.38, 0.38]) {
          add(group, 0.10, 0.07, 0.66, [ax, 0.64, -0.02], [0, 0, 0], this.darkTimberMat);
          add(group, 0.07, 0.24, 0.07, [ax, 0.52, 0.24], [0, 0, 0], this.darkTimberMat);
        }
        // Matching compact footrest stool in front (+Z)
        for (const [sx, sz] of [[-0.22, 0.56], [0.22, 0.56], [-0.22, 0.86], [0.22, 0.86]] as [number, number][]) {
          add(group, 0.06, 0.30, 0.06, [sx, 0.15, sz], [0, 0, 0], this.darkTimberMat);
        }
        add(group, 0.54, 0.07, 0.38, [0, 0.31, 0.71], [0, 0, 0], this.plankMat);
        add(group, 0.48, 0.07, 0.32, [0, 0.37, 0.71], [0, 0, 0], this.hideCushionMat);
      });
    } else if (type === 'paleo_bookshelf') {
      // Tall cabin bookcase stocked with field journals & mineral specimens (merged)
      this.buildOrCloneCachedProp(`prop_${type}`, group, isGhost, true, () => {
        add(group, 1.32, 0.12, 0.46, [0, 0.06, 0], [0, 0, 0], this.darkTimberMat);
        add(group, 1.32, 0.10, 0.46, [0, 1.84, 0], [0, 0, 0], this.darkTimberMat);
        add(group, 1.24, 1.72, 0.06, [0, 0.96, -0.19], [0, 0, 0], this.plankMat);
        add(group, 0.09, 1.74, 0.44, [-0.60, 0.96, 0], [0, 0, 0], this.darkTimberMat);
        add(group, 0.09, 1.74, 0.44, [0.60, 0.96, 0], [0, 0, 0], this.darkTimberMat);
        for (const sy of [0.54, 1.00, 1.44]) {
          add(group, 1.14, 0.06, 0.38, [0, sy, 0], [0, 0, 0], this.plankMat);
        }
        // Books on bottom & middle shelves
        const bookCols = [this.bookRedMat, this.bookBlueMat, this.bookOchreMat, this.blanketMat, this.darkTwigMat];
        for (let i = 0; i < 6; i++) {
          add(group, 0.11, 0.30 + (i % 3) * 0.04, 0.24, [-0.46 + i * 0.14, 0.73, 0.02], [0, 0, (i === 5 ? -0.18 : 0)], bookCols[i % bookCols.length]);
        }
        for (let i = 0; i < 5; i++) {
          add(group, 0.11, 0.28 + ((i + 1) % 3) * 0.04, 0.24, [-0.42 + i * 0.13, 1.19, 0.02], [0, 0, 0], bookCols[(i + 2) % bookCols.length]);
        }
        // Mineral & fossil specimens on upper shelf
        add(group, 0.18, 0.16, 0.16, [0.34, 1.12, 0.03], [0, 0.3, 0], this.opalMat);
        add(group, 0.22, 0.16, 0.16, [-0.30, 1.56, 0.02], [0, 0.2, 0], this.glendoniteMat);
        add(group, 0.20, 0.18, 0.18, [0.08, 1.57, 0.02], [0, -0.3, 0], this.chimbuitesMat);
        add(group, 0.18, 0.14, 0.16, [0.40, 1.55, 0.02], [0, 0.4, 0], this.quartzMat);
      });
    } else if (type === 'woven_cabin_rug') {
      // Flat walkable Gondwanan kilim floor rug (castShadow=false, no collider)
      this.buildOrCloneCachedProp(`prop_${type}`, group, isGhost, false, () => {
        add(group, 1.88, 0.024, 1.38, [0, 0.014, 0], [0, 0, 0], this.rugPatternMat);
        add(group, 0.06, 0.018, 1.34, [-0.96, 0.011, 0], [0, 0, 0], this.canvasMat);
        add(group, 0.06, 0.018, 1.34, [0.96, 0.011, 0], [0, 0, 0], this.canvasMat);
      });
    } else if (type === 'potted_fern_planter') {
      // Carved stone pot with lush Cretaceous fronds (merged, castShadow=false)
      this.buildOrCloneCachedProp(`prop_${type}`, group, isGhost, false, () => {
        add(group, 0.48, 0.42, 0.48, [0, 0.21, 0], [0, 0, 0], this.stoneMat);
        add(group, 0.56, 0.10, 0.56, [0, 0.44, 0], [0, 0, 0], this.stoneTrimMat);
        add(group, 0.44, 0.08, 0.44, [0, 0.45, 0], [0, 0, 0], this.gardenSoilMat);
        add(group, 0.12, 0.26, 0.12, [0, 0.56, 0], [0, 0, 0], this.darkTwigMat);
        add(group, 0.68, 0.07, 0.22, [0, 0.72, 0], [0.22, 0.2, 0.24], this.foliageMat);
        add(group, 0.22, 0.07, 0.68, [0, 0.74, 0], [-0.24, 0.5, -0.18], this.foliageMat);
        add(group, 0.54, 0.07, 0.20, [0, 0.84, 0], [-0.18, 0.85, 0.16], this.horsetailMat);
        add(group, 0.20, 0.07, 0.50, [0, 0.88, 0], [0.16, -0.4, -0.22], this.foliageMat);
      });
    } else if (type === 'cabin_gear_table') {
      // Compact side table with enamel mug, compass & field radio (merged, castShadow=false)
      this.buildOrCloneCachedProp(`prop_${type}`, group, isGhost, false, () => {
        for (const [lx, lz] of [[-0.36, -0.26], [0.36, -0.26], [-0.36, 0.26], [0.36, 0.26]] as [number, number][]) {
          add(group, 0.08, 0.68, 0.08, [lx, 0.34, lz], [0, 0, 0], this.darkTimberMat);
        }
        add(group, 0.88, 0.08, 0.66, [0, 0.70, 0], [0, 0, 0], this.plankMat);
        add(group, 0.74, 0.05, 0.52, [0, 0.24, 0], [0, 0, 0], this.plankMat);
        // Enamel camp mug
        add(group, 0.11, 0.12, 0.11, [-0.24, 0.80, 0.12], [0, 0.3, 0], this.enamelMugMat);
        // Brass compass
        add(group, 0.12, 0.04, 0.12, [-0.02, 0.76, 0.16], [0, 0.5, 0], this.copperMat);
        // Rugged field radio box + antenna
        add(group, 0.28, 0.16, 0.18, [0.18, 0.82, -0.10], [0, -0.18, 0], this.ironMat);
        add(group, 0.03, 0.32, 0.03, [0.28, 1.04, -0.14], [0, 0, 0], this.labSteelMat);
      });
    } else if (type === 'solar_panel_rig') {
      // Expedition Solar Panel Rig (angled PV array + battery pack + live LED indicator)
      this.buildOrCloneCachedProp(`prop_${type}_body`, group, isGhost, true, () => {
        add(group, 1.24, 0.14, 1.10, [0, 0.07, 0], [0, 0, 0], this.stoneTrimMat);
        // Battery pack housing
        add(group, 0.66, 0.42, 0.46, [0, 0.34, -0.16], [0, 0, 0], this.ironMat);
        add(group, 0.52, 0.14, 0.06, [0, 0.40, 0.08], [0, 0, 0], this.copperMat);
        // Twin mounting struts
        add(group, 0.10, 1.05, 0.10, [-0.36, 0.64, -0.06], [0, 0, 0], this.labTrimMat);
        add(group, 0.10, 1.05, 0.10, [0.36, 0.64, -0.06], [0, 0, 0], this.labTrimMat);
        // Angled photovoltaic panel frame & blue cell grid
        add(group, 1.48, 0.08, 1.04, [0, 1.24, 0.04], [0.48, 0, 0], this.labSteelMat);
        add(group, 1.36, 0.05, 0.92, [0, 1.28, 0.06], [0.48, 0, 0], this.solarCellMat);
      });
      solarLedMesh = this.addBox(
        group,
        0.12,
        0.09,
        0.08,
        [0.20, 0.46, 0.09],
        [0, 0, 0],
        isGhost ? this.ghostValidMat : this.solarLedDayMat,
        false
      );
    } else if (type === 'solar_tripod_floodlight') {
      // Adjustable expedition tripod work floodlight (castShadow=false, toggleable bulb + halo)
      this.buildOrCloneCachedProp(`prop_${type}_body`, group, isGhost, false, () => {
        // Tripod splayed legs
        add(group, 0.07, 0.96, 0.07, [0, 0.44, 0.30], [-0.32, 0, 0], this.ironMat);
        add(group, 0.07, 0.96, 0.07, [-0.26, 0.44, -0.16], [0.18, 0, -0.28], this.ironMat);
        add(group, 0.07, 0.96, 0.07, [0.26, 0.44, -0.16], [0.18, 0, 0.28], this.ironMat);
        // Telescoping mast + crossbar
        add(group, 0.09, 1.38, 0.09, [0, 1.38, 0], [0, 0, 0], this.labTrimMat);
        add(group, 0.64, 0.08, 0.08, [0, 2.04, 0], [0, 0, 0], this.ironMat);
        // Twin floodlight reflector hood
        add(group, 0.56, 0.28, 0.20, [0, 2.16, 0.04], [0.18, 0, 0], this.ironMat);
      });
      lightBulbMesh = this.addBox(group, 0.48, 0.20, 0.07, [0, 2.15, 0.14], [0.18, 0, 0], isGhost ? this.ghostValidMat : this.bulbWarmOnMat, false);
      if (!isGhost) {
        lightHaloMesh = this.addBox(group, 0.62, 0.32, 0.22, [0, 2.15, 0.22], [0.18, 0, 0], this.lightHaloWarmMat, false);
      }
    } else if (type === 'cabin_lantern_sconce') {
      // Wall-mounted iron sconce lantern (castShadow=false, toggleable bulb + halo)
      this.buildOrCloneCachedProp(`prop_${type}_body`, group, isGhost, false, () => {
        add(group, 0.14, 0.32, 0.08, [0, 0.02, 0.04], [0, 0, 0], this.ironMat);
        add(group, 0.08, 0.08, 0.28, [0, 0.10, 0.16], [0, 0, 0], this.ironMat);
        add(group, 0.22, 0.06, 0.22, [0, 0.06, 0.28], [0, 0, 0], this.copperMat);
        add(group, 0.20, 0.05, 0.20, [0, -0.22, 0.28], [0, 0, 0], this.ironMat);
      });
      lightBulbMesh = this.addBox(group, 0.15, 0.22, 0.15, [0, -0.08, 0.28], [0, 0, 0], isGhost ? this.ghostValidMat : this.bulbWarmOnMat, false);
      if (!isGhost) {
        lightHaloMesh = this.addBox(group, 0.28, 0.30, 0.28, [0, -0.08, 0.28], [0, 0.3, 0], this.lightHaloWarmMat, false);
      }
    } else if (type === 'solar_path_bollard') {
      // Low-profile stone & iron solar path marker light (castShadow=false)
      this.buildOrCloneCachedProp(`prop_${type}_body`, group, isGhost, false, () => {
        add(group, 0.28, 0.10, 0.28, [0, 0.05, 0], [0, 0, 0], this.stoneTrimMat);
        add(group, 0.18, 0.44, 0.18, [0, 0.30, 0], [0, 0, 0], this.ironMat);
        add(group, 0.24, 0.06, 0.24, [0, 0.72, 0], [0, 0, 0], this.solarCellMat);
      });
      lightBulbMesh = this.addBox(group, 0.16, 0.18, 0.16, [0, 0.60, 0], [0, 0, 0], isGhost ? this.ghostValidMat : this.bulbWarmOnMat, false);
      if (!isGhost) {
        lightHaloMesh = this.addBox(group, 0.28, 0.24, 0.28, [0, 0.60, 0], [0, 0.4, 0], this.lightHaloWarmMat, false);
      }
    } else if (type === 'deep_orchard_planter') {
      // Deep stone-edged timber planter for Ginkgo saplings, Cycad palms & Podocarp shrubs (castShadow=false)
      this.buildOrCloneCachedProp(`prop_${type}_body`, group, isGhost, false, () => {
        add(group, 1.84, 0.22, 1.84, [0, 0.11, 0], [0, 0, 0], this.stoneMat);
        add(group, 1.78, 0.36, 0.16, [0, 0.38, 0.81], [0, 0, 0], this.plankMat);
        add(group, 1.78, 0.36, 0.16, [0, 0.38, -0.81], [0, 0, 0], this.plankMat);
        add(group, 0.16, 0.36, 1.48, [0.81, 0.38, 0], [0, 0, 0], this.plankMat);
        add(group, 0.16, 0.36, 1.48, [-0.81, 0.38, 0], [0, 0, 0], this.plankMat);
        for (const [cx, cz] of [[-0.86, -0.86], [0.86, -0.86], [-0.86, 0.86], [0.86, 0.86]] as [number, number][]) {
          add(group, 0.22, 0.62, 0.22, [cx, 0.31, cz], [0, 0, 0], this.stoneTrimMat);
        }
        add(group, 1.50, 0.34, 1.50, [0, 0.34, 0], [0, 0, 0], this.gardenSoilMat);
      });
      if (!isGhost) {
        wetSoilMesh = this.addBox(group, 1.46, 0.04, 1.46, [0, 0.515, 0], [0, 0, 0], this.wetSoilMat, false);
        wetSoilMesh.visible = false;
        fertilizedSoilMesh = this.addBox(group, 1.48, 0.045, 1.48, [0, 0.522, 0], [0, 0, 0], this.fertilizedSoilMat, false);
        fertilizedSoilMesh.visible = false;
        cropMeshGroup = new THREE.Group();
        cropMeshGroup.position.set(0, 0.53, 0);
        group.add(cropMeshGroup);
      }
    } else if (type === 'aquatic_hydro_trough') {
      // Water-filled stone-and-timber wetland basin (auto-watered for Lotus & Horsetails, castShadow=false)
      this.buildOrCloneCachedProp(`prop_${type}_body`, group, isGhost, false, () => {
        add(group, 1.82, 0.14, 1.24, [0, 0.07, 0], [0, 0, 0], this.stoneTrimMat);
        add(group, 1.80, 0.42, 0.14, [0, 0.32, 0.55], [0, 0, 0], this.plankMat);
        add(group, 1.80, 0.42, 0.14, [0, 0.32, -0.55], [0, 0, 0], this.plankMat);
        add(group, 0.14, 0.42, 0.98, [0.83, 0.32, 0], [0, 0, 0], this.plankMat);
        add(group, 0.14, 0.42, 0.98, [-0.83, 0.32, 0], [0, 0, 0], this.plankMat);
        add(group, 1.84, 0.06, 1.26, [0, 0.24, 0], [0, 0, 0], this.ironMat);
        add(group, 1.54, 0.24, 0.96, [0, 0.34, 0], [0, 0, 0], this.waterTankMat);
      });
      if (!isGhost) {
        fertilizedSoilMesh = this.addBox(group, 1.48, 0.03, 0.90, [0, 0.465, 0], [0, 0, 0], this.fertilizedSoilMat, false);
        fertilizedSoilMesh.visible = false;
        cropMeshGroup = new THREE.Group();
        cropMeshGroup.position.set(0, 0.46, 0);
        group.add(cropMeshGroup);
      }
    } else if (type === 'timber_compost_bin') {
      // Slatted timber composter with dark humus heap (merged, castShadow=false)
      this.buildOrCloneCachedProp(`prop_${type}`, group, isGhost, false, () => {
        for (const [cx, cz] of [[-0.44, -0.44], [0.44, -0.44], [-0.44, 0.44], [0.44, 0.44]] as [number, number][]) {
          add(group, 0.10, 0.92, 0.10, [cx, 0.46, cz], [0, 0, 0], this.darkTimberMat);
        }
        for (const sy of [0.18, 0.44, 0.70]) {
          add(group, 0.92, 0.16, 0.06, [0, sy, 0.44], [0, 0, 0], this.plankMat);
          add(group, 0.92, 0.16, 0.06, [0, sy, -0.44], [0, 0, 0], this.plankMat);
          add(group, 0.06, 0.16, 0.92, [0.44, sy, 0], [0, 0, 0], this.plankMat);
          add(group, 0.06, 0.16, 0.92, [-0.44, sy, 0], [0, 0, 0], this.plankMat);
        }
        add(group, 0.78, 0.56, 0.78, [0, 0.34, 0], [0, 0, 0], this.fertilizedSoilMat);
        add(group, 0.48, 0.14, 0.44, [0.05, 0.66, -0.04], [0, 0.3, 0], this.foliageMat);
      });
    } else if (type === 'rainwater_catcher_barrel') {
      // Iron-hooped rainwater collector barrel + copper catch funnel (merged, castShadow=false)
      this.buildOrCloneCachedProp(`prop_${type}`, group, isGhost, false, () => {
        add(group, 0.78, 0.12, 0.78, [0, 0.06, 0], [0, 0, 0], this.stoneTrimMat);
        add(group, 0.72, 1.02, 0.72, [0, 0.62, 0], [0, 0, 0], this.logMat);
        add(group, 0.76, 0.08, 0.76, [0, 0.32, 0], [0, 0, 0], this.ironMat);
        add(group, 0.76, 0.08, 0.76, [0, 0.86, 0], [0, 0, 0], this.ironMat);
        // Wide copper rain funnel + shimmering water top + spigot
        add(group, 0.94, 0.10, 0.94, [0, 1.16, 0], [0, 0, 0], this.copperMat);
        add(group, 0.78, 0.06, 0.78, [0, 1.20, 0], [0, 0, 0], this.waterTankMat);
        add(group, 0.10, 0.10, 0.18, [0, 0.36, 0.42], [0, 0, 0], this.copperMat);
      });
    } else if (type === 'solar_drip_sprinkler') {
      // Solar-powered rotary drip sprinkler (merged, castShadow=false)
      this.buildOrCloneCachedProp(`prop_${type}`, group, isGhost, false, () => {
        add(group, 0.42, 0.12, 0.42, [0, 0.06, 0], [0, 0, 0], this.stoneTrimMat);
        add(group, 0.12, 0.86, 0.12, [0, 0.52, 0], [0, 0, 0], this.ironMat);
        add(group, 0.32, 0.06, 0.24, [0, 0.76, -0.10], [0.42, 0, 0], this.solarCellMat);
        add(group, 0.44, 0.07, 0.07, [0, 0.96, 0], [0, 0.4, 0], this.copperMat);
        add(group, 0.07, 0.07, 0.44, [0, 0.96, 0], [0, 0.4, 0], this.copperMat);
        add(group, 0.14, 0.12, 0.14, [0, 0.98, 0], [0, 0, 0], this.copperMat);
      });
    } else if (type === 'fort_gatehouse') {
      // 4m Fortified Stone Gatehouse Arch with twin crenellated towers + animated double iron-banded gates
      this.buildOrCloneCachedProp(`prop_${type}_frame`, group, isGhost, true, () => {
        // Left & right crenellated masonry gate towers
        for (const sx of [-1.78, 1.78]) {
          add(group, 0.84, 3.25, 0.88, [sx, 1.625, 0], [0, 0, 0], this.fortBrickMat);
          add(group, 0.96, 0.20, 0.98, [sx, 3.30, 0], [0, 0, 0], this.stoneTrimMat);
          // Corner merlons
          for (const [mx, mz] of [[-0.34, -0.34], [0.34, -0.34], [-0.34, 0.34], [0.34, 0.34]] as [number, number][]) {
            add(group, 0.26, 0.36, 0.26, [sx + mx, 3.56, mz], [0, 0, 0], this.fortBrickMat);
          }
        }
        // Overhead fortified lintel bridge + battlements
        add(group, 3.20, 0.58, 0.74, [0, 2.92, 0], [0, 0, 0], this.fortBrickMat);
        add(group, 3.00, 0.18, 0.62, [0, 2.58, 0], [0, 0, 0], this.ironTimberMat);
        for (const bx of [-0.95, 0, 0.95]) {
          add(group, 0.46, 0.34, 0.24, [bx, 3.38, 0.26], [0, 0, 0], this.fortBrickMat);
          add(group, 0.46, 0.34, 0.24, [bx, 3.38, -0.26], [0, 0, 0], this.fortBrickMat);
        }
      });
      // Left swinging gate leaf
      doorPivot = new THREE.Group();
      doorPivot.position.set(-1.34, 0, 0);
      group.add(doorPivot);
      this.buildOrCloneCachedProp(`prop_${type}_leafL`, doorPivot, isGhost, true, () => {
        add(doorPivot!, 1.32, 2.48, 0.16, [0.66, 1.24, 0], [0, 0, 0], this.ironTimberMat);
        for (const hy of [0.46, 1.24, 2.02]) {
          add(doorPivot!, 1.34, 0.12, 0.22, [0.66, hy, 0], [0, 0, 0], this.ironMat);
        }
        add(doorPivot!, 0.12, 0.28, 0.28, [1.18, 1.20, 0], [0, 0, 0], this.copperMat);
      });
      // Right swinging gate leaf
      doorPivotRight = new THREE.Group();
      doorPivotRight.position.set(1.34, 0, 0);
      group.add(doorPivotRight);
      this.buildOrCloneCachedProp(`prop_${type}_leafR`, doorPivotRight, isGhost, true, () => {
        add(doorPivotRight!, 1.32, 2.48, 0.16, [-0.66, 1.24, 0], [0, 0, 0], this.ironTimberMat);
        for (const hy of [0.46, 1.24, 2.02]) {
          add(doorPivotRight!, 1.34, 0.12, 0.22, [-0.66, hy, 0], [0, 0, 0], this.ironMat);
        }
        add(doorPivotRight!, 0.12, 0.28, 0.28, [-1.18, 1.20, 0], [0, 0, 0], this.copperMat);
      });
    } else if (type === 'fort_crenellated_wall') {
      // 2.0m thick dressed-stone battlement wall with top merlons & iron-braced inner beam (merged)
      this.buildOrCloneCachedProp(`prop_${type}`, group, isGhost, true, () => {
        add(group, 2.02, 0.34, 0.54, [0, 0.17, 0], [0, 0, 0], this.stoneTrimMat);
        add(group, 2.00, 2.08, 0.44, [0, 1.36, 0], [0, 0, 0], this.fortBrickMat);
        add(group, 2.04, 0.16, 0.56, [0, 2.46, 0], [0, 0, 0], this.stoneTrimMat);
        // Crenellated merlons along outer rim
        for (const mx of [-0.68, 0, 0.68]) {
          add(group, 0.44, 0.40, 0.26, [mx, 2.74, 0.15], [0, 0, 0], this.fortBrickMat);
        }
        // Inner timber bracing strip
        add(group, 1.92, 0.18, 0.14, [0, 1.68, -0.22], [0, 0, 0], this.ironTimberMat);
      });
    } else if (type === 'fort_watchtower') {
      // Fort Corner Watchtower: heavy stone base, walkable +2.6m archery deck, battlements & climbable rear stairs
      this.buildOrCloneCachedProp(`prop_${type}`, group, isGhost, true, () => {
        // 4 massive stone corner piers
        for (const [lx, lz] of [[-0.86, -0.86], [0.86, -0.86], [-0.86, 0.86], [0.86, 0.86]] as [number, number][]) {
          add(group, 0.38, 2.66, 0.38, [lx, 1.33, lz], [0, 0, 0], this.fortBrickMat);
        }
        // Cross-braced lower iron-timber beams
        add(group, 1.88, 0.20, 0.20, [0, 1.32, -0.86], [0, 0, 0], this.ironTimberMat);
        add(group, 0.20, 0.20, 1.88, [-0.86, 1.32, 0], [0, 0, 0], this.ironTimberMat);
        add(group, 0.20, 0.20, 1.88, [0.86, 1.32, 0], [0, 0, 0], this.ironTimberMat);
        // Walkable fortified deck (+2.60m top)
        add(group, 2.28, 0.26, 2.28, [0, 2.47, 0], [0, 0, 0], this.ironTimberMat);
        // Crenellated parapet walls on 3 sides (open rear +Z for stairs)
        add(group, 2.28, 0.72, 0.22, [0, 2.96, -1.03], [0, 0, 0], this.fortBrickMat);
        add(group, 0.22, 0.72, 2.06, [-1.03, 2.96, 0], [0, 0, 0], this.fortBrickMat);
        add(group, 0.22, 0.72, 2.06, [1.03, 2.96, 0], [0, 0, 0], this.fortBrickMat);
        // Corner merlons
        for (const [mx, mz] of [[-1.03, -1.03], [0, -1.03], [1.03, -1.03], [-1.03, 0], [1.03, 0], [-1.03, 1.03], [1.03, 1.03]] as [number, number][]) {
          add(group, 0.34, 0.32, 0.34, [mx, 3.46, mz], [0, 0, 0], this.stoneTrimMat);
        }
        // Rear climbable stairs (+Z from 1.05 to 2.80, matching walkable ramp math)
        for (let step = 0; step < 8; step++) {
          const t = step / 7;
          const sy = 2.42 * (1 - t) + 0.22 * t;
          const sz = 1.12 + t * 1.66;
          add(group, 1.18, 0.14, 0.28, [0, sy, sz], [0, 0, 0], this.plankMat);
        }
        add(group, 0.12, 0.14, 2.72, [-0.56, 1.32, 1.95], [0.92, 0, 0], this.ironTimberMat);
        add(group, 0.12, 0.14, 2.72, [0.56, 1.32, 1.95], [0.92, 0, 0], this.ironTimberMat);
      });
    } else if (type === 'fort_embrasure_wall') {
      // Fort Arrow-Slit / Embrasure Wall with toggleable armored iron shutter ([E] Open/Close)
      this.buildOrCloneCachedProp(`prop_${type}_body`, group, isGhost, true, () => {
        add(group, 2.02, 0.32, 0.54, [0, 0.16, 0], [0, 0, 0], this.stoneTrimMat);
        // Lower breastwork below embrasure slit
        add(group, 2.00, 0.90, 0.44, [0, 0.75, 0], [0, 0, 0], this.fortBrickMat);
        // Left & right masonry piers flanking arrow slit
        add(group, 0.64, 0.80, 0.44, [-0.68, 1.60, 0], [0, 0, 0], this.fortBrickMat);
        add(group, 0.64, 0.80, 0.44, [0.68, 1.60, 0], [0, 0, 0], this.fortBrickMat);
        // Upper lintel + battlements
        add(group, 2.00, 0.54, 0.46, [0, 2.27, 0], [0, 0, 0], this.fortBrickMat);
        for (const mx of [-0.68, 0, 0.68]) {
          add(group, 0.44, 0.36, 0.26, [mx, 2.70, 0.15], [0, 0, 0], this.stoneTrimMat);
        }
        // Iron sill frame
        add(group, 0.78, 0.08, 0.48, [0, 1.22, 0], [0, 0, 0], this.ironMat);
      });
      // Hinged top-mounted armored shutter pivoting open upward/outward on X axis
      shutterPivot = new THREE.Group();
      shutterPivot.position.set(0, 1.96, 0.18);
      group.add(shutterPivot);
      this.buildOrCloneCachedProp(`prop_${type}_shutter`, shutterPivot, isGhost, false, () => {
        add(shutterPivot!, 0.74, 0.72, 0.09, [0, -0.36, 0], [0, 0, 0], this.ironMat);
        add(shutterPivot!, 0.78, 0.10, 0.12, [0, -0.36, 0.02], [0, 0, 0], this.copperMat);
      });
    } else if (type === 'fort_bastion_pillar') {
      // Heavy 1.4x1.4m corner bastion pillar with walkable +2.5m rampart cap (merged)
      this.buildOrCloneCachedProp(`prop_${type}`, group, isGhost, true, () => {
        add(group, 1.46, 0.36, 1.46, [0, 0.18, 0], [0, 0, 0], this.stoneTrimMat);
        add(group, 1.32, 2.04, 1.32, [0, 1.36, 0], [0, 0, 0], this.fortBrickMat);
        add(group, 1.48, 0.18, 1.48, [0, 2.41, 0], [0, 0, 0], this.stoneTrimMat);
        for (const [mx, mz] of [[-0.56, -0.56], [0.56, -0.56], [-0.56, 0.56], [0.56, 0.56]] as [number, number][]) {
          add(group, 0.32, 0.34, 0.32, [mx, 2.66, mz], [0, 0, 0], this.fortBrickMat);
        }
      });
    } else if (type === 'mounted_fossil_skull_crest') {
      // Wall-mounted bronze-rimmed shield plaque + sculpted Cretaceous predator skull (merged, castShadow=false)
      this.buildOrCloneCachedProp(`prop_${type}`, group, isGhost, false, () => {
        add(group, 0.78, 0.86, 0.08, [0, 0, 0.04], [0, 0, 0], this.darkTimberMat);
        add(group, 0.84, 0.10, 0.10, [0, 0.42, 0.05], [0, 0, 0], this.copperMat);
        add(group, 0.84, 0.10, 0.10, [0, -0.42, 0.05], [0, 0, 0], this.copperMat);
        // Sculpted predator skull cranium + snout + jaw
        add(group, 0.34, 0.30, 0.28, [0, 0.08, 0.18], [0.12, 0, 0], this.canvasMat);
        add(group, 0.22, 0.20, 0.34, [0, 0.04, 0.36], [0.14, 0, 0], this.canvasMat);
        add(group, 0.20, 0.09, 0.30, [0, -0.14, 0.30], [0.32, 0, 0], this.chimbuitesMat);
        add(group, 0.08, 0.09, 0.08, [-0.14, 0.12, 0.24], [0, 0, 0], this.basaltTrimMat);
        add(group, 0.08, 0.09, 0.08, [0.14, 0.12, 0.24], [0, 0, 0], this.basaltTrimMat);
      });
    } else if (type === 'fort_weapon_rack') {
      // Standing iron-braced armory rack displaying spears, bow & geology pick (merged, castShadow=false)
      this.buildOrCloneCachedProp(`prop_${type}`, group, isGhost, false, () => {
        add(group, 1.38, 0.12, 0.44, [0, 0.06, 0], [0, 0, 0], this.ironTimberMat);
        add(group, 0.12, 1.46, 0.14, [-0.62, 0.78, 0], [0, 0, 0], this.ironTimberMat);
        add(group, 0.12, 1.46, 0.14, [0.62, 0.78, 0], [0, 0, 0], this.ironTimberMat);
        add(group, 1.32, 0.10, 0.12, [0, 1.24, 0], [0, 0, 0], this.darkTimberMat);
        add(group, 1.32, 0.08, 0.12, [0, 0.56, 0], [0, 0, 0], this.darkTimberMat);
        // 2 Flint Spears + 1 Geology Pick + 1 Expedition Bow
        for (const sx of [-0.38, -0.14]) {
          add(group, 0.05, 1.56, 0.05, [sx, 0.88, 0.08], [0.06, 0, 0], this.logMat);
          add(group, 0.09, 0.24, 0.04, [sx, 1.72, 0.12], [0.06, 0, 0], this.flintStakeMat);
        }
        add(group, 0.05, 1.10, 0.05, [0.14, 0.68, 0.08], [0.06, 0, 0], this.logMat);
        add(group, 0.34, 0.07, 0.06, [0.14, 1.18, 0.10], [0, 0, 0], this.ironMat);
        add(group, 0.05, 0.96, 0.05, [0.40, 0.86, 0.08], [0, 0, 0.14], this.darkTwigMat);
        add(group, 0.02, 0.92, 0.02, [0.36, 0.86, 0.08], [0, 0, 0.14], this.canvasMat);
      });
    } else if (type === 'weather_radio_mast') {
      // Fort weather & radio mast with spinning 4-cup anemometer (castShadow=false)
      this.buildOrCloneCachedProp(`prop_${type}_body`, group, isGhost, false, () => {
        add(group, 0.62, 0.24, 0.62, [0, 0.12, 0], [0, 0, 0], this.fortBrickMat);
        add(group, 0.14, 2.55, 0.14, [0, 1.46, 0], [0, 0, 0], this.labTrimMat);
        add(group, 0.34, 0.42, 0.24, [0, 1.05, 0.14], [0, 0, 0], this.ironMat);
        // Radio dipole crossbars
        add(group, 1.04, 0.05, 0.05, [0, 2.28, 0], [0, 0, 0], this.labSteelMat);
        add(group, 0.72, 0.05, 0.05, [0, 2.52, 0], [0, 0, 0], this.labSteelMat);
        // Amber antenna beacon tip
        add(group, 0.12, 0.14, 0.12, [0, 2.82, 0], [0, 0, 0], this.sonicPulseMat);
      });
      anemometerPivot = new THREE.Group();
      anemometerPivot.position.set(0, 2.68, 0);
      group.add(anemometerPivot);
      this.buildOrCloneCachedProp(`prop_${type}_cups`, anemometerPivot, isGhost, false, () => {
        add(anemometerPivot!, 0.54, 0.04, 0.04, [0, 0, 0], [0, 0, 0], this.labSteelMat);
        add(anemometerPivot!, 0.04, 0.04, 0.54, [0, 0, 0], [0, 0, 0], this.labSteelMat);
        for (const [cx, cz] of [[-0.27, 0], [0.27, 0], [0, -0.27], [0, 0.27]] as [number, number][]) {
          add(anemometerPivot!, 0.09, 0.09, 0.09, [cx, 0, cz], [0, 0, 0], this.copperMat);
        }
      });
    } else if (type === 'iron_fire_brazier') {
      // Wrought-iron fort fire brazier (toggleable via [E], uses max-3 pooled PointLight cap, castShadow=false)
      this.buildOrCloneCachedProp(`prop_${type}_body`, group, isGhost, false, () => {
        add(group, 0.68, 0.18, 0.68, [0, 0.09, 0], [0, 0, 0], this.fortBrickMat);
        for (const [lx, lz] of [[-0.24, -0.24], [0.24, -0.24], [-0.24, 0.24], [0.24, 0.24]] as [number, number][]) {
          add(group, 0.08, 0.72, 0.08, [lx, 0.48, lz], [0, 0, 0], this.ironMat);
        }
        // Bowl & wrought-iron grate ribs
        add(group, 0.64, 0.24, 0.64, [0, 0.88, 0], [0, 0, 0], this.ironMat);
        add(group, 0.74, 0.08, 0.74, [0, 1.02, 0], [0, 0, 0], this.basaltTrimMat);
      });
      lightBulbMesh = this.addBox(group, 0.52, 0.12, 0.52, [0, 1.03, 0], [0, 0, 0], isGhost ? this.ghostValidMat : this.emberMat, false);
      if (!isGhost) {
        flameMesh = this.addBox(group, 0.30, 0.38, 0.30, [0, 1.24, 0], [0, 0.4, 0], this.flameMat, false);
      }
    } else if (type === 'stone_gabion_banner') {
      // Stone gabion bollard + timber pole + gently swaying expedition pennant (castShadow=false)
      this.buildOrCloneCachedProp(`prop_${type}_body`, group, isGhost, false, () => {
        add(group, 0.66, 0.56, 0.66, [0, 0.28, 0], [0, 0, 0], this.fortBrickMat);
        add(group, 0.70, 0.06, 0.70, [0, 0.14, 0], [0, 0, 0], this.ironMat);
        add(group, 0.70, 0.06, 0.70, [0, 0.44, 0], [0, 0, 0], this.ironMat);
        add(group, 0.10, 2.30, 0.10, [0, 1.66, 0], [0, 0, 0], this.darkTimberMat);
        add(group, 0.16, 0.16, 0.16, [0, 2.86, 0], [0, 0, 0], this.copperMat);
      });
      bannerPivot = new THREE.Group();
      bannerPivot.position.set(0.05, 2.48, 0);
      group.add(bannerPivot);
      this.buildOrCloneCachedProp(`prop_${type}_flag`, bannerPivot, isGhost, false, () => {
        add(bannerPivot!, 0.76, 0.44, 0.04, [0.38, 0, 0], [0, 0, 0], this.blanketMat);
        add(bannerPivot!, 0.42, 0.16, 0.05, [0.28, 0, 0], [0, 0, 0], this.bookOchreMat);
        add(bannerPivot!, 0.24, 0.24, 0.04, [0.84, 0, 0], [0, 0, 0], this.blanketMat);
      });
    } else if (type === 'castle_flagstone_floor') {
      // Dressed limestone & slate flagstone room tile (deep masonry skirt prevents floating on slopes)
      this.buildOrCloneCachedProp(`prop_${type}_body`, group, isGhost, true, () => {
        // Deep ashlar plinth foundation skirt
        add(group, 1.98, 0.90, 1.98, [0, -0.58, 0], [0, 0, 0], this.fortBrickMat);
        // Dressed limestone walkable top slab
        add(group, 2.02, 0.16, 2.02, [0, -0.08, 0], [0, 0, 0], this.castleLimestoneMat);
        // Dark slate perimeter border inlay
        add(group, 2.04, 0.04, 0.14, [0, 0.005, 0.95], [0, 0, 0], this.castleSlateMat);
        add(group, 2.04, 0.04, 0.14, [0, 0.005, -0.95], [0, 0, 0], this.castleSlateMat);
        add(group, 0.14, 0.04, 1.78, [0.95, 0.005, 0], [0, 0, 0], this.castleSlateMat);
        add(group, 0.14, 0.04, 1.78, [-0.95, 0.005, 0], [0, 0, 0], this.castleSlateMat);
        // Subtle inner stone paving ribs
        add(group, 0.56, 0.03, 0.56, [0, 0.004, 0], [0, Math.PI * 0.25, 0], this.castleSlateMat);
      });
    } else if (type === 'castle_stone_archway') {
      // Grand Romanesque-Gothic stone archway (walk-through center span, carved voussoirs & keystone)
      this.buildOrCloneCachedProp(`prop_${type}_body`, group, isGhost, true, () => {
        // Left & right moulded plinth bases and jamb piers
        for (const sx of [-0.84, 0.84]) {
          add(group, 0.44, 0.24, 0.48, [sx, 0.12, 0], [0, 0, 0], this.castleSlateMat);
          add(group, 0.34, 1.66, 0.38, [sx, 1.07, 0], [0, 0, 0], this.castleLimestoneMat);
          add(group, 0.42, 0.12, 0.46, [sx, 1.94, 0], [0, 0, 0], this.castleSlateMat);
        }
        // Stepped gothic arch curve voussoirs & spandrel masonry framing open center
        add(group, 0.34, 0.30, 0.38, [-0.66, 2.12, 0], [0, 0, -0.32], this.castleLimestoneMat);
        add(group, 0.34, 0.30, 0.38, [0.66, 2.12, 0], [0, 0, 0.32], this.castleLimestoneMat);
        add(group, 0.38, 0.24, 0.38, [-0.36, 2.32, 0], [0, 0, -0.18], this.castleLimestoneMat);
        add(group, 0.38, 0.24, 0.38, [0.36, 2.32, 0], [0, 0, 0.18], this.castleLimestoneMat);
        // Spandrel corner infill & cornice lintel flush at WALL_HEIGHT (2.5m)
        add(group, 0.52, 0.44, 0.34, [-0.74, 2.28, 0], [0, 0, 0], this.castleLimestoneMat);
        add(group, 0.52, 0.44, 0.34, [0.74, 2.28, 0], [0, 0, 0], this.castleLimestoneMat);
        add(group, 2.04, 0.14, 0.46, [0, 2.47, 0], [0, 0, 0], this.castleSlateMat);
        // Projecting carved stone keystone at arch apex
        add(group, 0.26, 0.32, 0.46, [0, 2.36, 0], [0, 0, 0], this.castleSlateMat);
      });
    } else if (type === 'castle_fluted_pillar') {
      // Carved classical-gothic fluted limestone column (2.50m structural height + moulded capital)
      this.buildOrCloneCachedProp(`prop_${type}_body`, group, isGhost, true, () => {
        // Stepped base plinth
        add(group, 0.66, 0.16, 0.66, [0, 0.08, 0], [0, 0, 0], this.castleSlateMat);
        add(group, 0.54, 0.14, 0.54, [0, 0.23, 0], [0, 0, 0], this.castleLimestoneMat);
        // Core shaft + 8 carved vertical flute ribs for rich silhouette
        add(group, 0.38, 1.88, 0.38, [0, 1.24, 0], [0, 0, 0], this.castleLimestoneMat);
        add(group, 0.44, 1.84, 0.14, [0, 1.24, 0], [0, 0, 0], this.castleLimestoneMat);
        add(group, 0.14, 1.84, 0.44, [0, 1.24, 0], [0, 0, 0], this.castleLimestoneMat);
        // Recessed flute shadow channels
        add(group, 0.46, 1.78, 0.05, [0, 1.24, 0], [0, Math.PI * 0.25, 0], this.castleSlateMat);
        add(group, 0.05, 1.78, 0.46, [0, 1.24, 0], [0, Math.PI * 0.25, 0], this.castleSlateMat);
        // Mid-column astragal collar ring
        add(group, 0.48, 0.08, 0.48, [0, 1.24, 0], [0, 0, 0], this.castleSlateMat);
        // Corbelled Gothic capital & abacus top flush at WALL_HEIGHT (2.5m)
        add(group, 0.54, 0.16, 0.54, [0, 2.26, 0], [0, 0, 0], this.castleLimestoneMat);
        add(group, 0.68, 0.16, 0.68, [0, 2.42, 0], [0, 0, 0], this.castleSlateMat);
      });
    } else if (type === 'castle_vaulted_wall') {
      // Dressed ashlar castle room wall with carved oak dado wainscoting & vertical pilasters
      this.buildOrCloneCachedProp(`prop_${type}_body`, group, isGhost, true, () => {
        // Main dressed limestone wall core
        add(group, 2.02, 2.50, 0.32, [0, 1.25, 0], [0, 0, 0], this.castleLimestoneMat);
        // Dark-oak dado wainscoting along lower interior & exterior faces
        add(group, 1.76, 0.86, 0.36, [0, 0.46, 0], [0, 0, 0], this.castleOakMat);
        // Stone baseboard & dado chair rail moulding
        add(group, 2.04, 0.14, 0.40, [0, 0.07, 0], [0, 0, 0], this.castleSlateMat);
        add(group, 2.04, 0.08, 0.40, [0, 0.92, 0], [0, 0, 0], this.castleSlateMat);
        // Flanking engaged vertical pilasters & recessed Gothic wall blind-arch rib
        add(group, 0.24, 2.42, 0.42, [-0.89, 1.25, 0], [0, 0, 0], this.castleSlateMat);
        add(group, 0.24, 2.42, 0.42, [0.89, 1.25, 0], [0, 0, 0], this.castleSlateMat);
        add(group, 0.12, 1.48, 0.38, [0, 1.68, 0], [0, 0, 0], this.castleSlateMat);
        // Top corbel cornice band flush at WALL_HEIGHT (2.5m)
        add(group, 2.06, 0.14, 0.44, [0, 2.45, 0], [0, 0, 0], this.castleSlateMat);
      });
    } else if (type === 'castle_opal_lancet_window') {
      // Pointed stone lancet & rose tracery wall inlaid with stained amber/cobalt/emerald opal panes
      this.buildOrCloneCachedProp(`prop_${type}_stone`, group, isGhost, true, () => {
        // Lower ashlar sill & base
        add(group, 2.04, 0.14, 0.40, [0, 0.07, 0], [0, 0, 0], this.castleSlateMat);
        add(group, 2.02, 0.72, 0.34, [0, 0.48, 0], [0, 0, 0], this.castleLimestoneMat);
        add(group, 2.04, 0.09, 0.42, [0, 0.86, 0], [0, 0, 0], this.castleSlateMat);
        // Side jamb piers & upper cornice spandrels
        add(group, 0.44, 1.62, 0.36, [-0.79, 1.69, 0], [0, 0, 0], this.castleLimestoneMat);
        add(group, 0.44, 1.62, 0.36, [0.79, 1.69, 0], [0, 0, 0], this.castleLimestoneMat);
        add(group, 2.06, 0.18, 0.44, [0, 2.43, 0], [0, 0, 0], this.castleSlateMat);
        // Gothic stone mullions & rose tracery crossbars
        add(group, 0.10, 1.48, 0.24, [0, 1.64, 0], [0, 0, 0], this.castleSlateMat);
        add(group, 1.18, 0.08, 0.24, [0, 1.72, 0], [0, 0, 0], this.castleSlateMat);
        add(group, 0.54, 0.10, 0.26, [-0.32, 2.18, 0], [0, 0, 0.36], this.castleSlateMat);
        add(group, 0.54, 0.10, 0.26, [0.32, 2.18, 0], [0, 0, -0.36], this.castleSlateMat);
      });
      // Stained translucent opal glass panes (3 jewel tones, zero #ffffff, castShadow=false)
      this.addBox(group, 0.50, 0.80, 0.05, [-0.30, 1.30, 0], [0, 0, 0], isGhost ? this.ghostValidMat : this.opalGlassCobaltMat, false);
      this.addBox(group, 0.50, 0.80, 0.05, [0.30, 1.30, 0], [0, 0, 0], isGhost ? this.ghostValidMat : this.opalGlassEmeraldMat, false);
      this.addBox(group, 0.84, 0.48, 0.05, [0, 2.00, 0], [0, 0, 0], isGhost ? this.ghostValidMat : this.opalGlassAmberMat, false);
    } else if (type === 'castle_timber_vault_ceiling') {
      // High beamed vaulted castle room ceiling & walkable upper flagstone deck
      this.buildOrCloneCachedProp(`prop_${type}_body`, group, isGhost, true, () => {
        // Walkable dressed-limestone upper deck slab (top at p.y + 0.24 matching flat_deck_roof)
        add(group, 2.08, 0.16, 2.08, [0, 0.16, 0], [0, 0, 0], this.castleLimestoneMat);
        add(group, 2.10, 0.06, 2.10, [0, 0.06, 0], [0, 0, 0], this.castleSlateMat);
        // Heavy dark-oak vaulted cross beams underneath
        add(group, 2.04, 0.18, 0.18, [0, -0.06, 0], [0, 0, 0], this.castleOakMat);
        add(group, 0.18, 0.18, 2.04, [0, -0.06, 0], [0, 0, 0], this.castleOakMat);
        add(group, 2.04, 0.14, 0.14, [0, -0.04, 0.86], [0, 0, 0], this.castleOakMat);
        add(group, 2.04, 0.14, 0.14, [0, -0.04, -0.86], [0, 0, 0], this.castleOakMat);
        // Carved diagonal stone groin ribs + central iron chandelier boss
        add(group, 2.52, 0.10, 0.10, [0, -0.04, 0], [0, Math.PI * 0.25, 0], this.castleSlateMat);
        add(group, 2.52, 0.10, 0.10, [0, -0.04, 0], [0, -Math.PI * 0.25, 0], this.castleSlateMat);
        add(group, 0.28, 0.14, 0.28, [0, -0.14, 0], [0, 0, 0], this.ironMat);
      });
    } else if (type === 'castle_stone_staircase') {
      // Stepped dressed-stone castle staircase ascending 2.50m from +Z (+1.10) to -Z (-1.10) with balustrades
      this.buildOrCloneCachedProp(`prop_${type}_body`, group, isGhost, true, () => {
        const steps = 10;
        for (let i = 0; i < steps; i++) {
          const t = (i + 0.5) / steps;
          const stepH = (i + 1) * (WALL_HEIGHT / steps);
          const sz = 1.0 - t * 2.0; // +0.90 at step 0 -> -0.90 at step 9
          add(group, 1.88, stepH, 0.23, [0, stepH * 0.5, sz], [0, 0, 0], i % 2 === 0 ? this.castleLimestoneMat : this.fortBrickMat);
          // Dark slate tread nosing lip
          add(group, 1.90, 0.04, 0.24, [0, stepH - 0.01, sz], [0, 0, 0], this.castleSlateMat);
        }
        // Left & right sloped stone balustrades + dark-oak & iron handrail posts
        for (const sx of [-0.94, 0.94]) {
          add(group, 0.14, 0.42, 2.38, [sx, 1.38, 0], [0.89, 0, 0], this.castleLimestoneMat);
          add(group, 0.18, 0.08, 2.42, [sx, 1.62, 0], [0.89, 0, 0], this.castleSlateMat);
          // Bottom & top carved newel posts
          add(group, 0.22, 0.96, 0.22, [sx, 0.48, 1.04], [0, 0, 0], this.castleSlateMat);
          add(group, 0.22, 0.96, 0.22, [sx, WALL_HEIGHT + 0.42, -1.04], [0, 0, 0], this.castleSlateMat);
        }
      });
    } else if (type === 'carved_oak_church_pew') {
      // Long dark-oak chapel pew with arched gothic ends, sculpted backrest & crimson seat runner (castShadow=false)
      this.buildOrCloneCachedProp(`prop_${type}_body`, group, isGhost, false, () => {
        // Main seat plank + warm crimson-ochre woven runner
        add(group, 1.82, 0.08, 0.46, [0, 0.46, 0.02], [0, 0, 0], this.castleOakMat);
        add(group, 1.68, 0.04, 0.36, [0, 0.51, 0.02], [0, 0, 0], this.castleCrimsonMat);
        // Sculpted gothic backrest with recessed linenfold panel strips
        add(group, 1.82, 0.54, 0.07, [0, 0.78, -0.19], [-0.08, 0, 0], this.castleOakMat);
        add(group, 1.86, 0.08, 0.10, [0, 1.06, -0.21], [0, 0, 0], this.darkTimberMat);
        for (const px of [-0.56, 0, 0.56]) {
          add(group, 0.40, 0.36, 0.09, [px, 0.78, -0.19], [-0.08, 0, 0], this.darkTimberMat);
        }
        // Gothic arched side ends & bottom kneeler rail
        for (const sx of [-0.90, 0.90]) {
          add(group, 0.09, 0.98, 0.52, [sx, 0.49, 0], [0, 0, 0], this.castleOakMat);
          add(group, 0.11, 0.16, 0.34, [sx, 1.04, -0.06], [0, 0, 0], this.darkTimberMat);
          add(group, 0.10, 0.14, 0.18, [sx, 1.15, -0.10], [0, 0, 0], this.castleOakMat);
        }
        add(group, 1.74, 0.08, 0.14, [0, 0.16, 0.24], [0, 0, 0], this.darkTimberMat);
      });
    } else if (type === 'castle_stone_lectern') {
      // Ornate stepped stone lectern/altar stand with open leather chronicle, candle & opal crest (castShadow=false)
      this.buildOrCloneCachedProp(`prop_${type}_body`, group, isGhost, false, () => {
        // Stepped limestone base plinth & fluted pedestal shaft
        add(group, 0.78, 0.14, 0.64, [0, 0.07, 0], [0, 0, 0], this.castleSlateMat);
        add(group, 0.62, 0.12, 0.50, [0, 0.20, 0], [0, 0, 0], this.castleLimestoneMat);
        add(group, 0.34, 0.72, 0.32, [0, 0.62, 0], [0, 0, 0], this.castleLimestoneMat);
        add(group, 0.48, 0.12, 0.44, [0, 1.02, 0], [0, 0, 0], this.castleSlateMat);
        // Faceted glowing opal emblem inset on front pedestal face
        add(group, 0.14, 0.18, 0.06, [0, 0.68, 0.17], [0, 0, Math.PI * 0.25], this.opalMat);
        // Sloped dark-oak reading desk & crimson altar cloth drape
        add(group, 0.74, 0.07, 0.52, [0, 1.14, 0.02], [0.26, 0, 0], this.castleOakMat);
        add(group, 0.26, 0.44, 0.04, [0, 0.90, -0.22], [0, 0, 0], this.castleCrimsonMat);
        // Open leather chronicle with warm parchment pages (never #ffffff!)
        add(group, 0.48, 0.04, 0.34, [-0.04, 1.19, 0.02], [0.26, 0, 0], this.bookRedMat);
        add(group, 0.20, 0.03, 0.29, [-0.15, 1.22, 0.02], [0.26, 0, 0.06], this.castleParchmentMat);
        add(group, 0.20, 0.03, 0.29, [0.07, 1.22, 0.02], [0.26, 0, -0.06], this.castleParchmentMat);
        // Beeswax candle & amber flame on side bracket
        add(group, 0.09, 0.05, 0.09, [0.28, 1.14, -0.10], [0, 0, 0], this.copperMat);
        add(group, 0.06, 0.18, 0.06, [0.28, 1.25, -0.10], [0, 0, 0], this.castleBeeswaxMat);
        add(group, 0.04, 0.08, 0.04, [0.28, 1.38, -0.10], [0, 0, 0], this.bulbWarmOnMat);
      });
    } else if (type === 'iron_candle_chandelier') {
      // Suspended wrought-iron wheel chandelier (anchor y=0 at ceiling; wheel hangs at y=-0.68; castShadow=false)
      this.buildOrCloneCachedProp(`prop_${type}_body`, group, isGhost, false, () => {
        // Ceiling hook plate & forged iron suspension rod/chain
        add(group, 0.24, 0.08, 0.24, [0, -0.04, 0], [0, 0, 0], this.ironMat);
        add(group, 0.06, 0.66, 0.06, [0, -0.37, 0], [0, 0, 0], this.ironMat);
        // Diagonal suspension chains to wheel rim
        add(group, 0.04, 0.72, 0.04, [0.28, -0.38, 0], [0, 0, 0.68], this.ironMat);
        add(group, 0.04, 0.72, 0.04, [-0.28, -0.38, 0], [0, 0, -0.68], this.ironMat);
        add(group, 0.04, 0.72, 0.04, [0, -0.38, 0.28], [-0.68, 0, 0], this.ironMat);
        add(group, 0.04, 0.72, 0.04, [0, -0.38, -0.28], [0.68, 0, 0], this.ironMat);
        // Octagonal-style wrought-iron chandelier ring & cross spokes
        add(group, 1.18, 0.08, 0.08, [0, -0.68, 0.55], [0, 0, 0], this.ironMat);
        add(group, 1.18, 0.08, 0.08, [0, -0.68, -0.55], [0, 0, 0], this.ironMat);
        add(group, 0.08, 0.08, 1.18, [0.55, -0.68, 0], [0, 0, 0], this.ironMat);
        add(group, 0.08, 0.08, 1.18, [-0.55, -0.68, 0], [0, 0, 0], this.ironMat);
        add(group, 1.10, 0.06, 0.06, [0, -0.68, 0], [0, 0, 0], this.ironMat);
        add(group, 0.06, 0.06, 1.10, [0, -0.68, 0], [0, 0, 0], this.ironMat);
        // 8 brass drip pans & beeswax candles around the wheel
        const candlePts: [number, number][] = [
          [-0.55, -0.55], [0, -0.55], [0.55, -0.55],
          [-0.55, 0], [0.55, 0],
          [-0.55, 0.55], [0, 0.55], [0.55, 0.55],
        ];
        for (const [cx, cz] of candlePts) {
          add(group, 0.12, 0.03, 0.12, [cx, -0.63, cz], [0, 0, 0], this.copperMat);
          add(group, 0.065, 0.18, 0.065, [cx, -0.53, cz], [0, 0, 0], this.castleBeeswaxMat);
        }
      });
      // Merged glowing candle flame ring + warm halo (toggled cleanly by [E], castShadow=false)
      const flamePts: [number, number][] = [
        [-0.55, -0.55], [0, -0.55], [0.55, -0.55],
        [-0.55, 0], [0.55, 0],
        [-0.55, 0.55], [0, 0.55], [0.55, 0.55],
      ];
      const flameHolder = new THREE.Group();
      flameHolder.position.set(0, -0.41, 0);
      group.add(flameHolder);
      this.buildOrCloneCachedProp(`prop_${type}_flames`, flameHolder, isGhost, false, () => {
        for (const [cx, cz] of flamePts) {
          add(flameHolder, 0.045, 0.09, 0.045, [cx, 0, cz], [0, 0.35, 0], this.flameMat);
        }
      });
      if (!isGhost) {
        const firstFlame = flameHolder.children.find((c) => (c as THREE.Mesh).isMesh) as THREE.Mesh | undefined;
        if (firstFlame) {
          firstFlame.material = this.flameMat;
          flameMesh = firstFlame;
        }
        lightHaloMesh = this.addBox(group, 1.32, 0.32, 1.32, [0, -0.44, 0], [0, 0, 0], this.lightHaloWarmMat, false);
      }
    } else if (type === 'iron_candle_sconce') {
      // Wall-mounted Gothic wrought-iron twin-candle sconce (castShadow=false)
      this.buildOrCloneCachedProp(`prop_${type}_body`, group, isGhost, false, () => {
        // Forged gothic backplate & curved bracket arms
        add(group, 0.18, 0.44, 0.06, [0, 0, 0.03], [0, 0, 0], this.ironMat);
        add(group, 0.06, 0.06, 0.24, [0, -0.06, 0.14], [0, 0, 0], this.ironMat);
        add(group, 0.32, 0.05, 0.05, [0, -0.04, 0.24], [0, 0, 0], this.ironMat);
        // Twin brass drip cups & beeswax candles
        for (const cx of [-0.14, 0.14]) {
          add(group, 0.10, 0.03, 0.10, [cx, 0.0, 0.24], [0, 0, 0], this.copperMat);
          add(group, 0.055, 0.17, 0.055, [cx, 0.095, 0.24], [0, 0, 0], this.castleBeeswaxMat);
        }
      });
      const sFlameHolder = new THREE.Group();
      sFlameHolder.position.set(0, 0.21, 0.24);
      group.add(sFlameHolder);
      this.buildOrCloneCachedProp(`prop_${type}_flames`, sFlameHolder, isGhost, false, () => {
        add(sFlameHolder, 0.04, 0.08, 0.04, [-0.14, 0, 0], [0, 0.3, 0], this.flameMat);
        add(sFlameHolder, 0.04, 0.08, 0.04, [0.14, 0, 0], [0, 0.3, 0], this.flameMat);
      });
      if (!isGhost) {
        const firstFlame = sFlameHolder.children.find((c) => (c as THREE.Mesh).isMesh) as THREE.Mesh | undefined;
        if (firstFlame) {
          firstFlame.material = this.flameMat;
          flameMesh = firstFlame;
        }
        lightHaloMesh = this.addBox(group, 0.44, 0.22, 0.24, [0, 0.20, 0.24], [0, 0, 0], this.lightHaloWarmMat, false);
      }
    } else if (type === 'grand_banquet_table') {
      // Long dark-oak castle hall dining table with crimson runner, goblets & brass candlesticks (castShadow=false)
      this.buildOrCloneCachedProp(`prop_${type}_body`, group, isGhost, false, () => {
        // Thick carved dark-oak tabletop & beveled edge trim
        add(group, 2.20, 0.09, 0.96, [0, 0.80, 0], [0, 0, 0], this.castleOakMat);
        add(group, 2.12, 0.07, 0.86, [0, 0.72, 0], [0, 0, 0], this.darkTimberMat);
        // Gothic trestle legs & lower stretcher beam
        for (const sx of [-0.82, 0.82]) {
          add(group, 0.14, 0.72, 0.72, [sx, 0.38, 0], [0, 0, 0], this.castleOakMat);
          add(group, 0.22, 0.10, 0.84, [sx, 0.05, 0], [0, 0, 0], this.darkTimberMat);
        }
        add(group, 1.72, 0.10, 0.12, [0, 0.24, 0], [0, 0, 0], this.darkTimberMat);
        // Warm crimson-ochre cloth runner draping down both ends
        add(group, 2.24, 0.02, 0.34, [0, 0.855, 0], [0, 0, 0], this.castleCrimsonMat);
        add(group, 0.03, 0.28, 0.34, [-1.11, 0.71, 0], [0, 0, 0], this.castleCrimsonMat);
        add(group, 0.03, 0.28, 0.34, [1.11, 0.71, 0], [0, 0, 0], this.castleCrimsonMat);
        // Brass candlesticks & pewter goblets/plates
        for (const cx of [-0.52, 0.52]) {
          add(group, 0.10, 0.04, 0.10, [cx, 0.88, 0], [0, 0, 0], this.copperMat);
          add(group, 0.04, 0.14, 0.04, [cx, 0.96, 0], [0, 0, 0], this.copperMat);
          add(group, 0.05, 0.14, 0.05, [cx, 1.09, 0], [0, 0, 0], this.castleBeeswaxMat);
          add(group, 0.035, 0.06, 0.035, [cx, 1.19, 0], [0, 0, 0], this.bulbWarmOnMat);
        }
        for (const [px, pz] of [[-0.68, 0.28], [0, 0.28], [0.68, 0.28], [-0.68, -0.28], [0, -0.28], [0.68, -0.28]] as [number, number][]) {
          add(group, 0.20, 0.025, 0.20, [px, 0.86, pz], [0, 0, 0], this.castleSlateMat);
          add(group, 0.06, 0.11, 0.06, [px + 0.14, 0.90, pz * 0.75], [0, 0, 0], this.copperMat);
        }
      });
    } else if (type === 'woven_hall_tapestry') {
      // Tall ceremonial heraldic wall tapestry snapping flush onto castle/fort/cabin walls (castShadow=false)
      this.buildOrCloneCachedProp(`prop_${type}_body`, group, isGhost, false, () => {
        // Dark-oak hanging dowel rod + brass finials + iron wall brackets
        add(group, 1.32, 0.06, 0.06, [0, 0.58, 0.05], [0, 0, 0], this.castleOakMat);
        add(group, 0.09, 0.09, 0.09, [-0.69, 0.58, 0.05], [0, 0, 0], this.copperMat);
        add(group, 0.09, 0.09, 0.09, [0.69, 0.58, 0.05], [0, 0, 0], this.copperMat);
        add(group, 0.05, 0.10, 0.08, [-0.48, 0.58, 0.03], [0, 0, 0], this.ironMat);
        add(group, 0.05, 0.10, 0.08, [0.48, 0.58, 0.03], [0, 0, 0], this.ironMat);
        // Main woven heraldic banner body & gold lower fringe bar
        add(group, 1.14, 1.66, 0.035, [0, -0.26, 0.04], [0, 0, 0], this.castleTapestryMat);
        add(group, 1.16, 0.07, 0.045, [0, -1.11, 0.04], [0, 0, 0], this.bookOchreMat);
      });
    } else if (type === 'woven_fish_trap') {
      // Passive shallow-river woven reed funnel trap (merged & cached, castShadow = false)
      this.buildOrCloneCachedProp(`prop_${type}`, group, isGhost, false, () => {
        add(group, 0.96, 0.48, 0.52, [0, 0.24, 0], [0, 0, 0], this.wovenFiberMat);
        add(group, 0.34, 0.36, 0.42, [0.56, 0.22, 0], [0, 0, 0], this.wovenFiberMat);
        // Dark-twig hoop ribs & wide tapered funnel mouth
        for (const rx of [-0.40, -0.06, 0.28, 0.56]) {
          add(group, 0.07, 0.54, 0.58, [rx, 0.25, 0], [0, 0, 0], this.darkTwigMat);
        }
        add(group, 0.18, 0.52, 0.56, [-0.52, 0.25, 0], [0, 0, 0], this.darkTwigMat);
        // Wooden mooring stake & float marker
        add(group, 0.10, 1.15, 0.10, [-0.36, 0.55, 0.36], [0, 0, 0], this.logMat);
        add(group, 0.20, 0.12, 0.20, [-0.36, 0.96, 0.36], [0, 0, 0], this.pontoonDrumMat);
      });
    } else if (type === 'iron_reef_trap') {
      // Passive deep-reef iron-wire fish & clam cage with surface buoy (merged & cached, castShadow = false)
      const waterY = isGhost ? worldY + 1.4 : AquaticBoundaryAI.getEffectiveWaterLevelAt(worldX, worldZ);
      const buoyLocalY = THREE.MathUtils.clamp(waterY - worldY + 0.08, 0.85, 8.2);
      this.buildOrCloneCachedProp(`prop_${type}_cage`, group, isGhost, false, () => {
        // Weighted stone ballast base & dark iron-wire frame struts
        add(group, 1.18, 0.12, 0.86, [0, 0.06, 0], [0, 0, 0], this.stoneTrimMat);
        for (const [cx, cz] of [[-0.54, -0.38], [0.54, -0.38], [-0.54, 0.38], [0.54, 0.38]] as [number, number][]) {
          add(group, 0.08, 0.68, 0.08, [cx, 0.40, cz], [0, 0, 0], this.rebarSteelMat);
        }
        for (const cy of [0.16, 0.72]) {
          add(group, 1.16, 0.07, 0.07, [0, cy, 0.38], [0, 0, 0], this.ironMat);
          add(group, 1.16, 0.07, 0.07, [0, cy, -0.38], [0, 0, 0], this.ironMat);
          add(group, 0.07, 0.07, 0.82, [0.54, cy, 0], [0, 0, 0], this.ironMat);
          add(group, 0.07, 0.07, 0.82, [-0.54, cy, 0], [0, 0, 0], this.ironMat);
        }
        // Semi-open wire grate bars + copper bait funnel
        for (const gx of [-0.32, -0.10, 0.12, 0.34]) {
          add(group, 0.04, 0.56, 0.76, [gx, 0.44, 0], [0, 0, 0], this.rebarSteelMat);
        }
        add(group, 0.22, 0.36, 0.36, [-0.56, 0.38, 0], [0, 0, 0], this.copperMat);
      });
      // Tether line + bright orange surface buoy floating at waterY
      add(group, 0.04, buoyLocalY, 0.04, [0, 0.68 + buoyLocalY * 0.5, 0], [0, 0, 0], this.rebarSteelMat);
      add(group, 0.32, 0.24, 0.32, [0, buoyLocalY, 0], [0, 0, 0], this.pontoonDrumMat);
    } else if (type === 'rebar_foundation_slab') {
      // 2x2m Sandstone Slate & Brushed-Steel Rebar Slab with auto-extending hillside footings
      add(group, 2.0, 0.30, 2.0, [0, -0.15, 0], [0, 0, 0], this.sandstoneMat);
      add(group, 2.06, 0.14, 0.14, [0, -0.12, 0.96], [0, 0, 0], this.rebarSteelMat);
      add(group, 2.06, 0.14, 0.14, [0, -0.12, -0.96], [0, 0, 0], this.rebarSteelMat);
      add(group, 0.14, 0.14, 1.88, [0.96, -0.12, 0], [0, 0, 0], this.rebarSteelMat);
      add(group, 0.14, 0.14, 1.88, [-0.96, -0.12, 0], [0, 0, 0], this.rebarSteelMat);
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      let lowestGround = worldY - 0.6;
      for (const [lx, lz] of [[-0.86, -0.86], [0.86, -0.86], [-0.86, 0.86], [0.86, 0.86]] as [number, number][]) {
        const wx = worldX + lx * cosY + lz * sinY;
        const wz = worldZ - lx * sinY + lz * cosY;
        const gy = isGhost ? worldY - 1.4 : RealTerrainDEM.getTerrainHeight(wx, wz);
        if (gy < lowestGround) lowestGround = gy;
        const pierDrop = THREE.MathUtils.clamp(worldY - gy + 0.50, 0.60, 12.0);
        add(group, 0.28, pierDrop, 0.28, [lx, -0.28 - pierDrop * 0.5 + 0.05, lz], [0, 0, 0], this.rebarSteelMat);
      }
      const skirtH = THREE.MathUtils.clamp(worldY - lowestGround + 0.50, 0.60, 12.0);
      add(group, 1.84, skirtH, 1.84, [0, -0.28 - skirtH * 0.5 + 0.05, 0], [0, 0, 0], this.sandstoneMat);
    } else if (type === 'rebar_sandstone_wall') {
      // 2m x 2.5m Sandstone & Steel-Rebar Cross-Trussed Wall
      this.buildOrCloneCachedProp(`prop_${type}`, group, isGhost, true, () => {
        add(group, 2.02, 0.26, 0.36, [0, 0.13, 0], [0, 0, 0], this.rebarSteelMat);
        add(group, 2.00, 2.12, 0.28, [0, 1.32, 0], [0, 0, 0], this.sandstoneMat);
        add(group, 2.04, 0.18, 0.36, [0, WALL_HEIGHT - 0.09, 0], [0, 0, 0], this.rebarSteelMat);
        // Vertical corner steel I-beams + exterior diagonal X-rebar braces
        add(group, 0.18, WALL_HEIGHT, 0.34, [-0.93, WALL_HEIGHT * 0.5, 0], [0, 0, 0], this.rebarSteelMat);
        add(group, 0.18, WALL_HEIGHT, 0.34, [0.93, WALL_HEIGHT * 0.5, 0], [0, 0, 0], this.rebarSteelMat);
        add(group, 0.08, 2.65, 0.32, [0, WALL_HEIGHT * 0.5, 0], [0, 0, 0.64], this.rebarSteelMat);
        add(group, 0.08, 2.65, 0.32, [0, WALL_HEIGHT * 0.5, 0], [0, 0, -0.64], this.rebarSteelMat);
      });
    } else if (type === 'rebar_sandstone_roof') {
      // Reflective heat-shielded sandstone roof slab + underside rebar trusses (top sits at Y = 0.24)
      this.buildOrCloneCachedProp(`prop_${type}`, group, isGhost, true, () => {
        add(group, 2.24, 0.16, 2.24, [0, 0.16, 0], [0, 0, 0], this.sandstoneRoofMat);
        add(group, 2.18, 0.10, 0.14, [0, 0.04, 0.96], [0, 0, 0], this.rebarSteelMat);
        add(group, 2.18, 0.10, 0.14, [0, 0.04, -0.96], [0, 0, 0], this.rebarSteelMat);
        add(group, 0.14, 0.10, 1.98, [0.96, 0.04, 0], [0, 0, 0], this.rebarSteelMat);
        add(group, 0.14, 0.10, 1.98, [-0.96, 0.04, 0], [0, 0, 0], this.rebarSteelMat);
        add(group, 0.12, 0.10, 1.98, [0, 0.04, 0], [0, 0, 0], this.rebarSteelMat);
      });
    } else if (type === 'rebar_blast_door') {
      // Heavy bolted Sandstone & Rebar Blast Door Frame + animated swinging door leaf
      this.buildOrCloneCachedProp(`prop_${type}_frame`, group, isGhost, true, () => {
        add(group, 0.44, WALL_HEIGHT, 0.32, [-0.78, WALL_HEIGHT * 0.5, 0], [0, 0, 0], this.sandstoneMat);
        add(group, 0.44, WALL_HEIGHT, 0.32, [0.78, WALL_HEIGHT * 0.5, 0], [0, 0, 0], this.sandstoneMat);
        add(group, 2.04, 0.44, 0.34, [0, WALL_HEIGHT - 0.22, 0], [0, 0, 0], this.rebarSteelMat);
        add(group, 0.14, 2.10, 0.36, [-0.55, 1.05, 0], [0, 0, 0], this.rebarSteelMat);
        add(group, 0.14, 2.10, 0.36, [0.55, 1.05, 0], [0, 0, 0], this.rebarSteelMat);
        add(group, 1.24, 0.08, 0.34, [0, 0.04, 0], [0, 0, 0], this.rebarSteelMat);
      });
      doorPivot = new THREE.Group();
      doorPivot.position.set(-0.50, 0.06, 0);
      group.add(doorPivot);
      this.buildOrCloneCachedProp(`prop_${type}_leaf`, doorPivot, isGhost, true, () => {
        add(doorPivot!, 0.98, 1.98, 0.12, [0.50, 0.99, 0], [0, 0, 0], this.rebarSteelMat);
        add(doorPivot!, 0.92, 0.14, 0.16, [0.50, 1.72, 0], [0, 0, 0], this.ironMat);
        add(doorPivot!, 0.92, 0.14, 0.16, [0.50, 0.30, 0], [0, 0, 0], this.ironMat);
        add(doorPivot!, 0.52, 0.24, 0.06, [0.50, 1.42, 0], [0, 0, 0], this.opalGlassAmberMat);
        add(doorPivot!, 0.14, 0.14, 0.22, [0.84, 0.98, 0], [0, 0, 0], this.copperMat);
      });
    } else if (type === 'rebar_reinforced_window') {
      // Sandstone & Rebar wall with Amber-Glass pane & toggleable armored louvre shutter ([E])
      this.buildOrCloneCachedProp(`prop_${type}_body`, group, isGhost, true, () => {
        add(group, 2.02, 0.92, 0.30, [0, 0.46, 0], [0, 0, 0], this.sandstoneMat);
        add(group, 2.02, 0.56, 0.32, [0, WALL_HEIGHT - 0.28, 0], [0, 0, 0], this.rebarSteelMat);
        add(group, 0.42, 1.06, 0.30, [-0.81, 1.44, 0], [0, 0, 0], this.sandstoneMat);
        add(group, 0.42, 1.06, 0.30, [0.81, 1.44, 0], [0, 0, 0], this.sandstoneMat);
        add(group, 1.28, 0.10, 0.36, [0, 0.95, 0], [0, 0, 0], this.rebarSteelMat);
        add(group, 1.18, 0.94, 0.05, [0, 1.44, 0], [0, 0, 0], this.opalGlassAmberMat);
      });
      shutterPivot = new THREE.Group();
      shutterPivot.position.set(0, 1.94, 0.18);
      group.add(shutterPivot);
      this.buildOrCloneCachedProp(`prop_${type}_shutter`, shutterPivot, isGhost, false, () => {
        add(shutterPivot!, 1.18, 0.94, 0.07, [0, -0.47, 0], [0, 0, 0], this.rebarSteelMat);
        add(shutterPivot!, 1.20, 0.10, 0.10, [0, -0.47, 0.02], [0, 0, 0], this.copperMat);
      });
    } else if (type === 'rebar_razor_barricade') {
      // Steel Rebar Razor Perimeter Barricade with serrated titanium blades (merged, castShadow = false)
      this.buildOrCloneCachedProp(`prop_${type}`, group, isGhost, false, () => {
        add(group, 2.40, 0.22, 0.38, [0, 0.11, 0], [0, 0, 0], this.rebarSteelMat);
        add(group, 2.34, 0.14, 0.16, [0, 0.68, 0.05], [0, 0, 0], this.ironMat);
        for (const sx of [-0.96, -0.48, 0, 0.48, 0.96]) {
          add(group, 0.12, 0.78, 0.12, [sx, 0.38, -0.15], [0.22, 0, 0], this.rebarSteelMat);
          add(group, 0.10, 1.32, 0.10, [sx, 0.60, 0.18], [0.58, 0, 0], this.rebarSteelMat);
          add(group, 0.26, 0.28, 0.06, [sx, 1.10, 0.52], [0.58, 0.35, 0], this.labSteelMat);
        }
      });
    } else if (type === 'rebar_snap_clamp_trap') {
      // Heavy Titanium-Spring Rebar Clamp Trap (armed vs sprung, castShadow = false)
      trapArmedGroup = new THREE.Group();
      group.add(trapArmedGroup);
      this.buildOrCloneCachedProp(`prop_${type}_armed`, trapArmedGroup, isGhost, false, () => {
        add(trapArmedGroup!, 0.88, 0.08, 0.88, [0, 0.04, 0], [0, 0, 0], this.rebarSteelMat);
        add(trapArmedGroup!, 0.36, 0.09, 0.36, [0, 0.08, 0], [0, 0, 0], this.amberCrystalMat);
        add(trapArmedGroup!, 0.84, 0.11, 0.14, [0, 0.10, 0.36], [0, 0, 0], this.labSteelMat);
        add(trapArmedGroup!, 0.84, 0.11, 0.14, [0, 0.10, -0.36], [0, 0, 0], this.labSteelMat);
        for (const tx of [-0.28, 0, 0.28]) {
          add(trapArmedGroup!, 0.09, 0.15, 0.07, [tx, 0.17, 0.32], [-0.25, 0, 0], this.copperMat);
          add(trapArmedGroup!, 0.09, 0.15, 0.07, [tx, 0.17, -0.32], [0.25, 0, 0], this.copperMat);
        }
      });
      if (!isGhost) {
        trapSprungGroup = new THREE.Group();
        trapSprungGroup.visible = false;
        group.add(trapSprungGroup);
        this.buildOrCloneCachedProp(`prop_${type}_sprung`, trapSprungGroup, false, false, () => {
          add(trapSprungGroup!, 0.88, 0.08, 0.88, [0, 0.04, 0], [0, 0, 0], this.rebarSteelMat);
          add(trapSprungGroup!, 0.84, 0.40, 0.12, [0, 0.25, 0.09], [-0.24, 0, 0], this.labSteelMat);
          add(trapSprungGroup!, 0.84, 0.40, 0.12, [0, 0.25, -0.09], [0.24, 0, 0], this.labSteelMat);
          for (const tx of [-0.26, 0, 0.26]) {
            add(trapSprungGroup!, 0.09, 0.16, 0.09, [tx, 0.45, 0], [0, 0, 0], this.copperMat);
          }
        });
      }
    } else if (type === 'crystal_thermal_pylon') {
      // Glowing Magma-Sun & Amber-Quartz Rebar Pylon (emissive + pooled arc beam, ZERO PointLights, castShadow = false)
      this.buildOrCloneCachedProp(`prop_${type}_body`, group, isGhost, false, () => {
        add(group, 0.82, 0.22, 0.82, [0, 0.11, 0], [0, 0, 0], this.sandstoneMat);
        for (const [rx, rz] of [[-0.26, -0.26], [0.26, -0.26], [-0.26, 0.26], [0.26, 0.26]] as [number, number][]) {
          add(group, 0.10, 2.20, 0.10, [rx, 1.30, rz], [0, 0, 0], this.rebarSteelMat);
        }
        add(group, 0.64, 0.10, 0.64, [0, 1.56, 0], [0, 0, 0], this.ironMat);
        add(group, 0.68, 0.12, 0.68, [0, 2.40, 0], [0, 0, 0], this.rebarSteelMat);
        add(group, 0.24, 0.46, 0.24, [0, 1.15, 0], [0, 0.4, 0], this.amberCrystalMat);
      });
      sonicGlowMesh = this.addBox(
        group,
        0.34,
        0.58,
        0.34,
        [0, 1.98, 0],
        [0, Math.PI * 0.25, 0],
        isGhost ? this.ghostValidMat : this.magmaCrystalMat,
        false
      );
      if (!isGhost) {
        pylonArcMesh = this.addBox(group, 0.10, 0.10, 1.0, [0, 1.98, 0], [0, 0, 0], this.thermalArcMat, false);
        pylonArcMesh.visible = false;
      }
    } else if (type === 'dna_sequencer_bench') {
      // Field DNA Sequencer Workbench (castShadow = false, Blockbench lab steel frame + amber DNA vials + cyan monitor)
      this.buildOrCloneCachedProp(`prop_${type}_body`, group, isGhost, false, () => {
        for (const [lx, lz] of [[-0.56, -0.30], [0.56, -0.30], [-0.56, 0.30], [0.56, 0.30]] as [number, number][]) {
          add(group, 0.10, 0.78, 0.10, [lx, 0.39, lz], [0, 0, 0], this.labSteelMat);
        }
        add(group, 1.32, 0.09, 0.78, [0, 0.82, 0], [0, 0, 0], this.labTrimMat);
        add(group, 1.16, 0.06, 0.62, [0, 0.24, 0], [0, 0, 0], this.darkTimberMat);
        // Centrifuge & cryo-amber vial rack
        add(group, 0.34, 0.30, 0.30, [-0.36, 1.01, -0.08], [0, 0, 0], this.ironMat);
        add(group, 0.08, 0.20, 0.08, [-0.08, 0.96, 0.12], [0, 0, 0], this.amberCrystalMat);
        add(group, 0.08, 0.20, 0.08, [0.04, 0.96, 0.12], [0, 0, 0], this.opalMat);
        // Sequencer console & cyan readout visor
        add(group, 0.44, 0.38, 0.12, [0.34, 1.05, -0.14], [-0.14, 0, 0], this.labSteelMat);
        add(group, 0.36, 0.26, 0.04, [0.34, 1.06, -0.07], [-0.14, 0, 0], this.solarLedDayMat);
      });
    } else if (type === 'field_bunk') {
      // ONE merged wood+pelt Expedition Field Bunk mesh (castShadow = false on bedding, zero plain white)
      this.buildOrCloneCachedProp(`prop_${type}_body`, group, isGhost, false, () => {
        // 4 stout timber corner legs & frame rails
        for (const [lx, lz] of [[-0.46, -0.94], [0.46, -0.94], [-0.46, 0.94], [0.46, 0.94]] as [number, number][]) {
          add(group, 0.10, 0.48, 0.10, [lx, 0.24, lz], [0, 0, 0], this.darkTimberMat);
        }
        add(group, 1.06, 0.10, 2.02, [0, 0.36, 0], [0, 0, 0], this.plankMat);
        // Headboard & footboard slats
        add(group, 1.04, 0.44, 0.09, [0, 0.62, -0.94], [0, 0, 0], this.darkTimberMat);
        add(group, 1.04, 0.22, 0.08, [0, 0.48, 0.94], [0, 0, 0], this.darkTimberMat);
        // Hide/pelt mattress pad + warm folded blanket + rolled travel pillow
        add(group, 0.94, 0.14, 1.80, [0, 0.48, 0], [0, 0, 0], this.hideCushionMat);
        add(group, 0.96, 0.09, 1.18, [0, 0.56, 0.26], [0, 0, 0], this.blanketMat);
        add(group, 0.68, 0.13, 0.32, [0, 0.59, -0.66], [0.06, 0, 0], this.canvasMat);
      });
    } else if (type === 'apothecary_mortar') {
      // ONE merged Stone+Quartz+Herb Apothecary Mortar mesh (castShadow = false on small parts)
      this.buildOrCloneCachedProp(`prop_${type}_body`, group, isGhost, false, () => {
        // Timber apothecary workbench stand
        for (const [lx, lz] of [[-0.48, -0.30], [0.48, -0.30], [-0.48, 0.30], [0.48, 0.30]] as [number, number][]) {
          add(group, 0.09, 0.78, 0.09, [lx, 0.39, lz], [0, 0, 0], this.darkTimberMat);
        }
        add(group, 1.12, 0.08, 0.72, [0, 0.80, 0], [0, 0, 0], this.plankMat);
        add(group, 0.96, 0.05, 0.56, [0, 0.24, 0], [0, 0, 0], this.darkTimberMat);
        // Carved basalt mortar bowl (4 rim segments + base)
        add(group, 0.34, 0.08, 0.34, [-0.14, 0.88, 0.02], [0, 0, 0], this.basaltMat);
        add(group, 0.34, 0.16, 0.06, [-0.14, 0.98, -0.12], [0, 0, 0], this.basaltTrimMat);
        add(group, 0.34, 0.16, 0.06, [-0.14, 0.98, 0.16], [0, 0, 0], this.basaltTrimMat);
        add(group, 0.06, 0.16, 0.24, [-0.28, 0.98, 0.02], [0, 0, 0], this.basaltTrimMat);
        add(group, 0.06, 0.16, 0.24, [0.00, 0.98, 0.02], [0, 0, 0], this.basaltTrimMat);
        // Crushed emerald herb mash + angled quartz pestle
        add(group, 0.20, 0.06, 0.20, [-0.14, 0.94, 0.02], [0, 0, 0], this.foliageMat);
        add(group, 0.07, 0.32, 0.07, [-0.08, 1.06, 0.02], [0.22, 0.2, -0.42], this.quartzMat);
        // Amber resin jar + bundled herbs on right side of bench
        add(group, 0.14, 0.20, 0.14, [0.28, 0.94, -0.10], [0, 0, 0], this.amberCrystalMat);
        add(group, 0.11, 0.17, 0.11, [0.42, 0.92, 0.10], [0, 0, 0], this.opalGlassEmeraldMat);
        add(group, 0.24, 0.07, 0.14, [0.24, 0.88, 0.16], [0, 0.25, 0], this.foliageMat);
      });
    } else if (type === 'bio_dome_greenhouse') {
      // ONE merged Geodesic Bio-Dome Greenhouse enclosure (castShadow = false on glass panes, walkthrough front entry)
      this.buildOrCloneCachedProp(`prop_${type}_body`, group, isGhost, false, () => {
        // Perimeter stone curb footing (front gap for player walkthrough)
        add(group, 4.4, 0.22, 0.22, [0, 0.11, -2.1], [0, 0, 0], this.basaltMat);
        add(group, 0.22, 0.22, 4.2, [-2.1, 0.11, 0], [0, 0, 0], this.basaltMat);
        add(group, 0.22, 0.22, 4.2, [2.1, 0.11, 0], [0, 0, 0], this.basaltMat);
        add(group, 1.35, 0.22, 0.22, [-1.52, 0.11, 2.1], [0, 0, 0], this.basaltMat);
        add(group, 1.35, 0.22, 0.22, [1.52, 0.11, 2.1], [0, 0, 0], this.basaltMat);
        // Corner & ridge lab-steel ribs
        for (const [rx, rz] of [[-2.06, -2.06], [2.06, -2.06], [-2.06, 2.06], [2.06, 2.06], [-0.88, 2.06], [0.88, 2.06]] as [number, number][]) {
          add(group, 0.14, 2.55, 0.14, [rx, 1.38, rz], [0, 0, 0], this.labSteelMat);
        }
        // Horizontal eaves & apex ridge ring
        add(group, 4.28, 0.12, 0.12, [0, 2.62, -2.06], [0, 0, 0], this.labTrimMat);
        add(group, 4.28, 0.12, 0.12, [0, 2.62, 2.06], [0, 0, 0], this.labTrimMat);
        add(group, 0.12, 0.12, 4.28, [-2.06, 2.62, 0], [0, 0, 0], this.labTrimMat);
        add(group, 0.12, 0.12, 4.28, [2.06, 2.62, 0], [0, 0, 0], this.labTrimMat);
        add(group, 2.2, 0.14, 2.2, [0, 3.42, 0], [0, Math.PI * 0.25, 0], this.labSteelMat);
        // Sloped roof rafters
        add(group, 0.12, 1.75, 0.12, [-1.35, 3.04, 0], [0, 0, -0.78], this.labTrimMat);
        add(group, 0.12, 1.75, 0.12, [1.35, 3.04, 0], [0, 0, 0.78], this.labTrimMat);
        add(group, 0.12, 1.75, 0.12, [0, 3.04, -1.35], [0.78, 0, 0], this.labTrimMat);
        add(group, 0.12, 1.75, 0.12, [0, 3.04, 1.35], [-0.78, 0, 0], this.labTrimMat);
        // Emerald-tinted greenhouse glass skylight & side panes
        add(group, 4.0, 2.25, 0.06, [0, 1.40, -2.06], [0, 0, 0], this.opalGlassEmeraldMat);
        add(group, 0.06, 2.25, 4.0, [-2.06, 1.40, 0], [0, 0, 0], this.opalGlassEmeraldMat);
        add(group, 0.06, 2.25, 4.0, [2.06, 1.40, 0], [0, 0, 0], this.opalGlassEmeraldMat);
        add(group, 1.15, 2.25, 0.06, [-1.48, 1.40, 2.06], [0, 0, 0], this.opalGlassEmeraldMat);
        add(group, 1.15, 2.25, 0.06, [1.48, 1.40, 2.06], [0, 0, 0], this.opalGlassEmeraldMat);
        add(group, 3.6, 0.08, 3.6, [0, 3.22, 0], [0, 0, 0], this.opalGlassEmeraldMat);
      });
    } else if (type === 'redwood_swamp_stilt_deck') {
      // 2m x 2m deep-redwood peat-bog deck with heavy corner pilings & mud-footings (100% BoxGeometry)
      add(group, 2.0, FOUNDATION_DECK_THICKNESS, 2.0, [0, -FOUNDATION_DECK_THICKNESS * 0.5, 0], [0, 0, 0], this.redwoodTimberMat);
      add(group, 2.06, 0.22, 0.14, [0, -0.18, 0.95], [0, 0, 0], this.darkTimberMat);
      add(group, 2.06, 0.22, 0.14, [0, -0.18, -0.95], [0, 0, 0], this.darkTimberMat);
      add(group, 0.14, 0.22, 1.84, [0.95, -0.18, 0], [0, 0, 0], this.darkTimberMat);
      add(group, 0.14, 0.22, 1.84, [-0.95, -0.18, 0], [0, 0, 0], this.darkTimberMat);
      add(group, 1.84, 0.16, 0.14, [0, -0.22, 0], [0, 0, 0], this.darkTimberMat);
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      for (const [lx, lz] of [[-0.84, -0.84], [0.84, -0.84], [-0.84, 0.84], [0.84, 0.84]] as [number, number][]) {
        add(group, 0.20, 0.08, 0.20, [lx, 0.01, lz], [0, 0, 0], this.copperMat);
        const wx = worldX + lx * cosY + lz * sinY;
        const wz = worldZ - lx * sinY + lz * cosY;
        const groundY = isGhost ? worldY - 1.6 : RealTerrainDEM.getTerrainHeight(wx, wz);
        const drop = THREE.MathUtils.clamp(worldY - groundY + 0.65, 0.85, 12.0);
        add(group, 0.26, drop, 0.26, [lx, -FOUNDATION_DECK_THICKNESS - drop * 0.5 + 0.06, lz], [0, 0, 0], this.redwoodTimberMat);
        add(group, 0.36, 0.28, 0.36, [lx, -FOUNDATION_DECK_THICKNESS - drop + 0.32, lz], [0, 0, 0], this.stoneTrimMat);
      }
      // Diagonal swamp-sway cross-brace struts
      add(group, 1.72, 0.12, 0.10, [0, -0.68, 0.84], [0, 0, 0.38], this.redwoodTimberMat);
      add(group, 1.72, 0.12, 0.10, [0, -0.68, -0.84], [0, 0, -0.38], this.redwoodTimberMat);
    } else if (type === 'cedar_shingle_pitched_roof') {
      // Stepped aromatic cedar-bark shingle slope rising +1.25m from +Z eave to -Z ridge with thatch crest (100% BoxGeometry)
      this.buildOrCloneCachedProp(`prop_${type}`, group, isGhost, true, () => {
        const steps = 6;
        const spanZ = 2.38;
        const stepD = spanZ / steps + 0.08;
        for (let i = 0; i < steps; i++) {
          const f = i / (steps - 1);
          const z = THREE.MathUtils.lerp(1.06, -0.98, f);
          const y = THREE.MathUtils.lerp(0.06, 1.24, f);
          add(group, 2.28, 0.18, stepD, [0, y, z], [-0.46, 0, 0], i % 2 === 0 ? this.cedarShingleMat : this.shingleMat);
        }
        // Exposed polar larch rafters & ridge thatch bundle
        for (const rx of [-0.90, 0, 0.90]) {
          add(group, 0.14, 0.18, 2.52, [rx, 0.56, 0.04], [-0.48, 0, 0], this.polarLarchMat);
        }
        add(group, 2.32, 0.18, 0.22, [0, 1.30, -0.96], [0, 0, 0], this.wovenFiberMat);
        add(group, 2.30, 0.16, 0.16, [0, 0.04, 1.08], [0, 0, 0], this.redwoodTimberMat);
      });
    } else if (type === 'polar_larch_cabin_wall') {
      // Thick high-latitude polar larch log wall with resin-fiber chinking & corner redwood posts (100% BoxGeometry)
      this.buildOrCloneCachedProp(`prop_${type}`, group, isGhost, true, () => {
        const courses = 7;
        const logH = WALL_HEIGHT / courses;
        for (let i = 0; i < courses; i++) {
          const ly = (i + 0.5) * logH;
          add(group, 2.04, logH - 0.045, 0.28, [0, ly, 0], [0, 0, 0], this.polarLarchMat);
          if (i < courses - 1) {
            add(group, 1.98, 0.045, 0.23, [0, (i + 1) * logH, 0], [0, 0, 0], this.wovenFiberMat);
          }
        }
        add(group, 0.24, WALL_HEIGHT + 0.04, 0.32, [-0.94, WALL_HEIGHT * 0.5, 0], [0, 0, 0], this.redwoodTimberMat);
        add(group, 0.24, WALL_HEIGHT + 0.04, 0.32, [0.94, WALL_HEIGHT * 0.5, 0], [0, 0, 0], this.redwoodTimberMat);
        add(group, 2.08, 0.14, 0.32, [0, WALL_HEIGHT - 0.07, 0], [0, 0, 0], this.darkTimberMat);
        add(group, 2.08, 0.12, 0.32, [0, 0.06, 0], [0, 0, 0], this.darkTimberMat);
        // Interior insulating fur-batten strip
        add(group, 1.66, 0.78, 0.06, [0, 1.15, -0.15], [0, 0, 0], this.hideCushionMat);
      });
    } else if (type === 'ginkgo_oil_lantern') {
      // Standalone golden Ginkgo-Oil beacon lantern post (pooled PointLight, castShadow = false, 100% BoxGeometry)
      this.buildOrCloneCachedProp(`prop_${type}_body`, group, isGhost, false, () => {
        add(group, 0.44, 0.12, 0.44, [0, 0.06, 0], [0, 0, 0], this.stoneTrimMat);
        add(group, 0.16, 1.32, 0.16, [0, 0.72, 0], [0, 0, 0], this.polarLarchMat);
        add(group, 0.36, 0.08, 0.36, [0, 1.38, 0], [0, 0, 0], this.copperMat);
        add(group, 0.26, 0.10, 0.26, [0, 1.44, 0], [0, 0, 0], this.amberCrystalMat);
        // 4 copper lantern cage corner bars & pitched pagoda cap
        for (const [cx, cz] of [[-0.13, -0.13], [0.13, -0.13], [-0.13, 0.13], [0.13, 0.13]] as [number, number][]) {
          add(group, 0.035, 0.30, 0.035, [cx, 1.59, cz], [0, 0, 0], this.copperMat);
        }
        add(group, 0.38, 0.06, 0.38, [0, 1.75, 0], [0, 0, 0], this.copperMat);
        add(group, 0.22, 0.07, 0.22, [0, 1.81, 0], [0, 0, 0], this.ironMat);
      });
      lightBulbMesh = this.addBox(group, 0.18, 0.22, 0.18, [0, 1.58, 0], [0, 0, 0], isGhost ? this.ghostValidMat : this.bulbWarmOnMat, false);
      if (!isGhost) {
        lightHaloMesh = this.addBox(group, 0.34, 0.30, 0.34, [0, 1.58, 0], [0, 0.4, 0], this.lightHaloWarmMat, false);
      }
    } else if (type === 'conifer_curing_rack') {
      // A-frame larch drying rack with hanging cedar shingle bundles & copper ginkgo-oil press trough (castShadow=false)
      this.buildOrCloneCachedProp(`prop_${type}`, group, isGhost, false, () => {
        // Base skids & A-frame larch legs
        add(group, 1.48, 0.10, 0.92, [0, 0.05, 0], [0, 0, 0], this.darkTimberMat);
        for (const sx of [-0.62, 0.62]) {
          add(group, 0.10, 1.44, 0.10, [sx, 0.72, 0.20], [-0.24, 0, 0], this.polarLarchMat);
          add(group, 0.10, 1.44, 0.10, [sx, 0.72, -0.20], [0.24, 0, 0], this.polarLarchMat);
        }
        add(group, 1.48, 0.10, 0.12, [0, 1.38, 0], [0, 0, 0], this.redwoodTimberMat);
        // Hanging cedar bark shakes & Czekanowskia thatch sheaves
        for (const bx of [-0.36, 0.0]) {
          add(group, 0.26, 0.56, 0.14, [bx, 1.05, 0.06], [0.06, 0, 0], this.cedarShingleMat);
        }
        add(group, 0.28, 0.52, 0.18, [0.36, 1.06, 0], [0, 0, 0.08], this.wovenFiberMat);
        // Lower copper ginkgo-seed press trough & golden oil pool
        add(group, 0.96, 0.22, 0.42, [-0.12, 0.52, 0], [0, 0, 0], this.copperMat);
        add(group, 0.84, 0.08, 0.32, [-0.12, 0.62, 0], [0, 0, 0], this.ginkgoGoldMat);
        add(group, 0.24, 0.24, 0.24, [0.44, 0.56, 0.16], [0, 0.3, 0], this.amberCrystalMat);
      });
    } else if (type === 'boreal_sapling_planter') {
      // Cold-frame insulated larch & redwood nursery bed with angled glass sash & peat soil (castShadow=false)
      this.buildOrCloneCachedProp(`prop_${type}_body`, group, isGhost, false, () => {
        add(group, 1.84, 0.22, 1.84, [0, 0.11, 0], [0, 0, 0], this.redwoodTimberMat);
        add(group, 1.80, 0.38, 0.16, [0, 0.38, 0.81], [0, 0, 0], this.polarLarchMat);
        add(group, 1.80, 0.46, 0.16, [0, 0.42, -0.81], [0, 0, 0], this.polarLarchMat);
        add(group, 0.16, 0.42, 1.48, [0.81, 0.40, 0], [0, 0, 0], this.polarLarchMat);
        add(group, 0.16, 0.42, 1.48, [-0.81, 0.40, 0], [0, 0, 0], this.polarLarchMat);
        for (const [cx, cz] of [[-0.86, -0.86], [0.86, -0.86], [-0.86, 0.86], [0.86, 0.86]] as [number, number][]) {
          add(group, 0.22, 0.64, 0.22, [cx, 0.32, cz], [0, 0, 0], this.copperMat);
        }
        // Angled translucent cold-frame glass hood along back ledge
        add(group, 1.66, 0.05, 0.56, [0, 0.72, -0.58], [0.35, 0, 0], this.glassMat);
        add(group, 1.50, 0.34, 1.50, [0, 0.34, 0], [0, 0, 0], this.gardenSoilMat);
      });
      if (!isGhost) {
        wetSoilMesh = this.addBox(group, 1.46, 0.04, 1.46, [0, 0.515, 0], [0, 0, 0], this.wetSoilMat, false);
        wetSoilMesh.visible = false;
        fertilizedSoilMesh = this.addBox(group, 1.48, 0.045, 1.48, [0, 0.522, 0], [0, 0, 0], this.fertilizedSoilMat, false);
        fertilizedSoilMesh.visible = false;
        cropMeshGroup = new THREE.Group();
        cropMeshGroup.position.set(0, 0.53, 0);
        group.add(cropMeshGroup);
      }
    }

    // Apply tier styling override for standard walls/foundations/roofs when using Stone & Basalt or Lab Steel
    if (!isGhost && tier !== 'timber') {
      const tierStyled: BuildPieceId[] = [
        'timber_foundation',
        'log_wall',
        'doorway',
        'window_wall',
        'sloped_roof',
        'flat_deck_roof',
        'stairs_ramp',
        'perimeter_fence',
        'observation_deck',
      ];
      if (tierStyled.includes(type)) {
        group.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const m = obj as THREE.Mesh;
            if (m.material === this.logMat || m.material === this.plankMat) {
              m.material = tm.primary;
            } else if (m.material === this.darkTimberMat) {
              m.material = tm.trim;
            } else if (m.material === this.shingleMat) {
              m.material = tm.roof;
            }
          }
        });
      }
    }

    group.name = `PlacedStructure_${type}`;

    // Merge ALL remaining unbaked static cuboids & animated pivots (covers all 26 core building pieces + doors/lids)
    if (!isGhost) {
      const isNoShadowProp =
        type === 'woven_fiber_basket' ||
        type === 'storage_chest' ||
        type === 'sleeping_cot' ||
        type === 'wall_lantern' ||
        type === 'floor_campfire' ||
        type === 'fossil_trophy_pedestal' ||
        type === 'feeding_trough' ||
        type === 'skiff_mooring_post' ||
        type === 'porch_railing' ||
        type === 'chimney_vent' ||
        type === 'rain_catcher_still' ||
        type === 'field_beacon' ||
        type === 'field_lantern_post' ||
        type === 'paleo_drafting_desk' ||
        type === 'opal_fossil_display_stand' ||
        type === 'timber_camp_bench_table' ||
        type === 'sample_barrel_rock_crate' ||
        isFarmPlotPiece(type) ||
        type === 'timber_compost_bin' ||
        type === 'rainwater_catcher_barrel' ||
        type === 'solar_drip_sprinkler' ||
        type === 'expedition_lounge_chair' ||
        type === 'woven_cabin_rug' ||
        type === 'potted_fern_planter' ||
        type === 'cabin_gear_table' ||
        type === 'solar_tripod_floodlight' ||
        type === 'cabin_lantern_sconce' ||
        type === 'solar_path_bollard' ||
        type === 'mounted_fossil_skull_crest' ||
        type === 'fort_weapon_rack' ||
        type === 'weather_radio_mast' ||
        type === 'iron_fire_brazier' ||
        type === 'stone_gabion_banner' ||
        type === 'carved_oak_church_pew' ||
        type === 'castle_stone_lectern' ||
        type === 'iron_candle_chandelier' ||
        type === 'iron_candle_sconce' ||
        type === 'grand_banquet_table' ||
        type === 'woven_hall_tapestry' ||
        type === 'ore_jaw_trap' ||
        type === 'sonic_repellent_beacon' ||
        type === 'woven_fish_trap' ||
        type === 'iron_reef_trap' ||
        type === 'rebar_razor_barricade' ||
        type === 'rebar_snap_clamp_trap' ||
        type === 'crystal_thermal_pylon' ||
        type === 'dna_sequencer_bench' ||
        type === 'field_bunk' ||
        type === 'apothecary_mortar' ||
        type === 'bio_dome_greenhouse' ||
        type === 'ginkgo_oil_lantern' ||
        type === 'conifer_curing_rack';

      const countUnsharedMeshes = (rootObj: THREE.Object3D, skip?: Set<THREE.Object3D>): number => {
        let count = 0;
        const walk = (n: THREE.Object3D) => {
          if (skip && skip.has(n)) return;
          if ((n as THREE.Mesh).isMesh && !n.userData.__sharedCachedGeo) {
            count++;
          }
          for (let i = 0; i < n.children.length; i++) walk(n.children[i]);
        };
        walk(rootObj);
        return count;
      };

      const bakePivotIfNeeded = (pivot: THREE.Group | undefined, key: string, allowShadow: boolean) => {
        if (!pivot) return;
        if (countUnsharedMeshes(pivot) > 1) {
          bakeStaticGroupToAtlasMesh(key, pivot, {
            forceCastShadow: allowShadow,
            forceReceiveShadow: true,
            namePrefix: key,
          });
        } else if (!allowShadow) {
          pivot.traverse((o) => {
            if ((o as THREE.Mesh).isMesh) o.castShadow = false;
          });
        }
      };

      bakePivotIfNeeded(doorPivot, `piece_${type}_${tier}_doorL`, !isNoShadowProp);
      bakePivotIfNeeded(doorPivotRight, `piece_${type}_${tier}_doorR`, !isNoShadowProp);
      bakePivotIfNeeded(lidPivot, `piece_${type}_${tier}_lid`, false);
      bakePivotIfNeeded(shutterPivot, `piece_${type}_${tier}_shutter`, false);
      bakePivotIfNeeded(bannerPivot, `piece_${type}_${tier}_banner`, false);
      bakePivotIfNeeded(anemometerPivot, `piece_${type}_${tier}_anemo`, false);
      bakePivotIfNeeded(trapArmedGroup, `piece_${type}_trapArmed`, false);
      bakePivotIfNeeded(trapSprungGroup, `piece_${type}_trapSprung`, false);

      const skipStatic = new Set<THREE.Object3D>();
      if (doorPivot) skipStatic.add(doorPivot);
      if (doorPivotRight) skipStatic.add(doorPivotRight);
      if (lidPivot) skipStatic.add(lidPivot);
      if (shutterPivot) skipStatic.add(shutterPivot);
      if (bannerPivot) skipStatic.add(bannerPivot);
      if (anemometerPivot) skipStatic.add(anemometerPivot);
      if (trapArmedGroup) skipStatic.add(trapArmedGroup);
      if (trapSprungGroup) skipStatic.add(trapSprungGroup);
      if (flameMesh) skipStatic.add(flameMesh);
      if (trophyMount) skipStatic.add(trophyMount);
      if (cropMeshGroup) skipStatic.add(cropMeshGroup);
      if (wetSoilMesh) skipStatic.add(wetSoilMesh);
      if (fertilizedSoilMesh) skipStatic.add(fertilizedSoilMesh);
      if (lightBulbMesh) skipStatic.add(lightBulbMesh);
      if (lightHaloMesh) skipStatic.add(lightHaloMesh);
      if (solarLedMesh) skipStatic.add(solarLedMesh);
      if (sonicGlowMesh) skipStatic.add(sonicGlowMesh);
      if (pylonArcMesh) skipStatic.add(pylonArcMesh);
      if (light) skipStatic.add(light);

      // Also skip already-cached shared meshes from buildOrCloneCachedProp
      for (const ch of group.children) {
        if ((ch as THREE.Mesh).isMesh && ch.userData.__sharedCachedGeo) {
          skipStatic.add(ch);
        }
      }

      if (countUnsharedMeshes(group, skipStatic) > 1) {
        bakeStaticGroupToAtlasMesh(`piece_${type}_${tier}_static`, group, {
          skipObjects: skipStatic,
          forceCastShadow: !isNoShadowProp,
          forceReceiveShadow: true,
          namePrefix: `Piece_${type}`,
        });
      } else if (isNoShadowProp) {
        group.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) o.castShadow = false;
        });
      }
    }

    group.position.set(worldX, worldY, worldZ);
    group.rotation.y = yaw;
    return {
      group,
      doorPivot,
      doorPivotRight,
      lidPivot,
      lidAxis,
      lidBaseY,
      light,
      flameMesh,
      trophyMount,
      cropMeshGroup,
      wetSoilMesh,
      fertilizedSoilMesh,
      lightBulbMesh,
      lightHaloMesh,
      solarLedMesh,
      shutterPivot,
      anemometerPivot,
      bannerPivot,
      trapArmedGroup,
      trapSprungGroup,
      sonicGlowMesh,
      pylonArcMesh,
    };
  }

  private refreshGardenPlotVisuals(piece: PlacedBuildPiece): void {
    if (!isFarmPlotPiece(piece.type)) return;
    if (piece.wetSoilMesh) {
      piece.wetSoilMesh.visible = !!piece.watered && !piece.fertilized;
    }
    if (piece.fertilizedSoilMesh) {
      piece.fertilizedSoilMesh.visible = !!piece.fertilized;
    }
    const mount = piece.cropMeshGroup;
    if (!mount) return;
    while (mount.children.length > 0) {
      const ch = mount.children[0];
      ch.traverse((o) => {
        if ((o as THREE.Mesh).isMesh && !o.userData.__sharedCachedGeo) {
          (o as THREE.Mesh).geometry.dispose();
        }
      });
      mount.remove(ch);
    }
    const stage = Math.max(0, Math.min(3, Math.floor(piece.growthStage ?? 0)));
    const crop = piece.cropType;
    if (!crop || stage <= 0) return;

    const cacheKey = `prop_crop_${crop}_s${stage}`;
    this.buildOrCloneCachedProp(cacheKey, mount, false, false, () => {
      const isSingleCenter = crop === 'ginkgo' || crop === 'cycad';
      const spots: [number, number][] = isSingleCenter
        ? [[0, 0]]
        : crop === 'lotus'
          ? [[-0.42, -0.14], [0.02, 0.14], [0.44, -0.10]]
          : [
              [-0.36, -0.34],
              [0.34, -0.32],
              [-0.32, 0.34],
              [0.36, 0.32],
            ];
      for (const [sx, sz] of spots) {
        if (stage === 1) {
          if (crop === 'lotus') {
            this.addBox(mount, 0.24, 0.03, 0.24, [sx, 0.02, sz], [0, 0.3, 0], this.foliageMat, false);
          } else {
            this.addBox(mount, 0.09, 0.16, 0.09, [sx, 0.08, sz], [0, 0.3, 0], this.foliageMat, false);
            this.addBox(mount, 0.15, 0.06, 0.09, [sx + 0.03, 0.16, sz], [0, 0.5, 0.2], crop === 'ginkgo' ? this.ginkgoGoldMat : this.horsetailMat, false);
          }
        } else if (stage === 2) {
          if (crop === 'ginkgo') {
            this.addBox(mount, 0.14, 0.54, 0.14, [0, 0.27, 0], [0, 0, 0], this.logMat, false);
            this.addBox(mount, 0.54, 0.24, 0.54, [0, 0.58, 0], [0, 0.3, 0], this.ginkgoGoldMat, false);
          } else if (crop === 'cycad') {
            this.addBox(mount, 0.26, 0.28, 0.26, [0, 0.14, 0], [0, 0, 0], this.darkTwigMat, false);
            this.addBox(mount, 0.72, 0.08, 0.18, [0, 0.34, 0], [0.18, 0.2, 0], this.foliageMat, false);
            this.addBox(mount, 0.18, 0.08, 0.72, [0, 0.34, 0], [0, 0.2, -0.18], this.foliageMat, false);
          } else if (crop === 'lotus') {
            this.addBox(mount, 0.38, 0.04, 0.38, [sx, 0.02, sz], [0, 0.4, 0], this.foliageMat, false);
            this.addBox(mount, 0.06, 0.18, 0.06, [sx, 0.10, sz], [0, 0, 0], this.horsetailMat, false);
            this.addBox(mount, 0.11, 0.10, 0.11, [sx, 0.20, sz], [0, 0.3, 0], this.lotusPinkMat, false);
          } else {
            const mat = crop === 'horsetail' ? this.horsetailMat : this.foliageMat;
            this.addBox(mount, 0.10, 0.34, 0.10, [sx, 0.17, sz], [0, 0.2, 0], mat, false);
            this.addBox(mount, 0.28, 0.10, 0.14, [sx, 0.28, sz], [0.18, 0.4, 0], this.foliageMat, false);
            this.addBox(mount, 0.14, 0.10, 0.28, [sx, 0.26, sz], [0, -0.3, -0.18], this.foliageMat, false);
          }
        } else {
          // Stage 3: Lush harvestable Cretaceous crops (all castShadow=false)
          if (crop === 'lovellea') {
            this.addBox(mount, 0.34, 0.38, 0.34, [sx, 0.20, sz], [0, 0.35, 0], this.foliageMat, false);
            this.addBox(mount, 0.24, 0.24, 0.24, [sx, 0.42, sz], [0, -0.25, 0], this.foliageMat, false);
            this.addBox(mount, 0.10, 0.10, 0.10, [sx + 0.13, 0.36, sz + 0.08], [0, 0, 0], this.berryRedMat, false);
            this.addBox(mount, 0.09, 0.09, 0.09, [sx - 0.12, 0.44, sz - 0.07], [0, 0, 0], this.berryRedMat, false);
          } else if (crop === 'fern') {
            this.addBox(mount, 0.14, 0.32, 0.14, [sx, 0.16, sz], [0, 0, 0], this.darkTwigMat, false);
            this.addBox(mount, 0.48, 0.09, 0.18, [sx, 0.36, sz], [0.22, 0.2, 0.18], this.foliageMat, false);
            this.addBox(mount, 0.18, 0.09, 0.48, [sx, 0.38, sz], [-0.22, 0.4, -0.15], this.foliageMat, false);
            this.addBox(mount, 0.38, 0.08, 0.38, [sx, 0.46, sz], [0, 0.78, 0], this.horsetailMat, false);
          } else if (crop === 'ginkgo') {
            // Dwarf Ginkgo wintonensis golden-fan sapling + nut clusters
            this.addBox(mount, 0.18, 0.88, 0.18, [0, 0.44, 0], [0, 0, 0], this.logMat, false);
            this.addBox(mount, 0.92, 0.36, 0.92, [0, 0.94, 0], [0, 0.25, 0], this.ginkgoGoldMat, false);
            this.addBox(mount, 0.66, 0.30, 0.66, [0, 1.24, 0], [0, -0.35, 0], this.ginkgoGoldMat, false);
            this.addBox(mount, 0.11, 0.11, 0.11, [0.34, 0.82, 0.26], [0, 0, 0], this.bookOchreMat, false);
            this.addBox(mount, 0.11, 0.11, 0.11, [-0.32, 0.88, -0.24], [0, 0, 0], this.bookOchreMat, false);
          } else if (crop === 'cycad') {
            // Sturdy Cretaceous Taeniopteris / Cycad rosette + golden seed cone
            this.addBox(mount, 0.36, 0.46, 0.36, [0, 0.23, 0], [0, 0.2, 0], this.darkTwigMat, false);
            for (let a = 0; a < 4; a++) {
              const ang = a * (Math.PI * 0.25);
              this.addBox(mount, 1.18, 0.09, 0.20, [0, 0.56, 0], [0.16, ang, 0.14], this.foliageMat, false);
            }
            this.addBox(mount, 0.22, 0.30, 0.22, [0, 0.68, 0], [0, 0.4, 0], this.ginkgoGoldMat, false);
          } else if (crop === 'lotus') {
            // Early Cretaceous Nelumbites water-lilies with pink-gold blossoms
            this.addBox(mount, 0.46, 0.04, 0.46, [sx, 0.02, sz], [0, 0.5, 0], this.foliageMat, false);
            this.addBox(mount, 0.06, 0.26, 0.06, [sx, 0.14, sz], [0, 0, 0], this.horsetailMat, false);
            this.addBox(mount, 0.22, 0.12, 0.22, [sx, 0.28, sz], [0, 0.4, 0], this.lotusPinkMat, false);
            this.addBox(mount, 0.12, 0.12, 0.12, [sx, 0.34, sz], [0, 0.8, 0], this.ginkgoGoldMat, false);
          } else if (crop === 'podocarp') {
            // Australian Podocarp evergreen shrubs with crimson fleshy arils
            this.addBox(mount, 0.12, 0.42, 0.12, [sx, 0.21, sz], [0, 0, 0], this.darkTwigMat, false);
            this.addBox(mount, 0.40, 0.28, 0.40, [sx, 0.44, sz], [0, 0.3, 0], this.foliageMat, false);
            this.addBox(mount, 0.26, 0.24, 0.26, [sx, 0.64, sz], [0, -0.4, 0], this.foliageMat, false);
            this.addBox(mount, 0.10, 0.10, 0.10, [sx + 0.14, 0.46, sz + 0.10], [0, 0, 0], this.podocarpCrimsonMat, false);
            this.addBox(mount, 0.10, 0.10, 0.10, [sx - 0.12, 0.58, sz - 0.08], [0, 0, 0], this.podocarpCrimsonMat, false);
          } else {
            // Jointed Cretaceous Equisetum horsetail stalks
            this.addBox(mount, 0.08, 0.64, 0.08, [sx - 0.06, 0.32, sz], [0, 0, 0], this.horsetailMat, false);
            this.addBox(mount, 0.07, 0.56, 0.07, [sx + 0.08, 0.28, sz + 0.04], [0, 0, 0], this.horsetailMat, false);
            this.addBox(mount, 0.11, 0.05, 0.11, [sx - 0.06, 0.28, sz], [0, 0, 0], this.darkTwigMat, false);
            this.addBox(mount, 0.11, 0.05, 0.11, [sx - 0.06, 0.48, sz], [0, 0, 0], this.darkTwigMat, false);
            this.addBox(mount, 0.10, 0.12, 0.10, [sx - 0.06, 0.66, sz], [0, 0, 0], this.glendoniteMat, false);
          }
        }
      }
    });
  }

  private rebuildGhostMesh(type: BuildPieceId): void {
    while (this.ghostRoot.children.length > 0) {
      const child = this.ghostRoot.children[0];
      child.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) (obj as THREE.Mesh).geometry.dispose();
      });
      this.ghostRoot.remove(child);
    }
    const built = this.buildPieceMesh(type, 0, 0, 0, 0, true, this.materialTier);
    built.group.position.set(0, 0, 0);
    built.group.rotation.set(0, 0, 0);
    this.ghostRoot.add(built.group);
    this.ghostPieceType = type;
    this.ghostTier = this.materialTier;
  }

  private setGhostMaterial(mat: THREE.Material): void {
    this.ghostRoot.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        (obj as THREE.Mesh).material = mat;
      }
    });
  }

  // =========================================================================
  // SMART MAGNETIC SNAPPING ENGINE (2m × 2m Grid + Edge/Top/Face Sockets)
  // =========================================================================
  private getAimTargetPoint(camera: THREE.Camera, playerPos: THREE.Vector3): { point: THREE.Vector3; hitPiece: PlacedBuildPiece | null } {
    camera.getWorldPosition(_rayOrigin);
    camera.getWorldDirection(_rayDir);

    // 1. Check ray intersection against placed pieces first (up to 11.5m)
    let bestPiece: PlacedBuildPiece | null = null;
    let bestPieceT = 11.5;
    let bestHitPt = new THREE.Vector3();

    for (const p of this.pieces.values()) {
      const bounds = this.getPieceBounds(p);
      // Fast sphere broadphase
      const cx = (bounds.minX + bounds.maxX) * 0.5;
      const cy = (bounds.minY + bounds.maxY) * 0.5;
      const cz = (bounds.minZ + bounds.maxZ) * 0.5;
      const toCx = cx - _rayOrigin.x;
      const toCy = cy - _rayOrigin.y;
      const toCz = cz - _rayOrigin.z;
      const proj = toCx * _rayDir.x + toCy * _rayDir.y + toCz * _rayDir.z;
      if (proj < 0.8 || proj > bestPieceT + 2.5) continue;

      const tHit = this.intersectRayAABB(_rayOrigin, _rayDir, bounds);
      if (tHit !== null && tHit >= 1.0 && tHit < bestPieceT) {
        bestPieceT = tHit;
        bestPiece = p;
        bestHitPt.set(
          _rayOrigin.x + _rayDir.x * tHit,
          _rayOrigin.y + _rayDir.y * tHit,
          _rayOrigin.z + _rayDir.z * tHit
        );
      }
    }

    // 2. Raymarch against terrain DEM (or water surface for Fish Traps) up to min(bestPieceT, 11.5m)
    const activeSelType = this.getSelectedPieceDef().id;
    const snapToWaterSurface = isFishTrapPiece(activeSelType);
    const maxTerrainT = Math.min(bestPieceT, 11.5);
    for (let t = 1.6; t <= maxTerrainT; t += 0.35) {
      _rayPos.set(
        _rayOrigin.x + _rayDir.x * t,
        _rayOrigin.y + _rayDir.y * t,
        _rayOrigin.z + _rayDir.z * t
      );
      const gy = RealTerrainDEM.getTerrainHeight(_rayPos.x, _rayPos.z);
      const wy = snapToWaterSurface ? AquaticBoundaryAI.getEffectiveWaterLevelAt(_rayPos.x, _rayPos.z) : -9999;
      const hitSurfY = snapToWaterSurface ? Math.max(gy, wy) : gy;
      if (_rayPos.y <= hitSurfY + 0.08) {
        return {
          point: new THREE.Vector3(_rayPos.x, gy, _rayPos.z),
          hitPiece: null,
        };
      }
    }

    if (bestPiece) {
      return { point: bestHitPt, hitPiece: bestPiece };
    }

    // Fallback: point 5.5m ahead of player along camera horizontal direction on ground
    const flatLen = Math.hypot(_rayDir.x, _rayDir.z) || 1;
    const tx = playerPos.x + (_rayDir.x / flatLen) * 5.2;
    const tz = playerPos.z + (_rayDir.z / flatLen) * 5.2;
    const ty = RealTerrainDEM.getTerrainHeight(tx, tz);
    return { point: new THREE.Vector3(tx, ty, tz), hitPiece: null };
  }

  private getPieceBounds(p: PlacedBuildPiece): {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    minZ: number;
    maxZ: number;
  } {
    const isWallLike =
      p.type === 'log_wall' ||
      p.type === 'doorway' ||
      p.type === 'window_wall' ||
      p.type === 'polar_larch_cabin_wall' ||
      isFortWallLikePiece(p.type) ||
      isCastleWallLikePiece(p.type) ||
      isRebarWallLikePiece(p.type) ||
      p.type === 'castle_stone_archway';
    if (isWallLike) {
      const alongX = p.rotSteps % 2 === 0;
      const thick =
        isFortWallLikePiece(p.type) || isCastleWallLikePiece(p.type) || isRebarWallLikePiece(p.type) || p.type === 'castle_stone_archway'
          ? 0.30
          : 0.22;
      const hx = alongX ? 1.04 : thick;
      const hz = alongX ? thick : 1.04;
      return {
        minX: p.x - hx,
        maxX: p.x + hx,
        minY: p.y,
        maxY: p.y + (isFortWallLikePiece(p.type) ? 2.95 : WALL_HEIGHT + 0.08),
        minZ: p.z - hz,
        maxZ: p.z + hz,
      };
    }
    if (
      p.type === 'timber_foundation' ||
      p.type === 'stone_foundation' ||
      p.type === 'castle_flagstone_floor' ||
      p.type === 'rebar_foundation_slab' ||
      p.type === 'redwood_swamp_stilt_deck'
    ) {
      return {
        minX: p.x - 1.02,
        maxX: p.x + 1.02,
        minY: p.y - 0.55,
        maxY: p.y + 0.04,
        minZ: p.z - 1.02,
        maxZ: p.z + 1.02,
      };
    }
    if (
      p.type === 'flat_deck_roof' ||
      p.type === 'castle_timber_vault_ceiling' ||
      p.type === 'rebar_sandstone_roof'
    ) {
      return {
        minX: p.x - 1.08,
        maxX: p.x + 1.08,
        minY: p.y - 0.16,
        maxY: p.y + 0.28,
        minZ: p.z - 1.08,
        maxZ: p.z + 1.08,
      };
    }
    if (p.type === 'sloped_roof' || p.type === 'cedar_shingle_pitched_roof') {
      return {
        minX: p.x - 1.12,
        maxX: p.x + 1.12,
        minY: p.y - 0.08,
        maxY: p.y + 1.32,
        minZ: p.z - 1.12,
        maxZ: p.z + 1.12,
      };
    }
    if (p.type === 'stairs_ramp') {
      return {
        minX: p.x - 1.02,
        maxX: p.x + 1.02,
        minY: p.y - 1.35,
        maxY: p.y + 0.15,
        minZ: p.z - 1.02,
        maxZ: p.z + 1.02,
      };
    }
    if (p.type === 'castle_stone_staircase') {
      return {
        minX: p.x - 1.10,
        maxX: p.x + 1.10,
        minY: p.y,
        maxY: p.y + WALL_HEIGHT + 0.55,
        minZ: p.z - 1.18,
        maxZ: p.z + 1.18,
      };
    }
    if (p.type === 'castle_fluted_pillar') {
      return {
        minX: p.x - 0.42,
        maxX: p.x + 0.42,
        minY: p.y,
        maxY: p.y + WALL_HEIGHT + 0.04,
        minZ: p.z - 0.42,
        maxZ: p.z + 0.42,
      };
    }
    if (p.type === 'iron_candle_chandelier') {
      return {
        minX: p.x - 0.68,
        maxX: p.x + 0.68,
        minY: p.y - 0.85,
        maxY: p.y + 0.04,
        minZ: p.z - 0.68,
        maxZ: p.z + 0.68,
      };
    }
    if (p.type === 'woven_hall_tapestry') {
      return {
        minX: p.x - 0.68,
        maxX: p.x + 0.68,
        minY: p.y - 1.15,
        maxY: p.y + 0.65,
        minZ: p.z - 0.68,
        maxZ: p.z + 0.68,
      };
    }
    if (
      p.type === 'wall_lantern' ||
      p.type === 'cabin_lantern_sconce' ||
      p.type === 'mounted_fossil_skull_crest' ||
      p.type === 'iron_candle_sconce'
    ) {
      return {
        minX: p.x - 0.46,
        maxX: p.x + 0.46,
        minY: p.y - 0.46,
        maxY: p.y + 0.46,
        minZ: p.z - 0.46,
        maxZ: p.z + 0.46,
      };
    }
    if (p.type === 'perimeter_fence') {
      const alongX = p.rotSteps % 2 === 0;
      const hx = alongX ? 1.52 : 0.25;
      const hz = alongX ? 0.25 : 1.52;
      return {
        minX: p.x - hx,
        maxX: p.x + hx,
        minY: p.y - 0.2,
        maxY: p.y + 2.25,
        minZ: p.z - hz,
        maxZ: p.z + hz,
      };
    }
    if (p.type === 'observation_deck' || p.type === 'fort_watchtower') {
      return {
        minX: p.x - 1.25,
        maxX: p.x + 1.25,
        minY: p.y - 0.3,
        maxY: p.y + 3.7,
        minZ: p.z - 1.25,
        maxZ: p.z + 2.85,
      };
    }
    if (p.type === 'fort_bastion_pillar') {
      return {
        minX: p.x - 0.80,
        maxX: p.x + 0.80,
        minY: p.y,
        maxY: p.y + 2.85,
        minZ: p.z - 0.80,
        maxZ: p.z + 0.80,
      };
    }
    if (p.type === 'floating_pontoon' || p.type === 'pier_piling_ramp') {
      return {
        minX: p.x - 1.04,
        maxX: p.x + 1.04,
        minY: p.y - 0.85,
        maxY: p.y + 0.12,
        minZ: p.z - 1.04,
        maxZ: p.z + 1.04,
      };
    }
    if (p.type === 'double_paddock_gate' || p.type === 'fort_gatehouse') {
      const alongX = p.rotSteps % 2 === 0;
      const hx = alongX ? 2.25 : 0.52;
      const hz = alongX ? 0.52 : 2.25;
      return {
        minX: p.x - hx,
        maxX: p.x + hx,
        minY: p.y,
        maxY: p.y + (p.type === 'fort_gatehouse' ? 3.75 : 3.1),
        minZ: p.z - hz,
        maxZ: p.z + hz,
      };
    }
    if (p.type === 'vehicle_garage_pad') {
      return {
        minX: p.x - 2.05,
        maxX: p.x + 2.05,
        minY: p.y - 0.35,
        maxY: p.y + 1.15,
        minZ: p.z - 2.05,
        maxZ: p.z + 2.05,
      };
    }
    if (p.type === 'porch_railing') {
      const alongX = p.rotSteps % 2 === 0;
      return {
        minX: p.x - (alongX ? 1.02 : 0.2),
        maxX: p.x + (alongX ? 1.02 : 0.2),
        minY: p.y,
        maxY: p.y + 1.05,
        minZ: p.z - (alongX ? 0.2 : 1.02),
        maxZ: p.z + (alongX ? 0.2 : 1.02),
      };
    }
    if (p.type === 'roof_gable_ridge') {
      return {
        minX: p.x - 1.12,
        maxX: p.x + 1.12,
        minY: p.y - 0.05,
        maxY: p.y + 1.05,
        minZ: p.z - 1.12,
        maxZ: p.z + 1.12,
      };
    }
    if (p.type === 'chimney_vent') {
      return {
        minX: p.x - 0.45,
        maxX: p.x + 0.45,
        minY: p.y,
        maxY: p.y + 2.2,
        minZ: p.z - 0.45,
        maxZ: p.z + 0.45,
      };
    }
    if (p.type === 'fossil_specimen_cabinet' || p.type === 'paleo_bookshelf') {
      return {
        minX: p.x - 0.72,
        maxX: p.x + 0.72,
        minY: p.y,
        maxY: p.y + 1.95,
        minZ: p.z - 0.48,
        maxZ: p.z + 0.48,
      };
    }
    if (
      p.type === 'field_lantern_post' ||
      p.type === 'expedition_banner_skull_rack' ||
      p.type === 'sonic_repellent_beacon' ||
      p.type === 'crystal_thermal_pylon' ||
      p.type === 'solar_tripod_floodlight' ||
      p.type === 'weather_radio_mast' ||
      p.type === 'stone_gabion_banner' ||
      p.type === 'dna_sequencer_bench' ||
      p.type === 'ginkgo_oil_lantern'
    ) {
      return {
        minX: p.x - 0.52,
        maxX: p.x + 0.52,
        minY: p.y,
        maxY: p.y + 2.65,
        minZ: p.z - 0.52,
        maxZ: p.z + 0.52,
      };
    }
    if (p.type === 'boreal_sapling_planter') {
      return {
        minX: p.x - 0.94,
        maxX: p.x + 0.94,
        minY: p.y,
        maxY: p.y + 0.92,
        minZ: p.z - 0.94,
        maxZ: p.z + 0.94,
      };
    }
    if (p.type === 'spike_barricade' || p.type === 'rebar_razor_barricade') {
      const alongX = p.rotSteps % 2 === 0;
      return {
        minX: p.x - (alongX ? 1.24 : 0.55),
        maxX: p.x + (alongX ? 1.24 : 0.55),
        minY: p.y,
        maxY: p.y + 1.25,
        minZ: p.z - (alongX ? 0.55 : 1.24),
        maxZ: p.z + (alongX ? 0.55 : 1.24),
      };
    }
    if (isFishTrapPiece(p.type)) {
      return {
        minX: p.x - 0.72,
        maxX: p.x + 0.72,
        minY: p.y,
        maxY: p.y + 1.45,
        minZ: p.z - 0.58,
        maxZ: p.z + 0.58,
      };
    }
    if (p.type === 'ore_jaw_trap' || p.type === 'rebar_snap_clamp_trap') {
      return {
        minX: p.x - 0.48,
        maxX: p.x + 0.48,
        minY: p.y,
        maxY: p.y + 0.45,
        minZ: p.z - 0.48,
        maxZ: p.z + 0.48,
      };
    }
    if (p.type === 'woven_fiber_basket' || p.type === 'solar_path_bollard' || p.type === 'potted_fern_planter') {
      return {
        minX: p.x - 0.44,
        maxX: p.x + 0.44,
        minY: p.y,
        maxY: p.y + 0.85,
        minZ: p.z - 0.44,
        maxZ: p.z + 0.44,
      };
    }
    return {
      minX: p.x - 0.78,
      maxX: p.x + 0.78,
      minY: p.y,
      maxY: p.y + 1.45,
      minZ: p.z - 0.78,
      maxZ: p.z + 0.78,
    };
  }

  private intersectRayAABB(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    b: { minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number }
  ): number | null {
    const invX = Math.abs(dir.x) > 1e-6 ? 1 / dir.x : 1e9;
    const invY = Math.abs(dir.y) > 1e-6 ? 1 / dir.y : 1e9;
    const invZ = Math.abs(dir.z) > 1e-6 ? 1 / dir.z : 1e9;

    const tx1 = (b.minX - origin.x) * invX;
    const tx2 = (b.maxX - origin.x) * invX;
    let tmin = Math.min(tx1, tx2);
    let tmax = Math.max(tx1, tx2);

    const ty1 = (b.minY - origin.y) * invY;
    const ty2 = (b.maxY - origin.y) * invY;
    tmin = Math.max(tmin, Math.min(ty1, ty2));
    tmax = Math.min(tmax, Math.max(ty1, ty2));

    const tz1 = (b.minZ - origin.z) * invZ;
    const tz2 = (b.maxZ - origin.z) * invZ;
    tmin = Math.max(tmin, Math.min(tz1, tz2));
    tmax = Math.min(tmax, Math.max(tz1, tz2));

    if (tmax < 0 || tmin > tmax) return null;
    return tmin >= 0 ? tmin : tmax;
  }

  private getPieceLayer(type: BuildPieceId): 'floor' | 'wall' | 'roof' | 'station' {
    if (
      type === 'timber_foundation' ||
      type === 'stone_foundation' ||
      type === 'castle_flagstone_floor' ||
      type === 'rebar_foundation_slab' ||
      type === 'redwood_swamp_stilt_deck' ||
      type === 'floating_pontoon' ||
      type === 'pier_piling_ramp' ||
      type === 'observation_deck' ||
      type === 'fort_watchtower' ||
      type === 'fort_bastion_pillar' ||
      type === 'castle_fluted_pillar' ||
      type === 'castle_stone_staircase' ||
      type === 'vehicle_garage_pad'
    ) {
      return 'floor';
    }
    if (
      type === 'log_wall' ||
      type === 'doorway' ||
      type === 'window_wall' ||
      type === 'polar_larch_cabin_wall' ||
      type === 'perimeter_fence' ||
      type === 'double_paddock_gate' ||
      type === 'fort_gatehouse' ||
      type === 'fort_crenellated_wall' ||
      type === 'fort_embrasure_wall' ||
      type === 'castle_vaulted_wall' ||
      type === 'castle_opal_lancet_window' ||
      type === 'castle_stone_archway' ||
      isRebarWallLikePiece(type) ||
      type === 'porch_railing'
    ) {
      return 'wall';
    }
    if (
      type === 'sloped_roof' ||
      type === 'cedar_shingle_pitched_roof' ||
      type === 'flat_deck_roof' ||
      type === 'roof_gable_ridge' ||
      type === 'castle_timber_vault_ceiling' ||
      type === 'rebar_sandstone_roof'
    ) {
      return 'roof';
    }
    return 'station';
  }

  private hasDuplicateAt(type: BuildPieceId, x: number, y: number, z: number, rotSteps: number): boolean {
    const myLayer = this.getPieceLayer(type);

    for (const p of this.pieces.values()) {
      const otherLayer = this.getPieceLayer(p.type);
      // Strict layer separation: roofs never conflict with walls/floors/stations underneath!
      if (myLayer !== otherLayer) continue;
      if (myLayer === 'station' && p.type !== type) continue;

      const dXZ = Math.hypot(p.x - x, p.z - z);
      const dY = Math.abs(p.y - y);
      if (myLayer === 'wall') {
        if (dXZ < 0.45 && dY < 0.85 && (p.rotSteps % 2) === (rotSteps % 2)) return true;
      } else if (dXZ < 0.55 && dY < 0.55) {
        return true;
      }
    }
    return false;
  }

  private computeTerrainFoundationY(x: number, z: number): number {
    // Sit cleanly +0.52m above the highest of center & 4 corners so floor deck never clips into hills
    // while stilts/plinths extend automatically down to the lowest corner!
    let maxG = RealTerrainDEM.getTerrainHeight(x, z);
    for (const [ox, oz] of [[-0.95, -0.95], [0.95, -0.95], [-0.95, 0.95], [0.95, 0.95]] as [number, number][]) {
      const gy = RealTerrainDEM.getTerrainHeight(x + ox, z + oz);
      if (gy > maxG) maxG = gy;
    }
    return maxG + 0.52;
  }

  public computePlacementPreview(
    camera: THREE.Camera,
    playerPos: THREE.Vector3,
    inventory: Record<string, number>,
    kitHook?: BuildCraftHook
  ): BuildPlacementPreview {
    const def = this.getSelectedPieceDef();
    const type = def.id;
    const { point, hitPiece } = this.getAimTargetPoint(camera, playerPos);

    let x = Math.round(point.x / GRID_STEP) * GRID_STEP;
    let z = Math.round(point.z / GRID_STEP) * GRID_STEP;
    let y = RealTerrainDEM.getTerrainHeight(x, z);
    let rot = this.rotSteps;
    let snapped = false;
    let snapLabel = '2m Grid';

    const isFoundation =
      type === 'timber_foundation' ||
      type === 'stone_foundation' ||
      type === 'castle_flagstone_floor' ||
      type === 'rebar_foundation_slab' ||
      type === 'redwood_swamp_stilt_deck';
    const isWall =
      type === 'log_wall' ||
      type === 'doorway' ||
      type === 'window_wall' ||
      type === 'polar_larch_cabin_wall' ||
      isFortWallLikePiece(type) ||
      isCastleWallLikePiece(type) ||
      isRebarWallLikePiece(type) ||
      type === 'castle_stone_archway';
    const isRoof =
      type === 'sloped_roof' ||
      type === 'cedar_shingle_pitched_roof' ||
      type === 'flat_deck_roof' ||
      type === 'roof_gable_ridge' ||
      type === 'castle_timber_vault_ceiling' ||
      type === 'rebar_sandstone_roof';
    const isWallMounted =
      type === 'wall_lantern' ||
      type === 'cabin_lantern_sconce' ||
      type === 'mounted_fossil_skull_crest' ||
      type === 'iron_candle_sconce' ||
      type === 'woven_hall_tapestry';
    const isCeilingMounted = type === 'iron_candle_chandelier';
    const isInterior =
      type === 'sleeping_cot' ||
      type === 'storage_chest' ||
      type === 'floor_campfire' ||
      type === 'rain_catcher_still' ||
      type === 'fossil_trophy_pedestal' ||
      type === 'feeding_trough' ||
      type === 'skiff_mooring_post' ||
      type === 'woven_fiber_basket' ||
      type === 'field_supply_crate' ||
      type === 'iron_banded_ore_chest' ||
      type === 'fossil_specimen_cabinet' ||
      type === 'field_lantern_post' ||
      type === 'paleo_drafting_desk' ||
      type === 'opal_fossil_display_stand' ||
      type === 'timber_camp_bench_table' ||
      type === 'expedition_banner_skull_rack' ||
      type === 'sample_barrel_rock_crate' ||
      type === 'timber_garden_plot' ||
      type === 'deep_orchard_planter' ||
      type === 'aquatic_hydro_trough' ||
      type === 'boreal_sapling_planter' ||
      type === 'timber_compost_bin' ||
      type === 'rainwater_catcher_barrel' ||
      type === 'solar_drip_sprinkler' ||
      type === 'expedition_lounge_chair' ||
      type === 'paleo_bookshelf' ||
      type === 'woven_cabin_rug' ||
      type === 'potted_fern_planter' ||
      type === 'cabin_gear_table' ||
      type === 'solar_panel_rig' ||
      type === 'solar_tripod_floodlight' ||
      type === 'solar_path_bollard' ||
      type === 'fort_weapon_rack' ||
      type === 'weather_radio_mast' ||
      type === 'iron_fire_brazier' ||
      type === 'stone_gabion_banner' ||
      type === 'fort_bastion_pillar' ||
      type === 'castle_fluted_pillar' ||
      type === 'castle_stone_staircase' ||
      type === 'carved_oak_church_pew' ||
      type === 'castle_stone_lectern' ||
      type === 'grand_banquet_table' ||
      type === 'spike_barricade' ||
      type === 'ore_jaw_trap' ||
      type === 'sonic_repellent_beacon' ||
      type === 'rebar_razor_barricade' ||
      type === 'rebar_snap_clamp_trap' ||
      type === 'crystal_thermal_pylon' ||
      type === 'dna_sequencer_bench' ||
      type === 'field_bunk' ||
      type === 'apothecary_mortar' ||
      type === 'bio_dome_greenhouse' ||
      type === 'ginkgo_oil_lantern' ||
      type === 'conifer_curing_rack';

    if (isFoundation) {
      // Snap edge-to-edge to nearest Foundation / Flagstone / Rebar Slab / Swamp Stilt Deck within 2.85m at exact matching elevation!
      let bestAnchor: PlacedBuildPiece | null = null;
      let bestDist = 2.85;
      for (const p of this.pieces.values()) {
        if (
          p.type !== 'timber_foundation' &&
          p.type !== 'stone_foundation' &&
          p.type !== 'castle_flagstone_floor' &&
          p.type !== 'rebar_foundation_slab' &&
          p.type !== 'redwood_swamp_stilt_deck'
        ) {
          continue;
        }
        const d = Math.hypot(p.x - point.x, p.z - point.z);
        if (d < bestDist) {
          bestDist = d;
          bestAnchor = p;
        }
      }
      if (bestAnchor) {
        const dx = point.x - bestAnchor.x;
        const dz = point.z - bestAnchor.z;
        if (Math.abs(dx) >= Math.abs(dz)) {
          x = bestAnchor.x + (dx >= 0 ? GRID_STEP : -GRID_STEP);
          z = bestAnchor.z;
        } else {
          x = bestAnchor.x;
          z = bestAnchor.z + (dz >= 0 ? GRID_STEP : -GRID_STEP);
        }
        y = bestAnchor.y;
        snapped = true;
        snapLabel = 'Snapped Edge-to-Edge';
      } else {
        y = this.computeTerrainFoundationY(x, z);
        snapLabel = type === 'redwood_swamp_stilt_deck' ? 'Swamp Pilings + Grid' : 'Terrain Grid + Stilts';
      }

      // Shallow Pier auto-elevation vs Deep Water block (Redwood Swamp Stilt Deck reaches up to 2.15m peat/bog depth)
      const localWaterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(x, z);
      const groundAtCenter = RealTerrainDEM.getTerrainHeight(x, z);
      const waterDepthAtTile = localWaterY - groundAtCenter;
      const maxDepth = type === 'redwood_swamp_stilt_deck' ? 2.15 : 1.85;
      if (waterDepthAtTile > 0.05 && waterDepthAtTile <= maxDepth) {
        y = Math.max(y, localWaterY + (type === 'redwood_swamp_stilt_deck' ? 0.42 : 0.38));
        snapLabel = snapped ? 'Snapped Pier (Auto-Pilings)' : 'Shallow Pier (Auto-Pilings)';
      }
    } else if (isWall) {
      // Priority 1: Stack cleanly on top of an aimed/nearby Wall or Castle Arch (+2.5m Y) for multi-story cabins & keeps!
      let bestWallSnap: { x: number; y: number; z: number; rot: number; dist: number; label: string } | null = null;

      for (const p of this.pieces.values()) {
        if (
          p.type === 'log_wall' ||
          p.type === 'doorway' ||
          p.type === 'window_wall' ||
          p.type === 'polar_larch_cabin_wall' ||
          isFortWallLikePiece(p.type) ||
          isCastleWallLikePiece(p.type) ||
          isRebarWallLikePiece(p.type) ||
          p.type === 'castle_stone_archway'
        ) {
          const dXZ = Math.hypot(p.x - point.x, p.z - point.z);
          if (dXZ < 1.35 && point.y > p.y + 1.35) {
            const d = dXZ + Math.abs(point.y - (p.y + WALL_HEIGHT)) * 0.45;
            if (!bestWallSnap || d < bestWallSnap.dist) {
              bestWallSnap = {
                x: p.x,
                y: p.y + WALL_HEIGHT,
                z: p.z,
                rot: p.rotSteps,
                dist: d,
                label: 'Snapped 2nd-Story Wall',
              };
            }
          }
        }
        // Priority 2: Snap magnetically onto any of the 4 edges of a Foundation, Flagstone Floor, Rebar Slab, Flat Deck, or Vaulted Ceiling!
        if (
          p.type === 'timber_foundation' ||
          p.type === 'stone_foundation' ||
          p.type === 'castle_flagstone_floor' ||
          p.type === 'rebar_foundation_slab' ||
          p.type === 'redwood_swamp_stilt_deck' ||
          p.type === 'flat_deck_roof' ||
          p.type === 'castle_timber_vault_ceiling' ||
          p.type === 'rebar_sandstone_roof'
        ) {
          const deckTopY =
            p.type === 'flat_deck_roof' ||
            p.type === 'castle_timber_vault_ceiling' ||
            p.type === 'rebar_sandstone_roof'
              ? p.y + 0.24
              : p.y;
          const edges: { ex: number; ez: number; erot: number }[] = [
            { ex: p.x, ez: p.z + 1.0, erot: 0 },
            { ex: p.x, ez: p.z - 1.0, erot: 2 },
            { ex: p.x + 1.0, ez: p.z, erot: 1 },
            { ex: p.x - 1.0, ez: p.z, erot: 3 },
          ];
          for (const e of edges) {
            const d = Math.hypot(e.ex - point.x, e.ez - point.z) + Math.abs(point.y - deckTopY) * 0.35;
            if (d < 1.55 && (!bestWallSnap || d < bestWallSnap.dist)) {
              bestWallSnap = {
                x: e.ex,
                y: deckTopY,
                z: e.ez,
                rot: e.erot,
                dist: d,
                label: 'Snapped Floor Edge',
              };
            }
          }
        }
      }

      if (bestWallSnap) {
        x = bestWallSnap.x;
        y = bestWallSnap.y;
        z = bestWallSnap.z;
        rot = bestWallSnap.rot;
        snapped = true;
        snapLabel = bestWallSnap.label;
      } else {
        y = RealTerrainDEM.getTerrainHeight(x, z);
        snapLabel = '2m Grid';
      }
    } else if (isRoof) {
      // Snap onto top of Walls/Arches/Pillars (+2.5m, centered on the 2m × 2m room bay!) OR adjacent Roof/Vault edge-to-edge!
      let bestRoofSnap: { x: number; y: number; z: number; dist: number; label: string } | null = null;
      const cardinalOffsets: [number, number][] = [
        [GRID_STEP, 0],
        [-GRID_STEP, 0],
        [0, GRID_STEP],
        [0, -GRID_STEP],
      ];

      for (const p of this.pieces.values()) {
        if (
          p.type === 'sloped_roof' ||
          p.type === 'cedar_shingle_pitched_roof' ||
          p.type === 'flat_deck_roof' ||
          p.type === 'roof_gable_ridge' ||
          p.type === 'castle_timber_vault_ceiling' ||
          p.type === 'rebar_sandstone_roof'
        ) {
          const dXZ = Math.hypot(p.x - point.x, p.z - point.z);
          if (dXZ < 3.4 && Math.abs(point.y - p.y) < 3.2) {
            for (const [ox, oz] of cardinalOffsets) {
              const nx = p.x + ox;
              const nz = p.z + oz;
              if (this.hasDuplicateAt(type, nx, p.y, nz, rot)) continue;
              const candD = Math.hypot(nx - point.x, nz - point.z);
              if (candD < 3.2 && (!bestRoofSnap || candD < bestRoofSnap.dist)) {
                bestRoofSnap = { x: nx, y: p.y, z: nz, dist: candD, label: 'Snapped Ceiling / Roof Edge' };
              }
            }
          }
        } else if (
          p.type === 'log_wall' ||
          p.type === 'doorway' ||
          p.type === 'window_wall' ||
          p.type === 'polar_larch_cabin_wall' ||
          isFortWallLikePiece(p.type) ||
          isCastleWallLikePiece(p.type) ||
          isRebarWallLikePiece(p.type) ||
          p.type === 'castle_stone_archway'
        ) {
          const topY = p.y + WALL_HEIGHT;
          const alongX = p.rotSteps % 2 === 0;
          const bays: [number, number][] = alongX
            ? [[p.x, p.z - 1.0], [p.x, p.z + 1.0]]
            : [[p.x - 1.0, p.z], [p.x + 1.0, p.z]];
          for (const [bx, bz] of bays) {
            if (this.hasDuplicateAt(type, bx, topY, bz, rot)) continue;
            let hasFloorUnder = false;
            for (const f of this.pieces.values()) {
              if (
                (f.type === 'timber_foundation' ||
                  f.type === 'stone_foundation' ||
                  f.type === 'castle_flagstone_floor' ||
                  f.type === 'rebar_foundation_slab' ||
                  f.type === 'redwood_swamp_stilt_deck' ||
                  f.type === 'flat_deck_roof' ||
                  f.type === 'castle_timber_vault_ceiling' ||
                  f.type === 'rebar_sandstone_roof') &&
                Math.hypot(f.x - bx, f.z - bz) < 0.35
              ) {
                hasFloorUnder = true;
                break;
              }
            }
            const rawD = Math.hypot(bx - point.x, bz - point.z);
            const d = rawD - (hasFloorUnder ? 0.55 : 0);
            if (rawD < 2.8 && (!bestRoofSnap || d < bestRoofSnap.dist)) {
              bestRoofSnap = { x: bx, y: topY, z: bz, dist: d, label: 'Snapped Wall Top' };
            }
          }
        } else if (p.type === 'castle_fluted_pillar') {
          const topY = p.y + WALL_HEIGHT;
          const d = Math.hypot(p.x - point.x, p.z - point.z);
          if (d < 2.2 && !this.hasDuplicateAt(type, p.x, topY, p.z, rot) && (!bestRoofSnap || d < bestRoofSnap.dist)) {
            bestRoofSnap = { x: p.x, y: topY, z: p.z, dist: d, label: 'Snapped Pillar Capital' };
          }
        }
      }

      if (bestRoofSnap) {
        x = bestRoofSnap.x;
        y = bestRoofSnap.y;
        z = bestRoofSnap.z;
        snapped = true;
        snapLabel = bestRoofSnap.label;
      } else {
        y = RealTerrainDEM.getTerrainHeight(x, z) + WALL_HEIGHT;
        snapLabel = '2m Grid';
      }
    } else if (type === 'stairs_ramp') {
      // Snap magnetically to any Foundation / Flagstone / Rebar Slab edge facing cleanly outward!
      let bestStair: { x: number; y: number; z: number; rot: number; dist: number } | null = null;
      for (const p of this.pieces.values()) {
        if (
          p.type !== 'timber_foundation' &&
          p.type !== 'stone_foundation' &&
          p.type !== 'castle_flagstone_floor' &&
          p.type !== 'rebar_foundation_slab'
        ) {
          continue;
        }
        const cands = [
          { sx: p.x, sz: p.z + GRID_STEP, srot: 0 }, // descends toward +Z
          { sx: p.x, sz: p.z - GRID_STEP, srot: 2 }, // descends toward -Z
          { sx: p.x + GRID_STEP, sz: p.z, srot: 1 }, // descends toward +X
          { sx: p.x - GRID_STEP, sz: p.z, srot: 3 }, // descends toward -X
        ];
        for (const c of cands) {
          const d = Math.hypot(c.sx - point.x, c.sz - point.z);
          if (d < 2.3 && (!bestStair || d < bestStair.dist)) {
            bestStair = { x: c.sx, y: p.y, z: c.sz, rot: c.srot, dist: d };
          }
        }
      }
      if (bestStair) {
        x = bestStair.x;
        y = bestStair.y;
        z = bestStair.z;
        rot = bestStair.rot;
        snapped = true;
        snapLabel = 'Snapped Foundation Entry';
      } else {
        y = RealTerrainDEM.getTerrainHeight(x, z) + 1.15;
        snapLabel = 'Terrain Ramp';
      }
    } else if (isCeilingMounted) {
      // Snap Iron Candle Chandelier underneath any Vaulted Ceiling, Roof, or Stone Archway!
      let targetCeil: PlacedBuildPiece | null = null;
      let bestD = 3.2;
      for (const p of this.pieces.values()) {
        if (
          p.type !== 'castle_timber_vault_ceiling' &&
          p.type !== 'flat_deck_roof' &&
          p.type !== 'sloped_roof' &&
          p.type !== 'castle_stone_archway'
        ) {
          continue;
        }
        const d = Math.hypot(p.x - point.x, p.z - point.z);
        if (d < bestD) {
          bestD = d;
          targetCeil = p;
        }
      }
      if (targetCeil) {
        x = targetCeil.x;
        z = targetCeil.z;
        y =
          targetCeil.type === 'castle_stone_archway'
            ? targetCeil.y + 2.36
            : targetCeil.type === 'castle_timber_vault_ceiling'
              ? targetCeil.y - 0.14
              : targetCeil.y;
        snapped = true;
        snapLabel = 'Snapped Under Vault / Ceiling';
      } else {
        x = Math.round(point.x * 2) * 0.5;
        z = Math.round(point.z * 2) * 0.5;
        y = RealTerrainDEM.getTerrainHeight(x, z) + WALL_HEIGHT;
        snapLabel = 'Hanging Chandelier (2.5m)';
      }
    } else if (isWallMounted) {
      // Snap onto aimed/nearest Cabin, Fort, or Castle Wall / Pillar face!
      const isMountableWall = (t: BuildPieceId) =>
        t === 'log_wall' ||
        t === 'doorway' ||
        t === 'window_wall' ||
        isFortWallLikePiece(t) ||
        isCastleWallLikePiece(t) ||
        t === 'fort_bastion_pillar' ||
        t === 'castle_fluted_pillar';
      let targetWall: PlacedBuildPiece | null =
        hitPiece && isMountableWall(hitPiece.type) ? hitPiece : null;
      if (!targetWall) {
        let bestD = 2.6;
        for (const p of this.pieces.values()) {
          if (!isMountableWall(p.type)) continue;
          const d = Math.hypot(p.x - point.x, p.z - point.z);
          if (d < bestD) {
            bestD = d;
            targetWall = p;
          }
        }
      }
      if (targetWall) {
        const alongX = targetWall.rotSteps % 2 === 0;
        const offset =
          isFortWallLikePiece(targetWall.type) || isCastleWallLikePiece(targetWall.type)
            ? 0.22
            : targetWall.type === 'fort_bastion_pillar'
              ? 0.68
              : targetWall.type === 'castle_fluted_pillar'
                ? 0.24
                : 0.14;
        if (alongX) {
          const side = playerPos.z >= targetWall.z ? 1 : -1;
          x = targetWall.x;
          z = targetWall.z + side * offset;
          rot = side > 0 ? 0 : 2;
        } else {
          const side = playerPos.x >= targetWall.x ? 1 : -1;
          x = targetWall.x + side * offset;
          z = targetWall.z;
          rot = side > 0 ? 1 : 3;
        }
        y = targetWall.y + (type === 'woven_hall_tapestry' ? 1.62 : 1.72);
        snapped = true;
        snapLabel = 'Snapped Wall Mount';
      } else if (type === 'wall_lantern') {
        y = RealTerrainDEM.getTerrainHeight(x, z) + 1.45;
        snapLabel = 'Aim at a Wall';
      } else {
        x = Math.round(point.x * 2) * 0.5;
        z = Math.round(point.z * 2) * 0.5;
        y = RealTerrainDEM.getTerrainHeight(x, z) + 1.45;
        snapLabel = 'Aim at Wall (or Free Mount)';
      }
    } else if (isInterior) {
      // Snap cleanly onto aimed/nearest Foundation, Flagstone Floor, Flat Deck, or Vaulted Ceiling tile!
      let floorTile: PlacedBuildPiece | null = null;
      let bestD = 1.65;
      for (const p of this.pieces.values()) {
        if (
          p.type !== 'timber_foundation' &&
          p.type !== 'stone_foundation' &&
          p.type !== 'castle_flagstone_floor' &&
          p.type !== 'rebar_foundation_slab' &&
          p.type !== 'flat_deck_roof' &&
          p.type !== 'castle_timber_vault_ceiling' &&
          p.type !== 'rebar_sandstone_roof'
        ) {
          continue;
        }
        const d = Math.hypot(p.x - point.x, p.z - point.z);
        if (d < bestD) {
          bestD = d;
          floorTile = p;
        }
      }
      if (floorTile) {
        x = floorTile.x;
        z = floorTile.z;
        y =
          floorTile.type === 'flat_deck_roof' ||
          floorTile.type === 'castle_timber_vault_ceiling' ||
          floorTile.type === 'rebar_sandstone_roof'
            ? floorTile.y + 0.24
            : floorTile.y;
        snapped = true;
        snapLabel = 'Snapped Floor Tile';
      } else {
        x = Math.round(point.x * 2) * 0.5;
        z = Math.round(point.z * 2) * 0.5;
        y = RealTerrainDEM.getTerrainHeight(x, z);
        snapLabel = 'Ground Placement';
      }
    } else if (isFishTrapPiece(type)) {
      x = Math.round(point.x * 2) * 0.5;
      z = Math.round(point.z * 2) * 0.5;
      const gy = RealTerrainDEM.getTerrainHeight(x, z);
      y = gy + 0.04;
      snapLabel =
        type === 'woven_fish_trap'
          ? 'Shallow River Trap (0.2m–2.5m Water)'
          : 'Deep Reef Trap (1.0m–8.0m Water)';
    } else if (type === 'perimeter_fence') {
      // Snap cleanly end-to-end (3.0m) OR 90° corner to nearest placed Perimeter Fence!
      let bestFence: { x: number; z: number; rot: number; dist: number; label: string } | null = null;
      for (const p of this.pieces.values()) {
        if (p.type !== 'perimeter_fence') continue;
        const alongX = p.rotSteps % 2 === 0;
        const cands: { cx: number; cz: number; crot: number; label: string }[] = alongX
          ? [
              { cx: p.x + 3.0, cz: p.z, crot: p.rotSteps, label: 'Snapped Fence Run' },
              { cx: p.x - 3.0, cz: p.z, crot: p.rotSteps, label: 'Snapped Fence Run' },
              { cx: p.x + 1.5, cz: p.z + 1.5, crot: 1, label: 'Snapped Fence Corner' },
              { cx: p.x + 1.5, cz: p.z - 1.5, crot: 1, label: 'Snapped Fence Corner' },
              { cx: p.x - 1.5, cz: p.z + 1.5, crot: 3, label: 'Snapped Fence Corner' },
              { cx: p.x - 1.5, cz: p.z - 1.5, crot: 3, label: 'Snapped Fence Corner' },
            ]
          : [
              { cx: p.x, cz: p.z + 3.0, crot: p.rotSteps, label: 'Snapped Fence Run' },
              { cx: p.x, cz: p.z - 3.0, crot: p.rotSteps, label: 'Snapped Fence Run' },
              { cx: p.x + 1.5, cz: p.z + 1.5, crot: 0, label: 'Snapped Fence Corner' },
              { cx: p.x - 1.5, cz: p.z + 1.5, crot: 0, label: 'Snapped Fence Corner' },
              { cx: p.x + 1.5, cz: p.z - 1.5, crot: 2, label: 'Snapped Fence Corner' },
              { cx: p.x - 1.5, cz: p.z - 1.5, crot: 2, label: 'Snapped Fence Corner' },
            ];
        for (const c of cands) {
          const d = Math.hypot(c.cx - point.x, c.cz - point.z);
          if (d < 2.25 && (!bestFence || d < bestFence.dist)) {
            bestFence = { x: c.cx, z: c.cz, rot: c.crot, dist: d, label: c.label };
          }
        }
      }
      if (bestFence) {
        x = bestFence.x;
        z = bestFence.z;
        rot = bestFence.rot;
        y = RealTerrainDEM.getTerrainHeight(x, z);
        snapped = true;
        snapLabel = bestFence.label;
      } else {
        x = Math.round(point.x * 2) * 0.5;
        z = Math.round(point.z * 2) * 0.5;
        y = RealTerrainDEM.getTerrainHeight(x, z);
        snapLabel = 'Enclosure Terrain Grid';
      }
    } else if (type === 'observation_deck' || type === 'fort_watchtower') {
      // Snap onto terrain grid with full corner stilts, or align next to another Observation Deck / Watchtower
      let bestDeckAnchor: PlacedBuildPiece | null = null;
      let bestD = 3.1;
      for (const p of this.pieces.values()) {
        if (p.type !== 'observation_deck' && p.type !== 'fort_watchtower') continue;
        const d = Math.hypot(p.x - point.x, p.z - point.z);
        if (d < bestD) {
          bestD = d;
          bestDeckAnchor = p;
        }
      }
      if (bestDeckAnchor) {
        const dx = point.x - bestDeckAnchor.x;
        const dz = point.z - bestDeckAnchor.z;
        if (Math.abs(dx) >= Math.abs(dz)) {
          x = bestDeckAnchor.x + (dx >= 0 ? GRID_STEP : -GRID_STEP);
          z = bestDeckAnchor.z;
        } else {
          x = bestDeckAnchor.x;
          z = bestDeckAnchor.z + (dz >= 0 ? GRID_STEP : -GRID_STEP);
        }
        y = bestDeckAnchor.y;
        rot = bestDeckAnchor.rotSteps;
        snapped = true;
        snapLabel = type === 'fort_watchtower' ? 'Snapped Fort Watchtower' : 'Snapped Lookout Tower';
      } else {
        y = RealTerrainDEM.getTerrainHeight(x, z);
        snapLabel = type === 'fort_watchtower' ? 'Fort Watchtower (+2.6m)' : 'Elevated Lookout (+2.6m)';
      }
    } else if (type === 'floating_pontoon') {
      // Snap edge-to-edge with adjacent Floating Pontoons, or float at exact waterY + 0.25m!
      let bestP: PlacedBuildPiece | null = null;
      let bestD = 2.95;
      for (const p of this.pieces.values()) {
        if (p.type !== 'floating_pontoon') continue;
        const d = Math.hypot(p.x - point.x, p.z - point.z);
        if (d < bestD) {
          bestD = d;
          bestP = p;
        }
      }
      if (bestP) {
        const dx = point.x - bestP.x;
        const dz = point.z - bestP.z;
        if (Math.abs(dx) >= Math.abs(dz)) {
          x = bestP.x + (dx >= 0 ? GRID_STEP : -GRID_STEP);
          z = bestP.z;
        } else {
          x = bestP.x;
          z = bestP.z + (dz >= 0 ? GRID_STEP : -GRID_STEP);
        }
        y = bestP.y;
        snapped = true;
        snapLabel = 'Snapped Pontoon Dock';
      } else {
        const wy = AquaticBoundaryAI.getEffectiveWaterLevelAt(x, z);
        y = wy + 0.25;
        snapLabel = 'Buoyant Water Surface (+0.25m)';
      }
    } else if (type === 'pier_piling_ramp') {
      let bestAnchor: { x: number; y: number; z: number; rot: number; dist: number } | null = null;
      for (const p of this.pieces.values()) {
        if (p.type !== 'floating_pontoon' && p.type !== 'timber_foundation' && p.type !== 'stone_foundation') continue;
        const cands = [
          { sx: p.x, sz: p.z + GRID_STEP, srot: 0 },
          { sx: p.x, sz: p.z - GRID_STEP, srot: 2 },
          { sx: p.x + GRID_STEP, sz: p.z, srot: 1 },
          { sx: p.x - GRID_STEP, sz: p.z, srot: 3 },
        ];
        for (const c of cands) {
          const d = Math.hypot(c.sx - point.x, c.sz - point.z);
          if (d < 2.4 && (!bestAnchor || d < bestAnchor.dist)) {
            bestAnchor = { x: c.sx, y: p.y, z: c.sz, rot: c.srot, dist: d };
          }
        }
      }
      if (bestAnchor) {
        x = bestAnchor.x;
        y = bestAnchor.y;
        z = bestAnchor.z;
        rot = bestAnchor.rot;
        snapped = true;
        snapLabel = 'Snapped Pier Piling Ramp';
      } else {
        const wy = AquaticBoundaryAI.getEffectiveWaterLevelAt(x, z);
        const gy = RealTerrainDEM.getTerrainHeight(x, z);
        y = Math.max(gy + 0.85, wy + 0.35);
        snapLabel = 'Shoreline Pier Pilings';
      }
    } else if (type === 'porch_railing') {
      let bestRail: { x: number; y: number; z: number; rot: number; dist: number } | null = null;
      for (const p of this.pieces.values()) {
        if (
          p.type !== 'timber_foundation' &&
          p.type !== 'stone_foundation' &&
          p.type !== 'floating_pontoon' &&
          p.type !== 'flat_deck_roof'
        ) {
          continue;
        }
        const deckTopY = p.type === 'flat_deck_roof' ? p.y + 0.24 : p.y;
        const edges = [
          { ex: p.x, ez: p.z + 1.0, erot: 0 },
          { ex: p.x, ez: p.z - 1.0, erot: 2 },
          { ex: p.x + 1.0, ez: p.z, erot: 1 },
          { ex: p.x - 1.0, ez: p.z, erot: 3 },
        ];
        for (const e of edges) {
          const d = Math.hypot(e.ex - point.x, e.ez - point.z);
          if (d < 1.55 && (!bestRail || d < bestRail.dist)) {
            bestRail = { x: e.ex, y: deckTopY, z: e.ez, rot: e.erot, dist: d };
          }
        }
      }
      if (bestRail) {
        x = bestRail.x;
        y = bestRail.y;
        z = bestRail.z;
        rot = bestRail.rot;
        snapped = true;
        snapLabel = 'Snapped Deck Railing';
      } else {
        y = RealTerrainDEM.getTerrainHeight(x, z);
        snapLabel = '2m Grid Railing';
      }
    } else if (type === 'chimney_vent') {
      let bestRoof: PlacedBuildPiece | null = null;
      let bestD = 2.6;
      for (const p of this.pieces.values()) {
        if (p.type !== 'sloped_roof' && p.type !== 'flat_deck_roof' && p.type !== 'roof_gable_ridge') continue;
        const d = Math.hypot(p.x - point.x, p.z - point.z);
        if (d < bestD) {
          bestD = d;
          bestRoof = p;
        }
      }
      if (bestRoof) {
        x = bestRoof.x;
        z = bestRoof.z;
        y = bestRoof.y + (bestRoof.type === 'flat_deck_roof' ? 0.22 : 0.55);
        snapped = true;
        snapLabel = 'Snapped Roof Smoke Flue';
      } else {
        y = RealTerrainDEM.getTerrainHeight(x, z);
        snapLabel = 'Ground Chimney Stack';
      }
    } else if (type === 'double_paddock_gate' || type === 'fort_gatehouse') {
      // Snap cleanly inline with Perimeter Fences or Fort Walls, or on flat ground!
      let bestGate: { x: number; z: number; rot: number; dist: number } | null = null;
      for (const p of this.pieces.values()) {
        if (p.type !== 'perimeter_fence' && !isFortWallLikePiece(p.type)) continue;
        const alongX = p.rotSteps % 2 === 0;
        const step = p.type === 'perimeter_fence' ? 3.5 : 3.0;
        const cands = alongX
          ? [
              { cx: p.x + step, cz: p.z, crot: p.rotSteps },
              { cx: p.x - step, cz: p.z, crot: p.rotSteps },
            ]
          : [
              { cx: p.x, cz: p.z + step, crot: p.rotSteps },
              { cx: p.x, cz: p.z - step, crot: p.rotSteps },
            ];
        for (const c of cands) {
          const d = Math.hypot(c.cx - point.x, c.cz - point.z);
          if (d < 2.6 && (!bestGate || d < bestGate.dist)) {
            bestGate = { x: c.cx, z: c.cz, rot: c.crot, dist: d };
          }
        }
      }
      if (bestGate) {
        x = bestGate.x;
        z = bestGate.z;
        rot = bestGate.rot;
        snapped = true;
        snapLabel = type === 'fort_gatehouse' ? 'Snapped Fort Gatehouse' : 'Snapped 4m Paddock Gate';
      } else {
        snapLabel = type === 'fort_gatehouse' ? '4m Fortified Gatehouse' : '4m Vehicle/Dino Gate';
      }
      y = RealTerrainDEM.getTerrainHeight(x, z);
    } else if (type === 'vehicle_garage_pad') {
      y = this.computeTerrainFoundationY(x, z) - 0.38;
      snapLabel = '4×4m Vehicle Service Pad';
    }

    const hasKit = !!kitHook && kitHook.getKitCount(type) > 0;
    const affordable =
      this.freeBuild ||
      hasKit ||
      (inventory.timber >= def.timberCost && inventory.flint_stone >= def.stoneCost);

    let valid = true;
    let reason: string | undefined;

    // Smart adjacent edge-snap fallback for Foundations & Pontoons if aimed cell is already occupied
    if ((isFoundation || type === 'floating_pontoon') && this.hasDuplicateAt(type, x, y, z, rot)) {
      const adjCands: [number, number][] = [
        [x + GRID_STEP, z],
        [x - GRID_STEP, z],
        [x, z + GRID_STEP],
        [x, z - GRID_STEP],
      ];
      adjCands.sort((a, b) => Math.hypot(a[0] - point.x, a[1] - point.z) - Math.hypot(b[0] - point.x, b[1] - point.z));
      for (const [ax, az] of adjCands) {
        if (!this.hasDuplicateAt(type, ax, y, az, rot)) {
          x = ax;
          z = az;
          snapped = true;
          snapLabel = 'Snapped Adjacent Bay';
          break;
        }
      }
    }

    if (!affordable) {
      valid = false;
      const matHint = `${def.timberCost > 0 ? `${def.timberCost} Timber` : ''}${def.timberCost > 0 && def.stoneCost > 0 ? ' + ' : ''}${def.stoneCost > 0 ? `${def.stoneCost} Stone` : ''}`;
      reason = def.craftIngredients
        ? `Craft kit in [C] or need ${matHint || 'materials'}`
        : `Need ${matHint}`;
    } else if (this.hasDuplicateAt(type, x, y, z, rot)) {
      valid = false;
      reason = 'Spot Occupied';
    } else if (Math.hypot(x - playerPos.x, z - playerPos.z) > 14.5) {
      valid = false;
      reason = 'Out of Build Range';
    } else if (type === 'wall_lantern' && !snapped) {
      valid = false;
      reason = 'Aim at a Wall';
    } else if (type === 'floating_pontoon') {
      const localWaterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(x, z);
      const gy = RealTerrainDEM.getTerrainHeight(x, z);
      if (localWaterY - gy < 0.25) {
        valid = false;
        reason = 'Place Floating Pontoon Over Water';
      }
    } else if (isFishTrapPiece(type)) {
      const localWaterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(x, z);
      const gy = RealTerrainDEM.getTerrainHeight(x, z);
      const depth = localWaterY - gy;
      if (type === 'woven_fish_trap') {
        if (depth < 0.2 || depth > 2.55) {
          valid = false;
          reason = 'Place Woven Fish Trap in 0.2m–2.5m Shallow Water';
        }
      } else if (depth < 1.0 || depth > 8.05) {
        valid = false;
        reason = 'Place Iron Reef Trap in 1.0m–8.0m Deep Water';
      }
    } else if (type === 'pier_piling_ramp') {
      const localWaterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(x, z);
      const gy = RealTerrainDEM.getTerrainHeight(x, z);
      if (localWaterY - gy > 5.2) {
        valid = false;
        reason = 'Water Too Deep (> 5m) — Use Floating Pontoon';
      }
    } else if (isFoundation) {
      const localWaterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(x, z);
      let minG = RealTerrainDEM.getTerrainHeight(x, z);
      for (const [ox, oz] of [[-0.85, -0.85], [0.85, -0.85], [-0.85, 0.85], [0.85, 0.85]] as [number, number][]) {
        minG = Math.min(minG, RealTerrainDEM.getTerrainHeight(x + ox, z + oz));
      }
      const maxWaterDepth = type === 'redwood_swamp_stilt_deck' ? 2.15 : 1.85;
      if (localWaterY - minG > maxWaterDepth) {
        valid = false;
        reason = 'Too Deep — Use Floating Pontoon or Pier Ramp';
      }
    } else if (isWall && !snapped) {
      const alongX = rot % 2 === 0;
      const g0 = RealTerrainDEM.getTerrainHeight(x, z);
      const g1 = RealTerrainDEM.getTerrainHeight(x + (alongX ? -0.9 : 0), z + (alongX ? 0 : -0.9));
      const g2 = RealTerrainDEM.getTerrainHeight(x + (alongX ? 0.9 : 0), z + (alongX ? 0 : 0.9));
      const minG = Math.min(g0, g1, g2);
      const maxG = Math.max(g0, g1, g2);
      const localWaterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(x, z);
      if (maxG - minG > 0.35 || minG < localWaterY + 0.08) {
        valid = false;
        reason = 'Snap to Foundation Edge (No Floating Walls)';
      } else {
        y = minG;
      }
    } else if (isRoof && !snapped) {
      valid = false;
      reason = 'Snap to Wall Top or Roof Edge';
    }

    this.lastPreview = {
      valid,
      affordable,
      snapped,
      snapLabel,
      x,
      y,
      z,
      rotSteps: rot,
      reason,
    };
    return this.lastPreview;
  }

  // =========================================================================
  // PLACEMENT, REMOVAL & REFUND
  // =========================================================================
  public tryPlaceCurrentPiece(
    inventory: Record<string, number>,
    playerPos?: THREE.Vector3,
    kitHook?: BuildCraftHook,
    ownerId?: string
  ): { placed: boolean; message: string; placedPiece?: PlacedBuildPiece } {
    if (!this.isBuildMode) return { placed: false, message: '' };
    const p = this.lastPreview;
    const def = this.getSelectedPieceDef();
    if (!p.valid) {
      return { placed: false, message: p.reason ?? 'Cannot place here' };
    }

    let usedKit = false;
    if (!this.freeBuild) {
      if (kitHook && kitHook.consumeKit(def.id)) {
        usedKit = true;
      } else {
        if (inventory.timber < def.timberCost || inventory.flint_stone < def.stoneCost) {
          return {
            placed: false,
            message: def.craftIngredients
              ? `Craft ${def.shortName} in [C] or gather Timber & Stone`
              : 'Insufficient Timber or Stone',
          };
        }
        inventory.timber -= def.timberCost;
        inventory.flint_stone -= def.stoneCost;
      }
    }

    const placed = this.spawnPiece(
      def.id,
      p.x,
      p.y,
      p.z,
      p.rotSteps,
      false,
      this.materialTier,
      2,
      null,
      undefined,
      undefined,
      isStorageContainerPiece(def.id) ? {} : undefined,
      usedKit,
      undefined,
      ownerId
    );
    this.undoStack.push(placed.id);
    if (this.undoStack.length > 32) this.undoStack.shift();

    // Anti-Self-Trap Check: if a newly placed wall/fence/gate overlaps the player capsule, smoothly nudge outward!
    if (
      playerPos &&
      (def.id === 'log_wall' ||
        def.id === 'window_wall' ||
        def.id === 'doorway' ||
        def.id === 'polar_larch_cabin_wall' ||
        def.id === 'perimeter_fence' ||
        def.id === 'double_paddock_gate' ||
        def.id === 'fort_gatehouse' ||
        isFortWallLikePiece(def.id) ||
        isRebarWallLikePiece(def.id))
    ) {
      const alongX = p.rotSteps % 2 === 0;
      const distNormal = alongX ? Math.abs(playerPos.z - p.z) : Math.abs(playerPos.x - p.x);
      const distAlong = alongX ? Math.abs(playerPos.x - p.x) : Math.abs(playerPos.z - p.z);
      const span =
        def.id === 'double_paddock_gate' || def.id === 'fort_gatehouse'
          ? 2.2
          : def.id === 'perimeter_fence'
            ? 1.6
            : 1.15;
      if (distAlong < span && distNormal < 0.85) {
        if (alongX) {
          playerPos.z = p.z + (playerPos.z >= p.z ? 1.12 : -1.12);
        } else {
          playerPos.x = p.x + (playerPos.x >= p.x ? 1.12 : -1.12);
        }
      }
    }

    this.emitBuildDust(p.x, p.y + 0.25, p.z, 10);
    RealAudioEngine.playAction('build_place', 0);
    this.savePieces();
    return {
      placed: true,
      message: `Placed ${def.name} (${usedKit ? 'Crafted Kit' : MATERIAL_TIER_LABELS[this.materialTier]})`,
      placedPiece: placed,
    };
  }

  public undoLastBuild(
    inventory: { timber: number; flint_stone: number },
    kitHook?: BuildCraftHook,
    transferStorageFn?: StorageDemolishTransferFn
  ): { undone: boolean; message: string } {
    while (this.undoStack.length > 0) {
      const id = this.undoStack[this.undoStack.length - 1];
      const piece = this.pieces.get(id);
      if (!piece) {
        this.undoStack.pop();
        continue;
      }

      let returnedCount = 0;
      if (isStorageContainerPiece(piece.type) && piece.storageItems) {
        const hasItems = Object.values(piece.storageItems).some(
          (v) => typeof v === 'number' && Number.isFinite(v) && v > 0
        );
        if (hasItems) {
          if (!transferStorageFn) {
            return { undone: false, message: 'Empty storage container before demolishing' };
          }
          const tRes = transferStorageFn(piece.storageItems);
          if (!tRes.ok) {
            return {
              undone: false,
              message: tRes.reason ?? 'Inventory cannot hold stored items — free space before pickup',
            };
          }
          returnedCount = tRes.returnedCount;
        }
      }

      this.undoStack.pop();
      const def = BUILD_PIECE_BY_ID[piece.type];
      this.removePieceById(id);
      if (!this.freeBuild && def) {
        if (piece.placedWithKit && kitHook) {
          kitHook.refundKit(piece.type);
        } else {
          inventory.timber += def.timberCost;
          inventory.flint_stone += def.stoneCost;
        }
      }
      this.emitBuildDust(piece.x, piece.y + 0.35, piece.z, 12);
      RealAudioEngine.playAction('build_remove', 0);
      this.savePieces();
      const extraItems = returnedCount > 0 ? ` · ${returnedCount} stored items returned` : '';
      const refundMsg = piece.placedWithKit
        ? `Undid ${def?.shortName ?? 'piece'} (Kit refunded${extraItems})`
        : def
          ? `Undid ${def.shortName} (+${def.timberCost} Timber${def.stoneCost > 0 ? `, +${def.stoneCost} Stone` : ''}${extraItems})`
          : 'Undid last build piece';
      return {
        undone: true,
        message: refundMsg,
      };
    }
    return { undone: false, message: 'Nothing to undo' };
  }

  public getAimedPlacedPiece(
    camera: THREE.Camera,
    playerPos: THREE.Vector3,
    maxRange = 6.8
  ): PlacedBuildPiece | null {
    camera.getWorldPosition(_rayOrigin);
    camera.getWorldDirection(_rayDir);
    let bestPiece: PlacedBuildPiece | null = null;
    let bestT = maxRange;
    for (const p of this.pieces.values()) {
      const distPlayer = Math.hypot(p.x - playerPos.x, p.z - playerPos.z);
      if (distPlayer > maxRange + 2.2) continue;
      const bounds = this.getPieceBounds(p);
      const tHit = this.intersectRayAABB(_rayOrigin, _rayDir, bounds);
      if (tHit !== null && tHit >= 0.45 && tHit < bestT) {
        bestT = tHit;
        bestPiece = p;
      }
    }
    return bestPiece;
  }

  public getPickupTagForPiece(piece: PlacedBuildPiece): string {
    if (isStorageContainerPiece(piece.type)) return 'Keeps All Items';
    if (isFarmPlotPiece(piece.type) && piece.cropType && (piece.growthStage ?? 0) > 0) {
      return 'Keeps Seeds/Crop';
    }
    if (piece.type === 'timber_compost_bin' && ((piece.fertilizerReady ?? 0) > 0 || (piece.compostCount ?? 0) > 0)) {
      return 'Keeps Compost';
    }
    if (isFishTrapPiece(piece.type) && piece.caughtFishItems) {
      const hasFish = Object.values(piece.caughtFishItems).some((v) => typeof v === 'number' && v > 0);
      if (hasFish) return 'Keeps Catch';
    }
    return '100% Refund';
  }

  public getPieceDisplayName(piece: PlacedBuildPiece): string {
    if (isStorageContainerPiece(piece.type)) {
      return piece.label?.trim() || getDefaultStorageLabel(piece.type);
    }
    return BUILD_PIECE_BY_ID[piece.type]?.shortName ?? 'Structure';
  }

  public tryRemoveAimedPiece(
    camera: THREE.Camera,
    playerPos: THREE.Vector3,
    inventory: Record<string, number>,
    kitHook?: BuildCraftHook,
    transferStorageFn?: StorageDemolishTransferFn,
    allowOutsideBuildMode = false,
    onFarmRefund?: FarmPickupRefundFn,
    currentUid?: string,
    isHost?: boolean
  ): { removed: boolean; message: string; pieceType?: BuildPieceId; pieceId?: string } {
    if (!this.isBuildMode && !allowOutsideBuildMode) return { removed: false, message: '' };
    const hitPiece = this.isBuildMode
      ? this.getAimTargetPoint(camera, playerPos).hitPiece
      : this.getAimedPlacedPiece(camera, playerPos, 6.8);
    if (!hitPiece) {
      return { removed: false, message: this.isBuildMode ? 'Aim at a placed piece to pick up' : '' };
    }

    if (currentUid && hitPiece.ownerId && hitPiece.ownerId !== currentUid && !isHost) {
      return { removed: false, message: 'Protected: Structure was placed by another explorer' };
    }

    let returnedCount = 0;
    if (isStorageContainerPiece(hitPiece.type) && hitPiece.storageItems) {
      const hasItems = Object.values(hitPiece.storageItems).some(
        (v) => typeof v === 'number' && Number.isFinite(v) && v > 0
      );
      if (hasItems) {
        if (!transferStorageFn) {
          return { removed: false, message: 'Empty storage container before picking up' };
        }
        const tRes = transferStorageFn(hitPiece.storageItems);
        if (!tRes.ok) {
          return {
            removed: false,
            message: tRes.reason ?? 'Inventory full — free space before picking up storage container',
          };
        }
        returnedCount = tRes.returnedCount;
      }
    }

    let farmExtra = '';
    if (isFarmPlotPiece(hitPiece.type) && hitPiece.cropType && (hitPiece.growthStage ?? 0) > 0 && onFarmRefund) {
      const farmNote = onFarmRefund(hitPiece.cropType, hitPiece.growthStage ?? 1);
      if (farmNote) farmExtra = ` + ${farmNote}`;
      if (hitPiece.fertilized) {
        inventory.paleo_fertilizer = (inventory.paleo_fertilizer ?? 0) + 1;
        farmExtra += ' + 1 Paleo-Fertilizer';
      }
    } else if (hitPiece.type === 'timber_compost_bin') {
      const ready = Math.floor(hitPiece.fertilizerReady ?? 0);
      const pending = Math.floor(hitPiece.compostCount ?? 0);
      if (ready > 0) {
        inventory.paleo_fertilizer = (inventory.paleo_fertilizer ?? 0) + ready;
        farmExtra += ` + ${ready} Paleo-Fertilizer`;
      }
      if (pending > 0) {
        inventory.plant_fiber = (inventory.plant_fiber ?? 0) + pending * 2;
        farmExtra += ` + ${pending * 2} Fiber`;
      }
    } else if (isFishTrapPiece(hitPiece.type) && hitPiece.caughtFishItems) {
      let fishBonus = 0;
      for (const [fk, fv] of Object.entries(hitPiece.caughtFishItems)) {
        if (typeof fv === 'number' && Number.isFinite(fv) && fv > 0) {
          const qty = Math.floor(fv);
          inventory[fk] = (inventory[fk] ?? 0) + qty;
          fishBonus += qty;
        }
      }
      if (fishBonus > 0) {
        farmExtra += ` + ${fishBonus} Catch`;
      }
    }

    const def = BUILD_PIECE_BY_ID[hitPiece.type];
    const displayName = this.getPieceDisplayName(hitPiece);
    const refundAsKit = Boolean(kitHook && (hitPiece.placedWithKit || def?.craftIngredients));
    this.removePieceById(hitPiece.id);

    if (!this.freeBuild && def) {
      if (refundAsKit && kitHook) {
        kitHook.refundKit(hitPiece.type);
      } else {
        inventory.timber = (inventory.timber ?? 0) + def.timberCost;
        inventory.flint_stone = (inventory.flint_stone ?? 0) + def.stoneCost;
      }
    }
    this.emitBuildDust(hitPiece.x, hitPiece.y + 0.4, hitPiece.z, 12);
    RealAudioEngine.playAction('build_remove', 0);
    this.savePieces();

    if (isStorageContainerPiece(hitPiece.type)) {
      const msg =
        returnedCount > 0
          ? `Picked up ${displayName} + returned ${returnedCount} stored items!`
          : `Picked up ${displayName} (Kit returned to pack)`;
      return { removed: true, message: msg, pieceType: hitPiece.type, pieceId: hitPiece.id };
    }

    const refundText = this.freeBuild
      ? `Picked up ${displayName}${farmExtra}`
      : refundAsKit
        ? `Picked up ${displayName} (100% Kit Refund${farmExtra})`
        : `Picked up ${displayName} (+${def.timberCost} Timber${def.stoneCost > 0 ? `, +${def.stoneCost} Stone` : ''}${farmExtra})`;
    return { removed: true, message: refundText, pieceType: hitPiece.type, pieceId: hitPiece.id };
  }

  private spawnPiece(
    type: BuildPieceId,
    x: number,
    y: number,
    z: number,
    rotSteps: number,
    isOpen = false,
    tier: BuildMaterialTier = 'timber',
    waterSips = 2,
    trophyId: TrophySpecimenId | null = null,
    idOverride?: string,
    label?: string,
    storageItems?: Record<string, number>,
    placedWithKit = false,
    extraState?: {
      cropType?: FarmCropType | null;
      growthStage?: number;
      watered?: boolean;
      fertilized?: boolean;
      plantedAt?: number;
      compostCount?: number;
      compostStartedAt?: number;
      fertilizerReady?: number;
      barrelWater?: number;
      lightOn?: boolean;
      autoNight?: boolean;
      lightMode?: 'warm' | 'white';
      solarBatteryPct?: number;
      trapArmed?: boolean;
      caughtFishItems?: Record<string, number>;
      categoryTag?: ChestCategoryTag;
    },
    ownerId?: string
  ): PlacedBuildPiece {
    const id = idOverride && !this.pieces.has(idOverride) ? idOverride : `bld_${this.pieceCounter++}`;
    const numMatch = id.match(/^bld_(\d+)$/);
    if (numMatch) {
      const n = Number(numMatch[1]);
      if (Number.isFinite(n) && n >= this.pieceCounter) {
        this.pieceCounter = n + 1;
      }
    }
    const normRot = normalizeRotSteps(rotSteps);
    const built = this.buildPieceMesh(type, x, y, z, normRot, false, tier, trophyId);
    this.scene.add(built.group);

    const isDoorLike =
      type === 'doorway' ||
      type === 'double_paddock_gate' ||
      type === 'fort_gatehouse' ||
      type === 'fort_embrasure_wall' ||
      type === 'rebar_blast_door' ||
      type === 'rebar_reinforced_window';
    const isContainer = isStorageContainerPiece(type);
    const cleanStorage: Record<string, number> | undefined = isContainer ? {} : undefined;
    if (cleanStorage && storageItems) {
      for (const [k, v] of Object.entries(storageItems)) {
        if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
          cleanStorage[k] = Math.floor(v);
        }
      }
    }
    const cleanLabel = label && label.trim().length > 0 ? label.trim().slice(0, 32) : undefined;

    const isPlot = isFarmPlotPiece(type);
    const isTrap = type === 'ore_jaw_trap' || type === 'rebar_snap_clamp_trap';
    const isFishTrap = isFishTrapPiece(type);
    const cleanCatch: Record<string, number> | undefined = isFishTrap ? {} : undefined;
    if (cleanCatch && extraState?.caughtFishItems) {
      for (const [fk, fv] of Object.entries(extraState.caughtFishItems)) {
        if (typeof fv === 'number' && Number.isFinite(fv) && fv > 0) {
          cleanCatch[fk] = Math.floor(fv);
        }
      }
    }
    const isLight = isInteractiveLightPiece(type);
    const armed = isTrap ? extraState?.trapArmed !== false : undefined;

    const piece: PlacedBuildPiece = {
      id,
      type,
      tier,
      siteId: this.region,
      eraId: this.eraId,
      x,
      y,
      z,
      rotY: Number((normRot * Math.PI * 0.5).toFixed(4)),
      rotSteps: normRot,
      meshGroup: built.group,
      colliderIds: [],
      isOpen: isDoorLike ? isOpen : false,
      doorPivot: built.doorPivot,
      doorPivotRight: built.doorPivotRight,
      doorOpenAngle: isOpen ? Math.PI * 0.52 : 0,
      shutterPivot: built.shutterPivot,
      shutterOpenAngle: isOpen ? -1.25 : 0,
      anemometerPivot: built.anemometerPivot,
      bannerPivot: built.bannerPivot,
      lidPivot: built.lidPivot,
      lidAxis: built.lidAxis,
      lidBaseY: built.lidBaseY,
      chestOpenAngle: 0,
      light: built.light,
      flameMesh: built.flameMesh,
      waterSips: type === 'rain_catcher_still' ? waterSips : undefined,
      trophyId: type === 'fossil_trophy_pedestal' ? trophyId : undefined,
      trophyMount: built.trophyMount,
      label: cleanLabel,
      categoryTag: isContainer ? (extraState?.categoryTag ?? 'all') : undefined,
      storageItems: cleanStorage,
      cropType: isPlot ? (extraState?.cropType ?? null) : undefined,
      growthStage: isPlot ? Math.max(0, Math.min(3, Math.floor(extraState?.growthStage ?? 0))) : undefined,
      watered: isPlot ? (type === 'aquatic_hydro_trough' ? true : !!extraState?.watered) : undefined,
      fertilized: isPlot ? !!extraState?.fertilized : undefined,
      plantedAt: isPlot ? extraState?.plantedAt : undefined,
      cropMeshGroup: built.cropMeshGroup,
      wetSoilMesh: built.wetSoilMesh,
      fertilizedSoilMesh: built.fertilizedSoilMesh,
      compostCount: type === 'timber_compost_bin' ? Math.max(0, Math.floor(extraState?.compostCount ?? 0)) : undefined,
      compostStartedAt: type === 'timber_compost_bin' ? extraState?.compostStartedAt : undefined,
      fertilizerReady: type === 'timber_compost_bin' ? Math.max(0, Math.floor(extraState?.fertilizerReady ?? 0)) : undefined,
      barrelWater: type === 'rainwater_catcher_barrel' ? Math.max(0, Math.min(10, extraState?.barrelWater ?? 2)) : undefined,
      lightOn: isLight ? extraState?.lightOn !== false : undefined,
      autoNight: type === 'solar_panel_rig' ? extraState?.autoNight !== false : undefined,
      lightMode: isLight ? (extraState?.lightMode ?? 'warm') : undefined,
      solarBatteryPct: type === 'solar_panel_rig' ? Math.max(0, Math.min(100, extraState?.solarBatteryPct ?? 100)) : undefined,
      lightBulbMesh: built.lightBulbMesh,
      lightHaloMesh: built.lightHaloMesh,
      solarLedMesh: built.solarLedMesh,
      trapArmed: armed,
      trapArmedGroup: built.trapArmedGroup,
      trapSprungGroup: built.trapSprungGroup,
      sonicGlowMesh: built.sonicGlowMesh,
      pylonArcMesh: built.pylonArcMesh,
      pylonArcTimer: 0,
      caughtFishItems: cleanCatch,
      trapLastCatchAt: isFishTrap ? Date.now() : undefined,
      placedWithKit: placedWithKit || undefined,
      ownerId: ownerId || undefined,
    };

    if (piece.doorPivot && isOpen) {
      piece.doorPivot.rotation.y = Math.PI * 0.52;
    }
    if (piece.doorPivotRight && isOpen) {
      piece.doorPivotRight.rotation.y = -Math.PI * 0.52;
    }
    if (piece.shutterPivot && isOpen) {
      piece.shutterPivot.rotation.x = -1.25;
    }
    if (isPlot) {
      const secPerStage = piece.fertilized ? 22.5 : 45;
      if (piece.cropType && piece.watered && (piece.growthStage ?? 0) >= 1 && (piece.growthStage ?? 0) < 3 && piece.plantedAt) {
        const elapsedSec = Math.max(0, (Date.now() - piece.plantedAt) * 0.001);
        const stagesGained = Math.floor(elapsedSec / secPerStage);
        if (stagesGained > 0) {
          piece.growthStage = Math.min(3, (piece.growthStage ?? 1) + stagesGained);
        }
      }
      this.refreshGardenPlotVisuals(piece);
    }
    if (isTrap && piece.trapArmedGroup && piece.trapSprungGroup) {
      piece.trapArmedGroup.visible = piece.trapArmed !== false;
      piece.trapSprungGroup.visible = piece.trapArmed === false;
    }

    this.registerPieceColliders(piece);
    this.pieces.set(id, piece);
    return piece;
  }

  private registerPieceColliders(piece: PlacedBuildPiece): void {
    // Only register ground-story walls/doors/props in 2D CollisionSystem so 2nd-story walls never block ground floor!
    const groundY = RealTerrainDEM.getTerrainHeight(piece.x, piece.z);
    const isUpperStory = piece.y > groundY + 2.25;
    if (isUpperStory) return;

    const alongX = piece.rotSteps % 2 === 0;
    const ux = alongX ? 1 : 0;
    const uz = alongX ? 0 : 1;

    if (
      piece.type === 'log_wall' ||
      piece.type === 'window_wall' ||
      piece.type === 'polar_larch_cabin_wall' ||
      isFortWallLikePiece(piece.type) ||
      isCastleWallLikePiece(piece.type) ||
      piece.type === 'rebar_sandstone_wall' ||
      piece.type === 'rebar_reinforced_window'
    ) {
      const offsets = [-0.68, 0, 0.68];
      offsets.forEach((off, idx) => {
        const cid = `${piece.id}_w${idx}`;
        CollisionSystem.setGlobalStaticCollider(cid, {
          x: piece.x + ux * off,
          z: piece.z + uz * off,
          radius:
            isFortWallLikePiece(piece.type) ||
            isCastleWallLikePiece(piece.type) ||
            isRebarWallLikePiece(piece.type)
              ? 0.34
              : 0.30,
          kind: 'camp_prop',
        });
        piece.colliderIds.push(cid);
      });
    } else if (piece.type === 'castle_stone_archway') {
      // Side jamb colliders only — center arch span stays 100% open & walk-through!
      for (const [idx, off] of [-0.86, 0.86].entries()) {
        const cid = `${piece.id}_arch${idx}`;
        CollisionSystem.setGlobalStaticCollider(cid, {
          x: piece.x + ux * off,
          z: piece.z + uz * off,
          radius: 0.24,
          kind: 'camp_prop',
        });
        piece.colliderIds.push(cid);
      }
    } else if (piece.type === 'castle_fluted_pillar') {
      const cid = `${piece.id}_col`;
      CollisionSystem.setGlobalStaticCollider(cid, {
        x: piece.x,
        z: piece.z,
        radius: 0.32,
        kind: 'camp_prop',
      });
      piece.colliderIds.push(cid);
    } else if (piece.type === 'grand_banquet_table' || piece.type === 'carved_oak_church_pew') {
      const offsets = [-0.58, 0.58];
      offsets.forEach((off, idx) => {
        const cid = `${piece.id}_furn${idx}`;
        CollisionSystem.setGlobalStaticCollider(cid, {
          x: piece.x + ux * off,
          z: piece.z + uz * off,
          radius: piece.type === 'grand_banquet_table' ? 0.42 : 0.28,
          kind: 'camp_prop',
        });
        piece.colliderIds.push(cid);
      });
    } else if (piece.type === 'castle_stone_lectern') {
      const cid = `${piece.id}_lect`;
      CollisionSystem.setGlobalStaticCollider(cid, {
        x: piece.x,
        z: piece.z,
        radius: 0.36,
        kind: 'camp_prop',
      });
      piece.colliderIds.push(cid);
    } else if (piece.type === 'doorway' || piece.type === 'rebar_blast_door') {
      // Solid jamb posts ALWAYS collide; center leaf collider toggled on open/close!
      const jambs = [-0.84, 0.84];
      jambs.forEach((off, idx) => {
        const cid = `${piece.id}_j${idx}`;
        CollisionSystem.setGlobalStaticCollider(cid, {
          x: piece.x + ux * off,
          z: piece.z + uz * off,
          radius: 0.24,
          kind: 'camp_prop',
        });
        piece.colliderIds.push(cid);
      });
      if (!piece.isOpen) {
        const doorCid = `${piece.id}_door`;
        CollisionSystem.setGlobalStaticCollider(doorCid, {
          x: piece.x,
          z: piece.z,
          radius: 0.42,
          kind: 'camp_prop',
        });
        piece.colliderIds.push(doorCid);
      }
    } else if (piece.type === 'floor_campfire' || piece.type === 'iron_fire_brazier') {
      const cid = `${piece.id}_fire`;
      CollisionSystem.setGlobalStaticCollider(cid, {
        x: piece.x,
        z: piece.z,
        radius: piece.type === 'iron_fire_brazier' ? 0.44 : 0.68,
        kind: 'camp_prop',
      });
      piece.colliderIds.push(cid);
    } else if (
      piece.type === 'timber_foundation' ||
      piece.type === 'stone_foundation' ||
      piece.type === 'castle_flagstone_floor' ||
      piece.type === 'rebar_foundation_slab' ||
      piece.type === 'redwood_swamp_stilt_deck' ||
      piece.type === 'stairs_ramp' ||
      piece.type === 'castle_stone_staircase'
    ) {
      const fcid = `${piece.id}_fnd`;
      CollisionSystem.setFoundationAvoidanceZone(fcid, {
        x: piece.x,
        z: piece.z,
        radius: 1.35,
        kind: 'foundation',
      });
      piece.colliderIds.push(fcid);
    } else if (piece.type === 'perimeter_fence') {
      // Solid 4-node creature-blocking barrier across the 3.0m fence span
      const fenceOffsets = [-1.12, -0.38, 0.38, 1.12];
      fenceOffsets.forEach((off, idx) => {
        const cid = `${piece.id}_fnc${idx}`;
        CollisionSystem.setGlobalStaticCollider(cid, {
          x: piece.x + ux * off,
          z: piece.z + uz * off,
          radius: 0.38,
          kind: 'camp_prop',
        });
        piece.colliderIds.push(cid);
      });
    } else if (piece.type === 'observation_deck' || piece.type === 'fort_watchtower') {
      // 4 sturdy pier colliders + foundation avoidance zone for creatures
      const cosY = Math.cos(piece.rotSteps * (Math.PI * 0.5));
      const sinY = Math.sin(piece.rotSteps * (Math.PI * 0.5));
      const legs: [number, number][] = [[-0.88, -0.88], [0.88, -0.88], [-0.88, 0.88], [0.88, 0.88]];
      legs.forEach(([lx, lz], idx) => {
        const cid = `${piece.id}_leg${idx}`;
        CollisionSystem.setGlobalStaticCollider(cid, {
          x: piece.x + lx * cosY + lz * sinY,
          z: piece.z - lx * sinY + lz * cosY,
          radius: piece.type === 'fort_watchtower' ? 0.28 : 0.24,
          kind: 'camp_prop',
        });
        piece.colliderIds.push(cid);
      });
      const fcid = `${piece.id}_obs_fnd`;
      CollisionSystem.setFoundationAvoidanceZone(fcid, {
        x: piece.x,
        z: piece.z,
        radius: 1.65,
        kind: 'foundation',
      });
      piece.colliderIds.push(fcid);
    } else if (piece.type === 'fort_bastion_pillar') {
      const cid = `${piece.id}_bst`;
      CollisionSystem.setGlobalStaticCollider(cid, {
        x: piece.x,
        z: piece.z,
        radius: 0.78,
        kind: 'camp_prop',
      });
      piece.colliderIds.push(cid);
    } else if (piece.type === 'double_paddock_gate' || piece.type === 'fort_gatehouse') {
      // Heavy outer posts/towers always collide; center leaf colliders toggle open/closed to block predators when shut!
      const jambOff = piece.type === 'fort_gatehouse' ? 1.80 : 1.96;
      for (const [idx, off] of ([-jambOff, jambOff] as const).entries()) {
        const cid = `${piece.id}_gp${idx}`;
        CollisionSystem.setGlobalStaticCollider(cid, {
          x: piece.x + ux * off,
          z: piece.z + uz * off,
          radius: piece.type === 'fort_gatehouse' ? 0.48 : 0.30,
          kind: 'camp_prop',
        });
        piece.colliderIds.push(cid);
      }
      if (!piece.isOpen) {
        for (const [idx, off] of ([-0.95, 0, 0.95] as const).entries()) {
          const cid = `${piece.id}_door_${idx}`;
          CollisionSystem.setGlobalStaticCollider(cid, {
            x: piece.x + ux * off,
            z: piece.z + uz * off,
            radius: 0.50,
            kind: 'camp_prop',
          });
          piece.colliderIds.push(cid);
        }
      }
    } else if (piece.type === 'spike_barricade' || piece.type === 'rebar_razor_barricade') {
      const offsets = [-0.82, 0, 0.82];
      offsets.forEach((off, idx) => {
        const cid = `${piece.id}_spk${idx}`;
        CollisionSystem.setGlobalStaticCollider(cid, {
          x: piece.x + ux * off,
          z: piece.z + uz * off,
          radius: 0.42,
          kind: 'camp_prop',
        });
        piece.colliderIds.push(cid);
      });
    } else if (
      piece.type === 'rain_catcher_still' ||
      piece.type === 'fossil_trophy_pedestal' ||
      piece.type === 'feeding_trough' ||
      piece.type === 'skiff_mooring_post' ||
      piece.type === 'woven_fiber_basket' ||
      piece.type === 'field_supply_crate' ||
      piece.type === 'iron_banded_ore_chest' ||
      piece.type === 'fossil_specimen_cabinet' ||
      piece.type === 'paleo_drafting_desk' ||
      piece.type === 'opal_fossil_display_stand' ||
      piece.type === 'timber_camp_bench_table' ||
      piece.type === 'sample_barrel_rock_crate' ||
      isFarmPlotPiece(piece.type) ||
      piece.type === 'timber_compost_bin' ||
      piece.type === 'rainwater_catcher_barrel' ||
      piece.type === 'solar_drip_sprinkler' ||
      piece.type === 'expedition_lounge_chair' ||
      piece.type === 'paleo_bookshelf' ||
      piece.type === 'potted_fern_planter' ||
      piece.type === 'cabin_gear_table' ||
      piece.type === 'solar_panel_rig' ||
      piece.type === 'solar_tripod_floodlight' ||
      piece.type === 'fort_weapon_rack' ||
      piece.type === 'weather_radio_mast' ||
      piece.type === 'stone_gabion_banner' ||
      piece.type === 'sonic_repellent_beacon' ||
      piece.type === 'crystal_thermal_pylon' ||
      piece.type === 'conifer_curing_rack' ||
      piece.type === 'ginkgo_oil_lantern'
    ) {
      const cid = `${piece.id}_stn`;
      CollisionSystem.setGlobalStaticCollider(cid, {
        x: piece.x,
        z: piece.z,
        radius:
          piece.type === 'feeding_trough' ||
          piece.type === 'timber_camp_bench_table' ||
          isFarmPlotPiece(piece.type) ||
          piece.type === 'solar_panel_rig'
            ? 0.72
            : piece.type === 'woven_fiber_basket' ||
                piece.type === 'potted_fern_planter' ||
                piece.type === 'solar_drip_sprinkler' ||
                piece.type === 'ginkgo_oil_lantern'
              ? 0.36
              : 0.48,
        kind: 'camp_prop',
      });
      piece.colliderIds.push(cid);
    }
  }

  private removePieceById(id: string): void {
    const piece = this.pieces.get(id);
    if (!piece) return;
    this.activeAnimatedStorageIds.delete(id);
    for (const cid of piece.colliderIds) {
      CollisionSystem.removeGlobalStaticCollider(cid);
      CollisionSystem.removeFoundationAvoidanceZone(cid);
    }
    CollisionSystem.removeGlobalStaticCollider(`${piece.id}_door`);
    CollisionSystem.removeFoundationAvoidanceZone(`${piece.id}_fnd`);
    piece.meshGroup.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh && !obj.userData.__sharedCachedGeo) {
        (obj as THREE.Mesh).geometry.dispose();
      }
    });
    this.scene.remove(piece.meshGroup);
    this.pieces.delete(id);
  }

  // =========================================================================
  // INTERACTIONS ([E] DOORS, GATES, STORAGE, CAMPFIRE, STILL, PEDESTAL, MOORING, GARAGE, TROUGH)
  // =========================================================================
  public findNearestInteractable(playerPos: THREE.Vector3): {
    piece: PlacedBuildPiece;
    prompt: string;
    action:
      | 'toggle_door'
      | 'rest_cot'
      | 'open_chest'
      | 'open_field_storage'
      | 'campfire_station'
      | 'rain_catcher'
      | 'trophy_pedestal'
      | 'mooring_post'
      | 'feeding_trough'
      | 'garage_pad'
      | 'farm_plot'
      | 'compost_bin'
      | 'rain_barrel'
      | 'sit_furniture'
      | 'toggle_solar_panel'
      | 'toggle_light'
      | 'rearm_trap'
      | 'collect_fish_trap'
      | 'dna_sequencer'
      | 'conifer_curing_rack'
      | 'rest_bunk'
      | 'open_apothecary';
  } | null {
    let best: {
      piece: PlacedBuildPiece;
      prompt: string;
      action:
        | 'toggle_door'
        | 'rest_cot'
        | 'open_chest'
        | 'open_field_storage'
        | 'campfire_station'
        | 'rain_catcher'
        | 'trophy_pedestal'
        | 'mooring_post'
        | 'feeding_trough'
        | 'garage_pad'
        | 'farm_plot'
        | 'compost_bin'
        | 'rain_barrel'
        | 'sit_furniture'
        | 'toggle_solar_panel'
        | 'toggle_light'
        | 'rearm_trap'
        | 'collect_fish_trap'
        | 'dna_sequencer'
        | 'conifer_curing_rack'
        | 'rest_bunk'
        | 'open_apothecary';
      dist: number;
    } | null = null;

    const CROP_LABELS: Record<FarmCropType, string> = {
      lovellea: 'Lovellea Berries',
      fern: 'Cretaceous Ferns',
      horsetail: 'Horsetails',
      ginkgo: 'Dwarf Ginkgo',
      cycad: 'Cycad Palm',
      lotus: 'Nelumbites Lotus',
      podocarp: 'Podocarp Shrub',
    };

    for (const p of this.pieces.values()) {
      const maxRange =
        p.type === 'double_paddock_gate' ||
        p.type === 'fort_gatehouse' ||
        p.type === 'vehicle_garage_pad' ||
        isFishTrapPiece(p.type)
          ? 4.4
          : 2.95;
      const d = Math.hypot(p.x - playerPos.x, p.z - playerPos.z);
      const dy = Math.abs(p.y - playerPos.y);
      if (d > maxRange || dy > 2.45) continue;

      let candidate: {
        prompt: string;
        action:
          | 'toggle_door'
          | 'rest_cot'
          | 'open_chest'
          | 'open_field_storage'
          | 'campfire_station'
          | 'rain_catcher'
          | 'trophy_pedestal'
          | 'mooring_post'
          | 'feeding_trough'
          | 'garage_pad'
          | 'farm_plot'
          | 'compost_bin'
          | 'rain_barrel'
          | 'sit_furniture'
          | 'toggle_solar_panel'
          | 'toggle_light'
          | 'rearm_trap'
          | 'collect_fish_trap'
          | 'dna_sequencer'
          | 'conifer_curing_rack'
          | 'rest_bunk'
          | 'open_apothecary';
      } | null = null;

      if (p.type === 'doorway') {
        candidate = {
          prompt: p.isOpen ? '[E] Close Hinged Door' : '[E] Open Hinged Door',
          action: 'toggle_door',
        };
      } else if (p.type === 'rebar_blast_door') {
        candidate = {
          prompt: p.isOpen ? '[E] Close Rebar Blast Door' : '[E] Open Rebar Blast Door',
          action: 'toggle_door',
        };
      } else if (p.type === 'double_paddock_gate') {
        candidate = {
          prompt: p.isOpen ? '[E] Close 4m Paddock Gate' : '[E] Open 4m Paddock Gate (4×4 / Dinos)',
          action: 'toggle_door',
        };
      } else if (p.type === 'fort_gatehouse') {
        candidate = {
          prompt: p.isOpen ? '[E] Close Fort Gatehouse (Block Predators)' : '[E] Open Fort Gatehouse',
          action: 'toggle_door',
        };
      } else if (p.type === 'fort_embrasure_wall') {
        candidate = {
          prompt: p.isOpen ? '[E] Close Armored Shutter' : '[E] Open Embrasure Arrow-Slit',
          action: 'toggle_door',
        };
      } else if (p.type === 'rebar_reinforced_window') {
        candidate = {
          prompt: p.isOpen ? '[E] Close Rebar Storm Shutter' : '[E] Open Rebar Storm Shutter',
          action: 'toggle_door',
        };
      } else if (p.type === 'sleeping_cot') {
        candidate = {
          prompt: '[E] Rest on Sleeping Cot (Restore HP & Skip Storm/Night)',
          action: 'rest_cot',
        };
      } else if (
        p.type === 'expedition_lounge_chair' ||
        p.type === 'timber_camp_bench_table' ||
        p.type === 'carved_oak_church_pew'
      ) {
        candidate = {
          prompt:
            p.type === 'expedition_lounge_chair'
              ? '[E] Sit in Lounge Chair (+Stamina Regen)'
              : p.type === 'carved_oak_church_pew'
                ? '[E] Sit on Carved Oak Church Pew (+Stamina Regen)'
                : '[E] Sit on Camp Bench (+Stamina Regen)',
          action: 'sit_furniture',
        };
      } else if (p.type === 'solar_panel_rig') {
        const modeTxt = p.autoNight !== false ? 'Auto Dusk-to-Dawn' : 'Always On';
        const bat = Math.round(p.solarBatteryPct ?? 100);
        candidate = {
          prompt: `[E] Solar Panel Rig (${bat}% · ${modeTxt} · 28m Grid)`,
          action: 'toggle_solar_panel',
        };
      } else if (isInteractiveLightPiece(p.type)) {
        const nm = BUILD_PIECE_BY_ID[p.type]?.shortName ?? 'Light';
        if (p.type === 'solar_tripod_floodlight') {
          const st = !p.lightOn ? 'OFF' : p.lightMode === 'white' ? 'Cool White' : 'Warm Amber';
          candidate = {
            prompt: `[E] ${nm} (${st} · Cycle Mode)`,
            action: 'toggle_light',
          };
        } else if (isManualFlameLightPiece(p.type)) {
          candidate = {
            prompt: p.lightOn !== false ? `[E] Extinguish ${nm}` : `[E] Light ${nm}`,
            action: 'toggle_light',
          };
        } else {
          candidate = {
            prompt: p.lightOn !== false ? `[E] Switch ${nm} Off` : `[E] Switch ${nm} On`,
            action: 'toggle_light',
          };
        }
      } else if (p.type === 'storage_chest') {
        candidate = {
          prompt: '[E] Open Persistent Storage Chest',
          action: 'open_chest',
        };
      } else if (isStorageContainerPiece(p.type)) {
        const cap = getStorageCapacity(p.type);
        const used = p.storageItems
          ? Object.values(p.storageItems).filter((v) => typeof v === 'number' && v > 0).length
          : 0;
        const name = p.label?.trim() || getDefaultStorageLabel(p.type);
        candidate = {
          prompt: `[E] Open ${name} (${used}/${cap})`,
          action: 'open_field_storage',
        };
      } else if (p.type === 'floor_campfire') {
        candidate = {
          prompt: '[E] Campfire Station (Cook · Desalinate · Rest)',
          action: 'campfire_station',
        };
      } else if (p.type === 'rain_catcher_still') {
        candidate = {
          prompt: `[E] Rain Catcher & Still (${Math.floor(p.waterSips ?? 2)}/6 Sips)`,
          action: 'rain_catcher',
        };
      } else if (p.type === 'rainwater_catcher_barrel') {
        candidate = {
          prompt: `[E] Rainwater Barrel (${Math.floor(p.barrelWater ?? 2)}/10 H₂O · Refill Hydration)`,
          action: 'rain_barrel',
        };
      } else if (p.type === 'timber_compost_bin') {
        const ready = Math.floor(p.fertilizerReady ?? 0);
        const queued = Math.floor(p.compostCount ?? 0);
        candidate = {
          prompt:
            ready > 0
              ? `[E] Collect Paleo-Fertilizer (${ready} Ready)`
              : queued > 0
                ? `[E] Compost Bin (${queued} Processing · Add Organics)`
                : '[E] Load Organics into Compost Bin (Fiber/Herbs/Sticks)',
          action: 'compost_bin',
        };
      } else if (p.type === 'fossil_trophy_pedestal') {
        candidate = {
          prompt: `[E] Fossil Trophy Pedestal (${p.trophyId ? p.trophyId.toUpperCase() : 'Empty'})`,
          action: 'trophy_pedestal',
        };
      } else if (p.type === 'skiff_mooring_post') {
        candidate = {
          prompt: '[E] Moor / Cast Off Motor Skiff',
          action: 'mooring_post',
        };
      } else if (p.type === 'feeding_trough') {
        candidate = {
          prompt: '[E] Restock Sanctuary Feeding Trough',
          action: 'feeding_trough',
        };
      } else if (p.type === 'vehicle_garage_pad') {
        candidate = {
          prompt: '[E] Vehicle Garage Pad (Repair & [I] Cargo Trunk)',
          action: 'garage_pad',
        };
      } else if (isFarmPlotPiece(p.type)) {
        const stage = p.growthStage ?? 0;
        const plotName =
          p.type === 'boreal_sapling_planter'
            ? 'Boreal Sapling Planter'
            : p.type === 'deep_orchard_planter'
              ? 'Orchard Planter'
              : p.type === 'aquatic_hydro_trough'
                ? 'Hydro-Trough'
                : 'Garden Plot';
        const cropLabel = p.cropType ? CROP_LABELS[p.cropType] : `Empty ${plotName}`;
        if (stage === 0 || !p.cropType) {
          const hint =
            p.type === 'deep_orchard_planter' || p.type === 'boreal_sapling_planter'
              ? 'Ginkgo / Cycad / Podocarp'
              : p.type === 'aquatic_hydro_trough'
                ? 'Lotus Tuber / Horsetail'
                : 'Seeds / Spores / Podocarp';
          candidate = {
            prompt: `[E] Plant ${hint} (${plotName})`,
            action: 'farm_plot',
          };
        } else if (stage >= 3) {
          candidate = {
            prompt: `${cropLabel} · Stage 3/3 · Ready! · [E] Harvest`,
            action: 'farm_plot',
          };
        } else {
          const wTag = p.type === 'aquatic_hydro_trough' ? 'Auto-Watered' : p.watered ? 'Watered' : 'Needs H₂O';
          const fTag = p.fertilized ? ' · Fertilized' : '';
          const actVerb = !p.watered && p.type !== 'aquatic_hydro_trough' ? 'Water' : !p.fertilized ? 'Fertilize / Inspect' : 'Inspect';
          candidate = {
            prompt: `${cropLabel} · Stage ${stage}/3 · ${wTag}${fTag} · [E] ${actVerb}`,
            action: 'farm_plot',
          };
        }
      } else if (p.type === 'ore_jaw_trap' && p.trapArmed === false) {
        candidate = {
          prompt: '[E] Re-Arm Ore Jaw Trap',
          action: 'rearm_trap',
        };
      } else if (p.type === 'rebar_snap_clamp_trap' && p.trapArmed === false) {
        candidate = {
          prompt: '[E] Re-Arm Rebar Snap-Clamp Trap',
          action: 'rearm_trap',
        };
      } else if (isFishTrapPiece(p.type)) {
        let totalCatch = 0;
        if (p.caughtFishItems) {
          for (const qty of Object.values(p.caughtFishItems)) {
            if (typeof qty === 'number' && qty > 0) totalCatch += Math.floor(qty);
          }
        }
        const label = BUILD_PIECE_BY_ID[p.type]?.shortName ?? 'Fish Trap';
        candidate = {
          prompt:
            totalCatch > 0
              ? `[E] Collect ${label} (${totalCatch} Catch Ready)`
              : `[E] Inspect ${label} (Passive Catching)`,
          action: 'collect_fish_trap',
        };
      } else if (p.type === 'dna_sequencer_bench') {
        candidate = {
          prompt: '[E] Sequence Bio-Taming Kibble / Apex Scent Lure (2× Taming)',
          action: 'dna_sequencer',
        };
      } else if (p.type === 'conifer_curing_rack') {
        candidate = {
          prompt: '[E] Press Ginkgo Seeds -> Oil · Cure Cedar Bark -> Resin',
          action: 'conifer_curing_rack',
        };
      } else if (p.type === 'field_bunk') {
        candidate = {
          prompt: '[E] Expedition Field Bunk (Time-of-Day Rest Dial)',
          action: 'rest_bunk',
        };
      } else if (p.type === 'apothecary_mortar') {
        const domeTag = this.isInsideBioDome(p.x, p.y, p.z) ? ' · Bio-Dome +35% Bonus' : '';
        candidate = {
          prompt: `[E] Open Apothecary Mortar (Brew Remedies${domeTag})`,
          action: 'open_apothecary',
        };
      }

      if (candidate && (!best || d < best.dist)) {
        best = { piece: p, prompt: candidate.prompt, action: candidate.action, dist: d };
      }
    }

    return best ? { piece: best.piece, prompt: best.prompt, action: best.action } : null;
  }

  public getSitPoseForPiece(piece: PlacedBuildPiece): {
    seatX: number;
    seatY: number;
    seatZ: number;
    seatYaw: number;
    standX: number;
    standZ: number;
    label: string;
  } | null {
    if (
      piece.type !== 'expedition_lounge_chair' &&
      piece.type !== 'timber_camp_bench_table' &&
      piece.type !== 'carved_oak_church_pew'
    ) {
      return null;
    }
    const yaw = piece.rotSteps * (Math.PI * 0.5);
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    if (piece.type === 'expedition_lounge_chair') {
      return {
        seatX: piece.x,
        seatY: piece.y + 0.35,
        seatZ: piece.z,
        seatYaw: yaw,
        standX: piece.x + fx * 1.15,
        standZ: piece.z + fz * 1.15,
        label: 'Expedition Lounge Chair',
      };
    }
    if (piece.type === 'carved_oak_church_pew') {
      return {
        seatX: piece.x + fx * 0.04,
        seatY: piece.y + 0.42,
        seatZ: piece.z + fz * 0.04,
        seatYaw: yaw,
        standX: piece.x + fx * 1.05,
        standZ: piece.z + fz * 1.05,
        label: 'Carved Oak Church Pew',
      };
    }
    return {
      seatX: piece.x + fx * 0.72,
      seatY: piece.y + 0.30,
      seatZ: piece.z + fz * 0.72,
      seatYaw: yaw + Math.PI,
      standX: piece.x + fx * 1.38,
      standZ: piece.z + fz * 1.38,
      label: 'Camp Bench',
    };
  }

  public isNearSolarPowerRig(x: number, z: number): { powered: boolean; autoNight: boolean } {
    for (const p of this.pieces.values()) {
      if (p.type !== 'solar_panel_rig') continue;
      if (Math.hypot(p.x - x, p.z - z) <= 28.0 && (p.solarBatteryPct ?? 100) > 2) {
        return { powered: true, autoNight: p.autoNight !== false };
      }
    }
    return { powered: false, autoNight: false };
  }

  public interactWithSolarPanel(piece: PlacedBuildPiece, isNightOrDusk: boolean): string {
    if (piece.type !== 'solar_panel_rig') return '';
    piece.autoNight = piece.autoNight === false ? true : false;
    let lights = 0;
    let sprinklers = 0;
    for (const other of this.pieces.values()) {
      if (Math.hypot(other.x - piece.x, other.z - piece.z) > 28.0) continue;
      if (isInteractiveLightPiece(other.type) && !isManualFlameLightPiece(other.type)) lights += 1;
      if (other.type === 'solar_drip_sprinkler') sprinklers += 1;
    }
    RealAudioEngine.playAction('door_toggle', 0);
    this.savePieces();
    const mode = piece.autoNight ? 'Auto Dusk-to-Dawn' : 'Always On';
    const status = isNightOrDusk ? 'Discharging' : 'Charging';
    return `Solar Rig -> ${mode} (${Math.round(piece.solarBatteryPct ?? 100)}% ${status} · ${lights} Lights, ${sprinklers} Sprinklers in 28m)`;
  }

  public interactWithLight(piece: PlacedBuildPiece): string {
    if (!isInteractiveLightPiece(piece.type)) return '';
    if (piece.type === 'solar_tripod_floodlight') {
      if (piece.lightOn === false) {
        piece.lightOn = true;
        piece.lightMode = 'warm';
      } else if (piece.lightMode !== 'white') {
        piece.lightMode = 'white';
      } else {
        piece.lightOn = false;
      }
      RealAudioEngine.playAction('door_toggle', 0);
      this.savePieces();
      return !piece.lightOn
        ? 'Solar Floodlight switched OFF'
        : piece.lightMode === 'white'
          ? 'Solar Floodlight -> Cool White Workbeam'
          : 'Solar Floodlight -> Warm Amber Glow';
    }
    piece.lightOn = piece.lightOn === false ? true : false;
    RealAudioEngine.playAction(isManualFlameLightPiece(piece.type) ? 'build_place' : 'door_toggle', 0);
    this.savePieces();
    const nm = BUILD_PIECE_BY_ID[piece.type]?.shortName ?? 'Light';
    if (isManualFlameLightPiece(piece.type)) {
      return piece.lightOn ? `${nm} lit (Warm Candle / Firelight)!` : `${nm} extinguished`;
    }
    return `${nm} switched ${piece.lightOn ? 'ON' : 'OFF'}`;
  }

  public interactWithCompostBin(
    piece: PlacedBuildPiece,
    inventory: Record<string, number>,
    herbsCount: number,
    consumeHerbsFn: (n: number) => boolean
  ): { changed: boolean; message: string } {
    if (piece.type !== 'timber_compost_bin') return { changed: false, message: '' };
    const ready = Math.floor(piece.fertilizerReady ?? 0);
    if (ready > 0) {
      inventory.paleo_fertilizer = (inventory.paleo_fertilizer ?? 0) + ready;
      piece.fertilizerReady = 0;
      RealAudioEngine.playAction('fossil_chime', 0);
      this.savePieces();
      return {
        changed: true,
        message: `Collected +${ready} Paleo-Fertilizer! Apply [E] on any planted plot for 2× growth & bonus yield.`,
      };
    }
    const queued = Math.floor(piece.compostCount ?? 0);
    if (queued >= 5) {
      const rem = piece.compostStartedAt
        ? Math.max(1, Math.ceil(35 - (Date.now() - piece.compostStartedAt) * 0.001))
        : 20;
      return {
        changed: false,
        message: `Compost Bin full (${queued}/5 organics processing · next Paleo-Fertilizer in ~${rem}s)`,
      };
    }
    let loadedLabel = '';
    if ((inventory.plant_fiber ?? 0) >= 2) {
      inventory.plant_fiber -= 2;
      loadedLabel = '2 Plant Fiber';
    } else if (herbsCount >= 2 && consumeHerbsFn(2)) {
      loadedLabel = '2 Herbs';
    } else if ((inventory.stick ?? 0) >= 2) {
      inventory.stick -= 2;
      loadedLabel = '2 Sticks';
    } else {
      return {
        changed: false,
        message: 'Need 2 Plant Fiber, 2 Herbs, or 2 Sticks to load into the Compost Bin!',
      };
    }
    piece.compostCount = queued + 1;
    if (!piece.compostStartedAt) piece.compostStartedAt = Date.now();
    this.emitBuildDust(piece.x, piece.y + 0.65, piece.z, 6);
    RealAudioEngine.playAction('build_place', 0);
    this.savePieces();
    return {
      changed: true,
      message: `Added ${loadedLabel} to Compost Bin (${piece.compostCount}/5 · Paleo-Fertilizer ready in 35s)`,
    };
  }

  public interactWithRainBarrel(piece: PlacedBuildPiece): { waterUnits: number; message: string } {
    if (piece.type !== 'rainwater_catcher_barrel') return { waterUnits: 0, message: '' };
    const avail = Math.floor(piece.barrelWater ?? 0);
    if (avail <= 0) {
      return {
        waterUnits: 0,
        message: 'Rainwater Barrel is refilling passively (collects 3× faster during rain!)',
      };
    }
    const taken = Math.min(avail, 2);
    piece.barrelWater = Math.max(0, (piece.barrelWater ?? 0) - taken);
    RealAudioEngine.playAction('door_toggle', 0);
    this.savePieces();
    return {
      waterUnits: taken,
      message: `Drew clean rainwater (+${taken * 24}% Hydration · ${Math.floor(piece.barrelWater)}/10 H₂O left in barrel)`,
    };
  }

  public setStorageContainerOpen(pieceId: string, open: boolean): void {
    const p = this.pieces.get(pieceId);
    if (!p || !p.lidPivot) return;
    if (p.isOpen === open && !this.activeAnimatedStorageIds.has(pieceId)) return;
    p.isOpen = open;
    this.activeAnimatedStorageIds.add(pieceId);
    RealAudioEngine.playAction('door_toggle', 0);
  }

  public interactWithGardenPlot(
    piece: PlacedBuildPiece,
    inventory: Record<string, number>,
    consumeWaterFn: () => boolean,
    isRaining: boolean,
    isCoolOrWet = false
  ): {
    changed: boolean;
    message: string;
    harvest?: {
      berries: number;
      herbs: number;
      ginkgoNuts: number;
      cycadHeart: number;
      lotusRoot: number;
      plantFiber: number;
      stick: number;
      seedKey:
        | 'lovellea_seeds'
        | 'fern_spores'
        | 'horsetail_shoots'
        | 'ginkgo_seeds'
        | 'cycad_bulb'
        | 'lotus_tuber'
        | 'podocarp_cutting';
      seedCount: number;
    };
  } {
    if (!isFarmPlotPiece(piece.type)) {
      return { changed: false, message: '' };
    }
    const stage = piece.growthStage ?? 0;

    // 1. Empty -> Plant compatible Cretaceous seeds/spores for this planter tier
    if (stage === 0 || !piece.cropType) {
      type SeedChoice = {
        crop: FarmCropType;
        key:
          | 'lovellea_seeds'
          | 'fern_spores'
          | 'horsetail_shoots'
          | 'ginkgo_seeds'
          | 'cycad_bulb'
          | 'lotus_tuber'
          | 'podocarp_cutting';
        label: string;
      };
      const priority: SeedChoice[] =
        piece.type === 'deep_orchard_planter' || piece.type === 'boreal_sapling_planter'
          ? [
              { crop: 'ginkgo', key: 'ginkgo_seeds', label: 'Ginkgo Seeds' },
              { crop: 'podocarp', key: 'podocarp_cutting', label: 'Podocarp Cutting' },
              { crop: 'cycad', key: 'cycad_bulb', label: 'Cycad Bulb' },
              { crop: 'lovellea', key: 'lovellea_seeds', label: 'Lovellea Berry Seeds' },
            ]
          : piece.type === 'aquatic_hydro_trough'
            ? [
                { crop: 'lotus', key: 'lotus_tuber', label: 'Nelumbites Lotus Tuber' },
                { crop: 'horsetail', key: 'horsetail_shoots', label: 'Horsetail Shoots' },
              ]
            : [
                { crop: 'podocarp', key: 'podocarp_cutting', label: 'Podocarp Cutting' },
                { crop: 'lovellea', key: 'lovellea_seeds', label: 'Lovellea Berry Seeds' },
                { crop: 'fern', key: 'fern_spores', label: 'Cretaceous Fern Spores' },
                { crop: 'horsetail', key: 'horsetail_shoots', label: 'Horsetail Shoots' },
              ];

      let chosen: SeedChoice | null = null;
      for (const cand of priority) {
        if ((inventory[cand.key] ?? 0) > 0) {
          chosen = cand;
          break;
        }
      }
      if (!chosen) {
        const hint =
          piece.type === 'deep_orchard_planter' || piece.type === 'boreal_sapling_planter'
            ? 'Gather wild Ginkgo, Cycad, or Podocarp flora for Orchard/Boreal seeds!'
            : piece.type === 'aquatic_hydro_trough'
              ? 'Gather wetland Horsetails or aquatic flora for Lotus Tubers & Horsetail Shoots!'
              : 'Gather wild Cretaceous plants for Seeds, Spores, or Podocarp Cuttings!';
        return { changed: false, message: hint };
      }
      inventory[chosen.key] = Math.max(0, (inventory[chosen.key] ?? 0) - 1);
      piece.cropType = chosen.crop;
      piece.growthStage = 1;
      piece.watered = piece.type === 'aquatic_hydro_trough' || isRaining;
      piece.fertilized = false;
      piece.plantedAt = Date.now();
      this.refreshGardenPlotVisuals(piece);
      this.emitBuildDust(piece.x, piece.y + 0.42, piece.z, 8);
      RealAudioEngine.playAction('build_place', 0);
      this.savePieces();
      return {
        changed: true,
        message:
          piece.type === 'aquatic_hydro_trough'
            ? `Planted ${chosen.label} in Hydro-Trough (Auto-Watered!)`
            : isRaining
              ? `Planted ${chosen.label} (Auto-watered by rain!)`
              : `Planted ${chosen.label} — press [E] with H₂O or use a Solar Sprinkler to grow`,
      };
    }

    // 2. Harvestable (Stage 3)
    if (stage >= 3) {
      const crop = piece.cropType;
      const borealBonus = piece.type === 'boreal_sapling_planter' ? 1 : 0;
      const bonus = (piece.fertilized ? 1 : 0) + borealBonus;
      const podoWeatherBonus = crop === 'podocarp' && (isRaining || isCoolOrWet) ? 1 : 0;
      piece.cropType = null;
      piece.growthStage = 0;
      piece.watered = piece.type === 'aquatic_hydro_trough';
      piece.fertilized = false;
      piece.plantedAt = undefined;
      this.refreshGardenPlotVisuals(piece);
      this.emitBuildDust(piece.x, piece.y + 0.50, piece.z, 10);
      RealAudioEngine.playAction('fossil_chime', 0);
      this.savePieces();

      const fertNote =
        piece.fertilized && borealBonus > 0
          ? ' (Fertilizer + Cold-Frame Bonus!)'
          : borealBonus > 0
            ? ' (Cold-Frame Bonus!)'
            : bonus > 0
              ? ' (Fertilizer Bonus!)'
              : '';
      if (crop === 'ginkgo') {
        return {
          changed: true,
          message: `Harvested Ginkgo Sapling (+${3 + bonus} Ginkgo Nuts, +${2 + bonus} Sticks, +2 Ginkgo Seeds)${fertNote}!`,
          harvest: { berries: 0, herbs: 0, ginkgoNuts: 3 + bonus, cycadHeart: 0, lotusRoot: 0, plantFiber: 0, stick: 2 + bonus, seedKey: 'ginkgo_seeds', seedCount: 2 },
        };
      }
      if (crop === 'cycad') {
        return {
          changed: true,
          message: `Harvested Cycad Rosette (+${2 + bonus} Cycad Heart, +${3 + bonus} Fiber, +2 Cycad Bulbs)${fertNote}!`,
          harvest: { berries: 0, herbs: 0, ginkgoNuts: 0, cycadHeart: 2 + bonus, lotusRoot: 0, plantFiber: 3 + bonus, stick: 0, seedKey: 'cycad_bulb', seedCount: 2 },
        };
      }
      if (crop === 'lotus') {
        return {
          changed: true,
          message: `Harvested Nelumbites Lotus (+${2 + bonus} Lotus Root, +${2 + bonus} Herbs, +2 Lotus Tubers)${fertNote}!`,
          harvest: { berries: 0, herbs: 2 + bonus, ginkgoNuts: 0, cycadHeart: 0, lotusRoot: 2 + bonus, plantFiber: 0, stick: 0, seedKey: 'lotus_tuber', seedCount: 2 },
        };
      }
      if (crop === 'podocarp') {
        const extra = bonus + podoWeatherBonus;
        return {
          changed: true,
          message: `Harvested Podocarp Shrub (+${3 + extra} Berries, +${2 + bonus} Herbs, +2 Cuttings)${podoWeatherBonus > 0 ? ' (Cool/Rain Bonus!)' : fertNote}!`,
          harvest: { berries: 3 + extra, herbs: 2 + bonus, ginkgoNuts: 0, cycadHeart: 0, lotusRoot: 0, plantFiber: 1, stick: 1, seedKey: 'podocarp_cutting', seedCount: 2 },
        };
      }
      if (crop === 'lovellea') {
        return {
          changed: true,
          message: `Harvested Lovellea Berries (+${3 + bonus} Berries, +${2 + bonus} Fiber, +1 Lovellea Seed)${fertNote}!`,
          harvest: { berries: 3 + bonus, herbs: 0, ginkgoNuts: 0, cycadHeart: 0, lotusRoot: 0, plantFiber: 2 + bonus, stick: 0, seedKey: 'lovellea_seeds', seedCount: 1 },
        };
      }
      if (crop === 'fern') {
        return {
          changed: true,
          message: `Harvested Cretaceous Ferns (+${4 + bonus} Fiber, +1 Herbs, +2 Fern Spores)${fertNote}!`,
          harvest: { berries: 0, herbs: 1, ginkgoNuts: 0, cycadHeart: 0, lotusRoot: 0, plantFiber: 4 + bonus, stick: 0, seedKey: 'fern_spores', seedCount: 2 },
        };
      }
      return {
        changed: true,
        message: `Harvested Cretaceous Horsetails (+${5 + bonus} Fiber, +2 Horsetail Shoots)${fertNote}!`,
        harvest: { berries: 0, herbs: 0, ginkgoNuts: 0, cycadHeart: 0, lotusRoot: 0, plantFiber: 5 + bonus, stick: 0, seedKey: 'horsetail_shoots', seedCount: 2 },
      };
    }

    // 3. Stage 1-2 & needs water
    if (!piece.watered && piece.type !== 'aquatic_hydro_trough') {
      if (isRaining || consumeWaterFn()) {
        piece.watered = true;
        piece.plantedAt = Date.now();
        this.refreshGardenPlotVisuals(piece);
        RealAudioEngine.playAction('door_toggle', 0);
        this.savePieces();
        return {
          changed: true,
          message: 'Watered Plot — Cretaceous crops are growing!',
        };
      }
      return {
        changed: false,
        message: 'Need clean H₂O (Canteen / Rain Barrel / Solar Sprinkler) to water crops!',
      };
    }

    // 4. Watered Stage 1-2 & unfertilized -> Apply Paleo-Fertilizer if carried!
    if (!piece.fertilized && (inventory.paleo_fertilizer ?? 0) > 0) {
      inventory.paleo_fertilizer -= 1;
      piece.fertilized = true;
      this.refreshGardenPlotVisuals(piece);
      this.emitBuildDust(piece.x, piece.y + 0.42, piece.z, 8);
      RealAudioEngine.playAction('build_place', 0);
      this.savePieces();
      return {
        changed: true,
        message: 'Applied Paleo-Fertilizer! Soil enriched -> 2× growth speed & bonus harvest yield!',
      };
    }

    const inDome = this.isInsideBioDome(piece.x, piece.y, piece.z);
    const borealMult = piece.type === 'boreal_sapling_planter' ? 0.75 : 1.0;
    const stageDur = (piece.fertilized ? 22.5 : 45) * (inDome ? 0.5 : 1.0) * borealMult;
    const secsLeft = piece.plantedAt
      ? Math.max(1, Math.ceil(stageDur - (Date.now() - piece.plantedAt) * 0.001))
      : Math.ceil(stageDur * 0.5);
    return {
      changed: false,
      message: `Crop is thriving (Stage ${stage}/3${inDome ? ' · Bio-Dome 2×' : ''}${piece.type === 'boreal_sapling_planter' ? ' · Cold-Frame +25%' : ''}${piece.fertilized ? ' · Fertilized 2×' : ''} · next stage in ~${secsLeft}s)`,
    };
  }

  public collectFishTrap(
    piece: PlacedBuildPiece,
    inventory: Record<string, number>
  ): { collected: number; message: string } {
    if (!isFishTrapPiece(piece.type)) return { collected: 0, message: '' };
    const bag = piece.caughtFishItems ?? {};
    let total = 0;
    const parts: string[] = [];
    const FISH_NAMES: Record<string, string> = {
      fishMetaceratodus: 'Lungfish',
      fishKoonwarria: 'Koonwarria',
      fishBelonostomus: 'Needle-Gar',
      fishFlindersichthys: 'Flindersichthys',
      rawFish: 'Billabong Perch',
      rawClams: 'River Clams',
      fossil_bone: 'Fossil Bone',
    };
    for (const [k, v] of Object.entries(bag)) {
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
        const qty = Math.floor(v);
        inventory[k] = (inventory[k] ?? 0) + qty;
        total += qty;
        parts.push(`+${qty} ${FISH_NAMES[k] ?? k}`);
      }
    }
    if (total === 0) {
      return {
        collected: 0,
        message: `${BUILD_PIECE_BY_ID[piece.type]?.shortName ?? 'Trap'} is set — passive catches arrive every ~22s.`,
      };
    }
    piece.caughtFishItems = {};
    piece.trapLastCatchAt = Date.now();
    RealAudioEngine.playAction('build_place', 0);
    this.savePieces();
    return {
      collected: total,
      message: `Collected ${BUILD_PIECE_BY_ID[piece.type]?.shortName ?? 'Fish Trap'}: ${parts.join(', ')}`,
    };
  }

  public rearmJawTrap(piece: PlacedBuildPiece): { rearmed: boolean; message: string } {
    if (piece.type !== 'ore_jaw_trap' && piece.type !== 'rebar_snap_clamp_trap') {
      return { rearmed: false, message: '' };
    }
    piece.trapArmed = true;
    if (piece.trapArmedGroup) piece.trapArmedGroup.visible = true;
    if (piece.trapSprungGroup) piece.trapSprungGroup.visible = false;
    RealAudioEngine.playAction('build_place', 0);
    this.savePieces();
    return {
      rearmed: true,
      message:
        piece.type === 'rebar_snap_clamp_trap'
          ? 'Re-armed Rebar Snap-Clamp Trap!'
          : 'Re-armed Ore Jaw Trap!',
    };
  }

  public interactWithDnaSequencer(
    piece: PlacedBuildPiece,
    inventory: Record<string, number>,
    grantKitFn: (kitId: string, qty: number) => void
  ): { changed: boolean; message: string } {
    if (piece.type !== 'dna_sequencer_bench') return { changed: false, message: '' };
    const resin = inventory.amber_resin ?? 0;
    const bone = inventory.fossil_bone ?? 0;
    const venom = inventory.venom_gland ?? 0;
    const chitin = inventory.chitin_shell ?? 0;
    const fiber = inventory.plant_fiber ?? 0;

    if (venom >= 1 && resin >= 1 && chitin >= 1) {
      inventory.venom_gland -= 1;
      inventory.amber_resin -= 1;
      inventory.chitin_shell -= 1;
      grantKitFn('apex_scent_lure', 2);
      grantKitFn('bio_taming_kibble', 1);
      RealAudioEngine.playAction('scanner_lock', 0);
      this.emitBuildDust(piece.x, piece.y + 0.9, piece.z, 8);
      return {
        changed: true,
        message: 'DNA Bench Synthesized +2 Apex Scent Lure & +1 Bio-Taming Kibble (2× Taming Efficiency)!',
      };
    }
    if (resin >= 1 && bone >= 1 && fiber >= 1) {
      inventory.amber_resin -= 1;
      inventory.fossil_bone -= 1;
      inventory.plant_fiber -= 1;
      grantKitFn('bio_taming_kibble', 2);
      RealAudioEngine.playAction('scanner_lock', 0);
      this.emitBuildDust(piece.x, piece.y + 0.9, piece.z, 8);
      return {
        changed: true,
        message: 'DNA Bench Synthesized +2 Bio-Taming Kibble (2× Taming & Calming Efficiency)!',
      };
    }
    return {
      changed: false,
      message: 'Need 1 Amber Resin + 1 Fossil Bone + 1 Fiber (or 1 Venom + 1 Chitin + 1 Amber Resin) to sequence!',
    };
  }

  public interactWithConiferCuringRack(
    piece: PlacedBuildPiece,
    inventory: Record<string, number>
  ): { changed: boolean; message: string } {
    if (piece.type !== 'conifer_curing_rack') return { changed: false, message: '' };
    const seeds = inventory.ginkgo_seeds ?? 0;
    const stick = inventory.stick ?? 0;
    const bark = inventory.cedar_shingle_bark ?? 0;
    const thatch = inventory.czekanowskia_thatch ?? 0;
    const fiber = inventory.plant_fiber ?? 0;

    if (seeds >= 2 && stick >= 1) {
      inventory.ginkgo_seeds -= 2;
      inventory.stick -= 1;
      inventory.ginkgo_nut_oil = (inventory.ginkgo_nut_oil ?? 0) + 2;
      RealAudioEngine.playAction('build_place', 0);
      this.emitBuildDust(piece.x, piece.y + 0.75, piece.z, 8);
      return {
        changed: true,
        message: 'Curing Rack pressed 2 Ginkgo Seeds + 1 Stick -> +2 Ginkgo Nut Oil!',
      };
    }
    if (bark >= 2 && thatch >= 2) {
      inventory.cedar_shingle_bark -= 2;
      inventory.czekanowskia_thatch -= 2;
      inventory.amber_resin = (inventory.amber_resin ?? 0) + 2;
      inventory.ginkgo_nut_oil = (inventory.ginkgo_nut_oil ?? 0) + 1;
      RealAudioEngine.playAction('fossil_chime', 0);
      this.emitBuildDust(piece.x, piece.y + 0.75, piece.z, 8);
      return {
        changed: true,
        message: 'Curing Rack rendered 2 Cedar Bark + 2 Thatch -> +2 Amber Resin & +1 Ginkgo Nut Oil!',
      };
    }
    if (seeds >= 1 && fiber >= 1) {
      inventory.ginkgo_seeds -= 1;
      inventory.plant_fiber -= 1;
      inventory.ginkgo_nut_oil = (inventory.ginkgo_nut_oil ?? 0) + 1;
      RealAudioEngine.playAction('build_place', 0);
      this.emitBuildDust(piece.x, piece.y + 0.75, piece.z, 6);
      return {
        changed: true,
        message: 'Curing Rack cold-pressed 1 Ginkgo Seed + 1 Fiber -> +1 Ginkgo Nut Oil!',
      };
    }
    return {
      changed: false,
      message: 'Need 2 Ginkgo Seeds + 1 Stick (or 2 Cedar Bark + 2 Czekanowskia Thatch) to press Oil & Resin!',
    };
  }

  private _floodlightCache: Array<{ x: number; z: number; radius: number }> = [];
  private _ambushObstacleCache: Array<{
    x: number;
    z: number;
    radius: number;
    kind: 'gate' | 'barricade' | 'trap';
  }> = [];

  public getActiveRepellentBeacons(): Array<{ x: number; z: number; radius: number }> {
    const out: Array<{ x: number; z: number; radius: number }> = [];
    for (const p of this.pieces.values()) {
      if (p.type === 'sonic_repellent_beacon') {
        out.push({ x: p.x, z: p.z, radius: 22.0 });
      }
    }
    return out;
  }

  public getActiveFloodlights(): Array<{ x: number; z: number; radius: number }> {
    this._floodlightCache.length = 0;
    for (const p of this.pieces.values()) {
      if (p.lightOn === false) continue;
      if (p.type === 'solar_tripod_floodlight') {
        this._floodlightCache.push({ x: p.x, z: p.z, radius: 26.0 });
      } else if (p.type === 'iron_fire_brazier') {
        this._floodlightCache.push({ x: p.x, z: p.z, radius: 18.0 });
      } else if (p.type === 'field_lantern_post') {
        this._floodlightCache.push({ x: p.x, z: p.z, radius: 14.0 });
      }
    }
    return this._floodlightCache;
  }

  public getAmbushPerimeterObstacles(): Array<{
    x: number;
    z: number;
    radius: number;
    kind: 'gate' | 'barricade' | 'trap';
  }> {
    this._ambushObstacleCache.length = 0;
    for (const p of this.pieces.values()) {
      if (
        (p.type === 'fort_gatehouse' || p.type === 'double_paddock_gate') &&
        !p.isOpen
      ) {
        this._ambushObstacleCache.push({ x: p.x, z: p.z, radius: 4.5, kind: 'gate' });
      } else if (p.type === 'spike_barricade' || p.type === 'rebar_razor_barricade') {
        this._ambushObstacleCache.push({ x: p.x, z: p.z, radius: 2.2, kind: 'barricade' });
      } else if (
        (p.type === 'ore_jaw_trap' || p.type === 'rebar_snap_clamp_trap') &&
        p.trapArmed !== false
      ) {
        this._ambushObstacleCache.push({ x: p.x, z: p.z, radius: 1.8, kind: 'trap' });
      }
    }
    return this._ambushObstacleCache;
  }

  public evaluateDefenseTraps(
    dt: number,
    spawner: {
      getActiveCreatures: () => Array<{ state: { id: string; isDead?: boolean; position: { x: number; y: number; z: number }; species: { diet: string; habitat: string; name: string }; staggerTimer?: number } }>;
      applyPlayerWeaponDamage: (
        creatureId: string,
        damage: number,
        attackerPos: THREE.Vector3,
        knockStrength: number,
        options?: { applyBleed?: boolean; applyStagger?: boolean; armorPiercing?: boolean }
      ) => { hit: boolean; killed: boolean; creatureName?: string };
    },
    onTrapToast?: (message: string) => void
  ): void {
    // Decay per-creature spike cooldowns
    for (const [cid, rem] of this.spikeCooldownByCreature.entries()) {
      const next = rem - dt;
      if (next <= 0) this.spikeCooldownByCreature.delete(cid);
      else this.spikeCooldownByCreature.set(cid, next);
    }
    // Decay per-pylon arc cooldowns
    for (const [pid, rem] of this.pylonCooldownByPylon.entries()) {
      const next = rem - dt;
      if (next <= 0) this.pylonCooldownByPylon.delete(pid);
      else this.pylonCooldownByPylon.set(pid, next);
    }

    let hasTraps = false;
    for (const p of this.pieces.values()) {
      if (
        p.type === 'spike_barricade' ||
        p.type === 'rebar_razor_barricade' ||
        p.type === 'crystal_thermal_pylon' ||
        ((p.type === 'ore_jaw_trap' || p.type === 'rebar_snap_clamp_trap') && p.trapArmed !== false)
      ) {
        hasTraps = true;
        break;
      }
    }
    if (!hasTraps) return;

    const creatures = spawner.getActiveCreatures();
    for (let i = 0; i < creatures.length; i++) {
      const st = creatures[i].state;
      // STRICT: ONLY hostile carnivores trigger Defense Traps & Pylons (peaceful creatures untouched!)
      if (st.isDead || st.species.diet !== 'carnivore' || st.species.habitat !== 'terrestrial') continue;

      for (const p of this.pieces.values()) {
        const d = Math.hypot(st.position.x - p.x, st.position.z - p.z);
        if ((p.type === 'spike_barricade' || p.type === 'rebar_razor_barricade') && d < (p.type === 'rebar_razor_barricade' ? 1.95 : 1.85)) {
          if (this.spikeCooldownByCreature.has(st.id)) continue;
          const isRebar = p.type === 'rebar_razor_barricade';
          this.spikeCooldownByCreature.set(st.id, isRebar ? 1.10 : 1.25);
          _trapOrigin.set(p.x, p.y + 0.5, p.z);
          const dmg = isRebar ? 38 : 22;
          const res = spawner.applyPlayerWeaponDamage(st.id, dmg, _trapOrigin, isRebar ? 9.0 : 7.5, {
            applyBleed: true,
            applyStagger: true,
            armorPiercing: isRebar,
          });
          if (res.hit) {
            st.staggerTimer = Math.max(st.staggerTimer ?? 0, isRebar ? 1.05 : 0.75);
            this.emitBuildDust(st.position.x, st.position.y + 0.5, st.position.z, 8);
            RealAudioEngine.playAction('stone_pierce', 0);
            onTrapToast?.(`${isRebar ? 'Rebar Razor Barricade' : 'Spike Barricade'} repelled ${st.species.name} (-${dmg} HP)!`);
          }
        } else if (
          (p.type === 'ore_jaw_trap' || p.type === 'rebar_snap_clamp_trap') &&
          p.trapArmed !== false &&
          d < (p.type === 'rebar_snap_clamp_trap' ? 1.65 : 1.55)
        ) {
          const isRebar = p.type === 'rebar_snap_clamp_trap';
          const dmg = isRebar ? 85 : 45;
          const stunSec = isRebar ? 7.0 : 5.0;
          p.trapArmed = false;
          if (p.trapArmedGroup) p.trapArmedGroup.visible = false;
          if (p.trapSprungGroup) p.trapSprungGroup.visible = true;
          this.savePieces();
          _trapOrigin.set(p.x, p.y + 0.3, p.z);
          const res = spawner.applyPlayerWeaponDamage(st.id, dmg, _trapOrigin, 1.2, {
            applyBleed: true,
            applyStagger: true,
            armorPiercing: true,
          });
          if (res.hit) {
            st.staggerTimer = Math.max(st.staggerTimer ?? 0, stunSec);
            this.emitBuildDust(p.x, p.y + 0.35, p.z, 12);
            RealAudioEngine.playAction('stone_pierce', 0);
            const label = isRebar ? 'Rebar Snap-Clamp Trap' : 'Ore Jaw Trap';
            onTrapToast?.(
              res.killed
                ? `${label} neutralized ${st.species.name}!`
                : `${label} snared ${st.species.name} (-${dmg} HP · Immobilized ${stunSec}s)!`
            );
          }
          break;
        } else if (p.type === 'crystal_thermal_pylon' && d <= 14.0 && !this.pylonCooldownByPylon.has(p.id)) {
          this.pylonCooldownByPylon.set(p.id, 1.8);
          _trapOrigin.set(p.x, p.y + 2.05, p.z);
          const res = spawner.applyPlayerWeaponDamage(st.id, 26, _trapOrigin, 3.6, {
            applyBleed: false,
            applyStagger: true,
            armorPiercing: true,
          });
          if (res.hit) {
            st.staggerTimer = Math.max(st.staggerTimer ?? 0, 0.45);
            if (p.pylonArcMesh) {
              // Orient pooled thermal arc beam from local pylon crystal tip toward target carnivore
              _arcDir.set(st.position.x - p.x, st.position.y + 0.8 - (p.y + 2.05), st.position.z - p.z);
              const arcLen = Math.max(0.5, _arcDir.length());
              _arcDir.multiplyScalar(1 / arcLen);
              const localYaw = Math.atan2(_arcDir.x, _arcDir.z) - p.rotSteps * (Math.PI * 0.5);
              const horiz = Math.hypot(_arcDir.x, _arcDir.z);
              const pitch = -Math.atan2(_arcDir.y, Math.max(0.001, horiz));
              p.pylonArcMesh.position.set(0, 2.05, 0);
              p.pylonArcMesh.rotation.set(pitch, localYaw, 0, 'YXZ');
              p.pylonArcMesh.scale.set(1, 1, arcLen);
              p.pylonArcMesh.visible = true;
              p.pylonArcTimer = 0.24;
            }
            this.emitBuildDust(st.position.x, st.position.y + 0.8, st.position.z, 6);
            RealAudioEngine.playAction('stone_pierce', 0);
            onTrapToast?.(
              res.killed
                ? `Crystal Thermal-Arc Pylon felled ${st.species.name}!`
                : `Thermal-Arc Pylon zapped ${st.species.name} (-26 HP)!`
            );
          }
        }
      }
    }
  }

  public getStorageContainerSnapshot(pieceId: string): {
    id: string;
    type: BuildPieceId;
    containerName: string;
    label: string;
    categoryTag: ChestCategoryTag;
    capacity: number;
    storageItems: Record<string, number>;
  } | null {
    const p = this.pieces.get(pieceId);
    if (!p || !isStorageContainerPiece(p.type)) return null;
    return {
      id: p.id,
      type: p.type,
      containerName: getDefaultStorageLabel(p.type),
      label: p.label ?? '',
      categoryTag: p.categoryTag ?? 'all',
      capacity: getStorageCapacity(p.type),
      storageItems: { ...(p.storageItems ?? {}) },
    };
  }

  public updateStorageContainer(
    pieceId: string,
    updates: { label?: string; categoryTag?: ChestCategoryTag; storageItems?: Record<string, number> }
  ): boolean {
    const p = this.pieces.get(pieceId);
    if (!p || !isStorageContainerPiece(p.type)) return false;
    if (updates.label !== undefined) {
      const cleaned = updates.label.trim().slice(0, 32);
      p.label = cleaned.length > 0 ? cleaned : undefined;
    }
    if (updates.categoryTag !== undefined) {
      p.categoryTag = updates.categoryTag;
    }
    if (updates.storageItems !== undefined) {
      const next: Record<string, number> = {};
      for (const [k, v] of Object.entries(updates.storageItems)) {
        if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
          next[k] = Math.floor(v);
        }
      }
      p.storageItems = next;
    }
    this.savePieces();
    return true;
  }

  /**
   * Smart Base Storage Network (~18m radius):
   * Aggregates all item quantities across nearby placed storage containers.
   */
  public getNearbyStorageTotals(
    pos: { x: number; y: number; z: number },
    radius = 18.0
  ): { totals: Record<string, number>; chestCount: number } {
    const totals: Record<string, number> = {};
    let chestCount = 0;
    const rSq = radius * radius;
    for (const p of this.pieces.values()) {
      if (!isStorageContainerPiece(p.type)) continue;
      const dx = p.x - pos.x;
      const dz = p.z - pos.z;
      if (dx * dx + dz * dz > rSq) continue;
      chestCount++;
      if (p.storageItems) {
        for (const [k, v] of Object.entries(p.storageItems)) {
          if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
            totals[k] = (totals[k] || 0) + Math.floor(v);
          }
        }
      }
    }
    return { totals, chestCount };
  }

  /**
   * Deducts `amount` of `itemId` from nearby placed storage chests (~18m radius).
   * Returns total units actually consumed and persists updated chests cleanly.
   */
  public consumeFromNearbyStorage(
    pos: { x: number; y: number; z: number },
    itemId: string,
    amount: number,
    radius = 18.0
  ): number {
    if (amount <= 0) return 0;
    let remaining = amount;
    let consumed = 0;
    let dirty = false;
    const rSq = radius * radius;
    for (const p of this.pieces.values()) {
      if (remaining <= 0) break;
      if (!isStorageContainerPiece(p.type) || !p.storageItems) continue;
      const dx = p.x - pos.x;
      const dz = p.z - pos.z;
      if (dx * dx + dz * dz > rSq) continue;
      const have = Math.floor(p.storageItems[itemId] || 0);
      if (have <= 0) continue;
      const take = Math.min(have, remaining);
      const next = have - take;
      if (next <= 0) {
        delete p.storageItems[itemId];
      } else {
        p.storageItems[itemId] = next;
      }
      remaining -= take;
      consumed += take;
      dirty = true;
    }
    if (dirty) {
      this.savePieces();
    }
    return consumed;
  }

  /**
   * 1-Click Quick-Stack to nearby Base Storage Chests (~18m radius).
   * Routes items into chests that EITHER already contain a stack of that item OR have a matching Category Tag!
   */
  public quickStackToNearbyChests(
    pos: { x: number; y: number; z: number },
    sourceItems: Record<string, number>,
    takeFromSource: (itemId: string, qty: number) => boolean,
    radius = 18.0
  ): { movedTotal: number; stacksMoved: number; chestsUsed: number } {
    const rSq = radius * radius;
    const chests: PlacedBuildPiece[] = [];
    for (const p of this.pieces.values()) {
      if (!isStorageContainerPiece(p.type)) continue;
      const dx = p.x - pos.x;
      const dz = p.z - pos.z;
      if (dx * dx + dz * dz <= rSq) {
        if (!p.storageItems) p.storageItems = {};
        chests.push(p);
      }
    }
    if (chests.length === 0) {
      return { movedTotal: 0, stacksMoved: 0, chestsUsed: 0 };
    }

    let movedTotal = 0;
    let stacksMoved = 0;
    const touchedChests = new Set<string>();

    // Pass 1: match existing stacks in chests first, Pass 2: match chests with a specific assigned Category Tag
    for (const [itemId, rawQty] of Object.entries(sourceItems)) {
      const qty = Math.floor(rawQty || 0);
      if (qty <= 0) continue;

      let targetChest: PlacedBuildPiece | null = null;
      // Pass 1: existing stack
      for (const c of chests) {
        if ((c.storageItems?.[itemId] ?? 0) > 0) {
          targetChest = c;
          break;
        }
      }
      // Pass 2: matching specific categoryTag with available slot
      if (!targetChest) {
        for (const c of chests) {
          const tag = c.categoryTag ?? 'all';
          if (tag === 'all') continue;
          if (!itemMatchesChestCategory(itemId, tag)) continue;
          const cap = getStorageCapacity(c.type);
          const usedSlots = Object.values(c.storageItems ?? {}).filter((v) => v > 0).length;
          if (usedSlots < cap) {
            targetChest = c;
            break;
          }
        }
      }

      if (targetChest && targetChest.storageItems) {
        if (takeFromSource(itemId, qty)) {
          targetChest.storageItems[itemId] = (targetChest.storageItems[itemId] ?? 0) + qty;
          movedTotal += qty;
          stacksMoved += 1;
          touchedChests.add(targetChest.id);
        }
      }
    }

    if (movedTotal > 0) {
      this.savePieces();
    }
    return { movedTotal, stacksMoved, chestsUsed: touchedChests.size };
  }

  /**
   * Returns true if (x, y, z) sits inside a Bio-Dome Greenhouse enclosure or glass-lit lab-steel greenhouse room.
   */
  public isInsideBioDome(x: number, y: number, z: number): boolean {
    let hasLabRoof = false;
    let hasGlassWindow = false;
    for (const p of this.pieces.values()) {
      const d = Math.hypot(p.x - x, p.z - z);
      if (p.type === 'bio_dome_greenhouse' && d <= 4.8 && Math.abs(p.y - y) <= 3.4) {
        return true;
      }
      if (
        (p.type === 'flat_deck_roof' || p.type === 'sloped_roof' || p.type === 'rebar_sandstone_roof') &&
        (p.tier === 'lab_steel' || p.type === 'rebar_sandstone_roof') &&
        d <= 3.6 &&
        p.y >= y + 1.0 &&
        p.y <= y + 5.2
      ) {
        hasLabRoof = true;
      }
      if (
        (p.type === 'window_wall' || p.type === 'rebar_reinforced_window' || p.type === 'castle_opal_lancet_window') &&
        d <= 4.2 &&
        Math.abs(p.y - y) <= 2.6
      ) {
        hasGlassWindow = true;
      }
    }
    return hasLabRoof && hasGlassWindow;
  }

  /**
   * Advances watered Farm Plots, Compost Bins, and Rain Barrels cleanly when the player rests on a Field Bunk.
   */
  public advanceCampAndFarmTimers(hoursAdvanced: number): { cropsAdvanced: number; compostCompleted: number } {
    const safeHours = Math.max(0.5, hoursAdvanced);
    const simulatedSec = safeHours * 18.0; // Each rested in-game hour meaningfully progresses crops & compost
    let cropsAdvanced = 0;
    let compostCompleted = 0;
    let dirty = false;

    for (const p of this.pieces.values()) {
      if (isFarmPlotPiece(p.type) && p.cropType && (p.growthStage ?? 0) >= 1 && (p.growthStage ?? 0) < 3) {
        if (p.watered || p.type === 'aquatic_hydro_trough') {
          const inDome = this.isInsideBioDome(p.x, p.y, p.z);
          const stageDur = (p.fertilized ? 22.5 : 45) * (inDome ? 0.5 : 1.0);
          const stages = Math.floor(simulatedSec / stageDur);
          if (stages > 0) {
            const prev = p.growthStage ?? 1;
            p.growthStage = Math.min(3, prev + stages);
            p.plantedAt = Date.now();
            this.refreshGardenPlotVisuals(p);
            if (p.growthStage > prev) {
              cropsAdvanced++;
              dirty = true;
            }
          }
        }
      } else if (p.type === 'timber_compost_bin' && (p.compostCount ?? 0) > 0) {
        const done = Math.min(p.compostCount ?? 0, Math.floor(simulatedSec / 35));
        if (done > 0) {
          p.compostCount = Math.max(0, (p.compostCount ?? 0) - done);
          p.fertilizerReady = Math.min(12, (p.fertilizerReady ?? 0) + done);
          p.compostStartedAt = p.compostCount > 0 ? Date.now() : undefined;
          compostCompleted += done;
          dirty = true;
        }
      } else if (p.type === 'rainwater_catcher_barrel' && (p.barrelWater ?? 0) < 10) {
        p.barrelWater = Math.min(10, (p.barrelWater ?? 0) + safeHours * 0.45);
        dirty = true;
      }
    }

    if (dirty) {
      this.savePieces();
    }
    return { cropsAdvanced, compostCompleted };
  }

  public toggleDoor(piece: PlacedBuildPiece): boolean {
    if (
      piece.type !== 'doorway' &&
      piece.type !== 'double_paddock_gate' &&
      piece.type !== 'fort_gatehouse' &&
      piece.type !== 'fort_embrasure_wall' &&
      piece.type !== 'rebar_blast_door' &&
      piece.type !== 'rebar_reinforced_window'
    ) {
      return false;
    }
    piece.isOpen = !piece.isOpen;
    const groundY = RealTerrainDEM.getTerrainHeight(piece.x, piece.z);
    const isUpperStory = piece.y > groundY + 2.25;

    if (!isUpperStory && piece.type !== 'fort_embrasure_wall' && piece.type !== 'rebar_reinforced_window') {
      if (piece.type === 'doorway' || piece.type === 'rebar_blast_door') {
        const doorCid = `${piece.id}_door`;
        if (piece.isOpen) {
          CollisionSystem.removeGlobalStaticCollider(doorCid);
        } else {
          CollisionSystem.setGlobalStaticCollider(doorCid, {
            x: piece.x,
            z: piece.z,
            radius: 0.42,
            kind: 'camp_prop',
          });
          if (!piece.colliderIds.includes(doorCid)) piece.colliderIds.push(doorCid);
        }
      } else {
        const alongX = piece.rotSteps % 2 === 0;
        const ux = alongX ? 1 : 0;
        const uz = alongX ? 0 : 1;
        for (const [idx, off] of ([-0.95, 0, 0.95] as const).entries()) {
          const cid = `${piece.id}_door_${idx}`;
          if (piece.isOpen) {
            CollisionSystem.removeGlobalStaticCollider(cid);
          } else {
            CollisionSystem.setGlobalStaticCollider(cid, {
              x: piece.x + ux * off,
              z: piece.z + uz * off,
              radius: 0.50,
              kind: 'camp_prop',
            });
            if (!piece.colliderIds.includes(cid)) piece.colliderIds.push(cid);
          }
        }
      }
    }

    RealAudioEngine.playAction('door_toggle', 0);
    this.savePieces();
    return piece.isOpen;
  }

  public toggleChest(piece: PlacedBuildPiece): boolean {
    if (piece.type !== 'storage_chest') return false;
    piece.isOpen = !piece.isOpen;
    this.activeAnimatedStorageIds.add(piece.id);
    RealAudioEngine.playAction('door_toggle', 0);
    return piece.isOpen;
  }

  public setPedestalTrophy(pieceId: string, trophyId: TrophySpecimenId | null): boolean {
    const piece = this.pieces.get(pieceId);
    if (!piece || piece.type !== 'fossil_trophy_pedestal' || !piece.trophyMount) return false;
    piece.trophyId = trophyId;
    this.populateTrophyMount(piece.trophyMount, trophyId);
    this.savePieces();
    return true;
  }

  public consumeStillWater(piece: PlacedBuildPiece, count: number): number {
    if (piece.type !== 'rain_catcher_still') return 0;
    const avail = Math.floor(piece.waterSips ?? 2);
    const taken = Math.min(avail, count);
    piece.waterSips = Math.max(0, (piece.waterSips ?? 2) - taken);
    this.savePieces();
    return taken;
  }

  public refillStillByBoiling(piece: PlacedBuildPiece): void {
    if (piece.type !== 'rain_catcher_still') return;
    piece.waterSips = 6;
    this.savePieces();
  }

  // =========================================================================
  // WALKABLE FLOORS, STAIR RAMPS, UPPER-STORY WALLS & CAMPFIRE WARMTH
  // =========================================================================
  public getWalkableFloorHeight(x: number, z: number, currentFeetY: number): number | null {
    let bestY: number | null = null;
    const maxStepUp = currentFeetY + 0.78;

    for (const p of this.pieces.values()) {
      if (
        p.type === 'timber_foundation' ||
        p.type === 'stone_foundation' ||
        p.type === 'castle_flagstone_floor' ||
        p.type === 'rebar_foundation_slab' ||
        p.type === 'redwood_swamp_stilt_deck' ||
        p.type === 'flat_deck_roof' ||
        p.type === 'castle_timber_vault_ceiling' ||
        p.type === 'rebar_sandstone_roof' ||
        p.type === 'floating_pontoon'
      ) {
        if (Math.abs(x - p.x) <= 1.08 && Math.abs(z - p.z) <= 1.08) {
          const deckTop =
            p.type === 'flat_deck_roof' ||
            p.type === 'castle_timber_vault_ceiling' ||
            p.type === 'rebar_sandstone_roof'
              ? p.y + 0.24
              : p.y;
          if (deckTop <= maxStepUp && (bestY === null || deckTop > bestY)) {
            bestY = deckTop;
          }
        }
      } else if (p.type === 'vehicle_garage_pad') {
        if (Math.abs(x - p.x) <= 2.02 && Math.abs(z - p.z) <= 2.02) {
          const padTop = p.y + 0.04;
          if (padTop <= maxStepUp && (bestY === null || padTop > bestY)) {
            bestY = padTop;
          }
        }
      } else if (p.type === 'stairs_ramp' || p.type === 'pier_piling_ramp') {
        // Transform (x, z) into stair local space where -Z = top (y), +Z = bottom (y - 1.26)
        const yaw = p.rotSteps * (Math.PI * 0.5);
        const dx = x - p.x;
        const dz = z - p.z;
        const cosY = Math.cos(-yaw);
        const sinY = Math.sin(-yaw);
        const lx = dx * cosY + dz * sinY;
        const lz = -dx * sinY + dz * cosY;
        if (Math.abs(lx) <= 1.04 && lz >= -1.08 && lz <= 1.12) {
          const t = THREE.MathUtils.clamp((lz + 0.92) / 1.84, 0, 1);
          const rampY = p.y - t * (p.type === 'pier_piling_ramp' ? 1.10 : 1.26);
          if (rampY <= maxStepUp && (bestY === null || rampY > bestY)) {
            bestY = rampY;
          }
        }
      } else if (p.type === 'castle_stone_staircase') {
        // Transform (x, z) into stair local space where +Z (+1.0) = bottom (p.y), -Z (-1.0) = top (p.y + WALL_HEIGHT)
        const yaw = p.rotSteps * (Math.PI * 0.5);
        const dx = x - p.x;
        const dz = z - p.z;
        const cosY = Math.cos(-yaw);
        const sinY = Math.sin(-yaw);
        const lx = dx * cosY + dz * sinY;
        const lz = -dx * sinY + dz * cosY;
        if (Math.abs(lx) <= 0.94 && lz >= -1.16 && lz <= 1.16) {
          const t = THREE.MathUtils.clamp((1.04 - lz) / 2.08, 0, 1);
          const stairY = p.y + t * (WALL_HEIGHT + 0.24);
          if (stairY <= maxStepUp && (bestY === null || stairY > bestY)) {
            bestY = stairY;
          }
        }
      } else if (p.type === 'observation_deck' || p.type === 'fort_watchtower') {
        const deckTop = p.y + 2.6;
        // Transform (x, z) into deck local space (+Z = ramp/stair side)
        const yaw = p.rotSteps * (Math.PI * 0.5);
        const dx = x - p.x;
        const dz = z - p.z;
        const cosY = Math.cos(-yaw);
        const sinY = Math.sin(-yaw);
        const lx = dx * cosY + dz * sinY;
        const lz = -dx * sinY + dz * cosY;

        if (Math.abs(lx) <= 1.12 && Math.abs(lz) <= 1.12) {
          if (deckTop <= maxStepUp && (bestY === null || deckTop > bestY)) {
            bestY = deckTop;
          }
        } else if (Math.abs(lx) <= 0.72 && lz >= 1.04 && lz <= 2.90) {
          const t = THREE.MathUtils.clamp((lz - 1.04) / 1.76, 0, 1);
          const rampY = deckTop * (1 - t) + p.y * t;
          if (rampY <= maxStepUp && (bestY === null || rampY > bestY)) {
            bestY = rampY;
          }
        }
      } else if (p.type === 'fort_bastion_pillar') {
        const capTop = p.y + 2.5;
        if (Math.abs(x - p.x) <= 0.78 && Math.abs(z - p.z) <= 0.78) {
          if (capTop <= maxStepUp && (bestY === null || capTop > bestY)) {
            bestY = capTop;
          }
        }
      }
    }

    return bestY;
  }

  public getFloorSurfaceAt(x: number, z: number, currentFeetY: number): 'wood' | 'stone' | 'earth' | null {
    let bestY: number | null = null;
    let bestSurface: 'wood' | 'stone' | 'earth' | null = null;
    const maxStepUp = currentFeetY + 0.78;

    for (const p of this.pieces.values()) {
      if (
        p.type === 'timber_foundation' ||
        p.type === 'stone_foundation' ||
        p.type === 'castle_flagstone_floor' ||
        p.type === 'rebar_foundation_slab' ||
        p.type === 'redwood_swamp_stilt_deck' ||
        p.type === 'flat_deck_roof' ||
        p.type === 'castle_timber_vault_ceiling' ||
        p.type === 'rebar_sandstone_roof' ||
        p.type === 'floating_pontoon' ||
        p.type === 'woven_cabin_rug'
      ) {
        if (Math.abs(x - p.x) <= 1.08 && Math.abs(z - p.z) <= 1.08) {
          const deckTop =
            p.type === 'flat_deck_roof' ||
            p.type === 'castle_timber_vault_ceiling' ||
            p.type === 'rebar_sandstone_roof'
              ? p.y + 0.24
              : p.y;
          if (deckTop <= maxStepUp && (bestY === null || deckTop >= bestY)) {
            bestY = deckTop;
            bestSurface =
              p.type === 'stone_foundation' ||
              p.type === 'castle_flagstone_floor' ||
              p.type === 'rebar_foundation_slab' ||
              p.type === 'rebar_sandstone_roof'
                ? 'stone'
                : p.type === 'woven_cabin_rug'
                  ? 'earth'
                  : 'wood';
          }
        }
      } else if (p.type === 'vehicle_garage_pad') {
        if (Math.abs(x - p.x) <= 2.02 && Math.abs(z - p.z) <= 2.02) {
          const padTop = p.y + 0.04;
          if (padTop <= maxStepUp && (bestY === null || padTop > bestY)) {
            bestY = padTop;
            bestSurface = 'stone';
          }
        }
      } else if (p.type === 'timber_garden_plot' || p.type === 'deep_orchard_planter' || p.type === 'boreal_sapling_planter') {
        if (Math.abs(x - p.x) <= 0.96 && Math.abs(z - p.z) <= 0.96) {
          const plotTop = p.y + 0.16;
          if (plotTop <= maxStepUp && (bestY === null || plotTop > bestY)) {
            bestY = plotTop;
            bestSurface = 'earth';
          }
        }
      } else if (p.type === 'stairs_ramp' || p.type === 'pier_piling_ramp') {
        const yaw = p.rotSteps * (Math.PI * 0.5);
        const dx = x - p.x;
        const dz = z - p.z;
        const cosY = Math.cos(-yaw);
        const sinY = Math.sin(-yaw);
        const lx = dx * cosY + dz * sinY;
        const lz = -dx * sinY + dz * cosY;
        if (Math.abs(lx) <= 1.04 && lz >= -1.08 && lz <= 1.12) {
          const t = THREE.MathUtils.clamp((lz + 0.92) / 1.84, 0, 1);
          const rampY = p.y - t * (p.type === 'pier_piling_ramp' ? 1.10 : 1.26);
          if (rampY <= maxStepUp && (bestY === null || rampY > bestY)) {
            bestY = rampY;
            bestSurface = 'wood';
          }
        }
      } else if (p.type === 'castle_stone_staircase') {
        const yaw = p.rotSteps * (Math.PI * 0.5);
        const dx = x - p.x;
        const dz = z - p.z;
        const cosY = Math.cos(-yaw);
        const sinY = Math.sin(-yaw);
        const lx = dx * cosY + dz * sinY;
        const lz = -dx * sinY + dz * cosY;
        if (Math.abs(lx) <= 0.94 && lz >= -1.16 && lz <= 1.16) {
          const t = THREE.MathUtils.clamp((1.04 - lz) / 2.08, 0, 1);
          const stairY = p.y + t * (WALL_HEIGHT + 0.24);
          if (stairY <= maxStepUp && (bestY === null || stairY > bestY)) {
            bestY = stairY;
            bestSurface = 'stone';
          }
        }
      } else if (p.type === 'observation_deck' || p.type === 'fort_watchtower') {
        const deckTop = p.y + 2.6;
        const yaw = p.rotSteps * (Math.PI * 0.5);
        const dx = x - p.x;
        const dz = z - p.z;
        const cosY = Math.cos(-yaw);
        const sinY = Math.sin(-yaw);
        const lx = dx * cosY + dz * sinY;
        const lz = -dx * sinY + dz * cosY;
        if (Math.abs(lx) <= 1.12 && Math.abs(lz) <= 1.12) {
          if (deckTop <= maxStepUp && (bestY === null || deckTop > bestY)) {
            bestY = deckTop;
            bestSurface = p.type === 'fort_watchtower' ? 'stone' : 'wood';
          }
        } else if (Math.abs(lx) <= 0.72 && lz >= 1.04 && lz <= 2.90) {
          const t = THREE.MathUtils.clamp((lz - 1.04) / 1.76, 0, 1);
          const rampY = deckTop * (1 - t) + p.y * t;
          if (rampY <= maxStepUp && (bestY === null || rampY > bestY)) {
            bestY = rampY;
            bestSurface = 'wood';
          }
        }
      } else if (p.type === 'fort_bastion_pillar') {
        const capTop = p.y + 2.5;
        if (Math.abs(x - p.x) <= 0.78 && Math.abs(z - p.z) <= 0.78) {
          if (capTop <= maxStepUp && (bestY === null || capTop > bestY)) {
            bestY = capTop;
            bestSurface = 'stone';
          }
        }
      }
    }

    return bestSurface;
  }

  /**
   * 3D height-aware wall collision for upper stories (ground-story walls are already in CollisionSystem).
   */
  public resolveUpperStoryWallCollisions(pos: THREE.Vector3, radius: number): void {
    for (const p of this.pieces.values()) {
      if (
        p.type !== 'log_wall' &&
        p.type !== 'window_wall' &&
        p.type !== 'doorway' &&
        p.type !== 'polar_larch_cabin_wall' &&
        !isFortWallLikePiece(p.type) &&
        !isCastleWallLikePiece(p.type) &&
        !isRebarWallLikePiece(p.type) &&
        p.type !== 'castle_stone_archway'
      ) {
        continue;
      }
      if (pos.y < p.y - 0.4 || pos.y > p.y + WALL_HEIGHT - 0.15) continue;
      const groundY = RealTerrainDEM.getTerrainHeight(p.x, p.z);
      if (p.y <= groundY + 2.25) continue; // Already resolved by CollisionSystem

      const alongX = p.rotSteps % 2 === 0;
      const ux = alongX ? 1 : 0;
      const uz = alongX ? 0 : 1;
      const pts =
        p.type === 'castle_stone_archway'
          ? [-0.86, 0.86]
          : p.type === 'doorway' || p.type === 'rebar_blast_door'
            ? p.isOpen
              ? [-0.84, 0.84]
              : [-0.84, 0, 0.84]
            : [-0.68, 0, 0.68];

      for (const off of pts) {
        const cx = p.x + ux * off;
        const cz = p.z + uz * off;
        const minD = radius + 0.28;
        const dx = pos.x - cx;
        const dz = pos.z - cz;
        const dSq = dx * dx + dz * dz;
        if (dSq < minD * minD) {
          const d = Math.sqrt(dSq);
          const nx = d > 0.0001 ? dx / d : 1;
          const nz = d > 0.0001 ? dz / d : 0;
          const push = minD - d + 0.004;
          pos.x += nx * push;
          pos.z += nz * push;
        }
      }
    }
  }

  public getActiveCampfires(): { id: string; x: number; y: number; z: number }[] {
    const out: { id: string; x: number; y: number; z: number }[] = [];
    for (const p of this.pieces.values()) {
      if (p.type === 'floor_campfire' || (p.type === 'iron_fire_brazier' && p.lightOn !== false)) {
        out.push({ id: p.id, x: p.x, y: p.y, z: p.z });
      }
    }
    return out;
  }

  public isNearBuiltRestOrWarmth(pos: THREE.Vector3): boolean {
    for (const p of this.pieces.values()) {
      if (
        p.type === 'floor_campfire' ||
        p.type === 'sleeping_cot' ||
        p.type === 'field_bunk' ||
        p.type === 'polar_larch_cabin_wall' ||
        (p.type === 'ginkgo_oil_lantern' && p.lightOn !== false) ||
        (p.type === 'iron_fire_brazier' && p.lightOn !== false)
      ) {
        if (Math.hypot(p.x - pos.x, p.z - pos.z) < 8.5) return true;
      }
    }
    return false;
  }

  public getShelterStatus(pos: THREE.Vector3): { sheltered: boolean; tier: BuildMaterialTier | null } {
    let hasRoofOverhead = false;
    let nearbyWalls = 0;
    let strongestTier: BuildMaterialTier | null = null;
    const rank = (t: BuildMaterialTier) => (t === 'lab_steel' ? 3 : t === 'stone_basalt' ? 2 : 1);

    for (const p of this.pieces.values()) {
      const d = Math.hypot(p.x - pos.x, p.z - pos.z);
      if (p.type === 'bio_dome_greenhouse' && d < 3.4 && Math.abs(p.y - pos.y) < 3.0) {
        return { sheltered: true, tier: 'lab_steel' };
      }
      const effectiveTier: BuildMaterialTier =
        isRebarWallLikePiece(p.type) || p.type === 'rebar_sandstone_roof' || p.type === 'rebar_foundation_slab'
          ? 'lab_steel'
          : p.tier;
      if (
        (p.type === 'sloped_roof' ||
          p.type === 'cedar_shingle_pitched_roof' ||
          p.type === 'flat_deck_roof' ||
          p.type === 'roof_gable_ridge' ||
          p.type === 'castle_timber_vault_ceiling' ||
          p.type === 'rebar_sandstone_roof') &&
        d < 2.65 &&
        p.y >= pos.y + 1.2 &&
        p.y <= pos.y + 5.2
      ) {
        hasRoofOverhead = true;
        if (!strongestTier || rank(effectiveTier) > rank(strongestTier)) strongestTier = effectiveTier;
      }
      if (
        (p.type === 'log_wall' ||
          p.type === 'window_wall' ||
          p.type === 'doorway' ||
          p.type === 'polar_larch_cabin_wall' ||
          isFortWallLikePiece(p.type) ||
          isCastleWallLikePiece(p.type) ||
          isRebarWallLikePiece(p.type) ||
          p.type === 'castle_stone_archway' ||
          p.type === 'fort_gatehouse') &&
        d < 3.4 &&
        Math.abs(p.y - pos.y) < 2.2
      ) {
        nearbyWalls += 1;
        if (!strongestTier || rank(effectiveTier) > rank(strongestTier)) strongestTier = effectiveTier;
      }
    }
    return {
      sheltered: hasRoofOverhead && nearbyWalls >= 1,
      tier: hasRoofOverhead ? strongestTier ?? 'timber' : null,
    };
  }

  public getRegisteredOutposts(): Array<{ id: string; name: string; x: number; z: number; sheltered: boolean }> {
    const out: Array<{ id: string; name: string; x: number; z: number; sheltered: boolean }> = [];
    let idx = 1;
    for (const p of this.pieces.values()) {
      if (p.type !== 'sleeping_cot' && p.type !== 'field_bunk') continue;
      const status = this.getShelterStatus(new THREE.Vector3(p.x, p.y, p.z));
      out.push({
        id: p.id,
        name: status.sheltered ? `Player Outpost #${idx} (Sheltered)` : `Field Camp Bunk #${idx}`,
        x: p.x,
        z: p.z,
        sheltered: status.sheltered,
      });
      idx += 1;
    }
    return out;
  }

  public getFeedingTroughs(): Array<{ x: number; z: number }> {
    const out: Array<{ x: number; z: number }> = [];
    for (const p of this.pieces.values()) {
      if (p.type === 'feeding_trough') out.push({ x: p.x, z: p.z });
    }
    return out;
  }

  public getGaragePads(): Array<{ x: number; z: number }> {
    const out: Array<{ x: number; z: number }> = [];
    for (const p of this.pieces.values()) {
      if (p.type === 'vehicle_garage_pad') out.push({ x: p.x, z: p.z });
    }
    return out;
  }

  // =========================================================================
  // DUST PUFFS & PER-FRAME UPDATE (GHOST, HINGED DOORS, LANTERNS, CAMPFIRES)
  // =========================================================================
  private emitBuildDust(x: number, y: number, z: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const idx = this.dustCursor % MAX_BUILD_DUST;
      this.dustCursor++;
      const p = this.dustParticles[idx];
      const ang = Math.random() * Math.PI * 2;
      const spd = 0.8 + Math.random() * 2.1;
      p.active = true;
      p.x = x + (Math.random() - 0.5) * 1.1;
      p.y = y + Math.random() * 0.4;
      p.z = z + (Math.random() - 0.5) * 1.1;
      p.vx = Math.cos(ang) * spd;
      p.vy = 0.5 + Math.random() * 1.2;
      p.vz = Math.sin(ang) * spd;
      p.scale = 0.65 + Math.random() * 0.75;
      p.life = 0;
      p.maxLife = 0.45 + Math.random() * 0.35;
    }
  }

  public update(
    delta: number,
    camera: THREE.Camera,
    playerPos: THREE.Vector3,
    inventory: Record<string, number>,
    sunHeight: number,
    isRaining = false,
    kitHook?: BuildCraftHook
  ): void {
    const dt = Math.min(delta, 0.05);
    const time = performance.now() * 0.001;
    const isNightOrDusk = sunHeight < 0.14;

    if (this.isBuildMode) {
      const selId = this.getSelectedPieceDef().id;
      if (this.ghostPieceType !== selId || this.ghostTier !== this.materialTier) {
        this.rebuildGhostMesh(selId);
      }
      const preview = this.computePlacementPreview(camera, playerPos, inventory, kitHook);
      this.ghostRoot.visible = true;
      this.ghostRoot.position.set(preview.x, preview.y, preview.z);

      const targetYaw = preview.rotSteps * (Math.PI * 0.5);
      let diff = ((targetYaw - this.ghostDisplayYaw + Math.PI) % (Math.PI * 2));
      if (diff < 0) diff += Math.PI * 2;
      diff -= Math.PI;
      this.ghostDisplayYaw += diff * (1.0 - Math.exp(-18.0 * dt));
      this.ghostRoot.rotation.y = this.ghostDisplayYaw;

      this.setGhostMaterial(preview.valid ? this.ghostValidMat : this.ghostInvalidMat);
    } else {
      this.ghostRoot.visible = false;
    }

    // Collect nearest active ON lights (including Braziers & Solar lights) to share our MAX 3 pooled PointLights
    const nearestLanterns: { x: number; y: number; z: number; dSq: number; color: number; intensity: number }[] = [];
    const activeSolarRigs: Array<{ x: number; z: number; autoNight: boolean; hasCharge: boolean }> = [];
    const activeSprinklers: Array<{ x: number; y: number; z: number }> = [];
    const maturePlots: Array<{ x: number; y: number; z: number }> = [];

    // Pre-pass: update Solar Panel Rigs so lights & sprinklers know real-time power state
    for (const p of this.pieces.values()) {
      if (p.type !== 'solar_panel_rig') continue;
      const cur = p.solarBatteryPct ?? 100;
      p.solarBatteryPct = isNightOrDusk
        ? Math.max(8, cur - dt * 0.14)
        : Math.min(100, cur + dt * 0.65);
      const hasCharge = p.solarBatteryPct > 2;
      if (p.solarLedMesh) {
        p.solarLedMesh.material = !hasCharge
          ? this.solarLedIdleMat
          : isNightOrDusk
            ? this.solarLedNightMat
            : this.solarLedDayMat;
      }
      activeSolarRigs.push({ x: p.x, z: p.z, autoNight: p.autoNight !== false, hasCharge });
    }

    const getSolarPowerAt = (x: number, z: number): { powered: boolean; autoNight: boolean } => {
      for (let i = 0; i < activeSolarRigs.length; i++) {
        const rig = activeSolarRigs[i];
        if (!rig.hasCharge) continue;
        if (Math.hypot(rig.x - x, rig.z - z) <= 28.0) {
          return { powered: true, autoNight: rig.autoNight };
        }
      }
      return { powered: false, autoNight: false };
    };

    // Pre-collect solar-powered drip sprinklers (auto-waters all farm plots within 12m!)
    for (const p of this.pieces.values()) {
      if (p.type !== 'solar_drip_sprinkler') continue;
      if (getSolarPowerAt(p.x, p.z).powered) {
        activeSprinklers.push({ x: p.x, y: p.y, z: p.z });
      }
    }

    // Pre-select at most 16 closest structural pieces within 38m for directional shadows (zero allocations)
    const MAX_SHADOW_PIECES = 16;
    const PIECE_SHADOW_MAX_DIST_SQ = 38.0 * 38.0;
    let pieceShadowCandCount = 0;
    this._allowedPieceShadowIds.clear();

    const isPieceSmallClutter = (type: BuildPieceId): boolean =>
      type === 'field_lantern_post' ||
      type === 'paleo_drafting_desk' ||
      type === 'opal_fossil_display_stand' ||
      type === 'timber_camp_bench_table' ||
      type === 'sample_barrel_rock_crate' ||
      type === 'wall_lantern' ||
      type === 'floor_campfire' ||
      type === 'fossil_trophy_pedestal' ||
      type === 'feeding_trough' ||
      type === 'sleeping_cot' ||
      isFarmPlotPiece(type) ||
      type === 'timber_compost_bin' ||
      type === 'rainwater_catcher_barrel' ||
      type === 'solar_drip_sprinkler' ||
      type === 'expedition_lounge_chair' ||
      type === 'woven_cabin_rug' ||
      type === 'potted_fern_planter' ||
      type === 'cabin_gear_table' ||
      type === 'solar_tripod_floodlight' ||
      type === 'cabin_lantern_sconce' ||
      type === 'solar_path_bollard' ||
      type === 'mounted_fossil_skull_crest' ||
      type === 'fort_weapon_rack' ||
      type === 'weather_radio_mast' ||
      type === 'iron_fire_brazier' ||
      type === 'stone_gabion_banner' ||
      type === 'carved_oak_church_pew' ||
      type === 'castle_stone_lectern' ||
      type === 'iron_candle_chandelier' ||
      type === 'iron_candle_sconce' ||
      type === 'grand_banquet_table' ||
      type === 'woven_hall_tapestry' ||
      type === 'ore_jaw_trap' ||
      type === 'woven_fiber_basket' ||
      type === 'storage_chest' ||
      type === 'sonic_repellent_beacon' ||
      type === 'rain_catcher_still' ||
      type === 'skiff_mooring_post' ||
      type === 'porch_railing' ||
      type === 'chimney_vent' ||
      type === 'field_beacon' ||
      type === 'rebar_razor_barricade' ||
      type === 'rebar_snap_clamp_trap' ||
      type === 'crystal_thermal_pylon' ||
      type === 'woven_fish_trap' ||
      type === 'iron_reef_trap' ||
      type === 'dna_sequencer_bench' ||
      type === 'field_bunk' ||
      type === 'apothecary_mortar' ||
      type === 'bio_dome_greenhouse' ||
      type === 'ginkgo_oil_lantern' ||
      type === 'conifer_curing_rack';

    for (const p of this.pieces.values()) {
      if (isPieceSmallClutter(p.type)) continue;
      const pDx = p.x - playerPos.x;
      const pDz = p.z - playerPos.z;
      const dSq = pDx * pDx + pDz * pDz;
      if (dSq > PIECE_SHADOW_MAX_DIST_SQ) continue;
      if (pieceShadowCandCount < this._pieceShadowCandidates.length) {
        this._pieceShadowCandidates[pieceShadowCandCount].id = p.id;
        this._pieceShadowCandidates[pieceShadowCandCount].distSq = dSq;
      } else {
        this._pieceShadowCandidates.push({ id: p.id, distSq: dSq });
      }
      pieceShadowCandCount++;
    }
    if (pieceShadowCandCount > MAX_SHADOW_PIECES) {
      for (let i = 1; i < pieceShadowCandCount; i++) {
        const curId = this._pieceShadowCandidates[i].id;
        const curD = this._pieceShadowCandidates[i].distSq;
        let j = i - 1;
        while (j >= 0 && this._pieceShadowCandidates[j].distSq > curD) {
          this._pieceShadowCandidates[j + 1].id = this._pieceShadowCandidates[j].id;
          this._pieceShadowCandidates[j + 1].distSq = this._pieceShadowCandidates[j].distSq;
          j--;
        }
        this._pieceShadowCandidates[j + 1].id = curId;
        this._pieceShadowCandidates[j + 1].distSq = curD;
      }
    }
    const pieceShadowLimit = Math.min(pieceShadowCandCount, MAX_SHADOW_PIECES);
    for (let i = 0; i < pieceShadowLimit; i++) {
      this._allowedPieceShadowIds.add(this._pieceShadowCandidates[i].id);
    }

    for (const p of this.pieces.values()) {
      const pDx = p.x - playerPos.x;
      const pDz = p.z - playerPos.z;
      const pieceDistSq = pDx * pDx + pDz * pDz;
      const wantPieceVisible = pieceDistSq <= 165.0 * 165.0;
      if (p.meshGroup.visible !== wantPieceVisible) {
        p.meshGroup.visible = wantPieceVisible;
      }
      const isSmallClutter = isPieceSmallClutter(p.type);
      const wantPieceShadow = wantPieceVisible && !isSmallClutter && this._allowedPieceShadowIds.has(p.id);
      if (p.meshGroup.userData.__pieceShadowOn !== wantPieceShadow) {
        p.meshGroup.userData.__pieceShadowOn = wantPieceShadow;
        p.meshGroup.traverse((obj: THREE.Object3D) => {
          const m = obj as THREE.Mesh;
          if (!m.isMesh) return;
          if (m.userData.__baseCastShadow === undefined) {
            m.userData.__baseCastShadow = !isSmallClutter && m.castShadow;
          }
          const targetCast = wantPieceShadow && Boolean(m.userData.__baseCastShadow);
          if (m.castShadow !== targetCast) {
            m.castShadow = targetCast;
          }
        });
      }
      // Passive Fish Traps accumulate prehistoric catches every ~22s (up to 6 total items)
      if (isFishTrapPiece(p.type)) {
        if (!p.caughtFishItems) p.caughtFishItems = {};
        let curTotal = 0;
        for (const v of Object.values(p.caughtFishItems)) {
          if (typeof v === 'number' && v > 0) curTotal += Math.floor(v);
        }
        const nowMs = Date.now();
        if (curTotal < 6 && nowMs - (p.trapLastCatchAt ?? 0) >= 22000) {
          p.trapLastCatchAt = nowMs;
          const r = Math.random();
          const catchKey =
            p.type === 'woven_fish_trap'
              ? r < 0.30
                ? 'fishMetaceratodus'
                : r < 0.56
                  ? 'fishKoonwarria'
                  : r < 0.80
                    ? 'fishBelonostomus'
                    : 'rawFish'
              : r < 0.36
                ? 'fishFlindersichthys'
                : r < 0.66
                  ? 'rawFish'
                  : r < 0.88
                    ? 'rawClams'
                    : 'fossil_bone';
          p.caughtFishItems[catchKey] = (p.caughtFishItems[catchKey] ?? 0) + 1;
          this.savePieces();
        }
      }
      if (!wantPieceVisible) continue;
      if (
        p.type === 'sloped_roof' ||
        p.type === 'cedar_shingle_pitched_roof' ||
        p.type === 'flat_deck_roof' ||
        p.type === 'roof_gable_ridge' ||
        p.type === 'castle_timber_vault_ceiling' ||
        p.type === 'rebar_sandstone_roof'
      ) {
        const shouldFade =
          this.isBuildMode &&
          p.y > playerPos.y + 0.55 &&
          Math.hypot(p.x - playerPos.x, p.z - playerPos.z) < 5.5;
        const wasFaded = !!p.meshGroup.userData.__overheadFaded;
        if (shouldFade !== wasFaded) {
          p.meshGroup.userData.__overheadFaded = shouldFade;
          p.meshGroup.traverse((obj: THREE.Object3D) => {
            const mesh = obj as THREE.Mesh;
            if (!mesh.isMesh) return;
            if (shouldFade) {
              if (!mesh.userData.__origMat) {
                mesh.userData.__origMat = mesh.material;
                const baseMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
                const fadedMat = (baseMat as THREE.MeshStandardMaterial).clone();
                fadedMat.transparent = true;
                fadedMat.opacity = 0.25;
                fadedMat.depthWrite = false;
                mesh.userData.__fadedMat = fadedMat;
              }
              mesh.material = mesh.userData.__fadedMat;
            } else if (mesh.userData.__origMat) {
              mesh.material = mesh.userData.__origMat;
            }
          });
        }
      }
      if (p.doorPivot) {
        const targetAngle = p.isOpen ? Math.PI * 0.52 : 0;
        p.doorOpenAngle = THREE.MathUtils.damp(p.doorOpenAngle ?? 0, targetAngle, 11.0, dt);
        p.doorPivot.rotation.y = p.doorOpenAngle;
        if (p.doorPivotRight) {
          p.doorPivotRight.rotation.y = -p.doorOpenAngle;
        }
      }
      if (p.shutterPivot) {
        const targetS = p.isOpen ? -1.25 : 0;
        p.shutterOpenAngle = THREE.MathUtils.damp(p.shutterOpenAngle ?? 0, targetS, 12.0, dt);
        p.shutterPivot.rotation.x = p.shutterOpenAngle;
      }
      if (p.anemometerPivot) {
        p.anemometerPivot.rotation.y += dt * (isRaining ? 5.8 : 2.6);
      }
      if (p.bannerPivot) {
        p.bannerPivot.rotation.y = Math.sin(time * (isRaining ? 4.2 : 2.1) + p.x * 0.7) * (isRaining ? 0.34 : 0.18);
      }
      if ((p.type === 'wall_lantern' || p.type === 'skiff_mooring_post') && p.light) {
        const baseI = isNightOrDusk ? 3.8 : 0.95;
        p.light.intensity = baseI + Math.sin(time * 6.5 + p.x) * 0.18;
      }
      if (isInteractiveLightPiece(p.type)) {
        const manualOn = p.lightOn !== false;
        const isManualFlame = isManualFlameLightPiece(p.type);
        const solarInfo = isManualFlame ? { powered: false, autoNight: false } : getSolarPowerAt(p.x, p.z);
        const isLit = isManualFlame
          ? manualOn
          : solarInfo.powered && solarInfo.autoNight
            ? manualOn && isNightOrDusk
            : manualOn;
        const isWhite = p.type === 'solar_tripod_floodlight' && p.lightMode === 'white';
        if (p.type === 'iron_fire_brazier') {
          if (p.lightBulbMesh) p.lightBulbMesh.material = isLit ? this.emberMat : this.basaltTrimMat;
          if (p.flameMesh) {
            p.flameMesh.visible = isLit;
            if (isLit) {
              const sc = 0.88 + Math.sin(time * 12.5 + p.x) * 0.18;
              p.flameMesh.scale.set(sc, 0.85 + Math.cos(time * 10.0) * 0.22, sc);
              p.flameMesh.rotation.y += dt * 2.2;
            }
          }
        } else if (p.type === 'iron_candle_chandelier' || p.type === 'iron_candle_sconce') {
          if (p.flameMesh) {
            p.flameMesh.visible = isLit;
            if (isLit) {
              const flickY = 0.90 + Math.sin(time * 11.5 + p.x + p.z) * 0.14;
              p.flameMesh.scale.set(1, flickY, 1);
            }
          }
          if (p.lightHaloMesh) {
            p.lightHaloMesh.visible = isLit;
          }
        } else {
          if (p.lightBulbMesh) {
            p.lightBulbMesh.material = !isLit
              ? this.bulbOffMat
              : isWhite
                ? this.bulbWhiteOnMat
                : this.bulbWarmOnMat;
          }
          if (p.lightHaloMesh) {
            p.lightHaloMesh.visible = isLit;
            if (isLit) {
              p.lightHaloMesh.material = isWhite ? this.lightHaloWhiteMat : this.lightHaloWarmMat;
            }
          }
        }
        if (isLit && pieceDistSq <= 48 * 48) {
          const yaw = p.rotSteps * (Math.PI * 0.5);
          const lx = p.type === 'field_lantern_post' ? p.x + 0.40 * Math.sin(yaw) : p.x;
          const lz = p.type === 'field_lantern_post' ? p.z + 0.40 * Math.cos(yaw) : p.z;
          const ly =
            p.type === 'solar_tripod_floodlight'
              ? p.y + 2.15
              : p.type === 'solar_path_bollard'
                ? p.y + 0.68
                : p.type === 'iron_fire_brazier'
                  ? p.y + 1.32
                  : p.type === 'iron_candle_chandelier'
                    ? p.y - 0.50
                    : p.type === 'iron_candle_sconce'
                      ? p.y + 0.22
                      : p.type === 'cabin_lantern_sconce'
                        ? p.y - 0.05
                        : p.type === 'ginkgo_oil_lantern'
                          ? p.y + 1.58
                          : p.y + 1.76;
          nearestLanterns.push({
            x: lx,
            y: ly,
            z: lz,
            dSq: pieceDistSq,
            color: isWhite
              ? 0xdbeafe
              : p.type === 'iron_fire_brazier'
                ? 0xff8c2b
                : p.type === 'iron_candle_chandelier' || p.type === 'iron_candle_sconce'
                  ? 0xffa842
                  : 0xffb44c,
            intensity:
              p.type === 'solar_tripod_floodlight'
                ? isNightOrDusk
                  ? 4.4
                  : 1.5
                : p.type === 'iron_fire_brazier'
                  ? 3.4 + Math.sin(time * 11.0 + p.z) * 0.35
                  : p.type === 'iron_candle_chandelier'
                    ? 3.25 + Math.sin(time * 9.0 + p.x) * 0.24
                    : p.type === 'iron_candle_sconce'
                      ? 2.35 + Math.sin(time * 10.5 + p.z) * 0.20
                      : p.type === 'ginkgo_oil_lantern'
                        ? isNightOrDusk
                          ? 3.55
                          : 1.25
                        : isNightOrDusk
                          ? 3.3
                          : 1.05,
          });
        }
      }
      if (p.type === 'floor_campfire') {
        if (p.light) {
          p.light.intensity = 3.2 + Math.sin(time * 12.0 + p.z) * 0.45;
        }
        if (p.flameMesh) {
          const sc = 0.88 + Math.sin(time * 13.5 + p.x) * 0.18;
          p.flameMesh.scale.set(sc, 0.84 + Math.cos(time * 10.5) * 0.24, sc);
          p.flameMesh.rotation.y += dt * 2.1;
        }
      }
      if (p.type === 'chimney_vent' && p.flameMesh) {
        const cycle = (time * 0.65 + p.x * 0.1) % 1.0;
        p.flameMesh.position.y = 2.15 + cycle * 1.15;
        const s = 0.55 + cycle * 0.85;
        p.flameMesh.scale.set(s, s, s);
        p.flameMesh.rotation.y += dt * 1.2;
      }
      if (p.type === 'rain_catcher_still' && isRaining && (p.waterSips ?? 0) < 6) {
        p.waterSips = Math.min(6, (p.waterSips ?? 0) + dt * 0.16);
      }
      if (p.type === 'rainwater_catcher_barrel' && (p.barrelWater ?? 0) < 10) {
        p.barrelWater = Math.min(10, (p.barrelWater ?? 0) + dt * (isRaining ? 0.18 : 0.06));
      }
      if (p.type === 'timber_compost_bin' && (p.compostCount ?? 0) > 0 && p.compostStartedAt) {
        if ((Date.now() - p.compostStartedAt) * 0.001 >= 35) {
          p.compostCount = Math.max(0, (p.compostCount ?? 1) - 1);
          p.fertilizerReady = Math.min(12, (p.fertilizerReady ?? 0) + 1);
          p.compostStartedAt = p.compostCount > 0 ? Date.now() : undefined;
          this.savePieces();
        }
      }
      if (p.type === 'fossil_trophy_pedestal' && p.trophyMount && p.trophyId) {
        p.trophyMount.rotation.y += dt * 0.45;
      }
      if (isFarmPlotPiece(p.type)) {
        if (p.cropType && (p.growthStage ?? 0) >= 1 && (p.growthStage ?? 0) < 3) {
          // Auto-water via Hydro-Trough, rain, or nearby Solar Drip Sprinkler (12m radius)
          if (!p.watered) {
            let sprinklerHit = false;
            for (let s = 0; s < activeSprinklers.length; s++) {
              if (Math.hypot(activeSprinklers[s].x - p.x, activeSprinklers[s].z - p.z) <= 12.0) {
                sprinklerHit = true;
                break;
              }
            }
            if (p.type === 'aquatic_hydro_trough' || isRaining || sprinklerHit) {
              p.watered = true;
              p.plantedAt = Date.now();
              this.refreshGardenPlotVisuals(p);
            }
          }
          if (p.watered && p.plantedAt) {
            const inDome = this.isInsideBioDome(p.x, p.y, p.z);
            const borealMult = p.type === 'boreal_sapling_planter' ? 0.75 : 1.0;
            const stageDur = (p.fertilized ? 22.5 : 45) * (inDome ? 0.5 : 1.0) * borealMult;
            const elapsedSec = (Date.now() - p.plantedAt) * 0.001;
            if (elapsedSec >= stageDur) {
              p.growthStage = Math.min(3, (p.growthStage ?? 1) + 1);
              p.plantedAt = Date.now();
              this.refreshGardenPlotVisuals(p);
              this.savePieces();
            }
          }
        }
        if (p.cropType && (p.growthStage ?? 0) >= 3 && pieceDistSq < 36 * 36) {
          maturePlots.push({
            x: p.x,
            y: p.y + (p.type === 'deep_orchard_planter' || p.type === 'boreal_sapling_planter' ? 1.1 : 0.8),
            z: p.z,
          });
        }
      }
      if (p.type === 'sonic_repellent_beacon' && p.sonicGlowMesh) {
        p.sonicGlowMesh.rotation.y += dt * 0.9;
      }
      if (p.type === 'crystal_thermal_pylon' && p.pylonArcMesh) {
        if ((p.pylonArcTimer ?? 0) > 0) {
          p.pylonArcTimer = Math.max(0, (p.pylonArcTimer ?? 0) - dt);
          p.pylonArcMesh.visible = p.pylonArcTimer > 0;
        } else if (p.pylonArcMesh.visible) {
          p.pylonArcMesh.visible = false;
        }
      }
    }

    // Gentle emissive-only pulse for Sonic Perimeter Repellent Beacons (shared material -> 0 extra PointLights!)
    this.sonicPulseMat.emissiveIntensity = 1.15 + Math.sin(time * 3.2) * 0.52;

    // Update shared 1-draw-call ambient Cretaceous pollinators over mature Stage-3 plots
    let pollIdx = 0;
    for (let m = 0; m < maturePlots.length && pollIdx < 24; m++) {
      const mp = maturePlots[m];
      for (let k = 0; k < 2 && pollIdx < 24; k++) {
        const ang = time * (1.8 + k * 0.6) + m * 2.1 + k * 3.14;
        const rad = 0.42 + Math.sin(time * 1.4 + k) * 0.16;
        _dustDummy.position.set(
          mp.x + Math.cos(ang) * rad,
          mp.y + Math.sin(time * 3.2 + k * 1.7 + m) * 0.16,
          mp.z + Math.sin(ang) * rad
        );
        _dustDummy.rotation.set(0, -ang, Math.sin(time * 18 + k) * 0.25);
        _dustDummy.scale.set(1, 1, 1);
        _dustDummy.updateMatrix();
        this.pollinatorMesh.setMatrixAt(pollIdx++, _dustDummy.matrix);
      }
    }
    this.pollinatorMesh.count = pollIdx;
    this.pollinatorMesh.visible = pollIdx > 0;
    if (pollIdx > 0) this.pollinatorMesh.instanceMatrix.needsUpdate = true;

    // Update shared 1-draw-call subtle mist droplets around solar-powered drip sprinklers
    let mistIdx = 0;
    for (let s = 0; s < activeSprinklers.length && mistIdx < 32; s++) {
      const sp = activeSprinklers[s];
      for (let k = 0; k < 4 && mistIdx < 32; k++) {
        const phase = (time * 1.35 + k * 0.25 + s * 0.37) % 1.0;
        const ang = time * 1.6 + k * (Math.PI * 0.5) + s;
        const dist = 0.25 + phase * 1.65;
        const arcY = sp.y + 0.96 + Math.sin(phase * Math.PI) * 0.42 - phase * 0.55;
        _dustDummy.position.set(sp.x + Math.cos(ang) * dist, arcY, sp.z + Math.sin(ang) * dist);
        const sc = 1.0 - phase * 0.65;
        _dustDummy.rotation.set(0, ang, 0);
        _dustDummy.scale.set(sc, sc, sc);
        _dustDummy.updateMatrix();
        this.sprinklerMistMesh.setMatrixAt(mistIdx++, _dustDummy.matrix);
      }
    }
    this.sprinklerMistMesh.count = mistIdx;
    this.sprinklerMistMesh.visible = mistIdx > 0;
    if (mistIdx > 0) this.sprinklerMistMesh.instanceMatrix.needsUpdate = true;

    // Smooth ~0.25s open/close lid animations ONLY for actively animating storage containers (zero work on idle!)
    if (this.activeAnimatedStorageIds.size > 0) {
      for (const sid of Array.from(this.activeAnimatedStorageIds)) {
        const p = this.pieces.get(sid);
        if (!p || !p.lidPivot) {
          this.activeAnimatedStorageIds.delete(sid);
          continue;
        }
        const axis = p.lidAxis ?? 'x';
        const target = p.isOpen
          ? axis === 'y'
            ? 1.35
            : -1.40
          : 0;
        const nextAngle = THREE.MathUtils.damp(p.chestOpenAngle ?? 0, target, 13.5, dt);
        p.chestOpenAngle = nextAngle;
        if (axis === 'y') {
          p.lidPivot.rotation.y = nextAngle;
        } else {
          p.lidPivot.rotation.x = nextAngle;
          if (p.type === 'woven_fiber_basket' && p.lidBaseY !== undefined) {
            const openFrac = Math.min(1, Math.abs(nextAngle) / 1.40);
            p.lidPivot.position.y = p.lidBaseY + openFrac * 0.035;
          }
        }
        if (Math.abs(target - nextAngle) < 0.004) {
          p.chestOpenAngle = target;
          if (axis === 'y') p.lidPivot.rotation.y = target;
          else p.lidPivot.rotation.x = target;
          this.activeAnimatedStorageIds.delete(sid);
        }
      }
    }

    nearestLanterns.sort((a, b) => a.dSq - b.dSq);
    for (let i = 0; i < this.lanternLightPool.length; i++) {
      const pl = this.lanternLightPool[i];
      const target = nearestLanterns[i];
      if (target) {
        pl.visible = true;
        pl.position.set(target.x, target.y, target.z);
        pl.color.setHex(target.color);
        pl.intensity = target.intensity + Math.sin(time * 6.0 + target.x) * 0.14;
      } else {
        pl.visible = false;
      }
    }

    // 3. Update pooled dust puff cuboids
    let dirty = false;
    let activeDustCount = 0;
    for (let i = 0; i < MAX_BUILD_DUST; i++) {
      const p = this.dustParticles[i];
      if (!p.active) continue;
      dirty = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        _dustDummy.position.set(0, -9999, 0);
        _dustDummy.scale.set(0, 0, 0);
        _dustDummy.updateMatrix();
        this.dustMesh.setMatrixAt(i, _dustDummy.matrix);
        continue;
      }
      activeDustCount++;
      p.vx *= 1.0 - 2.6 * dt;
      p.vz *= 1.0 - 2.6 * dt;
      p.vy -= 2.4 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const t = p.life / p.maxLife;
      const s = p.scale * (1.0 - t);
      _dustDummy.position.set(p.x, p.y, p.z);
      _dustDummy.rotation.set(t * 2.5, i, t * 1.8);
      _dustDummy.scale.set(s, s, s);
      _dustDummy.updateMatrix();
      this.dustMesh.setMatrixAt(i, _dustDummy.matrix);
    }
    this.dustMesh.visible = activeDustCount > 0;
    if (dirty) this.dustMesh.instanceMatrix.needsUpdate = true;
  }

  // =========================================================================
  // PER-SITE+ERA PERSISTENCE (localStorage)
  // =========================================================================
  private getStorageKey(): string {
    return getBaseStructuresStorageKey(this.region, this.eraId);
  }

  public clearAllPiecesInMemory(): void {
    for (const id of Array.from(this.pieces.keys())) {
      this.removePieceById(id);
    }
    this.undoStack = [];
  }

  public serializePiecesPlain(): SerializedBuildPiece[] {
    const list: SerializedBuildPiece[] = [];
    for (const p of this.pieces.values()) {
      const obj: SerializedBuildPiece = {
        id: p.id,
        type: p.type,
        siteId: p.siteId,
        eraId: p.eraId,
        tier: p.tier,
        x: Number(p.x.toFixed(3)),
        y: Number(p.y.toFixed(3)),
        z: Number(p.z.toFixed(3)),
        rotY: Number((p.rotY ?? p.rotSteps * Math.PI * 0.5).toFixed(4)),
        rotSteps: p.rotSteps,
      };
      if (
        p.type === 'doorway' ||
        p.type === 'double_paddock_gate' ||
        p.type === 'fort_gatehouse' ||
        p.type === 'fort_embrasure_wall' ||
        p.type === 'rebar_blast_door' ||
        p.type === 'rebar_reinforced_window'
      ) {
        obj.isOpen = !!p.isOpen;
      }
      if (p.type === 'rain_catcher_still') {
        obj.waterSips = Number((p.waterSips ?? 2).toFixed(2));
      }
      if (p.type === 'rainwater_catcher_barrel') {
        obj.barrelWater = Number((p.barrelWater ?? 2).toFixed(2));
      }
      if (p.type === 'timber_compost_bin') {
        obj.compostCount = Math.floor(p.compostCount ?? 0);
        obj.fertilizerReady = Math.floor(p.fertilizerReady ?? 0);
        if (typeof p.compostStartedAt === 'number' && Number.isFinite(p.compostStartedAt)) {
          obj.compostStartedAt = Math.floor(p.compostStartedAt);
        }
      }
      if (p.type === 'solar_panel_rig') {
        obj.autoNight = p.autoNight !== false;
        obj.solarBatteryPct = Math.round(p.solarBatteryPct ?? 100);
      }
      if (isInteractiveLightPiece(p.type)) {
        obj.lightOn = p.lightOn !== false;
        if (p.lightMode) obj.lightMode = p.lightMode;
      }
      if (p.type === 'fossil_trophy_pedestal' && p.trophyId) {
        obj.trophyId = p.trophyId;
      }
      if (isStorageContainerPiece(p.type)) {
        if (p.label && p.label.trim().length > 0) {
          obj.label = p.label.trim();
        }
        if (p.categoryTag && p.categoryTag !== 'all') {
          obj.categoryTag = p.categoryTag;
        }
        const cleanStorage: Record<string, number> = {};
        if (p.storageItems) {
          for (const [k, v] of Object.entries(p.storageItems)) {
            if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
              cleanStorage[k] = Math.floor(v);
            }
          }
        }
        obj.storageItems = cleanStorage;
      }
      if (isFarmPlotPiece(p.type)) {
        obj.cropType = p.cropType ?? null;
        obj.growthStage = Math.max(0, Math.min(3, Math.floor(p.growthStage ?? 0)));
        obj.watered = !!p.watered;
        obj.fertilized = !!p.fertilized;
        if (typeof p.plantedAt === 'number' && Number.isFinite(p.plantedAt)) {
          obj.plantedAt = Math.floor(p.plantedAt);
        }
      }
      if (p.type === 'ore_jaw_trap' || p.type === 'rebar_snap_clamp_trap') {
        obj.trapArmed = p.trapArmed !== false;
      }
      if (isFishTrapPiece(p.type) && p.caughtFishItems) {
        const cleanCatch: Record<string, number> = {};
        for (const [fk, fv] of Object.entries(p.caughtFishItems)) {
          if (typeof fv === 'number' && Number.isFinite(fv) && fv > 0) {
            cleanCatch[fk] = Math.floor(fv);
          }
        }
        obj.caughtFishItems = cleanCatch;
      }
      if (p.placedWithKit) {
        obj.placedWithKit = true;
      }
      if (p.ownerId) {
        obj.ownerId = p.ownerId;
      }
      list.push(obj);
    }
    return list;
  }

  public spawnRemotePiece(piece: SerializedBuildPiece): PlacedBuildPiece {
    return this.spawnPiece(
      piece.type,
      piece.x,
      piece.y,
      piece.z,
      piece.rotSteps ?? 0,
      !!piece.isOpen,
      piece.tier ?? 'timber',
      piece.waterSips ?? 2,
      piece.trophyId ?? null,
      piece.id,
      piece.label,
      piece.storageItems,
      !!piece.placedWithKit,
      {
        cropType: piece.cropType ?? null,
        growthStage: piece.growthStage ?? 0,
        watered: !!piece.watered,
        fertilized: !!piece.fertilized,
        plantedAt: piece.plantedAt,
        compostCount: piece.compostCount,
        compostStartedAt: piece.compostStartedAt,
        fertilizerReady: piece.fertilizerReady,
        barrelWater: piece.barrelWater,
        lightOn: piece.lightOn,
        autoNight: piece.autoNight,
        lightMode: piece.lightMode,
        solarBatteryPct: piece.solarBatteryPct,
        trapArmed: piece.trapArmed,
        caughtFishItems: piece.caughtFishItems,
        categoryTag: piece.categoryTag,
      },
      piece.ownerId
    );
  }

  public removeRemotePiece(pieceId: string): void {
    const piece = this.pieces.get(pieceId);
    if (piece) {
      this.removePieceById(pieceId);
      this.emitBuildDust(piece.x, piece.y + 0.35, piece.z, 10);
      RealAudioEngine.playAction('build_remove', 0);
    }
  }

  private savePieces(): void {
    try {
      const list = this.serializePiecesPlain();
      localStorage.setItem(this.getStorageKey(), JSON.stringify(list));
    } catch {
      // Ignore storage quota errors
    }
  }

  /**
   * Re-grounds foundations & attached superstructure cleanly when high-res DEM elevation finishes streaming,
   * ensuring zero planks/foundations ever remain floating above updated terrain.
   */
  public resnapAllPiecesToTerrain(): void {
    const snapshots = this.serializePiecesPlain();
    if (snapshots.length === 0) return;

    for (const id of Array.from(this.pieces.keys())) {
      this.removePieceById(id);
    }

    const foundations = snapshots.filter(
      (s) =>
        s.type === 'timber_foundation' ||
        s.type === 'stone_foundation' ||
        s.type === 'castle_flagstone_floor' ||
        s.type === 'rebar_foundation_slab' ||
        s.type === 'redwood_swamp_stilt_deck'
    );
    const others = snapshots.filter(
      (s) =>
        s.type !== 'timber_foundation' &&
        s.type !== 'stone_foundation' &&
        s.type !== 'castle_flagstone_floor' &&
        s.type !== 'rebar_foundation_slab' &&
        s.type !== 'redwood_swamp_stilt_deck'
    );
    const shiftedFoundations: { x: number; z: number; dy: number }[] = [];
    for (const item of foundations) {
      const groundY = RealTerrainDEM.getTerrainHeight(item.x, item.z);
      const localWaterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(item.x, item.z);
      const baseSafeY =
        item.y > groundY + 0.85 || item.y < groundY + 0.14 ? groundY + 0.25 : item.y;
      const safeY =
        item.type === 'redwood_swamp_stilt_deck' && localWaterY > groundY + 0.05
          ? Math.max(baseSafeY, localWaterY + 0.42)
          : baseSafeY;
      shiftedFoundations.push({ x: item.x, z: item.z, dy: safeY - item.y });
      this.spawnPiece(
        item.type,
        item.x,
        safeY,
        item.z,
        item.rotSteps ?? 0,
        false,
        item.tier ?? 'timber',
        2,
        null,
        item.id,
        undefined,
        undefined,
        !!item.placedWithKit
      );
    }
    for (const item of others) {
      let targetY = item.y;
      let bestDist = 2.4;
      let matchedDy = 0;
      for (const f of shiftedFoundations) {
        const d = Math.hypot(item.x - f.x, item.z - f.z);
        if (d < bestDist) {
          bestDist = d;
          matchedDy = f.dy;
        }
      }
      if (bestDist < 2.4) {
        targetY += matchedDy;
      } else if (item.type !== 'floating_pontoon' && !isFishTrapPiece(item.type)) {
        const gy = RealTerrainDEM.getTerrainHeight(item.x, item.z);
        if (targetY > gy + 4.5 || targetY < gy - 0.5) {
          targetY = gy + 0.05;
        }
      }
      this.spawnPiece(
        item.type,
        item.x,
        targetY,
        item.z,
        item.rotSteps ?? 0,
        !!item.isOpen,
        item.tier ?? 'timber',
        item.waterSips ?? 2,
        item.trophyId ?? null,
        item.id,
        item.label,
        item.storageItems,
        !!item.placedWithKit,
        {
          cropType: item.cropType ?? null,
          growthStage: item.growthStage ?? 0,
          watered: !!item.watered,
          fertilized: !!item.fertilized,
          plantedAt: item.plantedAt,
          compostCount: item.compostCount,
          compostStartedAt: item.compostStartedAt,
          fertilizerReady: item.fertilizerReady,
          barrelWater: item.barrelWater,
          lightOn: item.lightOn,
          autoNight: item.autoNight,
          lightMode: item.lightMode,
          solarBatteryPct: item.solarBatteryPct,
          trapArmed: item.trapArmed,
          caughtFishItems: item.caughtFishItems,
        }
      );
    }
  }

  /**
   * Checks whether a projectile segment [prevPos -> nextPos] hits any solid player-built piece
   * (foundations, walls, roofs, stairs, chests, fort walls/gates), cleanly allowing shots through open doorways & open embrasures!
   */
  public checkProjectileHit(
    prevPos: THREE.Vector3,
    nextPos: THREE.Vector3
  ): { point: THREE.Vector3; pieceId: string } | null {
    const seg = new THREE.Vector3().subVectors(nextPos, prevPos);
    const len = seg.length();
    if (len < 0.0001) return null;
    const dir = seg.clone().divideScalar(len);
    const ray = new THREE.Ray(prevPos, dir);
    const box = new THREE.Box3();
    const hitPt = new THREE.Vector3();

    let bestDist = len + 0.04;
    let bestHit: { point: THREE.Vector3; pieceId: string } | null = null;

    for (const p of this.pieces.values()) {
      if (p.type === 'wall_lantern' || p.type === 'floor_campfire' || p.type === 'sleeping_cot' || p.type === 'woven_cabin_rug') continue;
      if (
        (p.type === 'doorway' ||
          p.type === 'rebar_blast_door' ||
          p.type === 'double_paddock_gate' ||
          p.type === 'fort_gatehouse') &&
        p.isOpen
      ) {
        continue;
      }

      if (
        p.type === 'timber_foundation' ||
        p.type === 'stone_foundation' ||
        p.type === 'castle_flagstone_floor' ||
        p.type === 'rebar_foundation_slab' ||
        p.type === 'floating_pontoon'
      ) {
        box.min.set(p.x - 1.02, p.y - 0.35, p.z - 1.02);
        box.max.set(p.x + 1.02, p.y + 0.02, p.z + 1.02);
      } else if (
        p.type === 'log_wall' ||
        p.type === 'doorway' ||
        p.type === 'window_wall' ||
        isFortWallLikePiece(p.type) ||
        isCastleWallLikePiece(p.type) ||
        isRebarWallLikePiece(p.type)
      ) {
        const alongX = p.rotSteps % 2 === 0;
        const hx = alongX ? 1.02 : 0.24;
        const hz = alongX ? 0.24 : 1.02;
        box.min.set(p.x - hx, p.y, p.z - hz);
        box.max.set(p.x + hx, p.y + (isFortWallLikePiece(p.type) ? 2.85 : WALL_HEIGHT), p.z + hz);
      } else if (p.type === 'double_paddock_gate' || p.type === 'fort_gatehouse') {
        const alongX = p.rotSteps % 2 === 0;
        const hx = alongX ? 2.08 : 0.34;
        const hz = alongX ? 0.34 : 2.08;
        box.min.set(p.x - hx, p.y, p.z - hz);
        box.max.set(p.x + hx, p.y + 3.2, p.z + hz);
      } else if (p.type === 'fort_bastion_pillar') {
        box.min.set(p.x - 0.76, p.y, p.z - 0.76);
        box.max.set(p.x + 0.76, p.y + 2.55, p.z + 0.76);
      } else if (p.type === 'castle_fluted_pillar') {
        box.min.set(p.x - 0.32, p.y, p.z - 0.32);
        box.max.set(p.x + 0.32, p.y + WALL_HEIGHT, p.z + 0.32);
      } else if (
        p.type === 'sloped_roof' ||
        p.type === 'flat_deck_roof' ||
        p.type === 'roof_gable_ridge' ||
        p.type === 'castle_timber_vault_ceiling' ||
        p.type === 'rebar_sandstone_roof'
      ) {
        box.min.set(p.x - 1.08, p.y - 0.08, p.z - 1.08);
        box.max.set(p.x + 1.08, p.y + (p.type === 'sloped_roof' ? 1.15 : 0.78), p.z + 1.08);
      } else if (p.type === 'stairs_ramp' || p.type === 'pier_piling_ramp') {
        box.min.set(p.x - 1.0, p.y - 1.4, p.z - 1.0);
        box.max.set(p.x + 1.0, p.y + 0.15, p.z + 1.0);
      } else if (p.type === 'castle_stone_staircase') {
        box.min.set(p.x - 1.0, p.y, p.z - 1.0);
        box.max.set(p.x + 1.0, p.y + WALL_HEIGHT, p.z + 1.0);
      } else if (p.type === 'storage_chest') {
        box.min.set(p.x - 0.62, p.y, p.z - 0.38);
        box.max.set(p.x + 0.62, p.y + 0.68, p.z + 0.38);
      } else if (p.type === 'perimeter_fence') {
        const alongX = p.rotSteps % 2 === 0;
        const hx = alongX ? 1.52 : 0.22;
        const hz = alongX ? 0.22 : 1.52;
        box.min.set(p.x - hx, p.y - 0.2, p.z - hz);
        box.max.set(p.x + hx, p.y + 2.15, p.z + hz);
      } else if (p.type === 'observation_deck' || p.type === 'fort_watchtower') {
        box.min.set(p.x - 1.14, p.y + 2.32, p.z - 1.14);
        box.max.set(p.x + 1.14, p.y + 2.65, p.z + 1.14);
      } else {
        continue;
      }

      if (ray.intersectBox(box, hitPt)) {
        // Allow firing arrows straight through an open Fort Embrasure or Rebar Storm Shutter slit!
        if ((p.type === 'fort_embrasure_wall' || p.type === 'rebar_reinforced_window') && p.isOpen) {
          const alongX = p.rotSteps % 2 === 0;
          const lateral = Math.abs(alongX ? hitPt.x - p.x : hitPt.z - p.z);
          if (lateral < 0.36 && hitPt.y >= p.y + 1.18 && hitPt.y <= p.y + 1.98) {
            continue;
          }
        }
        const d = prevPos.distanceTo(hitPt);
        if (d <= bestDist) {
          bestDist = d;
          bestHit = { point: hitPt.clone(), pieceId: p.id };
        }
      }
    }

    return bestHit;
  }

  private loadSavedPieces(): void {
    try {
      const raw = localStorage.getItem(this.getStorageKey());
      if (!raw) return;
      const parsed = JSON.parse(raw) as SerializedBuildPiece[];
      if (!Array.isArray(parsed)) return;
      const foundations = parsed.filter(
        (item) =>
          item &&
          (item.type === 'timber_foundation' ||
            item.type === 'stone_foundation' ||
            item.type === 'castle_flagstone_floor' ||
            item.type === 'rebar_foundation_slab')
      );
      const others = parsed.filter(
        (item) =>
          item &&
          item.type in BUILD_PIECE_BY_ID &&
          item.type !== 'timber_foundation' &&
          item.type !== 'stone_foundation' &&
          item.type !== 'castle_flagstone_floor' &&
          item.type !== 'rebar_foundation_slab'
      );
      const shiftedFoundations: { x: number; z: number; dy: number }[] = [];
      for (const item of foundations) {
        const gy = RealTerrainDEM.getTerrainHeight(item.x, item.z);
        const safeY =
          item.y > gy + 0.85 || item.y < gy + 0.14 ? gy + 0.25 : item.y;
        shiftedFoundations.push({ x: item.x, z: item.z, dy: safeY - item.y });
        this.spawnPiece(
          item.type,
          item.x,
          safeY,
          item.z,
          item.rotSteps ?? 0,
          false,
          item.tier ?? 'timber',
          2,
          null,
          item.id,
          undefined,
          undefined,
          !!item.placedWithKit
        );
      }
      for (const item of others) {
        let targetY = item.y;
        let bestDist = 2.4;
        let matchedDy = 0;
        for (const f of shiftedFoundations) {
          const d = Math.hypot(item.x - f.x, item.z - f.z);
          if (d < bestDist) {
            bestDist = d;
            matchedDy = f.dy;
          }
        }
        if (bestDist < 2.4) {
          targetY += matchedDy;
        }
        this.spawnPiece(
          item.type,
          item.x,
          targetY,
          item.z,
          item.rotSteps ?? 0,
          !!item.isOpen,
          item.tier ?? 'timber',
          item.waterSips ?? 2,
          item.trophyId ?? null,
          item.id,
          item.label,
          item.storageItems,
          !!item.placedWithKit,
          {
            cropType: item.cropType ?? null,
            growthStage: item.growthStage ?? 0,
            watered: !!item.watered,
            fertilized: !!item.fertilized,
            plantedAt: item.plantedAt,
            compostCount: item.compostCount,
            compostStartedAt: item.compostStartedAt,
            fertilizerReady: item.fertilizerReady,
            barrelWater: item.barrelWater,
            lightOn: item.lightOn,
            autoNight: item.autoNight,
            lightMode: item.lightMode,
            solarBatteryPct: item.solarBatteryPct,
            trapArmed: item.trapArmed,
            caughtFishItems: item.caughtFishItems,
            categoryTag: item.categoryTag,
          }
        );
      }
    } catch {
      // Ignore corrupt storage
    }
  }

  public dispose(): void {
    for (const id of Array.from(this.pieces.keys())) {
      this.removePieceById(id);
    }
    for (const pl of this.lanternLightPool) {
      this.scene.remove(pl);
      pl.dispose();
    }
    this.lanternLightPool = [];
    while (this.ghostRoot.children.length > 0) {
      const child = this.ghostRoot.children[0];
      child.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) (obj as THREE.Mesh).geometry.dispose();
      });
      this.ghostRoot.remove(child);
    }
    this.scene.remove(this.ghostRoot);
    this.scene.remove(this.dustMesh);
    this.dustMesh.geometry.dispose();
    this.scene.remove(this.pollinatorMesh);
    this.pollinatorMesh.geometry.dispose();
    this.scene.remove(this.sprinklerMistMesh);
    this.sprinklerMistMesh.geometry.dispose();
    for (const parts of this.propPrefabCache.values()) {
      for (const part of parts) {
        part.geo.dispose();
      }
    }
    this.propPrefabCache.clear();
    this.ownedMaterials.forEach((m) => m.dispose());
    this.ownedTextures.forEach((t) => t.dispose());
    this.ownedMaterials = [];
    this.ownedTextures = [];
  }
}
