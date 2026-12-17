import React, { useRef, useState } from 'react';
import { ManualWeatherPreset, ClimateSourceMode } from '../engine/RealWeatherService';
import { PaleoWeatherDirector, getRegionSeasons, PaleoSeasonId } from '../engine/PaleoWeatherDirector';
import { getActiveRegion } from '../engine/PermianCutlerBiome';
import { getEraWorldSpec } from '../engine/EraWorldRegistry';
import { SeasonDirector, SeasonNestingMode } from '../engine/SeasonDirector';
import { PredationFXMode } from '../engine/CarcassSystem';
import { RealAudioEngine } from '../engine/RealAudioEngine';
import { MusicDirector } from '../engine/MusicDirector';
import { SaveSlotId, SaveSlotSummary } from '../engine/SaveManager';
import type { CloudSlotsMap } from '../engine/CloudSaveService';
import {
  BETA_FEATURE_META,
  BetaFeatureKey,
  BetaFeaturesConfig,
} from '../engine/BetaFeatures';
import {
  Settings,
  Volume2,
  CloudRain,
  Monitor,
  Keyboard,
  Upload,
  X,
  Check,
  Sprout,
  RefreshCw,
  Eye,
  Save,
  FlaskConical,
  Download,
  FolderOpen,
  Trash2,
  Clock,
  Hammer,
  Sparkles,
  Info,
  VolumeX,
  Smartphone,
  RotateCcw,
  Cloud,
  CloudUpload,
  CloudDownload,
  LogOut,
  HardDrive,
  FileSpreadsheet,
} from 'lucide-react';
import { DemAttributionModal } from './DemAttributionModal';
import { GoogleDrivePanel, OfficialGoogleSignInButton } from './GoogleDrivePanel';
import { GoogleSheetsPanel } from './GoogleSheetsPanel';
import type { ExpeditionSheetExportData } from '../engine/GoogleSheetsService';

export type SettingsTabId =
  | 'system'
  | 'save_load'
  | 'controls'
  | 'google_drive'
  | 'google_sheets'
  | 'beta_lab';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: SettingsTabId;
  graphicsQuality: 'low' | 'medium' | 'high';
  onSetGraphicsQuality: (quality: 'low' | 'medium' | 'high') => void;
  shadowsEnabled?: boolean;
  onToggleShadows?: () => void;
  highDpr?: boolean;
  onToggleHighDpr?: () => void;
  renderDistance?: number;
  onSetRenderDistance?: (val: number) => void;
  mouseSensitivity?: number;
  onSetMouseSensitivity?: (val: number) => void;
  invertY?: boolean;
  onToggleInvertY?: () => void;
  isMinimalHud?: boolean;
  onToggleMinimalHud?: () => void;
  climateSource: ClimateSourceMode;
  onSetClimateSource: (source: ClimateSourceMode) => void;
  paleoSeason: PaleoSeasonId;
  onSetPaleoSeason: (season: PaleoSeasonId) => void;
  onCycleWeatherPhase: () => void;
  weatherPreset: ManualWeatherPreset;
  onSetWeatherPreset: (preset: ManualWeatherPreset) => void;
  seasonMode: SeasonNestingMode;
  onSetSeasonMode: (mode: SeasonNestingMode) => void;
  predationFxMode: PredationFXMode;
  onSetPredationFxMode: (mode: PredationFXMode) => void;
  // Save & Load System
  saveSummaries: SaveSlotSummary[];
  onQuickSaveNow?: () => void;
  lastSavedAtMs?: number;
  onSaveSlot: (slotId: SaveSlotId) => void;
  onLoadSlot: (slotId: SaveSlotId) => void;
  onDeleteSlot: (slotId: SaveSlotId) => void;
  onExportSaveJson: (slotId?: SaveSlotId) => void;
  onImportSaveJson: (rawJson: string) => { ok: boolean; message: string };
  onBuildDriveBackupJson?: () => { fileName: string; json: string } | null;
  onBuildExpeditionSheetData?: () => ExpeditionSheetExportData | null;
  onResetSave?: () => void;
  // Cloud Sync (Firebase Auth + Firestore)
  cloudUser?: {
    uid: string;
    displayName: string | null;
    email: string | null;
    photoURL: string | null;
  } | null;
  cloudAuthReady?: boolean;
  cloudBusy?: boolean;
  cloudSlots?: CloudSlotsMap;
  onCloudSignIn?: () => Promise<{ ok: boolean; message: string }>;
  onCloudSignOut?: () => Promise<void>;
  onCloudRefresh?: () => Promise<{ ok: boolean; message: string }>;
  onUploadSlotToCloud?: (slotId: SaveSlotId) => Promise<{ ok: boolean; message: string }>;
  onLoadSlotFromCloud?: (slotId: SaveSlotId) => Promise<{ ok: boolean; message: string }>;
  onDeleteCloudSlot?: (slotId: SaveSlotId) => Promise<{ ok: boolean; message: string }>;
  onSyncAllLocalToCloud?: () => Promise<{ ok: boolean; message: string }>;
  // Touch Controls
  touchControlsMode?: 'auto' | 'on' | 'off';
  onSetTouchControlsMode?: (mode: 'auto' | 'on' | 'off') => void;
  // Spawn Mode
  spawnMode?: 'site_authentic' | 'random_mix';
  onSetSpawnMode?: (mode: 'site_authentic' | 'random_mix') => void;
  // BETA Lab
  betaConfig: BetaFeaturesConfig;
  onToggleBetaFeature: (key: BetaFeatureKey) => void;
}

const SETTINGS_CONTROL_GROUPS: Array<{ title: string; rows: Array<[string, string]> }> = [
  {
    title: 'Exploration, Tools & Harvesting',
    rows: [
      ['WASD / Shift', 'Move & Sprint (Swim / Dive in water)'],
      ['1 – 6', 'Rock Hammer · Axe · Spears · Bow · Tranq Rifle · Scanner'],
      ['Left / Right Click', 'Use Tool / Shoot · Scope Aim / Hold Bio-Scanner'],
      ['E', 'Interact · Harvest Carcass · Forage · Drink · Mount Saddle/Skiff'],
      ['F / U / L', 'Resin Torch [F] · Canteen [U] · Headlamp [L]'],
    ],
  },
  {
    title: 'Taming & Dinosaur Riding',
    rows: [
      ['Tranq / Herbs', 'Subdue predators with Tranq Darts, or feed Herbs to Herbivores'],
      ['E (w/ Saddle)', 'Equip crafted Saddle on tamed dinosaur & climb aboard'],
      ['WASD / Space / Shift', 'Ride & steer · Jump or Fly (Pteranodon / Quetzalcoatlus)'],
      ['Passenger Seat', '2-player Gunner / Spotter aim & shoot from passenger seat'],
    ],
  },
  {
    title: 'Easy Build Mode & Base Stations',
    rows: [
      ['B', 'Toggle Easy Build Mode & Premade Blueprints'],
      ['T / R / Z', 'Cycle Material Tier [T] · Rotate 90° [R] · Undo Last [Z]'],
      ['Q / Scroll', 'Switch Building Piece (Timber · Stone/Basalt · Lab Steel)'],
      ['Left / Right Click', 'Place Piece / Blueprint · Demolish Aimed Piece (Full Refund)'],
    ],
  },
  {
    title: 'Vehicles, Maps & Interface',
    rows: [
      ['V / Space / I', 'Mount/Exit Vehicle · Skiff Anchor · Open Vehicle Cargo Trunk'],
      ['M / G / C / Q', 'Survey Map [M] · Compendium [G] · Craft [C] · Quests [Q]'],
      ['F1 / H', 'Toggle Minimal / Photo HUD'],
      ['F5 / Esc', 'Quick-Save Slot 1 [F5] · Pause Menu [Esc]'],
      ['9 / N / Y', 'BETA v1.2: Grapple Hook [9] · Thermal Visor [N] · Recon Drone [Y]'],
    ],
  },
];

function formatTimestamp(ms: number): string {
  if (!ms) return 'Never';
  try {
    return new Date(ms).toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'Saved';
  }
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'system',
  graphicsQuality,
  onSetGraphicsQuality,
  shadowsEnabled = true,
  onToggleShadows,
  highDpr = true,
  onToggleHighDpr,
  renderDistance = 1,
  onSetRenderDistance,
  mouseSensitivity = 1,
  onSetMouseSensitivity,
  invertY = false,
  onToggleInvertY,
  isMinimalHud = false,
  onToggleMinimalHud,
  climateSource,
  onSetClimateSource,
  paleoSeason,
  onSetPaleoSeason,
  onCycleWeatherPhase,
  weatherPreset,
  onSetWeatherPreset,
  seasonMode,
  onSetSeasonMode,
  predationFxMode,
  onSetPredationFxMode,
  saveSummaries,
  onQuickSaveNow,
  lastSavedAtMs = 0,
  onSaveSlot,
  onLoadSlot,
  onDeleteSlot,
  onExportSaveJson,
  onImportSaveJson,
  onBuildDriveBackupJson,
  onBuildExpeditionSheetData,
  onResetSave,
  cloudUser = null,
  cloudAuthReady = true,
  cloudBusy = false,
  cloudSlots = {},
  onCloudSignIn,
  onCloudSignOut,
  onCloudRefresh,
  onUploadSlotToCloud,
  onLoadSlotFromCloud,
  onDeleteCloudSlot,
  onSyncAllLocalToCloud,
  touchControlsMode = 'auto',
  onSetTouchControlsMode,
  spawnMode = 'site_authentic',
  onSetSpawnMode,
  betaConfig,
  onToggleBetaFeature,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const saveImportRef = useRef<HTMLInputElement>(null);
  const [activeTab, setActiveTab] = useState<SettingsTabId>(initialTab);
  const [audioDropStatus, setAudioDropStatus] = useState<string | null>(null);
  const [saveFeedback, setSaveFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmDeleteSlot, setConfirmDeleteSlot] = useState<SaveSlotId | null>(null);
  const [confirmDeleteCloudSlot, setConfirmDeleteCloudSlot] = useState<SaveSlotId | null>(null);
  const [confirmResetAll, setConfirmResetAll] = useState(false);
  const [isAttributionOpen, setIsAttributionOpen] = useState(false);
  const [sfxVol, setSfxVol] = useState<number>(RealAudioEngine.masterVolume);
  const [ambientVol, setAmbientVol] = useState<number>(RealAudioEngine.ambientVolume);
  const [sfxChannelVol, setSfxChannelVol] = useState<number>(RealAudioEngine.sfxVolume);
  const [musicVol, setMusicVol] = useState<number>(MusicDirector.musicVolume);
  const [isAudioMuted, setIsAudioMuted] = useState<boolean>(RealAudioEngine.isMuted);

  React.useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setConfirmDeleteSlot(null);
      setConfirmDeleteCloudSlot(null);
      setConfirmResetAll(false);
      setSfxVol(RealAudioEngine.masterVolume);
      setAmbientVol(RealAudioEngine.ambientVolume);
      setSfxChannelVol(RealAudioEngine.sfxVolume);
      setMusicVol(MusicDirector.musicVolume);
      setIsAudioMuted(RealAudioEngine.isMuted);
    }
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  const showSaveToast = (ok: boolean, text: string) => {
    setSaveFeedback({ ok, text });
    window.setTimeout(() => setSaveFeedback(null), 4000);
  };

  const handleAudioUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const ok = await RealAudioEngine.loadUserAudioFile('carnivore_roar', file);
    if (ok) {
      setAudioDropStatus(`Loaded custom sound: ${file.name}`);
      setTimeout(() => setAudioDropStatus(null), 4000);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const res = onImportSaveJson(text);
      showSaveToast(res.ok, res.message);
    } catch {
      showSaveToast(false, 'Could not read the selected .json file.');
    }
  };

  const activeRegionId = getActiveRegion();
  const eraSpec = getEraWorldSpec(activeRegionId);
  const regionSeasons = getRegionSeasons();
  const activeWeather = PaleoWeatherDirector.currentWeather;
  const activeSeasonSpec = regionSeasons[paleoSeason];
  const paleoSeasonOrder: PaleoSeasonId[] = ['spring', 'summer', 'monsoon', 'cool_wet'];
  const activeBetaCount = Object.values(betaConfig).filter(Boolean).length;

  const latestSavedAtMs =
    lastSavedAtMs ||
    saveSummaries.reduce((max, s) => (s.exists && s.savedAt > max ? s.savedAt : max), 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-[#06080b]/82 backdrop-blur-md">
      <div className="relative w-full max-w-3xl max-h-[94vh] bg-[#0c1014] border border-white/15 rounded-2xl flex flex-col overflow-hidden shadow-2xl shadow-black/95 font-['Inter']">
        {/* Header */}
        <div className="flex items-center justify-between gap-2.5 px-3 sm:px-6 py-3 sm:py-4 border-b border-white/10 bg-[#121820] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 bg-[#d48b28]/20 border border-[#d48b28]/40 rounded-lg text-[#f4a261] shrink-0">
              <Settings className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-xl font-bold tracking-wide text-[#fdf0d5] font-['Chakra_Petch'] truncate">
                EXPEDITION OPTIONS · SAVES &amp; CONTROLS
              </h2>
              <p className="text-[11px] sm:text-xs text-stone-400 truncate">
                {eraSpec.name} ({eraSpec.ageMaLabel}) · Unified Save Slots, Options &amp; Beta Lab
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close Settings"
            className="p-2 text-stone-400 hover:text-white rounded-lg hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1.5 px-3 sm:px-6 pt-3 pb-0 bg-[#10161d] border-b border-white/10 overflow-x-auto shrink-0">
          <button
            onClick={() => setActiveTab('system')}
            className={`px-3 sm:px-3.5 py-2 rounded-t-lg text-xs font-bold uppercase tracking-wider font-['Chakra_Petch'] flex items-center gap-1.5 border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'system'
                ? 'bg-[#0c1014] text-[#f4a261] border-[#d48b28]'
                : 'text-stone-400 border-transparent hover:text-stone-200'
            }`}
          >
            <Monitor className="w-3.5 h-3.5" />
            Options &amp; Climate
          </button>
          <button
            onClick={() => setActiveTab('save_load')}
            className={`px-3 sm:px-3.5 py-2 rounded-t-lg text-xs font-bold uppercase tracking-wider font-['Chakra_Petch'] flex items-center gap-1.5 border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'save_load'
                ? 'bg-[#0c1014] text-[#84a98c] border-[#84a98c]'
                : 'text-stone-400 border-transparent hover:text-stone-200'
            }`}
          >
            <Save className="w-3.5 h-3.5" />
            Game Saves
          </button>
          <button
            onClick={() => setActiveTab('controls')}
            className={`px-3 sm:px-3.5 py-2 rounded-t-lg text-xs font-bold uppercase tracking-wider font-['Chakra_Petch'] flex items-center gap-1.5 border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'controls'
                ? 'bg-[#0c1014] text-[#f4a261] border-[#d48b28]'
                : 'text-stone-400 border-transparent hover:text-stone-200'
            }`}
          >
            <Keyboard className="w-3.5 h-3.5" />
            Controls
          </button>
          <button
            onClick={() => setActiveTab('google_drive')}
            className={`px-3 sm:px-3.5 py-2 rounded-t-lg text-xs font-bold uppercase tracking-wider font-['Chakra_Petch'] flex items-center gap-1.5 border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'google_drive'
                ? 'bg-[#0c1014] text-sky-300 border-sky-400'
                : 'text-stone-400 border-transparent hover:text-stone-200'
            }`}
          >
            <HardDrive className="w-3.5 h-3.5" />
            Google Drive
          </button>
          <button
            onClick={() => setActiveTab('google_sheets')}
            className={`px-3 sm:px-3.5 py-2 rounded-t-lg text-xs font-bold uppercase tracking-wider font-['Chakra_Petch'] flex items-center gap-1.5 border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'google_sheets'
                ? 'bg-[#0c1014] text-emerald-300 border-emerald-400'
                : 'text-stone-400 border-transparent hover:text-stone-200'
            }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Google Sheets
          </button>
          <button
            onClick={() => setActiveTab('beta_lab')}
            className={`px-3 sm:px-3.5 py-2 rounded-t-lg text-xs font-bold uppercase tracking-wider font-['Chakra_Petch'] flex items-center gap-1.5 border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'beta_lab'
                ? 'bg-[#0c1014] text-cyan-300 border-cyan-400'
                : 'text-stone-400 border-transparent hover:text-stone-200'
            }`}
          >
            <FlaskConical className="w-3.5 h-3.5" />
            Beta Lab
            {activeBetaCount > 0 && (
              <span className="ml-1 px-1.5 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/40 text-[9px] font-mono text-cyan-200">
                {activeBetaCount} ON
              </span>
            )}
          </button>
        </div>

        {/* Content */}
        <div className="p-3 sm:p-6 pb-10 overflow-y-auto overscroll-contain flex-1 min-h-0 flex flex-col gap-5">
          {/* =============================================================== */}
          {/* TAB 1: OPTIONS & CLIMATE                                        */}
          {/* =============================================================== */}
          {activeTab === 'system' && (
            <>
              {/* Graphics Quality, Shadows, High-DPR & Render Distance */}
              <div className="flex flex-col gap-3">
                <div className="flex items-center gap-2 text-sm font-bold text-white font-['Chakra_Petch']">
                  <Monitor className="w-4 h-4 text-[#f4a261]" />
                  GRAPHICS, RENDERING &amp; CAMERA CONTROLS
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
                  {(['low', 'medium', 'high'] as const).map((q) => (
                    <button
                      key={q}
                      onClick={() => onSetGraphicsQuality(q)}
                      className={`py-3 rounded-xl border text-xs font-bold uppercase tracking-wider font-['Chakra_Petch'] transition-all cursor-pointer ${
                        graphicsQuality === q
                          ? 'bg-[#d48b28] text-black border-[#d48b28] shadow-lg shadow-[#d48b28]/20'
                          : 'bg-[#131922] border-white/10 text-stone-300 hover:border-[#d48b28]/50'
                      }`}
                    >
                      {q}
                      <div className="text-[10px] font-normal opacity-80 mt-0.5">
                        {q === 'low' ? 'Low RAM / Fast' : q === 'medium' ? 'PCF Shadows' : 'Full PBR + Crisp'}
                      </div>
                    </button>
                  ))}
                </div>

                {/* Rendering & HUD Toggles */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                  {onToggleShadows && (
                    <button
                      type="button"
                      onClick={onToggleShadows}
                      className={`py-2.5 px-3 rounded-xl border text-left transition-colors cursor-pointer ${
                        shadowsEnabled
                          ? 'bg-[#17211d] border-[#84a98c]/55 text-[#d8e8dc]'
                          : 'bg-[#131922] border-white/10 text-stone-400 hover:text-white'
                      }`}
                    >
                      <div className="text-[11px] font-['Chakra_Petch'] font-bold uppercase">
                        Shadows: {shadowsEnabled ? 'ON' : 'OFF'}
                      </div>
                      <div className="text-[10px] font-mono opacity-80">PCF Sun Shadows</div>
                    </button>
                  )}

                  {onToggleHighDpr && (
                    <button
                      type="button"
                      onClick={onToggleHighDpr}
                      className={`py-2.5 px-3 rounded-xl border text-left transition-colors cursor-pointer ${
                        highDpr
                          ? 'bg-[#17211d] border-[#84a98c]/55 text-[#d8e8dc]'
                          : 'bg-[#131922] border-white/10 text-stone-400 hover:text-white'
                      }`}
                    >
                      <div className="text-[11px] font-['Chakra_Petch'] font-bold uppercase">
                        High-DPR: {highDpr ? 'ON' : 'OFF'}
                      </div>
                      <div className="text-[10px] font-mono opacity-80">Sharp Retina Scaling</div>
                    </button>
                  )}

                  {onToggleInvertY && (
                    <button
                      type="button"
                      onClick={onToggleInvertY}
                      className={`py-2.5 px-3 rounded-xl border text-left transition-colors cursor-pointer ${
                        invertY
                          ? 'bg-[#211b13] border-[#f4a261]/55 text-[#fdf0d5]'
                          : 'bg-[#131922] border-white/10 text-stone-300 hover:text-white'
                      }`}
                    >
                      <div className="text-[11px] font-['Chakra_Petch'] font-bold uppercase">
                        Invert Y: {invertY ? 'ON' : 'OFF'}
                      </div>
                      <div className="text-[10px] font-mono opacity-80">Vertical Look Axis</div>
                    </button>
                  )}

                  {onToggleMinimalHud && (
                    <button
                      type="button"
                      onClick={onToggleMinimalHud}
                      className={`py-2.5 px-3 rounded-xl border text-left transition-colors cursor-pointer ${
                        isMinimalHud
                          ? 'bg-[#211b13] border-[#f4a261]/55 text-[#fdf0d5]'
                          : 'bg-[#131922] border-white/10 text-stone-300 hover:text-white'
                      }`}
                    >
                      <div className="text-[11px] font-['Chakra_Petch'] font-bold uppercase">
                        Minimal HUD: {isMinimalHud ? 'ON' : 'OFF'}
                      </div>
                      <div className="text-[10px] font-mono opacity-80">Photo View [F1]</div>
                    </button>
                  )}
                </div>

                {/* Sliders: Render Distance & Mouse Sensitivity */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#131922] border border-white/10 p-3.5 rounded-xl">
                  {onSetRenderDistance && (
                    <div>
                      <div className="flex items-center justify-between text-xs text-stone-300 mb-1">
                        <label>Render Distance</label>
                        <span className="font-mono text-[#f4a261]">{Math.round(renderDistance * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min="0.6"
                        max="1.5"
                        step="0.05"
                        value={renderDistance}
                        onChange={(e) => onSetRenderDistance(parseFloat(e.target.value))}
                        className="w-full accent-[#d48b28]"
                      />
                    </div>
                  )}
                  {onSetMouseSensitivity && (
                    <div>
                      <div className="flex items-center justify-between text-xs text-stone-300 mb-1">
                        <label>Mouse Sensitivity</label>
                        <span className="font-mono text-[#f4a261]">{mouseSensitivity.toFixed(1)}x</span>
                      </div>
                      <input
                        type="range"
                        min="0.3"
                        max="2.2"
                        step="0.1"
                        value={mouseSensitivity}
                        onChange={(e) => onSetMouseSensitivity(parseFloat(e.target.value))}
                        className="w-full accent-[#d48b28]"
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* Regional Paleoclimate vs Live Modern Weather */}
              <div className="flex flex-col gap-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-bold text-white font-['Chakra_Petch']">
                    <CloudRain className="w-4 h-4 text-[#2a9d8f]" />
                    CLIMATE ENGINE &amp; SEASONAL WEATHER
                  </div>
                  <span className="text-[11px] font-mono text-[#90e0ef]">
                    {Math.round(activeWeather.temperatureC)}°C · {activeWeather.conditionDescription} · {Math.round(activeWeather.windSpeedKmh)} km/h
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    onClick={() => onSetClimateSource('paleo')}
                    className={`py-2.5 px-3 rounded-xl border text-left transition-all cursor-pointer ${
                      climateSource === 'paleo'
                        ? 'bg-[#d48b28] text-black border-[#d48b28] shadow-md shadow-[#d48b28]/20'
                        : 'bg-[#1c1916] border-[#382f24] text-stone-300 hover:border-[#d48b28]/50'
                    }`}
                  >
                    <div className="text-xs font-bold font-['Chakra_Petch'] uppercase tracking-wide">
                      {eraSpec.shortName} Paleoclimate ({eraSpec.ageMaLabel})
                    </div>
                    <div className={`text-[10px] font-mono mt-0.5 ${climateSource === 'paleo' ? 'text-black/75' : 'text-stone-400'}`}>
                      Default · {eraSpec.climate.biomeAtmosphereLabel} ({Math.round(eraSpec.climate.baseTempC)}°C avg)
                    </div>
                  </button>

                  <button
                    onClick={() => onSetClimateSource('live_modern')}
                    className={`py-2.5 px-3 rounded-xl border text-left transition-all cursor-pointer ${
                      climateSource === 'live_modern'
                        ? 'bg-[#2a9d8f] text-black border-[#2a9d8f] shadow-md shadow-[#2a9d8f]/20'
                        : 'bg-[#1c1916] border-[#382f24] text-stone-300 hover:border-[#2a9d8f]/50'
                    }`}
                  >
                    <div className="text-xs font-bold font-['Chakra_Petch'] uppercase tracking-wide">
                      Live Modern {eraSpec.shortName} Weather
                    </div>
                    <div className={`text-[10px] font-mono mt-0.5 ${climateSource === 'live_modern' ? 'text-black/75' : 'text-stone-400'}`}>
                      Optional · Open-Meteo Telemetry at {eraSpec.originLat.toFixed(2)}°, {eraSpec.originLon.toFixed(2)}°
                    </div>
                  </button>
                </div>

                {/* Spawn Mode Toggle (Site-Authentic vs. Random Prehistoric Mix) */}
                <div className="flex flex-col gap-2.5 mt-4 pt-3 border-t border-white/10">
                  <div className="flex items-center gap-2 text-sm font-bold text-white font-['Chakra_Petch']">
                    <Sparkles className="w-4 h-4 text-[#d48b28]" />
                    FAUNA SPAWN MODE (SITE-AUTHENTIC VS RANDOM MIX)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      onClick={() => onSetSpawnMode?.('site_authentic')}
                      className={`py-2.5 px-3 rounded-xl border text-left transition-all cursor-pointer ${
                        spawnMode === 'site_authentic'
                          ? 'bg-[#d48b28] text-black border-[#d48b28] shadow-md shadow-[#d48b28]/20'
                          : 'bg-[#1c1916] border-[#382f24] text-stone-300 hover:border-[#d48b28]/50'
                      }`}
                    >
                      <div className="text-xs font-bold font-['Chakra_Petch'] uppercase tracking-wide">
                        Site-Authentic Mode
                      </div>
                      <div className={`text-[10px] font-mono mt-0.5 ${spawnMode === 'site_authentic' ? 'text-black/75' : 'text-stone-400'}`}>
                        Spawns native locality species (fallback to regional habitat if unmapped)
                      </div>
                    </button>

                    <button
                      onClick={() => onSetSpawnMode?.('random_mix')}
                      className={`py-2.5 px-3 rounded-xl border text-left transition-all cursor-pointer ${
                        spawnMode === 'random_mix'
                          ? 'bg-[#2a9d8f] text-black border-[#2a9d8f] shadow-md shadow-[#2a9d8f]/20'
                          : 'bg-[#1c1916] border-[#382f24] text-stone-300 hover:border-[#2a9d8f]/50'
                      }`}
                    >
                      <div className="text-xs font-bold font-['Chakra_Petch'] uppercase tracking-wide">
                        🎲 Random Prehistoric Mix
                      </div>
                      <div className={`text-[10px] font-mono mt-0.5 ${spawnMode === 'random_mix' ? 'text-black/75' : 'text-stone-400'}`}>
                        Draws evenly from full global roster (Archaeornithomimus, Albadraco, etc.)
                      </div>
                    </button>
                  </div>
                </div>

                {climateSource === 'paleo' ? (
                  <div className="flex flex-col gap-2">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {paleoSeasonOrder.map((sid) => {
                        const spec = regionSeasons[sid];
                        const selected = paleoSeason === sid;
                        return (
                          <button
                            key={sid}
                            onClick={() => onSetPaleoSeason(sid)}
                            className={`py-2.5 px-2.5 rounded-lg border text-left transition-all cursor-pointer ${
                              selected
                                ? 'bg-[#2a9d8f] text-black border-[#2a9d8f] shadow-md shadow-[#2a9d8f]/20'
                                : 'bg-[#1c1916] border-[#382f24] text-stone-300 hover:border-[#2a9d8f]/50'
                            }`}
                          >
                            <div className="text-xs font-bold font-['Chakra_Petch'] leading-tight">
                              {spec.shortName}
                            </div>
                            <div className={`text-[10px] font-mono mt-0.5 ${selected ? 'text-black/80' : 'text-amber-300/90'}`}>
                              {spec.tempRangeLabel}
                            </div>
                            <div className={`text-[10px] font-mono ${selected ? 'text-black/70' : 'text-stone-400'}`}>
                              {spec.windRangeLabel}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex items-center justify-between gap-3 bg-[#181512] border border-[#2d251d] px-3 py-2 rounded-lg">
                      <div className="text-[11px] text-stone-300 leading-snug">
                        <span className="text-[#f4a261] font-semibold">{activeSeasonSpec.name}: </span>
                        {activeSeasonSpec.summary}
                      </div>
                      <button
                        onClick={onCycleWeatherPhase}
                        className="shrink-0 px-2.5 py-1.5 bg-stone-800 hover:bg-stone-700 text-stone-200 rounded-lg text-[11px] font-mono flex items-center gap-1.5 transition-colors cursor-pointer"
                        title="Smoothly shift to the next dynamic weather phase in this season"
                      >
                        <RefreshCw className="w-3 h-3 text-[#2a9d8f]" />
                        Shift Sky
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {(['live', 'clear', 'rain', 'snow', 'fog', 'storm'] as ManualWeatherPreset[]).map((w) => (
                      <button
                        key={w}
                        onClick={() => onSetWeatherPreset(w)}
                        className={`py-2 rounded-lg border text-xs font-mono capitalize transition-all cursor-pointer ${
                          weatherPreset === w
                            ? 'bg-[#2a9d8f] text-black font-bold border-[#2a9d8f]'
                            : 'bg-[#1c1916] border-[#382f24] text-stone-300 hover:border-[#2a9d8f]/50'
                        }`}
                      >
                        {w === 'live' ? 'Live API' : w}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Season & Dinosaur Nesting Ecology */}
              {(() => {
                const profile = SeasonDirector.getProfile(activeWeather.temperatureC);
                const seasonOptions: { id: SeasonNestingMode; label: string; sub: string }[] = [
                  {
                    id: 'live',
                    label: 'Auto Climate Ecology',
                    sub:
                      climateSource === 'paleo'
                        ? `${eraSpec.ageMaLabel} ${activeSeasonSpec.shortName}`
                        : `${activeWeather.temperatureC.toFixed(1)}°C Live`,
                  },
                  { id: 'spring_nesting', label: 'Spring Nesting', sub: 'Courtship & Colonies' },
                  { id: 'summer_hatching', label: 'Summer Hatching', sub: 'Active Hatchlings' },
                  { id: 'autumn_migration', label: 'Autumn Migration', sub: 'Valley Herds' },
                ];
                return (
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-sm font-bold text-white font-['Chakra_Petch']">
                        <Sprout className="w-4 h-4 text-[#84a98c]" />
                        DINOSAUR NESTING ECOLOGY
                      </div>
                      <span className="text-[11px] font-mono text-[#a3c4a8]">
                        {profile.label}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {seasonOptions.map((opt) => (
                        <button
                          key={opt.id}
                          onClick={() => onSetSeasonMode(opt.id)}
                          className={`py-2.5 px-2 rounded-lg border text-xs font-['Chakra_Petch'] transition-all text-left cursor-pointer ${
                            seasonMode === opt.id
                              ? 'bg-[#84a98c] text-black font-bold border-[#84a98c] shadow-md shadow-[#84a98c]/20'
                              : 'bg-[#1c1916] border-[#382f24] text-stone-300 hover:border-[#84a98c]/50'
                          }`}
                        >
                          <div className="leading-tight font-bold">{opt.label}</div>
                          <div className={`text-[10px] mt-0.5 font-mono ${seasonMode === opt.id ? 'text-black/75' : 'text-stone-400'}`}>
                            {opt.sub}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {/* Wildlife Predation FX */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-bold text-white font-['Chakra_Petch']">
                    <Eye className="w-4 h-4 text-[#f4a261]" />
                    WILDLIFE PREDATION FX
                  </div>
                  <span className="text-[11px] font-mono text-stone-400">
                    {predationFxMode === 'documentary' ? 'Nature Documentary' : 'Minimal Dust'}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    onClick={() => onSetPredationFxMode('documentary')}
                    className={`py-2.5 px-3 rounded-xl border text-left transition-all cursor-pointer ${
                      predationFxMode === 'documentary'
                        ? 'bg-[#d48b28] text-black border-[#d48b28]'
                        : 'bg-[#1c1916] border-[#382f24] text-stone-300 hover:border-[#d48b28]/50'
                    }`}
                  >
                    <div className="text-xs font-bold font-['Chakra_Petch'] uppercase tracking-wide">
                      Nature Documentary
                    </div>
                    <div className={`text-[10px] font-mono mt-0.5 ${predationFxMode === 'documentary' ? 'text-black/75' : 'text-stone-400'}`}>
                      Subtle Blockbench tear scraps, dirt puffs &amp; persistent carcasses
                    </div>
                  </button>
                  <button
                    onClick={() => onSetPredationFxMode('minimal')}
                    className={`py-2.5 px-3 rounded-xl border text-left transition-all cursor-pointer ${
                      predationFxMode === 'minimal'
                        ? 'bg-[#84a98c] text-black border-[#84a98c]'
                        : 'bg-[#1c1916] border-[#382f24] text-stone-300 hover:border-[#84a98c]/50'
                    }`}
                  >
                    <div className="text-xs font-bold font-['Chakra_Petch'] uppercase tracking-wide">
                      Minimal
                    </div>
                    <div className={`text-[10px] font-mono mt-0.5 ${predationFxMode === 'minimal' ? 'text-black/75' : 'text-stone-400'}`}>
                      Dry dust puffs only during carcass feeding
                    </div>
                  </button>
                </div>
              </div>

              {/* Audio Engine */}
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-bold text-white font-['Chakra_Petch']">
                    {isAudioMuted ? (
                      <VolumeX className="w-4 h-4 text-rose-400" />
                    ) : (
                      <Volume2 className="w-4 h-4 text-[#e76f51]" />
                    )}
                    PROCEDURAL WEBAUDIO &amp; UNDERWATER SOUNDSCAPE
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const nextMuted = RealAudioEngine.toggleMute();
                      if (MusicDirector.isMuted !== nextMuted) {
                        MusicDirector.toggleMute();
                      }
                      setIsAudioMuted(nextMuted);
                    }}
                    className={`px-3 py-1 rounded-lg text-xs font-mono font-bold border flex items-center gap-1.5 cursor-pointer transition-colors ${
                      isAudioMuted
                        ? 'bg-rose-600/25 border-rose-400/60 text-rose-200 hover:bg-rose-600/40'
                        : 'bg-emerald-950/60 border-emerald-500/45 text-emerald-200 hover:bg-emerald-900/60'
                    }`}
                  >
                    {isAudioMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                    <span>{isAudioMuted ? 'Audio Muted (Unmute)' : 'Audio Active (Mute)'}</span>
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#131922] border border-white/10 p-4 rounded-xl">
                  <div>
                    <div className="flex items-center justify-between text-xs text-stone-300 mb-1">
                      <label>Master Volume</label>
                      <span className="font-mono text-[#f4a261]">{Math.round(sfxVol * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.05"
                      value={sfxVol}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        setSfxVol(v);
                        RealAudioEngine.setMasterVolume(v);
                      }}
                      className="w-full accent-[#d48b28]"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between text-xs text-stone-300 mb-1">
                      <label>Ambient Wind &amp; Biome</label>
                      <span className="font-mono text-[#84a98c]">{Math.round(ambientVol * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.05"
                      value={ambientVol}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        setAmbientVol(v);
                        RealAudioEngine.setAmbientVolume(v);
                      }}
                      className="w-full accent-[#84a98c]"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between text-xs text-stone-300 mb-1">
                      <label>Footsteps &amp; SFX Volume</label>
                      <span className="font-mono text-[#f4a261]">{Math.round(sfxChannelVol * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.05"
                      value={sfxChannelVol}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        setSfxChannelVol(v);
                        RealAudioEngine.setSfxVolume(v);
                      }}
                      className="w-full accent-[#d48b28]"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between text-xs text-stone-300 mb-1">
                      <label>Adaptive Music Volume</label>
                      <span className="font-mono text-[#f4a261]">{Math.round(musicVol * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.05"
                      value={musicVol}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        setMusicVol(v);
                        MusicDirector.setVolume(v);
                      }}
                      className="w-full accent-[#d48b28]"
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between bg-[#181512] border border-[#2d251d] p-3 rounded-lg text-xs">
                  <div>
                    <div className="font-semibold text-stone-200">Drop-in Custom Creature Audio</div>
                    <div className="text-stone-400 text-[11px]">Load custom .mp3 / .wav for dinosaur roars &amp; calls</div>
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".mp3,.wav,.ogg"
                    onChange={handleAudioUpload}
                    className="hidden"
                  />
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3 py-1.5 bg-stone-800 hover:bg-stone-700 text-stone-200 rounded-lg flex items-center gap-1.5 font-mono cursor-pointer transition-colors"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Select Audio
                  </button>
                </div>
                {audioDropStatus && (
                  <div className="text-xs text-emerald-400 font-mono flex items-center gap-1.5">
                    <Check className="w-4 h-4" />
                    {audioDropStatus}
                  </div>
                )}
              </div>

              {/* Mobile & Tablet Touch Controls */}
              {onSetTouchControlsMode && (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-bold text-white font-['Chakra_Petch']">
                      <Smartphone className="w-4 h-4 text-cyan-300" />
                      MOBILE &amp; TABLET TOUCH CONTROLS
                    </div>
                    <span className="text-[11px] font-mono text-stone-400">
                      Virtual Joystick + Swipe-Orbit + Action Pads
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        ['auto', 'Auto-Detect', 'Shows on touch screens'],
                        ['on', 'Always On', 'Show on any screen'],
                        ['off', 'Disabled', 'Keyboard & mouse only'],
                      ] as const
                    ).map(([mode, title, sub]) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => onSetTouchControlsMode(mode)}
                        className={`py-2 px-3 rounded-xl border text-left transition-all cursor-pointer ${
                          touchControlsMode === mode
                            ? 'bg-cyan-400 text-black border-cyan-300 font-bold'
                            : 'bg-[#1c1916] border-[#382f24] text-stone-300 hover:border-cyan-400/50'
                        }`}
                      >
                        <div className="text-xs font-['Chakra_Petch'] font-bold">{title}</div>
                        <div className={`text-[10px] font-mono mt-0.5 ${touchControlsMode === mode ? 'text-black/75' : 'text-stone-400'}`}>
                          {sub}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Compact Keybinds */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2 text-sm font-bold text-white font-['Chakra_Petch']">
                  <Keyboard className="w-4 h-4 text-stone-400" />
                  KEY EXPEDITION SHORTCUTS
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-xs font-mono bg-[#131922] border border-white/10 p-3.5 rounded-xl">
                  <div className="flex justify-between py-1 border-b border-white/10">
                    <span className="text-stone-400">[F5]</span>
                    <span className="text-[#84a98c]">Quick-Save to Slot 1</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-white/10">
                    <span className="text-stone-400">[B] / [T] / [Z]</span>
                    <span className="text-[#f4a261]">Build Mode · Material · Undo</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-white/10">
                    <span className="text-stone-400">[V] / [L]</span>
                    <span className="text-[#f4a261]">Board Vehicle · Headlamp Light</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-white/10">
                    <span className="text-stone-400">[F1] / [H]</span>
                    <span className="text-[#84a98c]">Toggle Minimal / Photo HUD</span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-stone-400">[E] / [C] / [G]</span>
                    <span className="text-[#f4a261]">Harvest / Forage · Craft · Guide</span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-stone-400">[M] / [Q] / [Esc]</span>
                    <span className="text-[#f4a261]">Map · Quests · Pause Menu</span>
                  </div>
                </div>
              </div>

              {/* DEM Sources & Attribution Info Modal Trigger */}
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[#131922] border border-amber-500/30 p-3.5 rounded-xl">
                <div>
                  <div className="text-xs font-bold text-amber-200 font-['Chakra_Petch'] uppercase tracking-wider">
                    Global Elevation &amp; DEM Data Sources
                  </div>
                  <div className="text-[11px] text-stone-300 mt-0.5">
                    Mapterhorn Terrarium (z13 + oversampling), Copernicus WorldDEM-30 &amp; NRCan OGL – Canada
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsAttributionOpen(true)}
                  className="px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/45 text-amber-200 text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Info className="w-3.5 h-3.5" />
                  <span>DEM Attribution</span>
                </button>
              </div>
            </>
          )}

          {/* =============================================================== */}
          {/* TAB 2: SAVE & LOAD (3 SLOTS + AUTO-SAVE + .JSON BACKUP)         */}
          {/* =============================================================== */}
          {activeTab === 'save_load' && (
            <div className="flex flex-col gap-4">
              {/* Cloud Saves & Cross-Device Sync Card */}
              <div className="bg-[#12191f] border border-sky-500/35 rounded-xl px-4 py-3.5 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {cloudUser?.photoURL ? (
                      <img
                        src={cloudUser.photoURL}
                        alt={cloudUser.displayName ?? 'Explorer'}
                        referrerPolicy="no-referrer"
                        className="w-9 h-9 rounded-xl border border-sky-400/50 object-cover shrink-0"
                      />
                    ) : (
                      <div className="p-2 rounded-lg bg-sky-500/15 border border-sky-400/40 text-sky-300 shrink-0">
                        <Cloud className="w-4 h-4" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-bold uppercase tracking-wider text-sky-300 font-['Chakra_Petch'] flex items-center gap-2">
                        <span>Cloud Saves &amp; Cross-Device Sync</span>
                        {cloudUser && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-[9px] font-mono text-emerald-200">
                            CONNECTED
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-stone-300 truncate mt-0.5">
                        {!cloudAuthReady
                          ? 'Checking explorer session...'
                          : cloudUser
                            ? `${cloudUser.displayName || 'STRATA Explorer'}${cloudUser.email ? ` (${cloudUser.email})` : ''}`
                            : 'Sign in with Google to back up your expeditions, camp builds & specimens across devices.'}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {cloudUser ? (
                      <>
                        {onSyncAllLocalToCloud && (
                          <button
                            type="button"
                            disabled={cloudBusy}
                            onClick={async () => {
                              const res = await onSyncAllLocalToCloud();
                              showSaveToast(res.ok, res.message);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/50 text-sky-100 text-xs font-bold font-['Chakra_Petch'] flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            <CloudUpload className="w-3.5 h-3.5" />
                            <span>{cloudBusy ? 'Syncing...' : 'Sync All to Cloud'}</span>
                          </button>
                        )}
                        {onCloudRefresh && (
                          <button
                            type="button"
                            disabled={cloudBusy}
                            onClick={async () => {
                              const res = await onCloudRefresh();
                              showSaveToast(res.ok, res.message);
                            }}
                            title="Refresh cloud save slots"
                            className="px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-mono flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            <RefreshCw className={`w-3.5 h-3.5 ${cloudBusy ? 'animate-spin' : ''}`} />
                            <span>Refresh</span>
                          </button>
                        )}
                        {onCloudSignOut && (
                          <button
                            type="button"
                            disabled={cloudBusy}
                            onClick={async () => {
                              await onCloudSignOut();
                              showSaveToast(true, 'Signed out of Cloud Sync. Local saves remain active.');
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-stone-800/90 hover:bg-rose-950/70 border border-stone-700 hover:border-rose-500/45 text-stone-300 hover:text-rose-200 text-xs font-bold font-['Chakra_Petch'] flex items-center gap-1 cursor-pointer"
                          >
                            <LogOut className="w-3.5 h-3.5" />
                            <span>Sign Out</span>
                          </button>
                        )}
                      </>
                    ) : (
                      onCloudSignIn && (
                        <OfficialGoogleSignInButton
                          disabled={!cloudAuthReady || cloudBusy}
                          label={cloudBusy ? 'Signing In...' : 'Sign in with Google'}
                          onClick={async () => {
                            const res = await onCloudSignIn();
                            showSaveToast(res.ok, res.message);
                          }}
                        />
                      )
                    )}
                  </div>
                </div>
              </div>

              {/* Top Backup & Quick-Save Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 bg-[#131922] border border-[#84a98c]/35 rounded-xl px-4 py-3.5">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-[#84a98c] font-['Chakra_Petch'] flex flex-wrap items-center gap-2">
                    <span>Unified Multi-Region Save System</span>
                    <span className="text-[10.5px] font-mono text-stone-300 font-normal">
                      · Last Saved: {formatTimestamp(latestSavedAtMs)}
                    </span>
                  </div>
                  <div className="text-[11px] text-stone-400 mt-0.5">
                    Saves coordinates, survival, full inventory, regional bases, tamed saddles &amp; Costa Rica animals. Auto-Saves every 60s or press{' '}
                    <span className="font-mono text-[#84a98c]">[F5]</span>.
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  {onQuickSaveNow && (
                    <button
                      type="button"
                      onClick={() => {
                        onQuickSaveNow();
                        showSaveToast(true, 'Expedition progress saved now!');
                      }}
                      className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-[#d48b28] to-[#f4a261] hover:brightness-105 text-black text-xs font-extrabold font-['Chakra_Petch'] flex items-center gap-1.5 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      Save Now
                    </button>
                  )}
                  <button
                    onClick={() => {
                      onExportSaveJson();
                      showSaveToast(true, 'Exported current world state to .json backup file!');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#84a98c]/18 hover:bg-[#84a98c]/30 border border-[#84a98c]/45 text-[#d8e8dc] text-xs font-bold font-['Chakra_Petch'] flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export (.json)
                  </button>
                  <input
                    ref={saveImportRef}
                    type="file"
                    accept=".json,application/json"
                    onChange={handleImportFile}
                    className="hidden"
                  />
                  <button
                    onClick={() => saveImportRef.current?.click()}
                    className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/45 text-amber-200 text-xs font-bold font-['Chakra_Petch'] flex items-center gap-1.5 cursor-pointer"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    Import Save
                  </button>
                  {onResetSave && (
                    confirmResetAll ? (
                      <button
                        onClick={() => {
                          onResetSave();
                          setConfirmResetAll(false);
                          showSaveToast(true, 'All local expedition saves, specimens & camp builds reset!');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 border border-rose-400 text-white text-xs font-bold font-['Chakra_Petch'] flex items-center gap-1.5 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Confirm Reset
                      </button>
                    ) : (
                      <button
                        onClick={() => setConfirmResetAll(true)}
                        className="px-3 py-1.5 rounded-lg bg-rose-950/60 hover:bg-rose-900/70 border border-rose-500/45 text-rose-200 text-xs font-bold font-['Chakra_Petch'] flex items-center gap-1.5 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Reset Save
                      </button>
                    )
                  )}
                </div>
              </div>

              {saveFeedback && (
                <div
                  className={`px-3.5 py-2 rounded-lg border text-xs font-mono flex items-center gap-2 ${
                    saveFeedback.ok
                      ? 'bg-emerald-950/60 border-emerald-500/45 text-emerald-200'
                      : 'bg-rose-950/60 border-rose-500/45 text-rose-200'
                  }`}
                >
                  <Check className="w-4 h-4 shrink-0" />
                  <span>{saveFeedback.text}</span>
                </div>
              )}

              {/* 4 Unified Slots (Auto-Save + Slot 1, 2, 3) */}
              <div className="flex flex-col gap-2.5">
                {saveSummaries.map((slot) => {
                  const isAuto = slot.slotId === 'autosave';
                  const slotTitle = isAuto
                    ? 'AUTO-SAVE (ROLLING 60s / PRE-GATE)'
                    : `SAVE SLOT ${slot.slotId.replace('slot_', '')}`;
                  const cloudEntry = cloudSlots[slot.slotId];

                  return (
                    <div
                      key={slot.slotId}
                      className={`p-3.5 rounded-xl border transition-colors ${
                        slot.exists || cloudEntry
                          ? isAuto
                            ? 'bg-[#171b1e] border-cyan-500/35'
                            : 'bg-[#1a1714] border-[#d48b28]/35'
                          : 'bg-[#151311] border-stone-800/80'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`text-xs font-bold font-['Chakra_Petch'] tracking-wider ${
                                isAuto ? 'text-cyan-300' : 'text-[#f4a261]'
                              }`}
                            >
                              {slotTitle}
                            </span>
                            {slot.exists && (
                              <span className="text-[10px] font-mono text-stone-400 flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                Local: {formatTimestamp(slot.savedAt)}
                              </span>
                            )}
                            {cloudUser && cloudEntry && (
                              <span className="text-[10px] font-mono text-sky-300 bg-sky-500/15 border border-sky-400/35 px-1.5 py-0.5 rounded flex items-center gap-1">
                                <Cloud className="w-3 h-3" />
                                Cloud: {cloudEntry.summary.regionName} ({formatTimestamp(cloudEntry.cloudUpdatedAtMs)})
                              </span>
                            )}
                          </div>

                          {slot.exists ? (
                            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-stone-300">
                              <span className="text-amber-200 font-bold">{slot.regionName}</span>
                              <span className="text-stone-500">·</span>
                              <span>{slot.dayTimeLabel}</span>
                              <span className="text-stone-500">·</span>
                              <span className="flex items-center gap-1 text-stone-200">
                                <Hammer className="w-3 h-3 text-amber-400" />
                                {slot.builtPiecesCount} Built
                              </span>
                              <span className="text-stone-500">·</span>
                              <span className="flex items-center gap-1 text-emerald-300">
                                <Sparkles className="w-3 h-3" />
                                {slot.costaRicaDinosCount} Costa Rica Dinos
                              </span>
                              <span className="text-stone-500">·</span>
                              <span className="text-cyan-300">{slot.xp} XP</span>
                            </div>
                          ) : cloudEntry ? (
                            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-sky-200">
                              <span className="font-bold">{cloudEntry.summary.regionName} (Cloud Only)</span>
                              <span className="text-stone-500">·</span>
                              <span>{cloudEntry.summary.dayTimeLabel}</span>
                              <span className="text-stone-500">·</span>
                              <span>{cloudEntry.summary.builtPiecesCount} Built</span>
                              <span className="text-stone-500">·</span>
                              <span>{cloudEntry.summary.xp} XP</span>
                            </div>
                          ) : (
                            <div className="mt-1 text-[11px] font-mono text-stone-500">
                              Empty slot — click Save to store your expedition snapshot here.
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                          {!isAuto && (
                            <button
                              onClick={() => {
                                onSaveSlot(slot.slotId);
                                showSaveToast(true, `Saved expedition to ${slotTitle}.`);
                              }}
                              className="px-3 py-1.5 rounded-lg bg-[#d48b28] hover:bg-[#f4a261] text-black text-xs font-bold font-['Chakra_Petch'] flex items-center gap-1 cursor-pointer"
                            >
                              <Save className="w-3.5 h-3.5" />
                              Save
                            </button>
                          )}
                          <button
                            disabled={!slot.exists}
                            onClick={() => {
                              onLoadSlot(slot.slotId);
                              onClose();
                            }}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold font-['Chakra_Petch'] flex items-center gap-1 ${
                              slot.exists
                                ? 'bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/50 text-emerald-200 cursor-pointer'
                                : 'bg-stone-800/40 text-stone-600 border border-stone-800 cursor-not-allowed'
                            }`}
                          >
                            <FolderOpen className="w-3.5 h-3.5" />
                            Load
                          </button>
                          {cloudUser && onUploadSlotToCloud && (
                            <button
                              type="button"
                              disabled={cloudBusy}
                              onClick={async () => {
                                const res = await onUploadSlotToCloud(slot.slotId);
                                showSaveToast(res.ok, res.message);
                              }}
                              title="Upload this slot to your Cloud account"
                              className="px-2.5 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/45 text-sky-200 text-xs font-bold font-['Chakra_Petch'] flex items-center gap-1 cursor-pointer disabled:opacity-50"
                            >
                              <CloudUpload className="w-3.5 h-3.5" />
                              <span>Cloud</span>
                            </button>
                          )}
                          {cloudUser && cloudEntry && onLoadSlotFromCloud && (
                            <button
                              type="button"
                              disabled={cloudBusy}
                              onClick={async () => {
                                const res = await onLoadSlotFromCloud(slot.slotId);
                                showSaveToast(res.ok, res.message);
                                if (res.ok) onClose();
                              }}
                              title="Restore this slot from Cloud"
                              className="px-2.5 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/50 text-cyan-200 text-xs font-bold font-['Chakra_Petch'] flex items-center gap-1 cursor-pointer disabled:opacity-50"
                            >
                              <CloudDownload className="w-3.5 h-3.5" />
                              <span>Restore</span>
                            </button>
                          )}
                          {cloudUser && cloudEntry && onDeleteCloudSlot && (
                            confirmDeleteCloudSlot === slot.slotId ? (
                              <button
                                type="button"
                                disabled={cloudBusy}
                                onClick={async () => {
                                  const res = await onDeleteCloudSlot(slot.slotId);
                                  setConfirmDeleteCloudSlot(null);
                                  showSaveToast(res.ok, res.message);
                                }}
                                className="px-2 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-bold cursor-pointer"
                              >
                                Del Cloud?
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={cloudBusy}
                                onClick={() => setConfirmDeleteCloudSlot(slot.slotId)}
                                title="Delete cloud copy"
                                className="p-1.5 rounded-lg bg-sky-950/60 hover:bg-rose-900/60 border border-sky-500/25 text-sky-300 hover:text-rose-300 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )
                          )}
                          {slot.exists && (
                            <button
                              onClick={() => {
                                onExportSaveJson(slot.slotId);
                                showSaveToast(true, `Downloaded ${slotTitle} backup .json.`);
                              }}
                              title="Download this slot as .json backup"
                              className="p-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {slot.exists && (
                            confirmDeleteSlot === slot.slotId ? (
                              <button
                                onClick={() => {
                                  onDeleteSlot(slot.slotId);
                                  setConfirmDeleteSlot(null);
                                  showSaveToast(true, `Cleared local ${slotTitle}.`);
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-bold cursor-pointer"
                              >
                                Confirm
                              </button>
                            ) : (
                              <button
                                onClick={() => setConfirmDeleteSlot(slot.slotId)}
                                title="Delete local slot"
                                className="p-1.5 rounded-lg bg-stone-800/80 hover:bg-rose-900/60 text-stone-400 hover:text-rose-300 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* TAB 3: CONTROLS & FIELD SHORTCUTS                               */}
          {/* =============================================================== */}
          {activeTab === 'controls' && (
            <div className="flex flex-col gap-3.5">
              <div className="bg-[#131922] border border-white/12 rounded-xl px-4 py-3">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#f4a261] font-['Chakra_Petch']">
                  <Keyboard className="w-4 h-4" />
                  EXPEDITION CONTROLS &amp; SURVIVAL SHORTCUTS
                </div>
                <p className="text-[11px] text-stone-300 mt-1 leading-relaxed">
                  Polar Chill: light Torch [F], craft &amp; wear Fur Parka, or shelter indoors. Saltwater hurts hydration — desalinate at a Campfire or Solar Still.
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {SETTINGS_CONTROL_GROUPS.map((group) => (
                  <div
                    key={group.title}
                    className="p-3.5 rounded-xl bg-[#131922] border border-white/10 space-y-2"
                  >
                    <div className="text-xs font-bold uppercase tracking-wider text-[#f4a261] font-['Chakra_Petch']">
                      {group.title}
                    </div>
                    {group.rows.map(([key, desc]) => (
                      <div
                        key={key}
                        className="flex flex-col gap-0.5 text-[11px] border-t border-white/8 pt-1.5"
                      >
                        <span className="font-mono font-bold text-[#84a98c]">{key}</span>
                        <span className="text-stone-300 leading-snug">{desc}</span>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* TAB 4: OPT-IN BETA FEATURES LAB                                 */}
          {/* =============================================================== */}
          {activeTab === 'beta_lab' && (
            <div className="flex flex-col gap-3.5">
              <div className="bg-[#121a20] border border-cyan-500/35 rounded-xl px-4 py-3 flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-cyan-300 font-['Chakra_Petch']">
                    <FlaskConical className="w-4 h-4" />
                    OPT-IN EXPERIMENTAL BETA LAB
                  </div>
                  <p className="text-[11px] text-stone-300 mt-1 leading-relaxed">
                    Toggle individual experimental systems ON or OFF anytime. Preferences persist automatically, and a subtle{' '}
                    <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 font-mono text-[10px]">
                      BETA
                    </span>{' '}
                    indicator appears on the HUD only when at least one lab module is active.
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-2.5">
                {BETA_FEATURE_META.map((feat) => {
                  const enabled = betaConfig[feat.key];
                  return (
                    <div
                      key={feat.key}
                      className={`p-3.5 rounded-xl border transition-all flex items-start justify-between gap-4 ${
                        enabled
                          ? 'bg-[#131d24] border-cyan-400/50'
                          : 'bg-[#131922] border-white/10 hover:border-white/25'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 border border-cyan-400/35 text-[9px] font-mono font-bold text-cyan-300 tracking-wider">
                            BETA · {feat.tag}
                          </span>
                          <span className="text-xs sm:text-sm font-bold text-stone-100 font-['Chakra_Petch']">
                            {feat.title}
                          </span>
                          {feat.hotkey && (
                            <span className="px-1.5 py-0.5 rounded bg-stone-800 text-amber-300 font-mono text-[10px]">
                              {feat.hotkey}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-stone-400 mt-1.5 leading-relaxed">
                          {feat.description}
                        </p>
                      </div>

                      <button
                        onClick={() => onToggleBetaFeature(feat.key)}
                        className={`shrink-0 px-3.5 py-2 rounded-lg text-xs font-bold font-['Chakra_Petch'] tracking-wider border transition-all cursor-pointer min-w-[74px] ${
                          enabled
                            ? 'bg-cyan-400 text-black border-cyan-300 shadow-md shadow-cyan-500/20'
                            : 'bg-stone-800/80 text-stone-300 border-stone-700 hover:border-cyan-500/40'
                        }`}
                      >
                        {enabled ? 'ON' : 'OFF'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          {/* =============================================================== */}
          {/* TAB 5: GOOGLE DRIVE (BACKUPS, RESTORE & FILE MANAGER)           */}
          {/* =============================================================== */}
          {activeTab === 'google_drive' && (
            <GoogleDrivePanel
              cloudUserEmail={cloudUser?.email}
              cloudUserName={cloudUser?.displayName}
              onBuildBackupJson={onBuildDriveBackupJson}
              onImportSaveJson={onImportSaveJson}
              onSignedInUser={() => {
                if (onCloudRefresh) {
                  void onCloudRefresh();
                }
              }}
            />
          )}
          {/* =============================================================== */}
          {/* TAB 6: GOOGLE SHEETS (EXPEDITION LOGBOOKS & FIELD DATA SYNC)    */}
          {/* =============================================================== */}
          {activeTab === 'google_sheets' && (
            <GoogleSheetsPanel
              cloudUserEmail={cloudUser?.email}
              cloudUserName={cloudUser?.displayName}
              onBuildExpeditionSheetData={onBuildExpeditionSheetData}
              onSignedInUser={() => {
                if (onCloudRefresh) {
                  void onCloudRefresh();
                }
              }}
            />
          )}
        </div>

        {/* Footer */}
        <div className="px-3 sm:px-6 py-3 border-t border-white/10 bg-[#10161d] flex flex-wrap items-center justify-between gap-2 text-xs text-stone-400 shrink-0">
          <span>
            {activeTab === 'save_load'
              ? 'Use Save Now, Export (.json), or Google Drive to back up your world permanently.'
              : activeTab === 'controls'
                ? 'Press [Esc] anytime to pause or adjust Sensitivity, Render Distance & Audio.'
                : activeTab === 'google_drive'
                  ? 'Google Drive saves are stored in your STRATA Expedition Saves folder.'
                  : activeTab === 'google_sheets'
                    ? 'Google Sheets syncs your live STRATA discoveries, resources, and expedition logs.'
                    : activeTab === 'beta_lab'
                      ? `${activeBetaCount} of ${BETA_FEATURE_META.length} experimental BETA modules active.`
                      : 'Settings & Beta toggles persist automatically in browser storage.'}
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-[#d48b28] hover:bg-[#f4a261] text-black font-bold rounded-lg font-['Chakra_Petch'] cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>

      <DemAttributionModal
        isOpen={isAttributionOpen}
        onClose={() => setIsAttributionOpen(false)}
      />
    </div>
  );
};
