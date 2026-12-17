import * as THREE from 'three';

const BUCKET_CAPACITY = 4096;
const _zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);

let _nextUid = 1;
const _uidMap = new WeakMap<object, number>();
function getObjectUid(obj: object): number {
  let id = _uidMap.get(obj);
  if (id === undefined) {
    id = _nextUid++;
    _uidMap.set(obj, id);
  }
  return id;
}

interface PoolBucket {
  poolKey: string;
  mesh: THREE.InstancedMesh;
  baseYAttr: THREE.InstancedBufferAttribute | null;
  shallowGeo: THREE.BufferGeometry | null;
  freeSlots: number[];
  occupied: Uint8Array;
  nextFreshSlot: number;
  maxActivePlusOne: number;
}

interface ChunkSlotSpan {
  bucket: PoolBucket;
  indices: number[];
}

export interface PooledInstanceAllocation {
  mesh: THREE.InstancedMesh;
  indices: number[];
}

/**
 * RegionalFloraInstancer
 * Batches per-chunk flora, boulders, trackway slabs, marine beds, and fossil outcrops into
 * persistent regional THREE.InstancedMesh archetype buckets (1 draw call per geo+material+shadow+wind tuple).
 * - Preserves stable (InstancedMesh, instanceIndex) references across chunk streaming so
 *   FloraLifecycleSystem and TreeToppleSystem manipulate living trees without index invalidation.
 * - Uses an InstancedBufferAttribute('aBaseY') per bucket instead of cloning geometry attributes per chunk.
 */
class RegionalFloraInstancerService {
  private bucketsByKey: Map<string, PoolBucket[]> = new Map();
  private chunkSpans: Map<string, ChunkSlotSpan[]> = new Map();
  private bucketByMesh: Map<THREE.InstancedMesh, PoolBucket> = new Map();

  private createBucket(
    poolKey: string,
    scene: THREE.Scene,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    castShadow: boolean,
    receiveShadow: boolean,
    useWindBaseY: boolean,
    dynamicUsage: boolean
  ): PoolBucket {
    let usedGeo = geo;
    let shallowGeo: THREE.BufferGeometry | null = null;
    let baseYAttr: THREE.InstancedBufferAttribute | null = null;

    if (useWindBaseY) {
      shallowGeo = new THREE.BufferGeometry();
      for (const [name, attr] of Object.entries(geo.attributes)) {
        shallowGeo.setAttribute(name, attr);
      }
      if (geo.index) {
        shallowGeo.setIndex(geo.index);
      }
      const baseYs = new Float32Array(BUCKET_CAPACITY);
      baseYAttr = new THREE.InstancedBufferAttribute(baseYs, 1);
      baseYAttr.setUsage(THREE.DynamicDrawUsage);
      shallowGeo.setAttribute('aBaseY', baseYAttr);
      shallowGeo.boundingSphere = geo.boundingSphere ? geo.boundingSphere.clone() : null;
      shallowGeo.userData.isShallowWindWrapper = true;
      usedGeo = shallowGeo;
    }

    const mesh = new THREE.InstancedMesh(usedGeo, mat, BUCKET_CAPACITY);
    mesh.name = `FloraInstancedBucket_${castShadow ? 'Shadow' : 'NoShadow'}`;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    mesh.frustumCulled = false; // Regional instances span the 576m streaming zone around player
    mesh.count = 0;
    mesh.visible = false;
    mesh.instanceMatrix.setUsage(dynamicUsage ? THREE.DynamicDrawUsage : THREE.StaticDrawUsage);
    scene.add(mesh);

    const bucket: PoolBucket = {
      poolKey,
      mesh,
      baseYAttr,
      shallowGeo,
      freeSlots: [],
      occupied: new Uint8Array(BUCKET_CAPACITY),
      nextFreshSlot: 0,
      maxActivePlusOne: 0,
    };

    this.bucketByMesh.set(mesh, bucket);
    return bucket;
  }

  private recomputeMaxActive(bucket: PoolBucket) {
    let hi = bucket.maxActivePlusOne;
    while (hi > 0 && bucket.occupied[hi - 1] === 0) {
      hi--;
    }
    bucket.maxActivePlusOne = hi;
    bucket.mesh.count = hi;
    bucket.mesh.visible = hi > 0;
  }

  /**
   * Allocates stable instance slots for a batch of identical geo+material transforms in a chunk.
   * Returns an array of { mesh, indices } (usually length 1) mapped 1:1 to `matrices`.
   */
  public allocateChunkBatch(
    chunkKey: string,
    scene: THREE.Scene,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    options: {
      castShadow: boolean;
      receiveShadow: boolean;
      useWindBaseY: boolean;
      dynamicUsage?: boolean;
    },
    matrices: THREE.Matrix4[],
    baseYs?: Float32Array
  ): PooledInstanceAllocation[] {
    if (matrices.length === 0) return [];

    const poolKey = `${getObjectUid(geo)}_${getObjectUid(mat)}_${options.castShadow ? 1 : 0}_${options.receiveShadow ? 1 : 0}_${options.useWindBaseY ? 1 : 0}`;
    let buckets = this.bucketsByKey.get(poolKey);
    if (!buckets) {
      buckets = [];
      this.bucketsByKey.set(poolKey, buckets);
    }

    let chunkSpanList = this.chunkSpans.get(chunkKey);
    if (!chunkSpanList) {
      chunkSpanList = [];
      this.chunkSpans.set(chunkKey, chunkSpanList);
    }

    const allocations: PooledInstanceAllocation[] = [];
    let cursor = 0;

    while (cursor < matrices.length) {
      // Find a bucket with available capacity (or create one)
      let targetBucket: PoolBucket | null = null;
      for (let b = 0; b < buckets.length; b++) {
        const bk = buckets[b];
        const freeCount = bk.freeSlots.length + (BUCKET_CAPACITY - bk.nextFreshSlot);
        if (freeCount > 0) {
          targetBucket = bk;
          break;
        }
      }
      if (!targetBucket) {
        targetBucket = this.createBucket(
          poolKey,
          scene,
          geo,
          mat,
          options.castShadow,
          options.receiveShadow,
          options.useWindBaseY,
          !!options.dynamicUsage
        );
        buckets.push(targetBucket);
      }

      const assignedIndices: number[] = [];
      while (cursor < matrices.length) {
        let slotIdx = -1;
        if (targetBucket.freeSlots.length > 0) {
          slotIdx = targetBucket.freeSlots.pop()!;
        } else if (targetBucket.nextFreshSlot < BUCKET_CAPACITY) {
          slotIdx = targetBucket.nextFreshSlot++;
        } else {
          break;
        }

        targetBucket.occupied[slotIdx] = 1;
        if (slotIdx + 1 > targetBucket.maxActivePlusOne) {
          targetBucket.maxActivePlusOne = slotIdx + 1;
        }

        targetBucket.mesh.setMatrixAt(slotIdx, matrices[cursor]);
        if (targetBucket.baseYAttr && baseYs) {
          targetBucket.baseYAttr.setX(slotIdx, baseYs[cursor]);
        }

        assignedIndices.push(slotIdx);
        cursor++;
      }

      targetBucket.mesh.count = targetBucket.maxActivePlusOne;
      targetBucket.mesh.visible = targetBucket.maxActivePlusOne > 0;
      targetBucket.mesh.instanceMatrix.needsUpdate = true;
      if (targetBucket.baseYAttr) {
        targetBucket.baseYAttr.needsUpdate = true;
      }

      chunkSpanList.push({ bucket: targetBucket, indices: assignedIndices });
      allocations.push({ mesh: targetBucket.mesh, indices: assignedIndices });
    }

    return allocations;
  }

  /**
   * Synchronized paired allocation for split trunk + canopy trees so both meshes
   * always receive identical slot indices even across overflow buckets.
   */
  public allocateChunkSplitBatch(
    chunkKey: string,
    scene: THREE.Scene,
    trunkGeo: THREE.BufferGeometry,
    trunkMat: THREE.Material,
    canopyGeo: THREE.BufferGeometry,
    canopyMat: THREE.Material,
    matrices: THREE.Matrix4[],
    baseYs: Float32Array,
    castShadow = true
  ): { trunkMesh: THREE.InstancedMesh; canopyMesh: THREE.InstancedMesh; indices: number[] }[] {
    if (matrices.length === 0) return [];

    const shadowTag = castShadow ? '1' : '0';
    const trunkKey = `splitT_${getObjectUid(trunkGeo)}_${getObjectUid(trunkMat)}_${getObjectUid(canopyGeo)}_${shadowTag}`;
    const canopyKey = `splitC_${getObjectUid(trunkGeo)}_${getObjectUid(canopyGeo)}_${getObjectUid(canopyMat)}_${shadowTag}`;

    let tBuckets = this.bucketsByKey.get(trunkKey);
    let cBuckets = this.bucketsByKey.get(canopyKey);
    if (!tBuckets) {
      tBuckets = [];
      this.bucketsByKey.set(trunkKey, tBuckets);
    }
    if (!cBuckets) {
      cBuckets = [];
      this.bucketsByKey.set(canopyKey, cBuckets);
    }

    let chunkSpanList = this.chunkSpans.get(chunkKey);
    if (!chunkSpanList) {
      chunkSpanList = [];
      this.chunkSpans.set(chunkKey, chunkSpanList);
    }

    const results: { trunkMesh: THREE.InstancedMesh; canopyMesh: THREE.InstancedMesh; indices: number[] }[] = [];
    let cursor = 0;

    while (cursor < matrices.length) {
      let bucketIdx = -1;
      for (let b = 0; b < tBuckets.length; b++) {
        const bk = tBuckets[b];
        const freeCount = bk.freeSlots.length + (BUCKET_CAPACITY - bk.nextFreshSlot);
        if (freeCount > 0) {
          bucketIdx = b;
          break;
        }
      }
      if (bucketIdx === -1) {
        // Tree canopies cast lush woodland shadows; disable trunk-only shadow pass to cut shadow draw calls in half
        const tb = this.createBucket(trunkKey, scene, trunkGeo, trunkMat, false, true, false, true);
        const cb = this.createBucket(canopyKey, scene, canopyGeo, canopyMat, castShadow, true, true, true);
        tBuckets.push(tb);
        cBuckets.push(cb);
        bucketIdx = tBuckets.length - 1;
      }

      const tb = tBuckets[bucketIdx];
      const cb = cBuckets[bucketIdx];
      const assignedIndices: number[] = [];

      while (cursor < matrices.length) {
        let slotIdx = -1;
        if (tb.freeSlots.length > 0) {
          slotIdx = tb.freeSlots.pop()!;
          const cIdx = cb.freeSlots.indexOf(slotIdx);
          if (cIdx !== -1) {
            cb.freeSlots.splice(cIdx, 1);
          } else if (cb.freeSlots.length > 0) {
            cb.freeSlots.pop();
          }
        } else if (tb.nextFreshSlot < BUCKET_CAPACITY) {
          slotIdx = tb.nextFreshSlot++;
          cb.nextFreshSlot = Math.max(cb.nextFreshSlot, slotIdx + 1);
        } else {
          break;
        }

        tb.occupied[slotIdx] = 1;
        cb.occupied[slotIdx] = 1;
        if (slotIdx + 1 > tb.maxActivePlusOne) tb.maxActivePlusOne = slotIdx + 1;
        if (slotIdx + 1 > cb.maxActivePlusOne) cb.maxActivePlusOne = slotIdx + 1;

        tb.mesh.setMatrixAt(slotIdx, matrices[cursor]);
        cb.mesh.setMatrixAt(slotIdx, matrices[cursor]);
        if (cb.baseYAttr) {
          cb.baseYAttr.setX(slotIdx, baseYs[cursor]);
        }

        assignedIndices.push(slotIdx);
        cursor++;
      }

      tb.mesh.count = tb.maxActivePlusOne;
      cb.mesh.count = cb.maxActivePlusOne;
      tb.mesh.visible = tb.maxActivePlusOne > 0;
      cb.mesh.visible = cb.maxActivePlusOne > 0;
      tb.mesh.instanceMatrix.needsUpdate = true;
      cb.mesh.instanceMatrix.needsUpdate = true;
      if (cb.baseYAttr) cb.baseYAttr.needsUpdate = true;

      chunkSpanList.push({ bucket: tb, indices: assignedIndices });
      chunkSpanList.push({ bucket: cb, indices: assignedIndices });
      results.push({ trunkMesh: tb.mesh, canopyMesh: cb.mesh, indices: assignedIndices });
    }

    return results;
  }

  /**
   * Hides an individual instance slot (e.g., excavated fossil outcrop) without releasing the chunk span.
   */
  public hideSlot(mesh: THREE.InstancedMesh, instanceIndex: number) {
    if (instanceIndex < 0 || instanceIndex >= BUCKET_CAPACITY) return;
    mesh.setMatrixAt(instanceIndex, _zeroMat);
    mesh.instanceMatrix.needsUpdate = true;
  }

  /**
   * Frees every pooled instance belonging to `chunkKey` and compacts bucket active tail counts.
   */
  public releaseChunk(chunkKey: string) {
    const spans = this.chunkSpans.get(chunkKey);
    if (!spans) return;
    this.chunkSpans.delete(chunkKey);

    const touched = new Set<PoolBucket>();
    for (let s = 0; s < spans.length; s++) {
      const { bucket, indices } = spans[s];
      for (let i = 0; i < indices.length; i++) {
        const idx = indices[i];
        if (bucket.occupied[idx]) {
          bucket.occupied[idx] = 0;
          bucket.mesh.setMatrixAt(idx, _zeroMat);
          bucket.freeSlots.push(idx);
        }
      }
      touched.add(bucket);
    }

    for (const bucket of touched) {
      bucket.mesh.instanceMatrix.needsUpdate = true;
      this.recomputeMaxActive(bucket);
    }
  }

  /**
   * Immediately clears all chunk spans and resets every bucket (.count = 0, visible = false)
   * BEFORE terrain heightfields are rebuilt on zone/horizon/DEM switches.
   */
  public resetAll() {
    this.chunkSpans.clear();
    for (const buckets of this.bucketsByKey.values()) {
      for (let i = 0; i < buckets.length; i++) {
        const bk = buckets[i];
        bk.occupied.fill(0);
        bk.freeSlots.length = 0;
        bk.nextFreshSlot = 0;
        bk.maxActivePlusOne = 0;
        bk.mesh.count = 0;
        bk.mesh.visible = false;
        bk.mesh.instanceMatrix.needsUpdate = true;
      }
    }
  }

  public getStats(): { drawBuckets: number; activeInstances: number } {
    let drawBuckets = 0;
    let activeInstances = 0;
    for (const buckets of this.bucketsByKey.values()) {
      for (let i = 0; i < buckets.length; i++) {
        const bk = buckets[i];
        if (bk.maxActivePlusOne > 0) {
          drawBuckets++;
          activeInstances += bk.maxActivePlusOne - bk.freeSlots.length;
        }
      }
    }
    return { drawBuckets, activeInstances };
  }

  public dispose() {
    for (const buckets of this.bucketsByKey.values()) {
      for (let i = 0; i < buckets.length; i++) {
        const bk = buckets[i];
        bk.mesh.parent?.remove(bk.mesh);
        if (bk.shallowGeo) {
          const baseYAttr = bk.shallowGeo.getAttribute('aBaseY');
          for (const attrName of Object.keys(bk.shallowGeo.attributes)) {
            if (attrName !== 'aBaseY') {
              bk.shallowGeo.deleteAttribute(attrName);
            }
          }
          bk.shallowGeo.setIndex(null);
          if (baseYAttr) bk.shallowGeo.dispose();
        }
        bk.mesh.dispose();
      }
    }
    this.bucketsByKey.clear();
    this.chunkSpans.clear();
    this.bucketByMesh.clear();
  }
}

export const RegionalFloraInstancer = new RegionalFloraInstancerService();
