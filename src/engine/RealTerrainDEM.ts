import { GeoProjection } from './GeoProjection';
import { CustomRiverSystem, VALLEY_WATER_Y } from './CustomRiverSystem';
import {
  CUTLER_BASE_WATER_ASL,
  EXPEDITION_REGIONS,
  computeCutlerElevationASL,
  getActiveRegion,
  getRealLocationSectorIndex,
  isRealDemRegion,
} from './PermianCutlerBiome';
import type { ExpeditionRegionId } from '../types/paleo';
import { applyAlbertaStrataSculpting, evaluateBearpawBay } from './AlbertaCanyonBiome';
import { ICE_AGE_BASE_WATER_ASL, computeIceAgeElevationASL } from './IceAgeBiome';
import {
  KEM_KEM_BASE_WATER_ASL,
  computeKemKemElevationASL,
} from './KemKemBiome';
import {
  ERA_WORLD_ORDER,
  ERA_WORLD_REGISTRY,
  getEraWorldSpec,
} from './EraWorldRegistry';
import { evaluatePaleoDEMElevation } from './RealWorldDEMTerrain';
import { evaluateSuncarvedCanyonsPoint } from './SuncarvedCanyonsTerrain';
import {
  CAIUA_OASIS_CONFIG,
  evaluateCaiuaOasisTerrainAndWater,
  getEromangaSectorHasOceanAt,
  getUnifiedCretaceousSectorAt,
} from './EromangaBiome';

export type BiomeZone = 'cliff_overlook' | 'terraced_slopes' | 'floodplain_prairie' | 'river_oxbow' | 'bearpaw_estuary';

export interface TerrainSample {
  y: number;            // Three.js relative Y (water plane at -118.0, cliff rim ~-2..0)
  elevationASL: number; // Relative elevation meters Above Sea Level (~674m to 815m)
  slope: number;        // 0 (flat) to 1.0 (vertical cliff)
  normalX: number;      // East/West normal component
  normalY: number;      // Upward normal component
  normalZ: number;      // North/South aspect (-1 = North facing cool slope, +1 = South facing)
  biome: BiomeZone;
  distanceToRiver: number;
}

export interface SurfaceNormalSample {
  y: number;
  nx: number;
  ny: number;
  nz: number;
  /** sin(slopeAngle) = sqrt(nx^2 + nz^2) in [0, 1] (0 = flat, 0.5 = 30 deg, 0.58 = 35.5 deg) */
  steepness: number;
  /** Unit horizontal downhill direction (0, 0 on flat ground) */
  downX: number;
  downZ: number;
}

export interface ChunkHeightGrid {
  chunkX: number;
  chunkZ: number;
  originX: number;
  originZ: number;
  size: number;
  segments: number;
  heights: Float32Array;
}

export type DEMTileProvider = 'Mapterhorn' | 'AWS Terrain' | 'Mixed' | 'Procedural';

export interface DEMStatusInfo {
  mode: 'TERRARIUM' | 'FALLBACK' | 'LOADING' | 'CUSTOM';
  loadedTilesZ13: number;
  loadedTilesZ14: number;
  pendingCount: number;
  failedCount: number;
  dataVersion: number;
  provider: DEMTileProvider;
  mapterhornTiles: number;
  awsFallbackTiles: number;
  oversamplingActive: boolean;
}

export interface RiverGuideSample {
  nearestX: number;
  nearestZ: number;
  distToChannel: number;
  /** Unit downstream flow tangent */
  dirX: number;
  dirZ: number;
  /** Signed lateral offset from channel centerline */
  signedOffset: number;
  /** Downstream progress along the active river corridor in meters */
  alongValleyMeters: number;
}

const TERRAIN_CHUNK_SIZE = 64.0;
const WORLD_WATER_Y = VALLEY_WATER_Y;
const BASE_WATER_ASL = 680.0;
const EARTH_R = 6378137.0;

export interface RealWorldDEMAnchor {
  id: string;
  name: string;
  lat: number;
  lon: number;
  regionId?: ExpeditionRegionId;
  expectedFloorASL: number;
}

export const REAL_WORLD_DEM_ANCHORS: ReadonlyArray<RealWorldDEMAnchor> = ERA_WORLD_ORDER.map((rid) => {
  const spec = ERA_WORLD_REGISTRY[rid];
  return {
    id: spec.id,
    name: spec.name,
    lat: spec.originLat,
    lon: spec.originLon,
    regionId: spec.id,
    expectedFloorASL: spec.originElevationASL,
  };
});

// ============================================================================
// NON-PERIODIC 2D SIMPLEX NOISE & ROTATED-OCTAVE FBM (ZERO sin*cos EGG-CARTONS!)
// ============================================================================
const GRAD2: ReadonlyArray<[number, number]> = [
  [1, 1], [-1, 1], [1, -1], [-1, -1],
  [1, 0], [-1, 0], [0, 1], [0, -1],
  [0.9239, 0.3827], [-0.9239, 0.3827], [0.9239, -0.3827], [-0.9239, -0.3827],
  [0.3827, 0.9239], [-0.3827, 0.9239], [0.3827, -0.9239], [-0.3827, -0.9239],
];

const PERM = new Uint8Array(512);
const PERM_MOD16 = new Uint8Array(512);
(() => {
  const p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) p[i] = i;
  let s = 13374219;
  for (let i = 255; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = s % (i + 1);
    const tmp = p[i];
    p[i] = p[j];
    p[j] = tmp;
  }
  for (let i = 0; i < 512; i++) {
    PERM[i] = p[i & 255];
    PERM_MOD16[i] = PERM[i] & 15;
  }
})();

const F2 = 0.5 * (Math.sqrt(3.0) - 1.0);
const G2 = (3.0 - Math.sqrt(3.0)) / 6.0;

function simplex2D(xin: number, yin: number): number {
  const s = (xin + yin) * F2;
  const i = Math.floor(xin + s);
  const j = Math.floor(yin + s);
  const t = (i + j) * G2;
  const x0 = xin - (i - t);
  const y0 = yin - (j - t);

  const i1 = x0 > y0 ? 1 : 0;
  const j1 = x0 > y0 ? 0 : 1;

  const x1 = x0 - i1 + G2;
  const y1 = y0 - j1 + G2;
  const x2 = x0 - 1.0 + 2.0 * G2;
  const y2 = y0 - 1.0 + 2.0 * G2;

  const ii = i & 255;
  const jj = j & 255;

  let n0 = 0.0;
  let t0 = 0.5 - x0 * x0 - y0 * y0;
  if (t0 > 0) {
    t0 *= t0;
    const g = GRAD2[PERM_MOD16[ii + PERM[jj]]];
    n0 = t0 * t0 * (g[0] * x0 + g[1] * y0);
  }

  let n1 = 0.0;
  let t1 = 0.5 - x1 * x1 - y1 * y1;
  if (t1 > 0) {
    t1 *= t1;
    const g = GRAD2[PERM_MOD16[ii + i1 + PERM[jj + j1]]];
    n1 = t1 * t1 * (g[0] * x1 + g[1] * y1);
  }

  let n2 = 0.0;
  let t2 = 0.5 - x2 * x2 - y2 * y2;
  if (t2 > 0) {
    t2 *= t2;
    const g = GRAD2[PERM_MOD16[ii + 1 + PERM[jj + 1]]];
    n2 = t2 * t2 * (g[0] * x2 + g[1] * y2);
  }

  return 70.0 * (n0 + n1 + n2);
}

/** Rotated-octave non-periodic FBM in [-1, 1] */
function fbm2D(x: number, y: number, octaves = 4, lacunarity = 2.03, gain = 0.5): number {
  let sum = 0.0;
  let amp = 0.5;
  let norm = 0.0;
  let px = x;
  let py = y;
  for (let o = 0; o < octaves; o++) {
    sum += amp * simplex2D(px, py);
    norm += amp;
    const nx = (0.8 * px - 0.6 * py) * lacunarity + 17.31;
    const ny = (0.6 * px + 0.8 * py) * lacunarity - 11.47;
    px = nx;
    py = ny;
    amp *= gain;
  }
  return norm > 0 ? sum / norm : 0;
}

/** Non-periodic ridged multifractal Simplex noise in [0, 1] for dendritic badlands coulees */
function ridgedFbm2D(x: number, y: number, octaves = 4): number {
  let sum = 0.0;
  let amp = 0.5;
  let norm = 0.0;
  let px = x;
  let py = y;
  for (let o = 0; o < octaves; o++) {
    const raw = simplex2D(px, py);
    const n = Math.max(0.0, 1.0 - Math.sqrt(raw * raw + 0.0036));
    sum += amp * n * n;
    norm += amp;
    const nx = (0.8 * px - 0.6 * py) * 2.11 + 29.13;
    const ny = (0.6 * px + 0.8 * py) * 2.11 + 7.61;
    px = nx;
    py = ny;
    amp *= 0.48;
  }
  return norm > 0 ? sum / norm : 0;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3.0 - 2.0 * t);
}

function catmullRomSafe(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  const v =
    0.5 *
    (2.0 * p1 +
      (-p0 + p2) * t +
      (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * t2 +
      (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * t3);
  const lo = Math.min(p1, p2);
  const hi = Math.max(p1, p2);
  return Math.max(lo, Math.min(hi, v));
}

function distToSegment(px: number, pz: number, ax: number, az: number, bx: number, bz: number): { dist: number; t: number } {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 0.0001) return { dist: Math.hypot(px - ax, pz - az), t: 0 };
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lenSq));
  return {
    dist: Math.hypot(px - (ax + dx * t), pz - (az + dz * t)),
    t,
  };
}

/**
 * RealTerrainDEM
 * Custom Lost Basin Canyon & Coulee Topography built around CustomRiverSystem:
 * - High badlands Crash Plateau at (0, 0) (~796m ASL) overlooking the winding river valley (~680m ASL)
 * - Navigable eastern coulee bench descending smoothly toward Great Bend Ford
 * - Elevated western Cascade Gorge creek shelf (694m ASL) plunging 14m into the emerald plunge pool
 * - Carved 2.5m-6.0m riverbeds, tributary creek, and 2 calm oxbow lagoons with zero valley flooding
 * - Exact barycentric triangle height sampling matching rendered chunk meshes
 */
class RealTerrainDEMService {
  private static readonly MAX_TERRARIUM_ZOOM = 13;
  private static readonly MAX_PENDING_TILES = 8;

  private tileCache: Map<string, Float32Array> = new Map();
  private readonly maxCachedTiles = 64;

  private pendingTiles: Set<string> = new Set();
  private failedTiles: Set<string> = new Set();
  private fetchQueue: { key: string; zoom: number; tileX: number; tileY: number; priority: number }[] = [];
  private activeFetches = 0;
  private readonly maxConcurrentFetches = 4;

  private loadedZ12Count = 0;
  private loadedZ13Count = 0;
  private loadedZ14Count = 0;
  private loadedMapterhornCount = 0;
  private loadedAwsCount = 0;
  private dataVersion = 1;
  private notifyTimer: number | null = null;

  private tileListeners: Set<() => void> = new Set();
  private chunkGrids: Map<string, ChunkHeightGrid> = new Map();
  private sectorFloorCache: Map<string, number> = new Map();
  private prefetchedOverviewKeys: Set<string> = new Set();
  private _rawHeightCache: Map<number, number> = new Map();
  private _terrainSampleCache: Map<number, TerrainSample> = new Map();
  private _sampleCacheRegion = '';
  private _sampleCacheVersion = -1;

  private ensureSpatialCacheValid(region: string): void {
    if (this._sampleCacheRegion !== region || this._sampleCacheVersion !== this.dataVersion) {
      this._rawHeightCache.clear();
      this._terrainSampleCache.clear();
      this._sampleCacheRegion = region;
      this._sampleCacheVersion = this.dataVersion;
    }
  }

  public onTileLoaded(listener: () => void): () => void {
    this.tileListeners.add(listener);
    return () => {
      this.tileListeners.delete(listener);
    };
  }

  private scheduleNotifyTileLoaded() {
    this.dataVersion++;
    this.sectorFloorCache.clear();
    this._rawHeightCache.clear();
    this._terrainSampleCache.clear();
    if (this.notifyTimer !== null) return;
    this.notifyTimer = window.setTimeout(() => {
      this.notifyTimer = null;
      this.tileListeners.forEach((cb) => cb());
    }, 90);
  }

  public getDataVersion(): number {
    return this.dataVersion;
  }

  public getDEMStatus(): DEMStatusInfo {
    const region = getActiveRegion();
    // Multi-continent Expandable Cretaceous Atlas uses instant deterministic procedural relief (0 network queue!)
    const usesTerrarium = isRealDemRegion(region) && region !== 'eromanga_winton';
    let mode: DEMStatusInfo['mode'] = 'CUSTOM';
    if (usesTerrarium) {
      if (this.loadedZ14Count > 0 || this.loadedZ13Count > 0 || this.loadedZ12Count > 0) {
        mode = 'TERRARIUM';
      } else if (this.pendingTiles.size > 0) {
        mode = 'LOADING';
      } else if (this.failedTiles.size > 0) {
        mode = 'FALLBACK';
      } else {
        mode = 'CUSTOM';
      }
    }
    const provider: DEMTileProvider = !usesTerrarium
      ? 'Procedural'
      : this.loadedMapterhornCount > 0 && this.loadedAwsCount > 0
        ? 'Mixed'
        : this.loadedMapterhornCount > 0
          ? 'Mapterhorn'
          : this.loadedAwsCount > 0
            ? 'AWS Terrain'
            : 'Procedural';
    return {
      mode,
      loadedTilesZ13: usesTerrarium ? this.loadedZ13Count + this.loadedZ12Count : 0,
      loadedTilesZ14: usesTerrarium ? this.loadedZ14Count : 0,
      pendingCount: usesTerrarium ? this.pendingTiles.size : 0,
      failedCount: usesTerrarium ? this.failedTiles.size : 0,
      dataVersion: this.dataVersion,
      provider,
      mapterhornTiles: usesTerrarium ? this.loadedMapterhornCount : 0,
      awsFallbackTiles: usesTerrarium ? this.loadedAwsCount : 0,
      oversamplingActive: usesTerrarium && this.loadedZ13Count > 0,
    };
  }

  /**
   * Completely flushes cached DEM tiles, pending queues & chunk height grids when flying
   * between regions or shifting +2km/-2km sectors so RAM stays flat and fresh DEM streams immediately.
   */
  public flushRegionCache(): void {
    this.tileCache.clear();
    this.pendingTiles.clear();
    this.failedTiles.clear();
    this.fetchQueue = [];
    this.loadedZ12Count = 0;
    this.loadedZ13Count = 0;
    this.loadedZ14Count = 0;
    this.loadedMapterhornCount = 0;
    this.loadedAwsCount = 0;
    this.chunkGrids.clear();
    this.sectorFloorCache.clear();
    this.prefetchedOverviewKeys.clear();
    if (this.notifyTimer !== null) {
      window.clearTimeout(this.notifyTimer);
      this.notifyTimer = null;
    }
    this.dataVersion++;
  }

  public registerChunkHeightGrid(grid: ChunkHeightGrid): void {
    this.chunkGrids.set(`${grid.chunkX}_${grid.chunkZ}`, grid);
  }

  public unregisterChunkHeightGrid(chunkX: number, chunkZ: number): void {
    this.chunkGrids.delete(`${chunkX}_${chunkZ}`);
  }

  public clearChunkHeightGrids(): void {
    this.chunkGrids.clear();
  }

  public latLonToGlobalPixel(lat: number, lon: number, zoom: number): { px: number; py: number } {
    const worldPixels = 256 * Math.pow(2, zoom);
    const clampedLat = Math.max(-85.05112878, Math.min(85.05112878, lat));
    const sinLat = Math.sin((clampedLat * Math.PI) / 180);
    const px = ((lon + 180.0) / 360.0) * worldPixels;
    const py = (0.5 - Math.log((1.0 + sinLat) / (1.0 - sinLat)) / (4.0 * Math.PI)) * worldPixels;
    return { px, py };
  }

  private getCachedTile(zoom: number, tileX: number, tileY: number): Float32Array | undefined {
    const key = `${zoom}_${tileX}_${tileY}`;
    const tile = this.tileCache.get(key);
    if (tile) {
      this.tileCache.delete(key);
      this.tileCache.set(key, tile);
    }
    return tile;
  }

  private sampleGlobalPixel(
    zoom: number,
    gx: number,
    gy: number,
    primaryTileX: number,
    primaryTileY: number,
    primaryTile: Float32Array
  ): number {
    const tileX = Math.floor(gx / 256);
    const tileY = Math.floor(gy / 256);

    if (tileX === primaryTileX && tileY === primaryTileY) {
      const lx = gx - tileX * 256;
      const ly = gy - tileY * 256;
      return primaryTile[ly * 256 + lx];
    }

    const neighbor = this.tileCache.get(`${zoom}_${tileX}_${tileY}`);
    if (neighbor) {
      const lx = gx - tileX * 256;
      const ly = gy - tileY * 256;
      return neighbor[ly * 256 + lx];
    }

    const clampedX = Math.max(0, Math.min(255, gx - primaryTileX * 256));
    const clampedY = Math.max(0, Math.min(255, gy - primaryTileY * 256));
    return primaryTile[clampedY * 256 + clampedX];
  }

  private sampleTerrariumBicubic(lat: number, lon: number, zoom: number): number | null {
    // Mapterhorn caps native Terrarium WebP tiles at z13 (204 above z13).
    // Any z14+ request is transparently oversampled via sub-pixel bicubic Catmull-Rom over cached z13!
    const nativeZoom = Math.min(zoom, RealTerrainDEMService.MAX_TERRARIUM_ZOOM);
    const { px, py } = this.latLonToGlobalPixel(lat, lon, nativeZoom);
    const cx = px - 0.5;
    const cy = py - 0.5;
    const ix = Math.floor(cx);
    const iy = Math.floor(cy);
    const fx = cx - ix;
    const fy = cy - iy;

    const primaryTileX = Math.floor(ix / 256);
    const primaryTileY = Math.floor(iy / 256);
    const primaryTile = this.getCachedTile(nativeZoom, primaryTileX, primaryTileY);
    if (!primaryTile) return null;

    const r0 = catmullRomSafe(
      this.sampleGlobalPixel(nativeZoom, ix - 1, iy - 1, primaryTileX, primaryTileY, primaryTile),
      this.sampleGlobalPixel(nativeZoom, ix, iy - 1, primaryTileX, primaryTileY, primaryTile),
      this.sampleGlobalPixel(nativeZoom, ix + 1, iy - 1, primaryTileX, primaryTileY, primaryTile),
      this.sampleGlobalPixel(nativeZoom, ix + 2, iy - 1, primaryTileX, primaryTileY, primaryTile),
      fx
    );
    const r1 = catmullRomSafe(
      this.sampleGlobalPixel(nativeZoom, ix - 1, iy, primaryTileX, primaryTileY, primaryTile),
      this.sampleGlobalPixel(nativeZoom, ix, iy, primaryTileX, primaryTileY, primaryTile),
      this.sampleGlobalPixel(nativeZoom, ix + 1, iy, primaryTileX, primaryTileY, primaryTile),
      this.sampleGlobalPixel(nativeZoom, ix + 2, iy, primaryTileX, primaryTileY, primaryTile),
      fx
    );
    const r2 = catmullRomSafe(
      this.sampleGlobalPixel(nativeZoom, ix - 1, iy + 1, primaryTileX, primaryTileY, primaryTile),
      this.sampleGlobalPixel(nativeZoom, ix, iy + 1, primaryTileX, primaryTileY, primaryTile),
      this.sampleGlobalPixel(nativeZoom, ix + 1, iy + 1, primaryTileX, primaryTileY, primaryTile),
      this.sampleGlobalPixel(nativeZoom, ix + 2, iy + 1, primaryTileX, primaryTileY, primaryTile),
      fx
    );
    const r3 = catmullRomSafe(
      this.sampleGlobalPixel(nativeZoom, ix - 1, iy + 2, primaryTileX, primaryTileY, primaryTile),
      this.sampleGlobalPixel(nativeZoom, ix, iy + 2, primaryTileX, primaryTileY, primaryTile),
      this.sampleGlobalPixel(nativeZoom, ix + 1, iy + 2, primaryTileX, primaryTileY, primaryTile),
      this.sampleGlobalPixel(nativeZoom, ix + 2, iy + 2, primaryTileX, primaryTileY, primaryTile),
      fx
    );

    return catmullRomSafe(r0, r1, r2, r3, fy);
  }

  private sampleTerrariumAtWorld(
    x: number,
    z: number,
    region: ExpeditionRegionId,
    preferredZoom: 12 | 13 | 14 = 13
  ): number | null {
    // Expandable Cretaceous Atlas & Suncarved Canyons use instant deterministic procedural relief (zero tile lag!)
    if (region === 'eromanga_winton' || region === 'suncarved_canyons') return null;
    const gps = GeoProjection.metersToLatLon(x, z, region);
    let val: number | null = null;
    if (preferredZoom >= 13) {
      val = this.sampleTerrariumBicubic(gps.lat, gps.lon, 13);
    }
    if (val === null) {
      val = this.sampleTerrariumBicubic(gps.lat, gps.lon, 12);
    }
    return val;
  }

  private sampleSiteTerrariumMeters(
    siteLat: number,
    siteLon: number,
    offsetX: number,
    offsetZ: number,
    preferredZoom: 12 | 13 | 14 = 13
  ): number | null {
    const cosLat = Math.cos((siteLat * Math.PI) / 180);
    const lat = siteLat + (-offsetZ / EARTH_R) * (180 / Math.PI);
    const lon = siteLon + (offsetX / (EARTH_R * cosLat)) * (180 / Math.PI);
    let val: number | null = null;
    if (preferredZoom >= 13) {
      val = this.sampleTerrariumBicubic(lat, lon, 13);
    }
    if (val === null) {
      val = this.sampleTerrariumBicubic(lat, lon, 12);
    }
    return val;
  }

  private getOrComputeSectorFloorTerrariumASL(region: ExpeditionRegionId): number {
    const secIdx = getRealLocationSectorIndex(region);
    const key = `${region}_${secIdx}_${this.dataVersion}`;
    const cached = this.sectorFloorCache.get(key);
    if (cached !== undefined) return cached;

    const samples: number[] = [];
    for (let gz = -1800; gz <= 1800; gz += 450) {
      for (let gx = -1800; gx <= 1800; gx += 450) {
        const v = this.sampleTerrariumAtWorld(gx, gz, region, 13);
        if (v !== null && Number.isFinite(v)) {
          samples.push(v);
        }
      }
    }

    let floorASL: number;
    if (samples.length >= 6) {
      samples.sort((a, b) => a - b);
      const p12Idx = Math.max(0, Math.min(samples.length - 1, Math.floor(samples.length * 0.12)));
      floorASL = samples[p12Idx];
    } else {
      const anchor = REAL_WORLD_DEM_ANCHORS.find((a) => a.regionId === region);
      floorASL = anchor ? anchor.expectedFloorASL : EXPEDITION_REGIONS[region].waterLevelASL;
    }

    this.sectorFloorCache.set(key, floorASL);
    return floorASL;
  }

  /**
   * Checks whether the primary Terrarium tile covering a chunk's center is decoded (or failed offline).
   * Clamps requested zoom to z13 (Mapterhorn native ceiling) so z14+ oversampling resolves immediately.
   */
  public areTilesReadyForBounds(minX: number, minZ: number, maxX: number, maxZ: number, zoom: 12 | 13 | 14 = 13): boolean {
    const region = getActiveRegion();
    if (!isRealDemRegion(region) || region === 'eromanga_winton') return true;
    const nativeZoom = Math.min(zoom, RealTerrainDEMService.MAX_TERRARIUM_ZOOM) as 12 | 13;
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    const gps = GeoProjection.metersToLatLon(cx, cz, region);
    const p13 = this.latLonToGlobalPixel(gps.lat, gps.lon, nativeZoom);
    const key13 = `${nativeZoom}_${Math.floor(p13.px / 256)}_${Math.floor(p13.py / 256)}`;
    if (this.tileCache.has(key13) || this.failedTiles.has(key13)) {
      return true;
    }
    const p12 = this.latLonToGlobalPixel(gps.lat, gps.lon, 12);
    const key12 = `12_${Math.floor(p12.px / 256)}_${Math.floor(p12.py / 256)}`;
    if (this.tileCache.has(key12) || this.failedTiles.has(key12)) {
      return true;
    }
    // Never stall flora or chunk builds waiting on remote network tiles when queue is already full
    if (this.pendingTiles.size >= RealTerrainDEMService.MAX_PENDING_TILES) {
      return true;
    }
    this.prefetchTile(gps.lat, gps.lon, nativeZoom);
    return false;
  }

  // ==========================================================================
  // CUSTOM LOST BASIN WINDING RIVER GUIDE & WATER LEVEL
  // ==========================================================================
  public getRiverGuideAt(x: number, z: number): RiverGuideSample {
    const ev = CustomRiverSystem.evaluateRiverGeometry(x, z);
    return {
      nearestX: ev.nearestX,
      nearestZ: ev.nearestZ,
      distToChannel: ev.distToCenterline,
      dirX: ev.dirX,
      dirZ: ev.dirZ,
      signedOffset: ev.signedOffset,
      alongValleyMeters: ev.alongMeters,
    };
  }

  public getValleyWaterLevelASL(x: number, z: number): number {
    const region = getActiveRegion();
    if (region === 'cutler_permian') return CUTLER_BASE_WATER_ASL;
    if (region === 'pleistocene_ice_age') return ICE_AGE_BASE_WATER_ASL;
    if (region === 'kem_kem') return KEM_KEM_BASE_WATER_ASL;
    if (region === 'lost_basin') return BASE_WATER_ASL;
    if (region === 'eromanga_winton') {
      const caiua = evaluateCaiuaOasisTerrainAndWater(x, z);
      if (caiua.inSector) {
        if (caiua.inWater) {
          return CAIUA_OASIS_CONFIG.baselineASL + (caiua.waterSurfaceY - CAIUA_OASIS_CONFIG.baseWorldY);
        }
        return CAIUA_OASIS_CONFIG.baselineASL - 25.0;
      }
      if (!getEromangaSectorHasOceanAt(x, z)) {
        const sec = getUnifiedCretaceousSectorAt(x, z);
        return (sec?.baselineASL ?? getEraWorldSpec(region).waterLevelASL) - 25.0;
      }
    }
    return getEraWorldSpec(region).waterLevelASL;
  }

  // ==========================================================================
  // LOST BASIN REAL TERRARIUM DEM + STRATA SCULPTING & CARVED RIVERBEDS
  // ==========================================================================
  private computeLostBasinElevationASL(
    x: number,
    z: number,
    preferredZoom: 13 | 14 = 14
  ): {
    elevationASL: number;
    isTerrarium: boolean;
    riverEval: ReturnType<typeof CustomRiverSystem.evaluateRiverGeometry>;
  } {
    const riverEval = CustomRiverSystem.evaluateRiverGeometry(x, z);
    const waterASL = BASE_WATER_ASL;
    const terrariumASL = this.sampleTerrariumAtWorld(x, z, 'lost_basin', preferredZoom);
    const isTerrarium = terrariumASL !== null && Number.isFinite(terrariumASL);

    let elevASL: number;
    if (isTerrarium) {
      // True 1:1 Drumheller / Lost Basin Earth elevation from AWS Terrarium DEM (51.5128° N, -112.8615° W)
      const floorRef = this.getOrComputeSectorFloorTerrariumASL('lost_basin');
      const realRelief = Math.max(0.0, Math.min(220.0, terrariumASL! - floorRef));
      const valleyCorridor = smoothstep(28.0, 145.0, riverEval.distToWaterEdge);
      const microTexture = fbm2D(x * 0.018, z * 0.018, 2) * 0.35;
      elevASL = waterASL + 3.1 + realRelief * (0.18 + 0.82 * valleyCorridor) + microTexture;
    } else {
      // Offline/loading seeded noise fallback ONLY when Terrarium tile fetch has not loaded / failed
      const widthVar = fbm2D(x * 0.00042 + 4.1, z * 0.00042 - 2.3, 3) * 65.0;
      const valleyHalfFloor = 195.0 + widthVar * 0.45;
      const wallSpan = 265.0 + Math.abs(widthVar) * 0.45;

      const warpX = fbm2D(x * 0.00078, z * 0.00078, 3) * 185.0;
      const warpZ = fbm2D(x * 0.00078 + 19.4, z * 0.00078 - 13.7, 3) * 185.0;
      const couleeCarve = ridgedFbm2D((x + warpX) * 0.00145, (z + warpZ) * 0.00145, 4);

      const effectiveDist =
        riverEval.distToWaterEdge -
        (1.0 - couleeCarve) * 160.0 * smoothstep(70.0, 340.0, riverEval.distToWaterEdge);
      const wallT = smoothstep(valleyHalfFloor, valleyHalfFloor + wallSpan, effectiveDist);

      const benches =
        wallT + fbm2D(x * 0.0026, z * 0.0026, 3) * 0.075 * (1.0 - Math.abs(wallT * 2.0 - 1.0));
      const clampedWall = Math.max(0.0, Math.min(1.0, benches));

      const plateauRimASL = 796.0 + fbm2D(x * 0.00024 - 5.2, z * 0.00024 + 8.9, 3) * 11.0;
      const valleyRelief = plateauRimASL - waterASL;

      elevASL = waterASL + 3.1 + clampedWall * (valleyRelief - 3.1);

      const floodFlat = 1.0 - smoothstep(0.0, 0.25, clampedWall);
      elevASL += Math.max(0.0, fbm2D(x * 0.007, z * 0.007, 2) * 0.65 + 0.35) * floodFlat;

      const wallMask = smoothstep(0.08, 0.30, clampedWall) * (1.0 - smoothstep(0.75, 0.96, clampedWall));
      elevASL += (ridgedFbm2D(x * 0.0068, z * 0.0068, 3) - 0.5) * 12.5 * wallMask;
    }

    // 2. Western Cascade Gorge Upper-Coulee Shelf (695.6m ASL -> drops steeply at x = -214 into emerald plunge pool)
    if (x < -196 && x > -620 && z > -380 && z < -115) {
      const shelfBlendX = 1.0 - smoothstep(-216, -206, x);
      const shelfBlendW = smoothstep(-600, -490, x);
      const shelfBlendZ = smoothstep(-370, -290, z) * (1.0 - smoothstep(-165, -125, z));
      const shelfWeight = shelfBlendX * shelfBlendW * shelfBlendZ;
      if (shelfWeight > 0.001) {
        const shelfTargetASL = 695.6 + fbm2D(x * 0.012, z * 0.012, 2) * 0.65;
        elevASL = elevASL * (1.0 - shelfWeight) + shelfTargetASL * shelfWeight;
        const upCarve = CustomRiverSystem.getUpperCascadeCarve(x, z);
        elevASL -= upCarve * shelfWeight;
      }
    }

    // 3. Sculpted Crash Plateau Headland at (0, 0) (~796m ASL) + Navigable SE Coulee Descent Ridge
    const crashEdgeWarp = fbm2D(x * 0.015 + 3.1, z * 0.015 - 2.7, 2) * 12.0;
    const distCrash = Math.hypot(x * 0.92, (z - 14.0) * 1.05) + crashEdgeWarp;
    const plateauCore = 1.0 - smoothstep(42.0, 108.0, distCrash);

    const seg1 = distToSegment(x, z, 12, 8, 72, 34);
    const seg2 = distToSegment(x, z, 72, 34, 118, 12);
    const seg3 = distToSegment(x, z, 118, 12, 122, -24);
    let rampWeight = 0;
    let rampTargetASL = elevASL;

    const applyRampSeg = (seg: { dist: number; t: number }, aslStart: number, aslEnd: number, halfW: number) => {
      if (seg.dist < halfW) {
        const w = 1.0 - smoothstep(halfW * 0.42, halfW, seg.dist);
        const h = aslStart + (aslEnd - aslStart) * seg.t;
        if (w > rampWeight) {
          rampWeight = w;
          rampTargetASL = h;
        }
      }
    };
    applyRampSeg(seg1, 793.5, 744.0, 44.0);
    applyRampSeg(seg2, 744.0, 704.0, 42.0);
    applyRampSeg(seg3, 704.0, 684.2, 38.0);

    if (plateauCore > 0.001) {
      const plateauHeight = 796.0 + fbm2D(x * 0.018, z * 0.018, 2) * 0.85;
      elevASL = Math.max(elevASL, elevASL * (1.0 - plateauCore) + plateauHeight * plateauCore);
    }
    if (rampWeight > 0.001) {
      elevASL = elevASL * (1.0 - rampWeight) + rampTargetASL * rampWeight;
    }

    // 4. Apply 7-Formation Alberta Strata Sculpting
    elevASL = applyAlbertaStrataSculpting(x, z, elevASL);

    // 5. Carve the Winding River, Tributaries, Oxbows, Plunge Pool & Great Bend Ford (-2.5m to -6.0m)
    const rawCrashDist = Math.hypot(x, z);
    if (riverEval.carveMeters > 0.001 && rawCrashDist > 60.0) {
      const edgeMicro = fbm2D(x * 0.032, z * 0.032, 2) * 0.25;
      const carvedFloor = waterASL + 3.1 - riverEval.carveMeters + edgeMicro;
      if (carvedFloor < elevASL) {
        const blend = smoothstep(0.0, 2.2, riverEval.carveMeters);
        elevASL = elevASL * (1.0 - blend) + carvedFloor * blend;
      }
    }

    // 6. Crisp 24m level Crash Clearing right at (0, 0) for the crashed plane, camp & parked vehicles
    if (rawCrashDist < 24.0) {
      const padT = smoothstep(11.0, 24.0, rawCrashDist);
      elevASL = 796.0 * (1.0 - padT) + elevASL * padT;
    }

    return { elevationASL: elevASL, isTerrarium, riverEval };
  }

  private computeCutlerHeightASL(x: number, z: number, preferredZoom: 13 | 14 = 14): {
    elevationASL: number;
    isTerrarium: boolean;
    riverEval: ReturnType<typeof CustomRiverSystem.evaluateRiverGeometry>;
  } {
    const riverEval = CustomRiverSystem.evaluateRiverGeometry(x, z);
    const terrariumASL = this.sampleTerrariumAtWorld(x, z, 'cutler_permian', preferredZoom);
    const floorASL = terrariumASL !== null ? this.getOrComputeSectorFloorTerrariumASL('cutler_permian') : null;
    const chinleASL =
      x < -1050.0 && z < -1050.0
        ? this.sampleSiteTerrariumMeters(34.9099, -109.8068, x + 1500.0, z + 1500.0, 13)
        : null;
    const elevationASL = computeCutlerElevationASL(
      x,
      z,
      riverEval.carveMeters,
      riverEval.distToWaterEdge,
      terrariumASL,
      floorASL,
      chinleASL
    );
    return {
      elevationASL,
      isTerrarium: terrariumASL !== null,
      riverEval,
    };
  }

  private computeKemKemHeightASL(x: number, z: number, preferredZoom: 13 | 14 = 14): {
    elevationASL: number;
    isTerrarium: boolean;
    riverEval: ReturnType<typeof CustomRiverSystem.evaluateRiverGeometry>;
  } {
    const riverEval = CustomRiverSystem.evaluateRiverGeometry(x, z);
    const terrariumASL = this.sampleTerrariumAtWorld(x, z, 'kem_kem', preferredZoom);
    const floorASL = terrariumASL !== null ? this.getOrComputeSectorFloorTerrariumASL('kem_kem') : null;
    const elevationASL = computeKemKemElevationASL(
      x,
      z,
      riverEval.carveMeters,
      riverEval.distToWaterEdge,
      terrariumASL,
      floorASL
    );
    return {
      elevationASL,
      isTerrarium: terrariumASL !== null,
      riverEval,
    };
  }

  private computeIceAgeHeightASL(x: number, z: number, preferredZoom: 13 | 14 = 14): {
    elevationASL: number;
    isTerrarium: boolean;
    riverEval: ReturnType<typeof CustomRiverSystem.evaluateRiverGeometry>;
  } {
    const riverEval = CustomRiverSystem.evaluateRiverGeometry(x, z);
    const terrariumASL = this.sampleTerrariumAtWorld(x, z, 'pleistocene_ice_age', preferredZoom);
    const floorASL = terrariumASL !== null ? this.getOrComputeSectorFloorTerrariumASL('pleistocene_ice_age') : null;
    const elevationASL = computeIceAgeElevationASL(
      x,
      z,
      riverEval.carveMeters,
      riverEval.distToWaterEdge,
      terrariumASL,
      floorASL
    );
    return {
      elevationASL,
      isTerrarium: terrariumASL !== null,
      riverEval,
    };
  }

  public getRawElevationASL(
    x: number,
    z: number,
    preferredZoom: 12 | 13 | 14 = 14
  ): { elevationASL: number; isTerrarium: boolean } {
    const region = getActiveRegion();
    if (region === 'cutler_permian') {
      const res = this.computeCutlerHeightASL(x, z, preferredZoom === 14 ? 14 : 13);
      return {
        elevationASL: res.elevationASL,
        isTerrarium: res.isTerrarium,
      };
    }
    if (region === 'pleistocene_ice_age') {
      const res = this.computeIceAgeHeightASL(x, z, preferredZoom === 14 ? 14 : 13);
      return {
        elevationASL: res.elevationASL,
        isTerrarium: res.isTerrarium,
      };
    }
    if (region === 'kem_kem') {
      const res = this.computeKemKemHeightASL(x, z, preferredZoom === 14 ? 14 : 13);
      return {
        elevationASL: res.elevationASL,
        isTerrarium: res.isTerrarium,
      };
    }
    if (region === 'suncarved_canyons') {
      const sc = evaluateSuncarvedCanyonsPoint(x, z);
      return {
        elevationASL: sc.elevationASL,
        isTerrarium: false,
      };
    }
    if (region === 'lost_basin') {
      const lost = this.computeLostBasinElevationASL(x, z, preferredZoom === 14 ? 14 : 13);
      return {
        elevationASL: lost.elevationASL,
        isTerrarium: lost.isTerrarium,
      };
    }
    const spec = getEraWorldSpec(region);
    const res = evaluatePaleoDEMElevation(
      x,
      z,
      spec,
      preferredZoom,
      (wx, wz, reg, zoom) => this.sampleTerrariumAtWorld(wx, wz, reg, zoom),
      (reg) => this.getOrComputeSectorFloorTerrariumASL(reg)
    );
    return {
      elevationASL: res.elevationASL,
      isTerrarium: res.isTerrarium,
    };
  }

  public getOverviewElevationASL(x: number, z: number): { elevationASL: number; isTerrarium: boolean } {
    return this.getRawElevationASL(x, z, 13);
  }

  private computeRawHeight(x: number, z: number): {
    y: number;
    elevationASL: number;
    distanceToRiver: number;
    isTerrarium: boolean;
  } {
    const region = getActiveRegion();
    if (region === 'cutler_permian') {
      const res = this.computeCutlerHeightASL(x, z, 14);
      const worldY = WORLD_WATER_Y + (res.elevationASL - CUTLER_BASE_WATER_ASL);
      return {
        y: worldY,
        elevationASL: res.elevationASL,
        distanceToRiver: res.riverEval.distToWaterEdge,
        isTerrarium: res.isTerrarium,
      };
    }
    if (region === 'pleistocene_ice_age') {
      const res = this.computeIceAgeHeightASL(x, z, 14);
      const worldY = WORLD_WATER_Y + (res.elevationASL - ICE_AGE_BASE_WATER_ASL);
      return {
        y: worldY,
        elevationASL: res.elevationASL,
        distanceToRiver: res.riverEval.distToWaterEdge,
        isTerrarium: res.isTerrarium,
      };
    }
    if (region === 'kem_kem') {
      const res = this.computeKemKemHeightASL(x, z, 14);
      const worldY = WORLD_WATER_Y + (res.elevationASL - KEM_KEM_BASE_WATER_ASL);
      return {
        y: worldY,
        elevationASL: res.elevationASL,
        distanceToRiver: res.riverEval.distToWaterEdge,
        isTerrarium: res.isTerrarium,
      };
    }
    if (region === 'suncarved_canyons') {
      const sc = evaluateSuncarvedCanyonsPoint(x, z);
      return {
        y: sc.worldY,
        elevationASL: sc.elevationASL,
        distanceToRiver: sc.oasis.inWaterPool ? 0 : 950,
        isTerrarium: false,
      };
    }
    if (region === 'lost_basin') {
      const res = this.computeLostBasinElevationASL(x, z, 14);
      const worldY = WORLD_WATER_Y + (res.elevationASL - BASE_WATER_ASL);
      return {
        y: worldY,
        elevationASL: res.elevationASL,
        distanceToRiver: res.riverEval.distToWaterEdge,
        isTerrarium: res.isTerrarium,
      };
    }

    const spec = getEraWorldSpec(region);
    const paleo = evaluatePaleoDEMElevation(
      x,
      z,
      spec,
      14,
      (wx, wz, reg, zoom) => this.sampleTerrariumAtWorld(wx, wz, reg, zoom),
      (reg) => this.getOrComputeSectorFloorTerrariumASL(reg)
    );
    return {
      y: paleo.worldY,
      elevationASL: paleo.elevationASL,
      distanceToRiver: paleo.distanceToRiver,
      isTerrarium: paleo.isTerrarium,
    };
  }

  public getRawHeight(x: number, z: number): number {
    const region = getActiveRegion();
    this.ensureSpatialCacheValid(region);
    const key = Math.round(x * 4) * 131072 + Math.round(z * 4);
    const cached = this._rawHeightCache.get(key);
    if (cached !== undefined) return cached;
    const y = this.computeRawHeight(x, z).y;
    if (this._rawHeightCache.size >= 4096) {
      this._rawHeightCache.clear();
    }
    this._rawHeightCache.set(key, y);
    return y;
  }

  /**
   * Continuous central-difference analytical vertex normal across chunk borders
   * (eliminates all straight lighting seams between adjacent 64m chunks).
   */
  public sampleAnalyticalNormal(x: number, z: number, eps = 0.75): { nx: number; ny: number; nz: number } {
    const hE = this.computeRawHeight(x + eps, z).y;
    const hW = this.computeRawHeight(x - eps, z).y;
    const hS = this.computeRawHeight(x, z + eps).y;
    const hN = this.computeRawHeight(x, z - eps).y;
    const dX = (hE - hW) / (eps * 2.0);
    const dZ = (hS - hN) / (eps * 2.0);
    const invLen = 1.0 / Math.hypot(dX, 1.0, dZ);
    return {
      nx: -dX * invLen,
      ny: invLen,
      nz: -dZ * invLen,
    };
  }

  /**
   * Exact barycentric triangle height matching the rendered chunk mesh's vertex grid
   * and THREE.PlaneGeometry (rotateX(-PI/2)) diagonal split (u + v <= 1).
   * Guarantees zero sinking beneath visual triangles in V-shaped gullies.
   */
  public getTerrainHeight(x: number, z: number): number {
    const cx = Math.floor((x + TERRAIN_CHUNK_SIZE * 0.5) / TERRAIN_CHUNK_SIZE);
    const cz = Math.floor((z + TERRAIN_CHUNK_SIZE * 0.5) / TERRAIN_CHUNK_SIZE);
    const grid = this.chunkGrids.get(`${cx}_${cz}`);

    if (grid) {
      const half = grid.size * 0.5;
      const step = grid.size / grid.segments;
      const stride = grid.segments + 1;
      const fx = (x - (grid.originX - half)) / step;
      const fz = (z - (grid.originZ - half)) / step;

      let ix = Math.floor(fx);
      let iz = Math.floor(fz);
      if (ix < 0) ix = 0;
      else if (ix >= grid.segments) ix = grid.segments - 1;
      if (iz < 0) iz = 0;
      else if (iz >= grid.segments) iz = grid.segments - 1;

      const u = Math.max(0, Math.min(1, fx - ix));
      const v = Math.max(0, Math.min(1, fz - iz));

      const row0 = iz * stride + ix;
      const row1 = row0 + stride;
      const h00 = grid.heights[row0];
      const h10 = grid.heights[row0 + 1];
      const h01 = grid.heights[row1];
      const h11 = grid.heights[row1 + 1];

      if (u + v <= 1.0) {
        return h00 + u * (h10 - h00) + v * (h01 - h00);
      }
      return h11 + (1.0 - u) * (h01 - h11) + (1.0 - v) * (h10 - h11);
    }

    // Fallback for coordinates outside currently loaded chunks: exact 1.0m barycentric triangle interpolation
    const x0 = Math.floor(x);
    const z0 = Math.floor(z);
    const u = x - x0;
    const v = z - z0;
    const h00 = this.computeRawHeight(x0, z0).y;
    const h10 = this.computeRawHeight(x0 + 1.0, z0).y;
    const h01 = this.computeRawHeight(x0, z0 + 1.0).y;
    const h11 = this.computeRawHeight(x0 + 1.0, z0 + 1.0).y;

    if (u + v <= 1.0) {
      return h00 + u * (h10 - h00) + v * (h01 - h00);
    }
    return h11 + (1.0 - u) * (h01 - h11) + (1.0 - v) * (h10 - h11);
  }

  /**
   * Maximum exact triangle surface height across a character's boot footprint (center + +-radius offsets)
   * so boots never clip inside narrow V-shaped gully creases.
   */
  public getFootprintHeight(x: number, z: number, radius = 0.25): number {
    return Math.max(
      this.getTerrainHeight(x, z),
      this.getTerrainHeight(x + radius, z),
      this.getTerrainHeight(x - radius, z),
      this.getTerrainHeight(x, z + radius),
      this.getTerrainHeight(x, z - radius)
    );
  }

  /**
   * Fine-grained terrain surface normal & steepness sampler for player slope movement,
   * tangential cliff-contour sliding, scree slides, and camera boom clearance.
   */
  public sampleSurfaceNormal(x: number, z: number, step = 1.0): SurfaceNormalSample {
    const y = this.getTerrainHeight(x, z);
    const hE = this.getTerrainHeight(x + step, z);
    const hW = this.getTerrainHeight(x - step, z);
    const hN = this.getTerrainHeight(x, z - step);
    const hS = this.getTerrainHeight(x, z + step);

    const dX = (hE - hW) / (step * 2.0);
    const dZ = (hS - hN) / (step * 2.0);
    const invLen = 1.0 / Math.hypot(dX, 1.0, dZ);
    const nx = -dX * invLen;
    const ny = invLen;
    const nz = -dZ * invLen;
    const steepness = Math.hypot(nx, nz);

    return {
      y,
      nx,
      ny,
      nz,
      steepness,
      downX: steepness > 0.0001 ? nx / steepness : 0,
      downZ: steepness > 0.0001 ? nz / steepness : 0,
    };
  }

  /**
   * Sample terrain height (exact rendered triangle height), true ASL elevation, slope, aspect, and biome
   */
  public sampleTerrain(x: number, z: number): TerrainSample {
    const activeRegion = getActiveRegion();
    this.ensureSpatialCacheValid(activeRegion);
    const cacheKey = Math.round(x * 4) * 131072 + Math.round(z * 4);
    const cachedSample = this._terrainSampleCache.get(cacheKey);
    if (cachedSample !== undefined) return cachedSample;

    const raw = this.computeRawHeight(x, z);
    const triY = this.getTerrainHeight(x, z);
    const waterASL = this.getValleyWaterLevelASL(x, z);
    const elevationASL = raw.elevationASL;

    const d = 2.0;
    // Use O(1) barycentric chunk height-grid interpolation for slope finite differences (5x faster than 4x Simplex FBM!)
    const hE = this.getTerrainHeight(x + d, z);
    const hW = this.getTerrainHeight(x - d, z);
    const hN = this.getTerrainHeight(x, z - d);
    const hS = this.getTerrainHeight(x, z + d);

    const dX = (hE - hW) / (d * 2.0);
    const dZ = (hS - hN) / (d * 2.0);
    const len = Math.hypot(dX, 1.0, dZ);
    const normalX = -dX / len;
    const normalY = 1.0 / len;
    const normalZ = -dZ / len;
    const slope = Math.min(1.0, 1.0 - normalY);

    const isInlandEromanga =
      activeRegion === 'eromanga_winton' && !getEromangaSectorHasOceanAt(x, z);
    const aboveWater = isInlandEromanga ? triY - VALLEY_WATER_Y : elevationASL - waterASL;
    const isBearpawCoast = activeRegion === 'lost_basin' && evaluateBearpawBay(x, z).isCoastalZone && aboveWater <= 16.0;
    let biome: BiomeZone = 'floodplain_prairie';
    if (isBearpawCoast) {
      biome = 'bearpaw_estuary';
    } else if (aboveWater >= 75.0) {
      biome = 'cliff_overlook';
    } else if (aboveWater >= 22.0) {
      biome = 'terraced_slopes';
    } else if (!isInlandEromanga && (aboveWater <= 4.0 || (raw.distanceToRiver < 70 && aboveWater <= 6.0))) {
      biome = 'river_oxbow';
    } else {
      biome = 'floodplain_prairie';
    }

    const result: TerrainSample = {
      y: triY,
      elevationASL,
      slope,
      normalX,
      normalY,
      normalZ,
      biome,
      distanceToRiver: raw.distanceToRiver,
    };
    if (this._terrainSampleCache.size >= 4096) {
      this._terrainSampleCache.clear();
    }
    this._terrainSampleCache.set(cacheKey, result);
    return result;
  }

  /**
   * Samples exact final terrain height at (x, z) plus 4 cardinal edge offsets (±radius)
   * so boulders, rock clusters, and outcrops never overhang cliff rims or float on slopes.
   */
  public sampleFivePointGround(
    x: number,
    z: number,
    radius = 0.75
  ): {
    centerY: number;
    minEdgeY: number;
    maxEdgeY: number;
    slope: number;
    maxSlope: number;
    elevationASL: number;
    distanceToRiver: number;
  } {
    const s = this.sampleTerrain(x, z);
    const r = Math.max(0.25, radius);
    const hC = s.y;
    const hE = this.getTerrainHeight(x + r, z);
    const hW = this.getTerrainHeight(x - r, z);
    const hS = this.getTerrainHeight(x, z + r);
    const hN = this.getTerrainHeight(x, z - r);

    const minEdgeY = Math.min(hC, hE, hW, hS, hN);
    const maxEdgeY = Math.max(hC, hE, hW, hS, hN);

    const maxOneSideDrop =
      Math.max(
        Math.abs(hC - hE),
        Math.abs(hC - hW),
        Math.abs(hC - hS),
        Math.abs(hC - hN),
        (maxEdgeY - minEdgeY) * 0.5
      ) / r;
    const edgeSlope = 1.0 - 1.0 / Math.hypot(maxOneSideDrop, 1.0);
    const maxSlope = Math.max(s.slope, edgeSlope);

    return {
      centerY: hC,
      minEdgeY,
      maxEdgeY,
      slope: s.slope,
      maxSlope,
      elevationASL: s.elevationASL,
      distanceToRiver: s.distanceToRiver,
    };
  }

  // ==========================================================================
  // MULTI-TILE MAPTERHORN TERRARIUM (WebP z0–z13 + z14+ Oversampling)
  // Primary:  https://tiles.mapterhorn.com/{z}/{x}/{y}.webp
  // Fallback: https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png
  // ==========================================================================
  private enqueueTileFetch(zoom: number, tileX: number, tileY: number, priority = 0) {
    // HARD CAP: Never queue more than MAX_PENDING_TILES (8) total—eliminates multi-thousand-tile lag forever!
    if (this.pendingTiles.size >= RealTerrainDEMService.MAX_PENDING_TILES) return;

    // Clamp requests > z13 cleanly onto native z13 parent tile coordinates so z14+ never hits HTTP 204
    const nativeZoom = Math.min(zoom, RealTerrainDEMService.MAX_TERRARIUM_ZOOM);
    const shift = Math.max(0, zoom - nativeZoom);
    const tx = tileX >> shift;
    const ty = tileY >> shift;
    const maxTiles = 1 << nativeZoom;
    if (tx < 0 || tx >= maxTiles || ty < 0 || ty >= maxTiles) return;

    const tileKey = `${nativeZoom}_${tx}_${ty}`;
    if (this.tileCache.has(tileKey) || this.pendingTiles.has(tileKey) || this.failedTiles.has(tileKey)) {
      return;
    }

    this.pendingTiles.add(tileKey);
    this.fetchQueue.push({ key: tileKey, zoom: nativeZoom, tileX: tx, tileY: ty, priority });
    this.fetchQueue.sort((a, b) => a.priority - b.priority);
    this.drainFetchQueue();
  }

  private drainFetchQueue() {
    while (this.activeFetches < this.maxConcurrentFetches && this.fetchQueue.length > 0) {
      const job = this.fetchQueue.shift()!;
      this.activeFetches++;
      void this.loadTerrariumTile(job.key, job.zoom, job.tileX, job.tileY);
    }
  }

  private decodeImageBlobToRgba(blob: Blob): Promise<Uint8ClampedArray> {
    return new Promise((resolve, reject) => {
      const decodeViaCanvas = (source: CanvasImageSource, cleanup?: () => void) => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = 256;
          canvas.height = 256;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (!ctx) {
            cleanup?.();
            reject(new Error('2D canvas unavailable'));
            return;
          }
          ctx.drawImage(source, 0, 0, 256, 256);
          const rgba = ctx.getImageData(0, 0, 256, 256).data;
          cleanup?.();
          resolve(rgba);
        } catch (err) {
          cleanup?.();
          reject(err);
        }
      };

      if (typeof createImageBitmap === 'function') {
        createImageBitmap(blob)
          .then((bmp) => {
            decodeViaCanvas(bmp, () => bmp.close());
          })
          .catch(() => {
            const objUrl = URL.createObjectURL(blob);
            const img = new Image();
            img.onload = () => decodeViaCanvas(img, () => URL.revokeObjectURL(objUrl));
            img.onerror = (e) => {
              URL.revokeObjectURL(objUrl);
              reject(e);
            };
            img.src = objUrl;
          });
      } else {
        const objUrl = URL.createObjectURL(blob);
        const img = new Image();
        img.onload = () => decodeViaCanvas(img, () => URL.revokeObjectURL(objUrl));
        img.onerror = (e) => {
          URL.revokeObjectURL(objUrl);
          reject(e);
        };
        img.src = objUrl;
      }
    });
  }

  private async fetchTerrariumRgbaFromUrl(url: string): Promise<Uint8ClampedArray> {
    const res = await fetch(url, { mode: 'cors' });
    if (!res.ok || res.status === 204) {
      throw new Error(`HTTP ${res.status}`);
    }
    const blob = await res.blob();
    if (!blob || blob.size === 0) {
      throw new Error('Empty tile payload');
    }
    return this.decodeImageBlobToRgba(blob);
  }

  private async loadTerrariumTile(tileKey: string, zoom: number, tileX: number, tileY: number) {
    const safeZoom = Math.min(zoom, RealTerrainDEMService.MAX_TERRARIUM_ZOOM);
    const mapterhornUrl = `https://tiles.mapterhorn.com/${safeZoom}/${tileX}/${tileY}.webp`;
    const awsFallbackUrl = `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${safeZoom}/${tileX}/${tileY}.png`;

    let rgba: Uint8ClampedArray | null = null;
    let usedProvider: 'mapterhorn' | 'aws' = 'mapterhorn';

    try {
      rgba = await this.fetchTerrariumRgbaFromUrl(mapterhornUrl);
    } catch {
      try {
        usedProvider = 'aws';
        rgba = await this.fetchTerrariumRgbaFromUrl(awsFallbackUrl);
      } catch {
        rgba = null;
      }
    }

    try {
      if (!rgba) {
        this.failedTiles.add(tileKey);
        this.scheduleNotifyTileLoaded();
        return;
      }

      const elevGrid = new Float32Array(256 * 256);
      for (let i = 0, p = 0; i < 65536; i++, p += 4) {
        elevGrid[i] = rgba[p] * 256.0 + rgba[p + 1] + rgba[p + 2] / 256.0 - 32768.0;
      }

      this.tileCache.set(tileKey, elevGrid);
      if (usedProvider === 'mapterhorn') this.loadedMapterhornCount++;
      else this.loadedAwsCount++;

      if (safeZoom === 12) this.loadedZ12Count++;
      else if (safeZoom >= 13) this.loadedZ13Count++;

      while (this.tileCache.size > this.maxCachedTiles) {
        const oldestKey = this.tileCache.keys().next().value;
        if (!oldestKey) break;
        this.tileCache.delete(oldestKey);
        if (oldestKey.startsWith('12_')) this.loadedZ12Count = Math.max(0, this.loadedZ12Count - 1);
        else if (oldestKey.startsWith('13_')) this.loadedZ13Count = Math.max(0, this.loadedZ13Count - 1);
      }

      this.scheduleNotifyTileLoaded();
    } catch {
      this.failedTiles.add(tileKey);
      this.scheduleNotifyTileLoaded();
    } finally {
      this.pendingTiles.delete(tileKey);
      this.activeFetches--;
      this.drainFetchQueue();
    }
  }

  /**
   * Prefetch a single Terrarium tile + its immediate 4 cardinal neighbors (clamped to MAX_PENDING_TILES = 8).
   */
  public prefetchTile(lat: number, lon: number, zoom = 13) {
    const reg = getActiveRegion();
    if (reg === 'eromanga_winton' || reg === 'suncarved_canyons') return;
    if (this.pendingTiles.size >= RealTerrainDEMService.MAX_PENDING_TILES) return;
    const nativeZoom = Math.min(zoom, RealTerrainDEMService.MAX_TERRARIUM_ZOOM);
    const { px, py } = this.latLonToGlobalPixel(lat, lon, nativeZoom);
    const centerTX = Math.floor(px / 256);
    const centerTY = Math.floor(py / 256);

    const offsets: ReadonlyArray<[number, number, number]> = [
      [0, 0, 0],
      [1, 0, 1],
      [-1, 0, 1],
      [0, 1, 1],
      [0, -1, 1],
    ];
    for (let i = 0; i < offsets.length; i++) {
      if (this.pendingTiles.size >= RealTerrainDEMService.MAX_PENDING_TILES) break;
      const [dx, dy, dist] = offsets[i];
      this.enqueueTileFetch(nativeZoom, centerTX + dx, centerTY + dy, dist);
    }
  }

  /**
   * Prefetch ONLY the immediate center Terrarium tile + at most 4 neighbors around the center
   * of the requested bounds (NEVER iterates bulk world-wide tile grids; HARD CAP = 8 pending tiles).
   */
  public prefetchRegion(
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    zoom: 12 | 13 | 14 = 13,
    region: ExpeditionRegionId = getActiveRegion()
  ) {
    if (region === 'eromanga_winton' || region === 'suncarved_canyons' || !isRealDemRegion(region)) return;
    if (this.pendingTiles.size >= RealTerrainDEMService.MAX_PENDING_TILES) return;

    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    const centerGps = GeoProjection.metersToLatLon(cx, cz, region);
    this.prefetchTile(centerGps.lat, centerGps.lon, Math.min(zoom, RealTerrainDEMService.MAX_TERRARIUM_ZOOM));
  }

  /**
   * Prefetch ONLY the immediate local ~1km window around the player (HARD CAP: max 8 pending tiles).
   * Expandable Cretaceous World (eromanga_winton) & Suncarved Canyons run 100% instant deterministic procedural relief (0 pending).
   */
  public prefetchAroundWorld(worldX: number, worldZ: number, _radiusMeters = 600) {
    const region = getActiveRegion();
    if (!isRealDemRegion(region) || region === 'eromanga_winton' || region === 'suncarved_canyons') return;
    if (this.pendingTiles.size >= RealTerrainDEMService.MAX_PENDING_TILES) return;

    const gps = GeoProjection.metersToLatLon(worldX, worldZ, region);
    this.prefetchTile(gps.lat, gps.lon, 13);
  }
}

export const RealTerrainDEM = new RealTerrainDEMService();
