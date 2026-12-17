import * as THREE from 'three';
import { RealTerrainDEM } from './RealTerrainDEM';
import { AssetCache } from './AssetCache';
import { RIVER_WATER_LEVEL } from './WaterEventSystem';
import { CustomRiverSystem } from './CustomRiverSystem';
import { getActiveRegion } from './PermianCutlerBiome';
import { getActiveEromangaSlice, getEromangaSectorHasOceanAt } from './EromangaBiome';

/** Below-ground dry sentinel returned for inland sectors with hasOcean: false outside localized ponds/channels */
export const DRY_INLAND_NO_WATER_Y = RIVER_WATER_LEVEL - 80.0;

/**
 * Unified effective water level helper for terrestrial flora & shoreline prop placement.
 * Returns localized elevated water (e.g. Caiuá Oasis ponds / braided channels), or for
 * inland sectors without an ocean (hasOcean: false) returns DRY_INLAND_NO_WATER_Y, or
 * for coastal/marine sectors returns Math.max(baseSeaY, activeTimeSliceSeaY, localRiverWaterY).
 */
export function getEffectiveWaterLevel(x: number, z: number): number {
  const elev = CustomRiverSystem.evaluateElevatedWater(x, z);
  const region = getActiveRegion();

  if (region === 'eromanga_winton' && !getEromangaSectorHasOceanAt(x, z)) {
    return elev ? elev.surfaceY : DRY_INLAND_NO_WATER_Y;
  }
  if (region === 'suncarved_canyons') {
    return elev ? elev.surfaceY : DRY_INLAND_NO_WATER_Y;
  }

  const liveOffset = AssetCache.riverLevelOffsetUniform?.value ?? 0;
  const baseSeaY = RIVER_WATER_LEVEL + Math.max(0, liveOffset);

  let activeTimeSliceSeaY = baseSeaY;
  if (region === 'eromanga_winton') {
    const slice = getActiveEromangaSlice();
    // Eromanga Albian High-Sea Archipelago includes coastal surge & seasonal high-water wave envelope
    activeTimeSliceSeaY =
      RIVER_WATER_LEVEL +
      (slice === 'albian_high_sea' ? Math.max(0.95, liveOffset + 0.36) : Math.max(0.52, liveOffset + 0.24));
  } else if (
    region === 'zealandia' ||
    region === 'solomon_islands' ||
    region === 'wa_gingin_miria' ||
    region === 'tasman_rift_92ma' ||
    region === 'antarctica_james_ross' ||
    region === 'north_panthalassa_beringia' ||
    region === 'flat_rocks_victoria' ||
    region === 'clearwater_coast' ||
    region === 'solnhofen_lagoons' ||
    region === 'fayum_coast' ||
    region === 'costa_rica_sanctuary'
  ) {
    activeTimeSliceSeaY = RIVER_WATER_LEVEL + Math.max(0.68, liveOffset + 0.26);
  } else {
    activeTimeSliceSeaY = RIVER_WATER_LEVEL + Math.max(0.46, liveOffset + 0.20);
  }

  const localRiverWaterY = elev ? elev.surfaceY : RIVER_WATER_LEVEL;

  return Math.max(baseSeaY, activeTimeSliceSeaY, localRiverWaterY);
}

export type SpawnMediumId = 'OCEAN' | 'LAND' | 'AIR_COAST';

export interface SurfaceMediumClassification {
  medium: SpawnMediumId;
  waterDepth: number;
  terrainY: number;
  waterY: number;
  slope: number;
  isCoastalMargin: boolean;
}

export interface AquaticBoundaryResult {
  /** True when the creature is currently in water shallower than minDepth or approaching shallow sand */
  needsSteer: boolean;
  /** True when the creature is currently in water shallower than minDepth and must immediately recover */
  isTooShallow: boolean;
  /** Safe heading pointing back toward deep river channel water */
  safeHeading: number;
  /** Current water depth (effectiveWaterLevel - bedHeight) */
  currDepth: number;
  /** Water depth probed ahead along current heading */
  aheadDepth: number;
  /** Direction vector (unit XZ) pointing toward deepest nearby river channel */
  deepDirX: number;
  deepDirZ: number;
}

/**
 * AquaticBoundaryAI.ts
 * Enforces strict deep-water navigation boundaries (waterDepth >= 1.2m) for ALL
 * marine life (Ammonites, Enchodus, Xiphactinus, Dolichorhynchops, Plesiosaurus,
 * Mosasaurus, Prognathodon) at both spawn time and every movement tick:
 * - Accounts for seasonal Red Deer River level changes (riverLevelOffsetUniform)
 * - Uses the conservative max of rendered triangle height & raw DEM height
 * - Probes 3.0m+ ahead along the swim vector; if upcoming terrain rises shallower
 *   than 1.0m depth, steers sharply back toward deeper river channel water
 * - Guarantees entity.y <= effectiveWaterLevel - 0.35m so no aquatic creature ever
 *   strands on dry sand or pokes onto a beach.
 */
export class AquaticBoundaryAI {
  public static readonly MIN_WATER_DEPTH = 1.2;
  public static readonly MIN_SPAWN_DEPTH = 1.35;
  public static readonly LOOKAHEAD_PROBE_DIST = 3.0;
  public static readonly LOOKAHEAD_MIN_DEPTH = 1.0;
  public static readonly MIN_SUBMERGE_BELOW_SURFACE = 0.35;

  /**
   * Hard medium classification for every world surface coordinate:
   * - 'OCEAN': Submerged water column (depth >= 0.40m) for marine/aquatic species.
   * - 'AIR_COAST': Coastal cliffs, beaches, wetlands, floodplains, and island margins
   *   bordering water (within ~26m of shoreline or steep coastal cliff overlooking water).
   * - 'LAND': Dry inland terrestrial ground.
   */
  public static classifySurfaceMedium(x: number, z: number): SurfaceMediumClassification {
    const dem = RealTerrainDEM.sampleTerrain(x, z);
    const waterY = this.getEffectiveWaterLevelAt(x, z);
    const waterDepth = waterY - dem.y;

    if (waterDepth >= 0.4) {
      return {
        medium: 'OCEAN',
        waterDepth,
        terrainY: dem.y,
        waterY,
        slope: dem.slope,
        isCoastalMargin: waterDepth <= 3.2,
      };
    }

    // Probe 4 cardinal offsets at 26m to detect shoreline beaches, island margins, and coastal cliffs
    let nearWater = waterDepth > -0.85;
    if (!nearWater) {
      const probeDist = 26;
      const probes: [number, number][] = [
        [x + probeDist, z],
        [x - probeDist, z],
        [x, z + probeDist],
        [x, z - probeDist],
      ];
      for (let i = 0; i < probes.length; i++) {
        const px = probes[i][0];
        const pz = probes[i][1];
        const pd = this.getEffectiveWaterLevelAt(px, pz) - RealTerrainDEM.getRawHeight(px, pz);
        if (pd >= 0.35) {
          nearWater = true;
          break;
        }
      }
    }

    if (nearWater) {
      return {
        medium: 'AIR_COAST',
        waterDepth,
        terrainY: dem.y,
        waterY,
        slope: dem.slope,
        isCoastalMargin: true,
      };
    }

    return {
      medium: 'LAND',
      waterDepth,
      terrainY: dem.y,
      waterY,
      slope: dem.slope,
      isCoastalMargin: false,
    };
  }

  /**
   * Strict OCEAN medium & depth bounds check so aquatic species never strand on land.
   */
  public static isStrictOceanMedium(
    x: number,
    z: number,
    minDepth = this.MIN_SPAWN_DEPTH,
    clearanceRadius = 1.8
  ): boolean {
    const surf = this.classifySurfaceMedium(x, z);
    if (surf.medium !== 'OCEAN') return false;
    return this.isValidDeepSpawn(x, z, minDepth, clearanceRadius);
  }

  /** Current effective Red Deer River surface height including seasonal flood/dry offset */
  public static getEffectiveWaterLevel(): number {
    return RIVER_WATER_LEVEL + (AssetCache.riverLevelOffsetUniform?.value ?? 0);
  }

  /** Local water surface height at (x, z), accounting for elevated perched water channels & pools and inland hasOcean:false sectors */
  public static getEffectiveWaterLevelAt(x: number, z: number): number {
    const elev = CustomRiverSystem.evaluateElevatedWater(x, z);
    if (elev) {
      return elev.surfaceY;
    }
    const region = getActiveRegion();
    if (
      region === 'suncarved_canyons' ||
      (region === 'eromanga_winton' && !getEromangaSectorHasOceanAt(x, z))
    ) {
      return DRY_INLAND_NO_WATER_Y;
    }
    return this.getEffectiveWaterLevel();
  }

  /**
   * Nearest Red Deer River valley centerline point near (x, z) along the real NW->SE Alberta corridor.
   */
  public static getRiverNearestPoint(x: number, z: number): { x: number; z: number } {
    const elev = CustomRiverSystem.evaluateElevatedWater(x, z);
    if (elev) return { x: elev.centerX, z: elev.centerZ };
    const g = RealTerrainDEM.getRiverGuideAt(x, z);
    return { x: g.nearestX, z: g.nearestZ };
  }

  /**
   * Legacy signature helper returning nearest river X along the real NW->SE corridor near (0, z).
   */
  public static getRiverCenterX(z: number): number {
    return RealTerrainDEM.getRiverGuideAt(0, z).nearestX;
  }

  /**
   * Conservative riverbed elevation: takes the higher of the rendered chunk triangle
   * surface and the continuous raw DEM height so creatures never intersect sandbars
   * or coarse bank triangles.
   */
  public static getBedHeight(x: number, z: number): number {
    const triY = RealTerrainDEM.getTerrainHeight(x, z);
    const rawY = RealTerrainDEM.getRawHeight(x, z);
    return triY > rawY ? triY : rawY;
  }

  /**
   * Water depth at (x, z) using the live local water surface level.
   * Positive = underwater; <= 0 = dry beach/land.
   */
  public static getWaterDepth(x: number, z: number): number {
    return this.getEffectiveWaterLevelAt(x, z) - this.getBedHeight(x, z);
  }

  /**
   * Minimum depth across both the current seasonal level and nominal summer low-water
   * (-0.20m) so spawned aquatic life stays strictly underwater across every season.
   */
  public static getSafeSeasonalDepth(x: number, z: number): number {
    const bedY = this.getBedHeight(x, z);
    const elev = CustomRiverSystem.evaluateElevatedWater(x, z);
    if (elev) {
      return elev.surfaceY - 0.1 - bedY;
    }
    const liveLevel = this.getEffectiveWaterLevel();
    const summerLowLevel = RIVER_WATER_LEVEL - 0.20;
    const conservativeLevel = liveLevel < summerLowLevel ? liveLevel : summerLowLevel;
    return conservativeLevel - bedY;
  }

  /**
   * Strict spawn validator: requires depth >= minDepth at center AND all 4 surrounding
   * cardinal points at clearanceRadius so nothing ever spawns on a shallow sandbar lip.
   */
  public static isValidDeepSpawn(
    x: number,
    z: number,
    minDepth = this.MIN_SPAWN_DEPTH,
    clearanceRadius = 1.8
  ): boolean {
    if (this.getSafeSeasonalDepth(x, z) < minDepth) return false;
    if (this.getWaterDepth(x, z) < minDepth) return false;
    if (this.getWaterDepth(x + clearanceRadius, z) < this.MIN_WATER_DEPTH) return false;
    if (this.getWaterDepth(x - clearanceRadius, z) < this.MIN_WATER_DEPTH) return false;
    if (this.getWaterDepth(x, z + clearanceRadius) < this.MIN_WATER_DEPTH) return false;
    if (this.getWaterDepth(x, z - clearanceRadius) < this.MIN_WATER_DEPTH) return false;
    return true;
  }

  /**
   * Finds a guaranteed deep-water spawn point (waterDepth >= 1.35m with 1.8m deep clearance)
   * near (nearX, nearZ). Returns null if no genuinely deep water exists within searchRadius
   * (never falls back to shallow sandbars or dry land).
   */
  public static findStrictDeepWaterPoint(
    nearX: number,
    nearZ: number,
    searchRadius = 60,
    minDepth = this.MIN_SPAWN_DEPTH,
    clearanceRadius = 1.8
  ): { x: number; z: number; bedY: number; depth: number } | null {
    if (this.isValidDeepSpawn(nearX, nearZ, minDepth, clearanceRadius)) {
      const bedY = this.getBedHeight(nearX, nearZ);
      return { x: nearX, z: nearZ, bedY, depth: this.getEffectiveWaterLevelAt(nearX, nearZ) - bedY };
    }

    const elevNear = CustomRiverSystem.evaluateElevatedWater(nearX, nearZ);
    if (
      elevNear &&
      this.isValidDeepSpawn(elevNear.centerX, elevNear.centerZ, minDepth, clearanceRadius)
    ) {
      const bedY = this.getBedHeight(elevNear.centerX, elevNear.centerZ);
      return {
        x: elevNear.centerX,
        z: elevNear.centerZ,
        bedY,
        depth: elevNear.surfaceY - bedY,
      };
    }

    // First check the nearest point on the real NW->SE Red Deer River corridor if within searchRadius
    const guide = RealTerrainDEM.getRiverGuideAt(nearX, nearZ);
    if (
      guide.distToChannel <= searchRadius &&
      this.isValidDeepSpawn(guide.nearestX, guide.nearestZ, minDepth, clearanceRadius)
    ) {
      const bedY = this.getBedHeight(guide.nearestX, guide.nearestZ);
      return {
        x: guide.nearestX,
        z: guide.nearestZ,
        bedY,
        depth: this.getEffectiveWaterLevelAt(guide.nearestX, guide.nearestZ) - bedY,
      };
    }

    // Radial ring search favoring the deepest water point found
    let best: { x: number; z: number; bedY: number; depth: number } | null = null;
    const rings = 5;
    for (let ring = 1; ring <= rings; ring++) {
      const r = (ring / rings) * searchRadius;
      for (let i = 0; i < 16; i++) {
        const ang = (i / 16) * Math.PI * 2;
        const cx = nearX + Math.cos(ang) * r;
        const cz = nearZ + Math.sin(ang) * r;
        if (this.isValidDeepSpawn(cx, cz, minDepth, clearanceRadius)) {
          const bedY = this.getBedHeight(cx, cz);
          const depth = this.getEffectiveWaterLevelAt(cx, cz) - bedY;
          if (!best || depth > best.depth) {
            best = { x: cx, z: cz, bedY, depth };
          }
        }
      }
      if (best && best.depth >= minDepth + 0.5) return best;
    }

    return best;
  }

  /**
   * Computes unit XZ direction pointing toward deepest nearby river channel water
   * by blending the local depth gradient with the Red Deer River centerline direction.
   */
  public static computeDeepWaterDirection(x: number, z: number): { dx: number; dz: number } {
    const step = 3.0;
    const dE = this.getWaterDepth(x + step, z);
    const dW = this.getWaterDepth(x - step, z);
    const dS = this.getWaterDepth(x, z + step);
    const dN = this.getWaterDepth(x, z - step);

    let gx = dE - dW;
    let gz = dS - dN;
    const gLen = Math.hypot(gx, gz);
    if (gLen > 0.05) {
      gx /= gLen;
      gz /= gLen;
    } else {
      gx = 0;
      gz = 0;
    }

    const elev = CustomRiverSystem.evaluateElevatedWater(x, z);
    if (elev) {
      const toEX = elev.centerX - x;
      const toEZ = elev.centerZ - z;
      const eLen = Math.hypot(toEX, toEZ);
      const cDirX = eLen > 0.001 ? toEX / eLen : 0;
      const cDirZ = eLen > 0.001 ? toEZ / eLen : 1;
      const bx = gx * 0.65 + cDirX * 0.55;
      const bz = gz * 0.65 + cDirZ * 0.55;
      const bLen = Math.hypot(bx, bz);
      return bLen > 0.001 ? { dx: bx / bLen, dz: bz / bLen } : { dx: cDirX, dz: cDirZ };
    }

    const riverEval = CustomRiverSystem.evaluateRiverGeometry(x, z);
    // In open Bearpaw Seaway bay, use local depth gradient + gentle SE open-water bias rather than snapping back to river centerline
    if (riverEval.zone === 'bearpaw_seaway') {
      const bx = gx * 0.85 + 0.76 * 0.25;
      const bz = gz * 0.85 + 0.64 * 0.25;
      const bLen = Math.hypot(bx, bz);
      return bLen > 0.001 ? { dx: bx / bLen, dz: bz / bLen } : { dx: 0.76, dz: 0.64 };
    }
    const guide = RealTerrainDEM.getRiverGuideAt(x, z);

    const toCX = guide.nearestX - x;
    const toCZ = guide.nearestZ - z;
    const toCLen = Math.hypot(toCX, toCZ);
    const cDirX = toCLen > 0.001 ? toCX / toCLen : 0;
    const cDirZ = toCLen > 0.001 ? toCZ / toCLen : 0;
    const cWeight = Math.min(1.0, toCLen / 18.0);

    const bx = gx * 0.72 + cDirX * cWeight * 0.65;
    const bz = gz * 0.72 + cDirZ * cWeight * 0.65;
    const bLen = Math.hypot(bx, bz);
    if (bLen > 0.001) {
      return { dx: bx / bLen, dz: bz / bLen };
    }
    return { dx: cDirX || 0.81, dz: cDirZ || 0.59 };
  }

  /**
   * Evaluates aquatic boundary constraints along a creature's swim heading:
   * - Probes mid-range (1.5m) and lookahead (probeDist, default 3.0m) along swim vector.
   * - If upcoming terrain rises shallower than lookaheadMinDepth (1.0m) OR current water
   *   is shallower than minDepth (1.2m), returns a sharp steering heading back into deep water.
   */
  public static evaluateBoundary(
    x: number,
    z: number,
    heading: number,
    probeDist = this.LOOKAHEAD_PROBE_DIST,
    minDepth = this.MIN_WATER_DEPTH,
    lookaheadMinDepth = this.LOOKAHEAD_MIN_DEPTH
  ): AquaticBoundaryResult {
    const currDepth = this.getWaterDepth(x, z);
    const fwdX = Math.sin(heading);
    const fwdZ = Math.cos(heading);

    const midDist = probeDist * 0.5;
    const midDepth = this.getWaterDepth(x + fwdX * midDist, z + fwdZ * midDist);
    const aheadDepth = this.getWaterDepth(x + fwdX * probeDist, z + fwdZ * probeDist);
    // Also probe slight left/right whisker cones so wide bodies don't graze shallow sandbanks
    const leftH = heading + 0.34;
    const rightH = heading - 0.34;
    const leftDepth = this.getWaterDepth(x + Math.sin(leftH) * probeDist, z + Math.cos(leftH) * probeDist);
    const rightDepth = this.getWaterDepth(x + Math.sin(rightH) * probeDist, z + Math.cos(rightH) * probeDist);

    const { dx: deepDirX, dz: deepDirZ } = this.computeDeepWaterDirection(x, z);
    const deepHeading = Math.atan2(deepDirX, deepDirZ);

    const isTooShallow = currDepth < minDepth;
    const approachingShallow =
      aheadDepth < lookaheadMinDepth ||
      midDepth < minDepth ||
      Math.min(leftDepth, rightDepth) < lookaheadMinDepth * 0.9;

    if (!isTooShallow && !approachingShallow) {
      return {
        needsSteer: false,
        isTooShallow: false,
        safeHeading: heading,
        currDepth,
        aheadDepth,
        deepDirX,
        deepDirZ,
      };
    }

    if (isTooShallow) {
      // Immediately aim straight into the deepest nearby river channel
      return {
        needsSteer: true,
        isTooShallow: true,
        safeHeading: deepHeading,
        currDepth,
        aheadDepth,
        deepDirX,
        deepDirZ,
      };
    }

    // Fan-search candidate headings to steer sharply back toward deep water while keeping smooth flow
    const offsets = [0.55, -0.55, 1.05, -1.05, 1.55, -1.55, 2.15, -2.15, Math.PI];
    let bestHeading = deepHeading;
    let bestScore = -Infinity;

    for (let i = 0; i < offsets.length; i++) {
      const testH = heading + offsets[i];
      const tx = Math.sin(testH);
      const tz = Math.cos(testH);
      const dMid = this.getWaterDepth(x + tx * midDist, z + tz * midDist);
      const dFar = this.getWaterDepth(x + tx * probeDist, z + tz * probeDist);
      if (dMid >= minDepth && dFar >= minDepth) {
        // Favor deep water while preferring smaller turns when both sides are equally deep
        const score = Math.min(dFar, 3.2) * 2.0 - Math.abs(offsets[i]) * 0.45;
        if (score > bestScore) {
          bestScore = score;
          bestHeading = testH;
        }
      }
    }

    // If no fan heading had >= minDepth, check deepHeading directly
    if (bestScore === -Infinity) {
      bestHeading = deepHeading;
    }

    return {
      needsSteer: true,
      isTooShallow: false,
      safeHeading: bestHeading,
      currDepth,
      aheadDepth,
      deepDirX,
      deepDirZ,
    };
  }

  /**
   * Validates whether moving from (oldX, oldZ) to (nextX, nextZ) is strictly safe:
   * - Allowed if nextDepth >= minDepth (1.2m)
   * - Also allowed ONLY when recovering from an already-shallow position (currDepth < minDepth)
   *   AND the step moves strictly into deeper water (nextDepth > currDepth + 0.01).
   */
  public static isStepAllowed(
    oldX: number,
    oldZ: number,
    nextX: number,
    nextZ: number,
    minDepth = this.MIN_WATER_DEPTH
  ): boolean {
    const nextDepth = this.getWaterDepth(nextX, nextZ);
    if (nextDepth >= minDepth) return true;
    const currDepth = this.getWaterDepth(oldX, oldZ);
    return currDepth < minDepth && nextDepth > currDepth + 0.01;
  }

  /**
   * Clamps any aquatic creature's Y strictly underwater:
   * entity.y <= effectiveWaterLevel - max(0.35, topSubmergeMargin)
   * and above the riverbed by bottomClearance.
   */
  public static clampUnderwaterY(
    desiredY: number,
    x: number,
    z: number,
    bottomClearance = 0.35,
    topSubmergeMargin = this.MIN_SUBMERGE_BELOW_SURFACE
  ): number {
    const waterLevel = this.getEffectiveWaterLevelAt(x, z);
    const bedY = this.getBedHeight(x, z);
    const maxY = waterLevel - Math.max(this.MIN_SUBMERGE_BELOW_SURFACE, topSubmergeMargin);
    const minY = Math.min(maxY, bedY + bottomClearance);
    return THREE.MathUtils.clamp(desiredY, minY, maxY);
  }
}
