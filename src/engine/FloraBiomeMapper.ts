import * as THREE from 'three';
import { RealTerrainDEM } from './RealTerrainDEM';
import { CustomRiverSystem, UPPER_CASCADE_WATER_Y } from './CustomRiverSystem';
import { BlockbenchFloraFactory, HoodooVariant } from './BlockbenchFloraFactory';
import { BlockbenchPrehistoricFlora } from './BlockbenchPrehistoricFlora';
import { BlockbenchPermianFlora } from './BlockbenchPermianFlora';
import { BlockbenchIceAgeFlora } from './BlockbenchIceAgeFlora';
import { AssetCache } from './AssetCache';
import { CircleCollider, FloraFootprint } from './CollisionSystem';
import {
  BrowseTier,
  FloraLifecycleSystem,
  LiveFloraNode,
  PrehistoricFloraKind,
} from './FloraLifecycleSystem';
import { TreeToppleSystem } from './TreeToppleSystem';
import { RIVER_WATER_LEVEL } from './WaterEventSystem';
import { getEffectiveWaterLevel } from './AquaticBoundaryAI';
import {
  classifyCutlerStrataEra,
  getActiveRegion,
  getLimeCreekWashFactor,
} from './PermianCutlerBiome';
import { classifyAlbertaStrataEra } from './AlbertaCanyonBiome';
import { classifyIceAgeZone, evaluateIceAgeKettlePonds, getLaurentideFrontZ } from './IceAgeBiome';
import { classifyKemKemZone } from './KemKemBiome';
import {
  classifyEromangaState,
  classifyUnifiedContinentRegion,
  classifyWaSubBasin,
  evaluateCaiuaOasisTerrainAndWater,
  getUnifiedCretaceousSectorAt,
} from './EromangaBiome';
import {
  type FloraHabitatId,
  getActiveHorizonSpecForZone,
  getActiveSiteStrataHorizon,
  isFloraAllowedInHabitat,
  resolvePuzzleZoneAtWorldPos,
} from './PrehistoricEarthAtlas';
import { getZealandiaSlice } from './ZealandiaBiome';
import { EraWorldSpec, getEraWorldSpec } from './EraWorldRegistry';
import { RegionalFloraInstancer } from './RegionalFloraInstancer';

const _dummy = new THREE.Object3D();

interface PlacementRecord {
  slotIdx: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  tiltX: number;
  tiltZ: number;
  colliderId?: string;
  colliderRadius?: number;
  isToppleable?: boolean;
}

/**
 * FloraBiomeMapper.ts
 * 100% Authentic Late Cretaceous Biome Flora & Badlands Rock Spawner:
 * - Zero modern white-bark birches, aspens, cottonwoods, or modern spruces
 * - Synced directly to CustomRiverSystem channels, tributary creek, 2 calm oxbow lagoons & plunge pool
 * - Batched regionally via RegionalFloraInstancer for <100 draw calls
 */
export class FloraBiomeMapper {
  private static seededRand(x: number, z: number, salt: number): number {
    const n = Math.sin(x * 12.9898 + z * 78.233 + salt * 37.719) * 43758.5453;
    return n - Math.floor(n);
  }

  private static sampleRockGround(x: number, z: number, radius = 0.78) {
    const g = RealTerrainDEM.sampleFivePointGround(x, z, radius);
    return g.maxSlope <= 0.30 ? g : null;
  }

  private static emitPooledSingle(
    chunkKey: string,
    scene: THREE.Scene,
    liveNodes: LiveFloraNode[],
    records: PlacementRecord[],
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    castShadow: boolean,
    receiveShadow: boolean,
    useWindBaseY: boolean,
    lifecycleKind?: PrehistoricFloraKind,
    browseTier: BrowseTier = 'none'
  ) {
    if (records.length === 0) return;

    const matrices: THREE.Matrix4[] = new Array(records.length);
    const baseYs = useWindBaseY ? new Float32Array(records.length) : undefined;
    for (let i = 0; i < records.length; i++) {
      const r = records[i];
      _dummy.position.set(r.x, r.y, r.z);
      _dummy.rotation.set(r.tiltX, r.yaw, r.tiltZ);
      _dummy.scale.setScalar(r.scale);
      _dummy.updateMatrix();
      matrices[i] = _dummy.matrix.clone();
      if (baseYs) baseYs[i] = r.y;
    }

    const allocations = RegionalFloraInstancer.allocateChunkBatch(
      chunkKey,
      scene,
      geo,
      mat,
      { castShadow, receiveShadow, useWindBaseY, dynamicUsage: !!lifecycleKind },
      matrices,
      baseYs
    );

    if (lifecycleKind) {
      let recIdx = 0;
      for (let a = 0; a < allocations.length; a++) {
        const alloc = allocations[a];
        for (let k = 0; k < alloc.indices.length; k++) {
          const r = records[recIdx++];
          liveNodes.push({
            id: `${chunkKey}_${lifecycleKind}_${r.slotIdx}`,
            chunkKey,
            kind: lifecycleKind,
            x: r.x,
            y: r.y,
            z: r.z,
            scale: r.scale,
            yaw: r.yaw,
            browseTier,
            isToppleable: !!r.isToppleable,
            colliderId: r.colliderId,
            colliderRadius: r.colliderRadius,
            instanceIndex: alloc.indices[k],
            trunkMesh: alloc.mesh,
          });
        }
      }
    }
  }

  private static emitPooledSplitTree(
    chunkKey: string,
    scene: THREE.Scene,
    liveNodes: LiveFloraNode[],
    records: PlacementRecord[],
    trunkGeo: THREE.BufferGeometry,
    trunkMat: THREE.Material,
    canopyGeo: THREE.BufferGeometry,
    canopyMat: THREE.Material,
    lifecycleKind: PrehistoricFloraKind,
    browseTier: BrowseTier
  ) {
    if (records.length === 0) return;

    const matrices: THREE.Matrix4[] = new Array(records.length);
    const baseYs = new Float32Array(records.length);
    for (let i = 0; i < records.length; i++) {
      const r = records[i];
      _dummy.position.set(r.x, r.y, r.z);
      _dummy.rotation.set(r.tiltX, r.yaw, r.tiltZ);
      _dummy.scale.setScalar(r.scale);
      _dummy.updateMatrix();
      matrices[i] = _dummy.matrix.clone();
      baseYs[i] = r.y;
    }

    const castShadow =
      browseTier === 'high' &&
      (lifecycleKind === 'araucaria' ||
        lifecycleKind === 'podocarp' ||
        lifecycleKind === 'metasequoia' ||
        lifecycleKind === 'austrosequoia');
    const allocations = RegionalFloraInstancer.allocateChunkSplitBatch(
      chunkKey,
      scene,
      trunkGeo,
      trunkMat,
      canopyGeo,
      canopyMat,
      matrices,
      baseYs,
      castShadow
    );

    let recIdx = 0;
    for (let a = 0; a < allocations.length; a++) {
      const alloc = allocations[a];
      for (let k = 0; k < alloc.indices.length; k++) {
        const r = records[recIdx++];
        liveNodes.push({
          id: `${chunkKey}_${lifecycleKind}_${r.slotIdx}`,
          chunkKey,
          kind: lifecycleKind,
          x: r.x,
          y: r.y,
          z: r.z,
          scale: r.scale,
          yaw: r.yaw,
          browseTier,
          isToppleable: !!r.isToppleable,
          colliderId: r.colliderId,
          colliderRadius: r.colliderRadius,
          instanceIndex: alloc.indices[k],
          trunkMesh: alloc.trunkMesh,
          canopyMesh: alloc.canopyMesh,
        });
      }
    }
  }

  public static populateEcosystemFlora(
    originX: number,
    originZ: number,
    chunkSize: number,
    scene: THREE.Scene,
    outMeshes: THREE.InstancedMesh[],
    outColliders?: CircleCollider[],
    outFloraFootprints?: FloraFootprint[],
    chunkKey = `${Math.round(originX / chunkSize)}_${Math.round(originZ / chunkSize)}`
  ) {
    const activeRegion = getActiveRegion();
    if (activeRegion === 'ediacaran_nilpena') {
      return;
    }
    const eraSpec = getEraWorldSpec(activeRegion);
    if (activeRegion === 'kem_kem') {
      this.populateKemKemFlora(
        originX,
        originZ,
        chunkSize,
        scene,
        outMeshes,
        outColliders,
        outFloraFootprints,
        chunkKey
      );
      return;
    }
    if (activeRegion === 'pleistocene_ice_age') {
      this.populateIceAgeFlora(
        originX,
        originZ,
        chunkSize,
        scene,
        outMeshes,
        outColliders,
        outFloraFootprints,
        chunkKey
      );
      return;
    }
    if (activeRegion === 'cutler_permian') {
      this.populatePermianFlora(
        originX,
        originZ,
        chunkSize,
        scene,
        outMeshes,
        outColliders,
        outFloraFootprints,
        chunkKey
      );
      return;
    }
    if (eraSpec.terrainMode === 'paleo_dem') {
      this.populatePaleoDemFlora(
        eraSpec,
        originX,
        originZ,
        chunkSize,
        scene,
        outMeshes,
        outColliders,
        outFloraFootprints,
        chunkKey
      );
      return;
    }

    const windUniforms = {
      uTime: AssetCache.timeUniform,
      uWindDir: AssetCache.windDirUniform,
      uWindSpeed: AssetCache.windSpeedUniform,
    };

    BlockbenchFloraFactory.init();
    const flora = BlockbenchPrehistoricFlora.getBundle(windUniforms);

    const waterLilies: PlacementRecord[] = [];
    const equisetums: PlacementRecord[] = [];
    const groundFerns: PlacementRecord[] = [];
    const treeFerns: PlacementRecord[] = [];
    const swampCypresses: PlacementRecord[] = [];
    const metasequoias: PlacementRecord[] = [];
    const cycads: PlacementRecord[] = [];
    const ginkgos: PlacementRecord[] = [];
    const araucarias: PlacementRecord[] = [];
    const elatocladusList: PlacementRecord[] = [];
    const sequoitesList: PlacementRecord[] = [];
    const athrotaxitesList: PlacementRecord[] = [];
    const elatidesList: PlacementRecord[] = [];
    const glyptostrobusList: PlacementRecord[] = [];
    const mesocyparisList: PlacementRecord[] = [];
    const ginkgoAdiantoidesList: PlacementRecord[] = [];

    const hoodoosTall: PlacementRecord[] = [];
    const hoodoosWide: PlacementRecord[] = [];
    const hoodoosTwin: PlacementRecord[] = [];
    const rocks: PlacementRecord[] = [];
    const bearpawAmmonites: PlacementRecord[] = [];
    const horseshoeCoalBeds: PlacementRecord[] = [];
    const scollardSkeletons: PlacementRecord[] = [];
    const clearwaterTracks: PlacementRecord[] = [];
    const milkRiverRocks: PlacementRecord[] = [];

    const placedTrunks: { x: number; z: number; r: number }[] = [];
    const isTooClose = (x: number, z: number, minDist: number) => {
      for (let i = 0; i < placedTrunks.length; i++) {
        const dx = placedTrunks[i].x - x;
        const dz = placedTrunks[i].z - z;
        const m = minDist + placedTrunks[i].r;
        if (dx * dx + dz * dz < m * m) return true;
      }
      return false;
    };

    const gridSteps = 8;
    const cellSize = chunkSize / gridSteps;

    for (let gx = 0; gx < gridSteps; gx++) {
      for (let gz = 0; gz < gridSteps; gz++) {
        const slotIdx = gx * gridSteps + gz;
        const jx = (this.seededRand(originX + gx, originZ + gz, 11) - 0.5) * cellSize * 0.86;
        const jz = (this.seededRand(originX + gx, originZ + gz, 23) - 0.5) * cellSize * 0.86;
        const wx = originX - chunkSize * 0.5 + (gx + 0.5) * cellSize + jx;
        const wz = originZ - chunkSize * 0.5 + (gz + 0.5) * cellSize + jz;

        const distCrash = Math.hypot(wx, wz);
        if (distCrash < 22.0) continue;

        const sample = RealTerrainDEM.sampleTerrain(wx, wz);
        const y = RealTerrainDEM.getTerrainHeight(wx, wz);
        const rawY = RealTerrainDEM.getRawHeight(wx, wz);
        const minSurfaceY = Math.min(y, rawY);
        const minFootY = Math.min(
          minSurfaceY,
          RealTerrainDEM.getTerrainHeight(wx + 0.65, wz),
          RealTerrainDEM.getTerrainHeight(wx - 0.65, wz),
          RealTerrainDEM.getTerrainHeight(wx, wz + 0.65),
          RealTerrainDEM.getTerrainHeight(wx, wz - 0.65)
        );
        const treeAnchorY = minFootY - 0.12;
        const shrubAnchorY = minFootY - 0.04;
        const effWaterY = getEffectiveWaterLevel(wx, wz);
        const heightAboveWater = minFootY - effWaterY;
        const elevASL = sample.elevationASL;
        const slope = sample.slope;
        const normalY = sample.normalY;
        const riverEval = CustomRiverSystem.evaluateRiverGeometry(wx, wz);

        const rChoice = this.seededRand(originX + gx, originZ + gz, 37);
        const rSub = this.seededRand(originX + gx, originZ + gz, 53);
        const yaw = this.seededRand(originX + gx, originZ + gz, 71) * Math.PI * 2;
        const albertaEra = classifyAlbertaStrataEra(wx, wz, elevASL);

        // Skip elevated upper-coulee cascade stream channel bed
        if (riverEval.isUpperCascade && riverEval.zone === 'upper_cascade' && y <= UPPER_CASCADE_WATER_Y + 0.35) {
          continue;
        }

        // =================================================================
        // ZONE 1: IN WATER (y <= waterLevel) — Trapago Water-Lilies in calm oxbows & shallow banks
        // =================================================================
        if (minSurfaceY <= RIVER_WATER_LEVEL) {
          if (riverEval.zone === 'bearpaw_seaway') continue;
          const depth = RIVER_WATER_LEVEL - minSurfaceY;
          const lilyDensity = riverEval.zone === 'oxbow_lagoon' ? 0.62 : 0.30;
          if (depth >= 0.22 && depth <= 1.85 && !riverEval.isFord && rChoice < lilyDensity) {
            waterLilies.push({
              slotIdx,
              x: wx,
              y: RIVER_WATER_LEVEL + 0.02,
              z: wz,
              yaw,
              scale: 0.78 + rSub * 0.55,
              tiltX: 0,
              tiltZ: 0,
            });
          }
          continue;
        }

        // Strict water-edge buffer: NO terrestrial trees/grass/shrubs at or below effWaterY + 0.35m!
        if (heightAboveWater <= 0.35) continue;

        // =================================================================
        // BEARPAW MARINE SHALE COAST (74.8-73 Ma): Zero freshwater cypresses/redwoods;
        // coiled ammonite shale slabs, dark shingle boulders & sparse coastal scrub
        // =================================================================
        if (albertaEra === 'bearpaw') {
          if (rChoice < 0.14 && !isTooClose(wx, wz, 4.4)) {
            const sc = 0.85 + rSub * 0.52;
            const g = this.sampleRockGround(wx, wz, 0.85 * sc);
            if (g) {
              bearpawAmmonites.push({ slotIdx, x: wx, y: g.minEdgeY - 0.36, z: wz, yaw, scale: sc, tiltX: 0, tiltZ: 0 });
              placedTrunks.push({ x: wx, z: wz, r: 1.65 * sc });
              outColliders?.push({ id: `ammonite_${chunkKey}_${slotIdx}`, x: wx, z: wz, radius: 1.05 * sc, kind: 'boulder' });
            }
          } else if (rChoice >= 0.14 && rChoice < 0.22 && !isTooClose(wx, wz, 3.6)) {
            const sc = 0.68 + rSub * 0.65;
            const g = this.sampleRockGround(wx, wz, 0.72 * sc);
            if (g) {
              rocks.push({ slotIdx, x: wx, y: g.minEdgeY - 0.38, z: wz, yaw, scale: sc, tiltX: 0, tiltZ: 0 });
              outColliders?.push({ id: `rock_${chunkKey}_${slotIdx}`, x: wx, z: wz, radius: 0.74 * sc, kind: 'boulder' });
            }
          } else if (heightAboveWater > 1.6 && slope < 0.24 && rChoice >= 0.22 && rChoice < 0.34) {
            groundFerns.push({ slotIdx, x: wx, y, z: wz, yaw, scale: 0.65 + rSub * 0.35, tiltX: 0, tiltZ: 0 });
          }
          continue;
        }

        // =================================================================
        // CLEARWATER TAR-SAND GORGE (~115 Ma Far North):
        // Cool boreal conifers (Araucaria & Metasequoia), bitumen tar-sand slabs & Ruopodosaurus trackways
        // =================================================================
        if (albertaEra === 'clearwater') {
          if (slope < 0.24 && rChoice < 0.085 && !isTooClose(wx, wz, 5.2)) {
            const sc = 0.85 + rSub * 0.35;
            clearwaterTracks.push({ slotIdx, x: wx, y: shrubAnchorY, z: wz, yaw, scale: sc, tiltX: 0, tiltZ: 0 });
            placedTrunks.push({ x: wx, z: wz, r: 1.75 * sc });
          } else if (normalY >= 0.72 && rChoice >= 0.085 && rChoice < 0.16 && !isTooClose(wx, wz, 5.8)) {
            const isMature = rSub >= 0.20;
            const sc = isMature ? 2.05 + rSub * 0.70 : 0.92 + rSub * 0.24;
            const cid = `tree_${chunkKey}_araucaria_${slotIdx}`;
            araucarias.push({
              slotIdx,
              x: wx,
              y: treeAnchorY,
              z: wz,
              yaw,
              scale: sc,
              tiltX: 0,
              tiltZ: 0,
              colliderId: cid,
              colliderRadius: 0.68 * sc,
              isToppleable: !isMature,
            });
            placedTrunks.push({ x: wx, z: wz, r: 2.4 * sc });
            outColliders?.push({ id: cid, x: wx, z: wz, radius: 0.68 * sc, kind: 'tree' });
          } else if (normalY >= 0.72 && rChoice >= 0.16 && rChoice < 0.24 && !isTooClose(wx, wz, 5.2)) {
            // Gates & Luscar Coal-Swamp Conifer (Athrotaxites berryi on lowlands, Elatides curvifolia on cooler uplands)
            const isUpland = heightAboveWater > 4.2 || elevASL >= 740;
            const sc = 0.92 + rSub * 0.42;
            const cid = `tree_${chunkKey}_${isUpland ? 'elatides' : 'athrotaxites'}_${slotIdx}`;
            const targetArr = isUpland ? elatidesList : athrotaxitesList;
            targetArr.push({
              slotIdx,
              x: wx,
              y: treeAnchorY,
              z: wz,
              yaw,
              scale: sc,
              tiltX: 0,
              tiltZ: 0,
              colliderId: cid,
              colliderRadius: 0.56 * sc,
              isToppleable: sc < 1.15,
            });
            placedTrunks.push({ x: wx, z: wz, r: 2.2 * sc });
            outColliders?.push({ id: cid, x: wx, z: wz, radius: 0.56 * sc, kind: 'tree' });
          } else if (normalY >= 0.72 && rChoice >= 0.24 && rChoice < 0.30 && !isTooClose(wx, wz, 5.4)) {
            const isMature = rSub >= 0.22;
            const sc = isMature ? 1.52 + rSub * 0.50 : 0.85 + rSub * 0.25;
            const cid = `tree_${chunkKey}_meta_${slotIdx}`;
            metasequoias.push({
              slotIdx,
              x: wx,
              y: treeAnchorY,
              z: wz,
              yaw,
              scale: sc,
              tiltX: 0,
              tiltZ: 0,
              colliderId: cid,
              colliderRadius: 0.72 * sc,
              isToppleable: !isMature,
            });
            placedTrunks.push({ x: wx, z: wz, r: 2.6 * sc });
            outColliders?.push({ id: cid, x: wx, z: wz, radius: 0.72 * sc, kind: 'tree' });
          } else if (slope < 0.30 && rChoice >= 0.30 && rChoice < 0.56) {
            groundFerns.push({ slotIdx, x: wx, y: shrubAnchorY, z: wz, yaw, scale: 0.72 + rSub * 0.42, tiltX: 0, tiltZ: 0 });
          } else if (rChoice >= 0.56 && rChoice < 0.66 && !isTooClose(wx, wz, 3.6)) {
            const sc = 0.70 + rSub * 0.65;
            const g = this.sampleRockGround(wx, wz, 0.72 * sc);
            if (g) {
              clearwaterTracks.push({ slotIdx, x: wx, y: g.minEdgeY - 0.10, z: wz, yaw, scale: sc, tiltX: 0, tiltZ: 0 });
              outColliders?.push({ id: `rock_${chunkKey}_${slotIdx}`, x: wx, z: wz, radius: 0.75 * sc, kind: 'boulder' });
            }
          }
          continue;
        }

        // =================================================================
        // MILK RIVER HOODOO BADLANDS (~83 Ma SW):
        // Sculpted golden cross-bedded hoodoo spires, dry golden sandstone boulders & arid scrub
        // =================================================================
        if (albertaEra === 'milk_river') {
          if (slope >= 0.14 && slope <= 0.44 && rChoice < 0.13 && !isTooClose(wx, wz, 5.4)) {
            const sc = 0.88 + rSub * 0.58;
            const hg = RealTerrainDEM.sampleFivePointGround(wx, wz, 1.05 * sc);
            if (hg.maxSlope <= 0.45) {
              const rec: PlacementRecord = { slotIdx, x: wx, y: hg.minEdgeY - 0.60, z: wz, yaw, scale: sc, tiltX: 0, tiltZ: 0 };
              if (rSub < 0.42) hoodoosTall.push(rec);
              else if (rSub < 0.75) hoodoosWide.push(rec);
              else hoodoosTwin.push(rec);
              placedTrunks.push({ x: wx, z: wz, r: 2.2 * sc });
              outColliders?.push({ id: `hoodoo_${chunkKey}_${slotIdx}`, x: wx, z: wz, radius: 1.45 * sc, kind: 'hoodoo' });
            }
          } else if (rChoice >= 0.13 && rChoice < 0.28 && !isTooClose(wx, wz, 3.4)) {
            const sc = 0.65 + rSub * 0.72;
            const g = this.sampleRockGround(wx, wz, 0.74 * sc);
            if (g) {
              milkRiverRocks.push({ slotIdx, x: wx, y: g.minEdgeY - 0.38, z: wz, yaw, scale: sc, tiltX: 0, tiltZ: 0 });
              outColliders?.push({ id: `rock_${chunkKey}_${slotIdx}`, x: wx, z: wz, radius: 0.72 * sc, kind: 'boulder' });
            }
          } else if (slope < 0.26 && rChoice >= 0.28 && rChoice < 0.36 && !isTooClose(wx, wz, 2.8)) {
            cycads.push({ slotIdx, x: wx, y, z: wz, yaw, scale: 0.72 + rSub * 0.35, tiltX: 0, tiltZ: 0, isToppleable: true });
          } else if (slope < 0.26 && rChoice >= 0.36 && rChoice < 0.48) {
            groundFerns.push({ slotIdx, x: wx, y, z: wz, yaw, scale: 0.60 + rSub * 0.32, tiltX: 0, tiltZ: 0 });
          }
          continue;
        }

        // =================================================================
        // SCOLLARD & 66 Ma K-PG BOUNDARY RIM (NW Plateau):
        // Below 66 Ma clay (< 819.5m): last-dinosaur skeleton slabs & sparse hardy flora
        // Above 66 Ma clay (>= 819.5m): Paleocene fern-spike recovery mats ONLY (zero trees!)
        // =================================================================
        if (albertaEra === 'scollard_kpg') {
          if (elevASL < 819.5) {
            if (elevASL >= 810.0 && slope < 0.26 && rChoice < 0.11 && !isTooClose(wx, wz, 5.2)) {
              const sc = 0.90 + rSub * 0.35;
              scollardSkeletons.push({ slotIdx, x: wx, y: shrubAnchorY, z: wz, yaw, scale: sc, tiltX: 0, tiltZ: 0 });
              placedTrunks.push({ x: wx, z: wz, r: 1.8 * sc });
              outColliders?.push({ id: `kpgskel_${chunkKey}_${slotIdx}`, x: wx, z: wz, radius: 1.15 * sc, kind: 'boulder' });
            } else if (normalY >= 0.72 && rChoice >= 0.11 && rChoice < 0.17 && !isTooClose(wx, wz, 6.2)) {
              // Scollard / Ravenscrag wetland Glyptostrobus or well-drained Mesocyparis / Ginkgo adiantoides
              const isWetMire = heightAboveWater <= 3.5;
              const useGinkgo = !isWetMire && rSub > 0.68;
              const sc = isWetMire ? 0.96 + rSub * 0.42 : 0.92 + rSub * 0.40;
              const cid = `tree_${chunkKey}_${isWetMire ? 'glypto' : useGinkgo ? 'ginkgo_ad' : 'mesocyparis'}_${slotIdx}`;
              const targetArr = isWetMire ? glyptostrobusList : useGinkgo ? ginkgoAdiantoidesList : mesocyparisList;
              targetArr.push({
                slotIdx,
                x: wx,
                y: treeAnchorY,
                z: wz,
                yaw,
                scale: sc,
                tiltX: 0,
                tiltZ: 0,
                colliderId: cid,
                colliderRadius: 0.62 * sc,
                isToppleable: sc < 1.12,
              });
              placedTrunks.push({ x: wx, z: wz, r: 2.3 * sc });
              outColliders?.push({ id: cid, x: wx, z: wz, radius: 0.62 * sc, kind: 'tree' });
            } else if (slope < 0.26 && rChoice >= 0.17 && rChoice < 0.25) {
              cycads.push({ slotIdx, x: wx, y: shrubAnchorY, z: wz, yaw, scale: 0.72 + rSub * 0.35, tiltX: 0, tiltZ: 0, isToppleable: true });
            } else if (slope < 0.28 && rChoice >= 0.25 && rChoice < 0.36) {
              groundFerns.push({ slotIdx, x: wx, y: shrubAnchorY, z: wz, yaw, scale: 0.65 + rSub * 0.35, tiltX: 0, tiltZ: 0 });
            }
          } else {
            // Post-impact Paleocene earliest-recovery ledges (>= 819.5m ASL): fern-spike mats & pale ash rocks
            if (slope < 0.28 && rChoice < 0.30) {
              groundFerns.push({ slotIdx, x: wx, y: shrubAnchorY, z: wz, yaw, scale: 0.62 + rSub * 0.38, tiltX: 0, tiltZ: 0 });
            } else if (rChoice >= 0.30 && rChoice < 0.38 && !isTooClose(wx, wz, 3.8)) {
              const sc = 0.58 + rSub * 0.55;
              const g = this.sampleRockGround(wx, wz, 0.70 * sc);
              if (g) {
                rocks.push({ slotIdx, x: wx, y: g.minEdgeY - 0.38, z: wz, yaw, scale: sc, tiltX: 0, tiltZ: 0 });
                outColliders?.push({ id: `rock_${chunkKey}_${slotIdx}`, x: wx, z: wz, radius: 0.68 * sc, kind: 'boulder' });
              }
            }
          }
          continue;
        }

        // =================================================================
        // ZONE 5: STEEP CLIFFS (slope >= 0.36) — Bare strata & Hoodoos ONLY (no floating boulders on steep cliffs!)
        // =================================================================
        if (slope >= 0.36) {
          if (elevASL > 715.0 && slope > 0.22 && slope <= 0.48 && rChoice < 0.08 && !isTooClose(wx, wz, 5.5)) {
            const sc = 0.85 + rSub * 0.55;
            const hg = RealTerrainDEM.sampleFivePointGround(wx, wz, 1.05 * sc);
            if (hg.maxSlope <= 0.48) {
              const rec: PlacementRecord = {
                slotIdx,
                x: wx,
                y: hg.minEdgeY - 0.60,
                z: wz,
                yaw,
                scale: sc,
                tiltX: 0,
                tiltZ: 0,
              };
              if (rSub < 0.4) hoodoosTall.push(rec);
              else if (rSub < 0.75) hoodoosWide.push(rec);
              else hoodoosTwin.push(rec);
              placedTrunks.push({ x: wx, z: wz, r: 2.2 * sc });
              outColliders?.push({
                id: `hoodoo_${chunkKey}_${slotIdx}`,
                x: wx,
                z: wz,
                radius: 1.45 * sc,
                kind: 'hoodoo',
              });
            }
          }
          continue;
        }

        // =================================================================
        // ZONE 2: WET RIVERBANK, TRIBUTARY & OXBOW MARGIN
        // =================================================================
        const isRiparianBank =
          (heightAboveWater <= 3.1 || riverEval.distToWaterEdge <= 24.0) &&
          heightAboveWater >= 0.35 &&
          elevASL < 712.0;

        if (isRiparianBank) {
          if (slope >= 0.24) continue;

          if (normalY >= 0.72 && rChoice < 0.16 && !isTooClose(wx, wz, 5.4)) {
            if (rSub < 0.45 && (albertaEra === 'dinosaur_park' || albertaEra === 'horseshoe_canyon')) {
              // Sandy point bars & channel margins -> Ginkgo adiantoides (deciduous broad-fan ginkgo)
              const sc = 0.86 + rSub * 0.42;
              const cid = `tree_${chunkKey}_ginkgo_ad_${slotIdx}`;
              ginkgoAdiantoidesList.push({
                slotIdx,
                x: wx,
                y: treeAnchorY,
                z: wz,
                yaw,
                scale: sc,
                tiltX: 0,
                tiltZ: 0,
                colliderId: cid,
                colliderRadius: 0.56 * sc,
                isToppleable: sc < 1.08,
              });
              placedTrunks.push({ x: wx, z: wz, r: 2.2 * sc });
              outColliders?.push({ id: cid, x: wx, z: wz, radius: 0.56 * sc, kind: 'tree' });
            } else if (albertaEra === 'horseshoe_canyon') {
              // Horseshoe Canyon wet coal-swamp levees -> Towering Sequoites dakotensis
              const sc = 1.18 + rSub * 0.52;
              const cid = `tree_${chunkKey}_sequoites_${slotIdx}`;
              sequoitesList.push({
                slotIdx,
                x: wx,
                y: treeAnchorY,
                z: wz,
                yaw,
                scale: sc,
                tiltX: 0,
                tiltZ: 0,
                colliderId: cid,
                colliderRadius: 0.78 * sc,
                isToppleable: sc < 1.32,
              });
              placedTrunks.push({ x: wx, z: wz, r: 2.6 * sc });
              outColliders?.push({ id: cid, x: wx, z: wz, radius: 0.78 * sc, kind: 'tree' });
            } else {
              const sc = 0.84 + rSub * 0.44;
              const cid = `tree_${chunkKey}_cypress_${slotIdx}`;
              swampCypresses.push({
                slotIdx,
                x: wx,
                y: treeAnchorY,
                z: wz,
                yaw,
                scale: sc,
                tiltX: 0,
                tiltZ: 0,
                colliderId: cid,
                colliderRadius: 0.82 * sc,
                isToppleable: false,
              });
              placedTrunks.push({ x: wx, z: wz, r: 2.4 * sc });
              outColliders?.push({ id: cid, x: wx, z: wz, radius: 0.82 * sc, kind: 'tree' });
            }
          } else if (rChoice < 0.46) {
            equisetums.push({
              slotIdx,
              x: wx,
              y: shrubAnchorY,
              z: wz,
              yaw,
              scale: 0.88 + rSub * 0.54,
              tiltX: 0,
              tiltZ: 0,
            });
            outFloraFootprints?.push({ x: wx, z: wz, radius: 0.9, kind: 'shrub' });
          } else if (rChoice < 0.62 && !isTooClose(wx, wz, 2.9)) {
            const sc = 0.82 + rSub * 0.42;
            treeFerns.push({
              slotIdx,
              x: wx,
              y: shrubAnchorY,
              z: wz,
              yaw,
              scale: sc,
              tiltX: 0,
              tiltZ: 0,
              isToppleable: true,
            });
            placedTrunks.push({ x: wx, z: wz, r: 1.2 });
            outFloraFootprints?.push({ x: wx, z: wz, radius: 1.2, kind: 'shrub' });
          } else if (rChoice < 0.92) {
            groundFerns.push({
              slotIdx,
              x: wx,
              y: shrubAnchorY,
              z: wz,
              yaw,
              scale: 0.88 + rSub * 0.52,
              tiltX: 0,
              tiltZ: 0,
            });
            outFloraFootprints?.push({ x: wx, z: wz, radius: 0.8, kind: 'shrub' });
          }
          continue;
        }

        // =================================================================
        // ZONE 3: VALLEY FLOOR & FLOODPLAIN (+2.5m above river up to 745m ASL, normalY >= 0.72)
        // Towering Metasequoia (Dawn Redwoods), Golden-Lime Ginkgo, Cycads/Williamsonia,
        // Tree Ferns & Lush Open Fern Meadows!
        // =================================================================
        if (elevASL <= 745.0) {
          if (slope >= 0.30) continue;

          if (normalY >= 0.72 && rChoice < 0.12 && !isTooClose(wx, wz, 6.2)) {
            if (albertaEra === 'horseshoe_canyon') {
              // Horseshoe Canyon towering taxodiaceous redwood (Sequoites dakotensis)
              const isSapling = rSub < 0.22;
              const sc = isSapling ? 0.90 + rSub * 1.1 : 1.48 + rSub * 0.48;
              const cid = `tree_${chunkKey}_sequoites_${slotIdx}`;
              sequoitesList.push({
                slotIdx,
                x: wx,
                y: treeAnchorY,
                z: wz,
                yaw,
                scale: sc,
                tiltX: 0,
                tiltZ: 0,
                colliderId: cid,
                colliderRadius: 0.76 * sc,
                isToppleable: sc < 1.32,
              });
              placedTrunks.push({ x: wx, z: wz, r: 2.8 * sc });
              outColliders?.push({ id: cid, x: wx, z: wz, radius: 0.76 * sc, kind: 'tree' });
            } else {
              // 1:1 Towering Metasequoia (26-35m mature redwoods; young saplings 0.85-1.10x remain toppleable)
              const isSapling = rSub < 0.20;
              const sc = isSapling ? 0.85 + rSub * 1.25 : 1.52 + rSub * 0.50;
              const cid = `tree_${chunkKey}_meta_${slotIdx}`;
              metasequoias.push({
                slotIdx,
                x: wx,
                y: treeAnchorY,
                z: wz,
                yaw,
                scale: sc,
                tiltX: 0,
                tiltZ: 0,
                colliderId: cid,
                colliderRadius: 0.72 * sc,
                isToppleable: sc < 1.35,
              });
              placedTrunks.push({ x: wx, z: wz, r: 2.8 * sc });
              outColliders?.push({ id: cid, x: wx, z: wz, radius: 0.72 * sc, kind: 'tree' });
            }
          } else if (normalY >= 0.72 && rChoice < 0.21 && !isTooClose(wx, wz, 5.2)) {
            if (albertaEra === 'dinosaur_park' && heightAboveWater > 1.8 && rSub < 0.58) {
              // Dinosaur Park mid-floodplain terraces -> Elatocladus albertaensis
              const sc = 0.90 + rSub * 0.42;
              const cid = `tree_${chunkKey}_elatocladus_${slotIdx}`;
              elatocladusList.push({
                slotIdx,
                x: wx,
                y: treeAnchorY,
                z: wz,
                yaw,
                scale: sc,
                tiltX: 0,
                tiltZ: 0,
                colliderId: cid,
                colliderRadius: 0.58 * sc,
                isToppleable: sc < 1.15,
              });
              placedTrunks.push({ x: wx, z: wz, r: 2.2 * sc });
              outColliders?.push({ id: cid, x: wx, z: wz, radius: 0.58 * sc, kind: 'tree' });
            } else {
              // Broad-fan Ginkgo adiantoides along Dinosaur Park & Horseshoe Canyon benches
              const sc = 0.84 + rSub * 0.42;
              const cid = `tree_${chunkKey}_ginkgo_ad_${slotIdx}`;
              ginkgoAdiantoidesList.push({
                slotIdx,
                x: wx,
                y: treeAnchorY,
                z: wz,
                yaw,
                scale: sc,
                tiltX: 0,
                tiltZ: 0,
                colliderId: cid,
                colliderRadius: 0.56 * sc,
                isToppleable: sc < 1.06,
              });
              placedTrunks.push({ x: wx, z: wz, r: 2.2 * sc });
              outColliders?.push({ id: cid, x: wx, z: wz, radius: 0.56 * sc, kind: 'tree' });
            }
          } else if (rChoice < 0.34 && !isTooClose(wx, wz, 2.8)) {
            // Cycads & Bennettitales (Williamsonia) around grazing clearings (walk-through, eatable, toppleable!)
            const sc = 0.82 + rSub * 0.45;
            cycads.push({
              slotIdx,
              x: wx,
              y: shrubAnchorY,
              z: wz,
              yaw,
              scale: sc,
              tiltX: 0,
              tiltZ: 0,
              isToppleable: true,
            });
            outFloraFootprints?.push({ x: wx, z: wz, radius: 1.0, kind: 'shrub' });
          } else if (rChoice < 0.44 && heightAboveWater < 14.0 && !isTooClose(wx, wz, 3.0)) {
            // Tree Ferns along lower moist floodplain terraces
            const sc = 0.78 + rSub * 0.38;
            treeFerns.push({
              slotIdx,
              x: wx,
              y: shrubAnchorY,
              z: wz,
              yaw,
              scale: sc,
              tiltX: 0,
              tiltZ: 0,
              isToppleable: true,
            });
            outFloraFootprints?.push({ x: wx, z: wz, radius: 1.1, kind: 'shrub' });
          } else if (rChoice < 0.74) {
            // Open Cretaceous Ground Fern Meadows
            groundFerns.push({
              slotIdx,
              x: wx,
              y: shrubAnchorY,
              z: wz,
              yaw,
              scale: 0.78 + rSub * 0.48,
              tiltX: 0,
              tiltZ: 0,
            });
            outFloraFootprints?.push({ x: wx, z: wz, radius: 0.75, kind: 'shrub' });
          } else if (rChoice < 0.79 && !isTooClose(wx, wz, 3.5)) {
            // Scattered Drumheller ironstone boulder on valley terrace (5-point grounded)
            const sc = 0.6 + rSub * 0.65;
            const g = this.sampleRockGround(wx, wz, 0.74 * sc);
            if (g) {
              rocks.push({ slotIdx, x: wx, y: g.minEdgeY - 0.38, z: wz, yaw, scale: sc, tiltX: 0, tiltZ: 0 });
              outColliders?.push({
                id: `rock_${chunkKey}_${slotIdx}`,
                x: wx,
                z: wz,
                radius: 0.7 * sc,
                kind: 'boulder',
              });
            }
          }
          continue;
        }

        // =================================================================
        // ZONE 4: HIGH CANYON RIM & TERRACES (> 745m ASL, normalY >= 0.72)
        // Umbrella-crowned Araucaria (Monkey-Puzzle conifers), hardy upland Cycads & Ferns,
        // Ginkgo on sheltered benches, and Drumheller Hoodoos near rim edges!
        // =================================================================
        if (slope >= 0.30) continue;

        if (normalY >= 0.72 && rChoice < 0.11 && !isTooClose(wx, wz, 6.5)) {
          // 1:1 Tiered Umbrella-Crowned Araucaria (25-34m Monkey-Puzzle Conifer)
          const sc = 2.05 + rSub * 0.70;
          const cid = `tree_${chunkKey}_araucaria_${slotIdx}`;
          araucarias.push({
            slotIdx,
            x: wx,
            y: treeAnchorY,
            z: wz,
            yaw,
            scale: sc,
            tiltX: 0,
            tiltZ: 0,
            colliderId: cid,
            colliderRadius: 0.68 * sc,
            isToppleable: false,
          });
          placedTrunks.push({ x: wx, z: wz, r: 2.6 * sc });
          outColliders?.push({ id: cid, x: wx, z: wz, radius: 0.68 * sc, kind: 'tree' });
        } else if (normalY >= 0.72 && rChoice < 0.16 && elevASL < 785.0 && !isTooClose(wx, wz, 5.4)) {
          // Dinosaur Park terraces -> Elatocladus albertaensis; otherwise sheltered Ginkgo adiantoides
          const useElato = albertaEra === 'dinosaur_park' && rSub < 0.52;
          const sc = 0.80 + rSub * 0.38;
          const cid = `tree_${chunkKey}_${useElato ? 'elatocladus' : 'ginkgo_ad'}_${slotIdx}`;
          (useElato ? elatocladusList : ginkgoAdiantoidesList).push({
            slotIdx,
            x: wx,
            y: treeAnchorY,
            z: wz,
            yaw,
            scale: sc,
            tiltX: 0,
            tiltZ: 0,
            colliderId: cid,
            colliderRadius: 0.54 * sc,
            isToppleable: sc < 1.05,
          });
          placedTrunks.push({ x: wx, z: wz, r: 2.1 * sc });
          outColliders?.push({ id: cid, x: wx, z: wz, radius: 0.54 * sc, kind: 'tree' });
        } else if (rChoice < 0.28 && !isTooClose(wx, wz, 2.8)) {
          // Hardy upland Cycads / Williamsonia
          cycads.push({
            slotIdx,
            x: wx,
            y: shrubAnchorY,
            z: wz,
            yaw,
            scale: 0.75 + rSub * 0.38,
            tiltX: 0,
            tiltZ: 0,
            isToppleable: true,
          });
          outFloraFootprints?.push({ x: wx, z: wz, radius: 0.95, kind: 'shrub' });
        } else if (rChoice < 0.54) {
          // Hardy upland Cretaceous Fern scrub
          groundFerns.push({
            slotIdx,
            x: wx,
            y: shrubAnchorY,
            z: wz,
            yaw,
            scale: 0.68 + rSub * 0.42,
            tiltX: 0,
            tiltZ: 0,
          });
          outFloraFootprints?.push({ x: wx, z: wz, radius: 0.7, kind: 'shrub' });
        } else if (rChoice < 0.59 && elevASL > 715.0 && slope > 0.22 && !isTooClose(wx, wz, 6.0)) {
          // Iconic Drumheller Badlands Hoodoo standing near dry rim edge
          const sc = 0.85 + rSub * 0.5;
          const hg = RealTerrainDEM.sampleFivePointGround(wx, wz, 1.05 * sc);
          if (hg.maxSlope <= 0.42) {
            const rec: PlacementRecord = { slotIdx, x: wx, y: hg.minEdgeY - 0.55, z: wz, yaw, scale: sc, tiltX: 0, tiltZ: 0 };
            if (rSub < 0.4) hoodoosTall.push(rec);
            else if (rSub < 0.75) hoodoosWide.push(rec);
            else hoodoosTwin.push(rec);
            placedTrunks.push({ x: wx, z: wz, r: 2.2 * sc });
            outColliders?.push({
              id: `hoodoo_${chunkKey}_${slotIdx}`,
              x: wx,
              z: wz,
              radius: 1.45 * sc,
              kind: 'hoodoo',
            });
          }
        } else if (rChoice < 0.66) {
          if (albertaEra === 'horseshoe_canyon' && !isTooClose(wx, wz, 4.6)) {
            const sc = 0.85 + rSub * 0.45;
            const g = this.sampleRockGround(wx, wz, 0.90 * sc);
            if (g) {
              horseshoeCoalBeds.push({ slotIdx, x: wx, y: g.minEdgeY - 0.36, z: wz, yaw, scale: sc, tiltX: 0, tiltZ: 0 });
              placedTrunks.push({ x: wx, z: wz, r: 1.7 * sc });
              outColliders?.push({ id: `coalbed_${chunkKey}_${slotIdx}`, x: wx, z: wz, radius: 1.1 * sc, kind: 'boulder' });
            }
          } else {
            const sc = 0.55 + rSub * 0.65;
            const g = this.sampleRockGround(wx, wz, 0.74 * sc);
            if (g) {
              rocks.push({ slotIdx, x: wx, y: g.minEdgeY - 0.38, z: wz, yaw, scale: sc, tiltX: 0, tiltZ: 0 });
              outColliders?.push({
                id: `rock_${chunkKey}_${slotIdx}`,
                x: wx,
                z: wz,
                radius: 0.68 * sc,
                kind: 'boulder',
              });
            }
          }
        } else if (albertaEra === 'horseshoe_canyon' && Math.hypot(wx + 460, wz + 460) < 175 && rChoice < 0.76 && !isTooClose(wx, wz, 3.2)) {
          // Misty Horseshoe Canyon coal-swamp bayou tree-fern thickets around (-460, -460)
          const sc = 0.85 + rSub * 0.40;
          treeFerns.push({ slotIdx, x: wx, y: shrubAnchorY, z: wz, yaw, scale: sc, tiltX: 0, tiltZ: 0, isToppleable: true });
          placedTrunks.push({ x: wx, z: wz, r: 1.3 });
          outFloraFootprints?.push({ x: wx, z: wz, radius: 1.2, kind: 'shrub' });
        }
      }
    }

    // Collect interactive live flora nodes to register into FloraLifecycleSystem
    const liveNodes: LiveFloraNode[] = [];

    const buildSingleInstanced = (
      records: PlacementRecord[],
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      castShadow: boolean,
      receiveShadow: boolean,
      withWindBaseY: boolean,
      registerKind?: PrehistoricFloraKind,
      browseTier: BrowseTier = 'none'
    ) => {
      this.emitPooledSingle(
        chunkKey,
        scene,
        liveNodes,
        records,
        geo,
        mat,
        castShadow,
        receiveShadow,
        withWindBaseY,
        registerKind,
        browseTier
      );
    };

    const buildSplitTreeInstanced = (
      records: PlacementRecord[],
      trunkGeo: THREE.BufferGeometry,
      trunkMat: THREE.Material,
      canopyGeo: THREE.BufferGeometry,
      canopyMat: THREE.Material,
      kind: PrehistoricFloraKind,
      browseTier: BrowseTier
    ) => {
      this.emitPooledSplitTree(
        chunkKey,
        scene,
        liveNodes,
        records,
        trunkGeo,
        trunkMat,
        canopyGeo,
        canopyMat,
        kind,
        browseTier
      );
    };

    // --- Instantiate 100% Authentic Late Cretaceous Flora ---
    buildSingleInstanced(waterLilies, flora.waterLilyGeo, flora.waterLilyMat, false, true, true);
    buildSingleInstanced(equisetums, flora.equisetumGeo, flora.equisetumMat, false, true, true, 'equisetum', 'low');
    buildSingleInstanced(groundFerns, flora.groundFernGeo, flora.fernCardMat, false, true, true, 'ground_fern', 'low');

    buildSplitTreeInstanced(
      treeFerns,
      flora.treeFernTrunkGeo,
      flora.treeFernTrunkMat,
      flora.treeFernCrownGeo,
      flora.treeFernCrownMat,
      'tree_fern',
      'low'
    );
    buildSplitTreeInstanced(
      cycads,
      flora.cycadTrunkGeo,
      flora.cycadTrunkMat,
      flora.cycadCrownGeo,
      flora.cycadCrownMat,
      'cycad',
      'low'
    );
    buildSplitTreeInstanced(
      swampCypresses,
      flora.swampCypressTrunkGeo,
      flora.swampCypressTrunkMat,
      flora.swampCypressCanopyGeo,
      flora.swampCypressCanopyMat,
      'swamp_cypress',
      'high'
    );
    buildSplitTreeInstanced(
      metasequoias,
      flora.metasequoiaTrunkGeo,
      flora.metasequoiaTrunkMat,
      flora.metasequoiaCanopyGeo,
      flora.metasequoiaCanopyMat,
      'metasequoia',
      'high'
    );
    buildSplitTreeInstanced(
      ginkgos,
      flora.ginkgoTrunkGeo,
      flora.ginkgoTrunkMat,
      flora.ginkgoCanopyGeo,
      flora.ginkgoCanopyMat,
      'ginkgo',
      'high'
    );
    buildSplitTreeInstanced(
      araucarias,
      flora.araucariaTrunkGeo,
      flora.araucariaTrunkMat,
      flora.araucariaCanopyGeo,
      flora.araucariaCanopyMat,
      'araucaria',
      'high'
    );
    buildSplitTreeInstanced(
      elatocladusList,
      flora.elatocladusAlbertaensisTrunkGeo,
      flora.elatocladusAlbertaensisTrunkMat,
      flora.elatocladusAlbertaensisCanopyGeo,
      flora.elatocladusAlbertaensisCanopyMat,
      'elatocladus_albertaensis',
      'high'
    );
    buildSplitTreeInstanced(
      sequoitesList,
      flora.sequoitesDakotensisTrunkGeo,
      flora.sequoitesDakotensisTrunkMat,
      flora.sequoitesDakotensisCanopyGeo,
      flora.sequoitesDakotensisCanopyMat,
      'sequoites_dakotensis',
      'high'
    );
    buildSplitTreeInstanced(
      athrotaxitesList,
      flora.athrotaxitesBerryiTrunkGeo,
      flora.athrotaxitesBerryiTrunkMat,
      flora.athrotaxitesBerryiCanopyGeo,
      flora.athrotaxitesBerryiCanopyMat,
      'athrotaxites_berryi',
      'high'
    );
    buildSplitTreeInstanced(
      elatidesList,
      flora.elatidesCurvifoliaTrunkGeo,
      flora.elatidesCurvifoliaTrunkMat,
      flora.elatidesCurvifoliaCanopyGeo,
      flora.elatidesCurvifoliaCanopyMat,
      'elatides_curvifolia',
      'high'
    );
    buildSplitTreeInstanced(
      glyptostrobusList,
      flora.glyptostrobusNordenskioldiiTrunkGeo,
      flora.glyptostrobusNordenskioldiiTrunkMat,
      flora.glyptostrobusNordenskioldiiCanopyGeo,
      flora.glyptostrobusNordenskioldiiCanopyMat,
      'glyptostrobus_nordenskioldii',
      'high'
    );
    buildSplitTreeInstanced(
      mesocyparisList,
      flora.mesocyparisBorealisTrunkGeo,
      flora.mesocyparisBorealisTrunkMat,
      flora.mesocyparisBorealisCanopyGeo,
      flora.mesocyparisBorealisCanopyMat,
      'mesocyparis_borealis',
      'high'
    );
    buildSplitTreeInstanced(
      ginkgoAdiantoidesList,
      flora.ginkgoAdiantoidesTrunkGeo,
      flora.ginkgoAdiantoidesTrunkMat,
      flora.ginkgoAdiantoidesCanopyGeo,
      flora.ginkgoAdiantoidesCanopyMat,
      'ginkgo_adiantoides',
      'high'
    );

    // --- Instantiate Badlands Hoodoos, Ironstone Boulders & Alberta Strata Props ---
    buildSingleInstanced(hoodoosTall, BlockbenchFloraFactory.hoodooSentinelGeo, BlockbenchFloraFactory.strataRockMat, true, true, false);
    buildSingleInstanced(hoodoosWide, BlockbenchFloraFactory.hoodooStubGeo, BlockbenchFloraFactory.strataRockMat, true, true, false);
    buildSingleInstanced(hoodoosTwin, BlockbenchFloraFactory.hoodooTwinGeo, BlockbenchFloraFactory.strataRockMat, true, true, false);
    buildSingleInstanced(rocks, BlockbenchFloraFactory.boulderGeo, BlockbenchFloraFactory.strataRockMat, false, true, false);
    buildSingleInstanced(bearpawAmmonites, flora.bearpawAmmoniteRockGeo, flora.bearpawShaleMat, false, true, false);
    buildSingleInstanced(horseshoeCoalBeds, flora.horseshoeCoalBedGeo, flora.horseshoeCoalMat, false, true, false);
    buildSingleInstanced(scollardSkeletons, flora.scollardDinoSkeletonGeo, flora.scollardSkeletonMat, false, true, false);
    if (clearwaterTracks.length > 0) {
      const cwTrackGeo = BlockbenchPermianFlora.getBundle(windUniforms).trackwaySlabGeo;
      buildSingleInstanced(clearwaterTracks, cwTrackGeo, AssetCache.getClearwaterTarOutcropMaterial(), false, true, false);
    }
    buildSingleInstanced(milkRiverRocks, BlockbenchFloraFactory.boulderGeo, AssetCache.getMilkRiverOutcropMaterial(), false, true, false);

    // Register chunk's interactive flora into FloraLifecycleSystem & restore any sparse toppled stumps/logs!
    FloraLifecycleSystem.registerChunkFlora(chunkKey, liveNodes);
    TreeToppleSystem.restoreChunkToppledProps(chunkKey, liveNodes);
  }

  /**
   * Unified 1:1 Paleo-DEM Flora Populator (driven by EraWorldSpec.flora & EraWorldSpec.shader)
   * Guarantees authentic prehistoric vegetation with true 25–35m giant conifers where specified.
   */
  private static populatePaleoDemFlora(
    spec: EraWorldSpec,
    originX: number,
    originZ: number,
    chunkSize: number,
    scene: THREE.Scene,
    outMeshes: THREE.InstancedMesh[],
    outColliders?: CircleCollider[],
    outFloraFootprints?: FloraFootprint[],
    chunkKey = `${Math.round(originX / chunkSize)}_${Math.round(originZ / chunkSize)}`
  ) {
    BlockbenchFloraFactory.init();
    const windUniforms = AssetCache.getWindUniforms();
    const flora = BlockbenchPrehistoricFlora.getBundle(windUniforms);
    const permFlora = BlockbenchPermianFlora.getBundle(windUniforms);

    const waterLilies: PlacementRecord[] = [];
    const equisetums: PlacementRecord[] = [];
    const groundFerns: PlacementRecord[] = [];
    const treeFerns: PlacementRecord[] = [];
    const swampCypresses: PlacementRecord[] = [];
    const metasequoias: PlacementRecord[] = [];
    const cycads: PlacementRecord[] = [];
    const ginkgos: PlacementRecord[] = [];
    const araucarias: PlacementRecord[] = [];
    const podocarps: PlacementRecord[] = [];
    const angiospermTrees: PlacementRecord[] = [];
    const riverbankBlossoms: PlacementRecord[] = [];
    const clubmosses: PlacementRecord[] = [];
    const sphagnumPads: PlacementRecord[] = [];
    const mossyLogs: PlacementRecord[] = [];
    const palms: PlacementRecord[] = [];
    const rocks: PlacementRecord[] = [];
    const austrosequoias: PlacementRecord[] = [];
    const lovelleas: PlacementRecord[] = [];
    const taeniopterisList: PlacementRecord[] = [];
    const phyllopteroidesList: PlacementRecord[] = [];
    const ginkgoAustralisList: PlacementRecord[] = [];
    const ginkgoLeafScatters: PlacementRecord[] = [];
    const phyllothecaList: PlacementRecord[] = [];
    const roebuckiaList: PlacementRecord[] = [];
    const sphenopterisList: PlacementRecord[] = [];
    const dicroidiumList: PlacementRecord[] = [];
    const cylomeiaList: PlacementRecord[] = [];
    const ginkgoDigitataList: PlacementRecord[] = [];
    const permCalamites: PlacementRecord[] = [];
    const permPsaronius: PlacementRecord[] = [];
    const permWalchias: PlacementRecord[] = [];
    const permCordaites: PlacementRecord[] = [];
    const permSeedFerns: PlacementRecord[] = [];
    const pinusMundayis: PlacementRecord[] = [];
    const gunflintStromatolites: PlacementRecord[] = [];
    const silurianReefs: PlacementRecord[] = [];
    // Phase 1: Boreal Conifers, Redwoods & Ginkgophytes (Canada/Arctic & Asia/Siberia)
    const elatocladusAlbertaensisList: PlacementRecord[] = [];
    const sequoitesDakotensisList: PlacementRecord[] = [];
    const athrotaxitesBerryiList: PlacementRecord[] = [];
    const elatidesCurvifoliaList: PlacementRecord[] = [];
    const glyptostrobusNordenskioldiiList: PlacementRecord[] = [];
    const metasequoiaFoxiiList: PlacementRecord[] = [];
    const mesocyparisBorealisList: PlacementRecord[] = [];
    const ginkgoAdiantoidesList: PlacementRecord[] = [];
    const ginkgoDissectaList: PlacementRecord[] = [];
    const larixAltoborealisList: PlacementRecord[] = [];
    const liaoningocladusBoiiList: PlacementRecord[] = [];
    const ginkgoApodesList: PlacementRecord[] = [];
    const ginkgoNeimengensisList: PlacementRecord[] = [];
    const czekanowskiaRigidaList: PlacementRecord[] = [];
    const sphenobaieraLongifoliaList: PlacementRecord[] = [];
    const yanliaoaSinensisList: PlacementRecord[] = [];
    const pseudotorelliaLongifoliaList: PlacementRecord[] = [];
    const parataxodiumJacutensisList: PlacementRecord[] = [];
    const piceoxylonBurejenseList: PlacementRecord[] = [];
    const sequoioxylonDimyenseList: PlacementRecord[] = [];
    const isAustralianRegion =
      spec.id === 'eromanga_winton' ||
      spec.id === 'flat_rocks_victoria' ||
      spec.id === 'wa_gingin_miria';
    const isTriassicHawkesbury = spec.id === 'triassic_hawkesbury';

    const placedTrunks: { x: number; z: number; r: number }[] = [];
    const isTooClose = (x: number, z: number, minDist: number) =>
      placedTrunks.some((t) => (t.x - x) ** 2 + (t.z - z) ** 2 < (minDist + t.r) ** 2);

    const hasTree = (t: 'metasequoia' | 'araucaria' | 'cypress' | 'ginkgo' | 'palm' | 'podocarp' | 'angiosperm_tree') =>
      spec.flora.primaryTrees.includes(t);
    const hasUnderstory = (
      u: 'fern' | 'equisetum' | 'cycad' | 'treefern' | 'waterlily' | 'blossom_understory' | 'clubmoss' | 'sphagnum_moss'
    ) => spec.flora.understory.includes(u);
    const eromangaChunkContinent =
      spec.id === 'eromanga_winton' ? classifyUnifiedContinentRegion(originX, originZ) : null;
    const eromangaChunkSector =
      spec.id === 'eromanga_winton' ? getUnifiedCretaceousSectorAt(originX, originZ) : null;
    const isCanadianShieldChunk = eromangaChunkContinent === 'canadian_shield_manitoba';
    const shieldHorizon = isCanadianShieldChunk ? getActiveSiteStrataHorizon() : 'mesozoic';
    const shieldZone = isCanadianShieldChunk
      ? resolvePuzzleZoneAtWorldPos('eromanga_winton', originX, originZ)
      : null;
    const shieldHorizonSpec = shieldZone
      ? getActiveHorizonSpecForZone(shieldZone, shieldHorizon)
      : null;
    const eromangaChunkState =
      spec.id === 'eromanga_winton' && eromangaChunkContinent === 'australia_png'
        ? classifyEromangaState(originX, originZ)
        : null;
    const activeHabitat: FloraHabitatId =
      spec.id === 'ediacaran_nilpena'
        ? 'precambrian_barren'
        : spec.id === 'solomon_islands'
          ? 'pelagic_ocean'
          : spec.id === 'suncarved_canyons' || eromangaChunkSector?.id === 'goio_ere_caiua_br'
            ? 'arid_sandstone_desert'
            : eromangaChunkSector?.id === 'hudspeth_coast_oregon_usa'
              ? 'canadian_shield_cool_coast'
              : isCanadianShieldChunk && shieldHorizonSpec
                ? shieldHorizonSpec.habitat
                : eromangaChunkContinent === 'antarctica' || eromangaChunkState === 'vic' || eromangaChunkState === 'tas'
                  ? 'polar_rift'
                  : eromangaChunkContinent === 'obsidian_caldera' || eromangaChunkContinent === 'redstone_plateau'
                    ? 'volcanic_jungle'
                    : eromangaChunkContinent === 'uk_chalk'
                      ? 'chalk_coast'
                      : eromangaChunkContinent === 'mongolia_gobi'
                        ? 'gobi_steppe'
                        : 'subtropical_floodplain';
    const activeEraForFlora =
      eromangaChunkSector?.id === 'jagua_lagoon_cuba'
        ? 'JURASSIC'
        : isCanadianShieldChunk && shieldHorizonSpec
          ? shieldHorizonSpec.eraCategory
          : spec.eraCategory;
    const zealandiaSlice = spec.id === 'zealandia' ? getZealandiaSlice() : null;
    if (
      zealandiaSlice === 'nc_submerged_75ma' ||
      spec.id === 'solomon_islands' ||
      spec.id === 'ediacaran_nilpena' ||
      activeHabitat === 'precambrian_barren' ||
      activeHabitat === 'pelagic_ocean'
    ) {
      return [];
    }
    const isCaiuaChunk = eromangaChunkSector?.id === 'goio_ere_caiua_br';
    const stateTreeDensityMult =
      zealandiaSlice === 'nc_reemergence_30ma'
        ? 1.56
        : zealandiaSlice === 'nz_late_cretaceous'
          ? 1.36
          : isCaiuaChunk
            ? 0.42
            : eromangaChunkState === 'tas'
              ? 1.48
              : eromangaChunkState === 'vic'
                ? 1.15
                : eromangaChunkState === 'wa'
                  ? 0.56
                  : eromangaChunkState === 'sa'
                    ? 0.52
                    : 1.0;
    const stateUnderstoryMult =
      zealandiaSlice === 'nc_reemergence_30ma'
        ? 1.52
        : zealandiaSlice === 'nz_late_cretaceous'
          ? 1.45
          : isCaiuaChunk
            ? 0.48
            : eromangaChunkState === 'tas'
              ? 1.42
              : eromangaChunkState === 'vic'
                ? 1.28
                : eromangaChunkState === 'wa'
                  ? 0.62
                  : 1.0;
    const treeChance = THREE.MathUtils.clamp(0.14 * spec.flora.treeDensity * stateTreeDensityMult, 0.04, 0.30);
    const understoryChance = THREE.MathUtils.clamp(0.45 * spec.flora.understoryDensity * stateUnderstoryMult, 0.16, 0.82);
    const giantConifers = spec.flora.giantConifers;
    const isFayumMangrove = spec.id === 'fayum_coast';
    const isWetBayou =
      activeHabitat !== 'arid_sandstone_desert' &&
      activeHabitat !== 'gobi_steppe' &&
      (spec.id === 'aguja_bayou' ||
        spec.id === 'pebas_basin' ||
        spec.id === 'rio_do_rasto_brazil' ||
        spec.id === 'flat_rocks_victoria' ||
        spec.id === 'eromanga_winton' ||
        spec.id === 'zealandia' ||
        spec.id === 'tremp_basin' ||
        spec.id === 'patagonia_neuquen' ||
        spec.id === 'anacleto_patagonia' ||
        spec.id === 'laramidia_cedar_mountain' ||
        spec.id === 'folkestone_chalk_uk' ||
        spec.id === 'two_medicine_bynum' ||
        spec.id === 'hell_creek_garfield' ||
        spec.id === 'antlers_atoka_ok' ||
        spec.id === 'burkhant_dornogovi_mn' ||
        spec.id === 'antarctica_james_ross' ||
        spec.id === 'tasman_rift_92ma' ||
        spec.id === 'north_panthalassa_beringia' ||
        isFayumMangrove);

    const half = chunkSize * 0.5;
    const step = 4.6;
    let slotIdx = 0;

    for (let lx = -half + 2.0; lx < half - 1.5; lx += step) {
      for (let lz = -half + 2.0; lz < half - 1.5; lz += step) {
        slotIdx++;
        const jx = (this.seededRand(originX + lx, originZ + lz, 91) - 0.5) * 3.1;
        const jz = (this.seededRand(originX + lx, originZ + lz, 92) - 0.5) * 3.1;
        const wx = originX + lx + jx;
        const wz = originZ + lz + jz;

        const campClearR = isTriassicHawkesbury ? 14.0 : 26.0;
        if (Math.hypot(wx, wz) < campClearR) continue;
        if (spec.spawnCamps.some((c) => Math.hypot(wx - c.worldX, wz - c.worldZ) < campClearR)) continue;

        const sample = RealTerrainDEM.sampleTerrain(wx, wz);
        const triY = RealTerrainDEM.getTerrainHeight(wx, wz);
        const rawY = RealTerrainDEM.getRawHeight(wx, wz);
        const groundY = triY;
        const effWaterY = getEffectiveWaterLevel(wx, wz);
        // Check 4 footprint corners (±0.65m) so no bush, tree, or flower straddles into ocean waves!
        const minFootY = Math.min(
          triY,
          rawY,
          RealTerrainDEM.getTerrainHeight(wx + 0.65, wz),
          RealTerrainDEM.getTerrainHeight(wx - 0.65, wz),
          RealTerrainDEM.getTerrainHeight(wx, wz + 0.65),
          RealTerrainDEM.getTerrainHeight(wx, wz - 0.65)
        );
        const aboveWater = minFootY - effWaterY;
        const aboveBaseWater = triY - RIVER_WATER_LEVEL;
        const r1 = this.seededRand(wx, wz, 93);
        const r2 = this.seededRand(wx, wz, 94);
        const rTree = this.seededRand(wx, wz, 95);
        const yaw = this.seededRand(wx, wz, 96) * Math.PI * 2;
        const tiltX = (this.seededRand(wx, wz, 97) - 0.5) * 0.07;
        const tiltZ = (this.seededRand(wx, wz, 98) - 0.5) * 0.07;

        // Shallow intertidal Fayum mangrove stand sprouting directly from lagoon edges
        if (isFayumMangrove && aboveBaseWater >= -0.45 && aboveBaseWater < 0.35 && sample.slope <= 0.25) {
          if (r1 < 0.14 && !isTooClose(wx, wz, 5.2)) {
            const sc = 0.88 + r2 * 0.44;
            const cId = `trunk_${chunkKey}_mangrove_${slotIdx}`;
            const rad = 0.72 * sc;
            swampCypresses.push({
              slotIdx,
              x: wx,
              y: groundY - 0.08,
              z: wz,
              yaw,
              scale: sc,
              tiltX,
              tiltZ,
              colliderId: cId,
              colliderRadius: rad,
              isToppleable: false,
            });
            placedTrunks.push({ x: wx, z: wz, r: 2.4 * sc });
            outColliders?.push({ id: cId, x: wx, z: wz, radius: rad, kind: 'tree' });
            outFloraFootprints?.push({ x: wx, z: wz, radius: 2.0, kind: 'juniper' });
            continue;
          }
        }

        const isAustralianSpot =
          isAustralianRegion &&
          (spec.id !== 'eromanga_winton' || classifyUnifiedContinentRegion(wx, wz) === 'australia_png');
        const ptAuState = !isAustralianSpot
          ? null
          : spec.id === 'flat_rocks_victoria'
            ? 'vic'
            : spec.id === 'wa_gingin_miria'
              ? 'wa'
              : classifyEromangaState(wx, wz);
        const ptWaBasin = ptAuState === 'wa' ? classifyWaSubBasin(wx, wz) : null;

        // Phyllotheca: strictly in shallow water margins, mudflats & billabongs (0m to -0.5m)
        if (
          ((isAustralianSpot &&
            (ptAuState === 'vic' || ptAuState === 'qld' || ptAuState === 'nsw' || ptAuState === 'nt') &&
            r1 < 0.26) ||
            (isTriassicHawkesbury && r1 < 0.34)) &&
          aboveWater >= -0.50 &&
          aboveWater <= 0.14 &&
          sample.slope <= 0.24
        ) {
          phyllothecaList.push({
            slotIdx,
            x: wx,
            y: groundY,
            z: wz,
            yaw,
            scale: 0.88 + r2 * 0.44,
            tiltX: tiltX * 0.4,
            tiltZ: tiltZ * 0.4,
          });
          continue;
        }

        if (aboveBaseWater < -0.15 && aboveBaseWater > -1.75) {
          if (
            !isTriassicHawkesbury &&
            activeEraForFlora !== 'PERMIAN' &&
            activeEraForFlora !== 'TRIASSIC' &&
            activeEraForFlora !== 'JURASSIC' &&
            hasUnderstory('waterlily') &&
            r1 < 0.24
          ) {
            waterLilies.push({
              slotIdx,
              x: wx,
              y: RIVER_WATER_LEVEL + 0.03,
              z: wz,
              yaw,
              scale: 0.8 + r2 * 0.5,
              tiltX: 0,
              tiltZ: 0,
            });
          }
          continue;
        }
        // PALEOZOIC CARBONATE REEF SEA (Ordovician ~450 Ma / Middle Devonian ~387 Ma):
        // STRICTLY ZERO vascular land trees, ferns, or grasses! Scatter ONLY submerged/shoal carbonate reef mounds
        // (stromatoporoids & tabulate coral boulders) using the existing rocks InstancedMesh (0 extra draw calls).
        if (activeHabitat === 'paleozoic_carbonate_reef') {
          if (r1 < 0.24 && aboveWater > -4.8 && aboveWater < 0.85 && !isTooClose(wx, wz, 3.0)) {
            const sc = 0.85 + r2 * 1.15;
            rocks.push({
              slotIdx,
              x: wx,
              y: groundY - 0.34,
              z: wz,
              yaw,
              scale: sc,
              tiltX: tiltX * 0.4,
              tiltZ: tiltZ * 0.4,
            });
            placedTrunks.push({ x: wx, z: wz, r: 1.5 * sc });
            if (aboveWater > -0.8) {
              outColliders?.push({ id: `reef_${chunkKey}_${slotIdx}`, x: wx, z: wz, radius: 0.72 * sc, kind: 'boulder' });
            }
          }
          continue;
        }

        // PALEOPROTEROZOIC GUNFLINT IRON FORMATION (~1.88 Ga · Lake Superior / Slate Islands ON):
        // STRICTLY ZERO land plants! Scatter ONLY domed & conical banded red-jasper/dark-chert Gunflint Stromatolite
        // Mounds lining shallow iron-tinted shore waters + mineable Banded Iron Ore veins on exposed shore rock.
        if (activeHabitat === 'gunflint_stromatolite_shore') {
          if (aboveWater > -2.2 && aboveWater < 1.65 && r1 < 0.28 && !isTooClose(wx, wz, 2.4)) {
            const sc = 0.82 + r2 * 0.65;
            gunflintStromatolites.push({
              slotIdx,
              x: wx,
              y: groundY - 0.08,
              z: wz,
              yaw,
              scale: sc,
              tiltX: tiltX * 0.35,
              tiltZ: tiltZ * 0.35,
            });
            placedTrunks.push({ x: wx, z: wz, r: 1.25 * sc });
          } else if (aboveWater > 0.35 && sample.slope <= 0.30 && r1 >= 0.28 && r1 < 0.42 && !isTooClose(wx, wz, 3.2)) {
            const sc = 0.82 + r2 * 0.78;
            const g = this.sampleRockGround(wx, wz, 0.75 * sc);
            if (g) {
              rocks.push({
                slotIdx,
                x: wx,
                y: g.minEdgeY - 0.36,
                z: wz,
                yaw,
                scale: sc,
                tiltX: 0,
                tiltZ: 0,
              });
              placedTrunks.push({ x: wx, z: wz, r: 1.45 * sc });
              outColliders?.push({
                id: `gunflint_iron_${chunkKey}_${slotIdx}`,
                x: wx,
                z: wz,
                radius: 0.78 * sc,
                kind: 'boulder',
              });
            }
          }
          continue;
        }

        // SILURIAN SHALLOW SEA (~430–420 Ma · Halton / Niagara Escarpment ON):
        // STRICTLY ZERO land plants! Warm tropical Lockport/Amabel dolostone reef floor populated with
        // Horn Corals (Enterolasma), patch corals & swaying sea-lily crinoids right beside Eurypterus remipes.
        if (activeHabitat === 'silurian_coral_crinoid_reef') {
          if (aboveWater > -6.8 && aboveWater < 0.55 && r1 < 0.32 && !isTooClose(wx, wz, 2.6)) {
            const sc = 0.85 + r2 * 0.70;
            silurianReefs.push({
              slotIdx,
              x: wx,
              y: groundY - 0.10,
              z: wz,
              yaw,
              scale: sc,
              tiltX: tiltX * 0.35,
              tiltZ: tiltZ * 0.35,
            });
            placedTrunks.push({ x: wx, z: wz, r: 1.4 * sc });
          } else if (aboveWater > -4.8 && aboveWater < 0.85 && r1 >= 0.32 && r1 < 0.40 && !isTooClose(wx, wz, 3.4)) {
            const sc = 0.82 + r2 * 0.95;
            rocks.push({
              slotIdx,
              x: wx,
              y: groundY - 0.34,
              z: wz,
              yaw,
              scale: sc,
              tiltX: tiltX * 0.4,
              tiltZ: tiltZ * 0.4,
            });
            placedTrunks.push({ x: wx, z: wz, r: 1.5 * sc });
          }
          continue;
        }

        // STRICT TERRESTRIAL WATER GUARD: NEVER spawn any land tree, fern, cycadoid, grass tuft, or flower at/below effWaterY + 0.35m!
        if (aboveWater <= 0.35) continue;

        // Reject steep cliff faces (slope > 0.30) so boulders/flora never hang off sheer walls
        if (sample.slope > 0.30) {
          continue;
        }

        // TERRESTRIAL PALEOZOIC COAL SWAMPS & PERMIAN REDBEDS (Chignecto ~312 Ma & Northumberland PEI ~285 Ma):
        // Cross-link existing Calamites giant horsetails, Psaronius tree ferns, Cordaites, Walchia & seed ferns — ZERO duplicate meshes!
        if (isCanadianShieldChunk && activeHabitat === 'permian_redbeds') {
          const isCoalSwamp = shieldZone?.id === 'chignecto_cumberland_coal_ns';
          if (sample.normalY >= 0.72 && r1 < (isCoalSwamp ? 0.24 : 0.14) && !isTooClose(wx, wz, 2.2)) {
            const sc = 0.85 + r2 * 0.65;
            if (isCoalSwamp && (aboveWater < 4.5 || r2 < 0.45)) {
              permCalamites.push({
                slotIdx,
                x: wx,
                y: minFootY - 0.10,
                z: wz,
                yaw,
                scale: sc * 1.05,
                tiltX: tiltX * 0.35,
                tiltZ: tiltZ * 0.35,
                colliderId: `tree_${chunkKey}_calamites_${slotIdx}`,
                colliderRadius: 0.45 * sc,
                isToppleable: true,
              });
              placedTrunks.push({ x: wx, z: wz, r: 1.6 * sc });
              outColliders?.push({ id: `tree_${chunkKey}_calamites_${slotIdx}`, x: wx, z: wz, radius: 0.45 * sc, kind: 'tree' });
            } else if (isCoalSwamp && r2 < 0.72) {
              permPsaronius.push({
                slotIdx,
                x: wx,
                y: minFootY - 0.10,
                z: wz,
                yaw,
                scale: sc,
                tiltX: tiltX * 0.35,
                tiltZ: tiltZ * 0.35,
                colliderId: `tree_${chunkKey}_psaronius_${slotIdx}`,
                colliderRadius: 0.55 * sc,
                isToppleable: true,
              });
              placedTrunks.push({ x: wx, z: wz, r: 1.8 * sc });
              outColliders?.push({ id: `tree_${chunkKey}_psaronius_${slotIdx}`, x: wx, z: wz, radius: 0.55 * sc, kind: 'tree' });
            } else if (r2 < 0.55) {
              permWalchias.push({
                slotIdx,
                x: wx,
                y: minFootY - 0.12,
                z: wz,
                yaw,
                scale: sc,
                tiltX: tiltX * 0.3,
                tiltZ: tiltZ * 0.3,
                colliderId: `tree_${chunkKey}_walchia_${slotIdx}`,
                colliderRadius: 0.6 * sc,
                isToppleable: true,
              });
              placedTrunks.push({ x: wx, z: wz, r: 2.1 * sc });
              outColliders?.push({ id: `tree_${chunkKey}_walchia_${slotIdx}`, x: wx, z: wz, radius: 0.6 * sc, kind: 'tree' });
            } else {
              permCordaites.push({
                slotIdx,
                x: wx,
                y: minFootY - 0.12,
                z: wz,
                yaw,
                scale: sc * 0.95,
                tiltX: tiltX * 0.3,
                tiltZ: tiltZ * 0.3,
                colliderId: `tree_${chunkKey}_cordaites_${slotIdx}`,
                colliderRadius: 0.55 * sc,
                isToppleable: true,
              });
              placedTrunks.push({ x: wx, z: wz, r: 2.0 * sc });
              outColliders?.push({ id: `tree_${chunkKey}_cordaites_${slotIdx}`, x: wx, z: wz, radius: 0.55 * sc, kind: 'tree' });
            }
          } else if (r1 < (isCoalSwamp ? 0.52 : 0.36)) {
            permSeedFerns.push({
              slotIdx,
              x: wx,
              y: minFootY - 0.04,
              z: wz,
              yaw,
              scale: 0.8 + r2 * 0.55,
              tiltX: tiltX * 0.4,
              tiltZ: tiltZ * 0.4,
            });
          } else if (isCoalSwamp && r1 < 0.60 && !isTooClose(wx, wz, 2.0)) {
            mossyLogs.push({
              slotIdx,
              x: wx,
              y: groundY - 0.06,
              z: wz,
              yaw,
              scale: 0.9 + r2 * 0.45,
              tiltX: tiltX * 0.3,
              tiltZ: tiltZ * 0.3,
            });
            placedTrunks.push({ x: wx, z: wz, r: 1.3 });
          } else if (r1 > 0.90 && !isTooClose(wx, wz, 2.4)) {
            const sc = 0.78 + r2 * 0.85;
            const g = this.sampleRockGround(wx, wz, 0.72 * sc);
            if (g) {
              rocks.push({ slotIdx, x: wx, y: g.minEdgeY - 0.36, z: wz, yaw, scale: sc, tiltX: 0, tiltZ: 0 });
              outColliders?.push({ id: `rock_${chunkKey}_${slotIdx}`, x: wx, z: wz, radius: 0.68 * sc, kind: 'boulder' });
            }
          }
          continue;
        }

        // Scattered Equisetites horsetails strictly above high-tide mark along sandy beaches (effWaterY + 0.42m .. +2.1m)
        if (aboveWater > 0.42 && aboveWater < 2.1 && hasUnderstory('equisetum') && r1 < 0.22 && sample.slope < 0.20) {
          equisetums.push({
            slotIdx,
            x: wx,
            y: groundY - 0.05,
            z: wz,
            yaw,
            scale: 0.86 + r2 * 0.52,
            tiltX: tiltX * 0.5,
            tiltZ: tiltZ * 0.5,
          });
          outFloraFootprints?.push({ x: wx, z: wz, radius: 0.85, kind: 'shrub' });
          continue;
        }

        const caiuaSpot =
          spec.id === 'eromanga_winton' ? evaluateCaiuaOasisTerrainAndWater(wx, wz) : null;
        if (caiuaSpot && caiuaSpot.inSector) {
          if (aboveWater <= 0.35 || sample.slope > 0.30) {
            continue;
          }
          const distToOasisWater = Math.hypot(wx - caiuaSpot.nearestWaterX, wz - caiuaSpot.nearestWaterZ);
          const nearOasisMargin = caiuaSpot.shoreWetMask > 0.08 || distToOasisWater < 19.5;
          if (nearOasisMargin) {
            if (sample.normalY >= 0.72 && r1 < 0.08 && !isTooClose(wx, wz, 5.2)) {
              const sc = 0.85 + r2 * 0.42;
              const cId = `trunk_${chunkKey}_araucaria_${slotIdx}`;
              const rad = 0.62 * sc;
              araucarias.push({
                slotIdx,
                x: wx,
                y: minFootY - 0.14,
                z: wz,
                yaw,
                scale: sc,
                tiltX,
                tiltZ,
                colliderId: cId,
                colliderRadius: rad,
                isToppleable: true,
              });
              placedTrunks.push({ x: wx, z: wz, r: 2.4 * sc });
              outColliders?.push({ id: cId, x: wx, z: wz, radius: rad, kind: 'tree' });
            } else if (sample.normalY >= 0.72 && r1 < 0.18 && !isTooClose(wx, wz, 3.8)) {
              const sc = 0.92 + r2 * 0.44;
              const cId = `trunk_${chunkKey}_palm_${slotIdx}`;
              const rad = 0.42 * sc;
              palms.push({
                slotIdx,
                x: wx,
                y: minFootY - 0.12,
                z: wz,
                yaw,
                scale: sc,
                tiltX,
                tiltZ,
                colliderId: cId,
                colliderRadius: rad,
                isToppleable: true,
              });
              placedTrunks.push({ x: wx, z: wz, r: 1.7 * sc });
              outColliders?.push({ id: cId, x: wx, z: wz, radius: rad, kind: 'tree' });
            } else if (r1 < 0.34 && aboveWater < 1.8) {
              equisetums.push({
                slotIdx,
                x: wx,
                y: minFootY - 0.05,
                z: wz,
                yaw,
                scale: 0.84 + r2 * 0.45,
                tiltX: tiltX * 0.4,
                tiltZ: tiltZ * 0.4,
              });
            } else if (r1 < 0.56) {
              if (r2 < 0.42 && !isTooClose(wx, wz, 2.2)) {
                cycads.push({
                  slotIdx,
                  x: wx,
                  y: minFootY - 0.06,
                  z: wz,
                  yaw,
                  scale: 0.78 + r2 * 0.42,
                  tiltX,
                  tiltZ,
                  isToppleable: true,
                });
              } else {
                groundFerns.push({
                  slotIdx,
                  x: wx,
                  y: minFootY - 0.04,
                  z: wz,
                  yaw,
                  scale: 0.80 + r2 * 0.46,
                  tiltX,
                  tiltZ,
                });
              }
            }
          } else {
            // Open dry aeolian sand dunes: very sparse hardy desert cycad scrub & sandstone boulders ONLY
            if (r1 < 0.032 && !isTooClose(wx, wz, 3.6)) {
              cycads.push({
                slotIdx,
                x: wx,
                y: minFootY - 0.06,
                z: wz,
                yaw,
                scale: 0.68 + r2 * 0.36,
                tiltX,
                tiltZ,
                isToppleable: true,
              });
            } else if (r1 > 0.91 && !isTooClose(wx, wz, 3.4)) {
              const sc = 0.65 + r2 * 0.75;
              const g = this.sampleRockGround(wx, wz, 0.74 * sc);
              if (g) {
                rocks.push({ slotIdx, x: wx, y: g.minEdgeY - 0.38, z: wz, yaw, scale: sc, tiltX: 0, tiltZ: 0 });
                outColliders?.push({ id: `rock_${chunkKey}_${slotIdx}`, x: wx, z: wz, radius: 0.68 * sc, kind: 'boulder' });
              }
            }
          }
          continue;
        }

        const nearWater = aboveWater < 3.4 || sample.distanceToRiver < 55;
        const dampGravelBar = aboveWater > 0.65 && (aboveWater < 2.8 || sample.distanceToRiver < 42);
        const minTreeElevation = (ptAuState ?? (isAustralianSpot ? eromangaChunkState : null)) === 'wa' ? 2.6 : isWetBayou ? 0.95 : 1.55;
        if (r1 < treeChance && aboveWater > minTreeElevation && sample.normalY >= 0.72) {
          if (isAustralianSpot) {
            if (ptAuState === 'qld' && aboveWater > 2.4 && rTree < 0.34 && !isTooClose(wx, wz, 6.2)) {
              const sc = 1.05 + r2 * 0.50;
              const cId = `trunk_${chunkKey}_austrosequoia_${slotIdx}`;
              const rad = 0.68 * sc;
              austrosequoias.push({
                slotIdx,
                x: wx,
                y: minFootY - 0.14,
                z: wz,
                yaw,
                scale: sc,
                tiltX,
                tiltZ,
                colliderId: cId,
                colliderRadius: rad,
                isToppleable: sc < 1.35,
              });
              placedTrunks.push({ x: wx, z: wz, r: 2.6 * sc });
              outColliders?.push({ id: cId, x: wx, z: wz, radius: rad, kind: 'tree' });
              outFloraFootprints?.push({ x: wx, z: wz, radius: 2.2 * Math.min(sc, 1.8), kind: 'juniper' });
              const sx = wx + Math.cos(yaw + 0.7) * 1.45;
              const sz = wz + Math.sin(yaw + 0.7) * 1.45;
              const sy = RealTerrainDEM.getTerrainHeight(sx, sz);
              if (sy > getEffectiveWaterLevel(sx, sz) + 0.4) {
                sphenopterisList.push({
                  slotIdx: slotIdx + 10000,
                  x: sx,
                  y: sy - 0.03,
                  z: sz,
                  yaw: yaw + 1.2,
                  scale: 0.88 + r2 * 0.35,
                  tiltX: 0,
                  tiltZ: 0,
                });
              }
              continue;
            }
            if (
              (ptAuState === 'qld' || ptAuState === 'nsw' || ptAuState === 'vic') &&
              (aboveWater < 6.8 || nearWater) &&
              rTree >= 0.34 &&
              rTree < 0.54 &&
              !isTooClose(wx, wz, 3.8)
            ) {
              const sc = 0.88 + r2 * 0.38;
              const cId = `trunk_${chunkKey}_lovellea_${slotIdx}`;
              const rad = 0.38 * sc;
              lovelleas.push({
                slotIdx,
                x: wx,
                y: minFootY - 0.08,
                z: wz,
                yaw,
                scale: sc,
                tiltX,
                tiltZ,
                colliderId: cId,
                colliderRadius: rad,
                isToppleable: false,
              });
              placedTrunks.push({ x: wx, z: wz, r: 1.6 * sc });
              outColliders?.push({ id: cId, x: wx, z: wz, radius: rad, kind: 'tree' });
              continue;
            }
            if (
              (ptAuState === 'qld' || ptAuState === 'vic') &&
              aboveWater > 1.5 &&
              rTree >= 0.54 &&
              rTree < 0.72 &&
              !isTooClose(wx, wz, 4.8)
            ) {
              const sc = 0.90 + r2 * 0.38;
              const cId = `trunk_${chunkKey}_ginkgo_australis_${slotIdx}`;
              const rad = 0.52 * sc;
              ginkgoAustralisList.push({
                slotIdx,
                x: wx,
                y: minFootY - 0.12,
                z: wz,
                yaw,
                scale: sc,
                tiltX,
                tiltZ,
                colliderId: cId,
                colliderRadius: rad,
                isToppleable: sc < 1.15,
              });
              placedTrunks.push({ x: wx, z: wz, r: 2.1 * sc });
              outColliders?.push({ id: cId, x: wx, z: wz, radius: rad, kind: 'tree' });
              if (ptAuState === 'vic') {
                const lx1 = wx + Math.cos(yaw) * 1.15;
                const lz1 = wz + Math.sin(yaw) * 1.15;
                const ly1 = RealTerrainDEM.getTerrainHeight(lx1, lz1);
                if (ly1 > getEffectiveWaterLevel(lx1, lz1) + 0.35) {
                  ginkgoLeafScatters.push({
                    slotIdx: slotIdx + 20000,
                    x: lx1,
                    y: ly1 + 0.015,
                    z: lz1,
                    yaw: yaw + 0.9,
                    scale: 0.92 + r2 * 0.42,
                    tiltX: 0,
                    tiltZ: 0,
                  });
                }
              }
              continue;
            }
          }

          if (isTriassicHawkesbury) {
            // Strictly pre-flowering-plant Triassic canopy: Ginkgo digitata + Voltziopsis/Araucaria conifers (ZERO angiosperms)
            if (rTree < 0.34 && !isTooClose(wx, wz, 5.0)) {
              const sc = 0.88 + r2 * 0.42;
              const cId = `trunk_${chunkKey}_ginkgo_digitata_${slotIdx}`;
              const rad = 0.52 * sc;
              ginkgoDigitataList.push({
                slotIdx,
                x: wx,
                y: minFootY - 0.12,
                z: wz,
                yaw,
                scale: sc,
                tiltX,
                tiltZ,
                colliderId: cId,
                colliderRadius: rad,
                isToppleable: sc < 1.15,
              });
              placedTrunks.push({ x: wx, z: wz, r: 2.1 * sc });
              outColliders?.push({ id: cId, x: wx, z: wz, radius: rad, kind: 'tree' });
              const lx1 = wx + Math.cos(yaw) * 1.1;
              const lz1 = wz + Math.sin(yaw) * 1.1;
              const ly1 = RealTerrainDEM.getTerrainHeight(lx1, lz1);
              if (ly1 > getEffectiveWaterLevel(lx1, lz1) + 0.35) {
                ginkgoLeafScatters.push({
                  slotIdx: slotIdx + 25000,
                  x: lx1,
                  y: ly1 + 0.015,
                  z: lz1,
                  yaw: yaw + 0.8,
                  scale: 0.88 + r2 * 0.38,
                  tiltX: 0,
                  tiltZ: 0,
                });
              }
              continue;
            }
          }

          let stateTreePool = spec.flora.primaryTrees;
          const activeAuState = ptAuState ?? eromangaChunkState;
          if (isCanadianShieldChunk) {
            // Early Cretaceous Chaswood Basin (Musquodoboit, NS): harvestable Pinus mundayi (oldest known pine!)
            if (
              shieldZone?.id === 'musquodoboit_chaswood_ns' &&
              shieldHorizon === 'mesozoic' &&
              activeHabitat === 'appalachia_temperate_forest' &&
              rTree < 0.48 &&
              !isTooClose(wx, wz, 5.2)
            ) {
              const sc = 0.92 + r2 * 0.42;
              const cId = `trunk_${chunkKey}_pinus_mundayi_${slotIdx}`;
              const rad = 0.56 * sc;
              pinusMundayis.push({
                slotIdx,
                x: wx,
                y: minFootY - 0.12,
                z: wz,
                yaw,
                scale: sc,
                tiltX,
                tiltZ,
                colliderId: cId,
                colliderRadius: rad,
                isToppleable: sc < 1.18,
              });
              placedTrunks.push({ x: wx, z: wz, r: 2.3 * sc });
              outColliders?.push({ id: cId, x: wx, z: wz, radius: rad, kind: 'tree' });
              outFloraFootprints?.push({ x: wx, z: wz, radius: 1.9 * Math.min(sc, 1.6), kind: 'juniper' });
              continue;
            }
            const szId = shieldZone?.id ?? '';
            const isRussiaShieldZone = szId.endsWith('_ru');
            const isHighArcticZone =
              szId === 'north_baffin_bay_arctic' ||
              szId === 'kangerlussuaq_inland_gl' ||
              szId === 'dicksonfjorden_spitsbergen_sj' ||
              szId.includes('_nu') ||
              szId.includes('_nwt');
            const isAlbertaShieldZone =
              szId.includes('_ab') || szId === 'dinosaur_park_alberta_ca';
            const isSaskZone = szId.includes('_sk') || szId.includes('_mb');

            if (isRussiaShieldZone && activeHabitat !== 'permian_redbeds' && !isTooClose(wx, wz, 5.2)) {
              // Siberia / Tunguska Cenozoic/Mesozoic boreal conifers (NEVER in Paleozoic permian_redbeds!)
              const isWetMargin = aboveWater < 3.4 || nearWater;
              const targetKind =
                shieldHorizon === 'cenozoic'
                  ? isWetMargin
                    ? 'parataxodium_jacutensis'
                    : 'piceoxylon_burejense'
                  : rTree < 0.34
                    ? 'sequoioxylon_dimyense'
                    : rTree < 0.68
                      ? 'parataxodium_jacutensis'
                      : 'pseudotorellia_longifolia';
              const sc = targetKind === 'sequoioxylon_dimyense' ? 1.28 + r2 * 0.45 : 0.90 + r2 * 0.42;
              const cId = `trunk_${chunkKey}_${targetKind}_${slotIdx}`;
              const rad = (targetKind === 'sequoioxylon_dimyense' ? 0.72 : 0.56) * sc;
              const targetArr =
                targetKind === 'parataxodium_jacutensis'
                  ? parataxodiumJacutensisList
                  : targetKind === 'piceoxylon_burejense'
                    ? piceoxylonBurejenseList
                    : targetKind === 'sequoioxylon_dimyense'
                      ? sequoioxylonDimyenseList
                      : pseudotorelliaLongifoliaList;
              targetArr.push({
                slotIdx,
                x: wx,
                y: minFootY - 0.12,
                z: wz,
                yaw,
                scale: sc,
                tiltX,
                tiltZ,
                colliderId: cId,
                colliderRadius: rad,
                isToppleable: sc < 1.22,
              });
              placedTrunks.push({ x: wx, z: wz, r: 2.3 * sc });
              outColliders?.push({ id: cId, x: wx, z: wz, radius: rad, kind: 'tree' });
              continue;
            }

            if (isHighArcticZone && !isTooClose(wx, wz, 5.2)) {
              const targetKind =
                shieldHorizon === 'cenozoic'
                  ? rTree < 0.58 || activeHabitat === 'boreal_glacier'
                    ? 'larix_altoborealis'
                    : r2 < 0.5
                      ? 'metasequoia_foxii'
                      : 'glyptostrobus_nordenskioldii'
                  : rTree < 0.45
                    ? 'larix_altoborealis'
                    : rTree < 0.75
                      ? 'ginkgo_adiantoides'
                      : 'glyptostrobus_nordenskioldii';
              const sc = 0.86 + r2 * 0.40;
              const cId = `trunk_${chunkKey}_${targetKind}_${slotIdx}`;
              const rad = 0.56 * sc;
              const targetArr =
                targetKind === 'larix_altoborealis'
                  ? larixAltoborealisList
                  : targetKind === 'metasequoia_foxii'
                    ? metasequoiaFoxiiList
                    : targetKind === 'ginkgo_adiantoides'
                      ? ginkgoAdiantoidesList
                      : glyptostrobusNordenskioldiiList;
              targetArr.push({
                slotIdx,
                x: wx,
                y: minFootY - 0.12,
                z: wz,
                yaw,
                scale: sc,
                tiltX,
                tiltZ,
                colliderId: cId,
                colliderRadius: rad,
                isToppleable: sc < 1.15,
              });
              placedTrunks.push({ x: wx, z: wz, r: 2.2 * sc });
              outColliders?.push({ id: cId, x: wx, z: wz, radius: rad, kind: 'tree' });
              continue;
            }

            if (isAlbertaShieldZone && !isTooClose(wx, wz, 5.2)) {
              const isWet = aboveWater < 3.4 || nearWater;
              const targetKind =
                shieldHorizon === 'cenozoic'
                  ? activeHabitat === 'boreal_glacier'
                    ? 'larix_altoborealis'
                    : rTree < 0.55
                      ? 'metasequoia_foxii'
                      : 'ginkgo_dissecta'
                  : isWet
                    ? rTree < 0.52
                      ? 'sequoites_dakotensis'
                      : 'athrotaxites_berryi'
                    : rTree < 0.45
                      ? 'elatocladus_albertaensis'
                      : rTree < 0.74
                        ? 'elatides_curvifolia'
                        : 'ginkgo_adiantoides';
              const sc = targetKind === 'sequoites_dakotensis' ? 1.24 + r2 * 0.46 : 0.90 + r2 * 0.40;
              const cId = `trunk_${chunkKey}_${targetKind}_${slotIdx}`;
              const rad = (targetKind === 'sequoites_dakotensis' ? 0.72 : 0.56) * sc;
              const targetArr =
                targetKind === 'larix_altoborealis'
                  ? larixAltoborealisList
                  : targetKind === 'metasequoia_foxii'
                    ? metasequoiaFoxiiList
                    : targetKind === 'ginkgo_dissecta'
                      ? ginkgoDissectaList
                      : targetKind === 'sequoites_dakotensis'
                        ? sequoitesDakotensisList
                        : targetKind === 'athrotaxites_berryi'
                          ? athrotaxitesBerryiList
                          : targetKind === 'elatocladus_albertaensis'
                            ? elatocladusAlbertaensisList
                            : targetKind === 'elatides_curvifolia'
                              ? elatidesCurvifoliaList
                              : ginkgoAdiantoidesList;
              targetArr.push({
                slotIdx,
                x: wx,
                y: minFootY - 0.12,
                z: wz,
                yaw,
                scale: sc,
                tiltX,
                tiltZ,
                colliderId: cId,
                colliderRadius: rad,
                isToppleable: sc < 1.20,
              });
              placedTrunks.push({ x: wx, z: wz, r: 2.3 * sc });
              outColliders?.push({ id: cId, x: wx, z: wz, radius: rad, kind: 'tree' });
              continue;
            }

            if (isSaskZone && shieldHorizon !== 'cenozoic' && activeHabitat !== 'boreal_glacier' && !isTooClose(wx, wz, 5.0)) {
              const isWet = aboveWater < 3.4 || nearWater;
              const targetKind = isWet
                ? 'glyptostrobus_nordenskioldii'
                : rTree < 0.62
                  ? 'mesocyparis_borealis'
                  : 'ginkgo_adiantoides';
              const sc = 0.90 + r2 * 0.40;
              const cId = `trunk_${chunkKey}_${targetKind}_${slotIdx}`;
              const rad = 0.56 * sc;
              const targetArr =
                targetKind === 'glyptostrobus_nordenskioldii'
                  ? glyptostrobusNordenskioldiiList
                  : targetKind === 'mesocyparis_borealis'
                    ? mesocyparisBorealisList
                    : ginkgoAdiantoidesList;
              targetArr.push({
                slotIdx,
                x: wx,
                y: minFootY - 0.12,
                z: wz,
                yaw,
                scale: sc,
                tiltX,
                tiltZ,
                colliderId: cId,
                colliderRadius: rad,
                isToppleable: sc < 1.15,
              });
              placedTrunks.push({ x: wx, z: wz, r: 2.2 * sc });
              outColliders?.push({ id: cId, x: wx, z: wz, radius: rad, kind: 'tree' });
              continue;
            }

            if (shieldHorizon === 'cenozoic' && activeHabitat !== 'boreal_glacier' && !isTooClose(wx, wz, 5.2)) {
              const targetKind = rTree < 0.5 ? 'metasequoia_foxii' : rTree < 0.8 ? 'ginkgo_dissecta' : 'mesocyparis_borealis';
              const sc = 0.94 + r2 * 0.40;
              const cId = `trunk_${chunkKey}_${targetKind}_${slotIdx}`;
              const rad = 0.58 * sc;
              const targetArr =
                targetKind === 'metasequoia_foxii'
                  ? metasequoiaFoxiiList
                  : targetKind === 'ginkgo_dissecta'
                    ? ginkgoDissectaList
                    : mesocyparisBorealisList;
              targetArr.push({
                slotIdx,
                x: wx,
                y: minFootY - 0.12,
                z: wz,
                yaw,
                scale: sc,
                tiltX,
                tiltZ,
                colliderId: cId,
                colliderRadius: rad,
                isToppleable: sc < 1.15,
              });
              placedTrunks.push({ x: wx, z: wz, r: 2.2 * sc });
              outColliders?.push({ id: cId, x: wx, z: wz, radius: rad, kind: 'tree' });
              continue;
            }

            // STRICT HABITAT-PURE HORIZON FLORA fallback:
            // - Mesozoic Cretaceous/Jurassic: Cool-temperate conifers (Metasequoia, Araucaria) & Ginkgo ONLY
            // - Cenozoic Ice Age: Sparse cool boreal conifer timberline ONLY
            stateTreePool =
              shieldHorizon === 'cenozoic'
                ? ['araucaria', 'araucaria', 'metasequoia']
                : activeEraForFlora === 'JURASSIC'
                  ? ['araucaria', 'araucaria', 'ginkgo']
                  : ['metasequoia', 'araucaria', 'ginkgo'];
          } else if (eromangaChunkContinent === 'east_asia_jehol' && !isTooClose(wx, wz, 5.0)) {
            // East Asia (Yixian/Jehol, Yanliao, Wangshi/Amur-Heilongjiang): authentic Phase 1 conifers & ginkgophytes
            const secId = eromangaChunkSector?.id ?? '';
            const isAmurNorth = secId === 'wangshi_zhucheng_cn' || secId === 'xiaoxiong_linhai_cn';
            const isJurassicYanliao = secId === 'xiashaximiao_dazhou_sichuan_cn' || secId === 'shangshaximiao_chongqing_cn' || secId === 'lufeng_basin_yunnan_cn' || secId === 'fengjiahe_yongren_yunnan_cn';
            const targetKind = isAmurNorth
              ? rTree < 0.36
                ? 'sequoioxylon_dimyense'
                : rTree < 0.68
                  ? 'parataxodium_jacutensis'
                  : 'piceoxylon_burejense'
              : nearWater && rTree < 0.44
                ? 'ginkgo_apodes'
                : nearWater && rTree < 0.72
                  ? 'sphenobaiera_longifolia'
                  : isJurassicYanliao || rTree < 0.30
                    ? 'yanliaoa_sinensis'
                    : 'liaoningocladus_boii';
            const sc = targetKind === 'sequoioxylon_dimyense' ? 1.32 + r2 * 0.48 : 0.90 + r2 * 0.42;
            const cId = `trunk_${chunkKey}_${targetKind}_${slotIdx}`;
            const rad = (targetKind === 'sequoioxylon_dimyense' ? 0.72 : 0.56) * sc;
            const targetArr =
              targetKind === 'sequoioxylon_dimyense'
                ? sequoioxylonDimyenseList
                : targetKind === 'parataxodium_jacutensis'
                  ? parataxodiumJacutensisList
                  : targetKind === 'piceoxylon_burejense'
                    ? piceoxylonBurejenseList
                    : targetKind === 'ginkgo_apodes'
                      ? ginkgoApodesList
                      : targetKind === 'sphenobaiera_longifolia'
                        ? sphenobaieraLongifoliaList
                        : targetKind === 'yanliaoa_sinensis'
                          ? yanliaoaSinensisList
                          : liaoningocladusBoiiList;
            targetArr.push({
              slotIdx,
              x: wx,
              y: minFootY - 0.12,
              z: wz,
              yaw,
              scale: sc,
              tiltX,
              tiltZ,
              colliderId: cId,
              colliderRadius: rad,
              isToppleable: sc < 1.22,
            });
            placedTrunks.push({ x: wx, z: wz, r: 2.3 * sc });
            outColliders?.push({ id: cId, x: wx, z: wz, radius: rad, kind: 'tree' });
            continue;
          } else if (eromangaChunkContinent === 'mongolia_gobi' && !isTooClose(wx, wz, 5.0)) {
            // Mongolia / Gobi Basin: hardy Ginkgo neimengensis & riparian Sphenobaiera longifolia
            const targetKind = rTree < 0.62 ? 'ginkgo_neimengensis' : 'sphenobaiera_longifolia';
            const sc = 0.86 + r2 * 0.38;
            const cId = `trunk_${chunkKey}_${targetKind}_${slotIdx}`;
            const rad = 0.54 * sc;
            (targetKind === 'ginkgo_neimengensis' ? ginkgoNeimengensisList : sphenobaieraLongifoliaList).push({
              slotIdx,
              x: wx,
              y: minFootY - 0.12,
              z: wz,
              yaw,
              scale: sc,
              tiltX,
              tiltZ,
              colliderId: cId,
              colliderRadius: rad,
              isToppleable: sc < 1.15,
            });
            placedTrunks.push({ x: wx, z: wz, r: 2.2 * sc });
            outColliders?.push({ id: cId, x: wx, z: wz, radius: rad, kind: 'tree' });
            continue;
          } else if (eromangaChunkSector?.id === 'rybushka_shelf_russia' && !isTooClose(wx, wz, 5.2)) {
            // Russia (Volga / Siberia Shelf): Pseudotorellia, Parataxodium, Piceoxylon, Sequoioxylon
            const targetKind =
              rTree < 0.28
                ? 'pseudotorellia_longifolia'
                : rTree < 0.55
                  ? 'parataxodium_jacutensis'
                  : rTree < 0.80
                    ? 'piceoxylon_burejense'
                    : 'sequoioxylon_dimyense';
            const sc = targetKind === 'sequoioxylon_dimyense' ? 1.25 + r2 * 0.45 : 0.90 + r2 * 0.40;
            const cId = `trunk_${chunkKey}_${targetKind}_${slotIdx}`;
            const rad = (targetKind === 'sequoioxylon_dimyense' ? 0.72 : 0.56) * sc;
            const targetArr =
              targetKind === 'pseudotorellia_longifolia'
                ? pseudotorelliaLongifoliaList
                : targetKind === 'parataxodium_jacutensis'
                  ? parataxodiumJacutensisList
                  : targetKind === 'piceoxylon_burejense'
                    ? piceoxylonBurejenseList
                    : sequoioxylonDimyenseList;
            targetArr.push({
              slotIdx,
              x: wx,
              y: minFootY - 0.12,
              z: wz,
              yaw,
              scale: sc,
              tiltX,
              tiltZ,
              colliderId: cId,
              colliderRadius: rad,
              isToppleable: sc < 1.20,
            });
            placedTrunks.push({ x: wx, z: wz, r: 2.3 * sc });
            outColliders?.push({ id: cId, x: wx, z: wz, radius: rad, kind: 'tree' });
            continue;
          } else if (activeAuState === 'png') {
            // PNG volcanic reef islets: northern Gondwanan conifers & early angiosperms (strictly above +0.35m water!)
            stateTreePool = ['araucaria', 'podocarp', 'angiosperm_tree'];
          } else if (activeAuState === 'tas') {
            // Tasmanian Polar Forest Corridor: lush southern-beech (angiosperm_tree), Podocarp & Araucaria rainforest
            stateTreePool = ['angiosperm_tree', 'podocarp', 'angiosperm_tree', 'araucaria'];
          } else if (activeAuState === 'vic') {
            // Dinosaur Cove & Wonthaggi: open Araucaria & Podocarp polar canopy + early angiosperms
            stateTreePool = ['araucaria', 'podocarp', 'ginkgo', 'angiosperm_tree'];
          } else if (activeAuState === 'wa') {
            // Broome (~130 Ma): hardy coastal Araucaria, Podocarp & Ginkgo (strictly NO angiosperm flowers yet!)
            stateTreePool = ['araucaria', 'podocarp', 'ginkgo'];
          }
          const pickedPrimary =
            stateTreePool[Math.floor(rTree * stateTreePool.length) % stateTreePool.length] ??
            'araucaria';

          if (pickedPrimary === 'metasequoia' && hasTree('metasequoia') && !isTooClose(wx, wz, 6.2)) {
            const isSapling = !giantConifers || r2 < 0.20;
            const sc = giantConifers
              ? isSapling
                ? 0.85 + r2 * 1.15
                : 1.52 + r2 * 0.50
              : 0.88 + r2 * 0.35;
            const cId = `trunk_${chunkKey}_metasequoia_${slotIdx}`;
            const rad = 0.72 * sc;
            metasequoias.push({
              slotIdx,
              x: wx,
              y: minFootY - 0.14,
              z: wz,
              yaw,
              scale: sc,
              tiltX,
              tiltZ,
              colliderId: cId,
              colliderRadius: rad,
              isToppleable: sc < 1.35,
            });
            placedTrunks.push({ x: wx, z: wz, r: 2.8 * sc });
            outColliders?.push({ id: cId, x: wx, z: wz, radius: rad, kind: 'tree' });
            outFloraFootprints?.push({ x: wx, z: wz, radius: 2.2 * Math.min(sc, 1.8), kind: 'juniper' });
          } else if (pickedPrimary === 'araucaria' && hasTree('araucaria') && !isTooClose(wx, wz, 6.4)) {
            const isSapling = !giantConifers || r2 < 0.18;
            const sc = giantConifers
              ? isSapling
                ? 0.92 + r2 * 1.1
                : 2.05 + r2 * 0.70
              : 0.92 + r2 * 0.42;
            const cId = `trunk_${chunkKey}_araucaria_${slotIdx}`;
            const rad = 0.68 * sc;
            araucarias.push({
              slotIdx,
              x: wx,
              y: minFootY - 0.14,
              z: wz,
              yaw,
              scale: sc,
              tiltX,
              tiltZ,
              colliderId: cId,
              colliderRadius: rad,
              isToppleable: sc < 1.4,
            });
            placedTrunks.push({ x: wx, z: wz, r: 2.6 * sc });
            outColliders?.push({ id: cId, x: wx, z: wz, radius: rad, kind: 'tree' });
            outFloraFootprints?.push({ x: wx, z: wz, radius: 2.2 * Math.min(sc, 1.8), kind: 'juniper' });
            if (isAustralianSpot && (ptAuState === 'vic' || ptAuState === 'qld')) {
              const sx = wx + Math.cos(yaw + 0.5) * 1.45;
              const sz = wz + Math.sin(yaw + 0.5) * 1.45;
              const sy = RealTerrainDEM.getTerrainHeight(sx, sz);
              if (sy > getEffectiveWaterLevel(sx, sz) + 0.4) {
                sphenopterisList.push({
                  slotIdx: slotIdx + 30000,
                  x: sx,
                  y: sy - 0.03,
                  z: sz,
                  yaw: yaw + 1.4,
                  scale: 0.86 + r2 * 0.36,
                  tiltX: 0,
                  tiltZ: 0,
                });
              }
            }
          } else if (pickedPrimary === 'podocarp' && hasTree('podocarp') && !isTooClose(wx, wz, 5.8)) {
            const isSapling = !giantConifers || r2 < 0.20;
            const sc = giantConifers
              ? isSapling
                ? 0.95 + r2 * 0.95
                : 1.68 + r2 * 0.56
              : 0.92 + r2 * 0.40;
            const cId = `trunk_${chunkKey}_podocarp_${slotIdx}`;
            const rad = 0.68 * sc;
            podocarps.push({
              slotIdx,
              x: wx,
              y: minFootY - 0.14,
              z: wz,
              yaw,
              scale: sc,
              tiltX,
              tiltZ,
              colliderId: cId,
              colliderRadius: rad,
              isToppleable: sc < 1.32,
            });
            placedTrunks.push({ x: wx, z: wz, r: 2.6 * sc });
            outColliders?.push({ id: cId, x: wx, z: wz, radius: rad, kind: 'tree' });
            outFloraFootprints?.push({ x: wx, z: wz, radius: 2.1 * Math.min(sc, 1.8), kind: 'juniper' });
            if (isAustralianSpot && (ptAuState === 'vic' || ptAuState === 'qld')) {
              const sx = wx + Math.cos(yaw - 0.8) * 1.35;
              const sz = wz + Math.sin(yaw - 0.8) * 1.35;
              const sy = RealTerrainDEM.getTerrainHeight(sx, sz);
              if (sy > getEffectiveWaterLevel(sx, sz) + 0.4) {
                sphenopterisList.push({
                  slotIdx: slotIdx + 40000,
                  x: sx,
                  y: sy - 0.03,
                  z: sz,
                  yaw: yaw + 2.1,
                  scale: 0.86 + r2 * 0.34,
                  tiltX: 0,
                  tiltZ: 0,
                });
              }
            }
          } else if (pickedPrimary === 'angiosperm_tree' && hasTree('angiosperm_tree') && !isTooClose(wx, wz, 5.0)) {
            const sc = 0.90 + r2 * 0.45;
            const cId = `trunk_${chunkKey}_angiosperm_tree_${slotIdx}`;
            const rad = 0.58 * sc;
            angiospermTrees.push({
              slotIdx,
              x: wx,
              y: minFootY - 0.14,
              z: wz,
              yaw,
              scale: sc,
              tiltX,
              tiltZ,
              colliderId: cId,
              colliderRadius: rad,
              isToppleable: sc < 1.12,
            });
            placedTrunks.push({ x: wx, z: wz, r: 2.2 * sc });
            outColliders?.push({ id: cId, x: wx, z: wz, radius: rad, kind: 'tree' });
          } else if (pickedPrimary === 'cypress' && hasTree('cypress') && !isTooClose(wx, wz, 5.2)) {
            const sc = nearWater ? 0.92 + r2 * 0.48 : 0.78 + r2 * 0.36;
            const cId = `trunk_${chunkKey}_swamp_cypress_${slotIdx}`;
            const rad = 0.74 * sc;
            swampCypresses.push({
              slotIdx,
              x: wx,
              y: minFootY - 0.14,
              z: wz,
              yaw,
              scale: sc,
              tiltX,
              tiltZ,
              colliderId: cId,
              colliderRadius: rad,
              isToppleable: sc < 1.05,
            });
            placedTrunks.push({ x: wx, z: wz, r: 2.4 * sc });
            outColliders?.push({ id: cId, x: wx, z: wz, radius: rad, kind: 'tree' });
            outFloraFootprints?.push({ x: wx, z: wz, radius: 2.0, kind: 'juniper' });
          } else if (pickedPrimary === 'ginkgo' && hasTree('ginkgo') && !isTooClose(wx, wz, 5.0)) {
            const sc = 0.88 + r2 * 0.44;
            const cId = `trunk_${chunkKey}_ginkgo_${slotIdx}`;
            const rad = 0.58 * sc;
            ginkgos.push({
              slotIdx,
              x: wx,
              y: minFootY - 0.14,
              z: wz,
              yaw,
              scale: sc,
              tiltX,
              tiltZ,
              colliderId: cId,
              colliderRadius: rad,
              isToppleable: sc < 1.08,
            });
            placedTrunks.push({ x: wx, z: wz, r: 2.2 * sc });
            outColliders?.push({ id: cId, x: wx, z: wz, radius: rad, kind: 'tree' });
          } else if (pickedPrimary === 'palm' && hasTree('palm') && !isTooClose(wx, wz, 4.4)) {
            const sc = 1.05 + r2 * 0.55;
            const cId = `trunk_${chunkKey}_palm_${slotIdx}`;
            const rad = 0.44 * sc;
            palms.push({
              slotIdx,
              x: wx,
              y: minFootY - 0.12,
              z: wz,
              yaw,
              scale: sc,
              tiltX,
              tiltZ,
              colliderId: cId,
              colliderRadius: rad,
              isToppleable: sc < 1.35,
            });
            placedTrunks.push({ x: wx, z: wz, r: 1.8 * sc });
            outColliders?.push({ id: cId, x: wx, z: wz, radius: rad, kind: 'tree' });
            outFloraFootprints?.push({ x: wx, z: wz, radius: 1.5, kind: 'juniper' });
          }
          continue;
        }

        if (r1 < treeChance + understoryChance) {
          if (isAustralianSpot) {
            if (ptAuState === 'wa' && (ptWaBasin === 'broome' || aboveWater < 5.5) && r2 < 0.44) {
              roebuckiaList.push({
                slotIdx,
                x: wx,
                y: minFootY - 0.04,
                z: wz,
                yaw,
                scale: 0.88 + r2 * 0.46,
                tiltX: tiltX * 0.5,
                tiltZ: tiltZ * 0.5,
              });
              continue;
            }
            if ((ptAuState === 'vic' || ptAuState === 'tas') && r2 < 0.34) {
              taeniopterisList.push({
                slotIdx,
                x: wx,
                y: minFootY - 0.05,
                z: wz,
                yaw,
                scale: 0.88 + r2 * 0.42,
                tiltX: tiltX * 0.5,
                tiltZ: tiltZ * 0.5,
                isToppleable: false,
              });
              continue;
            }
            if (
              (ptAuState === 'qld' || ptAuState === 'wa' || ptAuState === 'vic' || ptAuState === 'nsw') &&
              (nearWater || sample.slope < 0.22) &&
              r2 < 0.58
            ) {
              phyllopteroidesList.push({
                slotIdx,
                x: wx,
                y: minFootY - 0.04,
                z: wz,
                yaw,
                scale: 0.88 + r2 * 0.48,
                tiltX: tiltX * 0.5,
                tiltZ: tiltZ * 0.5,
              });
              continue;
            }
            if ((ptAuState === 'vic' || ptAuState === 'qld') && r2 < 0.78) {
              sphenopterisList.push({
                slotIdx,
                x: wx,
                y: minFootY - 0.03,
                z: wz,
                yaw,
                scale: 0.86 + r2 * 0.44,
                tiltX: tiltX * 0.5,
                tiltZ: tiltZ * 0.5,
              });
              continue;
            }
          }

          if (isTriassicHawkesbury) {
            if ((nearWater || sample.slope < 0.24) && r2 < 0.46) {
              dicroidiumList.push({
                slotIdx,
                x: wx,
                y: minFootY - 0.04,
                z: wz,
                yaw,
                scale: 0.90 + r2 * 0.46,
                tiltX: tiltX * 0.5,
                tiltZ: tiltZ * 0.5,
              });
              continue;
            }
            if ((dampGravelBar || nearWater || sample.slope < 0.20) && r2 < 0.70) {
              cylomeiaList.push({
                slotIdx,
                x: wx,
                y: minFootY - 0.03,
                z: wz,
                yaw,
                scale: 0.88 + r2 * 0.44,
                tiltX: tiltX * 0.4,
                tiltZ: tiltZ * 0.4,
              });
              continue;
            }
          }

          if (
            (eromangaChunkContinent === 'east_asia_jehol' || eromangaChunkContinent === 'mongolia_gobi') &&
            (nearWater || dampGravelBar || sample.slope < 0.24) &&
            r2 < 0.42 &&
            !isTooClose(wx, wz, 2.2)
          ) {
            czekanowskiaRigidaList.push({
              slotIdx,
              x: wx,
              y: minFootY - 0.06,
              z: wz,
              yaw,
              scale: 0.88 + r2 * 0.42,
              tiltX: tiltX * 0.4,
              tiltZ: tiltZ * 0.4,
              isToppleable: true,
            });
            outFloraFootprints?.push({ x: wx, z: wz, radius: 1.0, kind: 'shrub' });
            continue;
          }

          if (!isTriassicHawkesbury && dampGravelBar && (ptAuState ?? eromangaChunkState) !== 'wa' && hasUnderstory('blossom_understory') && r2 < 0.26) {
            riverbankBlossoms.push({
              slotIdx,
              x: wx,
              y: minFootY - 0.04,
              z: wz,
              yaw,
              scale: 0.92 + r2 * 0.58,
              tiltX,
              tiltZ,
            });
            outFloraFootprints?.push({ x: wx, z: wz, radius: 0.6, kind: 'shrub' });
          } else if (dampGravelBar && hasUnderstory('clubmoss') && r2 < 0.44) {
            clubmosses.push({
              slotIdx,
              x: wx,
              y: minFootY - 0.04,
              z: wz,
              yaw,
              scale: 0.88 + r2 * 0.52,
              tiltX,
              tiltZ,
            });
            outFloraFootprints?.push({ x: wx, z: wz, radius: 0.55, kind: 'shrub' });
          } else if (dampGravelBar && hasUnderstory('sphagnum_moss') && r2 < 0.60) {
            sphagnumPads.push({
              slotIdx,
              x: wx,
              y: minFootY - 0.03,
              z: wz,
              yaw,
              scale: 0.92 + r2 * 0.54,
              tiltX: tiltX * 0.5,
              tiltZ: tiltZ * 0.5,
            });
          } else if (nearWater && hasUnderstory('equisetum') && r2 < 0.42) {
            equisetums.push({
              slotIdx,
              x: wx,
              y: minFootY - 0.05,
              z: wz,
              yaw,
              scale: 0.88 + r2 * 0.56,
              tiltX,
              tiltZ,
            });
            outFloraFootprints?.push({ x: wx, z: wz, radius: 0.85, kind: 'shrub' });
          } else if (hasUnderstory('treefern') && r2 < 0.30 && !isTooClose(wx, wz, 2.8)) {
            const sc = 0.85 + r2 * 0.48;
            treeFerns.push({
              slotIdx,
              x: wx,
              y: minFootY - 0.08,
              z: wz,
              yaw,
              scale: sc,
              tiltX,
              tiltZ,
              isToppleable: true,
            });
            placedTrunks.push({ x: wx, z: wz, r: 1.3 });
            outFloraFootprints?.push({ x: wx, z: wz, radius: 1.15, kind: 'shrub' });
          } else if (hasUnderstory('cycad') && ptAuState !== 'qld' && r2 < 0.54 && !isTooClose(wx, wz, 2.6)) {
            cycads.push({
              slotIdx,
              x: wx,
              y: minFootY - 0.06,
              z: wz,
              yaw,
              scale: 0.78 + r2 * 0.46,
              tiltX,
              tiltZ,
              isToppleable: true,
            });
            outFloraFootprints?.push({ x: wx, z: wz, radius: 0.95, kind: 'shrub' });
          } else if (hasUnderstory('fern')) {
            groundFerns.push({
              slotIdx,
              x: wx,
              y: minFootY - 0.04,
              z: wz,
              yaw,
              scale: 0.82 + r2 * 0.55,
              tiltX,
              tiltZ,
            });
            outFloraFootprints?.push({ x: wx, z: wz, radius: 0.75, kind: 'shrub' });
          }
          continue;
        }

        if (isWetBayou && !isCanadianShieldChunk && r1 < treeChance + understoryChance + 0.07 && !isTooClose(wx, wz, 3.6)) {
          mossyLogs.push({ slotIdx, x: wx, y: minFootY - 0.06, z: wz, yaw, scale: 0.85 + r2 * 0.45, tiltX: 0, tiltZ: 0 });
          placedTrunks.push({ x: wx, z: wz, r: 1.8 });
        } else if (
          r1 < treeChance + understoryChance + (isCanadianShieldChunk ? 0.22 : 0.14) &&
          !isTooClose(wx, wz, isCanadianShieldChunk ? 2.8 : 3.2)
        ) {
          const sc = isCanadianShieldChunk ? 0.82 + r2 * 0.95 : 0.68 + r2 * 0.82;
          const g = this.sampleRockGround(wx, wz, 0.76 * sc);
          if (g) {
            rocks.push({ slotIdx, x: wx, y: g.minEdgeY - 0.38, z: wz, yaw, scale: sc, tiltX: 0, tiltZ: 0 });
            outColliders?.push({ id: `rock_${chunkKey}_${slotIdx}`, x: wx, z: wz, radius: 0.72 * sc, kind: 'boulder' });
          }
        }
      }
    }

    const liveNodes: LiveFloraNode[] = [];
    const filterDryLandRecords = (
      records: PlacementRecord[],
      allowWater: boolean
    ): PlacementRecord[] => {
      if (allowWater) return records;
      return records.filter((r) => {
        const effW = getEffectiveWaterLevel(r.x, r.z);
        const hTri = RealTerrainDEM.getTerrainHeight(r.x, r.z);
        const hRaw = RealTerrainDEM.getRawHeight(r.x, r.z);
        return Math.min(hTri, hRaw) > effW + 0.35;
      });
    };

    const buildSingle = (
      rawRecords: PlacementRecord[],
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      castShadow: boolean,
      receiveShadow: boolean,
      useWindBaseY: boolean,
      lifecycleKind?: PrehistoricFloraKind,
      browseTier?: BrowseTier
    ) => {
      // Ironclad Habitat-Pure Flora Validation Gate (zero cacti/palms/tropical plants in cool Shield zones,
      // and strictly ZERO land plants in Paleozoic Ordovician/Devonian marine reef horizon!)
      if (
        lifecycleKind &&
        (activeEraForFlora === 'PERMIAN' || activeEraForFlora === 'TRIASSIC' || activeEraForFlora === 'JURASSIC') &&
        (lifecycleKind === 'blossom_understory' || lifecycleKind === 'water_lily' || lifecycleKind === 'lovellea' || lifecycleKind === 'angiosperm_tree')
      ) {
        return;
      }
      if (
        lifecycleKind &&
        isCanadianShieldChunk &&
        !(shieldHorizon === 'cenozoic' && (lifecycleKind === 'araucaria' || lifecycleKind === 'metasequoia' || lifecycleKind === 'sphagnum_moss')) &&
        !isFloraAllowedInHabitat(lifecycleKind, activeHabitat, activeEraForFlora)
      ) {
        return;
      }
      const allowWater =
        !lifecycleKind ||
        lifecycleKind === 'water_lily' ||
        lifecycleKind === 'phyllotheca' ||
        lifecycleKind === 'ginkgo_leaf_scatter' ||
        lifecycleKind === 'gunflint_stromatolite' ||
        lifecycleKind === 'silurian_horn_coral_crinoid';
      const records = filterDryLandRecords(rawRecords, allowWater);
      this.emitPooledSingle(
        chunkKey,
        scene,
        liveNodes,
        records,
        geo,
        mat,
        castShadow,
        receiveShadow,
        useWindBaseY,
        lifecycleKind && browseTier ? lifecycleKind : undefined,
        browseTier ?? 'none'
      );
    };

    const buildSplitTree = (
      rawRecords: PlacementRecord[],
      trunkGeo: THREE.BufferGeometry,
      trunkMat: THREE.Material,
      canopyGeo: THREE.BufferGeometry,
      canopyMat: THREE.Material,
      lifecycleKind: PrehistoricFloraKind,
      browseTier: BrowseTier
    ) => {
      // Ironclad Habitat-Pure Flora Validation Gate for split-mesh trees
      if (
        (activeEraForFlora === 'PERMIAN' || activeEraForFlora === 'TRIASSIC' || activeEraForFlora === 'JURASSIC') &&
        (lifecycleKind === 'angiosperm_tree' || lifecycleKind === 'lovellea')
      ) {
        return;
      }
      if (
        isCanadianShieldChunk &&
        !isFloraAllowedInHabitat(lifecycleKind, activeHabitat, activeEraForFlora)
      ) {
        return;
      }
      const allowIntertidal = isFayumMangrove && lifecycleKind === 'swamp_cypress';
      const records = filterDryLandRecords(rawRecords, allowIntertidal);
      this.emitPooledSplitTree(
        chunkKey,
        scene,
        liveNodes,
        records,
        trunkGeo,
        trunkMat,
        canopyGeo,
        canopyMat,
        lifecycleKind,
        browseTier
      );
    };

    buildSplitTree(araucarias, flora.araucariaTrunkGeo, flora.araucariaTrunkMat, flora.araucariaCanopyGeo, flora.araucariaCanopyMat, 'araucaria', 'high');
    buildSplitTree(podocarps, flora.podocarpTrunkGeo, flora.podocarpTrunkMat, flora.podocarpCanopyGeo, flora.podocarpCanopyMat, 'podocarp', 'high');
    buildSplitTree(angiospermTrees, flora.angiospermTreeTrunkGeo, flora.angiospermTreeTrunkMat, flora.angiospermTreeCanopyGeo, flora.angiospermTreeCanopyMat, 'angiosperm_tree', 'high');
    buildSplitTree(metasequoias, flora.metasequoiaTrunkGeo, flora.metasequoiaTrunkMat, flora.metasequoiaCanopyGeo, flora.metasequoiaCanopyMat, 'metasequoia', 'high');
    buildSplitTree(swampCypresses, flora.swampCypressTrunkGeo, flora.swampCypressTrunkMat, flora.swampCypressCanopyGeo, flora.swampCypressCanopyMat, 'swamp_cypress', 'high');
    buildSplitTree(ginkgos, flora.ginkgoTrunkGeo, flora.ginkgoTrunkMat, flora.ginkgoCanopyGeo, flora.ginkgoCanopyMat, 'ginkgo', 'high');
    buildSplitTree(palms, flora.treeFernTrunkGeo, flora.treeFernTrunkMat, flora.treeFernCrownGeo, flora.treeFernCrownMat, 'tree_fern', 'high');
    buildSplitTree(treeFerns, flora.treeFernTrunkGeo, flora.treeFernTrunkMat, flora.treeFernCrownGeo, flora.treeFernCrownMat, 'tree_fern', 'low');
    buildSplitTree(cycads, flora.cycadTrunkGeo, flora.cycadTrunkMat, flora.cycadCrownGeo, flora.cycadCrownMat, 'cycad', 'low');
    buildSingle(equisetums, flora.equisetumGeo, flora.equisetumMat, false, true, true, 'equisetum', 'low');
    buildSingle(groundFerns, flora.groundFernGeo, flora.fernCardMat, false, true, true, 'ground_fern', 'low');
    buildSingle(riverbankBlossoms, flora.riverbankBlossomGeo, flora.riverbankBlossomMat, false, true, true, 'blossom_understory', 'low');
    buildSingle(clubmosses, flora.clubmossGeo, flora.clubmossMat, false, true, true, 'clubmoss', 'low');
    buildSingle(sphagnumPads, flora.sphagnumMossGeo, flora.sphagnumMossMat, false, true, false, 'sphagnum_moss', 'low');
    buildSingle(waterLilies, flora.waterLilyGeo, flora.waterLilyMat, false, true, false, 'water_lily', 'none');
    buildSplitTree(austrosequoias, flora.austrosequoiaTrunkGeo, flora.austrosequoiaTrunkMat, flora.austrosequoiaCanopyGeo, flora.austrosequoiaCanopyMat, 'austrosequoia', 'high');
    buildSplitTree(lovelleas, flora.lovelleaTrunkGeo, flora.lovelleaTrunkMat, flora.lovelleaCanopyGeo, flora.lovelleaCanopyMat, 'lovellea', 'high');
    buildSplitTree(ginkgoAustralisList, flora.ginkgoAustralisTrunkGeo, flora.ginkgoAustralisTrunkMat, flora.ginkgoAustralisCanopyGeo, flora.ginkgoAustralisCanopyMat, 'ginkgo_australis', 'high');
    buildSplitTree(taeniopterisList, flora.taeniopterisTrunkGeo, flora.taeniopterisTrunkMat, flora.taeniopterisCrownGeo, flora.taeniopterisCrownMat, 'taeniopteris', 'low');
    buildSingle(phyllopteroidesList, flora.phyllopteroidesGeo, flora.phyllopteroidesMat, false, true, true, 'phyllopteroides', 'low');
    buildSingle(phyllothecaList, flora.phyllothecaGeo, flora.phyllothecaMat, false, true, true, 'phyllotheca', 'low');
    buildSingle(roebuckiaList, flora.roebuckiaGeo, flora.roebuckiaMat, false, true, true, 'roebuckia', 'low');
    buildSingle(sphenopterisList, flora.sphenopterisGeo, flora.sphenopterisMat, false, true, true, 'sphenopteris', 'low');
    buildSplitTree(ginkgoDigitataList, flora.ginkgoDigitataTrunkGeo, flora.ginkgoDigitataTrunkMat, flora.ginkgoDigitataCanopyGeo, flora.ginkgoDigitataCanopyMat, 'ginkgo_digitata', 'high');
    buildSingle(dicroidiumList, flora.dicroidiumGeo, flora.dicroidiumMat, false, true, true, 'dicroidium', 'low');
    buildSingle(cylomeiaList, flora.cylomeiaGeo, flora.cylomeiaMat, false, true, true, 'cylomeia', 'low');
    buildSingle(ginkgoLeafScatters, flora.ginkgoLeafScatterGeo, flora.ginkgoLeafScatterMat, false, true, false);
    buildSingle(mossyLogs, permFlora.mossyFallenLogGeo, permFlora.mossyFallenLogMat, false, true, false);
    if (permCalamites.length > 0) {
      buildSplitTree(permCalamites, permFlora.calamitesTrunkGeo, permFlora.calamitesTrunkMat, permFlora.calamitesCanopyGeo, permFlora.calamitesCanopyMat, 'calamites', 'low');
    }
    if (permPsaronius.length > 0) {
      buildSplitTree(permPsaronius, permFlora.psaroniusTrunkGeo, permFlora.psaroniusTrunkMat, permFlora.psaroniusCrownGeo, permFlora.psaroniusCrownMat, 'psaronius', 'low');
    }
    if (permWalchias.length > 0) {
      buildSplitTree(permWalchias, permFlora.walchiaTrunkGeo, permFlora.walchiaTrunkMat, permFlora.walchiaCanopyGeo, permFlora.walchiaCanopyMat, 'walchia', 'high');
    }
    if (permCordaites.length > 0) {
      buildSplitTree(permCordaites, permFlora.cordaitesTrunkGeo, permFlora.cordaitesTrunkMat, permFlora.cordaitesCanopyGeo, permFlora.cordaitesCanopyMat, 'cordaites', 'high');
    }
    if (permSeedFerns.length > 0) {
      buildSingle(permSeedFerns, permFlora.seedFernGeo, permFlora.seedFernMat, false, true, true, 'seed_fern', 'low');
    }
    if (pinusMundayis.length > 0) {
      buildSplitTree(
        pinusMundayis,
        flora.pinusMundayiTrunkGeo,
        flora.pinusMundayiTrunkMat,
        flora.pinusMundayiCanopyGeo,
        flora.pinusMundayiCanopyMat,
        'pinus_mundayi',
        'high'
      );
    }
    buildSplitTree(elatocladusAlbertaensisList, flora.elatocladusAlbertaensisTrunkGeo, flora.elatocladusAlbertaensisTrunkMat, flora.elatocladusAlbertaensisCanopyGeo, flora.elatocladusAlbertaensisCanopyMat, 'elatocladus_albertaensis', 'high');
    buildSplitTree(sequoitesDakotensisList, flora.sequoitesDakotensisTrunkGeo, flora.sequoitesDakotensisTrunkMat, flora.sequoitesDakotensisCanopyGeo, flora.sequoitesDakotensisCanopyMat, 'sequoites_dakotensis', 'high');
    buildSplitTree(athrotaxitesBerryiList, flora.athrotaxitesBerryiTrunkGeo, flora.athrotaxitesBerryiTrunkMat, flora.athrotaxitesBerryiCanopyGeo, flora.athrotaxitesBerryiCanopyMat, 'athrotaxites_berryi', 'high');
    buildSplitTree(elatidesCurvifoliaList, flora.elatidesCurvifoliaTrunkGeo, flora.elatidesCurvifoliaTrunkMat, flora.elatidesCurvifoliaCanopyGeo, flora.elatidesCurvifoliaCanopyMat, 'elatides_curvifolia', 'high');
    buildSplitTree(glyptostrobusNordenskioldiiList, flora.glyptostrobusNordenskioldiiTrunkGeo, flora.glyptostrobusNordenskioldiiTrunkMat, flora.glyptostrobusNordenskioldiiCanopyGeo, flora.glyptostrobusNordenskioldiiCanopyMat, 'glyptostrobus_nordenskioldii', 'high');
    buildSplitTree(metasequoiaFoxiiList, flora.metasequoiaFoxiiTrunkGeo, flora.metasequoiaFoxiiTrunkMat, flora.metasequoiaFoxiiCanopyGeo, flora.metasequoiaFoxiiCanopyMat, 'metasequoia_foxii', 'high');
    buildSplitTree(mesocyparisBorealisList, flora.mesocyparisBorealisTrunkGeo, flora.mesocyparisBorealisTrunkMat, flora.mesocyparisBorealisCanopyGeo, flora.mesocyparisBorealisCanopyMat, 'mesocyparis_borealis', 'high');
    buildSplitTree(ginkgoAdiantoidesList, flora.ginkgoAdiantoidesTrunkGeo, flora.ginkgoAdiantoidesTrunkMat, flora.ginkgoAdiantoidesCanopyGeo, flora.ginkgoAdiantoidesCanopyMat, 'ginkgo_adiantoides', 'high');
    buildSplitTree(ginkgoDissectaList, flora.ginkgoDissectaTrunkGeo, flora.ginkgoDissectaTrunkMat, flora.ginkgoDissectaCanopyGeo, flora.ginkgoDissectaCanopyMat, 'ginkgo_dissecta', 'high');
    buildSplitTree(larixAltoborealisList, flora.larixAltoborealisTrunkGeo, flora.larixAltoborealisTrunkMat, flora.larixAltoborealisCanopyGeo, flora.larixAltoborealisCanopyMat, 'larix_altoborealis', 'high');
    buildSplitTree(liaoningocladusBoiiList, flora.liaoningocladusBoiiTrunkGeo, flora.liaoningocladusBoiiTrunkMat, flora.liaoningocladusBoiiCanopyGeo, flora.liaoningocladusBoiiCanopyMat, 'liaoningocladus_boii', 'high');
    buildSplitTree(ginkgoApodesList, flora.ginkgoApodesTrunkGeo, flora.ginkgoApodesTrunkMat, flora.ginkgoApodesCanopyGeo, flora.ginkgoApodesCanopyMat, 'ginkgo_apodes', 'high');
    buildSplitTree(ginkgoNeimengensisList, flora.ginkgoNeimengensisTrunkGeo, flora.ginkgoNeimengensisTrunkMat, flora.ginkgoNeimengensisCanopyGeo, flora.ginkgoNeimengensisCanopyMat, 'ginkgo_neimengensis', 'high');
    buildSplitTree(czekanowskiaRigidaList, flora.czekanowskiaRigidaTrunkGeo, flora.czekanowskiaRigidaTrunkMat, flora.czekanowskiaRigidaCanopyGeo, flora.czekanowskiaRigidaCanopyMat, 'czekanowskia_rigida', 'low');
    buildSplitTree(sphenobaieraLongifoliaList, flora.sphenobaieraLongifoliaTrunkGeo, flora.sphenobaieraLongifoliaTrunkMat, flora.sphenobaieraLongifoliaCanopyGeo, flora.sphenobaieraLongifoliaCanopyMat, 'sphenobaiera_longifolia', 'high');
    buildSplitTree(yanliaoaSinensisList, flora.yanliaoaSinensisTrunkGeo, flora.yanliaoaSinensisTrunkMat, flora.yanliaoaSinensisCanopyGeo, flora.yanliaoaSinensisCanopyMat, 'yanliaoa_sinensis', 'high');
    buildSplitTree(pseudotorelliaLongifoliaList, flora.pseudotorelliaLongifoliaTrunkGeo, flora.pseudotorelliaLongifoliaTrunkMat, flora.pseudotorelliaLongifoliaCanopyGeo, flora.pseudotorelliaLongifoliaCanopyMat, 'pseudotorellia_longifolia', 'high');
    buildSplitTree(parataxodiumJacutensisList, flora.parataxodiumJacutensisTrunkGeo, flora.parataxodiumJacutensisTrunkMat, flora.parataxodiumJacutensisCanopyGeo, flora.parataxodiumJacutensisCanopyMat, 'parataxodium_jacutensis', 'high');
    buildSplitTree(piceoxylonBurejenseList, flora.piceoxylonBurejenseTrunkGeo, flora.piceoxylonBurejenseTrunkMat, flora.piceoxylonBurejenseCanopyGeo, flora.piceoxylonBurejenseCanopyMat, 'piceoxylon_burejense', 'high');
    buildSplitTree(sequoioxylonDimyenseList, flora.sequoioxylonDimyenseTrunkGeo, flora.sequoioxylonDimyenseTrunkMat, flora.sequoioxylonDimyenseCanopyGeo, flora.sequoioxylonDimyenseCanopyMat, 'sequoioxylon_dimyense', 'high');
    if (gunflintStromatolites.length > 0) {
      buildSingle(
        gunflintStromatolites,
        flora.gunflintStromatoliteGeo,
        flora.gunflintStromatoliteMat,
        false,
        true,
        false,
        'gunflint_stromatolite',
        'none'
      );
    }
    if (silurianReefs.length > 0) {
      buildSingle(
        silurianReefs,
        flora.silurianReefGeo,
        flora.silurianReefMat,
        false,
        true,
        true,
        'silurian_horn_coral_crinoid',
        'none'
      );
    }
    buildSingle(
      rocks,
      BlockbenchFloraFactory.boulderGeo,
      AssetCache.getPixelPaintMaterial(spec.shader.boulderHex, 0.9, 0.04),
      false,
      true,
      false
    );

    FloraLifecycleSystem.registerChunkFlora(chunkKey, liveNodes);
    TreeToppleSystem.restoreChunkToppledProps(chunkKey, liveNodes);
  }

  /**
   * Region 7: KEM KEM ESCARPMENT (MOROCCO · 100–94 Ma · 4000m × 4000m)
   * Choppable ancient date-like palms, gallery conifers, Weichselia tree-ferns & ground ferns,
   * river reeds, floating water lilies, and crimson sandstone Hamada boulders.
   */
  private static populateKemKemFlora(
    originX: number,
    originZ: number,
    chunkSize: number,
    scene: THREE.Scene,
    outMeshes: THREE.InstancedMesh[],
    outColliders?: CircleCollider[],
    outFloraFootprints?: FloraFootprint[],
    chunkKey = `${Math.round(originX / chunkSize)}_${Math.round(originZ / chunkSize)}`
  ) {
    BlockbenchFloraFactory.init();
    const windUniforms = AssetCache.getWindUniforms();
    const flora = BlockbenchPrehistoricFlora.getBundle(windUniforms);

    const galleryConifers: PlacementRecord[] = [];
    const ancientPalms: PlacementRecord[] = [];
    const cycads: PlacementRecord[] = [];
    const weichseliaFerns: PlacementRecord[] = [];
    const reeds: PlacementRecord[] = [];
    const waterLilies: PlacementRecord[] = [];
    const rocks: PlacementRecord[] = [];

    const placedTrunks: { x: number; z: number; r: number }[] = [];
    const isTooClose = (x: number, z: number, minDist: number) =>
      placedTrunks.some((t) => (t.x - x) ** 2 + (t.z - z) ** 2 < (minDist + t.r) ** 2);

    const safeCamps: [number, number, number][] = [
      [0, 0, 28],
      [-680, 560, 28],
      [-820, -780, 28],
    ];

    const half = chunkSize * 0.5;
    const step = 4.6;
    let slotIdx = 0;

    for (let lx = -half + 2.0; lx < half - 1.5; lx += step) {
      for (let lz = -half + 2.0; lz < half - 1.5; lz += step) {
        slotIdx++;
        const jx = (this.seededRand(originX + lx, originZ + lz, 81) - 0.5) * 3.1;
        const jz = (this.seededRand(originX + lx, originZ + lz, 82) - 0.5) * 3.1;
        const wx = originX + lx + jx;
        const wz = originZ + lz + jz;

        let inCamp = false;
        for (const [cx, cz, cr] of safeCamps) {
          if ((wx - cx) ** 2 + (wz - cz) ** 2 < cr * cr) {
            inCamp = true;
            break;
          }
        }
        if (inCamp) continue;

        const sample = RealTerrainDEM.sampleTerrain(wx, wz);
        const groundY = RealTerrainDEM.getTerrainHeight(wx, wz);
        const minSurfaceY = Math.min(groundY, RealTerrainDEM.getRawHeight(wx, wz));
        const minFootY = Math.min(
          minSurfaceY,
          RealTerrainDEM.getTerrainHeight(wx + 0.65, wz),
          RealTerrainDEM.getTerrainHeight(wx - 0.65, wz),
          RealTerrainDEM.getTerrainHeight(wx, wz + 0.65),
          RealTerrainDEM.getTerrainHeight(wx, wz - 0.65)
        );
        const effWaterY = getEffectiveWaterLevel(wx, wz);
        const aboveWater = minFootY - effWaterY;
        const aboveBaseWater = minFootY - RIVER_WATER_LEVEL;
        const zone = classifyKemKemZone(wx, wz, sample.elevationASL);

        const r1 = this.seededRand(wx, wz, 83);
        const r2 = this.seededRand(wx, wz, 84);
        const yaw = this.seededRand(wx, wz, 85) * Math.PI * 2;
        const tiltX = (this.seededRand(wx, wz, 86) - 0.5) * 0.08;
        const tiltZ = (this.seededRand(wx, wz, 87) - 0.5) * 0.08;

        if (aboveBaseWater < -0.15 && aboveBaseWater > -1.6 && zone !== 'tethys_delta_mouth') {
          if (r1 < 0.16) {
            waterLilies.push({ slotIdx, x: wx, y: RIVER_WATER_LEVEL + 0.04, z: wz, yaw, scale: 0.8 + r2 * 0.5, tiltX: 0, tiltZ: 0 });
          }
          continue;
        }
        if (aboveWater <= 0.35 || sample.slope > 0.30) continue;

        const nearRiver = sample.distanceToRiver < 85 || aboveWater < 8.5;

        if (zone === 'hamada_red_cliffs') {
          // Sparse arid cliff-top conifers, desert cycad scrub & crimson sandstone boulders
          if (sample.normalY >= 0.72 && r1 < 0.08 && aboveWater > 3.0 && !isTooClose(wx, wz, 6.2)) {
            const sc = 0.82 + r2 * 0.44;
            const cId = `trunk_${chunkKey}_araucaria_${slotIdx}`;
            const rad = 0.62 * sc;
            galleryConifers.push({
              slotIdx, x: wx, y: minFootY - 0.14, z: wz, yaw, scale: sc, tiltX, tiltZ,
              colliderId: cId, colliderRadius: rad, isToppleable: true,
            });
            placedTrunks.push({ x: wx, z: wz, r: 3.5 });
            outColliders?.push({ id: cId, x: wx, z: wz, radius: rad, kind: 'tree' });
          } else if (r1 < 0.22 && !isTooClose(wx, wz, 3.0)) {
            cycads.push({ slotIdx, x: wx, y: minFootY - 0.08, z: wz, yaw, scale: 0.72 + r2 * 0.45, tiltX, tiltZ, isToppleable: true });
          } else if (r1 < 0.44 && !isTooClose(wx, wz, 2.8)) {
            const sc = 0.78 + r2 * 0.95;
            const g = this.sampleRockGround(wx, wz, 0.78 * sc);
            if (g) {
              rocks.push({ slotIdx, x: wx, y: g.minEdgeY - 0.38, z: wz, yaw, scale: sc, tiltX: 0, tiltZ: 0 });
              outColliders?.push({ id: `rock_${chunkKey}_${slotIdx}`, x: wx, z: wz, radius: 0.75 * sc, kind: 'boulder' });
              placedTrunks.push({ x: wx, z: wz, r: 1.6 });
            }
          }
        } else if (zone === 'tethys_delta_mouth') {
          // Brackish Tethys shoreline gravel bars, scattered palms & coastal reeds
          if (sample.normalY >= 0.72 && r1 < 0.10 && aboveWater > 2.0 && !isTooClose(wx, wz, 4.4)) {
            const sc = 0.90 + r2 * 0.50;
            const cId = `trunk_${chunkKey}_tree_fern_${slotIdx}`;
            const rad = 0.44 * sc;
            ancientPalms.push({
              slotIdx, x: wx, y: minFootY - 0.12, z: wz, yaw, scale: sc, tiltX, tiltZ,
              colliderId: cId, colliderRadius: rad, isToppleable: true,
            });
            placedTrunks.push({ x: wx, z: wz, r: 2.3 });
            outColliders?.push({ id: cId, x: wx, z: wz, radius: rad, kind: 'tree' });
          } else if (aboveWater < 2.8 && r1 < 0.42) {
            reeds.push({ slotIdx, x: wx, y: minFootY - 0.05, z: wz, yaw, scale: 0.85 + r2 * 0.55, tiltX, tiltZ });
          } else if (r1 < 0.56) {
            weichseliaFerns.push({ slotIdx, x: wx, y: minFootY - 0.04, z: wz, yaw, scale: 0.75 + r2 * 0.45, tiltX, tiltZ });
          }
        } else {
          // Taouz Oasis Floodplains & Gara Sbaa Delta: ancient date palms, gallery conifers, dense Weichselia ferns & reeds!
          if (sample.normalY >= 0.72 && nearRiver && r1 < 0.22 && aboveWater > 1.4 && !isTooClose(wx, wz, 3.6)) {
            const sc = 0.95 + r2 * 0.55;
            const cId = `trunk_${chunkKey}_tree_fern_${slotIdx}`;
            const rad = 0.45 * sc;
            ancientPalms.push({
              slotIdx, x: wx, y: minFootY - 0.12, z: wz, yaw, scale: sc, tiltX, tiltZ,
              colliderId: cId, colliderRadius: rad, isToppleable: true,
            });
            placedTrunks.push({ x: wx, z: wz, r: 2.2 });
            outColliders?.push({ id: cId, x: wx, z: wz, radius: rad, kind: 'tree' });
          } else if (sample.normalY >= 0.72 && r1 < 0.34 && aboveWater > 2.2 && !isTooClose(wx, wz, 5.4)) {
            const sc = 0.90 + r2 * 0.45;
            const cId = `trunk_${chunkKey}_araucaria_${slotIdx}`;
            const rad = 0.65 * sc;
            galleryConifers.push({
              slotIdx, x: wx, y: minFootY - 0.14, z: wz, yaw, scale: sc, tiltX, tiltZ,
              colliderId: cId, colliderRadius: rad, isToppleable: true,
            });
            placedTrunks.push({ x: wx, z: wz, r: 3.4 });
            outColliders?.push({ id: cId, x: wx, z: wz, radius: rad, kind: 'tree' });
            outFloraFootprints?.push({ x: wx, z: wz, radius: 2.2, kind: 'juniper' });
          } else if (aboveWater < 3.4 && r1 < 0.56) {
            reeds.push({ slotIdx, x: wx, y: minFootY - 0.05, z: wz, yaw, scale: 0.9 + r2 * 0.55, tiltX, tiltZ });
          } else if (r1 < 0.78) {
            weichseliaFerns.push({ slotIdx, x: wx, y: minFootY - 0.04, z: wz, yaw, scale: 0.85 + r2 * 0.6, tiltX, tiltZ });
          } else if (r1 < 0.85 && !isTooClose(wx, wz, 2.8)) {
            const sc = 0.72 + r2 * 0.85;
            const g = this.sampleRockGround(wx, wz, 0.76 * sc);
            if (g) {
              rocks.push({ slotIdx, x: wx, y: g.minEdgeY - 0.38, z: wz, yaw, scale: sc, tiltX: 0, tiltZ: 0 });
              outColliders?.push({ id: `rock_${chunkKey}_${slotIdx}`, x: wx, z: wz, radius: 0.72 * sc, kind: 'boulder' });
            }
          }
        }
      }
    }

    const liveNodes: LiveFloraNode[] = [];
    const buildSingle = (
      records: PlacementRecord[],
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      castShadow: boolean,
      receiveShadow: boolean,
      useWindBaseY: boolean,
      lifecycleKind?: PrehistoricFloraKind,
      browseTier?: BrowseTier
    ) => {
      this.emitPooledSingle(
        chunkKey,
        scene,
        liveNodes,
        records,
        geo,
        mat,
        castShadow,
        receiveShadow,
        useWindBaseY,
        lifecycleKind && browseTier ? lifecycleKind : undefined,
        browseTier ?? 'none'
      );
    };

    const buildSplitTree = (
      records: PlacementRecord[],
      trunkGeo: THREE.BufferGeometry,
      trunkMat: THREE.Material,
      canopyGeo: THREE.BufferGeometry,
      canopyMat: THREE.Material,
      lifecycleKind: PrehistoricFloraKind,
      browseTier: BrowseTier
    ) => {
      this.emitPooledSplitTree(
        chunkKey,
        scene,
        liveNodes,
        records,
        trunkGeo,
        trunkMat,
        canopyGeo,
        canopyMat,
        lifecycleKind,
        browseTier
      );
    };

    buildSplitTree(galleryConifers, flora.araucariaTrunkGeo, flora.araucariaTrunkMat, flora.araucariaCanopyGeo, flora.araucariaCanopyMat, 'araucaria', 'high');
    buildSplitTree(ancientPalms, flora.treeFernTrunkGeo, flora.treeFernTrunkMat, flora.treeFernCrownGeo, flora.treeFernCrownMat, 'tree_fern', 'high');
    buildSplitTree(cycads, flora.cycadTrunkGeo, flora.cycadTrunkMat, flora.cycadCrownGeo, flora.cycadCrownMat, 'cycad', 'low');
    buildSingle(reeds, flora.equisetumGeo, flora.equisetumMat, false, true, true, 'equisetum', 'low');
    buildSingle(weichseliaFerns, flora.groundFernGeo, flora.fernCardMat, false, true, true, 'ground_fern', 'low');
    buildSingle(waterLilies, flora.waterLilyGeo, flora.waterLilyMat, false, true, false);
    buildSingle(rocks, BlockbenchFloraFactory.boulderGeo, BlockbenchFloraFactory.strataRockMat, false, true, false);

    FloraLifecycleSystem.registerChunkFlora(chunkKey, liveNodes);
    TreeToppleSystem.restoreChunkToppledProps(chunkKey, liveNodes);
  }



  /**
   * 100% Authentic Early Permian Cutler Red-Beds Flora (299-272 Ma):
   * - ZERO flowering plants, ZERO Cretaceous redwoods, ZERO modern grass!
   * - Calamites giant horsetails & Psaronius tree ferns along riverbanks & Calamites Oasis
   * - Alethopteris / Gigantopteris seed-fern thickets hugging damp Lime Creek Wash & canyon alcoves
   * - Wind-sculpted Walchia conifers & Cordaites scattered across dry red-rock benches
   * - Red-Bed sandstone spires & terracotta boulders on mesa talus & rims
   */
  private static populatePermianFlora(
    originX: number,
    originZ: number,
    chunkSize: number,
    scene: THREE.Scene,
    outMeshes: THREE.InstancedMesh[],
    outColliders?: CircleCollider[],
    outFloraFootprints?: FloraFootprint[],
    chunkKey = `${Math.round(originX / chunkSize)}_${Math.round(originZ / chunkSize)}`
  ) {
    const windUniforms = {
      uTime: AssetCache.timeUniform,
      uWindDir: AssetCache.windDirUniform,
      uWindSpeed: AssetCache.windSpeedUniform,
    };
    const flora = BlockbenchPermianFlora.getBundle(windUniforms);

    const calamites: PlacementRecord[] = [];
    const psaronius: PlacementRecord[] = [];
    const seedFerns: PlacementRecord[] = [];
    const walchias: PlacementRecord[] = [];
    const cordaites: PlacementRecord[] = [];
    const redSpires: PlacementRecord[] = [];
    const redBoulders: PlacementRecord[] = [];
    const cedarArches: PlacementRecord[] = [];
    const trackwaySlabs: PlacementRecord[] = [];
    const moenkopiSlabs: PlacementRecord[] = [];
    const marineBeds: PlacementRecord[] = [];
    const ashPyriteSlabs: PlacementRecord[] = [];
    const glossopteris: PlacementRecord[] = [];
    const mossyLogs: PlacementRecord[] = [];
    const bayouBoulders: PlacementRecord[] = [];

    const placedTrunks: { x: number; z: number; r: number }[] = [];
    const isTooClose = (x: number, z: number, minDist: number) => {
      for (let i = 0; i < placedTrunks.length; i++) {
        const dx = placedTrunks[i].x - x;
        const dz = placedTrunks[i].z - z;
        const m = minDist + placedTrunks[i].r;
        if (dx * dx + dz * dz < m * m) return true;
      }
      return false;
    };

    const gridSteps = 8;
    const cellSize = chunkSize / gridSteps;

    for (let gx = 0; gx < gridSteps; gx++) {
      for (let gz = 0; gz < gridSteps; gz++) {
        const slotIdx = gx * gridSteps + gz;
        const jx = (this.seededRand(originX + gx, originZ + gz, 11) - 0.5) * cellSize * 0.86;
        const jz = (this.seededRand(originX + gx, originZ + gz, 23) - 0.5) * cellSize * 0.86;
        const wx = originX - chunkSize * 0.5 + (gx + 0.5) * cellSize + jx;
        const wz = originZ - chunkSize * 0.5 + (gz + 0.5) * cellSize + jz;

        // Keep Basecamp bush-strip landing pad clear
        if (Math.hypot(wx, wz) < 24.0) continue;

        const sample = RealTerrainDEM.sampleTerrain(wx, wz);
        const y = RealTerrainDEM.getTerrainHeight(wx, wz);
        const minSurfaceY = Math.min(y, RealTerrainDEM.getRawHeight(wx, wz));
        const minFootY = Math.min(
          minSurfaceY,
          RealTerrainDEM.getTerrainHeight(wx + 0.65, wz),
          RealTerrainDEM.getTerrainHeight(wx - 0.65, wz),
          RealTerrainDEM.getTerrainHeight(wx, wz + 0.65),
          RealTerrainDEM.getTerrainHeight(wx, wz - 0.65)
        );
        const permTreeY = minFootY - 0.10;
        const permShrubY = minFootY - 0.04;
        const effWaterY = getEffectiveWaterLevel(wx, wz);
        const heightAboveWater = minFootY - effWaterY;
        const elevASL = sample.elevationASL;
        const slope = sample.slope;
        const normalY = sample.normalY;
        const riverEval = CustomRiverSystem.evaluateRiverGeometry(wx, wz);
        const washFactor = getLimeCreekWashFactor(wx, wz);

        const rChoice = this.seededRand(originX + gx, originZ + gz, 37);
        const rSub = this.seededRand(originX + gx, originZ + gz, 53);
        const yaw = this.seededRand(originX + gx, originZ + gz, 71) * Math.PI * 2;
        const permEra = classifyCutlerStrataEra(wx, wz, elevASL);

        // Underwater channels & shoreline wave zone remain bare silty riverbed
        if (heightAboveWater <= 0.35) continue;

        // 7. MOENKOPI TRIASSIC RIPPLE FLATS (~245 Ma Far NW bench above 252 Ma contact)
        if (permEra === 'moenkopi_triassic') {
          if (slope < 0.24 && rChoice < 0.14 && !isTooClose(wx, wz, 5.0)) {
            const sc = 0.88 + rSub * 0.42;
            moenkopiSlabs.push({ slotIdx, x: wx, y: permShrubY, z: wz, yaw, scale: sc, tiltX: 0, tiltZ: 0 });
            placedTrunks.push({ x: wx, z: wz, r: 1.6 * sc });
          } else if (slope < 0.26 && rChoice >= 0.14 && rChoice < 0.28) {
            seedFerns.push({ slotIdx, x: wx, y: permShrubY, z: wz, yaw, scale: 0.62 + rSub * 0.35, tiltX: 0, tiltZ: 0 });
            outFloraFootprints?.push({ x: wx, z: wz, radius: 0.72, kind: 'shrub' });
          } else if (rChoice >= 0.28 && rChoice < 0.36 && !isTooClose(wx, wz, 3.6)) {
            const sc = 0.65 + rSub * 0.62;
            const g = this.sampleRockGround(wx, wz, 0.74 * sc);
            if (g) {
              redBoulders.push({ slotIdx, x: wx, y: g.minEdgeY - 0.38, z: wz, yaw, scale: sc, tiltX: 0, tiltZ: 0 });
              outColliders?.push({ id: `redrock_${chunkKey}_${slotIdx}`, x: wx, z: wz, radius: 0.72 * sc, kind: 'boulder' });
            }
          }
          continue;
        }

        // 5b. PANGAEAN SILTSTONE BAYOU & ASH-SPRING TARNS (~260 Ma — Late Permian Wetlands)
        if (permEra === 'pangaean_bayou') {
          const elevWater = CustomRiverSystem.evaluateElevatedWater(wx, wz);
          const heightAboveTarn = elevWater ? minFootY - elevWater.surfaceY : 99.0;
          // Keep open tarn swimming pools free of terrestrial trees; mossy logs can hug the very edge!
          if (heightAboveTarn < 0.10) continue;

          if (heightAboveTarn >= 0.18 && normalY >= 0.72 && rChoice < 0.25 && !isTooClose(wx, wz, 3.3)) {
            // Giant choppable Calamites horsetail groves ringing the spring tarns
            const sc = 0.88 + rSub * 0.52;
            const cid = `tree_${chunkKey}_calamites_${slotIdx}`;
            calamites.push({
              slotIdx,
              x: wx,
              y: permTreeY,
              z: wz,
              yaw,
              scale: sc,
              tiltX: 0,
              tiltZ: 0,
              colliderId: cid,
              colliderRadius: 0.44 * sc,
              isToppleable: true,
            });
            placedTrunks.push({ x: wx, z: wz, r: 1.45 * sc });
            outColliders?.push({ id: cid, x: wx, z: wz, radius: 0.44 * sc, kind: 'tree' });
          } else if (heightAboveTarn >= 0.18 && slope < 0.26 && rChoice < 0.58) {
            // Dense Glossopteris tongue-fern clusters across dark olive-charcoal siltstone banks
            glossopteris.push({
              slotIdx,
              x: wx,
              y: permShrubY,
              z: wz,
              yaw,
              scale: 0.84 + rSub * 0.52,
              tiltX: 0,
              tiltZ: 0,
            });
            outFloraFootprints?.push({ x: wx, z: wz, radius: 0.9, kind: 'shrub' });
          } else if (heightAboveTarn >= 0.18 && normalY >= 0.72 && slope < 0.25 && rChoice < 0.70 && !isTooClose(wx, wz, 3.6)) {
            // Lush Psaronius tree ferns (choppable for Timber!)
            const sc = 0.86 + rSub * 0.44;
            const cid = `tree_${chunkKey}_psaronius_${slotIdx}`;
            psaronius.push({
              slotIdx,
              x: wx,
              y: permTreeY,
              z: wz,
              yaw,
              scale: sc,
              tiltX: 0,
              tiltZ: 0,
              colliderId: cid,
              colliderRadius: 0.46 * sc,
              isToppleable: true,
            });
            placedTrunks.push({ x: wx, z: wz, r: 1.35 * sc });
            outColliders?.push({ id: cid, x: wx, z: wz, radius: 0.46 * sc, kind: 'tree' });
          } else if (slope < 0.22 && rChoice < 0.79 && !isTooClose(wx, wz, 4.4)) {
            // Fallen moss-covered timber logs along bayou mudflats & tarn banks
            const sc = 0.82 + rSub * 0.40;
            mossyLogs.push({ slotIdx, x: wx, y: minFootY - 0.06, z: wz, yaw, scale: sc, tiltX: 0, tiltZ: 0 });
            placedTrunks.push({ x: wx, z: wz, r: 2.0 * sc });
            outColliders?.push({ id: `mossylog_${chunkKey}_${slotIdx}`, x: wx, z: wz, radius: 0.85 * sc, kind: 'boulder' });
          } else if (heightAboveTarn >= 0.18 && slope < 0.28 && rChoice < 0.91) {
            seedFerns.push({ slotIdx, x: wx, y: permShrubY, z: wz, yaw, scale: 0.85 + rSub * 0.45, tiltX: 0, tiltZ: 0 });
            outFloraFootprints?.push({ x: wx, z: wz, radius: 0.82, kind: 'shrub' });
          } else if (!isTooClose(wx, wz, 3.8)) {
            const sc = 0.78 + rSub * 0.62;
            const g = this.sampleRockGround(wx, wz, 0.85 * sc);
            if (g) {
              bayouBoulders.push({ slotIdx, x: wx, y: g.minEdgeY - 0.38, z: wz, yaw, scale: sc, tiltX: 0, tiltZ: 0 });
              outColliders?.push({ id: `bayourock_${chunkKey}_${slotIdx}`, x: wx, z: wz, radius: 0.88 * sc, kind: 'boulder' });
            }
          }
          continue;
        }

        // 6. THE 252 Ma END-PERMIAN BOUNDARY RIDGE (Great Dying ash-grey cliffs & Early Triassic recovery ledges)
        if (permEra === 'end_permian_252') {
          if (rChoice < 0.14 && !isTooClose(wx, wz, 4.4)) {
            const sc = 0.85 + rSub * 0.65;
            const g = this.sampleRockGround(wx, wz, 0.90 * sc);
            if (g) {
              ashPyriteSlabs.push({ slotIdx, x: wx, y: g.minEdgeY - 0.35, z: wz, yaw, scale: sc, tiltX: 0, tiltZ: 0 });
              placedTrunks.push({ x: wx, z: wz, r: 1.8 * sc });
              outColliders?.push({ id: `ashpyrite_${chunkKey}_${slotIdx}`, x: wx, z: wz, radius: 1.05 * sc, kind: 'boulder' });
            }
          } else if (elevASL >= 1718.0 && slope < 0.20 && rChoice >= 0.14 && rChoice < 0.22 && !isTooClose(wx, wz, 5.2)) {
            // Early Triassic recovery limestone trackway slabs
            const sc = 0.85 + rSub * 0.35;
            const g = RealTerrainDEM.sampleFivePointGround(wx, wz, 0.95 * sc);
            if (g.maxSlope <= 0.20) {
              trackwaySlabs.push({ slotIdx, x: wx, y: g.minEdgeY - 0.04, z: wz, yaw, scale: sc, tiltX: 0, tiltZ: 0 });
              placedTrunks.push({ x: wx, z: wz, r: 1.5 * sc });
            }
          }
          continue;
        }

        // 0. HONAKER TRAIL MARINE CANYON (~305 Ma South-Central deep limestone gorge)
        if (permEra === 'honaker_trail') {
          if (rChoice < 0.20 && !isTooClose(wx, wz, 4.6)) {
            const sc = 0.85 + rSub * 0.50;
            const g = this.sampleRockGround(wx, wz, 0.90 * sc);
            if (g) {
              marineBeds.push({ slotIdx, x: wx, y: g.minEdgeY - 0.22, z: wz, yaw, scale: sc, tiltX: 0, tiltZ: 0 });
              placedTrunks.push({ x: wx, z: wz, r: 1.55 * sc });
              outColliders?.push({ id: `honakerbed_${chunkKey}_${slotIdx}`, x: wx, z: wz, radius: 1.0 * sc, kind: 'boulder' });
            }
          } else if (heightAboveWater <= 2.4 && slope < 0.22 && rChoice >= 0.20 && rChoice < 0.42) {
            seedFerns.push({ slotIdx, x: wx, y: permShrubY, z: wz, yaw, scale: 0.72 + rSub * 0.38, tiltX: 0, tiltZ: 0 });
          }
          continue;
        }

        // 4. KAIBAB / WHITE RIM SEA SHELF (272-268 Ma bleached limestone marine fossil beds)
        if (permEra === 'kaibab_white_rim') {
          if (rChoice < 0.16 && !isTooClose(wx, wz, 4.6)) {
            const sc = 0.88 + rSub * 0.55;
            const g = this.sampleRockGround(wx, wz, 0.90 * sc);
            if (g) {
              marineBeds.push({ slotIdx, x: wx, y: g.minEdgeY - 0.22, z: wz, yaw, scale: sc, tiltX: 0, tiltZ: 0 });
              placedTrunks.push({ x: wx, z: wz, r: 1.65 * sc });
              outColliders?.push({ id: `marinebed_${chunkKey}_${slotIdx}`, x: wx, z: wz, radius: 1.1 * sc, kind: 'boulder' });
            }
          } else if (normalY >= 0.72 && slope < 0.24 && rChoice >= 0.88 && !isTooClose(wx, wz, 7.5)) {
            // Rare wind-gnarled rim Walchia conifers
            const sc = 0.68 + rSub * 0.32;
            const cid = `tree_${chunkKey}_walchia_${slotIdx}`;
            walchias.push({
              slotIdx,
              x: wx,
              y: permTreeY,
              z: wz,
              yaw,
              scale: sc,
              tiltX: 0,
              tiltZ: 0,
              colliderId: cid,
              colliderRadius: 0.52 * sc,
              isToppleable: false,
            });
            placedTrunks.push({ x: wx, z: wz, r: 2.5 * sc });
            outColliders?.push({ id: cid, x: wx, z: wz, radius: 0.52 * sc, kind: 'tree' });
          }
          continue;
        }

        // STEEP RED-SANDSTONE MESA CLIFFS & TALUS (slope >= 0.34): bare crimson strata + sandstone spires only (no floating cliff boulders!)
        if (slope >= 0.34) {
          if (elevASL > 1560.0 && slope <= 0.48 && rChoice < 0.08 && !isTooClose(wx, wz, 5.8)) {
            const sc = 0.88 + rSub * 0.58;
            const hg = RealTerrainDEM.sampleFivePointGround(wx, wz, 1.05 * sc);
            if (hg.maxSlope <= 0.48) {
              redSpires.push({ slotIdx, x: wx, y: hg.minEdgeY - 0.65, z: wz, yaw, scale: sc, tiltX: 0, tiltZ: 0 });
              placedTrunks.push({ x: wx, z: wz, r: 2.3 * sc });
              outColliders?.push({ id: `redspire_${chunkKey}_${slotIdx}`, x: wx, z: wz, radius: 1.5 * sc, kind: 'hoodoo' });
            }
          }
          continue;
        }

        // RIPARIAN OASIS, RIVERBANKS & DAMP LIME CREEK WASH MARGINS (Halgaito & damp alcoves)
        const isDampMargin =
          (heightAboveWater <= 3.2 || riverEval.distToWaterEdge <= 26.0 || washFactor > 0.35) &&
          heightAboveWater >= 0.35 &&
          slope < 0.26;

        if (isDampMargin) {
          if (normalY >= 0.72 && rChoice < 0.24 && !isTooClose(wx, wz, 3.6)) {
            const sc = 0.82 + rSub * 0.45;
            const cid = `tree_${chunkKey}_calamites_${slotIdx}`;
            calamites.push({
              slotIdx,
              x: wx,
              y: permTreeY,
              z: wz,
              yaw,
              scale: sc,
              tiltX: 0,
              tiltZ: 0,
              colliderId: cid,
              colliderRadius: 0.44 * sc,
              isToppleable: true,
            });
            placedTrunks.push({ x: wx, z: wz, r: 1.45 * sc });
            outColliders?.push({ id: cid, x: wx, z: wz, radius: 0.44 * sc, kind: 'tree' });
          } else if (normalY >= 0.72 && rChoice < 0.44 && !isTooClose(wx, wz, 3.2)) {
            const sc = 0.82 + rSub * 0.42;
            psaronius.push({
              slotIdx,
              x: wx,
              y: permTreeY,
              z: wz,
              yaw,
              scale: sc,
              tiltX: 0,
              tiltZ: 0,
              isToppleable: true,
            });
            placedTrunks.push({ x: wx, z: wz, r: 1.25 });
            outFloraFootprints?.push({ x: wx, z: wz, radius: 1.2, kind: 'shrub' });
          } else if (rChoice < 0.86) {
            seedFerns.push({
              slotIdx,
              x: wx,
              y: permShrubY,
              z: wz,
              yaw,
              scale: 0.88 + rSub * 0.48,
              tiltX: 0,
              tiltZ: 0,
            });
            outFloraFootprints?.push({ x: wx, z: wz, radius: 0.85, kind: 'shrub' });
          } else if (rChoice < 0.92 && !isTooClose(wx, wz, 3.5)) {
            const sc = 0.65 + rSub * 0.65;
            const g = this.sampleRockGround(wx, wz, 0.74 * sc);
            if (g) {
              redBoulders.push({ slotIdx, x: wx, y: g.minEdgeY - 0.38, z: wz, yaw, scale: sc, tiltX: 0, tiltZ: 0 });
              outColliders?.push({ id: `redrock_${chunkKey}_${slotIdx}`, x: wx, z: wz, radius: 0.72 * sc, kind: 'boulder' });
            }
          }
          continue;
        }

        // ORGAN ROCK ALCOVES (275-272 Ma): Psaronius tree ferns & Seed Ferns tucked on gentle crimson ledges
        if (permEra === 'organ_rock' && slope < 0.20) {
          if (rChoice < 0.11 && !isTooClose(wx, wz, 3.4)) {
            const sc = 0.85 + rSub * 0.42;
            psaronius.push({ slotIdx, x: wx, y: permTreeY, z: wz, yaw, scale: sc, tiltX: 0, tiltZ: 0, isToppleable: true });
            placedTrunks.push({ x: wx, z: wz, r: 1.3 });
            outFloraFootprints?.push({ x: wx, z: wz, radius: 1.2, kind: 'shrub' });
            continue;
          } else if (rChoice < 0.24) {
            seedFerns.push({ slotIdx, x: wx, y: permShrubY, z: wz, yaw, scale: 0.82 + rSub * 0.4, tiltX: 0, tiltZ: 0 });
            outFloraFootprints?.push({ x: wx, z: wz, radius: 0.85, kind: 'shrub' });
            continue;
          }
        }

        // CEDAR MESA SPIRE FIELDS (286-275 Ma): Natural sandstone arches & fossilized tetrapod trackways
        if (permEra === 'cedar_mesa' && slope < 0.22) {
          if (rChoice < 0.022 && !isTooClose(wx, wz, 13.0)) {
            const sc = 0.92 + rSub * 0.38;
            const archG = RealTerrainDEM.sampleFivePointGround(wx, wz, 2.2 * sc);
            if (archG.maxSlope <= 0.26 && archG.minEdgeY > effWaterY + 0.35) {
              cedarArches.push({ slotIdx, x: wx, y: archG.minEdgeY - 0.38, z: wz, yaw, scale: sc, tiltX: 0, tiltZ: 0 });
              placedTrunks.push({ x: wx, z: wz, r: 5.5 * sc });
              const cosY = Math.cos(yaw);
              const sinY = Math.sin(yaw);
              const span = 3.4 * sc;
              outColliders?.push({ id: `archL_${chunkKey}_${slotIdx}`, x: wx - cosY * span, z: wz + sinY * span, radius: 1.35 * sc, kind: 'hoodoo' });
              outColliders?.push({ id: `archR_${chunkKey}_${slotIdx}`, x: wx + cosY * span, z: wz - sinY * span, radius: 1.35 * sc, kind: 'hoodoo' });
              continue;
            }
          } else if (rChoice >= 0.022 && rChoice < 0.052 && slope < 0.16 && !isTooClose(wx, wz, 5.5)) {
            const sc = 0.85 + rSub * 0.32;
            const slabG = RealTerrainDEM.sampleFivePointGround(wx, wz, 1.0 * sc);
            if (slabG.maxSlope <= 0.20) {
              trackwaySlabs.push({ slotIdx, x: wx, y: slabG.minEdgeY - 0.04, z: wz, yaw, scale: sc, tiltX: 0, tiltZ: 0 });
              placedTrunks.push({ x: wx, z: wz, r: 1.8 * sc });
              continue;
            }
          }
        }

        // DRY RED-ROCK BENCHES, CANYON ALCOVES & MESA PEDIMENTS (semi-arid sparse Permian scrub)
        if (slope >= 0.30) continue;

        if (normalY >= 0.72 && rChoice < 0.095 && !isTooClose(wx, wz, 6.8)) {
          // Wind-sculpted Walchia primitive conifer scattered on dry red-rock benches
          const sc = 0.78 + rSub * 0.50;
          const cid = `tree_${chunkKey}_walchia_${slotIdx}`;
          walchias.push({
            slotIdx,
            x: wx,
            y: permTreeY,
            z: wz,
            yaw,
            scale: sc,
            tiltX: 0,
            tiltZ: 0,
            colliderId: cid,
            colliderRadius: 0.62 * sc,
            isToppleable: sc < 1.0,
          });
          placedTrunks.push({ x: wx, z: wz, r: 2.8 * sc });
          outColliders?.push({ id: cid, x: wx, z: wz, radius: 0.62 * sc, kind: 'tree' });
        } else if (normalY >= 0.72 && rChoice < 0.15 && elevASL < 1625.0 && !isTooClose(wx, wz, 5.8)) {
          // Cordaites gymnosperm on mid-terrace benches
          const sc = 0.76 + rSub * 0.42;
          const cid = `tree_${chunkKey}_cordaites_${slotIdx}`;
          cordaites.push({
            slotIdx,
            x: wx,
            y: permTreeY,
            z: wz,
            yaw,
            scale: sc,
            tiltX: 0,
            tiltZ: 0,
            colliderId: cid,
            colliderRadius: 0.52 * sc,
            isToppleable: sc < 1.0,
          });
          placedTrunks.push({ x: wx, z: wz, r: 2.4 * sc });
          outColliders?.push({ id: cid, x: wx, z: wz, radius: 0.52 * sc, kind: 'tree' });
        } else if (rChoice < 0.25 && elevASL < 1590.0) {
          seedFerns.push({
            slotIdx,
            x: wx,
            y: permShrubY,
            z: wz,
            yaw,
            scale: 0.70 + rSub * 0.42,
            tiltX: 0,
            tiltZ: 0,
          });
          outFloraFootprints?.push({ x: wx, z: wz, radius: 0.75, kind: 'shrub' });
        } else if (rChoice < 0.30 && elevASL > 1565.0 && slope > 0.18 && !isTooClose(wx, wz, 6.2)) {
          const sc = 0.82 + rSub * 0.52;
          const hg = RealTerrainDEM.sampleFivePointGround(wx, wz, 1.0 * sc);
          if (hg.maxSlope <= 0.42) {
            redSpires.push({ slotIdx, x: wx, y: hg.minEdgeY - 0.55, z: wz, yaw, scale: sc, tiltX: 0, tiltZ: 0 });
            placedTrunks.push({ x: wx, z: wz, r: 2.2 * sc });
            outColliders?.push({ id: `redspire_${chunkKey}_${slotIdx}`, x: wx, z: wz, radius: 1.45 * sc, kind: 'hoodoo' });
          }
        } else if (rChoice < 0.38 && !isTooClose(wx, wz, 3.6)) {
          const sc = 0.65 + rSub * 0.72;
          const g = this.sampleRockGround(wx, wz, 0.74 * sc);
          if (g) {
            redBoulders.push({ slotIdx, x: wx, y: g.minEdgeY - 0.38, z: wz, yaw, scale: sc, tiltX: 0, tiltZ: 0 });
            outColliders?.push({ id: `redrock_${chunkKey}_${slotIdx}`, x: wx, z: wz, radius: 0.74 * sc, kind: 'boulder' });
          }
        }
      }
    }

    const liveNodes: LiveFloraNode[] = [];

    const buildSingleInstanced = (
      records: PlacementRecord[],
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      castShadow: boolean,
      receiveShadow: boolean,
      withWindBaseY: boolean,
      registerKind?: PrehistoricFloraKind,
      browseTier: BrowseTier = 'none'
    ) => {
      this.emitPooledSingle(
        chunkKey,
        scene,
        liveNodes,
        records,
        geo,
        mat,
        castShadow,
        receiveShadow,
        withWindBaseY,
        registerKind,
        browseTier
      );
    };

    const buildSplitTreeInstanced = (
      records: PlacementRecord[],
      trunkGeo: THREE.BufferGeometry,
      trunkMat: THREE.Material,
      canopyGeo: THREE.BufferGeometry,
      canopyMat: THREE.Material,
      kind: PrehistoricFloraKind,
      browseTier: BrowseTier
    ) => {
      this.emitPooledSplitTree(
        chunkKey,
        scene,
        liveNodes,
        records,
        trunkGeo,
        trunkMat,
        canopyGeo,
        canopyMat,
        kind,
        browseTier
      );
    };

    buildSingleInstanced(seedFerns, flora.seedFernGeo, flora.seedFernMat, false, true, true, 'seed_fern', 'low');
    buildSingleInstanced(glossopteris, flora.glossopterisGeo, flora.glossopterisMat, false, true, true, 'glossopteris', 'low');
    buildSplitTreeInstanced(
      calamites,
      flora.calamitesTrunkGeo,
      flora.calamitesTrunkMat,
      flora.calamitesCanopyGeo,
      flora.calamitesCanopyMat,
      'calamites',
      'low'
    );
    buildSplitTreeInstanced(
      psaronius,
      flora.psaroniusTrunkGeo,
      flora.psaroniusTrunkMat,
      flora.psaroniusCrownGeo,
      flora.psaroniusCrownMat,
      'psaronius',
      'low'
    );
    buildSplitTreeInstanced(
      walchias,
      flora.walchiaTrunkGeo,
      flora.walchiaTrunkMat,
      flora.walchiaCanopyGeo,
      flora.walchiaCanopyMat,
      'walchia',
      'high'
    );
    buildSplitTreeInstanced(
      cordaites,
      flora.cordaitesTrunkGeo,
      flora.cordaitesTrunkMat,
      flora.cordaitesCanopyGeo,
      flora.cordaitesCanopyMat,
      'cordaites',
      'high'
    );

    buildSingleInstanced(redSpires, flora.redSandstoneSpireGeo, flora.redSandstoneMat, true, true, false);
    buildSingleInstanced(redBoulders, flora.redBoulderGeo, flora.redSandstoneMat, false, true, false);
    buildSingleInstanced(cedarArches, flora.cedarArchGeo, flora.redSandstoneMat, true, true, false);
    buildSingleInstanced(trackwaySlabs, flora.trackwaySlabGeo, flora.redSandstoneMat, false, true, false);
    buildSingleInstanced(moenkopiSlabs, flora.trackwaySlabGeo, AssetCache.getMoenkopiRippleOutcropMaterial(), false, true, false);
    buildSingleInstanced(marineBeds, flora.marineFossilBedGeo, flora.marineLimestoneMat, false, true, false);
    buildSingleInstanced(ashPyriteSlabs, flora.ashPyriteSlabGeo, flora.ashPyriteMat, false, true, false);
    buildSingleInstanced(mossyLogs, flora.mossyFallenLogGeo, flora.mossyFallenLogMat, false, true, false);
    buildSingleInstanced(bayouBoulders, flora.bayouSiltstoneBoulderGeo, flora.bayouSiltstoneBoulderMat, false, true, false);

    FloraLifecycleSystem.registerChunkFlora(chunkKey, liveNodes);
    TreeToppleSystem.restoreChunkToppledProps(chunkKey, liveNodes);
  }

  /**
   * Populates Pleistocene Ice Age (~13,000-11,000 yrs BP) Wally's Beach / St. Mary Glacial Corridor:
   * - Laurentide Glacier Face: fractured blue-white glacier ice serac spires & ice-erratic boulders
   * - Wally's Beach Meltwater Flats: crisp loess fossil trackway slabs & sparse riverside tundra willows
   * - Mammoth Steppe Grasslands: sweeping golden-ochre frost-dusted steppe grass tufts & scattered erratics
   * - Boreal Spruce & Kettle Ponds: snow-laden Blockbench Picea spruces & tundra willow shrubs
   */
  private static populateIceAgeFlora(
    originX: number,
    originZ: number,
    chunkSize: number,
    scene: THREE.Scene,
    outMeshes: THREE.InstancedMesh[],
    outColliders?: CircleCollider[],
    outFloraFootprints?: FloraFootprint[],
    chunkKey = `${Math.round(originX / chunkSize)}_${Math.round(originZ / chunkSize)}`
  ) {
    const windUniforms = {
      uTime: AssetCache.timeUniform,
      uWindDir: AssetCache.windDirUniform,
      uWindSpeed: AssetCache.windSpeedUniform,
    };
    const flora = BlockbenchIceAgeFlora.getBundle(windUniforms);

    const spruces: PlacementRecord[] = [];
    const willows: PlacementRecord[] = [];
    const steppeGrasses: PlacementRecord[] = [];
    const glacierSeracs: PlacementRecord[] = [];
    const erratics: PlacementRecord[] = [];
    const trackwaySlabs: PlacementRecord[] = [];

    const placedTrunks: { x: number; z: number; r: number }[] = [];
    const isTooClose = (x: number, z: number, minDist: number) => {
      for (let i = 0; i < placedTrunks.length; i++) {
        const dx = placedTrunks[i].x - x;
        const dz = placedTrunks[i].z - z;
        const m = minDist + placedTrunks[i].r;
        if (dx * dx + dz * dz < m * m) return true;
      }
      return false;
    };

    const gridSteps = 8;
    const cellSize = chunkSize / gridSteps;

    for (let gx = 0; gx < gridSteps; gx++) {
      for (let gz = 0; gz < gridSteps; gz++) {
        const slotIdx = gx * gridSteps + gz;
        const jx = (this.seededRand(originX + gx, originZ + gz, 13) - 0.5) * cellSize * 0.86;
        const jz = (this.seededRand(originX + gx, originZ + gz, 29) - 0.5) * cellSize * 0.86;
        const wx = originX - chunkSize * 0.5 + (gx + 0.5) * cellSize + jx;
        const wz = originZ - chunkSize * 0.5 + (gz + 0.5) * cellSize + jz;

        if (Math.hypot(wx, wz) < 23.0) continue;

        const sample = RealTerrainDEM.sampleTerrain(wx, wz);
        const y = RealTerrainDEM.getTerrainHeight(wx, wz);
        const minSurfaceY = Math.min(y, RealTerrainDEM.getRawHeight(wx, wz));
        const minFootY = Math.min(
          minSurfaceY,
          RealTerrainDEM.getTerrainHeight(wx + 0.65, wz),
          RealTerrainDEM.getTerrainHeight(wx - 0.65, wz),
          RealTerrainDEM.getTerrainHeight(wx, wz + 0.65),
          RealTerrainDEM.getTerrainHeight(wx, wz - 0.65)
        );
        const iceTreeY = minFootY - 0.12;
        const iceShrubY = minFootY - 0.04;
        const heightAboveWater = minFootY - getEffectiveWaterLevel(wx, wz);
        if (heightAboveWater <= 0.35) continue;
        // Skip frozen kettle pond interior surface
        if (evaluateIceAgeKettlePonds(wx, wz) !== null) continue;

        const slope = sample.slope;
        const normalY = sample.normalY;
        const zone = classifyIceAgeZone(wx, wz, sample.elevationASL);
        const rChoice = this.seededRand(originX + gx, originZ + gz, 41);
        const rSub = this.seededRand(originX + gx, originZ + gz, 59);
        const yaw = this.seededRand(originX + gx, originZ + gz, 73) * Math.PI * 2;
        const riverEval = CustomRiverSystem.evaluateRiverGeometry(wx, wz);

        if (zone === 'laurentide_glacier') {
          const frontZ = getLaurentideFrontZ(wx);
          const nearWallFace = Math.abs(wz - frontZ) < 120.0;
          if (nearWallFace && rChoice < 0.22 && !isTooClose(wx, wz, 7.0)) {
            const sc = 0.85 + rSub * 0.95;
            const sg = RealTerrainDEM.sampleFivePointGround(wx, wz, 1.2 * sc);
            if (sg.maxSlope <= 0.45) {
              glacierSeracs.push({ slotIdx, x: wx, y: sg.minEdgeY - 1.15, z: wz, yaw, scale: sc, tiltX: 0, tiltZ: 0 });
              placedTrunks.push({ x: wx, z: wz, r: 3.0 * sc });
              outColliders?.push({
                id: `serac_${chunkKey}_${slotIdx}`,
                x: wx,
                z: wz,
                radius: 2.35 * sc,
                kind: 'hoodoo',
              });
            }
          } else if (wz > frontZ - 140.0 && rChoice >= 0.22 && rChoice < 0.34 && !isTooClose(wx, wz, 4.4)) {
            const sc = 0.78 + rSub * 0.85;
            const g = this.sampleRockGround(wx, wz, 1.05 * sc);
            if (g) {
              erratics.push({ slotIdx, x: wx, y: g.minEdgeY - 0.38, z: wz, yaw, scale: sc, tiltX: 0, tiltZ: 0 });
              placedTrunks.push({ x: wx, z: wz, r: 1.5 * sc });
              outColliders?.push({
                id: `erratic_${chunkKey}_${slotIdx}`,
                x: wx,
                z: wz,
                radius: 1.15 * sc,
                kind: 'boulder',
              });
            }
          }
          continue;
        }

        if (zone === 'wallys_beach_flats') {
          if (slope < 0.20 && riverEval.distToWaterEdge < 34.0 && rChoice < 0.14 && !isTooClose(wx, wz, 4.8)) {
            const sc = 0.85 + rSub * 0.42;
            trackwaySlabs.push({ slotIdx, x: wx, y: iceShrubY, z: wz, yaw, scale: sc, tiltX: 0, tiltZ: 0 });
            placedTrunks.push({ x: wx, z: wz, r: 1.8 * sc });
          } else if (slope < 0.26 && rChoice >= 0.14 && rChoice < 0.34) {
            willows.push({ slotIdx, x: wx, y: iceShrubY, z: wz, yaw, scale: 0.72 + rSub * 0.45, tiltX: 0, tiltZ: 0 });
            outFloraFootprints?.push({ x: wx, z: wz, radius: 0.8, kind: 'shrub' });
          } else if (slope < 0.26 && rChoice >= 0.34 && rChoice < 0.62) {
            steppeGrasses.push({ slotIdx, x: wx, y: iceShrubY, z: wz, yaw, scale: 0.72 + rSub * 0.44, tiltX: 0, tiltZ: 0 });
          } else if (rChoice >= 0.62 && rChoice < 0.69 && !isTooClose(wx, wz, 4.2)) {
            const sc = 0.65 + rSub * 0.65;
            const g = this.sampleRockGround(wx, wz, 0.95 * sc);
            if (g) {
              erratics.push({ slotIdx, x: wx, y: g.minEdgeY - 0.38, z: wz, yaw, scale: sc, tiltX: 0, tiltZ: 0 });
              outColliders?.push({
                id: `erratic_${chunkKey}_${slotIdx}`,
                x: wx,
                z: wz,
                radius: 1.0 * sc,
                kind: 'boulder',
              });
            }
          }
          continue;
        }

        if (zone === 'boreal_kettle_ponds') {
          if (normalY >= 0.72 && rChoice < 0.26 && !isTooClose(wx, wz, 5.2)) {
            const sc = 0.74 + rSub * 0.56;
            const cid = `tree_${chunkKey}_picea_${slotIdx}`;
            spruces.push({
              slotIdx,
              x: wx,
              y: iceTreeY,
              z: wz,
              yaw,
              scale: sc,
              tiltX: 0,
              tiltZ: 0,
              colliderId: cid,
              colliderRadius: 0.62 * sc,
              isToppleable: sc < 1.02,
            });
            placedTrunks.push({ x: wx, z: wz, r: 2.3 * sc });
            outColliders?.push({ id: cid, x: wx, z: wz, radius: 0.62 * sc, kind: 'tree' });
          } else if (slope < 0.30 && rChoice >= 0.26 && rChoice < 0.50) {
            willows.push({ slotIdx, x: wx, y: iceShrubY, z: wz, yaw, scale: 0.8 + rSub * 0.48, tiltX: 0, tiltZ: 0 });
            outFloraFootprints?.push({ x: wx, z: wz, radius: 0.85, kind: 'shrub' });
          } else if (slope < 0.30 && rChoice >= 0.50 && rChoice < 0.72) {
            steppeGrasses.push({ slotIdx, x: wx, y: iceShrubY, z: wz, yaw, scale: 0.68 + rSub * 0.38, tiltX: 0, tiltZ: 0 });
          } else if (rChoice >= 0.72 && rChoice < 0.80 && !isTooClose(wx, wz, 4.4)) {
            const sc = 0.72 + rSub * 0.78;
            const g = this.sampleRockGround(wx, wz, 1.0 * sc);
            if (g) {
              erratics.push({ slotIdx, x: wx, y: g.minEdgeY - 0.38, z: wz, yaw, scale: sc, tiltX: 0, tiltZ: 0 });
              outColliders?.push({
                id: `erratic_${chunkKey}_${slotIdx}`,
                x: wx,
                z: wz,
                radius: 1.08 * sc,
                kind: 'boulder',
              });
            }
          }
          continue;
        }

        // MAMMOTH STEPPE GRASSLANDS: sweeping golden-ochre steppe grass, occasional hardy spruces & erratics
        if (slope < 0.28 && rChoice < 0.56) {
          steppeGrasses.push({ slotIdx, x: wx, y: iceShrubY, z: wz, yaw, scale: 0.82 + rSub * 0.56, tiltX: 0, tiltZ: 0 });
          outFloraFootprints?.push({ x: wx, z: wz, radius: 0.7, kind: 'shrub' });
        } else if (slope < 0.28 && rChoice >= 0.56 && rChoice < 0.68) {
          willows.push({ slotIdx, x: wx, y: iceShrubY, z: wz, yaw, scale: 0.72 + rSub * 0.42, tiltX: 0, tiltZ: 0 });
          outFloraFootprints?.push({ x: wx, z: wz, radius: 0.8, kind: 'shrub' });
        } else if (normalY >= 0.72 && rChoice >= 0.68 && rChoice < 0.73 && !isTooClose(wx, wz, 7.4)) {
          const sc = 0.68 + rSub * 0.44;
          const cid = `tree_${chunkKey}_picea_${slotIdx}`;
          spruces.push({
            slotIdx,
            x: wx,
            y: iceTreeY,
            z: wz,
            yaw,
            scale: sc,
            tiltX: 0,
            tiltZ: 0,
            colliderId: cid,
            colliderRadius: 0.58 * sc,
            isToppleable: sc < 0.98,
          });
          placedTrunks.push({ x: wx, z: wz, r: 2.2 * sc });
          outColliders?.push({ id: cid, x: wx, z: wz, radius: 0.58 * sc, kind: 'tree' });
        } else if (rChoice >= 0.73 && rChoice < 0.80 && !isTooClose(wx, wz, 4.6)) {
          const sc = 0.72 + rSub * 0.74;
          const g = this.sampleRockGround(wx, wz, 1.0 * sc);
          if (g) {
            erratics.push({ slotIdx, x: wx, y: g.minEdgeY - 0.38, z: wz, yaw, scale: sc, tiltX: 0, tiltZ: 0 });
            outColliders?.push({
              id: `erratic_${chunkKey}_${slotIdx}`,
              x: wx,
              z: wz,
              radius: 1.05 * sc,
              kind: 'boulder',
            });
          }
        }
      }
    }

    const liveNodes: LiveFloraNode[] = [];

    const buildSingle = (
      records: PlacementRecord[],
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      castShadow: boolean,
      receiveShadow: boolean,
      windBaseY: boolean,
      lifecycleKind?: PrehistoricFloraKind,
      browseTier: BrowseTier = 'none'
    ) => {
      this.emitPooledSingle(
        chunkKey,
        scene,
        liveNodes,
        records,
        geo,
        mat,
        castShadow,
        receiveShadow,
        windBaseY,
        lifecycleKind,
        browseTier
      );
    };

    const buildSplitTree = (
      records: PlacementRecord[],
      trunkGeo: THREE.BufferGeometry,
      trunkMat: THREE.Material,
      canopyGeo: THREE.BufferGeometry,
      canopyMat: THREE.Material,
      lifecycleKind: PrehistoricFloraKind,
      browseTier: BrowseTier
    ) => {
      this.emitPooledSplitTree(
        chunkKey,
        scene,
        liveNodes,
        records,
        trunkGeo,
        trunkMat,
        canopyGeo,
        canopyMat,
        lifecycleKind,
        browseTier
      );
    };

    buildSplitTree(
      spruces,
      flora.piceaTrunkGeo,
      flora.piceaTrunkMat,
      flora.piceaCanopyGeo,
      flora.piceaCanopyMat,
      'picea_spruce',
      'high'
    );
    buildSingle(willows, flora.willowGeo, flora.willowMat, false, true, true, 'tundra_willow', 'low');
    buildSingle(steppeGrasses, flora.steppeGrassGeo, flora.steppeGrassMat, false, true, true, 'steppe_grass', 'low');
    buildSingle(glacierSeracs, flora.glacierSeracGeo, flora.glacierIceMat, true, true, false);
    buildSingle(erratics, flora.erraticBoulderGeo, flora.erraticMat, false, true, false);
    buildSingle(trackwaySlabs, flora.trackwaySlabGeo, flora.trackwaySlabMat, false, true, false);

    FloraLifecycleSystem.registerChunkFlora(chunkKey, liveNodes);
    TreeToppleSystem.restoreChunkToppledProps(chunkKey, liveNodes);
  }



  public static getHoodooMesh(variant: HoodooVariant): THREE.Mesh {
    BlockbenchFloraFactory.init();
    const mesh = new THREE.Mesh(
      BlockbenchFloraFactory.getHoodooGeometry(variant),
      BlockbenchFloraFactory.strataRockMat
    );
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  public static dispose() {
    RegionalFloraInstancer.dispose();
    BlockbenchFloraFactory.dispose();
    BlockbenchPrehistoricFlora.dispose();
    BlockbenchPermianFlora.dispose();
    BlockbenchIceAgeFlora.dispose();
  }
}
