import * as THREE from 'three';
import { CreatureState, Species } from '../types/paleo';
import { RealTerrainDEM } from './RealTerrainDEM';

import { AquaticBoundaryAI } from './AquaticBoundaryAI';

export type StaticColliderKind =
  | 'hoodoo'
  | 'boulder'
  | 'fossil'
  | 'tree'
  | 'wreckage'
  | 'camp_prop'
  | 'foundation'
  | 'nest'
  | 'vehicle';

export function isSauropodSpecies(species: Species): boolean {
  if (
    species.rigTemplate === 'sauropod' ||
    species.rigTemplate === 'mamenchisaur' ||
    species.rigTemplate === 'diplodocid_whiptail' ||
    species.rigTemplate === 'rebbachisaur_arch'
  ) {
    return true;
  }
  const id = species.id.toLowerCase();
  return (
    id === 'mamenchisaurus' ||
    id === 'supersaurus' ||
    id === 'rebbachisaurus' ||
    id === 'diamantinasaurus' ||
    id === 'camarasaurus' ||
    id === 'brachiosaurus' ||
    id === 'abydosaurus' ||
    id === 'abdarainurus' ||
    id === 'adamantisaurus' ||
    id === 'diplodocus' ||
    id === 'argentinosaurus'
  );
}

export interface StaticQueryOptions {
  ignoreSmallFoliage?: boolean;
  includeFoundations?: boolean;
}

export interface CircleCollider {
  id?: string;
  x: number;
  z: number;
  radius: number;
  kind: StaticColliderKind;
}

export interface FloraFootprint {
  x: number;
  z: number;
  radius: number;
  kind: 'cactus' | 'shrub' | 'juniper';
}

export interface DualCircleBody {
  id: string;
  state: CreatureState;
  frontX: number;
  frontZ: number;
  frontR: number;
  rearX: number;
  rearZ: number;
  rearR: number;
  mass: number;
}

const CHUNK_SIZE = 64.0;

function shortestAngle(from: number, to: number): number {
  let diff = (to - from + Math.PI) % (Math.PI * 2);
  if (diff < 0) diff += Math.PI * 2;
  return diff - Math.PI;
}

/**
 * Small pebbles, shrubs, ferns, sticks, loose rocks, and thin saplings
 * never brick-wall dinosaurs or trigger unnecessary obstacle spinning.
 */
export function isIgnorableSmallColliderForSauropod(c: CircleCollider): boolean {
  if (c.kind === 'nest') return true;
  if (c.kind === 'fossil' && c.radius < 0.78) return true;
  if (c.kind === 'boulder' && c.radius < 0.78) return true;
  if (c.kind === 'tree' && c.radius < 0.48) return true;
  return false;
}

/**
 * CollisionSystem.ts
 * Low-RAM per-chunk spatial hash for solid world props (hoodoos, boulders, fossil outcrops,
 * tree trunks, crash plane wreckage, campfires/tents, parked vehicles), multi-pass push-out
 * resolution, dual-circle mass-weighted creature & player separation, AI obstacle avoidance
 * steering, and near-vertical terrain cliff blocking (slope > 0.65).
 */
class WorldCollisionManager {
  // Per-chunk static colliders keyed by "${cx}_${cz}" — disposed cleanly on chunk unload!
  private chunkColliders: Map<string, CircleCollider[]> = new Map();
  // Per-chunk non-blocking flora footprints (cacti, sagebrush, juniper) so nests NEVER spawn on top of cacti or shrubs!
  private chunkFloraFootprints: Map<string, FloraFootprint[]> = new Map();
  // Persistent global static colliders (crash plane wreckage, overlook hoodoos, campfires, tents)
  private globalStaticColliders: Map<string, CircleCollider> = new Map();
  // Player-built foundations & stairs kept separate so players walk on them while giant sauropods steer cleanly around them
  private foundationColliders: Map<string, CircleCollider> = new Map();
  // Dynamic parked vehicle colliders (skipped for whichever vehicle the player is driving/flying)
  private vehicleColliders: Map<string, CircleCollider> = new Map();

  // Reusable scratch buffers to avoid per-frame GC churn
  private queryScratch: CircleCollider[] = [];
  private bodiesPool: DualCircleBody[] = [];
  private hitIdsScratch: Set<string> = new Set();
  private singleBodyScratch!: DualCircleBody;
  private avoidSelfScratch!: DualCircleBody;
  private avoidOtherScratch!: DualCircleBody;
  private avoidResultScratch = { steerOffset: 0, speedScale: 1 };

  public registerChunkColliders(chunkKey: string, colliders: CircleCollider[]) {
    if (colliders.length === 0) {
      this.chunkColliders.delete(chunkKey);
      return;
    }
    this.chunkColliders.set(chunkKey, colliders);
  }

  public registerChunkFloraFootprints(chunkKey: string, footprints: FloraFootprint[]) {
    if (footprints.length === 0) {
      this.chunkFloraFootprints.delete(chunkKey);
      return;
    }
    this.chunkFloraFootprints.set(chunkKey, footprints);
  }

  public addChunkCollider(chunkKey: string, collider: CircleCollider) {
    let list = this.chunkColliders.get(chunkKey);
    if (!list) {
      list = [];
      this.chunkColliders.set(chunkKey, list);
    }
    list.push(collider);
  }

  public removeChunkColliderById(chunkKey: string, colliderId: string) {
    const list = this.chunkColliders.get(chunkKey);
    if (!list) return;
    for (let i = list.length - 1; i >= 0; i--) {
      if (list[i].id === colliderId) {
        list.splice(i, 1);
      }
    }
  }

  public unregisterChunk(chunkKey: string) {
    this.chunkColliders.delete(chunkKey);
    this.chunkFloraFootprints.delete(chunkKey);
  }

  public setGlobalStaticCollider(id: string, collider: CircleCollider) {
    this.globalStaticColliders.set(id, { ...collider, id });
  }

  public removeGlobalStaticCollider(id: string) {
    this.globalStaticColliders.delete(id);
  }

  public setFoundationAvoidanceZone(id: string, collider: CircleCollider) {
    this.foundationColliders.set(id, { ...collider, id, kind: 'foundation' });
  }

  public removeFoundationAvoidanceZone(id: string) {
    this.foundationColliders.delete(id);
  }

  public clearGlobalStaticByPrefix(prefix: string) {
    for (const key of Array.from(this.globalStaticColliders.keys())) {
      if (key.startsWith(prefix)) {
        this.globalStaticColliders.delete(key);
      }
    }
    for (const key of Array.from(this.foundationColliders.keys())) {
      if (key.startsWith(prefix)) {
        this.foundationColliders.delete(key);
      }
    }
  }

  public setVehicleCollider(vehicleId: string, x: number, z: number, radius: number) {
    this.vehicleColliders.set(vehicleId, { id: vehicleId, x, z, radius, kind: 'vehicle' });
  }

  public removeVehicleCollider(vehicleId: string) {
    this.vehicleColliders.delete(vehicleId);
  }

  public clearAll() {
    this.chunkColliders.clear();
    this.chunkFloraFootprints.clear();
    this.globalStaticColliders.clear();
    this.foundationColliders.clear();
    this.vehicleColliders.clear();
  }

  /**
   * Collects all static & parked-vehicle colliders in chunks overlapping (x ± radius, z ± radius)
   */
  public queryNearbyStatic(
    x: number,
    z: number,
    searchRadius: number,
    ignoreVehicleId?: string,
    options?: StaticQueryOptions
  ): CircleCollider[] {
    const out = this.queryScratch;
    out.length = 0;
    const ignoreSmall = !!options?.ignoreSmallFoliage;
    const includeFoundations = !!options?.includeFoundations;

    const minCx = Math.floor((x - searchRadius - CHUNK_SIZE * 0.5) / CHUNK_SIZE);
    const maxCx = Math.floor((x + searchRadius + CHUNK_SIZE * 0.5) / CHUNK_SIZE);
    const minCz = Math.floor((z - searchRadius - CHUNK_SIZE * 0.5) / CHUNK_SIZE);
    const maxCz = Math.floor((z + searchRadius + CHUNK_SIZE * 0.5) / CHUNK_SIZE);

    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const list = this.chunkColliders.get(`${cx}_${cz}`);
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const c = list[i];
          if (ignoreSmall && isIgnorableSmallColliderForSauropod(c)) continue;
          const maxD = searchRadius + c.radius;
          const dx = c.x - x;
          const dz = c.z - z;
          if (dx * dx + dz * dz <= maxD * maxD) {
            out.push(c);
          }
        }
      }
    }

    for (const c of this.globalStaticColliders.values()) {
      if (ignoreSmall && isIgnorableSmallColliderForSauropod(c)) continue;
      const maxD = searchRadius + c.radius;
      const dx = c.x - x;
      const dz = c.z - z;
      if (dx * dx + dz * dz <= maxD * maxD) {
        out.push(c);
      }
    }

    if (includeFoundations) {
      for (const c of this.foundationColliders.values()) {
        const maxD = searchRadius + c.radius;
        const dx = c.x - x;
        const dz = c.z - z;
        if (dx * dx + dz * dz <= maxD * maxD) {
          out.push(c);
        }
      }
    }

    for (const [vid, c] of this.vehicleColliders.entries()) {
      if (vid === ignoreVehicleId) continue;
      const maxD = searchRadius + c.radius;
      const dx = c.x - x;
      const dz = c.z - z;
      if (dx * dx + dz * dz <= maxD * maxD) {
        out.push(c);
      }
    }

    return out;
  }

  /**
   * Verifies a strict clearRadius (default 4.0m) free of ALL cacti, shrubs, junipers,
   * boulders, hoodoos, fossils, wreckage, vehicles, camp props, tree trunks & other nests.
   */
  public isSpotClearOfFloraAndProps(x: number, z: number, clearRadius = 4.0): boolean {
    const minCx = Math.floor((x - clearRadius - CHUNK_SIZE * 0.5) / CHUNK_SIZE);
    const maxCx = Math.floor((x + clearRadius + CHUNK_SIZE * 0.5) / CHUNK_SIZE);
    const minCz = Math.floor((z - clearRadius - CHUNK_SIZE * 0.5) / CHUNK_SIZE);
    const maxCz = Math.floor((z + clearRadius + CHUNK_SIZE * 0.5) / CHUNK_SIZE);

    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const key = `${cx}_${cz}`;

        const statics = this.chunkColliders.get(key);
        if (statics) {
          for (let i = 0; i < statics.length; i++) {
            const c = statics[i];
            const minD = clearRadius + c.radius;
            const dx = c.x - x;
            const dz = c.z - z;
            if (dx * dx + dz * dz < minD * minD) return false;
          }
        }

        const flora = this.chunkFloraFootprints.get(key);
        if (flora) {
          for (let i = 0; i < flora.length; i++) {
            const f = flora[i];
            const minD = clearRadius + f.radius;
            const dx = f.x - x;
            const dz = f.z - z;
            if (dx * dx + dz * dz < minD * minD) return false;
          }
        }
      }
    }

    for (const c of this.globalStaticColliders.values()) {
      const minD = (c.kind === 'nest' ? clearRadius + 1.2 : clearRadius) + c.radius;
      const dx = c.x - x;
      const dz = c.z - z;
      if (dx * dx + dz * dz < minD * minD) return false;
    }

    for (const c of this.vehicleColliders.values()) {
      const minD = clearRadius + c.radius;
      const dx = c.x - x;
      const dz = c.z - z;
      if (dx * dx + dz * dz < minD * minD) return false;
    }

    return true;
  }

  /**
   * Counts registered tree trunks within [minRadius, maxRadius] of (x, z) so nesting colonies
   * and winter herds can locate sheltered cottonwood / spruce grove clearings accurately.
   */
  public countTreesInRing(x: number, z: number, minRadius = 4.5, maxRadius = 22.0): number {
    let count = 0;
    const minSq = minRadius * minRadius;
    const maxSq = maxRadius * maxRadius;

    const minCx = Math.floor((x - maxRadius - CHUNK_SIZE * 0.5) / CHUNK_SIZE);
    const maxCx = Math.floor((x + maxRadius + CHUNK_SIZE * 0.5) / CHUNK_SIZE);
    const minCz = Math.floor((z - maxRadius - CHUNK_SIZE * 0.5) / CHUNK_SIZE);
    const maxCz = Math.floor((z + maxRadius + CHUNK_SIZE * 0.5) / CHUNK_SIZE);

    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const statics = this.chunkColliders.get(`${cx}_${cz}`);
        if (!statics) continue;
        for (let i = 0; i < statics.length; i++) {
          const c = statics[i];
          if (c.kind !== 'tree') continue;
          const dx = c.x - x;
          const dz = c.z - z;
          const dSq = dx * dx + dz * dz;
          if (dSq >= minSq && dSq <= maxSq) {
            count++;
          }
        }
      }
    }
    return count;
  }

  /**
   * Fast check if a candidate point overlaps any static world collider
   */
  public isSpotOverlappingStatic(x: number, z: number, radius = 2.0): boolean {
    const nearby = this.queryNearbyStatic(x, z, radius + 2.0);
    for (let i = 0; i < nearby.length; i++) {
      const c = nearby[i];
      const minD = radius + c.radius;
      const dx = c.x - x;
      const dz = c.z - z;
      if (dx * dx + dz * dz < minD * minD) {
        return true;
      }
    }
    return false;
  }

  /**
   * Multi-Pass Static Push-Out Resolution (3 iterative passes) with contact normal sliding:
   * Prevents pushing out of a hoodoo from shoving an entity into an adjacent boulder or trunk,
   * and deflects movement tangentially along contact normals so the player never deadlocks.
   */
  public resolveStaticCollisions(
    pos: { x: number; z: number },
    entityRadius: number,
    passes = 3,
    ignoreVehicleId?: string,
    moveDir?: { dx: number; dz: number },
    options?: StaticQueryOptions
  ): boolean {
    let hitAny = false;
    const candidates = this.queryNearbyStatic(pos.x, pos.z, entityRadius + 4.5, ignoreVehicleId, options);
    if (candidates.length === 0) return false;

    for (let pass = 0; pass < passes; pass++) {
      let movedThisPass = false;
      for (let i = 0; i < candidates.length; i++) {
        const col = candidates[i];
        const minDist = entityRadius + col.radius;
        const dx = pos.x - col.x;
        const dz = pos.z - col.z;
        const distSq = dx * dx + dz * dz;

        if (distSq < minDist * minDist) {
          const dist = Math.sqrt(distSq);
          let nx: number;
          let nz: number;
          if (dist > 0.0001) {
            nx = dx / dist;
            nz = dz / dist;
          } else {
            nx = 1.0;
            nz = 0.0;
          }

          // Deflect movement tangentially along contact normal
          if (moveDir) {
            const into = moveDir.dx * (-nx) + moveDir.dz * (-nz);
            if (into > 0) {
              moveDir.dx += nx * into;
              moveDir.dz += nz * into;
            }
          }

          const push = minDist - dist + 0.003;
          pos.x += nx * push;
          pos.z += nz * push;
          hitAny = true;
          movedThisPass = true;
        }
      }
      if (!movedThisPass) break;
    }

    return hitAny;
  }

  /**
   * Terrain Cliff Blocking (slope > 0.65):
   * Prevents players and terrestrial wildlife from clipping into near-vertical cliff faces
   * or walking through steep terrain seams while allowing smooth sliding along the cliff base.
   */
  public resolveTerrainCliffBlocking(
    prevX: number,
    prevZ: number,
    pos: { x: number; z: number },
    maxClimbSlope = 0.65
  ): boolean {
    const dx = pos.x - prevX;
    const dz = pos.z - prevZ;
    const stepDist = Math.hypot(dx, dz);
    if (stepDist < 0.0005) return false;

    const prevSample = RealTerrainDEM.sampleTerrain(prevX, prevZ);
    const nextSample = RealTerrainDEM.sampleTerrain(pos.x, pos.z);
    const stepRise = nextSample.y - prevSample.y;
    const effectiveSlope = Math.max(nextSample.slope, Math.abs(stepRise) / Math.max(0.25, stepDist));

    // Allow stepping DOWN gently off a rim ledge onto flatter ground, but block pushing INTO steep cliff walls (> 0.65)
    if (effectiveSlope <= maxClimbSlope) return false;
    if (nextSample.slope < prevSample.slope - 0.05 && stepRise < 0) return false;

    // Compute exact horizontal downhill normal via finite difference so player/dino slides smoothly along cliff face
    const hPx = RealTerrainDEM.sampleTerrain(pos.x + 0.6, pos.z).y;
    const hMx = RealTerrainDEM.sampleTerrain(pos.x - 0.6, pos.z).y;
    const hPz = RealTerrainDEM.sampleTerrain(pos.x, pos.z + 0.6).y;
    const hMz = RealTerrainDEM.sampleTerrain(pos.x, pos.z - 0.6).y;
    const gradX = hMx - hPx; // points downhill / away from cliff wall
    const gradZ = hMz - hPz;
    const nLen = Math.hypot(gradX, gradZ);
    if (nLen > 0.01) {
      const nx = gradX / nLen;
      const nz = gradZ / nLen;
      const intoWall = dx * nx + dz * nz;
      if (intoWall < 0) {
        const slideX = prevX + (dx - nx * intoWall * 1.05);
        const slideZ = prevZ + (dz - nz * intoWall * 1.05);
        const slideSample = RealTerrainDEM.sampleTerrain(slideX, slideZ);
        if (slideSample.slope <= maxClimbSlope + 0.04) {
          pos.x = slideX;
          pos.z = slideZ;
          return true;
        }
      }
    }

    // Fallback: reject cliff penetration cleanly
    pos.x = prevX;
    pos.z = prevZ;
    return true;
  }

  // =========================================================================
  // DUAL-CIRCLE CREATURE BODY COLLIDERS (FRONT CHEST + REAR HIP) & MASS
  // =========================================================================
  public computeCreatureMass(species: Species, isJuvenile = false): number {
    if (species.rigTemplate === 'cynodont_mammaliaform') {
      return isJuvenile ? 0.18 : 0.35;
    }
    if (species.rigTemplate === 'arthropleurid') {
      return isJuvenile ? 55 : 120;
    }
    const L = Math.max(1.2, species.lengthMeters * (isJuvenile ? 0.48 : 1.0));
    const isSauropod = isSauropodSpecies(species);
    const mult = isSauropod
      ? 1.95
      : species.rigTemplate === 'ceratopsian' || species.rigTemplate === 'thyreophoran'
        ? 1.55
        : species.rigTemplate === 'theropod'
          ? 1.15
          : species.rigTemplate === 'pachycephalosaur'
            ? 0.9
            : 1.0;
    return THREE.MathUtils.clamp(Math.pow(L, 2.35) * 28.0 * mult, 35, 55000);
  }

  private createEmptyBodyScratch(): DualCircleBody {
    return {
      id: '',
      state: null as unknown as CreatureState,
      frontX: 0,
      frontZ: 0,
      frontR: 0,
      rearX: 0,
      rearZ: 0,
      rearR: 0,
      mass: 100,
    };
  }

  public fillCreatureDualCircles(state: CreatureState, out: DualCircleBody): DualCircleBody {
    const sp = state.species;
    out.id = state.id;
    out.state = state;
    if (sp.rigTemplate === 'cynodont_mammaliaform') {
      const fwdX = Math.sin(state.rotationY);
      const fwdZ = Math.cos(state.rotationY);
      out.frontX = state.position.x + fwdX * 0.055;
      out.frontZ = state.position.z + fwdZ * 0.055;
      out.frontR = 0.08;
      out.rearX = state.position.x - fwdX * 0.055;
      out.rearZ = state.position.z - fwdZ * 0.055;
      out.rearR = 0.08;
      out.mass = this.computeCreatureMass(sp, !!state.isJuvenile);
      return out;
    }
    if (sp.rigTemplate === 'arthropleurid') {
      const fwdX = Math.sin(state.rotationY);
      const fwdZ = Math.cos(state.rotationY);
      const scale = state.isJuvenile ? 0.55 : 1.0;
      const offset = 0.55 * scale;
      out.frontX = state.position.x + fwdX * offset;
      out.frontZ = state.position.z + fwdZ * offset;
      out.frontR = 0.34 * scale;
      out.rearX = state.position.x - fwdX * offset;
      out.rearZ = state.position.z - fwdZ * offset;
      out.rearR = 0.34 * scale;
      out.mass = this.computeCreatureMass(sp, !!state.isJuvenile);
      return out;
    }
    const scale = state.isJuvenile ? 0.48 : 1.0;
    const L = Math.max(1.2, sp.lengthMeters * scale);
    const wideBody = sp.rigTemplate === 'ceratopsian' || sp.rigTemplate === 'thyreophoran';
    const longNeck = isSauropodSpecies(sp);

    const frontR = longNeck
      ? THREE.MathUtils.clamp(L * 0.095, 0.9, 2.45)
      : THREE.MathUtils.clamp(L * (wideBody ? 0.165 : 0.118), 0.32, 2.15);
    const rearR = longNeck
      ? THREE.MathUtils.clamp(L * 0.090, 0.85, 2.30)
      : THREE.MathUtils.clamp(L * (wideBody ? 0.155 : 0.108), 0.30, 2.0);

    const frontOffset = longNeck
      ? THREE.MathUtils.clamp(L * 0.18, 1.4, 4.4)
      : THREE.MathUtils.clamp(L * (wideBody ? 0.21 : 0.22), 0.28, 3.1);
    const rearOffset = longNeck
      ? THREE.MathUtils.clamp(L * 0.17, 1.3, 4.1)
      : THREE.MathUtils.clamp(L * (wideBody ? 0.18 : 0.20), 0.25, 2.8);

    const fwdX = Math.sin(state.rotationY);
    const fwdZ = Math.cos(state.rotationY);

    out.frontX = state.position.x + fwdX * frontOffset;
    out.frontZ = state.position.z + fwdZ * frontOffset;
    out.frontR = frontR;
    out.rearX = state.position.x - fwdX * rearOffset;
    out.rearZ = state.position.z - fwdZ * rearOffset;
    out.rearR = rearR;
    out.mass = this.computeCreatureMass(sp, !!state.isJuvenile);
    return out;
  }

  public computeCreatureDualCircles(state: CreatureState): DualCircleBody {
    return this.fillCreatureDualCircles(state, this.createEmptyBodyScratch());
  }

  /**
   * Resolves dual-circle mass-weighted separation between all terrestrial creatures
   * so long dinosaurs (Parasaurolophus, Gorgosaurus, Brachiosaurus, Chasmosaurus) never clip
   * noses, chests, hips, or tails through each other.
   * Zero per-frame heap allocations via pooled DualCircleBody instances.
   */
  public resolveAllCreaturePairCollisions(creatures: { state: CreatureState }[], passes = 2) {
    let bodyCount = 0;
    for (let cIdx = 0; cIdx < creatures.length; cIdx++) {
      const st = creatures[cIdx].state;
      if (st.species.habitat !== 'terrestrial' || st.isDead) continue;
      let slot = this.bodiesPool[bodyCount];
      if (!slot) {
        slot = this.createEmptyBodyScratch();
        this.bodiesPool[bodyCount] = slot;
      }
      this.fillCreatureDualCircles(st, slot);
      bodyCount++;
    }
    if (bodyCount < 2) return;

    for (let pass = 0; pass < passes; pass++) {
      for (let i = 0; i < bodyCount; i++) {
        const a = this.bodiesPool[i];
        for (let j = i + 1; j < bodyCount; j++) {
          const b = this.bodiesPool[j];

          // Fast broadphase check
          const broadR = (a.frontR + b.frontR) * 4.2 + 2.0;
          const bdx = b.state.position.x - a.state.position.x;
          const bdz = b.state.position.z - a.state.position.z;
          if (bdx * bdx + bdz * bdz > broadR * broadR) continue;

          // Unrolled scalar check across all 4 dual-circle pairs (front/rear x front/rear)
          let maxPen = 0;
          let bestNx = 0;
          let bestNz = 0;

          for (let p = 0; p < 4; p++) {
            const ax = p < 2 ? a.frontX : a.rearX;
            const az = p < 2 ? a.frontZ : a.rearZ;
            const ar = p < 2 ? a.frontR : a.rearR;
            const bx = (p & 1) === 0 ? b.frontX : b.rearX;
            const bz = (p & 1) === 0 ? b.frontZ : b.rearZ;
            const br = (p & 1) === 0 ? b.frontR : b.rearR;

            const minD = ar + br;
            const dx = ax - bx;
            const dz = az - bz;
            const dSq = dx * dx + dz * dz;
            if (dSq < minD * minD) {
              const d = Math.sqrt(dSq);
              const pen = minD - d;
              if (pen > maxPen) {
                maxPen = pen;
                if (d > 0.0001) {
                  bestNx = dx / d;
                  bestNz = dz / d;
                } else {
                  bestNx = 1;
                  bestNz = 0;
                }
              }
            }
          }

          if (maxPen > 0.001) {
            const invA = 1.0 / a.mass;
            const invB = 1.0 / b.mass;
            const invSum = invA + invB;
            const shareA = invA / invSum;
            const shareB = invB / invSum;

            a.state.position.x += bestNx * maxPen * shareA;
            a.state.position.z += bestNz * maxPen * shareA;
            b.state.position.x -= bestNx * maxPen * shareB;
            b.state.position.z -= bestNz * maxPen * shareB;

            this.fillCreatureDualCircles(a.state, a);
            this.fillCreatureDualCircles(b.state, b);
          }
        }
      }
    }
  }

  /**
   * Mass-weighted Player/Vehicle ↔ Creature dual-circle separation.
   * Heavy dinosaurs (e.g. 4.8m Chasmosaurus) feel solid and grounded when bumped,
   * while allowing smooth tangential sliding along creature flanks without deadlocks or traps.
   */
  public resolveEntityVsCreatures(
    entityPos: { x: number; z: number },
    entityRadius: number,
    entityMass: number,
    creatures: { state: CreatureState }[],
    passes = 2,
    moveDir?: { dx: number; dz: number },
    hitCreaturesOut?: { creature: CreatureState; nx: number; nz: number }[]
  ): boolean {
    let collided = false;
    const invEntity = 1.0 / Math.max(10, entityMass);
    if (!this.singleBodyScratch) this.singleBodyScratch = this.createEmptyBodyScratch();
    const body = this.singleBodyScratch;
    if (hitCreaturesOut) this.hitIdsScratch.clear();

    for (let pass = 0; pass < passes; pass++) {
      for (let i = 0; i < creatures.length; i++) {
        const c = creatures[i];
        if (c.state.species.habitat !== 'terrestrial' || c.state.isDead) continue;
        // Micro-fauna (0.22m Adelobasileus) never impede explorer boots or vehicles
        if (c.state.species.rigTemplate === 'cynodont_mammaliaform') continue;
        this.fillCreatureDualCircles(c.state, body);

        const invDino = 1.0 / body.mass;
        const invSum = invEntity + invDino;
        const entityShare = invEntity / invSum;
        const dinoShare = invDino / invSum;

        for (let k = 0; k < 2; k++) {
          const cx = k === 0 ? body.frontX : body.rearX;
          const cz = k === 0 ? body.frontZ : body.rearZ;
          const cr = k === 0 ? body.frontR : body.rearR;
          const minD = entityRadius + cr;
          const dx = entityPos.x - cx;
          const dz = entityPos.z - cz;
          const dSq = dx * dx + dz * dz;
          if (dSq < minD * minD) {
            const d = Math.sqrt(dSq);
            const nx = d > 0.0001 ? dx / d : 1.0;
            const nz = d > 0.0001 ? dz / d : 0.0;
            const pen = minD - d + 0.002;

            if (hitCreaturesOut && !this.hitIdsScratch.has(c.state.id)) {
              this.hitIdsScratch.add(c.state.id);
              hitCreaturesOut.push({ creature: c.state, nx, nz });
            }

            // Deflect movement tangentially and ignore push-in traps when moving away
            if (moveDir) {
              const movingAway = moveDir.dx * nx + moveDir.dz * nz;
              if (movingAway > 0.002) {
                // Moving away from creature flank — nudge creature back gently and never trap player
                c.state.position.x -= nx * pen * 0.5;
                c.state.position.z -= nz * pen * 0.5;
                collided = true;
                continue;
              }
              const into = moveDir.dx * (-nx) + moveDir.dz * (-nz);
              if (into > 0) {
                moveDir.dx += nx * into;
                moveDir.dz += nz * into;
              }
            }

            entityPos.x += nx * pen * entityShare;
            entityPos.z += nz * pen * entityShare;
            c.state.position.x -= nx * pen * dinoShare;
            c.state.position.z -= nz * pen * dinoShare;
            collided = true;
          }
        }
      }
    }
    return collided;
  }

  /**
   * AI Obstacle Avoidance Steering (CreatureAI.ts):
   * Senses nearby dinosaurs, player, vehicles, hoodoos, boulders & trees 4m–6.5m ahead
   * and outputs a smooth lateral steering bias + speed factor so herds space out and flow
   * organically around obstacles before touching!
   */
  public computeAvoidanceSteering(
    state: CreatureState,
    desiredHeading: number,
    otherCreatures: { state: CreatureState }[],
    playerPos: THREE.Vector3,
    ignorePlayer = false
  ): { steerOffset: number; speedScale: number } {
    if (!this.avoidSelfScratch) this.avoidSelfScratch = this.createEmptyBodyScratch();
    if (!this.avoidOtherScratch) this.avoidOtherScratch = this.createEmptyBodyScratch();
    const selfBody = this.fillCreatureDualCircles(state, this.avoidSelfScratch);
    const selfRadius = Math.max(selfBody.frontR, selfBody.rearR);
    const lookAhead = THREE.MathUtils.clamp(4.4 + selfRadius * 1.45, 4.5, 6.8);

    const fwdX = Math.sin(desiredHeading);
    const fwdZ = Math.cos(desiredHeading);
    // Left vector in Three.js (+yaw rotates +Z toward +X)
    const leftX = Math.cos(desiredHeading);
    const leftZ = -Math.sin(desiredHeading);

    let lateralForce = 0;
    let maxUrgency = 0;

    const considerObstacle = (ox: number, oz: number, orad: number, weight: number) => {
      const dx = ox - state.position.x;
      const dz = oz - state.position.z;
      const forwardDist = dx * fwdX + dz * fwdZ;
      const clearance = selfRadius + orad + 0.85;

      if (forwardDist < -selfRadius * 0.4 || forwardDist > lookAhead + orad) return;
      const lateralDist = dx * leftX + dz * leftZ;
      if (Math.abs(lateralDist) > clearance) return;

      const urgency = THREE.MathUtils.clamp(
        1.0 - Math.max(0, forwardDist - selfRadius * 0.5) / Math.max(1.5, lookAhead),
        0.0,
        1.0
      );
      const latFactor = THREE.MathUtils.clamp(1.0 - Math.abs(lateralDist) / clearance, 0.15, 1.0);
      // Obstacle on our left (+lateralDist) -> steer right (-); obstacle on our right (-lateralDist) -> steer left (+)
      const dir = lateralDist >= 0 ? -1 : 1;
      lateralForce += dir * urgency * latFactor * weight;
      if (urgency > maxUrgency) maxUrgency = urgency;
    };

    // 1. Nearby static world props, Fort walls & parked vehicles (ignoring small ferns/sticks/loose rocks)
    const statics = this.queryNearbyStatic(
      state.position.x + fwdX * (lookAhead * 0.5),
      state.position.z + fwdZ * (lookAhead * 0.5),
      lookAhead + selfRadius + 1.5,
      undefined,
      { ignoreSmallFoliage: true, includeFoundations: true }
    );
    for (let i = 0; i < statics.length; i++) {
      const s = statics[i];
      considerObstacle(s.x, s.z, s.radius, s.kind === 'hoodoo' ? 1.55 : 1.3);
    }

    // 2. Nearby dinosaurs (dual-circle bodies so herds naturally space out)
    const ob = this.avoidOtherScratch;
    for (let i = 0; i < otherCreatures.length; i++) {
      const other = otherCreatures[i].state;
      if (other.id === state.id || other.species.habitat !== 'terrestrial' || other.isDead) continue;
      // Fast scalar broadphase reject before computing dual-circle body
      const bdx = other.position.x - state.position.x;
      const bdz = other.position.z - state.position.z;
      const maxCheck = lookAhead + selfRadius + 6.5;
      if (bdx * bdx + bdz * bdz > maxCheck * maxCheck) continue;
      this.fillCreatureDualCircles(other, ob);
      considerObstacle(ob.frontX, ob.frontZ, ob.frontR, 1.35);
      considerObstacle(ob.rearX, ob.rearZ, ob.rearR, 1.25);
    }

    // 3. Explorer (avoid walking over the player unless actively stalking)
    if (!ignorePlayer) {
      considerObstacle(playerPos.x, playerPos.z, 0.85, 1.25);
    }

    this.avoidResultScratch.steerOffset = THREE.MathUtils.clamp(lateralForce * 0.82, -1.15, 1.15);
    this.avoidResultScratch.speedScale = THREE.MathUtils.clamp(1.0 - maxUrgency * 0.35, 0.55, 1.0);
    return this.avoidResultScratch;
  }

  /**
   * Validates that a waypoint and the full wide-body corridor from (startX, startZ) to (targetX, targetZ)
   * is safe for giant sauropods: rejects steep cliffs (slope > 0.28), deep water (waterDepth > 2.0m),
   * solid obstacles, and narrow gaps (< 6m clear width).
   */
  public validateSauropodPath(
    startX: number,
    startZ: number,
    targetX: number,
    targetZ: number,
    options?: {
      maxSlope?: number;
      maxWaterDepth?: number;
      minCorridorWidth?: number;
      stopShortDist?: number;
    }
  ): boolean {
    const maxSlope = options?.maxSlope ?? 0.28;
    const maxWaterDepth = options?.maxWaterDepth ?? 2.0;
    const halfWidth = (options?.minCorridorWidth ?? 6.0) * 0.5; // 3.0m each side = 6.0m corridor
    const stopShortDist = options?.stopShortDist ?? 0;

    const dx = targetX - startX;
    const dz = targetZ - startZ;
    const totalDist = Math.hypot(dx, dz);
    if (totalDist < 1.0) return true;

    const checkDist = Math.max(0, totalDist - stopShortDist);
    if (checkDist < 0.5) return true;

    const dirX = dx / totalDist;
    const dirZ = dz / totalDist;
    // Perpendicular unit vector
    const perpX = -dirZ;
    const perpZ = dirX;

    const stepSize = 5.0;
    const steps = Math.max(2, Math.ceil(checkDist / stepSize));
    let prevY = RealTerrainDEM.sampleTerrain(startX, startZ).y;

    for (let s = 1; s <= steps; s++) {
      const d = (s / steps) * checkDist;
      const sx = startX + dirX * d;
      const sz = startZ + dirZ * d;

      const centerSample = RealTerrainDEM.sampleTerrain(sx, sz);
      const centerWaterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(sx, sz);
      const centerWaterDepth = centerWaterY - centerSample.y;
      const stepDist = checkDist / steps;
      const stepSlope = Math.abs(centerSample.y - prevY) / Math.max(1.0, stepDist);
      prevY = centerSample.y;

      if (centerSample.slope > maxSlope || stepSlope > 0.48 || centerWaterDepth > maxWaterDepth) {
        return false;
      }

      // Check left & right 3.0m corridor wings against cliffs / deep water (narrow < 6m gap guard)
      const lx = sx + perpX * halfWidth;
      const lz = sz + perpZ * halfWidth;
      const rx = sx - perpX * halfWidth;
      const rz = sz - perpZ * halfWidth;

      const lSample = RealTerrainDEM.sampleTerrain(lx, lz);
      const rSample = RealTerrainDEM.sampleTerrain(rx, rz);
      const lDepth = AquaticBoundaryAI.getEffectiveWaterLevelAt(lx, lz) - lSample.y;
      const rDepth = AquaticBoundaryAI.getEffectiveWaterLevelAt(rx, rz) - rSample.y;
      const leftBlocked = lSample.slope > maxSlope || lDepth > maxWaterDepth;
      const rightBlocked = rSample.slope > maxSlope || rDepth > maxWaterDepth;
      if (leftBlocked && rightBlocked) {
        return false;
      }

      // Check large boulders, hoodoos, large tree trunks, camp props/walls & player foundations
      const nearby = this.queryNearbyStatic(sx, sz, halfWidth + 4.0, undefined, {
        ignoreSmallFoliage: true,
        includeFoundations: true,
      });
      let minLeftBound = halfWidth + 3.0;
      let minRightBound = halfWidth + 3.0;
      if (leftBlocked) minLeftBound = halfWidth * 0.85;
      if (rightBlocked) minRightBound = halfWidth * 0.85;

      for (let i = 0; i < nearby.length; i++) {
        const obs = nearby[i];
        const odx = obs.x - sx;
        const odz = obs.z - sz;
        const along = odx * dirX + odz * dirZ;
        if (Math.abs(along) > obs.radius + 2.6) continue;
        const lat = odx * perpX + odz * perpZ;
        const clearance = Math.abs(lat) - obs.radius;
        // Direct body hit inside 2.5m half-width
        if (clearance < 2.2) return false;
        if (lat >= 0) {
          minLeftBound = Math.min(minLeftBound, clearance);
        } else {
          minRightBound = Math.min(minRightBound, clearance);
        }
      }

      // Reject narrow pinch gaps < 6.0m wide between obstacles or cliff+obstacle
      if (minLeftBound + minRightBound < halfWidth * 2.0) {
        return false;
      }
    }

    return true;
  }

  /**
   * Samples 40m–100m candidate waypoints and picks the flattest, unobstructed wide-corridor destination.
   */
  public findValidatedSauropodWaypoint(
    startX: number,
    startZ: number,
    minDist = 40,
    maxDist = 100,
    options?: {
      preferHeading?: number;
      avoidDirs?: { heading: number; expiresAt: number }[];
      nowSec?: number;
      preferDryLand?: boolean;
    }
  ): { x: number; z: number } | null {
    const preferDry = options?.preferDryLand ?? true;
    const nowSec = options?.nowSec ?? 0;
    const avoidDirs = options?.avoidDirs;
    const bestHolder: { val: { x: number; z: number; score: number } | null } = { val: null };

    const evaluateBatch = (dMin: number, dMax: number, count: number) => {
      for (let i = 0; i < count; i++) {
        const baseAng =
          options?.preferHeading !== undefined && i < count * 0.5
            ? options.preferHeading + ((i / (count * 0.5)) - 0.5) * Math.PI * 1.1
            : (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.24;

        if (avoidDirs && avoidDirs.length > 0) {
          let blockedDir = false;
          for (let a = 0; a < avoidDirs.length; a++) {
            if (avoidDirs[a].expiresAt > nowSec && Math.abs(shortestAngle(baseAng, avoidDirs[a].heading)) < 0.62) {
              blockedDir = true;
              break;
            }
          }
          if (blockedDir) continue;
        }

        const dist = dMin + Math.random() * (dMax - dMin);
        const cx = startX + Math.sin(baseAng) * dist;
        const cz = startZ + Math.cos(baseAng) * dist;

        const targetS = RealTerrainDEM.sampleTerrain(cx, cz);
        const targetWaterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(cx, cz);
        const targetDepth = targetWaterY - targetS.y;
        if (targetS.slope > 0.25) continue;
        if (preferDry ? targetDepth > 0.15 : targetDepth > 2.0) continue;

        if (
          !this.validateSauropodPath(startX, startZ, cx, cz, {
            maxSlope: 0.28,
            maxWaterDepth: 2.0,
            minCorridorWidth: 6.0,
          })
        ) {
          continue;
        }

        // Prefer flatter terrain, dry floodplains, and alignment with preferHeading
        let score = 100.0 - targetS.slope * 220.0 - Math.max(0, targetDepth) * 40.0;
        if (options?.preferHeading !== undefined) {
          score -= Math.abs(shortestAngle(baseAng, options.preferHeading)) * 12.0;
        }
        if (!bestHolder.val || score > bestHolder.val.score) {
          bestHolder.val = { x: cx, z: cz, score };
        }
      }
    };

    evaluateBatch(minDist, maxDist, 22);
    if (!bestHolder.val && minDist > 26) {
      evaluateBatch(24, minDist, 14);
    }
    return bestHolder.val ? { x: bestHolder.val.x, z: bestHolder.val.z } : null;
  }

  /**
   * General Clade-Scaled Long-Range Waypoint Picker for Terrestrial Dinosaurs, Packs & Herds:
   * Samples long scenic waypoints (e.g. 35m–90m legs within 55m–160m patrol bounds) along valid terrain,
   * rejecting steep cliffs, deep ocean, Fort walls/foundations, and Sonic Repellent beacons.
   */
  public findValidatedTerrestrialWaypoint(
    startX: number,
    startZ: number,
    minDist: number,
    maxDist: number,
    options?: {
      preferHeading?: number;
      maxSlope?: number;
      maxWaterDepth?: number;
      minCorridorWidth?: number;
      homeX?: number;
      homeZ?: number;
      maxHomeRadius?: number;
      repellentBeacons?: { x: number; z: number; radius: number }[];
      avoidDirs?: { heading: number; expiresAt: number }[];
      nowSec?: number;
    }
  ): { x: number; z: number } | null {
    const maxSlope = options?.maxSlope ?? 0.28;
    const maxWaterDepth = options?.maxWaterDepth ?? 0.35;
    const minCorridorWidth = options?.minCorridorWidth ?? 2.6;
    const nowSec = options?.nowSec ?? 0;
    const avoidDirs = options?.avoidDirs;
    const beacons = options?.repellentBeacons;
    const hasHome = options?.homeX !== undefined && options?.homeZ !== undefined && (options?.maxHomeRadius ?? 0) > 0;

    let bestX = 0;
    let bestZ = 0;
    let bestScore = -Infinity;
    let found = false;

    const evaluate = (dMin: number, dMax: number, count: number) => {
      for (let i = 0; i < count; i++) {
        const baseAng =
          options?.preferHeading !== undefined && i < count * 0.58
            ? options.preferHeading + ((i / Math.max(1, count * 0.58)) - 0.5) * Math.PI * 1.15
            : (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.28;

        if (avoidDirs && avoidDirs.length > 0) {
          let blockedDir = false;
          for (let a = 0; a < avoidDirs.length; a++) {
            if (avoidDirs[a].expiresAt > nowSec && Math.abs(shortestAngle(baseAng, avoidDirs[a].heading)) < 0.6) {
              blockedDir = true;
              break;
            }
          }
          if (blockedDir) continue;
        }

        const dist = dMin + Math.random() * Math.max(2.0, dMax - dMin);
        const cx = startX + Math.sin(baseAng) * dist;
        const cz = startZ + Math.cos(baseAng) * dist;

        // Keep terrestrial wildlife out of the Crash Plane 22m safe ring
        if (cx * cx + cz * cz < 24.0 * 24.0) continue;

        if (hasHome) {
          const dh = Math.hypot(cx - options!.homeX!, cz - options!.homeZ!);
          if (dh > options!.maxHomeRadius!) continue;
        }

        if (beacons && beacons.length > 0) {
          let nearBeacon = false;
          for (let b = 0; b < beacons.length; b++) {
            if (Math.hypot(cx - beacons[b].x, cz - beacons[b].z) < beacons[b].radius + 8.0) {
              nearBeacon = true;
              break;
            }
          }
          if (nearBeacon) continue;
        }

        const targetS = RealTerrainDEM.sampleTerrain(cx, cz);
        const targetWaterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(cx, cz);
        const targetDepth = targetWaterY - targetS.y;
        if (targetS.slope > maxSlope || targetDepth > maxWaterDepth) continue;

        // Lightweight midpoint & 3-step corridor check (ignores small foliage, honors Fort walls/foundations!)
        let corridorClear = true;
        for (const frac of [0.33, 0.66]) {
          const mx = startX + (cx - startX) * frac;
          const mz = startZ + (cz - startZ) * frac;
          const ms = RealTerrainDEM.sampleTerrain(mx, mz);
          const mDepth = AquaticBoundaryAI.getEffectiveWaterLevelAt(mx, mz) - ms.y;
          if (ms.slope > maxSlope + 0.05 || mDepth > Math.max(0.8, maxWaterDepth + 0.35)) {
            corridorClear = false;
            break;
          }
          const nearWalls = this.queryNearbyStatic(mx, mz, minCorridorWidth + 1.5, undefined, {
            ignoreSmallFoliage: true,
            includeFoundations: true,
          });
          for (let w = 0; w < nearWalls.length; w++) {
            const obs = nearWalls[w];
            if (
              obs.kind === 'foundation' ||
              obs.kind === 'hoodoo' ||
              obs.kind === 'wreckage' ||
              (obs.kind === 'camp_prop' && obs.radius >= 0.4)
            ) {
              if (Math.hypot(obs.x - mx, obs.z - mz) < obs.radius + minCorridorWidth * 0.6) {
                corridorClear = false;
                break;
              }
            }
          }
          if (!corridorClear) break;
        }
        if (!corridorClear) continue;

        let score = 100.0 - targetS.slope * 180.0 - Math.max(0, targetDepth) * 45.0;
        if (options?.preferHeading !== undefined) {
          score -= Math.abs(shortestAngle(baseAng, options.preferHeading)) * 18.0;
        }
        if (score > bestScore) {
          bestScore = score;
          bestX = cx;
          bestZ = cz;
          found = true;
        }
      }
    };

    evaluate(minDist, maxDist, 18);
    if (!found && minDist > 16) {
      evaluate(Math.max(12, minDist * 0.45), minDist, 12);
    }
    return found ? { x: bestX, z: bestZ } : null;
  }

  /**
   * Long-Range Deep-Water Waypoint Picker (40m–85m legs inside 70m–150m basin patrol):
   * Verifies target & midpoint waterDepth >= minDepth so marine reptiles & fish patrol smoothly
   * across deep basins and coastlines without stranding.
   */
  public findValidatedAquaticWaypoint(
    startX: number,
    startZ: number,
    minDist = 40,
    maxDist = 85,
    preferHeading?: number,
    minDepth = 1.6,
    homeX?: number,
    homeZ?: number,
    maxHomeRadius?: number
  ): { x: number; z: number } | null {
    let bestX = 0;
    let bestZ = 0;
    let bestScore = -Infinity;
    let found = false;

    const hasHome = homeX !== undefined && homeZ !== undefined && (maxHomeRadius ?? 0) > 0;
    for (let i = 0; i < 16; i++) {
      const ang =
        preferHeading !== undefined && i < 10
          ? preferHeading + ((i / 10) - 0.5) * Math.PI * 1.15
          : (i / 16) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
      const dist = minDist + Math.random() * Math.max(4, maxDist - minDist);
      const cx = startX + Math.sin(ang) * dist;
      const cz = startZ + Math.cos(ang) * dist;

      if (hasHome && Math.hypot(cx - homeX!, cz - homeZ!) > maxHomeRadius!) continue;
      const endDepth = AquaticBoundaryAI.getWaterDepth(cx, cz);
      if (endDepth < minDepth) continue;
      const midDepth = AquaticBoundaryAI.getWaterDepth((startX + cx) * 0.5, (startZ + cz) * 0.5);
      if (midDepth < minDepth * 0.85) continue;

      let score = Math.min(endDepth, 14.0) * 6.0;
      if (preferHeading !== undefined) {
        score -= Math.abs(shortestAngle(ang, preferHeading)) * 14.0;
      }
      if (score > bestScore) {
        bestScore = score;
        bestX = cx;
        bestZ = cz;
        found = true;
      }
    }
    return found ? { x: bestX, z: bestZ } : null;
  }

  /**
   * 8-direction open-space scan (15m radius) used by active anti-stuck watchdog recovery.
   */
  public findBestOpenSauropodDirection(
    x: number,
    z: number,
    currentHeading: number,
    avoidDirs?: { heading: number; expiresAt: number }[],
    nowSec = 0,
    scanRadius = 15.0
  ): { heading: number; noseBlocked: boolean; clearDistance: number } {
    const startY = RealTerrainDEM.sampleTerrain(x, z).y;

    const probeRayClearance = (heading: number, maxRange: number): { clearDist: number; avgSlope: number } => {
      const dirX = Math.sin(heading);
      const dirZ = Math.cos(heading);
      const perpX = -dirZ;
      const perpZ = dirX;
      const probes = [3.5, 6.5, 10.0, maxRange];
      let clearDist = 0;
      let slopeSum = 0;
      let slopeCount = 0;
      let prevY = startY;

      for (let p = 0; p < probes.length; p++) {
        const d = probes[p];
        if (d > maxRange + 0.1) break;
        const sx = x + dirX * d;
        const sz = z + dirZ * d;
        const s = RealTerrainDEM.sampleTerrain(sx, sz);
        const depth = AquaticBoundaryAI.getEffectiveWaterLevelAt(sx, sz) - s.y;
        const stepD = p === 0 ? d : d - probes[p - 1];
        const stepSlope = Math.abs(s.y - prevY) / Math.max(1.0, stepD);
        prevY = s.y;

        if (s.slope > 0.28 || stepSlope > 0.45 || depth > 2.0) {
          return { clearDist, avgSlope: slopeCount > 0 ? slopeSum / slopeCount : 0.4 };
        }

        // Check +/- 2.6m width against cliffs/deep water/obstacles
        const lS = RealTerrainDEM.sampleTerrain(sx + perpX * 2.6, sz + perpZ * 2.6);
        const rS = RealTerrainDEM.sampleTerrain(sx - perpX * 2.6, sz - perpZ * 2.6);
        const lD = AquaticBoundaryAI.getEffectiveWaterLevelAt(sx + perpX * 2.6, sz + perpZ * 2.6) - lS.y;
        const rD = AquaticBoundaryAI.getEffectiveWaterLevelAt(sx - perpX * 2.6, sz - perpZ * 2.6) - rS.y;
        if ((lS.slope > 0.28 || lD > 2.0) && (rS.slope > 0.28 || rD > 2.0)) {
          return { clearDist, avgSlope: slopeCount > 0 ? slopeSum / slopeCount : 0.4 };
        }

        const obs = this.queryNearbyStatic(sx, sz, 5.5, undefined, {
          ignoreSmallFoliage: true,
          includeFoundations: true,
        });
        let hitObs = false;
        for (let i = 0; i < obs.length; i++) {
          const c = obs[i];
          const od = Math.hypot(c.x - sx, c.z - sz);
          if (od < c.radius + 2.35) {
            hitObs = true;
            break;
          }
        }
        if (hitObs) {
          return { clearDist, avgSlope: slopeCount > 0 ? slopeSum / slopeCount : 0.3 };
        }

        clearDist = d;
        slopeSum += s.slope;
        slopeCount++;
      }

      return { clearDist, avgSlope: slopeCount > 0 ? slopeSum / slopeCount : 0.1 };
    };

    const aheadProbe = probeRayClearance(currentHeading, 7.0);
    const noseBlocked = aheadProbe.clearDist < 6.4;

    let bestHeading = currentHeading + Math.PI * 0.5;
    let bestClear = 0;
    let bestScore = -Infinity;

    for (let i = 0; i < 8; i++) {
      const ang = currentHeading + (i / 8) * Math.PI * 2;
      const res = probeRayClearance(ang, scanRadius);
      let score = res.clearDist * 4.0 - res.avgSlope * 45.0;

      // Penalize directions marked on recent 10s avoidance cooldown
      if (avoidDirs && avoidDirs.length > 0) {
        for (let a = 0; a < avoidDirs.length; a++) {
          if (avoidDirs[a].expiresAt > nowSec) {
            const diff = Math.abs(shortestAngle(ang, avoidDirs[a].heading));
            if (diff < 0.72) score -= 50.0 * (1.0 - diff / 0.72);
          }
        }
      }

      // Slightly prefer turning sideways/open rather than staying on exact blocked nose heading
      if (i === 0 && noseBlocked) score -= 24.0;

      if (score > bestScore) {
        bestScore = score;
        bestHeading = ang;
        bestClear = res.clearDist;
      }
    }

    return { heading: bestHeading, noseBlocked, clearDistance: bestClear };
  }

  /**
   * 5-Ray Forward Whisker Avoidance (-60°, -30°, 0°, +30°, +60° out to 12m–18m)
   * with committed turn momentum, hysteresis (zero ping-pong jitter), and soft herd separation.
   */
  public computeSauropodWhiskerSteering(
    state: CreatureState,
    desiredHeading: number,
    turnBias: number,
    turnCommitTimer: number,
    avoidDirs: { heading: number; expiresAt: number }[],
    nowSec: number,
    otherCreatures: { state: CreatureState }[],
    playerPos: THREE.Vector3,
    allowShallowWater: boolean,
    ignorePlayer = false
  ): {
    steerHeading: number;
    speedScale: number;
    nextTurnBias: number;
    nextTurnCommitTimer: number;
    centerBlocked: boolean;
    allBlocked: boolean;
  } {
    const effLen = Math.max(4.0, state.species.lengthMeters * (state.isJuvenile ? 0.48 : 1.0));
    const whiskerDist = THREE.MathUtils.clamp(effLen * 0.56, 12.0, 18.0);
    const selfBody = this.computeCreatureDualCircles(state);
    const selfR = Math.max(selfBody.frontR, selfBody.rearR);
    const baseHeading = state.rotationY;
    const startY = RealTerrainDEM.sampleTerrain(state.position.x, state.position.z).y;

    // Gentle soft herd separation vector from nearby sauropods (8.5m–14.5m spacing so herds walk abreast)
    let sepX = 0;
    let sepZ = 0;
    let aheadDinoSpeedScale = 1.0;
    const fwdBodyX = Math.sin(baseHeading);
    const fwdBodyZ = Math.cos(baseHeading);

    for (let i = 0; i < otherCreatures.length; i++) {
      const other = otherCreatures[i].state;
      if (other.id === state.id || other.isDead || other.species.habitat !== 'terrestrial') continue;
      if (!isSauropodSpecies(other.species)) continue;

      const dx = state.position.x - other.position.x;
      const dz = state.position.z - other.position.z;
      const dist = Math.hypot(dx, dz);
      const desiredSep = THREE.MathUtils.clamp((effLen + other.species.lengthMeters) * 0.24, 9.0, 14.5);
      if (dist > 0.1 && dist < desiredSep) {
        const push = (1.0 - dist / desiredSep);
        sepX += (dx / dist) * push * 1.45;
        sepZ += (dz / dist) * push * 1.45;

        // Check if peer is directly ahead of us
        const toPeerFwd = (-dx * fwdBodyX + -dz * fwdBodyZ) / dist;
        if (toPeerFwd > 0.65 && dist < desiredSep * 0.78) {
          aheadDinoSpeedScale = Math.min(aheadDinoSpeedScale, 0.52);
        }
      }
    }

    const sepMag = Math.hypot(sepX, sepZ);
    const blendedDesiredHeading =
      sepMag > 0.08
        ? Math.atan2(Math.sin(desiredHeading) + sepX * 0.65, Math.cos(desiredHeading) + sepZ * 0.65)
        : desiredHeading;

    // 5 Whiskers: -60°, -30°, 0°, +30°, +60°
    const whiskerAngles = [-1.0472, -0.5236, 0, 0.5236, 1.0472];
    const probeSteps = [4.0, 8.0, 12.0, whiskerDist];

    // Snapshot nearby static & large dynamic obstacles once around the forward fan
    const midFanX = state.position.x + fwdBodyX * (whiskerDist * 0.5);
    const midFanZ = state.position.z + fwdBodyZ * (whiskerDist * 0.5);
    const staticObs = this.queryNearbyStatic(midFanX, midFanZ, whiskerDist * 0.75 + 6.0, undefined, {
      ignoreSmallFoliage: true,
      includeFoundations: true,
    });
    const fanStatics: CircleCollider[] = [];
    for (let i = 0; i < staticObs.length; i++) {
      fanStatics.push(staticObs[i]);
    }
    if (!ignorePlayer) {
      fanStatics.push({ x: playerPos.x, z: playerPos.z, radius: 0.9, kind: 'camp_prop' });
    }
    for (let i = 0; i < otherCreatures.length; i++) {
      const other = otherCreatures[i].state;
      if (other.id === state.id || other.isDead || other.species.habitat !== 'terrestrial') continue;
      if (Math.hypot(other.position.x - state.position.x, other.position.z - state.position.z) > whiskerDist + 6.0) continue;
      const ob = this.computeCreatureDualCircles(other);
      fanStatics.push({ x: ob.frontX, z: ob.frontZ, radius: ob.frontR, kind: 'camp_prop' });
      fanStatics.push({ x: ob.rearX, z: ob.rearZ, radius: ob.rearR, kind: 'camp_prop' });
    }

    interface RayEval {
      offset: number;
      worldHeading: number;
      blocked: boolean;
      clearDist: number;
      score: number;
    }
    const evals: RayEval[] = [];

    for (let w = 0; w < whiskerAngles.length; w++) {
      const offset = whiskerAngles[w];
      const worldHeading = baseHeading + offset;
      const dirX = Math.sin(worldHeading);
      const dirZ = Math.cos(worldHeading);
      const perpX = -dirZ;
      const perpZ = dirX;

      let blocked = false;
      let clearDist = 0;
      let slopePenalty = 0;
      let waterPenalty = 0;
      let obsPenalty = 0;
      let prevY = startY;

      for (let p = 0; p < probeSteps.length; p++) {
        const d = probeSteps[p];
        if (d > whiskerDist + 0.1) break;
        const sx = state.position.x + dirX * d;
        const sz = state.position.z + dirZ * d;
        const s = RealTerrainDEM.sampleTerrain(sx, sz);
        const depth = AquaticBoundaryAI.getEffectiveWaterLevelAt(sx, sz) - s.y;
        const stepD = p === 0 ? d : d - probeSteps[p - 1];
        const stepSlope = Math.abs(s.y - prevY) / Math.max(1.0, stepD);
        prevY = s.y;

        if (s.slope > 0.28 || stepSlope > 0.45 || depth > 2.0) {
          blocked = true;
          break;
        }

        // Wing check (wide-body 6m gap clearance on center & side rays)
        const wingOffset = offset === 0 ? 2.8 : 2.1;
        const lS = RealTerrainDEM.sampleTerrain(sx + perpX * wingOffset, sz + perpZ * wingOffset);
        const rS = RealTerrainDEM.sampleTerrain(sx - perpX * wingOffset, sz - perpZ * wingOffset);
        const lD = AquaticBoundaryAI.getEffectiveWaterLevelAt(sx + perpX * wingOffset, sz + perpZ * wingOffset) - lS.y;
        const rD = AquaticBoundaryAI.getEffectiveWaterLevelAt(sx - perpX * wingOffset, sz - perpZ * wingOffset) - rS.y;
        if ((lS.slope > 0.28 || lD > 2.0) && (rS.slope > 0.28 || rD > 2.0)) {
          blocked = true;
          break;
        }

        // Check static obstacles & nearby sauropods along ray segment
        let minLeftGap = 6.0;
        let minRightGap = 6.0;
        let hitObs = false;
        for (let k = 0; k < fanStatics.length; k++) {
          const c = fanStatics[k];
          const odx = c.x - state.position.x;
          const odz = c.z - state.position.z;
          const along = odx * dirX + odz * dirZ;
          if (along < -selfR * 0.3 || along > d + c.radius + 1.2) continue;
          const lat = odx * perpX + odz * perpZ;
          const reqClear = Math.min(2.6, selfR + 0.5) + c.radius;
          if (Math.abs(lat) < reqClear) {
            hitObs = true;
            break;
          }
          const edgeGap = Math.abs(lat) - c.radius;
          if (lat >= 0) minLeftGap = Math.min(minLeftGap, edgeGap);
          else minRightGap = Math.min(minRightGap, edgeGap);

          // Soft proximity penalty for near-miss objects
          if (edgeGap < 4.5) {
            obsPenalty += (4.5 - edgeGap) * 0.22;
          }
        }
        if (hitObs || minLeftGap + minRightGap < 6.0) {
          blocked = true;
          break;
        }

        clearDist = d;
        slopePenalty += Math.max(0, s.slope - 0.10) * 3.2;
        if (depth > 0.45 && !allowShallowWater) {
          waterPenalty += depth * 1.4;
        }
      }

      const alignErr = Math.abs(shortestAngle(worldHeading, blendedDesiredHeading));
      let score = (clearDist / whiskerDist) * 10.0 - alignErr * 2.4 - slopePenalty - waterPenalty - obsPenalty;
      if (blocked) score -= 12.0;

      // Apply hysteresis bonus to committed turn side so sauropod NEVER ping-pongs left-right!
      if (turnCommitTimer > 0 && turnBias !== 0 && offset !== 0) {
        if (Math.sign(offset) === Math.sign(turnBias)) {
          score += 2.6;
        } else {
          score -= 1.8;
        }
      }

      // Avoid directions marked on 10s stuck cooldown
      for (let a = 0; a < avoidDirs.length; a++) {
        if (avoidDirs[a].expiresAt > nowSec) {
          const diff = Math.abs(shortestAngle(worldHeading, avoidDirs[a].heading));
          if (diff < 0.62) {
            score -= 8.0 * (1.0 - diff / 0.62);
          }
        }
      }

      evals.push({ offset, worldHeading, blocked, clearDist, score });
    }

    const centerEval = evals[2];
    const centerBlocked = centerEval.blocked;
    const allBlocked = evals.every((e) => e.blocked);

    // Pick best whisker; if center is clean and aligned well with desiredHeading, steer directly smoothly
    let best = evals[0];
    for (let i = 1; i < evals.length; i++) {
      if (evals[i].score > best.score) best = evals[i];
    }

    let steerHeading = best.worldHeading;
    if (!centerBlocked && best.offset === 0 && Math.abs(shortestAngle(baseHeading, blendedDesiredHeading)) < 0.48) {
      steerHeading = blendedDesiredHeading;
    }

    let nextTurnBias = turnBias;
    let nextTurnCommitTimer = turnCommitTimer;

    if (centerBlocked || best.offset !== 0) {
      const chosenSign = best.offset !== 0 ? Math.sign(best.offset) : Math.sign(shortestAngle(baseHeading, steerHeading)) || 1;
      if (nextTurnCommitTimer <= 0 || nextTurnBias === 0) {
        nextTurnBias = chosenSign;
        nextTurnCommitTimer = 1.9;
      } else if (chosenSign !== nextTurnBias) {
        // Only flip committed turn side if ALL rays on the committed side are blocked!
        const committedOpen = evals.some(
          (e) => e.offset !== 0 && Math.sign(e.offset) === Math.sign(nextTurnBias) && !e.blocked
        );
        if (!committedOpen) {
          nextTurnBias = chosenSign;
          nextTurnCommitTimer = 1.9;
        }
      } else {
        nextTurnCommitTimer = Math.max(nextTurnCommitTimer, 1.2);
      }
    } else if (nextTurnCommitTimer <= 0) {
      nextTurnBias = 0;
    }

    const turnMag = Math.abs(shortestAngle(baseHeading, steerHeading));
    const speedScale = THREE.MathUtils.clamp(
      (1.0 - turnMag * 0.42) * aheadDinoSpeedScale * (centerBlocked ? 0.68 : 1.0),
      0.32,
      1.0
    );

    return {
      steerHeading,
      speedScale,
      nextTurnBias,
      nextTurnCommitTimer,
      centerBlocked,
      allBlocked,
    };
  }

  /**
   * Solid Line-of-Sight check (hiding behind Hoodoos, Boulders, Trees, Wreckage, or Terrain Ridges
   * genuinely breaks predator sightlines!).
   */
  public hasLineOfSight(
    ax: number,
    az: number,
    bx: number,
    bz: number,
    eyeHeightA = 1.9,
    eyeHeightB = 1.5
  ): boolean {
    const dx = bx - ax;
    const dz = bz - az;
    const dist = Math.hypot(dx, dz);
    if (dist < 2.2) return true;

    const midX = (ax + bx) * 0.5;
    const midZ = (az + bz) * 0.5;
    const segLenSq = dx * dx + dz * dz;

    // 1. Check solid static props (hoodoos, boulders, trees, wreckage, camp props) along segment AB
    const statics = this.queryNearbyStatic(midX, midZ, dist * 0.52 + 2.5);
    for (let i = 0; i < statics.length; i++) {
      const c = statics[i];
      if (c.kind === 'nest' || c.kind === 'fossil') continue;
      const occludeR = c.kind === 'hoodoo' ? c.radius * 0.92 : c.kind === 'tree' ? Math.max(0.55, c.radius * 1.1) : c.radius * 0.85;
      if (occludeR < 0.42) continue;

      const t = THREE.MathUtils.clamp(((c.x - ax) * dx + (c.z - az) * dz) / segLenSq, 0.08, 0.92);
      const px = ax + dx * t;
      const pz = az + dz * t;
      const perpSq = (c.x - px) * (c.x - px) + (c.z - pz) * (c.z - pz);
      if (perpSq < occludeR * occludeR) {
        return false;
      }
    }

    // 2. Check intervening canyon ridges / hill crests (4 fast terrain samples along the ray)
    const yA = RealTerrainDEM.sampleTerrain(ax, az).y + eyeHeightA;
    const yB = RealTerrainDEM.sampleTerrain(bx, bz).y + eyeHeightB;
    const samples = dist > 18 ? 4 : 2;
    for (let s = 1; s <= samples; s++) {
      const f = s / (samples + 1);
      const sx = ax + dx * f;
      const sz = az + dz * f;
      const rayY = yA + (yB - yA) * f;
      const groundY = RealTerrainDEM.sampleTerrain(sx, sz).y;
      if (groundY > rayY + 0.35) {
        return false;
      }
    }

    return true;
  }

  /**
   * Helper: Returns true if the world heading from (x, z) is pointing directly into a blocked cliff (> 0.65)
   */
  public isCliffAhead(x: number, z: number, heading: number, dist = 1.8): boolean {
    const s = RealTerrainDEM.sampleTerrain(x + Math.sin(heading) * dist, z + Math.cos(heading) * dist);
    return s.slope > 0.65;
  }

  /**
   * Helper to get heading shortest-angle cleanly for callers
   */
  public shortestAngle(from: number, to: number): number {
    return shortestAngle(from, to);
  }
}

export const CollisionSystem = new WorldCollisionManager();
