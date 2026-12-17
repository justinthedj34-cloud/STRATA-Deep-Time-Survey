import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RealTerrainDEM } from './RealTerrainDEM';
import { AssetCache } from './AssetCache';
import { AquaticBoundaryAI } from './AquaticBoundaryAI';
import { RealAudioEngine } from './RealAudioEngine';
import { ExpeditionRegionId } from '../types/paleo';

export type FallenBranchKind = 'conifer_branch' | 'forked_twig' | 'driftwood_limb';

export interface FallenBranchEntry {
  slotIndex: number;
  kind: FallenBranchKind;
  x: number;
  y: number;
  z: number;
  rotY: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  collected: boolean;
  collectedAtMs: number;
}

export interface FallenBranchPickupResult {
  kind: FallenBranchKind;
  sticks: number;
  amberResin: number;
  label: string;
  toast: string;
}

const MAX_BRANCHES = 150;
const SCATTER_INNER_R = 5.0;
const SCATTER_OUTER_R = 72.0;
const RESEED_STEP_M = 24.0;
const FAR_RESPAWN_DIST_M = 56.0;

const _dummy = new THREE.Object3D();
const _camPos = new THREE.Vector3();
const _camDir = new THREE.Vector3();
const _toBranch = new THREE.Vector3();
const _tintColor = new THREE.Color();

function createMergedBranchGeometry(): THREE.BufferGeometry {
  // Blockbench multi-cuboid weathered forked branch merged into 1 BufferGeometry (1 draw call for all 150 branches!)
  const parts: THREE.BufferGeometry[] = [];

  // Primary crooked branch shaft
  const main = new THREE.BoxGeometry(0.78, 0.08, 0.09);
  main.rotateY(0.12);
  main.rotateZ(0.03);
  main.translate(0, 0.045, 0);
  parts.push(main);

  // Forked secondary twig angling outward
  const fork = new THREE.BoxGeometry(0.42, 0.06, 0.065);
  fork.rotateY(0.68);
  fork.rotateZ(-0.08);
  fork.translate(0.16, 0.055, 0.14);
  parts.push(fork);

  // Opposite stubby shoot
  const stub = new THREE.BoxGeometry(0.28, 0.055, 0.055);
  stub.rotateY(-0.55);
  stub.rotateZ(0.06);
  stub.translate(-0.18, 0.048, -0.09);
  parts.push(stub);

  // Small knot / bark ridge for natural Blockbench silhouette
  const knot = new THREE.BoxGeometry(0.14, 0.095, 0.11);
  knot.rotateY(0.28);
  knot.translate(-0.05, 0.05, 0.01);
  parts.push(knot);

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) {
    const fallback = new THREE.BoxGeometry(0.72, 0.08, 0.08);
    fallback.translate(0, 0.04, 0);
    return fallback;
  }
  merged.computeBoundingSphere();
  return merged;
}

function hash2D(ix: number, iz: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

/**
 * FallenBranchScatter
 * Renders weathered fallen branches & forked twigs via ONE THREE.InstancedMesh
 * with castShadow = false (1 draw call total, zero per-frame allocations).
 * Strictly disabled in 555 Ma Ediacaran Nilpena (Precambrian had zero terrestrial plants).
 */
export class FallenBranchScatter {
  private scene: THREE.Scene;
  private mesh: THREE.InstancedMesh | null = null;
  private geometry: THREE.BufferGeometry | null = null;
  private material: THREE.MeshStandardMaterial | null = null;
  private entries: FallenBranchEntry[] = [];
  private lastSeedX = Number.NaN;
  private lastSeedZ = Number.NaN;
  private reseedActive = false;
  private reseedCursor = 0;
  private reseedAnchorX = 0;
  private reseedAnchorZ = 0;
  private reseedSalt = 7;
  private regionSeedOffset = 0;
  private disabled = false;

  constructor(scene: THREE.Scene, activeRegion: ExpeditionRegionId, centerX = 0, centerZ = 0) {
    this.scene = scene;
    this.regionSeedOffset = activeRegion.length * 53 + 29;

    // 555 Ma Ediacaran Nilpena predates land plants by >100 million years — strictly zero branches!
    if (activeRegion === 'ediacaran_nilpena') {
      this.disabled = true;
      return;
    }

    this.geometry = createMergedBranchGeometry();
    const baseMat = AssetCache.getPixelPaintMaterial('#78583c', 0.90, 0.04);
    this.material = baseMat.clone();
    this.material.color.set('#d8cbb8');

    this.mesh = new THREE.InstancedMesh(this.geometry, this.material, MAX_BRANCHES);
    this.mesh.name = 'FallenBranchesInstanced';
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;

    for (let i = 0; i < MAX_BRANCHES; i++) {
      this.entries.push({
        slotIndex: i,
        kind: 'forked_twig',
        x: 0,
        y: -999,
        z: 0,
        rotY: 0,
        scaleX: 1,
        scaleY: 1,
        scaleZ: 1,
        collected: true,
        collectedAtMs: 0,
      });
      _dummy.position.set(0, -999, 0);
      _dummy.scale.set(0, 0, 0);
      _dummy.updateMatrix();
      this.mesh.setMatrixAt(i, _dummy.matrix);
      _tintColor.set('#7a5b3e');
      this.mesh.setColorAt(i, _tintColor);
    }

    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.scene.add(this.mesh);

    this.reseedAround(centerX, centerZ, true);
  }

  private writeSlotMatrix(entry: FallenBranchEntry): void {
    if (!this.mesh) return;
    if (entry.collected) {
      _dummy.position.set(entry.x, entry.y - 2.0, entry.z);
      _dummy.rotation.set(0, entry.rotY, 0);
      _dummy.scale.set(0, 0, 0);
    } else {
      _dummy.position.set(entry.x, entry.y - 0.01, entry.z);
      _dummy.rotation.set(0, entry.rotY, 0);
      _dummy.scale.set(entry.scaleX, entry.scaleY, entry.scaleZ);
    }
    _dummy.updateMatrix();
    this.mesh.setMatrixAt(entry.slotIndex, _dummy.matrix);
  }

  private getTintForKind(kind: FallenBranchKind, jitter: number): THREE.Color {
    if (kind === 'driftwood_limb') {
      _tintColor.setHex(jitter > 0.5 ? 0x99866e : 0x85755f);
    } else if (kind === 'conifer_branch') {
      _tintColor.setHex(jitter > 0.5 ? 0x62442c : 0x553b26);
    } else {
      _tintColor.setHex(jitter > 0.5 ? 0x7e5d3f : 0x6e5136);
    }
    return _tintColor;
  }

  private tryPopulateSlot(slotIndex: number, cx: number, cz: number, attemptSalt: number): boolean {
    if (!this.mesh) return false;
    for (let tries = 0; tries < 6; tries++) {
      const h1 = hash2D(slotIndex + attemptSalt * 37 + tries * 19 + this.regionSeedOffset, Math.floor(cx * 0.25) + tries * 11);
      const h2 = hash2D(Math.floor(cz * 0.25) + tries * 23, slotIndex * 13 + attemptSalt * 29 + this.regionSeedOffset);
      const h3 = hash2D(slotIndex * 17 + tries, attemptSalt * 41 + this.regionSeedOffset);

      const angle = h1 * Math.PI * 2;
      const radius = SCATTER_INNER_R + Math.sqrt(h2) * (SCATTER_OUTER_R - SCATTER_INNER_R);
      const x = cx + Math.cos(angle) * radius;
      const z = cz + Math.sin(angle) * radius;

      const sample = RealTerrainDEM.sampleFivePointGround(x, z, 0.38);
      const waterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(x, z);
      if (sample.centerY < waterY + 0.06 || sample.maxSlope > 0.44) continue;

      const nearRiver = sample.centerY <= waterY + 1.95;
      let kind: FallenBranchKind = 'forked_twig';
      if (nearRiver && h3 > 0.35) {
        kind = 'driftwood_limb';
      } else if (h3 > 0.52) {
        kind = 'conifer_branch';
      }

      const baseScale = kind === 'driftwood_limb' ? 1.15 : kind === 'conifer_branch' ? 1.05 : 0.92;
      const entry = this.entries[slotIndex];
      entry.kind = kind;
      entry.x = x;
      entry.y = sample.minEdgeY;
      entry.z = z;
      entry.rotY = h3 * Math.PI * 2;
      entry.scaleX = baseScale * (0.85 + h1 * 0.42);
      entry.scaleY = baseScale * (0.88 + h2 * 0.26);
      entry.scaleZ = baseScale * (0.85 + h3 * 0.36);
      entry.collected = false;
      entry.collectedAtMs = 0;

      this.writeSlotMatrix(entry);
      this.mesh.setColorAt(slotIndex, this.getTintForKind(kind, h1));
      return true;
    }

    const entry = this.entries[slotIndex];
    entry.collected = true;
    this.writeSlotMatrix(entry);
    return false;
  }

  public reseedAround(cx: number, cz: number, forceAll = false): void {
    if (this.disabled || !this.mesh) return;
    this.lastSeedX = cx;
    this.lastSeedZ = cz;
    const salt = Math.floor(cx * 0.1) * 67 + Math.floor(cz * 0.1) * 23 + 7;
    if (!forceAll) {
      this.reseedActive = true;
      this.reseedCursor = 0;
      this.reseedAnchorX = cx;
      this.reseedAnchorZ = cz;
      this.reseedSalt = salt + 9;
      return;
    }

    const now = Date.now();
    let dirty = false;
    for (let i = 0; i < MAX_BRANCHES; i++) {
      const entry = this.entries[i];
      const dist = Math.hypot(entry.x - cx, entry.z - cz);
      const shouldReplaceFar = !entry.collected && dist > SCATTER_OUTER_R + 14.0;
      const shouldRespawnCollected =
        entry.collected &&
        (forceAll || dist > FAR_RESPAWN_DIST_M || (entry.collectedAtMs > 0 && now - entry.collectedAtMs > 150_000));

      if (forceAll || shouldReplaceFar || shouldRespawnCollected) {
        this.tryPopulateSlot(i, cx, cz, salt);
        dirty = true;
      }
    }

    if (dirty) {
      this.mesh.instanceMatrix.needsUpdate = true;
      if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    }
  }

  public resnapToTerrain(): void {
    if (this.disabled || !this.mesh) return;
    let dirty = false;
    for (let i = 0; i < MAX_BRANCHES; i++) {
      const entry = this.entries[i];
      if (entry.collected) continue;
      const sample = RealTerrainDEM.sampleFivePointGround(entry.x, entry.z, 0.38);
      const waterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(entry.x, entry.z);
      if (sample.centerY < waterY + 0.06 || sample.maxSlope > 0.48) {
        entry.collected = true;
      } else {
        entry.y = sample.minEdgeY;
      }
      this.writeSlotMatrix(entry);
      dirty = true;
    }
    if (dirty) {
      this.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  public update(playerPos: THREE.Vector3, playerSpeedMs = 0): void {
    if (this.disabled) return;
    if (Number.isNaN(this.lastSeedX)) {
      this.reseedAround(playerPos.x, playerPos.z, true);
      return;
    }

    if (Math.hypot(playerPos.x - this.lastSeedX, playerPos.z - this.lastSeedZ) >= RESEED_STEP_M) {
      this.reseedAround(playerPos.x, playerPos.z, false);
    }

    if (this.reseedActive && playerSpeedMs <= 14.0 && this.mesh) {
      const t0 = performance.now();
      const now = Date.now();
      const cx = this.reseedAnchorX;
      const cz = this.reseedAnchorZ;
      let dirty = false;
      let checked = 0;
      while (this.reseedCursor < MAX_BRANCHES && checked < 12) {
        const i = this.reseedCursor++;
        checked++;
        const entry = this.entries[i];
        const dist = Math.hypot(entry.x - cx, entry.z - cz);
        const shouldReplaceFar = !entry.collected && dist > SCATTER_OUTER_R + 14.0;
        const shouldRespawnCollected =
          entry.collected &&
          (dist > FAR_RESPAWN_DIST_M || (entry.collectedAtMs > 0 && now - entry.collectedAtMs > 150_000));
        if (shouldReplaceFar || shouldRespawnCollected) {
          this.tryPopulateSlot(i, cx, cz, this.reseedSalt);
          dirty = true;
          if (performance.now() - t0 >= 0.6) break;
        }
      }
      if (this.reseedCursor >= MAX_BRANCHES) {
        this.reseedActive = false;
      }
      if (dirty) {
        this.mesh.instanceMatrix.needsUpdate = true;
        if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
      }
    }
  }

  public getBranchLabel(kind: FallenBranchKind): string {
    if (kind === 'driftwood_limb') return 'River Driftwood Branch';
    if (kind === 'conifer_branch') return 'Fallen Conifer Branch';
    return 'Fallen Forked Twig';
  }

  public findAimedOrNearbyBranch(
    camera: THREE.Camera,
    playerPos: THREE.Vector3,
    maxRange = 4.2
  ): { entry: FallenBranchEntry; prompt: string } | null {
    if (this.disabled) return null;
    camera.getWorldPosition(_camPos);
    camera.getWorldDirection(_camDir);

    let bestEntry: FallenBranchEntry | null = null;
    let bestScore = Infinity;

    for (let i = 0; i < MAX_BRANCHES; i++) {
      const e = this.entries[i];
      if (e.collected) continue;
      const dx = e.x - playerPos.x;
      const dz = e.z - playerPos.z;
      const flatDist = Math.hypot(dx, dz);
      if (flatDist > maxRange) continue;
      if (Math.abs(e.y - playerPos.y) > 2.6) continue;

      _toBranch.set(e.x - _camPos.x, e.y + 0.08 - _camPos.y, e.z - _camPos.z);
      const camDist = _toBranch.length();
      if (camDist < 0.01) continue;
      const dot = _toBranch.dot(_camDir) / camDist;

      if (dot < 0.78 && flatDist > 2.15) continue;

      const anglePenalty = (1 - Math.max(0, dot)) * 5.2;
      const score = flatDist + anglePenalty;
      if (score < bestScore) {
        bestScore = score;
        bestEntry = e;
      }
    }

    if (!bestEntry) return null;
    return {
      entry: bestEntry,
      prompt: '[E] Pick Up Stick (+1–3 Stick)',
    };
  }

  public pickupBranch(slotIndex: number): FallenBranchPickupResult | null {
    if (this.disabled || !this.mesh) return null;
    const entry = this.entries[slotIndex];
    if (!entry || entry.collected) return null;

    entry.collected = true;
    entry.collectedAtMs = Date.now();
    this.writeSlotMatrix(entry);
    this.mesh.instanceMatrix.needsUpdate = true;

    const sticks =
      entry.kind === 'driftwood_limb'
        ? 2 + (Math.random() < 0.55 ? 1 : 0)
        : entry.kind === 'conifer_branch'
          ? 2 + (Math.random() < 0.35 ? 1 : 0)
          : 1 + (Math.random() < 0.65 ? 1 : 0);
    const amberResin = entry.kind === 'conifer_branch' && Math.random() < 0.28 ? 1 : 0;

    RealAudioEngine.playAction('door_toggle', 0);
    const label = this.getBranchLabel(entry.kind);
    const toast =
      amberResin > 0
        ? `Picked up ${label} (+${sticks} Stick · +1 Amber Resin!)`
        : `Picked up ${label} (+${sticks} Stick)`;

    return {
      kind: entry.kind,
      sticks,
      amberResin,
      label,
      toast,
    };
  }

  public dispose(): void {
    if (this.mesh) {
      this.scene.remove(this.mesh);
      this.mesh = null;
    }
    this.geometry?.dispose();
    this.geometry = null;
    this.material?.dispose();
    this.material = null;
    this.entries = [];
  }
}
