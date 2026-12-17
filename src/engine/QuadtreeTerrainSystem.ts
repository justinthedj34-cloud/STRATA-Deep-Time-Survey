import * as THREE from 'three';
import { RealTerrainDEM } from './RealTerrainDEM';
import { AssetCache } from './AssetCache';
import { getActiveRegion } from './PermianCutlerBiome';
import { ExpeditionRegionId } from '../types/paleo';

const GRID_SEGMENTS = 64;
const ROW_STRIDE = GRID_SEGMENTS + 1; // 65
const TEX_SIZE = GRID_SEGMENTS + 3; // 67 (1-texel halo border on every side for seamless 3x3 Sobel normals)
const ATLAS_GRID = 12; // 12x12 = 144 active quadtree tiles packed into ONE 804x804 float DataTexture
const MAX_LEAVES = ATLAS_GRID * ATLAS_GRID;
const ATLAS_DIM = TEX_SIZE * ATLAS_GRID; // 804
const MIN_LEAF_SIZE = 128;
const SPLIT_DIST_MULT = 0.14;
const MERGE_DIST_MULT = 0.27; // ~1.93x hysteresis band prevents any LOD split/merge flickering
const STREAM_MOVE_THRESHOLD_M = 10.0;
const STREAM_BUDGET_MS = 2.5;
const MAX_CACHED_HEIGHTMAPS = 180;

interface CachedHeightmap {
  key: string;
  data: Float32Array;
  minY: number;
  maxY: number;
  demVersion: number;
  lastUsedFrame: number;
}

interface QTNode {
  key: string;
  originX: number; // West edge in world meters
  originZ: number; // North edge in world meters
  size: number;
  isSplit: boolean;
  children: [QTNode, QTNode, QTNode, QTNode] | null;
  boundingBox: THREE.Box3;
}

interface ActiveLeafRecord {
  originX: number;
  originZ: number;
  size: number;
  skirtDrop: number;
  texelStep: number;
  tileCol: number;
  tileRow: number;
  box: THREE.Box3;
}

/**
 * QuadtreeTerrainSystem
 * GPU vertex-displaced quadtree LOD terrain batched into ONE SINGLE THREE.InstancedMesh (1 draw call!):
 * - Single shared indexed template BufferGeometry (64x64 grid + 4-edge cracks-free skirts tagged with aIsSkirt)
 * - Single 12x12 float DataTexture heightmap atlas (804x804 RedFormat FloatType, NearestFilter)
 * - Per-instance aNodeRect & aAtlasTile InstancedBufferAttributes updated cleanly per frustum pass
 * - castShadow = false, receiveShadow = true (zero terrain shadow-pass draw calls!)
 */
export class QuadtreeTerrainSystem {
  private scene: THREE.Scene;
  private region: ExpeditionRegionId;
  private templateGeo: THREE.BufferGeometry;
  private root: QTNode;
  private activeLeaves: QTNode[] = [];
  private activeRenderLeafPool: ActiveLeafRecord[] = [];
  private heightmapCache: Map<string, CachedHeightmap> = new Map();

  private atlasData: Float32Array;
  private atlasTex: THREE.DataTexture;
  private material: THREE.MeshStandardMaterial;
  private instancedMesh: THREE.InstancedMesh;
  private nodeRectArray: Float32Array;
  private atlasTileArray: Float32Array;
  private nodeRectAttr: THREE.InstancedBufferAttribute;
  private atlasTileAttr: THREE.InstancedBufferAttribute;

  private frameCounter = 0;
  private lastDemVersion = -1;
  private frustum = new THREE.Frustum();
  private projScreenMatrix = new THREE.Matrix4();
  private lastUpdateX = Number.NaN;
  private lastUpdateZ = Number.NaN;
  private treeDirty = true;
  private hasPendingSplits = false;

  public activeLeafCount = 0;
  public visibleLeafCount = 0;

  constructor(scene: THREE.Scene, region: ExpeditionRegionId = getActiveRegion()) {
    this.scene = scene;
    this.region = region;
    this.templateGeo = QuadtreeTerrainSystem.createTemplateGeometry();

    this.nodeRectArray = new Float32Array(MAX_LEAVES * 4);
    this.atlasTileArray = new Float32Array(MAX_LEAVES * 4);
    this.nodeRectAttr = new THREE.InstancedBufferAttribute(this.nodeRectArray, 4);
    this.atlasTileAttr = new THREE.InstancedBufferAttribute(this.atlasTileArray, 4);
    this.nodeRectAttr.setUsage(THREE.DynamicDrawUsage);
    this.atlasTileAttr.setUsage(THREE.DynamicDrawUsage);
    this.templateGeo.setAttribute('aNodeRect', this.nodeRectAttr);
    this.templateGeo.setAttribute('aAtlasTile', this.atlasTileAttr);

    this.atlasData = new Float32Array(ATLAS_DIM * ATLAS_DIM);
    this.atlasTex = new THREE.DataTexture(
      this.atlasData,
      ATLAS_DIM,
      ATLAS_DIM,
      THREE.RedFormat,
      THREE.FloatType
    );
    this.atlasTex.magFilter = THREE.NearestFilter;
    this.atlasTex.minFilter = THREE.NearestFilter;
    this.atlasTex.wrapS = THREE.ClampToEdgeWrapping;
    this.atlasTex.wrapT = THREE.ClampToEdgeWrapping;
    this.atlasTex.generateMipmaps = false;
    this.atlasTex.flipY = false;
    this.atlasTex.unpackAlignment = 1;
    this.atlasTex.needsUpdate = true;

    this.material = AssetCache.createQuadtreeTerrainMaterial(this.region, {
      uHeightMap: { value: this.atlasTex },
      uHeightTexSize: { value: TEX_SIZE },
      uAtlasGrid: { value: ATLAS_GRID },
    });

    this.instancedMesh = new THREE.InstancedMesh(this.templateGeo, this.material, MAX_LEAVES);
    this.instancedMesh.name = 'QuadtreeTerrain_Instanced';
    this.instancedMesh.castShadow = false;
    this.instancedMesh.receiveShadow = true;
    this.instancedMesh.frustumCulled = false;
    this.instancedMesh.count = 0;
    this.instancedMesh.visible = false;

    const identity = new THREE.Matrix4();
    for (let i = 0; i < MAX_LEAVES; i++) {
      this.instancedMesh.setMatrixAt(i, identity);
    }
    this.instancedMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.instancedMesh);

    for (let i = 0; i < MAX_LEAVES; i++) {
      this.activeRenderLeafPool.push({
        originX: 0,
        originZ: 0,
        size: MIN_LEAF_SIZE,
        skirtDrop: 4.5,
        texelStep: 1,
        tileCol: 0,
        tileRow: 0,
        box: new THREE.Box3(),
      });
    }

    const rootSize = region === 'eromanga_winton' ? 32768 : 8192;
    const halfRoot = rootSize * 0.5;
    this.root = this.createNode(-halfRoot, -halfRoot, rootSize);
  }

  private static createTemplateGeometry(): THREE.BufferGeometry {
    const gridVertCount = ROW_STRIDE * ROW_STRIDE;
    const skirtVertsPerEdge = ROW_STRIDE;
    const totalVerts = gridVertCount + skirtVertsPerEdge * 4;

    const positions = new Float32Array(totalVerts * 3);
    const normals = new Float32Array(totalVerts * 3);
    const uvs = new Float32Array(totalVerts * 2);
    const isSkirt = new Float32Array(totalVerts);

    for (let r = 0; r <= GRID_SEGMENTS; r++) {
      const v = r / GRID_SEGMENTS;
      const rowOff = r * ROW_STRIDE;
      for (let c = 0; c <= GRID_SEGMENTS; c++) {
        const u = c / GRID_SEGMENTS;
        const idx = rowOff + c;
        positions[idx * 3] = u;
        positions[idx * 3 + 1] = 0;
        positions[idx * 3 + 2] = v;

        normals[idx * 3] = 0;
        normals[idx * 3 + 1] = 1;
        normals[idx * 3 + 2] = 0;

        uvs[idx * 2] = u;
        uvs[idx * 2 + 1] = v;
        isSkirt[idx] = 0.0;
      }
    }

    const gridIndexCount = GRID_SEGMENTS * GRID_SEGMENTS * 6;
    const skirtIndexCount = GRID_SEGMENTS * 4 * 6;
    const indices = new Uint32Array(gridIndexCount + skirtIndexCount);
    let ptr = 0;

    for (let r = 0; r < GRID_SEGMENTS; r++) {
      const rowA = r * ROW_STRIDE;
      const rowB = (r + 1) * ROW_STRIDE;
      for (let c = 0; c < GRID_SEGMENTS; c++) {
        const a = rowA + c;
        const b = rowB + c;
        const cc = rowB + c + 1;
        const d = rowA + c + 1;
        indices[ptr++] = a;
        indices[ptr++] = b;
        indices[ptr++] = d;
        indices[ptr++] = b;
        indices[ptr++] = cc;
        indices[ptr++] = d;
      }
    }

    let skirtVertOffset = gridVertCount;
    const addSkirtEdge = (getTopIdx: (i: number) => number, flipWinding: boolean) => {
      const baseSkirt = skirtVertOffset;
      for (let i = 0; i < ROW_STRIDE; i++) {
        const topIdx = getTopIdx(i);
        const dst = baseSkirt + i;
        positions[dst * 3] = positions[topIdx * 3];
        positions[dst * 3 + 1] = 0;
        positions[dst * 3 + 2] = positions[topIdx * 3 + 2];

        normals[dst * 3] = 0;
        normals[dst * 3 + 1] = 1;
        normals[dst * 3 + 2] = 0;

        uvs[dst * 2] = uvs[topIdx * 2];
        uvs[dst * 2 + 1] = uvs[topIdx * 2 + 1];
        isSkirt[dst] = 1.0;
      }
      for (let i = 0; i < GRID_SEGMENTS; i++) {
        const t0 = getTopIdx(i);
        const t1 = getTopIdx(i + 1);
        const s0 = baseSkirt + i;
        const s1 = baseSkirt + i + 1;
        if (flipWinding) {
          indices[ptr++] = t0;
          indices[ptr++] = t1;
          indices[ptr++] = s0;
          indices[ptr++] = t1;
          indices[ptr++] = s1;
          indices[ptr++] = s0;
        } else {
          indices[ptr++] = t0;
          indices[ptr++] = s0;
          indices[ptr++] = t1;
          indices[ptr++] = t1;
          indices[ptr++] = s0;
          indices[ptr++] = s1;
        }
      }
      skirtVertOffset += ROW_STRIDE;
    };

    // North (r = 0), South (r = max), West (c = 0), East (c = max)
    addSkirtEdge((i) => i, true);
    addSkirtEdge((i) => GRID_SEGMENTS * ROW_STRIDE + i, false);
    addSkirtEdge((i) => i * ROW_STRIDE, false);
    addSkirtEdge((i) => i * ROW_STRIDE + GRID_SEGMENTS, true);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setAttribute('aIsSkirt', new THREE.BufferAttribute(isSkirt, 1));
    geo.setIndex(new THREE.BufferAttribute(indices, 1));
    return geo;
  }

  private createNode(originX: number, originZ: number, size: number): QTNode {
    return {
      key: `${Math.round(originX)}_${Math.round(originZ)}_${size}`,
      originX,
      originZ,
      size,
      isSplit: false,
      children: null,
      boundingBox: new THREE.Box3(
        new THREE.Vector3(originX, -400, originZ),
        new THREE.Vector3(originX + size, 400, originZ + size)
      ),
    };
  }

  private getOrBuildHeightmap(node: QTNode, demVersion: number): CachedHeightmap {
    let entry = this.heightmapCache.get(node.key);
    const step = node.size / GRID_SEGMENTS;
    const skirtDrop = Math.max(4.5, node.size * 0.085);

    if (!entry) {
      entry = {
        key: node.key,
        data: new Float32Array(TEX_SIZE * TEX_SIZE),
        minY: -200,
        maxY: 200,
        demVersion: -1,
        lastUsedFrame: this.frameCounter,
      };
      this.heightmapCache.set(node.key, entry);
    }

    if (entry.demVersion !== demVersion) {
      const data = entry.data;
      let minY = 99999;
      let maxY = -99999;

      for (let iy = 0; iy < TEX_SIZE; iy++) {
        const vz = Math.round((node.originZ + (iy - 1) * step) * 1000) / 1000;
        const rowOff = iy * TEX_SIZE;
        const insideZ = iy >= 1 && iy <= TEX_SIZE - 2;
        for (let ix = 0; ix < TEX_SIZE; ix++) {
          const vx = Math.round((node.originX + (ix - 1) * step) * 1000) / 1000;
          const h = RealTerrainDEM.getRawHeight(vx, vz);
          data[rowOff + ix] = h;
          if (insideZ && ix >= 1 && ix <= TEX_SIZE - 2) {
            if (h < minY) minY = h;
            if (h > maxY) maxY = h;
          }
        }
      }

      entry.minY = minY;
      entry.maxY = maxY;
      entry.demVersion = demVersion;

      node.boundingBox.min.set(node.originX, minY - skirtDrop - 1.0, node.originZ);
      node.boundingBox.max.set(node.originX + node.size, maxY + 1.0, node.originZ + node.size);
    }

    entry.lastUsedFrame = this.frameCounter;
    return entry;
  }

  private writeTileToAtlas(tileCol: number, tileRow: number, src: Float32Array) {
    const baseCol = tileCol * TEX_SIZE;
    const baseRow = tileRow * TEX_SIZE;
    for (let r = 0; r < TEX_SIZE; r++) {
      const srcStart = r * TEX_SIZE;
      const dstStart = (baseRow + r) * ATLAS_DIM + baseCol;
      this.atlasData.set(src.subarray(srcStart, srcStart + TEX_SIZE), dstStart);
    }
  }

  private evictOldHeightmaps() {
    if (this.heightmapCache.size <= MAX_CACHED_HEIGHTMAPS) return;
    const entries = Array.from(this.heightmapCache.values()).sort(
      (a, b) => a.lastUsedFrame - b.lastUsedFrame
    );
    const toRemove = entries.length - MAX_CACHED_HEIGHTMAPS;
    for (let i = 0; i < toRemove; i++) {
      const victim = entries[i];
      if (victim.lastUsedFrame === this.frameCounter) break;
      this.heightmapCache.delete(victim.key);
    }
  }

  private isHeightmapCached(node: QTNode, demVersion: number): boolean {
    const entry = this.heightmapCache.get(node.key);
    return !!entry && entry.demVersion === demVersion;
  }

  private evaluateNodeLODFull(node: QTNode, px: number, pz: number): boolean {
    let changed = false;
    const dx = Math.max(0, node.originX - px, px - (node.originX + node.size));
    const dz = Math.max(0, node.originZ - pz, pz - (node.originZ + node.size));
    const dist = Math.hypot(dx, dz);

    if (!node.isSplit) {
      if (node.size > MIN_LEAF_SIZE && dist < node.size * SPLIT_DIST_MULT) {
        node.isSplit = true;
        if (!node.children) {
          const half = node.size * 0.5;
          node.children = [
            this.createNode(node.originX, node.originZ, half),
            this.createNode(node.originX + half, node.originZ, half),
            this.createNode(node.originX, node.originZ + half, half),
            this.createNode(node.originX + half, node.originZ + half, half),
          ];
        }
        changed = true;
      }
    } else if (dist > node.size * MERGE_DIST_MULT) {
      node.isSplit = false;
      changed = true;
    }

    if (node.isSplit && node.children) {
      for (let i = 0; i < 4; i++) {
        if (this.evaluateNodeLODFull(node.children[i], px, pz)) {
          changed = true;
        }
      }
    }
    return changed;
  }

  private evaluateNodeLODBudgeted(
    node: QTNode,
    px: number,
    pz: number,
    demVersion: number,
    startMs: number,
    budget: { splitsLeft: number; pending: boolean }
  ): boolean {
    let changed = false;
    const dx = Math.max(0, node.originX - px, px - (node.originX + node.size));
    const dz = Math.max(0, node.originZ - pz, pz - (node.originZ + node.size));
    const dist = Math.hypot(dx, dz);

    if (!node.isSplit) {
      if (node.size > MIN_LEAF_SIZE && dist < node.size * SPLIT_DIST_MULT) {
        if (!node.children) {
          const half = node.size * 0.5;
          node.children = [
            this.createNode(node.originX, node.originZ, half),
            this.createNode(node.originX + half, node.originZ, half),
            this.createNode(node.originX, node.originZ + half, half),
            this.createNode(node.originX + half, node.originZ + half, half),
          ];
        }

        // Prewarm missing child heightmaps strictly within the frame CPU budget before committing split
        let allChildrenReady = true;
        for (let i = 0; i < 4; i++) {
          const child = node.children[i];
          if (!this.isHeightmapCached(child, demVersion)) {
            if (performance.now() - startMs < STREAM_BUDGET_MS) {
              this.getOrBuildHeightmap(child, demVersion);
            } else {
              allChildrenReady = false;
            }
          }
        }
        if (allChildrenReady) {
          for (let i = 0; i < 4; i++) {
            if (!this.isHeightmapCached(node.children[i], demVersion)) {
              allChildrenReady = false;
              break;
            }
          }
        }

        if (allChildrenReady && budget.splitsLeft > 0) {
          node.isSplit = true;
          budget.splitsLeft--;
          changed = true;
          // If this newly split node's children also want finer LOD, handle on subsequent budgeted frames
          if (node.size * 0.5 > MIN_LEAF_SIZE) {
            budget.pending = true;
          }
        } else {
          budget.pending = true;
        }
      }
      return changed;
    }

    if (dist > node.size * MERGE_DIST_MULT) {
      node.isSplit = false;
      return true;
    }

    if (node.children) {
      for (let i = 0; i < 4; i++) {
        if (this.evaluateNodeLODBudgeted(node.children[i], px, pz, demVersion, startMs, budget)) {
          changed = true;
        }
      }
    }
    return changed;
  }

  private collectLeaves(node: QTNode, out: QTNode[]) {
    if (!node.isSplit || !node.children) {
      out.push(node);
      return;
    }
    this.collectLeaves(node.children[0], out);
    this.collectLeaves(node.children[1], out);
    this.collectLeaves(node.children[2], out);
    this.collectLeaves(node.children[3], out);
  }

  public invalidateDEMHeights() {
    this.treeDirty = true;
  }

  public update(playerX: number, playerZ: number, camera?: THREE.Camera | null) {
    this.frameCounter++;
    const demVersion = RealTerrainDEM.getDataVersion();
    const demUpdated = demVersion !== this.lastDemVersion;
    const isInitialOrFullRebuild = demUpdated || this.treeDirty || this.activeLeafCount === 0;

    const movedEnough =
      Number.isNaN(this.lastUpdateX) ||
      Math.hypot(playerX - this.lastUpdateX, playerZ - this.lastUpdateZ) >= STREAM_MOVE_THRESHOLD_M;

    let lodChanged = false;
    if (isInitialOrFullRebuild) {
      this.lastUpdateX = playerX;
      this.lastUpdateZ = playerZ;
      this.hasPendingSplits = false;
      lodChanged = this.evaluateNodeLODFull(this.root, playerX, playerZ);
    } else if (movedEnough || this.hasPendingSplits) {
      this.lastUpdateX = playerX;
      this.lastUpdateZ = playerZ;
      const startMs = performance.now();
      const budget = { splitsLeft: 1, pending: false };
      lodChanged = this.evaluateNodeLODBudgeted(this.root, playerX, playerZ, demVersion, startMs, budget);
      this.hasPendingSplits = budget.pending;
    }

    if (lodChanged || isInitialOrFullRebuild) {
      this.lastDemVersion = demVersion;
      this.treeDirty = false;
      this.activeLeaves.length = 0;
      this.collectLeaves(this.root, this.activeLeaves);
      if (this.activeLeaves.length > MAX_LEAVES) {
        this.activeLeaves.sort((a, b) => {
          const da = Math.hypot(a.originX + a.size * 0.5 - playerX, a.originZ + a.size * 0.5 - playerZ);
          const db = Math.hypot(b.originX + b.size * 0.5 - playerX, b.originZ + b.size * 0.5 - playerZ);
          return da - db;
        });
      }

      const leafCount = Math.min(this.activeLeaves.length, MAX_LEAVES);

      for (let i = 0; i < leafCount; i++) {
        const leaf = this.activeLeaves[i];
        const hm = this.getOrBuildHeightmap(leaf, demVersion);
        const skirtDrop = Math.max(4.5, leaf.size * 0.085);
        const tileCol = i % ATLAS_GRID;
        const tileRow = Math.floor(i / ATLAS_GRID);

        this.writeTileToAtlas(tileCol, tileRow, hm.data);

        leaf.boundingBox.min.set(leaf.originX, hm.minY - skirtDrop - 1.0, leaf.originZ);
        leaf.boundingBox.max.set(leaf.originX + leaf.size, hm.maxY + 1.0, leaf.originZ + leaf.size);

        const rec = this.activeRenderLeafPool[i];
        rec.originX = leaf.originX;
        rec.originZ = leaf.originZ;
        rec.size = leaf.size;
        rec.skirtDrop = skirtDrop;
        rec.texelStep = leaf.size / GRID_SEGMENTS;
        rec.tileCol = tileCol;
        rec.tileRow = tileRow;
        rec.box.copy(leaf.boundingBox);
      }

      this.atlasTex.needsUpdate = true;
      this.activeLeafCount = leafCount;
      this.evictOldHeightmaps();

      if (!camera) {
        for (let i = 0; i < leafCount; i++) {
          const rec = this.activeRenderLeafPool[i];
          const o = i * 4;
          this.nodeRectArray[o] = rec.originX;
          this.nodeRectArray[o + 1] = rec.originZ;
          this.nodeRectArray[o + 2] = rec.size;
          this.nodeRectArray[o + 3] = rec.skirtDrop;
          this.atlasTileArray[o] = rec.tileCol;
          this.atlasTileArray[o + 1] = rec.tileRow;
          this.atlasTileArray[o + 2] = rec.texelStep;
          this.atlasTileArray[o + 3] = 0;
        }
        this.nodeRectAttr.needsUpdate = true;
        this.atlasTileAttr.needsUpdate = true;
        this.instancedMesh.count = leafCount;
        this.instancedMesh.visible = leafCount > 0;
        this.visibleLeafCount = leafCount;
      }
    }

    if (camera) {
      this.updateCameraFrustum(camera);
    }
  }

  public updateCameraFrustum(camera: THREE.Camera) {
    camera.updateMatrixWorld();
    this.projScreenMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.projScreenMatrix);
    const camX = camera.position.x;
    const camZ = camera.position.z;
    const maxHorizonSq = 2600.0 * 2600.0;

    let vis = 0;
    for (let i = 0; i < this.activeLeafCount; i++) {
      const rec = this.activeRenderLeafPool[i];
      const cx = (rec.box.min.x + rec.box.max.x) * 0.5;
      const cz = (rec.box.min.z + rec.box.max.z) * 0.5;
      const halfSpan = (rec.box.max.x - rec.box.min.x) * 0.5;
      const nearDist = Math.max(0, Math.hypot(cx - camX, cz - camZ) - halfSpan * 1.42);
      if (nearDist * nearDist <= maxHorizonSq && this.frustum.intersectsBox(rec.box)) {
        const o = vis * 4;
        this.nodeRectArray[o] = rec.originX;
        this.nodeRectArray[o + 1] = rec.originZ;
        this.nodeRectArray[o + 2] = rec.size;
        this.nodeRectArray[o + 3] = rec.skirtDrop;
        this.atlasTileArray[o] = rec.tileCol;
        this.atlasTileArray[o + 1] = rec.tileRow;
        this.atlasTileArray[o + 2] = rec.texelStep;
        this.atlasTileArray[o + 3] = 0;
        vis++;
      }
    }

    this.nodeRectAttr.needsUpdate = true;
    this.atlasTileAttr.needsUpdate = true;
    this.instancedMesh.count = vis;
    this.instancedMesh.visible = vis > 0;
    this.visibleLeafCount = vis;
  }

  public setVisible(visible: boolean) {
    this.instancedMesh.visible = visible && this.instancedMesh.count > 0;
  }

  public dispose() {
    this.scene.remove(this.instancedMesh);
    AssetCache.releaseQuadtreeTerrainMaterial(this.material);
    this.atlasTex.dispose();
    this.heightmapCache.clear();
    this.templateGeo.dispose();
  }
}
