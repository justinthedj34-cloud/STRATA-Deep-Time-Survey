import React, { useEffect, useState } from 'react';
import {
  Species,
  ExpeditionRegionId,
  PermianStrataEraId,
  AlbertaStrataEraId,
  IceAgeZoneId,
  KemKemZoneId,
  StrataEraSpec,
  QuestProgressState,
} from '../types/paleo';
import {
  PERMIAN_STRATA_ERAS,
  getActiveRealLocationSector,
  isRealDemRegion,
} from '../engine/PermianCutlerBiome';
import { ALBERTA_STRATA_ERAS, AlbertaHorizonId, getActiveAlbertaHorizon, getKpgAshCoalEnabled } from '../engine/AlbertaCanyonBiome';
import { ICE_AGE_ZONES } from '../engine/IceAgeBiome';
import { KEM_KEM_ZONES, getActiveKemKemSector } from '../engine/KemKemBiome';
import { getEraWorldSpec } from '../engine/EraWorldRegistry';
import { KPG_END_CRETACEOUS_REGIONS } from '../engine/AssetCache';
import { getActiveEromangaSliceSpec } from '../engine/EromangaBiome';
import {
  getActiveSiteStrataHorizon,
  setActiveSiteStrataHorizon,
  SITE_STRATA_HORIZON_META,
  SITE_STRATA_HORIZON_ORDER,
  type SiteStrataHorizonId,
  subscribeSiteStrataHorizon,
} from '../engine/PrehistoricEarthAtlas';
import { getActiveZealandiaSliceSpec } from '../engine/ZealandiaBiome';
import { WeatherData } from '../engine/RealWeatherService';
import { RealLocality } from '../engine/GeoProjection';
import { VehicleEntity } from '../engine/VehicleController';
import { CalendarDateInfo } from '../engine/WorldCalendar';
import { ScannerLockInfo, ThermalStatus, ActiveToolId, BuildHUDState, ActionToastInfo, SonarTelemetry, SplitScreenHUDData } from './GameCanvas';
import type { InputGlyphKind } from '../engine/GamepadController';
import { BUILD_PIECES, MATERIAL_TIER_LABELS } from '../engine/BaseBuilderSystem';
import { SurvivalSnapshot } from '../engine/SurvivalSystem';
import {
  PRIMITIVE_WEAPON_RECIPES,
  PrimitiveRecipeId,
  WeaponInventoryState,
} from '../engine/PrimitiveWeaponSystem';
import { QuestSystem } from '../engine/QuestSystem';
import { MultiplayerManager } from '../engine/MultiplayerManager';
import { EraDiscoveryHUD } from './EraDiscoveryHUD';
import { ExpeditionCatalogDrawer } from './ExpeditionCatalogDrawer';
import { AlbertaHorizonSwitcher } from './AlbertaHorizonSwitcher';
import {
  Compass,
  Cloud,
  CloudRain,
  CloudLightning,
  CloudFog,
  Sun,
  Wind,
  MapPin,
  Gauge,
  ChevronDown,
  ChevronUp,
  Footprints,
  Flame,
  Snowflake,
  Sparkles,
  Hammer,
  Axe,
  Home,
  RotateCw,
  Crosshair,
  Radar,
  Feather,
  Swords,
  Globe,
  ScrollText,
  Zap,
  Droplets,
  Thermometer,
  Utensils,
  Undo2,
  Anchor,
  Camera,
  FlaskConical,
  X,
  Shield,
  Package,
  Lightbulb,
  Layers,
  Eye,
  Radio,
} from 'lucide-react';

interface HUDProps {
  activeRegion: ExpeditionRegionId;
  onCharterFlight?: (destRegion: ExpeditionRegionId) => void;
  onGenerateNewSector?: () => void;
  playerGPS: { lat: number; lon: number };
  playerElevationASL: number;
  playerHeadingDeg: number;
  playerHeadingCardinal: string;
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
  stamina: number;
  maxStamina: number;
  thermalStatus?: ThermalStatus;
  scannedCount: number;
  isScanning: boolean;
  scanProgress: number; // 0 to 1
  scannedTargetSpecies: Species | null;
  scannedTrackwayLabel: string | null;
  scannerLockInfo?: ScannerLockInfo | null;
  nearbyInteractPrompt: string | null;
  activeVehicle: VehicleEntity | null;
  nearbyVehiclePrompt: string | null;
  isSwimming?: boolean;
  isUnderwater?: boolean;
  oxygen?: number;
  isCrouching?: boolean;
  bowDrawCharge?: number;
  spearAimCharge?: number;
  onOpenMap: () => void;
  onOpenCrafting: () => void;
  onOpenFieldGuide: () => void;
  onOpenSettings: () => void;
  onOpenPauseMenu?: () => void;
  isMinimalHud?: boolean;
  onToggleMinimalHud?: () => void;
  onOpenRest: () => void;
  currentPermianEraId?: PermianStrataEraId;
  discoveredPermianEras?: Set<PermianStrataEraId>;
  collectedPermianSpecimens?: Set<PermianStrataEraId>;
  permianBearingHint?: string | null;
  currentAlbertaEraId?: AlbertaStrataEraId;
  discoveredAlbertaEras?: Set<AlbertaStrataEraId>;
  collectedAlbertaSpecimens?: Set<AlbertaStrataEraId>;
  albertaBearingHint?: string | null;
  currentIceAgeZoneId?: IceAgeZoneId;
  discoveredIceAgeZones?: Set<IceAgeZoneId>;
  collectedIceAgeSpecimens?: Set<IceAgeZoneId>;
  iceAgeBearingHint?: string | null;
  currentKemKemZoneId?: KemKemZoneId;
  discoveredKemKemZones?: Set<KemKemZoneId>;
  collectedKemKemSpecimens?: Set<KemKemZoneId>;
  kemKemBearingHint?: string | null;
  bannerEra?: StrataEraSpec | null;
  hammerToast?: {
    specimenName: string;
    eraName: string;
    xp: number;
    alreadyCollected: boolean;
  } | null;
  activeTool?: ActiveToolId;
  timberCount?: number;
  stoneCount?: number;
  stickCount?: number;
  weaponInventory?: WeaponInventoryState;
  isWeaponCraftOpen?: boolean;
  onToggleWeaponCraft?: () => void;
  onCraftWeapon?: (recipeId: PrimitiveRecipeId) => void;
  onCycleArrowTier?: () => void;
  onSelectSpearSlot?: () => void;
  buildHud?: BuildHUDState;
  actionToast?: ActionToastInfo | null;
  onSelectTool?: (tool: ActiveToolId) => void;
  onToggleBuildMode?: () => void;
  onSelectBuildPiece?: (index: number) => void;
  onToggleFreeBuild?: () => void;
  onRotateBuildPiece?: () => void;
  onOpenPaleoGlobe?: () => void;
  onOpenQuestLog?: () => void;
  onOpenGateModal?: () => void;
  onCycleTranqTier?: () => void;
  tranqAdsActive?: boolean;
  capturedCount?: number;
  survival?: SurvivalSnapshot;
  onCycleBuildTier?: () => void;
  onUndoBuild?: () => void;
  onToggleTorch?: () => void;
  onSipCanteen?: () => void;
  onQuickEat?: () => void;
  onOpenControlsGuide?: () => void;
  onOpenVehicleTrunk?: () => void;
  onToggleSkiffAnchor?: () => void;
  activeBetaCount?: number;
  onOpenBetaLab?: () => void;
  isPhotoMode?: boolean;
  photoFov?: number;
  photoTimeScale?: 0 | 0.25 | 1;
  photoWatermark?: boolean;
  onSetPhotoFov?: (fov: number) => void;
  onSetPhotoTimeScale?: (scale: 0 | 0.25 | 1) => void;
  onTogglePhotoWatermark?: () => void;
  onTogglePhotoMode?: () => void;
  onCapturePhotoPng?: () => void;
  onExitPhotoMode?: () => void;
  headlampOn?: boolean;
  onToggleHeadlamp?: () => void;
  activeAlbertaHorizon?: AlbertaHorizonId;
  kpgAshCoalEnabled?: boolean;
  onSelectAlbertaHorizon?: (horizonId: AlbertaHorizonId) => void;
  onToggleKpgAshCoal?: () => void;
  craftedKits?: Record<string, number>;
  sonarTelemetry?: SonarTelemetry;
  thermalVisorOn?: boolean;
  reconDroneActive?: boolean;
  reconDroneDistM?: number;
  onToggleThermalVisor?: () => void;
  onToggleReconDrone?: () => void;
  inputGlyph?: InputGlyphKind;
  splitScreenHud?: SplitScreenHUDData;
}

export const HUD: React.FC<HUDProps> = ({
  activeRegion,
  onCharterFlight,
  onGenerateNewSector,
  playerGPS,
  playerElevationASL,
  playerHeadingDeg,
  playerHeadingCardinal,
  nearestLocality,
  activeBeacon,
  beaconDistanceM,
  weather,
  calendar,
  xp,
  health,
  maxHealth,
  damageFlash,
  isHealingAtCamp,
  canRestAtCamp,
  stamina,
  maxStamina,
  thermalStatus,
  scannedCount,
  isScanning,
  scanProgress,
  scannedTargetSpecies,
  scannedTrackwayLabel,
  scannerLockInfo,
  nearbyInteractPrompt,
  activeVehicle,
  nearbyVehiclePrompt,
  isSwimming = false,
  isUnderwater = false,
  oxygen = 100,
  isCrouching = false,
  bowDrawCharge = 0,
  spearAimCharge = 0,
  onOpenMap,
  onOpenCrafting,
  onOpenFieldGuide,
  onOpenSettings,
  onOpenPauseMenu,
  isMinimalHud,
  onToggleMinimalHud,
  onOpenRest,
  currentPermianEraId = 'cedar_mesa',
  discoveredPermianEras,
  collectedPermianSpecimens,
  permianBearingHint = null,
  currentAlbertaEraId = 'horseshoe_canyon',
  discoveredAlbertaEras,
  collectedAlbertaSpecimens,
  albertaBearingHint = null,
  currentIceAgeZoneId = 'mammoth_steppe',
  discoveredIceAgeZones,
  collectedIceAgeSpecimens,
  iceAgeBearingHint = null,
  currentKemKemZoneId = 'taouz_oasis_flats',
  discoveredKemKemZones,
  collectedKemKemSpecimens,
  kemKemBearingHint = null,
  bannerEra = null,
  hammerToast = null,
  activeTool = 'rock_hammer',
  timberCount = 0,
  stoneCount = 0,
  stickCount = 0,
  weaponInventory,
  isWeaponCraftOpen = false,
  onToggleWeaponCraft,
  onCraftWeapon,
  onCycleArrowTier,
  onSelectSpearSlot,
  buildHud,
  actionToast = null,
  onSelectTool,
  onToggleBuildMode,
  onSelectBuildPiece,
  onToggleFreeBuild,
  onRotateBuildPiece,
  onOpenPaleoGlobe,
  onOpenQuestLog,
  onOpenGateModal,
  onCycleTranqTier,
  tranqAdsActive = false,
  capturedCount = 0,
  survival,
  onCycleBuildTier,
  onUndoBuild,
  onToggleTorch,
  onSipCanteen,
  onQuickEat,
  onOpenControlsGuide,
  onOpenVehicleTrunk,
  onToggleSkiffAnchor,
  activeBetaCount = 0,
  onOpenBetaLab,
  isPhotoMode = false,
  photoFov = 54,
  photoTimeScale = 0,
  photoWatermark = true,
  onSetPhotoFov,
  onSetPhotoTimeScale,
  onTogglePhotoWatermark,
  onTogglePhotoMode,
  onCapturePhotoPng,
  onExitPhotoMode,
  headlampOn = false,
  onToggleHeadlamp,
  activeAlbertaHorizon,
  kpgAshCoalEnabled,
  onSelectAlbertaHorizon,
  onToggleKpgAshCoal,
  craftedKits = {},
  sonarTelemetry,
  thermalVisorOn = false,
  reconDroneActive = false,
  reconDroneDistM = 0,
  onToggleThermalVisor,
  onToggleReconDrone,
  inputGlyph = 'keyboard',
  splitScreenHud,
}) => {
  const [activeSiteHorizon, setActiveSiteHorizon] = useState<SiteStrataHorizonId>(() =>
    getActiveSiteStrataHorizon()
  );
  useEffect(() => {
    return subscribeSiteStrataHorizon((next) => setActiveSiteHorizon(next));
  }, []);
  const [mpState, setMpState] = useState(() => MultiplayerManager.getInstance().getState());
  useEffect(() => {
    return MultiplayerManager.getInstance().subscribe(setMpState);
  }, []);
  const isInCanadianMultiHorizonZone =
    activeRegion === 'eromanga_winton' &&
    playerGPS.lat >= 51.5 &&
    playerGPS.lat <= 60.0 &&
    playerGPS.lon >= -110.0 &&
    playerGPS.lon <= -92.0;
  const [internalMinimalHud, setInternalMinimalHud] = useState(false);
  const isZenMode = isMinimalHud ?? internalMinimalHud;
  const toggleMinimalHud = () => {
    if (onToggleMinimalHud) {
      onToggleMinimalHud();
    } else {
      setInternalMinimalHud((v) => !v);
    }
    setIsRegionMenuOpen(false);
  };
  const [isRegionMenuOpen, setIsRegionMenuOpen] = useState(false);
  const [isQuestTrackerExpanded, setIsQuestTrackerExpanded] = useState(false);
  const [buildCategoryTab, setBuildCategoryTab] = useState<'structure' | 'roof' | 'docks' | 'stations' | 'storage' | 'farming' | 'power' | 'fort' | 'castle' | 'defense' | 'decor'>('structure');
  const [arrivalPhase, setArrivalPhase] = useState<'visible' | 'fading' | 'hidden'>('visible');
  const [questProgress, setQuestProgress] = useState<QuestProgressState>(() => QuestSystem.getProgressState());
  const eraSpec = getEraWorldSpec(activeRegion);
  React.useEffect(() => {
    setIsRegionMenuOpen(false);
    setArrivalPhase('visible');
    const fadeTimer = window.setTimeout(() => setArrivalPhase('fading'), 4400);
    const hideTimer = window.setTimeout(() => setArrivalPhase('hidden'), 5000);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
    };
  }, [activeRegion]);
  React.useEffect(() => {
    const unsub = QuestSystem.subscribe(() => {
      setQuestProgress(QuestSystem.getProgressState());
    });
    return unsub;
  }, []);
  const activeWorldQuests = QuestSystem.getWorldQuests(activeRegion);
  const completedWorldQuestCount = activeWorldQuests.filter((q) =>
    questProgress.completedQuestIds.includes(q.id)
  ).length;

  const isCutler = activeRegion === 'cutler_permian';
  const isIceAge = activeRegion === 'pleistocene_ice_age';
  const isKemKem = activeRegion === 'kem_kem';
  const isLostBasin = activeRegion === 'lost_basin';
  const isRealDem = isRealDemRegion(activeRegion);
  const activeKemKemSector = isKemKem ? getActiveKemKemSector() : null;
  const activeRealSector = isRealDem ? getActiveRealLocationSector(activeRegion) : null;
  const activeSectorCode = activeKemKemSector?.code ?? activeRealSector?.code ?? null;

  const healthPct = Math.max(0, Math.min(100, (health / Math.max(1, maxHealth)) * 100));
  const healthBarGradient =
    healthPct > 60
      ? 'from-emerald-600 to-emerald-400'
      : healthPct > 30
        ? 'from-amber-600 to-amber-400'
        : 'from-red-700 to-rose-500';

  const isAuroraNight = weather.conditionDescription.toLowerCase().includes('aurora');

  const getWeatherIcon = () => {
    if (weather.isSnowing) return <Snowflake className="w-4 h-4 text-sky-300" />;
    if (isAuroraNight) return <Sparkles className="w-4 h-4 text-teal-300" />;
    if (weather.isStormy) return <CloudLightning className="w-4 h-4 text-amber-300" />;
    if (weather.isRaining) return <CloudRain className="w-4 h-4 text-cyan-400" />;
    if (weather.isFoggy) return <CloudFog className="w-4 h-4 text-stone-300" />;
    if (weather.cloudCover > 60) return <Cloud className="w-4 h-4 text-stone-300" />;
    return <Sun className="w-4 h-4 text-amber-400" />;
  };

  if (isPhotoMode) {
    return (
      <div className="fixed inset-0 w-full h-full p-3 box-border pointer-events-none select-none z-40 flex flex-col justify-end items-center font-['Inter']">
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2.5 bg-[#0e0c0a]/92 border border-violet-400/50 px-3.5 py-2 rounded-xl shadow-2xl text-[11px] font-mono text-stone-200 max-w-full">
          <div className="flex items-center gap-1.5 text-violet-300 font-bold uppercase tracking-wider">
            <Camera className="w-3.5 h-3.5" />
            <span>Field Photo Mode</span>
          </div>
          <span className="text-stone-500 hidden sm:inline">|</span>
          <div className="flex items-center gap-1 bg-black/50 border border-white/10 rounded-lg p-0.5">
            {(
              [
                [0, 'Freeze'],
                [0.25, 'Slow-Mo'],
                [1, 'Live'],
              ] as const
            ).map(([scale, label]) => (
              <button
                key={label}
                type="button"
                onClick={() => onSetPhotoTimeScale?.(scale)}
                className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer transition-colors ${
                  photoTimeScale === scale
                    ? 'bg-violet-400 text-black'
                    : 'text-stone-300 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-1.5 text-[10.5px] text-stone-300">
            <span>FOV {Math.round(photoFov)}°</span>
            <input
              type="range"
              min={24}
              max={95}
              value={Math.round(photoFov)}
              onChange={(e) => onSetPhotoFov?.(Number(e.target.value))}
              className="w-20 accent-violet-400 cursor-pointer"
            />
          </label>
          <button
            type="button"
            onClick={onTogglePhotoWatermark}
            title="Toggle corner expedition watermark on captured PNG"
            className={`px-2 py-1 rounded-lg border text-[10px] font-bold cursor-pointer transition-colors ${
              photoWatermark
                ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                : 'bg-stone-900 border-white/15 text-stone-400 hover:text-stone-200'
            }`}
          >
            Stamp: {photoWatermark ? 'ON' : 'OFF'}
          </button>
          <button
            type="button"
            onClick={onCapturePhotoPng}
            className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Capture PNG</span>
          </button>
          <button
            type="button"
            onClick={onExitPhotoMode}
            className="px-2 py-1 rounded-lg bg-stone-800 hover:bg-stone-700 border border-white/15 text-stone-200 flex items-center gap-1 cursor-pointer transition-colors"
          >
            <X className="w-3.5 h-3.5" />
            <span>[P] Exit</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* Subtle Crimson Edge Flash Vignette on Combat Impacts */}
      {damageFlash > 0.01 && (
        <div
          className="fixed inset-0 pointer-events-none z-25 transition-opacity duration-75"
          style={{
            opacity: Math.min(0.85, damageFlash * 0.85),
            boxShadow: 'inset 0 0 110px 36px rgba(200, 24, 34, 0.82)',
          }}
        />
      )}

      {/* Subtle Underwater Dive Tint when submerged in Rivers or Inland Seas */}
      {isUnderwater && !activeVehicle && (
        <div
          className="fixed inset-0 pointer-events-none z-20 transition-opacity duration-200"
          style={{
            background: 'radial-gradient(circle at center, rgba(16, 94, 118, 0.16) 25%, rgba(8, 52, 72, 0.44) 100%)',
          }}
        />
      )}

      {/* Low-O2 Underwater Warning Pulse Vignette */}
      {isUnderwater && !activeVehicle && oxygen < 28 && (
        <div
          className="fixed inset-0 pointer-events-none z-24 animate-pulse"
          style={{
            boxShadow: 'inset 0 0 95px 30px rgba(220, 38, 38, 0.55)',
          }}
        />
      )}

      {/* Subtle Volcanic Caldera Heat Haze Tint (QLD Whitsunday Arc / Heat Stress) */}
      {(survival?.volcanicHeatHaze ?? 0) > 0.08 && (
        <div
          className="fixed inset-0 pointer-events-none z-19 transition-opacity duration-300"
          style={{
            opacity: Math.min(0.6, (survival?.volcanicHeatHaze ?? 0) * 0.55),
            background:
              'radial-gradient(circle at center, rgba(251, 146, 60, 0.04) 40%, rgba(194, 65, 12, 0.34) 100%)',
          }}
        />
      )}

      {/* Subtle Cinematic Vignette in Minimal / Photo HUD Mode */}
      {isZenMode && !isPhotoMode && (
        <div
          className="fixed inset-0 pointer-events-none z-15 transition-opacity duration-300"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(0,0,0,0) 58%, rgba(6,9,13,0.46) 100%)',
          }}
        />
      )}

      {/* BETA v1.2 Thermal Night-Vision Visor Overlay (zero backdrop-blur) */}
      {thermalVisorOn && !activeVehicle && !buildHud?.isBuildMode && (
        <div
          className="fixed inset-0 pointer-events-none z-22"
          style={{
            background:
              'radial-gradient(circle at center, rgba(16, 185, 129, 0.05) 36%, rgba(6, 78, 59, 0.34) 76%, rgba(3, 24, 18, 0.68) 100%)',
            backgroundImage:
              'repeating-linear-gradient(0deg, rgba(16, 185, 129, 0.055) 0px, rgba(16, 185, 129, 0.055) 1px, transparent 1px, transparent 4px)',
          }}
        >
          <div className="absolute top-14 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded bg-[#051a14]/90 border border-emerald-400/55 text-[10px] font-mono uppercase tracking-[0.18em] text-emerald-300 flex items-center gap-1.5 shadow">
            <Eye className="w-3 h-3 text-emerald-400" />
            <span>THERMAL NIGHT OPTIC · [N] OFF</span>
          </div>
        </div>
      )}

      {/* BETA v1.2 Micro Recon Drone Optic Telemetry Pill */}
      {reconDroneActive && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-41 pointer-events-auto flex items-center gap-2 px-3 py-1 rounded-lg bg-[#09121a]/92 border border-sky-400/60 text-[10.5px] font-mono text-sky-200 shadow-lg">
          <Radio className="w-3.5 h-3.5 text-sky-300 animate-pulse" />
          <span className="font-bold text-white uppercase tracking-wider">Recon Drone Optic</span>
          <span className="text-sky-300 tabular-nums">{reconDroneDistM}m / 150m</span>
          <span className="hidden sm:inline text-stone-300">· WASD Fly · Space/Ctrl Alt · [E] Scan</span>
          {onToggleReconDrone && (
            <button
              type="button"
              onClick={onToggleReconDrone}
              className="px-1.5 py-0.5 rounded bg-sky-500/25 hover:bg-sky-500/40 border border-sky-400/60 text-sky-100 font-bold cursor-pointer"
            >
              [Y] Recall
            </button>
          )}
        </div>
      )}

      {/* 2-Player Shared-Scene Split-Screen Divider, Crosshairs & P2 Compact Panel */}
      {splitScreenHud?.active && (
        <>
          <div className="fixed top-0 bottom-0 left-1/2 -translate-x-1/2 w-[2px] bg-white/35 z-30 pointer-events-none shadow-[0_0_10px_rgba(0,0,0,0.85)]" />
          {/* Left Half Center P1 Crosshair */}
          <div className="fixed top-1/2 left-[25%] -translate-x-1/2 -translate-y-1/2 z-30 pointer-events-none">
            <div className="w-2.5 h-2.5 rounded-full border border-[#f4a261]/80 bg-[#f4a261]/25" />
          </div>
          {/* Right Half Center P2 Crosshair */}
          <div className="fixed top-1/2 left-[75%] -translate-x-1/2 -translate-y-1/2 z-30 pointer-events-none">
            <div className="w-2.5 h-2.5 rounded-full border border-sky-400/90 bg-sky-400/25" />
          </div>
          {/* P1 Mount Driver Badge */}
          {splitScreenHud.p1MountLabel && (
            <div className="fixed top-16 left-3 z-40 pointer-events-none px-2.5 py-1 rounded-lg bg-[#0c1014]/90 border border-[#f4a261]/60 text-[10px] font-mono text-amber-200 font-bold">
              P1 · {splitScreenHud.p1MountLabel}
            </div>
          )}
          {/* P2 Right-Half Compact Status & Controls */}
          <div className="fixed top-16 right-3 z-40 pointer-events-none bg-[#0c1014]/92 border border-sky-400/60 rounded-xl px-3 py-2 w-56 shadow-xl flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-[10px] font-mono">
              <span className="font-bold text-sky-300 uppercase tracking-wider">P2 EXPLORER</span>
              <span className="text-stone-300 uppercase">{splitScreenHud.p2Tool.replace(/_/g, ' ')}</span>
            </div>
            <div className="flex items-center gap-2 text-[9.5px] font-mono text-stone-300">
              <span className="text-emerald-300 w-6">HP</span>
              <div className="flex-1 h-1.5 bg-black/75 rounded-full overflow-hidden border border-white/10">
                <div
                  className="h-full bg-emerald-500"
                  style={{ width: `${Math.max(0, Math.min(100, (splitScreenHud.p2Health / Math.max(1, splitScreenHud.p2MaxHealth)) * 100))}%` }}
                />
              </div>
              <span className="text-sky-300 w-6 text-right">ST</span>
              <div className="w-12 h-1.5 bg-black/75 rounded-full overflow-hidden border border-white/10">
                <div
                  className="h-full bg-sky-400"
                  style={{ width: `${Math.max(0, Math.min(100, splitScreenHud.p2Stamina))}%` }}
                />
              </div>
            </div>
            {splitScreenHud.p2MountLabel && (
              <div className="text-[9.5px] font-mono text-sky-200 font-bold bg-sky-950/80 border border-sky-400/40 rounded px-1.5 py-0.5">
                SEAT 2 · {splitScreenHud.p2MountLabel}
              </div>
            )}
            {splitScreenHud.p2Prompt && (
              <div className="text-[9.5px] font-mono text-amber-200 bg-amber-950/75 border border-amber-400/40 rounded px-1.5 py-0.5">
                {splitScreenHud.p2Prompt}
              </div>
            )}
            <div className="text-[9px] font-mono text-stone-400 leading-tight">
              Arrows Move · IJKL/Num Look · Enter Fire · / Seat 2 · , Weapon
            </div>
          </div>
        </>
      )}

      <div
        className={`fixed inset-0 w-full h-full max-w-[100vw] max-h-[100vh] box-border overflow-hidden pointer-events-none select-none z-40 flex flex-col justify-between font-['Inter'] ${
          activeVehicle ? 'px-2.5 pt-2.5 pb-3.5 sm:pb-4' : 'px-2.5 pt-2.5 pb-3'
        }`}
        style={{
          paddingTop: 'max(0.625rem, env(safe-area-inset-top))',
          paddingBottom: activeVehicle ? 'max(0.875rem, env(safe-area-inset-bottom))' : 'max(0.75rem, env(safe-area-inset-bottom))',
          paddingLeft: 'max(0.625rem, env(safe-area-inset-left))',
          paddingRight: 'max(0.625rem, env(safe-area-inset-right))',
        }}
      >
      
      {/* ==========================================
          TOP PERIMETER STATUS CLUSTER (Obsidian-Slate scrim for >= 4.5:1 WCAG AA contrast)
      ========================================== */}
      <div
        className={`w-full max-w-full box-border flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 ${
          !isZenMode
            ? 'bg-gradient-to-b from-[#080b0f]/86 via-[#0a0e13]/42 to-transparent -mx-2.5 -mt-2.5 px-2.5 pt-2.5 pb-4 w-[calc(100%+1.25rem)] max-w-[calc(100%+1.25rem)]'
            : ''
        }`}
      >
        
        {/* Top-Left: Slim Single-Row Header, Clickable Site Catalog Drawer Trigger & Weather Strip */}
        <div className="flex flex-col gap-1 min-w-0 w-full sm:w-auto sm:max-w-[60%]">
          {!isZenMode && (
            <>
              <div className="relative flex flex-wrap items-center gap-x-1.5 gap-y-1 bg-[#0c1014]/92 border border-white/15 px-2.5 py-1.5 min-h-9 h-auto rounded-lg shadow-lg shadow-black/70 pointer-events-auto w-fit max-w-full">
                <span className="font-['Cinzel'] font-extrabold text-sm tracking-wider text-white whitespace-nowrap">
                  STRATA
                </span>
                <div className="w-[1px] h-3.5 bg-white/15 shrink-0" />
                {onCharterFlight ? (
                  <button
                    onClick={() => setIsRegionMenuOpen((v) => !v)}
                    title="Open Expedition Site Catalog"
                    aria-expanded={isRegionMenuOpen}
                    className="text-[10.5px] font-mono uppercase px-2 py-0.5 rounded font-bold text-black flex items-center gap-1 cursor-pointer hover:brightness-110 transition-all max-w-full truncate"
                    style={{ backgroundColor: eraSpec.accentHex }}
                  >
                    <span className="truncate">
                      {eraSpec.shortName} · {eraSpec.ageMaLabel}
                      {activeSectorCode ? ` · ${activeSectorCode}` : ''}
                    </span>
                    {isRegionMenuOpen ? (
                      <ChevronUp className="w-3 h-3 text-black/80 shrink-0" />
                    ) : (
                      <ChevronDown className="w-3 h-3 text-black/80 shrink-0" />
                    )}
                  </button>
                ) : (
                  <span
                    className="text-[10.5px] font-mono uppercase px-2 py-0.5 rounded font-bold text-black truncate"
                    style={{ backgroundColor: eraSpec.accentHex }}
                  >
                    {eraSpec.shortName} · {eraSpec.ageMaLabel}
                    {activeSectorCode ? ` · ${activeSectorCode}` : ''}
                  </span>
                )}
                <div className="w-[1px] h-3.5 bg-white/15" />
                <div className="text-[11px] font-mono font-bold text-[#f4a261] tabular-nums">
                  XP {xp}
                </div>
                {mpState.status === 'connected' && (
                  <div
                    className="px-2 py-0.5 rounded bg-emerald-950/85 border border-emerald-400/50 text-emerald-200 text-[10px] font-mono font-bold flex items-center gap-1.5 shadow-sm"
                    title={`Multiplayer: ${mpState.roomName || 'Room'} (${mpState.peers.length + 1}/10)`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    <span>{mpState.peers.length + 1}/10 ONLINE</span>
                    {mpState.isHost && (
                      <span className="text-[9px] px-1 py-0.2 bg-amber-500/20 text-amber-300 rounded border border-amber-400/40">
                        HOST
                      </span>
                    )}
                  </div>
                )}
                {onOpenPaleoGlobe && (
                  <button
                    onClick={onOpenPaleoGlobe}
                    title="Open Prehistoric Earth · 1:1 True GPS Puzzle Globe"
                    className="px-1.5 py-0.5 rounded bg-cyan-950/90 hover:bg-cyan-900 border border-cyan-400/50 text-cyan-200 text-[10px] font-mono font-bold uppercase tracking-wider flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Globe className="w-3 h-3 text-cyan-300" />
                    <span>PREHISTORIC EARTH</span>
                  </button>
                )}
                {onOpenGateModal && (
                  <button
                    onClick={onOpenGateModal}
                    title="Open Deep-Time Era Switcher & Prehistoric Chrono Gate"
                    className="px-1.5 py-0.5 rounded bg-emerald-950/90 hover:bg-emerald-900 border border-emerald-400/45 text-emerald-200 text-[10px] font-mono font-bold uppercase tracking-wider flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Zap className="w-3 h-3 text-emerald-300" />
                    <span>GATE ({capturedCount})</span>
                  </button>
                )}
                {onTogglePhotoMode && (
                  <button
                    onClick={onTogglePhotoMode}
                    title="Field Photo Mode ([P])"
                    className="px-1.5 py-0.5 rounded bg-violet-950/85 hover:bg-violet-900 border border-violet-400/45 text-violet-200 text-[10px] font-mono font-bold uppercase tracking-wider flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Camera className="w-3 h-3 text-violet-300" />
                    <span>[P]</span>
                  </button>
                )}
                {onToggleHeadlamp && (
                  <button
                    onClick={onToggleHeadlamp}
                    title="Toggle Explorer Headlamp ([L])"
                    className={`px-1.5 py-0.5 rounded border text-[10px] font-mono font-bold uppercase tracking-wider flex items-center gap-1 cursor-pointer transition-colors ${
                      headlampOn
                        ? 'bg-amber-400 text-black border-amber-300'
                        : 'bg-stone-900/90 hover:bg-stone-800 border-white/20 text-stone-200'
                    }`}
                  >
                    <Lightbulb className="w-3 h-3" />
                    <span>[L]</span>
                  </button>
                )}
                {KPG_END_CRETACEOUS_REGIONS.has(activeRegion) && !isLostBasin && onToggleKpgAshCoal && (
                  <button
                    onClick={onToggleKpgAshCoal}
                    title="Toggle 66.0 Ma K-Pg Impact Boundary Event (smoky sky, ejecta spherules & Iridium clay)"
                    className={`px-1.5 py-0.5 rounded border text-[10px] font-mono font-bold uppercase tracking-wider flex items-center gap-1 cursor-pointer transition-colors ${
                      kpgAshCoalEnabled
                        ? 'bg-orange-500 text-black border-orange-300'
                        : 'bg-orange-950/90 hover:bg-orange-900 border-orange-400/55 text-orange-200'
                    }`}
                  >
                    <Flame className="w-3 h-3" />
                    <span>66 Ma K–Pg</span>
                  </button>
                )}
                {activeBetaCount > 0 && (
                  <button
                    onClick={onOpenBetaLab ?? onOpenSettings}
                    title={`${activeBetaCount} Beta Lab feature(s) active — click to configure`}
                    className="px-1.5 py-0.5 rounded bg-violet-950/90 hover:bg-violet-900 border border-violet-400/55 text-violet-200 text-[9.5px] font-mono font-bold uppercase tracking-wider flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <FlaskConical className="w-3 h-3 text-violet-300" />
                    <span>BETA</span>
                  </button>
                )}
              </div>

              {/* Slim Compressed Weather & Calendar Telemetry Strip */}
              <div
                className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 bg-[#0c1014]/88 backdrop-blur-md border border-white/14 px-2.5 py-1 rounded-md text-[10.5px] font-mono text-stone-200 w-fit max-w-full"
              >
                {getWeatherIcon()}
                <span className="font-bold text-white tabular-nums">{Math.round(weather.temperatureC)}°C</span>
                <span className="text-stone-400">·</span>
                <span
                  className={`truncate max-w-[140px] sm:max-w-[165px] ${
                    isAuroraNight ? 'text-teal-300 font-semibold' : 'text-stone-100'
                  }`}
                >
                  {weather.conditionDescription}
                </span>
                <span className="text-stone-400">·</span>
                <span className="flex items-center gap-1 text-[#90e0ef] tabular-nums">
                  <Wind className="w-3 h-3" />
                  <span>{Math.round(weather.windSpeedKmh)} km/h</span>
                </span>
                <span className="text-stone-400 hidden sm:inline">·</span>
                <span className="text-[#f4a261] font-semibold tabular-nums hidden sm:inline">
                  {calendar.formattedShort}
                </span>
              </div>
            </>
          )}

          {isKemKem ? (
            <EraDiscoveryHUD
              eras={KEM_KEM_ZONES}
              title={`Kem Kem Zones (${discoveredKemKemZones?.size ?? 1}/4 · ${activeKemKemSector?.code ?? 'KK-01'})`}
              allFoundMessage="All 4 Kem Kem Escarpment zones discovered."
              currentEraId={currentKemKemZoneId}
              discoveredEraIds={discoveredKemKemZones ?? new Set<string>(['taouz_oasis_flats'])}
              collectedSpecimenIds={collectedKemKemSpecimens ?? new Set<string>()}
              bearingHint={kemKemBearingHint}
              bannerEra={bannerEra}
              hammerToast={hammerToast}
              isZenMode={isZenMode}
            />
          ) : isIceAge ? (
            <EraDiscoveryHUD
              eras={ICE_AGE_ZONES}
              title={`Glacial Zones (${(discoveredIceAgeZones?.size ?? 1)}/4 Found)`}
              allFoundMessage="All 4 Wally's Beach Ice Age glacial zones discovered."
              currentEraId={currentIceAgeZoneId}
              discoveredEraIds={discoveredIceAgeZones ?? new Set<string>(['mammoth_steppe'])}
              collectedSpecimenIds={collectedIceAgeSpecimens ?? new Set<string>()}
              bearingHint={iceAgeBearingHint}
              bannerEra={bannerEra}
              hammerToast={hammerToast}
              isZenMode={isZenMode}
            />
          ) : isCutler ? (
            <EraDiscoveryHUD
              eras={PERMIAN_STRATA_ERAS}
              title={`Utah Strata (${(discoveredPermianEras?.size ?? 1)}/${PERMIAN_STRATA_ERAS.length} Eras Found)`}
              allFoundMessage={`All ${PERMIAN_STRATA_ERAS.length} Utah Permian–Triassic rock formations & wetlands discovered.`}
              currentEraId={currentPermianEraId}
              discoveredEraIds={discoveredPermianEras ?? new Set<string>(['cedar_mesa'])}
              collectedSpecimenIds={collectedPermianSpecimens ?? new Set<string>()}
              bearingHint={permianBearingHint}
              bannerEra={bannerEra}
              hammerToast={hammerToast}
              isZenMode={isZenMode}
            />
          ) : isLostBasin ? (
            <div className="flex flex-col gap-1.5 min-w-0">
              {!isZenMode && (
                <AlbertaHorizonSwitcher
                  variant="compact"
                  activeHorizon={activeAlbertaHorizon ?? getActiveAlbertaHorizon()}
                  kpgAshCoalEnabled={kpgAshCoalEnabled ?? getKpgAshCoalEnabled()}
                  onSelectHorizon={(id) => onSelectAlbertaHorizon?.(id)}
                  onToggleKpgAshCoal={() => onToggleKpgAshCoal?.()}
                />
              )}
              <EraDiscoveryHUD
                eras={ALBERTA_STRATA_ERAS}
                title={`Alberta Strata (${(discoveredAlbertaEras?.size ?? 1)}/7 Eras Found)`}
                allFoundMessage="All 7 Alberta geological formations discovered."
                currentEraId={currentAlbertaEraId}
                discoveredEraIds={discoveredAlbertaEras ?? new Set<string>(['horseshoe_canyon'])}
                collectedSpecimenIds={collectedAlbertaSpecimens ?? new Set<string>()}
                bearingHint={albertaBearingHint}
                bannerEra={bannerEra}
                hammerToast={hammerToast}
                isZenMode={isZenMode}
              />
            </div>
          ) : (
            !isZenMode && (
              <div className="flex flex-col gap-1.5 max-w-[350px]">
                {isInCanadianMultiHorizonZone && (
                  <div className="pointer-events-auto bg-[#0b131d]/92 backdrop-blur-md border border-teal-400/45 px-2 py-1 rounded-lg shadow-lg flex items-center gap-1.5 w-fit">
                    <span className="text-[9.5px] font-mono uppercase tracking-wider text-teal-300 flex items-center gap-1 shrink-0">
                      <Layers className="w-3 h-3" />
                      <span>Strata:</span>
                    </span>
                    {SITE_STRATA_HORIZON_ORDER.map((hId) => {
                      const meta = SITE_STRATA_HORIZON_META[hId];
                      const active = activeSiteHorizon === hId;
                      return (
                        <button
                          key={hId}
                          onClick={() => setActiveSiteStrataHorizon(hId)}
                          title={`${meta.pillLabel} · ${meta.subtitle}`}
                          className={`px-1.5 py-0.5 rounded text-[9.5px] font-mono font-bold cursor-pointer transition-colors whitespace-nowrap ${
                            active
                              ? 'text-black shadow-sm'
                              : 'bg-white/5 hover:bg-white/15 text-stone-200'
                          }`}
                          style={active ? { backgroundColor: meta.accentHex } : undefined}
                        >
                          {meta.shortLabel}
                        </button>
                      );
                    })}
                  </div>
                )}
                {arrivalPhase !== 'hidden' && (
                  <div
                    className={`bg-[#0b0908]/94 backdrop-blur-md border border-white/15 px-2.5 py-1.5 rounded-lg text-[10.5px] font-mono text-stone-200 shadow-lg pointer-events-none transition-all duration-500 ${
                      arrivalPhase === 'fading' ? 'opacity-0 -translate-y-1' : 'opacity-100 translate-y-0'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-0.5">
                      <span className="font-bold text-white" style={{ color: eraSpec.accentHex }}>
                        {eraSpec.paleoGeographyBadge ?? eraSpec.eraLabel}
                      </span>
                      <span className="text-[9.5px] text-emerald-300 shrink-0">
                        {eraSpec.id === 'eromanga_winton'
                          ? getActiveEromangaSliceSpec().shortLabel
                          : eraSpec.id === 'zealandia'
                            ? getActiveZealandiaSliceSpec().shortLabel
                            : eraSpec.paleoFloodOffsetM > 0
                              ? `+${eraSpec.paleoFloodOffsetM}m Paleo Sea`
                              : '1:1 Relief'}
                      </span>
                    </div>
                    <div className="text-[10px] text-stone-300 leading-snug">
                      {eraSpec.id === 'zealandia'
                        ? getActiveZealandiaSliceSpec().summary
                        : eraSpec.paleoReconstructionNote}
                    </div>
                  </div>
                )}
                {hammerToast && (
                  <div className="bg-[#1b150e]/95 border border-amber-400/60 px-2.5 py-1.5 rounded-lg text-xs font-mono text-amber-200 shadow-xl">
                    <div className="font-bold text-amber-300">
                      {hammerToast.alreadyCollected ? 'Outcrop Re-sampled' : 'Specimen Excavated'} (+{hammerToast.xp} XP)
                    </div>
                    <div className="text-[10.5px] text-stone-200">{hammerToast.specimenName}</div>
                  </div>
                )}
              </div>
            )
          )}
        </div>

        {/* Top-Right: Slim 1:1 GPS Coordinates, Active Beacon & Collapsible Quests */}
        {!isZenMode && (
          <div className="sm:ml-auto flex flex-col items-start sm:items-end gap-1.5 min-w-0 w-full sm:w-auto sm:max-w-[38%] shrink-0">
            <div className="flex flex-wrap items-center justify-start sm:justify-end gap-x-1.5 gap-y-0.5 bg-[#0c1014]/92 border border-white/15 px-2.5 py-1 min-h-9 h-auto rounded-lg text-[10.5px] font-mono text-stone-100 pointer-events-auto shadow-lg max-w-full">
              {inputGlyph !== 'keyboard' && (
                <>
                  <span className="px-1.5 py-0.5 rounded bg-emerald-950/90 border border-emerald-400/50 text-emerald-300 text-[9.5px] font-bold uppercase">
                    {inputGlyph === 'playstation' ? 'PS PAD' : 'XBOX PAD'}
                  </span>
                  <span className="text-white/25">|</span>
                </>
              )}
              <div className="flex items-center gap-1 text-[#f4a261] whitespace-nowrap">
                <Compass className="w-3.5 h-3.5 shrink-0" />
                <span className="font-bold">{playerHeadingCardinal} {playerHeadingDeg}°</span>
              </div>
              <span className="text-white/25">|</span>
              <div className="tabular-nums whitespace-nowrap">
                {Math.abs(playerGPS.lat).toFixed(4)}°{playerGPS.lat >= 0 ? 'N' : 'S'}{' '}
                {Math.abs(playerGPS.lon).toFixed(4)}°{playerGPS.lon >= 0 ? 'E' : 'W'}
              </div>
              <span className="text-white/25">|</span>
              <div className="text-amber-300 font-bold tabular-nums whitespace-nowrap">{Math.round(playerElevationASL)}m ASL</div>
            </div>

            {/* Active Survey Beacon Distance Indicator */}
            {activeBeacon && beaconDistanceM !== null && (
              <div className="flex items-center gap-1.5 bg-[#1c1310]/95 border border-[#e76f51]/60 px-2.5 py-0.5 rounded-md text-[10.5px] font-mono text-[#f4a261] pointer-events-auto max-w-full">
                <MapPin className="w-3 h-3 text-[#e76f51] shrink-0" />
                <span className="font-bold text-white truncate">{activeBeacon.name}:</span>
                <span className="tabular-nums whitespace-nowrap">{beaconDistanceM} m</span>
              </div>
            )}

            <div className="text-[10px] font-mono text-stone-300 bg-[#100e0c]/88 px-2 py-0.5 rounded border border-white/10 max-w-full truncate">
              Sector: {nearestLocality}
            </div>

            {/* Nearby Interact / Outcrop Prompt docked cleanly under Sector in upper-right */}
            {!isScanning && (nearbyInteractPrompt || nearbyVehiclePrompt) && (
              <div className="max-w-[360px] sm:max-w-[460px] bg-[#12100e]/92 border border-[#d48b28]/80 px-2.5 py-1 rounded-md text-[10.5px] font-bold text-white font-['Chakra_Petch'] uppercase tracking-wide shadow-lg flex items-start gap-1.5">
                <span className="text-[#f4a261] shrink-0 leading-snug">
                  {inputGlyph === 'playstation' ? '[□]' : inputGlyph === 'xbox' ? '[X]' : '▸'}
                </span>
                <span className="whitespace-normal leading-snug">{nearbyInteractPrompt || nearbyVehiclePrompt}</span>
              </div>
            )}

            {/* Compact Collapsible Per-Map Expedition Quests Tracker (Collapsed by Default) */}
            {activeWorldQuests.length > 0 && (
              <div
                className={`bg-[#100e0c]/92 border border-amber-400/30 rounded-lg pointer-events-auto shadow-lg transition-all max-w-full ${
                  isQuestTrackerExpanded ? 'w-[220px] p-1.5' : 'w-fit px-2 py-0.5'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <button
                    onClick={() => setIsQuestTrackerExpanded((v) => !v)}
                    className="flex items-center gap-1 text-[10px] font-mono font-bold uppercase tracking-wider text-amber-300 hover:text-amber-200 cursor-pointer whitespace-nowrap"
                    title="Expand / Collapse Active Quests"
                  >
                    <ScrollText className="w-3 h-3" />
                    <span>[Q] Quests {completedWorldQuestCount}/{activeWorldQuests.length}</span>
                    {isQuestTrackerExpanded ? (
                      <ChevronUp className="w-3 h-3 text-stone-400 ml-0.5" />
                    ) : (
                      <ChevronDown className="w-3 h-3 text-stone-400 ml-0.5" />
                    )}
                  </button>
                </div>
                {isQuestTrackerExpanded && (
                  <div className="mt-1.5 flex flex-col gap-1.5">
                    {activeWorldQuests.map((q) => {
                      const done = questProgress.completedQuestIds.includes(q.id);
                      const cur = Math.min(q.targetCount, questProgress.progressByQuestId[q.id] ?? 0);
                      const pct = Math.round((cur / Math.max(1, q.targetCount)) * 100);
                      return (
                        <div
                          key={q.id}
                          onClick={() => onOpenQuestLog?.()}
                          className="cursor-pointer rounded px-1.5 py-1 bg-black/35 border border-white/5 hover:border-amber-400/35 transition-colors"
                        >
                          <div className="flex items-center justify-between gap-1.5 text-[10px] font-mono">
                            <span className={`truncate ${done ? 'text-emerald-300 line-through' : 'text-stone-200'}`}>
                              {q.title}
                            </span>
                            <span className={`shrink-0 tabular-nums ${done ? 'text-emerald-400 font-bold' : 'text-amber-300'}`}>
                              {done ? 'DONE' : `${cur}/${q.targetCount}`}
                            </span>
                          </div>
                          <div className="w-full h-1 bg-stone-800 rounded-full overflow-hidden mt-1">
                            <div
                              style={{ width: `${pct}%` }}
                              className={`h-full transition-all duration-200 ${done ? 'bg-emerald-400' : 'bg-amber-400'}`}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* BETA v1.2 Compact Corner Seismic & Acoustic Sonar Ring (<= 90m) */}
            {sonarTelemetry?.active && !activeVehicle && (() => {
              const rad = (playerHeadingDeg * Math.PI) / 180;
              const cosH = Math.cos(rad);
              const sinH = Math.sin(rad);
              return (
                <div className="bg-[#081214]/92 border border-cyan-400/45 rounded-xl p-1.5 shadow-lg pointer-events-auto flex items-center gap-2">
                  <svg width="76" height="76" viewBox="0 0 76 76" className="shrink-0">
                    <circle cx="38" cy="38" r="35" fill="#041012" stroke="#22d3ee" strokeOpacity="0.45" strokeWidth="1.2" />
                    <circle cx="38" cy="38" r="23" fill="none" stroke="#22d3ee" strokeOpacity="0.22" strokeWidth="1" strokeDasharray="2 2" />
                    <circle cx="38" cy="38" r="11" fill="none" stroke="#22d3ee" strokeOpacity="0.18" strokeWidth="1" />
                    <line x1="38" y1="3" x2="38" y2="73" stroke="#22d3ee" strokeOpacity="0.16" strokeWidth="1" />
                    <line x1="3" y1="38" x2="73" y2="38" stroke="#22d3ee" strokeOpacity="0.16" strokeWidth="1" />
                    <polygon points="38,34 35,41 41,41" fill="#f4a261" />
                    {sonarTelemetry.contacts.map((c, i) => {
                      const localRight = c.dx * cosH + c.dz * sinH;
                      const localFwd = c.dx * sinH - c.dz * cosH;
                      const dist = Math.hypot(localRight, localFwd);
                      const scale = dist > 90 ? 31 / dist : 31 / 90;
                      const bx = 38 + localRight * scale;
                      const by = 38 - localFwd * scale;
                      const color =
                        c.kind === 'predator'
                          ? '#f43f5e'
                          : c.kind === 'rare'
                            ? '#fbbf24'
                            : '#22d3ee';
                      return (
                        <circle
                          key={`${c.kind}_${i}`}
                          cx={bx}
                          cy={by}
                          r={c.kind === 'predator' ? 3 : 2.4}
                          fill={color}
                          stroke="#041012"
                          strokeWidth="0.7"
                        />
                      );
                    })}
                  </svg>
                  <div className="flex flex-col gap-0.5 text-[9px] font-mono pr-1 min-w-[78px]">
                    <div className="text-cyan-300 font-bold uppercase tracking-wider">Sonar 90m</div>
                    <div className="text-rose-300">● Predators</div>
                    <div className="text-amber-300">● Rare Finds</div>
                    <div className="text-cyan-200">● Nests</div>
                    {sonarTelemetry.stormWarning && (
                      <div className="text-amber-200 font-bold uppercase tracking-wider mt-0.5">
                        ! Storm Front
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}
          </div>
        )}
      </div>

      {/* Tranq Rifle Precision ADS Scope Overlay (Right-Click Zoom, zero backdrop-blur) */}
      {tranqAdsActive && !activeVehicle && !buildHud?.isBuildMode && (
        <div
          className="fixed inset-0 pointer-events-none z-25 flex items-center justify-center"
          style={{
            background:
              'radial-gradient(circle at center, rgba(0,0,0,0) 24%, rgba(6,10,12,0.52) 48%, rgba(4,6,8,0.88) 72%)',
          }}
        >
          <div className="relative w-56 h-56 rounded-full border border-cyan-400/55 flex items-center justify-center">
            <div className="absolute inset-x-3 h-[1px] bg-cyan-400/45" />
            <div className="absolute inset-y-3 w-[1px] bg-cyan-400/45" />
            <div
              className={`w-2 h-2 rounded-full border ${
                weaponInventory?.activeTranqTier === 'heavy'
                  ? 'bg-amber-300 border-amber-100'
                  : 'bg-cyan-300 border-cyan-100'
              }`}
            />
            <div className="absolute -bottom-7 px-2.5 py-0.5 rounded bg-[#0c1114]/95 border border-cyan-400/45 text-[10px] font-mono uppercase tracking-wider text-cyan-200">
              {weaponInventory?.activeTranqTier === 'heavy'
                ? `Heavy Amber Dart (${weaponInventory?.heavyTranqDarts ?? 0})`
                : `Std Cyan Dart (${weaponInventory?.tranqDarts ?? 0})`}{' '}
              · [LMB] Fire · [R] Tier
            </div>
          </div>
        </div>
      )}

      {/* ==========================================
          CENTER RETICLE & DIEGETIC BIO-SCANNER
      ========================================== */}
      <div className="relative flex flex-col items-center justify-center">
        {/* Bow Draw / Spear Throw Arc Crosshair + Stealth Crit Badge */}
        {!isScanning && !activeVehicle && !buildHud?.isBuildMode && (bowDrawCharge > 0.02 || spearAimCharge > 0.02) && (
          <div className="flex flex-col items-center gap-1.5">
            <div className="relative w-14 h-14 flex items-center justify-center">
              <svg className="w-full h-full -rotate-90">
                <circle cx="28" cy="28" r="20" stroke="#ffffff" strokeOpacity="0.22" strokeWidth="2" fill="none" />
                <circle
                  cx="28"
                  cy="28"
                  r="20"
                  stroke={bowDrawCharge > 0.02 ? '#f4a261' : '#38bdf8'}
                  strokeWidth="3"
                  fill="none"
                  strokeDasharray="126"
                  strokeDashoffset={126 - 126 * Math.max(bowDrawCharge, spearAimCharge)}
                  strokeLinecap="round"
                />
              </svg>
              <div className="absolute w-1.5 h-1.5 rounded-full bg-amber-300 shadow" />
            </div>
            <div className="text-[10px] font-mono uppercase tracking-wider px-2.5 py-0.5 rounded bg-[#0e1014]/85 border border-amber-400/35 text-amber-200">
              {bowDrawCharge > 0.02
                ? `Draw ${Math.round(bowDrawCharge * 100)}%`
                : `Throw ${Math.round(spearAimCharge * 100)}%`}
              {isCrouching ? ' · 1.5× STEALTH CRIT' : ''}
            </div>
          </div>
        )}

        {isScanning && (
          <div className="flex flex-col items-center gap-3">
            {/* Holographic Circular Scan Lock */}
            <div className="relative w-24 h-24 flex items-center justify-center">
              <svg className="w-full h-full -rotate-90">
                <circle
                  cx="48"
                  cy="48"
                  r="42"
                  stroke="#3e3428"
                  strokeWidth="3"
                  fill="none"
                  strokeOpacity="0.6"
                />
                <circle
                  cx="48"
                  cy="48"
                  r="42"
                  stroke="#00f5d4"
                  strokeWidth="3.5"
                  fill="none"
                  strokeDasharray="264"
                  strokeDashoffset={264 - 264 * scanProgress}
                  strokeLinecap="round"
                  className="transition-all duration-75"
                />
              </svg>
              <div className="absolute text-[11px] font-mono font-bold text-[#00f5d4]">
                {Math.round(scanProgress * 100)}%
              </div>
            </div>

            <div className="text-xs font-mono uppercase tracking-wider text-[#00f5d4] bg-[#100e0c]/90 px-3 py-1 rounded border border-[#00f5d4]/40">
              Holding Bio-Scanner Lock [E]
            </div>
          </div>
        )}

        {/* Live Bio-Scanner Target HP, Torpor Sedation & Stance Telemetry */}
        {scannerLockInfo && (
          <div className="mt-2 bg-[#12100e]/92 border border-[#00f5d4]/50 px-3.5 py-2 rounded-lg shadow-lg min-w-[248px]">
            <div className="flex items-center justify-between gap-3 text-[11px] font-mono">
              <span className="font-bold text-white truncate">
                {scannerLockInfo.customNickname
                  ? `"${scannerLockInfo.customNickname}" · ${scannerLockInfo.name}`
                  : scannerLockInfo.name}
              </span>
              <span className="text-[#00f5d4] font-semibold shrink-0">
                {scannerLockInfo.hp}/{scannerLockInfo.maxHp} HP
              </span>
            </div>
            <div className="w-full h-1.5 bg-black/70 rounded-sm overflow-hidden mt-1 border border-white/10">
              <div
                style={{
                  width: `${Math.max(0, Math.min(100, (scannerLockInfo.hp / Math.max(1, scannerLockInfo.maxHp)) * 100))}%`,
                }}
                className="h-full bg-gradient-to-r from-[#00b4d8] to-[#00f5d4] transition-all duration-100"
              />
            </div>
            {(scannerLockInfo.torpor > 0 || scannerLockInfo.isTranquilized) && (
              <div className="mt-1.5">
                <div className="flex items-center justify-between text-[9.5px] font-mono">
                  <span className={scannerLockInfo.isTranquilized ? 'text-sky-300 font-bold' : 'text-cyan-300'}>
                    {scannerLockInfo.isTranquilized ? 'TRANQUILIZED — [E] CAPTURE' : 'SEDATION / TORPOR'}
                  </span>
                  <span className="text-cyan-200 tabular-nums">
                    {scannerLockInfo.torpor}/{scannerLockInfo.maxTorpor}
                  </span>
                </div>
                <div className="w-full h-1.5 bg-black/70 rounded-sm overflow-hidden mt-0.5 border border-cyan-400/20">
                  <div
                    style={{
                      width: `${Math.max(0, Math.min(100, (scannerLockInfo.torpor / Math.max(1, scannerLockInfo.maxTorpor)) * 100))}%`,
                    }}
                    className="h-full bg-gradient-to-r from-cyan-500 to-sky-300 transition-all duration-100"
                  />
                </div>
              </div>
            )}
            {(scannerLockInfo.isArmored ||
              scannerLockInfo.isEnraged ||
              scannerLockInfo.isWindup ||
              scannerLockInfo.documentaryState) && (
              <div className="flex flex-wrap items-center gap-1 mt-1.5">
                {scannerLockInfo.isArmored && (
                  <span className="text-[9px] font-mono font-bold uppercase px-1.5 py-0.5 rounded bg-amber-950/90 text-amber-300 border border-amber-500/45">
                    ARMORED
                  </span>
                )}
                {scannerLockInfo.isEnraged && (
                  <span className="text-[9px] font-mono font-bold uppercase px-1.5 py-0.5 rounded bg-rose-950/90 text-rose-300 border border-rose-500/55">
                    ENRAGED
                  </span>
                )}
                {scannerLockInfo.isWindup && (
                  <span className="text-[9px] font-mono font-bold uppercase px-1.5 py-0.5 rounded bg-orange-950/90 text-orange-300 border border-orange-400/55">
                    WIND-UP {scannerLockInfo.windupType ? `· ${scannerLockInfo.windupType.replace('_', ' ')}` : ''}
                  </span>
                )}
                {scannerLockInfo.documentaryState && (
                  <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-emerald-950/85 text-emerald-300 border border-emerald-500/45">
                    {scannerLockInfo.documentaryState === 'brooding_nest'
                      ? 'Brooding Nest'
                      : scannerLockInfo.documentaryState === 'lookout_scan'
                        ? 'Sentinel Lookout'
                        : scannerLockInfo.documentaryState === 'cautious_crossing'
                          ? 'Cautious Crossing'
                          : scannerLockInfo.documentaryState === 'phalanx_defense'
                            ? 'Phalanx Defense'
                            : 'Courtship Display'}
                  </span>
                )}
              </div>
            )}
            <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-stone-300 mt-1">
              <span className="uppercase text-amber-300">{scannerLockInfo.aggroLabel}</span>
              <span className="text-stone-400 uppercase">
                {scannerLockInfo.weaponType.replace('_', ' ')}
              </span>
            </div>
          </div>
        )}

        {/* Scanned Species Popup Card */}
        {scannedTargetSpecies && (
          <div className="mt-4 bg-[#141210]/95 border border-[#d48b28] p-4 rounded-xl shadow-2xl max-w-sm pointer-events-auto flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-bold text-white font-['Chakra_Petch'] text-sm">
                {scannedTargetSpecies.name}
              </h3>
              <span className="text-[10px] font-mono tabular-nums text-emerald-400 bg-emerald-950/80 px-2 py-0.5 rounded border border-emerald-500/30 shrink-0">
                +
                {scannedTargetSpecies.rigTemplate === 'cynodont_mammaliaform' ||
                scannedTargetSpecies.rigTemplate === 'parareptile_micro' ||
                scannedTargetSpecies.rigTemplate === 'rhamphorhynchid_pterosaur' ||
                scannedTargetSpecies.rigTemplate === 'prehistoric_insect' ||
                scannedTargetSpecies.rigTemplate === 'prehistoric_arachnid'
                  ? 150
                  : 100}{' '}
                Research XP
              </span>
            </div>
            <div className="text-xs italic text-stone-400">{scannedTargetSpecies.scientificName}</div>
            <div className="text-xs text-stone-300 leading-snug">{scannedTargetSpecies.description}</div>
            <div className="flex flex-wrap gap-x-2 gap-y-1 text-[10px] font-mono text-amber-300 pt-1">
              <span>Length: {scannedTargetSpecies.lengthMeters}m</span>
              <span>·</span>
              <span>Diet: {scannedTargetSpecies.diet}</span>
              <span>·</span>
              <span>Clade: {scannedTargetSpecies.clade}</span>
              {scannedTargetSpecies.socialStructure && (
                <>
                  <span>·</span>
                  <span className="text-sky-300 capitalize">
                    Social: {scannedTargetSpecies.socialStructure}
                  </span>
                </>
              )}
            </div>
          </div>
        )}

        {/* Scanned Mud/Clay Footprint Trackway, Burrow, or 2026 Scavenged Carcass Readout */}
        {scannedTrackwayLabel && !scannedTargetSpecies && (
          <div className="mt-4 bg-[#141210]/95 border border-[#00f5d4]/70 px-4 py-2.5 rounded-xl shadow-2xl pointer-events-auto flex items-center gap-3">
            <Footprints className="w-4 h-4 text-[#00f5d4] shrink-0" />
            <div className="flex flex-col">
              <div className="text-xs font-bold text-white font-['Chakra_Petch'] tracking-wide">
                {scannedTrackwayLabel}
              </div>
              <div className="text-[10px] font-mono text-emerald-400 tabular-nums">
                {scannedTrackwayLabel.includes('Raking Raptor Tooth Marks')
                  ? '2026 UofA Scavenging Ecology Logged · +150 Research XP'
                  : scannedTrackwayLabel.startsWith('Downed Albertosaurus') ||
                      scannedTrackwayLabel.startsWith('Carcass')
                    ? 'Carcass Bio-Scanner Telemetry Active'
                    : scannedTrackwayLabel.startsWith('Sandstone Cliff Crevice')
                      ? scannedTrackwayLabel.includes('Occupied')
                        ? 'Cutler Micro-Reptile Refuge Logged · +150 Research XP'
                        : 'Cutler Sandstone Shelter Inspected'
                      : scannedTrackwayLabel.startsWith('Paleocene Root Burrow')
                        ? scannedTrackwayLabel.includes('Occupied')
                          ? 'Paleocene Mammal Refuge Logged · +150 Research XP'
                          : 'Paleocene Mammal Burrow Inspected'
                        : scannedTrackwayLabel.startsWith('Cynodont')
                          ? scannedTrackwayLabel.includes('Occupied')
                            ? 'Burrow Ecology Logged in Field Guide · +150 Research XP'
                            : 'Cynodont Shelter Inspected'
                          : 'Trackway Analyzed · +25 Tracking XP'}
              </div>
            </div>
          </div>
        )}

      </div>

      {/* Transient Chop / Stone-Chip / Build Action Toast (subtle bottom-right corner) */}
      {actionToast && (
        <div
          className={`fixed bottom-2.5 right-2.5 z-30 pointer-events-none px-2.5 py-1 rounded-lg text-[10.5px] font-mono font-semibold shadow-xl border ${
            actionToast.tone === 'timber'
              ? 'bg-[#1a130c]/95 border-[#d48b28]/70 text-amber-200'
              : actionToast.tone === 'stone'
                ? 'bg-[#151618]/95 border-stone-400/60 text-stone-100'
                : actionToast.tone === 'build'
                  ? 'bg-[#0e1914]/95 border-emerald-500/65 text-emerald-200'
                  : actionToast.tone === 'warn'
                    ? 'bg-[#1f1011]/95 border-rose-500/70 text-rose-200'
                    : 'bg-[#141210]/95 border-white/20 text-stone-200'
          }`}
        >
          {actionToast.text}
        </div>
      )}

      {/* ==========================================
          BOTTOM VEHICLE GAUGES, MERGED VITALS + HOTBAR & MICRO ACTION STRIP
      ========================================== */}
      <div className="flex flex-col items-center gap-1 max-w-full">
        
        {/* Slim Single-Line Active Vehicle Bar (Speed + Mini HP + Controls + Exit) */}
        {activeVehicle && (
          <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 max-w-[96vw] bg-[#0e1014]/92 border border-[#d48b28]/65 px-2.5 py-1 rounded-lg pointer-events-auto shadow-xl text-[11px] font-mono">
            <div className="flex items-center gap-1.5 text-[#d48b28] shrink-0">
              <Gauge className="w-3.5 h-3.5 shrink-0" />
              <span className="font-bold font-['Chakra_Petch'] uppercase tracking-wide">
                {activeVehicle.name}
              </span>
            </div>

            <div className="flex items-baseline gap-1 text-white tabular-nums border-l border-white/12 pl-2.5 shrink-0">
              <span className={`text-sm font-bold ${activeVehicle.isTurbo ? 'text-amber-300' : 'text-white'}`}>
                {activeVehicle.speedKmh}
              </span>
              <span className="text-[10px] text-stone-400">km/h</span>
              {activeVehicle.isTurbo && (
                <span className="ml-0.5 text-[9.5px] font-bold text-amber-300 uppercase tracking-wider">
                  BOOST
                </span>
              )}
            </div>

            {!isZenMode && (
              <div className="flex items-center gap-1.5 border-l border-white/12 pl-2.5 tabular-nums shrink-0">
                <span className="text-[10px] text-stone-400 font-semibold">HP</span>
                <div className="w-14 h-1.5 bg-[#12100e] rounded-full overflow-hidden border border-white/15">
                  <div
                    style={{ width: `${healthPct}%` }}
                    className={`h-full bg-gradient-to-r ${healthBarGradient} transition-all duration-100`}
                  />
                </div>
                <span className={`text-[10px] font-semibold ${healthPct <= 30 ? 'text-rose-400' : 'text-stone-200'}`}>
                  {Math.round(healthPct)}%
                </span>
                {thermalStatus?.warmthSource === 'vehicle' && thermalStatus.tempC < 4 && (
                  <span className="flex items-center gap-0.5 text-[9.5px] text-emerald-300 font-bold ml-1" title="Vehicle Cabin Warmth">
                    <Flame className="w-3 h-3 text-emerald-400" />
                    WARM
                  </span>
                )}
              </div>
            )}

            <div className="hidden lg:flex items-center text-[10px] text-stone-300 border-l border-white/12 pl-2.5 whitespace-nowrap">
              {activeVehicle.type === 'bush_plane' ? (
                <span>[W/S] Throttle · [A/D] Bank · [Space] Climb · [Ctrl] Descend · [Shift] Turbo</span>
              ) : activeVehicle.type === 'bush_helicopter' ? (
                <span>[W/S/A/D] Tilt · [Q/E] Yaw · [Space] Ascend · [Shift] Descend</span>
              ) : activeVehicle.type === 'expedition_skiff' ? (
                <span>[W/S] Throttle · [A/D] Steer · [Space] Anchor · [Shift] Planing · [I] Trunk</span>
              ) : (
                <span>[W/S] Drive · [A/D] Steer · [Space] Brake · [Shift] Boost · [I] Trunk</span>
              )}
            </div>

            {activeVehicle.type === 'expedition_skiff' && (
              <button
                onClick={onToggleSkiffAnchor}
                className={`flex items-center gap-1 px-2 py-0.5 rounded border text-[10.5px] font-bold cursor-pointer transition-colors shrink-0 ${
                  activeVehicle.isAnchored
                    ? 'bg-cyan-900/80 border-cyan-400/70 text-cyan-200'
                    : 'bg-stone-800/85 hover:bg-stone-700 border-white/15 text-stone-200'
                }`}
                title="Drop or Raise Dive Anchor ([Space])"
              >
                <Anchor className="w-3 h-3" />
                <span>{activeVehicle.isAnchored ? 'ANCHORED' : '[Space] Anchor'}</span>
              </button>
            )}

            <button
              onClick={onOpenVehicleTrunk}
              className="flex items-center gap-1 px-2 py-0.5 rounded bg-stone-800/85 hover:bg-stone-700 border border-white/15 text-amber-200 text-[10.5px] font-bold cursor-pointer shrink-0 whitespace-nowrap"
              title="Open Vehicle Cargo Trunk ([I])"
            >
              <Package className="w-3 h-3" />
              <span>[I] Trunk</span>
            </button>

            <div className="text-[10.5px] font-bold text-[#f4a261] bg-stone-800/85 px-2 py-0.5 rounded border border-white/10 shrink-0 whitespace-nowrap">
              [V] Exit
            </div>
          </div>
        )}

        {/* Water Swimming / Diving Controls Hint */}
        {isSwimming && !activeVehicle && !isZenMode && (
          <div className="flex items-center gap-2 bg-[#0a1e28]/92 border border-cyan-500/45 px-2.5 py-0.5 rounded-md text-[10px] font-mono text-cyan-200 shadow-lg">
            <span className="font-bold text-cyan-300 uppercase tracking-wider">
              {isUnderwater ? 'DIVING' : 'SWIMMING'}
            </span>
            <span className="text-cyan-500/50">|</span>
            <span>[Space] Up · [Ctrl] Dive · [Shift] Fast</span>
          </div>
        )}

        {/* Stealth Crouch Badge */}
        {isCrouching && !isSwimming && !activeVehicle && !isZenMode && (
          <div className="bg-[#0e1014]/88 border border-amber-400/35 px-2.5 py-0.5 rounded-md text-[10px] font-mono uppercase tracking-wider text-amber-200 shadow">
            CROUCH · 1.5× STEALTH CRIT
          </div>
        )}

        {/* Slim Compact Health & Stamina Micro-Bar when in Build Mode */}
        {!isZenMode && !activeVehicle && buildHud?.isBuildMode && (
          <div className="flex items-center gap-3 bg-[#100e0c]/92 border border-white/15 px-3 py-1 rounded-lg text-[10px] font-mono">
            <div className="flex items-center gap-1.5">
              <span className="text-stone-300 font-semibold">HP</span>
              <div className="w-24 h-1.5 bg-[#12100e] rounded-full overflow-hidden border border-white/15">
                <div style={{ width: `${healthPct}%` }} className={`h-full bg-gradient-to-r ${healthBarGradient}`} />
              </div>
              <span className="tabular-nums text-white">{Math.round(healthPct)}%</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-stone-300 font-semibold">STM</span>
              <div className="w-24 h-1.5 bg-[#12100e] rounded-full overflow-hidden border border-white/15">
                <div
                  style={{ width: `${(stamina / maxStamina) * 100}%` }}
                  className={`h-full ${
                    thermalStatus?.isChilled
                      ? 'bg-gradient-to-r from-sky-600 to-cyan-300'
                      : 'bg-gradient-to-r from-[#d48b28] to-[#f4a261]'
                  }`}
                />
              </div>
              <span className="tabular-nums text-stone-200">{Math.round((stamina / maxStamina) * 100)}%</span>
            </div>
          </div>
        )}

        {/* Quick Primitive Weapons Crafting Strip ([K] or via Build HUD tab) */}
        {!activeVehicle && !isZenMode && isWeaponCraftOpen && (
          <div className="w-full max-w-3xl bg-[#111014]/94 border border-[#d48b28]/60 rounded-2xl px-3.5 py-2.5 shadow-2xl pointer-events-auto flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
              <div className="flex items-center gap-2">
                <Swords className="w-3.5 h-3.5 text-[#f4a261]" />
                <span className="font-['Chakra_Petch'] font-bold uppercase tracking-wider text-xs text-[#fdf0d5]">
                  Primitive Weapons Workbench
                </span>
              </div>
              <div className="flex items-center gap-2.5 tabular-nums">
                <span className="text-amber-300">Timber {timberCount}</span>
                <span className="text-stone-600">·</span>
                <span className="text-stone-300">Stone {stoneCount}</span>
                <span className="text-stone-600">·</span>
                <span className="text-yellow-200 flex items-center gap-1">
                  <Feather className="w-3 h-3 text-yellow-300" />
                  Feathers {weaponInventory?.feathers ?? 0}
                </span>
                <button
                  onClick={onToggleWeaponCraft}
                  className="ml-1 px-2 py-0.5 rounded bg-stone-800 hover:bg-stone-700 text-stone-200 border border-white/10 cursor-pointer"
                >
                  [K] Close
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {PRIMITIVE_WEAPON_RECIPES.map((rec) => {
                const fCost = rec.featherCost ?? 0;
                const alreadyOwnedBow = rec.id === 'wood_bow' && !!weaponInventory?.hasWoodBow;
                const canAfford =
                  !!buildHud?.freeBuild ||
                  (timberCount >= rec.timberCost &&
                    stoneCount >= rec.stoneCost &&
                    (weaponInventory?.feathers ?? 0) >= fCost);
                return (
                  <button
                    key={rec.id}
                    disabled={alreadyOwnedBow}
                    onClick={() => onCraftWeapon?.(rec.id)}
                    title={rec.description}
                    className={`px-2 py-1.5 rounded-lg border text-left transition-colors flex flex-col justify-between min-h-[54px] ${
                      alreadyOwnedBow
                        ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-300 cursor-default'
                        : canAfford
                          ? 'bg-[#1a1613] hover:bg-[#2a221c] border-[#d48b28]/45 text-[#fdf0d5] cursor-pointer'
                          : 'bg-[#151210] border-rose-900/40 text-stone-300 cursor-pointer'
                    }`}
                  >
                    <div className="text-[10px] font-['Chakra_Petch'] font-bold leading-tight">
                      {rec.shortName}
                    </div>
                    <div className="flex items-center justify-between text-[9px] font-mono mt-1">
                      <span className={alreadyOwnedBow ? 'text-emerald-400' : canAfford ? 'text-amber-300' : 'text-rose-400'}>
                        {alreadyOwnedBow
                          ? 'OWNED'
                          : `${rec.timberCost}W${rec.stoneCost > 0 ? ` ${rec.stoneCost}S` : ''}${fCost > 0 ? ` ${fCost}F` : ''}`}
                      </span>
                      <span className="text-stone-400">{rec.yieldLabel}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Slim Single-Row 4-Tab Easy Build Mode Palette ([B]) */}
        {!activeVehicle && !isZenMode && buildHud?.isBuildMode && (() => {
          const selDef = BUILD_PIECES[buildHud.selectedPieceIndex] ?? BUILD_PIECES[0];
          const preview = buildHud.preview;
          const activeTier = buildHud.materialTier ?? 'timber';

          const structureIds = new Set([
            'timber_foundation',
            'stone_foundation',
            'log_wall',
            'doorway',
            'window_wall',
            'stairs_ramp',
          ]);
          const roofIds = new Set([
            'sloped_roof',
            'flat_deck_roof',
            'roof_gable_ridge',
            'porch_railing',
            'chimney_vent',
            'wall_lantern',
          ]);
          const dockParkIds = new Set([
            'floating_pontoon',
            'pier_piling_ramp',
            'skiff_mooring_post',
            'woven_fish_trap',
            'iron_reef_trap',
            'perimeter_fence',
            'double_paddock_gate',
            'observation_deck',
            'vehicle_garage_pad',
          ]);
          const filteredEntries = BUILD_PIECES.map((piece, idx) => ({ piece, idx })).filter(({ piece }) => {
            if (buildCategoryTab === 'structure') return structureIds.has(piece.id);
            if (buildCategoryTab === 'roof') return roofIds.has(piece.id);
            if (buildCategoryTab === 'docks') return dockParkIds.has(piece.id);
            if (buildCategoryTab === 'storage') return piece.category === 'storage';
            if (buildCategoryTab === 'farming') return piece.category === 'farming';
            if (buildCategoryTab === 'power') return piece.category === 'power';
            if (buildCategoryTab === 'fort') return piece.category === 'fort';
            if (buildCategoryTab === 'castle') return piece.category === 'castle';
            if (buildCategoryTab === 'defense') return piece.category === 'defense';
            if (buildCategoryTab === 'decor') return piece.category === 'decor';
            return (
              !structureIds.has(piece.id) &&
              !roofIds.has(piece.id) &&
              !dockParkIds.has(piece.id) &&
              piece.category !== 'storage' &&
              piece.category !== 'farming' &&
              piece.category !== 'power' &&
              piece.category !== 'fort' &&
              piece.category !== 'castle' &&
              piece.category !== 'defense' &&
              piece.category !== 'decor'
            );
          });

          return (
            <div className="w-full max-w-4xl bg-[#0b0908]/95 backdrop-blur-md border border-[#d48b28]/65 rounded-xl px-3 py-1.5 shadow-2xl pointer-events-auto flex flex-col gap-1">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-mono">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="font-['Chakra_Petch'] font-bold uppercase tracking-wider text-[11px] text-[#fdf0d5] whitespace-nowrap">
                    Build · {selDef.shortName}
                  </span>
                  <span className="text-stone-600">|</span>
                  <span
                    className={`truncate font-semibold ${
                      preview.valid ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {preview.valid
                      ? preview.snapLabel || 'Ready to Place'
                      : preview.reason || 'Obstructed'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1 shrink-0">
                  <span className="text-amber-300 tabular-nums">W:{timberCount}</span>
                  <span className="text-amber-200/90 tabular-nums">Stk:{stickCount}</span>
                  <span className="text-stone-300 tabular-nums mr-1">S:{stoneCount}</span>

                  <button
                    onClick={onCycleBuildTier}
                    className="px-1.5 py-0.5 rounded bg-cyan-950/75 hover:bg-cyan-900/75 text-cyan-200 border border-cyan-500/45 flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    title="Cycle Structural Material Tier ([T])"
                  >
                    <Shield className="w-3 h-3 text-cyan-300" />
                    <span>[T] {MATERIAL_TIER_LABELS[activeTier]}</span>
                  </button>

                  <button
                    onClick={onUndoBuild}
                    className="px-1.5 py-0.5 rounded bg-stone-800/90 hover:bg-stone-700 text-amber-200 border border-white/10 flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    title="Undo Last Build ([Z])"
                  >
                    <Undo2 className="w-3 h-3 text-amber-300" />
                    <span>[Z]</span>
                  </button>

                  <button
                    onClick={onRotateBuildPiece}
                    className="px-1.5 py-0.5 rounded bg-stone-800/90 hover:bg-stone-700 text-stone-200 border border-white/10 flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    title="Rotate 90° ([R])"
                  >
                    <RotateCw className="w-3 h-3 text-[#f4a261]" />
                    <span>[R]</span>
                  </button>

                  <button
                    onClick={onToggleFreeBuild}
                    className={`px-1.5 py-0.5 rounded border font-bold cursor-pointer whitespace-nowrap transition-colors ${
                      buildHud.freeBuild
                        ? 'bg-emerald-900/75 border-emerald-400/70 text-emerald-200'
                        : 'bg-stone-800/90 hover:bg-stone-700 border-white/15 text-stone-200'
                    }`}
                    title="Toggle Free Build / Survival Cost ([Tab])"
                  >
                    [Tab] {buildHud.freeBuild ? 'Free' : 'Cost'}
                  </button>

                  <button
                    onClick={onToggleBuildMode}
                    className="px-1.5 py-0.5 rounded bg-stone-800/90 hover:bg-stone-700 text-stone-300 border border-white/10 cursor-pointer whitespace-nowrap"
                  >
                    [B] Exit
                  </button>
                </div>
              </div>

              {/* Compact Category Tabs + Docked Micro HP/STM */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono">
                <div className="flex flex-wrap items-center gap-1">
                  {(
                    [
                      { id: 'structure', label: 'Structure' },
                      { id: 'roof', label: 'Roof & Frame' },
                      { id: 'docks', label: 'Docks & Park' },
                      { id: 'stations', label: 'Stations' },
                      { id: 'storage', label: 'Storage' },
                      { id: 'farming', label: 'Farming' },
                      { id: 'power', label: 'Power & Lights' },
                      { id: 'fort', label: 'Fort' },
                      { id: 'castle', label: 'Castle & Chapel' },
                      { id: 'defense', label: 'Defense' },
                      { id: 'decor', label: 'Decor' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setBuildCategoryTab(tab.id)}
                      className={`px-2 py-0.5 rounded border transition-colors cursor-pointer whitespace-nowrap ${
                        buildCategoryTab === tab.id
                          ? 'bg-[#d48b28]/25 border-[#d48b28] text-[#fdf0d5] font-bold'
                          : 'bg-stone-900/70 border-white/10 text-stone-400 hover:text-stone-200'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2 text-[9.5px] text-stone-400 tabular-nums">
                  <span className="text-amber-300/90">[RMB/X] Pick Up</span>
                  <span>·</span>
                  <span>HP {Math.round(healthPct)}%</span>
                  <span className="text-stone-300">{buildHud.placedCount} placed</span>
                </div>
              </div>

              {/* Single-Row Slim Piece Strip (Clean 1–9 Hotkeys Per Tab) */}
              <div className="flex items-stretch gap-1 overflow-x-auto pb-0.5">
                {filteredEntries.map(({ piece, idx }, tabPos) => {
                  const selected = idx === buildHud.selectedPieceIndex;
                  const kitQty = craftedKits[piece.id] ?? 0;
                  const canAfford =
                    buildHud.freeBuild ||
                    kitQty > 0 ||
                    (timberCount >= piece.timberCost && stoneCount >= piece.stoneCost);
                  const hotkey = `${tabPos + 1}`;
                  return (
                    <button
                      key={piece.id}
                      onClick={() => onSelectBuildPiece?.(idx)}
                      title={`${piece.name} — ${piece.description}`}
                      className={`flex-1 min-w-[88px] px-1.5 py-1 rounded-lg border text-left transition-colors cursor-pointer flex flex-col justify-between ${
                        selected
                          ? 'bg-[#d48b28]/25 border-[#d48b28] text-[#fdf0d5]'
                          : canAfford
                            ? 'bg-[#1a1613] hover:bg-[#241e19] border-white/10 text-stone-300'
                            : 'bg-[#161210] border-rose-900/40 text-stone-300'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[8.5px] font-mono">
                        <span className={selected ? 'text-[#f4a261] font-bold' : 'text-stone-300'}>
                          {hotkey}
                        </span>
                        <span
                          className={`tabular-nums ${
                            buildHud.freeBuild
                              ? 'text-emerald-400'
                              : kitQty > 0
                                ? 'text-amber-300 font-bold'
                                : canAfford
                                  ? 'text-stone-400'
                                  : 'text-rose-400'
                          }`}
                        >
                          {buildHud.freeBuild
                            ? 'FREE'
                            : kitQty > 0
                              ? `KIT ×${kitQty}`
                              : `${piece.timberCost > 0 ? `${piece.timberCost}W` : ''}${piece.timberCost > 0 && piece.stoneCost > 0 ? ' ' : ''}${piece.stoneCost > 0 ? `${piece.stoneCost}S` : ''}`}
                        </span>
                      </div>
                      <div className="text-[9.5px] font-['Chakra_Petch'] font-bold leading-tight truncate">
                        {piece.shortName}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })()}

        {/* Unified Compact Bottom Dock: Slim 6px Health/Stamina Strip + Compact Hotbar */}
        {!activeVehicle && !isZenMode && !buildHud?.isBuildMode && (() => {
          const inv = weaponInventory;
          const isSpearSelected =
            activeTool === 'wood_spear' ||
            activeTool === 'stone_spear' ||
            activeTool === 'ore_hunting_pike' ||
            activeTool === 'crystal_desert_halberd';
          const spearIsHalberd =
            activeTool === 'crystal_desert_halberd' || (!isSpearSelected && !!inv?.hasCrystalHalberd);
          const spearIsPike =
            !spearIsHalberd && (activeTool === 'ore_hunting_pike' || (!isSpearSelected && !!inv?.hasOrePike));
          const spearIsStone =
            !spearIsHalberd &&
            !spearIsPike &&
            (activeTool === 'stone_spear' || (!isSpearSelected && (inv?.stoneSpears ?? 0) > 0));
          const spearLabel = spearIsHalberd
            ? 'Crystal Halberd'
            : spearIsPike
              ? 'Hunting Pike'
              : spearIsStone
                ? 'Flint Spear'
                : 'Wood Spear';
          const spearCount = spearIsStone ? (inv?.stoneSpears ?? 0) : (inv?.woodSpears ?? 1);
          const pickaxeTier = inv?.pickaxeTier ?? 1;
          const arrowTier = inv?.activeArrowTier ?? 'wood';
          const arrowCount =
            arrowTier === 'ore'
              ? (inv?.oreArrows ?? 0)
              : arrowTier === 'fletched_stone'
                ? (inv?.fletchedStoneArrows ?? 0)
                : arrowTier === 'stone'
                  ? (inv?.stoneArrows ?? 0)
                  : (inv?.woodArrows ?? 0);
          const arrowBadge =
            arrowTier === 'ore'
              ? 'ORE'
              : arrowTier === 'fletched_stone'
                ? 'FLT'
                : arrowTier === 'stone'
                  ? 'FLN'
                  : 'WD';
          const staminaPct = Math.max(0, Math.min(100, (stamina / Math.max(1, maxStamina)) * 100));

          return (
            <div className="w-full sm:w-auto max-w-full flex flex-col items-center gap-1 bg-[#0b0908]/94 border border-[#3e3428] px-2 py-1 rounded-lg pointer-events-auto shadow-xl">
              {/* Integrated Slim 6px Health / Stamina (+ conditional Oxygen) Strip */}
              <div className="w-full flex flex-wrap items-center gap-x-3 gap-y-1 px-1 text-[9.5px] font-mono">
                <div className="flex-1 flex items-center gap-1.5 min-w-[110px]">
                  <span className="text-stone-300 font-bold shrink-0">
                    HP{isHealingAtCamp ? ' +CAMP' : ''}
                  </span>
                  <div className="flex-1 h-1.5 bg-[#090807] rounded-full overflow-hidden border border-white/15">
                    <div
                      style={{ width: `${healthPct}%` }}
                      className={`h-full bg-gradient-to-r ${healthBarGradient} transition-all duration-100`}
                    />
                  </div>
                  <span className={`tabular-nums font-bold shrink-0 ${healthPct <= 30 ? 'text-rose-400' : 'text-stone-100'}`}>
                    {Math.round(healthPct)}%
                  </span>
                </div>

                <div className="flex-1 flex items-center gap-1.5 min-w-[110px]">
                  <span className="text-stone-300 font-bold shrink-0 flex items-center gap-0.5">
                    <span>STM</span>
                    {thermalStatus?.warmthSource === 'campfire' && thermalStatus.tempC < 4 && (
                      <Flame className="w-2.5 h-2.5 text-[#f4a261]" />
                    )}
                    {thermalStatus?.isChilled && (
                      <Snowflake className="w-2.5 h-2.5 text-sky-300" />
                    )}
                  </span>
                  <div className="flex-1 h-1.5 bg-[#090807] rounded-full overflow-hidden border border-white/15">
                    <div
                      style={{ width: `${staminaPct}%` }}
                      className={`h-full transition-all duration-75 ${
                        thermalStatus?.isChilled
                          ? 'bg-gradient-to-r from-sky-600 to-cyan-300'
                          : 'bg-gradient-to-r from-[#d48b28] to-[#f4a261]'
                      }`}
                    />
                  </div>
                  <span className="tabular-nums font-bold text-stone-100 shrink-0">
                    {Math.round(staminaPct)}%
                  </span>
                </div>

                {(isUnderwater || oxygen < 99) && (
                  <div className="flex items-center gap-1.5 min-w-[90px]">
                    <span className="text-cyan-300 font-bold shrink-0">O₂</span>
                    <div className="w-16 h-1.5 bg-[#091217] rounded-full overflow-hidden border border-cyan-400/25">
                      <div
                        style={{ width: `${Math.max(0, Math.min(100, oxygen))}%` }}
                        className={`h-full transition-all duration-75 ${
                          oxygen < 28
                            ? 'bg-gradient-to-r from-rose-600 to-rose-400'
                            : 'bg-gradient-to-r from-sky-500 to-cyan-300'
                        }`}
                      />
                    </div>
                    <span className={`tabular-nums font-bold shrink-0 ${oxygen < 28 ? 'text-rose-400' : 'text-cyan-200'}`}>
                      {Math.round(oxygen)}%
                    </span>
                  </div>
                )}
              </div>

              {/* Ultra-Slim 6px Paleoclimate & Survival Micro-Meters (TEMP · H2O · FOOD) */}
              {survival && (
                <div className="w-full flex flex-wrap items-center gap-x-2.5 gap-y-0.5 px-1 text-[9px] font-mono border-t border-white/8 pt-0.5">
                  <div
                    className="flex-1 flex items-center gap-1 min-w-[98px]"
                    title={`Ambient ${Math.round(survival.ambientTempC)}°C · ${survival.thermalLabel}${survival.isSheltered ? ' · Sheltered' : ''}${survival.parkaEquipped ? ' · Polar Parka' : ''}`}
                  >
                    <Thermometer
                      className={`w-2.5 h-2.5 shrink-0 ${
                        survival.bodyWarmth < 32
                          ? 'text-sky-300'
                          : survival.bodyWarmth > 78
                            ? 'text-orange-400'
                            : 'text-emerald-300'
                      }`}
                    />
                    <span className="text-stone-400 font-bold shrink-0">TEMP</span>
                    <div className="flex-1 h-1.5 bg-[#090807] rounded-full overflow-hidden border border-white/12">
                      <div
                        style={{ width: `${Math.max(0, Math.min(100, survival.bodyWarmth))}%` }}
                        className={`h-full transition-all duration-150 ${
                          survival.bodyWarmth < 32
                            ? 'bg-gradient-to-r from-sky-600 to-cyan-300'
                            : survival.bodyWarmth > 78
                              ? 'bg-gradient-to-r from-amber-500 to-rose-500'
                              : 'bg-gradient-to-r from-emerald-600 to-teal-300'
                        }`}
                      />
                    </div>
                    <span className="tabular-nums text-stone-200 shrink-0">
                      {survival.isSheltered
                        ? 'SHELTER'
                        : `${Math.round(survival.ambientTempC)}°C`}
                    </span>
                  </div>

                  <button
                    onClick={onSipCanteen}
                    title={
                      survival.hasCanteen
                        ? `Hydration (${Math.round(survival.hydration)}%) · Click or press [U] to sip Freshwater Canteen (${survival.canteenSips}/3)`
                        : `Hydration (${Math.round(survival.hydration)}%) · Drink freshwater rivers with [E] or craft a Freshwater Canteen [C]`
                    }
                    className="flex-1 flex items-center gap-1 min-w-[94px] hover:opacity-90 cursor-pointer"
                  >
                    <Droplets className="w-2.5 h-2.5 text-cyan-300 shrink-0" />
                    <span className="text-stone-400 font-bold shrink-0">H₂O</span>
                    <div className="flex-1 h-1.5 bg-[#091217] rounded-full overflow-hidden border border-cyan-500/20">
                      <div
                        style={{ width: `${Math.max(0, Math.min(100, survival.hydration))}%` }}
                        className={`h-full transition-all duration-150 ${
                          survival.hydration < 25
                            ? 'bg-gradient-to-r from-rose-600 to-amber-400'
                            : 'bg-gradient-to-r from-sky-600 to-cyan-300'
                        }`}
                      />
                    </div>
                    <span className={`tabular-nums shrink-0 ${survival.hydration < 25 ? 'text-rose-400 font-bold' : 'text-cyan-200'}`}>
                      {survival.hasCanteen ? `[U]${survival.canteenSips}/3` : `${Math.round(survival.hydration)}%`}
                    </span>
                  </button>

                  <button
                    onClick={onQuickEat}
                    title="Food & Energy — Click to eat best ration in pack (Cook fish/clams at Campfire for max restore)"
                    className="flex-1 flex items-center gap-1 min-w-[94px] hover:opacity-90 cursor-pointer"
                  >
                    <Utensils className="w-2.5 h-2.5 text-amber-300 shrink-0" />
                    <span className="text-stone-400 font-bold shrink-0">FOOD</span>
                    <div className="flex-1 h-1.5 bg-[#090807] rounded-full overflow-hidden border border-amber-500/20">
                      <div
                        style={{ width: `${Math.max(0, Math.min(100, survival.hunger))}%` }}
                        className={`h-full transition-all duration-150 ${
                          survival.hunger < 25
                            ? 'bg-gradient-to-r from-rose-600 to-amber-400'
                            : 'bg-gradient-to-r from-amber-600 to-yellow-300'
                        }`}
                      />
                    </div>
                    <span className={`tabular-nums shrink-0 ${survival.hunger < 25 ? 'text-rose-400 font-bold' : 'text-amber-200'}`}>
                      {Math.round(survival.hunger)}%
                    </span>
                  </button>

                  {survival.hasResinTorch && (
                    <button
                      onClick={onToggleTorch}
                      title="Toggle Pine-Resin Torch ([F]) — Warmth + deters nocturnal polar predators"
                      className={`px-1.5 py-0 rounded border flex items-center gap-0.5 cursor-pointer shrink-0 ${
                        survival.torchLit
                          ? 'bg-orange-950/80 border-orange-400/70 text-orange-200 font-bold'
                          : 'bg-stone-900/70 border-white/10 text-stone-400 hover:text-stone-200'
                      }`}
                    >
                      <Flame className="w-2.5 h-2.5 text-orange-400" />
                      <span>[F]{survival.torchLit ? 'LIT' : 'Torch'}</span>
                    </button>
                  )}
                </div>
              )}

              {/* Compact Hotbar Slots */}
              <div className="flex flex-wrap items-center justify-center gap-1">
                <button
                  onClick={() => onSelectTool?.('rock_hammer')}
                  title={`Rock Hammer / Tier ${pickaxeTier} Pickaxe [1] — Sample fossils & mine ore/crystal deposits`}
                  className={`px-2 py-0.5 rounded text-[11px] font-mono flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap border ${
                    activeTool === 'rock_hammer'
                      ? 'bg-[#d48b28]/25 border-[#d48b28] text-[#fdf0d5] font-bold'
                      : 'bg-transparent border-transparent hover:bg-stone-800/80 text-stone-300'
                  }`}
                >
                  <span className="text-[#f4a261] font-bold">[1]</span>
                  <Hammer className="w-3 h-3 text-stone-300" />
                  <span>{pickaxeTier > 1 ? 'Pickaxe' : 'Hammer'}</span>
                  {pickaxeTier > 1 && (
                    <span className="text-[10px] px-1 rounded bg-amber-950/90 text-amber-300 tabular-nums">
                      T{pickaxeTier}
                    </span>
                  )}
                </button>

                <button
                  onClick={() => onSelectTool?.('expedition_axe')}
                  title="Expedition Axe [2] — Chop biome trees (+4 Timber)"
                  className={`px-2 py-0.5 rounded text-[11px] font-mono flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap border ${
                    activeTool === 'expedition_axe'
                      ? 'bg-[#d48b28]/25 border-[#d48b28] text-[#fdf0d5] font-bold'
                      : 'bg-transparent border-transparent hover:bg-stone-800/80 text-stone-300'
                  }`}
                >
                  <span className="text-[#f4a261] font-bold">[2]</span>
                  <Axe className="w-3 h-3 text-amber-300" />
                  <span>Axe</span>
                </button>

                <button
                  onClick={() => onSelectSpearSlot?.()}
                  title="Spear & Hunting Pike [3] — [LMB] Thrust · [Hold RMB] Throw Spear · Press [3] again to cycle Pike / Flint / Wood Spear"
                  className={`px-2 py-0.5 rounded text-[11px] font-mono flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap border ${
                    isSpearSelected
                      ? 'bg-[#d48b28]/25 border-[#d48b28] text-[#fdf0d5] font-bold'
                      : 'bg-transparent border-transparent hover:bg-stone-800/80 text-stone-300'
                  }`}
                >
                  <span className="text-[#f4a261] font-bold">[3]</span>
                  <Swords className="w-3 h-3 text-stone-200" />
                  <span>{spearLabel}</span>
                  <span className="text-[10px] text-amber-300 tabular-nums">
                    {spearIsHalberd ? 'CRYS' : spearIsPike ? 'ORE' : `×${spearCount}`}
                  </span>
                </button>

                <button
                  onClick={() => {
                    if (activeTool === 'wood_bow') {
                      onCycleArrowTier?.();
                    } else {
                      onSelectTool?.('wood_bow');
                    }
                  }}
                  title="Expedition Bow [4] — [Hold LMB] Draw · [R] Cycle Wood / Flint / Ore / Fletched Arrows"
                  className={`px-2 py-0.5 rounded text-[11px] font-mono flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap border ${
                    activeTool === 'wood_bow'
                      ? 'bg-[#d48b28]/25 border-[#d48b28] text-[#fdf0d5] font-bold'
                      : inv?.hasWoodBow
                        ? 'bg-transparent border-transparent hover:bg-stone-800/80 text-stone-300'
                        : 'bg-transparent border-transparent text-stone-300 hover:bg-stone-800/50'
                  }`}
                >
                  <span className="text-[#f4a261] font-bold">[4]</span>
                  <Crosshair className="w-3 h-3 text-amber-200" />
                  <span>Bow</span>
                  {inv?.hasWoodBow && (
                    <span className="text-[10px] px-1 rounded bg-stone-800 text-amber-200 tabular-nums">
                      {arrowBadge} {arrowCount}
                    </span>
                  )}
                </button>

                <button
                  onClick={() => onSelectTool?.('bio_scanner')}
                  title="Bio-Scanner & Campfire [5] — [RMB/E] Scan Wildlife · [LMB] Place Campfire"
                  className={`px-2 py-0.5 rounded text-[11px] font-mono flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap border ${
                    activeTool === 'bio_scanner'
                      ? 'bg-cyan-950/60 border-cyan-400/70 text-cyan-100 font-bold'
                      : 'bg-transparent border-transparent hover:bg-stone-800/80 text-stone-300'
                  }`}
                >
                  <span className="text-cyan-300 font-bold">[5]</span>
                  <Radar className="w-3 h-3 text-cyan-300" />
                  <span>Scan/Fire</span>
                </button>

                <button
                  onClick={() => {
                    if (activeTool === 'tranq_rifle') {
                      onCycleTranqTier?.();
                    } else {
                      onSelectTool?.('tranq_rifle');
                    }
                  }}
                  title="Tranq Rifle [6] — [RMB] Aim Scope · [LMB] Fire Sedative Dart · [R] Std/Heavy Tier"
                  className={`px-2 py-0.5 rounded text-[11px] font-mono flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap border ${
                    activeTool === 'tranq_rifle'
                      ? 'bg-sky-950/75 border-sky-400/75 text-sky-100 font-bold'
                      : 'bg-transparent border-transparent hover:bg-stone-800/80 text-stone-300'
                  }`}
                >
                  <span className="text-sky-300 font-bold">[6]</span>
                  <Crosshair className="w-3 h-3 text-sky-300" />
                  <span>Tranq</span>
                  <span
                    className={`text-[10px] px-1 rounded tabular-nums ${
                      inv?.activeTranqTier === 'heavy'
                        ? 'bg-amber-950/80 text-amber-300'
                        : 'bg-stone-800 text-cyan-200'
                    }`}
                  >
                    {inv?.activeTranqTier === 'heavy'
                      ? `HVY ${inv?.heavyTranqDarts ?? 0}`
                      : `STD ${inv?.tranqDarts ?? 8}`}
                  </span>
                </button>

                <button
                  onClick={() => onSelectTool?.('fishing_rod')}
                  title="Expedition Fishing Rod [7] — [LMB / E] Cast into water & reel on bite"
                  className={`px-2 py-0.5 rounded text-[11px] font-mono flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap border ${
                    activeTool === 'fishing_rod'
                      ? 'bg-teal-950/75 border-teal-400/75 text-teal-100 font-bold'
                      : survival?.hasFishingRod
                        ? 'bg-transparent border-transparent hover:bg-stone-800/80 text-stone-300'
                        : 'bg-transparent border-transparent text-stone-500 hover:bg-stone-800/50'
                  }`}
                >
                  <span className="text-teal-300 font-bold">[7]</span>
                  <span>Rod</span>
                </button>

                <button
                  onClick={() => onSelectTool?.('crystal_magnum_rifle')}
                  title="Crystal-Core Magnum Rifle [8] — [RMB] Scope Zoom · [LMB] Fire High-Caliber Crystal Slug"
                  className={`px-2 py-0.5 rounded text-[11px] font-mono flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap border ${
                    activeTool === 'crystal_magnum_rifle'
                      ? 'bg-amber-950/75 border-amber-400/80 text-amber-100 font-bold'
                      : inv?.hasCrystalMagnum
                        ? 'bg-transparent border-transparent hover:bg-stone-800/80 text-stone-300'
                        : 'bg-transparent border-transparent text-stone-500 hover:bg-stone-800/50'
                  }`}
                >
                  <span className="text-amber-300 font-bold">[8]</span>
                  <span>Magnum</span>
                  {inv?.hasCrystalMagnum && (
                    <span className="text-[10px] px-1 rounded bg-amber-950/80 text-amber-200 tabular-nums">
                      {inv?.magnumAmmo ?? 0}
                    </span>
                  )}
                </button>

                {((craftedKits['grapple_hook'] ?? 0) > 0 || buildHud?.freeBuild || activeTool === 'grapple_hook') && (
                  <button
                    onClick={() => onSelectTool?.('grapple_hook')}
                    title="Kinetic Cliff Grapple [9] — [LMB] Fire Grapple Line (<=32m) to zip up cliffs & towers"
                    className={`px-2 py-0.5 rounded text-[11px] font-mono flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap border ${
                      activeTool === 'grapple_hook'
                        ? 'bg-emerald-950/80 border-emerald-400/80 text-emerald-100 font-bold'
                        : 'bg-transparent border-transparent hover:bg-stone-800/80 text-stone-300'
                    }`}
                  >
                    <span className="text-emerald-300 font-bold">[9]</span>
                    <Anchor className="w-3 h-3 text-emerald-300" />
                    <span>Grapple</span>
                  </button>
                )}

                {((craftedKits['thermal_recon_visor'] ?? 0) > 0 || buildHud?.freeBuild || thermalVisorOn) && onToggleThermalVisor && (
                  <button
                    onClick={onToggleThermalVisor}
                    title="Toggle Thermal Night-Vision Visor [N]"
                    className={`px-2 py-0.5 rounded text-[11px] font-mono flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap border ${
                      thermalVisorOn
                        ? 'bg-emerald-950/85 border-emerald-400 text-emerald-200 font-bold'
                        : 'bg-transparent border-transparent hover:bg-stone-800/80 text-stone-300'
                    }`}
                  >
                    <span className="text-emerald-300 font-bold">[N]</span>
                    <Eye className="w-3 h-3 text-emerald-300" />
                    <span>Thermal</span>
                  </button>
                )}

                {((craftedKits['micro_recon_drone'] ?? 0) > 0 || buildHud?.freeBuild || reconDroneActive) && onToggleReconDrone && (
                  <button
                    onClick={onToggleReconDrone}
                    title="Deploy / Recall Micro-Recon Scout Drone [Y]"
                    className={`px-2 py-0.5 rounded text-[11px] font-mono flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap border ${
                      reconDroneActive
                        ? 'bg-sky-950/85 border-sky-400 text-sky-200 font-bold'
                        : 'bg-transparent border-transparent hover:bg-stone-800/80 text-stone-300'
                    }`}
                  >
                    <span className="text-sky-300 font-bold">[Y]</span>
                    <Radio className="w-3 h-3 text-sky-300" />
                    <span>Drone</span>
                  </button>
                )}

                <div className="w-[1px] h-3.5 bg-white/15 mx-0.5" />

                <button
                  onClick={onToggleBuildMode}
                  title="Toggle Easy Build Mode ([B])"
                  className="px-2 py-0.5 rounded text-[11px] font-mono flex items-center gap-1 bg-emerald-950/60 hover:bg-emerald-900/65 border border-emerald-500/45 text-emerald-200 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span className="text-emerald-300 font-bold">[B]</span>
                  <Home className="w-3 h-3" />
                  <span>Build</span>
                </button>

                <button
                  onClick={onToggleWeaponCraft}
                  title="Quick Craft Spears, Bow & Fletched Arrows ([K])"
                  className={`px-2 py-0.5 rounded text-[11px] font-mono flex items-center gap-1 border transition-colors cursor-pointer whitespace-nowrap ${
                    isWeaponCraftOpen
                      ? 'bg-amber-900/65 border-amber-400 text-amber-100 font-bold'
                      : 'bg-amber-950/55 hover:bg-amber-900/55 border-amber-500/40 text-amber-200'
                  }`}
                >
                  <span className="text-amber-300 font-bold">[K]</span>
                  <span>Weapons</span>
                </button>

                <div className="hidden md:flex items-center gap-1.5 pl-1.5 ml-0.5 border-l border-white/15 text-[10.5px] font-mono tabular-nums">
                  <span className="text-amber-300">W:{timberCount}</span>
                  <span className="text-amber-200/90" title="Sticks (Gather fallen branches or chop trees)">Stk:{stickCount}</span>
                  <span className="text-stone-300">S:{stoneCount}</span>
                  <span className="text-yellow-200 flex items-center gap-0.5" title="Feathers (Gather near bird nests or hunt birds)">
                    <Feather className="w-3 h-3 text-yellow-300" />
                    {inv?.feathers ?? 0}
                  </span>
                </div>
              </div>
            </div>
          );
        })()}

        {/* Slim Micro Action Strip ([M] Map · [C] Craft · [G] Guide · [R] Rest · [Esc] Menu · [F1] HUD) */}
        {isZenMode ? (
          <button
            onClick={toggleMinimalHud}
            className="bg-[#0c1014]/86 hover:bg-[#131a22] border border-white/15 px-3 py-1 rounded-lg text-[10.5px] font-mono text-stone-200 hover:text-white pointer-events-auto cursor-pointer flex items-center gap-1.5 opacity-80 hover:opacity-100 transition-opacity"
            title="Show HUD ([F1] / [H])"
          >
            <ChevronUp className="w-3 h-3 text-[#f4a261]" />
            <span>[F1] Show HUD</span>
          </button>
        ) : (
          <div className="flex flex-wrap items-center justify-center gap-1 bg-[#0c1014]/92 border border-white/15 px-2.5 py-1 rounded-lg pointer-events-auto shadow-lg text-[10px] font-mono max-w-full">
            <button
              onClick={onOpenMap}
              className="px-1.5 py-0.5 hover:bg-white/10 text-stone-200 hover:text-white rounded flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="text-[#f4a261] font-bold">[M]</span> Map
            </button>
            <span className="text-stone-500">·</span>
            <button
              onClick={onOpenCrafting}
              className="px-1.5 py-0.5 hover:bg-white/10 text-stone-200 hover:text-white rounded flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="text-[#f4a261] font-bold">[C]</span> Craft
            </button>
            <span className="text-stone-500">·</span>
            <button
              onClick={onOpenFieldGuide}
              className="px-1.5 py-0.5 hover:bg-white/10 text-stone-200 hover:text-white rounded flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="text-[#f4a261] font-bold">[G]</span> Guide ({scannedCount})
            </button>
            {canRestAtCamp && (
              <>
                <span className="text-stone-500">·</span>
                <button
                  onClick={onOpenRest}
                  className="px-1.5 py-0.5 bg-[#d48b28]/20 hover:bg-[#d48b28]/35 text-amber-200 rounded flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span className="text-[#f4a261] font-bold">[R]</span> Rest
                </button>
              </>
            )}
            <span className="text-stone-500">·</span>
            <button
              onClick={onOpenPauseMenu ?? onOpenSettings}
              className="px-1.5 py-0.5 hover:bg-white/10 text-stone-200 hover:text-white rounded flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="text-[#f4a261] font-bold">[Esc]</span> Menu
            </button>
            <span className="text-stone-500">·</span>
            <button
              onClick={toggleMinimalHud}
              className="px-1.5 py-0.5 hover:bg-white/10 text-stone-300 hover:text-white rounded flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
              title="Toggle Minimal / Photo HUD ([F1] / [H])"
            >
              <span className="text-[#84a98c] font-bold">[F1]</span> Minimal HUD
            </button>
          </div>
        )}
      </div>
      </div>

      {/* Collapsible Expedition Site Catalog Drawer */}
      {onCharterFlight && (
        <ExpeditionCatalogDrawer
          isOpen={isRegionMenuOpen}
          onClose={() => setIsRegionMenuOpen(false)}
          activeRegion={activeRegion}
          onSelectRegion={(dest) => {
            onCharterFlight(dest);
            setIsRegionMenuOpen(false);
          }}
          onGenerateNewSector={onGenerateNewSector}
          activeSectorCode={activeSectorCode}
          actionLabel="Charter Flight"
        />
      )}
    </>
  );
};
