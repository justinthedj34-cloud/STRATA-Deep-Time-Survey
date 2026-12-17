import * as THREE from 'three';
import { ExpeditionRegionId } from '../types/paleo';
import { RealTerrainDEM } from './RealTerrainDEM';
import { AquaticBoundaryAI } from './AquaticBoundaryAI';
import { CollisionSystem } from './CollisionSystem';
import { getZealandiaDockSurfaceY, getZealandiaSlice } from './ZealandiaBiome';
import { getSolomonDockSurfaceY } from './SolomonIslandsBiome';
import { VALLEY_WATER_Y } from './CustomRiverSystem';

export interface SafeSpawnResult {
  x: number;
  y: number;
  z: number;
  /** Value to assign directly to playerYawRef.current so camera sits behind player looking outward */
  cameraYaw: number;
  /** Value to assign directly to playerAvatar.rotation.y so explorer faces outward (+Z local) */
  avatarYaw: number;
  /** Unit world-space horizontal vector the explorer and camera look toward */
  forwardX: number;
  forwardZ: number;
  /** True when standing on a floating pelagic research dock (Solomon Islands / submerged Zealandia) */
  isFloatingDock: boolean;
}

export interface SafeVehicleSpot {
  x: number;
  y: number;
  z: number;
  maxSlopeDiff: number;
}

const NEIGHBOR_OFFSETS_3M: ReadonlyArray<readonly [number, number]> = [
  [3, 0],
  [-3, 0],
  [0, 3],
  [0, -3],
  [2.15, 2.15],
  [-2.15, 2.15],
  [2.15, -2.15],
  [-2.15, -2.15],
];

function getDockHeightAt(x: number, z: number, region: ExpeditionRegionId): number | null {
  if (region === 'zealandia') {
    return getZealandiaDockSurfaceY(x, z, VALLEY_WATER_Y);
  }
  if (region === 'solomon_islands') {
    return getSolomonDockSurfaceY(x, z, VALLEY_WATER_Y);
  }
  return null;
}

/**
 * Evaluates maximum vertical height difference around (x, z) within +/- 3m.
 */
export function evaluateLocalHeightSpread(x: number, z: number): {
  centerY: number;
  minY: number;
  maxY: number;
  maxDiff: number;
} {
  const centerY = RealTerrainDEM.getTerrainHeight(x, z);
  let minY = centerY;
  let maxY = centerY;
  for (let i = 0; i < NEIGHBOR_OFFSETS_3M.length; i++) {
    const [ox, oz] = NEIGHBOR_OFFSETS_3M[i];
    const ny = RealTerrainDEM.getTerrainHeight(x + ox, z + oz);
    if (ny < minY) minY = ny;
    if (ny > maxY) maxY = ny;
  }
  return {
    centerY,
    minY,
    maxY,
    maxDiff: maxY - minY,
  };
}

/**
 * Computes the best outward scenic heading from (spawnX, spawnZ) by sampling
 * surrounding terrain heights at 25m-40m (and checking immediate 12m cliff walls
 * plus camera clearance behind the explorer) across compass directions.
 *
 * Guarantees the explorer and third-person camera look outward toward the open
 * valley, braided river, floodplain, or lagoon -- NEVER straight into a cliff wall!
 */
export function findScenicFacingYaw(
  spawnX: number,
  spawnZ: number,
  spawnY: number
): { cameraYaw: number; avatarYaw: number; forwardX: number; forwardZ: number } {
  const numDirs = 16; // 8 primary compass directions + 8 intercardinals for smooth valley framing
  let bestScore = -Infinity;
  let bestDx = 0.435; // fallback NE
  let bestDz = -0.9;

  for (let i = 0; i < numDirs; i++) {
    const ang = (i / numDirs) * Math.PI * 2;
    const dx = Math.sin(ang);
    const dz = Math.cos(ang);

    const hNear12 = RealTerrainDEM.getTerrainHeight(spawnX + dx * 12, spawnZ + dz * 12);
    const h25 = RealTerrainDEM.getTerrainHeight(spawnX + dx * 25, spawnZ + dz * 25);
    const h32 = RealTerrainDEM.getTerrainHeight(spawnX + dx * 32, spawnZ + dz * 32);
    const h40 = RealTerrainDEM.getTerrainHeight(spawnX + dx * 40, spawnZ + dz * 40);
    const h55 = RealTerrainDEM.getTerrainHeight(spawnX + dx * 55, spawnZ + dz * 55);

    const water25 = AquaticBoundaryAI.getEffectiveWaterLevelAt(spawnX + dx * 25, spawnZ + dz * 25);
    const water40 = AquaticBoundaryAI.getEffectiveWaterLevelAt(spawnX + dx * 40, spawnZ + dz * 40);
    const water55 = AquaticBoundaryAI.getEffectiveWaterLevelAt(spawnX + dx * 55, spawnZ + dz * 55);

    // Check clearance behind the explorer (-7m) so the third-person camera sits in open air, not jammed in rock!
    const hBehind7 = RealTerrainDEM.getTerrainHeight(spawnX - dx * 7, spawnZ - dz * 7);
    const behindWallPenalty = Math.max(0, hBehind7 - (spawnY + 1.8)) * 3.8;

    // Heavily penalize facing straight into a nearby rising cliff wall (12m or 25m)
    const rise12 = Math.max(0, hNear12 - (spawnY + 1.6));
    const rise25 = Math.max(0, h25 - (spawnY + 3.2));
    const rise32 = Math.max(0, h32 - (spawnY + 5.5));
    const cliffWallPenalty = rise12 * 8.0 + rise25 * 5.0 + rise32 * 2.2;

    // Reward looking outward toward lower / open valley floor (clamp drop so deep canyons don't over-bias)
    const drop25 = THREE.MathUtils.clamp(spawnY - h25, -14, 14);
    const drop32 = THREE.MathUtils.clamp(spawnY - h32, -16, 16);
    const drop40 = THREE.MathUtils.clamp(spawnY - h40, -18, 18);
    const openBasinScore = drop25 * 0.45 + drop32 * 0.55 + drop40 * 0.45;

    // Scenic river / lagoon bonus when looking across visible water at 25m-55m!
    const seesRiverOrWater =
      h25 <= water25 + 0.8 || h40 <= water40 + 0.8 || h55 <= water55 + 0.8;
    const waterVistaBonus = seesRiverOrWater ? 6.5 : 0;

    // Subtle open-horizon bonus when terrain stays open (not blocked by steep wall at 40m)
    const openViewBonus = h25 <= spawnY + 2.2 && h40 <= spawnY + 6.5 ? 2.5 : 0;

    // Check no immediate tree trunk blocking the 5m-10m view corridor
    const viewBlocked =
      CollisionSystem.isSpotOverlappingStatic(spawnX + dx * 5.5, spawnZ + dz * 5.5, 1.4) ||
      CollisionSystem.isSpotOverlappingStatic(spawnX + dx * 9.0, spawnZ + dz * 9.0, 1.4);
    const obstaclePenalty = viewBlocked ? 4.5 : 0;

    const score =
      openBasinScore +
      waterVistaBonus +
      openViewBonus -
      cliffWallPenalty -
      behindWallPenalty -
      obstaclePenalty;

    if (score > bestScore) {
      bestScore = score;
      bestDx = dx;
      bestDz = dz;
    }
  }

  // Camera sits at playerPos + (sin(cameraYaw), cos(cameraYaw)) * dist and looks at playerPos,
  // so view direction is (-sin(cameraYaw), -cos(cameraYaw)) = (bestDx, bestDz).
  const cameraYaw = Math.atan2(-bestDx, -bestDz);
  const avatarYaw = Math.atan2(bestDx, bestDz);
  return {
    cameraYaw,
    avatarYaw,
    forwardX: bestDx,
    forwardZ: bestDz,
  };
}

/**
 * Smart Safe Spawn Finder:
 * Runs a spiral search (0m-60m) around (targetX, targetZ) after terrain generation to pick
 * a flat, dry, obstacle-free ground camp spot, then orients both the explorer and third-person
 * camera outward toward the open scenic valley / river / lagoon.
 */
export function findSafeSpawn(
  targetX: number,
  targetZ: number,
  activeRegion: ExpeditionRegionId
): SafeSpawnResult {
  // Handle pelagic floating research docks (Solomon Islands / submerged Zealandia)
  const isSubmergedZealandia =
    activeRegion === 'zealandia' && getZealandiaSlice() === 'nc_submerged_75ma';
  if (activeRegion === 'solomon_islands' || isSubmergedZealandia) {
    const dockY = getDockHeightAt(targetX, targetZ, activeRegion);
    const groundY = RealTerrainDEM.getTerrainHeight(targetX, targetZ);
    const resolvedY = dockY !== null ? Math.max(groundY, dockY) : groundY;
    const facing = findScenicFacingYaw(targetX, targetZ, resolvedY);
    return {
      x: targetX,
      y: resolvedY,
      z: targetZ,
      ...facing,
      isFloatingDock: dockY !== null,
    };
  }

  // Also check if target sits directly on an emergent Zealandia dock
  const directDockY = getDockHeightAt(targetX, targetZ, activeRegion);
  if (directDockY !== null) {
    const groundY = RealTerrainDEM.getTerrainHeight(targetX, targetZ);
    const resolvedY = Math.max(groundY, directDockY);
    const facing = findScenicFacingYaw(targetX, targetZ, resolvedY);
    return {
      x: targetX,
      y: resolvedY,
      z: targetZ,
      ...facing,
      isFloatingDock: true,
    };
  }

  // Ediacaran Nilpena has low rippled quartz tidal bars (~0.55m above water); all other land eras enforce >= 0.6m
  const minAboveWater = activeRegion === 'ediacaran_nilpena' ? 0.3 : 0.6;
  const maxHeightDiffStrict = 1.2;
  const clearanceStrict = activeRegion === 'ediacaran_nilpena' ? 2.6 : 4.0;

  type Candidate = { x: number; y: number; z: number; score: number };
  const state: { bestStrict: Candidate | null; bestRelaxed: Candidate | null } = {
    bestStrict: null,
    bestRelaxed: null,
  };

  const evaluateCandidate = (cx: number, cz: number, radiusFromTarget: number) => {
    const spread = evaluateLocalHeightSpread(cx, cz);
    const waterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(cx, cz);
    const aboveWater = spread.minY - waterY;
    const centerAboveWater = spread.centerY - waterY;

    // Also inspect slightly wider 5m ring so we aren't jammed right against a vertical cliff edge
    const h5N = RealTerrainDEM.getTerrainHeight(cx, cz - 5);
    const h5S = RealTerrainDEM.getTerrainHeight(cx, cz + 5);
    const h5E = RealTerrainDEM.getTerrainHeight(cx + 5, cz);
    const h5W = RealTerrainDEM.getTerrainHeight(cx - 5, cz);
    const wideDiff =
      Math.max(spread.centerY, h5N, h5S, h5E, h5W) -
      Math.min(spread.centerY, h5N, h5S, h5E, h5W);

    const clearStrict = !CollisionSystem.isSpotOverlappingStatic(cx, cz, clearanceStrict);
    const clearRelaxed = !CollisionSystem.isSpotOverlappingStatic(cx, cz, 2.0);

    // Strict criteria: dry ground >= waterLevel + 0.6m, max +/-3m height diff < 1.2m, clear within 4m
    if (centerAboveWater >= minAboveWater && aboveWater >= minAboveWater * 0.55 && spread.maxDiff < maxHeightDiffStrict && clearStrict) {
      const score = radiusFromTarget * 0.14 + spread.maxDiff * 4.5 + Math.max(0, wideDiff - 1.8) * 1.6;
      if (!state.bestStrict || score < state.bestStrict.score) {
        state.bestStrict = { x: cx, y: spread.centerY, z: cz, score };
      }
      return;
    }

    // Relaxed fallback candidate (still dry & walkable, never submerged or inside cliff/trunk)
    if (centerAboveWater >= 0.25 && spread.maxDiff < 2.4 && clearRelaxed) {
      const score = radiusFromTarget * 0.16 + spread.maxDiff * 4.0 + wideDiff * 0.9;
      if (!state.bestRelaxed || score < state.bestRelaxed.score) {
        state.bestRelaxed = { x: cx, y: spread.centerY, z: cz, score };
      }
    }
  };

  // Spiral search: 0m to 60m
  evaluateCandidate(targetX, targetZ, 0);
  for (let r = 3.0; r <= 60.0; r += 3.0) {
    const steps = r <= 12 ? 12 : r <= 30 ? 18 : 24;
    for (let i = 0; i < steps; i++) {
      const angle = (i / steps) * Math.PI * 2 + r * 0.17;
      evaluateCandidate(targetX + Math.cos(angle) * r, targetZ + Math.sin(angle) * r, r);
    }
    // Early-out once we found an ultra-flat clear spot very close to target
    if (state.bestStrict && r >= 15 && state.bestStrict.score < 2.2) {
      break;
    }
  }

  // If even 60m had no dry spot (e.g., player clicked into open water on Map), expand to 96m
  if (!state.bestStrict && !state.bestRelaxed) {
    for (let r = 66.0; r <= 96.0; r += 6.0) {
      for (let i = 0; i < 20; i++) {
        const angle = (i / 20) * Math.PI * 2;
        evaluateCandidate(targetX + Math.cos(angle) * r, targetZ + Math.sin(angle) * r, r);
      }
      if (state.bestStrict) break;
    }
  }

  // Final safety fallback if even 96m didn't qualify: expand to 160m picking driest walkable point
  let chosen = state.bestStrict ?? state.bestRelaxed;
  if (!chosen) {
    let bestDriest: Candidate | null = null;
    for (let r = 8.0; r <= 160.0; r += 8.0) {
      for (let i = 0; i < 20; i++) {
        const angle = (i / 20) * Math.PI * 2;
        const cx = targetX + Math.cos(angle) * r;
        const cz = targetZ + Math.sin(angle) * r;
        const ty = RealTerrainDEM.getTerrainHeight(cx, cz);
        const wy = AquaticBoundaryAI.getEffectiveWaterLevelAt(cx, cz);
        const clearance = ty - wy;
        if (clearance >= 0.45 && !CollisionSystem.isSpotOverlappingStatic(cx, cz, 1.5)) {
          const score = r * 0.1 - clearance * 0.5;
          if (!bestDriest || score < bestDriest.score) {
            bestDriest = { x: cx, y: ty, z: cz, score };
          }
        }
      }
      if (bestDriest) break;
    }
    chosen = bestDriest;
  }

  const spawnX = chosen ? chosen.x : targetX;
  const spawnZ = chosen ? chosen.z : targetZ;
  const rawTerrainY = RealTerrainDEM.getTerrainHeight(spawnX, spawnZ);
  const spawnWaterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(spawnX, spawnZ);
  const spawnY = Math.max(rawTerrainY, spawnWaterY + minAboveWater);
  const facing = findScenicFacingYaw(spawnX, spawnZ, spawnY);

  return {
    x: spawnX,
    y: spawnY,
    z: spawnZ,
    ...facing,
    isFloatingDock: false,
  };
}

/**
 * Finds a flat, dry parking spot ~6m-10m to the side of the player spawn (fallback up to 28m)
 * with +/-3m height difference < 0.9m and safely above waterLevel + 0.5m.
 */
export function findSafeVehicleParkingSpot(
  spawnX: number,
  spawnZ: number,
  forwardX: number,
  forwardZ: number,
  clearanceRadius: number,
  preferredSide: 1 | -1 = 1,
  preferredDist = 8.0,
  avoidPositions: ReadonlyArray<{ x: number; z: number; minSep: number }> = []
): SafeVehicleSpot {
  // Right-hand side perpendicular to forward view
  const sideX = -forwardZ * preferredSide;
  const sideZ = forwardX * preferredSide;

  const isSeparated = (tx: number, tz: number): boolean => {
    if (Math.hypot(tx - spawnX, tz - spawnZ) < Math.max(4.8, clearanceRadius + 2.4)) {
      return false;
    }
    for (let i = 0; i < avoidPositions.length; i++) {
      const a = avoidPositions[i];
      if (Math.hypot(tx - a.x, tz - a.z) < a.minSep) return false;
    }
    return true;
  };

  const idealX = spawnX + sideX * preferredDist + forwardX * 1.5;
  const idealZ = spawnZ + sideZ * preferredDist + forwardZ * 1.5;

  type ScoredSpot = SafeVehicleSpot & { score: number };
  const parkState: { bestStrict: ScoredSpot | null; bestRelaxed: ScoredSpot | null } = {
    bestStrict: null,
    bestRelaxed: null,
  };

  const checkSpot = (tx: number, tz: number) => {
    if (!isSeparated(tx, tz)) return;
    const spread = evaluateLocalHeightSpread(tx, tz);
    const waterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(tx, tz);
    const minAboveWater = spread.minY - waterY;
    const clear = !CollisionSystem.isSpotOverlappingStatic(tx, tz, clearanceRadius);
    const distFromIdeal = Math.hypot(tx - idealX, tz - idealZ);

    if (minAboveWater >= 0.5 && spread.maxDiff < 0.9 && clear) {
      const score = distFromIdeal * 0.25 + spread.maxDiff * 6.0;
      if (!parkState.bestStrict || score < parkState.bestStrict.score) {
        parkState.bestStrict = { x: tx, y: spread.centerY, z: tz, maxSlopeDiff: spread.maxDiff, score };
      }
      return;
    }

    if (spread.centerY >= waterY + 0.35 && spread.maxDiff < 1.6 && clear) {
      const score = distFromIdeal * 0.25 + spread.maxDiff * 5.0;
      if (!parkState.bestRelaxed || score < parkState.bestRelaxed.score) {
        parkState.bestRelaxed = { x: tx, y: spread.centerY, z: tz, maxSlopeDiff: spread.maxDiff, score };
      }
    }
  };

  // Primary ring: 6m-10m beside player spawn (checking preferred side first, then opposite side)
  for (const dist of [7.5, 9.0, 6.2, 10.0]) {
    for (const fwdOff of [1.5, 0, -2.0, 3.5]) {
      checkSpot(spawnX + sideX * dist + forwardX * fwdOff, spawnZ + sideZ * dist + forwardZ * fwdOff);
      checkSpot(spawnX - sideX * dist + forwardX * fwdOff, spawnZ - sideZ * dist + forwardZ * fwdOff);
    }
  }

  // Wider spiral fallback (6m-30m) if immediate flanks were steep or wooded
  if (!parkState.bestStrict) {
    for (let r = 6.0; r <= 30.0; r += 3.0) {
      const steps = 16;
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        checkSpot(spawnX + Math.cos(a) * r, spawnZ + Math.sin(a) * r);
      }
      if (parkState.bestStrict) break;
    }
  }

  let chosen = parkState.bestStrict ?? parkState.bestRelaxed;
  if (!chosen) {
    // Wider dry-land recovery up to 80m so a vehicle NEVER spawns in water
    let bestDry: ScoredSpot | null = null;
    for (let r = 6.0; r <= 80.0; r += 4.0) {
      for (let i = 0; i < 20; i++) {
        const a = (i / 20) * Math.PI * 2;
        const tx = spawnX + Math.cos(a) * r;
        const tz = spawnZ + Math.sin(a) * r;
        if (!isSeparated(tx, tz)) continue;
        const spread = evaluateLocalHeightSpread(tx, tz);
        const wy = AquaticBoundaryAI.getEffectiveWaterLevelAt(tx, tz);
        const above = spread.minY - wy;
        if (above >= 0.35 && !CollisionSystem.isSpotOverlappingStatic(tx, tz, clearanceRadius * 0.8)) {
          const score = r * 0.25 + spread.maxDiff * 4.0 - Math.min(2.0, above);
          if (!bestDry || score < bestDry.score) {
            bestDry = { x: tx, y: spread.centerY, z: tz, maxSlopeDiff: spread.maxDiff, score };
          }
        }
      }
      if (bestDry) break;
    }
    chosen = bestDry;
  }

  if (chosen) {
    const ty = RealTerrainDEM.getTerrainHeight(chosen.x, chosen.z);
    const wy = AquaticBoundaryAI.getEffectiveWaterLevelAt(chosen.x, chosen.z);
    return {
      x: chosen.x,
      y: Math.max(ty, wy + 0.35),
      z: chosen.z,
      maxSlopeDiff: chosen.maxSlopeDiff,
    };
  }

  const fy = RealTerrainDEM.getTerrainHeight(idealX, idealZ);
  const fWaterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(idealX, idealZ);
  return { x: idealX, y: Math.max(fy, fWaterY + 0.35), z: idealZ, maxSlopeDiff: 1.0 };
}
