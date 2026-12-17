import * as THREE from 'three';
import { RealTerrainDEM } from './RealTerrainDEM';
import { AssetCache } from './AssetCache';
import { QuadtreeTerrainSystem } from './QuadtreeTerrainSystem';
import { RegionalFloraInstancer } from './RegionalFloraInstancer';
import { FossilNode } from '../types/paleo';
import { FloraBiomeMapper } from './FloraBiomeMapper';
import { CircleCollider, CollisionSystem, FloraFootprint } from './CollisionSystem';
import { AquaticBoundaryAI } from './AquaticBoundaryAI';
import { FloraLifecycleSystem } from './FloraLifecycleSystem';
import { TreeToppleSystem } from './TreeToppleSystem';
import { BlockbenchBurrows } from './BlockbenchBurrows';
import {
  PERMIAN_STRATA_BY_ID,
  classifyCutlerStrataEra,
  getActiveRegion,
} from './PermianCutlerBiome';
import { ALBERTA_STRATA_BY_ID, classifyAlbertaStrataEra, getKpgAshCoalEnabled } from './AlbertaCanyonBiome';
import { KPG_END_CRETACEOUS_REGIONS } from './AssetCache';
import { ICE_AGE_ZONE_BY_ID, classifyIceAgeZone } from './IceAgeBiome';
import { KEM_KEM_ZONE_BY_ID, classifyKemKemZone } from './KemKemBiome';
import {
  classifyEromangaState,
  classifyPngSubSector,
  classifyQldSubBasin,
  classifyWaSubBasin,
  getEromangaSectorHasOceanAt,
} from './EromangaBiome';
import { classifyZealandiaSector, getZealandiaSlice } from './ZealandiaBiome';
import { classifySolomonTerrane } from './SolomonIslandsBiome';
import { getEraWorldSpec } from './EraWorldRegistry';

export interface Chunk {
  key: string;
  chunkX: number;
  chunkZ: number;
  segments: number;
  minHeight: number;
  instancedFoliage: THREE.InstancedMesh[];
  fossilNodes: FossilNode[];
  floraBuilt: boolean;
  createdAtMs: number;
  lastAccessed: number;
}

export const CHUNK_SIZE = 64.0; // 64m x 64m physics & flora chunks
const PHYSICS_GRID_SEGMENTS = 64; // Compact 65x65 Float32Array (~16.9 KB) per active chunk
const VIEW_RADIUS_CHUNKS = 4;     // 9x9 active flora/physics window (576m x 576m)
const WATER_LEVEL = -118.0;
const FLORA_DEM_WAIT_TIMEOUT_MS = 1500;
const BATCHED_WATER_EXTENT = (VIEW_RADIUS_CHUNKS * 2 + 1) * CHUNK_SIZE; // 576m
const BATCHED_WATER_SEGS = 96;
const CHUNK_CENTER_HYSTERESIS_M = 8.0;
const CHUNK_STREAM_BUDGET_MS = 2.5;

/**
 * ChunkManager
 * Streams 9x9 terrain chunks (64x64 inner 1m + 32x32 mid + 16x16 outer LOD with watertight edge stitching):
 * - Waits to build chunk flora until overlapping Terrarium DEM tiles finish decoding (with 1.5s fallback)
 * - Whenever ANY late Terrarium DEM tile finishes loading, IMMEDIATELY disposes and regenerates
 *   all floraGroup InstancedMeshes, colliders, and fossil outcrops at the exact resolved DEM getTerrainHeight(x, z),
 *   and fires onDemGroundResnap so player, vehicles, crash camp, and dinosaurs re-clamp flush to the ground!
 */
export class ChunkManager {
  private scene: THREE.Scene;
  private quadtree: QuadtreeTerrainSystem;
  private batchedWaterMesh: THREE.Mesh;
  private batchedWaterOriginX = Number.NaN;
  private batchedWaterOriginZ = Number.NaN;
  private lastBatchedWaterOffset = 0;
  private activeChunks: Map<string, Chunk> = new Map();
  private activeCenterChunkX = Number.NaN;
  private activeCenterChunkZ = Number.NaN;
  private streamFrameCounter = 0;
  private readonly neededKeysSet = new Set<string>();
  private readonly missingChunksScratch: { cx: number; cz: number; key: string; distSq: number }[] = [];
  private readonly floraPendingScratch: { chunk: Chunk; distSq: number }[] = [];
  private readonly disposeKeysScratch: string[] = [];
  private readonly _trackDummy = new THREE.Object3D();
  private ironstoneRockGeo!: THREE.BufferGeometry;
  private amberVeinGeo!: THREE.BufferGeometry;
  private glendoniteClusterGeo!: THREE.BufferGeometry;
  private sauropodTrackSlabGeo!: THREE.BufferGeometry;
  private broomeMixedTrackSlabGeo!: THREE.BufferGeometry;
  private broomeCoralBedGeo!: THREE.BufferGeometry;
  private zealandiaMarineBedGeo!: THREE.BufferGeometry;
  private unsubscribeDEM: (() => void) | null = null;
  private onDemGroundResnap: (() => void) | null = null;

  // Active Fossil nodes across all loaded chunks
  public activeFossilNodes: Map<string, FossilNode> = new Map();
  public fossilMeshes: Map<string, THREE.Object3D> = new Map();
  private fossilSlotHandles: Map<
    string,
    {
      rockMesh: THREE.InstancedMesh;
      rockIdx: number;
      veinMesh: THREE.InstancedMesh;
      veinIdx: number;
    }
  > = new Map();

  public hideFossilOutcrop(nodeId: string) {
    const obj = this.fossilMeshes.get(nodeId);
    if (obj) obj.visible = false;
    const handle = this.fossilSlotHandles.get(nodeId);
    if (handle) {
      RegionalFloraInstancer.hideSlot(handle.rockMesh, handle.rockIdx);
      RegionalFloraInstancer.hideSlot(handle.veinMesh, handle.veinIdx);
    }
  }

  constructor(scene: THREE.Scene, onDemGroundResnap?: () => void) {
    this.scene = scene;
    this.onDemGroundResnap = onDemGroundResnap ?? null;
    const activeRegion = getActiveRegion();
    this.quadtree = new QuadtreeTerrainSystem(scene, activeRegion);

    // Single batched regional water mesh (replaces up to 81 per-chunk water draw calls)
    const waterGeo = new THREE.PlaneGeometry(
      BATCHED_WATER_EXTENT,
      BATCHED_WATER_EXTENT,
      BATCHED_WATER_SEGS,
      BATCHED_WATER_SEGS
    );
    waterGeo.rotateX(-Math.PI / 2);
    const depthArr = new Float32Array(waterGeo.attributes.position.count);
    waterGeo.setAttribute('aDepth', new THREE.BufferAttribute(depthArr, 1));
    this.batchedWaterMesh = new THREE.Mesh(waterGeo, AssetCache.getWaterMaterial(activeRegion));
    this.batchedWaterMesh.name = 'BatchedWaterSurface';
    this.batchedWaterMesh.position.set(0, WATER_LEVEL, 0);
    AssetCache.waterOriginUniform.value.set(0, 0);
    this.batchedWaterMesh.frustumCulled = false;
    this.batchedWaterMesh.visible = false;
    this.scene.add(this.batchedWaterMesh);

    this.initFossilOutcropGeometries();
    BlockbenchBurrows.init(scene);
    // Immediately invalidate quadtree GPU textures, refresh CPU heightfields AND regenerate flora when DEM tiles finish decoding!
    this.unsubscribeDEM = RealTerrainDEM.onTileLoaded(() => {
      this.quadtree.invalidateDEMHeights();
      this.rebuildAllChunkHeightsAndFlora();
      this.onDemGroundResnap?.();
    });
  }

  public setOnDemGroundResnap(cb: () => void) {
    this.onDemGroundResnap = cb;
  }

  public updateCameraFrustum(camera: THREE.Camera) {
    if (getActiveRegion() === 'suncarved_canyons') return;
    this.quadtree.updateCameraFrustum(camera);
  }

  public getQuadtreeStats(): { activeLeaves: number; visibleLeaves: number } {
    if (getActiveRegion() === 'suncarved_canyons') {
      return { activeLeaves: 0, visibleLeaves: 0 };
    }
    return {
      activeLeaves: this.quadtree.activeLeafCount,
      visibleLeaves: this.quadtree.visibleLeafCount,
    };
  }

  public setQuadtreeVisible(visible: boolean) {
    this.quadtree.setVisible(visible);
  }

  // ==========================================
  // NATURAL BLOCKBENCH IRONSTONE ROCK + FACETED GLOWING AMBER VEINS (BoxGeometry ONLY)
  // ==========================================
  private initFossilOutcropGeometries() {
    const buildMergedBoxes = (
      specs: { size: [number, number, number]; pos: [number, number, number]; rot: [number, number, number] }[]
    ) => {
      const geos = specs.map((sp) => {
        const box = new THREE.BoxGeometry(sp.size[0], sp.size[1], sp.size[2]);
        const mat4 = new THREE.Matrix4().compose(
          new THREE.Vector3(sp.pos[0], sp.pos[1], sp.pos[2]),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(sp.rot[0], sp.rot[1], sp.rot[2])),
          new THREE.Vector3(1, 1, 1)
        );
        box.applyMatrix4(mat4);
        const nonIdx = box.toNonIndexed();
        box.dispose();
        return nonIdx;
      });

      let totalVerts = 0;
      geos.forEach((g) => { totalVerts += g.attributes.position.count; });

      const pos = new Float32Array(totalVerts * 3);
      const norm = new Float32Array(totalVerts * 3);
      const uvs = new Float32Array(totalVerts * 2);
      let offset = 0;

      for (const g of geos) {
        if (!g.attributes.normal) g.computeVertexNormals();
        const count = g.attributes.position.count;
        pos.set(g.attributes.position.array, offset * 3);
        norm.set(g.attributes.normal.array, offset * 3);
        if (g.attributes.uv) uvs.set(g.attributes.uv.array, offset * 2);
        offset += count;
        g.dispose();
      }

      const merged = new THREE.BufferGeometry();
      merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      merged.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
      merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      return merged;
    };

    this.ironstoneRockGeo = buildMergedBoxes([
      { size: [1.36, 0.56, 1.24], pos: [0, 0.14, 0], rot: [0.03, 0.25, -0.02] },
      { size: [0.94, 0.52, 0.82], pos: [-0.18, 0.48, 0.14], rot: [0.12, 0.62, -0.08] },
      { size: [0.76, 0.44, 0.72], pos: [0.28, 0.42, -0.18], rot: [-0.10, -0.45, 0.14] },
      { size: [0.64, 0.36, 0.56], pos: [0.04, 0.66, -0.06], rot: [0.08, 1.05, -0.12] },
      { size: [0.52, 0.30, 0.58], pos: [-0.42, 0.24, -0.28], rot: [-0.06, 0.35, 0.16] },
    ]);

    this.amberVeinGeo = buildMergedBoxes([
      { size: [0.58, 0.11, 0.14], pos: [-0.04, 0.54, 0.34], rot: [0.15, 0.42, 0.34] },
      { size: [0.16, 0.32, 0.16], pos: [0.14, 0.74, 0.08], rot: [0.22, 0.78, -0.24] },
      { size: [0.14, 0.26, 0.14], pos: [-0.26, 0.68, 0.22], rot: [-0.24, 0.35, 0.28] },
      { size: [0.46, 0.10, 0.13], pos: [0.36, 0.48, -0.04], rot: [-0.18, -0.52, -0.38] },
      { size: [0.15, 0.24, 0.13], pos: [0.44, 0.56, -0.24], rot: [0.28, 1.15, -0.22] },
      { size: [0.18, 0.16, 0.22], pos: [-0.48, 0.34, -0.14], rot: [0.32, -0.45, 0.42] },
      { size: [0.12, 0.22, 0.12], pos: [-0.08, 0.84, -0.10], rot: [-0.18, 0.6, -0.15] },
    ]);

    // Stellate crossed ikaite/glendonite pseudomorph crystal rosette (strict BoxGeometry)
    this.glendoniteClusterGeo = buildMergedBoxes([
      { size: [1.12, 0.34, 1.05], pos: [0, 0.14, 0], rot: [0.02, 0.2, 0.02] },
      { size: [0.22, 0.96, 0.22], pos: [0, 0.56, 0], rot: [0.12, 0.3, -0.10] },
      { size: [0.20, 0.84, 0.20], pos: [0.24, 0.46, 0.12], rot: [0.36, 0.7, -0.48] },
      { size: [0.20, 0.82, 0.20], pos: [-0.26, 0.44, -0.14], rot: [-0.38, 0.5, 0.46] },
      { size: [0.18, 0.76, 0.18], pos: [-0.14, 0.44, 0.28], rot: [0.44, -0.4, 0.24] },
      { size: [0.18, 0.78, 0.18], pos: [0.18, 0.46, -0.26], rot: [-0.46, -0.6, -0.22] },
    ]);

    // Sculpted NW Northern Territory Tidal Sandstone Sauropod Footprint Trackway Slab (strict BoxGeometry!)
    // Raised displaced mud-rim collars framing sunken oval pes & crescent manus track impressions
    this.sauropodTrackSlabGeo = buildMergedBoxes([
      // Broad flat bedded sandstone slab
      { size: [3.4, 0.24, 2.5], pos: [0, 0.08, 0], rot: [0, 0, 0] },
      // Secondary stepped coastal bedding edge
      { size: [2.8, 0.18, 2.05], pos: [0.12, 0.14, -0.06], rot: [0, 0.06, 0] },
      // Left Pes trackway displaced sandstone mud-rim collar (4 rim segments framing hollow footprint)
      { size: [0.82, 0.15, 0.18], pos: [-0.72, 0.26, 0.42], rot: [0, 0.12, 0] },
      { size: [0.82, 0.15, 0.18], pos: [-0.72, 0.26, -0.24], rot: [0, -0.08, 0] },
      { size: [0.18, 0.15, 0.72], pos: [-1.06, 0.26, 0.09], rot: [0, 0, 0] },
      { size: [0.18, 0.15, 0.72], pos: [-0.38, 0.26, 0.09], rot: [0, 0, 0] },
      // Three toe-claw push ridges at front of pes impression
      { size: [0.16, 0.12, 0.22], pos: [-0.92, 0.26, 0.56], rot: [0, 0.22, 0] },
      { size: [0.16, 0.12, 0.22], pos: [-0.72, 0.26, 0.60], rot: [0, 0, 0] },
      { size: [0.16, 0.12, 0.22], pos: [-0.52, 0.26, 0.54], rot: [0, -0.22, 0] },
      // Right staggered Pes/Manus stride pair pressed along slab
      { size: [0.76, 0.15, 0.16], pos: [0.78, 0.26, -0.02], rot: [0, -0.1, 0] },
      { size: [0.76, 0.15, 0.16], pos: [0.78, 0.26, -0.62], rot: [0, 0.08, 0] },
      { size: [0.16, 0.15, 0.66], pos: [0.46, 0.26, -0.32], rot: [0, 0, 0] },
      { size: [0.16, 0.15, 0.66], pos: [1.10, 0.26, -0.32], rot: [0, 0, 0] },
      // Smaller crescent Manus print ahead of right pes
      { size: [0.54, 0.13, 0.14], pos: [0.84, 0.25, 0.44], rot: [0, 0.14, 0] },
      { size: [0.14, 0.13, 0.34], pos: [0.60, 0.25, 0.28], rot: [0, 0.25, 0] },
      { size: [0.14, 0.13, 0.34], pos: [1.08, 0.25, 0.28], rot: [0, -0.25, 0] },
    ]);

    // Broome Sandstone Multi-Species Dinosaur Trackway Slab (WA · ~130 Ma, strict BoxGeometry!)
    // Preserves 3-toed Theropod, broad 3-toed Ornithopod, and rare Garbina Stegosaur 3-toed/hoofed impressions
    this.broomeMixedTrackSlabGeo = buildMergedBoxes([
      // Broad red Broome Sandstone tidal flagstone slab
      { size: [3.6, 0.22, 2.7], pos: [0, 0.08, 0], rot: [0, 0, 0] },
      { size: [3.1, 0.16, 2.25], pos: [-0.08, 0.14, 0.05], rot: [0, -0.05, 0] },
      // 1) Tridactyl Theropod 3-toed trackway mud-rim ridges (left-front)
      { size: [0.14, 0.13, 0.56], pos: [-1.05, 0.25, 0.42], rot: [0, 0.0, 0] },
      { size: [0.13, 0.13, 0.48], pos: [-1.24, 0.25, 0.32], rot: [0, 0.46, 0] },
      { size: [0.13, 0.13, 0.48], pos: [-0.86, 0.25, 0.32], rot: [0, -0.46, 0] },
      // 2) Broad rounded 3-toed Ornithopod footprint rim (center-back)
      { size: [0.58, 0.14, 0.18], pos: [-0.08, 0.25, -0.58], rot: [0, 0.08, 0] },
      { size: [0.22, 0.14, 0.38], pos: [-0.30, 0.25, -0.32], rot: [0, 0.34, 0] },
      { size: [0.22, 0.14, 0.44], pos: [-0.08, 0.25, -0.26], rot: [0, 0.0, 0] },
      { size: [0.22, 0.14, 0.38], pos: [0.14, 0.25, -0.32], rot: [0, -0.34, 0] },
      // 3) Rare Broome Stegosaur (Garbina) broad 3-toed hoofed pes + crescent manus (right)
      { size: [0.72, 0.15, 0.22], pos: [0.96, 0.26, 0.02], rot: [0, -0.06, 0] },
      { size: [0.22, 0.15, 0.34], pos: [0.70, 0.26, 0.30], rot: [0, 0.28, 0] },
      { size: [0.24, 0.15, 0.38], pos: [0.96, 0.26, 0.34], rot: [0, 0.0, 0] },
      { size: [0.22, 0.15, 0.34], pos: [1.22, 0.26, 0.28], rot: [0, -0.28, 0] },
      { size: [0.52, 0.13, 0.16], pos: [1.02, 0.25, 0.72], rot: [0, 0.12, 0] },
    ]);

    // Warm Broome Tropical Coral & Ammonite Reef Bed (strict BoxGeometry!)
    this.broomeCoralBedGeo = buildMergedBoxes([
      { size: [1.55, 0.28, 1.35], pos: [0, 0.12, 0], rot: [0, 0.2, 0] },
      { size: [0.34, 0.62, 0.34], pos: [-0.36, 0.42, 0.18], rot: [0.12, 0.4, -0.18] },
      { size: [0.28, 0.54, 0.28], pos: [0.28, 0.38, -0.24], rot: [-0.14, 0.6, 0.22] },
      { size: [0.52, 0.26, 0.52], pos: [0.14, 0.34, 0.28], rot: [0.04, 0.8, 0.06] },
      { size: [0.22, 0.44, 0.22], pos: [-0.18, 0.40, -0.34], rot: [-0.22, -0.3, -0.14] },
      { size: [0.24, 0.36, 0.24], pos: [0.46, 0.32, 0.14], rot: [0.18, 0.2, -0.24] },
    ]);

    // Zealandia Submerged Marine Fossil Bed (strict BoxGeometry!):
    // Giant Inoceramus clams, tapered Dimitobelus belemnites, coiled Rotularia tubes, Ostrea oysters & Dentalium tusk shells
    this.zealandiaMarineBedGeo = buildMergedBoxes([
      { size: [1.65, 0.32, 1.48], pos: [0, 0.14, 0], rot: [0.02, 0.22, -0.02] },
      { size: [1.18, 0.26, 1.04], pos: [-0.12, 0.34, 0.1], rot: [-0.04, -0.35, 0.05] },
      { size: [0.68, 0.14, 0.56], pos: [-0.26, 0.48, 0.14], rot: [0.18, 0.42, -0.22] },
      { size: [0.52, 0.12, 0.44], pos: [-0.22, 0.56, 0.12], rot: [0.24, 0.42, -0.28] },
      { size: [0.11, 0.11, 0.62], pos: [0.34, 0.44, 0.24], rot: [0.14, -0.58, 0.12] },
      { size: [0.09, 0.09, 0.52], pos: [0.46, 0.4, -0.06], rot: [-0.08, 0.84, 0.16] },
      { size: [0.28, 0.12, 0.12], pos: [0.04, 0.49, -0.28], rot: [0, 0.1, 0] },
      { size: [0.12, 0.12, 0.26], pos: [0.16, 0.49, -0.18], rot: [0, 0, 0] },
      { size: [0.24, 0.12, 0.1], pos: [0.04, 0.5, -0.08], rot: [0, -0.1, 0] },
      { size: [0.07, 0.07, 0.44], pos: [-0.46, 0.38, -0.28], rot: [0.28, 0.72, 0.1] },
      { size: [0.26, 0.18, 0.24], pos: [0.38, 0.46, -0.34], rot: [0.22, -0.3, -0.2] },
    ]);
  }

  /**
   * Builds and registers ONLY a compact 65x65 (~16.9 KB) Float32Array CPU heightfield
   * in RealTerrainDEM for explorer walking, creature grounding, and object placement.
   * Visual terrain is rendered on the GPU by QuadtreeTerrainSystem.
   */
  private buildCompactCPUHeightfield(
    chunkX: number,
    chunkZ: number,
    originX: number,
    originZ: number,
    segments = PHYSICS_GRID_SEGMENTS
  ): number {
    const rowStride = segments + 1;
    const half = CHUNK_SIZE * 0.5;
    const step = CHUNK_SIZE / segments;
    const heights = new Float32Array(rowStride * rowStride);
    let minHeight = 99999;

    for (let r = 0; r <= segments; r++) {
      const vz = Math.round((originZ - half + r * step) * 1000) / 1000;
      const rowOffset = r * rowStride;
      for (let c = 0; c <= segments; c++) {
        const vx = Math.round((originX - half + c * step) * 1000) / 1000;
        const h = RealTerrainDEM.getRawHeight(vx, vz);
        heights[rowOffset + c] = h;
        if (h < minHeight) minHeight = h;
      }
    }

    RealTerrainDEM.registerChunkHeightGrid({
      chunkX,
      chunkZ,
      originX,
      originZ,
      size: CHUNK_SIZE,
      segments,
      heights,
    });

    return minHeight;
  }

  private refreshBatchedWaterMesh(originX: number, originZ: number, forceRebuild: boolean) {
    const liveOffset = AssetCache.riverLevelOffsetUniform.value;
    if (
      !forceRebuild &&
      originX === this.batchedWaterOriginX &&
      originZ === this.batchedWaterOriginZ &&
      Math.abs(liveOffset - this.lastBatchedWaterOffset) <= 0.25
    ) {
      return;
    }

    this.batchedWaterOriginX = originX;
    this.batchedWaterOriginZ = originZ;
    this.lastBatchedWaterOffset = liveOffset;
    this.batchedWaterMesh.position.set(originX, WATER_LEVEL, originZ);
    AssetCache.waterOriginUniform.value.set(originX, originZ);

    const waterGeo = this.batchedWaterMesh.geometry as THREE.PlaneGeometry;
    const posAttr = waterGeo.attributes.position;
    const depthAttr = waterGeo.getAttribute('aDepth') as THREE.BufferAttribute;
    const depths = depthAttr.array as Float32Array;
    const region = getActiveRegion();
    const waterThreshold =
      region === 'cutler_permian' ? WATER_LEVEL + 0.65 : WATER_LEVEL + liveOffset - 0.05;
    let hasWater = false;

    for (let i = 0; i < posAttr.count; i++) {
      const vx = originX + posAttr.getX(i);
      const vz = originZ + posAttr.getZ(i);
      if (
        region === 'suncarved_canyons' ||
        (region === 'eromanga_winton' && !getEromangaSectorHasOceanAt(vx, vz))
      ) {
        depths[i] = -4.0;
        continue;
      }
      const bedY = RealTerrainDEM.getTerrainHeight(vx, vz);
      if (bedY < waterThreshold) hasWater = true;
      depths[i] = Math.max(-4.0, WATER_LEVEL - bedY);
    }

    depthAttr.needsUpdate = true;
    this.batchedWaterMesh.visible = hasWater;
  }

  /**
   * Cleanly disposes ONLY a chunk's flora InstancedMeshes, fossil outcrops, colliders & lifecycle nodes
   * (so they can be regenerated at fresh resolved Terrarium DEM heights without touching the terrain mesh).
   */
  private disposeChunkFloraOnly(chunk: Chunk) {
    CollisionSystem.unregisterChunk(chunk.key);
    FloraLifecycleSystem.unregisterChunk(chunk.key);
    TreeToppleSystem.unregisterChunk(chunk.key);
    BlockbenchBurrows.unregisterChunk(chunk.key);
    RegionalFloraInstancer.releaseChunk(chunk.key);

    for (let i = 0; i < chunk.instancedFoliage.length; i++) {
      const mesh = chunk.instancedFoliage[i];
      this.scene.remove(mesh);
      if (mesh.geometry && mesh.geometry.userData?.isShallowWindWrapper) {
        const baseYAttr = mesh.geometry.getAttribute('aBaseY');
        for (const attrName of Object.keys(mesh.geometry.attributes)) {
          if (attrName !== 'aBaseY') {
            mesh.geometry.deleteAttribute(attrName);
          }
        }
        mesh.geometry.setIndex(null);
        if (baseYAttr) {
          mesh.geometry.dispose();
        }
      }
      mesh.dispose();
    }
    chunk.instancedFoliage.length = 0;

    for (let i = 0; i < chunk.fossilNodes.length; i++) {
      const node = chunk.fossilNodes[i];
      this.activeFossilNodes.delete(node.id);
      this.fossilSlotHandles.delete(node.id);
      const obj = this.fossilMeshes.get(node.id);
      if (obj) {
        this.scene.remove(obj);
        this.fossilMeshes.delete(node.id);
      }
    }
    chunk.fossilNodes.length = 0;
    chunk.floraBuilt = false;
  }

  private buildChunkFloraNow(chunk: Chunk) {
    const originX = chunk.chunkX * CHUNK_SIZE;
    const originZ = chunk.chunkZ * CHUNK_SIZE;
    const chunkColliders: CircleCollider[] = [];
    const chunkFloraFootprints: FloraFootprint[] = [];

    this.populateChunkFlora(
      originX,
      originZ,
      chunk.instancedFoliage,
      chunk.fossilNodes,
      chunkColliders,
      chunkFloraFootprints,
      chunk.key
    );

    CollisionSystem.registerChunkColliders(chunk.key, chunkColliders);
    CollisionSystem.registerChunkFloraFootprints(chunk.key, chunkFloraFootprints);
    if (getActiveRegion() !== 'ediacaran_nilpena') {
      BlockbenchBurrows.populateChunkBurrows(chunk.key, originX, originZ, CHUNK_SIZE, chunkColliders);
    }
    chunk.floraBuilt = true;
  }

  /**
   * Immediately refreshes ALL active compact CPU heightfields, batched water depths, and flora
   * whenever a Terrarium DEM tile arrives or era/terrain heights update:
   * 1) Pass 1: Dispose / reset .count = 0 on ALL chunk flora, outcrops, burrows & instancers FIRST
   * 2) Pass 2: Rebuild ALL active chunk CPU Float32Array heightfields so terrain heights are finalized
   * 3) Pass 3: Re-scatter biome props sampling finalized getTerrainHeight(x, z), then refresh water
   */
  public rebuildAllChunkHeightsAndFlora() {
    // Pass 1: Clear every existing flora/prop/burrow InstancedMesh BEFORE rebuilding terrain
    for (const chunk of this.activeChunks.values()) {
      this.disposeChunkFloraOnly(chunk);
    }
    RegionalFloraInstancer.resetAll();

    // Pass 2: Finalize ALL chunk CPU heightfields first so border 5-point sampling never reads stale heights
    for (const chunk of this.activeChunks.values()) {
      const originX = chunk.chunkX * CHUNK_SIZE;
      const originZ = chunk.chunkZ * CHUNK_SIZE;
      chunk.minHeight = this.buildCompactCPUHeightfield(
        chunk.chunkX,
        chunk.chunkZ,
        originX,
        originZ,
        chunk.segments
      );
    }

    // Pass 3: Re-scatter new biome props AFTER the heightfield grid is 100% finalized
    for (const chunk of this.activeChunks.values()) {
      const originX = chunk.chunkX * CHUNK_SIZE;
      const originZ = chunk.chunkZ * CHUNK_SIZE;
      const half = CHUNK_SIZE * 0.5;
      const tilesReady = RealTerrainDEM.areTilesReadyForBounds(
        originX - half,
        originZ - half,
        originX + half,
        originZ + half
      );
      if (tilesReady) {
        this.buildChunkFloraNow(chunk);
      }
    }

    if (!Number.isNaN(this.batchedWaterOriginX) && !Number.isNaN(this.batchedWaterOriginZ)) {
      this.refreshBatchedWaterMesh(this.batchedWaterOriginX, this.batchedWaterOriginZ, true);
    }
  }

  // ==========================================
  // STREAMING UPDATE (GPU Quadtree + Compact 65x65 CPU Physics + Hysteresis + Budgeted Flora)
  // ==========================================
  public update(
    playerX: number,
    playerZ: number,
    currentTime: number,
    camera?: THREE.Camera | null,
    playerSpeedMs = 0
  ) {
    if (getActiveRegion() === 'suncarved_canyons') {
      this.quadtree.setVisible(false);
      this.batchedWaterMesh.visible = false;
      if (this.activeChunks.size > 0) {
        for (const chunk of this.activeChunks.values()) {
          this.disposeChunk(chunk);
        }
        this.activeChunks.clear();
      }
      this.activeCenterChunkX = Number.NaN;
      this.activeCenterChunkZ = Number.NaN;
      return;
    }

    const frameStartMs = performance.now();
    this.streamFrameCounter++;

    const rawChunkX = Math.floor((playerX + CHUNK_SIZE * 0.5) / CHUNK_SIZE);
    const rawChunkZ = Math.floor((playerZ + CHUNK_SIZE * 0.5) / CHUNK_SIZE);
    const isInitialOrTeleport =
      this.activeChunks.size === 0 ||
      Number.isNaN(this.activeCenterChunkX) ||
      Number.isNaN(this.activeCenterChunkZ) ||
      Math.abs(rawChunkX - this.activeCenterChunkX) > 2 ||
      Math.abs(rawChunkZ - this.activeCenterChunkZ) > 2;

    if (isInitialOrTeleport) {
      this.activeCenterChunkX = rawChunkX;
      this.activeCenterChunkZ = rawChunkZ;
    } else {
      const halfPlusHyst = CHUNK_SIZE * 0.5 + CHUNK_CENTER_HYSTERESIS_M;
      if (Math.abs(playerX - this.activeCenterChunkX * CHUNK_SIZE) > halfPlusHyst) {
        this.activeCenterChunkX = rawChunkX;
      }
      if (Math.abs(playerZ - this.activeCenterChunkZ * CHUNK_SIZE) > halfPlusHyst) {
        this.activeCenterChunkZ = rawChunkZ;
      }
    }

    const centerChunkX = this.activeCenterChunkX;
    const centerChunkZ = this.activeCenterChunkZ;

    RealTerrainDEM.prefetchAroundWorld(playerX, playerZ, 1000);
    this.quadtree.update(playerX, playerZ, camera);

    this.neededKeysSet.clear();
    this.missingChunksScratch.length = 0;
    this.floraPendingScratch.length = 0;

    for (let dx = -VIEW_RADIUS_CHUNKS; dx <= VIEW_RADIUS_CHUNKS; dx++) {
      for (let dz = -VIEW_RADIUS_CHUNKS; dz <= VIEW_RADIUS_CHUNKS; dz++) {
        const cx = centerChunkX + dx;
        const cz = centerChunkZ + dz;
        const key = `${cx}_${cz}`;
        this.neededKeysSet.add(key);

        const originX = cx * CHUNK_SIZE;
        const originZ = cz * CHUNK_SIZE;
        const ddx = originX - playerX;
        const ddz = originZ - playerZ;
        const distSq = ddx * ddx + ddz * ddz;

        const existing = this.activeChunks.get(key);
        if (!existing) {
          this.missingChunksScratch.push({ cx, cz, key, distSq });
        } else {
          existing.lastAccessed = currentTime;
          if (!existing.floraBuilt) {
            this.floraPendingScratch.push({ chunk: existing, distSq });
          }
        }
      }
    }

    let builtChunkCount = 0;
    let builtFloraCount = 0;

    if (this.missingChunksScratch.length > 0) {
      if (isInitialOrTeleport) {
        for (let i = 0; i < this.missingChunksScratch.length; i++) {
          const item = this.missingChunksScratch[i];
          this.buildChunk(item.cx, item.cz, item.key, currentTime, frameStartMs, true);
          builtChunkCount++;
        }
      } else {
        this.missingChunksScratch.sort((a, b) => a.distSq - b.distSq);
        // Streaming frame: build AT MOST 1 closest missing chunk heightfield within CPU budget
        const closest = this.missingChunksScratch[0];
        if (performance.now() - frameStartMs < CHUNK_STREAM_BUDGET_MS) {
          this.buildChunk(closest.cx, closest.cz, closest.key, currentTime, frameStartMs, false);
          builtChunkCount = 1;
        }
      }
    }

    // Defer minor/dense flora scatter so driving never stalls:
    // - On initial/teleport frames: build ready flora immediately
    // - On streaming frames: build at most 1 closest pending chunk's flora on idle frames within budget,
    //   and pace every 3rd frame while moving at high speed (> 12 m/s).
    const allowStreamingFlora =
      builtChunkCount === 0 &&
      (playerSpeedMs <= 12.0 || this.streamFrameCounter % 3 === 0) &&
      performance.now() - frameStartMs < CHUNK_STREAM_BUDGET_MS * 0.85;

    if (!isInitialOrTeleport && allowStreamingFlora && this.floraPendingScratch.length > 0) {
      this.floraPendingScratch.sort((a, b) => a.distSq - b.distSq);
      for (let i = 0; i < this.floraPendingScratch.length; i++) {
        const cand = this.floraPendingScratch[i].chunk;
        const originX = cand.chunkX * CHUNK_SIZE;
        const originZ = cand.chunkZ * CHUNK_SIZE;
        const half = CHUNK_SIZE * 0.5;
        const tilesReady = RealTerrainDEM.areTilesReadyForBounds(
          originX - half,
          originZ - half,
          originX + half,
          originZ + half
        );
        if (tilesReady || frameStartMs - cand.createdAtMs >= FLORA_DEM_WAIT_TIMEOUT_MS) {
          this.buildChunkFloraNow(cand);
          builtFloraCount = 1;
          break;
        }
      }
    }

    // Dispose out-of-range chunks (bounded per streaming frame to avoid multi-chunk GC spikes)
    this.disposeKeysScratch.length = 0;
    for (const key of this.activeChunks.keys()) {
      if (!this.neededKeysSet.has(key)) {
        this.disposeKeysScratch.push(key);
        if (!isInitialOrTeleport && this.disposeKeysScratch.length >= 3) break;
      }
    }
    for (let i = 0; i < this.disposeKeysScratch.length; i++) {
      const k = this.disposeKeysScratch[i];
      const chunk = this.activeChunks.get(k);
      if (chunk) {
        this.disposeChunk(chunk);
        this.activeChunks.delete(k);
      }
    }

    // Refresh batched water surface only on idle/initial frames within budget
    if (
      isInitialOrTeleport ||
      (builtChunkCount === 0 && builtFloraCount === 0 && performance.now() - frameStartMs < 1.2)
    ) {
      this.refreshBatchedWaterMesh(centerChunkX * CHUNK_SIZE, centerChunkZ * CHUNK_SIZE, false);
    }
  }

  private buildChunk(
    cx: number,
    cz: number,
    key: string,
    currentTime: number,
    nowMs: number,
    buildFloraImmediately = false
  ) {
    const originX = cx * CHUNK_SIZE;
    const originZ = cz * CHUNK_SIZE;

    const minHeight = this.buildCompactCPUHeightfield(
      cx,
      cz,
      originX,
      originZ,
      PHYSICS_GRID_SEGMENTS
    );

    const chunk: Chunk = {
      key,
      chunkX: cx,
      chunkZ: cz,
      segments: PHYSICS_GRID_SEGMENTS,
      minHeight,
      instancedFoliage: [],
      fossilNodes: [],
      floraBuilt: false,
      createdAtMs: nowMs,
      lastAccessed: currentTime,
    };

    this.activeChunks.set(key, chunk);

    if (buildFloraImmediately) {
      const half = CHUNK_SIZE * 0.5;
      if (RealTerrainDEM.areTilesReadyForBounds(originX - half, originZ - half, originX + half, originZ + half)) {
        this.buildChunkFloraNow(chunk);
      }
    }
  }

  private populateChunkFlora(
    originX: number,
    originZ: number,
    outFlora: THREE.InstancedMesh[],
    outFossils: FossilNode[],
    outColliders: CircleCollider[],
    outFloraFootprints: FloraFootprint[],
    chunkKey: string
  ) {
    const activeRegionEarly = getActiveRegion();
    // Ediacaran Nilpena (~555 Ma): Strictly Precambrian marine microbial-mat shelf — ZERO land plants or trees!
    if (activeRegionEarly !== 'ediacaran_nilpena') {
      FloraBiomeMapper.populateEcosystemFlora(
        originX,
        originZ,
        CHUNK_SIZE,
        this.scene,
        outFlora,
        outColliders,
        outFloraFootprints,
        chunkKey
      );
    }

    // Spawn Amber/Ironstone Fossil Outcrops ONLY on gentle canyon benches (slope < 0.30, above river)
    const candidates: [number, number][] = [
      [originX + CHUNK_SIZE * 0.15, originZ - CHUNK_SIZE * 0.15],
      [originX - CHUNK_SIZE * 0.2, originZ + CHUNK_SIZE * 0.2],
      [originX + CHUNK_SIZE * 0.25, originZ + CHUNK_SIZE * 0.1],
    ];

    const hash = Math.abs(Math.sin(originX * 12.9898 + originZ * 78.233) * 43758.5453) % 1;
    const activeRegion = getActiveRegion();
    const eraSpecWorld = getEraWorldSpec(activeRegion);
    const isPermian = activeRegion === 'cutler_permian';
    const isIceAge = activeRegion === 'pleistocene_ice_age';
    const isKemKem = activeRegion === 'kem_kem';

    // NW Western Australia (Broome Sandstone, z < -300): Dense Sauropod + Theropod + Ornithopod + rare Stegosaur Trackways & Warm Tropical Coral Beds!
    if (activeRegion === 'eromanga_winton' && originX < -2150 && originZ < -300) {
      const sauroMatrices: THREE.Matrix4[] = [];
      const mixedMatrices: THREE.Matrix4[] = [];
      const coralMatrices: THREE.Matrix4[] = [];
      const dummy = this._trackDummy;
      const strideYaw = 0.45 + (hash - 0.5) * 0.85;
      const dirX = Math.sin(strideYaw);
      const dirZ = Math.cos(strideYaw);
      for (let s = 0; s < 6; s++) {
        const tx = originX - 16 + dirX * (s * 5.8) + (s % 2 === 0 ? -1.6 : 1.6);
        const tz = originZ - 14 + dirZ * (s * 5.8);
        if (eraSpecWorld.spawnCamps.some((c) => Math.hypot(tx - c.worldX, tz - c.worldZ) < 18.0)) continue;
        const tg = RealTerrainDEM.sampleFivePointGround(tx, tz, 1.45);
        if (tg.maxSlope <= 0.21 && tg.minEdgeY > WATER_LEVEL + 0.08 && tg.minEdgeY < WATER_LEVEL + 7.8) {
          dummy.position.set(tx, tg.minEdgeY - 0.08, tz);
          dummy.rotation.set(0, strideYaw + (s % 2 === 0 ? 0.06 : -0.06), 0);
          const sc = 0.94 + ((hash * (s + 5) * 1.7) % 0.34);
          dummy.scale.set(sc, 1.0, sc);
          dummy.updateMatrix();
          if (s % 2 === 0) {
            mixedMatrices.push(dummy.matrix.clone());
          } else {
            sauroMatrices.push(dummy.matrix.clone());
          }
        } else if (tg.centerY < WATER_LEVEL - 0.25 && tg.centerY > WATER_LEVEL - 2.9 && tg.maxSlope <= 0.28) {
          dummy.position.set(tx, tg.centerY - 0.05, tz);
          dummy.rotation.set(0, strideYaw + s * 1.1, 0);
          const sc = 0.85 + ((hash * (s + 2) * 2.1) % 0.65);
          dummy.scale.set(sc, sc * 0.95, sc);
          dummy.updateMatrix();
          coralMatrices.push(dummy.matrix.clone());
        }
      }
      if (mixedMatrices.length > 0) {
        const broomeMat = AssetCache.getPixelPaintMaterial('#b95a36', 0.86, 0.04);
        RegionalFloraInstancer.allocateChunkBatch(
          chunkKey,
          this.scene,
          this.broomeMixedTrackSlabGeo,
          broomeMat,
          { castShadow: false, receiveShadow: true, useWindBaseY: false },
          mixedMatrices
        );
      }
      if (sauroMatrices.length > 0) {
        const broomeSauroMat = AssetCache.getPixelPaintMaterial('#c4683e', 0.86, 0.04);
        RegionalFloraInstancer.allocateChunkBatch(
          chunkKey,
          this.scene,
          this.sauropodTrackSlabGeo,
          broomeSauroMat,
          { castShadow: false, receiveShadow: true, useWindBaseY: false },
          sauroMatrices
        );
      }
      if (coralMatrices.length > 0) {
        const coralMat = AssetCache.getPixelPaintMaterial('#e6825c', 0.72, 0.08);
        RegionalFloraInstancer.allocateChunkBatch(
          chunkKey,
          this.scene,
          this.broomeCoralBedGeo,
          coralMat,
          { castShadow: false, receiveShadow: true, useWindBaseY: false },
          coralMatrices
        );
      }
    } else if (activeRegion === 'eromanga_winton' && originX >= -2150 && originX < -220 && originZ < -180) {
      // NW Northern Territory: Sculpted Sauropod Footprint Trackway Slabs pressed along flat tidal sandstone flats
      const trackMatrices: THREE.Matrix4[] = [];
      const dummy = this._trackDummy;
      const strideYaw = 0.62 + (hash - 0.5) * 0.55;
      const dirX = Math.sin(strideYaw);
      const dirZ = Math.cos(strideYaw);
      for (let s = 0; s < 4; s++) {
        const tx = originX - 10 + dirX * (s * 6.8) + (s % 2 === 0 ? -1.4 : 1.4);
        const tz = originZ - 10 + dirZ * (s * 6.8);
        if (eraSpecWorld.spawnCamps.some((c) => Math.hypot(tx - c.worldX, tz - c.worldZ) < 18.0)) continue;
        const tg = RealTerrainDEM.sampleFivePointGround(tx, tz, 1.45);
        if (tg.maxSlope <= 0.19 && tg.minEdgeY > WATER_LEVEL + 0.12 && tg.minEdgeY < WATER_LEVEL + 6.5) {
          dummy.position.set(tx, tg.minEdgeY - 0.08, tz);
          dummy.rotation.set(0, strideYaw + (s % 2 === 0 ? 0.04 : -0.04), 0);
          const sc = 0.92 + ((hash * (s + 3) * 1.7) % 0.32);
          dummy.scale.set(sc, 1.0, sc);
          dummy.updateMatrix();
          trackMatrices.push(dummy.matrix.clone());
        }
      }
      if (trackMatrices.length > 0) {
        const trackMat = AssetCache.getPixelPaintMaterial('#b98c58', 0.88, 0.04);
        RegionalFloraInstancer.allocateChunkBatch(
          chunkKey,
          this.scene,
          this.sauropodTrackSlabGeo,
          trackMat,
          { castShadow: false, receiveShadow: true, useWindBaseY: false },
          trackMatrices
        );
      }
    } else if (activeRegion === 'zealandia' && getZealandiaSlice() === 'nz_late_cretaceous') {
      // Zealandia submerged Kahuitara Tuff volcanic reef beds & giant Inoceramus/Ostrea seabed clusters
      const reefMatrices: THREE.Matrix4[] = [];
      const dummy = this._trackDummy;
      for (let s = 0; s < 5; s++) {
        const rx = originX + ((Math.sin(originX * 0.13 + s * 2.1) * 0.5) * (CHUNK_SIZE - 14));
        const rz = originZ + ((Math.cos(originZ * 0.17 + s * 3.4) * 0.5) * (CHUNK_SIZE - 14));
        const tg = RealTerrainDEM.sampleFivePointGround(rx, rz, 1.2);
        if (tg.centerY < WATER_LEVEL - 1.0 && tg.centerY > WATER_LEVEL - 13.5 && tg.maxSlope <= 0.34) {
          dummy.position.set(rx, tg.centerY - 0.12, rz);
          dummy.rotation.set(0, hash * Math.PI * 2 + s * 1.3, 0);
          const sc = 0.85 + ((hash * (s + 3) * 1.9) % 0.65);
          dummy.scale.set(sc, sc * 0.92, sc);
          dummy.updateMatrix();
          reefMatrices.push(dummy.matrix.clone());
        }
      }
      if (reefMatrices.length > 0) {
        const zSector = classifyZealandiaSector(originX, originZ);
        const reefMat = AssetCache.getPixelPaintMaterial(
          zSector === 'kahuitara_reef' ? '#565d75' : '#4a6b6e',
          0.78,
          0.08
        );
        RegionalFloraInstancer.allocateChunkBatch(
          chunkKey,
          this.scene,
          this.zealandiaMarineBedGeo,
          reefMat,
          { castShadow: false, receiveShadow: true, useWindBaseY: false },
          reefMatrices
        );
      }
    } else if (activeRegion === 'solomon_islands') {
      // Solomon Pelagic Sea volcanic plateau (Malaita pillow basalt ridges, hydrothermal vents,
      // foraminiferal ooze, radiolarian chert & OAE1a black shale) is rendered non-grid by SolomonPelagicEcology.
    }

    if (hash > (activeRegion === 'zealandia' ? 0.72 : activeRegion === 'solomon_islands' ? 0.78 : 0.62)) return;

    const isZealandia = activeRegion === 'zealandia';
    const zealandiaSlice = isZealandia ? getZealandiaSlice() : null;
    const isSolomon = activeRegion === 'solomon_islands';

    for (const [nodeX, nodeZ] of candidates) {
      if (Math.hypot(nodeX, nodeZ) < 22.0) continue;
      if (eraSpecWorld.spawnCamps.some((c) => Math.hypot(nodeX - c.worldX, nodeZ - c.worldZ) < 16.0)) continue;
      const g = RealTerrainDEM.sampleFivePointGround(nodeX, nodeZ, 0.72);
      const y = g.centerY;
      const minEdgeY = g.minEdgeY;
      const minWaterClearance = activeRegion === 'eromanga_winton' ? 0.35 : 1.8;
      const auNodeState = activeRegion === 'eromanga_winton' ? classifyEromangaState(nodeX, nodeZ) : null;
      const isPngShelf = auNodeState === 'png';
      const validPngShelfDepth =
        isPngShelf && minEdgeY > WATER_LEVEL - 17.5 && minEdgeY <= WATER_LEVEL + 2.4;
      const isCoastalWaOrMaryboroughOutcrop =
        activeRegion === 'eromanga_winton' &&
        (auNodeState === 'wa' ||
          (auNodeState === 'qld' && classifyQldSubBasin(nodeX, nodeZ) === 'maryborough')) &&
        minEdgeY > WATER_LEVEL - 14.5 &&
        minEdgeY <= WATER_LEVEL + 2.5;
      const validZealandiaDepth =
        isZealandia &&
        (zealandiaSlice === 'nc_reemergence_30ma'
          ? minEdgeY > WATER_LEVEL + 0.85
          : zealandiaSlice === 'nc_submerged_75ma'
            ? minEdgeY > WATER_LEVEL - 25.0 && minEdgeY < WATER_LEVEL - 3.0
            : minEdgeY > WATER_LEVEL - 15.5 && minEdgeY <= WATER_LEVEL + 2.5);
      const validSolomonDepth =
        isSolomon && minEdgeY > WATER_LEVEL - 28.0 && minEdgeY < WATER_LEVEL - 2.5;
      const isEdiacaran = activeRegion === 'ediacaran_nilpena';
      const validEdiacaranDepth =
        isEdiacaran && minEdgeY > WATER_LEVEL - 20.0 && minEdgeY < WATER_LEVEL + 1.5;
      const isCoastalMarineSeafloorRegion =
        activeRegion === 'wa_gingin_miria' ||
        activeRegion === 'tasman_rift_92ma' ||
        activeRegion === 'antarctica_james_ross';
      const validCoastalMarineDepth =
        isCoastalMarineSeafloorRegion &&
        minEdgeY > WATER_LEVEL - 16.5;
      const effOutcropWaterY = Math.max(WATER_LEVEL, AquaticBoundaryAI.getEffectiveWaterLevelAt(nodeX, nodeZ));
      if (
        g.maxSlope <= 0.28 &&
        (validSolomonDepth ||
          validEdiacaranDepth ||
          validZealandiaDepth ||
          validPngShelfDepth ||
          isCoastalWaOrMaryboroughOutcrop ||
          validCoastalMarineDepth ||
          (!isSolomon && !isEdiacaran && !isZealandia && !isPngShelf && !isCoastalMarineSeafloorRegion && minEdgeY > effOutcropWaterY + minWaterClearance))
      ) {
        const nodeId = `fossil_${chunkKey}`;
        let fNode: FossilNode;
        let rockMat: THREE.Material;
        let veinMat: THREE.Material;

        if (isKemKem) {
          const kemZoneId = classifyKemKemZone(nodeX, nodeZ, g.elevationASL);
          const zoneSpec = KEM_KEM_ZONE_BY_ID[kemZoneId];
          const zoneSpeciesMap: Record<typeof kemZoneId, string> = {
            taouz_oasis_flats: 'rebbachisaurus',
            gara_sbaa_delta: 'onchopristis',
            hamada_red_cliffs: 'carcharodontosaurus',
            tethys_delta_mouth: 'spinosaurus',
          };
          fNode = {
            id: nodeId,
            x: nodeX,
            z: nodeZ,
            y: y + 0.1,
            rewardSpeciesId: zoneSpeciesMap[kemZoneId],
            rewardXP: zoneSpec.specimenXP,
            excavated: false,
            strataDepth: `${Math.round(g.elevationASL)}m ASL · ${zoneSpec.ageLabel}`,
            fossilName: zoneSpec.specimenName,
            kemKemZoneId: kemZoneId,
            specimenName: zoneSpec.specimenName,
            specimenDescription: zoneSpec.specimenDescription,
          };
          if (kemZoneId === 'gara_sbaa_delta') {
            rockMat = AssetCache.getKemKemSawfishOutcropMaterial();
            veinMat = AssetCache.getCalciteFossilMaterial();
          } else {
            rockMat = AssetCache.getKemKemHamadaOutcropMaterial();
            veinMat = AssetCache.getAmberFossilMaterial();
          }
        } else if (eraSpecWorld.terrainMode === 'paleo_dem') {
          let outcrop =
            eraSpecWorld.outcrops.length > 0
              ? eraSpecWorld.outcrops[Math.floor(hash * eraSpecWorld.outcrops.length * 7.0) % eraSpecWorld.outcrops.length]
              : {
                  id: `${activeRegion}_outcrop`,
                  name: `${eraSpecWorld.shortName} Fossil Matrix`,
                  strataLabel: eraSpecWorld.ageMaLabel,
                  description: eraSpecWorld.paleoReconstructionNote,
                  xp: 205,
                  x: 0,
                  z: 0,
                  hexColor: eraSpecWorld.shader.rockA,
                };
          if (activeRegion === 'eromanga_winton' && eraSpecWorld.outcrops.length >= 8) {
            const auState = classifyEromangaState(nodeX, nodeZ);
            const byId = (id: string) => eraSpecWorld.outcrops.find((o) => o.id === id) ?? eraSpecWorld.outcrops[0];
            const isTidalFlat = minEdgeY <= WATER_LEVEL + 3.2;
            if (auState === 'png') {
              const pngSec = classifyPngSubSector(nodeX, nodeZ);
              outcrop =
                pngSec === 'wahgi_slope'
                  ? byId('wahgi_foraminifera_matrix')
                  : pngSec === 'mullens_wapenamanda'
                    ? byId('mullens_echinoid_bivalve_bed')
                    : byId('ieru_chim_ammonite_matrix');
            } else if (auState === 'wa') {
              const waSub = classifyWaSubBasin(nodeX, nodeZ);
              outcrop =
                waSub === 'perth'
                  ? byId('gingin_chalk_bed')
                  : waSub === 'carnarvon'
                    ? byId('carnarvon_birdrong_matrix')
                    : byId('broome_tropical_marine_slab');
            } else if (auState === 'nt') {
              outcrop = byId('darwin_fish_slab');
            } else if (auState === 'sa') {
              outcrop = isTidalFlat || hash < 0.42 ? byId('glendonite_cluster') : byId('coober_pedy_opal_matrix');
            } else if (auState === 'nsw') {
              outcrop = byId('lightning_ridge_black_opal');
            } else if (auState === 'vic') {
              outcrop = byId('wonthaggi_polar_rift_matrix');
            } else if (auState === 'tas') {
              outcrop = nodeZ < 3390 && hash < 0.55 ? byId('tamar_dolerite_rift_bed') : byId('tasmanian_pollen_leaf_matrix');
            } else {
              const qldSub = classifyQldSubBasin(nodeX, nodeZ);
              if (qldSub === 'maryborough') {
                outcrop = byId('maryborough_coal_decapod_bed');
              } else if (qldSub === 'laura_cape_york') {
                outcrop = hash < 0.5 ? byId('maryborough_coal_decapod_bed') : byId('toolebuc_opal_matrix');
              } else {
                outcrop = isTidalFlat && hash < 0.28 ? byId('glendonite_cluster') : byId('toolebuc_opal_matrix');
              }
            }
          }
          if (activeRegion === 'zealandia' && eraSpecWorld.outcrops.length >= 4) {
            const zSlice = getZealandiaSlice();
            const zSec = classifyZealandiaSector(nodeX, nodeZ, zSlice);
            const byId = (id: string) => eraSpecWorld.outcrops.find((o) => o.id === id) ?? eraSpecWorld.outcrops[0];
            if (zSlice === 'nc_reemergence_30ma') {
              outcrop = byId('nc_reemergence_flora_matrix');
            } else if (zSec === 'kahuitara_reef') {
              outcrop = byId('kahuitara_tuff_reef');
            } else if (zSec === 'okarahia_shelf') {
              outcrop = byId('okarahia_sandstone_shelf');
            } else {
              outcrop = byId('conway_marine_bed');
            }
          }
          if (activeRegion === 'solomon_islands' && eraSpecWorld.outcrops.length >= 4) {
            const solTerrane = classifySolomonTerrane(nodeX, nodeZ);
            const byId = (id: string) => eraSpecWorld.outcrops.find((o) => o.id === id) ?? eraSpecWorld.outcrops[0];
            if (solTerrane === 'ontong_java_plateau') {
              outcrop = hash < 0.55 ? byId('malaita_radiolarian_mudstone') : byId('solomon_chert_limestone');
            } else if (solTerrane === 'south_solomon_morb') {
              outcrop = hash < 0.5 ? byId('south_solomon_morb_pillow') : byId('solomon_chert_limestone');
            } else {
              outcrop = byId('makira_tuffaceous_bed');
            }
          }
          const speciesPool =
            eraSpecWorld.nativeSpeciesIds.length > 0 ? eraSpecWorld.nativeSpeciesIds : ['triceratops'];
          let rewardSpeciesId = speciesPool[Math.floor(hash * 97) % speciesPool.length];
          if (activeRegion === 'eromanga_winton') {
            const outcropSpeciesMap: Record<string, string[]> = {
              wahgi_foraminifera_matrix: ['chimbuites_ammonite', 'png_belemnite', 'foraminifera_cluster', 'radiolarian_bloom'],
              ieru_chim_ammonite_matrix: ['chimbuites_ammonite', 'turonian_ammonite', 'png_belemnite', 'rudist_bivalve'],
              mullens_echinoid_bivalve_bed: ['holaster_urchin', 'lamellibranch_bivalve', 'rudist_bivalve', 'png_shelf_fish'],
              broome_tropical_marine_slab: ['broome_stegosaur', 'eromanga_ammonite', 'rudist_bivalve', 'diamantinasaurus'],
              carnarvon_birdrong_matrix: ['platypterygius', 'umoonasaurus', 'eromanga_ammonite', 'png_belemnite', 'radiolarian_bloom'],
              gingin_chalk_bed: ['inoceramus_clam', 'coccolithophore_bloom', 'umoonasaurus', 'kronosaurus'],
              maryborough_coal_decapod_bed: ['hoploparia_lobster', 'inoceramus_clam', 'lamellibranch_bivalve', 'diamantinasaurus'],
              darwin_fish_slab: ['eromanga_ammonite', 'diamantinasaurus', 'haliskia'],
              toolebuc_opal_matrix: ['kronosaurus', 'platypterygius', 'tenuicruris'],
              glendonite_cluster: ['umoonasaurus', 'eromanga_ammonite', 'platypterygius'],
              coober_pedy_opal_matrix: ['umoonasaurus', 'eromanga_ammonite', 'platypterygius'],
              lightning_ridge_black_opal: ['fostoria', 'weewarrasaurus', 'lightning_claw', 'steropodon', 'minmi'],
              wonthaggi_polar_rift_matrix: ['leaellynasaura', 'qantassaurus', 'timimus', 'koolasuchus', 'strzelecki_megaraptorid'],
              tasmanian_pollen_leaf_matrix: ['leaellynasaura', 'qantassaurus'],
              tamar_dolerite_rift_bed: ['leaellynasaura', 'koolasuchus'],
            };
            const pool = outcropSpeciesMap[outcrop.id];
            if (pool && pool.length > 0) {
              rewardSpeciesId = pool[Math.floor(hash * 53) % pool.length];
            }
          } else if (activeRegion === 'zealandia') {
            const zOutcropSpeciesMap: Record<string, string[]> = {
              conway_marine_bed: ['taniwhasaurus', 'alexandronectes', 'eromanga_ammonite'],
              okarahia_sandstone_shelf: ['alexandronectes', 'taniwhasaurus', 'moanasaurus'],
              kahuitara_tuff_reef: ['moanasaurus', 'taniwhasaurus', 'mangahouanga_pterosaur'],
              nc_reemergence_flora_matrix: ['eromanga_ammonite'],
            };
            const pool = zOutcropSpeciesMap[outcrop.id];
            if (pool && pool.length > 0) {
              rewardSpeciesId = pool[Math.floor(hash * 41) % pool.length];
            }
          } else if (activeRegion === 'solomon_islands') {
            const solOutcropSpeciesMap: Record<string, string[]> = {
              malaita_radiolarian_mudstone: ['radiolarian_bloom', 'diatom_silicoflagellate', 'chimbuites_ammonite'],
              solomon_chert_limestone: ['coccolithophore_bloom', 'foraminifera_cluster', 'chimbuites_ammonite'],
              makira_tuffaceous_bed: ['diatom_silicoflagellate', 'radiolarian_bloom', 'turonian_ammonite'],
              south_solomon_morb_pillow: ['foraminifera_cluster', 'coccolithophore_bloom', 'png_shelf_fish'],
            };
            const pool = solOutcropSpeciesMap[outcrop.id];
            if (pool && pool.length > 0) {
              rewardSpeciesId = pool[Math.floor(hash * 43) % pool.length];
            }
          } else if (
            activeRegion === 'patagonia_neuquen' ||
            activeRegion === 'antarctica_james_ross' ||
            activeRegion === 'wa_gingin_miria' ||
            activeRegion === 'tasman_rift_92ma' ||
            activeRegion === 'north_panthalassa_beringia'
          ) {
            const newCretaceousOutcropMap: Record<string, string[]> = {
              patagonia_huincul_bonebed: ['argentinosaurus', 'giganotosaurus', 'araripesuchus'],
              candeleros_buitrera_sandstone: ['buitreraptor', 'giganotosaurus', 'araripesuchus'],
              antarctica_snow_hill_bed: ['imperobator', 'trinisaura', 'vegavis', 'kaikaifilu', 'eromanga_ammonite'],
              santa_marta_nothofagus_bed: ['antarctopelta', 'trinisaura', 'alexandronectes'],
              wa_miria_marl_bed: ['miria_ammonite', 'inoceramus_clam', 'platypterygius', 'kronosaurus'],
              gingin_greensand_bed: ['coccolithophore_bloom', 'inoceramus_clam', 'png_belemnite', 'umoonasaurus'],
              tasman_rift_basalt_bed: ['taniwhasaurus', 'rudist_bivalve', 'png_belemnite', 'mangahouanga_pterosaur'],
              lord_howe_shelf_matrix: ['alexandronectes', 'platypterygius', 'eromanga_ammonite', 'png_shelf_fish'],
              beringia_prince_creek_bed: ['pachyrhinosaurus_perotorum', 'nanuqsaurus', 'ugrunaaluk', 'multituberculate'],
              nanushuk_panthalassa_matrix: ['hesperornis', 'eromanga_ammonite', 'png_shelf_fish', 'ugrunaaluk'],
            };
            const pool = newCretaceousOutcropMap[outcrop.id];
            if (pool && pool.length > 0) {
              rewardSpeciesId = pool[Math.floor(hash * 47) % pool.length];
            }
          }
          fNode = {
            id: nodeId,
            x: nodeX,
            z: nodeZ,
            y: y + 0.1,
            rewardSpeciesId,
            rewardXP: outcrop.xp,
            excavated: false,
            strataDepth: `${Math.round(g.elevationASL)}m ASL · ${outcrop.strataLabel}`,
            fossilName: outcrop.name,
            specimenName: outcrop.name,
            specimenDescription: outcrop.description,
          };
          // When 66.0 Ma K-Pg Boundary Event is active at an end-Cretaceous site, surface scannable grey-rust Iridium Clay Horizon outcrops!
          if (KPG_END_CRETACEOUS_REGIONS.has(activeRegion) && getKpgAshCoalEnabled() && hash < 0.34) {
            fNode.fossilName = '66.0 Ma K–Pg Iridium Clay Horizon';
            fNode.specimenName = '66.0 Ma K–Pg Iridium Clay Horizon';
            fNode.specimenDescription =
              'Thin grey-rust impact ejecta clay layer enriched in extraterrestrial iridium, shocked quartz, and glassy golden microtektite spherules marking the end-Cretaceous Chicxulub boundary.';
            fNode.strataDepth = `${Math.round(g.elevationASL)}m ASL · 66.0 Ma K–Pg Boundary`;
            fNode.rewardXP = Math.max(fNode.rewardXP, 310);
          }
          const isOpalOutcrop =
            outcrop.id === 'glendonite_cluster' ||
            outcrop.id === 'toolebuc_opal_matrix' ||
            outcrop.id === 'coober_pedy_opal_matrix' ||
            outcrop.id === 'lightning_ridge_black_opal';
          const isZealandiaMarineOutcrop =
            outcrop.id === 'conway_marine_bed' ||
            outcrop.id === 'okarahia_sandstone_shelf' ||
            outcrop.id === 'kahuitara_tuff_reef' ||
            outcrop.id === 'malaita_radiolarian_mudstone' ||
            outcrop.id === 'solomon_chert_limestone' ||
            outcrop.id === 'makira_tuffaceous_bed' ||
            outcrop.id === 'south_solomon_morb_pillow' ||
            outcrop.id === 'wa_miria_marl_bed' ||
            outcrop.id === 'gingin_greensand_bed' ||
            outcrop.id === 'tasman_rift_basalt_bed' ||
            outcrop.id === 'lord_howe_shelf_matrix';
          rockMat = AssetCache.getPixelPaintMaterial(
            outcrop.hexColor || eraSpecWorld.shader.rockA,
            isOpalOutcrop ? 0.44 : isZealandiaMarineOutcrop ? 0.68 : 0.88,
            isOpalOutcrop ? 0.24 : isZealandiaMarineOutcrop ? 0.12 : 0.05
          );
          veinMat =
            isOpalOutcrop ||
            isZealandiaMarineOutcrop ||
            outcrop.id === 'darwin_fish_slab' ||
            eraSpecWorld.eraCategory === 'CENOZOIC' ||
            eraSpecWorld.eraCategory === 'JURASSIC'
              ? AssetCache.getCalciteFossilMaterial()
              : eraSpecWorld.eraCategory === 'TRIASSIC' || eraSpecWorld.eraCategory === 'PERMIAN'
                ? AssetCache.getPyriteFossilMaterial()
                : AssetCache.getAmberFossilMaterial();
        } else if (isIceAge) {
          const iceZoneId = classifyIceAgeZone(nodeX, nodeZ, g.elevationASL);
          const zoneSpec = ICE_AGE_ZONE_BY_ID[iceZoneId];
          const zoneSpeciesMap: Record<typeof iceZoneId, string> = {
            wallys_beach_flats: 'ice_age_horse',
            mammoth_steppe: 'woolly_mammoth',
            boreal_kettle_ponds: 'helmeted_muskox',
            laurentide_glacier: 'short_faced_bear',
          };
          fNode = {
            id: nodeId,
            x: nodeX,
            z: nodeZ,
            y: y + 0.1,
            rewardSpeciesId: zoneSpeciesMap[iceZoneId],
            rewardXP: zoneSpec.specimenXP,
            excavated: false,
            strataDepth: `${Math.round(g.elevationASL)}m ASL · ${zoneSpec.ageLabel}`,
            fossilName: `${zoneSpec.shortName} Sample Site`,
            iceAgeZoneId: iceZoneId,
            specimenName: zoneSpec.specimenName,
            specimenDescription: zoneSpec.specimenDescription,
          };
          if (iceZoneId === 'laurentide_glacier') {
            rockMat = AssetCache.getGlacialIceOutcropMaterial();
            veinMat = AssetCache.getCalciteFossilMaterial();
          } else {
            rockMat = AssetCache.getGlacialLoessOutcropMaterial();
            veinMat = AssetCache.getCalciteFossilMaterial();
          }
        } else if (isPermian) {
          const permEraId = classifyCutlerStrataEra(nodeX, nodeZ, g.elevationASL);
          const eraSpec = PERMIAN_STRATA_BY_ID[permEraId];
          const eraSpeciesMap: Record<typeof permEraId, string> = {
            honaker_trail: 'arthropleura',
            halgaito: 'orthacanthus',
            cedar_mesa: 'edaphosaurus',
            organ_rock: 'dimetrodon',
            kaibab_white_rim: 'diplocaulus',
            pangaean_bayou: 'bageherpeton',
            end_permian_252: 'seymouria',
            moenkopi_triassic: 'arizonasaurus',
          };
          fNode = {
            id: nodeId,
            x: nodeX,
            z: nodeZ,
            y: y + 0.1,
            rewardSpeciesId: eraSpeciesMap[permEraId],
            rewardXP: eraSpec.specimenXP,
            excavated: false,
            strataDepth: `${Math.round(g.elevationASL)}m ASL · ${eraSpec.ageLabel}`,
            fossilName: `${eraSpec.shortName} Fossil Outcrop`,
            permianEraId: permEraId,
            specimenName: eraSpec.specimenName,
            specimenDescription: eraSpec.specimenDescription,
          };

          if (permEraId === 'honaker_trail') {
            rockMat = AssetCache.getHonakerLimestoneOutcropMaterial();
            veinMat = AssetCache.getCalciteFossilMaterial();
          } else if (permEraId === 'kaibab_white_rim') {
            rockMat = AssetCache.getWhiteRimOutcropMaterial();
            veinMat = AssetCache.getCalciteFossilMaterial();
          } else if (permEraId === 'pangaean_bayou') {
            rockMat = AssetCache.getBayouSiltstoneOutcropMaterial();
            veinMat = AssetCache.getCalciteFossilMaterial();
          } else if (permEraId === 'end_permian_252') {
            rockMat = AssetCache.getEndPermianOutcropMaterial();
            veinMat = AssetCache.getPyriteFossilMaterial();
          } else if (permEraId === 'moenkopi_triassic') {
            rockMat = AssetCache.getMoenkopiRippleOutcropMaterial();
            veinMat = AssetCache.getCalciteFossilMaterial();
          } else {
            rockMat = AssetCache.getRedBedOutcropMaterial();
            veinMat = AssetCache.getCalciteFossilMaterial();
          }
        } else {
          const albertaEraId = classifyAlbertaStrataEra(nodeX, nodeZ, g.elevationASL);
          const eraSpec = ALBERTA_STRATA_BY_ID[albertaEraId];
          const eraSpeciesMap: Record<typeof albertaEraId, string> = {
            clearwater: 'borealopelta',
            milk_river: 'acrotholus',
            oldman: 'chasmosaurus',
            dinosaur_park: 'parasaurolophus',
            bearpaw: 'mosasaurus',
            horseshoe_canyon: 'albertosaurus',
            scollard_kpg: 'parectypodus',
          };
          fNode = {
            id: nodeId,
            x: nodeX,
            z: nodeZ,
            y: y + 0.1,
            rewardSpeciesId: eraSpeciesMap[albertaEraId],
            rewardXP: eraSpec.specimenXP,
            excavated: false,
            strataDepth: `${Math.round(g.elevationASL)}m ASL · ${eraSpec.ageLabel}`,
            fossilName: `${eraSpec.shortName} Outcrop`,
            albertaEraId: albertaEraId,
            specimenName: eraSpec.specimenName,
            specimenDescription: eraSpec.specimenDescription,
          };

          if (albertaEraId === 'clearwater') {
            rockMat = AssetCache.getClearwaterTarOutcropMaterial();
            veinMat = AssetCache.getAmberFossilMaterial();
          } else if (albertaEraId === 'milk_river') {
            rockMat = AssetCache.getMilkRiverOutcropMaterial();
            veinMat = AssetCache.getAmberFossilMaterial();
          } else if (albertaEraId === 'bearpaw') {
            rockMat = AssetCache.getBearpawShaleOutcropMaterial();
            veinMat = AssetCache.getCalciteFossilMaterial();
          } else if (albertaEraId === 'horseshoe_canyon') {
            rockMat = AssetCache.getCoalSeamOutcropMaterial();
            veinMat = AssetCache.getAmberFossilMaterial();
          } else if (albertaEraId === 'scollard_kpg') {
            rockMat = AssetCache.getKpgClayOutcropMaterial();
            veinMat = AssetCache.getPyriteFossilMaterial();
          } else {
            rockMat = AssetCache.getIronstoneOutcropMaterial();
            veinMat = AssetCache.getAmberFossilMaterial();
          }
        }

        const isZealandiaShellOutcrop =
          fNode.specimenName === 'Conway Formation Marine Bed' ||
          fNode.specimenName === 'Okarahia Sandstone Shelf' ||
          fNode.specimenName === 'Kahuitara Tuff Reef';
        const rockGeo =
          fNode.specimenName === 'Glendonite Crystal Cluster'
            ? this.glendoniteClusterGeo
            : isZealandiaShellOutcrop
              ? this.zealandiaMarineBedGeo
              : this.ironstoneRockGeo;

        const fDummy = new THREE.Object3D();
        fDummy.position.set(nodeX, minEdgeY - 0.38, nodeZ);
        fDummy.rotation.set(0, hash * Math.PI * 2, 0);
        fDummy.scale.set(1, 1, 1);
        fDummy.updateMatrix();
        const fMatrix = fDummy.matrix.clone();

        const rockAlloc = RegionalFloraInstancer.allocateChunkBatch(
          chunkKey,
          this.scene,
          rockGeo,
          rockMat,
          { castShadow: false, receiveShadow: true, useWindBaseY: false, dynamicUsage: true },
          [fMatrix]
        )[0];
        const veinAlloc = RegionalFloraInstancer.allocateChunkBatch(
          chunkKey,
          this.scene,
          this.amberVeinGeo,
          veinMat,
          { castShadow: false, receiveShadow: false, useWindBaseY: false, dynamicUsage: true },
          [fMatrix]
        )[0];

        if (rockAlloc && veinAlloc) {
          this.fossilSlotHandles.set(nodeId, {
            rockMesh: rockAlloc.mesh,
            rockIdx: rockAlloc.indices[0],
            veinMesh: veinAlloc.mesh,
            veinIdx: veinAlloc.indices[0],
          });
        }

        outColliders.push({
          id: nodeId,
          x: nodeX,
          z: nodeZ,
          radius: 0.88,
          kind: 'fossil',
        });

        outFossils.push(fNode);
        this.activeFossilNodes.set(nodeId, fNode);
        break;
      }
    }
  }

  private disposeChunk(chunk: Chunk) {
    this.disposeChunkFloraOnly(chunk);
    RealTerrainDEM.unregisterChunkHeightGrid(chunk.chunkX, chunk.chunkZ);
  }

  public dispose() {
    if (this.unsubscribeDEM) {
      this.unsubscribeDEM();
      this.unsubscribeDEM = null;
    }
    for (const chunk of this.activeChunks.values()) {
      this.disposeChunk(chunk);
    }
    this.activeChunks.clear();
    RegionalFloraInstancer.dispose();
    this.quadtree.dispose();
    this.scene.remove(this.batchedWaterMesh);
    this.batchedWaterMesh.geometry.dispose();
    RealTerrainDEM.clearChunkHeightGrids();
    FloraBiomeMapper.dispose();
    BlockbenchBurrows.dispose();
    this.ironstoneRockGeo.dispose();
    this.amberVeinGeo.dispose();
    this.glendoniteClusterGeo.dispose();
    this.sauropodTrackSlabGeo.dispose();
    this.broomeMixedTrackSlabGeo.dispose();
    this.broomeCoralBedGeo.dispose();
    this.zealandiaMarineBedGeo.dispose();
  }
}
