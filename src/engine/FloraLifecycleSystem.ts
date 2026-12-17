import * as THREE from 'three';
import { WorldCalendar } from './WorldCalendar';
import { RealAudioEngine } from './RealAudioEngine';
import { CollisionSystem } from './CollisionSystem';
import { BlockbenchPrehistoricFlora } from './BlockbenchPrehistoricFlora';
import { BlockbenchPermianFlora } from './BlockbenchPermianFlora';
import { BlockbenchIceAgeFlora } from './BlockbenchIceAgeFlora';
import { getActiveRegion } from './PermianCutlerBiome';

import { AUSTRALIAN_FLORA_CATALOG, AustralianFloraEntry, getAustralianFloraByKind } from '../data/australianFloraCatalog';

export type PrehistoricFloraKind =
  | 'water_lily'
  | 'equisetum'
  | 'ground_fern'
  | 'tree_fern'
  | 'cycad'
  | 'swamp_cypress'
  | 'metasequoia'
  | 'ginkgo'
  | 'araucaria'
  | 'calamites'
  | 'psaronius'
  | 'seed_fern'
  | 'glossopteris'
  | 'walchia'
  | 'cordaites'
  | 'picea_spruce'
  | 'tundra_willow'
  | 'steppe_grass'
  | 'podocarp'
  | 'angiosperm_tree'
  | 'blossom_understory'
  | 'clubmoss'
  | 'sphagnum_moss'
  | 'austrosequoia'
  | 'lovellea'
  | 'taeniopteris'
  | 'phyllopteroides'
  | 'ginkgo_australis'
  | 'ginkgo_leaf_scatter'
  | 'phyllotheca'
  | 'roebuckia'
  | 'sphenopteris'
  | 'dicroidium'
  | 'cylomeia'
  | 'ginkgo_digitata'
  | 'ephedra'
  | 'welwitschiophyllum'
  | 'saguaro_cactus'
  | 'organ_pipe_cactus'
  | 'prickly_pear'
  | 'yucca'
  | 'joshua_tree'
  | 'desert_bloodwood'
  | 'date_palm'
  | 'saxaul'
  | 'pinus_mundayi'
  | 'gunflint_stromatolite'
  | 'silurian_horn_coral_crinoid'
  | 'leefructus_mirus'
  | 'archaeanthus_linnenbergeri'
  | 'montsechia_vidalii'
  | 'elatocladus_albertaensis'
  | 'sequoites_dakotensis'
  | 'athrotaxites_berryi'
  | 'elatides_curvifolia'
  | 'glyptostrobus_nordenskioldii'
  | 'metasequoia_foxii'
  | 'mesocyparis_borealis'
  | 'ginkgo_adiantoides'
  | 'ginkgo_dissecta'
  | 'larix_altoborealis'
  | 'liaoningocladus_boii'
  | 'ginkgo_apodes'
  | 'ginkgo_neimengensis'
  | 'czekanowskia_rigida'
  | 'sphenobaiera_longifolia'
  | 'yanliaoa_sinensis'
  | 'pseudotorellia_longifolia'
  | 'parataxodium_jacutensis'
  | 'piceoxylon_burejense'
  | 'sequoioxylon_dimyense';

export type BrowseTier = 'low' | 'high' | 'none';

export type FloraLifecycleStage = 'intact' | 'chewed' | 'stripped' | 'toppled' | 'sapling' | 'young';

/**
 * Sparse persistence record — ONLY created for plants that are actively eaten, stripped, or toppled!
 * Untouched chunks consume ZERO extra entries in stateMap.
 */
export interface SparseFloraRecord {
  biomass: number; // 0.0..1.0
  stage: FloraLifecycleStage;
  lastModifiedDay: number;
  toppledAtDay?: number;
  fallDirX?: number;
  fallDirZ?: number;
  logHarvested?: boolean;
}

export interface LiveFloraNode {
  id: string;
  chunkKey: string;
  kind: PrehistoricFloraKind;
  x: number;
  y: number;
  z: number;
  scale: number;
  yaw: number;
  browseTier: BrowseTier;
  isToppleable: boolean;
  colliderId?: string;
  colliderRadius?: number;
  instanceIndex: number;
  /** Primary mesh for single-mesh plants OR trunk mesh for split trunk/canopy trees */
  trunkMesh: THREE.InstancedMesh;
  /** Canopy/crown mesh for split trees/tree-ferns/cycads; undefined for single-mesh ferns/horsetails */
  canopyMesh?: THREE.InstancedMesh;
  /** Optional dynamically spawned regrowth sapling mesh (appears ~1 month after toppling) */
  saplingMesh?: THREE.Mesh;
}

interface LeafScrapParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  scale: number;
  life: number;
  maxLife: number;
  colorHex: number;
}

const MAX_LEAF_PARTICLES = 180;
const _dummy = new THREE.Object3D();
const _colorScratch = new THREE.Color();

const CHOPPABLE_TREE_KINDS = new Set<PrehistoricFloraKind>([
  'metasequoia',
  'swamp_cypress',
  'ginkgo',
  'araucaria',
  'tree_fern',
  'cycad',
  'walchia',
  'psaronius',
  'calamites',
  'cordaites',
  'picea_spruce',
  'podocarp',
  'angiosperm_tree',
  'austrosequoia',
  'ginkgo_australis',
  'ginkgo_digitata',
  'pinus_mundayi',
  'elatocladus_albertaensis',
  'sequoites_dakotensis',
  'athrotaxites_berryi',
  'elatides_curvifolia',
  'glyptostrobus_nordenskioldii',
  'metasequoia_foxii',
  'mesocyparis_borealis',
  'ginkgo_adiantoides',
  'ginkgo_dissecta',
  'larix_altoborealis',
  'liaoningocladus_boii',
  'ginkgo_apodes',
  'ginkgo_neimengensis',
  'czekanowskia_rigida',
  'sphenobaiera_longifolia',
  'yanliaoa_sinensis',
  'pseudotorellia_longifolia',
  'parataxodium_jacutensis',
  'piceoxylon_burejense',
  'sequoioxylon_dimyense',
]);

const GATHERABLE_AUSTRALIAN_FLORA_KINDS = new Set<PrehistoricFloraKind>([
  'lovellea',
  'taeniopteris',
  'phyllopteroides',
  'ginkgo_australis',
  'phyllotheca',
  'roebuckia',
  'sphenopteris',
  'dicroidium',
  'cylomeia',
  'ginkgo_digitata',
  'ginkgo_adiantoides',
  'ginkgo_dissecta',
  'ginkgo_apodes',
  'ginkgo_neimengensis',
  'sphenobaiera_longifolia',
  'pseudotorellia_longifolia',
  'czekanowskia_rigida',
  'glyptostrobus_nordenskioldii',
]);

const CANOPY_SHEDDING_TREE_KINDS = new Set<PrehistoricFloraKind>([
  'metasequoia',
  'swamp_cypress',
  'ginkgo',
  'araucaria',
  'podocarp',
  'angiosperm_tree',
  'tree_fern',
  'walchia',
  'psaronius',
  'calamites',
  'cordaites',
  'picea_spruce',
  'glossopteris',
  'austrosequoia',
  'lovellea',
  'ginkgo_australis',
  'ginkgo_digitata',
  'pinus_mundayi',
  'elatocladus_albertaensis',
  'sequoites_dakotensis',
  'athrotaxites_berryi',
  'elatides_curvifolia',
  'glyptostrobus_nordenskioldii',
  'metasequoia_foxii',
  'mesocyparis_borealis',
  'ginkgo_adiantoides',
  'ginkgo_dissecta',
  'larix_altoborealis',
  'liaoningocladus_boii',
  'ginkgo_apodes',
  'ginkgo_neimengensis',
  'czekanowskia_rigida',
  'sphenobaiera_longifolia',
  'yanliaoa_sinensis',
  'pseudotorellia_longifolia',
  'parataxodium_jacutensis',
  'piceoxylon_burejense',
  'sequoioxylon_dimyense',
]);

export interface TreeCanopyAnchor {
  x: number;
  y: number;
  z: number;
  canopyRadius: number;
  canopyMinY: number;
  canopyMaxY: number;
}

interface TreeChopState {
  hits: number;
  maxHits: number;
  wobbleTime: number;
  wobbleDirX: number;
  wobbleDirZ: number;
}

export interface AxeChopHitResult {
  node: LiveFloraNode;
  hits: number;
  maxHits: number;
  felled: boolean;
  treeLabel: string;
}

/**
 * FloraLifecycleSystem.ts
 * Sparse-persistence living flora engine:
 * 1. Tracks ONLY modified/eaten/toppled flora in a tiny sparse Map<floraId, SparseFloraRecord> (zero RAM on untouched chunks).
 * 2. Lets low & high herbivore browsers query nearby real prehistoric plants & branches, visually thinning/shrinking
 *    foliage clusters in place with pooled Blockbench pixel leaf-scrap showers & munch audio.
 * 3. Smoothly regrows chewed ferns/horsetails (1–3 in-game days), re-leafs stripped tree branches (5–14 days),
 *    and sprouts Blockbench saplings next to broken stumps after ~1 in-game month (30 days) growing Sapling -> Young -> Mature (30–90 days).
 */
class FloraLifecycleManager {
  private scene: THREE.Scene | null = null;
  // Tiny sparse persistence store (ONLY modified plants!)
  private stateMap: Map<string, SparseFloraRecord> = new Map();
  // Active loaded chunk flora index for fast local queries
  private chunkNodes: Map<string, LiveFloraNode[]> = new Map();
  private nodeById: Map<string, LiveFloraNode> = new Map();

  // Pooled strict Blockbench pixel leaf-scrap particle system
  private leafPoolMesh: THREE.InstancedMesh | null = null;
  private leafParticles: LeafScrapParticle[] = [];
  private leafCursor = 0;

  private regrowthCheckTimer = 0;
  private unsubscribeCalendar: (() => void) | null = null;
  private treeChopStates: Map<string, TreeChopState> = new Map();

  public init(scene: THREE.Scene): void {
    this.scene = scene;
    if (!this.leafPoolMesh) {
      const geo = new THREE.BoxGeometry(0.16, 0.04, 0.12);
      const mat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.85,
        metalness: 0.0,
      });
      this.leafPoolMesh = new THREE.InstancedMesh(geo, mat, MAX_LEAF_PARTICLES);
      this.leafPoolMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.leafPoolMesh.frustumCulled = false;
      this.leafPoolMesh.castShadow = false;
      this.leafPoolMesh.receiveShadow = false;

      _dummy.position.set(0, -9999, 0);
      _dummy.scale.set(0, 0, 0);
      _dummy.updateMatrix();
      this.leafParticles = [];
      for (let i = 0; i < MAX_LEAF_PARTICLES; i++) {
        this.leafPoolMesh.setMatrixAt(i, _dummy.matrix);
        this.leafPoolMesh.setColorAt(i, _colorScratch.setHex(0x6e9a3d));
        this.leafParticles.push({
          active: false,
          x: 0,
          y: -9999,
          z: 0,
          vx: 0,
          vy: 0,
          vz: 0,
          rx: 0,
          ry: 0,
          rz: 0,
          vrx: 0,
          vry: 0,
          scale: 1,
          life: 0,
          maxLife: 1,
          colorHex: 0x6e9a3d,
        });
      }
      this.leafPoolMesh.instanceMatrix.needsUpdate = true;
      if (this.leafPoolMesh.instanceColor) this.leafPoolMesh.instanceColor.needsUpdate = true;
      scene.add(this.leafPoolMesh);
    }

    if (!this.unsubscribeCalendar) {
      this.unsubscribeCalendar = WorldCalendar.subscribe(() => {
        this.syncAllActiveChunksRegrowth();
      });
    }
  }

  public getRecord(floraId: string): SparseFloraRecord | undefined {
    return this.stateMap.get(floraId);
  }

  public getChunkNodes(chunkKey: string): LiveFloraNode[] {
    return this.chunkNodes.get(chunkKey) ?? [];
  }

  public setRecord(floraId: string, rec: SparseFloraRecord): void {
    this.stateMap.set(floraId, rec);
  }

  /**
   * Registers all interactive prehistoric flora in a freshly built chunk and immediately applies
   * any sparse eaten/stripped/toppled/regrowing states if this chunk was modified earlier.
   */
  public registerChunkFlora(chunkKey: string, nodes: LiveFloraNode[]): void {
    this.unregisterChunk(chunkKey);
    this.chunkNodes.set(chunkKey, nodes);
    const nowDay = WorldCalendar.getTotalDays();

    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      this.nodeById.set(node.id, node);
      const rec = this.stateMap.get(node.id);
      if (rec) {
        this.advanceRecordRegrowth(node, rec, nowDay);
        this.applyNodeVisualState(node, rec);
      }
    }
  }

  public unregisterChunk(chunkKey: string): void {
    const existing = this.chunkNodes.get(chunkKey);
    if (!existing) return;
    for (let i = 0; i < existing.length; i++) {
      const n = existing[i];
      if (n.saplingMesh && this.scene) {
        this.scene.remove(n.saplingMesh);
        n.saplingMesh = undefined;
      }
      this.nodeById.delete(n.id);
    }
    this.chunkNodes.delete(chunkKey);
  }

  public getNodeById(floraId: string): LiveFloraNode | undefined {
    return this.nodeById.get(floraId);
  }

  /**
   * Returns live, leafy tree canopies near (px, pz) so ambient falling leaves & pollen/spores
   * spawn ONLY beneath actual trees and never drift over open ocean or bare beaches.
   */
  public getNearbyTreeCanopyAnchors(
    px: number,
    pz: number,
    maxRadius = 46,
    maxResults = 48
  ): TreeCanopyAnchor[] {
    const rSq = maxRadius * maxRadius;
    const candidates: Array<{ anchor: TreeCanopyAnchor; distSq: number }> = [];

    for (const nodes of this.chunkNodes.values()) {
      for (let i = 0; i < nodes.length; i++) {
        const node = nodes[i];
        if (!CANOPY_SHEDDING_TREE_KINDS.has(node.kind)) continue;

        const dx = node.x - px;
        const dz = node.z - pz;
        const distSq = dx * dx + dz * dz;
        if (distSq > rSq) continue;

        const rec = this.stateMap.get(node.id);
        if (rec && (rec.stage === 'toppled' || rec.stage === 'stripped' || rec.biomass <= 0.14)) {
          continue;
        }

        const s = Math.max(0.65, Math.min(2.4, node.scale));
        const isLowerTree =
          node.kind === 'tree_fern' ||
          node.kind === 'psaronius' ||
          node.kind === 'calamites' ||
          node.kind === 'glossopteris';
        const canopyRadius = isLowerTree ? Math.max(1.8, 2.2 * s) : Math.max(2.4, 3.3 * s);
        const canopyMinY = node.y + (isLowerTree ? 1.8 : 2.8) * s;
        const canopyMaxY = node.y + (isLowerTree ? 4.4 : 8.8) * s;

        candidates.push({
          distSq,
          anchor: {
            x: node.x,
            y: node.y,
            z: node.z,
            canopyRadius,
            canopyMinY,
            canopyMaxY,
          },
        });
      }
    }

    if (candidates.length > maxResults) {
      candidates.sort((a, b) => a.distSq - b.distSq);
      candidates.length = maxResults;
    }

    const out: TreeCanopyAnchor[] = new Array(candidates.length);
    for (let i = 0; i < candidates.length; i++) {
      out[i] = candidates[i].anchor;
    }
    return out;
  }

  /**
   * Herbivore foraging query: finds nearest intact or partially leafy prehistoric plant/tree
   * matching the dinosaur's browse tier ('low' = ferns/horsetails/cycads/tree_ferns, 'high' = Ginkgo/Cypress/Metasequoia/Araucaria).
   */
  public findNearestBrowseableFlora(
    x: number,
    z: number,
    tier: BrowseTier,
    maxRadius = 26
  ): LiveFloraNode | null {
    if (tier === 'none') return null;
    let best: LiveFloraNode | null = null;
    let bestDistSq = maxRadius * maxRadius;

    for (const nodes of this.chunkNodes.values()) {
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        if (n.browseTier !== tier) continue;
        const dx = n.x - x;
        const dz = n.z - z;
        const dSq = dx * dx + dz * dz;
        if (dSq >= bestDistSq) continue;

        const rec = this.stateMap.get(n.id);
        if (rec) {
          if (rec.stage === 'toppled' || rec.stage === 'sapling') continue;
          if (rec.biomass <= 0.30) continue; // Already chewed to stub / stripped
        }
        bestDistSq = dSq;
        best = n;
      }
    }
    return best;
  }

  /**
   * Ecology habitat query: finds up to `limit` live flora nodes matching specific PrehistoricFloraKind
   * types within `maxRadius` (used by Koonwarra pollinators, forest insects, and semi-aquatic foragers).
   */
  public findNearbyFloraByKinds(
    x: number,
    z: number,
    maxRadius: number,
    kinds: ReadonlySet<PrehistoricFloraKind>,
    limit = 16
  ): LiveFloraNode[] {
    const maxDistSq = maxRadius * maxRadius;
    const hits: { node: LiveFloraNode; dSq: number }[] = [];
    for (const nodes of this.chunkNodes.values()) {
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        if (!kinds.has(n.kind)) continue;
        const dx = n.x - x;
        const dz = n.z - z;
        const dSq = dx * dx + dz * dz;
        if (dSq > maxDistSq) continue;
        const rec = this.stateMap.get(n.id);
        if (rec && (rec.stage === 'toppled' || rec.stage === 'sapling')) continue;
        hits.push({ node: n, dSq });
      }
    }
    if (hits.length > limit) {
      hits.sort((a, b) => a.dSq - b.dSq);
      hits.length = limit;
    }
    const out: LiveFloraNode[] = new Array(hits.length);
    for (let i = 0; i < hits.length; i++) out[i] = hits[i].node;
    return out;
  }

  /**
   * Returns up to `limit` nearest intact/leafy browseable flora nodes sorted by distance so
   * wide-bodied sauropods can pre-validate unobstructed flat paths before committing to a tree.
   */
  public findBrowseableFloraCandidates(
    x: number,
    z: number,
    tier: BrowseTier,
    maxRadius = 32,
    limit = 8
  ): LiveFloraNode[] {
    if (tier === 'none') return [];
    const maxSq = maxRadius * maxRadius;
    const matches: { node: LiveFloraNode; dSq: number }[] = [];

    for (const nodes of this.chunkNodes.values()) {
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        if (n.browseTier !== tier) continue;
        const dx = n.x - x;
        const dz = n.z - z;
        const dSq = dx * dx + dz * dz;
        if (dSq >= maxSq) continue;

        const rec = this.stateMap.get(n.id);
        if (rec) {
          if (rec.stage === 'toppled' || rec.stage === 'sapling') continue;
          if (rec.biomass <= 0.30) continue;
        }
        matches.push({ node: n, dSq });
      }
    }

    matches.sort((a, b) => a.dSq - b.dSq);
    return matches.slice(0, limit).map((m) => m.node);
  }

  /**
   * Undergrowth micro-fauna query: finds nearest ground fern, Equisetum thicket, cycad base, or tree fern
   * for Adelobasileus foraging and predator-evasion cover.
   */
  public findNearestUndergrowthCover(
    x: number,
    z: number,
    maxRadius = 24,
    awayFromX?: number,
    awayFromZ?: number
  ): LiveFloraNode | null {
    let best: LiveFloraNode | null = null;
    let bestScore = Infinity;
    const maxSq = maxRadius * maxRadius;

    for (const nodes of this.chunkNodes.values()) {
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        if (
          n.kind !== 'ground_fern' &&
          n.kind !== 'equisetum' &&
          n.kind !== 'cycad' &&
          n.kind !== 'tree_fern' &&
          n.kind !== 'seed_fern' &&
          n.kind !== 'psaronius' &&
          n.kind !== 'calamites' &&
          n.kind !== 'blossom_understory' &&
          n.kind !== 'clubmoss' &&
          n.kind !== 'sphagnum_moss' &&
          n.kind !== 'taeniopteris' &&
          n.kind !== 'phyllopteroides' &&
          n.kind !== 'phyllotheca' &&
          n.kind !== 'roebuckia' &&
          n.kind !== 'sphenopteris' &&
          n.kind !== 'dicroidium' &&
          n.kind !== 'cylomeia'
        ) {
          continue;
        }
        const dx = n.x - x;
        const dz = n.z - z;
        const dSq = dx * dx + dz * dz;
        if (dSq >= maxSq || dSq < 0.09) continue;

        const rec = this.stateMap.get(n.id);
        if (rec && (rec.stage === 'toppled' || rec.stage === 'sapling')) continue;

        let score = Math.sqrt(dSq);
        if (awayFromX !== undefined && awayFromZ !== undefined) {
          const dThreat = Math.hypot(n.x - awayFromX, n.z - awayFromZ);
          score -= dThreat * 0.85; // Prefer undergrowth cover farther from threat
        }
        if (score < bestScore) {
          bestScore = score;
          best = n;
        }
      }
    }
    return best;
  }

  /**
   * Finds nearest Metasequoia/conifer perch tree OR shoreline Equisetum/fern thicket for riparian aerial hunters.
   */
  public findNearestPerchOrSkimFlora(
    x: number,
    z: number,
    maxRadius: number,
    mode: 'perch' | 'skim'
  ): LiveFloraNode | null {
    let best: LiveFloraNode | null = null;
    let bestDistSq = maxRadius * maxRadius;

    for (const nodes of this.chunkNodes.values()) {
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        if (mode === 'perch') {
          if (
            n.kind !== 'metasequoia' &&
            n.kind !== 'swamp_cypress' &&
            n.kind !== 'ginkgo' &&
            n.kind !== 'walchia' &&
            n.kind !== 'cordaites' &&
            n.kind !== 'calamites' &&
            n.kind !== 'podocarp' &&
            n.kind !== 'angiosperm_tree' &&
            n.kind !== 'austrosequoia' &&
            n.kind === 'ginkgo_australis' ||
            n.kind === 'ginkgo_digitata' ||
            n.kind === 'lovellea' ||
            n.kind === 'elatocladus_albertaensis' ||
            n.kind === 'sequoites_dakotensis' ||
            n.kind === 'athrotaxites_berryi' ||
            n.kind === 'elatides_curvifolia' ||
            n.kind === 'glyptostrobus_nordenskioldii' ||
            n.kind === 'metasequoia_foxii' ||
            n.kind === 'mesocyparis_borealis' ||
            n.kind === 'ginkgo_adiantoides' ||
            n.kind === 'ginkgo_dissecta' ||
            n.kind === 'larix_altoborealis' ||
            n.kind === 'liaoningocladus_boii' ||
            n.kind === 'ginkgo_apodes' ||
            n.kind === 'ginkgo_neimengensis' ||
            n.kind === 'czekanowskia_rigida' ||
            n.kind === 'sphenobaiera_longifolia' ||
            n.kind === 'yanliaoa_sinensis' ||
            n.kind === 'pseudotorellia_longifolia' ||
            n.kind === 'parataxodium_jacutensis' ||
            n.kind === 'piceoxylon_burejense' ||
            n.kind === 'sequoioxylon_dimyense'
          ) {
            /* perch candidate */
          } else continue;
        } else {
          if (
            n.kind !== 'equisetum' &&
            n.kind !== 'ground_fern' &&
            n.kind !== 'seed_fern' &&
            n.kind !== 'blossom_understory' &&
            n.kind !== 'phyllotheca' &&
            n.kind !== 'phyllopteroides' &&
            n.kind !== 'taeniopteris' &&
            n.kind !== 'dicroidium' &&
            n.kind !== 'cylomeia'
          ) continue;
        }
        const rec = this.stateMap.get(n.id);
        if (rec && (rec.stage === 'toppled' || rec.stage === 'sapling')) continue;

        const dx = n.x - x;
        const dz = n.z - z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq && dSq > 0.25) {
          bestDistSq = dSq;
          best = n;
        }
      }
    }
    return best;
  }

  /**
   * Big-dinosaur tree-topple query: finds an intact toppleable tree (tree fern, cycad, young Ginkgo, young Metasequoia)
   * intersecting a dinosaur's collision path.
   */
  public findToppleableTreeAt(x: number, z: number, radius: number): LiveFloraNode | null {
    const rSq = radius * radius;
    for (const nodes of this.chunkNodes.values()) {
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        if (!n.isToppleable) continue;
        const dx = n.x - x;
        const dz = n.z - z;
        if (dx * dx + dz * dz > rSq) continue;
        const rec = this.stateMap.get(n.id);
        if (rec && (rec.stage === 'toppled' || rec.stage === 'sapling')) continue;
        return n;
      }
    }
    return null;
  }

  public getTreeDisplayName(kind: PrehistoricFloraKind): string {
    switch (kind) {
      case 'metasequoia': return 'Dawn Redwood (Metasequoia)';
      case 'swamp_cypress': return 'Swamp Cypress';
      case 'ginkgo': return 'Prehistoric Ginkgo';
      case 'araucaria': return 'Araucaria Conifer';
      case 'tree_fern': return 'Cretaceous Tree Fern';
      case 'cycad': return 'Cycad Palm';
      case 'walchia': return 'Permian Walchia Conifer';
      case 'psaronius': return 'Psaronius Tree Fern';
      case 'calamites': return 'Giant Calamites';
      case 'cordaites': return 'Cordaites Conifer';
      case 'picea_spruce': return 'Boreal Picea Spruce';
      case 'podocarp': return 'Southern Podocarp Conifer';
      case 'angiosperm_tree': return 'Winton Broadleaf Angiosperm';
      case 'blossom_understory': return 'Primitive Riverbank Blossom';
      case 'clubmoss': return 'Lycophyte Clubmoss';
      case 'sphagnum_moss': return 'Sphagnum & Liverwort Pad';
      case 'austrosequoia': return 'Austrosequoia wintonensis';
      case 'lovellea': return 'Lovellea wintonensis';
      case 'taeniopteris': return 'Taeniopteris daintreei';
      case 'phyllopteroides': return 'Phyllopteroides Fern';
      case 'ginkgo_australis': return 'Ginkgoites australis';
      case 'phyllotheca': return 'Phyllotheca wonthaggiensis';
      case 'roebuckia': return 'Roebuckia spatulata';
      case 'sphenopteris': return 'Sphenopteris warragulensis';
      case 'dicroidium': return 'Dicroidium Forked-Frond Seed-Fern';
      case 'cylomeia': return 'Cylomeia Triassic Club-Moss';
      case 'ginkgo_digitata': return 'Ginkgo digitata';
      case 'pinus_mundayi': return 'Pinus mundayi (Oldest Pine)';
      case 'gunflint_stromatolite': return 'Gunflint Stromatolite Mound';
      case 'silurian_horn_coral_crinoid': return 'Silurian Horn Coral & Crinoid Reef';
      case 'elatocladus_albertaensis': return 'Elatocladus albertaensis';
      case 'sequoites_dakotensis': return 'Sequoites dakotensis';
      case 'athrotaxites_berryi': return 'Athrotaxites berryi';
      case 'elatides_curvifolia': return 'Elatides curvifolia';
      case 'glyptostrobus_nordenskioldii': return 'Glyptostrobus nordenskioldii';
      case 'metasequoia_foxii': return 'Metasequoia foxii';
      case 'mesocyparis_borealis': return 'Mesocyparis borealis';
      case 'ginkgo_adiantoides': return 'Ginkgo adiantoides';
      case 'ginkgo_dissecta': return 'Ginkgo dissecta';
      case 'larix_altoborealis': return 'Larix altoborealis';
      case 'liaoningocladus_boii': return 'Liaoningocladus boii';
      case 'ginkgo_apodes': return 'Ginkgo apodes';
      case 'ginkgo_neimengensis': return 'Ginkgo neimengensis';
      case 'czekanowskia_rigida': return 'Czekanowskia rigida';
      case 'sphenobaiera_longifolia': return 'Sphenobaiera longifolia';
      case 'yanliaoa_sinensis': return 'Yanliaoa sinensis';
      case 'pseudotorellia_longifolia': return 'Pseudotorellia longifolia';
      case 'parataxodium_jacutensis': return 'Parataxodium jacutensis';
      case 'piceoxylon_burejense': return 'Piceoxylon burejense';
      case 'sequoioxylon_dimyense': return 'Sequoioxylon dimyense';
      default: return 'Timber Tree';
    }
  }

  public findNearestGatherableFlora(
    playerPos: THREE.Vector3,
    maxDist = 4.2
  ): { node: LiveFloraNode; entry: AustralianFloraEntry } | null {
    let best: { node: LiveFloraNode; entry: AustralianFloraEntry } | null = null;
    let bestDistSq = maxDist * maxDist;

    for (const nodes of this.chunkNodes.values()) {
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        if (!GATHERABLE_AUSTRALIAN_FLORA_KINDS.has(n.kind)) continue;
        const entry = getAustralianFloraByKind(n.kind);
        if (!entry) continue;
        const rec = this.stateMap.get(n.id);
        if (rec && (rec.stage === 'toppled' || rec.stage === 'sapling' || rec.biomass <= 0.45)) continue;

        const dx = n.x - playerPos.x;
        const dz = n.z - playerPos.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          best = { node: n, entry };
        }
      }
    }
    return best;
  }

  public gatherFloraNode(node: LiveFloraNode): boolean {
    const rec = this.stateMap.get(node.id);
    if (rec && (rec.stage === 'toppled' || rec.stage === 'sapling' || rec.biomass <= 0.45)) {
      return false;
    }
    const nowDay = WorldCalendar.getTotalDays();
    const updated: SparseFloraRecord = rec
      ? { ...rec, biomass: 0.36, stage: node.browseTier === 'high' ? 'stripped' : 'chewed', lastModifiedDay: nowDay }
      : { biomass: 0.36, stage: node.browseTier === 'high' ? 'stripped' : 'chewed', lastModifiedDay: nowDay };
    this.stateMap.set(node.id, updated);
    this.applyNodeVisualState(node, updated);
    this.spawnLeafBurst(
      node.x,
      node.y + (node.browseTier === 'high' ? 1.8 : 0.7),
      node.z,
      10,
      node.kind === 'ginkgo_australis' ||
        node.kind === 'ginkgo_adiantoides' ||
        node.kind === 'ginkgo_dissecta' ||
        node.kind === 'ginkgo_apodes' ||
        node.kind === 'ginkgo_neimengensis' ||
        node.kind === 'sphenobaiera_longifolia'
        ? 0xdde648
        : node.kind === 'lovellea'
          ? 0xf5d45b
          : 0x3eb460,
      2.2
    );
    return true;
  }

  public findTargetedFloraInRay(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    maxDist = 18.0
  ): { node: LiveFloraNode; entry: AustralianFloraEntry } | null {
    let best: { node: LiveFloraNode; entry: AustralianFloraEntry } | null = null;
    let bestScore = Infinity;

    for (const nodes of this.chunkNodes.values()) {
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const entry = getAustralianFloraByKind(n.kind);
        if (!entry) continue;
        const rec = this.stateMap.get(n.id);
        if (rec && (rec.stage === 'toppled' || rec.stage === 'sapling')) continue;

        const targetH = Math.min(entry.heightMeters * 0.45 * n.scale, 3.6);
        const vx = n.x - origin.x;
        const vy = n.y + targetH - origin.y;
        const vz = n.z - origin.z;
        const fwdDot = vx * dir.x + vy * dir.y + vz * dir.z;
        if (fwdDot < 0.2 || fwdDot > maxDist) continue;

        const perp = Math.hypot(
          vx - dir.x * fwdDot,
          vy - dir.y * fwdDot,
          vz - dir.z * fwdDot
        );
        const lockRadius = n.browseTier === 'high' ? 2.6 : 1.55;
        if (perp <= lockRadius) {
          const score = perp * 3.0 + fwdDot * 0.25;
          if (score < bestScore) {
            bestScore = score;
            best = { node: n, entry };
          }
        }
      }
    }
    return best;
  }

  /**
   * Finds the best choppable biome tree directly in front of the explorer's aim vector (works across
   * Alberta Metasequoia/Cypress/Ginkgo/Araucaria, Utah Walchia/Psaronius/Cordaites/Calamites & Ice Age Picea Spruce).
   */
  public findChoppableTreeInFront(
    playerPos: THREE.Vector3,
    aimDirX: number,
    aimDirZ: number,
    maxDist = 4.6
  ): LiveFloraNode | null {
    const aimLen = Math.hypot(aimDirX, aimDirZ) || 1;
    const fx = aimDirX / aimLen;
    const fz = aimDirZ / aimLen;
    let best: LiveFloraNode | null = null;
    let bestScore = Infinity;

    for (const nodes of this.chunkNodes.values()) {
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        if (!CHOPPABLE_TREE_KINDS.has(n.kind)) continue;
        const rec = this.stateMap.get(n.id);
        if (rec && (rec.stage === 'toppled' || rec.stage === 'sapling')) continue;

        const dx = n.x - playerPos.x;
        const dz = n.z - playerPos.z;
        const dist = Math.hypot(dx, dz);
        const reach = maxDist + (n.colliderRadius ?? 0.55);
        if (dist > reach || dist < 0.2) continue;

        const dot = (dx * fx + dz * fz) / dist;
        if (dot < 0.35 && dist > 1.8) continue;

        const score = dist * (1.35 - Math.max(0, dot) * 0.55);
        if (score < bestScore) {
          bestScore = score;
          best = n;
        }
      }
    }
    return best;
  }

  /**
   * Applies an Expedition Axe hit to any biome tree:
   * - Triggers trunk-shake wobble animation
   * - Emits crisp BoxGeometry wood-chip & bark splinter particles
   * - Returns felled = true after 3–5 hits (scaled to tree girth)
   */
  public hitTreeWithAxe(
    node: LiveFloraNode,
    swingDirX: number,
    swingDirZ: number
  ): AxeChopHitResult {
    let st = this.treeChopStates.get(node.id);
    if (!st) {
      const maxHits =
        node.kind === 'cycad' ||
        node.kind === 'tree_fern' ||
        node.kind === 'psaronius' ||
        node.kind === 'calamites' ||
        node.kind === 'czekanowskia_rigida'
          ? 3
          : node.scale > 1.12 ||
              node.kind === 'metasequoia' ||
              node.kind === 'araucaria' ||
              node.kind === 'austrosequoia' ||
              node.kind === 'sequoites_dakotensis' ||
              node.kind === 'sequoioxylon_dimyense' ||
              node.kind === 'metasequoia_foxii'
            ? 5
            : 4;
      st = {
        hits: 0,
        maxHits,
        wobbleTime: 0,
        wobbleDirX: swingDirX,
        wobbleDirZ: swingDirZ,
      };
      this.treeChopStates.set(node.id, st);
    }

    st.hits += 1;
    st.wobbleTime = 0.42;
    const len = Math.hypot(swingDirX, swingDirZ) || 1;
    st.wobbleDirX = swingDirX / len;
    st.wobbleDirZ = swingDirZ / len;

    // Emit warm sapwood & bark BoxGeometry wood-chip particles right at chop height (~1.15m up the trunk)!
    const chipX = node.x - st.wobbleDirX * Math.min(0.45, (node.colliderRadius ?? 0.4) * 0.8);
    const chipZ = node.z - st.wobbleDirZ * Math.min(0.45, (node.colliderRadius ?? 0.4) * 0.8);
    const chipY = node.y + 1.15;
    this.spawnLeafBurst(chipX, chipY, chipZ, 12, 0xc89962, 3.2);
    this.spawnLeafBurst(chipX, chipY + 0.12, chipZ, 6, 0x6b472c, 2.5);

    const felled = st.hits >= st.maxHits;
    if (felled) {
      this.treeChopStates.delete(node.id);
    }
    return {
      node,
      hits: st.hits,
      maxHits: st.maxHits,
      felled,
      treeLabel: this.getTreeDisplayName(node.kind),
    };
  }

  /**
   * Called each bite by low or high herbivore browsers:
   * Visibly scales/thins the foliage cluster (100% -> 55% -> chewed stub/stripped),
   * spawns pooled pixel leaf-scrap bursts, and plays leafy munch audio.
   */
  public browseFlora(
    floraId: string,
    biteAmount: number,
    mouthPos: THREE.Vector3,
    playerPos: THREE.Vector3
  ): boolean {
    const node = this.nodeById.get(floraId);
    if (!node) return false;

    const nowDay = WorldCalendar.getTotalDays();
    let rec = this.stateMap.get(floraId);
    if (!rec) {
      rec = {
        biomass: 1.0,
        stage: 'intact',
        lastModifiedDay: nowDay,
      };
      this.stateMap.set(floraId, rec);
    }

    if (rec.stage === 'toppled' || rec.stage === 'sapling') return false;

    rec.biomass = Math.max(0.22, rec.biomass - biteAmount);
    rec.lastModifiedDay = nowDay;
    rec.stage = node.browseTier === 'high' ? 'stripped' : 'chewed';

    this.applyNodeVisualState(node, rec);

    // Emit pooled pixel leaf-scrap shower right around the dinosaur's mouth / rustled canopy!
    const leafColor =
      node.kind === 'ginkgo' ||
      node.kind === 'ginkgo_australis' ||
      node.kind === 'ginkgo_adiantoides' ||
      node.kind === 'ginkgo_dissecta' ||
      node.kind === 'ginkgo_apodes' ||
      node.kind === 'ginkgo_neimengensis' ||
      node.kind === 'sphenobaiera_longifolia'
        ? 0xd4df44
        : node.kind === 'swamp_cypress' || node.kind === 'glyptostrobus_nordenskioldii' || node.kind === 'parataxodium_jacutensis'
          ? 0x6f944b
          : node.kind === 'metasequoia' ||
              node.kind === 'austrosequoia' ||
              node.kind === 'sequoites_dakotensis' ||
              node.kind === 'sequoioxylon_dimyense' ||
              node.kind === 'metasequoia_foxii' ||
              node.kind === 'larix_altoborealis'
            ? 0x4b773b
            : node.kind === 'lovellea'
              ? 0xf5d45b
              : node.kind === 'cycad' || node.kind === 'taeniopteris' || node.kind === 'czekanowskia_rigida'
                ? 0x79aa42
                : node.kind === 'calamites' || node.kind === 'phyllotheca'
                  ? 0x3cb870
                  : node.kind === 'walchia' || node.kind === 'cordaites'
                    ? 0x5d7a40
                    : node.kind === 'podocarp'
                      ? 0x3f6e49
                      : node.kind === 'angiosperm_tree'
                        ? 0x76a844
                        : node.kind === 'blossom_understory'
                          ? 0xf3d7ca
                          : node.kind === 'clubmoss' || node.kind === 'sphagnum_moss' || node.kind === 'sphenopteris'
                            ? 0x5aa650
                            : node.kind === 'roebuckia'
                              ? 0x8ea84c
                              : 0x44b85e;

    this.spawnLeafBurst(
      mouthPos.x,
      mouthPos.y,
      mouthPos.z,
      node.browseTier === 'high' ? 14 : 9,
      leafColor,
      node.browseTier === 'high' ? 2.6 : 1.6
    );

    const dist = Math.hypot(mouthPos.x - playerPos.x, mouthPos.z - playerPos.z);
    if (dist < 36) {
      RealAudioEngine.playAction('plant_munch', dist);
    }

    return rec.biomass <= 0.28; // true when depleted to stub/stripped
  }

  /**
   * Called by TreeToppleSystem when a massive or charging dinosaur knocks down a tree.
   */
  public markNodeToppled(node: LiveFloraNode, fallDirX: number, fallDirZ: number): void {
    const nowDay = WorldCalendar.getTotalDays();
    const rec: SparseFloraRecord = {
      biomass: 0,
      stage: 'toppled',
      lastModifiedDay: nowDay,
      toppledAtDay: nowDay,
      fallDirX,
      fallDirZ,
      logHarvested: false,
    };
    this.stateMap.set(node.id, rec);

    // Immediately hide original instanced trunk + canopy and remove its vertical solid trunk collider!
    this.applyNodeVisualState(node, rec);
    if (node.colliderId) {
      CollisionSystem.removeChunkColliderById(node.chunkKey, node.colliderId);
    }
  }

  public markFallenLogHarvested(floraId: string): void {
    const rec = this.stateMap.get(floraId);
    if (rec) {
      rec.logHarvested = true;
    }
  }

  /**
   * Emits pooled Blockbench pixel leaf-scrap particles (chewing, high-branch rustling, tree topples).
   */
  public spawnLeafBurst(
    x: number,
    y: number,
    z: number,
    count: number,
    colorHex: number,
    spreadSpeed = 2.2
  ): void {
    if (!this.leafPoolMesh) return;
    for (let i = 0; i < count; i++) {
      const idx = this.leafCursor % MAX_LEAF_PARTICLES;
      this.leafCursor++;
      const p = this.leafParticles[idx];
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.65) * spreadSpeed;
      p.active = true;
      p.x = x + (Math.random() - 0.5) * 0.8;
      p.y = y + (Math.random() - 0.3) * 0.6;
      p.z = z + (Math.random() - 0.5) * 0.8;
      p.vx = Math.cos(ang) * spd;
      p.vy = 0.8 + Math.random() * 2.1;
      p.vz = Math.sin(ang) * spd;
      p.rx = Math.random() * Math.PI;
      p.ry = Math.random() * Math.PI;
      p.rz = Math.random() * Math.PI;
      p.vrx = (Math.random() - 0.5) * 7.5;
      p.vry = (Math.random() - 0.5) * 7.5;
      p.scale = 0.75 + Math.random() * 0.85;
      p.life = 0;
      p.maxLife = 1.4 + Math.random() * 1.4;
      p.colorHex = colorHex;
      this.leafPoolMesh.setColorAt(idx, _colorScratch.setHex(colorHex));
    }
    if (this.leafPoolMesh.instanceColor) {
      this.leafPoolMesh.instanceColor.needsUpdate = true;
    }
  }

  private advanceRecordRegrowth(node: LiveFloraNode, rec: SparseFloraRecord, nowDay: number): boolean {
    const elapsedDays = Math.max(0, nowDay - rec.lastModifiedDay);

    if (rec.stage === 'chewed') {
      // Ferns, horsetails & cycads regrow to lush full size over 1–3 in-game days
      const regrowDays =
        node.kind === 'ground_fern' ||
        node.kind === 'equisetum' ||
        node.kind === 'blossom_understory' ||
        node.kind === 'clubmoss' ||
        node.kind === 'sphagnum_moss' ||
        node.kind === 'phyllopteroides' ||
        node.kind === 'phyllotheca' ||
        node.kind === 'roebuckia' ||
        node.kind === 'sphenopteris'
          ? 1.8
          : 2.8;
      if (elapsedDays > 0.02) {
        rec.biomass = Math.min(1.0, rec.biomass + elapsedDays / regrowDays);
        rec.lastModifiedDay = nowDay;
        if (rec.biomass >= 0.995) {
          this.stateMap.delete(node.id); // Clean back out of sparse store once fully lush!
          rec.biomass = 1.0;
          rec.stage = 'intact';
          return true;
        }
        return true;
      }
    } else if (rec.stage === 'stripped') {
      // Stripped tree canopies (Ginkgo, Swamp Cypress, Metasequoia, Araucaria, Podocarp, Angiosperm) re-leaf over 5–14 in-game days
      const releafDays =
        node.kind === 'ginkgo' ||
        node.kind === 'ginkgo_australis' ||
        node.kind === 'ginkgo_adiantoides' ||
        node.kind === 'ginkgo_dissecta' ||
        node.kind === 'ginkgo_apodes' ||
        node.kind === 'ginkgo_neimengensis' ||
        node.kind === 'sphenobaiera_longifolia' ||
        node.kind === 'metasequoia_foxii' ||
        node.kind === 'larix_altoborealis' ||
        node.kind === 'parataxodium_jacutensis' ||
        node.kind === 'angiosperm_tree' ||
        node.kind === 'lovellea'
          ? 7.0
          : 10.5;
      if (elapsedDays > 0.05) {
        rec.biomass = Math.min(1.0, rec.biomass + elapsedDays / releafDays);
        rec.lastModifiedDay = nowDay;
        if (rec.biomass >= 0.995) {
          this.stateMap.delete(node.id);
          rec.biomass = 1.0;
          rec.stage = 'intact';
          return true;
        }
        return true;
      }
    } else if (rec.stage === 'toppled' || rec.stage === 'sapling' || rec.stage === 'young') {
      // Broken tree stumps sprout a Blockbench sapling after ~1 in-game month (30 days)
      // and grow visibly Sapling (30–55d) -> Young Tree (55–85d) -> Mature Canopy (90d+)!
      const sinceTopple = Math.max(0, nowDay - (rec.toppledAtDay ?? rec.lastModifiedDay));
      if (sinceTopple >= 90) {
        // Fully regrown mature tree! Restore collider and clear sparse record.
        this.stateMap.delete(node.id);
        rec.stage = 'intact';
        rec.biomass = 1.0;
        if (node.colliderId && node.colliderRadius) {
          CollisionSystem.addChunkCollider(node.chunkKey, {
            id: node.colliderId,
            x: node.x,
            z: node.z,
            radius: node.colliderRadius,
            kind: 'tree',
          });
        }
        return true;
      } else if (sinceTopple >= 55) {
        rec.stage = 'young';
        rec.biomass = THREE.MathUtils.clamp((sinceTopple - 55) / 35, 0.38, 0.92);
        return true;
      } else if (sinceTopple >= 28) {
        rec.stage = 'sapling';
        rec.biomass = THREE.MathUtils.clamp((sinceTopple - 28) / 27, 0.15, 1.0);
        return true;
      }
    }
    return false;
  }

  private applyNodeVisualState(node: LiveFloraNode, rec?: SparseFloraRecord): void {
    const stage = rec?.stage ?? 'intact';
    const bio = rec?.biomass ?? 1.0;

    // Remove temporary sapling mesh if no longer in sapling stage
    if (stage !== 'sapling' && node.saplingMesh && this.scene) {
      this.scene.remove(node.saplingMesh);
      node.saplingMesh = undefined;
    }

    if (stage === 'toppled') {
      // Hide both trunk & canopy completely (broken stump + fallen log handled by TreeToppleSystem)
      _dummy.position.set(node.x, node.y - 50, node.z);
      _dummy.rotation.set(0, node.yaw, 0);
      _dummy.scale.set(0, 0, 0);
      _dummy.updateMatrix();
      node.trunkMesh.setMatrixAt(node.instanceIndex, _dummy.matrix);
      node.trunkMesh.instanceMatrix.needsUpdate = true;
      if (node.canopyMesh) {
        node.canopyMesh.setMatrixAt(node.instanceIndex, _dummy.matrix);
        node.canopyMesh.instanceMatrix.needsUpdate = true;
      }
      return;
    }

    if (stage === 'sapling') {
      // Hide original mature tree while sprouting a crisp Blockbench sapling beside the broken stump!
      _dummy.position.set(node.x, node.y - 50, node.z);
      _dummy.rotation.set(0, node.yaw, 0);
      _dummy.scale.set(0, 0, 0);
      _dummy.updateMatrix();
      node.trunkMesh.setMatrixAt(node.instanceIndex, _dummy.matrix);
      node.trunkMesh.instanceMatrix.needsUpdate = true;
      if (node.canopyMesh) {
        node.canopyMesh.setMatrixAt(node.instanceIndex, _dummy.matrix);
        node.canopyMesh.instanceMatrix.needsUpdate = true;
      }

      if (this.scene) {
        if (!node.saplingMesh) {
          const dummyWind = {
            uTime: { value: 0 },
            uWindDir: { value: new THREE.Vector2(1, 0) },
            uWindSpeed: { value: 12 },
          };
          const reg = getActiveRegion();
          const sapBundle = reg === 'pleistocene_ice_age'
            ? BlockbenchIceAgeFlora.getBundle(dummyWind)
            : reg === 'cutler_permian'
            ? BlockbenchPermianFlora.getBundle(dummyWind)
            : BlockbenchPrehistoricFlora.getBundle(dummyWind);
          const sap = new THREE.Mesh(sapBundle.saplingGeo, sapBundle.saplingMat);
          sap.name = 'FloraSapling';
          sap.position.set(node.x + 0.55, node.y, node.z + 0.45);
          sap.rotation.y = node.yaw + 0.6;
          sap.castShadow = false;
          this.scene.add(sap);
          node.saplingMesh = sap;
        }
        const sapScale = THREE.MathUtils.lerp(0.45, 1.35, bio);
        node.saplingMesh.scale.set(sapScale, sapScale, sapScale);
      }
      return;
    }

    if (stage === 'young') {
      // Young regrowing tree: smoothly scales up from 45% -> 95% mature height!
      const s = node.scale * THREE.MathUtils.lerp(0.45, 0.94, bio);
      _dummy.position.set(node.x, node.y, node.z);
      _dummy.rotation.set(0, node.yaw, 0);
      _dummy.scale.set(s * 0.85, s, s * 0.85);
      _dummy.updateMatrix();
      node.trunkMesh.setMatrixAt(node.instanceIndex, _dummy.matrix);
      node.trunkMesh.instanceMatrix.needsUpdate = true;
      if (node.canopyMesh) {
        node.canopyMesh.setMatrixAt(node.instanceIndex, _dummy.matrix);
        node.canopyMesh.instanceMatrix.needsUpdate = true;
      }
      return;
    }

    // Intact, Chewed (low plant), or Stripped (high tree canopy)
    if (node.canopyMesh) {
      // Trunk remains 100% upright & intact; canopy visibly thins/shrinks as herbivores strip leaves!
      _dummy.position.set(node.x, node.y, node.z);
      _dummy.rotation.set(0, node.yaw, 0);
      _dummy.scale.set(node.scale, node.scale, node.scale);
      _dummy.updateMatrix();
      node.trunkMesh.setMatrixAt(node.instanceIndex, _dummy.matrix);
      node.trunkMesh.instanceMatrix.needsUpdate = true;

      const cXZ = node.scale * THREE.MathUtils.lerp(0.32, 1.0, bio);
      const cY = node.scale * THREE.MathUtils.lerp(0.28, 1.0, bio);
      // Keep canopy anchored at tree crown height while shrinking horizontally & slightly vertically
      _dummy.position.set(node.x, node.y + (1.0 - bio) * 0.35 * node.scale, node.z);
      _dummy.scale.set(cXZ, cY, cXZ);
      _dummy.updateMatrix();
      node.canopyMesh.setMatrixAt(node.instanceIndex, _dummy.matrix);
      node.canopyMesh.instanceMatrix.needsUpdate = true;
    } else {
      // Single-mesh low plant (Ground Fern / Equisetum): visibly shrinks down to chewed stub!
      const sxz = node.scale * THREE.MathUtils.lerp(0.45, 1.0, bio);
      const sy = node.scale * THREE.MathUtils.lerp(0.22, 1.0, bio);
      _dummy.position.set(node.x, node.y, node.z);
      _dummy.rotation.set(0, node.yaw, 0);
      _dummy.scale.set(sxz, sy, sxz);
      _dummy.updateMatrix();
      node.trunkMesh.setMatrixAt(node.instanceIndex, _dummy.matrix);
      node.trunkMesh.instanceMatrix.needsUpdate = true;
    }
  }

  /**
   * Immediately refreshes regrowth across all active chunks (called on Campfire Rest time jump!).
   */
  public syncAllActiveChunksRegrowth(): void {
    const nowDay = WorldCalendar.getTotalDays();
    for (const [id, rec] of Array.from(this.stateMap.entries())) {
      const node = this.nodeById.get(id);
      if (!node) continue;
      this.advanceRecordRegrowth(node, rec, nowDay);
      this.applyNodeVisualState(node, this.stateMap.get(id));
    }
  }

  public update(delta: number): void {
    const dt = Math.min(delta, 0.05);

    // 1. Periodic background regrowth check every 3.5 real seconds
    this.regrowthCheckTimer += dt;
    if (this.regrowthCheckTimer >= 3.5) {
      this.regrowthCheckTimer = 0;
      if (this.stateMap.size > 0) {
        this.syncAllActiveChunksRegrowth();
      }
    }

    // 1B. Animate damped trunk-shake wobbles when chopping trees with the Expedition Axe
    if (this.treeChopStates.size > 0) {
      for (const [floraId, chop] of Array.from(this.treeChopStates.entries())) {
        if (chop.wobbleTime <= 0) continue;
        const node = this.nodeById.get(floraId);
        if (!node) {
          this.treeChopStates.delete(floraId);
          continue;
        }
        const rec = this.stateMap.get(floraId);
        if (rec && (rec.stage === 'toppled' || rec.stage === 'sapling')) {
          this.treeChopStates.delete(floraId);
          continue;
        }

        chop.wobbleTime = Math.max(0, chop.wobbleTime - dt);
        const norm = chop.wobbleTime / 0.42;
        const shake = Math.sin((1 - norm) * Math.PI * 5.0) * norm * 0.085;
        const rotX = chop.wobbleDirZ * shake;
        const rotZ = -chop.wobbleDirX * shake;

        _dummy.position.set(node.x, node.y, node.z);
        _dummy.rotation.set(rotX, node.yaw, rotZ);
        _dummy.scale.set(node.scale, node.scale, node.scale);
        _dummy.updateMatrix();
        node.trunkMesh.setMatrixAt(node.instanceIndex, _dummy.matrix);
        node.trunkMesh.instanceMatrix.needsUpdate = true;

        if (node.canopyMesh) {
          const bio = rec?.biomass ?? 1.0;
          const cXZ = node.scale * THREE.MathUtils.lerp(0.32, 1.0, bio);
          const cY = node.scale * THREE.MathUtils.lerp(0.28, 1.0, bio);
          _dummy.position.set(node.x, node.y + (1.0 - bio) * 0.35 * node.scale, node.z);
          _dummy.rotation.set(rotX, node.yaw, rotZ);
          _dummy.scale.set(cXZ, cY, cXZ);
          _dummy.updateMatrix();
          node.canopyMesh.setMatrixAt(node.instanceIndex, _dummy.matrix);
          node.canopyMesh.instanceMatrix.needsUpdate = true;
        }
      }
    }

    // 2. Animate pooled falling/fluttering pixel leaf-scrap particles (zero GC)
    if (this.leafPoolMesh) {
      let dirty = false;
      for (let i = 0; i < MAX_LEAF_PARTICLES; i++) {
        const p = this.leafParticles[i];
        if (!p.active) continue;
        dirty = true;
        p.life += dt;
        if (p.life >= p.maxLife) {
          p.active = false;
          _dummy.position.set(0, -9999, 0);
          _dummy.scale.set(0, 0, 0);
          _dummy.updateMatrix();
          this.leafPoolMesh.setMatrixAt(i, _dummy.matrix);
          continue;
        }
        // Fluttering leaf gravity & air drag
        p.vy -= 4.2 * dt;
        p.vy = Math.max(p.vy, -1.8);
        p.vx *= 1.0 - 1.4 * dt;
        p.vz *= 1.0 - 1.4 * dt;
        p.x += (p.vx + Math.sin(p.life * 6.5 + i) * 0.45) * dt;
        p.y += p.vy * dt;
        p.z += (p.vz + Math.cos(p.life * 5.8 + i) * 0.45) * dt;
        p.rx += p.vrx * dt;
        p.ry += p.vry * dt;

        const fade = p.life > p.maxLife * 0.72 ? 1.0 - (p.life - p.maxLife * 0.72) / (p.maxLife * 0.28) : 1.0;
        const s = p.scale * fade;
        _dummy.position.set(p.x, p.y, p.z);
        _dummy.rotation.set(p.rx, p.ry, p.rz);
        _dummy.scale.set(s, s, s);
        _dummy.updateMatrix();
        this.leafPoolMesh.setMatrixAt(i, _dummy.matrix);
      }
      if (dirty) {
        this.leafPoolMesh.instanceMatrix.needsUpdate = true;
      }
    }
  }

  public getModifiedCount(): number {
    return this.stateMap.size;
  }

  public dispose(): void {
    if (this.unsubscribeCalendar) {
      this.unsubscribeCalendar();
      this.unsubscribeCalendar = null;
    }
    if (this.leafPoolMesh && this.scene) {
      this.scene.remove(this.leafPoolMesh);
      this.leafPoolMesh.geometry.dispose();
      (this.leafPoolMesh.material as THREE.Material).dispose();
      this.leafPoolMesh = null;
    }
    for (const chunkKey of Array.from(this.chunkNodes.keys())) {
      this.unregisterChunk(chunkKey);
    }
    this.scene = null;
  }
}

export const FloraLifecycleSystem = new FloraLifecycleManager();
