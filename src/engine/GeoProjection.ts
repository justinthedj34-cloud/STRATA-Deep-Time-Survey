import {
  EXPEDITION_REGIONS,
  getActiveRealLocationSector,
  getActiveRegion,
} from './PermianCutlerBiome';
import { getActiveAlbertaHorizonSpec } from './AlbertaCanyonBiome';
import { getActiveLaramidiaSliceSpec } from './LaramidiaBiome';
import { normalizeExpeditionRegionId } from './EraWorldRegistry';
import {
  getUnifiedCretaceousSectorAt,
  UNIFIED_CRETACEOUS_SECTORS,
} from './EromangaBiome';
import {
  METERS_PER_DEG_LAT,
  metersPerDegLon,
  resolvePuzzleZoneAtGps,
} from './PrehistoricEarthAtlas';
import type {
  AlbertaStrataEraId,
  ExpeditionRegionId,
  IceAgeZoneId,
  KemKemZoneId,
  PermianStrataEraId,
} from '../types/paleo';

/**
 * GeoProjection.ts
 * 1:1 Scale Real-World Projection supporting all 28 standalone EraWorldRegistry maps
 * with +2km / -2km formation sector window shifting and Alberta 6-Horizon GPS pinning.
 * 1 Three.js unit = 1 real meter.
 */

// Drumheller / Horseshoe Canyon Coordinates (Default World Origin 0, 0)
export const ORIGIN_LAT = 51.4644;
export const ORIGIN_LON = -112.7189;
export const ORIGIN_ELEVATION_ASL = 798.0; // meters above sea level

// WGS-84 Equatorial Earth radius in meters (matches Web Mercator)
const EARTH_RADIUS = 6378137.0;

export interface RealLocality {
  id: string;
  name: string;
  lat: number;
  lon: number;
  elevationASL: number;
  worldX: number;
  worldZ: number;
  category: 'crash_site' | 'paleo_site' | 'river' | 'swamp' | 'geological';
  description: string;
  historicalSignificance: string;
  permianEraId?: PermianStrataEraId;
  albertaEraId?: AlbertaStrataEraId;
  iceAgeZoneId?: IceAgeZoneId;
  kemKemZoneId?: KemKemZoneId;
}

export class GeoProjection {
  public static getOriginForRegion(region: ExpeditionRegionId = getActiveRegion()): {
    lat: number;
    lon: number;
    elevationASL: number;
    cosLat: number;
  } {
    const normalized = normalizeExpeditionRegionId(region);
    const spec = EXPEDITION_REGIONS[normalized];
    const albertaHorizon = normalized === 'lost_basin' ? getActiveAlbertaHorizonSpec() : null;
    const laramidiaSpec = normalized === 'laramidia_cedar_mountain' ? getActiveLaramidiaSliceSpec() : null;
    const baseLat = albertaHorizon ? albertaHorizon.lat : laramidiaSpec ? laramidiaSpec.lat : spec.originLat;
    const baseLon = albertaHorizon ? albertaHorizon.lon : laramidiaSpec ? laramidiaSpec.lon : spec.originLon;
    const baseElev = albertaHorizon
      ? albertaHorizon.elevationASL
      : laramidiaSpec
        ? laramidiaSpec.originElevationASL
        : spec.originElevationASL;

    let lat = baseLat;
    let lon = baseLon;
    if (spec.mapDataKind === 'real_dem') {
      const sec = getActiveRealLocationSector(spec.id);
      if (sec.shiftEastM !== 0 || sec.shiftSouthM !== 0) {
        const baseCos = Math.cos((baseLat * Math.PI) / 180);
        lat += (-sec.shiftSouthM / EARTH_RADIUS) * (180 / Math.PI);
        lon += (sec.shiftEastM / (EARTH_RADIUS * baseCos)) * (180 / Math.PI);
      }
    }
    return {
      lat,
      lon,
      elevationASL: baseElev,
      cosLat: Math.cos((lat * Math.PI) / 180),
    };
  }

  /**
   * Convert Three.js world meters (x, z) to Latitude and Longitude.
   * x = Easting (+X = East, -X = West)
   * z = Southing (+Z = South, -Z = North in Three.js standard)
   */
  public static metersToLatLon(
    x: number,
    z: number,
    region: ExpeditionRegionId = getActiveRegion()
  ): { lat: number; lon: number } {
    const normalized = normalizeExpeditionRegionId(region);
    if (normalized === 'eromanga_winton') {
      const outer = getUnifiedCretaceousSectorAt(x, z);
      if (outer) {
        const dx = x - outer.anchorX;
        const dz = z - outer.anchorZ;
        const cosLat = Math.max(0.15, Math.cos((outer.lat * Math.PI) / 180));
        return {
          lat: outer.lat + (-dz / EARTH_RADIUS) * (180 / Math.PI),
          lon: outer.lon + (dx / (EARTH_RADIUS * cosLat)) * (180 / Math.PI),
        };
      }
    }
    const origin = this.getOriginForRegion(region);
    const dLat = (-z / EARTH_RADIUS) * (180 / Math.PI);
    const dLon = (x / (EARTH_RADIUS * origin.cosLat)) * (180 / Math.PI);

    return {
      lat: origin.lat + dLat,
      lon: origin.lon + dLon,
    };
  }

  /**
   * Convert Latitude and Longitude to Three.js world meters (x, z)
   */
  public static latLonToMeters(
    lat: number,
    lon: number,
    region: ExpeditionRegionId = getActiveRegion()
  ): { x: number; z: number } {
    const normalized = normalizeExpeditionRegionId(region);
    if (normalized === 'eromanga_winton') {
      // Resolve merged aliases first (e.g., 55.9150, -97.5576 -> moak_lake_mb with ZERO duplicates!)
      const mergedZone = resolvePuzzleZoneAtGps(lat, lon);
      if (mergedZone && mergedZone.regionId === 'eromanga_winton') {
        const matchedSec = UNIFIED_CRETACEOUS_SECTORS.find((s) => s.id === mergedZone.id);
        if (matchedSec) {
          const dLat = lat - matchedSec.lat;
          const dLon = lon - matchedSec.lon;
          return {
            x: matchedSec.anchorX + dLon * metersPerDegLon(matchedSec.lat),
            z: matchedSec.anchorZ - dLat * METERS_PER_DEG_LAT,
          };
        }
      }
      let bestSec = null as (typeof UNIFIED_CRETACEOUS_SECTORS)[number] | null;
      let bestDist = 4.5;
      for (let i = 0; i < UNIFIED_CRETACEOUS_SECTORS.length; i++) {
        const sec = UNIFIED_CRETACEOUS_SECTORS[i];
        const d = Math.hypot(lat - sec.lat, lon - sec.lon);
        if (d < bestDist) {
          bestDist = d;
          bestSec = sec;
        }
      }
      if (bestSec) {
        const dLat = lat - bestSec.lat;
        const dLon = lon - bestSec.lon;
        return {
          x: bestSec.anchorX + dLon * metersPerDegLon(bestSec.lat),
          z: bestSec.anchorZ - dLat * METERS_PER_DEG_LAT,
        };
      }
    }
    const origin = this.getOriginForRegion(region);
    const dLat = lat - origin.lat;
    const dLon = lon - origin.lon;

    const z = -(dLat * (Math.PI / 180)) * EARTH_RADIUS;
    const x = dLon * (Math.PI / 180) * (EARTH_RADIUS * origin.cosLat);

    return { x, z };
  }

  /**
   * Format latitude and longitude cleanly for HUD GPS
   */
  public static formatCoordinates(lat: number, lon: number): string {
    const latDir = lat >= 0 ? 'N' : 'S';
    const lonDir = lon >= 0 ? 'E' : 'W';
    return `${Math.abs(lat).toFixed(4)}° ${latDir}, ${Math.abs(lon).toFixed(4)}° ${lonDir}`;
  }

  /**
   * Format compass heading bearing (0 - 360 deg)
   */
  public static formatHeading(rad: number): { bearing: number; cardinal: string } {
    let deg = THREE_ANGLE_TO_DEG(rad);
    if (deg < 0) deg += 360;
    deg = deg % 360;

    const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW', 'N'];
    const idx = Math.round(deg / 45) % 8;
    return { bearing: Math.round(deg), cardinal: directions[idx] };
  }
}

function THREE_ANGLE_TO_DEG(rad: number): number {
  return ((-rad * 180) / Math.PI + 360) % 360;
}
