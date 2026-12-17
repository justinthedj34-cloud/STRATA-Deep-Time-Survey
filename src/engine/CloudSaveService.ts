import {
  GoogleAuthProvider,
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import {
  clearCachedDriveAccessToken,
  setCachedDriveAccessToken,
} from './GoogleDriveService';
import {
  SAVE_FORMAT_VERSION,
  SAVE_SLOT_IDS,
  SaveManager,
  SaveSlotId,
  SaveSlotSummary,
  UnifiedSavePayload,
} from './SaveManager';
import { normalizeExpeditionRegionId } from './EraWorldRegistry';

export interface CloudSlotRecord {
  slotId: SaveSlotId;
  summary: SaveSlotSummary;
  payload: UnifiedSavePayload;
  cloudUpdatedAtMs: number;
  synced?: boolean;
}

export type CloudSlotsMap = Partial<Record<SaveSlotId, CloudSlotRecord>>;

function stripUndefinedDeep<T>(value: T): T {
  if (value === null || value === undefined) {
    return null as unknown as T;
  }
  if (typeof value === 'number') {
    return (Number.isFinite(value) ? value : 0) as unknown as T;
  }
  if (typeof value === 'string' || typeof value === 'boolean') {
    return value;
  }
  if (Array.isArray(value)) {
    const out: unknown[] = [];
    for (const item of value) {
      if (item !== undefined) {
        out.push(stripUndefinedDeep(item));
      }
    }
    return out as unknown as T;
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined && typeof v !== 'function' && typeof v !== 'symbol') {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return null as unknown as T;
}

function getSafeDisplayName(user: User): string {
  const raw = user.displayName || user.email?.split('@')[0] || 'STRATA Explorer';
  const trimmed = raw.trim().slice(0, 120);
  return trimmed.length > 0 ? trimmed : 'STRATA Explorer';
}

function getSafePhotoUrl(user: User): string | undefined {
  if (typeof user.photoURL === 'string' && user.photoURL.length > 0 && user.photoURL.length <= 512) {
    return user.photoURL;
  }
  return undefined;
}

function extractTimestampMs(val: unknown, fallbackMs: number): number {
  if (val instanceof Timestamp) {
    return val.toMillis();
  }
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return fallbackMs;
}

function isAuthOwnerReady(user: User | null | undefined): user is User {
  if (!user || !user.uid || user.isAnonymous) return false;
  const active = auth.currentUser;
  return Boolean(active && active.uid === user.uid);
}

function buildMutableCloudFields(slotId: SaveSlotId, payload: UnifiedSavePayload) {
  const activeRegion = normalizeExpeditionRegionId(payload.world.activeRegion);
  const summary = SaveManager.summarizePayload(slotId, payload);
  const version = Number.isFinite(payload.version)
    ? Math.min(100, Math.max(1, Math.round(payload.version)))
    : SAVE_FORMAT_VERSION;
  const savedAt = Number.isFinite(payload.savedAt) && payload.savedAt >= 0 ? payload.savedAt : Date.now();
  const labelRaw = (payload.label || (slotId === 'autosave' ? 'Auto-Save' : `Expedition ${slotId.replace('slot_', 'Slot ')}`)).trim();
  const label = labelRaw.slice(0, 80) || 'Expedition Save';
  const dayTimeLabel = (summary.dayTimeLabel || 'Day 1 · 08:30').slice(0, 64);

  const gateCaptured = Array.isArray(payload.gateCaptured)
    ? stripUndefinedDeep(payload.gateCaptured.slice(0, 250))
    : [];
  const sanctuaryAnimals = Array.isArray(payload.sanctuaryAnimals)
    ? stripUndefinedDeep(payload.sanctuaryAnimals.slice(0, 250))
    : [];

  return {
    version,
    savedAt,
    label,
    activeRegion,
    dayTimeLabel,
    xp: Math.max(0, Math.round(summary.xp)),
    scannedCount: Math.max(0, Math.round(summary.scannedCount)),
    builtPiecesCount: Math.max(0, Math.round(summary.builtPiecesCount)),
    costaRicaDinosCount: Math.max(0, Math.round(summary.costaRicaDinosCount)),
    world: stripUndefinedDeep({ ...(payload.world ?? {}), activeRegion }),
    player: stripUndefinedDeep(payload.player ?? {}),
    survival: stripUndefinedDeep(payload.survival ?? {}),
    craftingResources: stripUndefinedDeep(payload.craftingResources ?? {}),
    craftedKits: stripUndefinedDeep(payload.craftedKits ?? {}),
    weapons: stripUndefinedDeep(payload.weapons ?? {}),
    buildingsByRegion: stripUndefinedDeep(payload.buildingsByRegion ?? {}),
    vehiclesByRegion: stripUndefinedDeep(payload.vehiclesByRegion ?? {}),
    quests: stripUndefinedDeep(payload.quests ?? {}),
    fieldGuide: stripUndefinedDeep(payload.fieldGuide ?? {}),
    gateCaptured,
    sanctuaryAnimals,
    betaFeatures: stripUndefinedDeep(payload.betaFeatures ?? {}),
  };
}

function docDataToPayload(slotId: SaveSlotId, data: Record<string, unknown>): UnifiedSavePayload | null {
  if (!data || typeof data.world !== 'object' || typeof data.player !== 'object') {
    return null;
  }
  const world = data.world as UnifiedSavePayload['world'];
  return {
    version: typeof data.version === 'number' ? data.version : SAVE_FORMAT_VERSION,
    slotId,
    savedAt: typeof data.savedAt === 'number' ? data.savedAt : Date.now(),
    label: typeof data.label === 'string' ? data.label : 'Cloud Save',
    world: {
      ...world,
      activeRegion: normalizeExpeditionRegionId(world.activeRegion),
    },
    player: data.player as UnifiedSavePayload['player'],
    survival: data.survival as UnifiedSavePayload['survival'],
    craftingResources: (data.craftingResources as Record<string, number>) ?? {},
    craftedKits: (data.craftedKits as Record<string, number>) ?? {},
    weapons: data.weapons as UnifiedSavePayload['weapons'],
    buildingsByRegion: (data.buildingsByRegion as Record<string, unknown[]>) ?? {},
    vehiclesByRegion: (data.vehiclesByRegion as UnifiedSavePayload['vehiclesByRegion']) ?? {},
    quests: data.quests as UnifiedSavePayload['quests'],
    fieldGuide: data.fieldGuide as UnifiedSavePayload['fieldGuide'],
    gateCaptured: Array.isArray(data.gateCaptured) ? (data.gateCaptured as UnifiedSavePayload['gateCaptured']) : [],
    sanctuaryAnimals: Array.isArray(data.sanctuaryAnimals) ? (data.sanctuaryAnimals as UnifiedSavePayload['sanctuaryAnimals']) : [],
    betaFeatures: data.betaFeatures as UnifiedSavePayload['betaFeatures'],
  };
}

export class CloudSaveService {
  private static profileLocks = new Map<string, Promise<boolean>>();
  private static listLocks = new Map<string, Promise<CloudSlotsMap>>();
  private static slotWriteLocks = new Map<string, Promise<CloudSlotRecord>>();

  public static subscribeAuth(callback: (user: User | null) => void): () => void {
    return onAuthStateChanged(auth, callback);
  }

  public static async signInWithGoogle(): Promise<User> {
    const result = await signInWithPopup(auth, googleProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (credential?.accessToken) {
      setCachedDriveAccessToken(credential.accessToken);
    }
    await this.ensureExplorerProfile(result.user);
    return result.user;
  }

  public static async signOutExplorer(): Promise<void> {
    clearCachedDriveAccessToken();
    await signOut(auth);
  }

  public static async ensureExplorerProfile(user: User): Promise<boolean> {
    if (!isAuthOwnerReady(user)) {
      return false;
    }

    const existingLock = this.profileLocks.get(user.uid);
    if (existingLock) {
      return existingLock;
    }

    const work = (async (): Promise<boolean> => {
      const userPath = `users/${user.uid}`;
      const userRef = doc(db, 'users', user.uid);
      const displayName = getSafeDisplayName(user);
      const photoURL = getSafePhotoUrl(user);

      let snap;
      try {
        snap = await getDoc(userRef);
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, userPath);
      }

      if (!snap.exists()) {
        try {
          await setDoc(userRef, {
            uid: user.uid,
            displayName,
            ...(photoURL ? { photoURL } : {}),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          return true;
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, userPath);
        }
      } else {
        try {
          await updateDoc(userRef, {
            displayName,
            ...(photoURL ? { photoURL } : {}),
            updatedAt: serverTimestamp(),
          });
          return true;
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, userPath);
        }
      }
    })();

    this.profileLocks.set(user.uid, work);
    try {
      return await work;
    } finally {
      if (this.profileLocks.get(user.uid) === work) {
        this.profileLocks.delete(user.uid);
      }
    }
  }

  public static async saveSlotToCloud(
    user: User,
    slotId: SaveSlotId,
    payload: UnifiedSavePayload
  ): Promise<CloudSlotRecord> {
    const mutable = buildMutableCloudFields(slotId, payload);
    const normalizedPayload: UnifiedSavePayload = {
      ...payload,
      slotId,
      savedAt: mutable.savedAt,
      label: mutable.label,
      world: mutable.world,
    };
    const fallbackRecord: CloudSlotRecord = {
      slotId,
      summary: SaveManager.summarizePayload(slotId, normalizedPayload),
      payload: normalizedPayload,
      cloudUpdatedAtMs: mutable.savedAt,
      synced: false,
    };

    if (!isAuthOwnerReady(user)) {
      return fallbackRecord;
    }

    const lockKey = `${user.uid}/${slotId}`;
    const prev = this.slotWriteLocks.get(lockKey) ?? Promise.resolve(fallbackRecord);

    const run = prev
      .catch(() => fallbackRecord)
      .then(async (): Promise<CloudSlotRecord> => {
        if (!isAuthOwnerReady(user)) {
          return fallbackRecord;
        }

        const profileOk = await this.ensureExplorerProfile(user);
        if (!profileOk) {
          return fallbackRecord;
        }

        const slotPath = `users/${user.uid}/cloudSaves/${slotId}`;
        const slotRef = doc(db, 'users', user.uid, 'cloudSaves', slotId);
        let existingSnap;
        try {
          existingSnap = await getDoc(slotRef);
        } catch (error) {
          handleFirestoreError(error, OperationType.GET, slotPath);
        }

        if (!existingSnap.exists()) {
          try {
            await setDoc(slotRef, {
              ownerId: user.uid,
              slotId,
              ...mutable,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } catch (error) {
            handleFirestoreError(error, OperationType.CREATE, slotPath);
          }
        } else {
          try {
            await updateDoc(slotRef, {
              ...mutable,
              updatedAt: serverTimestamp(),
            });
          } catch (error) {
            handleFirestoreError(error, OperationType.UPDATE, slotPath);
          }
        }

        return {
          ...fallbackRecord,
          synced: true,
        };
      });

    this.slotWriteLocks.set(lockKey, run);
    try {
      return await run;
    } finally {
      if (this.slotWriteLocks.get(lockKey) === run) {
        this.slotWriteLocks.delete(lockKey);
      }
    }
  }

  public static async listCloudSaveSlots(user: User): Promise<CloudSlotsMap> {
    if (!isAuthOwnerReady(user)) {
      return {};
    }

    const existingList = this.listLocks.get(user.uid);
    if (existingList) {
      return existingList;
    }

    const work = (async (): Promise<CloudSlotsMap> => {
      const colPath = `users/${user.uid}/cloudSaves`;
      const q = query(
        collection(db, 'users', user.uid, 'cloudSaves'),
        where('ownerId', '==', user.uid),
        limit(4)
      );

      let snapshot;
      try {
        snapshot = await getDocs(q);
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, colPath);
      }

      const map: CloudSlotsMap = {};
      for (const docSnap of snapshot.docs) {
        const id = docSnap.id as SaveSlotId;
        if (!SAVE_SLOT_IDS.includes(id)) continue;
        const data = docSnap.data() as Record<string, unknown>;
        const payload = docDataToPayload(id, data);
        if (!payload) continue;
        const cloudUpdatedAtMs = extractTimestampMs(data.updatedAt, payload.savedAt);
        map[id] = {
          slotId: id,
          summary: SaveManager.summarizePayload(id, payload),
          payload,
          cloudUpdatedAtMs,
          synced: true,
        };
      }
      return map;
    })();

    this.listLocks.set(user.uid, work);
    try {
      return await work;
    } finally {
      if (this.listLocks.get(user.uid) === work) {
        this.listLocks.delete(user.uid);
      }
    }
  }

  public static async loadCloudSaveSlot(
    user: User,
    slotId: SaveSlotId
  ): Promise<UnifiedSavePayload | null> {
    if (!isAuthOwnerReady(user)) {
      return null;
    }
    const slotPath = `users/${user.uid}/cloudSaves/${slotId}`;
    const slotRef = doc(db, 'users', user.uid, 'cloudSaves', slotId);

    try {
      const snap = await getDoc(slotRef);
      if (!snap.exists()) return null;
      return docDataToPayload(slotId, snap.data() as Record<string, unknown>);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, slotPath);
    }
  }

  public static async deleteCloudSaveSlot(user: User, slotId: SaveSlotId): Promise<boolean> {
    if (!isAuthOwnerReady(user)) {
      return false;
    }
    const slotPath = `users/${user.uid}/cloudSaves/${slotId}`;
    const slotRef = doc(db, 'users', user.uid, 'cloudSaves', slotId);
    try {
      await deleteDoc(slotRef);
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, slotPath);
    }
  }
}
