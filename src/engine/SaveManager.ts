/**
 * SaveManager.ts
 * Unified, versioned Save Game System for STRATA:
 * - 3 Manual Slots (slot_1, slot_2, slot_3) + 1 Rolling Auto-Save (autosave)
 * - Captures Player & Survival, Crafting/Weapon Inventory, Multi-Region Buildings & Chests,
 *   Vehicles & Cargo, Quests, Field Guide unlocks, Prehistoric Gate Manifest,
 *   Modern Costa Rica (77 km²) Sanctuary residents, and BETA LAB preferences.
 * - Supports full .json Export (download) and .json Import (restore/load) backups.
 */

import {
  CapturedSpecimen,
  ExpeditionRegionId,
  QuestProgressState,
  SanctuaryAnimal,
} from '../types/paleo';
import { ERA_WORLD_ORDER, getEraWorldSpec, normalizeExpeditionRegionId } from './EraWorldRegistry';
import { getEromangaSlice, setEromangaSlice, EromangaSliceId } from './EromangaBiome';
import { getZealandiaSlice, setZealandiaSlice, ZealandiaTimeSliceId } from './ZealandiaBiome';
import { getLaramidiaSlice, setLaramidiaSlice, LaramidiaSliceId } from './LaramidiaBiome';
import {
  AlbertaHorizonId,
  getActiveAlbertaHorizon,
  setActiveAlbertaHorizon,
  getKpgAshCoalEnabled,
  setKpgAshCoalEnabled,
} from './AlbertaCanyonBiome';
import { PersistedSurvivalState, SurvivalSystem } from './SurvivalSystem';
import { WeaponInventoryState } from './PrimitiveWeaponSystem';
import { QuestSystem } from './QuestSystem';
import { PrehistoricGateSystem } from './PrehistoricGateSystem';
import { WorldCalendar } from './WorldCalendar';
import { BetaFeatureManager, BetaFeaturesConfig } from './BetaFeatures';
import { getActiveRealLocationSector, setRealLocationSectorIndex } from './PermianCutlerBiome';
import { VehicleType } from './VehicleController';
import {
  loadUnlockedMuseumSpecimens,
  saveUnlockedMuseumSpecimens,
  resetUnlockedMuseumSpecimens,
} from '../data/museumSpecimens';
import { PhotoAlbumService, type PhotoAlbumMeta } from './PhotoAlbumService';

export type SaveSlotId = 'autosave' | 'slot_1' | 'slot_2' | 'slot_3';

export const SAVE_SLOT_IDS: SaveSlotId[] = ['autosave', 'slot_1', 'slot_2', 'slot_3'];

export const SAVE_FORMAT_VERSION = 2;

export interface SavedVehiclePose {
  id: string;
  type: VehicleType;
  x: number;
  y: number;
  z: number;
  rotY: number;
  durability: number;
  isAnchored?: boolean;
}

export interface UnifiedSavePayload {
  version: number;
  slotId: SaveSlotId;
  savedAt: number;
  label: string;
  // Player & World location
  world: {
    activeRegion: ExpeditionRegionId;
    sectorIndex: number;
    eromangaSlice: EromangaSliceId;
    zealandiaSlice: ZealandiaTimeSliceId;
    laramidiaSlice?: LaramidiaSliceId;
    albertaHorizon?: AlbertaHorizonId;
    kpgAshCoalEnabled?: boolean;
    totalDays: number;
    formattedClock: string;
    formattedDate: string;
  };
  player: {
    x: number;
    y: number;
    z: number;
    heading: number;
    health: number;
    maxHealth: number;
    stamina: number;
    maxStamina: number;
    xp: number;
    activeTool: string;
  };
  // Survival meters, foods, trophies, storage chest, vehicle trunk
  survival: PersistedSurvivalState;
  // Crafting resources & weapons/ammo & crafted building kits
  craftingResources: Record<string, number>;
  craftedKits?: Record<string, number>;
  weapons: WeaponInventoryState;
  // Multi-region placed buildings keyed by region ID
  buildingsByRegion: Record<string, unknown[]>;
  // Vehicles in active region
  vehiclesByRegion: Record<string, SavedVehiclePose[]>;
  // Quests & Field Guide discoveries
  quests: {
    state: QuestProgressState;
    distinctHits: Record<string, string[]>;
  };
  fieldGuide: {
    scannedSpeciesIds: string[];
    discoveredPermianEras: string[];
    collectedPermianSpecimens: string[];
    discoveredAlbertaEras: string[];
    collectedAlbertaSpecimens: string[];
    discoveredIceAgeZones: string[];
    collectedIceAgeSpecimens: string[];
    discoveredKemKemZones: string[];
    collectedKemKemSpecimens: string[];
    museumSpecimens?: Record<string, number>;
    photoAlbumMeta?: PhotoAlbumMeta[];
  };
  // Prehistoric Gate Manifest & Costa Rica Sanctuary animals
  gateCaptured: CapturedSpecimen[];
  sanctuaryAnimals: SanctuaryAnimal[];
  // Optional BETA Lab state
  betaFeatures: BetaFeaturesConfig;
}

export interface SaveSlotSummary {
  slotId: SaveSlotId;
  exists: boolean;
  savedAt: number;
  regionId?: ExpeditionRegionId;
  regionName: string;
  dayTimeLabel: string;
  builtPiecesCount: number;
  costaRicaDinosCount: number;
  xp: number;
  scannedCount: number;
  completedQuestsCount: number;
}

export interface LiveCaptureContext {
  activeRegion: ExpeditionRegionId;
  playerPos: { x: number; y: number; z: number; heading: number };
  health: number;
  maxHealth: number;
  stamina: number;
  maxStamina: number;
  xp: number;
  activeTool: string;
  survivalSystem: SurvivalSystem;
  craftingResources: Record<string, number>;
  craftedKits?: Record<string, number>;
  weaponInventory?: WeaponInventoryState;
  activeRegionVehicles: SavedVehiclePose[];
  scannedSpeciesIds: string[];
  discoveredPermianEras: string[];
  collectedPermianSpecimens: string[];
  discoveredAlbertaEras: string[];
  collectedAlbertaSpecimens: string[];
  discoveredIceAgeZones: string[];
  collectedIceAgeSpecimens: string[];
  discoveredKemKemZones: string[];
  collectedKemKemSpecimens: string[];
}

const SLOT_KEY_PREFIX = 'strata_unified_save_v2_';
const VEHICLE_REGION_CACHE_KEY = 'strata_saved_vehicles_by_region_v1';
const WEAPON_STORAGE_KEY = 'strata_primitive_weapons_v1';
const CRAFTED_KITS_KEY = 'strata_crafted_build_kits_v1';

function readCraftedKitsFallback(): Record<string, number> {
  try {
    const raw = window.localStorage.getItem(CRAFTED_KITS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const clean: Record<string, number> = {};
    if (parsed && typeof parsed === 'object') {
      for (const [k, v] of Object.entries(parsed)) {
        if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
          clean[k] = Math.floor(v);
        }
      }
    }
    return clean;
  } catch {
    return {};
  }
}

function readAllRegionBuildingsFromStorage(): Record<string, unknown[]> {
  const out: Record<string, unknown[]> = {};
  const prefix = 'strata_base_structures_v1_';
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (!key || !key.startsWith(prefix)) continue;
      const suffix = key.slice(prefix.length);
      if (!suffix.includes('__')) continue; // Skip legacy un-scoped keys so old builds don't bleed across eras/sectors
      const raw = window.localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        out[suffix] = parsed;
      }
    }
  } catch {
    // Ignore storage errors
  }
  return out;
}

function readAllRegionVehiclesCache(): Record<string, SavedVehiclePose[]> {
  try {
    const raw = window.localStorage.getItem(VEHICLE_REGION_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, SavedVehiclePose[]>) : {};
  } catch {
    return {};
  }
}

function writeAllRegionVehiclesCache(map: Record<string, SavedVehiclePose[]>): void {
  try {
    window.localStorage.setItem(VEHICLE_REGION_CACHE_KEY, JSON.stringify(map));
  } catch {
    // Ignore quota errors
  }
}

function readWeaponInventoryFallback(): WeaponInventoryState {
  try {
    const raw = window.localStorage.getItem(WEAPON_STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as WeaponInventoryState;
    }
  } catch {
    // Ignore
  }
  return {
    woodSpears: 1,
    stoneSpears: 0,
    hasOrePike: false,
    hasWoodBow: false,
    woodArrows: 0,
    stoneArrows: 0,
    oreArrows: 0,
    fletchedStoneArrows: 0,
    feathers: 0,
    activeArrowTier: 'wood',
    tranqDarts: 10,
    heavyTranqDarts: 2,
    activeTranqTier: 'standard',
    pickaxeTier: 1,
    hasObsidianPickaxe: false,
    hasTitaniumCorePickaxe: false,
    hasCrystalHalberd: false,
    hasCrystalMagnum: false,
    magnumAmmo: 0,
  };
}

export class SaveManager {
  public static getSlotStorageKey(slotId: SaveSlotId): string {
    return `${SLOT_KEY_PREFIX}${slotId}`;
  }

  public static cacheRegionVehicles(regionId: ExpeditionRegionId, vehicles: SavedVehiclePose[]): void {
    const cache = readAllRegionVehiclesCache();
    cache[regionId] = vehicles;
    writeAllRegionVehiclesCache(cache);
  }

  public static getCachedVehiclesForRegion(regionId: ExpeditionRegionId): SavedVehiclePose[] | null {
    const cache = readAllRegionVehiclesCache();
    const list = cache[regionId];
    return Array.isArray(list) && list.length > 0 ? list : null;
  }

  public static buildPayload(slotId: SaveSlotId, ctx: LiveCaptureContext, customLabel?: string): UnifiedSavePayload {
    const cal = WorldCalendar.getDate();
    const spec = getEraWorldSpec(ctx.activeRegion);
    const activeSec = getActiveRealLocationSector(ctx.activeRegion);

    // Ensure survival & vehicle caches are up to date
    ctx.survivalSystem.saveToStorage();
    const vehiclesByRegion = readAllRegionVehiclesCache();
    if (ctx.activeRegionVehicles.length > 0) {
      vehiclesByRegion[ctx.activeRegion] = ctx.activeRegionVehicles;
      writeAllRegionVehiclesCache(vehiclesByRegion);
    }

    const buildingsByRegion = readAllRegionBuildingsFromStorage();

    return {
      version: SAVE_FORMAT_VERSION,
      slotId,
      savedAt: Date.now(),
      label: customLabel ?? (slotId === 'autosave' ? 'Auto-Save' : `Expedition ${slotId.replace('slot_', 'Slot ')}`),
      world: {
        activeRegion: ctx.activeRegion,
        sectorIndex: activeSec.index,
        eromangaSlice: getEromangaSlice(),
        zealandiaSlice: getZealandiaSlice(),
        laramidiaSlice: getLaramidiaSlice(),
        albertaHorizon: getActiveAlbertaHorizon(),
        kpgAshCoalEnabled: getKpgAshCoalEnabled(),
        totalDays: cal.totalDays,
        formattedClock: cal.formattedClock,
        formattedDate: cal.formattedShort,
      },
      player: {
        x: Number(ctx.playerPos.x.toFixed(2)),
        y: Number(ctx.playerPos.y.toFixed(2)),
        z: Number(ctx.playerPos.z.toFixed(2)),
        heading: Number(ctx.playerPos.heading.toFixed(3)),
        health: Math.round(ctx.health),
        maxHealth: Math.round(ctx.maxHealth),
        stamina: Math.round(ctx.stamina),
        maxStamina: Math.round(ctx.maxStamina),
        xp: Math.round(ctx.xp),
        activeTool: ctx.activeTool,
      },
      survival: ctx.survivalSystem.exportPersistedState(),
      craftingResources: { ...ctx.craftingResources },
      craftedKits: ctx.craftedKits ? { ...ctx.craftedKits } : readCraftedKitsFallback(),
      weapons: ctx.weaponInventory ? { ...ctx.weaponInventory } : readWeaponInventoryFallback(),
      buildingsByRegion,
      vehiclesByRegion,
      quests: QuestSystem.exportState(),
      fieldGuide: {
        scannedSpeciesIds: Array.from(new Set(ctx.scannedSpeciesIds)),
        discoveredPermianEras: [...ctx.discoveredPermianEras],
        collectedPermianSpecimens: [...ctx.collectedPermianSpecimens],
        discoveredAlbertaEras: [...ctx.discoveredAlbertaEras],
        collectedAlbertaSpecimens: [...ctx.collectedAlbertaSpecimens],
        discoveredIceAgeZones: [...ctx.discoveredIceAgeZones],
        collectedIceAgeSpecimens: [...ctx.collectedIceAgeSpecimens],
        discoveredKemKemZones: [...ctx.discoveredKemKemZones],
        collectedKemKemSpecimens: [...ctx.collectedKemKemSpecimens],
        museumSpecimens: loadUnlockedMuseumSpecimens(),
        photoAlbumMeta: PhotoAlbumService.getPhotoMetaForCloudSave(),
      },
      gateCaptured: PrehistoricGateSystem.getCapturedSpecimens(),
      sanctuaryAnimals: PrehistoricGateSystem.getSanctuaryAnimals(),
      betaFeatures: BetaFeatureManager.getConfig(),
    };
  }

  public static saveToSlot(slotId: SaveSlotId, ctx: LiveCaptureContext, customLabel?: string): {
    ok: boolean;
    payload?: UnifiedSavePayload;
    error?: string;
  } {
    try {
      const payload = this.buildPayload(slotId, ctx, customLabel);
      window.localStorage.setItem(this.getSlotStorageKey(slotId), JSON.stringify(payload));
      return { ok: true, payload };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Browser storage quota exceeded' };
    }
  }

  public static readSlot(slotId: SaveSlotId): UnifiedSavePayload | null {
    try {
      const raw = window.localStorage.getItem(this.getSlotStorageKey(slotId));
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<UnifiedSavePayload>;
      if (!parsed || !parsed.world || !parsed.player) return null;
      return parsed as UnifiedSavePayload;
    } catch {
      return null;
    }
  }

  public static deleteSlot(slotId: SaveSlotId): void {
    try {
      window.localStorage.removeItem(this.getSlotStorageKey(slotId));
    } catch {
      // Ignore
    }
  }

  public static resetAllProgress(survivalSystem: SurvivalSystem): void {
    try {
      for (const slotId of SAVE_SLOT_IDS) {
        window.localStorage.removeItem(this.getSlotStorageKey(slotId));
      }
      for (let i = window.localStorage.length - 1; i >= 0; i--) {
        const k = window.localStorage.key(i);
        if (k && k.startsWith('strata_base_structures_v1_')) {
          window.localStorage.removeItem(k);
        }
      }
      window.localStorage.removeItem(VEHICLE_REGION_CACHE_KEY);
      window.localStorage.removeItem(WEAPON_STORAGE_KEY);
      window.localStorage.removeItem('strata_paleoclimate_survival_v1');
      window.localStorage.removeItem('strata_permian_discovered_eras_v1');
      window.localStorage.removeItem('strata_permian_specimens_v1');
      window.localStorage.removeItem('strata_alberta_discovered_eras_v1');
      window.localStorage.removeItem('strata_alberta_specimens_v1');
      window.localStorage.removeItem('strata_ice_age_discovered_zones_v1');
      window.localStorage.removeItem('strata_ice_age_specimens_v1');
      window.localStorage.removeItem('strata_kem_kem_discovered_zones_v1');
      window.localStorage.removeItem('strata_kem_kem_specimens_v1');
      window.localStorage.removeItem('strata_active_region_v1');
      window.localStorage.removeItem('strata_alberta_horizon_v1');
      window.localStorage.removeItem('strata_kpg_event_enabled_v1');
      window.localStorage.removeItem('strata_crafted_build_kits_v1');
    } catch {
      // Ignore storage errors
    }
    resetUnlockedMuseumSpecimens();
    QuestSystem.restoreState({
      state: { progressByQuestId: {}, completedQuestIds: [], unlockedBadgeIds: [] },
      distinctHits: {},
    });
    PrehistoricGateSystem.replaceManifestState([], []);
    const freshSurvival = new SurvivalSystem();
    survivalSystem.restorePersistedState(freshSurvival.exportPersistedState());
  }

  public static summarizePayload(slotId: SaveSlotId, payload: UnifiedSavePayload | null): SaveSlotSummary {
    if (!payload) {
      return {
        slotId,
        exists: false,
        savedAt: 0,
        regionName: 'Empty Slot',
        dayTimeLabel: '—',
        builtPiecesCount: 0,
        costaRicaDinosCount: 0,
        xp: 0,
        scannedCount: 0,
        completedQuestsCount: 0,
      };
    }

    const regionId = normalizeExpeditionRegionId(payload.world.activeRegion);
    const spec = getEraWorldSpec(regionId);
    let builtPiecesCount = 0;
    if (payload.buildingsByRegion && typeof payload.buildingsByRegion === 'object') {
      for (const arr of Object.values(payload.buildingsByRegion)) {
        if (Array.isArray(arr)) builtPiecesCount += arr.length;
      }
    }

    return {
      slotId,
      exists: true,
      savedAt: payload.savedAt || Date.now(),
      regionId,
      regionName: spec.shortName,
      dayTimeLabel: payload.world.formattedDate || 'Day 1 · 08:30',
      builtPiecesCount,
      costaRicaDinosCount: Array.isArray(payload.sanctuaryAnimals) ? payload.sanctuaryAnimals.length : 0,
      xp: payload.player?.xp ?? 0,
      scannedCount: payload.fieldGuide?.scannedSpeciesIds?.length ?? 0,
      completedQuestsCount: payload.quests?.state?.completedQuestIds?.length ?? 0,
    };
  }

  public static writeSlotPayload(slotId: SaveSlotId, payload: UnifiedSavePayload): boolean {
    try {
      const normalized: UnifiedSavePayload = { ...payload, slotId };
      window.localStorage.setItem(this.getSlotStorageKey(slotId), JSON.stringify(normalized));
      return true;
    } catch {
      return false;
    }
  }

  public static getSlotSummary(slotId: SaveSlotId): SaveSlotSummary {
    return this.summarizePayload(slotId, this.readSlot(slotId));
  }

  public static getAllSlotSummaries(): SaveSlotSummary[] {
    return SAVE_SLOT_IDS.map((id) => this.getSlotSummary(id));
  }

  /**
   * Writes all subsystems inside a UnifiedSavePayload back to browser storage & singleton managers.
   * Caller (App.tsx) then remounts GameCanvas at the saved region/coordinates and hydrates React state.
   */
  public static applyPayloadToSubsystems(
    payload: UnifiedSavePayload,
    survivalSystem: SurvivalSystem
  ): {
    targetRegion: ExpeditionRegionId;
    playerPos: { x: number; y: number; z: number; heading: number };
  } {
    const targetRegion = normalizeExpeditionRegionId(payload.world.activeRegion);

    // 1. Time slices & sector index & Calendar
    if (payload.world.eromangaSlice) {
      setEromangaSlice(payload.world.eromangaSlice);
    }
    if (payload.world.zealandiaSlice) {
      setZealandiaSlice(payload.world.zealandiaSlice);
    }
    if (payload.world.laramidiaSlice) {
      setLaramidiaSlice(payload.world.laramidiaSlice);
    }
    if (payload.world.albertaHorizon) {
      setActiveAlbertaHorizon(payload.world.albertaHorizon);
    }
    if (typeof payload.world.kpgAshCoalEnabled === 'boolean') {
      setKpgAshCoalEnabled(payload.world.kpgAshCoalEnabled);
    }
    if (typeof payload.world.sectorIndex === 'number') {
      setRealLocationSectorIndex(targetRegion, payload.world.sectorIndex);
    }
    if (typeof payload.world.totalDays === 'number') {
      WorldCalendar.setTotalDays(payload.world.totalDays);
    }

    // 2. Survival, foods, trophies, storage chest, vehicle trunk
    if (payload.survival) {
      survivalSystem.restorePersistedState(payload.survival);
    }

    // 3. Weapon inventory & crafted kits
    if (payload.weapons) {
      try {
        window.localStorage.setItem(WEAPON_STORAGE_KEY, JSON.stringify(payload.weapons));
      } catch {
        // Ignore
      }
    }
    if (payload.craftedKits && typeof payload.craftedKits === 'object') {
      try {
        window.localStorage.setItem(CRAFTED_KITS_KEY, JSON.stringify(payload.craftedKits));
      } catch {
        // Ignore
      }
    }

    // 4. Multi-region+era buildings (replace every scoped entry cleanly so deleted/old builds never bleed across eras/sectors!)
    try {
      for (let i = window.localStorage.length - 1; i >= 0; i--) {
        const k = window.localStorage.key(i);
        if (k && k.startsWith('strata_base_structures_v1_')) {
          window.localStorage.removeItem(k);
        }
      }
      if (payload.buildingsByRegion && typeof payload.buildingsByRegion === 'object') {
        const entries = Object.entries(payload.buildingsByRegion);
        for (const [suffix, list] of entries) {
          if (!suffix.includes('__')) continue;
          if (!Array.isArray(list) || list.length === 0) continue;
          const regionPrefix = suffix.split('__')[0];
          const normPrefix = normalizeExpeditionRegionId(regionPrefix);
          if (normPrefix === regionPrefix) {
            window.localStorage.setItem(`strata_base_structures_v1_${suffix}`, JSON.stringify(list));
          }
        }
        for (const [suffix, list] of entries) {
          if (!suffix.includes('__')) continue;
          if (!Array.isArray(list) || list.length === 0) continue;
          const parts = suffix.split('__');
          const regionPrefix = parts[0];
          const normPrefix = normalizeExpeditionRegionId(regionPrefix);
          if (normPrefix !== regionPrefix) {
            const targetKey = `strata_base_structures_v1_${normPrefix}__${parts.slice(1).join('__')}`;
            if (!window.localStorage.getItem(targetKey)) {
              window.localStorage.setItem(targetKey, JSON.stringify(list));
            }
          }
        }
      }
    } catch {
      // Ignore
    }

    // 5. Saved vehicles per region
    if (payload.vehiclesByRegion && typeof payload.vehiclesByRegion === 'object') {
      writeAllRegionVehiclesCache(payload.vehiclesByRegion);
    }

    // 6. Quests
    if (payload.quests) {
      QuestSystem.restoreState(payload.quests);
    }

    // 7. Field Guide zone persistence keys
    const fg = payload.fieldGuide;
    if (fg) {
      try {
        localStorage.setItem('strata_permian_discovered_eras_v1', JSON.stringify(fg.discoveredPermianEras ?? ['cedar_mesa']));
        localStorage.setItem('strata_permian_specimens_v1', JSON.stringify(fg.collectedPermianSpecimens ?? []));
        localStorage.setItem('strata_alberta_discovered_eras_v1', JSON.stringify(fg.discoveredAlbertaEras ?? ['horseshoe_canyon']));
        localStorage.setItem('strata_alberta_specimens_v1', JSON.stringify(fg.collectedAlbertaSpecimens ?? []));
        localStorage.setItem('strata_ice_age_discovered_zones_v1', JSON.stringify(fg.discoveredIceAgeZones ?? ['mammoth_steppe']));
        localStorage.setItem('strata_ice_age_specimens_v1', JSON.stringify(fg.collectedIceAgeSpecimens ?? []));
        localStorage.setItem('strata_kem_kem_discovered_zones_v1', JSON.stringify(fg.discoveredKemKemZones ?? ['taouz_oasis_flats']));
        localStorage.setItem('strata_kem_kem_specimens_v1', JSON.stringify(fg.collectedKemKemSpecimens ?? []));
      } catch {
        // Ignore
      }
      saveUnlockedMuseumSpecimens(fg.museumSpecimens ?? {});
      if (Array.isArray(fg.photoAlbumMeta) && fg.photoAlbumMeta.length > 0) {
        PhotoAlbumService.mergeCloudPhotoMeta(fg.photoAlbumMeta);
      }
    }

    // 8. Prehistoric Gate Capture Manifest & Costa Rica Sanctuary animals
    PrehistoricGateSystem.replaceManifestState(
      payload.gateCaptured ?? [],
      payload.sanctuaryAnimals ?? []
    );

    // 9. BETA Lab settings (if present in save)
    if (payload.betaFeatures) {
      BetaFeatureManager.setAll(payload.betaFeatures);
    }

    return {
      targetRegion,
      playerPos: {
        x: payload.player?.x ?? 0,
        y: payload.player?.y ?? 0,
        z: payload.player?.z ?? 0,
        heading: payload.player?.heading ?? 0,
      },
    };
  }

  public static exportPayloadToJsonFile(payload: UnifiedSavePayload): void {
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateStamp = new Date(payload.savedAt || Date.now())
      .toISOString()
      .slice(0, 16)
      .replace('T', '_')
      .replace(':', '-');
    a.href = url;
    a.download = `strata_save_${payload.world.activeRegion}_${dateStamp}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  public static parseImportedJson(rawJson: string): {
    ok: boolean;
    payload?: UnifiedSavePayload;
    error?: string;
  } {
    try {
      const parsed = JSON.parse(rawJson) as Partial<UnifiedSavePayload>;
      if (!parsed || typeof parsed !== 'object') {
        return { ok: false, error: 'File is not a valid JSON object.' };
      }
      if (!parsed.world?.activeRegion || !parsed.player) {
        return { ok: false, error: 'Missing required STRATA save fields (world / player).' };
      }
      const normalized: UnifiedSavePayload = {
        version: parsed.version ?? SAVE_FORMAT_VERSION,
        slotId: parsed.slotId ?? 'slot_1',
        savedAt: parsed.savedAt ?? Date.now(),
        label: parsed.label ?? 'Imported Save',
        world: {
          activeRegion: normalizeExpeditionRegionId(parsed.world.activeRegion),
          sectorIndex: parsed.world.sectorIndex ?? 0,
          eromangaSlice: parsed.world.eromangaSlice ?? 'winton_regression',
          zealandiaSlice: parsed.world.zealandiaSlice ?? 'zealandia_cretaceous',
          laramidiaSlice: parsed.world.laramidiaSlice ?? getLaramidiaSlice(),
          albertaHorizon: parsed.world.albertaHorizon ?? getActiveAlbertaHorizon(),
          kpgAshCoalEnabled:
            typeof parsed.world.kpgAshCoalEnabled === 'boolean'
              ? parsed.world.kpgAshCoalEnabled
              : getKpgAshCoalEnabled(),
          totalDays: parsed.world.totalDays ?? 8.5 / 24.0,
          formattedClock: parsed.world.formattedClock ?? '08:30',
          formattedDate: parsed.world.formattedDate ?? 'Day 1 · Mo 1 · 08:30',
        },
        player: {
          x: Number(parsed.player.x) || 0,
          y: Number(parsed.player.y) || 0,
          z: Number(parsed.player.z) || 0,
          heading: Number(parsed.player.heading) || 0,
          health: Number(parsed.player.health) || 100,
          maxHealth: Number(parsed.player.maxHealth) || 100,
          stamina: Number(parsed.player.stamina) || 100,
          maxStamina: Number(parsed.player.maxStamina) || 100,
          xp: Number(parsed.player.xp) || 250,
          activeTool: parsed.player.activeTool || 'rock_hammer',
        },
        survival: parsed.survival as PersistedSurvivalState,
        craftingResources: Object.fromEntries(
          Object.entries(parsed.craftingResources ?? {}).map(([k, v]) => [k, Math.max(0, Number(v) || 0)])
        ),
        craftedKits: parsed.craftedKits ?? readCraftedKitsFallback(),
        weapons: { ...readWeaponInventoryFallback(), ...(parsed.weapons ?? {}) },
        buildingsByRegion: parsed.buildingsByRegion ?? {},
        vehiclesByRegion: parsed.vehiclesByRegion ?? {},
        quests: parsed.quests ?? {
          state: { progressByQuestId: {}, completedQuestIds: [], unlockedBadgeIds: [] },
          distinctHits: {},
        },
        fieldGuide: {
          scannedSpeciesIds: parsed.fieldGuide?.scannedSpeciesIds ?? ['chasmosaurus', 'gorgosaurus'],
          discoveredPermianEras: parsed.fieldGuide?.discoveredPermianEras ?? ['cedar_mesa'],
          collectedPermianSpecimens: parsed.fieldGuide?.collectedPermianSpecimens ?? [],
          discoveredAlbertaEras: parsed.fieldGuide?.discoveredAlbertaEras ?? ['horseshoe_canyon'],
          collectedAlbertaSpecimens: parsed.fieldGuide?.collectedAlbertaSpecimens ?? [],
          discoveredIceAgeZones: parsed.fieldGuide?.discoveredIceAgeZones ?? ['mammoth_steppe'],
          collectedIceAgeSpecimens: parsed.fieldGuide?.collectedIceAgeSpecimens ?? [],
          discoveredKemKemZones: parsed.fieldGuide?.discoveredKemKemZones ?? ['taouz_oasis_flats'],
          collectedKemKemSpecimens: parsed.fieldGuide?.collectedKemKemSpecimens ?? [],
          museumSpecimens: parsed.fieldGuide?.museumSpecimens ?? {},
          photoAlbumMeta: Array.isArray(parsed.fieldGuide?.photoAlbumMeta)
            ? parsed.fieldGuide.photoAlbumMeta
            : [],
        },
        gateCaptured: Array.isArray(parsed.gateCaptured) ? parsed.gateCaptured : [],
        sanctuaryAnimals: Array.isArray(parsed.sanctuaryAnimals) ? parsed.sanctuaryAnimals : [],
        betaFeatures: parsed.betaFeatures ?? BetaFeatureManager.getConfig(),
      };
      return { ok: true, payload: normalized };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Failed to parse save JSON.' };
    }
  }
}
