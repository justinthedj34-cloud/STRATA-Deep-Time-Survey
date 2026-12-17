import React, { useState, useRef, Suspense, lazy } from 'react';
import * as THREE from 'three';
import { TitleScreen } from './components/TitleScreen';
import type {
  ScannerLockInfo,
  ThermalStatus,
  ActiveToolId,
  BuildHUDState,
  ActionToastInfo,
  BuildControlHandle,
  SaveRestoreSnapshot,
  SonarTelemetry,
  SplitScreenHUDData,
} from './components/GameCanvas';
import type { InputGlyphKind } from './engine/GamepadController';
import { HUD } from './components/HUD';
import { DemStatusNotice } from './components/DemStatusNotice';
import type { PlayerOutpostPin } from './components/LocationMapModal';
import {
  ContainerTransferModal,
  CampfireSurvivalModal,
  TrophyPedestalModal,
} from './components/SurvivalBaseModals';
import { PauseMenuModal } from './components/PauseMenuModal';
import {
  SurvivalSystem,
  SurvivalSnapshot,
  StorageItemId,
  TrophySpecimenId,
} from './engine/SurvivalSystem';
import { WeaponInventoryState } from './engine/PrimitiveWeaponSystem';
import {
  Species,
  DocumentaryBehaviorKind,
  ExpeditionRegionId,
  EraCategoryId,
  PermianStrataEraId,
  AlbertaStrataEraId,
  IceAgeZoneId,
  KemKemZoneId,
  StrataEraSpec,
  FossilNode,
  CapturedSpecimen,
} from './types/paleo';
import { PrehistoricGateSystem } from './engine/PrehistoricGateSystem';
import { QuestSystem, QuestRewardEvent } from './engine/QuestSystem';
import { PaleoClimateReadout } from './engine/PaleoEarthData';
import { RealLocality, GeoProjection, ORIGIN_LAT, ORIGIN_LON, ORIGIN_ELEVATION_ASL } from './engine/GeoProjection';
import {
  getActiveRegion,
  setActiveRegion,
  EXPEDITION_REGIONS,
  PERMIAN_STRATA_BY_ID,
  classifyCutlerStrataEra,
  isRealDemRegion,
  getActiveRealLocationSector,
  rollNextRealLocationSector,
  setRealLocationSectorIndex,
} from './engine/PermianCutlerBiome';
import {
  ALBERTA_HORIZONS_BY_ID,
  ALBERTA_STRATA_BY_ID,
  AlbertaHorizonId,
  classifyAlbertaStrataEra,
  getActiveAlbertaHorizon,
  getKpgAshCoalEnabled,
  setActiveAlbertaHorizon,
  setKpgAshCoalEnabled,
  subscribeAlbertaHorizon,
} from './engine/AlbertaCanyonBiome';
import {
  ICE_AGE_ZONE_BY_ID,
  classifyIceAgeZone,
} from './engine/IceAgeBiome';
import {
  KEM_KEM_ZONE_BY_ID,
  classifyKemKemZone,
  getActiveKemKemSector,
  rollNextKemKemSector,
} from './engine/KemKemBiome';
import {
  ERA_CATEGORY_META,
  getEraWorldSpec,
  getWorldsByEraCategory,
  normalizeExpeditionRegionId,
} from './engine/EraWorldRegistry';
import {
  EromangaSliceId,
  getEromangaSlice,
  setEromangaSlice,
} from './engine/EromangaBiome';
import {
  ZealandiaTimeSliceId,
  ZEALANDIA_TIME_SLICES,
  getZealandiaSlice,
  setZealandiaSlice,
} from './engine/ZealandiaBiome';
import {
  LaramidiaSliceId,
  LARAMIDIA_SLICES,
  getLaramidiaSlice,
  setLaramidiaSlice,
} from './engine/LaramidiaBiome';
import { RealTerrainDEM } from './engine/RealTerrainDEM';
import { AssetCache } from './engine/AssetCache';
import { WeatherData, ManualWeatherPreset, ClimateSourceMode, RealWeatherService } from './engine/RealWeatherService';
import { PaleoWeatherDirector, PaleoSeasonId } from './engine/PaleoWeatherDirector';
import { SeasonDirector, SeasonNestingMode } from './engine/SeasonDirector';
import { VehicleEntity } from './engine/VehicleController';
import { CraftingSystem } from './engine/CraftingSystem';
import { SmartSpawner } from './engine/SmartSpawner';
import { CarcassSystem, PredationFXMode } from './engine/CarcassSystem';
import { WorldCalendar, CalendarDateInfo } from './engine/WorldCalendar';
import { SaveManager, SAVE_SLOT_IDS, SaveSlotId, SaveSlotSummary, UnifiedSavePayload } from './engine/SaveManager';
import { CloudSaveService, CloudSlotsMap } from './engine/CloudSaveService';
import type { User } from 'firebase/auth';
import { BetaFeatureManager, BetaFeatureKey, BetaFeaturesConfig } from './engine/BetaFeatures';
import { setActiveSiteStrataHorizon } from './engine/PrehistoricEarthAtlas';
import type { SettingsTabId } from './components/SettingsModal';
import {
  TouchControlsOverlay,
  TouchInputState,
  createInitialTouchInputState,
} from './components/TouchControlsOverlay';
import {
  loadUnlockedMuseumSpecimens,
  saveUnlockedMuseumSpecimens,
  MuseumSpecimenRecord,
} from './data/museumSpecimens';
import { SPECIES_CATALOG } from './data/speciesCatalog';
import type { ExpeditionSheetExportData } from './engine/GoogleSheetsService';
import { Plane } from 'lucide-react';

// Lazy-loaded heavy UI modals with Suspense for zero idle RAM
const LocationMapModal = lazy(() =>
  import('./components/LocationMapModal').then(m => ({ default: m.LocationMapModal }))
);
const CraftingModal = lazy(() =>
  import('./components/CraftingModal').then(m => ({ default: m.CraftingModal }))
);
const FieldGuideModal = lazy(() =>
  import('./components/FieldGuideModal').then(m => ({ default: m.FieldGuideModal }))
);
const SettingsModal = lazy(() =>
  import('./components/SettingsModal').then(m => ({ default: m.SettingsModal }))
);
const PrehistoricGateModal = lazy(() =>
  import('./components/PrehistoricGateModal').then(m => ({ default: m.PrehistoricGateModal }))
);
const QuestLogModal = lazy(() =>
  import('./components/QuestLogModal').then(m => ({ default: m.QuestLogModal }))
);
const PaleoEarthModal = lazy(() =>
  import('./components/PaleoEarthModal').then(m => ({ default: m.PaleoEarthModal }))
);
const FieldStorageModal = lazy(() =>
  import('./components/FieldStorageModal').then(m => ({ default: m.FieldStorageModal }))
);
const preloadGameCanvas = () => import('./components/GameCanvas');
const GameCanvas = lazy(() =>
  preloadGameCanvas().then(m => ({ default: m.GameCanvas }))
);
const MultiplayerModal = lazy(() =>
  import('./components/MultiplayerModal').then(m => ({ default: m.MultiplayerModal }))
);

export default function App() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeRegion, setActiveRegionState] = useState<ExpeditionRegionId>(() =>
    normalizeExpeditionRegionId(getActiveRegion())
  );
  const [respawnEraTab, setRespawnEraTab] = useState<EraCategoryId>(() =>
    getEraWorldSpec(getActiveRegion()).eraCategory
  );
  const [realSectorVersion, setRealSectorVersion] = useState(0);
  const [saveLoadVersion, setSaveLoadVersion] = useState(0);
  const [pendingRestore, setPendingRestore] = useState<SaveRestoreSnapshot | null>(null);
  const [initialSpawnTarget, setInitialSpawnTarget] = useState<{ x: number; z: number } | null>(null);
  const [saveSummaries, setSaveSummaries] = useState<SaveSlotSummary[]>(() => SaveManager.getAllSlotSummaries());
  const [cloudAuthReady, setCloudAuthReady] = useState(false);
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [cloudSlots, setCloudSlots] = useState<CloudSlotsMap>({});
  const [cloudBusy, setCloudBusy] = useState(false);
  const lastCloudAutoSyncAtRef = useRef<number>(0);
  const [betaConfig, setBetaConfig] = useState<BetaFeaturesConfig>(() => BetaFeatureManager.getConfig());
  const [settingsInitialTab, setSettingsInitialTab] = useState<SettingsTabId>('system');
  const [splitScreenEnabled, setSplitScreenEnabled] = useState(false);
  const [isPhotoMode, setIsPhotoMode] = useState(false);
  const [photoFov, setPhotoFov] = useState(54);
  const [photoTimeScale, setPhotoTimeScale] = useState<0 | 0.25 | 1>(0);
  const [photoWatermark, setPhotoWatermark] = useState(true);
  const [headlampOn, setHeadlampOn] = useState(false);
  const [unlockedMuseumSpecimens, setUnlockedMuseumSpecimens] = useState<Record<string, number>>(() =>
    loadUnlockedMuseumSpecimens()
  );
  const [touchControlsMode, setTouchControlsMode] = useState<'auto' | 'on' | 'off'>(() => {
    try {
      const saved = window.localStorage.getItem('strata_touch_mode_v1');
      if (saved === 'auto' || saved === 'on' || saved === 'off') return saved;
    } catch {
      // ignore
    }
    return 'auto';
  });
  const [hasTouchScreen] = useState<boolean>(
    () =>
      typeof window !== 'undefined' &&
      ('ontouchstart' in window || (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0))
  );
  const touchInputRef = useRef<TouchInputState>(createInitialTouchInputState());
  const [eromangaSlice, setEromangaSliceState] = useState<EromangaSliceId>(() => getEromangaSlice());
  const [zealandiaSlice, setZealandiaSliceState] = useState<ZealandiaTimeSliceId>(() => getZealandiaSlice());
  const [laramidiaSlice, setLaramidiaSliceState] = useState<LaramidiaSliceId>(() => getLaramidiaSlice());
  const [activeAlbertaHorizon, setActiveAlbertaHorizonState] = useState<AlbertaHorizonId>(() =>
    getActiveAlbertaHorizon()
  );
  const [kpgAshCoalEnabled, setKpgAshCoalEnabledState] = useState<boolean>(() => getKpgAshCoalEnabled());
  const [flightCharterInfo, setFlightCharterInfo] = useState<{ dest: ExpeditionRegionId; subtitle?: string } | null>(null);

  // Modals state
  const [isMapOpen, setIsMapOpen] = useState(false);
  const [isCraftingOpen, setIsCraftingOpen] = useState(false);
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isRestOpen, setIsRestOpen] = useState(false);
  const [isWeaponCraftOpen, setIsWeaponCraftOpen] = useState(false);
  const [isGateOpen, setIsGateOpen] = useState(false);
  const [isQuestLogOpen, setIsQuestLogOpen] = useState(false);
  const [isPaleoGlobeOpen, setIsPaleoGlobeOpen] = useState(false);
  const [containerModalMode, setContainerModalMode] = useState<'chest' | 'trunk' | null>(null);
  const [fieldStoragePieceId, setFieldStoragePieceId] = useState<string | null>(null);
  const [isCampfireOpen, setIsCampfireOpen] = useState(false);
  const [trophyPedestalModal, setTrophyPedestalModal] = useState<{
    pieceId: string;
    currentTrophy: TrophySpecimenId | null;
  } | null>(null);
  const [isPauseMenuOpen, setIsPauseMenuOpen] = useState(false);
  const [isMultiplayerOpen, setIsMultiplayerOpen] = useState(false);
  const [playerOutposts, setPlayerOutposts] = useState<PlayerOutpostPin[]>([]);
  const [, setModalTick] = useState(0);
  const survivalSystem = React.useMemo(() => new SurvivalSystem(), []);
  const [capturedCount, setCapturedCount] = useState<number>(
    () => PrehistoricGateSystem.getCapturedSpecimens().length
  );
  const [questToast, setQuestToast] = useState<QuestRewardEvent | null>(null);
  const questToastTimerRef = useRef<number | null>(null);

  // Graphics, Rendering, Camera & HUD Preferences
  const [graphicsQuality, setGraphicsQuality] = useState<'low' | 'medium' | 'high'>('high');
  const [shadowsEnabled, setShadowsEnabled] = useState<boolean>(() => {
    try {
      const v = window.localStorage.getItem('strata_shadows_v1');
      if (v === '0') return false;
    } catch {
      // ignore
    }
    return true;
  });
  const [highDpr, setHighDpr] = useState<boolean>(() => {
    try {
      const v = window.localStorage.getItem('strata_high_dpr_v1');
      if (v === '0') return false;
    } catch {
      // ignore
    }
    return true;
  });
  const [renderDistance, setRenderDistance] = useState<number>(() => {
    try {
      const v = parseFloat(window.localStorage.getItem('strata_render_dist_v1') || '1');
      if (Number.isFinite(v) && v >= 0.6 && v <= 1.5) return v;
    } catch {
      // ignore
    }
    return 1.0;
  });
  const [mouseSensitivity, setMouseSensitivity] = useState<number>(() => {
    try {
      const v = parseFloat(window.localStorage.getItem('strata_mouse_sens_v1') || '1');
      if (Number.isFinite(v) && v >= 0.3 && v <= 2.2) return v;
    } catch {
      // ignore
    }
    return 1.0;
  });
  const [invertY, setInvertY] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('strata_invert_y_v1') === '1';
    } catch {
      return false;
    }
  });
  const [isMinimalHud, setIsMinimalHud] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('strata_minimal_hud_v1') === '1';
    } catch {
      return false;
    }
  });
  const [climateSource, setClimateSource] = useState<ClimateSourceMode>('paleo');
  const [paleoSeason, setPaleoSeason] = useState<PaleoSeasonId>('spring');
  const [weatherPreset, setWeatherPreset] = useState<ManualWeatherPreset>('live');
  const [seasonMode, setSeasonMode] = useState<SeasonNestingMode>('live');
  const [predationFxMode, setPredationFxMode] = useState<PredationFXMode>(() => CarcassSystem.getPredationFxMode());
  const [spawnMode, setSpawnMode] = useState<'site_authentic' | 'random_mix'>(() => {
    try {
      return window.localStorage.getItem('strata_spawn_mode_v1') === 'random_mix'
        ? 'random_mix'
        : 'site_authentic';
    } catch {
      return 'site_authentic';
    }
  });
  const handleSetSpawnMode = (mode: 'site_authentic' | 'random_mix') => {
    setSpawnMode(mode);
    smartSpawnerRef.current?.setSpawnMode(mode);
    try {
      window.localStorage.setItem('strata_spawn_mode_v1', mode);
    } catch {
      // ignore
    }
  };

  const handleToggleShadows = () => {
    setShadowsEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('strata_shadows_v1', next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  };
  const handleToggleHighDpr = () => {
    setHighDpr((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('strata_high_dpr_v1', next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  };
  const handleSetRenderDistance = (val: number) => {
    const clamped = Math.max(0.6, Math.min(1.5, val));
    setRenderDistance(clamped);
    try {
      window.localStorage.setItem('strata_render_dist_v1', String(clamped));
    } catch {
      // ignore
    }
  };
  const handleSetMouseSensitivity = (val: number) => {
    const clamped = Math.max(0.3, Math.min(2.2, val));
    setMouseSensitivity(clamped);
    try {
      window.localStorage.setItem('strata_mouse_sens_v1', String(clamped));
    } catch {
      // ignore
    }
  };
  const handleToggleInvertY = () => {
    setInvertY((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('strata_invert_y_v1', next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  };
  const handleToggleMinimalHud = React.useCallback(() => {
    setIsMinimalHud((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('strata_minimal_hud_v1', next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const handleSetClimateSource = (source: ClimateSourceMode) => {
    PaleoWeatherDirector.setClimateSource(source);
    setClimateSource(source);
  };

  const handleSetPaleoSeason = (season: PaleoSeasonId) => {
    PaleoWeatherDirector.setSeason(season);
    setPaleoSeason(season);
    setClimateSource('paleo');
  };

  const handleSetSeasonMode = (mode: SeasonNestingMode) => {
    SeasonDirector.setMode(mode);
    setSeasonMode(mode);
  };

  const handleSetPredationFxMode = (mode: PredationFXMode) => {
    CarcassSystem.setPredationFxMode(mode);
    setPredationFxMode(mode);
  };

  // Active 3D Beacon Locality
  const [activeBeacon, setActiveBeacon] = useState<RealLocality | null>(null);

  // Scanned Species Progress & Cynodont Burrow Ecology Log
  const [scannedSpeciesIds, setScannedSpeciesIds] = useState<Set<string>>(new Set(['chasmosaurus', 'gorgosaurus']));
  const [burrowEcologyLogged, setBurrowEcologyLogged] = useState(false);

  // Utah Permian 7-Formation ("Eras to Find") Discovery & Hammer Specimen Persistence
  const [discoveredPermianEras, setDiscoveredPermianEras] = useState<Set<PermianStrataEraId>>(() => {
    try {
      const raw = localStorage.getItem('strata_permian_discovered_eras_v1');
      if (raw) {
        const parsed = (JSON.parse(raw) as string[]).filter(
          (id): id is PermianStrataEraId => id in PERMIAN_STRATA_BY_ID
        );
        if (parsed.length > 0) return new Set(parsed);
      }
    } catch {
      // Ignore storage errors
    }
    return new Set<PermianStrataEraId>(['cedar_mesa']);
  });

  const [collectedPermianSpecimens, setCollectedPermianSpecimens] = useState<Set<PermianStrataEraId>>(() => {
    try {
      const raw = localStorage.getItem('strata_permian_specimens_v1');
      if (raw) {
        const parsed = (JSON.parse(raw) as string[]).filter(
          (id): id is PermianStrataEraId => id in PERMIAN_STRATA_BY_ID
        );
        return new Set(parsed);
      }
    } catch {
      // Ignore storage errors
    }
    return new Set<PermianStrataEraId>();
  });

  // Alberta 7-Formation ("Alberta Eras to Find") Discovery & Hammer Specimen Persistence
  const [discoveredAlbertaEras, setDiscoveredAlbertaEras] = useState<Set<AlbertaStrataEraId>>(() => {
    try {
      const raw = localStorage.getItem('strata_alberta_discovered_eras_v1');
      if (raw) {
        const parsed = (JSON.parse(raw) as string[]).filter(
          (id): id is AlbertaStrataEraId => id in ALBERTA_STRATA_BY_ID
        );
        if (parsed.length > 0) return new Set(parsed);
      }
    } catch {
      // Ignore storage errors
    }
    return new Set<AlbertaStrataEraId>(['horseshoe_canyon']);
  });

  const [collectedAlbertaSpecimens, setCollectedAlbertaSpecimens] = useState<Set<AlbertaStrataEraId>>(() => {
    try {
      const raw = localStorage.getItem('strata_alberta_specimens_v1');
      if (raw) {
        const parsed = (JSON.parse(raw) as string[]).filter(
          (id): id is AlbertaStrataEraId => id in ALBERTA_STRATA_BY_ID
        );
        return new Set(parsed);
      }
    } catch {
      // Ignore storage errors
    }
    return new Set<AlbertaStrataEraId>();
  });

  // Pleistocene Ice Age 4-Zone ("Glacial Zones to Find") Discovery & Hammer Specimen Persistence
  const [discoveredIceAgeZones, setDiscoveredIceAgeZones] = useState<Set<IceAgeZoneId>>(() => {
    try {
      const raw = localStorage.getItem('strata_ice_age_discovered_zones_v1');
      if (raw) {
        const parsed = (JSON.parse(raw) as string[]).filter(
          (id): id is IceAgeZoneId => id in ICE_AGE_ZONE_BY_ID
        );
        if (parsed.length > 0) return new Set(parsed);
      }
    } catch {
      // Ignore storage errors
    }
    return new Set<IceAgeZoneId>(['mammoth_steppe']);
  });

  const [collectedIceAgeSpecimens, setCollectedIceAgeSpecimens] = useState<Set<IceAgeZoneId>>(() => {
    try {
      const raw = localStorage.getItem('strata_ice_age_specimens_v1');
      if (raw) {
        const parsed = (JSON.parse(raw) as string[]).filter(
          (id): id is IceAgeZoneId => id in ICE_AGE_ZONE_BY_ID
        );
        return new Set(parsed);
      }
    } catch {
      // Ignore storage errors
    }
    return new Set<IceAgeZoneId>();
  });

  // Kem Kem Escarpment 4-Zone Discovery & Hammer Specimen Persistence
  const [discoveredKemKemZones, setDiscoveredKemKemZones] = useState<Set<KemKemZoneId>>(() => {
    try {
      const raw = localStorage.getItem('strata_kem_kem_discovered_zones_v1');
      if (raw) {
        const parsed = (JSON.parse(raw) as string[]).filter(
          (id): id is KemKemZoneId => id in KEM_KEM_ZONE_BY_ID
        );
        if (parsed.length > 0) return new Set(parsed);
      }
    } catch {
      // Ignore storage errors
    }
    return new Set<KemKemZoneId>(['taouz_oasis_flats']);
  });

  const [collectedKemKemSpecimens, setCollectedKemKemSpecimens] = useState<Set<KemKemZoneId>>(() => {
    try {
      const raw = localStorage.getItem('strata_kem_kem_specimens_v1');
      if (raw) {
        const parsed = (JSON.parse(raw) as string[]).filter(
          (id): id is KemKemZoneId => id in KEM_KEM_ZONE_BY_ID
        );
        return new Set(parsed);
      }
    } catch {
      // Ignore storage errors
    }
    return new Set<KemKemZoneId>();
  });

  const [observedBehaviorNotes, setObservedBehaviorNotes] = useState<
    Record<string, DocumentaryBehaviorKind[]>
  >(() => {
    try {
      const raw = localStorage.getItem('strata_behavior_notes_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, DocumentaryBehaviorKind[]>;
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {
      // Ignore storage errors
    }
    return {};
  });

  const [bannerEra, setBannerEra] = useState<StrataEraSpec | null>(null);
  const [hammerToast, setHammerToast] = useState<{
    specimenName: string;
    eraName: string;
    xp: number;
    alreadyCollected: boolean;
  } | null>(null);

  const discoveredErasRef = useRef(discoveredPermianEras);
  discoveredErasRef.current = discoveredPermianEras;
  const collectedSpecimensRef = useRef(collectedPermianSpecimens);
  collectedSpecimensRef.current = collectedPermianSpecimens;
  const discoveredAlbertaRef = useRef(discoveredAlbertaEras);
  discoveredAlbertaRef.current = discoveredAlbertaEras;
  const collectedAlbertaRef = useRef(collectedAlbertaSpecimens);
  collectedAlbertaRef.current = collectedAlbertaSpecimens;
  const discoveredIceAgeRef = useRef(discoveredIceAgeZones);
  discoveredIceAgeRef.current = discoveredIceAgeZones;
  const collectedIceAgeRef = useRef(collectedIceAgeSpecimens);
  collectedIceAgeRef.current = collectedIceAgeSpecimens;
  const discoveredKemKemRef = useRef(discoveredKemKemZones);
  discoveredKemKemRef.current = discoveredKemKemZones;
  const collectedKemKemRef = useRef(collectedKemKemSpecimens);
  collectedKemKemRef.current = collectedKemKemSpecimens;
  const collectedPaleoOutcropsRef = useRef<Set<string>>(new Set());
  const bannerTimerRef = useRef<number | null>(null);
  const hammerTimerRef = useRef<number | null>(null);

  // Knocked Out — Rescued to Basecamp / Region Picker modal state
  const [knockedOutInfo, setKnockedOutInfo] = useState<{ attackerName: string; attackType: string } | null>(null);

  React.useEffect(() => {
    setRespawnEraTab(getEraWorldSpec(activeRegion).eraCategory);
  }, [activeRegion]);

  // HUD Telemetry State
  const [hudData, setHudData] = useState<{
    gps: { lat: number; lon: number };
    elevationASL: number;
    headingDeg: number;
    headingCardinal: string;
    nearestLocality: string;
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
  }>({
    gps: { lat: ORIGIN_LAT, lon: ORIGIN_LON },
    elevationASL: ORIGIN_ELEVATION_ASL,
    headingDeg: 0,
    headingCardinal: 'N',
    nearestLocality: 'Crash Plateau (Overlook)',
    beaconDistanceM: null,
    weather: PaleoWeatherDirector.currentWeather,
    calendar: WorldCalendar.getDate(),
    xp: 250,
    health: 100,
    maxHealth: 100,
    damageFlash: 0,
    isHealingAtCamp: false,
    canRestAtCamp: true,
    groundMoisture: 0.28,
    stamina: 100,
    maxStamina: 100,
    scannedCount: 2,
    isScanning: false,
    scanProgress: 0,
    scannedTargetSpecies: null,
    scannedTrackwayLabel: null,
    scannerLockInfo: null,
    nearbyInteractPrompt: null,
    activeVehicle: null,
    nearbyVehiclePrompt: null,
    currentAlbertaEraId: 'horseshoe_canyon',
    albertaBearingHint: null,
    currentIceAgeZoneId: undefined,
    iceAgeBearingHint: null,
    thermalStatus: undefined,
    activeTool: 'rock_hammer',
    timberCount: 6,
    stoneCount: 4,
    stickCount: 4,
    buildHud: undefined,
    actionToast: null,
    tranqAdsActive: false,
  });

  type HudStateType = typeof hudData;
  const lastHudCommitAtRef = useRef<number>(0);
  const pendingHudTimerRef = useRef<number | null>(null);
  const pendingHudActionRef = useRef<React.SetStateAction<HudStateType> | null>(null);

  const handleUpdateHud = React.useCallback((action: React.SetStateAction<HudStateType>) => {
    const now = performance.now();
    if (now - lastHudCommitAtRef.current >= 85) {
      lastHudCommitAtRef.current = now;
      pendingHudActionRef.current = null;
      if (pendingHudTimerRef.current !== null) {
        window.clearTimeout(pendingHudTimerRef.current);
        pendingHudTimerRef.current = null;
      }
      setHudData(action);
      return;
    }

    const prevPending = pendingHudActionRef.current;
    if (typeof action === 'function') {
      if (prevPending === null) {
        pendingHudActionRef.current = action;
      } else if (typeof prevPending === 'function') {
        pendingHudActionRef.current = (prev) => action(prevPending(prev));
      } else {
        pendingHudActionRef.current = () => action(prevPending);
      }
    } else {
      pendingHudActionRef.current = action;
    }

    if (pendingHudTimerRef.current === null) {
      const delay = Math.max(0, 85 - (now - lastHudCommitAtRef.current));
      pendingHudTimerRef.current = window.setTimeout(() => {
        pendingHudTimerRef.current = null;
        lastHudCommitAtRef.current = performance.now();
        const nextAction = pendingHudActionRef.current;
        pendingHudActionRef.current = null;
        if (nextAction !== null) {
          setHudData(nextAction);
        }
      }, delay);
    }
  }, []);

  React.useEffect(() => {
    return () => {
      if (pendingHudTimerRef.current !== null) {
        window.clearTimeout(pendingHudTimerRef.current);
        pendingHudTimerRef.current = null;
      }
    };
  }, []);

  const hasActiveVehicle = Boolean(hudData.activeVehicle);

  const closeAllModals = React.useCallback(() => {
    setIsMapOpen(false);
    setIsCraftingOpen(false);
    setIsGuideOpen(false);
    setIsSettingsOpen(false);
    setIsRestOpen(false);
    setIsWeaponCraftOpen(false);
    setIsGateOpen(false);
    setIsQuestLogOpen(false);
    setIsPaleoGlobeOpen(false);
    setContainerModalMode(null);
    setFieldStoragePieceId(null);
    setIsCampfireOpen(false);
    setTrophyPedestalModal(null);
    setIsPauseMenuOpen(false);
    setIsMultiplayerOpen(false);
  }, []);

  const hasOpenModalOrKnockout =
    isMapOpen ||
    isCraftingOpen ||
    isGuideOpen ||
    isSettingsOpen ||
    isRestOpen ||
    isWeaponCraftOpen ||
    isGateOpen ||
    isQuestLogOpen ||
    isPaleoGlobeOpen ||
    containerModalMode !== null ||
    fieldStoragePieceId !== null ||
    isCampfireOpen ||
    trophyPedestalModal !== null ||
    isPauseMenuOpen ||
    isMultiplayerOpen ||
    Boolean(knockedOutInfo);

  const hasBlockingOverlay = hasOpenModalOrKnockout || Boolean(flightCharterInfo);

  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;
  const hasOpenModalOrKnockoutRef = useRef(hasOpenModalOrKnockout);
  hasOpenModalOrKnockoutRef.current = hasOpenModalOrKnockout;

  const transitionTimersRef = useRef<Set<number>>(new Set());
  const clearTransitionTimers = React.useCallback(() => {
    transitionTimersRef.current.forEach((id) => window.clearTimeout(id));
    transitionTimersRef.current.clear();
  }, []);
  const scheduleTransitionTimer = React.useCallback((fn: () => void, delayMs: number) => {
    const id = window.setTimeout(() => {
      transitionTimersRef.current.delete(id);
      fn();
    }, delayMs);
    transitionTimersRef.current.add(id);
    return id;
  }, []);
  React.useEffect(() => {
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    let idleId: number | undefined;
    let timerId: number | undefined;
    if (typeof win.requestIdleCallback === 'function') {
      idleId = win.requestIdleCallback(() => {
        void preloadGameCanvas();
      }, { timeout: 1200 });
    } else {
      timerId = window.setTimeout(() => {
        void preloadGameCanvas();
      }, 150);
    }
    return () => {
      if (idleId !== undefined && typeof win.cancelIdleCallback === 'function') {
        win.cancelIdleCallback(idleId);
      }
      if (timerId !== undefined) {
        window.clearTimeout(timerId);
      }
      clearTransitionTimers();
    };
  }, [clearTransitionTimers]);

  const craftingSystemRef = useRef<CraftingSystem | null>(null);
  const smartSpawnerRef = useRef<SmartSpawner | null>(null);
  const buildControlRef = useRef<BuildControlHandle | null>(null);
  const playerPoseRef = useRef<{ position: THREE.Vector3; heading: number }>({
    position: new THREE.Vector3(-4.5, 0, 6.5),
    heading: 0,
  });
  const isPlayerSwimmingRef = useRef<boolean>(false);
  const rescueFnRef = useRef<((targetX?: number, targetZ?: number) => void) | null>(null);
  const restHealFnRef = useRef<(() => void) | null>(null);

  const handleCampRest = (days: number, skipToDawnClearStorm = false) => {
    let nextDate: CalendarDateInfo;
    if (skipToDawnClearStorm) {
      const curHour = WorldCalendar.getTimeOfDayHours();
      const hoursToDawn = curHour < 7.5 ? 8.0 - curHour : 24.0 - curHour + 8.0;
      nextDate = WorldCalendar.advanceHours(hoursToDawn);
      // Clear active storm/blizzard phase so waking at dawn starts fair!
      for (let i = 0; i < 4; i++) {
        const w = PaleoWeatherDirector.currentWeather;
        if (!w.isStormy && !w.isSnowing && !w.isRaining) break;
        PaleoWeatherDirector.advanceWeatherPhase();
      }
    } else {
      nextDate = WorldCalendar.advanceDays(days);
    }
    restHealFnRef.current?.();
    setHudData(prev => ({
      ...prev,
      calendar: nextDate,
      weather: PaleoWeatherDirector.currentWeather,
      health: prev.maxHealth,
      stamina: prev.maxStamina,
    }));
    setIsRestOpen(false);
  };

  // Global Keyboard Shortcuts
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Do not trigger if typing in an input
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (!isPlaying) {
        if (e.code === 'Escape') {
          if (isMultiplayerOpen) {
            setIsMultiplayerOpen(false);
            return;
          }
          if (isSettingsOpen) {
            setIsSettingsOpen(false);
            return;
          }
        }
        return;
      }

      if (flightCharterInfo || knockedOutInfo) {
        return;
      }

      if (e.code === 'KeyM') {
        const next = !isMapOpen;
        closeAllModals();
        if (next) setIsMapOpen(true);
      } else if (e.code === 'KeyC') {
        const next = !isCraftingOpen;
        closeAllModals();
        if (next) setIsCraftingOpen(true);
      } else if (e.code === 'KeyK') {
        const next = !isWeaponCraftOpen;
        closeAllModals();
        if (next) setIsWeaponCraftOpen(true);
      } else if (e.code === 'KeyG') {
        const next = !isGuideOpen;
        closeAllModals();
        if (next) setIsGuideOpen(true);
      } else if (e.code === 'KeyQ' && !hasActiveVehicle) {
        const next = !isQuestLogOpen;
        closeAllModals();
        if (next) setIsQuestLogOpen(true);
      } else if (e.code === 'F1' || (e.code === 'KeyH' && !e.ctrlKey && !e.metaKey && !e.altKey)) {
        e.preventDefault();
        handleToggleMinimalHud();
      } else if (e.code === 'F5') {
        e.preventDefault();
        performSaveRef.current('slot_1', false);
      } else if (e.code === 'Escape') {
        if (isPhotoMode) {
          buildControlRef.current?.exitPhotoMode();
          return;
        }
        if (isMultiplayerOpen) {
          setIsMultiplayerOpen(false);
          return;
        }
        if (isSettingsOpen) {
          setIsSettingsOpen(false);
          return;
        }
        if (
          isMapOpen ||
          isCraftingOpen ||
          isGuideOpen ||
          isRestOpen ||
          isWeaponCraftOpen ||
          isGateOpen ||
          isQuestLogOpen ||
          isPaleoGlobeOpen ||
          containerModalMode !== null ||
          fieldStoragePieceId !== null ||
          isCampfireOpen ||
          trophyPedestalModal !== null
        ) {
          closeAllModals();
        } else if (hudData.buildHud?.isBuildMode) {
          buildControlRef.current?.toggleBuildMode(false);
        } else {
          setIsPauseMenuOpen((prev) => {
            const next = !prev;
            if (next && document.pointerLockElement) {
              document.exitPointerLock?.();
            }
            if (!next) {
              buildControlRef.current?.focusCanvasAndLock();
            }
            return next;
          });
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    isPlaying,
    isPhotoMode,
    isMultiplayerOpen,
    isMapOpen,
    isCraftingOpen,
    isGuideOpen,
    isSettingsOpen,
    isPauseMenuOpen,
    isRestOpen,
    isWeaponCraftOpen,
    isGateOpen,
    isQuestLogOpen,
    isPaleoGlobeOpen,
    containerModalMode,
    fieldStoragePieceId,
    isCampfireOpen,
    trophyPedestalModal,
    knockedOutInfo,
    flightCharterInfo,
    closeAllModals,
    handleToggleMinimalHud,
    hasActiveVehicle,
    hudData.buildHud?.isBuildMode,
  ]);

  // Strict permanent viewport lock guard: prevent any accidental browser scroll offset on resize
  React.useEffect(() => {
    const keepViewportLocked = () => window.scrollTo(0, 0);
    window.addEventListener('resize', keepViewportLocked);
    return () => window.removeEventListener('resize', keepViewportLocked);
  }, []);

  // Subscribe to BetaFeatureManager & Alberta horizon changes
  React.useEffect(() => {
    const unsubBeta = BetaFeatureManager.subscribe((cfg) => setBetaConfig(cfg));
    const unsubAlberta = subscribeAlbertaHorizon(() => {
      setActiveAlbertaHorizonState(getActiveAlbertaHorizon());
      setKpgAshCoalEnabledState(getKpgAshCoalEnabled());
    });
    return () => {
      unsubBeta();
      unsubAlberta();
    };
  }, []);

  const performSaveToSlot = (slotId: SaveSlotId, silent = false) => {
    const snap = buildControlRef.current?.captureSaveSnapshot();
    const pos = snap?.playerPos ?? {
      x: playerPoseRef.current.position.x,
      y: playerPoseRef.current.position.y,
      z: playerPoseRef.current.position.z,
    };
    const heading = snap?.playerHeading ?? playerPoseRef.current.heading;
    const inv = snap?.craftingInventory ?? {
      timber: craftingSystemRef.current?.inventory.timber ?? 0,
      stick: craftingSystemRef.current?.inventory.stick ?? 0,
      flint_stone: craftingSystemRef.current?.inventory.flint_stone ?? 0,
      scrap_metal: craftingSystemRef.current?.inventory.scrap_metal ?? 0,
      plant_fiber: craftingSystemRef.current?.inventory.plant_fiber ?? 0,
      amber_resin: craftingSystemRef.current?.inventory.amber_resin ?? 0,
      fossil_bone: craftingSystemRef.current?.inventory.fossil_bone ?? 0,
      hide: craftingSystemRef.current?.inventory.hide ?? 0,
      lovellea_seeds: craftingSystemRef.current?.inventory.lovellea_seeds ?? 0,
      fern_spores: craftingSystemRef.current?.inventory.fern_spores ?? 0,
      horsetail_shoots: craftingSystemRef.current?.inventory.horsetail_shoots ?? 0,
      ginkgo_seeds: craftingSystemRef.current?.inventory.ginkgo_seeds ?? 0,
      cycad_bulb: craftingSystemRef.current?.inventory.cycad_bulb ?? 0,
      lotus_tuber: craftingSystemRef.current?.inventory.lotus_tuber ?? 0,
      podocarp_cutting: craftingSystemRef.current?.inventory.podocarp_cutting ?? 0,
      paleo_fertilizer: craftingSystemRef.current?.inventory.paleo_fertilizer ?? 0,
      cut_stone_bricks: craftingSystemRef.current?.inventory.cut_stone_bricks ?? 0,
      iron_braced_timber: craftingSystemRef.current?.inventory.iron_braced_timber ?? 0,
      sandstone_slate: craftingSystemRef.current?.inventory.sandstone_slate ?? 0,
      titanium_bauxite_ore: craftingSystemRef.current?.inventory.titanium_bauxite_ore ?? 0,
      amber_quartz_crystal: craftingSystemRef.current?.inventory.amber_quartz_crystal ?? 0,
      magma_sun_crystal: craftingSystemRef.current?.inventory.magma_sun_crystal ?? 0,
      deep_tunnel_prism: craftingSystemRef.current?.inventory.deep_tunnel_prism ?? 0,
      coal_ore: craftingSystemRef.current?.inventory.coal_ore ?? 0,
      metal_rebar_frame: craftingSystemRef.current?.inventory.metal_rebar_frame ?? 0,
      sulfur_ore: craftingSystemRef.current?.inventory.sulfur_ore ?? 0,
      obsidian_shard: craftingSystemRef.current?.inventory.obsidian_shard ?? 0,
      saltpeter_ore: craftingSystemRef.current?.inventory.saltpeter_ore ?? 0,
      sharp_claws_fangs: craftingSystemRef.current?.inventory.sharp_claws_fangs ?? 0,
      armor_plate_shards: craftingSystemRef.current?.inventory.armor_plate_shards ?? 0,
      blubber_oil: craftingSystemRef.current?.inventory.blubber_oil ?? 0,
      thick_fur_pelt: craftingSystemRef.current?.inventory.thick_fur_pelt ?? 0,
      ivory_tusk_shards: craftingSystemRef.current?.inventory.ivory_tusk_shards ?? 0,
      chitin_shell: craftingSystemRef.current?.inventory.chitin_shell ?? 0,
      venom_gland: craftingSystemRef.current?.inventory.venom_gland ?? 0,
      redwood_heartwood: craftingSystemRef.current?.inventory.redwood_heartwood ?? 0,
      larch_polar_timber: craftingSystemRef.current?.inventory.larch_polar_timber ?? 0,
      cedar_shingle_bark: craftingSystemRef.current?.inventory.cedar_shingle_bark ?? 0,
      ginkgo_nut_oil: craftingSystemRef.current?.inventory.ginkgo_nut_oil ?? 0,
      czekanowskia_thatch: craftingSystemRef.current?.inventory.czekanowskia_thatch ?? 0,
    };
    const wInv: WeaponInventoryState = snap?.weaponInventory ?? hudData.weaponInventory ?? {
      woodSpears: 1,
      stoneSpears: 0,
      hasOrePike: false,
      hasCrystalHalberd: false,
      hasWoodBow: false,
      woodArrows: 0,
      stoneArrows: 0,
      oreArrows: 0,
      fletchedStoneArrows: 0,
      feathers: 0,
      activeArrowTier: 'wood',
      tranqDarts: 12,
      heavyTranqDarts: 4,
      activeTranqTier: 'standard',
      pickaxeTier: 1,
      hasObsidianPickaxe: false,
      hasTitaniumCorePickaxe: false,
      hasCrystalMagnum: false,
      magnumAmmo: 0,
    };
    const res = SaveManager.saveToSlot(slotId, {
      activeRegion,
      playerPos: { x: pos.x, y: pos.y, z: pos.z, heading },
      health: snap?.health ?? hudData.health,
      maxHealth: snap?.maxHealth ?? hudData.maxHealth,
      stamina: snap?.stamina ?? hudData.stamina,
      maxStamina: snap?.maxStamina ?? hudData.maxStamina,
      xp: snap?.xp ?? hudData.xp,
      activeTool: snap?.activeTool ?? (hudData.activeTool ?? 'rock_hammer'),
      craftingResources: inv,
      craftedKits: craftingSystemRef.current ? { ...craftingSystemRef.current.craftedKits } : hudData.craftedKits,
      weaponInventory: wInv,
      activeRegionVehicles: snap?.vehicles ?? [],
      scannedSpeciesIds: Array.from(scannedSpeciesIds),
      discoveredPermianEras: Array.from(discoveredPermianEras),
      collectedPermianSpecimens: Array.from(collectedPermianSpecimens),
      discoveredAlbertaEras: Array.from(discoveredAlbertaEras),
      collectedAlbertaSpecimens: Array.from(collectedAlbertaSpecimens),
      discoveredIceAgeZones: Array.from(discoveredIceAgeZones),
      collectedIceAgeSpecimens: Array.from(collectedIceAgeSpecimens),
      discoveredKemKemZones: Array.from(discoveredKemKemZones),
      collectedKemKemSpecimens: Array.from(collectedKemKemSpecimens),
      survivalSystem,
    });
    setSaveSummaries(SaveManager.getAllSlotSummaries());
    if (!silent) {
      const label =
        slotId === 'autosave'
          ? 'Auto-Save'
          : slotId === 'slot_1'
            ? 'Slot 1'
            : slotId === 'slot_2'
              ? 'Slot 2'
              : 'Slot 3';
      const worldSpec = getEraWorldSpec(res.payload?.world.activeRegion ?? activeRegion);
      buildControlRef.current?.showToast(
        res.ok
          ? `Saved to ${label} (${worldSpec.shortName} · ${res.payload?.world.formattedClock ?? ''})`
          : `Save failed: ${res.error ?? 'Storage full'}`,
        res.ok ? 'build' : 'warn'
      );
    }

    // Background Cloud Sync when signed in (immediate on manual save, 3-minute throttle on rolling autosave)
    if (res.ok && res.payload && cloudUser) {
      const nowMs = Date.now();
      const shouldSyncCloud =
        !silent ||
        (slotId === 'autosave' && nowMs - lastCloudAutoSyncAtRef.current >= 180_000);
      if (shouldSyncCloud) {
        if (slotId === 'autosave') {
          lastCloudAutoSyncAtRef.current = nowMs;
        }
        const activeUser = cloudUser;
        const payloadCopy = res.payload;
        void CloudSaveService.saveSlotToCloud(activeUser, slotId, payloadCopy)
          .then((record) => {
            if (record.synced !== false) {
              setCloudSlots((prev) => ({ ...prev, [slotId]: record }));
            }
          })
          .catch((err) => {
            console.warn('Background cloud auto-sync warning:', err);
          });
      }
    }

    return res.payload ?? null;
  };

  const applyUnifiedSavePayload = (payload: UnifiedSavePayload, launchImmediately = true) => {
    SaveManager.applyPayloadToSubsystems(payload, survivalSystem);
    setBetaConfig(BetaFeatureManager.getConfig());
    setScannedSpeciesIds(new Set(payload.fieldGuide.scannedSpeciesIds));
    setUnlockedMuseumSpecimens(payload.fieldGuide.museumSpecimens ?? loadUnlockedMuseumSpecimens());
    const permDisc = new Set(payload.fieldGuide.discoveredPermianEras as PermianStrataEraId[]);
    const permColl = new Set(payload.fieldGuide.collectedPermianSpecimens as PermianStrataEraId[]);
    const albDisc = new Set(payload.fieldGuide.discoveredAlbertaEras as AlbertaStrataEraId[]);
    const albColl = new Set(payload.fieldGuide.collectedAlbertaSpecimens as AlbertaStrataEraId[]);
    const iceDisc = new Set(payload.fieldGuide.discoveredIceAgeZones as IceAgeZoneId[]);
    const iceColl = new Set(payload.fieldGuide.collectedIceAgeSpecimens as IceAgeZoneId[]);
    const kkDisc = new Set(payload.fieldGuide.discoveredKemKemZones as KemKemZoneId[]);
    const kkColl = new Set(payload.fieldGuide.collectedKemKemSpecimens as KemKemZoneId[]);

    setDiscoveredPermianEras(permDisc);
    discoveredErasRef.current = permDisc;
    setCollectedPermianSpecimens(permColl);
    collectedSpecimensRef.current = permColl;
    setDiscoveredAlbertaEras(albDisc);
    discoveredAlbertaRef.current = albDisc;
    setCollectedAlbertaSpecimens(albColl);
    collectedAlbertaRef.current = albColl;
    setDiscoveredIceAgeZones(iceDisc);
    discoveredIceAgeRef.current = iceDisc;
    setCollectedIceAgeSpecimens(iceColl);
    collectedIceAgeRef.current = iceColl;
    setDiscoveredKemKemZones(kkDisc);
    discoveredKemKemRef.current = kkDisc;
    setCollectedKemKemSpecimens(kkColl);
    collectedKemKemRef.current = kkColl;
    collectedPaleoOutcropsRef.current.clear();
    setCapturedCount(PrehistoricGateSystem.getCapturedSpecimens().length);

    const destRegion = normalizeExpeditionRegionId(payload.world.activeRegion);
    const destSpec = getEraWorldSpec(destRegion);
    setEromangaSliceState(payload.world.eromangaSlice);
    setZealandiaSliceState(payload.world.zealandiaSlice);
    setLaramidiaSliceState(payload.world.laramidiaSlice ?? getLaramidiaSlice());
    setActiveRegion(destRegion);
    smartSpawnerRef.current?.clearAll();
    RealTerrainDEM.flushRegionCache();
    AssetCache.regionIdUniform.value =
      destSpec.terrainMode === 'legacy_ice_age'
        ? 2.0
        : destSpec.terrainMode === 'legacy_cutler'
          ? 1.0
          : 0.0;
    if (destSpec.terrainMode === 'legacy_kem_kem' || destSpec.terrainMode === 'paleo_dem') {
      AssetCache.customSkyWeightUniform.value = 1.0;
      AssetCache.customSkyZenithUniform.value.setHex(destSpec.climate.skyZenithHex);
      AssetCache.customSkyHorizonUniform.value.setHex(destSpec.climate.skyHorizonHex);
      AssetCache.customSkyEarthUniform.value.set(destSpec.shader.groundFlatA);
    } else {
      AssetCache.customSkyWeightUniform.value = 0.0;
    }
    RealTerrainDEM.prefetchAroundWorld(payload.player.x, payload.player.z, 600);
    PaleoWeatherDirector.syncForRegionChange(payload.player.x, payload.player.z);

    const cRes = payload.craftingResources ?? {};
    const restoreSnap: SaveRestoreSnapshot = {
      x: payload.player.x,
      y: payload.player.y,
      z: payload.player.z,
      heading: payload.player.heading,
      health: payload.player.health,
      stamina: payload.player.stamina,
      xp: payload.player.xp,
      activeTool: payload.player.activeTool,
      craftingInventory: {
        timber: cRes.timber ?? 0,
        stick: cRes.stick ?? 0,
        flint_stone: cRes.flint_stone ?? 0,
        scrap_metal: cRes.scrap_metal ?? 0,
        plant_fiber: cRes.plant_fiber ?? 0,
        amber_resin: cRes.amber_resin ?? 0,
        fossil_bone: cRes.fossil_bone ?? 0,
        hide: cRes.hide ?? 0,
        lovellea_seeds: cRes.lovellea_seeds ?? 0,
        fern_spores: cRes.fern_spores ?? 0,
        horsetail_shoots: cRes.horsetail_shoots ?? 0,
        ginkgo_seeds: cRes.ginkgo_seeds ?? 0,
        cycad_bulb: cRes.cycad_bulb ?? 0,
        lotus_tuber: cRes.lotus_tuber ?? 0,
        podocarp_cutting: cRes.podocarp_cutting ?? 0,
        paleo_fertilizer: cRes.paleo_fertilizer ?? 0,
        cut_stone_bricks: cRes.cut_stone_bricks ?? 0,
        iron_braced_timber: cRes.iron_braced_timber ?? 0,
        sandstone_slate: cRes.sandstone_slate ?? 0,
        titanium_bauxite_ore: cRes.titanium_bauxite_ore ?? 0,
        amber_quartz_crystal: cRes.amber_quartz_crystal ?? 0,
        magma_sun_crystal: cRes.magma_sun_crystal ?? 0,
        deep_tunnel_prism: cRes.deep_tunnel_prism ?? 0,
        coal_ore: cRes.coal_ore ?? 0,
        metal_rebar_frame: cRes.metal_rebar_frame ?? 0,
        sulfur_ore: cRes.sulfur_ore ?? 0,
        obsidian_shard: cRes.obsidian_shard ?? 0,
        saltpeter_ore: cRes.saltpeter_ore ?? 0,
        sharp_claws_fangs: cRes.sharp_claws_fangs ?? 0,
        armor_plate_shards: cRes.armor_plate_shards ?? 0,
        blubber_oil: cRes.blubber_oil ?? 0,
        thick_fur_pelt: cRes.thick_fur_pelt ?? 0,
        ivory_tusk_shards: cRes.ivory_tusk_shards ?? 0,
        chitin_shell: cRes.chitin_shell ?? 0,
        venom_gland: cRes.venom_gland ?? 0,
        redwood_heartwood: cRes.redwood_heartwood ?? 0,
        larch_polar_timber: cRes.larch_polar_timber ?? 0,
        cedar_shingle_bark: cRes.cedar_shingle_bark ?? 0,
        ginkgo_nut_oil: cRes.ginkgo_nut_oil ?? 0,
        czekanowskia_thatch: cRes.czekanowskia_thatch ?? 0,
      },
      weaponInventory: payload.weapons,
      vehicles: payload.vehiclesByRegion[destRegion],
    };
    clearTransitionTimers();
    closeAllModals();
    setKnockedOutInfo(null);
    setFlightCharterInfo(null);
    setInitialSpawnTarget(null);
    setPendingRestore(restoreSnap);
    playerPoseRef.current.position.set(payload.player.x, payload.player.y, payload.player.z);
    playerPoseRef.current.heading = payload.player.heading;
    setActiveRegionState(destRegion);
    setSaveLoadVersion(v => v + 1);
    if (launchImmediately) {
      setIsPlaying(true);
    }
    setIsPhotoMode(false);
    setSaveSummaries(SaveManager.getAllSlotSummaries());
  };

  // Smoothly animate Field Storage container lids shut whenever the modal closes or switches containers
  const prevFieldStorageIdRef = useRef<string | null>(null);
  React.useEffect(() => {
    const prevId = prevFieldStorageIdRef.current;
    if (prevId && prevId !== fieldStoragePieceId) {
      buildControlRef.current?.setStorageContainerOpen(prevId, false);
    }
    prevFieldStorageIdRef.current = fieldStoragePieceId;
  }, [fieldStoragePieceId]);

  // Debounced autosave whenever placed buildings, farm plots, traps, or storage inventories change
  const buildAutosaveTimerRef = useRef<number | null>(null);
  const performSaveRef = useRef(performSaveToSlot);
  performSaveRef.current = performSaveToSlot;
  const scheduleBuildAutosave = React.useCallback(() => {
    if (buildAutosaveTimerRef.current !== null) {
      window.clearTimeout(buildAutosaveTimerRef.current);
    }
    buildAutosaveTimerRef.current = window.setTimeout(() => {
      buildAutosaveTimerRef.current = null;
      performSaveRef.current('autosave', true);
    }, 450);
  }, []);
  React.useEffect(() => {
    return () => {
      if (buildAutosaveTimerRef.current !== null) {
        window.clearTimeout(buildAutosaveTimerRef.current);
        buildAutosaveTimerRef.current = null;
      }
    };
  }, []);

  // Auto-restore rolling autosave on initial boot so returning explorers resume seamlessly
  const didAutoRestoreRef = useRef(false);
  React.useEffect(() => {
    if (didAutoRestoreRef.current) return;
    didAutoRestoreRef.current = true;
    const autoPayload = SaveManager.readSlot('autosave');
    if (autoPayload) {
      applyUnifiedSavePayload(autoPayload, false);
    }
  }, []);

  const handleSetTouchControlsMode = (mode: 'auto' | 'on' | 'off') => {
    setTouchControlsMode(mode);
    try {
      window.localStorage.setItem('strata_touch_mode_v1', mode);
    } catch {
      // ignore
    }
  };

  const handleResetSave = () => {
    clearTransitionTimers();
    SaveManager.resetAllProgress(survivalSystem);
    try {
      const resetKeys = [
        'strata_permian_discovered_eras_v1',
        'strata_permian_specimens_v1',
        'strata_alberta_discovered_eras_v1',
        'strata_alberta_specimens_v1',
        'strata_ice_age_discovered_zones_v1',
        'strata_ice_age_specimens_v1',
        'strata_kem_kem_discovered_zones_v1',
        'strata_kem_kem_specimens_v1',
        'strata_behavior_notes_v1',
      ];
      for (const key of resetKeys) {
        window.localStorage.removeItem(key);
      }
    } catch {
      // Ignore storage errors
    }
    saveUnlockedMuseumSpecimens({});

    const nextPermDisc = new Set<PermianStrataEraId>(['cedar_mesa']);
    const nextPermColl = new Set<PermianStrataEraId>();
    const nextAlbDisc = new Set<AlbertaStrataEraId>(['horseshoe_canyon']);
    const nextAlbColl = new Set<AlbertaStrataEraId>();
    const nextIceDisc = new Set<IceAgeZoneId>(['mammoth_steppe']);
    const nextIceColl = new Set<IceAgeZoneId>();
    const nextKkDisc = new Set<KemKemZoneId>(['taouz_oasis_flats']);
    const nextKkColl = new Set<KemKemZoneId>();

    setScannedSpeciesIds(new Set(['chasmosaurus', 'gorgosaurus']));
    setBurrowEcologyLogged(false);
    setObservedBehaviorNotes({});
    setUnlockedMuseumSpecimens({});
    setDiscoveredPermianEras(nextPermDisc);
    discoveredErasRef.current = nextPermDisc;
    setCollectedPermianSpecimens(nextPermColl);
    collectedSpecimensRef.current = nextPermColl;
    setDiscoveredAlbertaEras(nextAlbDisc);
    discoveredAlbertaRef.current = nextAlbDisc;
    setCollectedAlbertaSpecimens(nextAlbColl);
    collectedAlbertaRef.current = nextAlbColl;
    setDiscoveredIceAgeZones(nextIceDisc);
    discoveredIceAgeRef.current = nextIceDisc;
    setCollectedIceAgeSpecimens(nextIceColl);
    collectedIceAgeRef.current = nextIceColl;
    setDiscoveredKemKemZones(nextKkDisc);
    discoveredKemKemRef.current = nextKkDisc;
    setCollectedKemKemSpecimens(nextKkColl);
    collectedKemKemRef.current = nextKkColl;
    collectedPaleoOutcropsRef.current.clear();

    setCapturedCount(0);
    setActiveBeacon(null);
    setInitialSpawnTarget(null);
    setPlayerOutposts([]);
    setBannerEra(null);
    setHammerToast(null);
    setQuestToast(null);
    setKnockedOutInfo(null);
    setFlightCharterInfo(null);
    setIsPhotoMode(false);
    closeAllModals();
    setPendingRestore(null);
    setSaveSummaries(SaveManager.getAllSlotSummaries());
    setSaveLoadVersion(v => v + 1);
  };

  const handleLoadSlot = (slotId: SaveSlotId) => {
    const payload = SaveManager.readSlot(slotId);
    if (!payload) return;
    applyUnifiedSavePayload(payload, true);
  };

  const handleDeleteSlot = (slotId: SaveSlotId) => {
    SaveManager.deleteSlot(slotId);
    setSaveSummaries(SaveManager.getAllSlotSummaries());
  };

  const handleExportSaveJson = (slotId: SaveSlotId = 'slot_1') => {
    const existing = SaveManager.readSlot(slotId);
    const payload = existing ?? performSaveToSlot(slotId, true);
    if (!payload) return;
    SaveManager.exportPayloadToJsonFile(payload);
    buildControlRef.current?.showToast('Exported .json Save Backup to Downloads!', 'build');
  };

  const handleBuildDriveBackupJson = (): { fileName: string; json: string } | null => {
    const payload =
      performSaveToSlot('autosave', true) ??
      SaveManager.readSlot('autosave') ??
      SaveManager.readSlot('slot_1');
    if (!payload) return null;
    const spec = getEraWorldSpec(payload.world.activeRegion);
    const slug = spec.id.replace(/[^a-z0-9_]+/gi, '_').toLowerCase();
    return {
      fileName: `strata_save_${slug}.json`,
      json: JSON.stringify(payload, null, 2),
    };
  };

  const handleBuildExpeditionSheetData = (): ExpeditionSheetExportData | null => {
    const payload =
      performSaveToSlot('autosave', true) ??
      SaveManager.readSlot('autosave') ??
      SaveManager.readSlot('slot_1');

    const activeRegionId = payload?.world.activeRegion ?? getActiveRegion();
    const spec = getEraWorldSpec(activeRegionId);
    const timestamp = new Date().toISOString();
    const cal = WorldCalendar.getDate();
    const formattedDate = payload?.world.formattedDate ?? cal.formattedDate;
    const formattedClock = payload?.world.formattedClock ?? cal.formattedClock;
    const totalDays = payload?.world.totalDays ?? cal.totalDays;

    const scannedIds = payload?.fieldGuide.scannedSpeciesIds ?? Array.from(scannedSpeciesIds);
    const speciesLookup = new Map<string, Species>();
    for (const sp of SPECIES_CATALOG) {
      speciesLookup.set(sp.id, sp);
    }

    const totalBuildings = payload
      ? Object.values(payload.buildingsByRegion).reduce(
          (sum, list) => sum + (Array.isArray(list) ? list.length : 0),
          0
        )
      : 0;
    const sanctuaryCount = payload?.sanctuaryAnimals.length ?? 0;
    const gateCapturedCount = payload?.gateCaptured.length ?? 0;
    const museumCount = payload?.fieldGuide.museumSpecimens
      ? Object.keys(payload.fieldGuide.museumSpecimens).length
      : Object.keys(unlockedMuseumSpecimens).length;
    const xpVal = payload?.player.xp ?? 0;
    const healthStr = payload
      ? `${Math.round(payload.player.health)} / ${Math.round(payload.player.maxHealth)}`
      : '—';
    const staminaStr = payload
      ? `${Math.round(payload.player.stamina)} / ${Math.round(payload.player.maxStamina)}`
      : '—';

    const summaryRows: string[][] = [
      ['Metric', 'Value', 'Notes'],
      ['Exported At (UTC)', timestamp, 'Live STRATA Expedition Snapshot'],
      ['Active Expedition Site', spec.name, spec.shortName],
      ['Geological Era', spec.ageMaLabel, spec.eraCategory],
      ['Expedition Calendar', formattedDate, `Day ${totalDays} · ${formattedClock}`],
      ['Explorer XP', String(xpVal), 'Cumulative field research XP'],
      ['Health / Stamina', healthStr, `Stamina: ${staminaStr}`],
      ['Scanned Species', String(scannedIds.length), `Out of ${SPECIES_CATALOG.length} cataloged`],
      ['Museum Specimens', String(museumCount), 'Unlocked fossil gallery pieces'],
      ['Placed Base Structures', String(totalBuildings), 'Across all expedition regions'],
      ['Gate Manifest Specimens', String(gateCapturedCount), 'Ready for Costa Rica transfer'],
      ['Costa Rica Sanctuary Animals', String(sanctuaryCount), 'Living sanctuary residents'],
    ];

    const speciesRows: string[][] = [
      ['Species Name', 'Scientific Name', 'Time Period', 'Clade', 'Diet', 'Length (m)', 'Formation'],
      ...scannedIds.map((id) => {
        const sp = speciesLookup.get(id);
        if (!sp) {
          return [id, '—', '—', '—', '—', '—', '—'];
        }
        return [
          sp.name,
          sp.scientificName,
          sp.timePeriod,
          sp.clade,
          sp.diet,
          String(sp.lengthMeters),
          sp.formation,
        ];
      }),
    ];

    const resourceEntries = Object.entries(
      payload?.craftingResources ?? {}
    ).filter(([, qty]) => typeof qty === 'number' && qty > 0);
    const kitEntries = Object.entries(payload?.craftedKits ?? {}).filter(
      ([, qty]) => typeof qty === 'number' && qty > 0
    );

    const inventoryRows: string[][] = [
      ['Category', 'Item ID', 'Quantity'],
      ...resourceEntries
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([itemId, qty]) => ['Resource', itemId, String(qty)]),
      ...kitEntries
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([kitId, qty]) => ['Crafted Kit', kitId, String(qty)]),
    ];

    const snapshotHeader: string[] = [
      'Timestamp (UTC)',
      'Expedition Site',
      'Era',
      'In-Game Date',
      'Clock',
      'XP',
      'Scanned Species',
      'Base Structures',
      'Sanctuary Animals',
    ];

    const snapshotRow: string[] = [
      timestamp,
      spec.name,
      spec.ageMaLabel,
      formattedDate,
      formattedClock,
      String(xpVal),
      String(scannedIds.length),
      String(totalBuildings),
      String(sanctuaryCount),
    ];

    return {
      spreadsheetTitle: `STRATA Expedition Logbook — ${spec.shortName}`,
      regionLabel: spec.name,
      eraLabel: spec.ageMaLabel,
      expeditionDate: `${formattedDate} (${formattedClock})`,
      summaryRows,
      speciesRows,
      inventoryRows,
      snapshotHeader,
      snapshotRow,
    };
  };

  const handleImportSaveJson = (rawText: string): { ok: boolean; message: string } => {
    const parsed = SaveManager.parseImportedJson(rawText);
    if (!parsed.ok || !parsed.payload) {
      return { ok: false, message: parsed.error ?? 'Invalid save file.' };
    }
    SaveManager.writeSlotPayload('slot_3', parsed.payload);
    applyUnifiedSavePayload(parsed.payload);
    const worldSpec = getEraWorldSpec(parsed.payload.world.activeRegion);
    return {
      ok: true,
      message: `Loaded ${worldSpec.shortName} (${parsed.payload.world.formattedDate})!`,
    };
  };

  const handleToggleBetaFeature = (key: BetaFeatureKey) => {
    const nextEnabled = !BetaFeatureManager.isEnabled(key);
    const next = BetaFeatureManager.setEnabled(key, nextEnabled);
    setBetaConfig(next);
    if (key === 'cinematicPhotoMode' && !nextEnabled && isPhotoMode) {
      buildControlRef.current?.exitPhotoMode();
    }
  };

  // Subscribe to Firebase Auth & hydrate cloud save summaries once on sign-in
  React.useEffect(() => {
    let active = true;
    const unsub = CloudSaveService.subscribeAuth((user) => {
      if (!active) return;
      setCloudUser(user);
      setCloudAuthReady(true);
      if (!user) {
        setCloudSlots({});
        return;
      }
      setCloudBusy(true);
      void CloudSaveService.ensureExplorerProfile(user)
        .then(() => CloudSaveService.listCloudSaveSlots(user))
        .then((slots) => {
          if (active) setCloudSlots(slots);
        })
        .catch((err) => {
          console.warn('Cloud profile/slot hydration warning:', err);
        })
        .finally(() => {
          if (active) setCloudBusy(false);
        });
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  const handleCloudSignIn = async (): Promise<{ ok: boolean; message: string }> => {
    setCloudBusy(true);
    try {
      const user = await CloudSaveService.signInWithGoogle();
      const slots = await CloudSaveService.listCloudSaveSlots(user);
      setCloudSlots(slots);
      const count = Object.keys(slots).length;
      return {
        ok: true,
        message: `Signed in as ${user.displayName || user.email || 'Explorer'} (${count} cloud slot${count === 1 ? '' : 's'} found).`,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in could not complete.';
      if (msg.includes('popup-closed-by-user') || msg.includes('cancelled-popup-request')) {
        return { ok: false, message: 'Google sign-in popup was closed before completing.' };
      }
      return { ok: false, message: msg };
    } finally {
      setCloudBusy(false);
    }
  };

  const handleCloudSignOut = async (): Promise<void> => {
    setCloudBusy(true);
    try {
      await CloudSaveService.signOutExplorer();
      setCloudSlots({});
    } finally {
      setCloudBusy(false);
    }
  };

  const handleCloudRefresh = async (): Promise<{ ok: boolean; message: string }> => {
    if (!cloudUser) return { ok: false, message: 'Sign in first to refresh Cloud Saves.' };
    setCloudBusy(true);
    try {
      const slots = await CloudSaveService.listCloudSaveSlots(cloudUser);
      setCloudSlots(slots);
      const count = Object.keys(slots).length;
      return { ok: true, message: `Refreshed Cloud Saves (${count} slot${count === 1 ? '' : 's'} synced).` };
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : 'Cloud refresh failed.' };
    } finally {
      setCloudBusy(false);
    }
  };

  const handleUploadSlotToCloud = async (slotId: SaveSlotId): Promise<{ ok: boolean; message: string }> => {
    if (!cloudUser) return { ok: false, message: 'Sign in with Google first to upload saves.' };
    setCloudBusy(true);
    try {
      const payload = SaveManager.readSlot(slotId) ?? performSaveToSlot(slotId, true);
      if (!payload) {
        return { ok: false, message: 'No expedition state available to upload.' };
      }
      const record = await CloudSaveService.saveSlotToCloud(cloudUser, slotId, payload);
      if (record.synced === false) {
        return {
          ok: false,
          message: 'Cloud upload unavailable right now; progress remains safely saved locally.',
        };
      }
      setCloudSlots((prev) => ({ ...prev, [slotId]: record }));
      return {
        ok: true,
        message: `Uploaded ${slotId === 'autosave' ? 'Auto-Save' : slotId.replace('slot_', 'Slot ')} (${record.summary.regionName}) to Cloud!`,
      };
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : 'Cloud upload failed.' };
    } finally {
      setCloudBusy(false);
    }
  };

  const handleLoadSlotFromCloud = async (slotId: SaveSlotId): Promise<{ ok: boolean; message: string }> => {
    if (!cloudUser) return { ok: false, message: 'Sign in with Google first to restore Cloud Saves.' };
    setCloudBusy(true);
    try {
      const fresh = await CloudSaveService.loadCloudSaveSlot(cloudUser, slotId);
      const payload = fresh ?? cloudSlots[slotId]?.payload ?? null;
      if (!payload) {
        return { ok: false, message: 'Cloud slot is empty.' };
      }
      SaveManager.writeSlotPayload(slotId, payload);
      applyUnifiedSavePayload(payload, true);
      const spec = getEraWorldSpec(payload.world.activeRegion);
      return {
        ok: true,
        message: `Restored ${spec.shortName} (${payload.world.formattedDate}) from Cloud!`,
      };
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : 'Cloud restore failed.' };
    } finally {
      setCloudBusy(false);
    }
  };

  const handleDeleteCloudSlot = async (slotId: SaveSlotId): Promise<{ ok: boolean; message: string }> => {
    if (!cloudUser) return { ok: false, message: 'Sign in with Google first.' };
    setCloudBusy(true);
    try {
      const ok = await CloudSaveService.deleteCloudSaveSlot(cloudUser, slotId);
      if (!ok) {
        return { ok: false, message: 'Could not delete cloud slot right now.' };
      }
      setCloudSlots((prev) => {
        const next = { ...prev };
        delete next[slotId];
        return next;
      });
      return {
        ok: true,
        message: `Deleted cloud copy of ${slotId === 'autosave' ? 'Auto-Save' : slotId.replace('slot_', 'Slot ')}.`,
      };
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : 'Could not delete cloud slot.' };
    } finally {
      setCloudBusy(false);
    }
  };

  const handleSyncAllLocalToCloud = async (): Promise<{ ok: boolean; message: string }> => {
    if (!cloudUser) return { ok: false, message: 'Sign in with Google first.' };
    setCloudBusy(true);
    try {
      if (isPlaying) {
        performSaveToSlot('autosave', true);
      }
      let uploaded = 0;
      const nextMap: CloudSlotsMap = { ...cloudSlots };
      for (const id of SAVE_SLOT_IDS) {
        const localPayload = SaveManager.readSlot(id);
        if (!localPayload) continue;
        const record = await CloudSaveService.saveSlotToCloud(cloudUser, id, localPayload);
        if (record.synced !== false) {
          nextMap[id] = record;
          uploaded++;
        }
      }
      setCloudSlots(nextMap);
      return uploaded > 0
        ? { ok: true, message: `Synced ${uploaded} expedition slot${uploaded === 1 ? '' : 's'} to Cloud!` }
        : { ok: false, message: 'No local save slots synced yet. Local saves remain intact.' };
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : 'Cloud sync failed.' };
    } finally {
      setCloudBusy(false);
    }
  };

  // Rolling 60-second Auto-Save while actively exploring
  React.useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      performSaveRef.current('autosave', true);
    }, 60000);
    return () => window.clearInterval(timer);
  }, [isPlaying]);

  React.useEffect(() => {
    const unsub = PrehistoricGateSystem.subscribe(() => {
      setCapturedCount(PrehistoricGateSystem.getCapturedSpecimens().length);
    });
    return () => {
      unsub();
      if (bannerTimerRef.current !== null) window.clearTimeout(bannerTimerRef.current);
      if (hammerTimerRef.current !== null) window.clearTimeout(hammerTimerRef.current);
      if (questToastTimerRef.current !== null) window.clearTimeout(questToastTimerRef.current);
    };
  }, []);

  const handleSpeciesScanned = React.useCallback((species: Species) => {
    setScannedSpeciesIds(prev => {
      if (prev.has(species.id)) return prev;
      const next = new Set(prev);
      next.add(species.id);
      return next;
    });
    scheduleBuildAutosave();
  }, [scheduleBuildAutosave]);

  const handleFloraScanned = React.useCallback((floraId: string) => {
    setScannedSpeciesIds(prev => {
      if (prev.has(floraId)) return prev;
      const next = new Set(prev);
      next.add(floraId);
      return next;
    });
    scheduleBuildAutosave();
  }, [scheduleBuildAutosave]);

  const handleBehaviorNoteObserved = React.useCallback(
    (speciesId: string, behavior: DocumentaryBehaviorKind) => {
      setObservedBehaviorNotes((prev) => {
        const cur = prev[speciesId] ?? [];
        if (cur.includes(behavior)) return prev;
        const next = { ...prev, [speciesId]: [...cur, behavior] };
        try {
          localStorage.setItem('strata_behavior_notes_v1', JSON.stringify(next));
        } catch {
          // Ignore storage errors
        }
        return next;
      });
    },
    []
  );

  const handleMuseumSpecimenUnlocked = React.useCallback((specimen: MuseumSpecimenRecord) => {
    setUnlockedMuseumSpecimens(prev => {
      if (prev[specimen.id]) return prev;
      const next = { ...prev, [specimen.id]: Date.now() };
      saveUnlockedMuseumSpecimens(next);
      return next;
    });
    scheduleBuildAutosave();
  }, [scheduleBuildAutosave]);

  const handleDiscoverPermianEra = React.useCallback((eraId: PermianStrataEraId) => {
    if (discoveredErasRef.current.has(eraId)) return;
    const next = new Set(discoveredErasRef.current);
    next.add(eraId);
    discoveredErasRef.current = next;
    setDiscoveredPermianEras(next);
    try {
      localStorage.setItem('strata_permian_discovered_eras_v1', JSON.stringify(Array.from(next)));
    } catch {
      // Ignore storage errors
    }
    const spec = PERMIAN_STRATA_BY_ID[eraId];
    if (spec) {
      setBannerEra(spec);
      if (bannerTimerRef.current !== null) window.clearTimeout(bannerTimerRef.current);
      bannerTimerRef.current = window.setTimeout(() => setBannerEra(null), 5400);
    }
  }, []);

  const handleSamplePermianFossil = React.useCallback((node: FossilNode) => {
    const eraId =
      node.permianEraId ??
      classifyCutlerStrataEra(
        node.x,
        node.z,
        EXPEDITION_REGIONS.cutler_permian.originElevationASL + node.y
      );
    const spec = PERMIAN_STRATA_BY_ID[eraId];
    const alreadyCollected = collectedSpecimensRef.current.has(eraId);

    if (!alreadyCollected) {
      const next = new Set(collectedSpecimensRef.current);
      next.add(eraId);
      collectedSpecimensRef.current = next;
      setCollectedPermianSpecimens(next);
      try {
        localStorage.setItem('strata_permian_specimens_v1', JSON.stringify(Array.from(next)));
      } catch {
        // Ignore storage errors
      }
    }

    setHammerToast({
      specimenName: node.specimenName ?? spec.specimenName,
      eraName: spec.shortName,
      xp: node.rewardXP || spec.specimenXP,
      alreadyCollected,
    });
    if (hammerTimerRef.current !== null) window.clearTimeout(hammerTimerRef.current);
    hammerTimerRef.current = window.setTimeout(() => setHammerToast(null), 3800);
  }, []);

  const handleDiscoverAlbertaEra = React.useCallback((eraId: AlbertaStrataEraId) => {
    if (discoveredAlbertaRef.current.has(eraId)) return;
    const next = new Set(discoveredAlbertaRef.current);
    next.add(eraId);
    discoveredAlbertaRef.current = next;
    setDiscoveredAlbertaEras(next);
    try {
      localStorage.setItem('strata_alberta_discovered_eras_v1', JSON.stringify(Array.from(next)));
    } catch {
      // Ignore storage errors
    }
    const spec = ALBERTA_STRATA_BY_ID[eraId];
    if (spec) {
      setBannerEra(spec);
      if (bannerTimerRef.current !== null) window.clearTimeout(bannerTimerRef.current);
      bannerTimerRef.current = window.setTimeout(() => setBannerEra(null), 5400);
    }
  }, []);

  const handleSampleAlbertaFossil = React.useCallback((node: FossilNode) => {
    const eraId =
      node.albertaEraId ??
      classifyAlbertaStrataEra(
        node.x,
        node.z,
        EXPEDITION_REGIONS.lost_basin.originElevationASL + node.y
      );
    const spec = ALBERTA_STRATA_BY_ID[eraId];
    const alreadyCollected = collectedAlbertaRef.current.has(eraId);

    if (!alreadyCollected) {
      const next = new Set(collectedAlbertaRef.current);
      next.add(eraId);
      collectedAlbertaRef.current = next;
      setCollectedAlbertaSpecimens(next);
      try {
        localStorage.setItem('strata_alberta_specimens_v1', JSON.stringify(Array.from(next)));
      } catch {
        // Ignore storage errors
      }
    }

    setHammerToast({
      specimenName: node.specimenName ?? spec.specimenName,
      eraName: spec.shortName,
      xp: node.rewardXP || spec.specimenXP,
      alreadyCollected,
    });
    if (hammerTimerRef.current !== null) window.clearTimeout(hammerTimerRef.current);
    hammerTimerRef.current = window.setTimeout(() => setHammerToast(null), 3800);
  }, []);

  const handleDiscoverIceAgeZone = React.useCallback((zoneId: IceAgeZoneId) => {
    if (discoveredIceAgeRef.current.has(zoneId)) return;
    const next = new Set(discoveredIceAgeRef.current);
    next.add(zoneId);
    discoveredIceAgeRef.current = next;
    setDiscoveredIceAgeZones(next);
    try {
      localStorage.setItem('strata_ice_age_discovered_zones_v1', JSON.stringify(Array.from(next)));
    } catch {
      // Ignore storage errors
    }
    const spec = ICE_AGE_ZONE_BY_ID[zoneId];
    if (spec) {
      setBannerEra(spec);
      if (bannerTimerRef.current !== null) window.clearTimeout(bannerTimerRef.current);
      bannerTimerRef.current = window.setTimeout(() => setBannerEra(null), 5400);
    }
  }, []);

  const handleSampleIceAgeFossil = React.useCallback((node: FossilNode) => {
    const zoneId =
      node.iceAgeZoneId ??
      classifyIceAgeZone(
        node.x,
        node.z,
        EXPEDITION_REGIONS.pleistocene_ice_age.originElevationASL + node.y
      );
    const spec = ICE_AGE_ZONE_BY_ID[zoneId];
    const alreadyCollected = collectedIceAgeRef.current.has(zoneId);

    if (!alreadyCollected) {
      const next = new Set(collectedIceAgeRef.current);
      next.add(zoneId);
      collectedIceAgeRef.current = next;
      setCollectedIceAgeSpecimens(next);
      try {
        localStorage.setItem('strata_ice_age_specimens_v1', JSON.stringify(Array.from(next)));
      } catch {
        // Ignore storage errors
      }
    }

    setHammerToast({
      specimenName: node.specimenName ?? spec.specimenName,
      eraName: spec.shortName,
      xp: node.rewardXP || spec.specimenXP,
      alreadyCollected,
    });
    if (hammerTimerRef.current !== null) window.clearTimeout(hammerTimerRef.current);
    hammerTimerRef.current = window.setTimeout(() => setHammerToast(null), 3800);
  }, []);

  const handleSamplePaleoOutcrop = React.useCallback((node: FossilNode) => {
    const spec = getEraWorldSpec(getActiveRegion());
    const key = `${spec.id}::${node.specimenName ?? node.fossilName}`;
    const alreadyCollected = collectedPaleoOutcropsRef.current.has(key);
    if (!alreadyCollected) {
      collectedPaleoOutcropsRef.current.add(key);
    }
    setHammerToast({
      specimenName: node.specimenName ?? node.fossilName,
      eraName: `${spec.shortName} · ${spec.ageMaLabel}`,
      xp: node.rewardXP || 205,
      alreadyCollected,
    });
    if (hammerTimerRef.current !== null) window.clearTimeout(hammerTimerRef.current);
    hammerTimerRef.current = window.setTimeout(() => setHammerToast(null), 3800);
  }, []);

  const handleDiscoverKemKemZone = React.useCallback((zoneId: KemKemZoneId) => {
    if (discoveredKemKemRef.current.has(zoneId)) return;
    const next = new Set(discoveredKemKemRef.current);
    next.add(zoneId);
    discoveredKemKemRef.current = next;
    setDiscoveredKemKemZones(next);
    try {
      localStorage.setItem('strata_kem_kem_discovered_zones_v1', JSON.stringify(Array.from(next)));
    } catch {
      // Ignore storage errors
    }
    const spec = KEM_KEM_ZONE_BY_ID[zoneId];
    if (spec) {
      setBannerEra(spec);
      if (bannerTimerRef.current !== null) window.clearTimeout(bannerTimerRef.current);
      bannerTimerRef.current = window.setTimeout(() => setBannerEra(null), 5400);
    }
  }, []);

  const handleSampleKemKemFossil = React.useCallback((node: FossilNode) => {
    const zoneId =
      node.kemKemZoneId ??
      classifyKemKemZone(
        node.x,
        node.z,
        EXPEDITION_REGIONS.kem_kem.originElevationASL + node.y
      );
    const spec = KEM_KEM_ZONE_BY_ID[zoneId];
    const alreadyCollected = collectedKemKemRef.current.has(zoneId);
    if (!alreadyCollected) {
      const next = new Set(collectedKemKemRef.current);
      next.add(zoneId);
      collectedKemKemRef.current = next;
      setCollectedKemKemSpecimens(next);
      try {
        localStorage.setItem('strata_kem_kem_specimens_v1', JSON.stringify(Array.from(next)));
      } catch {
        // Ignore storage errors
      }
    }
    setHammerToast({
      specimenName: node.specimenName ?? spec.specimenName,
      eraName: spec.shortName,
      xp: node.rewardXP || spec.specimenXP,
      alreadyCollected,
    });
    if (hammerTimerRef.current !== null) window.clearTimeout(hammerTimerRef.current);
    hammerTimerRef.current = window.setTimeout(() => setHammerToast(null), 3800);
  }, []);

  const handleGenerateNewSector = React.useCallback((regionOverride?: ExpeditionRegionId) => {
    const targetRegion = normalizeExpeditionRegionId(regionOverride ?? getActiveRegion());
    if (!isRealDemRegion(targetRegion)) return;

    clearTransitionTimers();
    closeAllModals();
    setKnockedOutInfo(null);
    setInitialSpawnTarget(null);

    let sectorCode: string;
    let sectorTitle: string;
    if (targetRegion === 'kem_kem') {
      const nextKem = rollNextKemKemSector();
      setRealLocationSectorIndex('kem_kem', nextKem.index);
      sectorCode = nextKem.code;
      sectorTitle = nextKem.name;
    } else {
      const nextReal = rollNextRealLocationSector(targetRegion);
      sectorCode = nextReal.code;
      sectorTitle = nextReal.label;
    }

    setFlightCharterInfo({
      dest: targetRegion,
      subtitle: `Sector ${sectorCode} · ${sectorTitle} (Real DEM 4000m × 4000m · 1:1 Scale)`,
    });

    scheduleTransitionTimer(() => {
      const destSpec = getEraWorldSpec(targetRegion);
      setActiveRegion(targetRegion);
      smartSpawnerRef.current?.clearAll();
      RealTerrainDEM.flushRegionCache();
      AssetCache.regionIdUniform.value =
        destSpec.terrainMode === 'legacy_ice_age'
          ? 2.0
          : destSpec.terrainMode === 'legacy_cutler'
            ? 1.0
            : 0.0;
      if (destSpec.terrainMode === 'legacy_kem_kem' || destSpec.terrainMode === 'paleo_dem') {
        AssetCache.customSkyWeightUniform.value = 1.0;
        AssetCache.customSkyZenithUniform.value.setHex(destSpec.climate.skyZenithHex);
        AssetCache.customSkyHorizonUniform.value.setHex(destSpec.climate.skyHorizonHex);
        AssetCache.customSkyEarthUniform.value.set(destSpec.shader.groundFlatA);
      } else {
        AssetCache.customSkyWeightUniform.value = 0.0;
      }
      const origin = GeoProjection.getOriginForRegion(targetRegion);
      const startX =
        destSpec.terrainMode === 'paleo_dem' || targetRegion === 'kem_kem'
          ? destSpec.spawnCamps[0]?.worldX ?? 0
          : -4.5;
      const startZ =
        destSpec.terrainMode === 'paleo_dem' || targetRegion === 'kem_kem'
          ? destSpec.spawnCamps[0]?.worldZ ?? 0
          : 6.5;
      RealTerrainDEM.prefetchAroundWorld(startX, startZ, 600);
      PaleoWeatherDirector.syncForRegionChange(startX, startZ);
      if (PaleoWeatherDirector.getClimateSource() === 'live_modern') {
        RealWeatherService.updateWeatherForGPS(origin.lat, origin.lon);
      }
      setActiveBeacon(null);
      playerPoseRef.current.position.set(startX, 0, startZ);
      playerPoseRef.current.heading = -0.45 + Math.PI;
      setHudData(prev => ({
        ...prev,
        gps: { lat: origin.lat, lon: origin.lon },
        elevationASL: destSpec.originElevationASL,
        nearestLocality: `${destSpec.spawnCamps[0]?.name ?? destSpec.shortName} · ${sectorCode}`,
        beaconDistanceM: null,
        weather: PaleoWeatherDirector.currentWeather,
        health: prev.maxHealth,
        stamina: prev.maxStamina,
        scannedTargetSpecies: null,
        scannedTrackwayLabel: null,
        scannerLockInfo: null,
        activeVehicle: null,
        nearbyVehiclePrompt: null,
        nearbyInteractPrompt: null,
        currentPermianEraId: targetRegion === 'cutler_permian' ? 'cedar_mesa' : undefined,
        permianBearingHint: null,
        currentAlbertaEraId: targetRegion === 'lost_basin' ? getActiveAlbertaHorizon() : undefined,
        albertaBearingHint: null,
        currentIceAgeZoneId: targetRegion === 'pleistocene_ice_age' ? 'mammoth_steppe' : undefined,
        iceAgeBearingHint: null,
        currentKemKemZoneId: targetRegion === 'kem_kem' ? 'taouz_oasis_flats' : undefined,
        kemKemBearingHint: null,
        thermalStatus: undefined,
      }));
      setActiveRegionState(targetRegion);
      setRealSectorVersion(v => v + 1);

      scheduleTransitionTimer(() => {
        setFlightCharterInfo(null);
        if (isPlayingRef.current && !hasOpenModalOrKnockoutRef.current) {
          buildControlRef.current?.focusCanvasAndLock();
        }
      }, 650);
    }, 280);
  }, [clearTransitionTimers, closeAllModals, scheduleTransitionTimer]);

  const handleChangeEromangaSlice = React.useCallback((nextSlice: EromangaSliceId) => {
    const changed = setEromangaSlice(nextSlice);
    setEromangaSliceState(nextSlice);
    if (!changed && getActiveRegion() !== 'eromanga_winton') return;
    smartSpawnerRef.current?.clearAll();
    RealTerrainDEM.flushRegionCache();
    setRealSectorVersion((v) => v + 1);
  }, []);

  const handleChangeZealandiaSlice = React.useCallback((nextSlice: ZealandiaTimeSliceId) => {
    const changed = setZealandiaSlice(nextSlice);
    setZealandiaSliceState(nextSlice);
    if (!changed && getActiveRegion() !== 'zealandia') return;
    smartSpawnerRef.current?.clearAll();
    RealTerrainDEM.flushRegionCache();
    if (getActiveRegion() === 'zealandia') {
      const sliceSpec = ZEALANDIA_TIME_SLICES[nextSlice];
      playerPoseRef.current.position.set(0, 0, 0);
      setHudData((prev) => ({
        ...prev,
        gps: { lat: sliceSpec.originLat, lon: sliceSpec.originLon },
        nearestLocality: sliceSpec.title,
        activeVehicle: null,
        nearbyVehiclePrompt: null,
        nearbyInteractPrompt: null,
      }));
    }
    setRealSectorVersion((v) => v + 1);
  }, []);

  const handleChangeLaramidiaSlice = React.useCallback((nextSlice: LaramidiaSliceId) => {
    const prevSlice = getLaramidiaSlice();
    setLaramidiaSlice(nextSlice);
    setLaramidiaSliceState(nextSlice);
    if (prevSlice === nextSlice && getActiveRegion() !== 'laramidia_cedar_mountain') return;
    smartSpawnerRef.current?.clearAll();
    RealTerrainDEM.flushRegionCache();
    if (getActiveRegion() === 'laramidia_cedar_mountain') {
      const sliceSpec = LARAMIDIA_SLICES[nextSlice];
      const worldSpec = getEraWorldSpec('laramidia_cedar_mountain');
      const targetCamp =
        nextSlice === 'coahuila_pen_84ma'
          ? worldSpec.spawnCamps[1] ?? worldSpec.spawnCamps[0]
          : worldSpec.spawnCamps[0];
      const startX = targetCamp?.worldX ?? 0;
      const startZ = targetCamp?.worldZ ?? 0;
      const origin = GeoProjection.getOriginForRegion('laramidia_cedar_mountain');
      RealTerrainDEM.prefetchAroundWorld(startX, startZ, 600);
      playerPoseRef.current.position.set(startX, 0, startZ);
      setHudData((prev) => ({
        ...prev,
        gps: { lat: origin.lat, lon: origin.lon },
        elevationASL: sliceSpec.originElevationASL,
        nearestLocality: sliceSpec.campName,
        activeVehicle: null,
        nearbyVehiclePrompt: null,
        nearbyInteractPrompt: null,
      }));
    }
    setRealSectorVersion((v) => v + 1);
  }, []);

  const handleSwitchAlbertaHorizon = React.useCallback((horizonId: AlbertaHorizonId) => {
    setActiveAlbertaHorizon(horizonId);
    setActiveAlbertaHorizonState(horizonId);
    const horizonDef = ALBERTA_HORIZONS_BY_ID[horizonId];
    if (getActiveRegion() !== 'lost_basin') {
      setActiveRegion('lost_basin');
      setActiveRegionState('lost_basin');
    }
    smartSpawnerRef.current?.clearAll();
    RealTerrainDEM.flushRegionCache();
    const origin = GeoProjection.getOriginForRegion('lost_basin');
    RealTerrainDEM.prefetchAroundWorld(-4.5, 6.5, 600);
    PaleoWeatherDirector.syncForRegionChange(-4.5, 6.5);
    AssetCache.syncWeatherUniforms(PaleoWeatherDirector.currentWeather);
    if (PaleoWeatherDirector.getClimateSource() === 'live_modern') {
      RealWeatherService.updateWeatherForGPS(origin.lat, origin.lon);
    }
    setPendingRestore(null);
    playerPoseRef.current.position.set(-4.5, 0, 6.5);
    playerPoseRef.current.heading = -0.45 + Math.PI;
    setHudData((prev) => ({
      ...prev,
      gps: { lat: origin.lat, lon: origin.lon },
      elevationASL: horizonDef.elevationASL,
      nearestLocality: horizonDef.localityLabel,
      weather: PaleoWeatherDirector.currentWeather,
      currentAlbertaEraId: horizonId,
      activeVehicle: null,
      nearbyVehiclePrompt: null,
      nearbyInteractPrompt: null,
    }));
    setRealSectorVersion((v) => v + 1);
  }, []);

  const handleToggleKpgAshCoal = React.useCallback(() => {
    const next = !getKpgAshCoalEnabled();
    setKpgAshCoalEnabled(next);
    setKpgAshCoalEnabledState(next);
    AssetCache.syncWeatherUniforms(PaleoWeatherDirector.currentWeather);
  }, []);

  const handleCharterFlight = (rawDestRegion: ExpeditionRegionId, targetX?: number, targetZ?: number) => {
    const destRegion = normalizeExpeditionRegionId(rawDestRegion);
    if (destRegion === activeRegion) {
      if (typeof targetX === 'number' && typeof targetZ === 'number') {
        clearTransitionTimers();
        closeAllModals();
        RealTerrainDEM.prefetchAroundWorld(targetX, targetZ, 900);
        rescueFnRef.current?.(targetX, targetZ);
        if (getEraWorldSpec(destRegion).terrainMode === 'paleo_dem') {
          scheduleTransitionTimer(() => {
            smartSpawnerRef.current?.seedPaleoDemNear(targetX, targetZ);
          }, 120);
        }
        return;
      }
      if (isRealDemRegion(destRegion)) {
        handleGenerateNewSector(destRegion);
      }
      return;
    }
    // Automatically snapshot a rolling Auto-Save right before warping through the Prehistoric Gate / Charter Flight!
    if (isPlaying) {
      performSaveToSlot('autosave', true);
    }
    clearTransitionTimers();
    setInitialSpawnTarget(
      typeof targetX === 'number' && typeof targetZ === 'number'
        ? { x: targetX, z: targetZ }
        : null
    );
    setPendingRestore(null);
    setIsPhotoMode(false);
    closeAllModals();
    setKnockedOutInfo(null);
    const destWorldSpec = getEraWorldSpec(destRegion);
    const nextKemSec = destRegion === 'kem_kem' ? rollNextKemKemSector() : null;
    if (nextKemSec) {
      setRealLocationSectorIndex('kem_kem', nextKemSec.index);
    }
    const activeSec = getActiveRealLocationSector(destRegion);
    const worldDimLabel = destRegion === 'eromanga_winton' ? 'Expandable Continental Atlas' : '4000m × 4000m';
    const scaleTag = destRegion === 'eromanga_winton' ? 'Multi-Continent Scale' : 'Real DEM · 1:1 Scale';
    setFlightCharterInfo({
      dest: destRegion,
      subtitle: nextKemSec
        ? `Sector ${nextKemSec.code} · ${nextKemSec.name} (${scaleTag} · ${worldDimLabel})`
        : `Sector ${activeSec.code} · ${destWorldSpec.locationLabel} (${scaleTag} · ${worldDimLabel})`,
    });

    scheduleTransitionTimer(() => {
      const destSpec = getEraWorldSpec(destRegion);
      setActiveRegion(destRegion);
      smartSpawnerRef.current?.clearAll();
      RealTerrainDEM.flushRegionCache();
      AssetCache.regionIdUniform.value =
        destSpec.terrainMode === 'legacy_ice_age'
          ? 2.0
          : destSpec.terrainMode === 'legacy_cutler'
            ? 1.0
            : 0.0;
      if (destSpec.terrainMode === 'legacy_kem_kem' || destSpec.terrainMode === 'paleo_dem') {
        AssetCache.customSkyWeightUniform.value = 1.0;
        AssetCache.customSkyZenithUniform.value.setHex(destSpec.climate.skyZenithHex);
        AssetCache.customSkyHorizonUniform.value.setHex(destSpec.climate.skyHorizonHex);
        AssetCache.customSkyEarthUniform.value.set(destSpec.shader.groundFlatA);
      } else {
        AssetCache.customSkyWeightUniform.value = 0.0;
      }
      const origin = GeoProjection.getOriginForRegion(destRegion);
      const defaultStartX =
        destSpec.terrainMode === 'paleo_dem' || destRegion === 'kem_kem'
          ? destSpec.spawnCamps[0]?.worldX ?? 0
          : -4.5;
      const defaultStartZ =
        destSpec.terrainMode === 'paleo_dem' || destRegion === 'kem_kem'
          ? destSpec.spawnCamps[0]?.worldZ ?? 0
          : 6.5;
      const startX = typeof targetX === 'number' ? targetX : defaultStartX;
      const startZ = typeof targetZ === 'number' ? targetZ : defaultStartZ;
      RealTerrainDEM.prefetchAroundWorld(startX, startZ, typeof targetX === 'number' ? 900 : 600);
      PaleoWeatherDirector.syncForRegionChange(startX, startZ);
      if (PaleoWeatherDirector.getClimateSource() === 'live_modern') {
        RealWeatherService.updateWeatherForGPS(origin.lat, origin.lon);
      }

      setActiveBeacon(null);
      playerPoseRef.current.position.set(startX, 0, startZ);
      playerPoseRef.current.heading = -0.45 + Math.PI;
      setHudData(prev => ({
        ...prev,
        gps: { lat: origin.lat, lon: origin.lon },
        elevationASL: destSpec.originElevationASL,
        nearestLocality:
          destRegion === 'kem_kem'
            ? `Taouz Oasis Camp · ${nextKemSec?.code ?? getActiveKemKemSector().code}`
            : destSpec.spawnCamps[0]?.name ?? destSpec.name,
        beaconDistanceM: null,
        weather: PaleoWeatherDirector.currentWeather,
        health: prev.maxHealth,
        stamina: prev.maxStamina,
        scannedTargetSpecies: null,
        scannedTrackwayLabel: null,
        scannerLockInfo: null,
        activeVehicle: null,
        nearbyVehiclePrompt: null,
        nearbyInteractPrompt: null,
        currentPermianEraId: destRegion === 'cutler_permian' ? 'cedar_mesa' : undefined,
        permianBearingHint: null,
        currentAlbertaEraId: destRegion === 'lost_basin' ? getActiveAlbertaHorizon() : undefined,
        albertaBearingHint: null,
        currentIceAgeZoneId: destRegion === 'pleistocene_ice_age' ? 'mammoth_steppe' : undefined,
        iceAgeBearingHint: null,
        currentKemKemZoneId: destRegion === 'kem_kem' ? 'taouz_oasis_flats' : undefined,
        kemKemBearingHint: null,
        thermalStatus: undefined,
      }));
      setActiveRegionState(destRegion);
      setRealSectorVersion(v => v + 1);

      scheduleTransitionTimer(() => {
        setFlightCharterInfo(null);
        if (isPlayingRef.current && !hasOpenModalOrKnockoutRef.current) {
          buildControlRef.current?.focusCanvasAndLock();
        }
      }, 650);
    }, 320);
  };
  const charterFlightRef = useRef(handleCharterFlight);
  charterFlightRef.current = handleCharterFlight;

  const handleSpawnNearby = (species: Species) => {
    if (smartSpawnerRef.current) {
      const px = playerPoseRef.current.position.x;
      const pz = playerPoseRef.current.position.z;
      smartSpawnerRef.current.spawnCreatureAt(
        species,
        px + 26,
        pz - 26,
        { allowUniversalRoam: true }
      );
      setIsGuideOpen(false);
    }
  };

  const handleQuestCompleted = React.useCallback((rewards: QuestRewardEvent[]) => {
    if (!rewards || rewards.length === 0) return;
    setQuestToast(rewards[0]);
    if (questToastTimerRef.current !== null) window.clearTimeout(questToastTimerRef.current);
    questToastTimerRef.current = window.setTimeout(() => setQuestToast(null), 4600);
  }, []);

  const handleSpecimenCaptured = React.useCallback((_specimen: CapturedSpecimen) => {
    setCapturedCount(PrehistoricGateSystem.getCapturedSpecimens().length);
  }, []);

  const handleSyncClimateToWorld = React.useCallback((climate: PaleoClimateReadout) => {
    PaleoWeatherDirector.setGeologicalClimateOverride({
      targetTempC: climate.tempC,
      fogTintHex: climate.fogTintHex,
      sunWarmthHex: climate.sunWarmthHex,
      label: `${climate.period.name} (${climate.co2Ppm} ppm CO₂)`,
    });
    setHudData(prev => ({
      ...prev,
      weather: PaleoWeatherDirector.currentWeather,
    }));
  }, []);

  const handleReleaseToCostaRica = React.useCallback(
    (specimenId: string, customNickname?: string) => {
      const res = PrehistoricGateSystem.releaseSpecimenToSanctuary(specimenId, customNickname);
      if (!res) return;
      const rewards = QuestSystem.recordSanctuaryRelease(res.animal.speciesId);
      handleQuestCompleted(rewards);
      setIsGateOpen(false);
      if (activeRegion === 'costa_rica_sanctuary') {
        smartSpawnerRef.current?.spawnSanctuaryAnimal(res.animal);
      } else {
        charterFlightRef.current('costa_rica_sanctuary');
      }
    },
    [activeRegion, handleQuestCompleted]
  );

  const activeBetaCount = Object.values(betaConfig).filter(Boolean).length;
  const isSimulationPaused = isPlaying && hasBlockingOverlay;

  const newestSaveSummary = React.useMemo(() => {
    let best: SaveSlotSummary | null = null;
    for (const s of saveSummaries) {
      if (s.exists && (!best || s.savedAt > best.savedAt)) {
        best = s;
      }
    }
    return best;
  }, [saveSummaries]);
  const hasSavedGame = Boolean(newestSaveSummary);
  const lastSavedAtMs = newestSaveSummary?.savedAt ?? 0;

  return (
    <div className="fixed inset-0 w-full h-full overflow-hidden bg-black select-none">
      {/* Title Screen Overlay */}
      {!isPlaying && (
        <TitleScreen
          activeRegion={activeRegion}
          playerGps={hudData.gps}
          playerPos={{
            x: playerPoseRef.current.position.x,
            z: playerPoseRef.current.position.z,
          }}
          onStart={(selectedRegion) => {
            setInitialSpawnTarget(null);
            const willRemount = Boolean(selectedRegion && selectedRegion !== activeRegion);
            if (willRemount && selectedRegion) {
              handleCharterFlight(selectedRegion);
            }
            setIsPauseMenuOpen(false);
            setIsPlaying(true);
            if (!willRemount) {
              scheduleTransitionTimer(() => {
                if (isPlayingRef.current && !hasOpenModalOrKnockoutRef.current) {
                  buildControlRef.current?.focusCanvasAndLock();
                }
              }, 60);
            }
          }}
          onDeployAtZone={(zone, horizon) => {
            setActiveSiteStrataHorizon(horizon);
            setInitialSpawnTarget({ x: zone.worldX, z: zone.worldZ });
            setPendingRestore(null);
            const willRemount = normalizeExpeditionRegionId(zone.regionId) !== activeRegion;
            handleCharterFlight(zone.regionId, zone.worldX, zone.worldZ);
            setIsPauseMenuOpen(false);
            setIsPlaying(true);
            if (!willRemount) {
              scheduleTransitionTimer(() => {
                if (isPlayingRef.current && !hasOpenModalOrKnockoutRef.current) {
                  buildControlRef.current?.focusCanvasAndLock();
                }
              }, 80);
            }
          }}
          hasSavedGame={hasSavedGame}
          savedSummaryLabel={
            newestSaveSummary
              ? `${newestSaveSummary.regionName} · ${newestSaveSummary.dayTimeLabel}`
              : null
          }
          onContinue={() => {
            const willReloadSave = Boolean(newestSaveSummary && newestSaveSummary.slotId !== 'autosave');
            if (willReloadSave && newestSaveSummary) {
              handleLoadSlot(newestSaveSummary.slotId);
            } else {
              setIsPauseMenuOpen(false);
              setIsPlaying(true);
              scheduleTransitionTimer(() => {
                if (isPlayingRef.current && !hasOpenModalOrKnockoutRef.current) {
                  buildControlRef.current?.focusCanvasAndLock();
                }
              }, 60);
            }
          }}
          onOpenSaves={() => {
            setSettingsInitialTab('save_load');
            setSaveSummaries(SaveManager.getAllSlotSummaries());
            setIsSettingsOpen(true);
          }}
          onOpenSettings={() => {
            setSettingsInitialTab('system');
            setSaveSummaries(SaveManager.getAllSlotSummaries());
            setIsSettingsOpen(true);
          }}
          isModalOverlayOpen={isSettingsOpen || isMultiplayerOpen}
          onOpenMultiplayer={() => setIsMultiplayerOpen(true)}
          cloudUser={
            cloudUser
              ? { displayName: cloudUser.displayName, email: cloudUser.email }
              : null
          }
          cloudSaveCount={Object.keys(cloudSlots).length}
          onStartSplitScreen={() => {
            setSplitScreenEnabled(true);
            setIsPauseMenuOpen(false);
            setIsPlaying(true);
            scheduleTransitionTimer(() => {
              if (isPlayingRef.current && !hasOpenModalOrKnockoutRef.current) {
                buildControlRef.current?.focusCanvasAndLock();
              }
            }, 60);
          }}
        />
      )}

      {/* Real-DEM Slow Tile Streaming & Offline Relief Fallback Banner */}
      <DemStatusNotice
        activeRegion={activeRegion}
        className="fixed bottom-28 sm:bottom-auto sm:top-28 right-3 sm:right-4 z-45"
      />

      {/* Expedition Bush Flight Charter Transition Overlay (flushes previous chunks & streams destination DEM) */}
      {flightCharterInfo && (() => {
        const charterSpec = getEraWorldSpec(flightCharterInfo.dest);
        const isSeaplane =
          charterSpec.riverProfile.kind === 'archipelago_lagoons' ||
          charterSpec.riverProfile.kind === 'coastal_bay';
        const isSkiPlane = Boolean(charterSpec.climate.snowEnabled);
        return (
          <div className="fixed inset-0 z-50 bg-[#0d0a08] flex flex-col items-center justify-center p-6 text-center font-['Inter']">
            <div
              className="p-3.5 rounded-2xl border mb-4"
              style={{
                backgroundColor: `${charterSpec.accentHex}24`,
                borderColor: `${charterSpec.accentHex}88`,
                color: charterSpec.accentHex,
              }}
            >
              <Plane className="w-8 h-8" />
            </div>
            <div
              className="text-[11px] font-mono uppercase tracking-[0.22em]"
              style={{ color: charterSpec.accentHex }}
            >
              {isSeaplane
                ? `Amphibious Seaplane Charter · ${charterSpec.flightTimeLabel}`
                : isSkiPlane
                  ? `Arctic Ski-Plane Charter · ${charterSpec.flightTimeLabel}`
                  : `Expedition Bush Charter · ${charterSpec.flightTimeLabel}`}
            </div>
            <h2 className="font-['Cinzel'] font-bold text-2xl text-[#fdf0d5] mt-1">
              Touching Down at {charterSpec.name}
            </h2>
            <p className="text-xs font-mono text-stone-400 mt-2">
              {flightCharterInfo.subtitle ?? charterSpec.locationLabel}
            </p>
          </div>
        );
      })()}

      {/* Main 3D WebGL Canvas (lazy-loaded with Suspense + preloaded in background for faster Title Screen boot) */}
      <Suspense fallback={null}>
        <GameCanvas
          key={`${activeRegion}_${activeAlbertaHorizon}_${eromangaSlice}_${zealandiaSlice}_${laramidiaSlice}_${isRealDemRegion(activeRegion) ? realSectorVersion : 0}_${saveLoadVersion}`}
          activeRegion={activeRegion}
          graphicsQuality={graphicsQuality}
          isTitleMode={!isPlaying}
          isSimulationPaused={isSimulationPaused}
          mouseSensitivity={mouseSensitivity}
          invertY={invertY}
          renderDistance={renderDistance}
          shadowsEnabled={shadowsEnabled}
          highDpr={highDpr}
          splitScreenEnabled={splitScreenEnabled}
          spawnMode={spawnMode}
          climateSource={climateSource}
          paleoSeason={paleoSeason}
          weatherPreset={weatherPreset}
          seasonMode={seasonMode}
          activeBeaconLocality={activeBeacon}
          onUpdateHUD={handleUpdateHud}
          survivalSystem={survivalSystem}
          craftingSystemRef={craftingSystemRef}
          smartSpawnerRef={smartSpawnerRef}
          buildControlRef={buildControlRef}
          playerPoseRef={playerPoseRef}
          isPlayerSwimmingRef={isPlayerSwimmingRef}
          rescueFnRef={rescueFnRef}
          restHealFnRef={restHealFnRef}
          onOpenRestModal={() => {
            closeAllModals();
            setIsRestOpen(true);
          }}
          onOpenGateModal={() => {
            closeAllModals();
            setIsGateOpen(true);
          }}
          onOpenChestModal={() => {
            closeAllModals();
            setContainerModalMode('chest');
            setModalTick(t => t + 1);
          }}
          onOpenFieldStorage={(pieceId) => {
            closeAllModals();
            setFieldStoragePieceId(pieceId);
            setModalTick(t => t + 1);
          }}
          onCloseFieldStorage={() => {
            setFieldStoragePieceId(null);
          }}
          onBuildStateChanged={scheduleBuildAutosave}
          onOpenVehicleTrunkModal={() => {
            closeAllModals();
            setContainerModalMode('trunk');
            setModalTick(t => t + 1);
          }}
          onOpenCampfireModal={() => {
            closeAllModals();
            setIsCampfireOpen(true);
            setModalTick(t => t + 1);
          }}
          onOpenTrophyPedestalModal={(pieceId, currentTrophy) => {
            closeAllModals();
            setTrophyPedestalModal({ pieceId, currentTrophy });
            setModalTick(t => t + 1);
          }}
          onOutpostsChanged={setPlayerOutposts}
          onQuestCompleted={handleQuestCompleted}
          onSpecimenCaptured={handleSpecimenCaptured}
          onPlayerKnockedOut={(info) => {
            closeAllModals();
            setKnockedOutInfo(info);
          }}
          scannedSpeciesIds={scannedSpeciesIds}
          onSpeciesScanned={handleSpeciesScanned}
          onFloraScanned={handleFloraScanned}
          onBurrowEcologyLogged={() => setBurrowEcologyLogged(true)}
          observedBehaviorNotes={observedBehaviorNotes}
          onBehaviorNoteObserved={handleBehaviorNoteObserved}
          discoveredPermianEras={discoveredPermianEras}
          onDiscoverPermianEra={handleDiscoverPermianEra}
          onSamplePermianFossil={handleSamplePermianFossil}
          discoveredAlbertaEras={discoveredAlbertaEras}
          onDiscoverAlbertaEra={handleDiscoverAlbertaEra}
          onSampleAlbertaFossil={handleSampleAlbertaFossil}
          discoveredIceAgeZones={discoveredIceAgeZones}
          onDiscoverIceAgeZone={handleDiscoverIceAgeZone}
          onSampleIceAgeFossil={handleSampleIceAgeFossil}
          discoveredKemKemZones={discoveredKemKemZones}
          onDiscoverKemKemZone={handleDiscoverKemKemZone}
          onSampleKemKemFossil={handleSampleKemKemFossil}
          onSamplePaleoOutcrop={handleSamplePaleoOutcrop}
          initialRestorePayload={pendingRestore}
          initialSpawnTarget={initialSpawnTarget}
          onOpenMapFallback={() => {
            setIsPlaying(true);
            setIsMapOpen(true);
          }}
          onPhotoModeChange={(active, fov, timeScale, watermark) => {
            setIsPhotoMode(active);
            setPhotoFov(fov);
            if (timeScale !== undefined) setPhotoTimeScale(timeScale);
            if (watermark !== undefined) setPhotoWatermark(watermark);
          }}
          onMuseumSpecimenUnlocked={handleMuseumSpecimenUnlocked}
          onHeadlampChange={setHeadlampOn}
          touchInputRef={touchInputRef}
          onPauseRequest={() => {
            if (document.pointerLockElement) document.exitPointerLock?.();
            setIsPauseMenuOpen(true);
          }}
          onOpenMapRequest={() => {
            if (document.pointerLockElement) document.exitPointerLock?.();
            setIsMapOpen(true);
          }}
        />
      </Suspense>

      {/* Minimal Diegetic HUD */}
      {isPlaying && (
        <HUD
          activeRegion={activeRegion}
          onCharterFlight={handleCharterFlight}
          onGenerateNewSector={() => handleGenerateNewSector(activeRegion)}
          playerGPS={hudData.gps}
          playerElevationASL={hudData.elevationASL}
          playerHeadingDeg={hudData.headingDeg}
          playerHeadingCardinal={hudData.headingCardinal}
          nearestLocality={hudData.nearestLocality}
          activeBeacon={activeBeacon}
          beaconDistanceM={hudData.beaconDistanceM}
          weather={hudData.weather}
          calendar={hudData.calendar}
          xp={hudData.xp}
          health={hudData.health}
          maxHealth={hudData.maxHealth}
          damageFlash={hudData.damageFlash}
          isHealingAtCamp={hudData.isHealingAtCamp}
          canRestAtCamp={hudData.canRestAtCamp}
          stamina={hudData.stamina}
          maxStamina={hudData.maxStamina}
          thermalStatus={hudData.thermalStatus}
          scannedCount={scannedSpeciesIds.size}
          isScanning={hudData.isScanning}
          scanProgress={hudData.scanProgress}
          scannedTargetSpecies={hudData.scannedTargetSpecies}
          scannedTrackwayLabel={hudData.scannedTrackwayLabel}
          scannerLockInfo={hudData.scannerLockInfo}
          nearbyInteractPrompt={hudData.nearbyInteractPrompt}
          activeVehicle={hudData.activeVehicle}
          nearbyVehiclePrompt={hudData.nearbyVehiclePrompt}
          isSwimming={hudData.isSwimming}
          isUnderwater={hudData.isUnderwater}
          oxygen={hudData.oxygen}
          isCrouching={hudData.isCrouching}
          bowDrawCharge={hudData.bowDrawCharge}
          spearAimCharge={hudData.spearAimCharge}
          onOpenMap={() => setIsMapOpen(true)}
          onOpenCrafting={() => setIsCraftingOpen(true)}
          onOpenFieldGuide={() => setIsGuideOpen(true)}
          onOpenSettings={() => {
            setSettingsInitialTab('system');
            setSaveSummaries(SaveManager.getAllSlotSummaries());
            setIsSettingsOpen(true);
          }}
          onOpenPauseMenu={() => {
            if (document.pointerLockElement) {
              document.exitPointerLock?.();
            }
            setIsPauseMenuOpen(true);
          }}
          isMinimalHud={isMinimalHud}
          onToggleMinimalHud={handleToggleMinimalHud}
          onOpenRest={() => setIsRestOpen(true)}
          currentPermianEraId={hudData.currentPermianEraId}
          discoveredPermianEras={discoveredPermianEras}
          collectedPermianSpecimens={collectedPermianSpecimens}
          permianBearingHint={hudData.permianBearingHint}
          currentAlbertaEraId={hudData.currentAlbertaEraId}
          discoveredAlbertaEras={discoveredAlbertaEras}
          collectedAlbertaSpecimens={collectedAlbertaSpecimens}
          albertaBearingHint={hudData.albertaBearingHint}
          currentIceAgeZoneId={hudData.currentIceAgeZoneId}
          discoveredIceAgeZones={discoveredIceAgeZones}
          collectedIceAgeSpecimens={collectedIceAgeSpecimens}
          iceAgeBearingHint={hudData.iceAgeBearingHint}
          currentKemKemZoneId={hudData.currentKemKemZoneId}
          discoveredKemKemZones={discoveredKemKemZones}
          collectedKemKemSpecimens={collectedKemKemSpecimens}
          kemKemBearingHint={hudData.kemKemBearingHint}
          bannerEra={bannerEra}
          hammerToast={hammerToast}
          activeTool={hudData.activeTool}
          timberCount={hudData.timberCount}
          stoneCount={hudData.stoneCount}
          stickCount={hudData.stickCount}
          weaponInventory={hudData.weaponInventory}
          isWeaponCraftOpen={isWeaponCraftOpen}
          onToggleWeaponCraft={() => setIsWeaponCraftOpen(prev => !prev)}
          onCraftWeapon={(recipeId) => buildControlRef.current?.craftWeapon(recipeId)}
          onCycleArrowTier={() => buildControlRef.current?.cycleArrowTier()}
          onSelectSpearSlot={() => buildControlRef.current?.selectSpearSlot()}
          buildHud={hudData.buildHud}
          actionToast={hudData.actionToast}
          onSelectTool={(tool) => buildControlRef.current?.selectTool(tool)}
          onToggleBuildMode={() => buildControlRef.current?.toggleBuildMode()}
          onSelectBuildPiece={(idx) => buildControlRef.current?.selectBuildPiece(idx)}
          onToggleFreeBuild={() => buildControlRef.current?.toggleFreeBuild()}
          onRotateBuildPiece={() => buildControlRef.current?.rotateBuildPiece()}
          onCycleBuildTier={() => buildControlRef.current?.cycleBuildTier()}
          onUndoBuild={() => buildControlRef.current?.undoBuild()}
          onCycleTranqTier={() => buildControlRef.current?.cycleTranqTier()}
          tranqAdsActive={hudData.tranqAdsActive}
          capturedCount={capturedCount}
          survival={hudData.survival}
          onToggleTorch={() => buildControlRef.current?.toggleTorch()}
          onSipCanteen={() => buildControlRef.current?.sipCanteen()}
          onQuickEat={() => buildControlRef.current?.quickEat()}
          onOpenVehicleTrunk={() => buildControlRef.current?.openVehicleTrunkIfAvailable()}
          onToggleSkiffAnchor={() => buildControlRef.current?.toggleSkiffAnchor()}
          onOpenPaleoGlobe={() => {
            setIsMapOpen(false);
            setIsCraftingOpen(false);
            setIsGuideOpen(false);
            setIsSettingsOpen(false);
            setIsPauseMenuOpen(false);
            setIsRestOpen(false);
            setIsGateOpen(false);
            setIsQuestLogOpen(false);
            setIsPaleoGlobeOpen(true);
          }}
          onOpenQuestLog={() => {
            setIsMapOpen(false);
            setIsCraftingOpen(false);
            setIsGuideOpen(false);
            setIsSettingsOpen(false);
            setIsPauseMenuOpen(false);
            setIsRestOpen(false);
            setIsGateOpen(false);
            setIsPaleoGlobeOpen(false);
            setIsQuestLogOpen(true);
          }}
          onOpenGateModal={() => {
            setIsMapOpen(false);
            setIsCraftingOpen(false);
            setIsGuideOpen(false);
            setIsSettingsOpen(false);
            setIsPauseMenuOpen(false);
            setIsRestOpen(false);
            setIsQuestLogOpen(false);
            setIsPaleoGlobeOpen(false);
            setIsGateOpen(true);
          }}
          activeBetaCount={activeBetaCount}
          onOpenBetaLab={() => {
            setSettingsInitialTab('beta_lab');
            setSaveSummaries(SaveManager.getAllSlotSummaries());
            setIsSettingsOpen(true);
          }}
          isPhotoMode={isPhotoMode}
          photoFov={photoFov}
          photoTimeScale={photoTimeScale}
          photoWatermark={photoWatermark}
          onSetPhotoFov={(fov) => buildControlRef.current?.setPhotoModeFov(fov)}
          onSetPhotoTimeScale={(scale) => {
            setPhotoTimeScale(scale);
            buildControlRef.current?.setPhotoTimeScale(scale);
          }}
          onTogglePhotoWatermark={() => {
            const next = !photoWatermark;
            setPhotoWatermark(next);
            buildControlRef.current?.setPhotoWatermark(next);
          }}
          onTogglePhotoMode={() => buildControlRef.current?.togglePhotoMode()}
          onCapturePhotoPng={() => buildControlRef.current?.capturePhotoPng()}
          onExitPhotoMode={() => buildControlRef.current?.exitPhotoMode()}
          headlampOn={headlampOn}
          onToggleHeadlamp={() => buildControlRef.current?.toggleHeadlamp()}
          activeAlbertaHorizon={activeAlbertaHorizon}
          kpgAshCoalEnabled={kpgAshCoalEnabled}
          onSelectAlbertaHorizon={handleSwitchAlbertaHorizon}
          onToggleKpgAshCoal={handleToggleKpgAshCoal}
          craftedKits={hudData.craftedKits}
          sonarTelemetry={hudData.sonarTelemetry}
          thermalVisorOn={hudData.thermalVisorOn}
          reconDroneActive={hudData.reconDroneActive}
          reconDroneDistM={hudData.reconDroneDistM}
          onToggleThermalVisor={() => buildControlRef.current?.toggleThermalVisor()}
          onToggleReconDrone={() => buildControlRef.current?.toggleReconDrone()}
          inputGlyph={hudData.inputGlyph}
          splitScreenHud={hudData.splitScreenHud}
        />
      )}

      {/* Mobile & Tablet Touch Controls Overlay */}
      <TouchControlsOverlay
        visible={
          isPlaying &&
          !isPhotoMode &&
          !hasBlockingOverlay &&
          (touchControlsMode === 'on' || (touchControlsMode === 'auto' && hasTouchScreen))
        }
        touchInputRef={touchInputRef}
        activeTool={hudData.activeTool}
        onSelectTool={(t) => buildControlRef.current?.selectTool(t)}
        onOpenMap={() => setIsMapOpen(true)}
        onToggleBuild={() => buildControlRef.current?.toggleBuildMode()}
        onOpenPause={() => setIsPauseMenuOpen(true)}
      />

      {/* Quest Completed Celebration Banner */}
      {questToast && isPlaying && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-40 pointer-events-none bg-[#14110f]/95 border border-emerald-400/70 rounded-2xl px-5 py-2.5 shadow-2xl text-center">
          <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-emerald-300 font-bold">
            Expedition Quest Complete
          </div>
          <div className="font-['Cinzel'] font-bold text-base text-[#fdf0d5] mt-0.5">
            {questToast.title}
          </div>
          <div className="text-[11px] font-mono text-amber-200 mt-0.5">
            +{questToast.rewardXP} XP · +{questToast.rewardDarts} Tranq Darts · +{questToast.rewardTimber} Timber · +{questToast.rewardStone} Stone
            {questToast.badgeTitle ? ` · Badge: ${questToast.badgeTitle}` : ''}
          </div>
        </div>
      )}

      {/* Campfire / Field Tent Rest & Ecosystem Time-Skip Modal */}
      {isRestOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3 sm:p-5 font-['Inter'] overflow-y-auto">
          <div className="max-w-md w-full max-h-[90vh] overflow-y-auto bg-[#14110f] border border-[#d48b28]/60 rounded-2xl p-4 sm:p-6 shadow-2xl flex flex-col gap-4">
            <div className="flex items-start justify-between">
              <div>
                <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#f4a261]">
                  Field Camp Rest & Calendar
                </div>
                <h2 className="font-['Cinzel'] font-bold text-xl text-[#fdf0d5] mt-0.5">
                  Rest at Camp
                </h2>
              </div>
              <button
                onClick={() => setIsRestOpen(false)}
                className="text-stone-400 hover:text-white text-xs font-mono px-2 py-1 rounded bg-white/5 hover:bg-white/10 cursor-pointer"
              >
                [Esc]
              </button>
            </div>

            <div className="bg-[#1c1714] border border-white/10 rounded-xl px-4 py-3 flex items-center justify-between text-xs font-mono">
              <span className="text-amber-200 font-semibold">{hudData.calendar.formattedDate}</span>
              <span className="text-stone-400">{hudData.calendar.formattedClock}</span>
            </div>

            <p className="text-xs text-stone-300 leading-relaxed">
              Resting restores Explorer Health & Stamina to 100%. Advancing days regrows browsed ferns (1–3d), re-leafs tree canopies (5–14d), bakes muddy footprints into sun-dried clay, and sprouts new saplings beside broken stumps (~30d).
            </p>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                onClick={() => handleCampRest(0, true)}
                className="col-span-2 py-2.5 px-3 rounded-xl bg-emerald-950/60 hover:bg-emerald-900/60 border border-emerald-500/50 text-xs font-mono font-bold text-emerald-200 transition-colors cursor-pointer"
              >
                Sleep Until Dawn (08:00 AM · Clear Storm & Restore 100%)
              </button>
              <button
                onClick={() => handleCampRest(0.25)}
                className="py-2.5 px-3 rounded-xl bg-[#1f1a16] hover:bg-[#2c241d] border border-white/10 hover:border-[#d48b28]/50 text-xs font-mono text-stone-100 transition-colors cursor-pointer"
              >
                +6 Hours
              </button>
              <button
                onClick={() => handleCampRest(1)}
                className="py-2.5 px-3 rounded-xl bg-[#1f1a16] hover:bg-[#2c241d] border border-white/10 hover:border-[#d48b28]/50 text-xs font-mono text-stone-100 transition-colors cursor-pointer"
              >
                +1 Day
              </button>
              <button
                onClick={() => handleCampRest(3)}
                className="py-2.5 px-3 rounded-xl bg-[#1f1a16] hover:bg-[#2c241d] border border-white/10 hover:border-[#d48b28]/50 text-xs font-mono text-stone-100 transition-colors cursor-pointer"
              >
                +3 Days
              </button>
              <button
                onClick={() => handleCampRest(7)}
                className="py-2.5 px-3 rounded-xl bg-[#1f1a16] hover:bg-[#2c241d] border border-white/10 hover:border-[#d48b28]/50 text-xs font-mono text-stone-100 transition-colors cursor-pointer"
              >
                +1 Week (7d)
              </button>
              <button
                onClick={() => handleCampRest(30)}
                className="col-span-2 py-2.5 px-3 rounded-xl bg-[#d48b28]/20 hover:bg-[#d48b28]/35 border border-[#d48b28]/60 text-xs font-mono font-bold text-amber-200 transition-colors cursor-pointer"
              >
                +1 Month (30 Days · Sprout Saplings & Regrow Forest)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Knocked Out — Rescued to Basecamp + 5-Era World Respawn Picker (Preserves Field Guide & Crafted Gear) */}
      {knockedOutInfo && (() => {
        const activeSpec = getEraWorldSpec(activeRegion);
        const primaryCamp = activeSpec.spawnCamps[0];
        const respawnWorlds = getWorldsByEraCategory(respawnEraTab);
        return (
          <div className="fixed inset-0 z-50 bg-black/85 flex items-start sm:items-center justify-center p-3 sm:p-6 font-['Inter'] overflow-y-auto">
            <div className="my-auto max-w-2xl w-full bg-[#14110f] border border-[#d48b28]/60 rounded-2xl p-4 sm:p-6 shadow-2xl flex flex-col gap-4 text-center">
              <div className="text-[11px] font-mono uppercase tracking-[0.22em] text-rose-400">
                Field Expedition Incident
              </div>
              <h2 className="font-['Cinzel'] font-bold text-2xl text-[#fdf0d5]">
                Knocked Out — Rescued to {primaryCamp?.name ?? 'Basecamp'}
              </h2>
              <p className="text-sm text-stone-300 leading-relaxed">
                You were incapacitated by a territorial{' '}
                <span className="text-amber-300 font-semibold">{knockedOutInfo.attackerName}</span>. Emergency field recovery brought you safely back to{' '}
                {activeSpec.name} ({activeSpec.ageMaLabel}).
              </p>
              <div className="bg-[#1c1714] border border-white/10 rounded-xl px-4 py-3 text-xs font-mono text-emerald-300">
                All {scannedSpeciesIds.size} Field Guide discoveries, XP & crafted gear have been preserved.
              </div>
              {activeSpec.spawnCamps.length > 1 ? (
                <div className="flex flex-col gap-2 pt-1">
                  <div className="text-[10px] font-mono uppercase tracking-widest text-amber-300">
                    Choose Safe Camp to Wake Up (Full Health)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {activeSpec.spawnCamps.map((camp) => (
                      <button
                        key={camp.id}
                        onClick={() => {
                          rescueFnRef.current?.(camp.worldX, camp.worldZ);
                          setKnockedOutInfo(null);
                        }}
                        className="px-2.5 py-2.5 rounded-xl bg-amber-500/20 hover:bg-amber-400/35 border border-amber-400/60 text-left transition-colors cursor-pointer"
                      >
                        <div className="text-[11px] font-bold font-['Chakra_Petch'] text-amber-100 leading-tight">
                          {camp.name}
                        </div>
                        <div className="text-[9.5px] font-mono text-amber-300/90 mt-0.5">
                          {activeSpec.ageMaLabel} · {camp.category.replace('_', ' ')}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => {
                    const useOrigin = activeSpec.terrainMode === 'paleo_dem' || activeRegion === 'kem_kem';
                    rescueFnRef.current?.(
                      useOrigin ? primaryCamp?.worldX ?? 0 : undefined,
                      useOrigin ? primaryCamp?.worldZ ?? 0 : undefined
                    );
                    setKnockedOutInfo(null);
                  }}
                  className="mt-1 w-full py-3 rounded-xl bg-[#d48b28] hover:bg-[#e59d38] text-black font-['Chakra_Petch'] font-bold uppercase tracking-wider text-sm transition-colors cursor-pointer"
                >
                  Wake Up at {primaryCamp?.name ?? 'Basecamp'} (Full Health)
                </button>
              )}

              {/* 5-Era 1:1 Real-World Respawn Picker */}
              <div className="pt-2 border-t border-white/10 flex flex-col gap-2.5">
                <div className="text-[10px] font-mono uppercase tracking-widest text-stone-400">
                  Or Charter Evacuation to Another 1:1 Era World
                </div>
                <div className="flex flex-wrap justify-center gap-1.5">
                  {ERA_CATEGORY_META.map((cat) => {
                    const isTabActive = respawnEraTab === cat.id;
                    return (
                      <button
                        key={cat.id}
                        onClick={() => setRespawnEraTab(cat.id)}
                        className={`px-2.5 py-1 rounded-lg border text-[10px] font-mono uppercase tracking-wider transition-colors cursor-pointer ${
                          isTabActive
                            ? 'text-black font-bold'
                            : 'bg-[#1a1613] border-white/10 text-stone-300 hover:border-white/30'
                        }`}
                        style={
                          isTabActive
                            ? { backgroundColor: cat.accentHex, borderColor: cat.accentHex }
                            : undefined
                        }
                      >
                        {cat.label}
                      </button>
                    );
                  })}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                  {respawnWorlds.map((spec) => {
                    const isCurrent = spec.id === activeRegion;
                    const origin = GeoProjection.getOriginForRegion(spec.id);
                    return (
                      <button
                        key={spec.id}
                        onClick={() => {
                          if (isCurrent) {
                            const useOrigin = spec.terrainMode === 'paleo_dem' || spec.id === 'kem_kem';
                            rescueFnRef.current?.(
                              useOrigin ? spec.spawnCamps[0]?.worldX ?? 0 : undefined,
                              useOrigin ? spec.spawnCamps[0]?.worldZ ?? 0 : undefined
                            );
                            setKnockedOutInfo(null);
                          } else {
                            handleCharterFlight(spec.id);
                          }
                        }}
                        className={`px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer flex flex-col gap-1 ${
                          isCurrent
                            ? 'bg-[#2a2118] border-[#d48b28]/70 text-[#fdf0d5]'
                            : 'bg-[#1a1613] hover:bg-[#261f19] border-white/10 text-stone-200'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11.5px] font-bold font-['Chakra_Petch'] leading-tight">
                            {spec.name}
                          </span>
                          <span className="text-[9px] font-mono text-amber-300 shrink-0">
                            {spec.ageMaLabel}
                          </span>
                        </div>
                        <span className="inline-block w-fit text-[8.5px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded border bg-emerald-950/75 border-emerald-400/45 text-emerald-300">
                          REAL DEM · 1:1 TRUE SCALE
                        </span>
                        <div className="text-[9px] font-mono text-stone-400 leading-snug">
                          {GeoProjection.formatCoordinates(origin.lat, origin.lon)} · {spec.eraLabel}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Lazy-Loaded Modals with Suspense */}
      <Suspense fallback={null}>
        {isMapOpen && (
          <LocationMapModal
            isOpen={isMapOpen}
            onClose={() => setIsMapOpen(false)}
            activeRegion={activeRegion}
            onCharterFlight={handleCharterFlight}
            onGenerateNewSector={() => handleGenerateNewSector(activeRegion)}
            onOpenPaleoGlobe={() => setIsPaleoGlobeOpen(true)}
            eromangaSlice={eromangaSlice}
            onChangeEromangaSlice={handleChangeEromangaSlice}
            zealandiaSlice={zealandiaSlice}
            onChangeZealandiaSlice={handleChangeZealandiaSlice}
            laramidiaSlice={laramidiaSlice}
            onChangeLaramidiaSlice={handleChangeLaramidiaSlice}
            playerPos={{
              x: playerPoseRef.current.position.x,
              z: playerPoseRef.current.position.z,
              y: hudData.elevationASL - getEraWorldSpec(activeRegion).originElevationASL,
            }}
            playerHeading={hudData.headingDeg * (Math.PI / 180)}
            activeBeaconId={activeBeacon?.id || null}
            onSetBeacon={(loc) => {
              setActiveBeacon(activeBeacon?.id === loc.id ? null : loc);
            }}
            onFastTravel={(wx, wz) => {
              RealTerrainDEM.prefetchAroundWorld(wx, wz, 900);
              rescueFnRef.current?.(wx, wz);
              if (getEraWorldSpec(activeRegion).terrainMode === 'paleo_dem') {
                scheduleTransitionTimer(() => {
                  smartSpawnerRef.current?.seedPaleoDemNear(wx, wz);
                }, 120);
              }
              setIsMapOpen(false);
            }}
            discoveredPermianEras={discoveredPermianEras}
            collectedPermianSpecimens={collectedPermianSpecimens}
            discoveredAlbertaEras={discoveredAlbertaEras}
            collectedAlbertaSpecimens={collectedAlbertaSpecimens}
            discoveredIceAgeZones={discoveredIceAgeZones}
            collectedIceAgeSpecimens={collectedIceAgeSpecimens}
            discoveredKemKemZones={discoveredKemKemZones}
            collectedKemKemSpecimens={collectedKemKemSpecimens}
            playerOutposts={playerOutposts}
          />
        )}

        {isCraftingOpen && craftingSystemRef.current && (
          <CraftingModal
            isOpen={isCraftingOpen}
            onClose={() => setIsCraftingOpen(false)}
            inventory={craftingSystemRef.current.inventory}
            herbsCount={survivalSystem.getHerbsCount()}
            opalCount={survivalSystem.getOpalCount()}
            recipes={craftingSystemRef.current.recipes}
            craftedKits={craftingSystemRef.current.craftedKits}
            onCraft={(recipeId) => {
              const recipe = craftingSystemRef.current!.recipes.find((r) => r.id === recipeId);
              if (recipe?.herbsCost && survivalSystem.getHerbsCount() < recipe.herbsCost) {
                return { success: false, message: `Need ${recipe.herbsCost} Herbs (gather ferns or harvest farm plots).` };
              }
              if (recipe?.opalCost && survivalSystem.getOpalCount() < recipe.opalCost) {
                return { success: false, message: `Need ${recipe.opalCost} Cretaceous Opal (excavate fossil outcrops or check Field Storage).` };
              }
              const res = craftingSystemRef.current!.craft(
                recipeId,
                playerPoseRef.current.position.clone(),
                playerPoseRef.current.heading
              );
              if (res.success) {
                if (recipe?.herbsCost) {
                  survivalSystem.consumeHerbs(recipe.herbsCost);
                }
                if (recipe?.opalCost) {
                  survivalSystem.consumeOpals(recipe.opalCost);
                }
                if (
                  recipeId === 'expedition_skiff' ||
                  recipeId === 'resin_torch' ||
                  recipeId === 'blubber_resin_torch' ||
                  recipeId === 'freshwater_canteen' ||
                  recipeId === 'polar_parka' ||
                  recipeId === 'fur_lined_expedition_parka' ||
                  recipeId === 'fishing_rod'
                ) {
                  const gearKind =
                    recipeId === 'blubber_resin_torch'
                      ? 'resin_torch'
                      : recipeId === 'fur_lined_expedition_parka'
                        ? 'polar_parka'
                        : recipeId;
                  const msg = survivalSystem.grantCraftedGear(gearKind);
                  if (recipeId === 'expedition_skiff') {
                    buildControlRef.current?.deployCraftedSkiff();
                  } else if (recipeId === 'fishing_rod') {
                    buildControlRef.current?.selectTool('fishing_rod');
                    buildControlRef.current?.showToast(msg, 'build');
                  } else {
                    buildControlRef.current?.showToast(msg, 'build');
                  }
                } else if (
                  recipeId === 'flint_spear' ||
                  recipeId === 'ore_hunting_pike' ||
                  recipeId === 'expedition_field_bow' ||
                  recipeId === 'flint_arrows' ||
                  recipeId === 'ore_arrows' ||
                  recipeId === 'claw_fletched_arrows' ||
                  recipeId === 'ivory_flint_spear_bundle' ||
                  recipeId === 'venom_heavy_tranq_darts' ||
                  recipeId === 'obsidian_iron_pickaxe' ||
                  recipeId === 'titanium_core_pickaxe' ||
                  recipeId === 'crystal_desert_halberd' ||
                  recipeId === 'crystal_magnum_rifle' ||
                  recipeId === 'magnum_ammo' ||
                  recipeId === 'cave_blackpowder_magnum_ammo'
                ) {
                  buildControlRef.current?.craftWeaponFromModal(recipeId);
                }
                if (recipeId === 'twisted_fiber_sticks' || recipeId === 'twisted_fiber_herbs') {
                  const evs = QuestSystem.recordMilestone('craft_fiber');
                  if (evs.length > 0) {
                    buildControlRef.current?.showToast(`Quest Completed: ${evs[0].title} (+${evs[0].rewardXP} XP)`, 'build');
                  }
                } else if (recipeId === 'cut_stone_bricks') {
                  const evs = QuestSystem.recordMilestone('craft_stone_bricks');
                  if (evs.length > 0) {
                    buildControlRef.current?.showToast(`Quest Completed: ${evs[0].title} (+${evs[0].rewardXP} XP)`, 'build');
                  }
                } else if (recipeId === 'polar_parka') {
                  const evs = QuestSystem.recordMilestone('craft_polar_parka');
                  if (evs.length > 0) {
                    buildControlRef.current?.showToast(`Quest Completed: ${evs[0].title} (+${evs[0].rewardXP} XP)`, 'build');
                  }
                }
                scheduleBuildAutosave();
                setModalTick(t => t + 1);
              }
              return res;
            }}
          />
        )}

        {isGuideOpen && (
          <FieldGuideModal
            isOpen={isGuideOpen}
            onClose={() => setIsGuideOpen(false)}
            onSpawnNearby={handleSpawnNearby}
            scannedSpeciesIds={scannedSpeciesIds}
            burrowEcologyLogged={burrowEcologyLogged}
            activeRegion={activeRegion}
            discoveredPermianEras={discoveredPermianEras}
            collectedPermianSpecimens={collectedPermianSpecimens}
            discoveredAlbertaEras={discoveredAlbertaEras}
            collectedAlbertaSpecimens={collectedAlbertaSpecimens}
            discoveredIceAgeZones={discoveredIceAgeZones}
            collectedIceAgeSpecimens={collectedIceAgeSpecimens}
            discoveredKemKemZones={discoveredKemKemZones}
            collectedKemKemSpecimens={collectedKemKemSpecimens}
            unlockedMuseumSpecimens={unlockedMuseumSpecimens}
            observedBehaviorNotes={observedBehaviorNotes}
          />
        )}

        {isSettingsOpen && (
          <SettingsModal
            isOpen={isSettingsOpen}
            onClose={() => setIsSettingsOpen(false)}
            initialTab={settingsInitialTab}
            graphicsQuality={graphicsQuality}
            onSetGraphicsQuality={setGraphicsQuality}
            shadowsEnabled={shadowsEnabled}
            onToggleShadows={handleToggleShadows}
            highDpr={highDpr}
            onToggleHighDpr={handleToggleHighDpr}
            renderDistance={renderDistance}
            onSetRenderDistance={handleSetRenderDistance}
            mouseSensitivity={mouseSensitivity}
            onSetMouseSensitivity={handleSetMouseSensitivity}
            invertY={invertY}
            onToggleInvertY={handleToggleInvertY}
            isMinimalHud={isMinimalHud}
            onToggleMinimalHud={handleToggleMinimalHud}
            climateSource={climateSource}
            onSetClimateSource={handleSetClimateSource}
            paleoSeason={paleoSeason}
            onSetPaleoSeason={handleSetPaleoSeason}
            onCycleWeatherPhase={() => PaleoWeatherDirector.advanceWeatherPhase()}
            weatherPreset={weatherPreset}
            onSetWeatherPreset={setWeatherPreset}
            seasonMode={seasonMode}
            onSetSeasonMode={handleSetSeasonMode}
            predationFxMode={predationFxMode}
            onSetPredationFxMode={handleSetPredationFxMode}
            saveSummaries={saveSummaries}
            onQuickSaveNow={() => {
              performSaveToSlot('slot_1', false);
              performSaveToSlot('autosave', true);
            }}
            lastSavedAtMs={lastSavedAtMs}
            onSaveSlot={(slotId) => performSaveToSlot(slotId, false)}
            onLoadSlot={handleLoadSlot}
            onDeleteSlot={handleDeleteSlot}
            onExportSaveJson={handleExportSaveJson}
            onImportSaveJson={handleImportSaveJson}
            onBuildDriveBackupJson={handleBuildDriveBackupJson}
            onBuildExpeditionSheetData={handleBuildExpeditionSheetData}
            onResetSave={handleResetSave}
            cloudUser={
              cloudUser
                ? {
                    uid: cloudUser.uid,
                    displayName: cloudUser.displayName,
                    email: cloudUser.email,
                    photoURL: cloudUser.photoURL,
                  }
                : null
            }
            cloudAuthReady={cloudAuthReady}
            cloudBusy={cloudBusy}
            cloudSlots={cloudSlots}
            onCloudSignIn={handleCloudSignIn}
            onCloudSignOut={handleCloudSignOut}
            onCloudRefresh={handleCloudRefresh}
            onUploadSlotToCloud={handleUploadSlotToCloud}
            onLoadSlotFromCloud={handleLoadSlotFromCloud}
            onDeleteCloudSlot={handleDeleteCloudSlot}
            onSyncAllLocalToCloud={handleSyncAllLocalToCloud}
            touchControlsMode={touchControlsMode}
            onSetTouchControlsMode={handleSetTouchControlsMode}
            spawnMode={spawnMode}
            onSetSpawnMode={handleSetSpawnMode}
            betaConfig={betaConfig}
            onToggleBetaFeature={handleToggleBetaFeature}
          />
        )}

        {isGateOpen && (
          <PrehistoricGateModal
            isOpen={isGateOpen}
            onClose={() => setIsGateOpen(false)}
            activeRegion={activeRegion}
            onWarpToWorld={(dest, tx, tz) => {
              setIsGateOpen(false);
              handleCharterFlight(dest, tx, tz);
            }}
            onOpenPaleoGlobe={() => {
              setIsGateOpen(false);
              setIsPaleoGlobeOpen(true);
            }}
            onReleaseToCostaRica={handleReleaseToCostaRica}
            eromangaSlice={eromangaSlice}
            onChangeEromangaSlice={handleChangeEromangaSlice}
            zealandiaSlice={zealandiaSlice}
            onChangeZealandiaSlice={handleChangeZealandiaSlice}
            kpgAshCoalEnabled={kpgAshCoalEnabled}
            onToggleKpgAshCoal={handleToggleKpgAshCoal}
          />
        )}

        {isQuestLogOpen && (
          <QuestLogModal
            isOpen={isQuestLogOpen}
            onClose={() => setIsQuestLogOpen(false)}
            activeRegion={activeRegion}
            onSelectRegionJump={(dest) => {
              setIsQuestLogOpen(false);
              handleCharterFlight(dest);
            }}
          />
        )}

        {isPaleoGlobeOpen && (
          <PaleoEarthModal
            isOpen={isPaleoGlobeOpen}
            onClose={() => setIsPaleoGlobeOpen(false)}
            activeRegion={activeRegion}
            onWarpToWorld={(dest, tx, tz) => {
              setIsPaleoGlobeOpen(false);
              handleCharterFlight(dest, tx, tz);
            }}
            onSyncClimateToWorld={handleSyncClimateToWorld}
          />
        )}

        {fieldStoragePieceId && (() => {
          const snap = buildControlRef.current?.getFieldStorageSnapshot(fieldStoragePieceId);
          if (!snap) return null;
          const backpackCounts = buildControlRef.current?.getFieldStorageBackpackCounts() ?? {};
          return (
            <FieldStorageModal
              isOpen={true}
              onClose={() => setFieldStoragePieceId(null)}
              containerId={snap.id}
              containerName={snap.containerName}
              containerLabel={snap.label}
              capacity={snap.capacity}
              storageItems={snap.storageItems}
              backpackCounts={backpackCounts}
              onStoreItem={(itemId, amount) => {
                buildControlRef.current?.storeFieldStorageItem(fieldStoragePieceId, itemId, amount);
                setModalTick(t => t + 1);
              }}
              onTakeItem={(itemId, amount) => {
                buildControlRef.current?.takeFieldStorageItem(fieldStoragePieceId, itemId, amount);
                setModalTick(t => t + 1);
              }}
              onQuickStack={() => {
                buildControlRef.current?.quickStackFieldStorage(fieldStoragePieceId);
                setModalTick(t => t + 1);
              }}
              onTakeAll={() => {
                buildControlRef.current?.takeAllFieldStorage(fieldStoragePieceId);
                setModalTick(t => t + 1);
              }}
              onChangeLabel={(label) => {
                buildControlRef.current?.renameFieldStorage(fieldStoragePieceId, label);
                setModalTick(t => t + 1);
              }}
            />
          );
        })()}
      </Suspense>

      {/* Persistent Storage Chest / Vehicle Cargo Trunk Modal */}
      {containerModalMode && (
        <ContainerTransferModal
          isOpen={true}
          mode={containerModalMode}
          onClose={() => setContainerModalMode(null)}
          vehicleName={hudData.activeVehicle?.name}
          vehicleDurability={hudData.activeVehicle?.durability}
          playerQtys={
            buildControlRef.current?.getPlayerContainerQtys() ?? {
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
            }
          }
          containerQtys={
            containerModalMode === 'trunk'
              ? survivalSystem.getSnapshot().vehicleTrunk
              : survivalSystem.getSnapshot().storageChest
          }
          onTransfer={(item: StorageItemId, direction, amount) => {
            if (!buildControlRef.current) return;
            let changed = false;
            if (direction === 'store') {
              if (buildControlRef.current.adjustPlayerContainerQty(item, -amount)) {
                survivalSystem.adjustContainerQty(containerModalMode, item, amount);
                changed = true;
              }
            } else {
              if (survivalSystem.adjustContainerQty(containerModalMode, item, -amount)) {
                buildControlRef.current.adjustPlayerContainerQty(item, amount);
                changed = true;
              }
            }
            if (changed) {
              scheduleBuildAutosave();
            }
            setModalTick(t => t + 1);
          }}
        />
      )}

      {/* Hearth Campfire Cooking, Desalination & Storm-Skip Modal */}
      {isCampfireOpen && (
        <CampfireSurvivalModal
          isOpen={true}
          onClose={() => setIsCampfireOpen(false)}
          survival={survivalSystem.getSnapshot()}
          onCook={(kind) => {
            const res = survivalSystem.cookAtCampfire(kind);
            if (
              res.ok &&
              (kind === 'gondwana_harvest_stew' ||
                kind === 'spiced_podocarp_tonic' ||
                kind === 'roasted_ginkgo_nuts' ||
                kind === 'fish_fruit_glaze')
            ) {
              const evs = QuestSystem.recordMilestone('cook_hearty_stew');
              if (evs.length > 0) {
                buildControlRef.current?.showToast(`Quest Completed: ${evs[0].title} (+${evs[0].rewardXP} XP)`, 'build');
              } else {
                buildControlRef.current?.showToast(res.message, 'build');
              }
            } else {
              buildControlRef.current?.showToast(res.message, res.ok ? 'build' : 'warn');
            }
            if (res.ok) {
              scheduleBuildAutosave();
            }
            setModalTick(t => t + 1);
          }}
          onEat={(kind) => {
            const res = survivalSystem.eatFood(kind);
            buildControlRef.current?.showToast(res.message, res.ok ? 'build' : 'warn');
            if (res.ok) {
              scheduleBuildAutosave();
            }
            setModalTick(t => t + 1);
          }}
          onDesalinate={() => {
            const res = survivalSystem.desalinateAtCampfire();
            buildControlRef.current?.showToast(res.message, res.ok ? 'info' : 'warn');
            if (res.ok) {
              scheduleBuildAutosave();
            }
            setModalTick(t => t + 1);
          }}
          onRestSkipStorm={() => handleCampRest(0, true)}
        />
      )}

      {/* 3D Fossil Trophy Pedestal Modal */}
      {trophyPedestalModal && (
        <TrophyPedestalModal
          isOpen={true}
          onClose={() => setTrophyPedestalModal(null)}
          currentTrophy={trophyPedestalModal.currentTrophy}
          trophies={survivalSystem.getSnapshot().trophies}
          onSelectTrophy={(trophyId) => {
            buildControlRef.current?.setPedestalTrophy(trophyPedestalModal.pieceId, trophyId);
            scheduleBuildAutosave();
            setModalTick(t => t + 1);
          }}
        />
      )}

      {/* [Esc] Pause Menu */}
      {isPlaying && (
        <PauseMenuModal
          isOpen={isPauseMenuOpen && !isSettingsOpen && !isMultiplayerOpen}
          activeRegion={activeRegion}
          calendarClockLabel={hudData.calendar.formattedShort}
          lastSavedAtMs={lastSavedAtMs}
          onResume={() => {
            setIsPauseMenuOpen(false);
            buildControlRef.current?.focusCanvasAndLock();
          }}
          onQuickSaveNow={() => {
            performSaveToSlot('slot_1', false);
            performSaveToSlot('autosave', true);
          }}
          onOpenSaves={() => {
            setSettingsInitialTab('save_load');
            setSaveSummaries(SaveManager.getAllSlotSummaries());
            setIsSettingsOpen(true);
          }}
          onOpenOptions={() => {
            setSettingsInitialTab('system');
            setSaveSummaries(SaveManager.getAllSlotSummaries());
            setIsSettingsOpen(true);
          }}
          onOpenControls={() => {
            setSettingsInitialTab('controls');
            setSaveSummaries(SaveManager.getAllSlotSummaries());
            setIsSettingsOpen(true);
          }}
          onOpenMap={() => {
            setIsPauseMenuOpen(false);
            setIsMapOpen(true);
          }}
          onOpenCompendium={() => {
            setIsPauseMenuOpen(false);
            setIsGuideOpen(true);
          }}
          splitScreenEnabled={splitScreenEnabled}
          onToggleSplitScreen={() => setSplitScreenEnabled((prev) => !prev)}
          onOpenMultiplayer={() => setIsMultiplayerOpen(true)}
          onReturnToTitle={() => {
            performSaveToSlot('autosave', true);
            clearTransitionTimers();
            closeAllModals();
            setKnockedOutInfo(null);
            setFlightCharterInfo(null);
            setIsPhotoMode(false);
            setSplitScreenEnabled(false);
            setIsPlaying(false);
          }}
        />
      )}

      {/* 10-Player Multiplayer Lobby & Host Anti-Cheat Modal */}
      {isMultiplayerOpen && (
        <Suspense fallback={null}>
          <MultiplayerModal
            isOpen={isMultiplayerOpen}
            onClose={() => setIsMultiplayerOpen(false)}
            activeRegion={activeRegion}
            onStartMultiplayerSession={(_mode, regionId) => {
              const willRemount = Boolean(regionId && regionId !== activeRegion);
              if (willRemount && regionId) {
                handleCharterFlight(regionId);
              }
              setIsPlaying(true);
              setIsPauseMenuOpen(false);
              setIsMultiplayerOpen(false);
              if (!willRemount) {
                scheduleTransitionTimer(() => {
                  if (isPlayingRef.current && !hasOpenModalOrKnockoutRef.current) {
                    buildControlRef.current?.focusCanvasAndLock();
                  }
                }, 80);
              }
            }}
            onSyncWorldStructures={(structures) => {
              buildControlRef.current?.syncWorldStructures?.(structures);
            }}
            getPlacedStructuresSnapshot={() => {
              return buildControlRef.current?.getPlacedStructuresSnapshot?.() || [];
            }}
          />
        </Suspense>
      )}
    </div>
  );
}
