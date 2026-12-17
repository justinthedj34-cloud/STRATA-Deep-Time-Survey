import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RealTerrainDEM } from './RealTerrainDEM';
import { AssetCache } from './AssetCache';
import { AquaticBoundaryAI } from './AquaticBoundaryAI';
import { RealAudioEngine } from './RealAudioEngine';

export type LooseRockKind = 'loose_rock' | 'river_cobble' | 'flint_nodule';

export interface LooseRockEntry {
  slotIndex: number;
  kind: LooseRockKind;
  x: number;
  y: number;
  z: number;
  rotY: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  slope: number;
  collected: boolean;
  collectedAtMs: number;
}

export interface LooseRockPickupResult {
  kind: LooseRockKind;
  flintStone: number;
  scrapMetal: number;
  label: string;
  toast: string;
}

const MAX_LOOSE_ROCKS = 180;
const SCATTER_INNER_R = 5.5;
const SCATTER_OUTER_R = 76.0;
const RESEED_STEP_M = 24.0;
const FAR_RESPAWN_DIST_M = 58.0;

const _dummy = new THREE.Object3D();
const _camPos = new THREE.Vector3();
const _camDir = new THREE.Vector3();
const _toRock = new THREE.Vector3();
const _tintColor = new THREE.Color();

function createMergedCobbleGeometry(): THREE.BufferGeometry {
  // Multi-cuboid faceted cobble/nodule merged into a single BufferGeometry (1 draw call for all 180 rocks!)
  const parts: THREE.BufferGeometry[] = [];

  const main = new THREE.BoxGeometry(0.42, 0.22, 0.34);
  main.translate(0, 0.10, 0);
  parts.push(main);

  const cap = new THREE.BoxGeometry(0.30, 0.14, 0.26);
  cap.rotateY(0.58);
  cap.rotateZ(0.08);
  cap.translate(0.02, 0.21, -0.01);
  parts.push(cap);

  const chip = new THREE.BoxGeometry(0.22, 0.14, 0.22);
  chip.rotateY(-0.46);
  chip.rotateX(0.12);
  chip.translate(-0.14, 0.08, 0.10);
  parts.push(chip);

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) {
    const fallback = new THREE.BoxGeometry(0.38, 0.22, 0.32);
    fallback.translate(0, 0.10, 0);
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
 * LooseRockScatter
 * Renders pick-up Loose Rocks, River Cobbles, and Flint Nodules via ONE THREE.InstancedMesh
 * with castShadow = false (strictly 1 draw call total, zero per-frame allocations).
 */
export class LooseRockScatter {
  private scene: THREE.Scene;
  private mesh: THREE.InstancedMesh;
  private geometry: THREE.BufferGeometry;
  private material: THREE.MeshStandardMaterial;
  private entries: LooseRockEntry[] = [];
  private lastSeedX = Number.NaN;
  private lastSeedZ = Number.NaN;
  private reseedActive = false;
  private reseedCursor = 0;
  private reseedAnchorX = 0;
  private reseedAnchorZ = 0;
  private reseedSalt = 11;
  private regionSeedOffset = 0;

  constructor(scene: THREE.Scene, centerX = 0, centerZ = 0, regionSeedOffset = 0) {
    this.scene = scene;
    this.regionSeedOffset = regionSeedOffset;
    this.geometry = createMergedCobbleGeometry();

    // Reuse cached pixel-paint PBR stone texture (never untextured #ffffff, never bumpMap: undefined)
    const baseMat = AssetCache.getPixelPaintMaterial('#9b9387', 0.90, 0.06);
    this.material = baseMat.clone();
    this.material.color.set('#d2ccc2');

    this.mesh = new THREE.InstancedMesh(this.geometry, this.material, MAX_LOOSE_ROCKS);
    this.mesh.name = 'LooseGroundRocksInstanced';
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;

    for (let i = 0; i < MAX_LOOSE_ROCKS; i++) {
      this.entries.push({
        slotIndex: i,
        kind: 'loose_rock',
        x: 0,
        y: -999,
        z: 0,
        rotY: 0,
        scaleX: 1,
        scaleY: 1,
        scaleZ: 1,
        slope: 0,
        collected: true,
        collectedAtMs: 0,
      });
      _dummy.position.set(0, -999, 0);
      _dummy.scale.set(0, 0, 0);
      _dummy.updateMatrix();
      this.mesh.setMatrixAt(i, _dummy.matrix);
      _tintColor.set('#9b9387');
      this.mesh.setColorAt(i, _tintColor);
    }

    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.scene.add(this.mesh);

    this.reseedAround(centerX, centerZ, true);
  }

  private writeSlotMatrix(entry: LooseRockEntry): void {
    if (entry.collected) {
      _dummy.position.set(entry.x, entry.y - 2.0, entry.z);
      _dummy.rotation.set(0, entry.rotY, 0);
      _dummy.scale.set(0, 0, 0);
    } else {
      _dummy.position.set(entry.x, entry.y - 0.03, entry.z);
      _dummy.rotation.set(0, entry.rotY, 0);
      _dummy.scale.set(entry.scaleX, entry.scaleY, entry.scaleZ);
    }
    _dummy.updateMatrix();
    this.mesh.setMatrixAt(entry.slotIndex, _dummy.matrix);
  }

  private getTintForKind(kind: LooseRockKind, jitter: number): THREE.Color {
    if (kind === 'river_cobble') {
      // Smooth cool river-worn grey-blue cobbles
      _tintColor.setHex(jitter > 0.5 ? 0x7e8a94 : 0x6f7c86);
    } else if (kind === 'flint_nodule') {
      // Dark glossy chert/flint nodules with smoky charcoal-slate tone
      _tintColor.setHex(jitter > 0.5 ? 0x454b54 : 0x363b42);
    } else {
      // Warm buff sandstone / weathered fieldstone
      _tintColor.setHex(jitter > 0.5 ? 0x9c8e7a : 0x897d6b);
    }
    return _tintColor;
  }

  private tryPopulateSlot(slotIndex: number, cx: number, cz: number, attemptSalt: number): boolean {
    for (let tries = 0; tries < 6; tries++) {
      const h1 = hash2D(slotIndex + attemptSalt * 31 + tries * 17 + this.regionSeedOffset, Math.floor(cx * 0.25) + tries * 13);
      const h2 = hash2D(Math.floor(cz * 0.25) + tries * 29, slotIndex * 7 + attemptSalt * 19 + this.regionSeedOffset);
      const h3 = hash2D(slotIndex * 11 + tries, attemptSalt * 43 + this.regionSeedOffset);

      const angle = h1 * Math.PI * 2;
      const radius = SCATTER_INNER_R + Math.sqrt(h2) * (SCATTER_OUTER_R - SCATTER_INNER_R);
      const x = cx + Math.cos(angle) * radius;
      const z = cz + Math.sin(angle) * radius;

      const sample = RealTerrainDEM.sampleFivePointGround(x, z, 0.35);
      const waterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(x, z);
      // Keep loose rocks cleanly on walkable beaches, floodplains, and rocky slopes (not deep underwater or vertical cliffs)
      if (sample.centerY < waterY + 0.04 || sample.maxSlope > 0.62) continue;

      const nearWater = sample.centerY <= waterY + 1.85;
      const rockySlope = sample.maxSlope >= 0.20;
      let kind: LooseRockKind = 'loose_rock';
      if (rockySlope && h3 > 0.32) {
        kind = 'flint_nodule';
      } else if (nearWater && h3 > 0.28) {
        kind = 'river_cobble';
      } else if (h3 > 0.72) {
        kind = 'flint_nodule';
      }

      const baseScale = kind === 'river_cobble' ? 0.85 : kind === 'flint_nodule' ? 0.96 : 1.04;
      const entry = this.entries[slotIndex];
      entry.kind = kind;
      entry.x = x;
      entry.y = sample.minEdgeY;
      entry.z = z;
      entry.rotY = h3 * Math.PI * 2;
      entry.scaleX = baseScale * (0.82 + h1 * 0.36);
      entry.scaleY = baseScale * (kind === 'river_cobble' ? 0.68 + h2 * 0.25 : 0.78 + h2 * 0.34);
      entry.scaleZ = baseScale * (0.82 + h3 * 0.36);
      entry.slope = sample.maxSlope;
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
    this.lastSeedX = cx;
    this.lastSeedZ = cz;
    const salt = Math.floor(cx * 0.1) * 73 + Math.floor(cz * 0.1) * 19 + 11;
    if (!forceAll) {
      this.reseedActive = true;
      this.reseedCursor = 0;
      this.reseedAnchorX = cx;
      this.reseedAnchorZ = cz;
      this.reseedSalt = salt + 7;
      return;
    }

    const now = Date.now();
    let dirty = false;
    for (let i = 0; i < MAX_LOOSE_ROCKS; i++) {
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
    let dirty = false;
    for (let i = 0; i < MAX_LOOSE_ROCKS; i++) {
      const entry = this.entries[i];
      if (entry.collected) continue;
      const sample = RealTerrainDEM.sampleFivePointGround(entry.x, entry.z, 0.35);
      const waterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(entry.x, entry.z);
      if (sample.centerY < waterY + 0.04 || sample.maxSlope > 0.65) {
        entry.collected = true;
      } else {
        entry.y = sample.minEdgeY;
        entry.slope = sample.maxSlope;
      }
      this.writeSlotMatrix(entry);
      dirty = true;
    }
    if (dirty) {
      this.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  public update(playerPos: THREE.Vector3, playerSpeedMs = 0): void {
    if (Number.isNaN(this.lastSeedX)) {
      this.reseedAround(playerPos.x, playerPos.z, true);
      return;
    }

    if (Math.hypot(playerPos.x - this.lastSeedX, playerPos.z - this.lastSeedZ) >= RESEED_STEP_M) {
      this.reseedAround(playerPos.x, playerPos.z, false);
    }

    if (this.reseedActive && playerSpeedMs <= 14.0) {
      const t0 = performance.now();
      const now = Date.now();
      const cx = this.reseedAnchorX;
      const cz = this.reseedAnchorZ;
      let dirty = false;
      let checked = 0;
      while (this.reseedCursor < MAX_LOOSE_ROCKS && checked < 12) {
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
      if (this.reseedCursor >= MAX_LOOSE_ROCKS) {
        this.reseedActive = false;
      }
      if (dirty) {
        this.mesh.instanceMatrix.needsUpdate = true;
        if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
      }
    }
  }

  public getRockLabel(kind: LooseRockKind): string {
    if (kind === 'river_cobble') return 'River Cobble';
    if (kind === 'flint_nodule') return 'Flint Nodule';
    return 'Loose Rock';
  }

  public findAimedOrNearbyRock(
    camera: THREE.Camera,
    playerPos: THREE.Vector3,
    maxRange = 4.2
  ): { entry: LooseRockEntry; prompt: string } | null {
    camera.getWorldPosition(_camPos);
    camera.getWorldDirection(_camDir);

    let bestEntry: LooseRockEntry | null = null;
    let bestScore = Infinity;

    for (let i = 0; i < MAX_LOOSE_ROCKS; i++) {
      const e = this.entries[i];
      if (e.collected) continue;
      const dx = e.x - playerPos.x;
      const dz = e.z - playerPos.z;
      const flatDist = Math.hypot(dx, dz);
      if (flatDist > maxRange) continue;
      if (Math.abs(e.y - playerPos.y) > 2.6) continue;

      _toRock.set(e.x - _camPos.x, e.y + 0.14 - _camPos.y, e.z - _camPos.z);
      const camDist = _toRock.length();
      if (camDist < 0.01) continue;
      const dot = _toRock.dot(_camDir) / camDist;

      // Require looking roughly toward the rock (or standing right beside it)
      if (dot < 0.78 && flatDist > 2.15) continue;

      const anglePenalty = (1 - Math.max(0, dot)) * 5.2;
      const score = flatDist + anglePenalty;
      if (score < bestScore) {
        bestScore = score;
        bestEntry = e;
      }
    }

    if (!bestEntry) return null;
    const dropHint =
      bestEntry.kind === 'flint_nodule'
        ? '+Stone, Flint & Ore'
        : '+Stone & Flint';
    return {
      entry: bestEntry,
      prompt: `[E] Pick Up Rock (${dropHint})`,
    };
  }

  public pickupRock(slotIndex: number): LooseRockPickupResult | null {
    const entry = this.entries[slotIndex];
    if (!entry || entry.collected) return null;

    entry.collected = true;
    entry.collectedAtMs = Date.now();
    this.writeSlotMatrix(entry);
    this.mesh.instanceMatrix.needsUpdate = true;

    const flintStone = entry.kind === 'flint_nodule' ? 3 : 2;
    // Occasional small Ore nugget near rocky slopes / cliffs
    const oreChance = entry.kind === 'flint_nodule' ? (entry.slope >= 0.18 ? 0.42 : 0.22) : entry.slope >= 0.24 ? 0.18 : 0.0;
    const scrapMetal = Math.random() < oreChance ? 1 : 0;

    RealAudioEngine.playAction('stone_chip', 0);
    const label = this.getRockLabel(entry.kind);
    const toast =
      scrapMetal > 0
        ? `Picked up ${label} (+${flintStone} Stone/Flint · +${scrapMetal} Cliff Ore Nugget!)`
        : `Picked up ${label} (+${flintStone} Stone & Flint)`;

    return {
      kind: entry.kind,
      flintStone,
      scrapMetal,
      label,
      toast,
    };
  }

  public dispose(): void {
    this.scene.remove(this.mesh);
    this.geometry.dispose();
    this.material.dispose();
    this.entries = [];
  }
}
