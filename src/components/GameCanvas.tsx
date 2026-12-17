import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Compass, RefreshCw } from 'lucide-react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RealTerrainDEM } from '../engine/RealTerrainDEM';
import { GeoProjection, RealLocality } from '../engine/GeoProjection';
import { ChunkManager } from '../engine/ChunkManager';
import { TerrainSculptor } from '../engine/TerrainSculptor';
import { CraftingSystem } from '../engine/CraftingSystem';
import { VehicleController, VehicleEntity } from '../engine/VehicleController';
import { SmartSpawner } from '../engine/SmartSpawner';
import { VisceralFXManager } from '../engine/VisceralFXManager';
import { FloraBiomeMapper } from '../engine/FloraBiomeMapper';
import { RegionalFloraInstancer } from '../engine/RegionalFloraInstancer';
import { BlockbenchFloraFactory, HoodooVariant } from '../engine/BlockbenchFloraFactory';
import { RealWeatherService, WeatherData, ManualWeatherPreset, ClimateSourceMode } from '../engine/RealWeatherService';
import { PaleoWeatherDirector, PaleoSeasonId, getWintonWeatherFishingInfo } from '../engine/PaleoWeatherDirector';
import { SeasonDirector, SeasonNestingMode } from '../engine/SeasonDirector';
import { RealAudioEngine, FootstepSurface } from '../engine/RealAudioEngine';
import { MusicDirector } from '../engine/MusicDirector';
import { AssetCache, KPG_END_CRETACEOUS_REGIONS } from '../engine/AssetCache';
import { GamepadController, InputGlyphKind } from '../engine/GamepadController';
import {
  bakeStaticGroupToAtlasMesh,
  createInstancedAlphaBasicMaterial,
  updateCreatureShaderEnvironment,
} from '../engine/RigOptimizationUtils';
import { PlayerBlockbenchModel, FirstPersonToolRig, PlayerActiveTool } from '../engine/PlayerBlockbenchModel';
import {
  BaseBuilderSystem,
  BuildCraftHook,
  BuildMaterialTier,
  BuildPlacementPreview,
  BUILD_PIECES,
  isFarmPlotPiece,
  MATERIAL_TIER_LABELS,
  StorageDemolishTransferFn,
  TrophySpecimenId,
  SerializedBuildPiece,
} from '../engine/BaseBuilderSystem';
import {
  FIELD_STORAGE_ITEM_CATALOG,
  SurvivalSystem,
  SurvivalSnapshot,
  SurvivalFoodId,
  StorageItemId,
} from '../engine/SurvivalSystem';
import type { PlayerOutpostPin } from './LocationMapModal';
import {
  PrimitiveWeaponSystem,
  PrimitiveRecipeId,
  WeaponInventoryState,
} from '../engine/PrimitiveWeaponSystem';
import { PlayerSlopePhysics } from '../engine/PlayerSlopePhysics';
import { CollisionSystem } from '../engine/CollisionSystem';
import { CreatureAttentionTarget } from '../engine/CreatureAI';
import { WaterEventSystem, RIVER_WATER_LEVEL } from '../engine/WaterEventSystem';
import { AquaticBoundaryAI } from '../engine/AquaticBoundaryAI';
import { BlockbenchAquaticPreyManager } from '../engine/BlockbenchAquaticPrey';
import { BlockbenchDragonflySwarmManager } from '../engine/BlockbenchDragonflySwarm';
import { CretaceousInsectSwarmManager } from '../engine/CretaceousInsectSwarm';
import { PrehistoricMicroEcologySystem } from '../engine/PrehistoricMicroEcologySystem';
import { CretaceousFungiSystem } from '../engine/CretaceousFungiSystem';
import { CretaceousReefEcosystem } from '../engine/CretaceousReefEcosystem';
import { ObsidianCalderaSystem } from '../engine/ObsidianCalderaSystem';
import { RedstonePlateauSystem } from '../engine/RedstonePlateauSystem';
import { SuncarvedCanyonsSystem } from '../engine/SuncarvedCanyonsSystem';
import { evaluateSuncarvedCanyonsPoint, SUNCARVED_CANYON_CAMPS } from '../engine/SuncarvedCanyonsTerrain';
import { EdiacaranNilpenaEcology } from '../engine/EdiacaranNilpenaEcology';
import { resolveMuseumSpecimenId, MuseumSpecimenRecord } from '../data/museumSpecimens';
import type { TouchInputState } from './TouchControlsOverlay';
import { WorldCalendar, CalendarDateInfo } from '../engine/WorldCalendar';
import { PrehistoricFruitNodeManager } from '../engine/PrehistoricFruitNodes';
import { LooseRockScatter } from '../engine/LooseRockScatter';
import { FallenBranchScatter } from '../engine/FallenBranchScatter';
import { BetaFeatureManager } from '../engine/BetaFeatures';
import { SaveManager, SavedVehiclePose } from '../engine/SaveManager';
import { MultiplayerManager, RemoteBuildEvent, RemoteFireEvent } from '../engine/MultiplayerManager';
import { auth } from '../firebase';
import { FloraLifecycleSystem } from '../engine/FloraLifecycleSystem';
import { TreeToppleSystem } from '../engine/TreeToppleSystem';
import { MudTrackSystem } from '../engine/MudTrackSystem';
import { FoliageWindShader } from '../engine/FoliageWindShader';
import { CustomRiverSystem } from '../engine/CustomRiverSystem';
import { BlockbenchBurrows } from '../engine/BlockbenchBurrows';
import { BlockbenchPermianFlora } from '../engine/BlockbenchPermianFlora';
import { BlockbenchIceAgeFlora } from '../engine/BlockbenchIceAgeFlora';
import {
  setActiveRegion,
  getActiveRegion,
  CUTLER_LOCALITIES,
  getLimeCreekWashFactor,
  classifyCutlerStrataEra,
  getNextUndiscoveredEraBearing,
  PERMIAN_STRATA_BY_ID,
} from '../engine/PermianCutlerBiome';
import {
  classifyAlbertaStrataEra,
  getNextUndiscoveredAlbertaEraBearing,
  ALBERTA_STRATA_BY_ID,
  evaluateBearpawBay,
  getActiveAlbertaHorizon,
  getKpgAshCoalEnabled,
} from '../engine/AlbertaCanyonBiome';
import {
  ICE_AGE_LOCALITIES,
  ICE_AGE_ZONE_BY_ID,
  classifyIceAgeZone,
  getNextUndiscoveredIceAgeZoneBearing,
} from '../engine/IceAgeBiome';
import {
  KEM_KEM_LOCALITIES,
  KEM_KEM_ZONE_BY_ID,
  classifyKemKemZone,
  evaluateTethysDeltaMouthWeight,
  getActiveKemKemSector,
  getNextUndiscoveredKemKemZoneBearing,
} from '../engine/KemKemBiome';
import {
  getEraWorldSpec,
  toHexNumber,
  kem_kemPalette,
  dinosaur_parkPalette,
  alberta_hcfPalette,
  alberta_kpgPalette,
  eromanga_wintonPalette,
  cedar_mountainPalette,
  coahuilaPalette,
  zealandiaPalette,
} from '../engine/EraWorldRegistry';
import { getLaramidiaSlice } from '../engine/LaramidiaBiome';
import {
  classifyEromangaState,
  classifyObsidianCalderaSubBiome,
  classifyRedstonePlateauSubBiome,
  classifyPngSubSector,
  classifyQldSubBasin,
  classifyUnifiedContinentRegion,
  classifyWaSubBasin,
  evaluateCaiuaOasisTerrainAndWater,
  evaluateWhitsundayVolcanicArc,
  getEromangaSectorHasOceanAt,
  getEromangaStateSpec,
  getObsidianCalderaWaterZoneAt,
  getUnifiedCretaceousSectorAt,
  isInsideObsidianCaldera,
  isInsideRedstonePlateau,
  WHITSUNDAY_CALDERAS,
} from '../engine/EromangaBiome';
import {
  getActiveHorizonSpecForZone,
  getActiveSiteStrataHorizon,
  localTangentMetersToGps,
  resolvePuzzleZoneAtWorldPos,
  subscribeSiteStrataHorizon,
} from '../engine/PrehistoricEarthAtlas';
import {
  ZEALANDIA_DOCKS,
  classifyZealandiaSector,
  getActiveZealandiaSliceSpec,
  getZealandiaDockSurfaceY,
  getZealandiaSlice,
} from '../engine/ZealandiaBiome';
import {
  SOLOMON_DOCKS,
  SOLOMON_TERRANES,
  classifySolomonTerrane,
  getSolomonDockSurfaceY,
} from '../engine/SolomonIslandsBiome';
import { SolomonPelagicEcology } from '../engine/SolomonPelagicEcology';
import { PrehistoricGateSystem } from '../engine/PrehistoricGateSystem';
import { findSafeSpawn } from '../engine/SafeSpawnSystem';
import { QuestSystem, QuestRewardEvent } from '../engine/QuestSystem';
import {
  Species,
  CreatureState,
  AIBehavior,
  DocumentaryBehaviorKind,
  WeaponType,
  ExpeditionRegionId,
  PermianStrataEraId,
  AlbertaStrataEraId,
  IceAgeZoneId,
  KemKemZoneId,
  FossilNode,
  CapturedSpecimen,
} from '../types/paleo';
import { SPECIES_CATALOG } from '../data/speciesCatalog';
import { COMPENDIUM_FLORA_CATALOG } from '../data/australianFloraCatalog';
import { LOST_BASIN_LOCALITIES } from '../data/drumhellerLocalities';

export interface ThermalStatus {
  isChilled: boolean;
  chillLevel: number; // 0..1
  warmthSource: 'none' | 'campfire' | 'vehicle';
  tempC: number;
}

const _camDirScratch = new THREE.Vector3();
const _tmpSkyZenith = new THREE.Color();
const _tmpSkyHorizon = new THREE.Color();

export interface ScannerLockInfo {
  name: string;
  hp: number;
  maxHp: number;
  behavior: string;
  weaponType: WeaponType;
  aggroLabel: string;
  torpor: number;
  maxTorpor: number;
  isTranquilized: boolean;
  customNickname?: string;
  isArmored?: boolean;
  isEnraged?: boolean;
  isWindup?: boolean;
  windupType?: string | null;
  documentaryState?: DocumentaryBehaviorKind | null;
}

export type ActiveToolId = PlayerActiveTool;

export interface SonarContactTelemetry {
  dx: number;
  dz: number;
  kind: 'predator' | 'nest' | 'rare';
  label: string;
}

export interface SonarTelemetry {
  active: boolean;
  stormWarning: boolean;
  contacts: SonarContactTelemetry[];
}

export interface SplitScreenHUDData {
  active: boolean;
  p1MountLabel: string | null;
  p2Health: number;
  p2MaxHealth: number;
  p2Stamina: number;
  p2Tool: PlayerActiveTool;
  p2MountLabel: string | null;
  p2Prompt: string | null;
}

export interface BuildHUDState {
  isBuildMode: boolean;
  selectedPieceIndex: number;
  freeBuild: boolean;
  preview: BuildPlacementPreview;
  placedCount: number;
  materialTier: BuildMaterialTier;
}

export interface ActionToastInfo {
  text: string;
  tone: 'timber' | 'stone' | 'build' | 'info' | 'warn';
}

export interface BuildControlHandle {
  selectTool: (tool: ActiveToolId) => void;
  selectSpearSlot: () => void;
  toggleBuildMode: (force?: boolean) => void;
  selectBuildPiece: (index: number) => void;
  toggleFreeBuild: () => void;
  rotateBuildPiece: () => void;
  cycleBuildTier: () => void;
  undoBuild: () => void;
  craftWeapon: (recipeId: PrimitiveRecipeId) => void;
  craftWeaponFromModal: (
    recipeId:
      | 'flint_spear'
      | 'ore_hunting_pike'
      | 'expedition_field_bow'
      | 'flint_arrows'
      | 'ore_arrows'
      | 'obsidian_iron_pickaxe'
      | 'titanium_core_pickaxe'
      | 'crystal_desert_halberd'
      | 'crystal_magnum_rifle'
      | 'magnum_ammo'
      | 'cave_blackpowder_magnum_ammo'
      | 'venom_heavy_tranq_darts'
      | 'claw_fletched_arrows'
      | 'ivory_flint_spear_bundle'
  ) => void;
  setStorageContainerOpen: (pieceId: string, open: boolean) => void;
  cycleArrowTier: () => void;
  cycleTranqTier: () => void;
  toggleTorch: () => void;
  sipCanteen: () => void;
  quickEat: () => void;
  toggleSkiffAnchor: () => void;
  deployCraftedSkiff: () => void;
  setPedestalTrophy: (pieceId: string, trophy: TrophySpecimenId | null) => void;
  getPlayerContainerQtys: () => Record<StorageItemId, number>;
  adjustPlayerContainerQty: (item: StorageItemId, delta: number) => boolean;
  getFieldStorageSnapshot: (pieceId: string) => {
    id: string;
    type: string;
    containerName: string;
    label: string;
    capacity: number;
    storageItems: Record<string, number>;
  } | null;
  getFieldStorageBackpackCounts: () => Record<string, number>;
  storeFieldStorageItem: (pieceId: string, itemId: string, amount: number) => void;
  takeFieldStorageItem: (pieceId: string, itemId: string, amount: number) => void;
  quickStackFieldStorage: (pieceId: string) => void;
  takeAllFieldStorage: (pieceId: string) => void;
  renameFieldStorage: (pieceId: string, label: string) => void;
  openVehicleTrunkIfAvailable: () => void;
  showToast: (text: string, tone?: ActionToastInfo['tone']) => void;
  captureSaveSnapshot: () => {
    playerPos: { x: number; y: number; z: number };
    playerHeading: number;
    health: number;
    maxHealth: number;
    stamina: number;
    maxStamina: number;
    xp: number;
    activeTool: string;
    craftingInventory: {
      timber: number;
      stick: number;
      flint_stone: number;
      scrap_metal: number;
      plant_fiber: number;
      amber_resin: number;
      fossil_bone: number;
      hide: number;
      lovellea_seeds: number;
      fern_spores: number;
      horsetail_shoots: number;
      ginkgo_seeds: number;
      cycad_bulb: number;
      lotus_tuber: number;
      podocarp_cutting: number;
      paleo_fertilizer: number;
      cut_stone_bricks: number;
      iron_braced_timber: number;
      sandstone_slate: number;
      titanium_bauxite_ore: number;
      amber_quartz_crystal: number;
      magma_sun_crystal: number;
      deep_tunnel_prism: number;
      coal_ore: number;
      metal_rebar_frame: number;
      sulfur_ore: number;
      obsidian_shard: number;
      saltpeter_ore: number;
      sharp_claws_fangs: number;
      armor_plate_shards: number;
      blubber_oil: number;
      thick_fur_pelt: number;
      ivory_tusk_shards: number;
      chitin_shell: number;
      venom_gland: number;
      redwood_heartwood: number;
      larch_polar_timber: number;
      cedar_shingle_bark: number;
      ginkgo_nut_oil: number;
      czekanowskia_thatch: number;
    };
    weaponInventory: WeaponInventoryState;
    vehicles: SavedVehiclePose[];
  };
  capturePhotoPng: () => void;
  setPhotoModeFov: (fov: number) => void;
  setPhotoTimeScale: (scale: 0 | 0.25 | 1) => void;
  setPhotoWatermark: (enabled: boolean) => void;
  togglePhotoMode: () => void;
  exitPhotoMode: () => void;
  toggleHeadlamp: () => void;
  toggleThermalVisor: () => void;
  toggleReconDrone: () => void;
  focusCanvasAndLock: () => void;
  syncWorldStructures?: (structures: SerializedBuildPiece[]) => void;
  getPlacedStructuresSnapshot?: () => SerializedBuildPiece[];
}

export interface SaveRestoreSnapshot {
  x: number;
  y: number;
  z: number;
  heading: number;
  health: number;
  stamina: number;
  xp: number;
  activeTool: string;
  craftingInventory: {
    timber: number;
    stick?: number;
    flint_stone: number;
    scrap_metal: number;
    plant_fiber: number;
    amber_resin: number;
    fossil_bone?: number;
    hide?: number;
    lovellea_seeds?: number;
    fern_spores?: number;
    horsetail_shoots?: number;
    ginkgo_seeds?: number;
    cycad_bulb?: number;
    lotus_tuber?: number;
    podocarp_cutting?: number;
    paleo_fertilizer?: number;
    cut_stone_bricks?: number;
    iron_braced_timber?: number;
    sandstone_slate?: number;
    titanium_bauxite_ore?: number;
    amber_quartz_crystal?: number;
    magma_sun_crystal?: number;
    deep_tunnel_prism?: number;
    coal_ore?: number;
    metal_rebar_frame?: number;
    sulfur_ore?: number;
    obsidian_shard?: number;
    saltpeter_ore?: number;
    sharp_claws_fangs?: number;
    armor_plate_shards?: number;
    blubber_oil?: number;
    thick_fur_pelt?: number;
    ivory_tusk_shards?: number;
    chitin_shell?: number;
    venom_gland?: number;
    redwood_heartwood?: number;
    larch_polar_timber?: number;
    cedar_shingle_bark?: number;
    ginkgo_nut_oil?: number;
    czekanowskia_thatch?: number;
  };
  weaponInventory?: Partial<WeaponInventoryState>;
  vehicles?: SavedVehiclePose[];
}

interface GameCanvasProps {
  activeRegion: ExpeditionRegionId;
  graphicsQuality: 'low' | 'medium' | 'high';
  climateSource: ClimateSourceMode;
  paleoSeason: PaleoSeasonId;
  weatherPreset: ManualWeatherPreset;
  seasonMode: SeasonNestingMode;
  activeBeaconLocality: RealLocality | null;
  onUpdateHUD: (data: {
    gps: { lat: number; lon: number };
    elevationASL: number;
    headingDeg: number;
    headingCardinal: string;
    nearestLocality: string;
    activeBeacon: RealLocality | null;
    beaconDistanceM: number | null;
    weather: WeatherData;
    calendar: CalendarDateInfo;
    xp: number;
    health: number;
    maxHealth: number;
    damageFlash: number;
    isHealingAtCamp: boolean;
    canRestAtCamp: boolean;
    groundMoisture: number;
    stamina: number;
    maxStamina: number;
    scannedCount: number;
    isScanning: boolean;
    scanProgress: number;
    scannedTargetSpecies: Species | null;
    scannedTrackwayLabel: string | null;
    scannerLockInfo: ScannerLockInfo | null;
    nearbyInteractPrompt: string | null;
    activeVehicle: VehicleEntity | null;
    nearbyVehiclePrompt: string | null;
    currentPermianEraId?: PermianStrataEraId;
    permianBearingHint?: string | null;
    currentAlbertaEraId?: AlbertaStrataEraId;
    albertaBearingHint?: string | null;
    currentIceAgeZoneId?: IceAgeZoneId;
    iceAgeBearingHint?: string | null;
    currentKemKemZoneId?: KemKemZoneId;
    kemKemBearingHint?: string | null;
    thermalStatus?: ThermalStatus;
    isSwimming?: boolean;
    isUnderwater?: boolean;
    oxygen?: number;
    isCrouching?: boolean;
    bowDrawCharge?: number;
    spearAimCharge?: number;
    activeTool?: ActiveToolId;
    timberCount?: number;
    stoneCount?: number;
    stickCount?: number;
    weaponInventory?: WeaponInventoryState;
    buildHud?: BuildHUDState;
    craftedKits?: Record<string, number>;
    actionToast?: ActionToastInfo | null;
    tranqAdsActive?: boolean;
    survival?: SurvivalSnapshot;
    sonarTelemetry?: SonarTelemetry;
    thermalVisorOn?: boolean;
    reconDroneActive?: boolean;
    reconDroneDistM?: number;
    inputGlyph?: InputGlyphKind;
    splitScreenHud?: SplitScreenHUDData;
  }) => void;
  survivalSystem: SurvivalSystem;
  craftingSystemRef: React.MutableRefObject<CraftingSystem | null>;
  smartSpawnerRef: React.MutableRefObject<SmartSpawner | null>;
  buildControlRef?: React.MutableRefObject<BuildControlHandle | null>;
  playerPoseRef?: React.MutableRefObject<{ position: THREE.Vector3; heading: number }>;
  isPlayerSwimmingRef?: React.MutableRefObject<boolean>;
  rescueFnRef?: React.MutableRefObject<((targetX?: number, targetZ?: number) => void) | null>;
  restHealFnRef?: React.MutableRefObject<(() => void) | null>;
  onOpenRestModal?: () => void;
  onOpenGateModal?: () => void;
  onOpenChestModal?: () => void;
  onOpenFieldStorage?: (pieceId: string) => void;
  onCloseFieldStorage?: () => void;
  onBuildStateChanged?: () => void;
  onOpenVehicleTrunkModal?: () => void;
  onOpenCampfireModal?: () => void;
  onOpenTrophyPedestalModal?: (pieceId: string, currentTrophy: TrophySpecimenId | null) => void;
  onOutpostsChanged?: (outposts: PlayerOutpostPin[]) => void;
  onQuestCompleted?: (rewards: QuestRewardEvent[]) => void;
  onSpecimenCaptured?: (specimen: CapturedSpecimen) => void;
  onPlayerKnockedOut?: (info: { attackerName: string; attackType: string }) => void;
  scannedSpeciesIds: Set<string>;
  onSpeciesScanned: (species: Species) => void;
  onFloraScanned?: (floraId: string) => void;
  onBurrowEcologyLogged?: () => void;
  observedBehaviorNotes?: Record<string, DocumentaryBehaviorKind[]>;
  onBehaviorNoteObserved?: (speciesId: string, behavior: DocumentaryBehaviorKind) => void;
  discoveredPermianEras?: Set<PermianStrataEraId>;
  onDiscoverPermianEra?: (eraId: PermianStrataEraId) => void;
  onSamplePermianFossil?: (node: FossilNode) => void;
  discoveredAlbertaEras?: Set<AlbertaStrataEraId>;
  onDiscoverAlbertaEra?: (eraId: AlbertaStrataEraId) => void;
  onSampleAlbertaFossil?: (node: FossilNode) => void;
  discoveredIceAgeZones?: Set<IceAgeZoneId>;
  onDiscoverIceAgeZone?: (zoneId: IceAgeZoneId) => void;
  onSampleIceAgeFossil?: (node: FossilNode) => void;
  discoveredKemKemZones?: Set<KemKemZoneId>;
  onDiscoverKemKemZone?: (zoneId: KemKemZoneId) => void;
  onSampleKemKemFossil?: (node: FossilNode) => void;
  onSamplePaleoOutcrop?: (node: FossilNode) => void;
  initialRestorePayload?: SaveRestoreSnapshot | null;
  onPhotoModeChange?: (active: boolean, fov: number, timeScale?: 0 | 0.25 | 1, watermark?: boolean) => void;
  onMuseumSpecimenUnlocked?: (specimen: MuseumSpecimenRecord) => void;
  onHeadlampChange?: (on: boolean) => void;
  touchInputRef?: React.MutableRefObject<TouchInputState>;
  onOpenMapFallback?: () => void;
  onPauseRequest?: () => void;
  onOpenMapRequest?: () => void;
  isTitleMode?: boolean;
  isSimulationPaused?: boolean;
  mouseSensitivity?: number;
  invertY?: boolean;
  renderDistance?: number;
  shadowsEnabled?: boolean;
  highDpr?: boolean;
  initialSpawnTarget?: { x: number; z: number } | null;
  splitScreenEnabled?: boolean;
  spawnMode?: 'site_authentic' | 'random_mix';
}

export const GameCanvas: React.FC<GameCanvasProps> = ({
  activeRegion,
  graphicsQuality,
  climateSource,
  paleoSeason,
  weatherPreset,
  seasonMode,
  activeBeaconLocality,
  onUpdateHUD,
  survivalSystem,
  craftingSystemRef,
  smartSpawnerRef,
  buildControlRef,
  playerPoseRef,
  isPlayerSwimmingRef,
  rescueFnRef,
  restHealFnRef,
  onOpenRestModal,
  onOpenGateModal,
  onOpenChestModal,
  onOpenFieldStorage,
  onCloseFieldStorage,
  onBuildStateChanged,
  onOpenVehicleTrunkModal,
  onOpenCampfireModal,
  onOpenTrophyPedestalModal,
  onOutpostsChanged,
  onQuestCompleted,
  onSpecimenCaptured,
  onPlayerKnockedOut,
  scannedSpeciesIds,
  onSpeciesScanned,
  onFloraScanned,
  onBurrowEcologyLogged,
  observedBehaviorNotes,
  onBehaviorNoteObserved,
  discoveredPermianEras,
  onDiscoverPermianEra,
  onSamplePermianFossil,
  discoveredAlbertaEras,
  onDiscoverAlbertaEra,
  onSampleAlbertaFossil,
  discoveredIceAgeZones,
  onDiscoverIceAgeZone,
  onSampleIceAgeFossil,
  discoveredKemKemZones,
  onDiscoverKemKemZone,
  spawnMode = 'site_authentic',
  onSampleKemKemFossil,
  onSamplePaleoOutcrop,
  initialRestorePayload,
  onPhotoModeChange,
  onMuseumSpecimenUnlocked,
  onHeadlampChange,
  touchInputRef,
  onOpenMapFallback,
  onPauseRequest,
  onOpenMapRequest,
  isTitleMode = false,
  isSimulationPaused = false,
  mouseSensitivity = 1.0,
  invertY = false,
  renderDistance = 1.0,
  shadowsEnabled = true,
  highDpr = false,
  initialSpawnTarget = null,
  splitScreenEnabled = false,
}) => {
  const isTitleModeRef = useRef(isTitleMode);
  isTitleModeRef.current = isTitleMode;
  const isSimPausedRef = useRef(isSimulationPaused);
  isSimPausedRef.current = isSimulationPaused;
  const splitScreenEnabledRef = useRef(splitScreenEnabled);
  splitScreenEnabledRef.current = splitScreenEnabled;
  const onPauseRequestRef = useRef(onPauseRequest);
  onPauseRequestRef.current = onPauseRequest;
  const onOpenMapRequestRef = useRef(onOpenMapRequest);
  onOpenMapRequestRef.current = onOpenMapRequest;
  const onOpenMapFallbackRef = useRef(onOpenMapFallback);
  onOpenMapFallbackRef.current = onOpenMapFallback;
  const mouseSensitivityRef = useRef(mouseSensitivity);
  mouseSensitivityRef.current = mouseSensitivity;
  const invertYRef = useRef(invertY);
  invertYRef.current = invertY;
  const renderDistanceRef = useRef(renderDistance);
  renderDistanceRef.current = renderDistance;
  const shadowsEnabledRef = useRef(shadowsEnabled);
  shadowsEnabledRef.current = shadowsEnabled;
  const highDprRef = useRef(highDpr);
  highDprRef.current = highDpr;
  const onPhotoModeChangeRef = useRef(onPhotoModeChange);
  onPhotoModeChangeRef.current = onPhotoModeChange;
  const onMuseumSpecimenUnlockedRef = useRef(onMuseumSpecimenUnlocked);
  onMuseumSpecimenUnlockedRef.current = onMuseumSpecimenUnlocked;
  const onHeadlampChangeRef = useRef(onHeadlampChange);
  onHeadlampChangeRef.current = onHeadlampChange;
  const onOpenFieldStorageRef = useRef(onOpenFieldStorage);
  onOpenFieldStorageRef.current = onOpenFieldStorage;
  const onCloseFieldStorageRef = useRef(onCloseFieldStorage);
  onCloseFieldStorageRef.current = onCloseFieldStorage;
  const onBuildStateChangedRef = useRef(onBuildStateChanged);
  onBuildStateChangedRef.current = onBuildStateChanged;
  const openFieldStoragePieceIdRef = useRef<string | null>(null);
  const mountRef = useRef<HTMLDivElement>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [webglRetryTick, setWebglRetryTick] = useState(0);

  // Mutable Simulation Refs (zero React re-renders in 60fps loop)
  const playerPosRef = useRef(new THREE.Vector3(-4.5, 1.0, 6.5));
  const playerYawRef = useRef(-0.45); // Facing North-East past crash plane & dirtbike out over the canyon & Red Deer River!
  const playerPitchRef = useRef(0.24);
  const cameraDistRef = useRef(6.8);
  const isSprintingRef = useRef(false);
  const staminaRef = useRef(100);
  const maxStamina = 100;
  const healthRef = useRef(100);
  const maxHealth = 100;
  const damageFlashRef = useRef(0);
  const isKnockedOutRef = useRef(false);
  const knockbackVelRef = useRef(new THREE.Vector2(0, 0));
  const xpRef = useRef(250);

  const isScanningRef = useRef(false);
  const scanProgressRef = useRef(0);
  const scannedPopupRef = useRef<Species | null>(null);
  const scannedPopupTimerRef = useRef(0);
  const scannedTrackwayRef = useRef<string | null>(null);
  const scannedTrackwayTimerRef = useRef(0);
  const activeToolRef = useRef<ActiveToolId>('rock_hammer');
  const actionToastRef = useRef<ActionToastInfo | null>(null);
  const actionToastTimerRef = useRef(0);

  const vehicleControllerRef = useRef<VehicleController | null>(null);
  const chunkManagerRef = useRef<ChunkManager | null>(null);
  const terrainSculptorRef = useRef<TerrainSculptor | null>(null);
  const fxManagerRef = useRef<VisceralFXManager | null>(null);
  const beaconGroupRef = useRef<THREE.Group | null>(null);

  const scannedIdsRef = useRef(scannedSpeciesIds);
  scannedIdsRef.current = scannedSpeciesIds;
  const spawnModeRef = useRef<'site_authentic' | 'random_mix'>(spawnMode);
  spawnModeRef.current = spawnMode;
  useEffect(() => {
    smartSpawnerRef.current?.setSpawnMode(spawnMode);
  }, [spawnMode, smartSpawnerRef]);
  const discoveredErasRef = useRef(discoveredPermianEras ?? new Set<PermianStrataEraId>());
  discoveredErasRef.current = discoveredPermianEras ?? new Set<PermianStrataEraId>();
  const discoveredAlbertaErasRef = useRef(discoveredAlbertaEras ?? new Set<AlbertaStrataEraId>());
  discoveredAlbertaErasRef.current = discoveredAlbertaEras ?? new Set<AlbertaStrataEraId>();
  const discoveredIceAgeZonesRef = useRef(discoveredIceAgeZones ?? new Set<IceAgeZoneId>());
  discoveredIceAgeZonesRef.current = discoveredIceAgeZones ?? new Set<IceAgeZoneId>();
  const discoveredKemKemZonesRef = useRef(discoveredKemKemZones ?? new Set<KemKemZoneId>());
  discoveredKemKemZonesRef.current = discoveredKemKemZones ?? new Set<KemKemZoneId>();
  const onUpdateHUDRef = useRef(onUpdateHUD);
  onUpdateHUDRef.current = onUpdateHUD;
  const onSpeciesScannedRef = useRef(onSpeciesScanned);
  onSpeciesScannedRef.current = onSpeciesScanned;
  const onFloraScannedRef = useRef(onFloraScanned);
  onFloraScannedRef.current = onFloraScanned;
  const onBurrowEcologyLoggedRef = useRef(onBurrowEcologyLogged);
  onBurrowEcologyLoggedRef.current = onBurrowEcologyLogged;
  const observedBehaviorNotesRef = useRef(observedBehaviorNotes ?? {});
  observedBehaviorNotesRef.current = observedBehaviorNotes ?? {};
  const onBehaviorNoteObservedRef = useRef(onBehaviorNoteObserved);
  onBehaviorNoteObservedRef.current = onBehaviorNoteObserved;
  const onDiscoverPermianEraRef = useRef(onDiscoverPermianEra);
  onDiscoverPermianEraRef.current = onDiscoverPermianEra;
  const onSamplePermianFossilRef = useRef(onSamplePermianFossil);
  onSamplePermianFossilRef.current = onSamplePermianFossil;
  const onDiscoverAlbertaEraRef = useRef(onDiscoverAlbertaEra);
  onDiscoverAlbertaEraRef.current = onDiscoverAlbertaEra;
  const onSampleAlbertaFossilRef = useRef(onSampleAlbertaFossil);
  onSampleAlbertaFossilRef.current = onSampleAlbertaFossil;
  const onDiscoverIceAgeZoneRef = useRef(onDiscoverIceAgeZone);
  onDiscoverIceAgeZoneRef.current = onDiscoverIceAgeZone;
  const onSampleIceAgeFossilRef = useRef(onSampleIceAgeFossil);
  onSampleIceAgeFossilRef.current = onSampleIceAgeFossil;
  const onDiscoverKemKemZoneRef = useRef(onDiscoverKemKemZone);
  onDiscoverKemKemZoneRef.current = onDiscoverKemKemZone;
  const onSampleKemKemFossilRef = useRef(onSampleKemKemFossil);
  onSampleKemKemFossilRef.current = onSampleKemKemFossil;
  const onSamplePaleoOutcropRef = useRef(onSamplePaleoOutcrop);
  onSamplePaleoOutcropRef.current = onSamplePaleoOutcrop;
  const onPlayerKnockedOutRef = useRef(onPlayerKnockedOut);
  onPlayerKnockedOutRef.current = onPlayerKnockedOut;
  const onOpenRestModalRef = useRef(onOpenRestModal);
  onOpenRestModalRef.current = onOpenRestModal;
  const onOpenGateModalRef = useRef(onOpenGateModal);
  onOpenGateModalRef.current = onOpenGateModal;
  const onQuestCompletedRef = useRef(onQuestCompleted);
  onQuestCompletedRef.current = onQuestCompleted;
  const onSpecimenCapturedRef = useRef(onSpecimenCaptured);
  onSpecimenCapturedRef.current = onSpecimenCaptured;
  const activeBeaconRef = useRef(activeBeaconLocality);
  activeBeaconRef.current = activeBeaconLocality;
  const seatedStateRef = useRef<{
    pieceId: string;
    seatX: number;
    seatY: number;
    seatZ: number;
    seatYaw: number;
    standX: number;
    standZ: number;
    label: string;
  } | null>(null);

  useEffect(() => {
    if (!mountRef.current) return;
    setActiveRegion(activeRegion);
    const eraSpec = getEraWorldSpec(activeRegion);
    const isLostBasin = eraSpec.terrainMode === 'legacy_lost_basin';
    const isCutler = eraSpec.terrainMode === 'legacy_cutler';
    const isIceAge = eraSpec.terrainMode === 'legacy_ice_age';
    const isKemKem = eraSpec.terrainMode === 'legacy_kem_kem';
    const isPaleoDem = eraSpec.terrainMode === 'paleo_dem';
    const isSnowWorld = Boolean(eraSpec.climate.snowEnabled);
    AssetCache.regionIdUniform.value = isIceAge ? 2.0 : isCutler ? 1.0 : 0.0;
    if (isLostBasin || isKemKem || isPaleoDem) {
      AssetCache.customSkyWeightUniform.value = 1.0;
      AssetCache.customSkyZenithUniform.value.setHex(eraSpec.climate.skyZenithHex);
      AssetCache.customSkyHorizonUniform.value.setHex(eraSpec.climate.skyHorizonHex);
      AssetCache.customSkyEarthUniform.value.set(eraSpec.shader.groundFlatA);
    } else {
      AssetCache.customSkyWeightUniform.value = 0.0;
    }
    AssetCache.daylightUniform.value = 1.0;
    AssetCache.syncWeatherUniforms(PaleoWeatherDirector.currentWeather);

    const container = mountRef.current;
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    // Detect WebGL support & Software WebGL guard
    let hasWebGL = false;
    const isSoftwareGl = (() => {
      try {
        const probeCanvas = document.createElement('canvas');
        const gl2 = probeCanvas.getContext('webgl2');
        const gl = gl2 || probeCanvas.getContext('webgl');
        if (!gl) return true;
        hasWebGL = true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    if (!hasWebGL) {
      setWebglError('WebGL graphics acceleration is disabled or unsupported in this browser.');
      return;
    }

    // 1. High-Craft Renderer (with safe WebGL initialization fallback)
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: graphicsQuality !== 'low' && !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch (err) {
      setWebglError(
        err instanceof Error && err.message
          ? err.message
          : 'Unable to initialize the 3D WebGL viewport.'
      );
      return;
    }
    setWebglError(null);
    const isMobileTouchDevice =
      Boolean(window.matchMedia?.('(pointer: coarse)').matches) ||
      ('ontouchstart' in window && window.innerWidth <= 1024);
    const maxDesktopDpr = highDprRef.current ? 1.5 : 1.35;
    renderer.setSize(width, height);
    renderer.setPixelRatio(
      graphicsQuality === 'low' || isSoftwareGl
        ? 1
        : Math.min(window.devicePixelRatio || 1, isMobileTouchDevice ? 1.25 : maxDesktopDpr)
    );
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.09;
    renderer.shadowMap.enabled = shadowsEnabledRef.current && graphicsQuality !== 'low' && !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError('The 3D WebGL graphics context was interrupted by the browser or GPU.');
    };
    const handleContextRestored = () => {
      setWebglError(null);
      setWebglRetryTick((t) => t + 1);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    // 2. Scene, Physical Sky Dome, Crisp Canyon Horizon Fog & Studio PMREM Environment
    const scene = new THREE.Scene();
    const skyDome = AssetCache.createPhysicalSkyDome();
    scene.add(skyDome);

    const fogColorClear = new THREE.Color(eraSpec.climate.fogClearHex).lerp(
      new THREE.Color(eraSpec.climate.skyHorizonHex),
      0.72
    );
    const fogColorOvercast = new THREE.Color(eraSpec.climate.fogOvercastHex);
    const fogColorMonsoon = new THREE.Color(eraSpec.climate.fogStormHex);
    const fogColorSummerHaze = fogColorClear.clone().lerp(new THREE.Color(0xedd2a4), 0.22);
    const fogColorCoolFog = fogColorClear.clone().lerp(fogColorOvercast, 0.45);
    const fogColorTarget = fogColorClear.clone();
    const baseSunColor = new THREE.Color(eraSpec.climate.sunColorHex);
    const sunColorWarm = baseSunColor.clone();
    const sunColorSummer = baseSunColor.clone().lerp(new THREE.Color(0xffd796), 0.35);
    const sunColorStorm = baseSunColor.clone().lerp(new THREE.Color(0xd0dae5), 0.55);
    const sceneFog = new THREE.FogExp2(fogColorClear.getHex(), eraSpec.climate.fogDensityClear);
    scene.fog = sceneFog;
    AssetCache.fogColorUniform.value.copy(sceneFog.color);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    // 3. Camera (far = 3000m so the 2,500m distant valley/horizon terrain skirt renders seamlessly into fog)
    const camera = new THREE.PerspectiveCamera(56, width / height, 0.25, 3000);
    scene.add(camera);
    const cameraP2 = new THREE.PerspectiveCamera(58, Math.max(0.5, width * 0.5) / Math.max(1, height), 0.25, 1600);
    scene.add(cameraP2);
    const fpToolRig = new FirstPersonToolRig();
    camera.add(fpToolRig.root);

    // 4. Warm Key Sunlight + Sky/Canyon Bounce Hemisphere Fill
    const sunDir = new THREE.Vector3(0.52, isSnowWorld ? 0.50 : 0.62, 0.42).normalize();
    AssetCache.sunDirectionUniform.value.copy(sunDir);

    const sunLight = new THREE.DirectionalLight(
      eraSpec.climate.sunColorHex,
      isKemKem ? 2.85 : 2.75
    );
    sunLight.position.copy(sunDir).multiplyScalar(140);
    sunLight.castShadow = graphicsQuality !== 'low' && !isSoftwareGl;
    const shadowMapRes = graphicsQuality === 'high' && !isSoftwareGl && !isMobileTouchDevice ? 2048 : 1024;
    sunLight.shadow.mapSize.width = shadowMapRes;
    sunLight.shadow.mapSize.height = shadowMapRes;
    sunLight.shadow.camera.near = 1.0;
    sunLight.shadow.camera.far = 320;
    sunLight.shadow.camera.left = -27.5;
    sunLight.shadow.camera.right = 27.5;
    sunLight.shadow.camera.top = 27.5;
    sunLight.shadow.camera.bottom = -27.5;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.035;
    sunLight.shadow.radius = 2;
    scene.add(sunLight);
    scene.add(sunLight.target);

    const hemiLight = new THREE.HemisphereLight(
      eraSpec.climate.hemiSkyHex,
      eraSpec.climate.hemiGroundHex,
      isSnowWorld ? 1.02 : 0.95
    );
    scene.add(hemiLight);

    // Warm atmospheric rim backlight (zero shadow cost, adds crisp specular separation on Blockbench rigs)
    const rimLight = new THREE.DirectionalLight(0xffdfb2, 0.68);
    rimLight.position.set(-80, 48, -95);
    rimLight.castShadow = false;
    scene.add(rimLight);

    // Expedition Headlamp / Flashlight ([L] toggle, zero shadow cost)
    let headlampOn = false;
    const headlampLight = new THREE.SpotLight(0xfff4d6, 0, 58, Math.PI * 0.24, 0.45, 1.35);
    headlampLight.position.set(0, 0.12, 0);
    headlampLight.castShadow = false;
    const headlampTarget = new THREE.Object3D();
    headlampTarget.position.set(0, -0.1, -12);
    camera.add(headlampLight);
    camera.add(headlampTarget);
    headlampLight.target = headlampTarget;

    // 5a. Init terrain/flora/chunk streaming FIRST so every camp rig, outcrop, build plank & Ediacaran mat samples finalized heights on Frame 1!
    FloraLifecycleSystem.init(scene);
    TreeToppleSystem.init(scene);
    MudTrackSystem.init(scene);

    const chunkManager = new ChunkManager(scene);
    chunkManagerRef.current = chunkManager;
    chunkManager.update(playerPosRef.current.x, playerPosRef.current.z, 0);

    // Live Multi-Era Site Strata subscription (Before Dinos / Age of Dinos / After Dinos):
    // Rebuilds streamed local terrain heights & habitat-pure flora whenever the explorer flips strata horizons.
    const unsubSiteStrataHorizon = subscribeSiteStrataHorizon(() => {
      if (activeRegion !== 'eromanga_winton') return;
      chunkManager.rebuildAllChunkHeightsAndFlora();
      const newGroundY = RealTerrainDEM.getTerrainHeight(playerPosRef.current.x, playerPosRef.current.z);
      if (playerPosRef.current.y < newGroundY + 0.15) {
        playerPosRef.current.y = newGroundY + 0.25;
      }
    });

    // 5b. Basecamp / Crash Site / Ediacaran Time-Gate Field Beacon & Monumental Rim Overlook Formations
    const isZealandiaSubmerged =
      activeRegion === 'zealandia' && getZealandiaSlice() === 'nc_submerged_75ma';
    const isSubmergedPelagic = isZealandiaSubmerged || activeRegion === 'solomon_islands';
    const crashRig = isSubmergedPelagic
      ? {
          root: new THREE.Group(),
          propeller: new THREE.Group(),
          beaconLight: new THREE.PointLight(0x000000, 0, 0),
          updateSmoke: (_delta: number, _time: number) => {},
          reground: () => {},
          dispose: () => {},
        }
      : eraSpec.shader.basecampKind === 'ediacaran_beacon'
        ? buildEdiacaranFieldPlatform(scene)
        : eraSpec.shader.basecampKind === 'ice_outpost'
          ? buildIceAgeOutpost(scene)
          : eraSpec.shader.basecampKind === 'cutler_camp' || eraSpec.shader.basecampKind === 'expedition_outpost'
            ? buildCutlerBasecamp(scene)
            : buildDetailedCrashSite(scene);
    if (!crashRig.root.name) crashRig.root.name = 'Basecamp_Rig';

    // Zealandia & Solomon Islands Pelagic Research Floats / Docks (strict Blockbench BoxGeometry + NearestFilter)
    const zealandiaDockGroup = new THREE.Group();
    zealandiaDockGroup.name = 'Basecamp_Dock';
    const zealandiaDockGeos: THREE.BufferGeometry[] = [];
    if (activeRegion === 'zealandia' || activeRegion === 'solomon_islands') {
      const zSlice = getZealandiaSlice();
      const docks =
        activeRegion === 'solomon_islands' ? SOLOMON_DOCKS : ZEALANDIA_DOCKS[zSlice];
      const deckWoodMat = AssetCache.getPixelPaintMaterial('#7c5a3a', 0.85, 0.04);
      const beamWoodMat = AssetCache.getPixelPaintMaterial('#4d3826', 0.9, 0.04);
      const pontoonYellowMat = AssetCache.getPixelPaintMaterial('#d99b26', 0.48, 0.25);
      const railSteelMat = AssetCache.getPixelPaintMaterial('#4f5d66', 0.45, 0.65);
      const crateTealMat = AssetCache.getPixelPaintMaterial('#1e6d75', 0.62, 0.14);
      const beaconMat = new THREE.MeshStandardMaterial({
        color: 0x5eead4,
        emissive: 0x14b8a6,
        emissiveIntensity: 1.45,
        roughness: 0.25,
        metalness: 0.1,
      });

      const addDockBox = (
        parent: THREE.Group,
        w: number,
        h: number,
        d: number,
        px: number,
        py: number,
        pz: number,
        mat: THREE.Material
      ) => {
        const g = new THREE.BoxGeometry(w, h, d);
        zealandiaDockGeos.push(g);
        const m = new THREE.Mesh(g, mat);
        m.position.set(px, py, pz);
        m.castShadow = true;
        m.receiveShadow = true;
        parent.add(m);
      };

      for (const dock of docks) {
        const dockRoot = new THREE.Group();
        dockRoot.position.set(dock.x, RIVER_WATER_LEVEL, dock.z);
        const fullW = dock.halfW * 2;
        const fullD = dock.halfD * 2;
        const deckY = dock.deckHeightAboveWater;

        // Twin buoyant yellow pontoons flanking the research float
        addDockBox(dockRoot, 1.35, 0.92, fullD - 0.6, -dock.halfW + 0.95, 0.05, 0, pontoonYellowMat);
        addDockBox(dockRoot, 1.35, 0.92, fullD - 0.6, dock.halfW - 0.95, 0.05, 0, pontoonYellowMat);
        // Cross structural timber girders
        for (let gz = -dock.halfD + 1.0; gz <= dock.halfD - 1.0; gz += 2.6) {
          addDockBox(dockRoot, fullW - 0.4, 0.24, 0.34, 0, deckY - 0.22, gz, beamWoodMat);
        }
        // Solid planked research deck top flush at y = deckY
        addDockBox(dockRoot, fullW, 0.2, fullD, 0, deckY - 0.1, 0, deckWoodMat);

        // Perimeter corner mooring bollards & safety rails (leave south/east diving gap open!)
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            addDockBox(
              dockRoot,
              0.32,
              1.1,
              0.32,
              sx * (dock.halfW - 0.35),
              deckY + 0.55,
              sz * (dock.halfD - 0.35),
              railSteelMat
            );
          }
        }
        addDockBox(dockRoot, fullW - 0.7, 0.1, 0.1, 0, deckY + 1.0, -dock.halfD + 0.35, railSteelMat);
        addDockBox(dockRoot, 0.1, 0.1, fullD - 0.7, -dock.halfW + 0.35, deckY + 1.0, 0, railSteelMat);

        // Submerged steel diving ladder descending into the Conway shelf on the +Z edge
        for (const lx of [-0.42, 0.42]) {
          addDockBox(dockRoot, 0.08, 3.1, 0.08, lx, deckY - 0.95, dock.halfD + 0.12, railSteelMat);
        }
        for (let r = 0; r < 6; r++) {
          addDockBox(dockRoot, 0.84, 0.07, 0.09, 0, deckY - 0.2 - r * 0.42, dock.halfD + 0.12, railSteelMat);
        }

        // Specimen crates, diving tanks & solar telemetry beacon mast on NW deck corner
        addDockBox(dockRoot, 1.35, 0.78, 0.92, -dock.halfW + 1.85, deckY + 0.39, -dock.halfD + 1.45, crateTealMat);
        addDockBox(dockRoot, 0.92, 0.56, 0.82, -dock.halfW + 3.25, deckY + 0.28, -dock.halfD + 1.45, pontoonYellowMat);
        addDockBox(dockRoot, 0.16, 4.4, 0.16, dock.halfW - 1.1, deckY + 2.2, -dock.halfD + 1.1, railSteelMat);
        addDockBox(dockRoot, 0.48, 0.48, 0.48, dock.halfW - 1.1, deckY + 4.45, -dock.halfD + 1.1, beaconMat);

        zealandiaDockGroup.add(dockRoot);
      }
      mergeStaticGroupMeshesByMaterial(zealandiaDockGroup);
      zealandiaDockGeos.length = 0;
      zealandiaDockGroup.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          zealandiaDockGeos.push((obj as THREE.Mesh).geometry);
        }
      });
      scene.add(zealandiaDockGroup);
    }

    // 5b. Solomon Pelagic Sea (122–90 Ma · Ontong Java Float) deep-ocean volcanic plateau ecology
    //     Non-grid Malaita pillow basalt ridges, black-smoker hydrothermal vents, foraminiferal ooze,
    //     radiolarian chert outcrops, OAE1a black shale, and drifting marine snow plankton (zero coastal reefs).
    const solomonEcology = activeRegion === 'solomon_islands' ? new SolomonPelagicEcology(scene) : null;

    const overlookHoodoos = isIceAge
      ? placeIceAgeOutcrops(scene)
      : isCutler
        ? placeCutlerOutcrops(scene)
        : isLostBasin
          ? placeOverlookHoodoos(scene)
          : new THREE.Group();
    if (!overlookHoodoos.name) overlookHoodoos.name = 'Basecamp_Outcrops';

    // 6. Strict Blockbench 1.75m Paleontologist Explorer Rig (BoxGeometry ONLY + NearestFilter pixel art)
    const playerModel = new PlayerBlockbenchModel();
    const playerAvatar = playerModel.root;
    scene.add(playerAvatar);

    // Lightweight Player 2 Split-Screen Explorer Rig (shared scene, zero shadow pass, cobalt expedition vest)
    const player2Model = new PlayerBlockbenchModel({
      castShadow: false,
      vestHex: '#2563eb',
      vestSideHex: '#1d4ed8',
      name: 'Player2Explorer',
    });
    const player2Avatar = player2Model.root;
    player2Avatar.visible = false;
    scene.add(player2Avatar);

    // 9-Explorer Lightweight Remote Avatar Pool (shared scene, castShadow = false, drawCalls < 200)
    const mpManager = MultiplayerManager.getInstance();
    const REMOTE_VEST_PALETTES = [
      { main: '#e76f51', side: '#d45a3d' }, // Coral Ochre
      { main: '#2a9d8f', side: '#21867a' }, // Deep Teal
      { main: '#e9c46a', side: '#d4ad4e' }, // Warm Amber
      { main: '#457b9d', side: '#356380' }, // Steel Blue
      { main: '#84a98c', side: '#6b8f74' }, // Forest Sage
      { main: '#9b5de5', side: '#8347cc' }, // Violet
      { main: '#00bbf9', side: '#009ecc' }, // Cyan
      { main: '#f15bb5', side: '#db409c' }, // Rose Pink
      { main: '#d4a373', side: '#bc8a5f' }, // Sand Tan
    ];

    interface PooledRemoteRig {
      model: PlayerBlockbenchModel;
      avatar: THREE.Group;
      nametagCanvas: HTMLCanvasElement;
      nametagCtx: CanvasRenderingContext2D;
      nametagTexture: THREE.CanvasTexture;
      nametagSprite: THREE.Sprite;
      currentPos: THREE.Vector3;
      targetPos: THREE.Vector3;
      cachedName: string;
      active: boolean;
    }

    const remoteExplorerPool: PooledRemoteRig[] = [];
    for (let i = 0; i < 9; i++) {
      const pal = REMOTE_VEST_PALETTES[i];
      const model = new PlayerBlockbenchModel({
        castShadow: false,
        vestHex: pal.main,
        vestSideHex: pal.side,
        name: `RemoteExplorer_${i + 1}`,
      });
      const avatar = model.root;
      avatar.visible = false;

      const nCanvas = document.createElement('canvas');
      nCanvas.width = 256;
      nCanvas.height = 64;
      const nCtx = nCanvas.getContext('2d')!;
      const nTex = new THREE.CanvasTexture(nCanvas);
      nTex.minFilter = THREE.LinearFilter;
      nTex.magFilter = THREE.LinearFilter;
      const nMat = new THREE.SpriteMaterial({ map: nTex, transparent: true, depthTest: false });
      const nSprite = new THREE.Sprite(nMat);
      nSprite.scale.set(1.4, 0.35, 1);
      nSprite.position.set(0, 2.15, 0);
      avatar.add(nSprite);

      scene.add(avatar);

      remoteExplorerPool.push({
        model,
        avatar,
        nametagCanvas: nCanvas,
        nametagCtx: nCtx,
        nametagTexture: nTex,
        nametagSprite: nSprite,
        currentPos: new THREE.Vector3(),
        targetPos: new THREE.Vector3(),
        cachedName: '',
        active: false,
      });
    }

    const updateRemoteNametag = (rig: PooledRemoteRig, name: string, isHost?: boolean) => {
      const ctx = rig.nametagCtx;
      ctx.clearRect(0, 0, 256, 64);
      ctx.fillStyle = 'rgba(8, 12, 16, 0.88)';
      ctx.strokeStyle = isHost ? 'rgba(244, 162, 97, 0.9)' : 'rgba(45, 212, 191, 0.8)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(8, 8, 240, 48, 12);
      ctx.fill();
      ctx.stroke();

      ctx.font = 'bold 22px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(name.slice(0, 16), 128, 32);
      rig.nametagTexture.needsUpdate = true;
    };

    const unsubRemoteFire = mpManager.onRemoteFire((ev) => {
      const p = new THREE.Vector3(ev.origin.x, ev.origin.y, ev.origin.z);
      const d = new THREE.Vector3(ev.dir.x, ev.dir.y, ev.dir.z).normalize();
      if (ev.tool === 'wood_bow') {
        weaponSystem.fireBowArrow(p, d, ev.power || 0.9, false, true);
      } else if (ev.tool === 'tranq_rifle') {
        weaponSystem.fireTranqDart(p, d, false, true);
      } else if (ev.tool === 'crystal_magnum_rifle') {
        weaponSystem.fireMagnumRound(p, d, false, true);
      } else if (ev.tool === 'wood_spear' || ev.tool === 'stone_spear') {
        weaponSystem.throwSpear(ev.tool === 'stone_spear' ? 'stone' : 'wood', p, d, ev.power || 0.9, false, true);
      }
    });

    const unsubRemoteBuild = mpManager.onRemoteBuild((ev) => {
      if (ev.op === 'place' && ev.piece) {
        baseBuilder.spawnRemotePiece(ev.piece);
      } else if (ev.op === 'pickup' && ev.pieceId) {
        baseBuilder.removeRemotePiece(ev.pieceId);
      } else if (ev.op === 'sync' && Array.isArray(ev.structures)) {
        baseBuilder.clearAllPiecesInMemory();
        for (const st of ev.structures) {
          baseBuilder.spawnRemotePiece(st);
        }
      }
      onBuildStateChangedRef.current?.();
    });

    // Pooled Tamed Dinosaur Saddle / Sauropod Platform / Flyer Harness geometries & materials (castShadow = false)
    const saddleLeatherMat = new THREE.MeshStandardMaterial({ color: 0x6f4324, roughness: 0.78, metalness: 0.08 });
    const saddleWoodMat = new THREE.MeshStandardMaterial({ color: 0x8b6239, roughness: 0.85, metalness: 0.04 });
    const saddleBrassMat = new THREE.MeshStandardMaterial({ color: 0xd4a34a, roughness: 0.35, metalness: 0.65 });
    const saddleSeatGeo = new THREE.BoxGeometry(0.76, 0.16, 0.92);
    const saddlePlatformGeo = new THREE.BoxGeometry(1.45, 0.14, 1.75);
    const saddleRailGeo = new THREE.BoxGeometry(1.48, 0.24, 0.1);
    const saddleHarnessGeo = new THREE.BoxGeometry(0.68, 0.14, 0.82);

    const getSaddleTypeForSpecies = (sp: Species): 'sauropod_platform' | 'theropod_saddle' | 'flyer_harness' => {
      if (sp.habitat === 'aerial' || sp.rigTemplate?.includes('pterosaur') || sp.rigTemplate?.startsWith('avian')) {
        return 'flyer_harness';
      }
      if (sp.rigTemplate?.includes('sauropod') || sp.lengthMeters >= 9.0) {
        return 'sauropod_platform';
      }
      return 'theropod_saddle';
    };

    const getCreatureSeatHeight = (cState: { species: Species; isJuvenile?: boolean }): number => {
      const juv = cState.isJuvenile ? 0.55 : 1.0;
      const factor = cState.species.rigTemplate?.includes('sauropod')
        ? 0.24
        : cState.species.habitat === 'aerial'
          ? 0.2
          : 0.29;
      return THREE.MathUtils.clamp(cState.species.lengthMeters * factor * juv, 1.15, 4.6);
    };

    const attachSaddleMeshToCreature = (
      cState: { id: string; species: Species; isJuvenile?: boolean; saddleType?: 'sauropod_platform' | 'theropod_saddle' | 'flyer_harness' | null },
      rigRoot: THREE.Group
    ) => {
      const existing = rigRoot.getObjectByName('TamedDinoSaddle');
      if (existing) return;
      const sType = cState.saddleType ?? getSaddleTypeForSpecies(cState.species);
      cState.saddleType = sType;
      const saddleGroup = new THREE.Group();
      saddleGroup.name = 'TamedDinoSaddle';
      const seatY = getCreatureSeatHeight(cState);
      saddleGroup.position.set(0, seatY, 0);

      if (sType === 'sauropod_platform') {
        const deck = new THREE.Mesh(saddlePlatformGeo, saddleWoodMat);
        deck.castShadow = false;
        deck.receiveShadow = false;
        const frontRail = new THREE.Mesh(saddleRailGeo, saddleBrassMat);
        frontRail.position.set(0, 0.16, 0.78);
        frontRail.castShadow = false;
        const rearRail = new THREE.Mesh(saddleRailGeo, saddleBrassMat);
        rearRail.position.set(0, 0.16, -0.78);
        rearRail.castShadow = false;
        saddleGroup.add(deck, frontRail, rearRail);
      } else if (sType === 'flyer_harness') {
        const harness = new THREE.Mesh(saddleHarnessGeo, saddleLeatherMat);
        harness.castShadow = false;
        const buckle = new THREE.Mesh(saddleRailGeo, saddleBrassMat);
        buckle.scale.set(0.42, 0.55, 0.6);
        buckle.position.set(0, 0.08, 0.36);
        buckle.castShadow = false;
        saddleGroup.add(harness, buckle);
      } else {
        const seat = new THREE.Mesh(saddleSeatGeo, saddleLeatherMat);
        seat.castShadow = false;
        const pommel = new THREE.Mesh(saddleRailGeo, saddleBrassMat);
        pommel.scale.set(0.48, 0.7, 0.7);
        pommel.position.set(0, 0.12, 0.38);
        pommel.castShadow = false;
        saddleGroup.add(seat, pommel);
      }
      rigRoot.add(saddleGroup);
    };

    const terrainSculptor = new TerrainSculptor(scene);
    terrainSculptorRef.current = terrainSculptor;

    const craftingSystem = new CraftingSystem(scene);
    craftingSystemRef.current = craftingSystem;

    const baseBuilder = new BaseBuilderSystem(scene, activeRegion);
    const weaponSystem = new PrimitiveWeaponSystem(scene);
    const gateSystem = new PrehistoricGateSystem(scene, activeRegion);
    const boulderChipCooldowns = new Map<string, number>();
    const visitedLandmarkIds = new Set<string>();

    const showActionToast = (text: string, tone: ActionToastInfo['tone'] = 'info', duration = 2.6) => {
      actionToastRef.current = { text, tone };
      actionToastTimerRef.current = duration;
    };

    const kitHook: BuildCraftHook = {
      getKitCount: (pieceId: string) => craftingSystem.getKitCount(pieceId),
      consumeKit: (pieceId: string) => craftingSystem.consumeKit(pieceId),
      refundKit: (pieceId: string) => craftingSystem.refundKit(pieceId),
    };

    const CRAFTING_RESOURCE_KEYS = new Set([
      'timber',
      'stick',
      'flint_stone',
      'scrap_metal',
      'plant_fiber',
      'amber_resin',
      'fossil_bone',
      'hide',
      'lovellea_seeds',
      'fern_spores',
      'horsetail_shoots',
      'ginkgo_seeds',
      'cycad_bulb',
      'lotus_tuber',
      'podocarp_cutting',
      'paleo_fertilizer',
      'cut_stone_bricks',
      'iron_braced_timber',
      'sandstone_slate',
      'titanium_bauxite_ore',
      'amber_quartz_crystal',
      'magma_sun_crystal',
      'deep_tunnel_prism',
      'coal_ore',
      'metal_rebar_frame',
      'sulfur_ore',
      'obsidian_shard',
      'saltpeter_ore',
      'sharp_claws_fangs',
      'armor_plate_shards',
      'blubber_oil',
      'thick_fur_pelt',
      'ivory_tusk_shards',
      'chitin_shell',
      'venom_gland',
      'redwood_heartwood',
      'larch_polar_timber',
      'cedar_shingle_bark',
      'ginkgo_nut_oil',
      'czekanowskia_thatch',
    ]);
    const WEAPON_AMMO_KEYS = new Set([
      'tranqDarts',
      'heavyTranqDarts',
      'woodArrows',
      'stoneArrows',
      'oreArrows',
      'fletchedStoneArrows',
      'feathers',
      'woodSpears',
      'stoneSpears',
      'magnumAmmo',
    ]);

    const getFieldStorageBackpackCountsInternal = (): Record<string, number> => {
      const counts: Record<string, number> = {};
      const cInv = craftingSystem.inventory as Record<string, number>;
      const wInv = weaponSystem.inventory as unknown as Record<string, number>;
      for (const meta of FIELD_STORAGE_ITEM_CATALOG) {
        if (CRAFTING_RESOURCE_KEYS.has(meta.id)) {
          counts[meta.id] = Math.max(0, Math.floor(cInv[meta.id] ?? 0));
        } else if (WEAPON_AMMO_KEYS.has(meta.id)) {
          counts[meta.id] = Math.max(0, Math.floor(wInv[meta.id] ?? 0));
        } else {
          counts[meta.id] = Math.max(0, Math.floor(survivalSystem.getPlayerFoodOrTrophyQty(meta.id)));
        }
      }
      return counts;
    };

    const canAdjustFieldStorageBackpackItem = (itemId: string, delta: number): boolean => {
      if (delta === 0) return true;
      const cInv = craftingSystem.inventory as Record<string, number>;
      const wInv = weaponSystem.inventory as unknown as Record<string, number>;
      if (CRAFTING_RESOURCE_KEYS.has(itemId)) {
        return (cInv[itemId] ?? 0) + delta >= 0;
      }
      if (WEAPON_AMMO_KEYS.has(itemId)) {
        return (wInv[itemId] ?? 0) + delta >= 0;
      }
      if (delta > 0) {
        // Verify SurvivalSystem recognizes food/trophy key
        return (
          itemId === 'trophyOpals' ||
          itemId === 'trophyGlendonites' ||
          itemId === 'trophyChimbuites' ||
          itemId === 'trophyQuartz' ||
          FIELD_STORAGE_ITEM_CATALOG.some((m) => m.id === itemId && m.category === 'food')
        );
      }
      return survivalSystem.getPlayerFoodOrTrophyQty(itemId) + delta >= 0;
    };

    const adjustFieldStorageBackpackItem = (itemId: string, delta: number): boolean => {
      if (!canAdjustFieldStorageBackpackItem(itemId, delta)) return false;
      const cInv = craftingSystem.inventory as Record<string, number>;
      const wInv = weaponSystem.inventory as unknown as Record<string, number>;
      if (CRAFTING_RESOURCE_KEYS.has(itemId)) {
        cInv[itemId] = Math.max(0, Math.floor((cInv[itemId] ?? 0) + delta));
        return true;
      }
      if (WEAPON_AMMO_KEYS.has(itemId)) {
        wInv[itemId] = Math.max(0, Math.floor((wInv[itemId] ?? 0) + delta));
        try {
          window.localStorage.setItem('strata_primitive_weapons_v1', JSON.stringify(weaponSystem.inventory));
        } catch {
          // Ignore quota errors
        }
        return true;
      }
      return survivalSystem.adjustPlayerFoodOrTrophy(itemId, delta);
    };

    const transferStorageOnDemolish: StorageDemolishTransferFn = (items) => {
      const entries = Object.entries(items).filter(
        ([, qty]) => typeof qty === 'number' && Number.isFinite(qty) && qty > 0
      );
      for (const [itemId, rawQty] of entries) {
        const qty = Math.floor(rawQty);
        if (!canAdjustFieldStorageBackpackItem(itemId, qty)) {
          return {
            ok: false,
            returnedCount: 0,
            reason: `Cannot demolish: inventory cannot accept stored item (${itemId})`,
          };
        }
      }
      let returnedCount = 0;
      for (const [itemId, rawQty] of entries) {
        const qty = Math.floor(rawQty);
        if (adjustFieldStorageBackpackItem(itemId, qty)) {
          returnedCount += qty;
        }
      }
      return { ok: true, returnedCount };
    };

    const applyQuestRewards = (rewards: QuestRewardEvent[]) => {
      if (!rewards || rewards.length === 0) return;
      for (const r of rewards) {
        xpRef.current += r.rewardXP;
        craftingSystem.inventory.timber += r.rewardTimber;
        craftingSystem.inventory.flint_stone += r.rewardStone;
        if (r.rewardDarts > 0) {
          weaponSystem.addTranqDarts(r.rewardDarts, 0);
        }
      }
      RealAudioEngine.playAction('fossil_chime', 0);
      onQuestCompletedRef.current?.(rewards);
    };

    const selectToolInternal = (tool: ActiveToolId) => {
      if (tool === 'grapple_hook') {
        if (!BetaFeatureManager.isEnabled('kineticCliffGrapple')) {
          showActionToast('Enable Kinetic Cliff Grapple in [Esc] -> BETA LAB first!', 'warn', 2.4);
          return;
        }
        if ((craftingSystem.getKitCount('grapple_hook') <= 0) && !baseBuilder.freeBuild) {
          showActionToast('Craft Kinetic Cliff Grapple Hook in [C] -> BETA LAB v1.2 first!', 'warn', 2.5);
          return;
        }
      }
      if (tool === 'fishing_rod' && !survivalSystem.getSnapshot().hasFishingRod && !baseBuilder.freeBuild) {
        showActionToast('Craft an Expedition Fishing Rod first ([C] Craft)!', 'warn', 2.4);
        return;
      }
      if (tool === 'crystal_magnum_rifle' && !weaponSystem.inventory.hasCrystalMagnum && !baseBuilder.freeBuild) {
        showActionToast('Craft a Crystal-Core Magnum Rifle first ([C] Craft)!', 'warn', 2.4);
        return;
      }
      if (tool === 'wood_bow' && !weaponSystem.inventory.hasWoodBow && !baseBuilder.freeBuild) {
        showActionToast('Craft an Expedition Field Bow first ([C] Craft or [K])', 'warn', 2.4);
        return;
      }
      if (tool === 'crystal_desert_halberd' && !weaponSystem.inventory.hasCrystalHalberd && !baseBuilder.freeBuild) {
        if (weaponSystem.inventory.hasOrePike) {
          tool = 'ore_hunting_pike';
        } else if (weaponSystem.inventory.stoneSpears > 0) {
          tool = 'stone_spear';
        } else if (weaponSystem.inventory.woodSpears > 0) {
          tool = 'wood_spear';
        } else {
          showActionToast('Forge a Crystal Desert Halberd first ([C] Craft)', 'warn', 2.2);
          return;
        }
      }
      if (tool === 'ore_hunting_pike' && !weaponSystem.inventory.hasOrePike && !baseBuilder.freeBuild) {
        if (weaponSystem.inventory.hasCrystalHalberd) {
          tool = 'crystal_desert_halberd';
        } else if (weaponSystem.inventory.stoneSpears > 0) {
          tool = 'stone_spear';
        } else if (weaponSystem.inventory.woodSpears > 0) {
          tool = 'wood_spear';
        } else {
          showActionToast('Forge an Ore-Forged Hunting Pike first ([C] Craft)', 'warn', 2.2);
          return;
        }
      }
      if (tool === 'stone_spear' && weaponSystem.inventory.stoneSpears <= 0 && !baseBuilder.freeBuild) {
        if (weaponSystem.inventory.hasCrystalHalberd) {
          tool = 'crystal_desert_halberd';
        } else if (weaponSystem.inventory.hasOrePike) {
          tool = 'ore_hunting_pike';
        } else if (weaponSystem.inventory.woodSpears > 0) {
          tool = 'wood_spear';
        } else {
          showActionToast('Craft a Flint or Wood Spear first ([C] or [K])', 'warn', 2.2);
          return;
        }
      }
      if (tool === 'wood_spear' && weaponSystem.inventory.woodSpears <= 0 && !baseBuilder.freeBuild) {
        if (weaponSystem.inventory.hasCrystalHalberd) {
          tool = 'crystal_desert_halberd';
        } else if (weaponSystem.inventory.hasOrePike) {
          tool = 'ore_hunting_pike';
        } else if (weaponSystem.inventory.stoneSpears > 0) {
          tool = 'stone_spear';
        } else {
          showActionToast('Craft a Wood Spear first (2 Timber · [K])', 'warn', 2.2);
          return;
        }
      }

      activeToolRef.current = tool;
      if (baseBuilder.isBuildMode) {
        baseBuilder.toggleBuildMode(false);
      }

      if (tool === 'expedition_axe') {
        showActionToast('Equipped Expedition Axe · Chop Trees (+4 Timber)', 'timber', 2.0);
      } else if (tool === 'rock_hammer') {
        const ptier = weaponSystem.inventory.pickaxeTier ?? 1;
        showActionToast(
          ptier > 1
            ? `Equipped Tier ${ptier} Pickaxe · Mine Rare Crystals & Ore [LMB]`
            : 'Equipped Rock Hammer · Fossils & Cut Stone (+2)',
          'stone',
          2.0
        );
      } else if (tool === 'wood_spear') {
        showActionToast('Equipped Wood Spear · [LMB] Thrust · [Hold RMB] Throw', 'timber', 2.2);
      } else if (tool === 'stone_spear') {
        showActionToast('Equipped Flint-Tipped Spear · 4.6m Reach + Stagger · [Hold RMB] Throw', 'stone', 2.3);
      } else if (tool === 'ore_hunting_pike') {
        showActionToast('Equipped Ore-Forged Hunting Pike · Heavy 5.2m Armor-Piercing Thrust [LMB]', 'build', 2.5);
      } else if (tool === 'crystal_desert_halberd') {
        showActionToast('Equipped Crystal Desert Halberd · Apex 5.6m Suncarved Polearm [LMB]', 'build', 2.5);
      } else if (tool === 'wood_bow') {
        const tierName =
          weaponSystem.inventory.activeArrowTier === 'ore'
            ? 'Ore-Tipped'
            : weaponSystem.inventory.activeArrowTier === 'fletched_stone'
              ? 'Fletched Stone'
              : weaponSystem.inventory.activeArrowTier === 'stone'
                ? 'Flint'
                : 'Wood';
        showActionToast(`Equipped Field Bow · [Hold LMB] Draw · [R] Arrows (${tierName})`, 'build', 2.4);
      } else if (tool === 'bio_scanner') {
        showActionToast('Equipped Bio-Scanner & Campfire Kit · [RMB/E] Scan · [LMB] Place Campfire', 'info', 2.3);
      } else if (tool === 'tranq_rifle') {
        const tierLabel = weaponSystem.inventory.activeTranqTier === 'heavy' ? 'Heavy Amber' : 'Standard Cyan';
        showActionToast(
          `Equipped Tranq Rifle (${tierLabel}) · Std ${weaponSystem.inventory.tranqDarts} / Hvy ${weaponSystem.inventory.heavyTranqDarts} · [RMB] Aim · [LMB] Fire · [R] Tier`,
          'info',
          2.8
        );
      } else if (tool === 'fishing_rod') {
        showActionToast('Equipped Expedition Fishing Rod · [LMB/E] Cast into Water · [RMB] Toggle Bait', 'info', 2.5);
      } else if (tool === 'grapple_hook') {
        showActionToast('Equipped Kinetic Grapple Hook [9] · [LMB] Fire 32m Anchor Tether · [Space] Release', 'build', 2.8);
      } else if (tool === 'crystal_magnum_rifle') {
        showActionToast(
          `Equipped Crystal Magnum (${weaponSystem.inventory.magnumAmmo} rounds) · [RMB] Scope Zoom · [LMB] Fire`,
          'build',
          2.6
        );
      }
    };

    const selectSpearSlotInternal = () => {
      const inv = weaponSystem.inventory;
      const cur = activeToolRef.current;
      const available: ActiveToolId[] = [];
      if (inv.hasCrystalHalberd || baseBuilder.freeBuild) available.push('crystal_desert_halberd');
      if (inv.hasOrePike || baseBuilder.freeBuild) available.push('ore_hunting_pike');
      if (inv.stoneSpears > 0 || baseBuilder.freeBuild) available.push('stone_spear');
      if (inv.woodSpears > 0 || baseBuilder.freeBuild) available.push('wood_spear');
      if (available.length === 0) {
        selectToolInternal('wood_spear');
        return;
      }
      const idx = available.indexOf(cur);
      if (idx >= 0) {
        selectToolInternal(available[(idx + 1) % available.length]);
      } else {
        selectToolInternal(available[0]);
      }
    };

    if (buildControlRef) {
      buildControlRef.current = {
        selectTool: selectToolInternal,
        selectSpearSlot: selectSpearSlotInternal,
        toggleBuildMode: (force?: boolean) => {
          if (vehicleControllerRef.current?.currentVehicleId) {
            if (force !== false) {
              showActionToast('Exit vehicle [V] to use Easy Build Mode', 'warn', 2.2);
            }
            baseBuilder.toggleBuildMode(false);
            return;
          }
          const active = baseBuilder.toggleBuildMode(force);
          if (active) {
            isScanningRef.current = false;
            showActionToast('Easy Build Mode · [LMB] Place · [RMB/X] Remove · [R] Rotate · [Tab] Free Build', 'build', 3.4);
          } else {
            showActionToast('Exited Build Mode', 'info', 1.5);
          }
        },
        selectBuildPiece: (index: number) => {
          baseBuilder.selectPieceByIndex(index);
        },
        toggleFreeBuild: () => {
          const free = baseBuilder.toggleFreeBuild();
          showActionToast(
            free ? 'Free Build Mode ON (Zero Resource Cost)' : 'Survival Cost Mode ON (Uses Timber & Stone)',
            'build',
            2.4
          );
        },
        rotateBuildPiece: () => {
          baseBuilder.rotatePiece90();
          RealAudioEngine.playAction('door_toggle', 0);
        },
        cycleBuildTier: () => {
          const next = baseBuilder.cycleMaterialTier();
          RealAudioEngine.playAction('door_toggle', 0);
          showActionToast(`Material Tier: ${MATERIAL_TIER_LABELS[next]}`, 'build', 2.2);
        },
        undoBuild: () => {
          const res = baseBuilder.undoLastBuild(craftingSystem.inventory, kitHook, transferStorageOnDemolish);
          showActionToast(res.message, res.undone ? 'build' : 'warn', 2.4);
          if (res.undone) {
            onOutpostsChanged?.(baseBuilder.getRegisteredOutposts());
            onBuildStateChangedRef.current?.();
          }
        },
        craftWeapon: (recipeId: PrimitiveRecipeId) => {
          const res = weaponSystem.craftRecipe(recipeId, craftingSystem.inventory, baseBuilder.freeBuild);
          showActionToast(res.message, res.tone, 2.5);
          if (res.crafted) {
            if (recipeId === 'stone_spear') activeToolRef.current = 'stone_spear';
            else if (recipeId === 'wood_spear' && activeToolRef.current !== 'stone_spear' && activeToolRef.current !== 'ore_hunting_pike') {
              activeToolRef.current = 'wood_spear';
            } else if (recipeId === 'wood_bow') {
              activeToolRef.current = 'wood_bow';
            }
            onBuildStateChangedRef.current?.();
          }
        },
        craftWeaponFromModal: (recipeId) => {
          const msg = weaponSystem.grantCraftedWeaponFromModal(recipeId);
          RealAudioEngine.playAction('fossil_chime', 0);
          showActionToast(msg, 'build', 2.8);
          if (recipeId === 'crystal_desert_halberd') {
            activeToolRef.current = 'crystal_desert_halberd';
          } else if (recipeId === 'ore_hunting_pike') {
            activeToolRef.current = 'ore_hunting_pike';
          } else if (recipeId === 'flint_spear') {
            activeToolRef.current = 'stone_spear';
          } else if (recipeId === 'expedition_field_bow') {
            activeToolRef.current = 'wood_bow';
          } else if (recipeId === 'crystal_magnum_rifle') {
            activeToolRef.current = 'crystal_magnum_rifle';
          } else if (recipeId === 'obsidian_iron_pickaxe' || recipeId === 'titanium_core_pickaxe') {
            activeToolRef.current = 'rock_hammer';
          } else if (recipeId === 'venom_heavy_tranq_darts') {
            activeToolRef.current = 'tranq_rifle';
          } else if (recipeId === 'claw_fletched_arrows') {
            activeToolRef.current = 'wood_bow';
          } else if (recipeId === 'ivory_flint_spear_bundle') {
            activeToolRef.current = 'stone_spear';
          }
          onBuildStateChangedRef.current?.();
        },
        setStorageContainerOpen: (pieceId: string, open: boolean) => {
          baseBuilder.setStorageContainerOpen(pieceId, open);
          if (open) {
            openFieldStoragePieceIdRef.current = pieceId;
          } else if (openFieldStoragePieceIdRef.current === pieceId) {
            openFieldStoragePieceIdRef.current = null;
          }
        },
        cycleArrowTier: () => {
          const next = weaponSystem.toggleArrowTier();
          const label =
            next === 'ore'
              ? `Ore-Tipped Arrows (${weaponSystem.inventory.oreArrows})`
              : next === 'fletched_stone'
                ? `Fletched Stone Arrows (${weaponSystem.inventory.fletchedStoneArrows})`
                : next === 'stone'
                  ? `Flint Arrows (${weaponSystem.inventory.stoneArrows})`
                  : `Wood Arrows (${weaponSystem.inventory.woodArrows})`;
          RealAudioEngine.playAction('door_toggle', 0);
          showActionToast(`Arrow Tier: ${label}`, 'info', 2.0);
        },
        cycleTranqTier: () => {
          const next = weaponSystem.toggleTranqTier();
          const label =
            next === 'heavy'
              ? `Heavy Amber Darts (${weaponSystem.inventory.heavyTranqDarts})`
              : `Standard Cyan Darts (${weaponSystem.inventory.tranqDarts})`;
          RealAudioEngine.playAction('door_toggle', 0);
          showActionToast(`Tranq Dart Tier: ${label}`, 'info', 2.2);
        },
        toggleTorch: () => {
          const res = survivalSystem.toggleTorch();
          RealAudioEngine.playAction('door_toggle', 0);
          showActionToast(res.message, res.lit ? 'build' : 'info', 2.3);
        },
        sipCanteen: () => {
          const res = survivalSystem.sipCanteen();
          if (res.ok) RealAudioEngine.playAction('door_toggle', 0);
          showActionToast(res.message, res.ok ? 'info' : 'warn', 2.4);
        },
        quickEat: () => {
          const res = survivalSystem.eatBestAvailableFood();
          if (res.ok && res.healthDelta !== 0) {
            healthRef.current = Math.max(5, Math.min(maxHealth, healthRef.current + res.healthDelta));
          }
          showActionToast(res.message, res.ok ? 'build' : 'warn', 2.5);
        },
        toggleSkiffAnchor: () => {
          const vCtrl = vehicleControllerRef.current;
          const activeId = vCtrl?.currentVehicleId;
          if (!vCtrl || !activeId) return;
          const v = vCtrl.vehicles.get(activeId);
          if (!v || v.type !== 'expedition_skiff') return;
          const anchored = vCtrl.toggleSkiffAnchor(activeId);
          RealAudioEngine.playAction('door_toggle', 0);
          showActionToast(
            anchored
              ? 'Dive Anchor Dropped — Skiff stabilized for safe diving'
              : 'Dive Anchor Raised — Skiff underway',
            'info',
            2.4
          );
        },
        deployCraftedSkiff: () => {
          const vCtrl = vehicleControllerRef.current;
          if (!vCtrl) return;
          const heading = playerYawRef.current + Math.PI;
          vCtrl.deployCraftedSkiff(playerPosRef.current.x, playerPosRef.current.z, heading);
          RealAudioEngine.playAction('fossil_chime', 0);
          showActionToast('Expedition Motor Skiff deployed nearby — press [V] to board!', 'build', 3.4);
        },
        setPedestalTrophy: (pieceId: string, trophy: TrophySpecimenId | null) => {
          if (baseBuilder.setPedestalTrophy(pieceId, trophy)) {
            RealAudioEngine.playAction('fossil_chime', 0);
            showActionToast(
              trophy ? `Mounted ${trophy.toUpperCase()} Trophy on Pedestal!` : 'Cleared Trophy Pedestal',
              'build',
              2.4
            );
          }
        },
        getPlayerContainerQtys: () => {
          const inv = craftingSystem.inventory;
          const wInv = weaponSystem.inventory;
          return {
            timber: inv.timber,
            flint_stone: inv.flint_stone,
            scrap_metal: inv.scrap_metal,
            plant_fiber: inv.plant_fiber,
            amber_resin: inv.amber_resin,
            tranqDarts: wInv.tranqDarts,
            heavyTranqDarts: wInv.heavyTranqDarts,
            woodArrows: wInv.woodArrows,
            cookedFish: survivalSystem.getPlayerFoodOrTrophyQty('cookedFish'),
            cookedClams: survivalSystem.getPlayerFoodOrTrophyQty('cookedClams'),
            cookedMeat: survivalSystem.getPlayerFoodOrTrophyQty('cookedMeat'),
            bunyaNuts: survivalSystem.getPlayerFoodOrTrophyQty('bunyaNuts'),
            trophyOpals: survivalSystem.getPlayerFoodOrTrophyQty('trophyOpals'),
            trophyGlendonites: survivalSystem.getPlayerFoodOrTrophyQty('trophyGlendonites'),
            trophyChimbuites: survivalSystem.getPlayerFoodOrTrophyQty('trophyChimbuites'),
            trophyQuartz: survivalSystem.getPlayerFoodOrTrophyQty('trophyQuartz'),
          };
        },
        adjustPlayerContainerQty: (item: StorageItemId, delta: number) => {
          const inv = craftingSystem.inventory;
          const wInv = weaponSystem.inventory;
          if (item === 'timber' || item === 'flint_stone' || item === 'scrap_metal' || item === 'plant_fiber' || item === 'amber_resin') {
            if (inv[item] + delta < 0) return false;
            inv[item] += delta;
            return true;
          }
          if (item === 'tranqDarts' || item === 'heavyTranqDarts' || item === 'woodArrows') {
            if (wInv[item] + delta < 0) return false;
            wInv[item] += delta;
            return true;
          }
          return survivalSystem.adjustPlayerFoodOrTrophy(item, delta);
        },
        getFieldStorageSnapshot: (pieceId: string) => baseBuilder.getStorageContainerSnapshot(pieceId),
        getFieldStorageBackpackCounts: () => getFieldStorageBackpackCountsInternal(),
        storeFieldStorageItem: (pieceId: string, itemId: string, amount: number) => {
          const snap = baseBuilder.getStorageContainerSnapshot(pieceId);
          if (!snap) return;
          const avail = getFieldStorageBackpackCountsInternal()[itemId] ?? 0;
          const move = Math.min(avail, Math.max(0, Math.floor(amount)));
          if (move <= 0) return;
          const nextMap = { ...snap.storageItems };
          const isNewSlot = (nextMap[itemId] ?? 0) <= 0;
          const usedSlots = Object.values(nextMap).filter((v) => v > 0).length;
          if (isNewSlot && usedSlots >= snap.capacity) {
            showActionToast(`${snap.containerName} is full (${snap.capacity}/${snap.capacity} slots)`, 'warn', 2.2);
            return;
          }
          if (adjustFieldStorageBackpackItem(itemId, -move)) {
            nextMap[itemId] = (nextMap[itemId] ?? 0) + move;
            baseBuilder.updateStorageContainer(pieceId, { storageItems: nextMap });
            RealAudioEngine.playAction('door_toggle', 0);
            onBuildStateChangedRef.current?.();
          }
        },
        takeFieldStorageItem: (pieceId: string, itemId: string, amount: number) => {
          const snap = baseBuilder.getStorageContainerSnapshot(pieceId);
          if (!snap) return;
          const inBox = Math.floor(snap.storageItems[itemId] ?? 0);
          const move = Math.min(inBox, Math.max(0, Math.floor(amount)));
          if (move <= 0) return;
          if (adjustFieldStorageBackpackItem(itemId, move)) {
            const nextMap = { ...snap.storageItems };
            const rem = inBox - move;
            if (rem > 0) nextMap[itemId] = rem;
            else delete nextMap[itemId];
            baseBuilder.updateStorageContainer(pieceId, { storageItems: nextMap });
            RealAudioEngine.playAction('door_toggle', 0);
            onBuildStateChangedRef.current?.();
          }
        },
        quickStackFieldStorage: (pieceId: string) => {
          const snap = baseBuilder.getStorageContainerSnapshot(pieceId);
          if (!snap) return;
          const backpack = getFieldStorageBackpackCountsInternal();
          const nextMap = { ...snap.storageItems };
          let movedTotal = 0;
          for (const [itemId, qtyInBox] of Object.entries(snap.storageItems)) {
            if (qtyInBox <= 0) continue;
            const inPack = backpack[itemId] ?? 0;
            if (inPack > 0 && adjustFieldStorageBackpackItem(itemId, -inPack)) {
              nextMap[itemId] = (nextMap[itemId] ?? 0) + inPack;
              movedTotal += inPack;
            }
          }
          if (movedTotal > 0) {
            baseBuilder.updateStorageContainer(pieceId, { storageItems: nextMap });
            RealAudioEngine.playAction('fossil_chime', 0);
            showActionToast(`Quick-stacked ${movedTotal} matching items into ${snap.label || snap.containerName}`, 'build', 2.2);
            onBuildStateChangedRef.current?.();
          } else {
            showActionToast('No matching backpack items to quick-stack', 'info', 1.8);
          }
        },
        takeAllFieldStorage: (pieceId: string) => {
          const snap = baseBuilder.getStorageContainerSnapshot(pieceId);
          if (!snap) return;
          const nextMap: Record<string, number> = {};
          let tookTotal = 0;
          for (const [itemId, rawQty] of Object.entries(snap.storageItems)) {
            const qty = Math.floor(rawQty);
            if (qty <= 0) continue;
            if (adjustFieldStorageBackpackItem(itemId, qty)) {
              tookTotal += qty;
            } else {
              nextMap[itemId] = qty;
            }
          }
          baseBuilder.updateStorageContainer(pieceId, { storageItems: nextMap });
          if (tookTotal > 0) {
            RealAudioEngine.playAction('fossil_chime', 0);
            showActionToast(`Took ${tookTotal} items into backpack`, 'build', 2.2);
            onBuildStateChangedRef.current?.();
          }
        },
        renameFieldStorage: (pieceId: string, label: string) => {
          baseBuilder.updateStorageContainer(pieceId, { label });
          onBuildStateChangedRef.current?.();
        },
        openVehicleTrunkIfAvailable: () => {
          const vCtrl = vehicleControllerRef.current;
          const nearVeh = vCtrl?.currentVehicleId
            ? vCtrl.vehicles.get(vCtrl.currentVehicleId)
            : vCtrl?.getNearbyVehicle(playerPosRef.current);
          const nearGarage = baseBuilder.getGaragePads().some(
            (g) => Math.hypot(g.x - playerPosRef.current.x, g.z - playerPosRef.current.z) < 9.5
          );
          if (nearVeh || nearGarage) {
            if (document.pointerLockElement === renderer.domElement) {
              document.exitPointerLock?.();
            }
            onOpenVehicleTrunkModal?.();
          } else {
            showActionToast('Move next to any Vehicle or Garage Pad to open [I] Cargo Trunk', 'info', 2.2);
          }
        },
        showToast: (text: string, tone: ActionToastInfo['tone'] = 'info') => {
          showActionToast(text, tone, 2.5);
        },
        captureSaveSnapshot: () => {
          const vCtrl = vehicleControllerRef.current;
          const vPoses = vCtrl ? vCtrl.exportVehiclePoses() : [];
          SaveManager.cacheRegionVehicles(activeRegion, vPoses);
          return {
            playerPos: {
              x: playerPosRef.current.x,
              y: playerPosRef.current.y,
              z: playerPosRef.current.z,
            },
            playerHeading: playerYawRef.current + Math.PI,
            health: healthRef.current,
            maxHealth,
            stamina: staminaRef.current,
            maxStamina,
            xp: xpRef.current,
            activeTool: activeToolRef.current,
            craftingInventory: {
              timber: craftingSystem.inventory.timber,
              stick: craftingSystem.inventory.stick ?? 0,
              flint_stone: craftingSystem.inventory.flint_stone,
              scrap_metal: craftingSystem.inventory.scrap_metal,
              plant_fiber: craftingSystem.inventory.plant_fiber,
              amber_resin: craftingSystem.inventory.amber_resin,
              fossil_bone: craftingSystem.inventory.fossil_bone,
              hide: craftingSystem.inventory.hide,
              lovellea_seeds: craftingSystem.inventory.lovellea_seeds ?? 0,
              fern_spores: craftingSystem.inventory.fern_spores ?? 0,
              horsetail_shoots: craftingSystem.inventory.horsetail_shoots ?? 0,
              ginkgo_seeds: craftingSystem.inventory.ginkgo_seeds ?? 0,
              cycad_bulb: craftingSystem.inventory.cycad_bulb ?? 0,
              lotus_tuber: craftingSystem.inventory.lotus_tuber ?? 0,
              podocarp_cutting: craftingSystem.inventory.podocarp_cutting ?? 0,
              paleo_fertilizer: craftingSystem.inventory.paleo_fertilizer ?? 0,
              cut_stone_bricks: craftingSystem.inventory.cut_stone_bricks ?? 0,
              iron_braced_timber: craftingSystem.inventory.iron_braced_timber ?? 0,
              sandstone_slate: craftingSystem.inventory.sandstone_slate ?? 0,
              titanium_bauxite_ore: craftingSystem.inventory.titanium_bauxite_ore ?? 0,
              amber_quartz_crystal: craftingSystem.inventory.amber_quartz_crystal ?? 0,
              magma_sun_crystal: craftingSystem.inventory.magma_sun_crystal ?? 0,
              deep_tunnel_prism: craftingSystem.inventory.deep_tunnel_prism ?? 0,
              coal_ore: craftingSystem.inventory.coal_ore ?? 0,
              metal_rebar_frame: craftingSystem.inventory.metal_rebar_frame ?? 0,
              sulfur_ore: craftingSystem.inventory.sulfur_ore ?? 0,
              obsidian_shard: craftingSystem.inventory.obsidian_shard ?? 0,
              saltpeter_ore: craftingSystem.inventory.saltpeter_ore ?? 0,
              sharp_claws_fangs: craftingSystem.inventory.sharp_claws_fangs ?? 0,
              armor_plate_shards: craftingSystem.inventory.armor_plate_shards ?? 0,
              blubber_oil: craftingSystem.inventory.blubber_oil ?? 0,
              thick_fur_pelt: craftingSystem.inventory.thick_fur_pelt ?? 0,
              ivory_tusk_shards: craftingSystem.inventory.ivory_tusk_shards ?? 0,
              chitin_shell: craftingSystem.inventory.chitin_shell ?? 0,
              venom_gland: craftingSystem.inventory.venom_gland ?? 0,
              redwood_heartwood: craftingSystem.inventory.redwood_heartwood ?? 0,
              larch_polar_timber: craftingSystem.inventory.larch_polar_timber ?? 0,
              cedar_shingle_bark: craftingSystem.inventory.cedar_shingle_bark ?? 0,
              ginkgo_nut_oil: craftingSystem.inventory.ginkgo_nut_oil ?? 0,
              czekanowskia_thatch: craftingSystem.inventory.czekanowskia_thatch ?? 0,
            },
            weaponInventory: weaponSystem.getInventorySnapshot(),
            vehicles: vPoses,
          };
        },
        capturePhotoPng: () => {
          capturePhotoPngInternal();
        },
        setPhotoModeFov: (fov: number) => {
          photoFov = THREE.MathUtils.clamp(fov, 24, 95);
          if (photoModeActive) {
            camera.fov = photoFov;
            camera.updateProjectionMatrix();
            onPhotoModeChangeRef.current?.(true, photoFov, photoTimeScale, photoWatermarkEnabled);
          }
        },
        setPhotoTimeScale: (scale: 0 | 0.25 | 1) => {
          photoTimeScale = scale;
          if (photoModeActive) {
            onPhotoModeChangeRef.current?.(true, photoFov, photoTimeScale, photoWatermarkEnabled);
          }
        },
        setPhotoWatermark: (enabled: boolean) => {
          photoWatermarkEnabled = enabled;
          if (photoModeActive) {
            onPhotoModeChangeRef.current?.(true, photoFov, photoTimeScale, photoWatermarkEnabled);
          }
        },
        togglePhotoMode: () => {
          setPhotoModeInternal(!photoModeActive);
        },
        exitPhotoMode: () => {
          if (photoModeActive) setPhotoModeInternal(false);
        },
        toggleHeadlamp: () => {
          headlampOn = !headlampOn;
          headlampLight.intensity = headlampOn ? 14.5 : 0;
          RealAudioEngine.playAction('door_toggle', 0);
          onHeadlampChangeRef.current?.(headlampOn);
          showActionToast(
            headlampOn ? 'Expedition Headlamp ON ([L] to switch off)' : 'Expedition Headlamp OFF',
            headlampOn ? 'build' : 'info',
            1.8
          );
        },
        toggleThermalVisor: () => {
          if (!BetaFeatureManager.isEnabled('thermalNightVisor')) {
            showActionToast('Enable Thermal Night-Vision Visor in [Esc] -> BETA LAB first!', 'warn', 2.4);
            return;
          }
          if (!thermalVisorOn && craftingSystem.getKitCount('thermal_recon_visor') <= 0 && !baseBuilder.freeBuild) {
            showActionToast('Craft Thermal Night-Vision Visor in [C] -> BETA LAB v1.2 first!', 'warn', 2.5);
            return;
          }
          thermalVisorOn = !thermalVisorOn;
          if (!thermalVisorOn) {
            restoreThermalHighlights();
          } else {
            refreshThermalHighlights();
          }
          RealAudioEngine.playAction('scanner_lock', 0);
          showActionToast(
            thermalVisorOn ? 'Thermal Night-Vision Visor ENGAGED ([N])' : 'Thermal Night-Vision Visor OFF',
            thermalVisorOn ? 'build' : 'info',
            1.8
          );
        },
        toggleReconDrone: () => {
          if (!BetaFeatureManager.isEnabled('microReconDrone')) {
            showActionToast('Enable Micro Recon Scout Drone in [Esc] -> BETA LAB first!', 'warn', 2.4);
            return;
          }
          if (!droneActive && craftingSystem.getKitCount('micro_recon_drone') <= 0 && !baseBuilder.freeBuild) {
            showActionToast('Craft Micro Recon Scout Drone in [C] -> BETA LAB v1.2 first!', 'warn', 2.5);
            return;
          }
          if (vehicleControllerRef.current?.currentVehicleId) {
            showActionToast('Exit vehicle [V] before launching Micro Recon Drone', 'warn', 2.2);
            return;
          }
          droneActive = !droneActive;
          if (droneActive) {
            dronePos.set(
              playerPosRef.current.x - Math.sin(playerYawRef.current) * 2.2,
              playerPosRef.current.y + 3.2,
              playerPosRef.current.z - Math.cos(playerYawRef.current) * 2.2
            );
            droneYaw = playerYawRef.current;
            dronePitch = 0.14;
            reconDroneGroup.visible = true;
            reconDroneGroup.position.copy(dronePos);
            RealAudioEngine.playAction('scanner_lock', 0);
            showActionToast('Micro Recon Drone DEPLOYED ([W/S/A/D] Fly · [Space/Ctrl] Alt · [RMB/E] Scan · [Y] Recall)', 'build', 3.4);
          } else {
            reconDroneGroup.visible = false;
            isScanningRef.current = false;
            RealAudioEngine.playAction('door_toggle', 0);
            showActionToast('Micro Recon Drone RECALLED', 'info', 1.8);
          }
        },
        focusCanvasAndLock: () => {
          window.focus?.();
          try {
            const maybePromise = renderer.domElement.requestPointerLock?.() as unknown as Promise<void> | undefined;
            if (maybePromise && typeof maybePromise.catch === 'function') {
              maybePromise.catch(() => {});
            }
          } catch {
            // Ignore pointer lock rejection in sandboxed iframes
          }
        },
        syncWorldStructures: (structures: SerializedBuildPiece[]) => {
          baseBuilder.clearAllPiecesInMemory();
          for (const st of structures) {
            baseBuilder.spawnRemotePiece(st);
          }
          onBuildStateChangedRef.current?.();
        },
        getPlacedStructuresSnapshot: () => {
          return baseBuilder.serializePiecesPlain();
        },
      };
    }
    // Sync any saved outposts immediately after BaseBuilder loads
    onOutpostsChanged?.(baseBuilder.getRegisteredOutposts());

    // Hydrate saved player stats & inventories when loading a unified Save Game slot
    if (initialRestorePayload) {
      healthRef.current = THREE.MathUtils.clamp(initialRestorePayload.health, 10, maxHealth);
      staminaRef.current = THREE.MathUtils.clamp(initialRestorePayload.stamina, 10, maxStamina);
      xpRef.current = Math.max(0, initialRestorePayload.xp);
      if (initialRestorePayload.activeTool) {
        activeToolRef.current = initialRestorePayload.activeTool as ActiveToolId;
      }
      const cInv = initialRestorePayload.craftingInventory;
      if (cInv) {
        craftingSystem.inventory.timber = cInv.timber ?? craftingSystem.inventory.timber;
        if (typeof cInv.stick === 'number') craftingSystem.inventory.stick = cInv.stick;
        craftingSystem.inventory.flint_stone = cInv.flint_stone ?? craftingSystem.inventory.flint_stone;
        craftingSystem.inventory.scrap_metal = cInv.scrap_metal ?? craftingSystem.inventory.scrap_metal;
        craftingSystem.inventory.plant_fiber = cInv.plant_fiber ?? craftingSystem.inventory.plant_fiber;
        craftingSystem.inventory.amber_resin = cInv.amber_resin ?? craftingSystem.inventory.amber_resin;
        if (typeof cInv.fossil_bone === 'number') craftingSystem.inventory.fossil_bone = cInv.fossil_bone;
        if (typeof cInv.hide === 'number') craftingSystem.inventory.hide = cInv.hide;
        if (typeof cInv.lovellea_seeds === 'number') craftingSystem.inventory.lovellea_seeds = cInv.lovellea_seeds;
        if (typeof cInv.fern_spores === 'number') craftingSystem.inventory.fern_spores = cInv.fern_spores;
        if (typeof cInv.horsetail_shoots === 'number') craftingSystem.inventory.horsetail_shoots = cInv.horsetail_shoots;
        if (typeof cInv.ginkgo_seeds === 'number') craftingSystem.inventory.ginkgo_seeds = cInv.ginkgo_seeds;
        if (typeof cInv.cycad_bulb === 'number') craftingSystem.inventory.cycad_bulb = cInv.cycad_bulb;
        if (typeof cInv.lotus_tuber === 'number') craftingSystem.inventory.lotus_tuber = cInv.lotus_tuber;
        if (typeof cInv.podocarp_cutting === 'number') craftingSystem.inventory.podocarp_cutting = cInv.podocarp_cutting;
        if (typeof cInv.paleo_fertilizer === 'number') craftingSystem.inventory.paleo_fertilizer = cInv.paleo_fertilizer;
        if (typeof cInv.cut_stone_bricks === 'number') craftingSystem.inventory.cut_stone_bricks = cInv.cut_stone_bricks;
        if (typeof cInv.iron_braced_timber === 'number') craftingSystem.inventory.iron_braced_timber = cInv.iron_braced_timber;
        if (typeof cInv.sandstone_slate === 'number') craftingSystem.inventory.sandstone_slate = cInv.sandstone_slate;
        if (typeof cInv.titanium_bauxite_ore === 'number') craftingSystem.inventory.titanium_bauxite_ore = cInv.titanium_bauxite_ore;
        if (typeof cInv.amber_quartz_crystal === 'number') craftingSystem.inventory.amber_quartz_crystal = cInv.amber_quartz_crystal;
        if (typeof cInv.magma_sun_crystal === 'number') craftingSystem.inventory.magma_sun_crystal = cInv.magma_sun_crystal;
        if (typeof cInv.deep_tunnel_prism === 'number') craftingSystem.inventory.deep_tunnel_prism = cInv.deep_tunnel_prism;
        if (typeof cInv.coal_ore === 'number') craftingSystem.inventory.coal_ore = cInv.coal_ore;
        if (typeof cInv.metal_rebar_frame === 'number') craftingSystem.inventory.metal_rebar_frame = cInv.metal_rebar_frame;
        if (typeof cInv.sulfur_ore === 'number') craftingSystem.inventory.sulfur_ore = cInv.sulfur_ore;
        if (typeof cInv.obsidian_shard === 'number') craftingSystem.inventory.obsidian_shard = cInv.obsidian_shard;
        if (typeof cInv.saltpeter_ore === 'number') craftingSystem.inventory.saltpeter_ore = cInv.saltpeter_ore;
        if (typeof cInv.sharp_claws_fangs === 'number') craftingSystem.inventory.sharp_claws_fangs = cInv.sharp_claws_fangs;
        if (typeof cInv.armor_plate_shards === 'number') craftingSystem.inventory.armor_plate_shards = cInv.armor_plate_shards;
        if (typeof cInv.blubber_oil === 'number') craftingSystem.inventory.blubber_oil = cInv.blubber_oil;
        if (typeof cInv.thick_fur_pelt === 'number') craftingSystem.inventory.thick_fur_pelt = cInv.thick_fur_pelt;
        if (typeof cInv.ivory_tusk_shards === 'number') craftingSystem.inventory.ivory_tusk_shards = cInv.ivory_tusk_shards;
        if (typeof cInv.chitin_shell === 'number') craftingSystem.inventory.chitin_shell = cInv.chitin_shell;
        if (typeof cInv.venom_gland === 'number') craftingSystem.inventory.venom_gland = cInv.venom_gland;
        craftingSystem.inventory.redwood_heartwood = cInv.redwood_heartwood ?? 0;
        craftingSystem.inventory.larch_polar_timber = cInv.larch_polar_timber ?? 0;
        craftingSystem.inventory.cedar_shingle_bark = cInv.cedar_shingle_bark ?? 0;
        craftingSystem.inventory.ginkgo_nut_oil = cInv.ginkgo_nut_oil ?? 0;
        craftingSystem.inventory.czekanowskia_thatch = cInv.czekanowskia_thatch ?? 0;
      }
      if (initialRestorePayload.weaponInventory) {
        Object.assign(weaponSystem.inventory, initialRestorePayload.weaponInventory);
      }
    }

    // Smart Safe Spawn & Outward Scenic Orientation (runs after initial Float32Array heightfields & camp colliders are built!)
    let initialSpawnForward = { x: 0.435, z: -0.9 };
    let playerHasMovedSinceSpawn = Boolean(initialRestorePayload);

    const snapCameraBehindPlayer = (px: number, py: number, pz: number, camYaw: number) => {
      const pitch = THREE.MathUtils.clamp(playerPitchRef.current, -0.25, 0.72);
      const dist = Math.max(2.2, cameraDistRef.current);
      const cosP = Math.cos(pitch);
      const sinP = Math.sin(pitch);
      const horiz = cosP * dist;
      const sinY = Math.sin(camYaw);
      const cosY = Math.cos(camYaw);
      const cx = px + sinY * horiz;
      const cz = pz + cosY * horiz;
      const maxLiftY = py + 1.52 + Math.max(1.15, horiz * 0.56);
      const cy = Math.min(maxLiftY, Math.max(py + 1.52 + sinP * dist, RealTerrainDEM.getTerrainHeight(cx, cz) + 0.62));
      camera.position.set(cx, cy, cz);
      camera.lookAt(px - sinY * 2.4, py + 1.82, pz - cosY * 2.4);
    };

    if (initialRestorePayload) {
      playerPosRef.current.set(initialRestorePayload.x, initialRestorePayload.y, initialRestorePayload.z);
      playerYawRef.current = initialRestorePayload.heading - Math.PI;
      RealTerrainDEM.prefetchAroundWorld(playerPosRef.current.x, playerPosRef.current.z, 1200);
      chunkManager.update(playerPosRef.current.x, playerPosRef.current.z, 0);
      const restoredGround = RealTerrainDEM.getTerrainHeight(playerPosRef.current.x, playerPosRef.current.z);
      const restoredWaterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(
        playerPosRef.current.x,
        playerPosRef.current.z
      );
      if (
        !Number.isFinite(playerPosRef.current.y) ||
        playerPosRef.current.y < restoredGround - 0.5 ||
        (restoredGround >= restoredWaterY - 0.25 && playerPosRef.current.y < restoredWaterY + 0.1)
      ) {
        playerPosRef.current.y = Math.max(restoredGround, restoredWaterY + 0.12);
      }
      initialSpawnForward = {
        x: -Math.sin(playerYawRef.current),
        z: -Math.cos(playerYawRef.current),
      };
      playerAvatar.position.copy(playerPosRef.current);
      playerAvatar.rotation.set(0, playerYawRef.current + Math.PI, 0);
      snapCameraBehindPlayer(
        playerPosRef.current.x,
        playerPosRef.current.y,
        playerPosRef.current.z,
        playerYawRef.current
      );
    } else {
      healthRef.current = maxHealth;
      staminaRef.current = maxStamina;
      const initTargetX =
        initialSpawnTarget && Number.isFinite(initialSpawnTarget.x)
          ? initialSpawnTarget.x
          : activeRegion === 'ediacaran_nilpena' || activeRegion === 'solomon_islands'
            ? 0
            : -4.5;
      const initTargetZ =
        initialSpawnTarget && Number.isFinite(initialSpawnTarget.z)
          ? initialSpawnTarget.z
          : activeRegion === 'ediacaran_nilpena' || activeRegion === 'solomon_islands'
            ? 0
            : 6.5;
      RealTerrainDEM.prefetchAroundWorld(initTargetX, initTargetZ, 1200);
      chunkManager.update(initTargetX, initTargetZ, 0);
      const safeSpawn = findSafeSpawn(initTargetX, initTargetZ, activeRegion);
      playerPosRef.current.set(safeSpawn.x, safeSpawn.y, safeSpawn.z);
      playerYawRef.current = safeSpawn.cameraYaw;
      playerPitchRef.current = 0.24;
      initialSpawnForward = { x: safeSpawn.forwardX, z: safeSpawn.forwardZ };
      playerAvatar.position.set(safeSpawn.x, safeSpawn.y, safeSpawn.z);
      playerAvatar.rotation.set(0, safeSpawn.avatarYaw, 0);
      snapCameraBehindPlayer(safeSpawn.x, safeSpawn.y, safeSpawn.z, safeSpawn.cameraYaw);
    }

    PaleoWeatherDirector.setActiveCoords(playerPosRef.current.x, playerPosRef.current.z);

    const vehicleController = new VehicleController(
      scene,
      { x: playerPosRef.current.x, z: playerPosRef.current.z },
      initialSpawnForward
    );
    vehicleControllerRef.current = vehicleController;
    const savedVehiclesForRegion =
      initialRestorePayload?.vehicles ?? SaveManager.getCachedVehiclesForRegion(activeRegion);
    if (savedVehiclesForRegion && savedVehiclesForRegion.length > 0) {
      vehicleController.applySavedVehiclePoses(savedVehiclesForRegion);
    }
    const roverAtInit = vehicleController.vehicles.get('rover_01');
    const heliAtInit = vehicleController.vehicles.get('heli_01');
    const movedAwayFromSavedCamp =
      !initialRestorePayload &&
      activeRegion !== 'lost_basin' &&
      ((roverAtInit &&
        Math.hypot(roverAtInit.position.x - playerPosRef.current.x, roverAtInit.position.z - playerPosRef.current.z) > 180) ||
        (heliAtInit &&
          Math.hypot(heliAtInit.position.x - playerPosRef.current.x, heliAtInit.position.z - playerPosRef.current.z) > 180));
    if (movedAwayFromSavedCamp) {
      vehicleController.parkCampVehiclesAroundSpawn(
        playerPosRef.current.x,
        playerPosRef.current.z,
        initialSpawnForward.x,
        initialSpawnForward.z
      );
    } else {
      vehicleController.groundAllParkedVehicles(
        {
          x: playerPosRef.current.x,
          z: playerPosRef.current.z,
          forwardX: initialSpawnForward.x,
          forwardZ: initialSpawnForward.z,
        },
        true
      );
    }
    const unsubBetaFeatures = BetaFeatureManager.subscribe(() => {
      vehicleController.syncBetaBushPlaneVisibility();
    });

    const spawner = new SmartSpawner(scene);
    smartSpawnerRef.current = spawner;

    const fruitNodes = new PrehistoricFruitNodeManager(scene, activeRegion);
    const looseRocks = new LooseRockScatter(
      scene,
      playerPosRef.current.x,
      playerPosRef.current.z,
      activeRegion.length * 37 + 13
    );
    const fallenBranches = new FallenBranchScatter(
      scene,
      activeRegion,
      playerPosRef.current.x,
      playerPosRef.current.z
    );

    // [P] Field Survey Photo Mode: free-cam orbit + freeze/slow-mo/live + FOV + watermarked PNG capture
    let photoModeActive = false;
    let photoFov = 54;
    let photoTimeScale: 0 | 0.25 | 1 = 0;
    let photoWatermarkEnabled = true;
    let photoYaw = 0;
    let photoPitch = 0.2;
    const photoCamPos = new THREE.Vector3();
    const _photoFwd = new THREE.Vector3();
    const _photoRight = new THREE.Vector3();
    const _photoLook = new THREE.Vector3();

    const setPhotoModeInternal = (active: boolean) => {
      if (active === photoModeActive) return;
      photoModeActive = active;
      if (active) {
        if (document.pointerLockElement === renderer.domElement) {
          document.exitPointerLock?.();
        }
        photoCamPos.copy(camera.position);
        camera.getWorldDirection(_photoFwd);
        photoYaw = Math.atan2(_photoFwd.x, _photoFwd.z);
        photoPitch = THREE.MathUtils.clamp(Math.asin(THREE.MathUtils.clamp(_photoFwd.y, -0.95, 0.95)), -1.2, 1.2);
        photoFov = Math.round(THREE.MathUtils.clamp(camera.fov, 28, 85));
        onPhotoModeChangeRef.current?.(true, photoFov, photoTimeScale, photoWatermarkEnabled);
      } else {
        onPhotoModeChangeRef.current?.(false, photoFov, photoTimeScale, photoWatermarkEnabled);
        showActionToast('Exited Field Photo Mode', 'info', 1.6);
      }
    };

    const capturePhotoPngInternal = () => {
      try {
        renderer.render(scene, camera);
        let dataUrl: string;
        if (photoWatermarkEnabled) {
          const srcCanvas = renderer.domElement;
          const outCanvas = document.createElement('canvas');
          outCanvas.width = srcCanvas.width;
          outCanvas.height = srcCanvas.height;
          const ctx2d = outCanvas.getContext('2d');
          if (ctx2d) {
            ctx2d.drawImage(srcCanvas, 0, 0);
            const gpsNow = GeoProjection.metersToLatLon(playerPosRef.current.x, playerPosRef.current.z, activeRegion);
            const latLabel = `${Math.abs(gpsNow.lat).toFixed(3)}°${gpsNow.lat >= 0 ? 'N' : 'S'}`;
            const lonLabel = `${Math.abs(gpsNow.lon).toFixed(3)}°${gpsNow.lon >= 0 ? 'E' : 'W'}`;
            const stampText = `STRATA · ${eraSpec.shortName.toUpperCase()} · ${eraSpec.ageMaLabel} · ${latLabel}, ${lonLabel}`;
            const fontSize = Math.max(13, Math.round(outCanvas.width * 0.0125));
            ctx2d.font = `600 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
            const textW = ctx2d.measureText(stampText).width;
            const padX = Math.round(fontSize * 0.85);
            const padY = Math.round(fontSize * 0.5);
            const boxW = textW + padX * 2;
            const boxH = fontSize + padY * 2;
            const bx = outCanvas.width - boxW - 22;
            const by = outCanvas.height - boxH - 18;
            ctx2d.fillStyle = 'rgba(12, 10, 9, 0.68)';
            ctx2d.fillRect(bx, by, boxW, boxH);
            ctx2d.strokeStyle = 'rgba(212, 139, 40, 0.55)';
            ctx2d.lineWidth = 1.5;
            ctx2d.strokeRect(bx, by, boxW, boxH);
            ctx2d.fillStyle = '#fdf0d5';
            ctx2d.textBaseline = 'middle';
            ctx2d.fillText(stampText, bx + padX, by + boxH * 0.52);
            dataUrl = outCanvas.toDataURL('image/png');
          } else {
            dataUrl = srcCanvas.toDataURL('image/png');
          }
        } else {
          dataUrl = renderer.domElement.toDataURL('image/png');
        }
        const link = document.createElement('a');
        link.href = dataUrl;
        link.download = `strata-photo-${activeRegion}-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        RealAudioEngine.playAction('fossil_chime', 0);
        showActionToast('Saved Expedition PNG Screenshot!', 'build', 2.4);
      } catch {
        showActionToast('Could not capture PNG screenshot', 'warn', 2.2);
      }
    };

    const fxManager = new VisceralFXManager(scene);
    fxManagerRef.current = fxManager;

    const waterEvents = new WaterEventSystem(scene);
    const waterfallFeature = CustomRiverSystem.buildWaterfallFeature(
      scene,
      (x, z) => RealTerrainDEM.getTerrainHeight(x, z)
    );
    const aquaticPrey = new BlockbenchAquaticPreyManager(scene);
    aquaticPrey.seedInitialSchools();
    const cretaceousReefs = new CretaceousReefEcosystem(scene);
    const obsidianCaldera = new ObsidianCalderaSystem(scene);
    const redstonePlateau = new RedstonePlateauSystem(scene);
    const suncarvedCanyons = new SuncarvedCanyonsSystem(scene);
    const dragonflySwarms = new BlockbenchDragonflySwarmManager(scene);
    const cretaceousInsects = new CretaceousInsectSwarmManager(scene);
    const microEcology = new PrehistoricMicroEcologySystem(scene);
    const cretaceousFungi = new CretaceousFungiSystem(scene);
    const ediacaranEcology = new EdiacaranNilpenaEcology(scene);
    const scannedScavengedCarcassIds = new Set<string>();

    // Pooled Active Fishing Bobber + Line (castShadow = false, zero per-frame allocations)
    const fishingBobberGeo = new THREE.BoxGeometry(0.14, 0.22, 0.14);
    const fishingBobberMat = new THREE.MeshStandardMaterial({
      color: 0xe63946,
      roughness: 0.42,
      metalness: 0.08,
    });
    const fishingBobberMesh = new THREE.Mesh(fishingBobberGeo, fishingBobberMat);
    fishingBobberMesh.castShadow = false;
    fishingBobberMesh.receiveShadow = false;
    fishingBobberMesh.visible = false;
    scene.add(fishingBobberMesh);

    const fishingLineCoords = new Float32Array(6);
    const fishingLineGeo = new THREE.BufferGeometry();
    fishingLineGeo.setAttribute('position', new THREE.BufferAttribute(fishingLineCoords, 3));
    const fishingLineMat = new THREE.LineBasicMaterial({ color: 0xe9edc9, transparent: true, opacity: 0.85 });
    const fishingLineMesh = new THREE.Line(fishingLineGeo, fishingLineMat);
    fishingLineMesh.castShadow = false;
    fishingLineMesh.frustumCulled = false;
    fishingLineMesh.visible = false;
    scene.add(fishingLineMesh);

    let fishingActive = false;
    let fishingHasBite = false;
    let fishingBiteTimer = 0;
    let fishingBiteWindowTimer = 0;
    let fishingBaitActive = false;
    const fishingPos = new THREE.Vector3();
    const _fishingLineTipScratch = new THREE.Vector3();
    const _toolOriginScratch = new THREE.Vector3();

    // BETA LAB v1.2: Pooled Kinetic Grapple Rope Line (castShadow = false, zero per-frame allocations)
    const grappleLineCoords = new Float32Array(6);
    const grappleLineGeo = new THREE.BufferGeometry();
    grappleLineGeo.setAttribute('position', new THREE.BufferAttribute(grappleLineCoords, 3));
    const grappleLineMat = new THREE.LineBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.92 });
    const grappleLineMesh = new THREE.Line(grappleLineGeo, grappleLineMat);
    grappleLineMesh.castShadow = false;
    grappleLineMesh.frustumCulled = false;
    grappleLineMesh.visible = false;
    scene.add(grappleLineMesh);
    let grappleActive = false;
    let grappleTimer = 0;
    let grappleCooldownUntilMs = 0;
    const grappleAnchor = new THREE.Vector3();
    const _grappleStepScratch = new THREE.Vector3();

    // BETA LAB v1.2: Pooled 3-Part Blockbench Micro Recon Scout Drone (castShadow = false)
    const reconDroneGroup = new THREE.Group();
    const reconBodyGeo = new THREE.BoxGeometry(0.32, 0.12, 0.36);
    const reconBodyMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.42, metalness: 0.48 });
    const reconBodyMesh = new THREE.Mesh(reconBodyGeo, reconBodyMat);
    reconBodyMesh.castShadow = false;
    reconDroneGroup.add(reconBodyMesh);
    const reconRotorGeo = new THREE.BoxGeometry(0.76, 0.03, 0.76);
    const reconRotorMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.38, metalness: 0.55 });
    const reconRotorMesh = new THREE.Mesh(reconRotorGeo, reconRotorMat);
    reconRotorMesh.position.y = 0.08;
    reconRotorMesh.castShadow = false;
    reconDroneGroup.add(reconRotorMesh);
    const reconEyeGeo = new THREE.BoxGeometry(0.14, 0.08, 0.08);
    const reconEyeMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.4,
      roughness: 0.25,
    });
    const reconEyeMesh = new THREE.Mesh(reconEyeGeo, reconEyeMat);
    reconEyeMesh.position.set(0, -0.02, -0.2);
    reconEyeMesh.castShadow = false;
    reconDroneGroup.add(reconEyeMesh);
    reconDroneGroup.visible = false;
    scene.add(reconDroneGroup);
    let droneActive = false;
    const dronePos = new THREE.Vector3();
    let droneYaw = 0;
    let dronePitch = 0.14;
    const _droneFwd = new THREE.Vector3();
    const _droneRight = new THREE.Vector3();
    const _droneLook = new THREE.Vector3();

    // BETA LAB v1.2: Thermal Night-Vision Visor State (capped <= 24 tracked materials, cleanly restored)
    let thermalVisorOn = false;
    let thermalRefreshTimer = 0;
    const thermalSavedMats = new Map<THREE.MeshStandardMaterial, { emissiveHex: number; emissiveIntensity: number }>();
    const restoreThermalHighlights = () => {
      for (const [mat, prev] of thermalSavedMats.entries()) {
        mat.emissive.setHex(prev.emissiveHex);
        mat.emissiveIntensity = prev.emissiveIntensity;
      }
      thermalSavedMats.clear();
    };
    const refreshThermalHighlights = () => {
      restoreThermalHighlights();
      if (!thermalVisorOn) return;
      const px = playerPosRef.current.x;
      const pz = playerPosRef.current.z;
      const creaturesNow = spawner.getActiveCreatures();
      for (let i = 0; i < creaturesNow.length && thermalSavedMats.size < 20; i++) {
        const c = creaturesNow[i];
        if (c.state.isDead || c.state.isHiddenInBurrow) continue;
        const dSq = (c.state.position.x - px) ** 2 + (c.state.position.z - pz) ** 2;
        if (dSq > 85 * 85) continue;
        const targetHex = c.state.species.diet === 'carnivore' ? 0xf97316 : 0x34d399;
        c.rig.rootGroup.traverse((obj) => {
          if (thermalSavedMats.size >= 20) return;
          const m = obj as THREE.Mesh;
          if (!m.isMesh || !m.material) return;
          const stdMat = m.material as THREE.MeshStandardMaterial;
          if (stdMat.isMeshStandardMaterial && stdMat.emissive && !thermalSavedMats.has(stdMat)) {
            thermalSavedMats.set(stdMat, {
              emissiveHex: stdMat.emissive.getHex(),
              emissiveIntensity: stdMat.emissiveIntensity ?? 0,
            });
            stdMat.emissive.setHex(targetHex);
            stdMat.emissiveIntensity = 0.72;
          }
        });
      }
      for (const node of chunkManager.activeFossilNodes.values()) {
        if (thermalSavedMats.size >= 24) break;
        if (node.excavated) continue;
        const dSq = (node.x - px) ** 2 + (node.z - pz) ** 2;
        if (dSq > 80 * 80) continue;
        const anyNode = node as any;
        anyNode.mesh?.traverse?.((obj: THREE.Object3D) => {
          if (thermalSavedMats.size >= 24) return;
          const m = obj as THREE.Mesh;
          if (!m.isMesh || !m.material) return;
          const stdMat = m.material as THREE.MeshStandardMaterial;
          if (stdMat.isMeshStandardMaterial && stdMat.emissive && !thermalSavedMats.has(stdMat)) {
            thermalSavedMats.set(stdMat, {
              emissiveHex: stdMat.emissive.getHex(),
              emissiveIntensity: stdMat.emissiveIntensity ?? 0,
            });
            stdMat.emissive.setHex(0xfbbf24);
            stdMat.emissiveIntensity = 0.85;
          }
        });
      }
    };

    // BETA LAB v1.2: Seismic Sonar Pre-Allocated Contact Pool (zero per-frame allocations)
    const SONAR_MAX_CONTACTS = 12;
    const sonarContactPool: SonarContactTelemetry[] = Array.from({ length: SONAR_MAX_CONTACTS }, () => ({
      dx: 0,
      dz: 0,
      kind: 'rare' as const,
      label: '',
    }));
    const sonarTelemetryScratch: SonarTelemetry = {
      active: false,
      stormWarning: false,
      contacts: [],
    };
    let suncarvedState = suncarvedCanyons.update(0, 0, playerPosRef.current, camera, activeRegion);
    let lavaToastCooldown = 0;

    // Eromanga Sea winter ice-rafted debris plates + Eastern Whitsunday Volcanic Arc ash-plume particles
    const isEromangaWorld = activeRegion === 'eromanga_winton';
    let eromangaIceGeo: THREE.BoxGeometry | null = null;
    let eromangaIceMat: THREE.MeshStandardMaterial | null = null;
    let eromangaIceMesh: THREE.InstancedMesh | null = null;
    let whitsundayAshGeo: THREE.BufferGeometry | null = null;
    let whitsundayAshMat: THREE.PointsMaterial | null = null;
    let whitsundayAshPoints: THREE.Points | null = null;
    const ICE_PLATE_COUNT = 42;
    const icePlateDummy = new THREE.Object3D();
    const icePlateSeeds = Array.from({ length: ICE_PLATE_COUNT }, (_, i) => ({
      dx: ((Math.sin(i * 12.9898) * 43758.5453) % 1) * 140 - 70,
      dz: ((Math.sin(i * 78.233) * 19341.123) % 1) * 140 - 70,
      sx: 0.75 + Math.abs(Math.sin(i * 3.17)) * 1.45,
      sz: 0.65 + Math.abs(Math.cos(i * 2.43)) * 1.25,
      ry: i * 0.85,
      phase: i * 1.1,
    }));
    const ASH_COUNT = 96;
    const ashPositions = isEromangaWorld ? new Float32Array(ASH_COUNT * 3) : null;
    const ashSeeds = isEromangaWorld
      ? Array.from({ length: ASH_COUNT }, (_, i) => {
          const cal = WHITSUNDAY_CALDERAS[i % WHITSUNDAY_CALDERAS.length];
          const baseH = RealTerrainDEM.sampleTerrain(cal.x, cal.z).y;
          return {
            cx: cal.x,
            cz: cal.z,
            baseY: Math.max(baseH, RIVER_WATER_LEVEL + 130),
            phase: (i / ASH_COUNT) * 1.0,
            jitterX: Math.sin(i * 4.7) * 32,
            jitterZ: Math.cos(i * 5.3) * 32,
          };
        })
      : [];

    if (isEromangaWorld) {
      eromangaIceGeo = new THREE.BoxGeometry(1.0, 0.08, 1.0);
      eromangaIceMat = new THREE.MeshStandardMaterial({
        color: 0xd9eef7,
        roughness: 0.42,
        metalness: 0.05,
      });
      eromangaIceMesh = new THREE.InstancedMesh(eromangaIceGeo, eromangaIceMat, ICE_PLATE_COUNT);
      eromangaIceMesh.visible = false;
      eromangaIceMesh.frustumCulled = false;
      eromangaIceMesh.receiveShadow = true;
      scene.add(eromangaIceMesh);

      whitsundayAshGeo = new THREE.BufferGeometry();
      if (ashPositions) {
        for (let i = 0; i < ASH_COUNT; i++) {
          const s = ashSeeds[i];
          ashPositions[i * 3] = s.cx + s.jitterX;
          ashPositions[i * 3 + 1] = s.baseY + s.phase * 150;
          ashPositions[i * 3 + 2] = s.cz + s.jitterZ;
        }
        whitsundayAshGeo.setAttribute('position', new THREE.BufferAttribute(ashPositions, 3));
      }
      whitsundayAshMat = new THREE.PointsMaterial({
        color: 0x6b6764,
        size: 16.0,
        sizeAttenuation: true,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      });
      whitsundayAshPoints = new THREE.Points(whitsundayAshGeo, whitsundayAshMat);
      whitsundayAshPoints.frustumCulled = false;
      scene.add(whitsundayAshPoints);
    }

    // 66.0 Ma K-Pg Boundary Golden Ejecta Spherules & Ash Fallout across all 4 End-Cretaceous sites
    const isKpgCapableSite = KPG_END_CRETACEOUS_REGIONS.has(activeRegion);
    const KPG_ASH_COUNT = 160;
    let kpgAshGeo: THREE.BufferGeometry | null = null;
    let kpgAshMat: THREE.PointsMaterial | null = null;
    let kpgAshPoints: THREE.Points | null = null;
    const kpgAshPositions = isKpgCapableSite ? new Float32Array(KPG_ASH_COUNT * 3) : null;
    const kpgAshSeeds = isKpgCapableSite
      ? Array.from({ length: KPG_ASH_COUNT }, (_, i) => ({
          dx: ((Math.sin(i * 19.31) * 43758.5453) % 1) * 180 - 90,
          dz: ((Math.sin(i * 73.17) * 24634.6345) % 1) * 180 - 90,
          phase: i / KPG_ASH_COUNT,
          speed: 0.055 + (i % 7) * 0.009,
          isGoldenSpherule: i % 3 !== 0,
        }))
      : [];

    if (isKpgCapableSite && kpgAshPositions) {
      kpgAshGeo = new THREE.BufferGeometry();
      const kpgColors = new Float32Array(KPG_ASH_COUNT * 3);
      for (let i = 0; i < KPG_ASH_COUNT; i++) {
        kpgAshPositions[i * 3] = kpgAshSeeds[i].dx;
        kpgAshPositions[i * 3 + 1] = kpgAshSeeds[i].phase * 48;
        kpgAshPositions[i * 3 + 2] = kpgAshSeeds[i].dz;
        if (kpgAshSeeds[i].isGoldenSpherule) {
          // Glowing golden-amber tektite ejecta spherules
          kpgColors[i * 3] = 0.98;
          kpgColors[i * 3 + 1] = 0.72;
          kpgColors[i * 3 + 2] = 0.22;
        } else {
          // Pale volcanic fallout ash
          kpgColors[i * 3] = 0.82;
          kpgColors[i * 3 + 1] = 0.78;
          kpgColors[i * 3 + 2] = 0.74;
        }
      }
      kpgAshGeo.setAttribute('position', new THREE.BufferAttribute(kpgAshPositions, 3));
      kpgAshGeo.setAttribute('color', new THREE.BufferAttribute(kpgColors, 3));
      kpgAshMat = new THREE.PointsMaterial({
        size: 1.55,
        sizeAttenuation: true,
        vertexColors: true,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      });
      kpgAshPoints = new THREE.Points(kpgAshGeo, kpgAshMat);
      kpgAshPoints.frustumCulled = false;
      kpgAshPoints.visible =
        (isLostBasin ? getActiveAlbertaHorizon() === 'scollard_kpg' : true) && getKpgAshCoalEnabled();
      AssetCache.kpgImpactEventUniform.value = kpgAshPoints.visible ? 1.0 : 0.0;
      scene.add(kpgAshPoints);
    } else {
      AssetCache.kpgImpactEventUniform.value = 0.0;
    }

    const playerSlopePhysics = new PlayerSlopePhysics();

    // Seed the living ecosystem (or Costa Rica Sanctuary residents when on 0 Ma Isla Sanctuary)
    spawner.setSpawnMode(spawnModeRef.current);
    spawner.setScannedSpeciesIds(scannedIdsRef.current);
    updateCreatureShaderEnvironment(
      eraSpec.shader.groundFlatA,
      AquaticBoundaryAI.getEffectiveWaterLevelAt(playerPosRef.current.x, playerPosRef.current.z),
      AssetCache.wetnessUniform.value
    );
    spawner.seedInitialEcosystem();
    if (eraSpec.isModernSanctuary) {
      spawner.seedCostaRicaSanctuary();
    }

    // Ensure final player ground height matches exact triangle mesh after all startup systems
    let playerVelY = 0;
    let isAirborne = false;
    let isSwimming = false;
    let isUnderwater = false;
    let swimVelY = 0;
    let mineTriggerQueued = false;
    let smoothedCamLookY = playerPosRef.current.y + 1.55;
    let smoothedCamDist = cameraDistRef.current;
    let smoothedCamGroundFloor = RealTerrainDEM.getTerrainHeight(playerPosRef.current.x, playerPosRef.current.z);
    let lastFacingSlope = 0;
    let lastScreeSliding = false;
    let swimWakeTimer = 0;
    let playerSplashTimer = 0;
    let playerStepTimer = 0;
    let vehSplashTimer = 0;
    let wasPlayerInWater = false;

    // Third-person vehicle chase camera orbit offset (0 = directly behind rear bumper/tailgate!)
    let vehCamOrbitYaw = 0;
    let vehCamOrbitPitch = 0.24;
    let lastVehOrbitInputTime = -10;
    const _vehLookTarget = new THREE.Vector3();

    let p1MountedCreatureId: string | null = null;
    let prevMountedDinoWasMoving = false;
    let mountedDinoFlyAlt = 0;

    // Player 2 Split-Screen Co-Op & Dual-Seat Gunner State (zero per-frame allocations)
    const p2Pos = new THREE.Vector3(-2.0, 1.0, 6.5);
    let p2Initialized = false;
    let p2Yaw = -0.45;
    let p2Pitch = 0.2;
    let p2VelY = 0;
    let p2Airborne = false;
    let p2Health = 100;
    const p2MaxHealth = 100;
    let p2Stamina = 100;
    let p2MovedDist = 0;
    const p2WeaponCycle: PlayerActiveTool[] = ['wood_bow', 'tranq_rifle', 'wood_spear', 'crystal_magnum_rifle'];
    let p2WeaponIdx = 0;
    let p2FireCooldown = 0;
    let p2InteractQueued = false;
    let p2FireQueued = false;
    let p2JumpQueued = false;
    let p2GunnerMountKind: 'none' | 'creature' | 'vehicle' = 'none';
    let p2GunnerTargetId: string | null = null;
    const _p2SeatWorldScratch = new THREE.Vector3();
    const _p2AimDirScratch = new THREE.Vector3();
    const _p2EyeOriginScratch = new THREE.Vector3();
    const _p2CamLookScratch = new THREE.Vector3();
    const _p2CamPosScratch = new THREE.Vector3();

    const mountPlayerToCreature = (cState: {
      id: string;
      species: Species;
      position: { x: number; y: number; z: number };
      rotationY: number;
      isJuvenile?: boolean;
      saddleType?: 'sauropod_platform' | 'theropod_saddle' | 'flyer_harness' | null;
      driverRider?: 'p1' | null;
      aggroTargetId?: string | null | undefined;
      behavior: AIBehavior;
    }, rigRoot: THREE.Group) => {
      if (baseBuilder.isBuildMode) baseBuilder.toggleBuildMode(false);
      seatedStateRef.current = null;
      p1MountedCreatureId = cState.id;
      cState.driverRider = 'p1';
      cState.aggroTargetId = null;
      cState.behavior = 'idle';
      mountedDinoFlyAlt = cState.position.y;
      attachSaddleMeshToCreature(cState, rigRoot);
      const seatY = getCreatureSeatHeight(cState);
      rigRoot.add(playerAvatar);
      playerAvatar.position.set(0, seatY + 0.08, 0.28);
      playerAvatar.rotation.set(0, 0, 0);
      playerAvatar.scale.set(1, 1, 1);
      playerAvatar.visible = true;
      playerYawRef.current = cState.rotationY + Math.PI;
      playerSlopePhysics.reset();
      knockbackVelRef.current.set(0, 0);
      playerVelY = 0;
      swimVelY = 0;
      isAirborne = false;
      isSwimming = false;
      isUnderwater = false;
      if (isPlayerSwimmingRef) isPlayerSwimmingRef.current = false;
      smoothedCamLookY = cState.position.y + seatY + 0.85;
      showActionToast(
        `Mounted ${cState.species.name} Seat 1 (Driver) · [WASD] Steer · [Shift] Dash · [E/V] Dismount`,
        'build',
        3.0
      );
    };

    const dismountPlayerFromCreature = () => {
      if (!p1MountedCreatureId) return;
      const mounted = spawner.getActiveCreatures().find((c) => c.state.id === p1MountedCreatureId);
      const exitOrigin = mounted ? mounted.state.position : playerPosRef.current;
      const exitRotY = mounted ? mounted.state.rotationY : playerAvatar.rotation.y;
      if (mounted) {
        mounted.state.driverRider = null;
        mounted.state.behavior = 'patrol' as AIBehavior;
        mounted.state.currentAnimation = 'idle';
      }
      p1MountedCreatureId = null;
      const sideX = exitOrigin.x + Math.cos(exitRotY) * 2.2;
      const sideZ = exitOrigin.z - Math.sin(exitRotY) * 2.2;
      const sideY = RealTerrainDEM.getFootprintHeight(sideX, sideZ, 0.35);
      scene.add(playerAvatar);
      playerPosRef.current.set(sideX, sideY, sideZ);
      playerAvatar.position.copy(playerPosRef.current);
      playerAvatar.rotation.set(0, exitRotY, 0);
      playerAvatar.scale.set(1, 1, 1);
      playerAvatar.visible = true;
      playerSlopePhysics.reset();
      playerVelY = 0;
      swimVelY = 0;
      isAirborne = false;
      isSwimming = false;
      isUnderwater = false;
      if (isPlayerSwimmingRef) isPlayerSwimmingRef.current = false;
      smoothedCamLookY = sideY + 1.55;
      RealAudioEngine.playAction('footstep', 0);
      showActionToast('Dismounted Dinosaur Seat 1', 'info', 1.8);
    };

    const mountPlayerToVehicle = (veh: VehicleEntity) => {
      // Automatically exit Easy Build Mode when mounting a vehicle
      if (baseBuilder.isBuildMode) {
        baseBuilder.toggleBuildMode(false);
      }
      if (p1MountedCreatureId) {
        dismountPlayerFromCreature();
      }
      // Keep explorer visibly mounted inside the vehicle's seatSocket (zero hiding!)
      veh.seatSocket.add(playerAvatar);
      playerAvatar.position.set(0, 0, 0);
      playerAvatar.rotation.set(0, 0, 0);
      playerAvatar.scale.set(1, 1, 1);
      playerAvatar.visible = true;

      // Immediately place chase camera behind the rear bumper/tailgate looking forward over the roof/rider!
      vehCamOrbitYaw = 0;
      vehCamOrbitPitch = veh.type === 'dirtbike' ? 0.24 : veh.type === 'rover_4x4' ? 0.26 : 0.22;
      lastVehOrbitInputTime = -10;
      playerYawRef.current = veh.rotation.y + Math.PI;
      playerSlopePhysics.reset();
      knockbackVelRef.current.set(0, 0);
      playerVelY = 0;
      swimVelY = 0;
      isAirborne = false;
      isSwimming = false;
      isUnderwater = false;
      if (isPlayerSwimmingRef) isPlayerSwimmingRef.current = false;
      smoothedCamLookY = veh.position.y + (veh.type === 'dirtbike' ? 1.35 : 1.75);
    };

    const dismountPlayerFromVehicle = (exitPos: THREE.Vector3, facingYaw: number) => {
      scene.add(playerAvatar);
      playerAvatar.position.copy(exitPos);
      playerAvatar.rotation.set(0, facingYaw, 0);
      playerAvatar.scale.set(1, 1, 1);
      playerAvatar.visible = true;
      playerPosRef.current.copy(exitPos);
      playerYawRef.current = facingYaw + Math.PI;
      playerSlopePhysics.reset();
      playerVelY = 0;
      swimVelY = 0;
      isAirborne = false;
      isSwimming = false;
      isUnderwater = false;
      if (isPlayerSwimmingRef) isPlayerSwimmingRef.current = false;
      smoothedCamLookY = exitPos.y + 1.55;
    };

    // Immediately re-clamp crash site, overlook hoodoos, explorer, parked ground vehicles, camp props & dinosaurs
    // whenever any live Terrarium DEM tile finishes decoding (after ChunkManager has regenerated chunk flora/rocks!)
    chunkManager.setOnDemGroundResnap(() => {
      crashRig.reground();
      if (!overlookHoodoos.userData.__mergedOutcrop) {
        for (let i = 0; i < overlookHoodoos.children.length; i++) {
          const child = overlookHoodoos.children[i];
          const embed = typeof child.userData?.embedOffset === 'number' ? child.userData.embedOffset : -0.38;
          const rad = typeof child.userData?.sampleRadius === 'number' ? child.userData.sampleRadius : 0.85;
          const g = RealTerrainDEM.sampleFivePointGround(child.position.x, child.position.z, rad);
          child.position.y = g.minEdgeY + embed;
        }
      }
      // Re-ground ALL parked/ground vehicles flush onto rebuilt terrain with surface-normal pitch/roll & safe flat check!
      const curFwdX = -Math.sin(playerYawRef.current);
      const curFwdZ = -Math.cos(playerYawRef.current);
      vehicleController.groundAllParkedVehicles(
        {
          x: playerPosRef.current.x,
          z: playerPosRef.current.z,
          forwardX: curFwdX,
          forwardZ: curFwdZ,
        },
        true
      );
      // Re-ground gatherable resource nodes & placed campfires/tents
      craftingSystem.resnapWorldNodesToTerrain();
      for (const prop of craftingSystem.placedProps.values()) {
        const py = RealTerrainDEM.getTerrainHeight(prop.position.x, prop.position.z);
        prop.position.y = py;
        prop.meshGroup.position.y = py;
      }
      // Re-ground nearby dinosaurs, nests, Ediacaran mats/organisms, fruit nodes & player-built foundations/stilts
      spawner.resnapAllCreaturesToTerrain();
      ediacaranEcology.reground();
      fruitNodes.resnapToTerrain();
      looseRocks.resnapToTerrain();
      fallenBranches.resnapToTerrain();
      baseBuilder.resnapAllPiecesToTerrain();
      gateSystem.resnapToTerrain();

      if (!vehicleController.currentVehicleId && !isAirborne) {
        if (!playerHasMovedSinceSpawn) {
          // If live Terrarium DEM tile decode shifted initial spawn onto a cliff or into water, re-run safe spawn & scenic facing!
          const refreshed = findSafeSpawn(playerPosRef.current.x, playerPosRef.current.z, activeRegion);
          playerPosRef.current.set(refreshed.x, refreshed.y, refreshed.z);
          playerYawRef.current = refreshed.cameraYaw;
          playerAvatar.position.set(refreshed.x, refreshed.y, refreshed.z);
          playerAvatar.rotation.set(0, refreshed.avatarYaw, 0);
          smoothedCamLookY = refreshed.y + 1.55;
          snapCameraBehindPlayer(refreshed.x, refreshed.y, refreshed.z, refreshed.cameraYaw);
          vehicleController.groundAllParkedVehicles(
            {
              x: refreshed.x,
              z: refreshed.z,
              forwardX: refreshed.forwardX,
              forwardZ: refreshed.forwardZ,
            },
            true
          );
        } else {
          const freshFootY = RealTerrainDEM.getFootprintHeight(
            playerPosRef.current.x,
            playerPosRef.current.z,
            0.25
          );
          const dockY =
            activeRegion === 'zealandia'
              ? getZealandiaDockSurfaceY(playerPosRef.current.x, playerPosRef.current.z, RIVER_WATER_LEVEL)
              : activeRegion === 'solomon_islands'
                ? getSolomonDockSurfaceY(playerPosRef.current.x, playerPosRef.current.z, RIVER_WATER_LEVEL)
                : null;
          const resolvedFootY = dockY !== null ? Math.max(freshFootY, dockY) : freshFootY;
          playerPosRef.current.y = resolvedFootY;
          smoothedCamLookY = resolvedFootY + 1.55;
        }
      }
    });

    if (restHealFnRef) {
      restHealFnRef.current = () => {
        healthRef.current = maxHealth;
        staminaRef.current = maxStamina;
        damageFlashRef.current = 0;
        survivalSystem.restAndRecover();
      };
    }

    // Register Crash Camp rescue & safe-camp teleport callback so App's recovery modal & Survey Map restore player safely without losing discoveries/gear
    if (rescueFnRef) {
      rescueFnRef.current = (targetX?: number, targetZ?: number) => {
        if (vehicleController.currentVehicleId) {
          const v = vehicleController.vehicles.get(vehicleController.currentVehicleId);
          const heading = v ? v.rotation.y : 0;
          const exitP = vehicleController.exitVehicle(playerPosRef.current);
          dismountPlayerFromVehicle(exitP, heading);
        }
        const rawTargetX = typeof targetX === 'number' ? targetX : -4.5;
        const rawTargetZ = typeof targetZ === 'number' ? targetZ : 6.5;
        // Generate destination terrain heightfield FIRST, then run Smart Safe Spawn + Outward Scenic Facing!
        RealTerrainDEM.prefetchAroundWorld(rawTargetX, rawTargetZ, 1200);
        chunkManager.update(rawTargetX, rawTargetZ, 0);
        const safeDest = findSafeSpawn(rawTargetX, rawTargetZ, activeRegion);
        const campX = safeDest.x;
        const campY = safeDest.y;
        const campZ = safeDest.z;
        scene.add(playerAvatar);
        playerAvatar.scale.set(1, 1, 1);
        playerAvatar.visible = true;
        playerPosRef.current.set(campX, campY, campZ);
        playerAvatar.position.set(campX, campY, campZ);
        playerAvatar.rotation.set(0, safeDest.avatarYaw, 0);
        playerYawRef.current = safeDest.cameraYaw;
        playerPitchRef.current = 0.24;
        playerHasMovedSinceSpawn = false;
        PaleoWeatherDirector.setActiveCoords(campX, campZ);
        healthRef.current = maxHealth;
        staminaRef.current = maxStamina;
        damageFlashRef.current = 0;
        knockbackVelRef.current.set(0, 0);
        isKnockedOutRef.current = false;
        playerSlopePhysics.reset();
        playerVelY = 0;
        swimVelY = 0;
        isAirborne = false;
        isSwimming = false;
        isUnderwater = false;
        if (isPlayerSwimmingRef) isPlayerSwimmingRef.current = false;
        smoothedCamLookY = campY + 1.55;
        lastFacingSlope = 0;
        lastScreeSliding = false;
        chunkManager.update(campX, campZ, 0);
        snapCameraBehindPlayer(campX, campY, campZ, safeDest.cameraYaw);
        // Re-run one-time draw-call breakdown profiler once after zone/fast-travel streaming settles
        hasLoggedDrawCallBreakdown = false;
        breakdownLogReadyAt = -1;
        // Bring & flush-ground expedition vehicles on flat ground beside distant fast-travel camps (e.g. Obsidian Caldera!)
        const rover = vehicleController.vehicles.get('rover_01');
        if (
          rover &&
          activeRegion !== 'lost_basin' &&
          Math.hypot(rover.position.x - campX, rover.position.z - campZ) > 180
        ) {
          vehicleController.parkCampVehiclesAroundSpawn(campX, campZ, safeDest.forwardX, safeDest.forwardZ);
        } else {
          vehicleController.groundAllParkedVehicles(
            { x: campX, z: campZ, forwardX: safeDest.forwardX, forwardZ: safeDest.forwardZ },
            true
          );
        }
        spawner.setScannedSpeciesIds(scannedIdsRef.current);
        updateCreatureShaderEnvironment(
          eraSpec.shader.groundFlatA,
          AquaticBoundaryAI.getEffectiveWaterLevelAt(campX, campZ),
          AssetCache.wetnessUniform.value
        );
        if (isPaleoDem) {
          spawner.seedPaleoDemNear(campX, campZ);
        } else if (isKemKem) {
          spawner.seedKemKemZoneNear(campX, campZ);
        }
      };
    }

    // 8. 3D Holographic Survey Beacon (Strict Blockbench Vertical Prism)
    const beaconGroup = new THREE.Group();
    const beaconBeamGeo = new THREE.BoxGeometry(0.65, 220, 0.65);
    beaconBeamGeo.translate(0, 110, 0);
    const beaconBeamMat = new THREE.MeshBasicMaterial({
      color: 0xe76f51,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    beaconGroup.add(new THREE.Mesh(beaconBeamGeo, beaconBeamMat));
    beaconGroup.visible = false;
    scene.add(beaconGroup);
    beaconGroupRef.current = beaconGroup;

    // Seed Ediacaran foreground mats & organisms immediately for Frame 1 clarity
    ediacaranEcology.update(0.016, playerPosRef.current);

    // 9. Controls
    const keys: { [key: string]: boolean } = {};
    let isMouseDown = false;
    let prevMouseX = 0;
    let prevMouseY = 0;
    let mouseDownStartX = 0;
    let mouseDownStartY = 0;
    let scannerLockedCreatureId: string | null = null;
    let scannerLockHoldTimer = 0;
    let lastGatherOrMineAtMs = -999999;
    let reloadWindowUntilMs = 0;
    let oxygen = 100;
    let isCrouching = false;
    let isDrawingBow = false;
    let bowDrawCharge = 0;
    let isAimingSpear = false;
    let spearAimCharge = 0;
    let isTranqAds = false;
    let isMagnumAds = false;

    const recordDocumentaryObservation = (st: CreatureState) => {
      const docState = st.documentaryState;
      if (!docState) return;
      const existing = observedBehaviorNotesRef.current[st.species.id];
      if (existing && existing.includes(docState)) return;
      xpRef.current += 60;
      onBehaviorNoteObservedRef.current?.(st.species.id, docState);
      const docLabels: Record<DocumentaryBehaviorKind, string> = {
        brooding_nest: 'Brooding Nest',
        lookout_scan: 'Sentinel Lookout',
        cautious_crossing: 'Cautious River Crossing',
        phalanx_defense: 'Herd Phalanx Defense',
        courtship_display: 'Courtship Display',
      };
      showActionToast(
        `Field Note Recorded: ${st.species.name} — ${docLabels[docState]} (+60 Observation XP)`,
        'build',
        3.4
      );
    };

    const cancelFishingLine = (msg?: string) => {
      fishingActive = false;
      fishingHasBite = false;
      fishingBiteTimer = 0;
      fishingBiteWindowTimer = 0;
      fishingBobberMesh.visible = false;
      fishingLineMesh.visible = false;
      if (msg) {
        showActionToast(msg, 'info', 2.2);
      }
    };

    const handleFishingRodAction = (): boolean => {
      if (fishingActive) {
        if (fishingHasBite) {
          const isSaltwaterSpot =
            activeRegion === 'zealandia' ||
            activeRegion === 'solomon_islands' ||
            activeRegion === 'wa_gingin_miria' ||
            activeRegion === 'tasman_rift_92ma' ||
            activeRegion === 'antarctica_james_ross' ||
            activeRegion === 'north_panthalassa_beringia';
          const roll = Math.random();
          let catchId: SurvivalFoodId = 'fishMetaceratodus';
          let catchLabel = 'Metaceratodus Lungfish';
          if (isSaltwaterSpot) {
            if (roll < 0.34) {
              catchId = 'rawFish';
              catchLabel = 'Eromanga Shelf Fish';
            } else if (roll < 0.58) {
              catchId = 'rawClams';
              catchLabel = 'Seafloor Clams';
            } else if (roll < 0.80) {
              catchId = 'fishFlindersichthys';
              catchLabel = 'Flindersichthys Reef Bass';
            } else {
              catchId = 'fishBelonostomus';
              catchLabel = 'Belonostomus Needle-Gar';
            }
          } else {
            if (roll < 0.25) {
              catchId = 'fishMetaceratodus';
              catchLabel = 'Metaceratodus Lungfish';
            } else if (roll < 0.47) {
              catchId = 'fishBelonostomus';
              catchLabel = 'Belonostomus Needle-Gar';
            } else if (roll < 0.67) {
              catchId = 'fishFlindersichthys';
              catchLabel = 'Flindersichthys';
            } else if (roll < 0.84) {
              catchId = 'fishKoonwarria';
              catchLabel = 'Koonwarria';
            } else if (roll < 0.94) {
              catchId = 'rawFish';
              catchLabel = 'Billabong Perch';
            } else {
              catchId = 'rawClams';
              catchLabel = 'Freshwater Clams';
            }
          }
          survivalSystem.harvestFood(catchId, 1);
          xpRef.current += 35;
          waterEvents.emitSplash(fishingPos.x, fishingPos.z, 1.25, 'player', playerPosRef.current);
          RealAudioEngine.playAction('water_splash', 0);
          RealAudioEngine.playAction('fossil_chime', 0);
          showActionToast(`Reeled in ${catchLabel}! (+35 XP · Cook at Campfire [E])`, 'build', 3.0);
          cancelFishingLine();
          onBuildStateChangedRef.current?.();
          return true;
        }
        cancelFishingLine('Reeled in fishing line early — cast into water and wait for a bobber dip.');
        return true;
      }

      camera.getWorldDirection(_camDirScratch);
      let ax = _camDirScratch.x;
      let az = _camDirScratch.z;
      const al = Math.hypot(ax, az);
      if (al < 0.08) {
        ax = -Math.sin(playerYawRef.current);
        az = -Math.cos(playerYawRef.current);
      } else {
        ax /= al;
        az /= al;
      }

      let foundWater = false;
      let castX = playerPosRef.current.x;
      let castZ = playerPosRef.current.z;
      let castWaterY = 0;

      for (let d = 3.0; d <= 14.0; d += 1.25) {
        const tx = playerPosRef.current.x + ax * d;
        const tz = playerPosRef.current.z + az * d;
        if (activeRegion === 'suncarved_canyons') {
          const ev = evaluateSuncarvedCanyonsPoint(tx, tz);
          if (ev.oasis.inWaterPool) {
            foundWater = true;
            castX = tx;
            castZ = tz;
            castWaterY = ev.oasis.waterSurfaceY;
            break;
          }
          if (ev.inWaterCave && ev.waterCaveDepth > 0.22) {
            foundWater = true;
            castX = tx;
            castZ = tz;
            castWaterY = ev.waterCaveSurfaceY;
            break;
          }
        } else {
          const wy = AquaticBoundaryAI.getEffectiveWaterLevelAt(tx, tz);
          const gy = RealTerrainDEM.getTerrainHeight(tx, tz);
          if (wy > gy + 0.22) {
            foundWater = true;
            castX = tx;
            castZ = tz;
            castWaterY = wy;
            break;
          }
        }
      }

      if (!foundWater) {
        showActionToast('Aim toward a river, ocean, billabong, or canyon oasis pool (3–14m) to cast!', 'warn', 2.4);
        return false;
      }

      if (fishingBaitActive) {
        if (survivalSystem.getHerbsCount() > 0) {
          survivalSystem.consumeHerbs(1);
        } else {
          fishingBaitActive = false;
        }
      }

      const wInfo = getWintonWeatherFishingInfo(
        activeRegion,
        PaleoWeatherDirector.currentWeather,
        WorldCalendar.getTimeOfDayHours()
      );
      const mult = Math.max(0.75, wInfo.fishingBiteMultiplier * (fishingBaitActive ? 1.35 : 1.0));
      fishingActive = true;
      fishingHasBite = false;
      fishingPos.set(castX, castWaterY, castZ);
      fishingBiteTimer = (4.0 + Math.random() * 6.5) / mult;
      fishingBiteWindowTimer = 0;
      fishingBobberMesh.position.set(castX, castWaterY + 0.04, castZ);
      fishingBobberMesh.visible = true;
      fishingLineMesh.visible = true;
      fpToolRig.triggerSwing('fishing_rod');
      waterEvents.emitSplash(castX, castZ, 0.72, 'player', playerPosRef.current);
      RealAudioEngine.playAction('water_splash', 0);
      showActionToast(
        `Cast line${fishingBaitActive ? ' (Baited)' : ''}! Bite rate ${mult.toFixed(2)}× · Wait for bobber dip`,
        'info',
        2.5
      );
      return true;
    };

    const finalizeExcavatedOutcrop = (bestNodeId: string, bestNode: FossilNode) => {
      bestNode.excavated = true;
      bestNode.isMuseumSpecimen = true;
      xpRef.current += bestNode.rewardXP + 60;
      chunkManager.hideFossilOutcrop(bestNodeId);
      fxManager.emitCombatDust(
        { x: bestNode.x, y: bestNode.y + 0.35, z: bestNode.z },
        0,
        1,
        16,
        1.5
      );
      fxManager.triggerCameraShake(0.22);
      RealAudioEngine.playAction('fossil_chime', 0);

      // Unlock canonical Museum Specimen badge & shelf exhibit in [G] Compendium!
      const museumSpec = resolveMuseumSpecimenId(
        activeRegion,
        bestNode.specimenName ?? bestNode.fossilName ?? 'Fossil Slab'
      );
      onMuseumSpecimenUnlockedRef.current?.(museumSpec);
      showActionToast(
        `Museum Specimen Extracted: ${museumSpec.name} (+${bestNode.rewardXP + 60} XP · View in [G])`,
        'build',
        3.6
      );

      if (isPaleoDem) {
        onSamplePaleoOutcropRef.current?.(bestNode);
      } else if (isKemKem) {
        onSampleKemKemFossilRef.current?.(bestNode);
      } else if (isIceAge) {
        onSampleIceAgeFossilRef.current?.(bestNode);
      } else if (isCutler) {
        onSamplePermianFossilRef.current?.(bestNode);
      } else {
        onSampleAlbertaFossilRef.current?.(bestNode);
      }
      // Credit outcrop sampling quest (match closest/named EraOutcropSpec)
      const matchedOutcrop =
        eraSpec.outcrops.find((o) => o.name === bestNode.specimenName || o.name === bestNode.fossilName) ??
        eraSpec.outcrops.find((o) => Math.hypot(o.x - bestNode.x, o.z - bestNode.z) < 85) ??
        eraSpec.outcrops[0];
      if (matchedOutcrop) {
        applyQuestRewards(QuestSystem.recordOutcropSample(activeRegion, matchedOutcrop.id));
        // Award physical 3D Fossil Trophy specimens for Pedestal display
        const oid = matchedOutcrop.id.toLowerCase();
        const sname = (bestNode.specimenName ?? bestNode.fossilName ?? '').toLowerCase();
        if (oid.includes('opal') || sname.includes('opal')) {
          survivalSystem.awardTrophy('opal', 1);
          showActionToast('+1 Coober Pedy / Black Opal Trophy (Mount on Trophy Pedestal!)', 'build', 3.0);
        } else if (oid.includes('glendonite') || sname.includes('glendonite')) {
          survivalSystem.awardTrophy('glendonite', 1);
          showActionToast('+1 Glendonite Crystal Cluster Trophy (Mount on Trophy Pedestal!)', 'build', 3.0);
        } else if (oid.includes('chim') || oid.includes('wahgi') || oid.includes('mullens') || sname.includes('ammonite')) {
          survivalSystem.awardTrophy('chimbuites', 1);
          showActionToast('+1 Chimbuites Ammonite Trophy (Mount on Trophy Pedestal!)', 'build', 3.0);
        } else if (oid.includes('basalt') || oid.includes('whitsunday') || oid.includes('quartz') || oid.includes('pollen')) {
          survivalSystem.awardTrophy('quartz', 1);
        }
      }
    };

    const tryExcavateNearbyOutcrop = (): boolean => {
      let bestNodeId: string | null = null;
      let bestNode: FossilNode | null = null;
      let bestDist = activeRegion === 'zealandia' || activeRegion === 'solomon_islands' ? 5.6 : 4.8;
      for (const [nodeId, node] of chunkManager.activeFossilNodes.entries()) {
        if (node.excavated) continue;
        const d = Math.hypot(node.x - playerPosRef.current.x, node.z - playerPosRef.current.z);
        if (d < bestDist) {
          bestDist = d;
          bestNodeId = nodeId;
          bestNode = node;
        }
      }
      if (!bestNode || !bestNodeId) return false;

      const curStage = bestNode.excavationStage ?? 0;
      const specLabel = bestNode.specimenName ?? bestNode.fossilName ?? 'Fossil Outcrop';
      if (curStage < 2) {
        bestNode.excavationStage = curStage + 1;
        craftingSystem.inventory.flint_stone += 1;
        xpRef.current += 15;
        FloraLifecycleSystem.spawnLeafBurst(bestNode.x, bestNode.y + 0.45, bestNode.z, 12, 0xa89b86, 3.0);
        fxManager.emitCombatDust({ x: bestNode.x, y: bestNode.y + 0.35, z: bestNode.z }, 0, 1, 10, 1.0);
        fxManager.triggerCameraShake(0.16);
        RealAudioEngine.playAction('stone_chip', 0);
        showActionToast(
          curStage === 0
            ? `Overburden Cracked (1/3) · Chip ${specLabel} again with [1] Hammer (+1 Stone)`
            : `Fossil Matrix Clearing (2/3) · One more strike with [1] Hammer!`,
          'stone',
          2.6
        );
        return true;
      }

      if (curStage === 2) {
        bestNode.excavationStage = 3;
        xpRef.current += 35;
        FloraLifecycleSystem.spawnLeafBurst(bestNode.x, bestNode.y + 0.48, bestNode.z, 16, 0xe4d5b7, 3.4);
        fxManager.emitCombatDust({ x: bestNode.x, y: bestNode.y + 0.35, z: bestNode.z }, 0, 1, 14, 1.3);
        fxManager.triggerCameraShake(0.2);
        RealAudioEngine.playAction('stone_chip', 0);
        RealAudioEngine.playAction('fossil_chime', 0);
        showActionToast(
          `Exposed ${specLabel} (3/3)! Scan with [5] Bio-Scanner (or strike again) to extract Museum Specimen!`,
          'build',
          3.8
        );
        return true;
      }

      // Already exposed (stage 3) -> finalize immediately if struck again
      finalizeExcavatedOutcrop(bestNodeId, bestNode);
      return true;
    };

    const tryHuntAquaticPreyAlongAim = (maxRange: number, methodLabel: string): boolean => {
      camera.getWorldDirection(_camDirScratch);
      const preyList = aquaticPrey.getActivePrey();
      let bestId: string | null = null;
      let bestDist = maxRange;
      let bestPos: { x: number; y: number; z: number } | null = null;
      for (let i = 0; i < preyList.length; i++) {
        const p = preyList[i];
        const vx = p.position.x - camera.position.x;
        const vy = p.position.y - camera.position.y;
        const vz = p.position.z - camera.position.z;
        const dist = Math.hypot(vx, vy, vz);
        if (dist > bestDist || dist < 0.4) continue;
        const fwd = vx * _camDirScratch.x + vy * _camDirScratch.y + vz * _camDirScratch.z;
        if (fwd <= 0.2) continue;
        const perp = Math.hypot(
          vx - _camDirScratch.x * fwd,
          vy - _camDirScratch.y * fwd,
          vz - _camDirScratch.z * fwd
        );
        if (perp <= Math.max(1.35, dist * 0.14)) {
          bestDist = dist;
          bestId = p.id;
          bestPos = { x: p.position.x, y: p.position.y, z: p.position.z };
        }
      }
      if (bestId && bestPos) {
        if (!aquaticPrey.consumePrey(bestId, playerYawRef.current, waterEvents, playerPosRef.current)) return false;
        survivalSystem.harvestFood('rawFish', 1);
        xpRef.current += 35;
        waterEvents.emitSplash(bestPos.x, bestPos.z, 1.15, 'player', playerPosRef.current);
        RealAudioEngine.playAction('water_splash', 0);
        showActionToast(`${methodLabel} Eromanga Fish! +1 Raw Fish (+35 XP · Cook at Campfire)`, 'build', 2.8);
        return true;
      }
      const reefFishHit = cretaceousReefs.tryHarvestSchoolingFishAlongRay(camera.position, _camDirScratch, maxRange);
      if (!reefFishHit) return false;
      survivalSystem.harvestFood('rawFish', 1);
      xpRef.current += 35;
      waterEvents.emitSplash(reefFishHit.x, reefFishHit.z, 1.1, 'player', playerPosRef.current);
      RealAudioEngine.playAction('water_splash', 0);
      showActionToast(`${methodLabel} ${reefFishHit.speciesLabel}! +1 Raw Fish (+35 XP · Cook at Campfire)`, 'build', 2.8);
      return true;
    };

    const getHorizontalAim = () => {
      camera.getWorldDirection(_camDirScratch);
      let ax = _camDirScratch.x;
      let az = _camDirScratch.z;
      const len = Math.hypot(ax, az);
      if (len < 0.08) {
        ax = -Math.sin(playerYawRef.current);
        az = -Math.cos(playerYawRef.current);
      } else {
        ax /= len;
        az /= len;
      }
      return { ax, az };
    };

    const findChippableStoneInFront = () => {
      const { ax, az } = getHorizontalAim();
      const nowSec = performance.now() * 0.001;
      const nearby = CollisionSystem.queryNearbyStatic(playerPosRef.current.x, playerPosRef.current.z, 3.8);
      let best: { id: string; x: number; z: number; radius: number; kind: 'boulder' | 'hoodoo'; dist: number } | null = null;
      for (let i = 0; i < nearby.length; i++) {
        const c = nearby[i];
        if (c.id?.startsWith('carcass_')) continue;
        if (c.kind !== 'boulder' && c.kind !== 'hoodoo') continue;
        const dx = c.x - playerPosRef.current.x;
        const dz = c.z - playerPosRef.current.z;
        const dist = Math.hypot(dx, dz);
        const reach = 3.2 + c.radius;
        if (dist > reach || dist < 0.15) continue;
        const dot = (dx * ax + dz * az) / dist;
        if (dot < 0.25 && dist > c.radius + 1.4) continue;
        const cid = c.id ?? `${c.kind}_${Math.round(c.x * 2)}_${Math.round(c.z * 2)}`;
        const readyAt = boulderChipCooldowns.get(cid) ?? 0;
        if (nowSec < readyAt) continue;
        if (!best || dist < best.dist) {
          best = { id: cid, x: c.x, z: c.z, radius: c.radius, kind: c.kind, dist };
        }
      }
      return best;
    };

    const tryChipNearbyStone = (): boolean => {
      const { ax, az } = getHorizontalAim();
      if (activeRegion === 'suncarved_canyons') {
        const dHit = suncarvedCanyons.findMineableDepositInFront(playerPosRef.current, ax, az, 4.8);
        if (dHit) {
          const heldTier = weaponSystem.inventory.pickaxeTier ?? 1;
          if (!baseBuilder.freeBuild && heldTier < dHit.requiredTier) {
            showActionToast(
              `${dHit.label} requires Tier ${dHit.requiredTier} Pickaxe ([C] Crafting: Obsidian-Iron T2 / Titanium-Core T3)!`,
              'warn',
              3.0
            );
            return true;
          }
          const harvested = suncarvedCanyons.harvestDeposit(dHit.id);
          if (harvested) {
            let msg = `Mined ${dHit.label}`;
            let xpGain = 18;
            if (harvested === 'sandstone_slate') {
              craftingSystem.inventory.sandstone_slate += 2;
              const coal = Math.random() < 0.6 ? 1 : 0;
              craftingSystem.inventory.coal_ore += coal;
              msg = `+2 Sandstone Slate${coal ? ', +1 Coal Ore' : ''} · ${dHit.label}`;
            } else if (harvested === 'titanium_bauxite_ore') {
              craftingSystem.inventory.titanium_bauxite_ore += 2;
              craftingSystem.inventory.scrap_metal += 1;
              xpGain = 22;
              msg = `+2 Titanium-Bauxite Ore, +1 Alloy Scrap · ${dHit.label}`;
            } else if (harvested === 'amber_quartz_crystal') {
              craftingSystem.inventory.amber_quartz_crystal += 2;
              xpGain = 26;
              msg = `+2 Amber Quartz Crystal · ${dHit.label}`;
            } else if (harvested === 'magma_sun_crystal') {
              craftingSystem.inventory.magma_sun_crystal += 2;
              xpGain = 32;
              msg = `+2 Magma Sun-Crystal · ${dHit.label}`;
            } else if (harvested === 'deep_tunnel_prism') {
              craftingSystem.inventory.deep_tunnel_prism += 2;
              xpGain = 32;
              msg = `+2 Deep Tunnel Prism · ${dHit.label}`;
            } else if (harvested === 'sulfur_ore') {
              craftingSystem.inventory.sulfur_ore += 2;
              xpGain = 20;
              msg = `+2 Sulfur Ore · ${dHit.label}`;
            } else if (harvested === 'obsidian_shard') {
              craftingSystem.inventory.obsidian_shard += 2;
              xpGain = 24;
              msg = `+2 Obsidian Shard · ${dHit.label}`;
            } else if (harvested === 'saltpeter_ore') {
              craftingSystem.inventory.saltpeter_ore += 2;
              xpGain = 20;
              msg = `+2 Saltpeter Ore · ${dHit.label}`;
            } else {
              craftingSystem.inventory.fossil_bone += 1;
              survivalSystem.awardTrophy('opal', 1);
              survivalSystem.harvestFood('rawClams', 1);
              xpGain = 28;
              msg = `+1 Fossil Bone, +1 Opal Trophy, +1 Clams · ${dHit.label}`;
            }
            xpRef.current += xpGain;
            const dx = dHit.position.x - playerPosRef.current.x;
            const dz = dHit.position.z - playerPosRef.current.z;
            const d = Math.hypot(dx, dz) || 1;
            FloraLifecycleSystem.spawnLeafBurst(dHit.position.x, dHit.position.y, dHit.position.z, 12, 0xe9a84c, 3.2);
            fxManager.emitCombatDust(dHit.position, -dx / d, -dz / d, 8, 1.0);
            fxManager.triggerCameraShake(0.2);
            RealAudioEngine.playAction('stone_chip', 0);
            showActionToast(msg, 'stone', 2.8);
            onBuildStateChangedRef.current?.();
            return true;
          }
        }
      }

      const volcHit = obsidianCaldera.findMineableOutcropInFront(playerPosRef.current, ax, az);
      if (volcHit) {
        obsidianCaldera.markOutcropMined(volcHit.id);
        craftingSystem.inventory.flint_stone += 2;
        craftingSystem.inventory.scrap_metal += 1;
        xpRef.current += 14;
        const dx = volcHit.position.x - playerPosRef.current.x;
        const dz = volcHit.position.z - playerPosRef.current.z;
        const d = Math.hypot(dx, dz) || 1;
        const sparkCol = volcHit.kind === 'obsidian' ? 0x3b354d : 0x45413e;
        FloraLifecycleSystem.spawnLeafBurst(volcHit.position.x, volcHit.position.y, volcHit.position.z, 12, sparkCol, 3.2);
        fxManager.emitCombatDust(volcHit.position, -dx / d, -dz / d, 8, 1.0);
        fxManager.triggerCameraShake(0.2);
        RealAudioEngine.playAction('stone_chip', 0);
        showActionToast(`+2 Stone & +1 Ore · ${volcHit.label} Mined`, 'stone', 2.4);
        return true;
      }

      const rock = findChippableStoneInFront();
      if (!rock) return false;
      const nowSec = performance.now() * 0.001;
      boulderChipCooldowns.set(rock.id, nowSec + 5.0);

      const isGunflintIronVein = rock.id.startsWith('gunflint_iron_');
      craftingSystem.inventory.flint_stone += 2;
      if (isGunflintIronVein) {
        craftingSystem.inventory.scrap_metal += 1;
        xpRef.current += 16;
      } else {
        xpRef.current += 10;
      }
      const dx = rock.x - playerPosRef.current.x;
      const dz = rock.z - playerPosRef.current.z;
      const d = Math.hypot(dx, dz) || 1;
      const chipX = rock.x - (dx / d) * Math.min(rock.radius, 0.9);
      const chipZ = rock.z - (dz / d) * Math.min(rock.radius, 0.9);
      const chipY = RealTerrainDEM.getTerrainHeight(chipX, chipZ) + 0.95;

      FloraLifecycleSystem.spawnLeafBurst(chipX, chipY, chipZ, 12, isGunflintIronVein ? 0xa33b2d : 0x91897d, 3.1);
      fxManager.emitCombatDust({ x: chipX, y: chipY, z: chipZ }, -dx / d, -dz / d, 8, 1.0);
      fxManager.triggerCameraShake(0.18);
      RealAudioEngine.playAction('stone_chip', 0);
      showActionToast(
        isGunflintIronVein
          ? '+1 Banded Iron Ore & +2 Flint · Gunflint Iron Vein Mined'
          : `+2 Cut Stone · ${rock.kind === 'hoodoo' ? 'Sandstone Outcrop' : 'Field Boulder'} Chipped`,
        'stone',
        2.4
      );
      return true;
    };

    const tryChopNearbyTree = (): boolean => {
      const { ax, az } = getHorizontalAim();
      const treeNode = FloraLifecycleSystem.findChoppableTreeInFront(playerPosRef.current, ax, az, 4.6);
      if (!treeNode) {
        if (activeRegion === 'suncarved_canyons') {
          const dfHit = suncarvedCanyons.findChoppableDesertFlora(playerPosRef.current, ax, az, 4.6);
          if (dfHit) {
            const harvestedKind = suncarvedCanyons.harvestDesertFlora(dfHit.id);
            if (harvestedKind) {
              craftingSystem.inventory.timber += 3;
              craftingSystem.inventory.stick = (craftingSystem.inventory.stick ?? 0) + 2;
              craftingSystem.inventory.plant_fiber += 1;
              const gaveFruit =
                harvestedKind === 'date_palm' ||
                harvestedKind === 'saguaro_cactus' ||
                harvestedKind === 'organ_pipe_cactus';
              if (gaveFruit) {
                survivalSystem.harvestFood('wildFigsDates', 1);
              }
              xpRef.current += 24;
              RealAudioEngine.playAction('axe_chop', 0);
              fxManager.triggerCameraShake(0.24);
              FloraLifecycleSystem.spawnLeafBurst(dfHit.position.x, dfHit.position.y, dfHit.position.z, 12, 0x7ba650, 3.0);
              showActionToast(
                `+3 Timber, +2 Sticks, +1 Fiber${gaveFruit ? ', +1 Wild Dates/Fruit' : ''} · ${dfHit.label}`,
                'timber',
                2.8
              );
              onBuildStateChangedRef.current?.();
              return true;
            }
          }
        }
        return false;
      }

      const hitRes = FloraLifecycleSystem.hitTreeWithAxe(treeNode, ax, az);
      RealAudioEngine.playAction('axe_chop', 0);
      fxManager.triggerCameraShake(hitRes.felled ? 0.36 : 0.16);

      if (hitRes.felled) {
        TreeToppleSystem.triggerTreeTopple(
          hitRes.node,
          ax,
          az,
          playerPosRef.current,
          undefined,
          { alreadyHarvested: true }
        );
        craftingSystem.inventory.timber += 4;
        const fk = hitRes.node.kind;
        const isResinousConifer = fk === 'austrosequoia' || fk === 'pinus_mundayi';
        const isRedwoodDrop =
          fk === 'sequoites_dakotensis' ||
          fk === 'sequoioxylon_dimyense' ||
          fk === 'metasequoia_foxii' ||
          fk === 'glyptostrobus_nordenskioldii';
        const isLarchDrop =
          fk === 'larix_altoborealis' ||
          fk === 'piceoxylon_burejense' ||
          fk === 'elatides_curvifolia' ||
          fk === 'parataxodium_jacutensis';
        const isCedarBarkDrop =
          fk === 'mesocyparis_borealis' ||
          fk === 'athrotaxites_berryi' ||
          fk === 'yanliaoa_sinensis' ||
          fk === 'elatocladus_albertaensis';
        const isGinkgoOilDrop =
          fk === 'ginkgo_adiantoides' ||
          fk === 'ginkgo_dissecta' ||
          fk === 'ginkgo_apodes' ||
          fk === 'ginkgo_neimengensis' ||
          fk === 'sphenobaiera_longifolia' ||
          fk === 'pseudotorellia_longifolia';
        const isThatchDrop = fk === 'czekanowskia_rigida' || fk === 'liaoningocladus_boii';

        const stickGain = isResinousConifer ? 3 : 2;
        craftingSystem.inventory.stick = (craftingSystem.inventory.stick ?? 0) + stickGain;

        if (isRedwoodDrop) {
          craftingSystem.inventory.redwood_heartwood = (craftingSystem.inventory.redwood_heartwood ?? 0) + 2;
          const resinBonus = fk === 'sequoites_dakotensis' || fk === 'metasequoia_foxii' ? 1 : 0;
          if (resinBonus > 0) craftingSystem.inventory.amber_resin += resinBonus;
          xpRef.current += 30;
          showActionToast(
            `+4 Timber, +2 Redwood Heartwood, +${stickGain} Sticks${resinBonus ? ', +1 Amber Resin' : ''} · ${hitRes.treeLabel}`,
            'timber',
            3.2
          );
        } else if (isLarchDrop) {
          craftingSystem.inventory.larch_polar_timber = (craftingSystem.inventory.larch_polar_timber ?? 0) + 2;
          xpRef.current += 30;
          showActionToast(
            `+4 Timber, +2 Polar Larch Timber, +${stickGain} Sticks · ${hitRes.treeLabel}`,
            'timber',
            3.2
          );
        } else if (isCedarBarkDrop) {
          craftingSystem.inventory.cedar_shingle_bark = (craftingSystem.inventory.cedar_shingle_bark ?? 0) + 2;
          const resinBonus = fk === 'athrotaxites_berryi' ? 1 : 0;
          if (resinBonus > 0) craftingSystem.inventory.amber_resin += resinBonus;
          xpRef.current += 30;
          showActionToast(
            `+4 Timber, +2 Cedar Shingle Bark, +${stickGain} Sticks${resinBonus ? ', +1 Amber Resin' : ''} · ${hitRes.treeLabel}`,
            'timber',
            3.2
          );
        } else if (isGinkgoOilDrop) {
          craftingSystem.inventory.ginkgo_seeds = (craftingSystem.inventory.ginkgo_seeds ?? 0) + 2;
          craftingSystem.inventory.ginkgo_nut_oil = (craftingSystem.inventory.ginkgo_nut_oil ?? 0) + 1;
          xpRef.current += 30;
          showActionToast(
            `+4 Timber, +2 Ginkgo Seeds, +1 Ginkgo Nut Oil, +${stickGain} Sticks · ${hitRes.treeLabel}`,
            'timber',
            3.2
          );
        } else if (isThatchDrop) {
          craftingSystem.inventory.czekanowskia_thatch = (craftingSystem.inventory.czekanowskia_thatch ?? 0) + 2;
          xpRef.current += 28;
          showActionToast(
            `+4 Timber, +2 Czekanowskia Thatch, +${stickGain} Sticks · ${hitRes.treeLabel}`,
            'timber',
            3.2
          );
        } else if (isResinousConifer) {
          craftingSystem.inventory.amber_resin += 2;
          xpRef.current += 28;
          showActionToast(
            `+4 Timber, +${stickGain} Sticks & +2 Amber Resin · ${hitRes.treeLabel} Felled`,
            'timber',
            3.0
          );
        } else {
          xpRef.current += 25;
          showActionToast(`+4 Timber & +${stickGain} Sticks · ${hitRes.treeLabel} Felled`, 'timber', 3.0);
        }
      } else {
        showActionToast(`Chopping ${hitRes.treeLabel} (${hitRes.hits}/${hitRes.maxHits})`, 'timber', 1.4);
      }
      return true;
    };

    const performSafePickupAimedStructure = (): boolean => {
      if (vehicleControllerRef.current?.currentVehicleId || isKnockedOutRef.current) return false;
      const res = baseBuilder.tryRemoveAimedPiece(
        camera,
        playerPosRef.current,
        craftingSystem.inventory,
        kitHook,
        transferStorageOnDemolish,
        true,
        (cropType, growthStage) => {
          if (growthStage >= 3) {
            if (cropType === 'lovellea') {
              survivalSystem.harvestFood('lovelleaBerries', 3);
              craftingSystem.inventory.plant_fiber += 2;
              craftingSystem.inventory.lovellea_seeds = (craftingSystem.inventory.lovellea_seeds ?? 0) + 1;
              return 'harvested Lovellea Berries & seed';
            }
            if (cropType === 'fern') {
              craftingSystem.inventory.plant_fiber += 4;
              craftingSystem.inventory.fern_spores = (craftingSystem.inventory.fern_spores ?? 0) + 2;
              return 'harvested Ferns & spores';
            }
            if (cropType === 'ginkgo') {
              survivalSystem.harvestFood('ginkgoNuts', 3);
              craftingSystem.inventory.stick = (craftingSystem.inventory.stick ?? 0) + 2;
              craftingSystem.inventory.ginkgo_seeds = (craftingSystem.inventory.ginkgo_seeds ?? 0) + 1;
              return 'harvested Ginkgo Nuts, Sticks & seed';
            }
            if (cropType === 'cycad') {
              survivalSystem.harvestFood('cycadHeart', 2);
              craftingSystem.inventory.plant_fiber += 3;
              craftingSystem.inventory.cycad_bulb = (craftingSystem.inventory.cycad_bulb ?? 0) + 1;
              return 'harvested Cycad Hearts, Fiber & bulb';
            }
            if (cropType === 'lotus') {
              survivalSystem.harvestFood('lotusRoot', 3);
              survivalSystem.harvestFood('fernShoots', 2);
              craftingSystem.inventory.lotus_tuber = (craftingSystem.inventory.lotus_tuber ?? 0) + 1;
              return 'harvested Lotus Roots, Herbs & tuber';
            }
            if (cropType === 'podocarp') {
              survivalSystem.harvestFood('podocarpArils', 3);
              survivalSystem.harvestFood('fernShoots', 2);
              craftingSystem.inventory.podocarp_cutting = (craftingSystem.inventory.podocarp_cutting ?? 0) + 1;
              return 'harvested Podocarp Berries, Herbs & cutting';
            }
            craftingSystem.inventory.plant_fiber += 5;
            craftingSystem.inventory.horsetail_shoots = (craftingSystem.inventory.horsetail_shoots ?? 0) + 2;
            return 'harvested Horsetails & shoots';
          }
          if (cropType === 'lovellea') {
            craftingSystem.inventory.lovellea_seeds = (craftingSystem.inventory.lovellea_seeds ?? 0) + 1;
            return 'returned 1 Lovellea Seed';
          }
          if (cropType === 'fern') {
            craftingSystem.inventory.fern_spores = (craftingSystem.inventory.fern_spores ?? 0) + 1;
            return 'returned 1 Fern Spore';
          }
          if (cropType === 'ginkgo') {
            craftingSystem.inventory.ginkgo_seeds = (craftingSystem.inventory.ginkgo_seeds ?? 0) + 1;
            return 'returned 1 Ginkgo Seed';
          }
          if (cropType === 'cycad') {
            craftingSystem.inventory.cycad_bulb = (craftingSystem.inventory.cycad_bulb ?? 0) + 1;
            return 'returned 1 Cycad Bulb';
          }
          if (cropType === 'lotus') {
            craftingSystem.inventory.lotus_tuber = (craftingSystem.inventory.lotus_tuber ?? 0) + 1;
            return 'returned 1 Lotus Tuber';
          }
          if (cropType === 'podocarp') {
            craftingSystem.inventory.podocarp_cutting = (craftingSystem.inventory.podocarp_cutting ?? 0) + 1;
            return 'returned 1 Podocarp Cutting';
          }
          craftingSystem.inventory.horsetail_shoots = (craftingSystem.inventory.horsetail_shoots ?? 0) + 1;
          return 'returned 1 Horsetail Shoot';
        },
        auth.currentUser?.uid || 'local',
        mpManager.isHost()
      );
      if (res.removed) {
        if (res.pieceId) {
          mpManager.broadcastBuildOp({ fromUid: auth.currentUser?.uid || 'local', op: 'pickup', pieceId: res.pieceId });
        }
        if (res.pieceId && seatedStateRef.current?.pieceId === res.pieceId) {
          seatedStateRef.current = null;
        }
        if (res.pieceId && openFieldStoragePieceIdRef.current === res.pieceId) {
          openFieldStoragePieceIdRef.current = null;
          onCloseFieldStorageRef.current?.();
        }
        if (res.message) showActionToast(res.message, 'build', 2.8);
        onOutpostsChanged?.(baseBuilder.getRegisteredOutposts());
        onBuildStateChangedRef.current?.();
        return true;
      }
      if (res.message && !res.message.startsWith('Aim at a placed piece')) {
        showActionToast(res.message, 'warn', 2.8);
        return false;
      }

      // Also support safe 100%-refund pickup of CraftingSystem Campfires & Field Tents!
      const aimedCraftProp = craftingSystem.findAimedPlacedProp(camera, playerPosRef.current, 6.5);
      if (aimedCraftProp) {
        const propRes = craftingSystem.pickupPlacedProp(aimedCraftProp.id);
        if (propRes.removed) {
          RealAudioEngine.playAction('build_remove', 0);
          showActionToast(propRes.message, 'build', 2.8);
          onBuildStateChangedRef.current?.();
          return true;
        }
      }
      if (baseBuilder.isBuildMode && res.message) {
        showActionToast(res.message, 'warn', 2.0);
      }
      return false;
    };

    const tryHarvestNearbyCarcass = (toolMode: 'hand' | 'hammer' | 'axe' | 'spear'): boolean => {
      camera.getWorldDirection(_camDirScratch);
      const target = spawner.carcassSystem.findHarvestableTarget(
        playerPosRef.current,
        camera.position,
        _camDirScratch,
        4.4
      );
      if (!target) return false;
      const res = spawner.carcassSystem.harvestCarcass(
        target.carcass.id,
        toolMode,
        playerPosRef.current,
        playerYawRef.current + Math.PI
      );
      if (!res || !res.harvested) return false;

      if (res.drops.rawMeat > 0) survivalSystem.harvestFood('rawMeat', res.drops.rawMeat);
      if (res.drops.primeMeat > 0) survivalSystem.harvestFood('primeMeat', res.drops.primeMeat);
      if (res.drops.marineFillet > 0) survivalSystem.harvestFood('marineFillet', res.drops.marineFillet);
      if (res.drops.hide > 0) {
        craftingSystem.inventory.hide = (craftingSystem.inventory.hide ?? 0) + res.drops.hide;
      }
      if (res.drops.fossilBone > 0) {
        craftingSystem.inventory.fossil_bone = (craftingSystem.inventory.fossil_bone ?? 0) + res.drops.fossilBone;
      }
      if (res.drops.feathers > 0) {
        weaponSystem.addFeathers(res.drops.feathers);
      }
      if (res.drops.sharpClawsFangs > 0) {
        craftingSystem.inventory.sharp_claws_fangs =
          (craftingSystem.inventory.sharp_claws_fangs ?? 0) + res.drops.sharpClawsFangs;
      }
      if (res.drops.armorPlateShards > 0) {
        craftingSystem.inventory.armor_plate_shards =
          (craftingSystem.inventory.armor_plate_shards ?? 0) + res.drops.armorPlateShards;
      }
      if (res.drops.blubberOil > 0) {
        craftingSystem.inventory.blubber_oil =
          (craftingSystem.inventory.blubber_oil ?? 0) + res.drops.blubberOil;
      }
      if (res.drops.thickFurPelt > 0) {
        craftingSystem.inventory.thick_fur_pelt =
          (craftingSystem.inventory.thick_fur_pelt ?? 0) + res.drops.thickFurPelt;
      }
      if (res.drops.ivoryTuskShards > 0) {
        craftingSystem.inventory.ivory_tusk_shards =
          (craftingSystem.inventory.ivory_tusk_shards ?? 0) + res.drops.ivoryTuskShards;
      }
      if (res.drops.chitinShell > 0) {
        craftingSystem.inventory.chitin_shell =
          (craftingSystem.inventory.chitin_shell ?? 0) + res.drops.chitinShell;
      }
      if (res.drops.venomGland > 0) {
        craftingSystem.inventory.venom_gland =
          (craftingSystem.inventory.venom_gland ?? 0) + res.drops.venomGland;
      }

      xpRef.current += res.xpAwarded;
      RealAudioEngine.playAction(toolMode === 'hand' ? 'door_toggle' : 'axe_chop', 0);
      fxManager.triggerCameraShake(toolMode === 'hand' ? 0.08 : 0.16);
      showActionToast(res.summaryLabel, 'build', 2.8);
      onBuildStateChangedRef.current?.();
      return true;
    };

    const performActiveToolAction = () => {
      if (vehicleControllerRef.current?.currentVehicleId || isKnockedOutRef.current) return false;

      // In Easy Build Mode, Left Click places the snapped Blockbench building piece (with Anti-Self-Trap!)
      if (baseBuilder.isBuildMode) {
        const placedDef = BUILD_PIECES[baseBuilder.selectedPieceIndex];
        const res = baseBuilder.tryPlaceCurrentPiece(
          craftingSystem.inventory,
          playerPosRef.current,
          kitHook,
          auth.currentUser?.uid || 'local'
        );
        if (res.placed) {
          if (res.placedPiece) {
            const sPiece = baseBuilder.serializePiecesPlain().find((p) => p.id === res.placedPiece!.id);
            if (sPiece) {
              mpManager.broadcastBuildOp({ fromUid: auth.currentUser?.uid || 'local', op: 'place', piece: sPiece });
            }
          }
          fxManager.triggerCameraShake(0.10);
          showActionToast(res.message, 'build', 2.0);
          onOutpostsChanged?.(baseBuilder.getRegisteredOutposts());
          onBuildStateChangedRef.current?.();
          if (placedDef && (placedDef.id === 'perimeter_fence' || placedDef.id === 'observation_deck' || placedDef.id === 'double_paddock_gate')) {
            applyQuestRewards(
              QuestSystem.recordEnclosureBuilt(
                activeRegion,
                placedDef.id === 'double_paddock_gate' ? 'perimeter_fence' : placedDef.id
              )
            );
          }
          if (placedDef) {
            if (placedDef.id === 'woven_fiber_basket') {
              applyQuestRewards(QuestSystem.recordMilestone('place_basket'));
            } else if (placedDef.id === 'solar_panel_rig') {
              applyQuestRewards(QuestSystem.recordMilestone('place_solar_rig'));
            } else if (isFarmPlotPiece(placedDef.id)) {
              applyQuestRewards(QuestSystem.recordMilestone('place_farm_plot'));
            } else if (placedDef.id === 'fort_gatehouse') {
              applyQuestRewards(QuestSystem.recordMilestone('place_fort_gatehouse'));
            } else if (placedDef.id === 'fort_watchtower') {
              applyQuestRewards(QuestSystem.recordMilestone('place_fort_watchtower'));
            } else if (placedDef.id === 'spike_barricade' || placedDef.id === 'ore_jaw_trap') {
              applyQuestRewards(QuestSystem.recordMilestone('place_defense_trap'));
            }
          }
        } else if (res.message) {
          showActionToast(res.message, 'warn', 2.0);
        }
        return res.placed;
      }

      const tool = activeToolRef.current;

      if (tool === 'grapple_hook') {
        if (!BetaFeatureManager.isEnabled('kineticCliffGrapple')) {
          showActionToast('Enable Kinetic Cliff Grapple in [Esc] -> BETA LAB first!', 'warn', 2.2);
          return false;
        }
        const nowMs = performance.now();
        if (grappleActive) {
          grappleActive = false;
          grappleLineMesh.visible = false;
          return true;
        }
        if (nowMs < grappleCooldownUntilMs) return false;
        camera.getWorldDirection(_camDirScratch);
        const startX = playerPosRef.current.x;
        const startY = playerPosRef.current.y + (isCrouching ? 1.24 : 1.56);
        const startZ = playerPosRef.current.z;
        let hitFound = false;
        for (let step = 2.0; step <= 32.0; step += 0.5) {
          _grappleStepScratch.set(
            startX + _camDirScratch.x * step,
            startY + _camDirScratch.y * step,
            startZ + _camDirScratch.z * step
          );
          const terrH = RealTerrainDEM.getTerrainHeight(_grappleStepScratch.x, _grappleStepScratch.z);
          if (_grappleStepScratch.y <= terrH + 0.18) {
            grappleAnchor.set(_grappleStepScratch.x, terrH + 0.45, _grappleStepScratch.z);
            hitFound = true;
            break;
          }
          for (const piece of baseBuilder.pieces.values()) {
            const dxP = Math.abs(_grappleStepScratch.x - piece.x);
            const dzP = Math.abs(_grappleStepScratch.z - piece.z);
            if (dxP < 2.2 && dzP < 2.2 && _grappleStepScratch.y >= piece.y && _grappleStepScratch.y <= piece.y + 4.2) {
              grappleAnchor.copy(_grappleStepScratch);
              hitFound = true;
              break;
            }
          }
          if (hitFound) break;
        }
        if (!hitFound) {
          showActionToast('No cliff or structure within 32m Grapple range', 'warn', 1.8);
          return false;
        }
        grappleActive = true;
        grappleTimer = 2.4;
        grappleCooldownUntilMs = nowMs + 950;
        isAirborne = true;
        isSwimming = false;
        playerVelY = 2.2;
        fpToolRig.triggerSwing('grapple_hook');
        RealAudioEngine.playAction('bow_draw', 0);
        showActionToast('Kinetic Grapple Latched! Zipping to anchor ([Space] Release)', 'build', 1.8);
        return true;
      }

      if (tool === 'fishing_rod') {
        return handleFishingRodAction();
      }

      if (tool === 'crystal_magnum_rifle') {
        fpToolRig.triggerSwing('crystal_magnum_rifle');
        camera.getWorldDirection(_camDirScratch);
        _toolOriginScratch.copy(playerPosRef.current);
        _toolOriginScratch.y += isCrouching ? 1.24 : 1.56;
        const mRes = weaponSystem.fireMagnumRound(_toolOriginScratch, _camDirScratch, isCrouching, baseBuilder.freeBuild);
        if (mRes.fired) {
          mpManager.broadcastFire('crystal_magnum_rifle', _toolOriginScratch, _camDirScratch, 1.0);
          fxManager.triggerCameraShake(0.16);
          reloadWindowUntilMs = performance.now() + 1400;
          waterEvents.emitSplash(
            _toolOriginScratch.x + _camDirScratch.x * 12,
            _toolOriginScratch.z + _camDirScratch.z * 12,
            0.9,
            'player',
            playerPosRef.current
          );
          onBuildStateChangedRef.current?.();
        } else if (mRes.reason) {
          showActionToast(mRes.reason, 'warn', 2.4);
        }
        return mRes.fired;
      }

      if (tool === 'tranq_rifle') {
        fpToolRig.triggerSwing('tranq_rifle');
        camera.getWorldDirection(_camDirScratch);
        _toolOriginScratch.copy(playerPosRef.current);
        _toolOriginScratch.y += isCrouching ? 1.24 : 1.56;
        const res = weaponSystem.fireTranqDart(_toolOriginScratch, _camDirScratch, isCrouching, baseBuilder.freeBuild);
        if (res.fired) {
          mpManager.broadcastFire('tranq_rifle', _toolOriginScratch, _camDirScratch, 1.0);
          reloadWindowUntilMs = performance.now() + 1300;
          fxManager.triggerCameraShake(0.07);
        } else if (res.reason) {
          showActionToast(res.reason, 'warn', 2.4);
        }
        return res.fired;
      }

      if (
        tool === 'wood_spear' ||
        tool === 'stone_spear' ||
        tool === 'ore_hunting_pike' ||
        tool === 'crystal_desert_halberd'
      ) {
        const tier =
          tool === 'crystal_desert_halberd'
            ? 'crystal_halberd'
            : tool === 'ore_hunting_pike'
              ? 'ore_pike'
              : tool === 'stone_spear'
                ? 'stone'
                : 'wood';
        mineTriggerQueued = true;
        fpToolRig.triggerSwing(tool);
        if (tryHuntAquaticPreyAlongAim(8.5, 'Speared')) {
          return true;
        }
        if (tryHarvestNearbyCarcass('spear')) {
          lastGatherOrMineAtMs = performance.now();
          return true;
        }
        // Conservation guard: avoid harming already-scanned friendly/docile terrestrial study subjects
        const nearbyDocileScanned = spawner.getActiveCreatures().find((c) => {
          if (c.state.isDead || c.state.species.habitat === 'aquatic') return false;
          if (
            c.state.species.diet === 'carnivore' &&
            (c.state.behavior === 'attack' || c.state.behavior === 'ambush_sprint' || c.state.behavior === 'stalk')
          ) {
            return false;
          }
          if (!scannedIdsRef.current.has(c.state.species.id)) return false;
          return Math.hypot(c.state.position.x - playerPosRef.current.x, c.state.position.z - playerPosRef.current.z) < 4.5;
        });
        if (nearbyDocileScanned) {
          showActionToast(
            `Scanned ${nearbyDocileScanned.state.species.name} is a protected study subject — hunt fish/invertebrates or use [6] Tranq!`,
            'info',
            2.8
          );
          return false;
        }
        const { ax, az } = getHorizontalAim();
        const ev = weaponSystem.performSpearMelee(
          tier,
          playerPosRef.current,
          ax,
          az,
          isCrouching,
          spawner,
          (pos, dx, dz, count, spread) => fxManager.emitCombatDust(pos, dx ?? 0, dz ?? 0, count ?? 8, spread ?? 0.6)
        );
        if (ev) {
          if (ev.xpAwarded > 0) xpRef.current += ev.xpAwarded;
          if (ev.rawMeatAwarded && ev.rawMeatAwarded > 0) {
            survivalSystem.harvestFood('rawMeat', ev.rawMeatAwarded);
          }
          if (ev.hideAwarded && ev.hideAwarded > 0) {
            craftingSystem.inventory.hide = (craftingSystem.inventory.hide ?? 0) + ev.hideAwarded;
          }
          if (ev.shakeIntensity > 0) fxManager.triggerCameraShake(ev.shakeIntensity);
          showActionToast(ev.message, ev.tone, 2.4);
          return true;
        }
        return false;
      }

      if (tool === 'bio_scanner') {
        const localWaterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(
          playerPosRef.current.x,
          playerPosRef.current.z
        );
        const inOrNearWater = playerPosRef.current.y <= localWaterY + 0.55;
        camera.getWorldDirection(_camDirScratch);
        const activeNow = spawner.getActiveCreatures();
        let hasCreatureInSight = scannerLockedCreatureId !== null;
        if (!hasCreatureInSight) {
          for (let i = 0; i < activeNow.length; i++) {
            const c = activeNow[i];
            if (c.state.isDead || c.state.isHiddenInBurrow) continue;
            const vx = c.state.position.x - camera.position.x;
            const vy = c.state.position.y + 0.25 - camera.position.y;
            const vz = c.state.position.z - camera.position.z;
            const dist3d = Math.hypot(vx, vy, vz);
            if (dist3d > 48.0) continue;
            const fwdDot = vx * _camDirScratch.x + vy * _camDirScratch.y + vz * _camDirScratch.z;
            if (fwdDot > 0.3) {
              const perp = Math.hypot(
                vx - _camDirScratch.x * fwdDot,
                vy - _camDirScratch.y * fwdDot,
                vz - _camDirScratch.z * fwdDot
              );
              if (perp <= 5.2 || dist3d <= 12.0) {
                hasCreatureInSight = true;
                break;
              }
            }
          }
        }
        const aimedFloraNow = FloraLifecycleSystem.findTargetedFloraInRay(
          camera.position,
          _camDirScratch,
          18.0
        );
        const aimedReefNow = cretaceousReefs.findTargetedReefOrFishInRay(
          camera.position,
          _camDirScratch,
          24.0
        );
        const aimedConodontNow = obsidianCaldera.findTargetedConodontInRay(
          camera.position,
          _camDirScratch,
          24.0
        );
        const aimedDesertFloraNow =
          activeRegion === 'suncarved_canyons'
            ? suncarvedCanyons.findTargetedDesertFloraInRay(camera.position, _camDirScratch, 24.0)
            : null;
        const aimedTempleRelicNow =
          activeRegion === 'suncarved_canyons'
            ? suncarvedCanyons.findTargetedTempleRelicInRay(camera.position, _camDirScratch, 26.0)
            : null;
        const aimedMicroEcoNow = microEcology.findTargetedInRay(
          camera.position,
          _camDirScratch,
          18.0,
          performance.now() * 0.001
        );
        if (
          inOrNearWater ||
          hasCreatureInSight ||
          aimedFloraNow ||
          aimedReefNow ||
          aimedConodontNow ||
          aimedDesertFloraNow ||
          aimedTempleRelicNow ||
          aimedMicroEcoNow
        ) {
          isScanningRef.current = true;
          return true;
        }
        const { ax, az } = getHorizontalAim();
        const heading = Math.atan2(ax, az);
        const res = craftingSystem.craft('campfire', playerPosRef.current, heading);
        if (res.success) {
          RealAudioEngine.playAction('build_place', 0);
          showActionToast('Placed Expedition Campfire · Warmth & Rest Active', 'build', 2.4);
          return true;
        }
        showActionToast(`${res.message} · Hold [LMB/RMB/E] to Bio-Scan`, 'info', 2.4);
        return false;
      }

      mineTriggerQueued = true;
      fpToolRig.triggerSwing(tool);

      if (tool === 'expedition_axe') {
        if (tryHarvestNearbyCarcass('axe')) {
          lastGatherOrMineAtMs = performance.now();
          return true;
        }
        if (tryChopNearbyTree()) {
          lastGatherOrMineAtMs = performance.now();
          return true;
        }
        const fallenLog = TreeToppleSystem.findNearestHarvestableLog(playerPosRef.current, 4.2);
        if (fallenLog) {
          const gained = TreeToppleSystem.harvestLog(fallenLog.floraId);
          if (gained > 0) {
            lastGatherOrMineAtMs = performance.now();
            craftingSystem.inventory.timber += gained;
            xpRef.current += 25;
            RealAudioEngine.playAction('axe_chop', 0);
            fxManager.triggerCameraShake(0.2);
            showActionToast(`+${gained} Timber · Fallen Log Split`, 'timber', 2.6);
            return true;
          }
        }
      } else {
        // Rock Hammer: harvest nearby carcasses OR sample fossil outcrops OR chip boulders/hoodoos for Cut Stone (+2)
        if (tryHarvestNearbyCarcass('hammer')) {
          lastGatherOrMineAtMs = performance.now();
          return true;
        }
        if (tryExcavateNearbyOutcrop()) {
          lastGatherOrMineAtMs = performance.now();
          return true;
        }
        if (tryChipNearbyStone()) {
          lastGatherOrMineAtMs = performance.now();
          return true;
        }
      }

      const fwdX = -Math.sin(playerYawRef.current);
      const fwdZ = -Math.cos(playerYawRef.current);
      const hitRes = spawner.applyPlayerHammerAttack(
        playerPosRef.current,
        fwdX,
        fwdZ,
        false,
        (pos, dx, dz, count, spread) => fxManager.emitCombatDust(pos, dx, dz, count, spread)
      );
      if (hitRes.hit) {
        weaponSystem.recordCombatHit(hitRes.creatureId);
        xpRef.current += hitRes.xpAwarded;
        if (hitRes.rawMeatAwarded && hitRes.rawMeatAwarded > 0) {
          survivalSystem.harvestFood('rawMeat', hitRes.rawMeatAwarded);
        }
        if (hitRes.hideAwarded && hitRes.hideAwarded > 0) {
          craftingSystem.inventory.hide = (craftingSystem.inventory.hide ?? 0) + hitRes.hideAwarded;
        }
        if (hitRes.isArmoredDeflect && !hitRes.killed) {
          showActionToast(
            `ARMORED! Hammer glanced off ${hitRes.creatureName} — aim for flanks/head or use Ore Pike!`,
            'warn',
            2.4
          );
        } else if (hitRes.isWeakPointCrit && !hitRes.killed) {
          showActionToast(`WEAK-POINT CRIT! Struck ${hitRes.creatureName}`, 'build', 2.2);
        } else if (hitRes.feathersAwarded > 0) {
          weaponSystem.addFeathers(hitRes.feathersAwarded);
          showActionToast(`${hitRes.creatureName} Downed · +${hitRes.feathersAwarded} Feathers`, 'build', 2.4);
        } else if (hitRes.killed && (hitRes.rawMeatAwarded > 0 || hitRes.hideAwarded > 0)) {
          showActionToast(
            `${hitRes.creatureName} Downed · +${hitRes.rawMeatAwarded} Raw Meat, +${hitRes.hideAwarded} Hide`,
            'build',
            2.4
          );
        }
        fxManager.triggerCameraShake(hitRes.killed ? 0.48 : hitRes.isArmoredDeflect ? 0.14 : 0.26);
        if (!hitRes.isArmoredDeflect) {
          RealAudioEngine.playAction(tool === 'expedition_axe' ? 'axe_chop' : 'stone_chip', 0);
        }
        return true;
      }
      return false;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isTitleModeRef.current || isSimPausedRef.current) return;
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        (e.target as HTMLElement | null)?.isContentEditable
      ) {
        return;
      }
      if ((e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'ArrowLeft' || e.code === 'ArrowRight') && !e.repeat) {
        e.preventDefault();
      }
      keys[e.code] = true;

      // Player 2 Split-Screen Discrete Controls (Arrows move, IJKL/Numpad8456 look, Enter/RShift fire, Slash/Period Seat-2 interact, Comma/Num0 cycle weapon, RCtrl jump)
      if (splitScreenEnabledRef.current && !e.repeat) {
        if (e.code === 'Slash' || e.code === 'Period') {
          p2InteractQueued = true;
          return;
        }
        if (e.code === 'Comma' || e.code === 'Numpad0') {
          p2WeaponIdx = (p2WeaponIdx + 1) % p2WeaponCycle.length;
          return;
        }
        if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'ShiftRight') {
          e.preventDefault();
          p2FireQueued = true;
          return;
        }
        if (e.code === 'ControlRight') {
          p2JumpQueued = true;
          return;
        }
      }

      if (e.code === 'KeyB' && !e.repeat) {
        buildControlRef?.current?.toggleBuildMode();
        return;
      }

      if (e.code === 'Tab' && baseBuilder.isBuildMode) {
        e.preventDefault();
        buildControlRef?.current?.toggleFreeBuild();
        return;
      }

      // Hotbar [1-9] on foot OR Build Piece selection [1-9, 0] in Easy Build Mode
      if (
        !e.repeat &&
        (e.code.startsWith('Digit') && e.code.length === 6)
      ) {
        const digit = Number(e.code.slice(5));
        if (baseBuilder.isBuildMode) {
          const pieceIdx = digit === 0 ? 9 : digit - 1;
          if (pieceIdx >= 0 && pieceIdx < BUILD_PIECES.length) {
            baseBuilder.selectPieceByIndex(pieceIdx);
          }
          return;
        } else if (!vehicleControllerRef.current?.currentVehicleId) {
          if (digit === 1) {
            buildControlRef?.current?.selectTool('rock_hammer');
            return;
          } else if (digit === 2) {
            buildControlRef?.current?.selectTool('expedition_axe');
            return;
          } else if (digit === 3) {
            buildControlRef?.current?.selectSpearSlot();
            return;
          } else if (digit === 4) {
            buildControlRef?.current?.selectTool('wood_bow');
            return;
          } else if (digit === 5) {
            buildControlRef?.current?.selectTool('bio_scanner');
            return;
          } else if (digit === 6) {
            buildControlRef?.current?.selectTool('tranq_rifle');
            return;
          } else if (digit === 7) {
            buildControlRef?.current?.selectTool('fishing_rod');
            return;
          } else if (digit === 8) {
            buildControlRef?.current?.selectTool('crystal_magnum_rifle');
            return;
          } else if (digit === 9) {
            buildControlRef?.current?.selectTool('grapple_hook');
            return;
          }
        }
      }

      if ((e.code === 'KeyX' || (e.code === 'Delete' && baseBuilder.isBuildMode)) && !e.repeat) {
        performSafePickupAimedStructure();
        return;
      }

      if (e.code === 'KeyT' && !e.repeat && baseBuilder.isBuildMode) {
        buildControlRef?.current?.cycleBuildTier();
        return;
      }

      if (e.code === 'KeyZ' && !e.repeat && baseBuilder.isBuildMode) {
        buildControlRef?.current?.undoBuild();
        return;
      }

      if (e.code === 'KeyU' && !e.repeat && !isKnockedOutRef.current) {
        buildControlRef?.current?.sipCanteen();
        return;
      }

      if (e.code === 'KeyI' && !e.repeat && !isKnockedOutRef.current && !splitScreenEnabledRef.current) {
        buildControlRef?.current?.openVehicleTrunkIfAvailable();
        return;
      }

      if (e.code === 'KeyE') {
        if (!e.repeat && p1MountedCreatureId && !vehicleControllerRef.current?.currentVehicleId) {
          dismountPlayerFromCreature();
          return;
        }
        if (!e.repeat && !vehicleControllerRef.current?.currentVehicleId && !isKnockedOutRef.current) {
          // 0. Mount nearby Tamed Dinosaur Seat 1 (Driver)
          const tamedMount = spawner.getActiveCreatures().find(
            (c) =>
              c.state.isTamed &&
              !c.state.isDead &&
              c.state.species.habitat !== 'aquatic' &&
              !c.state.driverRider &&
              Math.hypot(c.state.position.x - playerPosRef.current.x, c.state.position.z - playerPosRef.current.z) < 5.5
          );
          if (tamedMount) {
            mountPlayerToCreature(tamedMount.state, tamedMount.rig.rootGroup);
            return;
          }
          // 1. Recover embedded spears / arrows
          const pickupEv = weaponSystem.tryPickupNearest(playerPosRef.current);
          if (pickupEv) {
            showActionToast(pickupEv.message, pickupEv.tone, 2.0);
            return;
          }
          // 2. Collect molted pixel feathers next to grounded Alberta bird nests
          const nestFeather = spawner.herdManager.tryCollectNearbyNestFeather(playerPosRef.current);
          if (nestFeather.collected) {
            weaponSystem.addFeathers(1);
            RealAudioEngine.playAction('door_toggle', 0);
            showActionToast(
              `Gathered Molted ${nestFeather.speciesLabel ?? 'Bird'} Feather (+1 Feather · Craft Fletched Arrows [K])`,
              'build',
              2.6
            );
            return;
          }
          // 3. Capture Tranquilized creature & transmit to Prehistoric Chrono Gate Manifest
          const tranqTarget = spawner.findNearestTranquilized(playerPosRef.current, 5.2);
          if (tranqTarget) {
            const capRes = spawner.captureTranquilizedCreature(tranqTarget.id);
            if (capRes.captured && capRes.speciesId && capRes.speciesName) {
              const speciesObj = SPECIES_CATALOG.find((s) => s.id === capRes.speciesId);
              const xpGain = capRes.isJuvenile ? 160 : 220;
              xpRef.current += xpGain;
              const specimen = PrehistoricGateSystem.addCapturedSpecimen({
                speciesId: capRes.speciesId,
                speciesName: capRes.speciesName,
                scientificName: speciesObj?.scientificName ?? capRes.speciesName,
                originRegionId: activeRegion,
                originRegionName: eraSpec.shortName,
                isJuvenile: !!capRes.isJuvenile,
                xpBonus: xpGain,
              });
              onSpecimenCapturedRef.current?.(specimen);
              applyQuestRewards(QuestSystem.recordTranqCapture(activeRegion, capRes.speciesId));
              showActionToast(
                `Captured ${capRes.speciesName} -> Prehistoric Gate Manifest (+${xpGain} XP)`,
                'build',
                3.4
              );
              return;
            }
          }
          // 3b. Harvest nearby downed prehistoric carcass ([E] hand-harvest)
          if (tryHarvestNearbyCarcass('hand')) {
            lastGatherOrMineAtMs = performance.now();
            return;
          }
          // 4. Interact with Prehistoric Chrono Gate or Base Supply Crate
          const gateInteract = gateSystem.findNearestInteraction(playerPosRef.current);
          if (gateInteract) {
            if (gateInteract.kind === 'gate') {
              if (document.pointerLockElement === renderer.domElement) {
                document.exitPointerLock?.();
              }
              onOpenGateModalRef.current?.();
              return;
            } else if (gateInteract.kind === 'supply_crate') {
              const added = weaponSystem.restockTranqDarts();
              RealAudioEngine.playAction('door_toggle', 0);
              showActionToast(
                `Supply Crate Restock: +${added.addedStd} Std Darts, +${added.addedHeavy} Heavy Darts (Total ${weaponSystem.inventory.tranqDarts}/${weaponSystem.inventory.heavyTranqDarts})`,
                'build',
                2.8
              );
              return;
            }
          }
          // 4b. If currently seated on a Cabin Chair or Camp Bench, [E] stands up cleanly
          if (seatedStateRef.current) {
            const seat = seatedStateRef.current;
            seatedStateRef.current = null;
            playerPosRef.current.x = seat.standX;
            playerPosRef.current.z = seat.standZ;
            const floorY = baseBuilder.getWalkableFloorHeight(seat.standX, seat.standZ, playerPosRef.current.y + 0.6);
            playerPosRef.current.y = floorY ?? RealTerrainDEM.getTerrainHeight(seat.standX, seat.standZ);
            RealAudioEngine.playAction('footstep', 0);
            showActionToast(`Stood up from ${seat.label}`, 'info', 1.6);
            return;
          }
          // 5. Interact with built cabin doors, cots, chairs, solar rigs, lights, compost, rain barrels, farm plots, chests, hearths, etc.
          const interact = baseBuilder.findNearestInteractable(playerPosRef.current);
          if (interact) {
            if (interact.action === 'toggle_door') {
              const opened = baseBuilder.toggleDoor(interact.piece);
              const isShutter = interact.piece.type === 'fort_embrasure_wall';
              showActionToast(
                isShutter
                  ? opened
                    ? 'Embrasure Shutter Opened · Clear Firing Slit!'
                    : 'Embrasure Shutter Sealed'
                  : opened
                    ? 'Gate / Door Opened'
                    : 'Gate / Door Closed · Shelter Sealed',
                'build',
                2.0
              );
              return;
            } else if (interact.action === 'sit_furniture') {
              const pose = baseBuilder.getSitPoseForPiece(interact.piece);
              if (pose) {
                seatedStateRef.current = { pieceId: interact.piece.id, ...pose };
                playerPosRef.current.set(pose.seatX, pose.seatY, pose.seatZ);
                playerAvatar.rotation.y = pose.seatYaw;
                RealAudioEngine.playAction('footstep', 0);
                showActionToast(`Seated on ${pose.label} (+Stamina Recovery · [W/A/S/D/E] Stand)`, 'build', 2.4);
              }
              return;
            } else if (interact.action === 'toggle_solar_panel') {
              const hr = WorldCalendar.getDate().hour;
              const isNightOrDusk = hr >= 18 || hr < 6;
              const msg = baseBuilder.interactWithSolarPanel(interact.piece, isNightOrDusk);
              if (msg) showActionToast(msg, 'build', 2.8);
              onBuildStateChangedRef.current?.();
              return;
            } else if (interact.action === 'toggle_light') {
              const msg = baseBuilder.interactWithLight(interact.piece);
              if (msg) showActionToast(msg, 'build', 2.4);
              onBuildStateChangedRef.current?.();
              return;
            } else if (interact.action === 'compost_bin') {
              const compRes = baseBuilder.interactWithCompostBin(
                interact.piece,
                craftingSystem.inventory as Record<string, number>,
                survivalSystem.getHerbsCount(),
                (n) => survivalSystem.consumeHerbs(n)
              );
              if (compRes.message) {
                showActionToast(compRes.message, compRes.changed ? 'build' : 'info', 2.8);
              }
              if (compRes.changed) onBuildStateChangedRef.current?.();
              return;
            } else if (interact.action === 'rain_barrel') {
              const rainRes = baseBuilder.interactWithRainBarrel(interact.piece);
              if (rainRes.waterUnits > 0) {
                survivalSystem.refillCanteenFromStill(rainRes.waterUnits);
                onBuildStateChangedRef.current?.();
              }
              if (rainRes.message) {
                showActionToast(rainRes.message, rainRes.waterUnits > 0 ? 'build' : 'info', 2.6);
              }
              return;
            } else if (interact.action === 'rest_cot') {
              applyQuestRewards(QuestSystem.recordMilestone('stay_warm_or_bed'));
              onOpenRestModalRef.current?.();
              return;
            } else if (interact.action === 'open_chest') {
              baseBuilder.toggleChest(interact.piece);
              if (document.pointerLockElement === renderer.domElement) {
                document.exitPointerLock?.();
              }
              onOpenChestModal?.();
              return;
            } else if (interact.action === 'open_field_storage') {
              baseBuilder.setStorageContainerOpen(interact.piece.id, true);
              openFieldStoragePieceIdRef.current = interact.piece.id;
              if (document.pointerLockElement === renderer.domElement) {
                document.exitPointerLock?.();
              }
              onOpenFieldStorageRef.current?.(interact.piece.id);
              return;
            } else if (interact.action === 'farm_plot') {
              const curWeather = PaleoWeatherDirector.currentWeather;
              const isRainNow = curWeather.isRaining || curWeather.isStormy;
              const isCoolOrWet = isRainNow || curWeather.temperatureC <= 12;
              const farmRes = baseBuilder.interactWithGardenPlot(
                interact.piece,
                craftingSystem.inventory as Record<string, number>,
                () => survivalSystem.consumeWaterForGardenPlot().ok,
                isRainNow,
                isCoolOrWet
              );
              if (farmRes.harvest) {
                if (farmRes.harvest.berries > 0) {
                  survivalSystem.harvestFood(
                    interact.piece.cropType === 'podocarp' ? 'podocarpArils' : 'lovelleaBerries',
                    farmRes.harvest.berries
                  );
                }
                if (farmRes.harvest.herbs > 0) {
                  survivalSystem.harvestFood('fernShoots', farmRes.harvest.herbs);
                }
                if (farmRes.harvest.ginkgoNuts > 0) {
                  survivalSystem.harvestFood('ginkgoNuts', farmRes.harvest.ginkgoNuts);
                }
                if (farmRes.harvest.cycadHeart > 0) {
                  survivalSystem.harvestFood('cycadHeart', farmRes.harvest.cycadHeart);
                }
                if (farmRes.harvest.lotusRoot > 0) {
                  survivalSystem.harvestFood('lotusRoot', farmRes.harvest.lotusRoot);
                }
                if (farmRes.harvest.plantFiber > 0) {
                  craftingSystem.inventory.plant_fiber += farmRes.harvest.plantFiber;
                }
                if (farmRes.harvest.stick > 0) {
                  craftingSystem.inventory.stick = (craftingSystem.inventory.stick ?? 0) + farmRes.harvest.stick;
                }
                const sk = farmRes.harvest.seedKey;
                craftingSystem.inventory[sk] = (craftingSystem.inventory[sk] ?? 0) + farmRes.harvest.seedCount;
                xpRef.current += 35;
                applyQuestRewards(QuestSystem.recordMilestone('harvest_crop'));
              }
              if (farmRes.message) {
                showActionToast(farmRes.message, farmRes.changed ? 'build' : 'info', 2.8);
              }
              if (farmRes.changed) {
                onBuildStateChangedRef.current?.();
              }
              return;
            } else if (interact.action === 'rearm_trap') {
              const trapRes = baseBuilder.rearmJawTrap(interact.piece);
              if (trapRes.message) {
                showActionToast(trapRes.message, trapRes.rearmed ? 'build' : 'info', 2.4);
              }
              if (trapRes.rearmed) {
                onBuildStateChangedRef.current?.();
              }
              return;
            } else if (interact.action === 'campfire_station') {
              applyQuestRewards(QuestSystem.recordMilestone('use_campfire_station'));
              if (document.pointerLockElement === renderer.domElement) {
                document.exitPointerLock?.();
              }
              onOpenCampfireModal?.();
              return;
            } else if (interact.action === 'rain_catcher') {
              if ((interact.piece.waterSips ?? 0) >= 1) {
                const res = survivalSystem.refillCanteenFromStill(interact.piece.waterSips ?? 0);
                if (res.consumed > 0) baseBuilder.consumeStillWater(interact.piece, res.consumed);
                RealAudioEngine.playAction('door_toggle', 0);
                showActionToast(res.message, 'info', 2.8);
              } else {
                baseBuilder.refillStillByBoiling(interact.piece);
                RealAudioEngine.playAction('fossil_chime', 0);
                showActionToast('Distilled fresh water into Rain-Catcher Still (3 sips ready)', 'build', 2.6);
              }
              return;
            } else if (interact.action === 'trophy_pedestal') {
              if (document.pointerLockElement === renderer.domElement) {
                document.exitPointerLock?.();
              }
              onOpenTrophyPedestalModal?.(interact.piece.id, interact.piece.trophyId ?? null);
              return;
            } else if (interact.action === 'mooring_post') {
              const vCtrl = vehicleControllerRef.current;
              if (vCtrl) {
                const res = vCtrl.toggleMoorNearestSkiff(interact.piece.id, interact.piece.x, interact.piece.z);
                RealAudioEngine.playAction('door_toggle', 0);
                showActionToast(res.message, res.ok ? 'build' : 'info', 2.8);
              }
              return;
            } else if (interact.action === 'feeding_trough') {
              const bait = survivalSystem.consumeHerbivoreBait();
              spawner.notifySanctuaryTroughFed(interact.piece.x, interact.piece.z);
              const calmed = spawner.calmNearbyHerbivores(interact.piece.x, interact.piece.z, 36);
              RealAudioEngine.playAction('door_toggle', 0);
              showActionToast(
                bait.ok
                  ? `Stocked Feeding Trough with ${bait.baitLabel} — ${calmed > 0 ? `${calmed} herbivores calmed & fed!` : 'Sanctuary herbivores fed!'}`
                  : `Sanctuary Feeding Trough stocked — ${calmed > 0 ? `${calmed} nearby herbivores calm & fed!` : 'nearby paddock herbivores calm & fed!'}`,
                'build',
                2.8
              );
              return;
            } else if (interact.action === 'collect_fish_trap') {
              const caughtBag: Record<string, number> = {};
              const trapRes = baseBuilder.collectFishTrap(interact.piece, caughtBag);
              if (trapRes.collected > 0) {
                for (const [k, qty] of Object.entries(caughtBag)) {
                  if (qty <= 0) continue;
                  if (k === 'fossil_bone') {
                    craftingSystem.inventory.fossil_bone += qty;
                  } else {
                    survivalSystem.harvestFood(k as SurvivalFoodId, qty);
                  }
                }
                xpRef.current += trapRes.collected * 15;
                RealAudioEngine.playAction('fossil_chime', 0);
                onBuildStateChangedRef.current?.();
              }
              showActionToast(trapRes.message, trapRes.collected > 0 ? 'build' : 'info', 2.8);
              return;
            } else if (interact.action === 'dna_sequencer') {
              const seqRes = baseBuilder.interactWithDnaSequencer(
                interact.piece,
                craftingSystem.inventory as Record<string, number>,
                (kitId, qty) => craftingSystem.addCraftedKit(kitId, qty)
              );
              if (seqRes.message) {
                showActionToast(seqRes.message, seqRes.changed ? 'build' : 'info', 3.0);
              }
              if (seqRes.changed) {
                xpRef.current += 35;
                onBuildStateChangedRef.current?.();
              }
              return;
            } else if (interact.action === 'conifer_curing_rack') {
              const rackRes = baseBuilder.interactWithConiferCuringRack(
                interact.piece,
                craftingSystem.inventory as Record<string, number>
              );
              if (rackRes.message) {
                showActionToast(rackRes.message, rackRes.changed ? 'build' : 'info', 3.0);
              }
              if (rackRes.changed) {
                xpRef.current += 25;
                onBuildStateChangedRef.current?.();
              }
              return;
            } else if (interact.action === 'garage_pad') {
              const vCtrl = vehicleControllerRef.current;
              if (vCtrl && vCtrl.repairNearbyVehicle(interact.piece.x, interact.piece.z, 100)) {
                showActionToast('Vehicle Garage Pad: Chassis & engine repaired to 100%!', 'build', 2.4);
              }
              if (document.pointerLockElement === renderer.domElement) {
                document.exitPointerLock?.();
              }
              onOpenVehicleTrunkModal?.();
              return;
            }
          }
          // 6. Placed CraftingSystem Campfire -> Open Campfire Cooking & Desalination modal
          const nearCraftFire = craftingSystem
            .getActiveCampfires()
            .some((cf) => Math.hypot(cf.x - playerPosRef.current.x, cf.z - playerPosRef.current.z) < 4.0);
          if (nearCraftFire) {
            applyQuestRewards(QuestSystem.recordMilestone('use_campfire_station'));
            if (document.pointerLockElement === renderer.domElement) {
              document.exitPointerLock?.();
            }
            onOpenCampfireModal?.();
            return;
          }
          // 6a. Active Fishing Rod [E] reel-in OR Suncarved Canyons Lost Oasis Temple & Desert Flora gather!
          if (activeToolRef.current === 'fishing_rod' && fishingActive) {
            handleFishingRodAction();
            return;
          }
          if (activeRegion === 'suncarved_canyons') {
            const { ax, az } = getHorizontalAim();
            const templeHit = suncarvedCanyons.findTempleInteractionInFront(playerPosRef.current, ax, az, 4.6);
            if (templeHit) {
              if (suncarvedCanyons.claimTempleReward(templeHit.kind)) {
                if (templeHit.kind === 'temple_chest') {
                  weaponSystem.inventory.magnumAmmo += 3;
                  weaponSystem.saveInventory();
                  craftingSystem.inventory.metal_rebar_frame += 3;
                  craftingSystem.inventory.amber_quartz_crystal += 2;
                  craftingSystem.inventory.titanium_bauxite_ore += 3;
                  xpRef.current += 150;
                  RealAudioEngine.playAction('fossil_chime', 0);
                  showActionToast(
                    'Lost Oasis Chest: +3 Magnum Rounds, +3 Rebar Frames, +2 Amber Quartz, +3 Titanium Ore (+150 XP)!',
                    'build',
                    3.6
                  );
                } else {
                  xpRef.current += 500;
                  survivalSystem.awardTrophy('opal', 2);
                  craftingSystem.inventory.amber_quartz_crystal += 3;
                  craftingSystem.inventory.magma_sun_crystal += 2;
                  RealAudioEngine.playAction('quest_complete', 0);
                  showActionToast(
                    'Claimed Lost Oasis Ancient Relic! +500 XP, +2 Opal Trophies, +3 Amber Quartz, +2 Magma Sun-Crystals!',
                    'build',
                    4.0
                  );
                }
                onBuildStateChangedRef.current?.();
              } else {
                showActionToast(`${templeHit.label} has already been claimed.`, 'info', 2.2);
              }
              return;
            }
            const dfGather = suncarvedCanyons.findGatherableDesertFlora(playerPosRef.current, 4.2);
            if (dfGather) {
              const fk = suncarvedCanyons.harvestDesertFlora(dfGather.id);
              if (fk) {
                craftingSystem.inventory.plant_fiber += 2;
                craftingSystem.inventory.stick = (craftingSystem.inventory.stick ?? 0) + 1;
                const isDateOrCactusFruit =
                  fk === 'date_palm' || fk === 'saguaro_cactus' || fk === 'organ_pipe_cactus' || fk === 'prickly_pear';
                if (isDateOrCactusFruit) {
                  survivalSystem.harvestFood('wildFigsDates', 1);
                } else {
                  survivalSystem.harvestFood('fernShoots', 1);
                }
                const hydratingPlant =
                  fk === 'prickly_pear' || fk === 'yucca' || fk === 'saguaro_cactus' || fk === 'organ_pipe_cactus';
                if (hydratingPlant) {
                  survivalSystem.hydrateFromForage(10);
                }
                xpRef.current += 22;
                RealAudioEngine.playAction('door_toggle', 0);
                FloraLifecycleSystem.spawnLeafBurst(dfGather.position.x, dfGather.position.y, dfGather.position.z, 10, 0x6ea64c, 2.5);
                showActionToast(
                  `Gathered ${dfGather.label}: +2 Fiber, +1 Stick, +1 ${isDateOrCactusFruit ? 'Wild Dates/Fruit' : 'Herbs'}${hydratingPlant ? ', +10% Hydration' : ''} (+22 XP)`,
                  'build',
                  3.0
                );
                onBuildStateChangedRef.current?.();
                return;
              }
            }
          }
          // 6b. Forage era-accurate prehistoric fruits, fleshy conifer cones, berries & tubers!
          const nearFruit = fruitNodes.findNearestHarvestable(playerPosRef.current, 4.0);
          if (nearFruit) {
            const spec = fruitNodes.harvestNode(nearFruit.node);
            survivalSystem.harvestFood(spec.foodItemId, 1);
            craftingSystem.inventory.lovellea_seeds = (craftingSystem.inventory.lovellea_seeds ?? 0) + 1;
            xpRef.current += 25;
            RealAudioEngine.playAction('door_toggle', 0);
            showActionToast(
              spec.edibleRaw
                ? `Foraged ${spec.name} (+1 Lovellea Seed · +25 XP)`
                : `Foraged ${spec.name} (+1 Seed · ${spec.rawWarning ?? 'Roast at Campfire!'})`,
              spec.edibleRaw ? 'build' : 'warn',
              3.2
            );
            return;
          }
          // 6c. Gather authentic Australian Cretaceous flora (Herbs, Plant Fiber, Sticks & all 7 Cretaceous Seeds/Spores)
          const nearAuFlora = FloraLifecycleSystem.findNearestGatherableFlora(playerPosRef.current, 4.2);
          if (nearAuFlora && FloraLifecycleSystem.gatherFloraNode(nearAuFlora.node)) {
            const fk = nearAuFlora.node.kind;
            FloraLifecycleSystem.spawnLeafBurst(
              nearAuFlora.node.x,
              nearAuFlora.node.y + 0.9,
              nearAuFlora.node.z,
              10,
              0x4ca64c,
              2.4
            );
            xpRef.current += 20;
            RealAudioEngine.playAction('door_toggle', 0);
            const bonusStick = Math.random() < 0.65 ? 1 : 0;
            if (bonusStick > 0) {
              craftingSystem.inventory.stick = (craftingSystem.inventory.stick ?? 0) + bonusStick;
            }
            const stickTag = bonusStick > 0 ? ', +1 Stick' : '';
            if (fk === 'lovellea') {
              survivalSystem.harvestFood('lovelleaBerries', 1);
              craftingSystem.inventory.plant_fiber += 1;
              craftingSystem.inventory.lovellea_seeds = (craftingSystem.inventory.lovellea_seeds ?? 0) + 1;
              craftingSystem.inventory.podocarp_cutting = (craftingSystem.inventory.podocarp_cutting ?? 0) + 1;
              showActionToast(
                `+1 Lovellea Berries, +1 Fiber, +1 Podocarp Cutting${stickTag} · ${nearAuFlora.entry.name}`,
                'build',
                3.0
              );
            } else if (fk === 'phyllotheca') {
              craftingSystem.inventory.plant_fiber += 2;
              craftingSystem.inventory.horsetail_shoots = (craftingSystem.inventory.horsetail_shoots ?? 0) + 1;
              craftingSystem.inventory.lotus_tuber = (craftingSystem.inventory.lotus_tuber ?? 0) + 1;
              showActionToast(
                `+2 Plant Fiber, +1 Horsetail Shoot, +1 Lotus Tuber${stickTag} · ${nearAuFlora.entry.name}`,
                'build',
                2.8
              );
            } else if (fk === 'ginkgo_australis') {
              survivalSystem.harvestFood('ginkgoNuts', 1);
              craftingSystem.inventory.plant_fiber += 1;
              craftingSystem.inventory.ginkgo_seeds = (craftingSystem.inventory.ginkgo_seeds ?? 0) + 1;
              showActionToast(
                `+1 Ginkgo Nuts, +1 Ginkgo Seed, +1 Fiber${stickTag} · ${nearAuFlora.entry.name}`,
                'build',
                3.2
              );
            } else if (
              fk === 'ginkgo_adiantoides' ||
              fk === 'ginkgo_dissecta' ||
              fk === 'ginkgo_apodes' ||
              fk === 'ginkgo_neimengensis' ||
              fk === 'sphenobaiera_longifolia' ||
              fk === 'pseudotorellia_longifolia'
            ) {
              survivalSystem.harvestFood('ginkgoNuts', 1);
              craftingSystem.inventory.ginkgo_seeds = (craftingSystem.inventory.ginkgo_seeds ?? 0) + 1;
              craftingSystem.inventory.ginkgo_nut_oil = (craftingSystem.inventory.ginkgo_nut_oil ?? 0) + 1;
              showActionToast(
                `+1 Ginkgo Nuts, +1 Ginkgo Seed, +1 Ginkgo Nut Oil${stickTag} · ${nearAuFlora.entry.name}`,
                'build',
                3.2
              );
            } else if (fk === 'czekanowskia_rigida') {
              craftingSystem.inventory.czekanowskia_thatch = (craftingSystem.inventory.czekanowskia_thatch ?? 0) + 2;
              craftingSystem.inventory.plant_fiber += 1;
              showActionToast(
                `+2 Czekanowskia Thatch, +1 Plant Fiber${stickTag} · ${nearAuFlora.entry.name}`,
                'build',
                3.0
              );
            } else if (fk === 'glyptostrobus_nordenskioldii') {
              survivalSystem.harvestFood('fernShoots', 1);
              craftingSystem.inventory.redwood_heartwood = (craftingSystem.inventory.redwood_heartwood ?? 0) + 1;
              craftingSystem.inventory.plant_fiber += 1;
              showActionToast(
                `+1 Herbs, +1 Redwood Heartwood, +1 Fiber${stickTag} · ${nearAuFlora.entry.name}`,
                'build',
                3.0
              );
            } else {
              craftingSystem.inventory.plant_fiber += 1;
              craftingSystem.inventory.fern_spores = (craftingSystem.inventory.fern_spores ?? 0) + 1;
              craftingSystem.inventory.cycad_bulb = (craftingSystem.inventory.cycad_bulb ?? 0) + 1;
              survivalSystem.harvestFood('fernShoots', 1);
              showActionToast(
                `+1 Fiber, +1 Fern Spores, +1 Cycad Bulb, +1 Herbs${stickTag} · ${nearAuFlora.entry.name}`,
                'build',
                3.0
              );
            }
            return;
          }
          // 6c2. Gather prehistoric flowering/aquatic micro-flora ([E] -> +2 Herbs, +1 Seed, +20 XP)
          const nowSecMicro = performance.now() * 0.001;
          const nearMicroFlower = microEcology.findNearestGatherableFlower(
            playerPosRef.current.x,
            playerPosRef.current.y,
            playerPosRef.current.z,
            3.8,
            nowSecMicro
          );
          if (nearMicroFlower && microEcology.harvestFlower(nearMicroFlower.id, nowSecMicro)) {
            lastGatherOrMineAtMs = performance.now();
            survivalSystem.harvestFood('fernShoots', 2);
            craftingSystem.inventory.lovellea_seeds = (craftingSystem.inventory.lovellea_seeds ?? 0) + 1;
            craftingSystem.inventory.plant_fiber += 1;
            xpRef.current += 20;
            RealAudioEngine.playAction('door_toggle', 0);
            FloraLifecycleSystem.spawnLeafBurst(
              nearMicroFlower.x,
              nearMicroFlower.y + 0.35,
              nearMicroFlower.z,
              8,
              0x76b852,
              2.2
            );
            showActionToast(
              `Gathered ${nearMicroFlower.label}: +2 Herbs, +1 Seed, +1 Fiber (+20 XP)`,
              'build',
              2.8
            );
            onBuildStateChangedRef.current?.();
            return;
          }
          // 6d. Pick up Loose Ground Rocks, River Cobbles & Flint Nodules ([E] instant gather)
          const nearLooseRock = looseRocks.findAimedOrNearbyRock(camera, playerPosRef.current, 4.2);
          if (nearLooseRock) {
            const rockRes = looseRocks.pickupRock(nearLooseRock.entry.slotIndex);
            if (rockRes) {
              lastGatherOrMineAtMs = performance.now();
              craftingSystem.inventory.flint_stone += rockRes.flintStone;
              if (rockRes.scrapMetal > 0) {
                craftingSystem.inventory.scrap_metal += rockRes.scrapMetal;
              }
              xpRef.current += 10;
              applyQuestRewards(QuestSystem.recordMilestone('pickup_rock'));
              showActionToast(rockRes.toast, 'stone', 2.4);
              onBuildStateChangedRef.current?.();
              return;
            }
          }
          // 6e. Pick up Fallen Branches & Twigs on the ground ([E] instant gather -> Stick + Fiber)
          const nearBranch = fallenBranches.findAimedOrNearbyBranch(camera, playerPosRef.current, 4.2);
          if (nearBranch) {
            const branchRes = fallenBranches.pickupBranch(nearBranch.entry.slotIndex);
            if (branchRes) {
              lastGatherOrMineAtMs = performance.now();
              craftingSystem.inventory.stick = (craftingSystem.inventory.stick ?? 0) + branchRes.sticks;
              if (branchRes.amberResin > 0) {
                craftingSystem.inventory.amber_resin += branchRes.amberResin;
              }
              xpRef.current += 8;
              applyQuestRewards(QuestSystem.recordMilestone('pickup_stick'));
              showActionToast(branchRes.toast, 'timber', 2.4);
              onBuildStateChangedRef.current?.();
              return;
            }
          }
          // 7. Harvest nearby PNG/Eromanga shallow-shelf fish or seafloor clams for cooking
          const creaturesNow = spawner.getActiveCreatures();
          for (let ci = 0; ci < creaturesNow.length; ci++) {
            const c = creaturesNow[ci];
            const sid = c.state.species.id;
            if (
              sid !== 'png_shelf_fish' &&
              sid !== 'lamellibranch_bivalve' &&
              sid !== 'holaster_urchin' &&
              sid !== 'inoceramus_clam' &&
              sid !== 'rudist_bivalve' &&
              sid !== 'hoploparia_lobster'
            ) {
              continue;
            }
            if (Math.hypot(c.state.position.x - playerPosRef.current.x, c.state.position.z - playerPosRef.current.z) < 4.8) {
              if (sid === 'png_shelf_fish') {
                survivalSystem.harvestFood('rawFish', 1);
                showActionToast('+1 Raw Shelf Fish harvested (Cook at Campfire [E]!)', 'build', 2.5);
              } else {
                survivalSystem.harvestFood('rawClams', 1);
                showActionToast(
                  sid === 'hoploparia_lobster'
                    ? '+1 Raw Reef Lobster harvested (Cook at Campfire [E]!)'
                    : '+1 Raw Seafloor Shellfish harvested (Cook at Campfire [E]!)',
                  'build',
                  2.5
                );
              }
              RealAudioEngine.playAction('door_toggle', 0);
              return;
            }
          }
          // 7b. Hand-feed Bio-Taming Kibble / Apex Scent Lure (2x efficiency -> 50% tame) OR foraged cones/fruits (25% tame) to wild fauna
          const nearTameFeedTarget = creaturesNow.find(
            (c) =>
              !c.state.isDead &&
              !c.state.isTamed &&
              c.state.species.habitat !== 'aquatic' &&
              Math.hypot(c.state.position.x - playerPosRef.current.x, c.state.position.z - playerPosRef.current.z) < 6.2
          );
          if (nearTameFeedTarget && nearTameFeedTarget.state.species.diet === 'carnivore' && craftingSystem.getKitCount('apex_scent_lure') > 0) {
            craftingSystem.consumeKit('apex_scent_lure');
            nearTameFeedTarget.state.aggroTargetId = null;
            nearTameFeedTarget.state.behavior = 'patrol' as AIBehavior;
            const maxT = nearTameFeedTarget.state.maxTorpor ?? 100;
            const curT = nearTameFeedTarget.state.torpor ?? 0;
            nearTameFeedTarget.state.maxTorpor = maxT;
            nearTameFeedTarget.state.torpor = Math.min(maxT, curT + maxT * 0.45);
            const nextTame = Math.min(100, (nearTameFeedTarget.state.tameProgress ?? 0) + 50);
            nearTameFeedTarget.state.tameProgress = nextTame;
            if (nextTame >= 100) {
              nearTameFeedTarget.state.isTamed = true;
              attachSaddleMeshToCreature(nearTameFeedTarget.state, nearTameFeedTarget.rig.rootGroup);
              RealAudioEngine.playAction('quest_complete', 0);
              showActionToast(
                `Tamed ${nearTameFeedTarget.state.species.name}! Saddle equipped — [E] Mount Seat 1 (Driver) · P2 [/] Seat 2 (Gunner)`,
                'build',
                3.6
              );
            } else {
              RealAudioEngine.playAction('scanner_lock', 0);
              showActionToast(
                `Fed Apex Scent Lure to ${nearTameFeedTarget.state.species.name} (${nextTame}% Tamed · +45 XP)!`,
                'build',
                2.8
              );
            }
            xpRef.current += 45;
            onBuildStateChangedRef.current?.();
            return;
          }
          const nearHerb = creaturesNow.find(
            (c) =>
              !c.state.isDead &&
              !c.state.isTamed &&
              c.state.species.diet === 'herbivore' &&
              c.state.species.habitat !== 'aquatic' &&
              Math.hypot(c.state.position.x - playerPosRef.current.x, c.state.position.z - playerPosRef.current.z) < 5.6
          );
          if (nearHerb && craftingSystem.getKitCount('bio_taming_kibble') > 0) {
            craftingSystem.consumeKit('bio_taming_kibble');
            spawner.calmNearbyHerbivores(nearHerb.state.position.x, nearHerb.state.position.z, 24);
            const maxT = nearHerb.state.maxTorpor ?? 100;
            const curT = nearHerb.state.torpor ?? 0;
            nearHerb.state.maxTorpor = maxT;
            nearHerb.state.torpor = Math.min(maxT, curT + maxT * 0.5);
            const nextTame = Math.min(100, (nearHerb.state.tameProgress ?? 0) + 50);
            nearHerb.state.tameProgress = nextTame;
            if (nextTame >= 100) {
              nearHerb.state.isTamed = true;
              nearHerb.state.aggroTargetId = null;
              attachSaddleMeshToCreature(nearHerb.state, nearHerb.rig.rootGroup);
              RealAudioEngine.playAction('quest_complete', 0);
              showActionToast(
                `Tamed ${nearHerb.state.species.name}! Saddle equipped — [E] Mount Seat 1 (Driver) · P2 [/] Seat 2 (Gunner)`,
                'build',
                3.6
              );
            } else {
              RealAudioEngine.playAction('fossil_chime', 0);
              showActionToast(`Fed Bio-Taming Kibble to ${nearHerb.state.species.name} (${nextTame}% Tamed · +40 XP)!`, 'build', 2.8);
            }
            xpRef.current += 40;
            onBuildStateChangedRef.current?.();
            return;
          }
          if (nearHerb) {
            const bait = survivalSystem.consumeHerbivoreBait();
            if (bait.ok) {
              spawner.calmNearbyHerbivores(nearHerb.state.position.x, nearHerb.state.position.z, 12);
              const nextTame = Math.min(100, (nearHerb.state.tameProgress ?? 0) + 25);
              nearHerb.state.tameProgress = nextTame;
              xpRef.current += 20;
              if (nextTame >= 100) {
                nearHerb.state.isTamed = true;
                nearHerb.state.aggroTargetId = null;
                attachSaddleMeshToCreature(nearHerb.state, nearHerb.rig.rootGroup);
                RealAudioEngine.playAction('quest_complete', 0);
                showActionToast(
                  `Tamed ${nearHerb.state.species.name}! Saddle equipped — [E] Mount Seat 1 (Driver) · P2 [/] Seat 2 (Gunner)`,
                  'build',
                  3.6
                );
              } else {
                RealAudioEngine.playAction('fossil_chime', 0);
                showActionToast(`Offered ${bait.baitLabel} to ${nearHerb.state.species.name} (${nextTame}% Tamed · +20 XP)!`, 'build', 2.8);
              }
              return;
            }
          }
          // 8. Drink water if standing in or right along shoreline (Suncarved Oasis/Water Cave, Obsidian Caldera, or rivers/ocean)
          if (
            activeRegion === 'suncarved_canyons' &&
            (suncarvedState.inOasisWater || suncarvedState.inWaterCave) &&
            survivalSystem.getSnapshot().hydration < 94
          ) {
            const drinkRes = survivalSystem.drinkWorldWater(false);
            showActionToast(
              `${drinkRes.message} · ${suncarvedState.inWaterCave ? 'Cool Desert Water Cave Aquifer' : 'Crater Oasis Freshwater'}`,
              'info',
              2.8
            );
            return;
          }
          const calWater =
            activeRegion === 'eromanga_winton'
              ? getObsidianCalderaWaterZoneAt(playerPosRef.current.x, playerPosRef.current.z)
              : null;
          if (calWater && playerPosRef.current.y <= calWater.surfaceY + 1.25) {
            if (calWater.drinkable) {
              if (survivalSystem.getSnapshot().hydration < 94) {
                const drinkRes = survivalSystem.drinkWorldWater(false);
                showActionToast(
                  `${drinkRes.message} · ${calWater.name}`,
                  'info',
                  2.8
                );
                return;
              }
            } else if (!calWater.isSaltwater) {
              showActionToast(
                `${calWater.name} — mineral/peat water; drink at the Crystal-Clear Freshwater Pool!`,
                'warn',
                3.0
              );
              return;
            }
          }
          const waterSurf = AquaticBoundaryAI.getEffectiveWaterLevelAt(playerPosRef.current.x, playerPosRef.current.z);
          if (playerPosRef.current.y <= waterSurf + 0.45 && survivalSystem.getSnapshot().hydration < 94) {
            const unifiedContinent =
              activeRegion === 'eromanga_winton'
                ? classifyUnifiedContinentRegion(playerPosRef.current.x, playerPosRef.current.z)
                : 'australia_png';
            const auSt =
              activeRegion === 'eromanga_winton' && unifiedContinent === 'australia_png'
                ? classifyEromangaState(playerPosRef.current.x, playerPosRef.current.z)
                : null;
            const isSaltwater =
              activeRegion === 'zealandia' ||
              activeRegion === 'solomon_islands' ||
              activeRegion === 'wa_gingin_miria' ||
              activeRegion === 'tasman_rift_92ma' ||
              activeRegion === 'antarctica_james_ross' ||
              activeRegion === 'north_panthalassa_beringia' ||
              (activeRegion === 'eromanga_winton' &&
                (unifiedContinent === 'uk_chalk' ||
                  auSt === 'png' ||
                  auSt === 'wa' ||
                  auSt === 'sa' ||
                  auSt === 'nt'));
            const drinkRes = survivalSystem.drinkWorldWater(isSaltwater);
            if (drinkRes.healthDelta < 0) {
              healthRef.current = Math.max(5, healthRef.current + drinkRes.healthDelta);
            }
            showActionToast(drinkRes.message, isSaltwater ? 'warn' : 'info', 2.8);
            return;
          }
        }
        if (!baseBuilder.isBuildMode) {
          isScanningRef.current = true;
        }
      }

      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') isSprintingRef.current = true;
      if (e.code === 'Space') {
        const activeId = vehicleControllerRef.current?.currentVehicleId;
        const activeVeh = activeId ? vehicleControllerRef.current?.vehicles.get(activeId) : null;
        if (activeVeh && activeVeh.type === 'expedition_skiff' && !e.repeat) {
          e.preventDefault();
          buildControlRef?.current?.toggleSkiffAnchor();
        } else if (activeId || isSwimming) {
          e.preventDefault();
        } else if (!isAirborne) {
          if (playerSlopePhysics.getIsScreeSliding()) {
            const sv = playerSlopePhysics.getSlideVelocity();
            knockbackVelRef.current.x += sv.x * 0.32;
            knockbackVelRef.current.y += sv.z * 0.32;
            playerSlopePhysics.reset();
          }
          playerVelY = 6.8;
          isAirborne = true;
        }
      }

      if (e.code === 'KeyV') {
        if (p1MountedCreatureId) {
          dismountPlayerFromCreature();
          return;
        }
        const vCtrl = vehicleControllerRef.current;
        if (vCtrl) {
          if (vCtrl.currentVehicleId) {
            const mountedVeh = vCtrl.vehicles.get(vCtrl.currentVehicleId);
            const exitHeading = mountedVeh ? mountedVeh.rotation.y : playerAvatar.rotation.y;
            const exitPos = vCtrl.exitVehicle(playerPosRef.current);
            dismountPlayerFromVehicle(exitPos, exitHeading);
          } else {
            const nearbyV = vCtrl.getNearbyVehicle(playerPosRef.current);
            if (nearbyV) {
              if (nearbyV.needsRepair) {
                const hasKit = craftingSystem.recipes.find(r => r.id === 'repair_kit')?.crafted;
                if (hasKit) {
                  vCtrl.repairHelicopter(nearbyV.id);
                  if (vCtrl.enterVehicle(nearbyV.id)) {
                    mountPlayerToVehicle(nearbyV);
                    RealAudioEngine.playAction('fossil_chime', 0);
                  }
                } else {
                  RealAudioEngine.playAction('scanner_lock', 0);
                }
              } else if (vCtrl.enterVehicle(nearbyV.id)) {
                mountPlayerToVehicle(nearbyV);
              }
            }
          }
        }
      }

      if (e.code === 'KeyF') {
        mineTriggerQueued = true;
        fpToolRig.triggerSwing(activeToolRef.current);
        let interacted = tryExcavateNearbyOutcrop();
        if (!interacted) {
          for (const [id, node] of craftingSystem.worldNodes.entries()) {
            const d = node.position.distanceTo(playerPosRef.current);
            if (d < 4.0 && !node.isHarvested) {
              craftingSystem.harvestNode(id);
              showActionToast(`Gathered ${node.name}`, 'info', 2.0);
              interacted = true;
              break;
            }
          }
        }
        if (!interacted) {
          const fallenLog = TreeToppleSystem.findNearestHarvestableLog(playerPosRef.current, 4.2);
          if (fallenLog) {
            const gained = TreeToppleSystem.harvestLog(fallenLog.floraId);
            if (gained > 0) {
              craftingSystem.inventory.timber += gained;
              xpRef.current += 25;
              RealAudioEngine.playAction('axe_chop', 0);
              showActionToast(`+${gained} Timber · Fallen Log Harvested`, 'timber', 2.4);
              interacted = true;
            }
          }
        }
        if (!interacted && !e.repeat && !baseBuilder.isBuildMode && survivalSystem.getSnapshot().hasResinTorch) {
          buildControlRef?.current?.toggleTorch();
          interacted = true;
        }
        if (!interacted) {
          performActiveToolAction();
        }
      }

      if (e.code === 'KeyL' && !e.repeat && !splitScreenEnabledRef.current) {
        buildControlRef?.current?.toggleHeadlamp();
        return;
      }

      if (e.code === 'KeyN' && !e.repeat) {
        buildControlRef?.current?.toggleThermalVisor();
        return;
      }

      if (e.code === 'KeyY' && !e.repeat) {
        buildControlRef?.current?.toggleReconDrone();
        return;
      }

      if (e.code === 'KeyP' && !e.repeat) {
        e.preventDefault();
        setPhotoModeInternal(!photoModeActive);
        return;
      }
      if (e.code === 'Escape' && photoModeActive) {
        e.preventDefault();
        e.stopPropagation();
        setPhotoModeInternal(false);
        return;
      }

      if (e.code === 'KeyR' && !e.repeat) {
        if (baseBuilder.isBuildMode) {
          buildControlRef?.current?.rotateBuildPiece();
          return;
        }
        if (!vehicleControllerRef.current?.currentVehicleId && !isKnockedOutRef.current) {
          if (activeToolRef.current === 'wood_bow') {
            buildControlRef?.current?.cycleArrowTier();
            return;
          }
          if (activeToolRef.current === 'tranq_rifle') {
            buildControlRef?.current?.cycleTranqTier();
            return;
          }
          const nearCrashCamp = Math.hypot(playerPosRef.current.x, playerPosRef.current.z) < 14.0;
          if (
            nearCrashCamp ||
            craftingSystem.isNearCampRestZone(playerPosRef.current) ||
            baseBuilder.isNearBuiltRestOrWarmth(playerPosRef.current)
          ) {
            onOpenRestModalRef.current?.();
          }
        }
      }
    };

    const gamepadCtrl = new GamepadController();
    let activeInputGlyph: InputGlyphKind = 'keyboard';
    let touchCrouchToggle = false;
    let gamepadCrouchToggle = false;

    const GAMEPAD_HOTBAR_TOOLS: PlayerActiveTool[] = [
      'rock_hammer',
      'expedition_axe',
      'wood_spear',
      'wood_bow',
      'bio_scanner',
      'tranq_rifle',
      'fishing_rod',
      'crystal_magnum_rifle',
      'grapple_hook',
    ];
    const resolveHotbarTool = (base: PlayerActiveTool): PlayerActiveTool => {
      if (base === 'wood_spear') {
        if (weaponSystem.inventory.hasCrystalHalberd) return 'crystal_desert_halberd';
        if (weaponSystem.inventory.hasOrePike) return 'ore_hunting_pike';
        if (weaponSystem.inventory.stoneSpears > 0) return 'stone_spear';
      }
      return base;
    };
    const cycleGamepadHotbar = (dir: 1 | -1) => {
      const cur = activeToolRef.current;
      let idx = GAMEPAD_HOTBAR_TOOLS.indexOf(
        cur === 'stone_spear' || cur === 'ore_hunting_pike' || cur === 'crystal_desert_halberd'
          ? 'wood_spear'
          : cur
      );
      if (idx < 0) idx = 0;
      for (let step = 1; step <= GAMEPAD_HOTBAR_TOOLS.length; step++) {
        const nextIdx = (idx + dir * step + GAMEPAD_HOTBAR_TOOLS.length) % GAMEPAD_HOTBAR_TOOLS.length;
        const cand = resolveHotbarTool(GAMEPAD_HOTBAR_TOOLS[nextIdx]);
        if (cand === 'grapple_hook' && craftingSystem.getKitCount('grapple_hook') <= 0 && !baseBuilder.freeBuild) {
          continue;
        }
        buildControlRef?.current?.selectTool(cand);
        break;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.code] = false;
      activeInputGlyph = 'keyboard';
      if (e.code === 'KeyE') isScanningRef.current = false;
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') isSprintingRef.current = false;
    };

    const onBlur = () => {
      for (const k of Object.keys(keys)) keys[k] = false;
      isMouseDown = false;
      isScanningRef.current = false;
      isSprintingRef.current = false;
      isDrawingBow = false;
      bowDrawCharge = 0;
      isAimingSpear = false;
      spearAimCharge = 0;
      isTranqAds = false;
      isMagnumAds = false;
    };

    const onMouseDown = (e: MouseEvent) => {
      activeInputGlyph = 'keyboard';
      if (isTitleModeRef.current || isSimPausedRef.current) return;
      if (photoModeActive) {
        if (e.button === 0 || e.button === 2) {
          isMouseDown = true;
          prevMouseX = e.clientX;
          prevMouseY = e.clientY;
        }
        return;
      }
      if (e.button === 0 || e.button === 2) {
        isMouseDown = true;
        prevMouseX = e.clientX;
        prevMouseY = e.clientY;
        mouseDownStartX = e.clientX;
        mouseDownStartY = e.clientY;
      }
      const alreadyLocked = document.pointerLockElement === renderer.domElement;
      if (e.button === 0 && !alreadyLocked) {
        try {
          const maybePromise = renderer.domElement.requestPointerLock?.() as unknown as Promise<void> | undefined;
          if (maybePromise && typeof maybePromise.catch === 'function') {
            maybePromise.catch(() => {});
          }
        } catch {
          // Ignore pointer lock rejection in restricted iframe environments
        }
      }

      const onFootReady = !vehicleControllerRef.current?.currentVehicleId && !isKnockedOutRef.current && !baseBuilder.isBuildMode;
      if (e.button === 0 && onFootReady && activeToolRef.current === 'wood_bow') {
        isDrawingBow = true;
        bowDrawCharge = 0.08;
        RealAudioEngine.playAction('bow_draw', 0);
      } else if (e.button === 0 && alreadyLocked) {
        performActiveToolAction();
      }

      if (e.button === 2) {
        if (baseBuilder.isBuildMode) {
          performSafePickupAimedStructure();
        } else if (
          onFootReady &&
          (activeToolRef.current === 'wood_spear' || activeToolRef.current === 'stone_spear')
        ) {
          isAimingSpear = true;
          spearAimCharge = 0.1;
        } else if (onFootReady && activeToolRef.current === 'tranq_rifle') {
          isTranqAds = true;
        } else if (onFootReady && activeToolRef.current === 'crystal_magnum_rifle') {
          isMagnumAds = true;
        } else if (onFootReady && activeToolRef.current === 'fishing_rod') {
          if (!fishingBaitActive && survivalSystem.getHerbsCount() <= 0) {
            showActionToast('No Herbs/Berries for Fishing Bait (gather ferns/berries first)', 'warn', 2.2);
          } else {
            fishingBaitActive = !fishingBaitActive;
            RealAudioEngine.playAction('door_toggle', 0);
            showActionToast(
              fishingBaitActive ? 'Fishing Bait Armed (+35% faster fish bites!)' : 'Fishing Bait Unarmed',
              'info',
              2.0
            );
          }
        } else {
          isScanningRef.current = true;
        }
      }
      window.focus?.();
      RealAudioEngine.init();
      MusicDirector.init();
    };

    const onMouseUp = (e: MouseEvent) => {
      if (photoModeActive) {
        isMouseDown = false;
        return;
      }
      const onFootReady = !vehicleControllerRef.current?.currentVehicleId && !isKnockedOutRef.current && !baseBuilder.isBuildMode;

      if (e.button === 0 && isDrawingBow) {
        isDrawingBow = false;
        const power = bowDrawCharge;
        bowDrawCharge = 0;
        if (onFootReady && activeToolRef.current === 'wood_bow') {
          camera.getWorldDirection(_camDirScratch);
          const eyeOrigin = playerPosRef.current.clone();
          eyeOrigin.y += isCrouching ? 1.24 : 1.56;
          const res = weaponSystem.fireBowArrow(eyeOrigin, _camDirScratch, power, isCrouching, baseBuilder.freeBuild);
          if (!res.fired && res.reason) {
            showActionToast(res.reason, 'warn', 2.2);
          } else if (res.fired) {
            mpManager.broadcastFire('wood_bow', eyeOrigin, _camDirScratch, power);
            reloadWindowUntilMs = performance.now() + 1200;
            fxManager.triggerCameraShake(0.08);
            tryHuntAquaticPreyAlongAim(26.0, 'Bow-fished');
          }
        }
      } else if (
        e.button === 0 &&
        isMouseDown &&
        document.pointerLockElement !== renderer.domElement &&
        Math.hypot(e.clientX - mouseDownStartX, e.clientY - mouseDownStartY) < 6
      ) {
        performActiveToolAction();
      }

      if (e.button === 2 && isAimingSpear) {
        isAimingSpear = false;
        const charge = spearAimCharge;
        spearAimCharge = 0;
        if (onFootReady && (activeToolRef.current === 'wood_spear' || activeToolRef.current === 'stone_spear')) {
          const tier = activeToolRef.current === 'stone_spear' ? 'stone' : 'wood';
          camera.getWorldDirection(_camDirScratch);
          const eyeOrigin = playerPosRef.current.clone();
          eyeOrigin.y += isCrouching ? 1.28 : 1.62;
          const res = weaponSystem.throwSpear(tier, eyeOrigin, _camDirScratch, charge, isCrouching, baseBuilder.freeBuild);
          if (!res.fired && res.reason) {
            showActionToast(res.reason, 'warn', 2.2);
          } else if (res.fired) {
            mpManager.broadcastFire(tier === 'stone' ? 'stone_spear' : 'wood_spear', eyeOrigin, _camDirScratch, charge);
            fxManager.triggerCameraShake(0.14);
            tryHuntAquaticPreyAlongAim(20.0, 'Harpooned');
            // Auto-switch if we threw our last spear of this tier!
            if (tier === 'stone' && weaponSystem.inventory.stoneSpears <= 0 && weaponSystem.inventory.woodSpears > 0) {
              activeToolRef.current = 'wood_spear';
            }
          }
        }
      }

      isMouseDown = false;
      if (e.button === 0 && activeToolRef.current === 'bio_scanner') {
        isScanningRef.current = false;
      }
      if (e.button === 2) {
        isScanningRef.current = false;
        isTranqAds = false;
        isMagnumAds = false;
      }
    };

    const onMouseMove = (e: MouseEvent) => {
      if (isTitleModeRef.current || isSimPausedRef.current) return;
      if (photoModeActive) {
        if (!isMouseDown) return;
        const dxP = e.clientX - prevMouseX;
        const dyP = e.clientY - prevMouseY;
        prevMouseX = e.clientX;
        prevMouseY = e.clientY;
        photoYaw -= dxP * 0.0048;
        photoPitch = THREE.MathUtils.clamp(photoPitch - dyP * 0.0038, -1.25, 1.25);
        return;
      }
      let dx = 0;
      let dy = 0;
      if (document.pointerLockElement === renderer.domElement) {
        dx = e.movementX;
        dy = e.movementY;
      } else if (isMouseDown) {
        dx = e.clientX - prevMouseX;
        dy = e.clientY - prevMouseY;
        prevMouseX = e.clientX;
        prevMouseY = e.clientY;
      } else {
        return;
      }

      const sens = THREE.MathUtils.clamp(mouseSensitivityRef.current, 0.25, 2.5);
      const ySign = invertYRef.current ? -1 : 1;
      if (droneActive) {
        droneYaw -= dx * 0.0042 * sens;
        dronePitch = THREE.MathUtils.clamp(dronePitch - dy * 0.0034 * sens * ySign, -1.15, 1.15);
      } else if (vehicleControllerRef.current?.currentVehicleId) {
        vehCamOrbitYaw -= dx * 0.0042 * sens;
        // Keep orbit offset normalized in [-PI, PI] so auto-recenter always takes the shortest arc!
        while (vehCamOrbitYaw > Math.PI) vehCamOrbitYaw -= Math.PI * 2;
        while (vehCamOrbitYaw < -Math.PI) vehCamOrbitYaw += Math.PI * 2;
        vehCamOrbitPitch = THREE.MathUtils.clamp(vehCamOrbitPitch + dy * 0.003 * sens * ySign, 0.02, 0.72);
        lastVehOrbitInputTime = performance.now() * 0.001;
      } else {
        playerYawRef.current -= dx * 0.004 * sens;
        const minPitch = isSwimming ? -0.58 : -0.25;
        playerPitchRef.current = THREE.MathUtils.clamp(playerPitchRef.current + dy * 0.003 * sens * ySign, minPitch, 0.80);
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (photoModeActive) {
        e.preventDefault();
        photoFov = THREE.MathUtils.clamp(photoFov + e.deltaY * 0.04, 24, 95);
        onPhotoModeChangeRef.current?.(true, Math.round(photoFov), photoTimeScale, photoWatermarkEnabled);
        return;
      }
      if (baseBuilder.isBuildMode) {
        e.preventDefault();
        baseBuilder.cyclePiece(e.deltaY > 0 ? 1 : -1);
        return;
      }
      cameraDistRef.current = THREE.MathUtils.clamp(cameraDistRef.current + e.deltaY * 0.005, 0.5, 20.0);
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    renderer.domElement.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('mousemove', onMouseMove);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });
    renderer.domElement.addEventListener('contextmenu', onContextMenu);

    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      const isSplit = splitScreenEnabledRef.current && !isTitleModeRef.current && !photoModeActive;
      camera.aspect = (isSplit ? Math.max(1, Math.floor(w * 0.5)) : w) / Math.max(1, h);
      camera.updateProjectionMatrix();
      cameraP2.aspect = Math.max(1, Math.floor(w * 0.5)) / Math.max(1, h);
      cameraP2.updateProjectionMatrix();
      renderer.setPixelRatio(
        graphicsQuality === 'low' || isSoftwareGl
          ? 1
          : Math.min(window.devicePixelRatio || 1, isMobileTouchDevice ? 1.25 : highDprRef.current ? 1.5 : 1.35)
      );
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // Sync initial climate mode for the active region
    if (PaleoWeatherDirector.getClimateSource() === 'live_modern') {
      const origin = GeoProjection.getOriginForRegion(activeRegion);
      RealWeatherService.updateWeatherForGPS(origin.lat, origin.lon);
    }

    // 10. Main Render Loop (with Software-WebGL afterDraw pacing + zero per-frame scratch allocations)
    let frameId = 0;
    let timeoutId = 0;
    let disposed = false;
    let isTabHidden = typeof document !== 'undefined' ? document.hidden : false;
    const timer = new THREE.Timer();
    timer.connect(document);
    let hudEmitTimer = 0;
    let lastHudSig = '';
    let prevFrameSpeedMs = 0;
    let lastPerfLogTime = -30;
    const _tmpGeoTintColor = new THREE.Color();
    const _tmpKpgAshFogColor = new THREE.Color(0x5c3e26);
    const _tmpKpgAshSunColor = new THREE.Color(0xff9c4a);
    const _tmpNightFogTint = new THREE.Color();
    const _tmpPelagicShallow = new THREE.Color();
    const _tmpPelagicDeep = new THREE.Color();
    const _tmpSunColorTarget = new THREE.Color();
    const _shadowSunDirScratch = new THREE.Vector3(0.52, 0.50, 0.42).normalize();
    const _camFrustumScratch = new THREE.Frustum();
    const _camProjScreenScratch = new THREE.Matrix4();
    const _allActiveCampfiresScratch: { id: string; x: number; y: number; z: number }[] = [];
    const _hitVehicleCreaturesScratch: { creature: CreatureState; nx: number; nz: number }[] = [];
    const _stepMoveDirScratch = { dx: 0, dz: 0 };
    const _playerAttentionScratch: CreatureAttentionTarget = {
      position: playerPosRef.current,
      eyeHeight: 1.55,
      speed: 4.5,
      isVehicle: false,
    };
    const _otherVehTargetPool: CreatureAttentionTarget[] = [];
    const _attentionTargetsScratch: CreatureAttentionTarget[] = [_playerAttentionScratch];
    const _marinePredPool: { x: number; z: number }[] = [];
    const _marinePredScratch: { x: number; z: number }[] = [];
    const _thermalStatusScratch: ThermalStatus = {
      isChilled: false,
      chillLevel: 0,
      warmthSource: 'none',
      tempC: 20,
    };
    const _emitCombatDustCb = (
      pos: { x: number; y: number; z: number },
      dx = 0,
      dz = 0,
      count = 10,
      spread = 1.4
    ) => fxManager.emitCombatDust(pos, dx, dz, count, spread);
    const _triggerCamShakeCb = (intensity: number) => fxManager.triggerCameraShake(intensity);
    const _onBetaEventToastCb = (msg: string, tone: string) =>
      showActionToast(msg, tone === 'warn' ? 'warn' : tone === 'build' ? 'build' : 'info', 3.4);
    const _onFieldSightingToastCb = (msg: string) => showActionToast(msg, 'info', 3.4);
    let hasLoggedDrawCallBreakdown = false;
    let breakdownLogReadyAt = 2.5;
    let lastBreakdownSummary: {
      totalVisibleRenderables: number;
      shadowCastingRenderables: number;
      shadowCastingLights: number;
      categories: { category: string; count: number; shadowCasters: number; estCalls: number }[];
      topContributors: { group: string; category: string; count: number; shadowCasters: number; estCalls: number }[];
    } | null = null;

    function afterDraw(cb: () => void) {
      if (disposed || isTabHidden) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        timeoutId = 0;
        if (disposed || isTabHidden) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          timeoutId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          timeoutId = window.setTimeout(() => {
            timeoutId = 0;
            if (!disposed && !isTabHidden) cb();
          }, 80);
        }
      };
      timeoutId = window.setTimeout(poll, 5);
    }

    const _titleFocusScratch = new THREE.Vector3();
    const _titleLookSmooth = new THREE.Vector3();
    const _titleCamFromPos = new THREE.Vector3();
    const _titleCamFromLook = new THREE.Vector3();
    const _titleTargetLookScratch = new THREE.Vector3();
    const _titleGoldenSun = new THREE.Color(0xffd796);
    const _titleGoldenMist = new THREE.Color(0xd99b5e);
    let titleTargetCreatureId: string | null = null;
    let titleCamSnapped = false;
    let prevTitleActive = isTitleModeRef.current;
    let titleExitBlend = 0;
    let titleRoarTimer = 3.5;
    let titleRoarAnim = 0;
    let appliedRenderDist = 1.0;
    let appliedHighDpr = highDprRef.current;

    const tick = () => {
      frameId = 0;
      if (disposed || isTabHidden) return;

      timer.update();
      const delta = Math.min(timer.getDelta(), 0.05);
      const titleActive = isTitleModeRef.current;
      const simPaused = isSimPausedRef.current && !titleActive;
      if (titleActive || simPaused) {
        for (const k of Object.keys(keys)) keys[k] = false;
        isMouseDown = false;
        isScanningRef.current = false;
        isDrawingBow = false;
        isAimingSpear = false;
        isTranqAds = false;
        isMagnumAds = false;
      }
      if (prevTitleActive && !titleActive && titleCamSnapped) {
        _titleCamFromPos.copy(camera.position);
        _titleCamFromLook.copy(_titleLookSmooth);
        titleExitBlend = 1.0;
        titleCamSnapped = false;
      } else if (!titleActive) {
        titleCamSnapped = false;
      }
      prevTitleActive = titleActive;
      if (titleExitBlend > 0) {
        titleExitBlend = Math.max(0, titleExitBlend - delta * 1.15);
      }
      const worldDelta = simPaused ? 0 : photoModeActive ? delta * photoTimeScale : delta;
      const activeDelta = simPaused ? 0 : delta;
      const time = timer.getElapsed();

      const isSplitActive = splitScreenEnabledRef.current && !titleActive && !photoModeActive;

      // Apply live Options / Settings changes + Split-Screen performance budget without remounting WebGL
      const wantShadows = !isSplitActive && shadowsEnabledRef.current && graphicsQuality !== 'low' && !isSoftwareGl;
      if (renderer.shadowMap.enabled !== wantShadows || sunLight.castShadow !== wantShadows) {
        renderer.shadowMap.enabled = wantShadows;
        sunLight.castShadow = wantShadows;
      }
      if (appliedHighDpr !== highDprRef.current) {
        appliedHighDpr = highDprRef.current;
        renderer.setPixelRatio(
          graphicsQuality === 'low' || isSoftwareGl
            ? 1
            : Math.min(window.devicePixelRatio || 1, isMobileTouchDevice ? 1.25 : appliedHighDpr ? 1.5 : 1.35)
        );
      }
      const desiredRenderDist = isSplitActive
        ? Math.min(0.45, THREE.MathUtils.clamp(renderDistanceRef.current, 0.45, 1.0))
        : THREE.MathUtils.clamp(renderDistanceRef.current, 0.6, 1.5);
      if (Math.abs(appliedRenderDist - desiredRenderDist) > 0.02) {
        appliedRenderDist = desiredRenderDist;
        const farDist = Math.round(3000 * desiredRenderDist);
        camera.far = farDist;
        camera.updateProjectionMatrix();
        cameraP2.far = Math.min(1600, farDist);
        cameraP2.updateProjectionMatrix();
      }

      AssetCache.updateTime(worldDelta);
      const betaDayNightOn = BetaFeatureManager.isEnabled('dayNightAuroras');
      WorldCalendar.update(
        photoModeActive || simPaused ? 0 : titleActive ? delta * 1.2 : betaDayNightOn ? delta * 16.0 : delta * 3.5
      );

      // Advance active climate engine (sector-scoped paleoclimate or Live Modern weather if toggled)
      const weather = PaleoWeatherDirector.update(
        activeDelta,
        playerPosRef.current.x,
        playerPosRef.current.z
      );
      AssetCache.syncWeatherUniforms(weather);
      MudTrackSystem.update(activeDelta, weather);
      AssetCache.groundMoistureUniform.value = MudTrackSystem.globalMoisture;
      FloraLifecycleSystem.update(activeDelta);
      TreeToppleSystem.update(activeDelta, playerPosRef.current);
      fruitNodes.update(playerPosRef.current.x, playerPosRef.current.z);
      looseRocks.update(playerPosRef.current, prevFrameSpeedMs);
      fallenBranches.update(playerPosRef.current, prevFrameSpeedMs);
      gateSystem.update(activeDelta);
      const calderaMonsoon = obsidianCaldera.update(worldDelta, time, playerPosRef.current, activeRegion);
      redstonePlateau.update(playerPosRef.current, activeRegion);
      const isDesertCanyons = activeRegion === 'suncarved_canyons';
      const effIsRaining = !isDesertCanyons && (weather.isRaining || calderaMonsoon.isMonsoon);
      const effIsStormy = !isDesertCanyons && (weather.isStormy || calderaMonsoon.monsoonStrength > 0.62);
      const effRainIntensity = isDesertCanyons
        ? 0
        : Math.max(
            isSnowWorld ? 0 : (weather.rainIntensity ?? (weather.isStormy ? 0.92 : weather.isRaining ? 0.55 : 0.0)),
            calderaMonsoon.rainIntensity
          );
      const effWindSpeedKmh = Math.max(weather.windSpeedKmh, calderaMonsoon.windSpeedKmh);
      if (calderaMonsoon.thunderTriggered) {
        RealAudioEngine.playCreatureCall('deep_rumble', 26, 4);
        fxManager.triggerCameraShake(0.14);
      }
      const geoAtmos = PaleoWeatherDirector.getGeologicalAtmosphereTint();

      if (isEromangaWorld) {
        const curContinent = classifyUnifiedContinentRegion(playerPosRef.current.x, playerPosRef.current.z);
        const curSector = getUnifiedCretaceousSectorAt(playerPosRef.current.x, playerPosRef.current.z);
        const curCaiua = evaluateCaiuaOasisTerrainAndWater(playerPosRef.current.x, playerPosRef.current.z);
        const isAustraliaContinent = curContinent === 'australia_png';
        const curAuState = isAustraliaContinent
          ? classifyEromangaState(playerPosRef.current.x, playerPosRef.current.z)
          : null;
        const isDesertOasisSector =
          curCaiua.inSector ||
          curSector?.id === 'goio_ere_caiua_br' ||
          curSector?.id === 'nugget_sandstone_utah_usa' ||
          curSector?.id === 'djadokhta_ukhaa_tolgod_mn' ||
          curSector?.id === 'hermiin_tsav_gobi_mn' ||
          curSector?.id === 'abdrant_nuru_gobi' ||
          curSector?.id === 'candeleros_la_buitrera_ar';
        const inPolarSouth =
          !calderaMonsoon.insideCaldera &&
          !isDesertOasisSector &&
          ((isAustraliaContinent && (curAuState === 'vic' || curAuState === 'tas')) || curContinent === 'antarctica');
        const inTropicalWA =
          calderaMonsoon.insideCaldera ||
          (isAustraliaContinent && curAuState === 'wa') ||
          curContinent === 'redstone_plateau';
        // Smoothly activate shimmering Antarctic-Circle Aurora Australis ONLY in Victoria, Tasmania & Antarctica!
        const targetAurora = inPolarSouth ? 1.0 : 0.0;
        AssetCache.polarAuroraUniform.value += (targetAurora - AssetCache.polarAuroraUniform.value) * Math.min(1, delta * 1.4);
        // Contrast sunlit warm desert/tropical sky against chilly polar twilight Victoria/Tasmania sky
        const targetZenithHex = calderaMonsoon.insideCaldera
          ? calderaMonsoon.isMonsoon
            ? 0x1b3a4a
            : 0x0e77b8
          : isDesertOasisSector
            ? 0x1a72cc
            : inTropicalWA
              ? 0x1680d8
              : inPolarSouth
                ? 0x193b66
                : isAustraliaContinent && curAuState === 'qld'
                  ? toHexNumber(eromanga_wintonPalette.uSkyZenith)
                  : 0x296fa8;
        const targetHorizonHex = calderaMonsoon.insideCaldera
          ? calderaMonsoon.isMonsoon
            ? 0x627c85
            : 0xcbeee6
          : isDesertOasisSector
            ? 0xf2dfc0
            : inTropicalWA
              ? 0xddf2f8
              : inPolarSouth
                ? 0x9bbbd4
                : isAustraliaContinent && curAuState === 'qld'
                  ? toHexNumber(eromanga_wintonPalette.uSkyHorizon)
                  : 0xc2dbe5;
        AssetCache.customSkyZenithUniform.value.lerp(_tmpSkyZenith.setHex(targetZenithHex), Math.min(1, delta * 1.4));
        AssetCache.customSkyHorizonUniform.value.lerp(_tmpSkyHorizon.setHex(targetHorizonHex), Math.min(1, delta * 1.4));

        if (eromangaIceMesh) {
          const inColdSA = isAustraliaContinent && !calderaMonsoon.insideCaldera && (curAuState === 'sa' || inPolarSouth);
          const showWinterIce =
            !isDesertOasisSector &&
            !inTropicalWA &&
            !calderaMonsoon.insideCaldera &&
            (isAustraliaContinent || curContinent === 'antarctica') &&
            getEromangaSectorHasOceanAt(playerPosRef.current.x, playerPosRef.current.z) &&
            (weather.temperatureC <= (inColdSA ? 11.5 : 7.2) ||
              (weather.frostAmount ?? 0) > (inColdSA ? 0.08 : 0.14));
          eromangaIceMesh.visible = showWinterIce;
          if (showWinterIce) {
            const pX = playerPosRef.current.x;
            const pZ = playerPosRef.current.z;
            for (let i = 0; i < ICE_PLATE_COUNT; i++) {
              const s = icePlateSeeds[i];
              const ix = pX + s.dx + Math.sin(time * 0.12 + s.phase) * 2.5;
              const iz = pZ + s.dz + Math.cos(time * 0.1 + s.phase) * 2.5;
              const groundY = RealTerrainDEM.getTerrainHeight(ix, iz);
              const waterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(ix, iz);
              if (groundY < waterY - 0.18) {
                icePlateDummy.position.set(ix, waterY + 0.02 + Math.sin(time * 1.6 + s.phase) * 0.018, iz);
                icePlateDummy.rotation.set(
                  Math.sin(time * 1.1 + s.phase) * 0.03,
                  s.ry + time * 0.03,
                  Math.cos(time * 1.2 + s.phase) * 0.03
                );
                icePlateDummy.scale.set(s.sx, 1.0, s.sz);
              } else {
                icePlateDummy.position.set(ix, groundY - 4.0, iz);
                icePlateDummy.scale.set(0.001, 0.001, 0.001);
              }
              icePlateDummy.updateMatrix();
              eromangaIceMesh.setMatrixAt(i, icePlateDummy.matrix);
            }
            eromangaIceMesh.instanceMatrix.needsUpdate = true;
          }
        }
        if (whitsundayAshGeo && ashPositions) {
          const posAttr = whitsundayAshGeo.getAttribute('position') as THREE.BufferAttribute;
          const windRad = ((weather.windDirectionDeg ?? 135) * Math.PI) / 180;
          const driftX = -Math.sin(windRad) * 0.55 - 0.25;
          const driftZ = Math.cos(windRad) * 0.55;
          for (let i = 0; i < ASH_COUNT; i++) {
            const s = ashSeeds[i];
            const cycle = (s.phase + time * 0.022) % 1.0;
            const rise = cycle * 190.0;
            const spread = 1.0 + cycle * 2.4;
            ashPositions[i * 3] = s.cx + s.jitterX * spread + driftX * rise;
            ashPositions[i * 3 + 1] = s.baseY + rise;
            ashPositions[i * 3 + 2] = s.cz + s.jitterZ * spread + driftZ * rise;
          }
          posAttr.needsUpdate = true;
        }
      } else {
        const isPolarRegion =
          activeRegion === 'flat_rocks_victoria' ||
          activeRegion === 'pleistocene_ice_age' ||
          activeRegion === 'north_panthalassa_beringia' ||
          activeRegion.includes('antarct');
        const targetFlatAurora =
          isPolarRegion &&
          (betaDayNightOn ||
            activeRegion === 'flat_rocks_victoria' ||
            activeRegion === 'antarctica_james_ross' ||
            activeRegion === 'north_panthalassa_beringia')
            ? 1.0
            : 0.0;
        AssetCache.polarAuroraUniform.value += (targetFlatAurora - AssetCache.polarAuroraUniform.value) * Math.min(1, delta * 1.5);
      }

      const kpgAshActive =
        isKpgCapableSite &&
        (isLostBasin ? getActiveAlbertaHorizon() === 'scollard_kpg' : true) &&
        getKpgAshCoalEnabled();
      AssetCache.kpgImpactEventUniform.value +=
        ((kpgAshActive ? 1.0 : 0.0) - AssetCache.kpgImpactEventUniform.value) * Math.min(1, delta * 2.4);
      if (kpgAshPoints && kpgAshGeo && kpgAshPositions) {
        kpgAshPoints.visible = kpgAshActive;
        if (kpgAshActive) {
          const pX = playerPosRef.current.x;
          const pY = playerPosRef.current.y;
          const pZ = playerPosRef.current.z;
          const posAttr = kpgAshGeo.getAttribute('position') as THREE.BufferAttribute;
          for (let i = 0; i < KPG_ASH_COUNT; i++) {
            const s = kpgAshSeeds[i];
            const fallProg = (s.phase + time * s.speed) % 1.0;
            kpgAshPositions[i * 3] = pX + s.dx + Math.sin(time * 0.45 + i) * 4.5;
            kpgAshPositions[i * 3 + 1] = pY + 34.0 - fallProg * 42.0;
            kpgAshPositions[i * 3 + 2] = pZ + s.dz + Math.cos(time * 0.4 + i) * 4.5;
          }
          posAttr.needsUpdate = true;
        }
      }

      const camWaterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(camera.position.x, camera.position.z);
      const isCamUnderwater = camera.position.y < camWaterY - 0.1;

      const surfaceFogDensity =
        ((weather.fogDensity ??
          (weather.isFoggy
            ? 0.0054
            : weather.isStormy
              ? 0.0028
              : weather.isRaining || weather.isSnowing
                ? 0.0021
                : 0.00115)) *
          (kpgAshActive ? 1.55 : 1.0)) /
        THREE.MathUtils.clamp(appliedRenderDist, 0.72, 1.38);
      const targetFogDensity = isCamUnderwater
        ? activeRegion === 'solomon_islands'
          ? 0.022
          : 0.015
        : surfaceFogDensity;
      sceneFog.density = THREE.MathUtils.damp(
        sceneFog.density,
        targetFogDensity,
        isCamUnderwater ? 6.5 : 3.0,
        delta
      );

      const cloudFrac = weather.cloudCover / 100;
      const horizonClearBase =
        AssetCache.customSkyWeightUniform.value > 0.5
          ? fogColorClear.copy(AssetCache.customSkyHorizonUniform.value)
          : fogColorClear;
      if (weather.seasonId === 'monsoon') {
        fogColorTarget.lerpColors(fogColorOvercast, fogColorMonsoon, Math.min(1, cloudFrac * 0.95));
      } else if (weather.seasonId === 'summer' && !weather.isStormy) {
        fogColorTarget.lerpColors(horizonClearBase, fogColorSummerHaze, 0.35);
      } else if (weather.seasonId === 'cool_wet') {
        fogColorTarget.lerpColors(fogColorCoolFog, fogColorOvercast, cloudFrac * 0.6);
      } else {
        fogColorTarget.lerpColors(horizonClearBase, fogColorOvercast, cloudFrac * 0.72);
      }
      if (geoAtmos.fogTintHex !== null) {
        _tmpGeoTintColor.setHex(geoAtmos.fogTintHex);
        fogColorTarget.lerp(_tmpGeoTintColor, 0.32);
      }
      if (kpgAshActive) {
        fogColorTarget.lerp(_tmpKpgAshFogColor, 0.58);
      }
      const calSolar = WorldCalendar.getDate();
      const todHours = WorldCalendar.getTimeOfDayHours();
      // Drive seasonal solar arc from authentic Cretaceous paleolatitude
      let paleoLatDeg = eraSpec.originLat;
      if (activeRegion === 'lost_basin') {
        const albHor = getActiveAlbertaHorizon();
        paleoLatDeg = albHor === 'horseshoe_canyon' || albHor === 'scollard_kpg' ? 62.5 : 58.0;
      } else if (activeRegion === 'kem_kem') {
        paleoLatDeg = 18.8;
      } else if (activeRegion === 'eromanga_winton') {
        const cont = classifyUnifiedContinentRegion(playerPosRef.current.x, playerPosRef.current.z);
        const auSt = cont === 'australia_png' ? classifyEromangaState(playerPosRef.current.x, playerPosRef.current.z) : null;
        paleoLatDeg =
          cont === 'antarctica' || auSt === 'vic' || auSt === 'tas'
            ? -75.0
            : auSt === 'wa'
              ? -32.0
              : -51.8;
      } else if (activeRegion === 'flat_rocks_victoria') {
        paleoLatDeg = -75.0;
      } else if (activeRegion === 'laramidia_cedar_mountain') {
        paleoLatDeg = getLaramidiaSlice() === 'coahuila_pen_84ma' ? 29.0 : 39.0;
      } else if (activeRegion === 'zealandia') {
        paleoLatDeg = -70.0;
      }
      const calDayOfYear = (calSolar.month - 1) * 30 + calSolar.dayOfMonth;
      const declDeg = 23.44 * Math.sin(((calDayOfYear - 80) / 360) * Math.PI * 2);
      const latRad = (paleoLatDeg * Math.PI) / 180;
      const decRad = (declDeg * Math.PI) / 180;
      const hourAngleRad = ((todHours - 12.0) / 12.0) * Math.PI;
      const rawSinElev =
        Math.sin(latRad) * Math.sin(decRad) +
        Math.cos(latRad) * Math.cos(decRad) * Math.cos(hourAngleRad);
      const effSinElev = titleActive ? Math.max(0.36, rawSinElev) : rawSinElev;
      const skyElevY = THREE.MathUtils.clamp(effSinElev, -0.22, 0.98);
      const sunHorizScale = Math.sqrt(Math.max(0.02, 1.0 - skyElevY * skyElevY));
      const azSin = -Math.sin(hourAngleRad);
      const azCos = Math.cos(latRad) * Math.sin(decRad) - Math.sin(latRad) * Math.cos(decRad) * Math.cos(hourAngleRad);
      const azLen = Math.hypot(azSin, azCos) || 1;
      sunDir
        .set((azSin / azLen) * sunHorizScale, skyElevY, (azCos / azLen) * sunHorizScale)
        .normalize();
      AssetCache.sunDirectionUniform.value.copy(sunDir);

      // Clamp directional shadow caster pitch >= 10 degrees while letting sky dome drop smoothly below horizon
      const minShadowPitchSin = 0.17365; // sin(10 deg)
      _shadowSunDirScratch.copy(sunDir);
      if (_shadowSunDirScratch.y < minShadowPitchSin) {
        _shadowSunDirScratch.y = minShadowPitchSin;
        _shadowSunDirScratch.normalize();
      }

      // Sync single-source sky palettes per Cretaceous sub-slice & Zealandia polar twilight
      if (isLostBasin) {
        const albHor = getActiveAlbertaHorizon();
        const zHex = kpgAshActive
          ? toHexNumber(alberta_kpgPalette.uSkyZenith)
          : albHor === 'horseshoe_canyon'
            ? toHexNumber(alberta_hcfPalette.uSkyZenith)
            : toHexNumber(dinosaur_parkPalette.uSkyZenith);
        const hHex = kpgAshActive
          ? toHexNumber(alberta_kpgPalette.uSkyHorizon)
          : albHor === 'horseshoe_canyon'
            ? toHexNumber(alberta_hcfPalette.uSkyHorizon)
            : toHexNumber(dinosaur_parkPalette.uSkyHorizon);
        AssetCache.customSkyZenithUniform.value.lerp(_tmpSkyZenith.setHex(zHex), Math.min(1, delta * 2.0));
        AssetCache.customSkyHorizonUniform.value.lerp(_tmpSkyHorizon.setHex(hHex), Math.min(1, delta * 2.0));
      } else if (activeRegion === 'laramidia_cedar_mountain') {
        const isCoah = getLaramidiaSlice() === 'coahuila_pen_84ma';
        AssetCache.customSkyZenithUniform.value.lerp(
          _tmpSkyZenith.setHex(toHexNumber(isCoah ? coahuilaPalette.uSkyZenith : cedar_mountainPalette.uSkyZenith)),
          Math.min(1, delta * 2.0)
        );
        AssetCache.customSkyHorizonUniform.value.lerp(
          _tmpSkyHorizon.setHex(toHexNumber(isCoah ? coahuilaPalette.uSkyHorizon : cedar_mountainPalette.uSkyHorizon)),
          Math.min(1, delta * 2.0)
        );
      } else if (activeRegion === 'zealandia') {
        const polarWinterMix = THREE.MathUtils.clamp(
          THREE.MathUtils.smoothstep(0.18 - rawSinElev, 0.0, 0.24) * 0.85 +
            (weather.seasonId === 'cool_wet' ? 0.35 : 0.0),
          0.0,
          1.0
        );
        _tmpSkyZenith
          .setHex(toHexNumber(zealandiaPalette.uSkyZenith))
          .lerp(_tmpNightFogTint.setHex(toHexNumber(zealandiaPalette.uSkyZenithWinter)), polarWinterMix);
        _tmpSkyHorizon
          .setHex(toHexNumber(zealandiaPalette.uSkyHorizon))
          .lerp(_tmpNightFogTint.setHex(toHexNumber(zealandiaPalette.uSkyHorizonWinter)), polarWinterMix);
        AssetCache.customSkyZenithUniform.value.lerp(_tmpSkyZenith, Math.min(1, delta * 1.8));
        AssetCache.customSkyHorizonUniform.value.lerp(_tmpSkyHorizon, Math.min(1, delta * 1.8));
      } else if (activeRegion === 'kem_kem') {
        AssetCache.customSkyZenithUniform.value.lerp(
          _tmpSkyZenith.setHex(toHexNumber(kem_kemPalette.uSkyZenith)),
          Math.min(1, delta * 2.0)
        );
        AssetCache.customSkyHorizonUniform.value.lerp(
          _tmpSkyHorizon.setHex(toHexNumber(kem_kemPalette.uSkyHorizon)),
          Math.min(1, delta * 2.0)
        );
      }

      const dayStep = THREE.MathUtils.clamp((effSinElev + 0.08) / 0.30, 0.0, 1.0);
      const daylightFactor = titleActive
        ? 1.0
        : THREE.MathUtils.lerp(0.22, 1.0, dayStep * dayStep * (3.0 - 2.0 * dayStep));

      _tmpNightFogTint.setHex(
        isIceAge ? (weather.isSnowing ? 0x5c7388 : 0x0b1f2c) : isCutler ? 0x0b0e18 : 0x161f2e
      );
      AssetCache.daylightUniform.value = daylightFactor;
      if (daylightFactor < 0.99) {
        fogColorTarget.lerp(_tmpNightFogTint, (1.0 - daylightFactor) * 0.92);
      }
      if (titleActive) {
        fogColorTarget.lerp(_titleGoldenMist, 0.24);
      }
      if (isCamUnderwater) {
        // Deep blue-teal pelagic exponential fog underwater (deeper Ontong Java abyssal teal in Solomon Sea)
        const underwaterDepth = Math.max(0, camWaterY - camera.position.y);
        const abyssalMix = Math.min(1, underwaterDepth / 34);
        _tmpPelagicShallow.setHex(activeRegion === 'solomon_islands' ? 0x06465e : 0x0a495c);
        _tmpPelagicDeep.setHex(activeRegion === 'solomon_islands' ? 0x032234 : 0x052938);
        _tmpPelagicShallow.lerp(_tmpPelagicDeep, abyssalMix);
        fogColorTarget.lerp(_tmpPelagicShallow, 0.96);
      }
      sceneFog.color.lerp(fogColorTarget, Math.min(1, delta * (isCamUnderwater ? 6.5 : 2.6)));
      AssetCache.fogColorUniform.value.copy(sceneFog.color);

      const flash = Math.max(weather.lightningFlash ?? 0, calderaMonsoon.lightningFlash);
      const baseSunIntensity =
        (effIsStormy
          ? isIceAge ? 1.25 : 1.05
          : effIsRaining || weather.isSnowing
            ? 1.55
            : weather.seasonId === 'summer'
              ? 2.95 - cloudFrac * 0.65
              : 2.70 - cloudFrac * 0.72) *
        daylightFactor *
        (kpgAshActive ? 0.78 : 1.0) *
        (titleActive ? 1.12 : 1.0);
      sunLight.intensity = THREE.MathUtils.damp(sunLight.intensity, baseSunIntensity, 2.5, delta) + flash * 3.2;
      hemiLight.intensity =
        THREE.MathUtils.damp(
          hemiLight.intensity,
          (effIsStormy ? (isIceAge ? 0.88 : 0.65) : effIsRaining ? 0.78 : isIceAge ? 1.02 : 0.95) *
            THREE.MathUtils.lerp(isIceAge ? 0.42 : 0.32, 1.0, daylightFactor),
          2.5,
          delta
        ) +
        flash * 1.4;

      _tmpSunColorTarget.copy(
        effIsStormy || flash > 0.1
          ? sunColorStorm
          : weather.seasonId === 'summer' || calderaMonsoon.insideCaldera
            ? sunColorSummer
            : sunColorWarm
      );
      if (geoAtmos.sunWarmthHex !== null) {
        _tmpGeoTintColor.setHex(geoAtmos.sunWarmthHex);
        _tmpSunColorTarget.lerp(_tmpGeoTintColor, 0.35);
      }
      if (kpgAshActive) {
        _tmpSunColorTarget.lerp(_tmpKpgAshSunColor, 0.48);
      }
      if (titleActive) {
        _tmpSunColorTarget.lerp(_titleGoldenSun, 0.38);
      }
      sunLight.color.lerp(_tmpSunColorTarget, Math.min(1, delta * 3.0));

      // Animate Lost Basin crash site propeller/beacon/smoke OR Ice Age/Expedition basecamp fire & lantern
      if (eraSpec.shader.basecampKind === 'crash_site') {
        const windSpin = Math.max(0.35, weather.windSpeedKmh / 22.0);
        crashRig.propeller.rotation.z += delta * (0.45 * windSpin + Math.sin(time * 0.7) * 0.25);
        crashRig.beaconLight.intensity = 2.0 + Math.pow(Math.max(0, Math.sin(time * 3.8)), 6.0) * 8.0;
        crashRig.updateSmoke(delta, time);
      } else if (eraSpec.shader.basecampKind === 'ice_outpost') {
        // Warm crackling Glacial Outpost campfire glow + animated flame flicker
        crashRig.beaconLight.intensity =
          (daylightFactor < 0.65 ? 7.8 : 4.2) + Math.sin(time * 9.5) * 0.75 + Math.cos(time * 15.2) * 0.35;
        crashRig.updateSmoke(delta, time);
      } else {
        crashRig.beaconLight.intensity =
          (daylightFactor < 0.65 ? 5.2 : 1.6) + Math.sin(time * 5.2) * 0.35;
      }

      // Player Movement vs Vehicle Mode
      const currentVehId = vehicleController.currentVehicleId;
      const inVehicle = !titleActive && !!currentVehId;
      // Keep explorer visible during active play, hidden during live 3D Start Menu sweep
      playerAvatar.visible = !titleActive;
      let activeVehSpeedKmh = 0;

      // Cold & Campfire/Vehicle Warmth Synergy (Ice Age blizzards chill stamina regen until warmed!)
      _allActiveCampfiresScratch.length = 0;
      const craftCampfires = craftingSystem.getActiveCampfires();
      for (let f = 0; f < craftCampfires.length; f++) {
        _allActiveCampfiresScratch.push(craftCampfires[f]);
      }
      const builtCampfires = baseBuilder.getActiveCampfires();
      for (let f = 0; f < builtCampfires.length; f++) {
        _allActiveCampfiresScratch.push(builtCampfires[f]);
      }
      const allActiveCampfires = _allActiveCampfiresScratch;
      let nearAnyCampfire =
        isIceAge && Math.hypot(playerPosRef.current.x - -2.5, playerPosRef.current.z - -1.5) <= 11.5;
      if (!nearAnyCampfire) {
        for (let f = 0; f < allActiveCampfires.length; f++) {
          const cf = allActiveCampfires[f];
          if (Math.hypot(cf.x - playerPosRef.current.x, cf.z - playerPosRef.current.z) <= 11.5) {
            nearAnyCampfire = true;
            break;
          }
        }
      }
      const warmthSource: ThermalStatus['warmthSource'] = inVehicle
        ? 'vehicle'
        : nearAnyCampfire
          ? 'campfire'
          : 'none';
      const rawCold =
        isIceAge || weather.temperatureC <= 0
          ? THREE.MathUtils.clamp(
              (-weather.temperatureC / 14.0) * 0.72 +
                (weather.isSnowing ? 0.32 : 0) +
                (weather.windSpeedKmh > 26 ? 0.16 : 0),
              0,
              1
            )
          : 0;
      const chillLevel = warmthSource !== 'none' ? 0 : rawCold;
      const isChilled = chillLevel > 0.22;
      const baseStaminaRegen =
        warmthSource !== 'none' && (isIceAge || weather.temperatureC <= 2)
          ? 1.35
          : isChilled
            ? THREE.MathUtils.lerp(0.62, 0.24, chillLevel)
            : 1.0;
      const staminaRegenMultiplier =
        baseStaminaRegen *
        (seatedStateRef.current ? 2.4 : 1.0) *
        (survivalSystem.isStaminaStewBuffActive() ? 1.45 : 1.0);
      _thermalStatusScratch.isChilled = isChilled;
      _thermalStatusScratch.chillLevel = chillLevel;
      _thermalStatusScratch.warmthSource = warmthSource;
      _thermalStatusScratch.tempC = weather.temperatureC;
      const thermalStatus = _thermalStatusScratch;

      let lastHorizontalSpeed = 0;

      const gp1 = gamepadCtrl.pollSlot(0, mouseSensitivityRef.current, invertYRef.current);
      if (gp1.connected && gp1.hasAnyActivity) {
        activeInputGlyph = gp1.glyph;
        RealAudioEngine.init();
        MusicDirector.init();
      }
      if (!titleActive && !simPaused && gp1.connected) {
        if (gp1.pauseEdge) {
          if (renderer?.domElement && document.pointerLockElement === renderer.domElement) {
            document.exitPointerLock?.();
          }
          onPauseRequestRef.current?.();
        }
        if (gp1.mapEdge) {
          if (renderer?.domElement && document.pointerLockElement === renderer.domElement) {
            document.exitPointerLock?.();
          }
          (onOpenMapRequestRef.current ?? onOpenMapFallbackRef.current)?.();
        }
        if (gp1.buildToggleEdge && !inVehicle) {
          buildControlRef?.current?.toggleBuildMode();
        }
        if (gp1.dpadUpEdge && baseBuilder.isBuildMode) {
          buildControlRef?.current?.rotateBuildPiece();
        }
        if (gp1.dpadRightEdge && !baseBuilder.isBuildMode) {
          buildControlRef?.current?.toggleHeadlamp();
        }
        if (gp1.dpadLeftEdge && !baseBuilder.isBuildMode) {
          buildControlRef?.current?.toggleThermalVisor();
        }
        if (gp1.dpadDownEdge && !baseBuilder.isBuildMode) {
          buildControlRef?.current?.toggleReconDrone();
        }
        if (gp1.hotbarPrevEdge && !inVehicle && !baseBuilder.isBuildMode) {
          cycleGamepadHotbar(-1);
        }
        if (gp1.hotbarNextEdge && !inVehicle && !baseBuilder.isBuildMode) {
          cycleGamepadHotbar(1);
        }
        if (gp1.interactEdge) {
          window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE' }));
          window.setTimeout(() => window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyE' })), 100);
        }
        if (inVehicle && (Math.abs(gp1.lookX) > 0.01 || Math.abs(gp1.lookY) > 0.01)) {
          vehCamOrbitYaw -= gp1.lookX * delta * 2.2;
          playerPitchRef.current = THREE.MathUtils.clamp(playerPitchRef.current + gp1.lookY * delta * 1.6, -0.22, 0.72);
          lastVehOrbitInputTime = performance.now() * 0.001;
        }
      }

      if (photoModeActive || titleActive || simPaused) {
        // Freeze explorer/vehicle locomotion cleanly while Start Menu, Pause Menu, or Photo Mode free-cam is active
        lastHorizontalSpeed = 0;
      } else if (droneActive) {
        // Micro Recon Scout Drone free-flight (<=150m tether around player)
        lastHorizontalSpeed = 0;
        const cosDp = Math.cos(dronePitch);
        _droneFwd.set(Math.sin(droneYaw) * cosDp, Math.sin(dronePitch), Math.cos(droneYaw) * cosDp).normalize();
        _droneRight.set(Math.cos(droneYaw), 0, -Math.sin(droneYaw)).normalize();
        const dSpeed = (keys['ShiftLeft'] || keys['ShiftRight'] || gp1.sprintHeld ? 22.0 : 12.0) * delta;
        if (keys['KeyW'] || keys['ArrowUp'] || gp1.moveY > 0.2) dronePos.addScaledVector(_droneFwd, -dSpeed);
        if (keys['KeyS'] || keys['ArrowDown'] || gp1.moveY < -0.2) dronePos.addScaledVector(_droneFwd, dSpeed);
        if (keys['KeyA'] || keys['ArrowLeft'] || gp1.moveX < -0.2) dronePos.addScaledVector(_droneRight, -dSpeed);
        if (keys['KeyD'] || keys['ArrowRight'] || gp1.moveX > 0.2) dronePos.addScaledVector(_droneRight, dSpeed);
        if (keys['Space'] || gp1.jumpHeld) dronePos.y += dSpeed * 0.85;
        if (keys['ControlLeft'] || keys['KeyC'] || gp1.crouchHeld) dronePos.y -= dSpeed * 0.85;
        if (gp1.connected && (Math.abs(gp1.lookX) > 0.01 || Math.abs(gp1.lookY) > 0.01)) {
          droneYaw -= gp1.lookX * delta * 2.2;
          dronePitch = THREE.MathUtils.clamp(dronePitch - gp1.lookY * delta * 1.7, -0.85, 0.72);
        }
        const dGround = RealTerrainDEM.getTerrainHeight(dronePos.x, dronePos.z) + 0.65;
        if (dronePos.y < dGround) dronePos.y = dGround;
        const dxPlay = dronePos.x - playerPosRef.current.x;
        const dyPlay = dronePos.y - playerPosRef.current.y;
        const dzPlay = dronePos.z - playerPosRef.current.z;
        const dPlayerDist = Math.hypot(dxPlay, dyPlay, dzPlay);
        if (dPlayerDist > 150.0) {
          const clampScale = 150.0 / dPlayerDist;
          dronePos.set(
            playerPosRef.current.x + dxPlay * clampScale,
            playerPosRef.current.y + dyPlay * clampScale,
            playerPosRef.current.z + dzPlay * clampScale
          );
        }
        reconDroneGroup.visible = true;
        reconDroneGroup.position.copy(dronePos);
        reconDroneGroup.rotation.set(0, droneYaw, 0);
        reconRotorMesh.rotation.y += delta * 24.0;
        playerModel.update(delta, {
          movedDist: 0,
          horizontalSpeed: 0,
          isSprinting: false,
          isCrouching: false,
          isAirborne: false,
          isScanning: false,
          isMining: false,
          activeTool: 'bio_scanner',
          torchLit: survivalSystem.isTorchLit(),
          parkaEquipped: survivalSystem.isParkaActive(),
        });
      } else if (inVehicle) {
        seatedStateRef.current = null;
        playerStepTimer = 0.08;
        playerVelY = 0;
        swimVelY = 0;
        isAirborne = false;
        isSwimming = false;
        isUnderwater = false;
        if (isPlayerSwimmingRef) isPlayerSwimmingRef.current = false;
        playerSlopePhysics.reset();
        lastFacingSlope = 0;
        lastScreeSliding = false;
        const driveKeys = gp1.connected && gp1.hasAnyActivity
          ? {
              ...keys,
              KeyW: Boolean(keys['KeyW'] || gp1.throttleValue > 0.25 || gp1.moveY > 0.35),
              KeyS: Boolean(keys['KeyS'] || gp1.brakeValue > 0.25 || gp1.moveY < -0.35),
              KeyA: Boolean(keys['KeyA'] || gp1.moveX < -0.25),
              KeyD: Boolean(keys['KeyD'] || gp1.moveX > 0.25),
              ShiftLeft: Boolean(keys['ShiftLeft'] || gp1.sprintHeld),
              Space: Boolean(keys['Space'] || gp1.jumpHeld),
              ControlLeft: Boolean(keys['ControlLeft'] || gp1.crouchHeld),
            }
          : keys;
        const vehUpdate = vehicleController.update(delta, driveKeys);
        const activeVeh = vehicleController.vehicles.get(currentVehId!);
        if (activeVeh) {
          // Ensure playerAvatar remains parented cleanly inside the active vehicle's seatSocket
          if (playerAvatar.parent !== activeVeh.seatSocket) {
            activeVeh.seatSocket.add(playerAvatar);
            playerAvatar.position.set(0, 0, 0);
            playerAvatar.rotation.set(0, 0, 0);
            playerAvatar.scale.set(1, 1, 1);
          }

          activeVehSpeedKmh = activeVeh.speedKmh;
          // Ground vehicles (dirtbike / 4x4 rover) separate physically from dinosaurs by mass, provoke combat & re-clamp
          if (activeVeh.type !== 'bush_helicopter' && activeVeh.type !== 'bush_plane') {
            const vRad = vehicleController.getVehicleCollisionRadius(activeVeh.type);
            const vMass = vehicleController.getVehicleMass(activeVeh.type);
            _hitVehicleCreaturesScratch.length = 0;
            const bumpedDino = CollisionSystem.resolveEntityVsCreatures(
              activeVeh.position,
              vRad,
              vMass,
              spawner.getActiveCreatures(),
              2,
              undefined,
              _hitVehicleCreaturesScratch
            );
            if (bumpedDino) {
              const ramRes = spawner.handleVehicleCreatureCollision(
                activeVeh.type,
                activeVeh.position,
                activeVeh.speedKmh,
                playerPosRef.current,
                _hitVehicleCreaturesScratch,
                _emitCombatDustCb,
                _triggerCamShakeCb
              );
              if (ramRes.killedXp > 0) {
                xpRef.current += ramRes.killedXp;
              }
              CollisionSystem.resolveStaticCollisions(activeVeh.position, vRad, 2, activeVeh.id);
              activeVeh.position.y = RealTerrainDEM.getTerrainHeight(activeVeh.position.x, activeVeh.position.z);
              activeVeh.velocity.multiplyScalar(0.5);
              activeVeh.rootGroup.position.copy(activeVeh.position);
            }
            // Deep-mud slight traction drag + knobby tire trackway & mud-splatter cubes!
            const vehTraction = MudTrackSystem.getMudTractionMultiplier(activeVeh.position.x, activeVeh.position.z);
            if (vehTraction < 0.99) {
              const drag = Math.exp(-(1.0 - vehTraction) * 2.2 * delta);
              activeVeh.velocity.x *= drag;
              activeVeh.velocity.z *= drag;
            }
            MudTrackSystem.trackEntityMovement(
              activeVeh.id,
              activeVeh.position.x,
              activeVeh.position.y,
              activeVeh.position.z,
              activeVeh.rotation.y,
              'tire',
              activeVeh.name,
              0.72,
              activeVeh.type === 'dirtbike' ? 0.28 : 0.46,
              0.80,
              activeVeh.type === 'dirtbike' ? 0.0 : 0.78,
              activeVeh.speedKmh / 3.6
            );

            // Driving a Dirtbike or 4x4 Rover into any river channel or elevated pond sends splash pings!
            vehSplashTimer = Math.max(0, vehSplashTimer - delta);
            const vehWaterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(activeVeh.position.x, activeVeh.position.z);
            if (activeVeh.position.y <= vehWaterY + 0.25 && activeVeh.speedKmh > 2.0 && vehSplashTimer <= 0) {
              waterEvents.emitSplash(
                activeVeh.position.x,
                activeVeh.position.z,
                Math.min(2.2, 0.78 + activeVeh.speedKmh * 0.055),
                'vehicle',
                playerPosRef.current,
                activeVeh.id
              );
              vehSplashTimer = 0.16;
            }
          }
          playerPosRef.current.copy(activeVeh.position);
          // Side yaw for compass & forward direction = vehicle heading + PI (since camera sits at +sin(yaw), +cos(yaw)!)
          playerYawRef.current = activeVeh.rotation.y + Math.PI;

          // Smoothly recenter manual mouse orbit directly behind the rear bumper/tailgate while driving!
          const nowSec = performance.now() * 0.001;
          if (Math.abs(vehUpdate.signedSpeedMs) > 0.55 && !isMouseDown && nowSec - lastVehOrbitInputTime > 0.85) {
            vehCamOrbitYaw = THREE.MathUtils.damp(vehCamOrbitYaw, 0, 3.8, delta);
          }

          // Animate seated explorer pose on Dirtbike / inside Land Cruiser 4x4 Rover / Helicopter / Skiff!
          playerModel.update(delta, {
            movedDist: 0,
            horizontalSpeed: activeVeh.speedKmh / 3.6,
            isSprinting: activeVeh.isTurbo,
            isAirborne: false,
            isScanning: false,
            isMining: false,
            torchLit: survivalSystem.isTorchLit(),
            parkaEquipped: survivalSystem.isParkaActive(),
            vehiclePose: {
              type: activeVeh.type === 'bush_plane' ? 'bush_helicopter' : activeVeh.type,
              steer: activeVeh.steerInput,
              speedKmh: activeVeh.speedKmh,
            },
          });
          mineTriggerQueued = false;
        }
      } else if (p1MountedCreatureId) {
        const mountedEntry = spawner.getActiveCreatures().find((c) => c.state.id === p1MountedCreatureId && !c.state.isDead);
        if (!mountedEntry) {
          dismountPlayerFromCreature();
        } else {
          const mState = mountedEntry.state;
          const mRig = mountedEntry.rig;
          const mMotion = (mountedEntry as any).motion ?? { horizontalSpeed: 0, stridePhase: 0 };
          const mSeatY = getCreatureSeatHeight(mState);
          if (playerAvatar.parent !== mRig.rootGroup) {
            mRig.rootGroup.add(playerAvatar);
            playerAvatar.position.set(0, mSeatY + 0.08, 0.28);
            playerAvatar.rotation.set(0, 0, 0);
            playerAvatar.scale.set(1, 1, 1);
          }
          let throttle = 0;
          let steer = 0;
          if (keys['KeyW'] || (!isSplitActive && keys['ArrowUp']) || gp1.moveY > 0.15) throttle += 1;
          if (keys['KeyS'] || (!isSplitActive && keys['ArrowDown']) || gp1.moveY < -0.15) throttle -= 0.55;
          if (keys['KeyA'] || (!isSplitActive && keys['ArrowLeft']) || gp1.moveX < -0.15) steer += 1;
          if (keys['KeyD'] || (!isSplitActive && keys['ArrowRight']) || gp1.moveX > 0.15) steer -= 1;
          const mountSprint = Boolean(keys['ShiftLeft'] || gp1.sprintHeld) && staminaRef.current > 4;
          if (mountSprint && Math.abs(throttle) > 0.1) {
            staminaRef.current = Math.max(0, staminaRef.current - delta * 8.5);
          } else {
            staminaRef.current = Math.min(maxStamina, staminaRef.current + delta * 14.0);
          }
          mState.rotationY += steer * delta * (mState.species.habitat === 'aerial' ? 1.9 : 2.15);
          const isFlyerMount = mState.species.habitat === 'aerial';
          const sizeScale = THREE.MathUtils.clamp(mState.species.lengthMeters / 6.0, 0.75, 1.45);
          const baseMountSpeed = isFlyerMount ? 16.5 : 8.5 * sizeScale;
          const moveSpeed = throttle * baseMountSpeed * (mountSprint ? 1.55 : 1.0);
          if (Math.abs(moveSpeed) > 0.05) {
            mState.position.x += Math.sin(mState.rotationY) * moveSpeed * delta;
            mState.position.z += Math.cos(mState.rotationY) * moveSpeed * delta;
          }
          const groundMountY = RealTerrainDEM.getFootprintHeight(mState.position.x, mState.position.z, 0.55);
          if (isFlyerMount) {
            if (keys['Space'] || gp1.jumpHeld) mountedDinoFlyAlt = Math.max(mountedDinoFlyAlt, groundMountY + 1.5) + 11.0 * delta;
            else if (keys['ControlLeft'] || gp1.crouchHeld) mountedDinoFlyAlt -= 11.0 * delta;
            mountedDinoFlyAlt = THREE.MathUtils.clamp(mountedDinoFlyAlt, groundMountY, groundMountY + 55.0);
            mState.position.y = mountedDinoFlyAlt;
          } else {
            mState.position.y = groundMountY;
          }
          const isMovingNow = Math.abs(moveSpeed) > 0.35;
          mState.currentAnimation = isFlyerMount && mState.position.y > groundMountY + 0.65
            ? 'fly'
            : isMovingNow
              ? mountSprint
                ? 'trot'
                : 'walk'
              : 'idle';
          mMotion.horizontalSpeed = Math.abs(moveSpeed);
          mMotion.stridePhase += delta * (isMovingNow ? (mountSprint ? 12.0 : 7.5) : 1.5);
          prevMountedDinoWasMoving = isMovingNow;
          void prevMountedDinoWasMoving;
          mRig.rootGroup.position.copy(mState.position);
          mRig.rootGroup.rotation.y = mState.rotationY;
          playerPosRef.current.set(
            mState.position.x + Math.sin(mState.rotationY) * 0.28,
            mState.position.y + mSeatY,
            mState.position.z + Math.cos(mState.rotationY) * 0.28
          );
          if (gp1.connected && (Math.abs(gp1.lookX) > 0.01 || Math.abs(gp1.lookY) > 0.01)) {
            playerYawRef.current -= gp1.lookX * delta * 2.2;
            playerPitchRef.current = THREE.MathUtils.clamp(playerPitchRef.current + gp1.lookY * delta * 1.6, -0.22, 0.72);
          } else if (isMovingNow && !isMouseDown) {
            playerYawRef.current = THREE.MathUtils.damp(playerYawRef.current, mState.rotationY + Math.PI, 3.2, delta);
          }
          playerModel.update(delta, {
            movedDist: 0,
            horizontalSpeed: Math.abs(moveSpeed),
            isSprinting: mountSprint,
            isAirborne: false,
            isScanning: false,
            isMining: false,
            torchLit: survivalSystem.isTorchLit(),
            parkaEquipped: survivalSystem.isParkaActive(),
            vehiclePose: {
              type: 'dirtbike',
              steer: -steer,
              speedKmh: Math.round(Math.abs(moveSpeed) * 3.6),
            },
          });
          lastHorizontalSpeed = Math.abs(moveSpeed);
        }
      } else {
        const prevX = playerPosRef.current.x;
        const prevZ = playerPosRef.current.z;

        let moveX = 0;
        let moveZ = 0;
        if (keys['KeyW'] || (!isSplitActive && keys['ArrowUp'])) moveZ -= 1;
        if (keys['KeyS'] || (!isSplitActive && keys['ArrowDown'])) moveZ += 1;
        if (keys['KeyA'] || (!isSplitActive && keys['ArrowLeft'])) moveX -= 1;
        if (keys['KeyD'] || (!isSplitActive && keys['ArrowRight'])) moveX += 1;

        // Blend mobile/tablet touch virtual joystick, camera orbit, and tap actions + Pad 0 Gamepad
        let touchSprint = false;
        if (touchInputRef?.current) {
          const ti = touchInputRef.current;
          if (Math.abs(ti.moveX) > 0.08 || Math.abs(ti.moveY) > 0.08) {
            moveX += ti.moveX;
            moveZ -= ti.moveY;
          }
          touchSprint = ti.sprint || (ti.sprintToggle && (Math.abs(ti.moveX) > 0.08 || Math.abs(ti.moveY) > 0.08));
          if (ti.crouchTogglePulse) {
            ti.crouchTogglePulse = false;
            touchCrouchToggle = !touchCrouchToggle;
          }
          if (ti.lookDeltaX !== 0 || ti.lookDeltaY !== 0) {
            playerYawRef.current -= ti.lookDeltaX * 0.0055 * mouseSensitivityRef.current;
            const minPitch = isSwimming ? -0.58 : -0.25;
            const ySign = invertYRef.current ? -1 : 1;
            playerPitchRef.current = THREE.MathUtils.clamp(
              playerPitchRef.current + ti.lookDeltaY * 0.0042 * mouseSensitivityRef.current * ySign,
              minPitch,
              0.80
            );
            ti.lookDeltaX = 0;
            ti.lookDeltaY = 0;
          }
          if (ti.jumpHeld && !isSwimming && !isAirborne) {
            playerVelY = 6.8;
            isAirborne = true;
          }
          if (ti.scanPulse) {
            ti.scanPulse = false;
            activeToolRef.current = 'bio_scanner';
            isScanningRef.current = true;
            scanProgressRef.current = Math.max(scanProgressRef.current, 0.72);
            RealAudioEngine.init();
          }
          if (ti.swingPulse) {
            ti.swingPulse = false;
            RealAudioEngine.init();
            performActiveToolAction();
          }
          if (ti.gatherPulse) {
            ti.gatherPulse = false;
            RealAudioEngine.init();
            window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE' }));
            window.setTimeout(() => window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyE' })), 120);
          }
          if (ti.fireEdge) {
            ti.fireEdge = false;
            RealAudioEngine.init();
            if (!baseBuilder.isBuildMode && !isKnockedOutRef.current) {
              if (activeToolRef.current === 'wood_bow') {
                isDrawingBow = true;
                bowDrawCharge = 0.08;
                RealAudioEngine.playAction('bow_draw', 0);
              } else {
                performActiveToolAction();
              }
            } else if (baseBuilder.isBuildMode) {
              performActiveToolAction();
            }
          }
          if (ti.fireReleaseEdge) {
            ti.fireReleaseEdge = false;
            if (isDrawingBow) {
              isDrawingBow = false;
              const power = bowDrawCharge;
              bowDrawCharge = 0;
              if (!baseBuilder.isBuildMode && activeToolRef.current === 'wood_bow') {
                camera.getWorldDirection(_camDirScratch);
                const eyeOrigin = playerPosRef.current.clone();
                eyeOrigin.y += isCrouching ? 1.24 : 1.56;
                const res = weaponSystem.fireBowArrow(eyeOrigin, _camDirScratch, power, isCrouching, baseBuilder.freeBuild);
                if (!res.fired && res.reason) showActionToast(res.reason, 'warn', 2.2);
                else if (res.fired) {
                  mpManager.broadcastFire('wood_bow', eyeOrigin, _camDirScratch, power);
                  reloadWindowUntilMs = performance.now() + 1200;
                  fxManager.triggerCameraShake(0.08);
                  tryHuntAquaticPreyAlongAim(26.0, 'Bow-fished');
                }
              }
            }
          }
        }

        let gamepadSprint = false;
        if (gp1.connected) {
          if (Math.abs(gp1.moveX) > 0.02 || Math.abs(gp1.moveY) > 0.02) {
            moveX += gp1.moveX;
            moveZ -= gp1.moveY;
          }
          gamepadSprint = gp1.sprintHeld && (Math.abs(gp1.moveX) > 0.1 || Math.abs(gp1.moveY) > 0.1);
          if (Math.abs(gp1.lookX) > 0.01 || Math.abs(gp1.lookY) > 0.01) {
            playerYawRef.current -= gp1.lookX * delta * 2.45;
            const minPitch = isSwimming ? -0.58 : -0.25;
            playerPitchRef.current = THREE.MathUtils.clamp(playerPitchRef.current + gp1.lookY * delta * 1.85, minPitch, 0.80);
          }
          if (gp1.jumpEdge && !isSwimming && !isAirborne && !seatedStateRef.current) {
            playerVelY = 6.8;
            isAirborne = true;
          }
          if (gp1.crouchToggleEdge && !isSwimming && !isAirborne && !seatedStateRef.current) {
            gamepadCrouchToggle = !gamepadCrouchToggle;
          }
          if (!baseBuilder.isBuildMode && !isKnockedOutRef.current) {
            if (activeToolRef.current === 'tranq_rifle') isTranqAds = gp1.aimHeld;
            else if (activeToolRef.current === 'crystal_magnum_rifle') isMagnumAds = gp1.aimHeld;
            else if (activeToolRef.current === 'wood_spear' || activeToolRef.current === 'stone_spear') {
              if (gp1.aimHeld && !isAimingSpear) {
                isAimingSpear = true;
                spearAimCharge = 0.1;
              } else if (!gp1.aimHeld && isAimingSpear) {
                isAimingSpear = false;
                const charge = spearAimCharge;
                spearAimCharge = 0;
                const tier = activeToolRef.current === 'stone_spear' ? 'stone' : 'wood';
                camera.getWorldDirection(_camDirScratch);
                const eyeOrigin = playerPosRef.current.clone();
                eyeOrigin.y += isCrouching ? 1.28 : 1.62;
                const res = weaponSystem.throwSpear(tier, eyeOrigin, _camDirScratch, charge, isCrouching, baseBuilder.freeBuild);
                if (!res.fired && res.reason) showActionToast(res.reason, 'warn', 2.2);
                else if (res.fired) {
                  mpManager.broadcastFire(tier === 'stone' ? 'stone_spear' : 'wood_spear', eyeOrigin, _camDirScratch, charge);
                  fxManager.triggerCameraShake(0.14);
                  tryHuntAquaticPreyAlongAim(20.0, 'Harpooned');
                }
              }
            }
          }
          if (gp1.attackEdge) {
            if (!baseBuilder.isBuildMode && !isKnockedOutRef.current && activeToolRef.current === 'wood_bow') {
              isDrawingBow = true;
              bowDrawCharge = 0.08;
              RealAudioEngine.playAction('bow_draw', 0);
            } else {
              performActiveToolAction();
            }
          }
          if (gp1.attackReleaseEdge && isDrawingBow) {
            isDrawingBow = false;
            const power = bowDrawCharge;
            bowDrawCharge = 0;
            if (!baseBuilder.isBuildMode && activeToolRef.current === 'wood_bow') {
              camera.getWorldDirection(_camDirScratch);
              const eyeOrigin = playerPosRef.current.clone();
              eyeOrigin.y += isCrouching ? 1.24 : 1.56;
              const res = weaponSystem.fireBowArrow(eyeOrigin, _camDirScratch, power, isCrouching, baseBuilder.freeBuild);
              if (!res.fired && res.reason) showActionToast(res.reason, 'warn', 2.2);
              else if (res.fired) {
                mpManager.broadcastFire('wood_bow', eyeOrigin, _camDirScratch, power);
                reloadWindowUntilMs = performance.now() + 1200;
                fxManager.triggerCameraShake(0.08);
                tryHuntAquaticPreyAlongAim(26.0, 'Bow-fished');
              }
            }
          }
        } else {
          gamepadCrouchToggle = false;
        }

        const isMoving = Math.abs(moveX) > 0.01 || Math.abs(moveZ) > 0.01;
        if (seatedStateRef.current) {
          if (isMoving || keys['Space'] || gp1.jumpHeld || isKnockedOutRef.current) {
            const seat = seatedStateRef.current;
            seatedStateRef.current = null;
            playerPosRef.current.x = seat.standX;
            playerPosRef.current.z = seat.standZ;
          } else {
            const seat = seatedStateRef.current;
            playerPosRef.current.set(seat.seatX, seat.seatY, seat.seatZ);
            playerAvatar.rotation.y = seat.seatYaw;
            staminaRef.current = Math.min(maxStamina, staminaRef.current + delta * 18.0 * staminaRegenMultiplier);
          }
        }
        let inputDirX = 0;
        let inputDirZ = 0;
        if (isMoving && !seatedStateRef.current) {
          playerHasMovedSinceSpawn = true;
          const moveLen = Math.hypot(moveX, moveZ);
          if (moveLen > 1) {
            moveX /= moveLen;
            moveZ /= moveLen;
          }
          const sinYaw = Math.sin(playerYawRef.current);
          const cosYaw = Math.cos(playerYawRef.current);
          inputDirX = moveX * cosYaw + moveZ * sinYaw;
          inputDirZ = -moveX * sinYaw + moveZ * cosYaw;
        }

        isCrouching =
          !seatedStateRef.current &&
          !isSwimming &&
          !isAirborne &&
          !!(keys['ControlLeft'] || keys['ControlRight'] || touchCrouchToggle || gamepadCrouchToggle);
        const crouchSpeedMult = isCrouching ? 0.56 : 1.0;

        // Smooth directional-slope speed scaling, tangential cliff wall slide & loose-scree gravel slide
        const slopeStep = playerSlopePhysics.computeHorizontalStep(prevX, prevZ, {
          dt: delta,
          inputDirX,
          inputDirZ,
          isMovingInput: isMoving && !seatedStateRef.current,
          wantsSprint: (isSprintingRef.current || touchSprint || gamepadSprint) && !isCrouching && !isDrawingBow && !seatedStateRef.current,
          isKnockedOut: isKnockedOutRef.current,
          isAirborne,
          stamina: staminaRef.current,
          maxStamina,
          staminaRegenMultiplier,
        });

        staminaRef.current = slopeStep.stamina;
        const localPlayerWaterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(prevX, prevZ);
        const playerTraction =
          !isAirborne && !slopeStep.isScreeSliding && playerPosRef.current.y > localPlayerWaterY + 0.12
            ? Math.max(0.55, MudTrackSystem.getMudTractionMultiplier(prevX, prevZ))
            : playerPosRef.current.y <= localPlayerWaterY + 0.12
              ? 0.72
              : 1.0;
        const drawSlowMult = isDrawingBow ? 0.62 : 1.0;
        if (seatedStateRef.current) {
          _stepMoveDirScratch.dx = 0;
          _stepMoveDirScratch.dz = 0;
        } else {
          _stepMoveDirScratch.dx = slopeStep.dx * playerTraction * crouchSpeedMult * drawSlowMult;
          _stepMoveDirScratch.dz = slopeStep.dz * playerTraction * crouchSpeedMult * drawSlowMult;
        }
        const stepMoveDir = _stepMoveDirScratch;
        playerPosRef.current.x += stepMoveDir.dx;
        playerPosRef.current.z += stepMoveDir.dz;

        const isAimingActiveWeapon =
          !baseBuilder.isBuildMode &&
          ((isTranqAds && activeToolRef.current === 'tranq_rifle') ||
            (isDrawingBow && activeToolRef.current === 'wood_bow') ||
            (isAimingSpear &&
              (activeToolRef.current === 'wood_spear' || activeToolRef.current === 'stone_spear')));

        if (isAimingActiveWeapon && !isKnockedOutRef.current) {
          // Orient 3rd-person explorer directly along camera aim direction when aiming weapons!
          const aimHeading = playerYawRef.current + Math.PI;
          let diff = aimHeading - playerAvatar.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          playerAvatar.rotation.y += diff * Math.min(1, delta * 15.0);
        } else if (slopeStep.desiredHeading !== null && !isKnockedOutRef.current) {
          let diff = slopeStep.desiredHeading - playerAvatar.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const turnRate = slopeStep.isScreeSliding ? 8.5 : 12.0;
          playerAvatar.rotation.y += diff * Math.min(1, delta * turnRate);
        } else if (isScanningRef.current && !isKnockedOutRef.current) {
          // Turn explorer smoothly toward camera aim direction when Bio-Scanning
          const aimHeading = playerYawRef.current + Math.PI;
          let diff = aimHeading - playerAvatar.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          playerAvatar.rotation.y += diff * Math.min(1, delta * 10.0);
        }

        // Footstep, dry-slope gravel/dust puffs & Dynamic Water Splashes (WaterEventSystem)
        const isInRiver =
          playerPosRef.current.y <=
          AquaticBoundaryAI.getEffectiveWaterLevelAt(playerPosRef.current.x, playerPosRef.current.z) + 0.12;
        playerSplashTimer = Math.max(0, playerSplashTimer - delta);

        if (!isAirborne && slopeStep.emitSlopeDust && !isInRiver) {
          const stepLen = Math.hypot(slopeStep.dx, slopeStep.dz) || 1;
          fxManager.emitSlopeDust(
            playerPosRef.current,
            slopeStep.dx / stepLen,
            slopeStep.dz / stepLen,
            slopeStep.slopeDustIntensity
          );
        }

        // Apply decaying knockback velocity impulse from horn charges, bites, tail-club & stomp hits
        if (knockbackVelRef.current.lengthSq() > 0.01) {
          playerPosRef.current.x += knockbackVelRef.current.x * delta;
          playerPosRef.current.z += knockbackVelRef.current.y * delta;
          const dampK = Math.exp(-7.5 * delta);
          knockbackVelRef.current.multiplyScalar(dampK);
        }

        // Solid Collision Resolution (cliff sliding is already smoothly resolved tangentially by PlayerSlopePhysics):
        // 1. 3-pass solid world prop & parked vehicle push-out (hoodoos, boulders, trunks, crash plane, camp props)
        CollisionSystem.resolveStaticCollisions(playerPosRef.current, 0.45, 3, undefined, stepMoveDir);
        // 2. Mass-weighted separation against dual-circle dinosaur bodies (80 kg Explorer vs heavy solid dinosaurs)
        if (
          CollisionSystem.resolveEntityVsCreatures(
            playerPosRef.current,
            0.45,
            80,
            spawner.getActiveCreatures(),
            2,
            stepMoveDir
          )
        ) {
          // Final static pass so bumping a heavy dinosaur never pushes the player into an adjacent rock or hoodoo
          CollisionSystem.resolveStaticCollisions(playerPosRef.current, 0.45, 2, undefined, stepMoveDir);
        }
        // 3. Height-aware 2nd-story cabin wall collision
        baseBuilder.resolveUpperStoryWallCollisions(playerPosRef.current, 0.45);

        // Strict Triangle-Exact Ground-Sticking + Walkable Built Foundations/Stairs OR Deep-Water 3D Swimming!
        const px = playerPosRef.current.x;
        const pz = playerPosRef.current.z;
        const sn = RealTerrainDEM.sampleSurfaceNormal(px, pz, 0.9);
        const terrainFootY = RealTerrainDEM.getFootprintHeight(px, pz, 0.25);
        const localWaterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(px, pz);
        const baseBuilderFloorY = baseBuilder.getWalkableFloorHeight(px, pz, playerPosRef.current.y);
        const gateFloorY = gateSystem.getWalkableFloorHeight(px, pz, playerPosRef.current.y);
        const zealandiaDockFloorY =
          activeRegion === 'zealandia'
            ? getZealandiaDockSurfaceY(px, pz, localWaterY)
            : activeRegion === 'solomon_islands'
              ? getSolomonDockSurfaceY(px, pz, localWaterY)
              : null;
        let builtFloorY: number | null =
          baseBuilderFloorY !== null && gateFloorY !== null
            ? Math.max(baseBuilderFloorY, gateFloorY)
            : baseBuilderFloorY ?? gateFloorY;
        if (zealandiaDockFloorY !== null) {
          builtFloorY = builtFloorY !== null ? Math.max(builtFloorY, zealandiaDockFloorY) : zealandiaDockFloorY;
        }
        const footGroundY = builtFloorY !== null ? Math.max(terrainFootY, builtFloorY) : terrainFootY;
        const onBuiltDeck = builtFloorY !== null && footGroundY > terrainFootY + 0.04;
        const waterDepth = localWaterY - footGroundY;

        // Transition smoothly into 3D swimming when entering deep river channels or Bearpaw Sea (> 1.25m deep)
        if (!isSwimming && waterDepth > 1.25 && playerPosRef.current.y <= localWaterY - 0.65) {
          isSwimming = true;
          isAirborne = false;
          playerVelY = 0;
          swimVelY = 0;
          playerSlopePhysics.reset();
        } else if (isSwimming && waterDepth <= 0.92) {
          isSwimming = false;
          isUnderwater = false;
          swimVelY = 0;
        }
        if (isPlayerSwimmingRef) isPlayerSwimmingRef.current = isSwimming;

        const wasAirborneBeforeStep = isAirborne;
        const preLandVelY = playerVelY;
        if (isSwimming) {
          const surfaceSwimY = localWaterY - 1.12;
          const floorSwimY = footGroundY + 0.14;
          const wantsDive = !!(keys['ControlLeft'] || keys['ControlRight'] || touchInputRef?.current?.diveHeld);
          const wantsAscend = !!(keys['Space'] || touchInputRef?.current?.jumpHeld);

          if (wantsDive && !wantsAscend) {
            swimVelY = THREE.MathUtils.damp(swimVelY, -4.4, 9.0, delta);
          } else if (wantsAscend && !wantsDive) {
            swimVelY = THREE.MathUtils.damp(swimVelY, 4.6, 9.0, delta);
          } else {
            swimVelY = THREE.MathUtils.damp(swimVelY, 0, 7.5, delta);
          }

          playerPosRef.current.y = THREE.MathUtils.clamp(
            playerPosRef.current.y + swimVelY * delta,
            floorSwimY,
            surfaceSwimY
          );
          isUnderwater = playerPosRef.current.y < localWaterY - 1.46;
        } else if (grappleActive) {
          grappleTimer -= delta;
          const gx = grappleAnchor.x - playerPosRef.current.x;
          const gy = grappleAnchor.y - playerPosRef.current.y;
          const gz = grappleAnchor.z - playerPosRef.current.z;
          const gDist = Math.hypot(gx, gy, gz);
          if (gDist <= 2.1 || grappleTimer <= 0 || keys['Space']) {
            grappleActive = false;
            grappleLineMesh.visible = false;
            playerVelY = Math.max(playerVelY, 2.4);
          } else {
            const pull = Math.min(gDist, 23.0 * delta) / gDist;
            playerPosRef.current.x += gx * pull;
            playerPosRef.current.y += gy * pull;
            playerPosRef.current.z += gz * pull;
            const minTerrY = RealTerrainDEM.getTerrainHeight(playerPosRef.current.x, playerPosRef.current.z) + 0.15;
            if (playerPosRef.current.y < minTerrY) playerPosRef.current.y = minTerrY;
            playerVelY = 0;
            isAirborne = true;
            grappleLineMesh.visible = true;
            grappleLineCoords[0] = playerPosRef.current.x - Math.sin(playerYawRef.current) * 0.35;
            grappleLineCoords[1] = playerPosRef.current.y + 1.35;
            grappleLineCoords[2] = playerPosRef.current.z - Math.cos(playerYawRef.current) * 0.35;
            grappleLineCoords[3] = grappleAnchor.x;
            grappleLineCoords[4] = grappleAnchor.y;
            grappleLineCoords[5] = grappleAnchor.z;
            (grappleLineGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
          }
          isUnderwater = false;
        } else if (isAirborne) {
          playerVelY -= 19.6 * delta;
          playerPosRef.current.y += playerVelY * delta;
          if (playerPosRef.current.y <= footGroundY) {
            playerPosRef.current.y = footGroundY;
            playerVelY = 0;
            isAirborne = false;
          }
          isUnderwater = false;
        } else if (playerPosRef.current.y - footGroundY > 0.95) {
          isAirborne = true;
          playerVelY = -1.5;
          isUnderwater = false;
        } else {
          playerPosRef.current.y = footGroundY;
          isUnderwater = false;
        }
        playerAvatar.position.set(playerPosRef.current.x, playerPosRef.current.y, playerPosRef.current.z);

        // Oxygen management when diving underwater
        if (isUnderwater && !isKnockedOutRef.current) {
          oxygen = Math.max(0, oxygen - 10.5 * delta);
          if (oxygen <= 0) {
            healthRef.current = Math.max(0, healthRef.current - 6.5 * delta);
            damageFlashRef.current = Math.max(damageFlashRef.current, 0.35);
          }
        } else {
          oxygen = Math.min(100, oxygen + 28.0 * delta);
        }

        // Emit pooled Blockbench pixel-water splash rings when wading (0.45m–1.25m) or swimming at surface!
        const inWaterNow = waterDepth > 0.12 && playerPosRef.current.y <= localWaterY + 0.08;
        const isWadingWaist = waterDepth >= 0.45 && waterDepth <= 1.25 && !isSwimming;
        if (wasAirborneBeforeStep && !isAirborne && inWaterNow) {
          waterEvents.emitSplash(px, pz, 1.95, 'player', playerPosRef.current);
          playerSplashTimer = 0.24;
        } else if (inWaterNow && !isAirborne && !isUnderwater) {
          if (!wasPlayerInWater) {
            waterEvents.emitSplash(px, pz, slopeStep.sprintingActive ? 1.55 : 0.72, 'player', playerPosRef.current);
            playerSplashTimer = 0.22;
          } else if ((isMoving || isSwimming || isWadingWaist) && !isKnockedOutRef.current && playerSplashTimer <= 0) {
            const rippleStrength = isMoving
              ? slopeStep.sprintingActive
                ? 1.48
                : isWadingWaist
                  ? 0.65
                  : 0.52
              : 0.28;
            waterEvents.emitSplash(px, pz, rippleStrength, 'player', playerPosRef.current);
            playerSplashTimer = isMoving ? (slopeStep.sprintingActive ? 0.17 : 0.30) : 0.75;
          }
        }
        wasPlayerInWater = inWaterNow;

        // Project terrain surface normal onto explorer's local facing & lateral axes for natural uphill/downhill lean
        const avatarYaw = playerAvatar.rotation.y;
        const facingSlope = -(Math.sin(avatarYaw) * sn.nx + Math.cos(avatarYaw) * sn.nz);
        const lateralSlope = Math.cos(avatarYaw) * sn.nx - Math.sin(avatarYaw) * sn.nz;
        lastFacingSlope = isSwimming ? 0 : facingSlope;
        lastScreeSliding = isSwimming ? false : slopeStep.isScreeSliding;

        const movedDist = Math.hypot(playerPosRef.current.x - prevX, playerPosRef.current.z - prevZ);
        const horizontalSpeed = delta > 0.0001 ? movedDist / delta : 0;
        lastHorizontalSpeed = horizontalSpeed;

        // Surface-Aware Procedural Footsteps, Two-Foot Landing Thud & Swim Strokes
        // Check placed floors/decks/flagstone/drawbridge/stairs FIRST, then waterDepth/monsoon/biome
        let detectedStepSurface: FootstepSurface = 'earth';
        if (onBuiltDeck || builtFloorY !== null) {
          const bbSurf = baseBuilder.getFloorSurfaceAt(px, pz, playerPosRef.current.y);
          const gateSurf = gateSystem.getFloorSurfaceAt(px, pz, playerPosRef.current.y);
          if (bbSurf && baseBuilderFloorY !== null && baseBuilderFloorY >= (gateFloorY ?? -9999)) {
            detectedStepSurface = bbSurf;
          } else if (gateSurf) {
            detectedStepSurface = gateSurf;
          } else if (zealandiaDockFloorY !== null && footGroundY <= zealandiaDockFloorY + 0.15) {
            detectedStepSurface = 'wood';
          }
        } else if (
          (waterDepth > 0.02 && waterDepth <= 1.25) ||
          MudTrackSystem.getLocalMoisture(px, pz) >= 0.56 ||
          (effRainIntensity >= 0.45 && sn.steepness < 0.34)
        ) {
          detectedStepSurface = 'water_mud';
        } else if (isInsideRedstonePlateau(px, pz, 20)) {
          const rBiome = classifyRedstonePlateauSubBiome(px, pz);
          detectedStepSurface =
            rBiome === 'tidal_mudflats'
              ? 'water_mud'
              : rBiome === 'tropical_beach'
                ? 'sand'
                : rBiome === 'redstone_cliffs' || rBiome === 'jurassic_canyon_pocket' || sn.steepness >= 0.32
                  ? 'stone'
                  : 'earth';
        } else if (isInsideObsidianCaldera(px, pz, 20)) {
          const cBiome = classifyObsidianCalderaSubBiome(px, pz);
          detectedStepSurface =
            cBiome === 'humid_swamp'
              ? 'water_mud'
              : cBiome === 'tropical_lagoon'
                ? 'sand'
                : cBiome === 'volcanic_crater' || sn.steepness >= 0.32
                  ? 'stone'
                  : 'earth';
        } else if (activeRegion === 'suncarved_canyons') {
          const scEval = evaluateSuncarvedCanyonsPoint(px, pz);
          if (scEval.oasis.inWaterPool || (scEval.inWaterCave && scEval.waterCaveDepth > 0.12)) {
            detectedStepSurface = 'water_mud';
          } else if (
            scEval.subBiome === 'stratified_cliffs' ||
            scEval.subBiome === 'basalt_lava_gorge' ||
            scEval.inTunnelCorridor ||
            scEval.inDryMineralCave ||
            scEval.inLavaCave ||
            scEval.inTempleBasin ||
            sn.steepness >= 0.30
          ) {
            detectedStepSurface = 'stone';
          } else {
            detectedStepSurface = 'sand';
          }
        } else if (activeRegion === 'eromanga_winton') {
          const caiuaFoot = evaluateCaiuaOasisTerrainAndWater(px, pz);
          const curCont = classifyUnifiedContinentRegion(px, pz);
          const auState = curCont === 'australia_png' ? classifyEromangaState(px, pz) : null;
          if (sn.steepness >= 0.34) {
            detectedStepSurface = 'stone';
          } else if (caiuaFoot.inSector) {
            detectedStepSurface = caiuaFoot.inWater ? 'water_mud' : 'sand';
          } else if (footGroundY <= localWaterY + 2.6 && sn.steepness < 0.24) {
            detectedStepSurface = auState === 'vic' ? 'water_mud' : 'sand';
          } else if (auState === 'wa' || auState === 'sa' || curCont === 'mongolia_gobi') {
            detectedStepSurface = 'sand';
          } else {
            detectedStepSurface = 'earth';
          }
        } else if (sn.steepness >= 0.34) {
          detectedStepSurface = 'stone';
        } else if (footGroundY <= localWaterY + 2.6 && sn.steepness < 0.24) {
          detectedStepSurface = 'sand';
        } else {
          detectedStepSurface = 'earth';
        }

        if (wasAirborneBeforeStep && !isAirborne && !isSwimming && !seatedStateRef.current && !isKnockedOutRef.current) {
          if (Math.abs(preLandVelY) > 2.2) {
            RealAudioEngine.playFootstepLanding(detectedStepSurface, Math.abs(preLandVelY));
            if (detectedStepSurface !== 'wood' && detectedStepSurface !== 'stone') {
              fxManager.emitFootstep(playerPosRef.current, false, 1.35);
            }
          }
          playerStepTimer = 0.28;
        } else if (seatedStateRef.current || isKnockedOutRef.current || isAirborne) {
          // Immediately silence footsteps while sitting, knocked out, or airborne
          playerStepTimer = 0.08;
        } else if (isSwimming) {
          if (isMoving && horizontalSpeed >= 0.35) {
            playerStepTimer -= delta;
            if (playerStepTimer <= 0) {
              RealAudioEngine.playSwimStroke();
              playerStepTimer = slopeStep.sprintingActive ? 0.50 : 0.68;
            }
          } else {
            playerStepTimer = 0.14;
          }
        } else if (!isMoving || horizontalSpeed < 0.35) {
          // Immediately silence when standing still, ready to trigger crisp first step on move
          playerStepTimer = Math.min(playerStepTimer, 0.06);
        } else {
          playerStepTimer -= delta;
          if (playerStepTimer <= 0) {
            RealAudioEngine.playSurfaceFootstep(detectedStepSurface, slopeStep.sprintingActive);
            if (!onBuiltDeck && detectedStepSurface !== 'water_mud') {
              fxManager.emitFootstep(playerPosRef.current, false, slopeStep.sprintingActive ? 1.25 : 0.85);
            }
            const baseInterval = slopeStep.isScreeSliding
              ? 0.26
              : slopeStep.sprintingActive
                ? 0.29
                : isCrouching
                  ? 0.56
                  : 0.45;
            playerStepTimer = baseInterval;
          }
        }
        if (!isAirborne && !isSwimming && !onBuiltDeck) {
          MudTrackSystem.trackEntityMovement(
            'player',
            px,
            playerPosRef.current.y,
            pz,
            playerAvatar.rotation.y,
            'boot',
            'Explorer',
            0.85,
            0.24,
            0.38,
            0.16,
            horizontalSpeed
          );
        }
        playerModel.update(delta, {
          movedDist,
          horizontalSpeed,
          isSprinting: slopeStep.sprintingActive,
          isCrouching,
          isAirborne: isAirborne && !isSwimming,
          isScanning: isScanningRef.current,
          isMining: mineTriggerQueued,
          activeTool: activeToolRef.current,
          spearAimCharge,
          bowDrawCharge,
          tranqAds: isTranqAds && activeToolRef.current === 'tranq_rifle',
          magnumAds: isMagnumAds && activeToolRef.current === 'crystal_magnum_rifle',
          pickaxeTier: weaponSystem.inventory.pickaxeTier,
          tranqIsHeavy: weaponSystem.inventory.activeTranqTier === 'heavy',
          facingSlope: onBuiltDeck ? 0 : facingSlope,
          lateralSlope: onBuiltDeck ? 0 : lateralSlope,
          groundSteepness: onBuiltDeck ? 0 : sn.steepness,
          isScreeSliding: slopeStep.isScreeSliding && !isSwimming && !onBuiltDeck,
          isSwimming,
          isUnderwater,
          torchLit: survivalSystem.isTorchLit(),
          parkaEquipped: survivalSystem.isParkaActive(),
        });
        mineTriggerQueued = false;
      }

      // Update live 8-slot GPU foliage-parting benders (explorer + 7 nearest terrestrial dinosaurs)
      FoliageWindShader.updateBenders(
        playerPosRef.current,
        inVehicle ? 1.85 : 0.95,
        spawner.getActiveCreatures()
      );

      const playerSpeedMs = inVehicle ? activeVehSpeedKmh / 3.6 : lastHorizontalSpeed;
      prevFrameSpeedMs = playerSpeedMs;

      // Stream terrain chunks & keep sky/horizon centered around player
      chunkManager.update(playerPosRef.current.x, playerPosRef.current.z, time, undefined, playerSpeedMs);
      terrainSculptor.updateHorizonCenter(playerPosRef.current.x, playerPosRef.current.z);
      skyDome.position.copy(playerPosRef.current);

      // Build live Explorer & moving Vehicle attention targets without per-frame array/object allocation
      _playerAttentionScratch.eyeHeight = inVehicle ? 1.65 : 1.55;
      _playerAttentionScratch.speed = inVehicle ? activeVehSpeedKmh / 3.6 : isSprintingRef.current ? 10.0 : 4.5;
      _playerAttentionScratch.isVehicle = inVehicle;
      _attentionTargetsScratch.length = 1;
      let vehTargetIdx = 0;
      for (const v of vehicleController.vehicles.values()) {
        if (v.id !== currentVehId && v.speedKmh > 1.5) {
          let pooled = _otherVehTargetPool[vehTargetIdx];
          if (!pooled) {
            pooled = { position: v.position, eyeHeight: 1.35, speed: 0, isVehicle: true };
            _otherVehTargetPool[vehTargetIdx] = pooled;
          } else {
            pooled.position = v.position;
          }
          pooled.speed = v.speedKmh / 3.6;
          _attentionTargetsScratch.push(pooled);
          vehTargetIdx++;
        }
      }
      const attentionTargets = _attentionTargetsScratch;

      // Keep live explorer pose synced for CraftingModal (so Campfires/Tents/Flares/Lures spawn right at player!)
      if (playerPoseRef) {
        playerPoseRef.current.position.copy(playerPosRef.current);
        playerPoseRef.current.heading = playerYawRef.current + Math.PI;
      }

      // Update crafting props, underwater sea prey, dynamic water splashes & wildlife spawner
      craftingSystem.update(worldDelta);
      const activeCreaturesPre = spawner.getActiveCreatures();
      _marinePredScratch.length = 0;
      let predPoolIdx = 0;
      for (let i = 0; i < activeCreaturesPre.length; i++) {
        const st = activeCreaturesPre[i].state;
        if (
          !st.isDead &&
          (st.species.id === 'mosasaurus' ||
            st.species.id === 'prognathodon' ||
            st.species.id === 'orthacanthus')
        ) {
          let pSlot = _marinePredPool[predPoolIdx];
          if (!pSlot) {
            pSlot = { x: st.position.x, z: st.position.z };
            _marinePredPool[predPoolIdx] = pSlot;
          } else {
            pSlot.x = st.position.x;
            pSlot.z = st.position.z;
          }
          _marinePredScratch.push(pSlot);
          predPoolIdx++;
        }
      }
      aquaticPrey.update(worldDelta, playerPosRef.current, _marinePredScratch, waterEvents);
      cretaceousReefs.update(worldDelta, time, playerPosRef.current, activeRegion);
      dragonflySwarms.update(worldDelta, playerPosRef.current);
      cretaceousInsects.update(worldDelta, playerPosRef.current);
      microEcology.update(
        time,
        playerPosRef.current.x,
        playerPosRef.current.z,
        activeRegion,
        getActiveSiteStrataHorizon(),
        (x, z) => RealTerrainDEM.getTerrainHeight(x, z),
        RIVER_WATER_LEVEL
      );
      cretaceousFungi.update(worldDelta, playerPosRef.current);
      ediacaranEcology.update(worldDelta, playerPosRef.current);
      waterEvents.update(worldDelta);
      waterfallFeature.update(worldDelta, time, playerPosRef.current);
      solomonEcology?.update(time, camera.position, RIVER_WATER_LEVEL);
      suncarvedState = suncarvedCanyons.update(worldDelta, time, playerPosRef.current, camera, activeRegion);
      lavaToastCooldown = Math.max(0, lavaToastCooldown - delta);
      if (
        !titleActive &&
        !simPaused &&
        activeRegion === 'suncarved_canyons' &&
        suncarvedState.inLavaChannel &&
        !inVehicle &&
        !isKnockedOutRef.current
      ) {
        healthRef.current = Math.max(0, healthRef.current - delta * 26);
        damageFlashRef.current = Math.max(damageFlashRef.current, 0.6);
        if (lavaToastCooldown <= 0) {
          lavaToastCooldown = 2.0;
          showActionToast('MAGMA CHANNEL BURN! Step back onto basalt rock ledges!', 'warn', 2.0);
        }
        if (healthRef.current <= 0 && !isKnockedOutRef.current) {
          isKnockedOutRef.current = true;
          onPlayerKnockedOutRef.current?.({ attackerName: 'Volcanic Magma', attackType: 'Thermal Burn' });
        }
      }

      if (fishingActive && !simPaused && !titleActive) {
        if (
          inVehicle ||
          baseBuilder.isBuildMode ||
          activeToolRef.current !== 'fishing_rod' ||
          playerPosRef.current.distanceTo(fishingPos) > 19
        ) {
          cancelFishingLine();
        } else {
          if (!fishingHasBite) {
            fishingBiteTimer -= worldDelta;
            if (fishingBiteTimer <= 0) {
              fishingHasBite = true;
              fishingBiteWindowTimer = 4.5;
              waterEvents.emitSplash(fishingPos.x, fishingPos.z, 0.95, 'player', playerPosRef.current);
              RealAudioEngine.playAction('water_splash', 0);
              showActionToast('BITE ON THE LINE! Click [LMB] or [E] to reel in!', 'build', 2.8);
            }
          } else {
            fishingBiteWindowTimer -= worldDelta;
            if (fishingBiteWindowTimer <= 0) {
              fishingHasBite = false;
              fishingBiteTimer = 4.0 + Math.random() * 5.0;
              showActionToast('The fish slipped away — keep waiting for the next bite!', 'info', 2.2);
            }
          }
          const bobDip = fishingHasBite ? 0.14 + Math.sin(time * 22.0) * 0.05 : Math.sin(time * 3.5) * 0.03;
          fishingBobberMesh.position.set(fishingPos.x, fishingPos.y + 0.04 - bobDip, fishingPos.z);

          camera.getWorldDirection(_camDirScratch);
          const rodFwdX = -Math.sin(playerYawRef.current);
          const rodFwdZ = -Math.cos(playerYawRef.current);
          const rodRightX = Math.cos(playerYawRef.current);
          const rodRightZ = -Math.sin(playerYawRef.current);
          _fishingLineTipScratch.set(
            playerPosRef.current.x + rodFwdX * 1.65 + rodRightX * 0.34,
            playerPosRef.current.y + (isCrouching ? 1.55 : 1.92),
            playerPosRef.current.z + rodFwdZ * 1.65 + rodRightZ * 0.34
          );
          fishingLineCoords[0] = _fishingLineTipScratch.x;
          fishingLineCoords[1] = _fishingLineTipScratch.y;
          fishingLineCoords[2] = _fishingLineTipScratch.z;
          fishingLineCoords[3] = fishingBobberMesh.position.x;
          fishingLineCoords[4] = fishingBobberMesh.position.y + 0.08;
          fishingLineCoords[5] = fishingBobberMesh.position.z;
          (fishingLineGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
        }
      }

      // Update Procedural WebAudio Biome Soundscapes & Underwater BiquadFilterNode Low-Pass
      const playerLocalWaterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(
        playerPosRef.current.x,
        playerPosRef.current.z
      );
      const heightAboveWater = Math.max(0, playerPosRef.current.y - playerLocalWaterY);
      const nearWaterFactor = THREE.MathUtils.clamp(1.0 - heightAboveWater / 14.0, 0.0, 1.0);
      let nearestCampDist = 999;
      for (let f = 0; f < allActiveCampfires.length; f++) {
        const dcf = Math.hypot(
          allActiveCampfires[f].x - playerPosRef.current.x,
          allActiveCampfires[f].z - playerPosRef.current.z
        );
        if (dcf < nearestCampDist) nearestCampDist = dcf;
      }
      RealAudioEngine.updateAmbienceState({
        isUnderwater: isCamUnderwater,
        nearWaterFactor,
        nearCampfireFactor: THREE.MathUtils.clamp(1.0 - nearestCampDist / 12.0, 0.0, 1.0),
        isKpgEvent: kpgAshActive,
        windIntensity: THREE.MathUtils.clamp((effWindSpeedKmh ?? 12) / 38.0, 0.1, 1.0),
      });

      const activeVehicleEntity = currentVehId ? vehicleController.vehicles.get(currentVehId) : undefined;

      // Update Paleoclimate & Ocean Survival Engine (paused/safe during Start Menu and Pause Menu)
      const shelterInfo = baseBuilder.getShelterStatus(playerPosRef.current);
      if (!titleActive && !simPaused) {
        const survivalTick = survivalSystem.update(delta, {
          region: activeRegion,
          playerX: playerPosRef.current.x,
          playerZ: playerPosRef.current.z,
          isSprinting: isSprintingRef.current,
          isSwimming,
          isUnderwater,
          isInVehicle: inVehicle,
          timeOfDayHours: todHours,
          weather: effIsStormy
            ? 'storm'
            : weather.isSnowing && !calderaMonsoon.insideCaldera
              ? 'snow'
              : effIsRaining
                ? 'rain'
                : 'clear',
          isSheltered: shelterInfo.sheltered,
          shelterTier: shelterInfo.tier,
          nearCampfire: nearAnyCampfire,
          inOasisWater: suncarvedState.inOasisWater,
          inWaterCave: suncarvedState.inWaterCave,
          inLavaCave: suncarvedState.inLavaCave,
          lavaProximity: suncarvedState.lavaProximity,
        });
        if (!isKnockedOutRef.current && survivalTick.healthDelta < 0) {
          healthRef.current = Math.max(5, healthRef.current + survivalTick.healthDelta);
        }
        if (survivalTick.warningToast) {
          showActionToast(survivalTick.warningToast, 'warn', 3.0);
        }
      }
      // Auto-repair any vehicles parked on built Vehicle Garage Pads
      const garagePads = baseBuilder.getGaragePads();
      for (let gi = 0; gi < garagePads.length; gi++) {
        vehicleController.repairNearbyVehicle(garagePads[gi].x, garagePads[gi].z, worldDelta * 8.0);
      }

      const nowPerfMs = performance.now();
      const playerGroundYNow = RealTerrainDEM.getTerrainHeight(playerPosRef.current.x, playerPosRef.current.z);
      const playerArmedWarning =
        activeToolRef.current === 'wood_spear' ||
        activeToolRef.current === 'stone_spear' ||
        activeToolRef.current === 'ore_hunting_pike' ||
        activeToolRef.current === 'crystal_desert_halberd' ||
        activeToolRef.current === 'wood_bow' ||
        activeToolRef.current === 'tranq_rifle' ||
        activeToolRef.current === 'crystal_magnum_rifle' ||
        activeToolRef.current === 'rock_hammer';
      const playerIsReloading =
        isDrawingBow || bowDrawCharge > 0.05 || nowPerfMs < reloadWindowUntilMs || staminaRef.current < 22;

      // Player 2 Split-Screen Update (independent movement, 360° aim, Seat 2 Gunner boarding, & real projectile fire)
      let p2MountLabelHud: string | null = null;
      let p2PromptHud: string | null = null;
      const gp2 = isSplitActive ? gamepadCtrl.pollSlot(1, mouseSensitivityRef.current, invertYRef.current) : null;
      if (isSplitActive && !simPaused) {
        if (!p2Initialized) {
          p2Initialized = true;
          p2Pos.set(playerPosRef.current.x + 2.4, playerPosRef.current.y, playerPosRef.current.z + 1.2);
          p2Pos.y = RealTerrainDEM.getFootprintHeight(p2Pos.x, p2Pos.z, 0.35);
          p2Yaw = playerYawRef.current;
          p2Pitch = 0.18;
        }
        player2Avatar.visible = true;
        p2FireCooldown = Math.max(0, p2FireCooldown - delta);

        // P2 Look (Gamepad Slot 1 right stick + IJKL / Numpad 8456)
        let p2LookX = gp2?.connected ? gp2.lookX : 0;
        let p2LookY = gp2?.connected ? gp2.lookY : 0;
        if (keys['KeyJ'] || keys['Numpad4']) p2LookX -= 0.95;
        if (keys['KeyL'] || keys['Numpad6']) p2LookX += 0.95;
        if (keys['KeyI'] || keys['Numpad8']) p2LookY -= 0.85;
        if (keys['KeyK'] || keys['Numpad5']) p2LookY += 0.85;
        if (Math.abs(p2LookX) > 0.01 || Math.abs(p2LookY) > 0.01) {
          p2Yaw -= p2LookX * delta * 2.45;
          p2Pitch = THREE.MathUtils.clamp(p2Pitch + p2LookY * delta * 1.85, -0.45, 0.78);
        }

        if (gp2?.connected && gp2.hotbarNextEdge) {
          p2WeaponIdx = (p2WeaponIdx + 1) % p2WeaponCycle.length;
        } else if (gp2?.connected && gp2.hotbarPrevEdge) {
          p2WeaponIdx = (p2WeaponIdx - 1 + p2WeaponCycle.length) % p2WeaponCycle.length;
        }

        const wantP2Interact = p2InteractQueued || Boolean(gp2?.connected && gp2.interactEdge);
        p2InteractQueued = false;
        if (wantP2Interact) {
          if (p2GunnerMountKind !== 'none') {
            if (p2GunnerMountKind === 'creature' && p2GunnerTargetId) {
              const prevMounted = spawner.getActiveCreatures().find((c) => c.state.id === p2GunnerTargetId);
              if (prevMounted) prevMounted.state.gunnerRider = null;
            }
            p2GunnerMountKind = 'none';
            p2GunnerTargetId = null;
            p2Pos.x += 1.9;
            p2Pos.y = RealTerrainDEM.getFootprintHeight(p2Pos.x, p2Pos.z, 0.35);
            scene.add(player2Avatar);
            showActionToast('Player 2 Dismounted Seat 2 (Gunner)', 'info', 1.8);
          } else {
            // Check nearest Vehicle Seat 2 OR nearest Tamed Dinosaur Seat 2
            let bestVeh: VehicleEntity | null = null;
            let bestVehDist = 6.2;
            for (const veh of vehicleController.vehicles.values()) {
              const d = Math.hypot(veh.position.x - p2Pos.x, veh.position.z - p2Pos.z);
              if (d < bestVehDist) {
                bestVehDist = d;
                bestVeh = veh;
              }
            }
            if (bestVeh) {
              p2GunnerMountKind = 'vehicle';
              p2GunnerTargetId = bestVeh.id;
              showActionToast(`P2 Boarded ${bestVeh.name} Seat 2 (360° Gunner)`, 'build', 2.4);
            } else {
              const tamedC = spawner.getActiveCreatures().find(
                (c) =>
                  c.state.isTamed &&
                  !c.state.isDead &&
                  c.state.species.habitat !== 'aquatic' &&
                  Math.hypot(c.state.position.x - p2Pos.x, c.state.position.z - p2Pos.z) < 6.8
              );
              if (tamedC) {
                p2GunnerMountKind = 'creature';
                p2GunnerTargetId = tamedC.state.id;
                tamedC.state.gunnerRider = 'p2';
                attachSaddleMeshToCreature(tamedC.state, tamedC.rig.rootGroup);
                showActionToast(`P2 Boarded ${tamedC.state.species.name} Seat 2 (360° Gunner)`, 'build', 2.4);
              }
            }
          }
        }

        let p2MoveSpeed = 0;
        let p2Sprinting = false;
        if (p2GunnerMountKind === 'vehicle' && p2GunnerTargetId) {
          const gVeh = vehicleController.vehicles.get(p2GunnerTargetId);
          if (!gVeh) {
            p2GunnerMountKind = 'none';
            p2GunnerTargetId = null;
          } else {
            if (gVeh.gunnerSeatSocket) {
              gVeh.gunnerSeatSocket.getWorldPosition(_p2SeatWorldScratch);
              p2Pos.copy(_p2SeatWorldScratch);
            } else {
              p2Pos.set(gVeh.position.x, gVeh.position.y + 1.4, gVeh.position.z);
            }
            player2Avatar.position.copy(p2Pos);
            player2Avatar.rotation.set(0, p2Yaw + Math.PI, 0);
            p2MountLabelHud = `${gVeh.name} · GUNNER`;
            p2PromptHud = '[/ / □] Dismount Gunner Seat';
            p2Stamina = Math.min(100, p2Stamina + delta * 18);
            player2Model.update(delta, {
              movedDist: 0,
              horizontalSpeed: gVeh.speedKmh / 3.6,
              isSprinting: false,
              isAirborne: false,
              isScanning: false,
              isMining: false,
              activeTool: p2WeaponCycle[p2WeaponIdx],
              torchLit: false,
              parkaEquipped: false,
              vehiclePose: {
                type: gVeh.type === 'bush_plane' ? 'bush_helicopter' : gVeh.type,
                steer: 0,
                speedKmh: gVeh.speedKmh,
              },
            });
          }
        } else if (p2GunnerMountKind === 'creature' && p2GunnerTargetId) {
          const gCreat = spawner.getActiveCreatures().find((c) => c.state.id === p2GunnerTargetId && !c.state.isDead);
          if (!gCreat) {
            p2GunnerMountKind = 'none';
            p2GunnerTargetId = null;
          } else {
            const cSt = gCreat.state;
            const seatY = getCreatureSeatHeight(cSt);
            p2Pos.set(
              cSt.position.x - Math.sin(cSt.rotationY) * 0.55,
              cSt.position.y + seatY + 0.08,
              cSt.position.z - Math.cos(cSt.rotationY) * 0.55
            );
            player2Avatar.position.copy(p2Pos);
            player2Avatar.rotation.set(0, p2Yaw + Math.PI, 0);
            p2MountLabelHud = `${cSt.species.name} · GUNNER`;
            p2PromptHud = '[/ / □] Dismount Saddle';
            p2Stamina = Math.min(100, p2Stamina + delta * 18);
            const gMotion = (gCreat as any).motion ?? { horizontalSpeed: 0 };
            player2Model.update(delta, {
              movedDist: 0,
              horizontalSpeed: gMotion.horizontalSpeed,
              isSprinting: false,
              isAirborne: false,
              isScanning: false,
              isMining: false,
              activeTool: p2WeaponCycle[p2WeaponIdx],
              torchLit: false,
              parkaEquipped: false,
              vehiclePose: {
                type: 'dirtbike',
                steer: 0,
                speedKmh: Math.round(gMotion.horizontalSpeed * 3.6),
              },
            });
          }
        } else {
          // On-foot P2 Locomotion (Arrow Keys + Pad 1 Left Stick)
          let p2Mx = 0;
          let p2Mz = 0;
          if (keys['ArrowUp']) p2Mz -= 1;
          if (keys['ArrowDown']) p2Mz += 1;
          if (keys['ArrowLeft']) p2Mx -= 1;
          if (keys['ArrowRight']) p2Mx += 1;
          if (gp2?.connected) {
            if (Math.abs(gp2.moveX) > 0.05) p2Mx += gp2.moveX;
            if (Math.abs(gp2.moveY) > 0.05) p2Mz -= gp2.moveY;
          }
          const p2Len = Math.hypot(p2Mx, p2Mz);
          p2Sprinting = Boolean(gp2?.connected && gp2.sprintHeld) && p2Len > 0.1 && p2Stamina > 3;
          if (p2Sprinting) p2Stamina = Math.max(0, p2Stamina - delta * 14.0);
          else p2Stamina = Math.min(100, p2Stamina + delta * 18.0);
          if (p2Len > 0.02) {
            if (p2Len > 1) {
              p2Mx /= p2Len;
              p2Mz /= p2Len;
            }
            const sinP2 = Math.sin(p2Yaw);
            const cosP2 = Math.cos(p2Yaw);
            const dxW = (p2Mx * cosP2 + p2Mz * sinP2) * (p2Sprinting ? 8.6 : 5.4) * delta;
            const dzW = (-p2Mx * sinP2 + p2Mz * cosP2) * (p2Sprinting ? 8.6 : 5.4) * delta;
            p2Pos.x += dxW;
            p2Pos.z += dzW;
            p2MovedDist = Math.hypot(dxW, dzW);
            p2MoveSpeed = delta > 0.0001 ? p2MovedDist / delta : 0;
            const desiredFace = Math.atan2(dxW, dzW);
            let fDiff = desiredFace - player2Avatar.rotation.y;
            while (fDiff > Math.PI) fDiff -= Math.PI * 2;
            while (fDiff < -Math.PI) fDiff += Math.PI * 2;
            player2Avatar.rotation.y += fDiff * Math.min(1, delta * 12.0);
          } else {
            p2MovedDist = 0;
            p2MoveSpeed = 0;
          }
          if ((p2JumpQueued || Boolean(gp2?.connected && gp2.jumpEdge)) && !p2Airborne) {
            p2VelY = 6.6;
            p2Airborne = true;
          }
          p2JumpQueued = false;
          CollisionSystem.resolveStaticCollisions(p2Pos, 0.45, 2);
          const p2Ground = RealTerrainDEM.getFootprintHeight(p2Pos.x, p2Pos.z, 0.25);
          if (p2Airborne) {
            p2VelY -= 19.6 * delta;
            p2Pos.y += p2VelY * delta;
            if (p2Pos.y <= p2Ground) {
              p2Pos.y = p2Ground;
              p2VelY = 0;
              p2Airborne = false;
            }
          } else {
            p2Pos.y = p2Ground;
          }
          player2Avatar.position.copy(p2Pos);
          player2Model.update(delta, {
            movedDist: p2MovedDist,
            horizontalSpeed: p2MoveSpeed,
            isSprinting: p2Sprinting,
            isAirborne: p2Airborne,
            isScanning: false,
            isMining: false,
            activeTool: p2WeaponCycle[p2WeaponIdx],
            torchLit: false,
            parkaEquipped: false,
          });

          // Build P2 nearby mount prompt
          for (const veh of vehicleController.vehicles.values()) {
            if (Math.hypot(veh.position.x - p2Pos.x, veh.position.z - p2Pos.z) < 6.2) {
              p2PromptHud = `[/ / □] Board ${veh.name} Seat 2 (Gunner)`;
              break;
            }
          }
          if (!p2PromptHud) {
            const nearTamed = spawner.getActiveCreatures().find(
              (c) =>
                c.state.isTamed &&
                !c.state.isDead &&
                c.state.species.habitat !== 'aquatic' &&
                Math.hypot(c.state.position.x - p2Pos.x, c.state.position.z - p2Pos.z) < 6.8
            );
            if (nearTamed) {
              p2PromptHud = `[/ / □] Ride ${nearTamed.state.species.name} Seat 2 (Gunner)`;
            }
          }
        }

        // P2 Shooting (Independent 360° camera aim!)
        const wantP2Fire = p2FireQueued || Boolean(gp2?.connected && gp2.attackEdge);
        p2FireQueued = false;
        if (wantP2Fire && p2FireCooldown <= 0) {
          const p2ToolNow = p2WeaponCycle[p2WeaponIdx];
          const cP = Math.cos(p2Pitch);
          _p2AimDirScratch.set(-Math.sin(p2Yaw) * cP, -Math.sin(p2Pitch), -Math.cos(p2Yaw) * cP).normalize();
          _p2EyeOriginScratch.set(p2Pos.x, p2Pos.y + 1.52, p2Pos.z);
          if (p2ToolNow === 'wood_bow') {
            weaponSystem.fireBowArrow(_p2EyeOriginScratch, _p2AimDirScratch, 0.92, false, true);
            p2FireCooldown = 0.42;
          } else if (p2ToolNow === 'tranq_rifle') {
            weaponSystem.fireTranqDart(_p2EyeOriginScratch, _p2AimDirScratch, false, true);
            p2FireCooldown = 0.65;
          } else if (p2ToolNow === 'wood_spear') {
            weaponSystem.throwSpear('wood', _p2EyeOriginScratch, _p2AimDirScratch, 0.9, false, true);
            p2FireCooldown = 0.55;
          } else {
            weaponSystem.fireMagnumRound(_p2EyeOriginScratch, _p2AimDirScratch, false, true);
            p2FireCooldown = 0.5;
          }
          RealAudioEngine.playAction('bow_draw', 0);
        }

        // Update P2 Third-Person Camera (smooth 360° follow behind P2 / Seat 2 Gunner!)
        const p2Dist = p2GunnerMountKind !== 'none' ? 7.2 : 5.6;
        const p2CosP = Math.cos(p2Pitch);
        const p2SinP = Math.sin(p2Pitch);
        const p2SinY = Math.sin(p2Yaw);
        const p2CosY = Math.cos(p2Yaw);
        const p2TargetY = p2Pos.y + 1.65;
        _p2CamPosScratch.set(
          p2Pos.x + p2SinY * p2CosP * p2Dist,
          p2TargetY + p2SinP * p2Dist + 0.55,
          p2Pos.z + p2CosY * p2CosP * p2Dist
        );
        const p2CamGround = RealTerrainDEM.getTerrainHeight(_p2CamPosScratch.x, _p2CamPosScratch.z) + 0.65;
        if (_p2CamPosScratch.y < p2CamGround) _p2CamPosScratch.y = p2CamGround;
        cameraP2.position.lerp(_p2CamPosScratch, 1 - Math.exp(-14.0 * delta));
        _p2CamLookScratch.set(p2Pos.x - p2SinY * 2.2, p2TargetY, p2Pos.z - p2CosY * 2.2);
        cameraP2.lookAt(_p2CamLookScratch);
      } else {
        player2Avatar.visible = false;
        p2InteractQueued = false;
        p2FireQueued = false;
        p2JumpQueued = false;
        if (!isSplitActive && p2GunnerMountKind !== 'none') {
          if (p2GunnerMountKind === 'creature' && p2GunnerTargetId) {
            const c = spawner.getActiveCreatures().find((e) => e.state.id === p2GunnerTargetId);
            if (c) c.state.gunnerRider = null;
          }
          p2GunnerMountKind = 'none';
          p2GunnerTargetId = null;
        }
      }

      // Update Remote Multiplayer Peer Avatars (up to 9 pooled Explorer Rigs, drawCalls < 200)
      const mpState = mpManager.getState();
      if (mpState.status === 'connected' && !titleActive) {
        const peers = mpManager.getConnectedPeers();
        for (let i = 0; i < remoteExplorerPool.length; i++) {
          const rig = remoteExplorerPool[i];
          const peer = peers[i];
          if (peer) {
            rig.avatar.visible = true;
            rig.targetPos.set(peer.pos.x, peer.pos.y, peer.pos.z);
            rig.currentPos.lerp(rig.targetPos, 1 - Math.exp(-14.0 * delta));
            rig.avatar.position.copy(rig.currentPos);

            let diffYaw = (peer.yaw + Math.PI) - rig.avatar.rotation.y;
            while (diffYaw < -Math.PI) diffYaw += Math.PI * 2;
            while (diffYaw > Math.PI) diffYaw -= Math.PI * 2;
            rig.avatar.rotation.y += diffYaw * Math.min(1, delta * 12.0);

            const movedDist = rig.currentPos.distanceTo(rig.targetPos);
            const speed = movedDist / Math.max(0.016, delta);
            rig.model.update(delta, {
              movedDist,
              horizontalSpeed: speed,
              isSprinting: speed > 6.0,
              isAirborne: false,
              isScanning: false,
              isMining: false,
              activeTool: peer.tool as any,
              torchLit: false,
              parkaEquipped: false,
            });

            if (rig.cachedName !== peer.displayName) {
              rig.cachedName = peer.displayName;
              updateRemoteNametag(rig, peer.displayName, peer.isHost);
            }
          } else {
            rig.avatar.visible = false;
          }
        }

        // Throttled local pose broadcast (~19 Hz)
        mpManager.broadcastLocalPose({
          pos: {
            x: playerPosRef.current.x,
            y: playerPosRef.current.y,
            z: playerPosRef.current.z,
          },
          yaw: playerYawRef.current,
          tool: activeToolRef.current,
          mountKind: inVehicle ? 'vehicle' : p1MountedCreatureId ? 'creature' : 'none',
          mountTargetId: inVehicle ? currentVehId : p1MountedCreatureId,
          gunnerSeat: false,
        });
      } else {
        for (const rig of remoteExplorerPool) {
          rig.avatar.visible = false;
        }
      }

      updateCreatureShaderEnvironment(
        eraSpec.shader.groundFlatA,
        AquaticBoundaryAI.getEffectiveWaterLevelAt(playerPosRef.current.x, playerPosRef.current.z),
        AssetCache.wetnessUniform.value
      );

      // Update zero-allocation camera frustum for distance/frustum creature LOD & culling
      camera.updateMatrixWorld();
      camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
      _camProjScreenScratch.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      _camFrustumScratch.setFromProjectionMatrix(_camProjScreenScratch);

      const combatHits = spawner.update(
        worldDelta,
        playerPosRef.current,
        !titleActive && (isSprintingRef.current || activeVehSpeedKmh > 18),
        effIsRaining,
        attentionTargets,
        {
          playerInVehicle: inVehicle,
          playerVehicleType: activeVehicleEntity?.type,
          playerVehicleSpeedKmh: activeVehSpeedKmh,
          playerTorchLit: survivalSystem.isTorchLit(),
          playerLookYaw: playerYawRef.current + Math.PI,
          playerAboveGround: Math.max(0, playerPosRef.current.y - playerGroundYNow),
          playerArmedWarning: !titleActive && playerArmedWarning,
          playerIsReloading,
          playerWounded: !titleActive && healthRef.current < 55,
          isInBuildMode: baseBuilder.isBuildMode,
          isGatheringOrMining: !titleActive && nowPerfMs - lastGatherOrMineAtMs < 10000,
          isIndoors: titleActive || shelterInfo.sheltered,
          playerInSkiff: activeVehicleEntity?.type === 'expedition_skiff',
          playerDivingFarFromSkiff:
            !titleActive &&
            isUnderwater &&
            vehicleController.getNearestSkiffDistance(playerPosRef.current.x, playerPosRef.current.z) > 22.0,
          scannedSpeciesIds: scannedIdsRef.current,
          feedingTroughs: baseBuilder.getFeedingTroughs(),
          repellentBeacons: baseBuilder.getActiveRepellentBeacons(),
          floodlights: baseBuilder.getActiveFloodlights(),
          ambushObstacles: baseBuilder.getAmbushPerimeterObstacles(),
          activeFlares: craftingSystem.getActiveFlares(),
          activeLures: craftingSystem.getActiveLures(),
          campfires: allActiveCampfires,
          isStormy: effIsStormy,
          rainIntensity: effRainIntensity,
          waterEvents,
          aquaticPrey,
          dragonflySwarms,
          cameraFrustum: isSplitActive ? undefined : _camFrustumScratch,
          fogFar: Math.min(220, 3.0 / Math.max(0.002, sceneFog.density)),
          onCameraShake: _triggerCamShakeCb,
          onDustBurst: _emitCombatDustCb,
          onBetaEventToast: _onBetaEventToastCb,
          onFieldSightingToast: _onFieldSightingToastCb,
        }
      );

      // Evaluate placed Base Defense Traps (Spike Barricades & Ore Jaw Traps — hostile carnivores ONLY!)
      if (!simPaused) {
        baseBuilder.evaluateDefenseTraps(worldDelta, spawner, (msg) => {
          showActionToast(msg, 'warn', 2.8);
          applyQuestRewards(QuestSystem.recordMilestone('defeat_carnivore'));
        });
      }

      // Process real combat hits (disabled during Start Menu & Pause Menu so player is 100% safe!)
      if (!titleActive && !simPaused && !isKnockedOutRef.current && combatHits.length > 0) {
        for (const hit of combatHits) {
          healthRef.current = Math.max(0, healthRef.current - hit.damage);
          damageFlashRef.current = Math.min(1.0, damageFlashRef.current + (hit.isVehicleHit ? 0.45 : 0.85));
          fxManager.triggerCameraShake(hit.isVehicleHit ? 0.55 : 0.95);
          RealAudioEngine.playAction('footstep', 0);

          if (hit.isVehicleHit && currentVehId) {
            if (hit.dismountKnockOff) {
              const exitPos = vehicleController.exitVehicle(playerPosRef.current);
              playerPosRef.current.copy(exitPos);
              playerSlopePhysics.reset();
              smoothedCamLookY = exitPos.y + 1.55;
              knockbackVelRef.current.x += hit.knockbackX * 1.15;
              knockbackVelRef.current.y += hit.knockbackZ * 1.15;
              playerVelY = 4.6;
              isAirborne = true;
            } else {
              const activeVeh = vehicleController.vehicles.get(currentVehId);
              if (activeVeh) {
                activeVeh.velocity.x += hit.knockbackX * 0.55;
                activeVeh.velocity.z += hit.knockbackZ * 0.55;
              }
            }
          } else {
            knockbackVelRef.current.x += hit.knockbackX;
            knockbackVelRef.current.y += hit.knockbackZ;
            if (!isAirborne) {
              playerVelY = 3.2;
              isAirborne = true;
            }
          }

          if (healthRef.current <= 0 && !isKnockedOutRef.current) {
            isKnockedOutRef.current = true;
            onPlayerKnockedOutRef.current?.({
              attackerName: hit.attackerName,
              attackType: hit.attackType,
            });
            break;
          }
        }
      }

      // Decay red damage vignette flash smoothly & heal gradually when resting near a Campfire / Field Tent / Cabin Cot
      damageFlashRef.current = Math.max(0, damageFlashRef.current - delta * 2.2);
      const isHealingAtCamp =
        !titleActive &&
        !simPaused &&
        !isKnockedOutRef.current &&
        healthRef.current < maxHealth &&
        (craftingSystem.isNearCampRestZone(playerPosRef.current) ||
          baseBuilder.isNearBuiltRestOrWarmth(playerPosRef.current));
      if (isHealingAtCamp) {
        healthRef.current = Math.min(maxHealth, healthRef.current + delta * 7.5);
      }

      const lightAnchor = titleActive ? camera.position : playerPosRef.current;
      sunLight.position.set(
        lightAnchor.x + _shadowSunDirScratch.x * 130,
        lightAnchor.y + _shadowSunDirScratch.y * 130,
        lightAnchor.z + _shadowSunDirScratch.z * 130
      );
      sunLight.target.position.copy(lightAnchor);

      fxManager.isRaining = (!isSnowWorld || calderaMonsoon.insideCaldera) && (effIsRaining || effIsStormy);
      const activeSnowIntensity = calderaMonsoon.insideCaldera
        ? 0
        : isSnowWorld
          ? THREE.MathUtils.clamp(weather.snowfall / 11.5, 0, 1)
          : weather.isSnowing
            ? THREE.MathUtils.clamp(Math.max(0.35, weather.snowfall / 6.0), 0, 1)
            : 0;
      fxManager.update(
        delta,
        playerPosRef.current,
        AssetCache.windDirUniform.value,
        effWindSpeedKmh,
        effRainIntensity,
        weather.ambientParticleKind ?? eraSpec.climate.particleKind,
        activeSnowIntensity
      );

      // Emit expanding surface wake rings along the snout, back & thrashing upper tail lobe of swimming marine creatures
      swimWakeTimer -= delta;
      if (swimWakeTimer <= 0) {
        swimWakeTimer = 0.28;
        for (const c of spawner.getActiveCreatures()) {
          if (c.state.species.habitat !== 'aquatic' || c.state.isDead) continue;
          const distToPlayer = Math.hypot(
            c.state.position.x - playerPosRef.current.x,
            c.state.position.z - playerPosRef.current.z
          );
          if (distToPlayer > 220) continue;

          const localWaterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(c.state.position.x, c.state.position.z);
          if (
            (c.state.species.id === 'champsosaurus' || c.state.species.id === 'eocyclotosaurus') &&
            (c.state.behavior === 'sun_bask' ||
              RealTerrainDEM.getRawHeight(c.state.position.x, c.state.position.z) > localWaterY - 0.35)
          ) {
            continue;
          }

          const len = Math.max(2.0, c.state.species.lengthMeters);
          const fwdX = Math.sin(c.state.rotationY);
          const fwdZ = Math.cos(c.state.rotationY);
          const wakeScale = THREE.MathUtils.clamp(len * 0.16, 0.85, 2.65);

          // Bow wake at breaching snout
          fxManager.emitSwimWake(
            c.state.position.x + fwdX * (len * 0.32),
            localWaterY,
            c.state.position.z + fwdZ * (len * 0.32),
            wakeScale * 0.92
          );
          // Tail fluke swirl wake with gentle lateral undulation offset
          const tailSway = Math.sin(c.state.animationTime * 3.2) * (len * 0.08);
          fxManager.emitSwimWake(
            c.state.position.x - fwdX * (len * 0.42) + fwdZ * tailSway,
            localWaterY,
            c.state.position.z - fwdZ * (len * 0.42) - fwdX * tailSway,
            wakeScale * 1.12
          );
        }
      }

      const shake = fxManager.getCameraShakeOffset(delta);

      // =========================================================================
      // THIRD-PERSON CAMERA:
      // - In Vehicle: Chase camera positioned BEHIND the rear bumper/tailgate
      //   (vehiclePos - forward * backDist + up * height), looking forward over
      //   the roof/rider toward the road ahead, with smooth mouse orbit + recenter!
      // - On Foot / Swimming: Gully-safe third-person camera (allows underwater dive view!)
      // =========================================================================
      const tranqAdsNow =
        isTranqAds && !inVehicle && !baseBuilder.isBuildMode && activeToolRef.current === 'tranq_rifle';
      const magnumAdsNow =
        isMagnumAds && !inVehicle && !baseBuilder.isBuildMode && activeToolRef.current === 'crystal_magnum_rifle';
      const isFirstPersonCam = !inVehicle && !p1MountedCreatureId && (cameraDistRef.current < 1.35 || tranqAdsNow || magnumAdsNow);

      const activeCamVeh = inVehicle && currentVehId ? vehicleController.vehicles.get(currentVehId) : undefined;
      if (titleActive) {
        // Live 3D Start Menu Cinematic Diorama: warm sunlit clearing, slow tracking orbit framing a roaming hero dinosaur
        playerAvatar.visible = false;
        fpToolRig.root.visible = false;
        const creaturesList = spawner.getActiveCreatures();
        let targetCreature = titleTargetCreatureId
          ? creaturesList.find(
              (c) =>
                !c.state.isDead &&
                c.state.id === titleTargetCreatureId &&
                c.state.species.habitat !== 'aquatic' &&
                Math.hypot(c.state.position.x - playerPosRef.current.x, c.state.position.z - playerPosRef.current.z) < 95
            )
          : undefined;
        if (!targetCreature) {
          let bestScore = Infinity;
          for (let ci = 0; ci < creaturesList.length; ci++) {
            const c = creaturesList[ci];
            if (c.state.isDead || c.state.species.habitat === 'aquatic') continue;
            const d = Math.hypot(
              c.state.position.x - playerPosRef.current.x,
              c.state.position.z - playerPosRef.current.z
            );
            if (d > 85) continue;
            const sizeBias = Math.min(6.5, (c.state.species.lengthMeters ?? 3) * 0.52);
            const score = d - sizeBias;
            if (score < bestScore) {
              bestScore = score;
              targetCreature = c;
            }
          }
          titleTargetCreatureId = targetCreature?.state.id ?? null;
        }

        titleRoarTimer -= delta;
        if (titleRoarTimer <= 0) {
          titleRoarTimer = 9.5;
          titleRoarAnim = 1.6;
        }
        if (titleRoarAnim > 0) {
          titleRoarAnim = Math.max(0, titleRoarAnim - delta);
        }

        if (targetCreature) {
          const roarLift = titleRoarAnim > 0 ? Math.sin((titleRoarAnim / 1.6) * Math.PI) * 0.22 : 0;
          targetCreature.rig.rootGroup.rotation.x = THREE.MathUtils.lerp(
            targetCreature.rig.rootGroup.rotation.x,
            -roarLift * 0.65,
            Math.min(1, delta * 5.0)
          );
          const heroHeight = Math.min(2.6, Math.max(0.95, (targetCreature.state.species.lengthMeters ?? 4) * 0.24));
          _titleFocusScratch.set(
            targetCreature.state.position.x,
            targetCreature.state.position.y + heroHeight + roarLift * 0.45,
            targetCreature.state.position.z
          );
        } else {
          const baseGroundY = RealTerrainDEM.getTerrainHeight(playerPosRef.current.x, playerPosRef.current.z);
          _titleFocusScratch.set(
            playerPosRef.current.x + initialSpawnForward.x * 14,
            baseGroundY + 2.4,
            playerPosRef.current.z + initialSpawnForward.z * 14
          );
        }

        const orbitYaw = time * 0.068 - 0.55;
        const orbitDist = targetCreature
          ? THREE.MathUtils.clamp((targetCreature.state.species.lengthMeters ?? 4.5) * 1.85, 8.2, 18.0)
          : 15.0;
        // Offset framing slightly right of center so the left vertical Start Menu rail leaves the hero clear!
        const lateralShift = orbitDist * 0.16;
        const desiredCamX =
          _titleFocusScratch.x + Math.sin(orbitYaw) * orbitDist - Math.cos(orbitYaw) * lateralShift;
        const desiredCamZ =
          _titleFocusScratch.z + Math.cos(orbitYaw) * orbitDist + Math.sin(orbitYaw) * lateralShift;
        const camGroundY = RealTerrainDEM.getTerrainHeight(desiredCamX, desiredCamZ);
        const camSeaY = AquaticBoundaryAI.getEffectiveWaterLevelAt(desiredCamX, desiredCamZ);
        const desiredCamY = Math.max(
          _titleFocusScratch.y + 1.55 + Math.sin(time * 0.14) * 0.38,
          Math.max(camGroundY, camSeaY) + 2.2
        );
        if (!titleCamSnapped) {
          camera.position.set(desiredCamX, desiredCamY, desiredCamZ);
          _titleLookSmooth.copy(_titleFocusScratch);
          titleCamSnapped = true;
        } else {
          const sweepAlpha = 1 - Math.exp(-3.0 * delta);
          camera.position.x = THREE.MathUtils.lerp(camera.position.x, desiredCamX, sweepAlpha);
          camera.position.y = THREE.MathUtils.lerp(camera.position.y, desiredCamY, sweepAlpha);
          camera.position.z = THREE.MathUtils.lerp(camera.position.z, desiredCamZ, sweepAlpha);
          _titleLookSmooth.lerp(_titleFocusScratch, sweepAlpha);
        }
        camera.lookAt(_titleLookSmooth);
      } else if (photoModeActive) {
        // [BETA] Cinematic Photo Mode: smooth free-cam orbit + WASD/Space/Ctrl pan + FOV zoom
        playerAvatar.visible = true;
        fpToolRig.root.visible = false;
        const cosP = Math.cos(photoPitch);
        _photoFwd.set(Math.sin(photoYaw) * cosP, Math.sin(photoPitch), Math.cos(photoYaw) * cosP).normalize();
        _photoRight.set(Math.cos(photoYaw), 0, -Math.sin(photoYaw)).normalize();
        const panSpeed = (keys['ShiftLeft'] || keys['ShiftRight'] ? 28.0 : 12.0) * delta;
        if (keys['KeyW'] || keys['ArrowUp']) photoCamPos.addScaledVector(_photoFwd, panSpeed);
        if (keys['KeyS'] || keys['ArrowDown']) photoCamPos.addScaledVector(_photoFwd, -panSpeed);
        if (keys['KeyD'] || keys['ArrowRight']) photoCamPos.addScaledVector(_photoRight, -panSpeed);
        if (keys['KeyA'] || keys['ArrowLeft']) photoCamPos.addScaledVector(_photoRight, panSpeed);
        if (keys['Space']) photoCamPos.y += panSpeed * 0.85;
        if (keys['ControlLeft'] || keys['KeyC']) photoCamPos.y -= panSpeed * 0.85;
        const groundFloor = RealTerrainDEM.getTerrainHeight(photoCamPos.x, photoCamPos.z) + 0.45;
        if (photoCamPos.y < groundFloor) photoCamPos.y = groundFloor;
        camera.position.copy(photoCamPos);
        _photoLook.copy(photoCamPos).add(_photoFwd);
        camera.lookAt(_photoLook);
      } else if (droneActive) {
        // [BETA v1.2] Micro Recon Scout Drone First-Person Optic Camera
        playerAvatar.visible = true;
        fpToolRig.root.visible = false;
        reconDroneGroup.visible = false;
        const cosDp = Math.cos(dronePitch);
        _droneFwd.set(Math.sin(droneYaw) * cosDp, Math.sin(dronePitch), Math.cos(droneYaw) * cosDp).normalize();
        camera.position.copy(dronePos);
        _droneLook.copy(dronePos).addScaledVector(_droneFwd, -10.0);
        camera.lookAt(_droneLook);
      } else if (activeCamVeh) {
        playerAvatar.visible = true;
        const zoomFactor = THREE.MathUtils.clamp(cameraDistRef.current / 6.8, 0.72, 1.85);
        const isBike = activeCamVeh.type === 'dirtbike';
        const isHeli = activeCamVeh.type === 'bush_helicopter' || activeCamVeh.type === 'bush_plane';

        // Tuned behind-vehicle chase offsets (~6.5m back / 3.0m up Rover; ~5.0m back / 2.6m up Dirtbike)
        const baseBackDist = isBike ? 5.0 : isHeli ? 10.5 : 6.5;
        const baseUpHeight = isBike ? 2.6 : isHeli ? 3.8 : 3.0;
        const lookAheadDist = isBike ? 3.2 : isHeli ? 5.0 : 3.8;
        const lookTargetUp = isBike ? 1.35 : isHeli ? 1.85 : 1.75;

        const desiredBackDist = baseBackDist * zoomFactor;
        const minVehDist = isBike ? 2.6 : 3.8;

        // Orbit angle around vehicle: vehCamOrbitYaw = 0 places camera at (rotY + PI) = -forward (BEHIND tailgate!)
        const camSideYaw = activeCamVeh.rotation.y + Math.PI + vehCamOrbitYaw;
        const sideDirX = Math.sin(camSideYaw);
        const sideDirZ = Math.cos(camSideYaw);

        // Pitch adjustment around neutral chase height (0.24–0.26 rad default -> exact baseUpHeight)
        const pitchDelta = vehCamOrbitPitch - (isBike ? 0.24 : 0.26);
        const desiredUpOffset = THREE.MathUtils.clamp(
          baseUpHeight * zoomFactor + Math.sin(pitchDelta) * desiredBackDist * 0.85,
          1.15,
          desiredBackDist * 0.92
        );

        const rawLookY = activeCamVeh.position.y + lookTargetUp;
        smoothedCamLookY = THREE.MathUtils.damp(smoothedCamLookY, rawLookY, 14.0, delta);

        // Gully-safe terrain ray march behind the vehicle
        const latX = Math.cos(camSideYaw) * 0.42;
        const latZ = -Math.sin(camSideYaw) * 0.42;
        let targetBackDist = desiredBackDist;
        const raySteps = 10;
        for (let i = 1; i <= raySteps; i++) {
          const frac = i / raySteps;
          const d = frac * desiredBackDist;
          const rx = activeCamVeh.position.x + sideDirX * d;
          const rz = activeCamVeh.position.z + sideDirZ * d;
          const ry = activeCamVeh.position.y + lookTargetUp + (desiredUpOffset - lookTargetUp) * frac;
          const maxTerrY = Math.max(
            RealTerrainDEM.getTerrainHeight(rx, rz),
            RealTerrainDEM.getTerrainHeight(rx + latX, rz + latZ),
            RealTerrainDEM.getTerrainHeight(rx - latX, rz - latZ)
          );
          if (ry < maxTerrY + 0.65) {
            targetBackDist = Math.max(minVehDist, d - 0.5);
            break;
          }
        }

        smoothedCamDist = THREE.MathUtils.damp(
          smoothedCamDist,
          targetBackDist,
          targetBackDist < smoothedCamDist ? 14.0 : 6.0,
          delta
        );

        const targetCamX = activeCamVeh.position.x + sideDirX * smoothedCamDist + shake.x;
        const targetCamZ = activeCamVeh.position.z + sideDirZ * smoothedCamDist;
        const baseCamY = activeCamVeh.position.y + desiredUpOffset + shake.y;

        const tipTerrY = Math.max(
          RealTerrainDEM.getTerrainHeight(targetCamX, targetCamZ),
          RealTerrainDEM.getTerrainHeight(targetCamX + latX, targetCamZ + latZ),
          RealTerrainDEM.getTerrainHeight(targetCamX - latX, targetCamZ - latZ)
        );
        smoothedCamGroundFloor = THREE.MathUtils.damp(
          smoothedCamGroundFloor,
          tipTerrY,
          tipTerrY > smoothedCamGroundFloor ? 18.0 : 8.5,
          delta
        );
        const desiredCamY = Math.max(baseCamY, smoothedCamGroundFloor + 0.72);

        const followAlphaXZ = 1 - Math.exp(-15.0 * delta);
        const followAlphaY = 1 - Math.exp(-13.0 * delta);
        camera.position.x = THREE.MathUtils.lerp(camera.position.x, targetCamX, followAlphaXZ);
        camera.position.z = THREE.MathUtils.lerp(camera.position.z, targetCamZ, followAlphaXZ);
        camera.position.y = THREE.MathUtils.lerp(camera.position.y, desiredCamY, followAlphaY);

        const actualCamGround = RealTerrainDEM.getTerrainHeight(camera.position.x, camera.position.z) + 0.52;
        if (camera.position.y < actualCamGround) {
          camera.position.y = THREE.MathUtils.damp(camera.position.y, actualCamGround, 26.0, delta);
        }

        // Look forward over the roof/rider toward the trail ahead (fades smoothly to vehicle center when orbiting sideways/front)
        const forwardViewFactor = Math.max(0, Math.cos(vehCamOrbitYaw));
        const vehFwdX = Math.sin(activeCamVeh.rotation.y);
        const vehFwdZ = Math.cos(activeCamVeh.rotation.y);
        _vehLookTarget.set(
          activeCamVeh.position.x + vehFwdX * lookAheadDist * forwardViewFactor,
          smoothedCamLookY,
          activeCamVeh.position.z + vehFwdZ * lookAheadDist * forwardViewFactor
        );
        camera.lookAt(_vehLookTarget);
      } else if (isFirstPersonCam) {
        // True 1st-Person Camera OR Zoomed Tranq Scope-Aim: hide 3rd-person avatar & place camera at eye level!
        playerAvatar.visible = false;
        const clampedPitch = THREE.MathUtils.clamp(playerPitchRef.current, isSwimming ? -0.58 : -0.45, 0.78);
        const sinCamYaw = Math.sin(playerYawRef.current);
        const cosCamYaw = Math.cos(playerYawRef.current);
        const cosCamPitch = Math.cos(clampedPitch);
        const sinCamPitch = Math.sin(clampedPitch);

        const eyeHeight = isSwimming ? 1.15 : isCrouching ? 1.32 : 1.62;
        const rawEyeY = playerPosRef.current.y + eyeHeight;
        smoothedCamLookY = THREE.MathUtils.lerp(smoothedCamLookY, rawEyeY, 1 - Math.exp(-18.0 * delta));

        const targetEyeX = playerPosRef.current.x + shake.x * 0.4;
        const targetEyeY = smoothedCamLookY + shake.y * 0.4;
        const targetEyeZ = playerPosRef.current.z;
        const fpAlpha = 1 - Math.exp(-24.0 * delta);
        camera.position.x = THREE.MathUtils.lerp(camera.position.x, targetEyeX, fpAlpha);
        camera.position.y = THREE.MathUtils.lerp(camera.position.y, targetEyeY, fpAlpha);
        camera.position.z = THREE.MathUtils.lerp(camera.position.z, targetEyeZ, fpAlpha);
        camera.lookAt(
          camera.position.x - sinCamYaw * cosCamPitch * 12.0,
          camera.position.y - sinCamPitch * 12.0,
          camera.position.z - cosCamYaw * cosCamPitch * 12.0
        );
      } else {
        // Natural Gully-Safe Third-Person Camera on Foot & Swimming (weapon held cleanly in 3rd-person hand!)
        playerAvatar.visible = true;
        const desiredCamDist = p1MountedCreatureId ? Math.max(8.5, cameraDistRef.current) : Math.max(2.2, cameraDistRef.current);
        const minCamDist = p1MountedCreatureId ? 4.2 : 2.2;
        const clampedPitch = THREE.MathUtils.clamp(playerPitchRef.current, isSwimming ? -0.58 : -0.25, 0.78);

        const rawLookTargetY =
          playerPosRef.current.y +
          (isSwimming ? 1.15 : 1.52) +
          (lastScreeSliding ? -0.10 : THREE.MathUtils.clamp(lastFacingSlope * 0.16, -0.10, 0.18));
        smoothedCamLookY = THREE.MathUtils.lerp(smoothedCamLookY, rawLookTargetY, 1 - Math.exp(-12.5 * delta));

        const sinCamYaw = Math.sin(playerYawRef.current);
        const cosCamYaw = Math.cos(playerYawRef.current);
        const cosCamPitch = Math.cos(clampedPitch);
        const sinCamPitch = Math.sin(clampedPitch);
        const latX = cosCamYaw * 0.36;
        const latZ = -sinCamYaw * 0.36;

        const terrainClearance = 0.62;
        let targetDist = desiredCamDist;
        const raySteps = 12;
        for (let i = 1; i <= raySteps; i++) {
          const d = (i / raySteps) * desiredCamDist;
          const rx = playerPosRef.current.x + sinCamYaw * cosCamPitch * d;
          const rz = playerPosRef.current.z + cosCamYaw * cosCamPitch * d;
          const ry = smoothedCamLookY + sinCamPitch * d;

          const terrCenter = RealTerrainDEM.getTerrainHeight(rx, rz);
          const terrL = RealTerrainDEM.getTerrainHeight(rx + latX, rz + latZ);
          const terrR = RealTerrainDEM.getTerrainHeight(rx - latX, rz - latZ);
          const maxTerrY = Math.max(terrCenter, terrL, terrR);

          if (ry < maxTerrY + terrainClearance) {
            targetDist = Math.max(minCamDist, d - 0.45);
            break;
          }
        }

        const distAlpha = 1 - Math.exp(-(targetDist < smoothedCamDist ? 15.0 : 6.0) * delta);
        smoothedCamDist = THREE.MathUtils.lerp(smoothedCamDist, targetDist, distAlpha);

        const horizDist = cosCamPitch * smoothedCamDist;
        const targetCamX = playerPosRef.current.x + sinCamYaw * horizDist + shake.x;
        const targetCamZ = playerPosRef.current.z + cosCamYaw * horizDist;
        const baseTargetCamY = smoothedCamLookY + sinCamPitch * smoothedCamDist + shake.y;

        const tipTerrY = Math.max(
          RealTerrainDEM.getTerrainHeight(targetCamX, targetCamZ),
          RealTerrainDEM.getTerrainHeight(targetCamX + latX, targetCamZ + latZ),
          RealTerrainDEM.getTerrainHeight(targetCamX - latX, targetCamZ - latZ)
        );
        smoothedCamGroundFloor = THREE.MathUtils.lerp(
          smoothedCamGroundFloor,
          tipTerrY,
          1 - Math.exp(-(tipTerrY > smoothedCamGroundFloor ? 18.0 : 8.5) * delta)
        );
        // Keep third-person camera scenic & horizon-friendly (~20-26° angle, never forced into steep 50° top-down on slopes)
        const maxOverheadY = smoothedCamLookY + Math.max(1.15, horizDist * 0.56);
        const desiredCamY = Math.min(maxOverheadY, Math.max(baseTargetCamY, smoothedCamGroundFloor + 0.62));

        const followAlphaXZ = 1 - Math.exp(-13.5 * delta);
        const followAlphaY = 1 - Math.exp(-(desiredCamY > camera.position.y ? 14.5 : 10.5) * delta);
        camera.position.x = THREE.MathUtils.lerp(camera.position.x, targetCamX, followAlphaXZ);
        camera.position.z = THREE.MathUtils.lerp(camera.position.z, targetCamZ, followAlphaXZ);
        camera.position.y = THREE.MathUtils.lerp(camera.position.y, desiredCamY, followAlphaY);
        const actualCamGround = RealTerrainDEM.getTerrainHeight(camera.position.x, camera.position.z) + 0.48;
        if (camera.position.y < actualCamGround) {
          camera.position.y = Math.min(
            maxOverheadY + 0.35,
            THREE.MathUtils.lerp(camera.position.y, actualCamGround, 1 - Math.exp(-24.0 * delta))
          );
        }
        const lookLead = Math.max(0, 1.0 - Math.max(0, clampedPitch - 0.35) * 2.0) * 2.4;
        _titleTargetLookScratch.set(
          playerPosRef.current.x - sinCamYaw * lookLead,
          smoothedCamLookY + 0.28,
          playerPosRef.current.z - cosCamYaw * lookLead
        );
        if (titleExitBlend > 0.005) {
          const easeT = 1 - titleExitBlend * titleExitBlend;
          camera.position.lerpVectors(_titleCamFromPos, camera.position, easeT);
          _titleLookSmooth.lerpVectors(_titleCamFromLook, _titleTargetLookScratch, easeT);
          camera.lookAt(_titleLookSmooth);
        } else {
          camera.lookAt(_titleTargetLookScratch);
        }
      }

      // Update Bow Draw & Spear Throw Charge + Subtle Aim FOV Zoom
      if (isDrawingBow && !inVehicle && !baseBuilder.isBuildMode && activeToolRef.current === 'wood_bow') {
        bowDrawCharge = Math.min(1.0, bowDrawCharge + delta / 0.72);
      } else if (!isDrawingBow) {
        bowDrawCharge = 0;
      }
      if (
        isAimingSpear &&
        !inVehicle &&
        !baseBuilder.isBuildMode &&
        (activeToolRef.current === 'wood_spear' || activeToolRef.current === 'stone_spear')
      ) {
        spearAimCharge = Math.min(1.0, spearAimCharge + delta / 0.55);
      } else if (!isAimingSpear) {
        spearAimCharge = 0;
      }

      const targetFov = photoModeActive
        ? photoFov
        : magnumAdsNow
          ? 32
          : tranqAdsNow
            ? 34
            : bowDrawCharge > 0.05
              ? 60 - bowDrawCharge * 10.5
              : spearAimCharge > 0.05
                ? 60 - spearAimCharge * 5.0
                : 60;
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 11.0, delta);
        camera.updateProjectionMatrix();
      }

      // Advance Primitive Weapon Ballistics (thrown spears, arrows, tranq darts, armor deflection, sticking & recovery!)
      const projEvents = weaponSystem.update(
        worldDelta,
        playerPosRef.current,
        spawner,
        baseBuilder,
        (pos, dx, dz, count, spread) => fxManager.emitCombatDust(pos, dx ?? 0, dz ?? 0, count ?? 8, spread ?? 0.6)
      );
      for (const pev of projEvents) {
        if (pev.xpAwarded > 0) xpRef.current += pev.xpAwarded;
        if (pev.xpAwarded >= 40) {
          applyQuestRewards(QuestSystem.recordMilestone('defeat_carnivore'));
        }
        if (pev.rawMeatAwarded && pev.rawMeatAwarded > 0) {
          survivalSystem.harvestFood('rawMeat', pev.rawMeatAwarded);
        }
        if (pev.hideAwarded && pev.hideAwarded > 0) {
          craftingSystem.inventory.hide = (craftingSystem.inventory.hide ?? 0) + pev.hideAwarded;
        }
        if (pev.shakeIntensity > 0) fxManager.triggerCameraShake(pev.shakeIntensity);
        showActionToast(pev.message, pev.tone, pev.kind === 'deflect' ? 3.2 : 2.3);
      }

      // Update Easy Build Mode magnetic snapping ghost, hinged doors, lanterns, rain-catcher stills & hearth campfires
      baseBuilder.update(
        worldDelta,
        camera,
        playerPosRef.current,
        craftingSystem.inventory,
        daylightFactor < 0.65 ? 0.0 : 0.5,
        effIsRaining || effIsStormy,
        kitHook
      );

      // Auto-close any open Field Storage container & animate its lid shut when explorer walks > 4.5m away
      if (openFieldStoragePieceIdRef.current) {
        const openPiece = baseBuilder.pieces.get(openFieldStoragePieceIdRef.current);
        if (
          !openPiece ||
          Math.hypot(openPiece.x - playerPosRef.current.x, openPiece.z - playerPosRef.current.z) > 4.5
        ) {
          const closingId = openFieldStoragePieceIdRef.current;
          openFieldStoragePieceIdRef.current = null;
          baseBuilder.setStorageContainerOpen(closingId, false);
          onCloseFieldStorageRef.current?.();
        }
      }

      // Update camera-anchored First-Person Tool & Weapon Rig (strictly hidden in 3rd-person camera!)
      const { ax: toolAimX, az: toolAimZ } = getHorizontalAim();
      const choppableInFront =
        !inVehicle && !baseBuilder.isBuildMode && activeToolRef.current === 'expedition_axe'
          ? FloraLifecycleSystem.findChoppableTreeInFront(playerPosRef.current, toolAimX, toolAimZ, 4.6)
          : null;
      const totalArrows =
        weaponSystem.inventory.woodArrows +
        weaponSystem.inventory.stoneArrows +
        weaponSystem.inventory.oreArrows +
        weaponSystem.inventory.fletchedStoneArrows;
      fpToolRig.update(activeDelta, {
        activeTool: activeToolRef.current,
        showIdle: !!choppableInFront,
        horizontalSpeed: lastHorizontalSpeed,
        inVehicle: inVehicle || titleActive,
        inBuildMode: baseBuilder.isBuildMode,
        isFirstPerson: !titleActive && isFirstPersonCam,
        spearAimCharge,
        bowDrawCharge,
        tranqAds: tranqAdsNow,
        magnumAds: magnumAdsNow,
        tranqIsHeavy: weaponSystem.inventory.activeTranqTier === 'heavy',
        activeArrowTier: weaponSystem.inventory.activeArrowTier,
        hasArrows: baseBuilder.freeBuild || totalArrows > 0,
      });

      // Decay transient action toast
      if (actionToastTimerRef.current > 0) {
        actionToastTimerRef.current = Math.max(0, actionToastTimerRef.current - delta);
        if (actionToastTimerRef.current <= 0) {
          actionToastRef.current = null;
        }
      }

      // Bio-Scanner Lock Logic (Creatures + Fresh/Sun-Dried Footprint Trackways!)
      if (scannedPopupTimerRef.current > 0) {
        scannedPopupTimerRef.current -= delta;
        if (scannedPopupTimerRef.current <= 0) scannedPopupRef.current = null;
      }
      if (scannedTrackwayTimerRef.current > 0) {
        scannedTrackwayTimerRef.current -= delta;
        if (scannedTrackwayTimerRef.current <= 0) scannedTrackwayRef.current = null;
      }

      if (scannerLockHoldTimer > 0) {
        scannerLockHoldTimer = Math.max(0, scannerLockHoldTimer - delta);
        if (scannerLockHoldTimer <= 0) scannerLockedCreatureId = null;
      }

      if (isScanningRef.current) {
        scanProgressRef.current = Math.min(1.0, scanProgressRef.current + delta / 1.5);
        camera.getWorldDirection(_camDirScratch);
        const aimedTrack = MudTrackSystem.findTargetedTrackway(camera.position, _camDirScratch, 18.0);
        const aimedBurrow = BlockbenchBurrows.findTargetedBurrow(camera.position, _camDirScratch, 20.0);
        const aimedDragonfly = dragonflySwarms.findTargetInRay(camera.position, _camDirScratch, 18.0);
        const aimedKoonwarraInsect = cretaceousInsects.findTargetInRay(camera.position, _camDirScratch, 18.0);
        const aimedMicroEco = microEcology.findTargetedInRay(camera.position, _camDirScratch, 18.0, time);
        const aimedFungi = cretaceousFungi.findTargetInRay(camera.position, _camDirScratch, 14.0);
        const aimedEdiacaran = ediacaranEcology.findTargetInRay(camera.position, _camDirScratch, 18.0);
        const aimedCarcass = spawner.carcassSystem.findTargetedCarcass(camera.position, _camDirScratch, 14.0);
        const aimedFlora = FloraLifecycleSystem.findTargetedFloraInRay(camera.position, _camDirScratch, 18.0);
        const aimedReef = cretaceousReefs.findTargetedReefOrFishInRay(camera.position, _camDirScratch, 24.0);
        const aimedConodont = obsidianCaldera.findTargetedConodontInRay(camera.position, _camDirScratch, 24.0);
        const aimedDesertFlora =
          activeRegion === 'suncarved_canyons'
            ? suncarvedCanyons.findTargetedDesertFloraInRay(camera.position, _camDirScratch, 24.0)
            : null;
        const aimedTempleRelic =
          activeRegion === 'suncarved_canyons'
            ? suncarvedCanyons.findTargetedTempleRelicInRay(camera.position, _camDirScratch, 26.0)
            : null;
        // Check if player is scanning an exposed (stage 3) fossil outcrop OR aimed at a 66.0 Ma K-Pg Iridium Clay Horizon!
        let aimedExposedOutcrop: { id: string; node: FossilNode } | null = null;
        for (const [nid, fnode] of chunkManager.activeFossilNodes.entries()) {
          if (fnode.excavated) continue;
          const isIridium =
            Boolean(fnode.specimenName?.includes('Iridium') || fnode.fossilName?.includes('Iridium')) &&
            kpgAshActive;
          if (!isIridium && (fnode.excavationStage ?? 0) < 3) continue;
          const vx = fnode.x - camera.position.x;
          const vy = fnode.y - camera.position.y;
          const vz = fnode.z - camera.position.z;
          const fwdDot = vx * _camDirScratch.x + vy * _camDirScratch.y + vz * _camDirScratch.z;
          const perp =
            fwdDot > 0.2
              ? Math.hypot(
                  vx - _camDirScratch.x * fwdDot,
                  vy - _camDirScratch.y * fwdDot,
                  vz - _camDirScratch.z * fwdDot
                )
              : 999;
          const dist = Math.hypot(fnode.x - playerPosRef.current.x, fnode.z - playerPosRef.current.z);
          if (dist < (isIridium ? 11.0 : 7.5) && (perp < 2.2 || dist < 5.5)) {
            aimedExposedOutcrop = { id: nid, node: fnode };
            break;
          }
        }

        const activeNow = spawner.getActiveCreatures();
        let bestLockId: string | null = null;
        let bestLockScore = 44.0;
        for (const c of activeNow) {
          if (c.state.isDead || c.state.isHiddenInBurrow) continue;
          const vx = c.state.position.x - camera.position.x;
          const vy = c.state.position.y + 0.1 - camera.position.y;
          const vz = c.state.position.z - camera.position.z;
          const d = Math.hypot(c.state.position.x - playerPosRef.current.x, c.state.position.z - playerPosRef.current.z);
          const fwdDot = vx * _camDirScratch.x + vy * _camDirScratch.y + vz * _camDirScratch.z;
          const perpDist =
            fwdDot > 0.2
              ? Math.hypot(
                  vx - _camDirScratch.x * fwdDot,
                  vy - _camDirScratch.y * fwdDot,
                  vz - _camDirScratch.z * fwdDot
                )
              : 999;

          const isMicro =
            c.state.species.rigTemplate === 'cynodont_mammaliaform' ||
            c.state.species.rigTemplate === 'gondwanan_mammal' ||
            c.state.species.rigTemplate === 'parareptile_micro';
          const isRhampho = c.state.species.rigTemplate === 'rhamphorhynchid_pterosaur';
          const isMarineCeph =
            c.state.species.id === 'eromanga_ammonite' ||
            c.state.species.id === 'eromanga_belemnite' ||
            c.state.species.id === 'png_belemnite' ||
            c.state.species.id === 'chimbuites_ammonite' ||
            c.state.species.id === 'turonian_ammonite' ||
            c.state.species.id === 'miria_ammonite';
          const isAquaticTarget = c.state.species.habitat === 'aquatic';
          // Generous Bio-Scanner lock sphere for underwater marine reptiles, schooling cephalopods, tiny fauna & pterosaurs!
          const tinyAimLock =
            (isMicro && d <= 20.0 && (perpDist <= 2.6 || d <= 4.2)) ||
            (isRhampho && d <= 28.0 && (perpDist <= 3.0 || d <= 4.2)) ||
            (isMarineCeph && d <= 28.0 && (perpDist <= 3.2 || d <= 5.5)) ||
            (isAquaticTarget && d <= 48.0 && (perpDist <= 4.8 || d <= 7.0));
          const score = tinyAimLock ? Math.min(d * 0.42, perpDist) : d;
          const maxLockDist = isAquaticTarget ? 48.0 : 44.0;
          if (d < maxLockDist && score < bestLockScore) {
            bestLockScore = score;
            bestLockId = c.state.id;
          }
        }
        if (bestLockId) {
          scannerLockedCreatureId = bestLockId;
          scannerLockHoldTimer = 4.0;
        }

        // Quick intuitive lock for Exposed Fossil Outcrops (Museum Specimens), Ediacaran fauna, Cretaceous Fungi, insects, dragonflies, carcasses, burrows, or tracks!
        if (aimedExposedOutcrop && scanProgressRef.current >= 0.55) {
          finalizeExcavatedOutcrop(aimedExposedOutcrop.id, aimedExposedOutcrop.node);
          RealAudioEngine.playAction('scanner_lock', 0);
          isScanningRef.current = false;
          scanProgressRef.current = 0;
        } else if (aimedEdiacaran && scanProgressRef.current >= 0.55) {
          const edEntry = SPECIES_CATALOG.find((s) => s.id === aimedEdiacaran.speciesId);
          if (edEntry) {
            scannedPopupRef.current = edEntry;
            scannedPopupTimerRef.current = 5.0;
            scannedTrackwayRef.current = `${aimedEdiacaran.label} · Nilpena Ediacaran Microbial Mat (~555 Ma)`;
            scannedTrackwayTimerRef.current = 4.4;
            if (!scannedIdsRef.current.has(edEntry.id)) {
              xpRef.current += 160;
              onSpeciesScannedRef.current(edEntry);
              applyQuestRewards(QuestSystem.recordScan(activeRegion, edEntry.id));
            }
          }
          RealAudioEngine.playAction('scanner_lock', 0);
          isScanningRef.current = false;
          scanProgressRef.current = 0;
        } else if (aimedReef && (!bestLockId || bestLockScore > 5.0) && scanProgressRef.current >= 0.55) {
          const reefEntry = SPECIES_CATALOG.find((s) => s.id === aimedReef.speciesId);
          if (reefEntry) {
            scannedPopupRef.current = reefEntry;
            scannedPopupTimerRef.current = 5.0;
            scannedTrackwayRef.current = `${aimedReef.label} · ${aimedReef.subtitle}`;
            scannedTrackwayTimerRef.current = 4.4;
            if (!scannedIdsRef.current.has(reefEntry.id)) {
              xpRef.current += 145;
              onSpeciesScannedRef.current(reefEntry);
              applyQuestRewards(QuestSystem.recordScan(activeRegion, reefEntry.id));
            }
          }
          RealAudioEngine.playAction('scanner_lock', 0);
          isScanningRef.current = false;
          scanProgressRef.current = 0;
        } else if (aimedConodont && (!bestLockId || bestLockScore > 5.0) && scanProgressRef.current >= 0.55) {
          const conEntry = SPECIES_CATALOG.find((s) => s.id === aimedConodont.speciesId);
          if (conEntry) {
            scannedPopupRef.current = conEntry;
            scannedPopupTimerRef.current = 5.0;
            scannedTrackwayRef.current = `${aimedConodont.name} · ${aimedConodont.eraLabel} (${aimedConodont.waterZoneName})`;
            scannedTrackwayTimerRef.current = 4.4;
            if (!scannedIdsRef.current.has(conEntry.id)) {
              xpRef.current += 145;
              onSpeciesScannedRef.current(conEntry);
              applyQuestRewards(QuestSystem.recordScan(activeRegion, conEntry.id));
            }
          }
          RealAudioEngine.playAction('scanner_lock', 0);
          isScanningRef.current = false;
          scanProgressRef.current = 0;
        } else if (aimedFungi && (!bestLockId || bestLockScore > 6.0) && scanProgressRef.current >= 0.6) {
          const fungiEntry = SPECIES_CATALOG.find((s) => s.id === 'cretaceous_fungi');
          if (fungiEntry) {
            scannedPopupRef.current = fungiEntry;
            scannedPopupTimerRef.current = 5.0;
            scannedTrackwayRef.current = `${aimedFungi.label} · Saprotrophic Forest Floor Decomposer`;
            scannedTrackwayTimerRef.current = 4.2;
            if (!scannedIdsRef.current.has(fungiEntry.id)) {
              xpRef.current += 130;
              onSpeciesScannedRef.current(fungiEntry);
              applyQuestRewards(QuestSystem.recordScan(activeRegion, fungiEntry.id));
            }
          }
          RealAudioEngine.playAction('scanner_lock', 0);
          isScanningRef.current = false;
          scanProgressRef.current = 0;
        } else if (aimedMicroEco && (!bestLockId || bestLockScore > 5.0) && scanProgressRef.current >= 0.6) {
          if (aimedMicroEco.type === 'fauna') {
            const insEntry = SPECIES_CATALOG.find((s) => s.id === aimedMicroEco.id);
            if (insEntry) {
              scannedPopupRef.current = insEntry;
              scannedPopupTimerRef.current = 5.0;
              scannedTrackwayRef.current = `${insEntry.name} · ${insEntry.formation}`;
              scannedTrackwayTimerRef.current = 4.4;
              if (!scannedIdsRef.current.has(insEntry.id)) {
                xpRef.current += 150;
                onSpeciesScannedRef.current(insEntry);
                applyQuestRewards(QuestSystem.recordScan(activeRegion, insEntry.id));
              }
            }
          } else {
            const flEntry = COMPENDIUM_FLORA_CATALOG.find(
              (f) => f.floraKind === aimedMicroEco.id || f.id === aimedMicroEco.id
            );
            if (flEntry) {
              scannedTrackwayRef.current = `${flEntry.name} · ${flEntry.formation} (${flEntry.ageMa})`;
              scannedTrackwayTimerRef.current = 4.8;
              if (!scannedIdsRef.current.has(flEntry.id)) {
                xpRef.current += flEntry.xpReward;
                onFloraScannedRef.current?.(flEntry.id);
                showActionToast(`Flora Logged: ${flEntry.name} (+${flEntry.xpReward} XP)`, 'build', 3.2);
              }
            }
          }
          RealAudioEngine.playAction('scanner_lock', 0);
          isScanningRef.current = false;
          scanProgressRef.current = 0;
        } else if (aimedKoonwarraInsect && (!bestLockId || bestLockScore > 5.5) && scanProgressRef.current >= 0.65) {
          const kwEntry = SPECIES_CATALOG.find((s) => s.id === 'koonwarra_pollinators');
          if (kwEntry) {
            scannedPopupRef.current = kwEntry;
            scannedPopupTimerRef.current = 5.0;
            scannedTrackwayRef.current = `${aimedKoonwarraInsect.label} · Koonwarra / Winton Ecology`;
            scannedTrackwayTimerRef.current = 4.2;
            if (!scannedIdsRef.current.has(kwEntry.id)) {
              xpRef.current += 150;
              onSpeciesScannedRef.current(kwEntry);
              applyQuestRewards(QuestSystem.recordScan(activeRegion, kwEntry.id));
            }
          }
          RealAudioEngine.playAction('scanner_lock', 0);
          RealAudioEngine.playCreatureCall('cretaceous_insects', 0.14, 2);
          isScanningRef.current = false;
          scanProgressRef.current = 0;
        } else if (aimedDragonfly && (!bestLockId || bestLockScore > 6.5) && scanProgressRef.current >= 0.65) {
          const targetInsectId = activeRegion === 'triassic_hawkesbury' ? 'triassic_dragonfly' : 'cordualadensa';
          const cordu = SPECIES_CATALOG.find((s) => s.id === targetInsectId);
          if (cordu) {
            scannedPopupRef.current = cordu;
            scannedPopupTimerRef.current = 5.0;
            if (!scannedIdsRef.current.has(cordu.id)) {
              xpRef.current += 150;
              onSpeciesScannedRef.current(cordu);
              applyQuestRewards(QuestSystem.recordScan(activeRegion, cordu.id));
            }
          }
          RealAudioEngine.playAction('scanner_lock', 0);
          isScanningRef.current = false;
          scanProgressRef.current = 0;
        } else if (
          aimedCarcass &&
          (aimedCarcass.raptorScavenged || aimedCarcass.speciesId === 'albertosaurus') &&
          scanProgressRef.current >= 0.65
        ) {
          if (aimedCarcass.raptorScavenged) {
            scannedTrackwayRef.current = 'Raking Raptor Tooth Marks on Tyrannosaur Jaw · 2026 UofA Discovery';
            scannedTrackwayTimerRef.current = 5.5;
            if (!scannedScavengedCarcassIds.has(aimedCarcass.id)) {
              scannedScavengedCarcassIds.add(aimedCarcass.id);
              xpRef.current += 150;
            }
          } else {
            scannedTrackwayRef.current = 'Downed Albertosaurus Carcass · Awaiting Dromaeosaurid Scavengers';
            scannedTrackwayTimerRef.current = 4.5;
          }
          RealAudioEngine.playAction('scanner_lock', 0);
          isScanningRef.current = false;
          scanProgressRef.current = 0;
        } else if (aimedBurrow && !bestLockId && scanProgressRef.current >= 0.72) {
          const burrowASL = !isCutler
            ? RealTerrainDEM.sampleTerrain(aimedBurrow.x, aimedBurrow.z).elevationASL
            : 0;
          const isPaleoceneBurrow =
            !isCutler &&
            aimedBurrow.kind === 'earth_root_tunnel' &&
            burrowASL >= 819.5 &&
            classifyAlbertaStrataEra(aimedBurrow.x, aimedBurrow.z, burrowASL) === 'scollard_kpg';
          if (aimedBurrow.residentOccupied || aimedBurrow.residentPeeking) {
            if (isCutler) {
              scannedTrackwayRef.current = 'Sandstone Cliff Crevice · Occupied by Halgaito Bolosaurid';
              const bolo = SPECIES_CATALOG.find((s) => s.id === 'halgaito_bolosaurid');
              if (bolo && !scannedIdsRef.current.has(bolo.id)) {
                xpRef.current += 150;
                onSpeciesScannedRef.current(bolo);
                applyQuestRewards(QuestSystem.recordScan(activeRegion, bolo.id));
              }
            } else if (isPaleoceneBurrow) {
              scannedTrackwayRef.current = 'Paleocene Root Burrow · Occupied by Parectypodus (Multituberculate)';
              onBurrowEcologyLoggedRef.current?.();
              const parecty = SPECIES_CATALOG.find((s) => s.id === 'parectypodus');
              if (parecty && !scannedIdsRef.current.has(parecty.id)) {
                xpRef.current += 150;
                onSpeciesScannedRef.current(parecty);
                applyQuestRewards(QuestSystem.recordScan(activeRegion, parecty.id));
              }
            } else {
              scannedTrackwayRef.current = 'Cynodont Tunnel · Occupied by Adelobasileus (Sheltering)';
              onBurrowEcologyLoggedRef.current?.();
              const adelo = SPECIES_CATALOG.find((s) => s.id === 'adelobasileus');
              if (adelo && !scannedIdsRef.current.has(adelo.id)) {
                xpRef.current += 150;
                onSpeciesScannedRef.current(adelo);
                applyQuestRewards(QuestSystem.recordScan(activeRegion, adelo.id));
              }
            }
            scannedTrackwayTimerRef.current = 5.0;
          } else {
            scannedTrackwayRef.current =
              aimedBurrow.kind === 'cliff_crevice'
                ? isCutler
                  ? 'Sandstone Cliff Crevice · Micro-Reptile Shelter'
                  : 'Cynodont Cliff Crevice · Unoccupied Shelter'
                : isPaleoceneBurrow
                  ? 'Paleocene Root Burrow · Unoccupied Mammal Refuge'
                  : 'Cynodont Tunnel · Unoccupied Root Burrow';
            scannedTrackwayTimerRef.current = 4.5;
          }
          RealAudioEngine.playAction('scanner_lock', 0);
          isScanningRef.current = false;
          scanProgressRef.current = 0;
        } else if (aimedDesertFlora && (!bestLockId || bestLockScore > 6.5) && scanProgressRef.current >= 0.6) {
          scannedTrackwayRef.current = `${aimedDesertFlora.label} · Suncarved Canyons Oasis & Dune Ecology`;
          scannedTrackwayTimerRef.current = 4.8;
          if (!scannedIdsRef.current.has(aimedDesertFlora.compendiumId)) {
            xpRef.current += 135;
            onFloraScannedRef.current?.(aimedDesertFlora.compendiumId);
            showActionToast(`Desert Flora Logged: ${aimedDesertFlora.label} (+135 XP)`, 'build', 3.2);
          }
          RealAudioEngine.playAction('scanner_lock', 0);
          isScanningRef.current = false;
          scanProgressRef.current = 0;
        } else if (aimedTempleRelic && (!bestLockId || bestLockScore > 6.5) && scanProgressRef.current >= 0.6) {
          scannedTrackwayRef.current = 'Lost Oasis Temple Relic · Pre-Cenozoic Sandstone Sanctuary';
          scannedTrackwayTimerRef.current = 5.2;
          xpRef.current += 80;
          showActionToast('Scanned Lost Oasis Temple Sanctuary (+80 XP · Approach Altar [E] to Claim)', 'build', 3.2);
          RealAudioEngine.playAction('scanner_lock', 0);
          isScanningRef.current = false;
          scanProgressRef.current = 0;
        } else if (aimedFlora && (!bestLockId || bestLockScore > 6.5) && scanProgressRef.current >= 0.65) {
          scannedTrackwayRef.current = `${aimedFlora.entry.name} · ${aimedFlora.entry.formation} (${aimedFlora.entry.ageMa})`;
          scannedTrackwayTimerRef.current = 4.8;
          if (!scannedIdsRef.current.has(aimedFlora.entry.id)) {
            xpRef.current += aimedFlora.entry.xpReward;
            onFloraScannedRef.current?.(aimedFlora.entry.id);
            showActionToast(
              `Flora Logged: ${aimedFlora.entry.name} (+${aimedFlora.entry.xpReward} XP)`,
              'build',
              3.2
            );
          }
          RealAudioEngine.playAction('scanner_lock', 0);
          isScanningRef.current = false;
          scanProgressRef.current = 0;
        } else if (aimedTrack && _camDirScratch.y < -0.14 && scanProgressRef.current >= 0.55) {
          scannedTrackwayRef.current = aimedTrack.label;
          scannedTrackwayTimerRef.current = 4.5;
          if (!aimedTrack.alreadyScanned && MudTrackSystem.markTrackScanned(aimedTrack.trackId)) {
            xpRef.current += aimedTrack.xpReward;
          }
          RealAudioEngine.playAction('scanner_lock', 0);
          isScanningRef.current = false;
          scanProgressRef.current = 0;
        } else if (scanProgressRef.current >= 1.0) {
          const creatures = spawner.getActiveCreatures();
          let nearestC: Species | null = null;
          let minScore = 42.0;
          for (const c of creatures) {
            if (c.state.isDead || c.state.isHiddenInBurrow) continue;
            const vx = c.state.position.x - camera.position.x;
            const vy = c.state.position.y + 0.1 - camera.position.y;
            const vz = c.state.position.z - camera.position.z;
            const d = Math.hypot(c.state.position.x - playerPosRef.current.x, c.state.position.z - playerPosRef.current.z);
            const fwdDot = vx * _camDirScratch.x + vy * _camDirScratch.y + vz * _camDirScratch.z;
            const perpDist =
              fwdDot > 0.2
                ? Math.hypot(
                    vx - _camDirScratch.x * fwdDot,
                    vy - _camDirScratch.y * fwdDot,
                    vz - _camDirScratch.z * fwdDot
                  )
                : 999;

            const isMicro =
              c.state.species.rigTemplate === 'cynodont_mammaliaform' ||
              c.state.species.rigTemplate === 'gondwanan_mammal' ||
              c.state.species.rigTemplate === 'parareptile_micro' ||
              c.state.species.lengthMeters < 0.85;
            const isRhampho = c.state.species.rigTemplate === 'rhamphorhynchid_pterosaur';
            const tinyAimLock =
              (isMicro && d <= 18.0 && (perpDist <= 2.4 || d <= 3.6)) ||
              (isRhampho && d <= 28.0 && (perpDist <= 3.0 || d <= 4.2));
            const score = tinyAimLock ? Math.min(d * 0.42, perpDist) : d;
            if (d < 42.0 && score < minScore) {
              minScore = score;
              nearestC = c.state.species;
              scannerLockedCreatureId = c.state.id;
              scannerLockHoldTimer = 5.0;
            }
          }
          if (nearestC) {
            scannedPopupRef.current = nearestC;
            scannedPopupTimerRef.current = 5.0;
            if (nearestC.id === 'adelobasileus' || nearestC.id === 'parectypodus') {
              onBurrowEcologyLoggedRef.current?.();
            }
            const lockedCreature = scannerLockedCreatureId
              ? creatures.find((cr) => cr.state.id === scannerLockedCreatureId)
              : undefined;
            if (lockedCreature && lockedCreature.state.documentaryState) {
              recordDocumentaryObservation(lockedCreature.state);
            }
            if (!scannedIdsRef.current.has(nearestC.id)) {
              const bonusXp =
                nearestC.rigTemplate === 'cynodont_mammaliaform' ||
                nearestC.rigTemplate === 'gondwanan_mammal' ||
                nearestC.rigTemplate === 'parareptile_micro' ||
                nearestC.rigTemplate === 'rhamphorhynchid_pterosaur' ||
                nearestC.rigTemplate === 'prehistoric_insect' ||
                nearestC.rigTemplate === 'prehistoric_arachnid'
                  ? 150
                  : 100;
              xpRef.current += bonusXp;
              onSpeciesScannedRef.current(nearestC);
              applyQuestRewards(QuestSystem.recordScan(activeRegion, nearestC.id));
              RealAudioEngine.playAction('scanner_lock', 0);
            }
          } else if (aimedKoonwarraInsect) {
            const kwEntry = SPECIES_CATALOG.find((s) => s.id === 'koonwarra_pollinators');
            if (kwEntry) {
              scannedPopupRef.current = kwEntry;
              scannedPopupTimerRef.current = 5.0;
              scannedTrackwayRef.current = `${aimedKoonwarraInsect.label} · Koonwarra / Winton Ecology`;
              scannedTrackwayTimerRef.current = 4.2;
              if (!scannedIdsRef.current.has(kwEntry.id)) {
                xpRef.current += 150;
                onSpeciesScannedRef.current(kwEntry);
                applyQuestRewards(QuestSystem.recordScan(activeRegion, kwEntry.id));
              }
            }
            RealAudioEngine.playAction('scanner_lock', 0);
            RealAudioEngine.playCreatureCall('cretaceous_insects', 0.14, 2);
          } else if (aimedDragonfly) {
            const cordu = SPECIES_CATALOG.find((s) => s.id === 'cordualadensa');
            if (cordu) {
              scannedPopupRef.current = cordu;
              scannedPopupTimerRef.current = 5.0;
              if (!scannedIdsRef.current.has(cordu.id)) {
                xpRef.current += 150;
                onSpeciesScannedRef.current(cordu);
                applyQuestRewards(QuestSystem.recordScan(activeRegion, cordu.id));
              }
            }
            RealAudioEngine.playAction('scanner_lock', 0);
          } else if (aimedCarcass) {
            if (aimedCarcass.raptorScavenged) {
              scannedTrackwayRef.current = 'Raking Raptor Tooth Marks on Tyrannosaur Jaw · 2026 UofA Discovery';
              scannedTrackwayTimerRef.current = 5.5;
              if (!scannedScavengedCarcassIds.has(aimedCarcass.id)) {
                scannedScavengedCarcassIds.add(aimedCarcass.id);
                xpRef.current += 150;
              }
            } else {
              scannedTrackwayRef.current = `Carcass · ${aimedCarcass.speciesName} (${aimedCarcass.remainingBites} bites left)`;
              scannedTrackwayTimerRef.current = 4.5;
            }
            RealAudioEngine.playAction('scanner_lock', 0);
          } else if (aimedBurrow) {
            const burrowASL = !isCutler
              ? RealTerrainDEM.sampleTerrain(aimedBurrow.x, aimedBurrow.z).elevationASL
              : 0;
            const isPaleoceneBurrow =
              !isCutler &&
              aimedBurrow.kind === 'earth_root_tunnel' &&
              burrowASL >= 819.5 &&
              classifyAlbertaStrataEra(aimedBurrow.x, aimedBurrow.z, burrowASL) === 'scollard_kpg';
            if (aimedBurrow.residentOccupied || aimedBurrow.residentPeeking) {
              if (isCutler) {
                scannedTrackwayRef.current = 'Sandstone Cliff Crevice · Occupied by Halgaito Bolosaurid';
                const bolo = SPECIES_CATALOG.find((s) => s.id === 'halgaito_bolosaurid');
                if (bolo && !scannedIdsRef.current.has(bolo.id)) {
                  xpRef.current += 150;
                  onSpeciesScannedRef.current(bolo);
                  applyQuestRewards(QuestSystem.recordScan(activeRegion, bolo.id));
                }
              } else if (isPaleoceneBurrow) {
                scannedTrackwayRef.current = 'Paleocene Root Burrow · Occupied by Parectypodus (Multituberculate)';
                onBurrowEcologyLoggedRef.current?.();
                const parecty = SPECIES_CATALOG.find((s) => s.id === 'parectypodus');
                if (parecty && !scannedIdsRef.current.has(parecty.id)) {
                  xpRef.current += 150;
                  onSpeciesScannedRef.current(parecty);
                  applyQuestRewards(QuestSystem.recordScan(activeRegion, parecty.id));
                }
              } else {
                scannedTrackwayRef.current = 'Cynodont Tunnel · Occupied by Adelobasileus (Sheltering)';
                onBurrowEcologyLoggedRef.current?.();
                const adelo = SPECIES_CATALOG.find((s) => s.id === 'adelobasileus');
                if (adelo && !scannedIdsRef.current.has(adelo.id)) {
                  xpRef.current += 150;
                  onSpeciesScannedRef.current(adelo);
                  applyQuestRewards(QuestSystem.recordScan(activeRegion, adelo.id));
                }
              }
              scannedTrackwayTimerRef.current = 5.0;
            } else {
              scannedTrackwayRef.current =
                aimedBurrow.kind === 'cliff_crevice'
                  ? isCutler
                    ? 'Sandstone Cliff Crevice · Micro-Reptile Shelter'
                    : 'Cynodont Cliff Crevice · Unoccupied Shelter'
                  : isPaleoceneBurrow
                    ? 'Paleocene Root Burrow · Unoccupied Mammal Refuge'
                    : 'Cynodont Tunnel · Unoccupied Root Burrow';
              scannedTrackwayTimerRef.current = 4.5;
            }
            RealAudioEngine.playAction('scanner_lock', 0);
          } else if (aimedTrack) {
            scannedTrackwayRef.current = aimedTrack.label;
            scannedTrackwayTimerRef.current = 4.5;
            if (!aimedTrack.alreadyScanned && MudTrackSystem.markTrackScanned(aimedTrack.trackId)) {
              xpRef.current += aimedTrack.xpReward;
            }
            RealAudioEngine.playAction('scanner_lock', 0);
          } else if (aimedDesertFlora) {
            scannedTrackwayRef.current = `${aimedDesertFlora.label} · Suncarved Canyons Oasis & Dune Ecology`;
            scannedTrackwayTimerRef.current = 4.8;
            if (!scannedIdsRef.current.has(aimedDesertFlora.compendiumId)) {
              xpRef.current += 135;
              onFloraScannedRef.current?.(aimedDesertFlora.compendiumId);
              showActionToast(`Desert Flora Logged: ${aimedDesertFlora.label} (+135 XP)`, 'build', 3.2);
            }
            RealAudioEngine.playAction('scanner_lock', 0);
          } else if (aimedFlora) {
            scannedTrackwayRef.current = `${aimedFlora.entry.name} · ${aimedFlora.entry.formation} (${aimedFlora.entry.ageMa})`;
            scannedTrackwayTimerRef.current = 4.8;
            if (!scannedIdsRef.current.has(aimedFlora.entry.id)) {
              xpRef.current += aimedFlora.entry.xpReward;
              onFloraScannedRef.current?.(aimedFlora.entry.id);
              showActionToast(
                `Flora Logged: ${aimedFlora.entry.name} (+${aimedFlora.entry.xpReward} XP)`,
                'build',
                3.2
              );
            }
            RealAudioEngine.playAction('scanner_lock', 0);
          }
          isScanningRef.current = false;
          scanProgressRef.current = 0;
        }
      } else {
        scanProgressRef.current = Math.max(0, scanProgressRef.current - delta * 2.0);
      }

      // 3D Survey Beacon
      const activeBeacon = activeBeaconRef.current;
      if (activeBeacon && beaconGroupRef.current) {
        beaconGroupRef.current.visible = true;
        const bY = RealTerrainDEM.sampleTerrain(activeBeacon.worldX, activeBeacon.worldZ).y;
        beaconGroupRef.current.position.set(activeBeacon.worldX, bY, activeBeacon.worldZ);
        beaconBeamMat.opacity = 0.48 + Math.sin(time * 3.5) * 0.18;
      } else if (beaconGroupRef.current) {
        beaconGroupRef.current.visible = false;
      }

      // Throttle HUD React updates to >= 165ms AND emit only when visible HUD values actually change
      hudEmitTimer += delta;
      if (hudEmitTimer >= 0.165) {
        hudEmitTimer = 0;

        let interactPrompt: string | null = null;
        if (!inVehicle && baseBuilder.isBuildMode) {
          const buildAimed = baseBuilder.getAimedPlacedPiece(camera, playerPosRef.current, 7.5);
          if (buildAimed) {
            interactPrompt = `[RMB / X] Pick Up ${baseBuilder.getPieceDisplayName(buildAimed)} (${baseBuilder.getPickupTagForPiece(buildAimed)})`;
          }
        }
        if (!interactPrompt && !inVehicle && !baseBuilder.isBuildMode) {
          const recProj = weaponSystem.findNearestRecoverable(playerPosRef.current);
          if (recProj) {
            interactPrompt = recProj.prompt;
          }
        }
        if (!interactPrompt && !inVehicle && !baseBuilder.isBuildMode) {
          const nestFeather = spawner.herdManager.findNearestNestFeather(playerPosRef.current);
          if (nestFeather) {
            interactPrompt = nestFeather.prompt;
          }
        }
        if (!interactPrompt && !inVehicle && !baseBuilder.isBuildMode) {
          const tranqTarget = spawner.findNearestTranquilized(playerPosRef.current, 5.2);
          if (tranqTarget) {
            interactPrompt = tranqTarget.prompt;
          }
        }
        if (!interactPrompt && !inVehicle && !baseBuilder.isBuildMode) {
          camera.getWorldDirection(_camDirScratch);
          const carcassTarget = spawner.carcassSystem.findHarvestableTarget(
            playerPosRef.current,
            camera.position,
            _camDirScratch,
            4.4
          );
          if (carcassTarget) {
            interactPrompt = carcassTarget.prompt;
          }
        }
        if (!interactPrompt && !inVehicle && !baseBuilder.isBuildMode) {
          const gateTarget = gateSystem.findNearestInteraction(playerPosRef.current);
          if (gateTarget) {
            interactPrompt = gateTarget.prompt;
          }
        }
        if (!interactPrompt && seatedStateRef.current) {
          interactPrompt = `[E] or [W/A/S/D] Stand Up from ${seatedStateRef.current.label} (+Stamina Recovery)`;
        }
        if (!interactPrompt && !inVehicle && !baseBuilder.isBuildMode) {
          const builtInteract = baseBuilder.findNearestInteractable(playerPosRef.current);
          if (builtInteract) {
            interactPrompt = `${builtInteract.prompt}  ·  [X] Pick Up (${baseBuilder.getPickupTagForPiece(builtInteract.piece)})`;
          }
        }
        if (!interactPrompt && !inVehicle && !baseBuilder.isBuildMode) {
          const aimedBuilt = baseBuilder.getAimedPlacedPiece(camera, playerPosRef.current, 6.2);
          if (aimedBuilt) {
            interactPrompt = `[X] Pick Up ${baseBuilder.getPieceDisplayName(aimedBuilt)} (${baseBuilder.getPickupTagForPiece(aimedBuilt)})`;
          }
        }
        if (!interactPrompt && !inVehicle && !baseBuilder.isBuildMode) {
          const aimedProp = craftingSystem.findAimedPlacedProp(camera, playerPosRef.current, 5.6);
          if (aimedProp) {
            interactPrompt =
              aimedProp.type === 'campfire'
                ? '[E] Campfire Cooking Pot  ·  [X] Pick Up (100% Refund)'
                : '[R] Rest in Field Tent  ·  [X] Pick Up (100% Refund)';
          }
        }
        if (!interactPrompt && !inVehicle && !baseBuilder.isBuildMode) {
          const nearFruit = fruitNodes.findNearestHarvestable(playerPosRef.current, 4.0);
          if (nearFruit) {
            interactPrompt = nearFruit.spec.edibleRaw
              ? `[E] Forage ${nearFruit.spec.name}`
              : `[E] Forage ${nearFruit.spec.name} (Roast at Campfire)`;
          }
        }
        if (!interactPrompt && !inVehicle && !baseBuilder.isBuildMode && activeRegion === 'suncarved_canyons') {
          const { ax, az } = getHorizontalAim();
          const templeNear = suncarvedCanyons.findTempleInteractionInFront(playerPosRef.current, ax, az, 4.6);
          if (templeNear && !templeNear.alreadyClaimed) {
            interactPrompt = `[E] Open / Claim ${templeNear.label}`;
          } else {
            const nearDf = suncarvedCanyons.findGatherableDesertFlora(playerPosRef.current, 4.2);
            if (nearDf) {
              interactPrompt = `[E] Gather ${nearDf.label}${nearDf.choppable ? ' · [LMB Axe] Chop' : ''}`;
            }
          }
        }
        if (!interactPrompt && !inVehicle && !baseBuilder.isBuildMode) {
          const nearAuFlora = FloraLifecycleSystem.findNearestGatherableFlora(playerPosRef.current, 4.2);
          if (nearAuFlora) {
            interactPrompt = `[E] Gather ${nearAuFlora.entry.name} (${nearAuFlora.entry.harvestDropsLabel})`;
          }
        }
        if (!interactPrompt && !inVehicle && !baseBuilder.isBuildMode) {
          const nearMicroFlower = microEcology.findNearestGatherableFlower(
            playerPosRef.current.x,
            playerPosRef.current.y,
            playerPosRef.current.z,
            3.8,
            time
          );
          if (nearMicroFlower) {
            interactPrompt = `[E] Gather ${nearMicroFlower.label} (+2 Herbs, +1 Seed)`;
          }
        }
        if (!interactPrompt && !inVehicle && !baseBuilder.isBuildMode) {
          const nearLooseRock = looseRocks.findAimedOrNearbyRock(camera, playerPosRef.current, 4.2);
          if (nearLooseRock) {
            interactPrompt = nearLooseRock.prompt;
          }
        }
        if (!interactPrompt && !inVehicle && !baseBuilder.isBuildMode) {
          const nearBranch = fallenBranches.findAimedOrNearbyBranch(camera, playerPosRef.current, 4.2);
          if (nearBranch) {
            interactPrompt = nearBranch.prompt;
          }
        }
        if (!interactPrompt && !baseBuilder.isBuildMode) {
          for (const node of chunkManager.activeFossilNodes.values()) {
            const d = Math.hypot(node.x - playerPosRef.current.x, node.z - playerPosRef.current.z);
            if (d < 4.6 && !node.excavated) {
              interactPrompt = node.specimenName
                ? `[LMB / F] Sample ${node.specimenName} (${node.strataDepth})`
                : `[LMB / F] Excavate ${node.fossilName} (${node.strataDepth})`;
              break;
            }
          }
        }
        if (!interactPrompt && !baseBuilder.isBuildMode) {
          for (const node of craftingSystem.worldNodes.values()) {
            const d = node.position.distanceTo(playerPosRef.current);
            if (d < 4.0 && !node.isHarvested) {
              interactPrompt = `[F] Gather ${node.name}`;
              break;
            }
          }
        }
        if (!interactPrompt && !baseBuilder.isBuildMode) {
          const fallenLog = TreeToppleSystem.findNearestHarvestableLog(playerPosRef.current, 4.2);
          if (fallenLog) {
            interactPrompt = `[LMB / F] Chop Fallen Timber (+${fallenLog.timberAmount} Timber)`;
          }
        }
        if (!interactPrompt && !inVehicle && !baseBuilder.isBuildMode) {
          if (choppableInFront) {
            const chopDrops =
              choppableInFront.kind === 'austrosequoia' || choppableInFront.kind === 'pinus_mundayi'
                ? '+4 Timber, +3 Sticks, +2 Amber Resin'
                : '+4 Timber';
            interactPrompt = `[LMB] Chop ${FloraLifecycleSystem.getTreeDisplayName(choppableInFront.kind)} (${chopDrops})`;
          } else if (activeToolRef.current === 'rock_hammer') {
            const { ax, az } = getHorizontalAim();
            const dOre =
              activeRegion === 'suncarved_canyons'
                ? suncarvedCanyons.findMineableDepositInFront(playerPosRef.current, ax, az, 4.8)
                : null;
            if (dOre) {
              interactPrompt = `[LMB] Mine ${dOre.label} (Tier ${dOre.requiredTier} Pick)`;
            } else {
              const volcHit = obsidianCaldera.findMineableOutcropInFront(playerPosRef.current, ax, az);
              if (volcHit) {
                interactPrompt = `[LMB] Mine ${volcHit.label} (+2 Stone, +1 Ore)`;
              } else {
                const chippableRock = findChippableStoneInFront();
                if (chippableRock) {
                  interactPrompt = chippableRock.id.startsWith('gunflint_iron_')
                    ? '[LMB] Mine Gunflint Banded Iron Ore Vein (+1 Ore, +2 Flint)'
                    : `[LMB] Chip ${chippableRock.kind === 'hoodoo' ? 'Sandstone Outcrop' : 'Field Boulder'} (+2 Cut Stone)`;
                }
              }
            }
          }
        }

        if (!interactPrompt && !inVehicle && !baseBuilder.isBuildMode && p1MountedCreatureId) {
          interactPrompt = '[E / V] Dismount Dinosaur Seat 1';
        }
        if (!interactPrompt && !inVehicle && !baseBuilder.isBuildMode && !p1MountedCreatureId) {
          const tamedPromptDino = spawner.getActiveCreatures().find(
            (c) =>
              c.state.isTamed &&
              !c.state.isDead &&
              c.state.species.habitat !== 'aquatic' &&
              !c.state.driverRider &&
              Math.hypot(c.state.position.x - playerPosRef.current.x, c.state.position.z - playerPosRef.current.z) < 5.5
          );
          if (tamedPromptDino) {
            interactPrompt = `[E] Ride ${tamedPromptDino.state.species.name} Seat 1 (Driver) · P2 [/] Seat 2 (Gunner)`;
          }
        }
        if (!interactPrompt && !inVehicle && !baseBuilder.isBuildMode && !p1MountedCreatureId) {
          const wildFeedDino = spawner.getActiveCreatures().find(
            (c) =>
              !c.state.isTamed &&
              !c.state.isDead &&
              c.state.species.habitat !== 'aquatic' &&
              Math.hypot(c.state.position.x - playerPosRef.current.x, c.state.position.z - playerPosRef.current.z) < 5.6
          );
          if (wildFeedDino && (wildFeedDino.state.species.diet === 'herbivore' || craftingSystem.getKitCount('apex_scent_lure') > 0)) {
            interactPrompt = `[E] Feed / Tame ${wildFeedDino.state.species.name} (${Math.round(wildFeedDino.state.tameProgress ?? 0)}%)`;
          }
        }

        const nearCrashCamp = Math.hypot(playerPosRef.current.x, playerPosRef.current.z) < 14.0;
        const canRestAtCamp =
          !inVehicle &&
          !isKnockedOutRef.current &&
          (nearCrashCamp ||
            craftingSystem.isNearCampRestZone(playerPosRef.current) ||
            baseBuilder.isNearBuiltRestOrWarmth(playerPosRef.current));

        let vehiclePrompt: string | null = null;
        const nearbyV = vehicleController.getNearbyVehicle(playerPosRef.current);
        if (nearbyV && !inVehicle) {
          vehiclePrompt = nearbyV.needsRepair
            ? `[V] ${nearbyV.name} (Needs Aviation Repair Kit [C])`
            : `[V] Drive / Pilot ${nearbyV.name}`;
        }

        const activeOuterSectorForGps =
          activeRegion === 'eromanga_winton'
            ? getUnifiedCretaceousSectorAt(playerPosRef.current.x, playerPosRef.current.z)
            : null;
        const curGPS = activeOuterSectorForGps
          ? localTangentMetersToGps(
              playerPosRef.current.x - activeOuterSectorForGps.anchorX,
              playerPosRef.current.z - activeOuterSectorForGps.anchorZ,
              activeOuterSectorForGps.lat,
              activeOuterSectorForGps.lon
            )
          : GeoProjection.metersToLatLon(playerPosRef.current.x, playerPosRef.current.z);
        const heading = GeoProjection.formatHeading(playerYawRef.current);
        const beaconDist = activeBeacon
          ? Math.round(Math.hypot(activeBeacon.worldX - playerPosRef.current.x, activeBeacon.worldZ - playerPosRef.current.z))
          : null;

        const terrainSample = RealTerrainDEM.sampleTerrain(playerPosRef.current.x, playerPosRef.current.z);
        const groundTriY = RealTerrainDEM.getTerrainHeight(playerPosRef.current.x, playerPosRef.current.z);
        const groundASL = RealTerrainDEM.getRawElevationASL(playerPosRef.current.x, playerPosRef.current.z, 14).elevationASL;
        const aboveGround = Math.max(0, playerPosRef.current.y - groundTriY);

        let scannerLockInfo: ScannerLockInfo | null = null;
        const hudLockTargetId =
          scannerLockedCreatureId ?? weaponSystem.getRecentCombatHitCreatureId(performance.now());
        if (hudLockTargetId) {
          const targetEntry = spawner.getActiveCreatures().find((c) => c.state.id === hudLockTargetId);
          if (targetEntry && !targetEntry.state.isDead) {
            const st = targetEntry.state;
            const aggroLabel =
              st.isEnraged
                ? 'ENRAGED APEX'
                : st.isWindup
                  ? 'WIND-UP ATTACK'
                  : st.behavior === 'fight_back'
                    ? 'COUNTER-ATTACK'
                    : st.behavior === 'back_up'
                      ? 'SPACING / WIND-UP'
                      : st.behavior === 'rally_backup'
                        ? 'HERD RALLY'
                        : st.behavior === 'flank'
                          ? 'PACK FLANKING'
                          : st.behavior === 'defensive_ring'
                            ? 'DEFENSIVE HORN LINE'
                            : st.behavior === 'defensive_retreat'
                              ? 'DEFENSIVE RETREAT'
                              : st.behavior === 'stagger'
                                ? 'STAGGERED'
                                : st.behavior === 'curl_defense' || st.currentAnimation === 'curl_defense'
                                  ? 'CURLED ARMOR DEFENSE'
                                  : st.currentAnimation === 'threat_display'
                                    ? 'SAIL THREAT FLARE'
                                    : st.behavior === 'warn_threat'
                                      ? 'TERRITORIAL WARN'
                                      : st.behavior === 'attack' || st.behavior === 'ambush_sprint'
                                        ? 'ACTIVE AGGRO'
                                        : st.behavior === 'stalk'
                                          ? 'STALKING'
                                          : st.behavior === 'flee'
                                            ? 'FLEEING'
                                            : st.behavior === 'sun_bask'
                                              ? 'SUN-BASKING'
                                              : st.behavior === 'evade_breach'
                                                ? 'EVADING BREACH'
                                                : st.behavior === 'river_swoop'
                                                  ? 'RIVER SKIMMING'
                                                  : st.behavior === 'perch_idle'
                                                    ? 'PERCHED SCAN'
                                                    : st.behavior === 'flutter_glide'
                                                      ? 'FLUTTER-GLIDE'
                                                      : st.behavior === 'peek_tunnel'
                                                        ? 'TUNNEL PEEKING'
                                                        : st.behavior === 'bolt_to_burrow'
                                                          ? 'BOLTING TO BURROW'
                                                          : st.behavior === 'tranquilized'
                                                            ? 'TRANQUILIZED'
                                                            : st.behavior === 'resting_in_burrow' || st.behavior === 'hidden_inside'
                                                              ? 'SHELTERING IN TUNNEL'
                                                              : st.aggroTargetId
                                                                ? 'ENGAGED'
                                                                : 'CALM';
            scannerLockInfo = {
              name: st.species.name,
              hp: Math.ceil(st.health),
              maxHp: st.maxHealth,
              behavior: st.behavior,
              weaponType: st.weaponType,
              aggroLabel,
              torpor: Math.round(st.torpor ?? 0),
              maxTorpor: st.maxTorpor ?? 100,
              isTranquilized: st.behavior === 'tranquilized',
              customNickname: st.customNickname,
              isArmored: !!st.isArmored,
              isEnraged: !!st.isEnraged,
              isWindup: !!st.isWindup,
              windupType: st.windupType ?? null,
              documentaryState: st.documentaryState ?? null,
            };
          }
        }

        // Check landmark proximity for Expedition Quests
        for (const camp of eraSpec.spawnCamps) {
          if (visitedLandmarkIds.has(camp.id)) continue;
          const distCamp = Math.hypot(camp.worldX - playerPosRef.current.x, camp.worldZ - playerPosRef.current.z);
          if (distCamp <= 65) {
            visitedLandmarkIds.add(camp.id);
            applyQuestRewards(QuestSystem.recordLandmarkVisit(activeRegion, camp.id));
          }
        }

        let currentPermianEraId: PermianStrataEraId | undefined;
        let permianBearingHint: string | null = null;
        let currentAlbertaEraId: AlbertaStrataEraId | undefined;
        let albertaBearingHint: string | null = null;
        let currentIceAgeZoneId: IceAgeZoneId | undefined;
        let iceAgeBearingHint: string | null = null;
        let currentKemKemZoneId: KemKemZoneId | undefined;
        let kemKemBearingHint: string | null = null;
        if (isPaleoDem) {
          // Unified 1:1 Paleo-DEM worlds track position & localities dynamically via EraWorldRegistry
        } else if (isKemKem) {
          currentKemKemZoneId = classifyKemKemZone(
            playerPosRef.current.x,
            playerPosRef.current.z,
            groundASL
          );
          if (!discoveredKemKemZonesRef.current.has(currentKemKemZoneId)) {
            onDiscoverKemKemZoneRef.current?.(currentKemKemZoneId);
          }
          const bearing = getNextUndiscoveredKemKemZoneBearing(
            playerPosRef.current.x,
            playerPosRef.current.z,
            groundASL,
            discoveredKemKemZonesRef.current
          );
          kemKemBearingHint = bearing?.hintText ?? null;
        } else if (isIceAge) {
          currentIceAgeZoneId = classifyIceAgeZone(
            playerPosRef.current.x,
            playerPosRef.current.z,
            groundASL
          );
          if (!discoveredIceAgeZonesRef.current.has(currentIceAgeZoneId)) {
            onDiscoverIceAgeZoneRef.current?.(currentIceAgeZoneId);
          }
          const bearing = getNextUndiscoveredIceAgeZoneBearing(
            playerPosRef.current.x,
            playerPosRef.current.z,
            groundASL,
            discoveredIceAgeZonesRef.current
          );
          iceAgeBearingHint = bearing?.hintText ?? null;
        } else if (isCutler) {
          currentPermianEraId = classifyCutlerStrataEra(
            playerPosRef.current.x,
            playerPosRef.current.z,
            groundASL
          );
          if (!discoveredErasRef.current.has(currentPermianEraId)) {
            onDiscoverPermianEraRef.current?.(currentPermianEraId);
          }
          const bearing = getNextUndiscoveredEraBearing(
            playerPosRef.current.x,
            playerPosRef.current.z,
            groundASL,
            discoveredErasRef.current
          );
          permianBearingHint = bearing?.hintText ?? null;
        } else {
          currentAlbertaEraId = classifyAlbertaStrataEra(
            playerPosRef.current.x,
            playerPosRef.current.z,
            groundASL
          );
          if (!discoveredAlbertaErasRef.current.has(currentAlbertaEraId)) {
            onDiscoverAlbertaEraRef.current?.(currentAlbertaEraId);
          }
          const bearing = getNextUndiscoveredAlbertaEraBearing(
            playerPosRef.current.x,
            playerPosRef.current.z,
            groundASL,
            discoveredAlbertaErasRef.current
          );
          albertaBearingHint = bearing?.hintText ?? null;
        }

        // Refresh Thermal Night-Vision Visor material highlights periodically
        if (thermalVisorOn) {
          thermalRefreshTimer += 0.135;
          if (thermalRefreshTimer >= 0.45) {
            thermalRefreshTimer = 0;
            refreshThermalHighlights();
          }
        }

        // Populate pre-allocated Seismic & Acoustic Sonar contacts (<= 90m, zero allocations)
        const sonarEnabled =
          BetaFeatureManager.isEnabled('seismicSonarPing') &&
          (craftingSystem.getKitCount('seismic_sonar_pod') > 0 || baseBuilder.freeBuild);
        sonarTelemetryScratch.active = sonarEnabled;
        sonarTelemetryScratch.stormWarning = effIsStormy;
        sonarTelemetryScratch.contacts.length = 0;
        if (sonarEnabled) {
          const pxS = playerPosRef.current.x;
          const pzS = playerPosRef.current.z;
          let slotIdx = 0;
          const creaturesSonar = spawner.getActiveCreatures();
          for (let ci = 0; ci < creaturesSonar.length && slotIdx < SONAR_MAX_CONTACTS; ci++) {
            const c = creaturesSonar[ci];
            if (c.state.isDead || c.state.species.diet !== 'carnivore') continue;
            const dxS = c.state.position.x - pxS;
            const dzS = c.state.position.z - pzS;
            if (dxS * dxS + dzS * dzS > 90 * 90) continue;
            const slot = sonarContactPool[slotIdx++];
            slot.dx = dxS;
            slot.dz = dzS;
            slot.kind = 'predator';
            slot.label = c.state.species.name;
            sonarTelemetryScratch.contacts.push(slot);
          }
          for (const nest of spawner.herdManager.nests.values()) {
            if (slotIdx >= SONAR_MAX_CONTACTS) break;
            const dxN = nest.x - pxS;
            const dzN = nest.z - pzS;
            if (dxN * dxN + dzN * dzN > 90 * 90) continue;
            const slot = sonarContactPool[slotIdx++];
            slot.dx = dxN;
            slot.dz = dzN;
            slot.kind = 'nest';
            slot.label = 'Nest';
            sonarTelemetryScratch.contacts.push(slot);
          }
          for (const fnode of chunkManager.activeFossilNodes.values()) {
            if (slotIdx >= SONAR_MAX_CONTACTS) break;
            if (fnode.excavated) continue;
            const dxF = fnode.x - pxS;
            const dzF = fnode.z - pzS;
            if (dxF * dxF + dzF * dzF > 90 * 90) continue;
            const slot = sonarContactPool[slotIdx++];
            slot.dx = dxF;
            slot.dz = dzF;
            slot.kind = 'rare';
            slot.label = fnode.specimenName ?? fnode.fossilName;
            sonarTelemetryScratch.contacts.push(slot);
          }
        }
        const droneDistM = droneActive ? Math.round(dronePos.distanceTo(playerPosRef.current)) : 0;

        const activeVehForHud = inVehicle && currentVehId
          ? vehicleController.vehicles.get(currentVehId) ?? null
          : null;
        const calNow = WorldCalendar.getDate();
        const weaponInvNow = weaponSystem.getInventorySnapshot();
        const buildPreviewNow = baseBuilder.getLastPreview();
        const survivalNow = survivalSystem.getSnapshot();
        const elevTotalNow = groundASL + aboveGround;
        const tranqAdsCombined = tranqAdsNow || magnumAdsNow;
        const toastKey = actionToastRef.current
          ? `${actionToastRef.current.text}|${actionToastRef.current.tone}`
          : '';
        const lockKey = scannerLockInfo
          ? `${scannerLockInfo.name}|${scannerLockInfo.hp}|${scannerLockInfo.aggroLabel}|${scannerLockInfo.torpor}|${scannerLockInfo.isArmored ? 1 : 0}|${scannerLockInfo.isEnraged ? 1 : 0}|${scannerLockInfo.isWindup ? 1 : 0}|${scannerLockInfo.documentaryState ?? ''}`
          : '';
        const vehHudKey = activeVehForHud
          ? `${activeVehForHud.id}|${activeVehForHud.speedKmh}|${activeVehForHud.engineRpm}|${activeVehForHud.isTurbo ? 1 : 0}|${Math.round(activeVehForHud.position.y)}|${Math.round((activeVehForHud.throttleLevel ?? 0) * 100)}`
          : '';

        const nextHudSig = [
          curGPS.lat.toFixed(5),
          curGPS.lon.toFixed(5),
          elevTotalNow.toFixed(1),
          heading.bearing,
          beaconDist ?? -1,
          Math.round(calderaMonsoon.insideCaldera ? calderaMonsoon.tempC : weather.temperatureC),
          Math.round(calderaMonsoon.insideCaldera ? effWindSpeedKmh : weather.windSpeedKmh),
          effIsRaining ? 1 : 0,
          effIsStormy ? 1 : 0,
          weather.isSnowing ? 1 : 0,
          calderaMonsoon.insideCaldera ? calderaMonsoon.phaseLabel : weather.conditionDescription,
          calNow.totalDays,
          calNow.hour,
          calNow.minute,
          xpRef.current,
          Math.round(healthRef.current),
          Math.round(staminaRef.current),
          Math.round(oxygen),
          damageFlashRef.current.toFixed(2),
          isHealingAtCamp ? 1 : 0,
          canRestAtCamp ? 1 : 0,
          scannedIdsRef.current.size,
          isScanningRef.current ? 1 : 0,
          scanProgressRef.current.toFixed(2),
          scannedPopupRef.current?.id ?? '',
          scannedTrackwayRef.current ?? '',
          lockKey,
          interactPrompt ?? '',
          vehiclePrompt ?? '',
          vehHudKey,
          activeToolRef.current,
          isCrouching ? 1 : 0,
          isSwimming ? 1 : 0,
          isUnderwater ? 1 : 0,
          bowDrawCharge.toFixed(2),
          spearAimCharge.toFixed(2),
          tranqAdsCombined ? 1 : 0,
          craftingSystem.inventory.timber,
          craftingSystem.inventory.flint_stone,
          craftingSystem.inventory.stick ?? 0,
          weaponInvNow.woodArrows,
          weaponInvNow.stoneArrows,
          weaponInvNow.oreArrows,
          weaponInvNow.fletchedStoneArrows,
          weaponInvNow.tranqDarts,
          weaponInvNow.heavyTranqDarts,
          weaponInvNow.magnumAmmo,
          weaponInvNow.woodSpears,
          weaponInvNow.stoneSpears,
          weaponInvNow.pickaxeTier,
          baseBuilder.isBuildMode ? 1 : 0,
          baseBuilder.selectedPieceIndex,
          baseBuilder.freeBuild ? 1 : 0,
          baseBuilder.pieces.size,
          baseBuilder.materialTier,
          buildPreviewNow.valid ? 1 : 0,
          buildPreviewNow.reason ?? '',
          Math.round(buildPreviewNow.x * 10),
          Math.round(buildPreviewNow.z * 10),
          toastKey,
          Math.round(survivalNow.bodyWarmth),
          Math.round(survivalNow.hydration),
          Math.round(survivalNow.hunger),
          survivalNow.thermalLabel,
          survivalNow.isSheltered ? 1 : 0,
          survivalNow.torchLit ? 1 : 0,
          survivalNow.canteenSips,
          sonarTelemetryScratch.active ? sonarTelemetryScratch.contacts.length : -1,
          sonarTelemetryScratch.stormWarning ? 1 : 0,
          thermalVisorOn ? 1 : 0,
          droneActive ? 1 : 0,
          droneDistM,
          activeInputGlyph,
          isSplitActive ? 1 : 0,
          p1MountedCreatureId ?? '',
          Math.round(p2Health),
          Math.round(p2Stamina),
          p2WeaponCycle[p2WeaponIdx],
          p2MountLabelHud ?? '',
          p2PromptHud ?? '',
        ].join(';');

        if (nextHudSig !== lastHudSig) {
          lastHudSig = nextHudSig;
          const p1MountedHudObj = p1MountedCreatureId
            ? spawner.getActiveCreatures().find((c) => c.state.id === p1MountedCreatureId)
            : undefined;
          onUpdateHUDRef.current({
            gps: curGPS,
            elevationASL: elevTotalNow,
            headingDeg: heading.bearing,
            headingCardinal: heading.cardinal,
            nearestLocality: getDynamicSectorName(
              playerPosRef.current.x,
              playerPosRef.current.z,
              groundTriY,
              groundASL,
              terrainSample.slope
            ),
            activeBeacon,
            beaconDistanceM: beaconDist,
            weather: calderaMonsoon.insideCaldera
              ? {
                  ...weather,
                  temperatureC: calderaMonsoon.tempC,
                  isRaining: effIsRaining,
                  isStormy: effIsStormy,
                  isSnowing: false,
                  rainIntensity: effRainIntensity,
                  windSpeedKmh: Math.round(effWindSpeedKmh),
                  conditionDescription: calderaMonsoon.phaseLabel,
                }
              : {
                  ...weather,
                  windSpeedKmh: Math.round(weather.windSpeedKmh),
                },
            calendar: calNow,
            xp: xpRef.current,
            health: healthRef.current,
            maxHealth,
            damageFlash: damageFlashRef.current,
            isHealingAtCamp,
            canRestAtCamp,
            groundMoisture: MudTrackSystem.globalMoisture,
            stamina: staminaRef.current,
            maxStamina,
            scannedCount: scannedIdsRef.current.size,
            isScanning: isScanningRef.current,
            scanProgress: scanProgressRef.current,
            scannedTargetSpecies: scannedPopupRef.current,
            scannedTrackwayLabel: scannedTrackwayRef.current,
            scannerLockInfo,
            nearbyInteractPrompt: interactPrompt,
            activeVehicle: activeVehForHud ? { ...activeVehForHud } : null,
            nearbyVehiclePrompt: vehiclePrompt,
            currentPermianEraId,
            permianBearingHint,
            currentAlbertaEraId,
            albertaBearingHint,
            currentIceAgeZoneId,
            iceAgeBearingHint,
            currentKemKemZoneId,
            kemKemBearingHint,
            thermalStatus: { ...thermalStatus },
            isSwimming,
            isUnderwater,
            oxygen,
            isCrouching,
            bowDrawCharge,
            spearAimCharge,
            activeTool: activeToolRef.current,
            timberCount: craftingSystem.inventory.timber,
            stoneCount: craftingSystem.inventory.flint_stone,
            stickCount: craftingSystem.inventory.stick ?? 0,
            weaponInventory: weaponInvNow,
            buildHud: {
              isBuildMode: baseBuilder.isBuildMode,
              selectedPieceIndex: baseBuilder.selectedPieceIndex,
              freeBuild: baseBuilder.freeBuild,
              preview: { ...buildPreviewNow },
              placedCount: baseBuilder.pieces.size,
              materialTier: baseBuilder.materialTier,
            },
            craftedKits: { ...craftingSystem.craftedKits },
            actionToast: actionToastRef.current,
            tranqAdsActive: tranqAdsCombined,
            survival: survivalNow,
            sonarTelemetry: sonarTelemetryScratch.active
              ? {
                  active: true,
                  stormWarning: sonarTelemetryScratch.stormWarning,
                  contacts: sonarTelemetryScratch.contacts.map((c) => ({ ...c })),
                }
              : undefined,
            thermalVisorOn,
            reconDroneActive: droneActive,
            reconDroneDistM: droneDistM,
            inputGlyph: activeInputGlyph,
            splitScreenHud: isSplitActive
              ? {
                  active: true,
                  p1MountLabel: p1MountedHudObj
                    ? `${p1MountedHudObj.state.species.name} · DRIVER`
                    : activeVehForHud
                      ? `${activeVehForHud.name} · DRIVER`
                      : null,
                  p2Health,
                  p2MaxHealth,
                  p2Stamina,
                  p2Tool: p2WeaponCycle[p2WeaponIdx],
                  p2MountLabel: p2MountLabelHud,
                  p2Prompt: p2PromptHud,
                }
              : undefined,
          });
        }
      }

      vehicleController.updateShadowCulling(camera.position.x, camera.position.z);
      gateSystem.updateShadowCulling(camera.position.x, camera.position.z);
      craftingSystem.updateNodeCulling(camera.position.x, camera.position.z);
      // Disable shadow casting on static basecamp & overlook outcrops beyond 38m from camp center
      const campDx = camera.position.x - crashRig.root.position.x;
      const campDz = camera.position.z - crashRig.root.position.z;
      const campDistSq = campDx * campDx + campDz * campDz;
      const allowCampShadow = campDistSq <= 38.0 * 38.0;
      if (crashRig.root.userData._campShadowOn !== allowCampShadow) {
        crashRig.root.userData._campShadowOn = allowCampShadow;
        crashRig.root.traverse((obj) => {
          const m = obj as THREE.Mesh;
          if (!m.isMesh) return;
          if (m.userData._baseCastShadow === undefined) m.userData._baseCastShadow = m.castShadow;
          if (m.userData._baseCastShadow) m.castShadow = allowCampShadow;
        });
        overlookHoodoos.traverse((obj) => {
          const m = obj as THREE.Mesh;
          if (!m.isMesh) return;
          if (m.userData._baseCastShadow === undefined) m.userData._baseCastShadow = m.castShadow;
          if (m.userData._baseCastShadow) m.castShadow = allowCampShadow;
        });
      }

      const renderW = container.clientWidth || window.innerWidth;
      const renderH = container.clientHeight || window.innerHeight;
      if (isSplitActive) {
        const halfW = Math.max(1, Math.floor(renderW * 0.5));
        const rightW = Math.max(1, renderW - halfW);
        const splitAsp1 = halfW / Math.max(1, renderH);
        const splitAsp2 = rightW / Math.max(1, renderH);
        if (Math.abs(camera.aspect - splitAsp1) > 0.005) {
          camera.aspect = splitAsp1;
          camera.updateProjectionMatrix();
        }
        if (Math.abs(cameraP2.aspect - splitAsp2) > 0.005) {
          cameraP2.aspect = splitAsp2;
          cameraP2.updateProjectionMatrix();
        }
        renderer.setScissorTest(true);

        // Left Half: Player 1
        renderer.setViewport(0, 0, halfW, renderH);
        renderer.setScissor(0, 0, halfW, renderH);
        chunkManager.updateCameraFrustum(camera);
        renderer.render(scene, camera);

        // Right Half: Player 2 (hide P1 first-person tool rig in P2's camera view)
        const prevFpVis = fpToolRig.root.visible;
        fpToolRig.root.visible = false;
        renderer.setViewport(halfW, 0, rightW, renderH);
        renderer.setScissor(halfW, 0, rightW, renderH);
        chunkManager.updateCameraFrustum(cameraP2);
        renderer.render(scene, cameraP2);
        fpToolRig.root.visible = prevFpVis;

        renderer.setScissorTest(false);
        renderer.setViewport(0, 0, renderW, renderH);
      } else {
        const fullAsp = renderW / Math.max(1, renderH);
        if (Math.abs(camera.aspect - fullAsp) > 0.005) {
          camera.aspect = fullAsp;
          camera.updateProjectionMatrix();
        }
        renderer.setScissorTest(false);
        renderer.setViewport(0, 0, renderW, renderH);
        chunkManager.updateCameraFrustum(camera);
        renderer.render(scene, camera);
      }

      const renderCalls = renderer.info.render.calls;
      const renderTriangles = renderer.info.render.triangles;
      const qtStats = chunkManager.getQuadtreeStats();
      const floraStats = RegionalFloraInstancer.getStats();

      // One-time scene draw-call breakdown after startup or zone load settles
      if (!hasLoggedDrawCallBreakdown && breakdownLogReadyAt < 0) {
        breakdownLogReadyAt = time + 2.0;
      }
      if (!hasLoggedDrawCallBreakdown && time >= breakdownLogReadyAt) {
        hasLoggedDrawCallBreakdown = true;
        const bucketStats = new Map<string, { category: string; count: number; shadowCasters: number }>();
        const categoryStats = new Map<string, { count: number; shadowCasters: number }>();
        let totalVisibleRenderables = 0;
        let shadowCastingRenderables = 0;
        let shadowCastingLights = 0;

        const classifyRenderable = (obj: THREE.Object3D): { label: string; category: string } => {
          const rawName = obj.name || '';
          if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
            return { label: 'CreatureRig(SkinnedMesh)', category: 'Creatures' };
          }
          if (rawName.startsWith('FloraInstancedBucket') || rawName.startsWith('FruitNodes_') || rawName.startsWith('Fungi')) {
            return { label: rawName.startsWith('FloraInstancedBucket') ? 'RegionalFloraInstancer' : rawName, category: 'Flora' };
          }
          if (rawName === 'QuadtreeTerrain_Instanced' || rawName === 'QuadtreeTerrainLeaf') {
            return { label: 'QuadtreeTerrain(Instanced)', category: 'Terrain' };
          }
          if (
            rawName.startsWith('Reef_') ||
            rawName.startsWith('Conodont') ||
            rawName.startsWith('Solomon_') ||
            rawName.startsWith('Ediacaran_') ||
            rawName.startsWith('AquaticPrey_')
          ) {
            return { label: rawName, category: 'Seabed/Fish/Conodonts' };
          }
          if (
            rawName.startsWith('Vehicle_') ||
            rawName.startsWith('VehicleWheel') ||
            rawName.startsWith('BushPlane') ||
            rawName.startsWith('IcePlane') ||
            rawName.startsWith('CrashPlane')
          ) {
            return { label: rawName, category: 'Vehicle/Plane' };
          }
          if (
            rawName.startsWith('PlacedStructure_') ||
            rawName.startsWith('Piece_') ||
            rawName.startsWith('Basecamp_') ||
            rawName.startsWith('Camp') ||
            rawName.startsWith('IceTent') ||
            rawName.startsWith('IceCampfire') ||
            rawName.startsWith('prop_')
          ) {
            return { label: rawName, category: 'Placed Structures/Camp' };
          }
          if (rawName.startsWith('LooseRocks') || rawName.startsWith('FallenBranches') || rawName.startsWith('Burrows_')) {
            return { label: rawName, category: 'Terrain' };
          }
          if (rawName.startsWith('DragonflySwarm') || rawName.startsWith('Koonwarra')) {
            return { label: rawName, category: 'Creatures' };
          }

          // Inspect nearest named ancestor so sub-meshes group cleanly by root object type
          let p: THREE.Object3D | null = obj.parent;
          while (p && p !== scene) {
            const pn = p.name || '';
            if (pn) {
              if (pn.startsWith('PlacedStructure_') || pn.startsWith('Basecamp_')) {
                return { label: pn, category: 'Placed Structures/Camp' };
              }
              if (pn.startsWith('Vehicle_')) {
                return { label: pn, category: 'Vehicle/Plane' };
              }
              if (pn.startsWith('AquaticPrey_') || pn.startsWith('Reef_') || pn.startsWith('Solomon_') || pn.startsWith('Ediacaran_')) {
                return { label: pn, category: 'Seabed/Fish/Conodonts' };
              }
              if (pn.startsWith('PlayerExplorer')) {
                return { label: 'PlayerExplorer', category: 'Creatures' };
              }
              if (pn.startsWith('ObsidianCaldera')) {
                return { label: rawName || pn, category: 'Terrain' };
              }
              return { label: `${pn}(${obj.type})`, category: 'Sky/FX' };
            }
            p = p.parent;
          }

          if (rawName) return { label: `${rawName}(${obj.type})`, category: 'Sky/FX' };
          if ((obj as THREE.InstancedMesh).isInstancedMesh) return { label: 'InstancedMesh(World)', category: 'Terrain' };
          if ((obj as THREE.Points).isPoints) return { label: 'Points(Particles/Weather)', category: 'Sky/FX' };
          if ((obj as THREE.Line).isLine) return { label: 'Lines', category: 'Sky/FX' };
          if ((obj as THREE.Sprite).isSprite) return { label: 'Sprites', category: 'Sky/FX' };
          return { label: `WorldMesh(${obj.type})`, category: 'Terrain' };
        };

        const walkVisible = (node: THREE.Object3D) => {
          if (!node.visible) return;
          const asLight = node as THREE.Light;
          if (asLight.isLight && asLight.castShadow) {
            shadowCastingLights++;
          }

          const isInstanced = (node as THREE.InstancedMesh).isInstancedMesh;
          const isRenderable =
            (node as THREE.Mesh).isMesh ||
            (node as THREE.Points).isPoints ||
            (node as THREE.Line).isLine ||
            (node as THREE.Sprite).isSprite;

          if (isRenderable) {
            if (!isInstanced || (node as THREE.InstancedMesh).count > 0) {
              totalVisibleRenderables++;
              const casts = !!node.castShadow;
              if (casts) shadowCastingRenderables++;
              const { label, category } = classifyRenderable(node);
              let rec = bucketStats.get(label);
              if (!rec) {
                rec = { category, count: 0, shadowCasters: 0 };
                bucketStats.set(label, rec);
              }
              rec.count++;
              if (casts) rec.shadowCasters++;

              let catRec = categoryStats.get(category);
              if (!catRec) {
                catRec = { count: 0, shadowCasters: 0 };
                categoryStats.set(category, catRec);
              }
              catRec.count++;
              if (casts) catRec.shadowCasters++;
            }
          }

          const children = node.children;
          for (let i = 0; i < children.length; i++) {
            walkVisible(children[i]);
          }
        };

        walkVisible(scene);

        const shadowPassMult = Math.max(0, shadowCastingLights);
        const categories = Array.from(categoryStats.entries())
          .map(([category, stats]) => ({
            category,
            count: stats.count,
            shadowCasters: stats.shadowCasters,
            estCalls: stats.count + stats.shadowCasters * shadowPassMult,
          }))
          .sort((a, b) => b.estCalls - a.estCalls);

        const topContributors = Array.from(bucketStats.entries())
          .map(([group, stats]) => ({
            group,
            category: stats.category,
            count: stats.count,
            shadowCasters: stats.shadowCasters,
            estCalls: stats.count + stats.shadowCasters * shadowPassMult,
          }))
          .sort((a, b) => b.estCalls - a.estCalls)
          .slice(0, 8);

        lastBreakdownSummary = {
          totalVisibleRenderables,
          shadowCastingRenderables,
          shadowCastingLights,
          categories,
          topContributors,
        };

        const catStr = categories
          .map((c) => `${c.category}: ${c.count}m/${c.shadowCasters}sh (~${c.estCalls})`)
          .join(' | ');
        const topStr = topContributors
          .map((c, idx) => `#${idx + 1} [${c.category}] ${c.group}: ${c.count} mesh (${c.shadowCasters} shadow, ~${c.estCalls} calls)`)
          .join(' | ');
        console.info(
          `[STRATA Perf Breakdown] actualDrawCalls=${renderCalls} visibleRenderables=${totalVisibleRenderables} shadowCasters=${shadowCastingRenderables} shadowLights=${shadowCastingLights}\n  Categories: ${catStr}\n  Top 8: ${topStr}`
        );
      }

      (window as unknown as { __STRATA_RENDER_STATS__?: unknown }).__STRATA_RENDER_STATS__ = {
        drawCalls: renderCalls,
        triangles: renderTriangles,
        quadtree: qtStats,
        floraPools: floraStats,
        breakdown: lastBreakdownSummary,
      };
      if (renderCalls > 250 && time - lastPerfLogTime >= 30.0) {
        lastPerfLogTime = time;
        const msg = `[STRATA Perf] drawCalls=${renderCalls} (warn >250, limit <500) tris=${renderTriangles} qtLeaves=${qtStats.visibleLeaves}/${qtStats.activeLeaves} instancedBuckets=${floraStats.drawBuckets} (${floraStats.activeInstances} instances)`;
        console.warn(msg);
      }

      if (!disposed && !isTabHidden) {
        if (isSoftwareGl) afterDraw(tick);
        else frameId = requestAnimationFrame(tick);
      }
    };

    const onVisibilityChange = () => {
      if (disposed) return;
      if (document.hidden) {
        isTabHidden = true;
        if (frameId) {
          cancelAnimationFrame(frameId);
          frameId = 0;
        }
        if (timeoutId) {
          clearTimeout(timeoutId);
          timeoutId = 0;
        }
        onBlur();
      } else {
        isTabHidden = false;
        timer.reset();
        if (!frameId && !timeoutId) {
          frameId = requestAnimationFrame(tick);
        }
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    if (!isTabHidden) {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      if (frameId) cancelAnimationFrame(frameId);
      if (timeoutId) clearTimeout(timeoutId);
      frameId = 0;
      timeoutId = 0;
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      renderer.domElement.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('mousemove', onMouseMove);
      renderer.domElement.removeEventListener('wheel', onWheel);
      renderer.domElement.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('resize', onResize);

      if (buildControlRef) buildControlRef.current = null;
      unsubBetaFeatures();
      SaveManager.cacheRegionVehicles(activeRegion, vehicleController.exportVehiclePoses());
      fruitNodes.dispose();
      looseRocks.dispose();
      fallenBranches.dispose();
      fpToolRig.dispose();
      camera.remove(fpToolRig.root);
      weaponSystem.dispose();
      gateSystem.dispose();
      baseBuilder.dispose();
      playerModel.dispose();
      player2Model.dispose();
      scene.remove(player2Avatar);
      scene.remove(cameraP2);
      unsubRemoteFire();
      unsubRemoteBuild();
      for (const rig of remoteExplorerPool) {
        scene.remove(rig.avatar);
        rig.model.dispose();
        rig.nametagTexture.dispose();
        (rig.nametagSprite.material as THREE.Material).dispose();
      }
      saddleSeatGeo.dispose();
      saddlePlatformGeo.dispose();
      saddleRailGeo.dispose();
      saddleHarnessGeo.dispose();
      saddleLeatherMat.dispose();
      saddleWoodMat.dispose();
      saddleBrassMat.dispose();
      crashRig.dispose();
      if (zealandiaDockGroup.children.length > 0) {
        scene.remove(zealandiaDockGroup);
        for (const dg of zealandiaDockGeos) dg.dispose();
      }
      CollisionSystem.clearGlobalStaticByPrefix('overlook_');
      overlookHoodoos.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) (obj as THREE.Mesh).geometry.dispose();
      });
      scene.remove(overlookHoodoos);
      unsubSiteStrataHorizon();
      chunkManager.dispose();
      FloraLifecycleSystem.dispose();
      TreeToppleSystem.dispose();
      MudTrackSystem.dispose();
      terrainSculptor.dispose();
      craftingSystem.dispose();
      vehicleController.dispose();
      spawner.dispose();
      fxManager.dispose();
      waterfallFeature.dispose();
      waterEvents.dispose();
      aquaticPrey.dispose();
      cretaceousReefs.dispose();
      obsidianCaldera.dispose();
      redstonePlateau.dispose();
      suncarvedCanyons.dispose();
      restoreThermalHighlights();
      scene.remove(fishingBobberMesh);
      scene.remove(fishingLineMesh);
      fishingBobberGeo.dispose();
      fishingBobberMat.dispose();
      fishingLineGeo.dispose();
      fishingLineMat.dispose();
      scene.remove(grappleLineMesh);
      grappleLineGeo.dispose();
      grappleLineMat.dispose();
      scene.remove(reconDroneGroup);
      reconBodyGeo.dispose();
      reconBodyMat.dispose();
      reconRotorGeo.dispose();
      reconRotorMat.dispose();
      reconEyeGeo.dispose();
      reconEyeMat.dispose();
      dragonflySwarms.dispose();
      cretaceousInsects.dispose();
      microEcology.dispose();
      cretaceousFungi.dispose();
      ediacaranEcology.dispose();
      solomonEcology?.dispose();
      if (eromangaIceMesh) {
        scene.remove(eromangaIceMesh);
        eromangaIceGeo?.dispose();
        eromangaIceMat?.dispose();
      }
      if (whitsundayAshPoints) {
        scene.remove(whitsundayAshPoints);
        whitsundayAshGeo?.dispose();
        whitsundayAshMat?.dispose();
      }
      if (kpgAshPoints) {
        scene.remove(kpgAshPoints);
        kpgAshGeo?.dispose();
        kpgAshMat?.dispose();
      }
      if (isCutler) {
        BlockbenchPermianFlora.dispose();
      }
      if (isIceAge) {
        BlockbenchIceAgeFlora.dispose();
      }
      CollisionSystem.clearAll();
      skyDome.geometry.dispose();
      (skyDome.material as THREE.Material).dispose();
      beaconBeamGeo.dispose();
      beaconBeamMat.dispose();
      AssetCache.dispose();
      timer.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [graphicsQuality, activeRegion, webglRetryTick]);

  useEffect(() => {
    PaleoWeatherDirector.setClimateSource(climateSource);
  }, [climateSource]);

  useEffect(() => {
    PaleoWeatherDirector.setSeason(paleoSeason);
  }, [paleoSeason]);

  useEffect(() => {
    RealWeatherService.setManualPreset(weatherPreset);
  }, [weatherPreset]);

  useEffect(() => {
    SeasonDirector.setMode(seasonMode);
  }, [seasonMode]);

  return (
    <div className="w-full h-full relative select-none bg-[#0b0908]">
      <div ref={mountRef} className="w-full h-full relative cursor-grab active:cursor-grabbing" />
      {webglError && (
        <div
          role="alert"
          className="fixed inset-0 z-35 flex items-center justify-center p-4 bg-[#090807]/96 text-white font-['Inter']"
        >
          <div className="max-w-md w-full bg-[#14110e] border border-amber-400/50 rounded-2xl p-6 shadow-2xl flex flex-col items-center text-center gap-3">
            <div className="p-3 rounded-xl bg-amber-950/90 border border-amber-400/40 text-amber-300">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-bold font-['Chakra_Petch'] text-white">
              3D WebGL Viewport Unavailable
            </h2>
            <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
              {webglError} Enable hardware acceleration in your browser or retry initializing the 3D terrain canvas.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2 w-full">
              <button
                type="button"
                onClick={() => setWebglRetryTick((t) => t + 1)}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#f4a261] hover:bg-[#f6b47e] text-black font-bold text-xs uppercase tracking-wider font-['Chakra_Petch'] flex items-center gap-2 cursor-pointer transition-colors"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Retry 3D Viewport</span>
              </button>
              {onOpenMapFallback && (
                <button
                  type="button"
                  onClick={onOpenMapFallback}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1d1814] hover:bg-[#2a221c] border border-white/20 text-stone-100 font-semibold text-xs font-mono flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <Compass className="w-4 h-4 text-[#f4a261]" />
                  <span>Open 2D Survey Map</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/**
 * Dynamic Elevation-Aware Sector Badge:
 * Uses real GPS proximity, resolved DEM ASL elevation, river height, and canyon slope so standing on
 * the wet 686m floodplain displays "Red Deer River Floodplain" rather than staying stuck on "Drumheller Cliff Rim".
 */
function getDynamicSectorName(
  x: number,
  z: number,
  groundTriY: number,
  groundASL: number,
  slope: number
): string {
  const elevWater = CustomRiverSystem.evaluateElevatedWater(x, z);
  const heightAboveWater = groundTriY - (elevWater ? elevWater.surfaceY : RIVER_WATER_LEVEL);
  const riverEval = CustomRiverSystem.evaluateRiverGeometry(x, z);

  const activeReg = getActiveRegion();
  const eraSpec = getEraWorldSpec(activeReg);

  if (activeReg === 'suncarved_canyons') {
    for (let i = 0; i < SUNCARVED_CANYON_CAMPS.length; i++) {
      const c = SUNCARVED_CANYON_CAMPS[i];
      if (Math.hypot(x - c.worldX, z - c.worldZ) < 68) {
        return c.name;
      }
    }
    const scEval = evaluateSuncarvedCanyonsPoint(x, z);
    if (scEval.inTempleBasin) return 'Lost Oasis Desert Temple · Ancient Sandstone Basin';
    if (scEval.inWaterCave) return 'Aquifer Water Cave · Cool Subterranean Pool';
    if (scEval.inLavaCave) return 'Volcanic Lava Cave · Basalt Magma Vent';
    if (scEval.inDryMineralCave) return 'Mineral & Crystal Cavern · Deep Prism Seam';
    if (scEval.inTunnelCorridor) return 'Sun-Tunnel Archway · Crystal & Sandstone Passage';
    if (scEval.lava.inLavaChannel || scEval.lava.inGorge) return 'Basalt Magma Gorge · Glowing Sun-Crystal Rift';
    if (scEval.oasis.inOasis) return 'Crater Oasis · Freshwater Palm Basin';
    if (scEval.subBiome === 'stratified_cliffs') return 'Suncarved Stratified Cliffs · Crimson & Gold Mesas';
    return 'Suncarved Canyons & Crystal Dunes · Arid Basin';
  }

  if (eraSpec.terrainMode === 'paleo_dem') {
    if (activeReg === 'eromanga_winton') {
      const outerSector = getUnifiedCretaceousSectorAt(x, z);
      for (let i = 0; i < eraSpec.spawnCamps.length; i++) {
        const camp = eraSpec.spawnCamps[i];
        if (Math.hypot(x - camp.worldX, z - camp.worldZ) < 65) {
          return camp.name;
        }
      }
      for (let i = 0; i < eraSpec.outcrops.length; i++) {
        const outcrop = eraSpec.outcrops[i];
        if (Math.hypot(x - outcrop.x, z - outcrop.z) < 180) {
          return outerSector ? `${outcrop.name} (${outerSector.shortName})` : `${outcrop.name} (${getEromangaStateSpec(x, z).code})`;
        }
      }
      if (outerSector) {
        if (outerSector.continent === 'obsidian_caldera') {
          const calWater = getObsidianCalderaWaterZoneAt(x, z);
          if (calWater) {
            return `Obsidian Caldera · ${calWater.name}`;
          }
          const sub = classifyObsidianCalderaSubBiome(x, z);
          if (sub === 'volcanic_crater') return 'Obsidian Caldera · Volcanic Obsidian & Coal Ridge';
          if (sub === 'humid_swamp') return 'Obsidian Caldera · Humid Amber Peat-Swamp';
          if (sub === 'tropical_lagoon') return 'Obsidian Caldera · Deep Sapphire Lagoon Coast';
          return 'Obsidian Caldera · Warm Tropical Jungle Basin';
        }
        if (outerSector.continent === 'redstone_plateau') {
          const rpSub = classifyRedstonePlateauSubBiome(x, z);
          if (rpSub === 'jurassic_canyon_pocket') return 'Redstone Plateau · Middle Jurassic Canyon Pocket (~170 Ma)';
          if (rpSub === 'tidal_mudflats') return 'Redstone Plateau · Coastal Tidal Mudflats';
          if (rpSub === 'tropical_beach') return 'Redstone Plateau · Tropical Sand Beach';
          if (rpSub === 'redstone_cliffs') return 'Redstone Plateau · Stratified Redstone Cliffs';
          return 'Redstone Plateau · Mesozoic Jungle Plateau';
        }
        if (outerSector.continent === 'canadian_shield_manitoba') {
          const curHorizon = getActiveSiteStrataHorizon();
          const activePz = resolvePuzzleZoneAtWorldPos('eromanga_winton', x, z);
          const activeHSpec = getActiveHorizonSpecForZone(activePz, curHorizon);
          const epochTag = `${activeHSpec.eraLabel} (${activeHSpec.ageLabel})`;
          if (outerSector.id === 'kelsey_split_lake_mb') {
            return heightAboveWater <= 0.45 || riverEval.distToWaterEdge <= 0.7
              ? `Kelsey · West Split Lake Inlet (MB) · ${epochTag}`
              : `Kelsey · Granite Rapids & Copper/Iron Outcrops (MB) · ${epochTag}`;
          }
          if (outerSector.id === 'south_split_lake_mb') {
            return heightAboveWater <= 0.45 || riverEval.distToWaterEdge <= 0.7
              ? `South Split Lake · Shield Cove (MB) · ${epochTag}`
              : `South Split Lake · Pikwitoi-Witchai Arm (MB) · ${epochTag}`;
          }
          return `${outerSector.title} · ${epochTag}`;
        }
        if (outerSector.id === 'goio_ere_caiua_br') {
          const caiua = evaluateCaiuaOasisTerrainAndWater(x, z);
          if (caiua.inWater && caiua.waterKind === 'pond') {
            return 'Caiuá Oasis · Freshwater Oasis Pond (~85 Ma)';
          }
          if (caiua.inWater && caiua.waterKind === 'braided_channel') {
            return 'Caiuá Oasis · Shallow Braided Channel (~85 Ma)';
          }
          return 'Caiuá Oasis · Goio-Erê Aeolian Sand Dunes (~85 Ma)';
        }
        if (outerSector.hasOcean && (heightAboveWater <= 0.45 || riverEval.distToWaterEdge <= 0.7)) {
          return outerSector.continent === 'uk_chalk'
            ? `${outerSector.shortName} · Chalk Greensand Shore`
            : `${outerSector.shortName} · Braided Channel (${outerSector.ageLabel})`;
        }
        if (!outerSector.hasOcean && elevWater && heightAboveWater <= 0.45) {
          return `${outerSector.shortName} · Freshwater Oasis Basin (${outerSector.ageLabel})`;
        }
        return `${outerSector.title} · ${outerSector.formationLabel}`;
      }
      const auState = getEromangaStateSpec(x, z);
      if (evaluateWhitsundayVolcanicArc(x, z).basaltMask > 0.25) {
        return 'Whitsunday Volcanic Arc (QLD)';
      }
      if (heightAboveWater <= 0.45 || riverEval.distToWaterEdge <= 0.7) {
        if (auState.id === 'png') {
          const pngSub = classifyPngSubSector(x, z);
          if (pngSub === 'wahgi_slope') return 'Wahgi Valley Deep Slope (PNG)';
          if (pngSub === 'mullens_wapenamanda') return 'Mullens & Wapenamanda Shallows (PNG)';
          return 'Chim, Kerabi & Ieru Reef Shelf (PNG)';
        }
        if (auState.id === 'wa') {
          const waSub = classifyWaSubBasin(x, z);
          if (waSub === 'perth') return 'Perth Basin · Gingin Chalk Sea (WA)';
          if (waSub === 'carnarvon') return 'Southern Carnarvon Rift Coast (WA)';
          return 'Broome Tropical Coral Coast (WA)';
        }
        if (auState.id === 'qld') {
          const qldSub = classifyQldSubBasin(x, z);
          if (qldSub === 'laura_cape_york') return 'Laura Basin · Cape York Delta (QLD)';
          if (qldSub === 'maryborough') return 'Maryborough Back-Arc Coast (QLD)';
          return 'Eromanga Inland Sea (QLD)';
        }
        if (auState.id === 'sa') return 'Coober Pedy Cold Opal Sea (SA)';
        if (auState.id === 'nsw') return 'Lightning Ridge Opal Lagoon (NSW)';
        if (auState.id === 'nt') return 'Darwin Tidal Sea Edge (NT)';
        if (auState.id === 'vic') return 'Dinosaur Cove Polar Rift Creek (VIC)';
        if (auState.id === 'tas') return 'Tasmanian Tamar Rift & Polar Coast (TAS)';
        return 'Eromanga Inland Sea (QLD)';
      }
      if (auState.id === 'wa') {
        const waSub = classifyWaSubBasin(x, z);
        if (waSub === 'perth') return 'Western Australia · Perth Gingin Chalk (~99–83 Ma)';
        if (waSub === 'carnarvon') return 'Western Australia · Southern Carnarvon Basin';
      }
      if (auState.id === 'qld') {
        const qldSub = classifyQldSubBasin(x, z);
        if (qldSub === 'laura_cape_york') return 'Queensland · Laura Basin & Cape York Delta';
        if (qldSub === 'maryborough') return 'Queensland · Maryborough Coal & Decapod Basin';
      }
      if (auState.id === 'tas') {
        return Math.hypot(x - 1440, z - 3290) < 340
          ? 'Tasmania · Tamar/Bass Rift Graben (Zero Dinosaurs)'
          : 'Tasmania · Columnar Dolerite Escarpments (Zero Dinosaurs)';
      }
      return `${auState.name} · ${auState.quadrantLabel}`;
    }
    if (activeReg === 'zealandia') {
      const zSlice = getZealandiaSlice();
      const zSpec = getActiveZealandiaSliceSpec();
      if (zSlice === 'nc_submerged_75ma') {
        if (Math.hypot(x, z) < 28) return 'New Caledonia Pelagic Research Float';
        if (Math.hypot(x - 540, z - 380) < 28) return 'Northern Zealandia Diving Platform';
        return 'New Caledonia Pelagic Ocean (~75 Ma · Submerged)';
      }
      if (zSlice === 'nc_reemergence_30ma') {
        if (Math.hypot(x - 540, z - 380) < 28) return 'New Caledonia Reef Survey Pier';
        if (heightAboveWater <= 0.45) return 'New Caledonia Uplift Reef (~35–20 Ma)';
        return 'New Caledonia Volcanic Forest (~35–20 Ma · Zero Dinosaurs)';
      }
      for (let i = 0; i < eraSpec.spawnCamps.length; i++) {
        const camp = eraSpec.spawnCamps[i];
        if (Math.hypot(x - camp.worldX, z - camp.worldZ) < 55) {
          return camp.name;
        }
      }
      const zSec = classifyZealandiaSector(x, z, zSlice);
      if (zSec === 'mangahouanga_upland') return 'Mangahouanga Forested Upland (NZ)';
      if (zSec === 'kahuitara_reef') return 'Kahuitara Volcanic Tuff Reef (NZ)';
      if (zSec === 'okarahia_shelf') return 'Okarahia Sandstone Shelf (NZ)';
      return heightAboveWater > 0.6 ? 'Zealandia Forested Islet (NZ)' : `Conway Formation Marine Shelf · ${zSpec.ageLabel}`;
    }
    if (activeReg === 'solomon_islands') {
      for (const dock of SOLOMON_DOCKS) {
        if (Math.hypot(x - dock.x, z - dock.z) < 28) {
          return dock.label;
        }
      }
      const solTerrane = classifySolomonTerrane(x, z);
      const tSpec = SOLOMON_TERRANES[solTerrane];
      return `${tSpec.shortName} · Pelagic Ocean`;
    }
    if (heightAboveWater <= 0.45 || riverEval.distToWaterEdge <= 0.7) {
      if (activeReg === 'antarctica_james_ross') return 'James Ross Polar Strait';
      if (activeReg === 'tasman_rift_92ma') return 'Tasman Spreading Graben';
      if (activeReg === 'wa_gingin_miria') return 'Eastern Tethys Chalk Sea';
      if (activeReg === 'north_panthalassa_beringia') return 'North Panthalassa Shelf';
      const riverKind = eraSpec.riverProfile.kind;
      if (riverKind === 'coastal_bay') return `${eraSpec.shortName} Coastal Bay`;
      if (riverKind === 'archipelago_lagoons') return `${eraSpec.shortName} Coral Lagoon`;
      if (riverKind === 'marsh_channels') return `${eraSpec.shortName} Flooded Marsh`;
      if (riverKind === 'dry_wash') return `${eraSpec.shortName} Seasonal Wash`;
      return `${eraSpec.shortName} River Channel`;
    }
    for (let i = 0; i < eraSpec.spawnCamps.length; i++) {
      const camp = eraSpec.spawnCamps[i];
      if (Math.hypot(x - camp.worldX, z - camp.worldZ) < 65) {
        return camp.name;
      }
    }
    for (let i = 0; i < eraSpec.outcrops.length; i++) {
      const outcrop = eraSpec.outcrops[i];
      if (Math.hypot(x - outcrop.x, z - outcrop.z) < 180) {
        return `${outcrop.name} Outcrop`;
      }
    }
    return eraSpec.name;
  }

  if (activeReg === 'kem_kem') {
    const sec = getActiveKemKemSector();
    const zoneId = classifyKemKemZone(x, z, groundASL);
    if (heightAboveWater <= 0.45 || riverEval.distToWaterEdge <= 0.7) {
      if (evaluateTethysDeltaMouthWeight(x, z) > 0.25) return 'Brackish Tethys Sea Delta Mouth';
      return 'Braided Kem Kem River Channel';
    }
    if (Math.hypot(x, z) < 58) return `Taouz Oasis Camp · ${sec.code}`;
    if (Math.hypot(x + 680, z - 560) < 58) return `Gara Sbaa River Bend · ${sec.code}`;
    if (Math.hypot(x + 820, z + 780) < 62) return `Hamada Cliff Outpost · ${sec.code}`;
    let best: RealLocality | null = null;
    let bestDistSq = 240 * 240;
    for (let i = 0; i < KEM_KEM_LOCALITIES.length; i++) {
      const loc = KEM_KEM_LOCALITIES[i];
      const dSq = (x - loc.worldX) ** 2 + (z - loc.worldZ) ** 2;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = loc;
      }
    }
    if (best) return best.name;
    return `${KEM_KEM_ZONE_BY_ID[zoneId].name} (${sec.code})`;
  }

  if (getActiveRegion() === 'pleistocene_ice_age') {
    if (elevWater && heightAboveWater <= 0.6) {
      return 'Frozen Kettle Pond';
    }
    if (heightAboveWater <= 0.45 || riverEval.distToWaterEdge <= 0.8) {
      return "Wally's Beach Meltwater Flats";
    }
    if (Math.hypot(x, z) < 52) {
      return 'St. Mary Glacial Outpost';
    }
    let best: RealLocality | null = null;
    let bestDistSq = 250 * 250;
    for (let i = 0; i < ICE_AGE_LOCALITIES.length; i++) {
      const loc = ICE_AGE_LOCALITIES[i];
      if (loc.id === 'st_mary_outpost') continue;
      const dSq = (x - loc.worldX) ** 2 + (z - loc.worldZ) ** 2;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = loc;
      }
    }
    if (best) return best.name;
    const zoneId = classifyIceAgeZone(x, z, groundASL);
    return ICE_AGE_ZONE_BY_ID[zoneId].name;
  }

  if (getActiveRegion() === 'cutler_permian') {
    if (elevWater && heightAboveWater <= 0.45) {
      if (elevWater.id === 'moenkopi_pool_east' || elevWater.id === 'moenkopi_pool_west') {
        return 'Moenkopi Tidal Pool';
      }
      if (elevWater.id.startsWith('pangaean_tarn_')) {
        return 'Pangaean Ash-Spring Tarn';
      }
    }
    if (heightAboveWater <= 0.35 || riverEval.distToWaterEdge <= 0.5) {
      if (riverEval.zone === 'oxbow_lagoon') return 'Calamites Oasis Lagoon';
      if (riverEval.zone === 'ford_crossing') return 'Cutler River Sandstone Ford';
      if (riverEval.zone === 'tributary_creek') {
        return (PaleoWeatherDirector.currentWeather.riverLevelOffset ?? 0) > 0.38
          ? 'Lime Creek Flash-Flood Wash'
          : 'Lime Creek Dry Wash';
      }
      if (z > 280) return 'Goosenecks River Channel';
      return 'Cutler Red-Bed River';
    }

    if (Math.hypot(x, z) < 52 && groundASL >= 1554) {
      return 'Expedition Basecamp';
    }

    let best: RealLocality | null = null;
    let bestDistSq = 230 * 230;
    for (let i = 0; i < CUTLER_LOCALITIES.length; i++) {
      const loc = CUTLER_LOCALITIES[i];
      if (loc.id === 'cutler_basecamp') continue;
      if (loc.id === 'castle_butte_monolith' && groundASL < 1595 && Math.hypot(x - loc.worldX, z - loc.worldZ) > 155) {
        continue;
      }
      const dx = x - loc.worldX;
      const dz = z - loc.worldZ;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = loc;
      }
    }
    if (best) return best.name;

    if (getLimeCreekWashFactor(x, z) > 0.35) {
      return 'Lime Creek Salt-Crusted Wash';
    }
    const eraId = classifyCutlerStrataEra(x, z, groundASL);
    return PERMIAN_STRATA_BY_ID[eraId].name;
  }

  // 1. Directly inside the carved water system, perched pools/channels, or Bearpaw Marine Seaway
  if (elevWater && heightAboveWater <= 0.45) {
    if (elevWater.id === 'clearwater_channel') return 'Clearwater Boreal Sea Channel';
    if (elevWater.id === 'paleocene_pond') return 'Paleocene Recovery Wetland Pond';
  }
  if (riverEval.zone === 'bearpaw_seaway') {
    return 'Bearpaw Marine Seaway';
  }
  if (riverEval.isUpperCascade && riverEval.distToWaterEdge <= 2.0) {
    return 'Upper Coulee Cascade Stream';
  }
  if (heightAboveWater <= 0.35 || riverEval.distToWaterEdge <= 0.5) {
    if (riverEval.zone === 'plunge_pool') return 'Cascade Gorge Plunge Pool';
    if (riverEval.zone === 'ford_crossing') return 'Great Bend Ford Crossing';
    if (riverEval.zone === 'oxbow_lagoon') return 'Oxbow Lagoon';
    if (riverEval.zone === 'tributary_creek') return 'Cascade Tributary Creek';
    return 'Oldman / Red Deer Channel';
  }

  // 2. Crash Plateau Overlook right on the rim clearing
  if (Math.hypot(x, z) < 55 && groundASL >= 765) {
    return 'Crash Plateau (Overlook)';
  }

  const bearpawBay = evaluateBearpawBay(x, z);
  if (bearpawBay.isCoastalZone && heightAboveWater <= 3.5 && groundASL < 710) {
    return 'Bearpaw Shale Coast';
  }

  // 3. Named Lost Basin expedition localities within 240m
  let best: RealLocality | null = null;
  let bestDistSq = 240 * 240;
  for (let i = 0; i < LOST_BASIN_LOCALITIES.length; i++) {
    const loc = LOST_BASIN_LOCALITIES[i];
    if (loc.id === 'crash_plateau') continue;
    const dx = x - loc.worldX;
    const dz = z - loc.worldZ;
    const dSq = dx * dx + dz * dz;
    if (dSq < bestDistSq) {
      const locBand = loc.elevationASL < 738 ? 0 : loc.elevationASL < 804 ? 1 : 2;
      const playerBand = groundASL < 738 ? 0 : groundASL < 804 ? 1 : 2;
      if (locBand === playerBand) {
        bestDistSq = dSq;
        best = loc;
      }
    }
  }
  if (best) return best.name;

  // 4. Geomorphology & 5-Formation Alberta Stratigraphy Fallback
  const eraId = classifyAlbertaStrataEra(x, z, groundASL);
  if (slope >= 0.38 && groundASL >= 696 && groundASL < 804) {
    return eraId === 'horseshoe_canyon' ? 'Horseshoe Canyon Cliffs' : 'Lost Basin Canyon Wall';
  }
  return ALBERTA_STRATA_BY_ID[eraId].name;
}

/**
 * Merges static child meshes sharing the same Material into single BufferGeometries per material
 * inside `root` while excluding animated/dynamic subtrees (`excludeSet`).
 */
function mergeStaticGroupMeshesByMaterial(
  root: THREE.Object3D,
  excludeSet?: Set<THREE.Object3D>
): THREE.BufferGeometry[] {
  root.updateMatrixWorld(true);
  const invRoot = root.matrixWorld.clone().invert();
  const byMaterial = new Map<THREE.Material, THREE.Mesh[]>();

  const collect = (node: THREE.Object3D) => {
    if (excludeSet?.has(node)) return;
    const mesh = node as THREE.Mesh;
    if (
      mesh.isMesh &&
      !(mesh as THREE.InstancedMesh).isInstancedMesh &&
      !Array.isArray(mesh.material) &&
      mesh.children.length === 0
    ) {
      let bucket = byMaterial.get(mesh.material);
      if (!bucket) {
        bucket = [];
        byMaterial.set(mesh.material, bucket);
      }
      bucket.push(mesh);
      return;
    }
    for (let i = 0; i < node.children.length; i++) {
      collect(node.children[i]);
    }
  };

  for (let i = 0; i < root.children.length; i++) {
    collect(root.children[i]);
  }

  const mergedGeos: THREE.BufferGeometry[] = [];
  const relMatrix = new THREE.Matrix4();

  for (const [mat, meshes] of byMaterial.entries()) {
    if (meshes.length < 2) continue;

    const normalized: THREE.BufferGeometry[] = [];
    let valid = true;

    for (let i = 0; i < meshes.length; i++) {
      const m = meshes[i];
      const cloned = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      const posAttr = cloned.getAttribute('position');
      if (!posAttr) {
        cloned.dispose();
        valid = false;
        break;
      }
      if (!cloned.getAttribute('normal')) {
        cloned.computeVertexNormals();
      }
      if (!cloned.getAttribute('uv')) {
        cloned.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(posAttr.count * 2), 2));
      }
      for (const attrName of Object.keys(cloned.attributes)) {
        if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
          cloned.deleteAttribute(attrName);
        }
      }
      relMatrix.multiplyMatrices(invRoot, m.matrixWorld);
      cloned.applyMatrix4(relMatrix);
      normalized.push(cloned);
    }

    if (!valid || normalized.length < 2) {
      for (let i = 0; i < normalized.length; i++) normalized[i].dispose();
      continue;
    }

    const merged = mergeGeometries(normalized, false);
    for (let i = 0; i < normalized.length; i++) normalized[i].dispose();
    if (!merged) continue;

    const mergedMesh = new THREE.Mesh(merged, mat);
    mergedMesh.castShadow = meshes.some((m) => m.castShadow);
    mergedMesh.receiveShadow = meshes.some((m) => m.receiveShadow);
    mergedMesh.name = 'merged_static_batch';

    for (let i = 0; i < meshes.length; i++) {
      const m = meshes[i];
      const parent = m.parent;
      parent?.remove(m);
      m.geometry.dispose();
      // Remove now-empty grouping nodes (e.g. tireGroup, dockRoot) without touching root or excluded nodes
      let cursor = parent;
      while (cursor && cursor !== root && !excludeSet?.has(cursor) && cursor.children.length === 0) {
        const up = cursor.parent;
        up?.remove(cursor);
        cursor = up;
      }
    }

    root.add(mergedMesh);
    mergedGeos.push(merged);
  }

  return mergedGeos;
}

/**
 * Handcrafted 100% STRICT Blockbench Crashed Bush Plane & Field Supply Camp (BoxGeometry ONLY + NearestFilter pixel paint)
 */
function buildDetailedCrashSite(scene: THREE.Scene) {
  const root = new THREE.Group();
  const baseY = RealTerrainDEM.sampleTerrain(2, -3).y;
  root.position.set(2.0, baseY + 0.15, -3.0);
  root.rotation.set(0.14, 0.55, -0.22); // Dramatic pitched crash angle near cliff rim

  const fuselageMat = AssetCache.getCrashFuselageMaterial();
  const darkMetalMat = AssetCache.getPixelPaintMaterial('#2a2e33', 0.44, 0.68);
  const glassMat = AssetCache.getPixelPaintMaterial('#1d3342', 0.14, 0.72);
  const stripeMat = AssetCache.getPixelPaintMaterial('#c94a30', 0.44, 0.25);
  const rubberMat = AssetCache.getPixelPaintMaterial('#1a1a1b', 0.94, 0.02);
  const rimMat = AssetCache.getPixelPaintMaterial('#8e98a1', 0.36, 0.68);
  const beaconGlassMat = new THREE.MeshBasicMaterial({ color: 0xffaa22 });
  const ownedMaterials: THREE.Material[] = [beaconGlassMat];

  const addBox = (
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    pos: [number, number, number],
    rot: [number, number, number],
    mat: THREE.Material
  ) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(pos[0], pos[1], pos[2]);
    m.rotation.set(rot[0], rot[1], rot[2]);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  // 1. Stepped Tapered Blockbench Bush-Plane Fuselage (100% BoxGeometry!)
  addBox(root, 1.72, 1.68, 2.75, [0, 1.24, 0.45], [0, 0, 0], fuselageMat); // main cockpit & cabin bay
  addBox(root, 1.48, 1.38, 1.25, [0, 1.15, 2.25], [0, 0, 0], fuselageMat); // engine bay hull
  addBox(root, 1.36, 1.22, 1.85, [0, 1.22, -1.75], [0.06, 0, 0], fuselageMat); // mid tail boom
  addBox(root, 0.88, 0.88, 1.85, [0, 1.30, -3.45], [0.05, 0, 0], fuselageMat); // rear tail cone
  // Iconic red expedition fuselage livery stripe
  addBox(root, 1.78, 0.26, 2.78, [0, 1.05, 0.45], [0, 0, 0], stripeMat);
  addBox(root, 1.42, 0.20, 1.86, [0, 1.08, -1.75], [0.06, 0, 0], stripeMat);

  // 2. Dark Cowling, Exhaust Stacks + Cockpit Windshield & Side Windows
  addBox(root, 1.24, 1.16, 0.92, [0, 1.12, 2.92], [0, 0, 0], darkMetalMat);
  addBox(root, 0.14, 0.14, 0.65, [-0.68, 0.85, 2.7], [0, -0.2, 0], darkMetalMat);
  addBox(root, 0.14, 0.14, 0.65, [0.68, 0.85, 2.7], [0, 0.2, 0], darkMetalMat);

  // Sloped front windshield glass + side cabin windows
  addBox(root, 1.46, 0.68, 0.95, [0, 1.76, 1.56], [-0.46, 0, 0], glassMat);
  addBox(root, 1.76, 0.56, 1.45, [0, 1.56, 0.42], [0, 0, 0], glassMat);
  // Roof wing carry-through cap
  addBox(root, 1.76, 0.22, 2.15, [0, 2.06, 0.35], [0, 0, 0], fuselageMat);

  // 3. Striped High-Mount Wings (left intact with cuboid strut, right snapped & tilted into ground!)
  addBox(root, 5.6, 0.18, 1.56, [-2.9, 2.04, 0.6], [0, 0, 0.08], fuselageMat);
  addBox(root, 0.68, 0.20, 1.60, [-5.55, 2.26, 0.6], [0, 0, 0.08], stripeMat);
  addBox(root, 0.10, 2.48, 0.12, [-1.85, 1.36, 0.55], [0, 0, -0.95], darkMetalMat); // cuboid wing strut

  // Snapped Right Wing resting angled on badlands dirt
  addBox(root, 4.6, 0.18, 1.52, [2.45, 1.25, 0.45], [0.12, -0.18, -0.52], fuselageMat);
  addBox(root, 0.64, 0.20, 1.56, [4.45, 0.25, 0.80], [0.12, -0.18, -0.52], stripeMat);

  // 4. Stepped Blockbench Tail Empennage (Vertical Fin + Rudder + Horizontal Stabilizer)
  addBox(root, 0.18, 0.68, 1.22, [0, 1.88, -3.72], [0, 0, 0], stripeMat);
  addBox(root, 0.16, 0.64, 0.92, [0, 2.46, -3.88], [0, 0, 0], stripeMat);
  addBox(root, 0.14, 0.46, 0.66, [0, 2.94, -3.98], [0, 0, 0], fuselageMat);
  addBox(root, 3.25, 0.12, 0.92, [0, 1.52, -3.75], [0, 0, 0], fuselageMat);

  // 5. Blockbench Tundra Bush Tires on Bent Cuboid Landing Struts (ZERO Torus/Cylinder!)
  for (const side of [-0.96, 0.96]) {
    addBox(root, 0.11, 1.02, 0.14, [side * 0.72, 0.52, 1.25], [0, 0, side * 0.35], darkMetalMat);

    const tireGroup = new THREE.Group();
    tireGroup.position.set(side, 0.30, 1.25);
    addBox(tireGroup, 0.30, 0.76, 0.36, [0, 0, 0], [0, 0, 0], rubberMat);
    addBox(tireGroup, 0.30, 0.36, 0.76, [0, 0, 0], [0, 0, 0], rubberMat);
    addBox(tireGroup, 0.29, 0.72, 0.35, [0, 0, 0], [Math.PI / 4, 0, 0], rubberMat);
    addBox(tireGroup, 0.33, 0.32, 0.32, [0, 0, 0], [0, 0, 0], rimMat);
    root.add(tireGroup);
  }

  // 6. Bent 3-Blade Blockbench Propeller & Stepped Cuboid Nose Spinner
  const propeller = new THREE.Group();
  propeller.position.set(0, 1.12, 3.44);
  addBox(propeller, 0.42, 0.42, 0.24, [0, 0, 0.04], [0, 0, 0], stripeMat);
  addBox(propeller, 0.26, 0.26, 0.22, [0, 0, 0.22], [0, 0, 0], stripeMat);

  for (let b = 0; b < 3; b++) {
    const a = (b / 3) * Math.PI * 2;
    addBox(
      propeller,
      0.15,
      1.16,
      0.04,
      [Math.sin(a) * 0.56, Math.cos(a) * 0.56, 0.04],
      [0, b === 0 ? 0.45 : 0.12, -a],
      darkMetalMat
    );
  }
  bakeStaticGroupToAtlasMesh('crash_propeller', propeller, {
    forceCastShadow: false,
    forceReceiveShadow: true,
    namePrefix: 'CrashProp',
  });
  root.add(propeller);

  // 7. Flickering Amber Emergency Beacon Cuboid on Fuselage Spine
  addBox(root, 0.20, 0.18, 0.20, [0, 2.24, -0.6], [0, 0, 0], beaconGlassMat);
  const beaconLight = new THREE.PointLight(0xff941a, 5.0, 28.0);
  beaconLight.position.set(0, 2.45, -0.6);
  root.add(beaconLight);

  scene.add(root);
  bakeStaticGroupToAtlasMesh('crash_plane', root, {
    skipObjects: new Set<THREE.Object3D>([propeller, beaconLight]),
    namePrefix: 'CrashPlane',
  });
  root.updateMatrixWorld(true);

  // Register solid colliders along the crashed bush-plane fuselage, wings & landing struts
  const planeColliderParts: { local: [number, number, number]; radius: number }[] = [
    { local: [0, 1.0, 2.3], radius: 1.05 },    // nose & engine cowling
    { local: [0, 1.0, 0.5], radius: 1.25 },    // main cockpit cabin bay
    { local: [0, 1.0, -1.6], radius: 1.05 },   // mid tail boom
    { local: [0, 1.0, -3.5], radius: 0.95 },   // rear empennage
    { local: [-2.1, 1.0, 0.6], radius: 0.92 }, // left wing strut bay
    { local: [2.2, 0.9, 0.55], radius: 1.05 }, // snapped right wing root
    { local: [3.9, 0.5, 0.72], radius: 0.92 }, // snapped right wing tip resting on ground
  ];
  planeColliderParts.forEach((cp, idx) => {
    const wp = new THREE.Vector3(cp.local[0], cp.local[1], cp.local[2]);
    root.localToWorld(wp);
    CollisionSystem.setGlobalStaticCollider(`crash_plane_${idx}`, {
      x: wp.x,
      z: wp.z,
      radius: cp.radius,
      kind: 'wreckage',
    });
  });

  // 8. Scattered Field Supply Crates, Pelican Cases & Red Fuel Jerrycans (NearestFilter pixel paint!)
  const crateMat = AssetCache.getPixelPaintMaterial('#7c5c3e', 0.86, 0.03);
  const caseMat = AssetCache.getPixelPaintMaterial('#d99b26', 0.44, 0.12);
  const jerryMat = AssetCache.getPixelPaintMaterial('#b82924', 0.38, 0.32);

  const crateGroup = new THREE.Group();
  crateGroup.name = 'CrashSiteCrates';
  const crateBaseY = RealTerrainDEM.sampleTerrain(0, 0).y;
  const props = [
    { x: -2.2, z: 1.8, w: 0.95, h: 0.65, d: 0.72, mat: crateMat, ry: 0.4 },
    { x: -1.1, z: 2.3, w: 0.68, h: 0.32, d: 0.48, mat: caseMat, ry: -0.6 },
    { x: 5.2, z: 1.4, w: 0.85, h: 0.58, d: 0.68, mat: crateMat, ry: 1.1 },
    { x: 4.3, z: 2.2, w: 0.28, h: 0.52, d: 0.38, mat: jerryMat, ry: 0.2 },
    { x: -3.2, z: -0.8, w: 0.70, h: 0.34, d: 0.52, mat: caseMat, ry: 0.8 },
  ];
  props.forEach((p, idx) => {
    const geo = new THREE.BoxGeometry(p.w, p.h, p.d);
    const m = new THREE.Mesh(geo, p.mat);
    const py = RealTerrainDEM.sampleTerrain(p.x, p.z).y;
    m.position.set(p.x, py + p.h * 0.5 - 0.04, p.z);
    m.rotation.y = p.ry;
    m.castShadow = false;
    m.receiveShadow = true;
    crateGroup.add(m);
    CollisionSystem.setGlobalStaticCollider(`crash_crate_${idx}`, {
      x: p.x,
      z: p.z,
      radius: Math.max(p.w, p.d) * 0.58,
      kind: 'wreckage',
    });
  });
  bakeStaticGroupToAtlasMesh('crash_site_crates', crateGroup, {
    forceCastShadow: false,
    forceReceiveShadow: true,
    namePrefix: 'CrashSiteCrates',
  });
  scene.add(crateGroup);

  // 9. Soft Semi-Transparent Fading Engine Smoke Puffs batched into 1 SINGLE InstancedMesh!
  const SMOKE_COUNT = 14;
  const smokePhases = new Float32Array(SMOKE_COUNT);
  const smokeOpacities = new Float32Array(SMOKE_COUNT);
  for (let i = 0; i < SMOKE_COUNT; i++) {
    smokePhases[i] = i / SMOKE_COUNT;
    smokeOpacities[i] = 0.18;
  }
  const smokeGeo = new THREE.SphereGeometry(0.24, 8, 6);
  const smokeOpacityAttr = new THREE.InstancedBufferAttribute(smokeOpacities, 1);
  smokeOpacityAttr.setUsage(THREE.DynamicDrawUsage);
  smokeGeo.setAttribute('aOpacity', smokeOpacityAttr);

  const smokeMat = createInstancedAlphaBasicMaterial({
    color: 0x7a7470,
    side: THREE.FrontSide,
    depthWrite: false,
  });
  const smokeInstanced = new THREE.InstancedMesh(smokeGeo, smokeMat, SMOKE_COUNT);
  smokeInstanced.name = 'CrashSiteSmoke_Instanced';
  smokeInstanced.castShadow = false;
  smokeInstanced.receiveShadow = false;
  smokeInstanced.frustumCulled = false;
  smokeInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(smokeInstanced);

  const smokeDummy = new THREE.Object3D();
  const engineOrigin = new THREE.Vector3(3.7, baseY + 1.5, -0.4);
  const updateSmoke = (delta: number, time: number) => {
    const wDir = AssetCache.windDirUniform.value;
    const wKmh = AssetCache.windSpeedUniform.value;
    const windRatio = THREE.MathUtils.clamp(wKmh / 18.0, 0.4, 2.2);
    const driftSpan = 1.8 + windRatio * 2.0;
    const riseSpan = 6.0; // Rises gently 6m and fades out!
    const cycleRate = 0.18 + windRatio * 0.06;

    for (let i = 0; i < SMOKE_COUNT; i++) {
      const p = (smokePhases[i] + delta * cycleRate) % 1.0;
      smokePhases[i] = p;
      const swayAmp = 0.20 + windRatio * 0.15;
      smokeDummy.position.set(
        engineOrigin.x + wDir.x * p * driftSpan + Math.sin(p * 6.0 + time * 1.2) * swayAmp,
        engineOrigin.y + p * riseSpan,
        engineOrigin.z + wDir.y * p * driftSpan + Math.cos(p * 5.0 + time * 1.0) * swayAmp
      );
      const sc = 0.4 + p * 1.2;
      smokeDummy.scale.set(sc, sc, sc);
      smokeDummy.updateMatrix();
      smokeInstanced.setMatrixAt(i, smokeDummy.matrix);
      smokeOpacities[i] = Math.sin(p * Math.PI) * 0.22;
    }
    smokeInstanced.instanceMatrix.needsUpdate = true;
    smokeOpacityAttr.needsUpdate = true;
  };

  const dispose = () => {
    CollisionSystem.clearGlobalStaticByPrefix('crash_');
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        (obj as THREE.Mesh).geometry.dispose();
      }
    });
    scene.remove(root);
    crateGroup.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        (obj as THREE.Mesh).geometry.dispose();
      }
    });
    scene.remove(crateGroup);
    scene.remove(smokeInstanced);
    smokeGeo.dispose();
    smokeMat.dispose();
    ownedMaterials.forEach((m) => m.dispose());
  };

  root.updateMatrixWorld(true);
  const crashPlaneBox = new THREE.Box3().setFromObject(root);
  const crashGroundOffsetY = Number.isFinite(crashPlaneBox.min.y) ? -crashPlaneBox.min.y : 0;
  const freshInitCrashY = Math.max(
    RealTerrainDEM.sampleFivePointGround(2, -3, 1.8).minEdgeY,
    AquaticBoundaryAI.getEffectiveWaterLevelAt(2, -3) + 0.15
  );
  root.position.y = freshInitCrashY + crashGroundOffsetY - 0.06;
  engineOrigin.y = freshInitCrashY + crashGroundOffsetY + 1.35;

  const reground = () => {
    const freshBaseY = Math.max(
      RealTerrainDEM.sampleFivePointGround(2, -3, 1.8).minEdgeY,
      AquaticBoundaryAI.getEffectiveWaterLevelAt(2, -3) + 0.15
    );
    root.position.y = freshBaseY + crashGroundOffsetY - 0.06;
    engineOrigin.y = freshBaseY + crashGroundOffsetY + 1.35;
    const freshCrateY = Math.max(
      RealTerrainDEM.getTerrainHeight(0, 0),
      AquaticBoundaryAI.getEffectiveWaterLevelAt(0, 0) + 0.15
    );
    crateGroup.position.y = freshCrateY - crateBaseY;
  };

  return { root, propeller, beaconLight, updateSmoke, reground, dispose };
}

/**
 * Handcrafted Monumental Drumheller Hoodoo Clusters framing the Cliff Overlook (4.6m – 8.9m tall)
 * Each cluster groups tall Sentinels, Twin-Necked columns, and Eroded Stubs with -1.85m flared talus bases,
 * surrounded by fallen sandstone scree boulders and sparse badlands sagebrush.
 */
function placeOverlookHoodoos(scene: THREE.Scene): THREE.Group {
  BlockbenchFloraFactory.init();
  const group = new THREE.Group();

  const formations: {
    x: number;
    z: number;
    variant: HoodooVariant;
    scale: number;
    hStretch: number;
    ry: number;
    leanX?: number;
    leanZ?: number;
  }[] = [
    // East Rim Overlook Cluster (grouped columns framing the view out over Red Deer River valley, >= 24m from crash)
    { x: 21.5, z: -18.5, variant: 'sentinel', scale: 1.08, hStretch: 1.12, ry: 0.4, leanX: 0.02 },
    { x: 25.5, z: -15.2, variant: 'twin', scale: 1.02, hStretch: 1.04, ry: 1.9, leanZ: -0.02 },
    { x: 23.8, z: -22.8, variant: 'stub', scale: 0.96, hStretch: 0.95, ry: 3.1 },
    { x: 29.4, z: -12.0, variant: 'sentinel', scale: 0.92, hStretch: 0.98, ry: 4.5, leanX: -0.02 },
    { x: 17.6, z: -22.2, variant: 'stub', scale: 0.88, hStretch: 0.92, ry: 5.4 },

    // West Coulee Wall Cluster (monumental columns descending into the canyon, >= 24m from crash)
    { x: -18.5, z: -20.5, variant: 'sentinel', scale: 1.12, hStretch: 1.14, ry: 1.2, leanZ: 0.02 },
    { x: -22.8, z: -17.0, variant: 'twin', scale: 1.06, hStretch: 1.02, ry: 2.7 },
    { x: -16.2, z: -24.8, variant: 'stub', scale: 0.94, hStretch: 1.0, ry: 4.1 },
    { x: -21.2, z: -25.5, variant: 'sentinel', scale: 0.95, hStretch: 1.04, ry: 0.6 },
  ];

  formations.forEach((sp, idx) => {
    if (Math.hypot(sp.x, sp.z) < 22.0) return;
    const g = RealTerrainDEM.sampleFivePointGround(sp.x, sp.z, 1.15 * sp.scale);
    // Strictly restrict hoodoos to dry badlands cliff benches (elevation > 715m ASL and moderate bench slope)
    if (g.elevationASL <= 715.0 || g.slope <= 0.22 || g.maxSlope > 0.48) return;
    const h = FloraBiomeMapper.getHoodooMesh(sp.variant);
    // -0.50m offset below minEdgeY + subterranean flared talus skirt = rock-solid embed into canyon bench
    h.position.set(sp.x, g.minEdgeY - 0.50, sp.z);
    h.userData.embedOffset = -0.50;
    h.userData.sampleRadius = 1.15 * sp.scale;
    h.scale.set(sp.scale, sp.scale * sp.hStretch, sp.scale);
    h.rotation.set(sp.leanX ?? 0, sp.ry, sp.leanZ ?? 0);
    group.add(h);

    const outerRadius = sp.variant === 'twin' ? 1.85 : sp.variant === 'sentinel' ? 1.62 : 1.38;
    CollisionSystem.setGlobalStaticCollider(`overlook_hoodoo_${idx}`, {
      x: sp.x,
      z: sp.z,
      radius: outerRadius * sp.scale,
      kind: 'hoodoo',
    });
  });

  // Fallen sandstone scree boulders & sparse badlands sagebrush ringing the two overlook clusters (strictly >= 22m clear)
  const screeSpots = [
    { x: 19.5, z: -16.5, sc: 1.05, ry: 0.6 },
    { x: 23.8, z: -14.0, sc: 0.78, ry: 2.1 },
    { x: 27.8, z: -17.8, sc: 1.15, ry: 3.4 },
    { x: 20.2, z: -23.5, sc: 0.88, ry: 4.8 },
    { x: -16.5, z: -18.5, sc: 0.96, ry: 1.5 },
    { x: -21.2, z: -15.8, sc: 1.18, ry: 2.9 },
    { x: -19.5, z: -23.5, sc: 0.82, ry: 5.1 },
  ];
  screeSpots.forEach((sp, idx) => {
    if (Math.hypot(sp.x, sp.z) < 22.0) return;
    const radius = 0.78 * sp.sc;
    const g = RealTerrainDEM.sampleFivePointGround(sp.x, sp.z, radius);
    if (g.maxSlope > 0.28 || g.minEdgeY <= AquaticBoundaryAI.getEffectiveWaterLevelAt(sp.x, sp.z) + 0.15) return;
    const b = new THREE.Mesh(BlockbenchFloraFactory.boulderGeo, BlockbenchFloraFactory.strataRockMat);
    b.position.set(sp.x, g.minEdgeY - 0.38, sp.z);
    b.userData.embedOffset = -0.38;
    b.userData.sampleRadius = radius;
    b.scale.setScalar(sp.sc);
    b.rotation.y = sp.ry;
    b.castShadow = false;
    b.receiveShadow = true;
    group.add(b);

    CollisionSystem.setGlobalStaticCollider(`overlook_boulder_${idx}`, {
      x: sp.x,
      z: sp.z,
      radius: 0.92 * sp.sc,
      kind: 'boulder',
    });
  });

  const sageSpots = [
    { x: 19.4, z: -15.8, sc: 1.15, ry: 0.4 },
    { x: 26.5, z: -19.5, sc: 1.05, ry: 1.8 },
    { x: 22.6, z: -16.0, sc: 0.92, ry: 3.2 },
    { x: -17.2, z: -17.8, sc: 1.1, ry: 2.5 },
    { x: -24.0, z: -20.2, sc: 1.2, ry: 4.3 },
  ];
  sageSpots.forEach((sp) => {
    if (Math.hypot(sp.x, sp.z) < 22.0) return;
    const g = RealTerrainDEM.sampleFivePointGround(sp.x, sp.z, 0.55);
    if (g.maxSlope > 0.32 || g.minEdgeY <= AquaticBoundaryAI.getEffectiveWaterLevelAt(sp.x, sp.z) + 0.15) return;
    const bush = new THREE.Mesh(BlockbenchFloraFactory.sagebrushGeo, BlockbenchFloraFactory.foliageCuboidMat);
    bush.position.set(sp.x, g.minEdgeY - 0.22, sp.z);
    bush.userData.embedOffset = -0.22;
    bush.userData.sampleRadius = 0.55;
    bush.scale.setScalar(sp.sc);
    bush.rotation.y = sp.ry;
    bush.castShadow = false;
    bush.receiveShadow = true;
    group.add(bush);
  });

  // Keep overlook hoodoo/boulder/sage meshes individual so live DEM resnaps every piece flush to ground
  scene.add(group);
  return group;
}

/**
 * Handcrafted Intact Early Permian Cutler Expedition Basecamp (BoxGeometry ONLY + NearestFilter pixel paint):
 * - Upright parked Expedition Bush Plane ready on the flat red-sandstone airstrip
 * - Field expedition canvas tent, crates, yellow specimen cases & red fuel drums
 * - Warm flickering camp lantern
 */
function buildCutlerBasecamp(scene: THREE.Scene) {
  const root = new THREE.Group();
  const planeX = 3.2;
  const planeZ = -4.5;
  const baseY = RealTerrainDEM.sampleTerrain(planeX, planeZ).y;
  root.position.set(planeX, baseY, planeZ);
  root.rotation.set(-0.04, 0.56, 0); // Slight tail-dragger nose-up pitch on flat airstrip

  const fuselageMat = AssetCache.getPixelPaintMaterial('#e6d2ad', 0.48, 0.14);
  const darkMetalMat = AssetCache.getPixelPaintMaterial('#2a2e33', 0.44, 0.68);
  const glassMat = AssetCache.getPixelPaintMaterial('#1d3342', 0.14, 0.72);
  const stripeMat = AssetCache.getPixelPaintMaterial('#c94a30', 0.44, 0.25);
  const rubberMat = AssetCache.getPixelPaintMaterial('#1a1a1b', 0.94, 0.02);
  const rimMat = AssetCache.getPixelPaintMaterial('#8e98a1', 0.36, 0.68);
  const tentMat = AssetCache.getPixelPaintMaterial('#b99768', 0.88, 0.02);
  const lanternMat = new THREE.MeshBasicMaterial({ color: 0xffb84d });
  const ownedMaterials: THREE.Material[] = [lanternMat];

  const addBox = (
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    pos: [number, number, number],
    rot: [number, number, number],
    mat: THREE.Material
  ) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(pos[0], pos[1], pos[2]);
    m.rotation.set(rot[0], rot[1], rot[2]);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  // 1. Intact Stepped Blockbench Expedition Bush Plane Fuselage (BoxGeometry ONLY)
  addBox(root, 1.72, 1.68, 2.75, [0, 1.38, 0.45], [0, 0, 0], fuselageMat);
  addBox(root, 1.48, 1.38, 1.25, [0, 1.29, 2.25], [0, 0, 0], fuselageMat);
  addBox(root, 1.36, 1.22, 1.85, [0, 1.36, -1.75], [0.04, 0, 0], fuselageMat);
  addBox(root, 0.88, 0.88, 1.85, [0, 1.44, -3.45], [0.03, 0, 0], fuselageMat);
  addBox(root, 1.78, 0.26, 2.78, [0, 1.19, 0.45], [0, 0, 0], stripeMat);
  addBox(root, 1.42, 0.20, 1.86, [0, 1.22, -1.75], [0.04, 0, 0], stripeMat);

  // Cowling & exhausts
  addBox(root, 1.24, 1.16, 0.92, [0, 1.26, 2.92], [0, 0, 0], darkMetalMat);
  addBox(root, 0.14, 0.14, 0.65, [-0.68, 0.99, 2.7], [0, -0.2, 0], darkMetalMat);
  addBox(root, 0.14, 0.14, 0.65, [0.68, 0.99, 2.7], [0, 0.2, 0], darkMetalMat);

  // Windshield & cabin glass + wing root roof
  addBox(root, 1.46, 0.68, 0.95, [0, 1.90, 1.56], [-0.46, 0, 0], glassMat);
  addBox(root, 1.76, 0.56, 1.45, [0, 1.70, 0.42], [0, 0, 0], glassMat);
  addBox(root, 1.76, 0.22, 2.15, [0, 2.20, 0.35], [0, 0, 0], fuselageMat);

  // Intact Left & Right High-Mount Wings with cuboid struts
  for (const side of [-1, 1]) {
    addBox(root, 5.6, 0.18, 1.56, [side * 2.9, 2.18, 0.6], [0, 0, -side * 0.04], fuselageMat);
    addBox(root, 0.68, 0.20, 1.60, [side * 5.55, 2.29, 0.6], [0, 0, -side * 0.04], stripeMat);
    addBox(root, 0.10, 2.48, 0.12, [side * 1.85, 1.44, 0.55], [0, 0, side * 0.92], darkMetalMat);
  }

  // Tail Empennage
  addBox(root, 0.18, 0.68, 1.22, [0, 2.02, -3.72], [0, 0, 0], stripeMat);
  addBox(root, 0.16, 0.64, 0.92, [0, 2.60, -3.88], [0, 0, 0], stripeMat);
  addBox(root, 0.14, 0.46, 0.66, [0, 3.08, -3.98], [0, 0, 0], fuselageMat);
  addBox(root, 3.35, 0.12, 0.92, [0, 1.66, -3.75], [0, 0, 0], fuselageMat);

  // Main Tundra Tires & Tailwheel (strict BoxGeometry!)
  for (const side of [-1.02, 1.02]) {
    addBox(root, 0.11, 1.06, 0.14, [side * 0.72, 0.62, 1.25], [0, 0, side * 0.32], darkMetalMat);
    const tireGroup = new THREE.Group();
    tireGroup.position.set(side, 0.36, 1.25);
    addBox(tireGroup, 0.30, 0.74, 0.36, [0, 0, 0], [0, 0, 0], rubberMat);
    addBox(tireGroup, 0.30, 0.36, 0.74, [0, 0, 0], [0, 0, 0], rubberMat);
    addBox(tireGroup, 0.29, 0.70, 0.35, [0, 0, 0], [Math.PI / 4, 0, 0], rubberMat);
    addBox(tireGroup, 0.33, 0.32, 0.32, [0, 0, 0], [0, 0, 0], rimMat);
    root.add(tireGroup);
  }
  addBox(root, 0.08, 0.56, 0.10, [0, 0.72, -3.9], [-0.25, 0, 0], darkMetalMat);
  addBox(root, 0.14, 0.28, 0.28, [0, 0.36, -3.98], [0, 0, 0], rubberMat);

  // Intact 3-Blade Propeller
  const propeller = new THREE.Group();
  propeller.position.set(0, 1.26, 3.44);
  addBox(propeller, 0.42, 0.42, 0.24, [0, 0, 0.04], [0, 0, 0], stripeMat);
  addBox(propeller, 0.26, 0.26, 0.22, [0, 0, 0.22], [0, 0, 0], stripeMat);
  for (let b = 0; b < 3; b++) {
    const a = (b / 3) * Math.PI * 2;
    addBox(
      propeller,
      0.15,
      1.18,
      0.04,
      [Math.sin(a) * 0.56, Math.cos(a) * 0.56, 0.04],
      [0, 0.14, -a],
      darkMetalMat
    );
  }
  bakeStaticGroupToAtlasMesh('cutler_propeller', propeller, {
    forceCastShadow: false,
    forceReceiveShadow: true,
    namePrefix: 'CutlerProp',
  });
  root.add(propeller);

  scene.add(root);
  bakeStaticGroupToAtlasMesh('cutler_plane', root, {
    skipObjects: new Set<THREE.Object3D>([propeller]),
    namePrefix: 'CutlerPlane',
  });
  // Compute exact local Box3 min.y so landing gear tires sit flush on ground with zero floating gap!
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  root.updateMatrixWorld(true);
  const planeBox = new THREE.Box3().setFromObject(root);
  const planeGroundOffsetY = Number.isFinite(planeBox.min.y) ? -planeBox.min.y : 0;
  const alignPlaneToTerrain = () => {
    const yaw = 0.56;
    const fwdX = Math.sin(yaw);
    const fwdZ = Math.cos(yaw);
    const leftX = Math.cos(yaw);
    const leftZ = -Math.sin(yaw);
    const hC = RealTerrainDEM.getTerrainHeight(planeX, planeZ);
    const hF = RealTerrainDEM.getTerrainHeight(planeX + fwdX * 1.6, planeZ + fwdZ * 1.6);
    const hB = RealTerrainDEM.getTerrainHeight(planeX - fwdX * 3.2, planeZ - fwdZ * 3.2);
    const hL = RealTerrainDEM.getTerrainHeight(planeX + leftX * 1.1, planeZ + leftZ * 1.1);
    const hR = RealTerrainDEM.getTerrainHeight(planeX - leftX * 1.1, planeZ - leftZ * 1.1);
    const contactY = Math.min(hC, (hC * 2 + hF + hB + hL + hR) / 6) - 0.02;
    const sn = RealTerrainDEM.sampleSurfaceNormal(planeX, planeZ, 1.8);
    const slopePitch = Math.asin(THREE.MathUtils.clamp(fwdX * sn.nx + fwdZ * sn.nz, -0.35, 0.35));
    const slopeRoll = Math.asin(THREE.MathUtils.clamp(-(leftX * sn.nx + leftZ * sn.nz), -0.3, 0.3));
    root.rotation.order = 'YXZ';
    root.rotation.set(slopePitch - 0.03, yaw, slopeRoll);
    root.position.set(planeX, contactY + planeGroundOffsetY, planeZ);
    root.updateMatrixWorld(true);
  };
  alignPlaneToTerrain();

  const planeColliders: { local: [number, number, number]; radius: number }[] = [
    { local: [0, 1.0, 2.3], radius: 1.05 },
    { local: [0, 1.0, 0.5], radius: 1.25 },
    { local: [0, 1.0, -1.6], radius: 1.05 },
    { local: [0, 1.0, -3.5], radius: 0.95 },
    { local: [-2.1, 1.0, 0.6], radius: 0.88 },
    { local: [2.1, 1.0, 0.6], radius: 0.88 },
  ];
  planeColliders.forEach((cp, idx) => {
    const wp = new THREE.Vector3(cp.local[0], cp.local[1], cp.local[2]);
    root.localToWorld(wp);
    CollisionSystem.setGlobalStaticCollider(`cutler_plane_${idx}`, {
      x: wp.x,
      z: wp.z,
      radius: cp.radius,
      kind: 'wreckage',
    });
  });

  // 2. Expedition Field Tent, Supply Crates, Fuel Drums & Camp Lantern
  const campGroup = new THREE.Group();
  const tentX = -7.8;
  const tentZ = -2.2;
  const tentY = RealTerrainDEM.sampleFivePointGround(tentX, tentZ, 1.4).minEdgeY - 0.04;
  campGroup.position.set(tentX, tentY, tentZ);
  campGroup.rotation.y = 0.72;

  addBox(campGroup, 2.8, 0.12, 3.4, [0, 0.06, 0], [0, 0, 0], darkMetalMat); // tent groundsheet
  addBox(campGroup, 2.1, 1.45, 3.2, [0, 0.78, 0], [0, 0, 0], tentMat); // tent body
  addBox(campGroup, 1.85, 0.52, 3.28, [0, 1.62, 0], [0, 0, 0], tentMat); // ridge roof
  addBox(campGroup, 0.95, 1.28, 0.08, [0, 0.72, 1.62], [0, 0, 0], darkMetalMat); // open doorway shadow
  bakeStaticGroupToAtlasMesh('cutler_tent', campGroup, { namePrefix: 'CutlerTent' });
  scene.add(campGroup);
  CollisionSystem.setGlobalStaticCollider('cutler_tent_0', {
    x: tentX,
    z: tentZ,
    radius: 2.05,
    kind: 'wreckage',
  });

  const crateMat = AssetCache.getPixelPaintMaterial('#7c5c3e', 0.86, 0.03);
  const caseMat = AssetCache.getPixelPaintMaterial('#d99b26', 0.44, 0.12);
  const jerryMat = AssetCache.getPixelPaintMaterial('#b82924', 0.38, 0.32);

  const crateGroup = new THREE.Group();
  crateGroup.name = 'CutlerCampCrates';
  const crateBaseY = RealTerrainDEM.sampleTerrain(0, 0).y;
  const props = [
    { x: -3.2, z: -1.8, w: 0.95, h: 0.65, d: 0.72, mat: crateMat, ry: 0.4 },
    { x: -2.1, z: -1.2, w: 0.68, h: 0.32, d: 0.48, mat: caseMat, ry: -0.6 },
    { x: 5.4, z: 1.6, w: 0.85, h: 0.58, d: 0.68, mat: crateMat, ry: 1.1 },
    { x: 4.4, z: 2.3, w: 0.34, h: 0.62, d: 0.34, mat: jerryMat, ry: 0.2 },
    { x: -4.8, z: 1.2, w: 0.72, h: 0.42, d: 0.54, mat: caseMat, ry: 0.9 },
  ];
  props.forEach((p, idx) => {
    const geo = new THREE.BoxGeometry(p.w, p.h, p.d);
    const m = new THREE.Mesh(geo, p.mat);
    const py = RealTerrainDEM.sampleTerrain(p.x, p.z).y;
    m.position.set(p.x, py + p.h * 0.5 - 0.04, p.z);
    m.rotation.y = p.ry;
    m.castShadow = false;
    m.receiveShadow = true;
    crateGroup.add(m);
    CollisionSystem.setGlobalStaticCollider(`cutler_prop_${idx}`, {
      x: p.x,
      z: p.z,
      radius: Math.max(p.w, p.d) * 0.58,
      kind: 'wreckage',
    });
  });
  bakeStaticGroupToAtlasMesh('cutler_camp_crates', crateGroup, {
    forceCastShadow: false,
    forceReceiveShadow: true,
    namePrefix: 'CutlerCampCrates',
  });
  scene.add(crateGroup);

  // Camp Lantern perched on central field crate
  const lanternCratePos = { x: -3.2, z: -1.8 };
  const lanternY = RealTerrainDEM.sampleTerrain(lanternCratePos.x, lanternCratePos.z).y + 0.65;
  const lanternMesh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.22), lanternMat);
  lanternMesh.position.set(lanternCratePos.x, lanternY + 0.14, lanternCratePos.z);
  scene.add(lanternMesh);

  const beaconLight = new THREE.PointLight(0xffa940, 3.5, 28.0);
  beaconLight.position.set(lanternCratePos.x, lanternY + 0.42, lanternCratePos.z);
  scene.add(beaconLight);

  const dispose = () => {
    CollisionSystem.clearGlobalStaticByPrefix('cutler_');
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        (obj as THREE.Mesh).geometry.dispose();
      }
    });
    campGroup.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        (obj as THREE.Mesh).geometry.dispose();
      }
    });
    crateGroup.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        (obj as THREE.Mesh).geometry.dispose();
      }
    });
    scene.remove(root);
    scene.remove(campGroup);
    scene.remove(crateGroup);
    scene.remove(lanternMesh);
    lanternMesh.geometry.dispose();
    scene.remove(beaconLight);
    ownedMaterials.forEach((m) => m.dispose());
  };

  const reground = () => {
    alignPlaneToTerrain();
    campGroup.position.y = RealTerrainDEM.getTerrainHeight(tentX, tentZ);
    const freshCrateY = RealTerrainDEM.getTerrainHeight(0, 0);
    crateGroup.position.y = freshCrateY - crateBaseY;
    const freshLanternY = RealTerrainDEM.getTerrainHeight(lanternCratePos.x, lanternCratePos.z) + 0.65;
    lanternMesh.position.y = freshLanternY + 0.14;
    beaconLight.position.y = freshLanternY + 0.42;
  };

  return {
    root,
    propeller,
    beaconLight,
    updateSmoke: () => {},
    reground,
    dispose,
  };
}

/**
 * Ediacaran Time-Gate Field Beacon & Amphibious Tidal-Bar Platform (~555 Ma · Nilpena, SA)
 * Replaces terrestrial bush-planes/tents with a clean alloy & pontoon deck anchored onto the quartz tidal bar.
 */
function buildEdiacaranFieldPlatform(scene: THREE.Scene) {
  const root = new THREE.Group();
  const baseX = 2.6;
  const baseZ = -3.8;
  const baseY = RealTerrainDEM.sampleTerrain(baseX, baseZ).y;
  root.position.set(baseX, baseY, baseZ);
  root.rotation.y = 0.42;

  const steelMat = AssetCache.getPixelPaintMaterial('#334155', 0.45, 0.65);
  const deckMat = AssetCache.getPixelPaintMaterial('#64748b', 0.68, 0.35);
  const pontoonMat = AssetCache.getPixelPaintMaterial('#0f766e', 0.52, 0.28);
  const solarMat = AssetCache.getPixelPaintMaterial('#1e3a8a', 0.24, 0.62);
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0x5eead4,
    emissive: 0x14b8a6,
    emissiveIntensity: 1.8,
    roughness: 0.22,
    metalness: 0.15,
  });
  const ownedMaterials: THREE.Material[] = [beaconMat];

  const addBox = (
    w: number,
    h: number,
    d: number,
    pos: [number, number, number],
    rot: [number, number, number],
    mat: THREE.Material,
    castShadow = true
  ) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(pos[0], pos[1], pos[2]);
    m.rotation.set(rot[0], rot[1], rot[2]);
    m.castShadow = castShadow;
    m.receiveShadow = true;
    root.add(m);
    return m;
  };

  // Twin amphibious skids/pontoons embedded slightly into tidal sandstone bar
  addBox(0.75, 0.52, 4.4, [-1.45, 0.08, 0], [0, 0, 0], pontoonMat);
  addBox(0.75, 0.52, 4.4, [1.45, 0.08, 0], [0, 0, 0], pontoonMat);
  // Grated alloy research deck
  addBox(3.8, 0.18, 4.2, [0, 0.38, 0], [0, 0, 0], deckMat);
  addBox(4.0, 0.12, 0.22, [0, 0.42, 2.0], [0, 0, 0], steelMat);
  addBox(4.0, 0.12, 0.22, [0, 0.42, -2.0], [0, 0, 0], steelMat);
  // Central glowing Time-Gate Field Beacon pylon + telemetry array
  addBox(0.95, 0.45, 0.95, [0, 0.68, -0.65], [0, 0, 0], steelMat);
  addBox(0.42, 2.25, 0.42, [0, 1.95, -0.65], [0, 0, 0], steelMat);
  addBox(0.54, 0.62, 0.54, [0, 3.22, -0.65], [0, Math.PI * 0.25, 0], beaconMat, false);
  // Angled solar array & waterproof specimen rack
  addBox(1.45, 0.08, 1.15, [-1.05, 1.48, 0.95], [0.42, 0.15, 0], solarMat);
  addBox(0.14, 1.05, 0.14, [-1.05, 0.92, 0.95], [0, 0, 0], steelMat);
  addBox(1.15, 0.58, 0.78, [1.05, 0.74, 0.65], [0, -0.25, 0], pontoonMat);

  bakeStaticGroupToAtlasMesh('ediacaran_beacon_platform', root, {
    skipObjects: new Set<THREE.Object3D>(),
    namePrefix: 'EdiacaranBeacon',
  });
  scene.add(root);

  const beaconLight = new THREE.PointLight(0x2dd4bf, 3.6, 22.0, 1.3);
  beaconLight.position.set(baseX, baseY + 3.4, baseZ);
  beaconLight.castShadow = false;
  scene.add(beaconLight);

  CollisionSystem.setGlobalStaticCollider('ediacaran_beacon_0', {
    x: baseX,
    z: baseZ,
    radius: 2.2,
    kind: 'camp_prop',
  });

  const propeller = new THREE.Group();

  const reground = () => {
    const freshY = RealTerrainDEM.getTerrainHeight(baseX, baseZ);
    root.position.y = freshY;
    beaconLight.position.y = freshY + 3.4;
  };

  const dispose = () => {
    CollisionSystem.clearGlobalStaticByPrefix('ediacaran_beacon_');
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        (obj as THREE.Mesh).geometry.dispose();
      }
    });
    scene.remove(root);
    scene.remove(beaconLight);
    ownedMaterials.forEach((m) => m.dispose());
  };

  return {
    root,
    propeller,
    beaconLight,
    updateSmoke: () => {},
    reground,
    dispose,
  };
}

/**
 * Handcrafted Permian Red-Bed Sandstone Spires & Boulders framing Expedition Basecamp (>= 24m clear)
 * Strict Blockbench BoxGeometry ONLY + NearestFilter pixel-art strata.
 */
function placeCutlerOutcrops(scene: THREE.Scene): THREE.Group {
  const permian = BlockbenchPermianFlora.getBundle(AssetCache.getWindUniforms());
  const group = new THREE.Group();

  const spires = [
    { x: 24.5, z: -20.5, sx: 1.05, sy: 1.25, sz: 1.05, ry: 0.4 },
    { x: 28.5, z: -15.2, sx: 0.85, sy: 0.92, sz: 0.85, ry: 1.9 },
    { x: -21.5, z: -22.8, sx: 1.12, sy: 1.32, sz: 1.12, ry: 1.2 },
    { x: -26.2, z: -17.0, sx: 0.9, sy: 0.98, sz: 0.9, ry: 2.7 },
  ];
  spires.forEach((sp, idx) => {
    const rad = 1.1 * sp.sx;
    const g = RealTerrainDEM.sampleFivePointGround(sp.x, sp.z, rad);
    if (g.maxSlope > 0.42) return;
    const m = new THREE.Mesh(permian.redSandstoneSpireGeo, permian.redSandstoneMat);
    m.position.set(sp.x, g.minEdgeY - 0.50, sp.z);
    m.userData.embedOffset = -0.50;
    m.userData.sampleRadius = rad;
    m.scale.set(sp.sx, sp.sy, sp.sz);
    m.rotation.y = sp.ry;
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);

    CollisionSystem.setGlobalStaticCollider(`overlook_spire_${idx}`, {
      x: sp.x,
      z: sp.z,
      radius: 1.55 * sp.sx,
      kind: 'hoodoo',
    });
  });

  const boulders = [
    { x: 21.5, z: -17.5, sc: 1.05, ry: 0.6 },
    { x: 26.8, z: -22.8, sc: 0.9, ry: 3.1 },
    { x: -19.2, z: -19.5, sc: 1.12, ry: 2.2 },
  ];
  boulders.forEach((bSpec, idx) => {
    const rad = 0.78 * bSpec.sc;
    const g = RealTerrainDEM.sampleFivePointGround(bSpec.x, bSpec.z, rad);
    if (g.maxSlope > 0.28 || g.minEdgeY <= AquaticBoundaryAI.getEffectiveWaterLevelAt(bSpec.x, bSpec.z) + 0.15) return;
    const b = new THREE.Mesh(permian.redBoulderGeo, permian.redSandstoneMat);
    b.position.set(bSpec.x, g.minEdgeY - 0.38, bSpec.z);
    b.userData.embedOffset = -0.38;
    b.userData.sampleRadius = rad;
    b.scale.setScalar(bSpec.sc);
    b.rotation.y = bSpec.ry;
    b.castShadow = false;
    b.receiveShadow = true;
    group.add(b);

    CollisionSystem.setGlobalStaticCollider(`overlook_boulder_${idx}`, {
      x: bSpec.x,
      z: bSpec.z,
      radius: 0.92 * bSpec.sc,
      kind: 'boulder',
    });
  });

  scene.add(group);
  return group;
}

/**
 * Handcrafted St. Mary Glacial Outpost (BoxGeometry ONLY + NearestFilter pixel paint):
 * - Ski-equipped Arctic Expedition Bush Plane
 * - Insulated Polar Canvas Tent & Field Research Sled
 * - Permanent blazing Stone-Ring Warmth Campfire at (-2.5, -1.5) for blizzard cold-survival synergy
 */
function buildIceAgeOutpost(scene: THREE.Scene) {
  const root = new THREE.Group();
  const planeX = 4.2;
  const planeZ = -5.2;
  const baseY = RealTerrainDEM.sampleTerrain(planeX, planeZ).y;
  root.position.set(planeX, baseY, planeZ);
  root.rotation.set(-0.03, 0.62, 0);

  const fuselageMat = AssetCache.getPixelPaintMaterial('#e8eff5', 0.44, 0.16);
  const arcticOrangeMat = AssetCache.getPixelPaintMaterial('#d95a2b', 0.42, 0.18);
  const darkMetalMat = AssetCache.getPixelPaintMaterial('#262d36', 0.44, 0.65);
  const glassMat = AssetCache.getPixelPaintMaterial('#1c3648', 0.14, 0.72);
  const tentMat = AssetCache.getPixelPaintMaterial('#d47c2e', 0.86, 0.02);
  const stoneMat = AssetCache.getPixelPaintMaterial('#55606b', 0.92, 0.04);
  const woodMat = AssetCache.getPixelPaintMaterial('#5a3d28', 0.90, 0.02);
  const flameOuterMat = new THREE.MeshBasicMaterial({ color: 0xff6e1a });
  const flameInnerMat = new THREE.MeshBasicMaterial({ color: 0xffd24d });
  const ownedMaterials: THREE.Material[] = [flameOuterMat, flameInnerMat];

  const addBox = (
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    pos: [number, number, number],
    rot: [number, number, number],
    mat: THREE.Material
  ) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(pos[0], pos[1], pos[2]);
    m.rotation.set(rot[0], rot[1], rot[2]);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  // 1. Arctic Ski-Equipped Bush Plane (BoxGeometry ONLY)
  addBox(root, 1.72, 1.66, 2.72, [0, 1.38, 0.45], [0, 0, 0], fuselageMat);
  addBox(root, 1.48, 1.36, 1.24, [0, 1.29, 2.24], [0, 0, 0], fuselageMat);
  addBox(root, 1.34, 1.20, 1.84, [0, 1.36, -1.75], [0.04, 0, 0], fuselageMat);
  addBox(root, 0.88, 0.86, 1.84, [0, 1.44, -3.45], [0.03, 0, 0], fuselageMat);
  addBox(root, 1.78, 0.28, 2.76, [0, 1.19, 0.45], [0, 0, 0], arcticOrangeMat);
  addBox(root, 1.40, 0.22, 1.86, [0, 1.22, -1.75], [0.04, 0, 0], arcticOrangeMat);
  addBox(root, 1.24, 1.16, 0.90, [0, 1.26, 2.92], [0, 0, 0], darkMetalMat);
  addBox(root, 1.46, 0.68, 0.95, [0, 1.90, 1.56], [-0.46, 0, 0], glassMat);
  addBox(root, 1.76, 0.56, 1.45, [0, 1.70, 0.42], [0, 0, 0], glassMat);
  addBox(root, 1.76, 0.22, 2.15, [0, 2.20, 0.35], [0, 0, 0], fuselageMat);

  for (const side of [-1, 1]) {
    addBox(root, 5.5, 0.18, 1.54, [side * 2.88, 2.18, 0.6], [0, 0, -side * 0.04], fuselageMat);
    addBox(root, 0.82, 0.20, 1.58, [side * 5.45, 2.29, 0.6], [0, 0, -side * 0.04], arcticOrangeMat);
    addBox(root, 0.10, 2.48, 0.12, [side * 1.85, 1.44, 0.55], [0, 0, side * 0.92], darkMetalMat);
    // Polar Landing Skis (strict BoxGeometry)
    addBox(root, 0.12, 1.04, 0.14, [side * 0.85, 0.58, 1.25], [0, 0, side * 0.26], darkMetalMat);
    addBox(root, 0.46, 0.10, 2.45, [side * 1.05, 0.10, 1.25], [0, 0, 0], arcticOrangeMat);
    addBox(root, 0.46, 0.10, 0.52, [side * 1.05, 0.22, 2.62], [-0.45, 0, 0], arcticOrangeMat);
  }
  addBox(root, 0.18, 0.72, 1.20, [0, 2.04, -3.72], [0, 0, 0], arcticOrangeMat);
  addBox(root, 0.16, 0.64, 0.90, [0, 2.62, -3.88], [0, 0, 0], arcticOrangeMat);
  addBox(root, 3.30, 0.12, 0.90, [0, 1.66, -3.75], [0, 0, 0], fuselageMat);

  const propeller = new THREE.Group();
  propeller.position.set(0, 1.26, 3.44);
  addBox(propeller, 0.40, 0.40, 0.22, [0, 0, 0.04], [0, 0, 0], arcticOrangeMat);
  for (let b = 0; b < 3; b++) {
    const a = (b / 3) * Math.PI * 2;
    addBox(propeller, 0.14, 1.14, 0.05, [Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0.10], [0, 0, a - Math.PI / 2], darkMetalMat);
  }
  bakeStaticGroupToAtlasMesh('ice_propeller', propeller, {
    forceCastShadow: false,
    forceReceiveShadow: true,
    namePrefix: 'IceProp',
  });
  root.add(propeller);
  scene.add(root);
  bakeStaticGroupToAtlasMesh('ice_plane', root, {
    skipObjects: new Set<THREE.Object3D>([propeller]),
    namePrefix: 'IcePlane',
  });

  // 2. Insulated Orange Polar Expedition Tent
  const campGroup = new THREE.Group();
  const tentX = -7.6;
  const tentZ = -3.6;
  const tentY = RealTerrainDEM.sampleFivePointGround(tentX, tentZ, 1.4).minEdgeY - 0.04;
  campGroup.position.set(tentX, tentY, tentZ);
  campGroup.rotation.y = 0.55;
  addBox(campGroup, 3.0, 0.14, 3.6, [0, 0.07, 0], [0, 0, 0], darkMetalMat);
  addBox(campGroup, 2.75, 1.35, 3.35, [0, 0.80, 0], [0, 0, 0], tentMat);
  addBox(campGroup, 2.05, 0.72, 3.38, [0, 1.72, 0], [0, 0, 0], tentMat);
  addBox(campGroup, 1.15, 0.45, 3.40, [0, 2.20, 0], [0, 0, 0], fuselageMat);
  addBox(campGroup, 1.0, 1.15, 0.12, [0, 0.68, 1.70], [0, 0, 0], darkMetalMat);
  bakeStaticGroupToAtlasMesh('ice_tent', campGroup, { namePrefix: 'IceTent' });
  scene.add(campGroup);

  // 3. Permanent Blazing Warmth Campfire at (-2.5, -1.5)
  const fireX = -2.5;
  const fireZ = -1.5;
  const fireY = RealTerrainDEM.sampleTerrain(fireX, fireZ).y;
  const fireGroup = new THREE.Group();
  fireGroup.position.set(fireX, fireY, fireZ);
  for (let s = 0; s < 8; s++) {
    const a = (s / 8) * Math.PI * 2;
    addBox(fireGroup, 0.36, 0.24, 0.30, [Math.cos(a) * 0.85, 0.12, Math.sin(a) * 0.85], [0, a, 0], stoneMat);
  }
  addBox(fireGroup, 1.15, 0.20, 0.22, [0, 0.16, 0], [0, 0.4, 0.15], woodMat);
  addBox(fireGroup, 1.15, 0.20, 0.22, [0, 0.18, 0], [0, 1.9, -0.15], woodMat);
  addBox(fireGroup, 1.05, 0.18, 0.20, [0, 0.22, 0], [0.12, -0.9, 0], woodMat);

  const flameOuter = addBox(fireGroup, 0.56, 0.92, 0.56, [0, 0.62, 0], [0, 0.4, 0], flameOuterMat);
  flameOuter.castShadow = false;
  const flameInner = addBox(fireGroup, 0.32, 0.65, 0.32, [0, 0.55, 0], [0, 1.1, 0], flameInnerMat);
  flameInner.castShadow = false;
  bakeStaticGroupToAtlasMesh('ice_campfire', fireGroup, {
    skipObjects: new Set<THREE.Object3D>([flameOuter, flameInner]),
    forceCastShadow: false,
    forceReceiveShadow: true,
    namePrefix: 'IceCampfire',
  });
  scene.add(fireGroup);

  const beaconLight = new THREE.PointLight(0xff8429, 5.2, 26);
  beaconLight.position.set(fireX, fireY + 1.25, fireZ);
  scene.add(beaconLight);

  const dispose = () => {
    [root, campGroup, fireGroup].forEach((grp) => {
      grp.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) (obj as THREE.Mesh).geometry.dispose();
      });
      scene.remove(grp);
    });
    scene.remove(beaconLight);
    ownedMaterials.forEach((m) => m.dispose());
  };

  const reground = () => {
    root.position.y = RealTerrainDEM.sampleFivePointGround(planeX, planeZ, 1.6).minEdgeY - 0.04;
    campGroup.position.y = RealTerrainDEM.sampleFivePointGround(tentX, tentZ, 1.4).minEdgeY - 0.04;
    const fy = RealTerrainDEM.sampleFivePointGround(fireX, fireZ, 0.85).minEdgeY - 0.04;
    fireGroup.position.y = fy;
    beaconLight.position.y = fy + 1.25;
  };

  const updateSmoke = (_delta: number, time: number) => {
    const f1 = 0.92 + Math.sin(time * 11.2) * 0.14;
    const f2 = 0.90 + Math.cos(time * 14.5) * 0.18;
    flameOuter.scale.set(f1, 0.85 + Math.sin(time * 8.4) * 0.22, f1);
    flameOuter.rotation.y = time * 1.1;
    flameInner.scale.set(f2, 0.82 + Math.cos(time * 13.0) * 0.24, f2);
    flameInner.rotation.y = -time * 1.6;
  };

  return {
    root,
    propeller,
    beaconLight,
    updateSmoke,
    reground,
    dispose,
  };
}

/**
 * Handcrafted Glacial Erratic Boulders & Ice Seracs framing St. Mary Glacial Outpost (>= 22m clear)
 */
function placeIceAgeOutcrops(scene: THREE.Scene): THREE.Group {
  const iceBundle = BlockbenchIceAgeFlora.getBundle(AssetCache.getWindUniforms());
  const group = new THREE.Group();

  const erratics = [
    { x: 24.0, z: -18.5, sc: 1.25, ry: 0.5 },
    { x: -23.5, z: -20.5, sc: 1.15, ry: 2.1 },
    { x: 29.0, z: -8.0, sc: 0.95, ry: 1.3 },
    { x: -27.0, z: 10.5, sc: 1.05, ry: 2.8 },
  ];
  erratics.forEach((e, idx) => {
    const rad = 1.05 * e.sc;
    const g = RealTerrainDEM.sampleFivePointGround(e.x, e.z, rad);
    if (g.maxSlope > 0.28 || g.minEdgeY <= AquaticBoundaryAI.getEffectiveWaterLevelAt(e.x, e.z) + 0.15) return;
    const m = new THREE.Mesh(iceBundle.erraticBoulderGeo, iceBundle.erraticMat);
    m.position.set(e.x, g.minEdgeY - 0.38, e.z);
    m.userData.embedOffset = -0.38;
    m.userData.sampleRadius = rad;
    m.scale.setScalar(e.sc);
    m.rotation.y = e.ry;
    m.castShadow = false;
    m.receiveShadow = true;
    group.add(m);

    CollisionSystem.setGlobalStaticCollider(`overlook_erratic_${idx}`, {
      x: e.x,
      z: e.z,
      radius: 1.35 * e.sc,
      kind: 'boulder',
    });
  });

  const seracs = [
    { x: -16.5, z: -29.0, sc: 0.92, ry: 0.8 },
    { x: 18.0, z: -31.5, sc: 1.05, ry: 2.4 },
  ];
  seracs.forEach((sr, idx) => {
    const rad = 1.2 * sr.sc;
    const g = RealTerrainDEM.sampleFivePointGround(sr.x, sr.z, rad);
    if (g.maxSlope > 0.42) return;
    const m = new THREE.Mesh(iceBundle.glacierSeracGeo, iceBundle.glacierIceMat);
    m.position.set(sr.x, g.minEdgeY - 0.45, sr.z);
    m.userData.embedOffset = -0.45;
    m.userData.sampleRadius = rad;
    m.scale.setScalar(sr.sc);
    m.rotation.y = sr.ry;
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);

    CollisionSystem.setGlobalStaticCollider(`overlook_serac_${idx}`, {
      x: sr.x,
      z: sr.z,
      radius: 1.65 * sr.sc,
      kind: 'hoodoo',
    });
  });

  scene.add(group);
  return group;
}
