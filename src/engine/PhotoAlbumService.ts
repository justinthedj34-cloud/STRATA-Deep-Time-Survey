// ============================================================================
// PhotoAlbumService — Local Thumbnail + Full-Res IDB Store & CloudSave Metadata
// ============================================================================
// Strictly NEVER puts base64 image blobs into CloudSaveService / Firestore!
// - Stores up to 24 compressed ~320x180 JPEG thumbnails locally in localStorage.
// - Stores matching full-resolution PNG blobs in lightweight IndexedDB so
//   "Download PNG" exports crisp full-res documentary stills.
// - Exposes lightweight metadata-only records for CloudSaveService sync.

export type PhotoBehaviorTag =
  | 'Nesting'
  | 'Herd'
  | 'Ambush/Stalking'
  | 'Tamed/Mounted'
  | 'Multi-Species'
  | 'Wildlife';

export type PhotoRatingTier =
  | 'BRONZE SHOT'
  | 'SILVER SHOT'
  | 'GOLD SHOT'
  | 'PLATINUM SHOT';

export interface PhotoAlbumMeta {
  id: string;
  speciesId: string;
  speciesName: string;
  behaviorTag: PhotoBehaviorTag;
  rating: PhotoRatingTier;
  score: number;
  xpBonus: number;
  gpsLabel: string;
  eraLabel: string;
  distanceM: number;
  zoomX: number;
  capturedAtMs: number;
}

export interface LocalPhotoEntry extends PhotoAlbumMeta {
  thumbDataUrl?: string;
}

const MAX_ALBUM_PHOTOS = 24;
const THUMB_STORAGE_KEY = 'strata_field_photo_album_v1';
const IDB_NAME = 'strata_field_photo_fullres_v1';
const IDB_STORE = 'fullres_pngs';

type AlbumListener = (photos: LocalPhotoEntry[]) => void;

class PhotoAlbumServiceImpl {
  private entries: LocalPhotoEntry[] = [];
  private listeners = new Set<AlbumListener>();
  private initialized = false;
  private dbPromise: Promise<IDBDatabase | null> | null = null;

  private ensureInit(): void {
    if (this.initialized) return;
    this.initialized = true;
    try {
      const raw = window.localStorage.getItem(THUMB_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          this.entries = parsed
            .filter((e) => e && typeof e.id === 'string' && typeof e.speciesName === 'string')
            .slice(0, MAX_ALBUM_PHOTOS);
        }
      }
    } catch {
      this.entries = [];
    }
  }

  private persistLocal(): void {
    try {
      window.localStorage.setItem(
        THUMB_STORAGE_KEY,
        JSON.stringify(this.entries.slice(0, MAX_ALBUM_PHOTOS)),
      );
    } catch {
      // If quota tight, trim oldest thumbnail dataUrls while preserving metadata
      try {
        const trimmed = this.entries.slice(0, MAX_ALBUM_PHOTOS).map((e, idx) =>
          idx >= 12 ? { ...e, thumbDataUrl: undefined } : e,
        );
        window.localStorage.setItem(THUMB_STORAGE_KEY, JSON.stringify(trimmed));
      } catch {
        // Non-fatal
      }
    }
  }

  private notify(): void {
    const snap = this.getAllPhotos();
    this.listeners.forEach((cb) => {
      try {
        cb(snap);
      } catch {
        // ignore listener failure
      }
    });
  }

  private openIdb(): Promise<IDBDatabase | null> {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      return Promise.resolve(null);
    }
    if (this.dbPromise) return this.dbPromise;
    this.dbPromise = new Promise((resolve) => {
      try {
        const req = window.indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) {
            db.createObjectStore(IDB_STORE);
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    return this.dbPromise;
  }

  private async putFullResIdb(id: string, pngDataUrl: string): Promise<void> {
    const db = await this.openIdb();
    if (!db) return;
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put(pngDataUrl, id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  private async deleteFullResIdb(id: string): Promise<void> {
    const db = await this.openIdb();
    if (!db) return;
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  public async getFullResPng(id: string): Promise<string | null> {
    this.ensureInit();
    const db = await this.openIdb();
    if (db) {
      const found = await new Promise<string | null>((resolve) => {
        try {
          const tx = db.transaction(IDB_STORE, 'readonly');
          const req = tx.objectStore(IDB_STORE).get(id);
          req.onsuccess = () => resolve(typeof req.result === 'string' ? req.result : null);
          req.onerror = () => resolve(null);
        } catch {
          resolve(null);
        }
      });
      if (found) return found;
    }
    const entry = this.entries.find((e) => e.id === id);
    return entry?.thumbDataUrl ?? null;
  }

  public getAllPhotos(): LocalPhotoEntry[] {
    this.ensureInit();
    return this.entries.map((e) => ({ ...e }));
  }

  /**
   * Returns lightweight metadata ONLY (strictly zero base64 thumbnails!) for CloudSaveService.
   */
  public getPhotoMetaForCloudSave(): PhotoAlbumMeta[] {
    this.ensureInit();
    return this.entries.slice(0, MAX_ALBUM_PHOTOS).map((e) => ({
      id: e.id,
      speciesId: e.speciesId,
      speciesName: e.speciesName,
      behaviorTag: e.behaviorTag,
      rating: e.rating,
      score: e.score,
      xpBonus: e.xpBonus,
      gpsLabel: e.gpsLabel,
      eraLabel: e.eraLabel,
      distanceM: e.distanceM,
      zoomX: e.zoomX,
      capturedAtMs: e.capturedAtMs,
    }));
  }

  /**
   * Merges lightweight cloud photo metadata with locally cached thumbnails without overwriting local images.
   */
  public mergeCloudPhotoMeta(cloudMeta: PhotoAlbumMeta[] | undefined): void {
    this.ensureInit();
    if (!Array.isArray(cloudMeta) || cloudMeta.length === 0) return;
    const byId = new Map<string, LocalPhotoEntry>();
    for (const local of this.entries) {
      byId.set(local.id, local);
    }
    for (const meta of cloudMeta) {
      if (!meta || typeof meta.id !== 'string') continue;
      const existing = byId.get(meta.id);
      if (existing) {
        byId.set(meta.id, {
          ...meta,
          thumbDataUrl: existing.thumbDataUrl,
        });
      } else {
        byId.set(meta.id, { ...meta });
      }
    }
    this.entries = Array.from(byId.values())
      .sort((a, b) => (b.capturedAtMs || 0) - (a.capturedAtMs || 0))
      .slice(0, MAX_ALBUM_PHOTOS);
    this.persistLocal();
    this.notify();
  }

  public hasPhotographedSpecies(speciesId: string): boolean {
    this.ensureInit();
    if (!speciesId) return false;
    return this.entries.some((e) => e.speciesId === speciesId);
  }

  /**
   * Returns the highest-scoring captured thumbnail for a given species (for [G] Compendium cards).
   */
  public getSpeciesBestThumb(speciesId: string): string | null {
    this.ensureInit();
    if (!speciesId) return null;
    let best: LocalPhotoEntry | null = null;
    for (const e of this.entries) {
      if (e.speciesId === speciesId && e.thumbDataUrl) {
        if (!best || e.score > best.score || e.capturedAtMs > best.capturedAtMs) {
          best = e;
        }
      }
    }
    return best?.thumbDataUrl ?? null;
  }

  /**
   * Captures a compressed ~320x180 JPEG thumbnail locally and stores full-res PNG in IndexedDB.
   */
  public saveCapturedPhoto(
    sourceCanvas: HTMLCanvasElement,
    meta: Omit<PhotoAlbumMeta, 'id' | 'capturedAtMs'>,
  ): LocalPhotoEntry {
    this.ensureInit();
    const id = `doc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const capturedAtMs = Date.now();

    // Generate compressed 320x180 JPEG thumbnail (fast, ~12-18 KB)
    let thumbDataUrl = '';
    try {
      const thumbW = 320;
      const thumbH = 180;
      const off = document.createElement('canvas');
      off.width = thumbW;
      off.height = thumbH;
      const ctx = off.getContext('2d');
      if (ctx) {
        const srcW = sourceCanvas.width || 1280;
        const srcH = sourceCanvas.height || 720;
        const srcAspect = srcW / Math.max(1, srcH);
        const dstAspect = thumbW / thumbH;
        let sx = 0;
        let sy = 0;
        let sw = srcW;
        let sh = srcH;
        if (srcAspect > dstAspect) {
          sw = srcH * dstAspect;
          sx = (srcW - sw) * 0.5;
        } else {
          sh = srcW / dstAspect;
          sy = (srcH - sh) * 0.5;
        }
        ctx.drawImage(sourceCanvas, sx, sy, sw, sh, 0, 0, thumbW, thumbH);
        thumbDataUrl = off.toDataURL('image/jpeg', 0.72);
      }
    } catch {
      thumbDataUrl = '';
    }

    // Save full-res PNG to IndexedDB asynchronously (never blocks render loop or Firestore)
    try {
      const fullPng = sourceCanvas.toDataURL('image/png');
      void this.putFullResIdb(id, fullPng);
    } catch {
      // Non-fatal
    }

    const entry: LocalPhotoEntry = {
      ...meta,
      id,
      capturedAtMs,
      thumbDataUrl,
    };

    // Enforce 24-photo cap and prune evicted full-res PNG from IDB
    this.entries.unshift(entry);
    if (this.entries.length > MAX_ALBUM_PHOTOS) {
      const removed = this.entries.splice(MAX_ALBUM_PHOTOS);
      for (const old of removed) {
        void this.deleteFullResIdb(old.id);
      }
    }

    this.persistLocal();
    this.notify();
    return entry;
  }

  public deletePhoto(id: string): void {
    this.ensureInit();
    const before = this.entries.length;
    this.entries = this.entries.filter((e) => e.id !== id);
    if (this.entries.length !== before) {
      void this.deleteFullResIdb(id);
      this.persistLocal();
      this.notify();
    }
  }

  public subscribe(listener: AlbumListener): () => void {
    this.ensureInit();
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}

export const PhotoAlbumService = new PhotoAlbumServiceImpl();
