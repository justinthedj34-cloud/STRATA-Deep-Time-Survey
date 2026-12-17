import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ExpeditionRegionId } from '../types/paleo';
import { CollisionSystem } from './CollisionSystem';
import { AssetCache } from './AssetCache';
import {
  evaluateSuncarvedCanyonsPoint,
  getSuncarvedCavesNear,
  getSuncarvedTunnelsNear,
  SUNCARVED_TEMPLE_POS,
  SUNCARVED_WORLD_WATER_Y,
} from './SuncarvedCanyonsTerrain';

export type DesertDepositKind =
  | 'sandstone_slate'
  | 'titanium_bauxite_ore'
  | 'amber_quartz_crystal'
  | 'magma_sun_crystal'
  | 'deep_tunnel_prism'
  | 'sulfur_ore'
  | 'obsidian_shard'
  | 'saltpeter_ore'
  | 'opal_shell_cluster';

export type DesertFloraKind =
  | 'ephedra'
  | 'welwitschiophyllum'
  | 'saguaro_cactus'
  | 'organ_pipe_cactus'
  | 'prickly_pear'
  | 'yucca'
  | 'joshua_tree'
  | 'desert_bloodwood'
  | 'date_palm'
  | 'saxaul';

export interface DesertMineableHit {
  id: string;
  kind: DesertDepositKind;
  label: string;
  requiredTier: 1 | 2 | 3;
  position: THREE.Vector3;
  distance: number;
}

export interface DesertFloraHit {
  id: string;
  kind: DesertFloraKind;
  compendiumId: string;
  label: string;
  position: THREE.Vector3;
  distance: number;
  choppable: boolean;
  gatherable: boolean;
}

export interface TempleInteractionHit {
  kind: 'temple_chest' | 'ancient_relic';
  label: string;
  position: THREE.Vector3;
  distance: number;
  alreadyClaimed: boolean;
}

export interface SuncarvedFrameState {
  activeChunks: number;
  inLavaChannel: boolean;
  lavaProximity: number;
  inOasisWater: boolean;
  inWaterCave: boolean;
  inLavaCave: boolean;
  inDryMineralCave: boolean;
  inTempleBasin: boolean;
  inTunnel: boolean;
}

interface DepositRecord {
  id: string;
  kind: DesertDepositKind;
  label: string;
  requiredTier: 1 | 2 | 3;
  x: number;
  y: number;
  z: number;
  rotY: number;
  scale: number;
  cooldownUntil: number;
}

interface FloraRecord {
  id: string;
  kind: DesertFloraKind;
  x: number;
  y: number;
  z: number;
  rotY: number;
  scale: number;
  harvestedUntil: number;
}

interface StreamedDesertChunk {
  key: string;
  cx: number;
  cz: number;
  originX: number;
  originZ: number;
  group: THREE.Group;
  disposableGeos: THREE.BufferGeometry[];
  box: THREE.Box3;
  colliderPrefix: string;
  deposits: DepositRecord[];
  flora: FloraRecord[];
}

const CHUNK_SIZE = 160;
const HALF_CHUNK = CHUNK_SIZE * 0.5;
const GRID_SEGS = 32;
const LOAD_RADIUS_M = 550;
const UNLOAD_RADIUS_M = 700;
const MAX_INSTANCES_PER_BUCKET = 220;

const DESERT_FLORA_META: Record<
  DesertFloraKind,
  { compendiumId: string; label: string; choppable: boolean; gatherable: boolean; hitRadius: number; hitHeight: number }
> = {
  ephedra: { compendiumId: 'flora_desert_ephedra', label: 'Ephedra Joint-Fir Scrub', choppable: false, gatherable: true, hitRadius: 1.4, hitHeight: 1.4 },
  welwitschiophyllum: { compendiumId: 'flora_desert_welwitschiophyllum', label: 'Welwitschiophyllum (~115 Ma)', choppable: false, gatherable: true, hitRadius: 1.9, hitHeight: 1.0 },
  saguaro_cactus: { compendiumId: 'flora_desert_saguaro', label: 'Saguaro Cactus', choppable: true, gatherable: true, hitRadius: 1.5, hitHeight: 5.5 },
  organ_pipe_cactus: { compendiumId: 'flora_desert_organ_pipe', label: 'Organ Pipe Cactus', choppable: true, gatherable: true, hitRadius: 1.4, hitHeight: 3.4 },
  prickly_pear: { compendiumId: 'flora_desert_prickly_pear', label: 'Prickly Pear Cactus', choppable: false, gatherable: true, hitRadius: 1.4, hitHeight: 1.3 },
  yucca: { compendiumId: 'flora_desert_yucca', label: 'Desert Yucca', choppable: false, gatherable: true, hitRadius: 1.3, hitHeight: 2.3 },
  joshua_tree: { compendiumId: 'flora_desert_joshua_tree', label: 'Joshua Tree', choppable: true, gatherable: true, hitRadius: 1.7, hitHeight: 4.5 },
  desert_bloodwood: { compendiumId: 'flora_desert_bloodwood', label: 'Desert Bloodwood', choppable: true, gatherable: false, hitRadius: 2.0, hitHeight: 5.2 },
  date_palm: { compendiumId: 'flora_desert_date_palm', label: 'Desert Date Palm', choppable: true, gatherable: true, hitRadius: 1.9, hitHeight: 6.4 },
  saxaul: { compendiumId: 'flora_desert_saxaul', label: 'Saxaul Scrub-Tree', choppable: true, gatherable: true, hitRadius: 1.6, hitHeight: 3.0 },
};

function seededHash(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function normalizeGeoForMerge(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const nonIndexed = g.index ? g.toNonIndexed() : g.clone();
  if (!nonIndexed.getAttribute('normal')) {
    nonIndexed.computeVertexNormals();
  }
  const uvAttr = nonIndexed.getAttribute('uv');
  if (!uvAttr) {
    const count = nonIndexed.getAttribute('position').count;
    nonIndexed.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  for (const key of Object.keys(nonIndexed.attributes)) {
    if (key !== 'position' && key !== 'normal' && key !== 'uv') {
      nonIndexed.deleteAttribute(key);
    }
  }
  return nonIndexed;
}

function buildBoxBundle(
  specs: Array<{ size: [number, number, number]; pos: [number, number, number]; rot: [number, number, number] }>
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const m = new THREE.Matrix4();
  const v = new THREE.Vector3();
  const s = new THREE.Vector3(1, 1, 1);

  for (let i = 0; i < specs.length; i++) {
    const sp = specs[i];
    const b = new THREE.BoxGeometry(sp.size[0], sp.size[1], sp.size[2]);
    e.set(sp.rot[0], sp.rot[1], sp.rot[2]);
    q.setFromEuler(e);
    v.set(sp.pos[0], sp.pos[1], sp.pos[2]);
    m.compose(v, q, s);
    b.applyMatrix4(m);
    parts.push(normalizeGeoForMerge(b));
    b.dispose();
  }
  const merged = mergeGeometries(parts, false);
  for (let i = 0; i < parts.length; i++) parts[i].dispose();
  return merged;
}

/**
 * SuncarvedCanyonsSystem.ts
 * Low-memory chunk streamer for the 600km Suncarved Canyons Desert Island:
 * - Terrain, curved stratified cliffs, tunnels, Lost Oasis Temple, and 3 Cave Types
 *   (Water Aquifer Grotto, Volcanic Lava Cavern, Dry Mineral Geode Cavern)
 * - 10 harvestable desert flora via InstancedMesh (castShadow = false)
 * - 9 mineable ore, crystal, and cave mineral InstancedMesh pools (castShadow = false)
 */
export class SuncarvedCanyonsSystem {
  private scene: THREE.Scene;
  private activeChunks: Map<string, StreamedDesertChunk> = new Map();
  private lastCenterCX = Number.NaN;
  private lastCenterCZ = Number.NaN;
  private instancesDirty = false;
  private simTime = 0;
  private disposed = false;
  private templeChestClaimed = false;
  private templeRelicClaimed = false;

  // Shared materials
  private terrainMat: THREE.MeshStandardMaterial;
  private sandstoneTunnelMat: THREE.MeshStandardMaterial;
  private basaltTunnelMat: THREE.MeshStandardMaterial;
  private templeSandstoneMat: THREE.MeshStandardMaterial;
  private templeTrimGoldMat: THREE.MeshStandardMaterial;
  private relicEmissiveMat: THREE.MeshStandardMaterial;
  private lavaMat: THREE.MeshStandardMaterial;
  private oasisWaterMat: THREE.MeshStandardMaterial;

  // 10 Desert Flora InstancedMesh Buckets (castShadow = false)
  private floraPools: Record<DesertFloraKind, THREE.InstancedMesh>;

  // 9 Mineable Ore / Crystal / Cave Mineral InstancedMesh Buckets (castShadow = false)
  private tier1SandstoneOreMesh: THREE.InstancedMesh;
  private tier1BauxiteOreMesh: THREE.InstancedMesh;
  private tier2AmberQuartzMesh: THREE.InstancedMesh;
  private tier3MagmaCrystalMesh: THREE.InstancedMesh;
  private tier3PrismShardMesh: THREE.InstancedMesh;
  private sulfurOreMesh: THREE.InstancedMesh;
  private obsidianShardMesh: THREE.InstancedMesh;
  private saltpeterOreMesh: THREE.InstancedMesh;
  private opalShellMesh: THREE.InstancedMesh;

  private ownedGeos: THREE.BufferGeometry[] = [];
  private ownedMats: THREE.Material[] = [];

  private readonly frustum = new THREE.Frustum();
  private readonly projMatrix = new THREE.Matrix4();
  private readonly dummy = new THREE.Object3D();
  private readonly _rayToPlant = new THREE.Vector3();

  constructor(scene: THREE.Scene) {
    this.scene = scene;

    this.terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.90,
      metalness: 0.04,
    });
    this.sandstoneTunnelMat = AssetCache.getPixelPaintMaterial('#9f5235', 0.88, 0.05);
    this.basaltTunnelMat = AssetCache.getPixelPaintMaterial('#27292f', 0.84, 0.14);
    this.templeSandstoneMat = AssetCache.getPixelPaintMaterial('#c9955c', 0.86, 0.04);
    this.templeTrimGoldMat = new THREE.MeshStandardMaterial({
      color: 0xe3a83c,
      emissive: 0x996515,
      emissiveIntensity: 0.42,
      roughness: 0.32,
      metalness: 0.65,
    });
    this.relicEmissiveMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.4,
      roughness: 0.18,
      metalness: 0.25,
    });
    this.lavaMat = new THREE.MeshStandardMaterial({
      color: 0xff6a1a,
      emissive: 0xff5a00,
      emissiveIntensity: 1.55,
      roughness: 0.34,
      metalness: 0.08,
    });
    this.oasisWaterMat = new THREE.MeshStandardMaterial({
      color: 0x269c92,
      emissive: 0x0c3c3a,
      emissiveIntensity: 0.18,
      roughness: 0.16,
      metalness: 0.12,
      transparent: true,
      opacity: 0.82,
    });
    this.ownedMats.push(
      this.terrainMat,
      this.templeTrimGoldMat,
      this.relicEmissiveMat,
      this.lavaMat,
      this.oasisWaterMat
    );

    // Build 10 Desert Flora InstancedMesh pools (strict BoxGeometry, castShadow = false)
    this.floraPools = {
      ephedra: this.createPoolMesh(
        buildBoxBundle([
          { size: [0.36, 0.22, 0.36], pos: [0, 0.11, 0], rot: [0, 0.1, 0] },
          { size: [0.10, 0.88, 0.10], pos: [0.18, 0.44, 0.12], rot: [0.22, 0.4, -0.26] },
          { size: [0.10, 0.84, 0.10], pos: [-0.20, 0.42, -0.10], rot: [-0.2, 0.2, 0.28] },
          { size: [0.09, 0.78, 0.09], pos: [0.08, 0.38, -0.20], rot: [-0.26, 0.8, -0.18] },
          { size: [0.09, 0.74, 0.09], pos: [-0.10, 0.36, 0.20], rot: [0.26, -0.4, 0.2] },
        ]),
        AssetCache.getPixelPaintMaterial('#6d9143', 0.88, 0.02),
        'Suncarved_Ephedra'
      ),
      welwitschiophyllum: this.createPoolMesh(
        buildBoxBundle([
          { size: [0.54, 0.28, 0.54], pos: [0, 0.14, 0], rot: [0, 0.25, 0] },
          { size: [1.75, 0.07, 0.40], pos: [-0.78, 0.14, 0.14], rot: [0.08, 0.1, 0.12] },
          { size: [1.75, 0.07, 0.40], pos: [0.78, 0.14, -0.14], rot: [-0.08, 0.1, -0.12] },
          { size: [1.35, 0.06, 0.28], pos: [-1.08, 0.08, -0.16], rot: [0, -0.15, 0.18] },
          { size: [1.35, 0.06, 0.28], pos: [1.08, 0.08, 0.16], rot: [0, -0.15, -0.18] },
        ]),
        AssetCache.getPixelPaintMaterial('#738f52', 0.88, 0.02),
        'Suncarved_Welwitschiophyllum'
      ),
      saguaro_cactus: this.createPoolMesh(
        buildBoxBundle([
          { size: [0.60, 4.9, 0.60], pos: [0, 2.45, 0], rot: [0, 0, 0] },
          { size: [0.90, 0.42, 0.42], pos: [0.52, 2.2, 0], rot: [0, 0, 0] },
          { size: [0.42, 1.75, 0.42], pos: [0.88, 3.0, 0], rot: [0, 0, 0] },
          { size: [0.80, 0.40, 0.40], pos: [-0.48, 2.75, 0], rot: [0, 0, 0] },
          { size: [0.40, 1.45, 0.40], pos: [-0.82, 3.4, 0], rot: [0, 0, 0] },
        ]),
        AssetCache.getPixelPaintMaterial('#3e8b4d', 0.78, 0.02),
        'Suncarved_SaguaroCactus'
      ),
      organ_pipe_cactus: this.createPoolMesh(
        buildBoxBundle([
          { size: [0.32, 3.1, 0.32], pos: [0, 1.55, 0], rot: [0, 0, 0] },
          { size: [0.28, 2.65, 0.28], pos: [0.40, 1.30, 0.12], rot: [0, 0, -0.10] },
          { size: [0.28, 2.50, 0.28], pos: [-0.38, 1.22, -0.12], rot: [0, 0, 0.10] },
          { size: [0.26, 2.20, 0.26], pos: [0.14, 1.08, -0.36], rot: [0.10, 0, 0] },
          { size: [0.26, 2.32, 0.26], pos: [-0.16, 1.14, 0.34], rot: [-0.10, 0, 0] },
        ]),
        AssetCache.getPixelPaintMaterial('#4d9b56', 0.78, 0.02),
        'Suncarved_OrganPipeCactus'
      ),
      prickly_pear: this.createPoolMesh(
        buildBoxBundle([
          { size: [0.48, 0.56, 0.16], pos: [0, 0.28, 0], rot: [0, 0, 0] },
          { size: [0.46, 0.52, 0.15], pos: [-0.36, 0.66, 0.08], rot: [0, 0.2, 0.34] },
          { size: [0.46, 0.52, 0.15], pos: [0.36, 0.70, -0.06], rot: [0, -0.2, -0.32] },
          { size: [0.42, 0.46, 0.14], pos: [0.06, 0.98, 0.16], rot: [0.15, 0, 0.1] },
          { size: [0.20, 0.20, 0.16], pos: [-0.40, 0.96, 0.08], rot: [0, 0, 0] },
        ]),
        AssetCache.getPixelPaintMaterial('#559f5b', 0.80, 0.02),
        'Suncarved_PricklyPear'
      ),
      yucca: this.createPoolMesh(
        buildBoxBundle([
          { size: [0.34, 0.54, 0.34], pos: [0, 0.27, 0], rot: [0, 0, 0] },
          { size: [0.16, 0.92, 0.10], pos: [0.34, 0.58, 0], rot: [0, 0, -0.55] },
          { size: [0.16, 0.92, 0.10], pos: [-0.34, 0.58, 0], rot: [0, 0, 0.55] },
          { size: [0.10, 0.92, 0.16], pos: [0, 0.58, 0.34], rot: [0.55, 0, 0] },
          { size: [0.10, 0.92, 0.16], pos: [0, 0.58, -0.34], rot: [-0.55, 0, 0] },
          { size: [0.26, 0.75, 0.26], pos: [0, 1.55, 0], rot: [0, 0.3, 0] },
        ]),
        AssetCache.getPixelPaintMaterial('#5ca36c', 0.82, 0.02),
        'Suncarved_Yucca'
      ),
      joshua_tree: this.createPoolMesh(
        buildBoxBundle([
          { size: [0.54, 2.6, 0.54], pos: [0, 1.3, 0], rot: [0, 0, 0] },
          { size: [0.34, 1.75, 0.34], pos: [0.52, 3.05, 0.10], rot: [0, 0, -0.42] },
          { size: [0.34, 1.60, 0.34], pos: [-0.50, 2.95, -0.10], rot: [0, 0, 0.42] },
          { size: [1.12, 0.92, 1.12], pos: [0.88, 3.85, 0.14], rot: [0, 0.4, 0] },
          { size: [1.02, 0.86, 1.02], pos: [-0.84, 3.65, -0.14], rot: [0, 0.8, 0] },
        ]),
        AssetCache.getPixelPaintMaterial('#657b42', 0.88, 0.02),
        'Suncarved_JoshuaTree'
      ),
      desert_bloodwood: this.createPoolMesh(
        buildBoxBundle([
          { size: [0.66, 3.3, 0.66], pos: [0, 1.65, 0], rot: [0, 0, 0] },
          { size: [0.40, 1.9, 0.40], pos: [0.62, 3.5, 0.18], rot: [0, 0, -0.38] },
          { size: [0.38, 1.75, 0.38], pos: [-0.58, 3.3, -0.18], rot: [0, 0, 0.36] },
          { size: [2.85, 1.45, 2.65], pos: [0.20, 4.8, 0.05], rot: [0, 0.25, 0] },
          { size: [2.15, 1.20, 2.05], pos: [-0.72, 4.25, -0.22], rot: [0, 0.7, 0] },
        ]),
        AssetCache.getPixelPaintMaterial('#7d5e42', 0.88, 0.02),
        'Suncarved_DesertBloodwood'
      ),
      date_palm: this.createPoolMesh(
        buildBoxBundle([
          { size: [0.52, 5.9, 0.52], pos: [0, 2.95, 0], rot: [0, 0, 0] },
          { size: [0.54, 0.16, 2.35], pos: [0, 5.95, 1.1], rot: [0.24, 0, 0] },
          { size: [0.54, 0.16, 2.35], pos: [0, 5.95, -1.1], rot: [-0.24, 0, 0] },
          { size: [2.35, 0.16, 0.54], pos: [1.1, 5.95, 0], rot: [0, 0, -0.24] },
          { size: [2.35, 0.16, 0.54], pos: [-1.1, 5.95, 0], rot: [0, 0, 0.24] },
          { size: [1.7, 0.45, 1.7], pos: [0, 6.1, 0], rot: [0, 0.78, 0] },
        ]),
        AssetCache.getPixelPaintMaterial('#558c44', 0.84, 0.02),
        'Suncarved_DatePalm'
      ),
      saxaul: this.createPoolMesh(
        buildBoxBundle([
          { size: [0.38, 1.6, 0.38], pos: [0, 0.80, 0], rot: [0, 0.2, 0.08] },
          { size: [0.26, 1.3, 0.26], pos: [0.44, 1.80, 0.14], rot: [0, 0, -0.45] },
          { size: [0.26, 1.2, 0.26], pos: [-0.40, 1.70, -0.14], rot: [0, 0, 0.45] },
          { size: [1.60, 0.92, 1.50], pos: [0.34, 2.40, 0.10], rot: [0, 0.3, 0] },
          { size: [1.35, 0.80, 1.30], pos: [-0.44, 2.20, -0.14], rot: [0, 0.9, 0] },
        ]),
        AssetCache.getPixelPaintMaterial('#809373', 0.88, 0.02),
        'Suncarved_Saxaul'
      ),
    };

    // Tier 1 Sandstone Slate
    this.tier1SandstoneOreMesh = this.createPoolMesh(
      buildBoxBundle([
        { size: [1.45, 0.48, 1.25], pos: [0, 0.22, 0], rot: [0.05, 0.25, -0.04] },
        { size: [1.08, 0.38, 0.96], pos: [0.16, 0.54, -0.08], rot: [-0.04, 0.72, 0.08] },
        { size: [0.74, 0.28, 0.70], pos: [-0.18, 0.76, 0.14], rot: [0.08, 1.15, -0.06] },
      ]),
      AssetCache.getPixelPaintMaterial('#c96b3d', 0.86, 0.06),
      'Suncarved_SandstoneSlate'
    );

    // Tier 1 Titanium-Bauxite Ore
    this.tier1BauxiteOreMesh = this.createPoolMesh(
      buildBoxBundle([
        { size: [1.18, 0.72, 1.10], pos: [0, 0.34, 0], rot: [0.08, 0.32, -0.06] },
        { size: [0.46, 0.54, 0.44], pos: [0.32, 0.62, 0.16], rot: [0.22, 0.6, -0.28] },
        { size: [0.42, 0.48, 0.42], pos: [-0.28, 0.56, -0.18], rot: [-0.2, 0.4, 0.26] },
      ]),
      AssetCache.getPixelPaintMaterial('#7e8994', 0.40, 0.58),
      'Suncarved_TitaniumBauxite'
    );

    // Tier 2 Amber Quartz Crystal
    const amberCrystalMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.78,
      roughness: 0.24,
      metalness: 0.20,
    });
    this.ownedMats.push(amberCrystalMat);
    this.tier2AmberQuartzMesh = this.createPoolMesh(
      buildBoxBundle([
        { size: [0.92, 0.36, 0.88], pos: [0, 0.16, 0], rot: [0, 0.2, 0] },
        { size: [0.26, 1.08, 0.26], pos: [0, 0.64, 0], rot: [0.12, 0.4, -0.14] },
        { size: [0.22, 0.86, 0.22], pos: [0.28, 0.52, 0.12], rot: [0.28, 0.8, -0.34] },
        { size: [0.20, 0.80, 0.20], pos: [-0.26, 0.48, -0.14], rot: [-0.26, 0.2, 0.32] },
      ]),
      amberCrystalMat,
      'Suncarved_AmberQuartz'
    );

    // Tier 3 Magma Sun-Crystal
    const magmaCrystalMat = new THREE.MeshStandardMaterial({
      color: 0xff6b2b,
      emissive: 0xff4500,
      emissiveIntensity: 1.25,
      roughness: 0.20,
      metalness: 0.22,
    });
    this.ownedMats.push(magmaCrystalMat);
    this.tier3MagmaCrystalMesh = this.createPoolMesh(
      buildBoxBundle([
        { size: [0.88, 0.34, 0.86], pos: [0, 0.16, 0], rot: [0, 0.3, 0] },
        { size: [0.28, 1.24, 0.28], pos: [0, 0.72, 0], rot: [0.08, 0.5, -0.1] },
        { size: [0.22, 0.96, 0.22], pos: [0.26, 0.58, -0.16], rot: [-0.28, 0.7, -0.36] },
        { size: [0.22, 0.92, 0.22], pos: [-0.24, 0.56, 0.18], rot: [0.32, 0.2, 0.34] },
      ]),
      magmaCrystalMat,
      'Suncarved_MagmaSunCrystal'
    );

    // Tier 3 Deep Tunnel Prism
    const prismMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.30,
      roughness: 0.16,
      metalness: 0.28,
    });
    this.ownedMats.push(prismMat);
    this.tier3PrismShardMesh = this.createPoolMesh(
      buildBoxBundle([
        { size: [0.84, 0.30, 0.82], pos: [0, 0.15, 0], rot: [0, 0.4, 0] },
        { size: [0.25, 1.30, 0.25], pos: [0, 0.74, 0], rot: [0.1, 0.3, 0.12] },
        { size: [0.20, 0.98, 0.20], pos: [-0.26, 0.58, -0.14], rot: [-0.32, 0.6, 0.34] },
        { size: [0.20, 0.94, 0.20], pos: [0.25, 0.56, 0.16], rot: [0.26, 0.9, -0.36] },
      ]),
      prismMat,
      'Suncarved_DeepTunnelPrism'
    );

    // Cave Mineral: Sulfur Ore (bright brimstone yellow)
    const sulfurMat = new THREE.MeshStandardMaterial({
      color: 0xeab308,
      emissive: 0x854d0e,
      emissiveIntensity: 0.45,
      roughness: 0.65,
      metalness: 0.08,
    });
    this.ownedMats.push(sulfurMat);
    this.sulfurOreMesh = this.createPoolMesh(
      buildBoxBundle([
        { size: [0.95, 0.46, 0.88], pos: [0, 0.22, 0], rot: [0, 0.2, 0] },
        { size: [0.38, 0.48, 0.36], pos: [0.22, 0.48, 0.12], rot: [0.15, 0.6, -0.2] },
        { size: [0.32, 0.42, 0.34], pos: [-0.24, 0.44, -0.14], rot: [-0.15, 0.3, 0.22] },
      ]),
      sulfurMat,
      'Suncarved_SulfurOre'
    );

    // Cave Mineral: Obsidian Shard (glossy volcanic glass)
    const obsidianMat = new THREE.MeshStandardMaterial({
      color: 0x1e1b2e,
      emissive: 0x4c1d95,
      emissiveIntensity: 0.35,
      roughness: 0.14,
      metalness: 0.45,
    });
    this.ownedMats.push(obsidianMat);
    this.obsidianShardMesh = this.createPoolMesh(
      buildBoxBundle([
        { size: [0.82, 0.30, 0.78], pos: [0, 0.14, 0], rot: [0, 0.4, 0] },
        { size: [0.24, 1.15, 0.34], pos: [0, 0.68, 0], rot: [0.12, 0.2, -0.1] },
        { size: [0.20, 0.88, 0.28], pos: [0.24, 0.52, 0.10], rot: [-0.2, 0.7, -0.28] },
      ]),
      obsidianMat,
      'Suncarved_ObsidianShard'
    );

    // Cave Mineral: Saltpeter Ore (pale mineral crust)
    const saltpeterMat = AssetCache.getPixelPaintMaterial('#dcd6c8', 0.72, 0.08);
    this.saltpeterOreMesh = this.createPoolMesh(
      buildBoxBundle([
        { size: [1.02, 0.42, 0.94], pos: [0, 0.20, 0], rot: [0, 0.1, 0] },
        { size: [0.54, 0.38, 0.50], pos: [0.18, 0.46, -0.10], rot: [0.08, 0.5, -0.08] },
        { size: [0.44, 0.34, 0.44], pos: [-0.22, 0.42, 0.12], rot: [-0.1, -0.4, 0.1] },
      ]),
      saltpeterMat,
      'Suncarved_SaltpeterOre'
    );

    // Water Cave: Opal / Shell Cluster (iridescent teal-cyan)
    const opalShellMat = new THREE.MeshStandardMaterial({
      color: 0x2dd4bf,
      emissive: 0x0f766e,
      emissiveIntensity: 0.82,
      roughness: 0.20,
      metalness: 0.32,
    });
    this.ownedMats.push(opalShellMat);
    this.opalShellMesh = this.createPoolMesh(
      buildBoxBundle([
        { size: [0.85, 0.28, 0.82], pos: [0, 0.14, 0], rot: [0, 0.3, 0] },
        { size: [0.34, 0.42, 0.32], pos: [0.18, 0.36, 0.10], rot: [0.1, 0.6, -0.2] },
        { size: [0.30, 0.36, 0.28], pos: [-0.18, 0.32, -0.12], rot: [-0.1, 0.2, 0.22] },
      ]),
      opalShellMat,
      'Suncarved_OpalShellCluster'
    );

    this.setPoolsVisible(false);
  }

  private createPoolMesh(
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    name: string
  ): THREE.InstancedMesh {
    this.ownedGeos.push(geo);
    const mesh = new THREE.InstancedMesh(geo, mat, MAX_INSTANCES_PER_BUCKET);
    mesh.name = name;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.count = 0;
    mesh.visible = false;
    this.scene.add(mesh);
    return mesh;
  }

  private allPoolMeshes(): THREE.InstancedMesh[] {
    return [
      ...Object.values(this.floraPools),
      this.tier1SandstoneOreMesh,
      this.tier1BauxiteOreMesh,
      this.tier2AmberQuartzMesh,
      this.tier3MagmaCrystalMesh,
      this.tier3PrismShardMesh,
      this.sulfurOreMesh,
      this.obsidianShardMesh,
      this.saltpeterOreMesh,
      this.opalShellMesh,
    ];
  }

  private setPoolsVisible(visible: boolean) {
    const pools = this.allPoolMeshes();
    for (let i = 0; i < pools.length; i++) {
      pools[i].visible = visible && pools[i].count > 0;
    }
  }

  private clearAllChunks() {
    for (const chunk of this.activeChunks.values()) {
      this.disposeChunk(chunk);
    }
    this.activeChunks.clear();
    this.lastCenterCX = Number.NaN;
    this.lastCenterCZ = Number.NaN;
    this.setPoolsVisible(false);
  }

  private disposeChunk(chunk: StreamedDesertChunk) {
    this.scene.remove(chunk.group);
    for (let i = 0; i < chunk.disposableGeos.length; i++) {
      chunk.disposableGeos[i].dispose();
    }
    CollisionSystem.clearGlobalStaticByPrefix(chunk.colliderPrefix);
  }

  private buildChunk(cx: number, cz: number): StreamedDesertChunk {
    const key = `${cx}_${cz}`;
    const originX = cx * CHUNK_SIZE;
    const originZ = cz * CHUNK_SIZE;
    const colliderPrefix = `sc_${key}_`;
    const disposableGeos: THREE.BufferGeometry[] = [];

    const group = new THREE.Group();
    group.name = `SuncarvedChunk_${key}`;
    group.position.set(originX, 0, originZ);

    // 1. Vertex-colored Terrain Mesh (local [-HALF..+HALF])
    const terrainGeo = new THREE.PlaneGeometry(CHUNK_SIZE, CHUNK_SIZE, GRID_SEGS, GRID_SEGS);
    terrainGeo.rotateX(-Math.PI / 2);
    disposableGeos.push(terrainGeo);

    const posAttr = terrainGeo.getAttribute('position') as THREE.BufferAttribute;
    const vertCount = posAttr.count;
    const colors = new Float32Array(vertCount * 3);

    let minY = Infinity;
    let maxY = -Infinity;
    let hasLava = false;
    let hasOasis = false;
    let oasisCenterX = 0;
    let oasisCenterZ = 0;
    let oasisWaterY = SUNCARVED_WORLD_WATER_Y + 2.6;

    const col = new THREE.Color();
    const cliffCol = new THREE.Color();
    const sandA = new THREE.Color('#dfae5b');
    const sandB = new THREE.Color('#c88a42');
    const strataWhite = new THREE.Color('#dfd3bc');
    const strataRust = new THREE.Color('#b64c2e');
    const strataBrown = new THREE.Color('#7d492d');
    const basaltDark = new THREE.Color('#272930');
    const basaltAsh = new THREE.Color('#3e3937');
    const oasisMoss = new THREE.Color('#5a7c3f');
    const templeStone = new THREE.Color('#c69963');

    for (let i = 0; i < vertCount; i++) {
      const lx = posAttr.getX(i);
      const lz = posAttr.getZ(i);
      const wx = originX + lx;
      const wz = originZ + lz;
      const ev = evaluateSuncarvedCanyonsPoint(wx, wz);

      posAttr.setY(i, ev.worldY);
      if (ev.worldY < minY) minY = ev.worldY;
      if (ev.worldY > maxY) maxY = ev.worldY;
      if (ev.lava.inLavaChannel) hasLava = true;
      if (ev.oasis.inWaterPool) {
        hasOasis = true;
        oasisCenterX = ev.oasis.oasisCenterX;
        oasisCenterZ = ev.oasis.oasisCenterZ;
        oasisWaterY = ev.oasis.waterSurfaceY;
      }

      const rippleTint = Math.sin(wx * 0.42 + wz * 0.22) * 0.5 + 0.5;
      col.copy(sandA).lerp(sandB, rippleTint * 0.65);

      if (ev.slopeApprox > 0.25) {
        const band = ev.strataLayerT;
        if (band < 0.30) {
          cliffCol.copy(strataWhite).lerp(strataRust, band / 0.30);
        } else if (band < 0.68) {
          cliffCol.copy(strataRust).lerp(strataBrown, (band - 0.30) / 0.38);
        } else {
          cliffCol.copy(strataBrown).lerp(strataWhite, (band - 0.68) / 0.32);
        }
        const cw = Math.min(1, (ev.slopeApprox - 0.25) / 0.42);
        col.lerp(cliffCol, cw);
      }

      if (ev.lava.gorgeMask > 0.15 || ev.inLavaCave) {
        const bw = ev.inLavaCave ? 0.92 : Math.min(1, (ev.lava.gorgeMask - 0.15) * 1.4);
        col.lerp(ev.lava.inLavaChannel ? basaltDark : basaltAsh, bw);
      }

      if (ev.inTempleBasin) {
        col.lerp(templeStone, 0.72);
      } else if (ev.oasis.inOasis && !ev.oasis.inWaterPool) {
        const distOasis = Math.hypot(wx - ev.oasis.oasisCenterX, wz - ev.oasis.oasisCenterZ);
        if (distOasis < 44) {
          const ow = Math.max(0, 1 - Math.abs(distOasis - 28) / 16);
          col.lerp(oasisMoss, ow * 0.72);
        }
      }

      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }

    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();
    const terrainMesh = new THREE.Mesh(terrainGeo, this.terrainMat);
    terrainMesh.castShadow = false;
    terrainMesh.receiveShadow = true;
    group.add(terrainMesh);

    const deposits: DepositRecord[] = [];
    const flora: FloraRecord[] = [];
    const q = new THREE.Quaternion();
    const euler = new THREE.Euler();
    const mat4 = new THREE.Matrix4();
    const posV = new THREE.Vector3();
    const sclV = new THREE.Vector3(1, 1, 1);

    const pushBoxPart = (
      bucket: THREE.BufferGeometry[],
      sx: number,
      sy: number,
      sz: number,
      px: number,
      py: number,
      pz: number,
      rxRot = 0,
      ryRot = 0,
      rzRot = 0
    ) => {
      const b = new THREE.BoxGeometry(sx, sy, sz);
      euler.set(rxRot, ryRot, rzRot);
      q.setFromEuler(euler);
      posV.set(px, py, pz);
      mat4.compose(posV, q, sclV);
      b.applyMatrix4(mat4);
      bucket.push(normalizeGeoForMerge(b));
      b.dispose();
    };

    // 2. Walkable Stratified Sandstone / Basalt Cliff Tunnels
    const tunnels = getSuncarvedTunnelsNear(
      originX - HALF_CHUNK,
      originX + HALF_CHUNK,
      originZ - HALF_CHUNK,
      originZ + HALF_CHUNK
    );
    const sandstoneMasonryParts: THREE.BufferGeometry[] = [];
    const basaltCavernParts: THREE.BufferGeometry[] = [];

    for (let ti = 0; ti < tunnels.length; ti++) {
      const t = tunnels[ti];
      const midX = (t.startX + t.endX) * 0.5;
      const midZ = (t.startZ + t.endZ) * 0.5;
      const ownerCX = Math.floor((midX + HALF_CHUNK) / CHUNK_SIZE);
      const ownerCZ = Math.floor((midZ + HALF_CHUNK) / CHUNK_SIZE);
      if (ownerCX !== cx || ownerCZ !== cz) continue;

      const dx = t.endX - t.startX;
      const dz = t.endZ - t.startZ;
      const len = Math.max(10, Math.hypot(dx, dz));
      const yaw = Math.atan2(dx, dz);
      const ribSteps = Math.max(6, Math.round(len / 5.5));
      const halfW = t.width * 0.5;
      const wallH = t.height;
      const targetBucket = t.isBasalt ? basaltCavernParts : sandstoneMasonryParts;
      const perpX = Math.cos(yaw);
      const perpZ = -Math.sin(yaw);

      for (let r = 0; r <= ribSteps; r++) {
        const frac = r / ribSteps;
        const rx = t.startX + dx * frac - originX;
        const rz = t.startZ + dz * frac - originZ;
        const chamberScale = t.hasDeepChamber && frac > 0.35 && frac < 0.72 ? 1.45 : 1.0;
        const segW = halfW * chamberScale;
        const segH = wallH * (chamberScale > 1 ? 1.18 : 1.0);
        const ribLen = len / ribSteps + 0.9;

        pushBoxPart(targetBucket, 2.2, segH, ribLen, rx - perpX * segW, t.floorY + segH * 0.5 - 0.5, rz - perpZ * segW, 0, yaw, 0);
        pushBoxPart(targetBucket, 2.2, segH, ribLen, rx + perpX * segW, t.floorY + segH * 0.5 - 0.5, rz + perpZ * segW, 0, yaw, 0);
        pushBoxPart(targetBucket, segW * 2.35, 1.9, ribLen, rx, t.floorY + segH - 0.1, rz, 0, yaw, 0);

        if (r % 2 === 0) {
          CollisionSystem.setGlobalStaticCollider(`${colliderPrefix}twL_${ti}_${r}`, {
            x: originX + rx - perpX * (segW + 0.6),
            z: originZ + rz - perpZ * (segW + 0.6),
            radius: 1.45,
            kind: 'boulder',
          });
          CollisionSystem.setGlobalStaticCollider(`${colliderPrefix}twR_${ti}_${r}`, {
            x: originX + rx + perpX * (segW + 0.6),
            z: originZ + rz + perpZ * (segW + 0.6),
            radius: 1.45,
            kind: 'boulder',
          });
        }
      }

      deposits.push({
        id: `${key}_tun_amber_${ti}`,
        kind: 'amber_quartz_crystal',
        label: 'Amber Quartz Crystal',
        requiredTier: 2,
        x: t.startX + dx * 0.18,
        y: t.floorY - 0.08,
        z: t.startZ + dz * 0.18,
        rotY: yaw + 0.4,
        scale: 1.12,
        cooldownUntil: 0,
      });
    }

    // 3. Three Distinct Cave Types (Swimmable Water Cave, Volcanic Lava Cave, Dry Mineral & Crystal Cave)
    const caves = getSuncarvedCavesNear(
      originX - HALF_CHUNK,
      originX + HALF_CHUNK,
      originZ - HALF_CHUNK,
      originZ + HALF_CHUNK
    );
    const caveWaterParts: THREE.BufferGeometry[] = [];
    const caveLavaParts: THREE.BufferGeometry[] = [];

    for (let ci = 0; ci < caves.length; ci++) {
      const c = caves[ci];
      const ownerCX = Math.floor((c.centerX + HALF_CHUNK) / CHUNK_SIZE);
      const ownerCZ = Math.floor((c.centerZ + HALF_CHUNK) / CHUNK_SIZE);
      if (ownerCX !== cx || ownerCZ !== cz) continue;

      const dx = c.endX - c.mouthX;
      const dz = c.endZ - c.mouthZ;
      const len = Math.max(18, Math.hypot(dx, dz));
      const yaw = Math.atan2(dx, dz);
      const perpX = Math.cos(yaw);
      const perpZ = -Math.sin(yaw);
      const steps = 10;
      const halfW = c.width * 0.5;
      const wallH = c.height;
      const bucket = c.caveType === 'lava' ? basaltCavernParts : sandstoneMasonryParts;

      for (let s = 0; s <= steps; s++) {
        const frac = s / steps;
        const rx = c.mouthX + dx * frac - originX;
        const rz = c.mouthZ + dz * frac - originZ;
        const chamberMul = frac > 0.25 && frac < 0.88 ? 1.24 : 1.0;
        const segW = halfW * chamberMul;
        const segH = wallH * (frac > 0.25 && frac < 0.88 ? 1.12 : 1.0);
        const ribLen = len / steps + 1.0;

        // Left & right cavern walls
        pushBoxPart(bucket, 2.4, segH, ribLen, rx - perpX * segW, c.floorY + segH * 0.45 - 0.8, rz - perpZ * segW, 0, yaw, 0);
        pushBoxPart(bucket, 2.4, segH, ribLen, rx + perpX * segW, c.floorY + segH * 0.45 - 0.8, rz + perpZ * segW, 0, yaw, 0);
        // Vaulted cavern roof arch (keep clear arched entrance at frac = 0!)
        pushBoxPart(bucket, segW * 2.45, 2.2, ribLen, rx, c.floorY + segH - 0.35, rz, 0, yaw, 0);
        // Hanging stalactite tooth inside chamber ceiling
        if (s >= 2 && s <= steps - 1) {
          const stSide = s % 2 === 0 ? 1 : -1;
          pushBoxPart(
            bucket,
            0.52,
            1.65,
            0.52,
            rx + perpX * segW * 0.38 * stSide,
            c.floorY + segH - 1.5,
            rz + perpZ * segW * 0.38 * stSide,
            0,
            yaw + s * 0.4,
            0
          );
        }

        // Back wall seal at the deep end (frac === 1)
        if (s === steps) {
          pushBoxPart(bucket, segW * 2.2, segH, 2.4, rx + Math.sin(yaw) * 1.6, c.floorY + segH * 0.45, rz + Math.cos(yaw) * 1.6, 0, yaw, 0);
        }

        if (s % 2 === 0) {
          CollisionSystem.setGlobalStaticCollider(`${colliderPrefix}cvL_${ci}_${s}`, {
            x: originX + rx - perpX * (segW + 0.55),
            z: originZ + rz - perpZ * (segW + 0.55),
            radius: 1.55,
            kind: 'boulder',
          });
          CollisionSystem.setGlobalStaticCollider(`${colliderPrefix}cvR_${ci}_${s}`, {
            x: originX + rx + perpX * (segW + 0.55),
            z: originZ + rz + perpZ * (segW + 0.55),
            radius: 1.55,
            kind: 'boulder',
          });
        }
      }

      if (c.caveType === 'water') {
        // Swimmable subterranean aquifer water surface
        const wSurf = c.waterSurfaceY ?? SUNCARVED_WORLD_WATER_Y + 4.1;
        pushBoxPart(
          caveWaterParts,
          c.width * 1.15,
          0.16,
          len * 0.88,
          c.centerX - originX + Math.sin(yaw) * 2.5,
          wSurf,
          c.centerZ - originZ + Math.cos(yaw) * 2.5,
          0,
          yaw,
          0
        );
        // Underwater Opal & Shell clusters + Date Palms around cool cave mouth!
        for (let k = 0; k < 3; k++) {
          const tPos = 0.36 + k * 0.24;
          const side = k % 2 === 0 ? 1.8 : -1.8;
          deposits.push({
            id: `${key}_wcave_opal_${ci}_${k}`,
            kind: 'opal_shell_cluster',
            label: 'Aquifer Opal & Shell Cluster',
            requiredTier: 1,
            x: c.mouthX + dx * tPos + perpX * side,
            y: c.floorY - 0.15,
            z: c.mouthZ + dz * tPos + perpZ * side,
            rotY: yaw + k,
            scale: 1.15,
            cooldownUntil: 0,
          });
        }
        // Date Palms flanking Water Cave mouth
        for (let p = -1; p <= 1; p += 2) {
          const px = c.mouthX - Math.sin(yaw) * 8 + perpX * (halfW + 4.2) * p;
          const pz = c.mouthZ - Math.cos(yaw) * 8 + perpZ * (halfW + 4.2) * p;
          const py = evaluateSuncarvedCanyonsPoint(px, pz).worldY;
          flora.push({
            id: `${key}_wcave_palm_${ci}_${p}`,
            kind: 'date_palm',
            x: px,
            y: py - 0.12,
            z: pz,
            rotY: yaw + p * 0.8,
            scale: 1.05,
            harvestedUntil: 0,
          });
        }
      } else if (c.caveType === 'lava') {
        // Volcanic Lava Cave: central magma channel + ledges with Magma Sun-Crystal, Sulfur, Obsidian
        const lSurf = c.lavaSurfaceY ?? SUNCARVED_WORLD_WATER_Y + 2.95;
        pushBoxPart(
          caveLavaParts,
          3.9,
          0.18,
          len * 0.78,
          c.centerX - originX + Math.sin(yaw) * 2.2,
          lSurf,
          c.centerZ - originZ + Math.cos(yaw) * 2.2,
          0,
          yaw,
          0
        );
        const ledgeY = c.floorY + 0.72;
        const lavaMinerals: Array<{ kind: DesertDepositKind; label: string; tier: 1 | 2 | 3; t: number; side: number }> = [
          { kind: 'sulfur_ore', label: 'Volcanic Sulfur Vein', tier: 1, t: 0.30, side: 3.4 },
          { kind: 'obsidian_shard', label: 'Basalt Obsidian Cluster', tier: 2, t: 0.50, side: -3.5 },
          { kind: 'magma_sun_crystal', label: 'Magma Sun-Crystal', tier: 3, t: 0.72, side: 3.5 },
          { kind: 'obsidian_shard', label: 'Basalt Obsidian Cluster', tier: 2, t: 0.80, side: -3.3 },
        ];
        lavaMinerals.forEach((m, mi) => {
          deposits.push({
            id: `${key}_lcave_${ci}_${mi}`,
            kind: m.kind,
            label: m.label,
            requiredTier: m.tier,
            x: c.mouthX + dx * m.t + perpX * m.side,
            y: ledgeY,
            z: c.mouthZ + dz * m.t + perpZ * m.side,
            rotY: yaw + mi * 0.9,
            scale: 1.18,
            cooldownUntil: 0,
          });
        });
      } else {
        // Bone-dry Mineral & Crystal Cave: Amber Quartz, Deep Tunnel Prism, Titanium-Bauxite, Saltpeter, Sulfur
        const dryMinerals: Array<{ kind: DesertDepositKind; label: string; tier: 1 | 2 | 3; t: number; side: number }> = [
          { kind: 'titanium_bauxite_ore', label: 'Titanium-Bauxite Ore', tier: 1, t: 0.25, side: 3.4 },
          { kind: 'saltpeter_ore', label: 'Cavern Saltpeter Deposit', tier: 1, t: 0.38, side: -3.6 },
          { kind: 'amber_quartz_crystal', label: 'Amber Quartz Crystal', tier: 2, t: 0.54, side: 3.8 },
          { kind: 'deep_tunnel_prism', label: 'Deep Tunnel Prism Shard', tier: 3, t: 0.72, side: -3.2 },
          { kind: 'sulfur_ore', label: 'Cavern Sulfur Seam', tier: 1, t: 0.84, side: 2.9 },
        ];
        dryMinerals.forEach((m, mi) => {
          deposits.push({
            id: `${key}_dcave_${ci}_${mi}`,
            kind: m.kind,
            label: m.label,
            requiredTier: m.tier,
            x: c.mouthX + dx * m.t + perpX * m.side,
            y: c.floorY - 0.08,
            z: c.mouthZ + dz * m.t + perpZ * m.side,
            rotY: yaw + mi * 1.1,
            scale: 1.2,
            cooldownUntil: 0,
          });
        });
      }
    }

    // 4. Hidden Lost-City Desert Temple ("Lost Oasis Temple") at (+145, -185)
    const templeOwnerCX = Math.floor((SUNCARVED_TEMPLE_POS.x + HALF_CHUNK) / CHUNK_SIZE);
    const templeOwnerCZ = Math.floor((SUNCARVED_TEMPLE_POS.z + HALF_CHUNK) / CHUNK_SIZE);
    if (cx === templeOwnerCX && cz === templeOwnerCZ) {
      const tx = SUNCARVED_TEMPLE_POS.x - originX;
      const tz = SUNCARVED_TEMPLE_POS.z - originZ;
      const ty = SUNCARVED_TEMPLE_POS.floorY;

      // Stepped sandstone courtyard plinth & sunken border walls (with SW opening)
      pushBoxPart(sandstoneMasonryParts, 26, 0.7, 26, tx, ty + 0.1, tz);
      pushBoxPart(sandstoneMasonryParts, 16, 0.75, 16, tx, ty + 0.65, tz);
      pushBoxPart(sandstoneMasonryParts, 8.2, 0.85, 8.2, tx, ty + 1.25, tz);

      // Perimeter broken masonry courtyard walls (N, E, W, and partial S flanking archway)
      pushBoxPart(sandstoneMasonryParts, 26, 3.8, 1.8, tx, ty + 2.0, tz - 12.2);
      pushBoxPart(sandstoneMasonryParts, 1.8, 3.4, 24, tx + 12.2, ty + 1.8, tz);
      pushBoxPart(sandstoneMasonryParts, 1.8, 3.2, 16, tx - 12.2, ty + 1.7, tz - 4.0);

      // Broken Fluted Columns (8 temple colonnade pillars with capitals)
      const pillarOffsets: Array<[number, number, number]> = [
        [-7.5, -7.5, 6.2],
        [7.5, -7.5, 5.4],
        [-7.5, 0, 6.4],
        [7.5, 0, 4.6],
        [-7.5, 7.5, 5.8],
        [7.5, 7.5, 6.4],
        [-3.2, -9.8, 6.6],
        [3.2, -9.8, 6.6],
      ];
      pillarOffsets.forEach(([px, pz, ph], pi) => {
        pushBoxPart(sandstoneMasonryParts, 1.45, ph, 1.45, tx + px, ty + 0.4 + ph * 0.5, tz + pz);
        pushBoxPart(sandstoneMasonryParts, 1.9, 0.55, 1.9, tx + px, ty + 0.25, tz + pz);
        if (ph > 5.5) {
          pushBoxPart(sandstoneMasonryParts, 1.85, 0.5, 1.85, tx + px, ty + 0.4 + ph, tz + pz);
        }
        CollisionSystem.setGlobalStaticCollider(`${colliderPrefix}tmp_pil_${pi}`, {
          x: originX + tx + px,
          z: originZ + tz + pz,
          radius: 1.05,
          kind: 'boulder',
        });
      });

      // Collapsed Sandstone Archways & Sanctuary Lintel
      pushBoxPart(sandstoneMasonryParts, 9.2, 1.15, 2.1, tx, ty + 7.2, tz - 9.8);
      pushBoxPart(sandstoneMasonryParts, 5.4, 1.1, 1.6, tx - 5.2, ty + 1.0, tz + 6.4, 0.12, 0.42, -0.34);

      // Twin Carved Sandstone Obelisks flanking the entrance
      for (let side = -1; side <= 1; side += 2) {
        const ox = tx + side * 6.0;
        const oz = tz + 12.0;
        pushBoxPart(sandstoneMasonryParts, 1.8, 1.2, 1.8, ox, ty + 0.6, oz);
        pushBoxPart(sandstoneMasonryParts, 1.15, 5.8, 1.15, ox, ty + 3.8, oz);
        pushBoxPart(sandstoneMasonryParts, 0.72, 1.1, 0.72, ox, ty + 7.0, oz);
      }

      // Interactive Temple Relic Pedestal + Desert Supply Chest (strict BoxGeometry, zero PointLights!)
      const relicPedestalGeo = buildBoxBundle([
        { size: [1.5, 1.35, 1.5], pos: [0, 0.68, 0], rot: [0, 0, 0] },
        { size: [0.65, 0.95, 0.65], pos: [0, 1.95, 0], rot: [0.22, 0.78, 0.18] },
      ]);
      disposableGeos.push(relicPedestalGeo);
      const relicMesh = new THREE.Mesh(relicPedestalGeo, this.relicEmissiveMat);
      relicMesh.position.set(tx, ty + 1.65, tz - 1.5);
      relicMesh.castShadow = false;
      relicMesh.receiveShadow = true;
      group.add(relicMesh);

      const chestGeo = buildBoxBundle([
        { size: [1.65, 0.78, 1.05], pos: [0, 0.39, 0], rot: [0, 0, 0] },
        { size: [1.72, 0.24, 1.12], pos: [0, 0.88, 0], rot: [0, 0, 0] },
      ]);
      disposableGeos.push(chestGeo);
      const chestMesh = new THREE.Mesh(chestGeo, this.templeTrimGoldMat);
      chestMesh.position.set(tx + 2.4, ty + 1.65, tz + 1.2);
      chestMesh.rotation.y = -0.35;
      chestMesh.castShadow = false;
      chestMesh.receiveShadow = true;
      group.add(chestMesh);
    }

    if (sandstoneMasonryParts.length > 0) {
      const mergedSandstone = mergeGeometries(sandstoneMasonryParts, false);
      for (let i = 0; i < sandstoneMasonryParts.length; i++) sandstoneMasonryParts[i].dispose();
      disposableGeos.push(mergedSandstone);
      const sMesh = new THREE.Mesh(mergedSandstone, this.sandstoneTunnelMat);
      sMesh.castShadow = false;
      sMesh.receiveShadow = true;
      group.add(sMesh);
    }
    if (basaltCavernParts.length > 0) {
      const mergedBasalt = mergeGeometries(basaltCavernParts, false);
      for (let i = 0; i < basaltCavernParts.length; i++) basaltCavernParts[i].dispose();
      disposableGeos.push(mergedBasalt);
      const bMesh = new THREE.Mesh(mergedBasalt, this.basaltTunnelMat);
      bMesh.castShadow = false;
      bMesh.receiveShadow = true;
      group.add(bMesh);
    }
    if (caveWaterParts.length > 0) {
      const mergedWater = mergeGeometries(caveWaterParts, false);
      for (let i = 0; i < caveWaterParts.length; i++) caveWaterParts[i].dispose();
      disposableGeos.push(mergedWater);
      const wMesh = new THREE.Mesh(mergedWater, this.oasisWaterMat);
      wMesh.castShadow = false;
      wMesh.receiveShadow = true;
      group.add(wMesh);
    }
    if (caveLavaParts.length > 0) {
      const mergedCaveLava = mergeGeometries(caveLavaParts, false);
      for (let i = 0; i < caveLavaParts.length; i++) caveLavaParts[i].dispose();
      disposableGeos.push(mergedCaveLava);
      const clMesh = new THREE.Mesh(mergedCaveLava, this.lavaMat);
      clMesh.castShadow = false;
      clMesh.receiveShadow = false;
      group.add(clMesh);
    }

    // 5. Glowing Amber Lava Channel Strip (Basalt Gorge chunks)
    if (hasLava) {
      const lavaGeo = new THREE.PlaneGeometry(CHUNK_SIZE, CHUNK_SIZE, 20, 20);
      lavaGeo.rotateX(-Math.PI / 2);
      const lPos = lavaGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < lPos.count; i++) {
        const wx = originX + lPos.getX(i);
        const wz = originZ + lPos.getZ(i);
        const ev = evaluateSuncarvedCanyonsPoint(wx, wz);
        lPos.setY(i, ev.lava.inLavaChannel && !ev.inLavaCave ? ev.lava.lavaSurfaceY : ev.worldY - 2.6);
      }
      lavaGeo.computeVertexNormals();
      disposableGeos.push(lavaGeo);
      const lMesh = new THREE.Mesh(lavaGeo, this.lavaMat);
      lMesh.castShadow = false;
      lMesh.receiveShadow = false;
      group.add(lMesh);
    }

    // 6. Rare Crater Oasis Water Plane + Date Palm Ring
    if (hasOasis) {
      const oasisGeo = new THREE.CircleGeometry(30, 24);
      oasisGeo.rotateX(-Math.PI / 2);
      disposableGeos.push(oasisGeo);
      const oMesh = new THREE.Mesh(oasisGeo, this.oasisWaterMat);
      oMesh.position.set(oasisCenterX - originX, oasisWaterY, oasisCenterZ - originZ);
      oMesh.castShadow = false;
      oMesh.receiveShadow = true;
      group.add(oMesh);

      const palmOwnerCX = Math.floor((oasisCenterX + HALF_CHUNK) / CHUNK_SIZE);
      const palmOwnerCZ = Math.floor((oasisCenterZ + HALF_CHUNK) / CHUNK_SIZE);
      if (cx === palmOwnerCX && cz === palmOwnerCZ) {
        for (let p = 0; p < 8; p++) {
          const ang = (p / 8) * Math.PI * 2 + 0.25;
          const r = 31 + (p % 2) * 5;
          const px = oasisCenterX + Math.cos(ang) * r;
          const pz = oasisCenterZ + Math.sin(ang) * r;
          const py = evaluateSuncarvedCanyonsPoint(px, pz).worldY;
          flora.push({
            id: `${key}_oasis_palm_${p}`,
            kind: 'date_palm',
            x: px,
            y: py - 0.14,
            z: pz,
            rotY: ang + 1.2,
            scale: 0.92 + (p % 3) * 0.14,
            harvestedUntil: 0,
          });
        }
      }
    }

    // 7. Deterministic 10 Harvestable Desert Flora Species in Chunk
    const floraAttempts = 22;
    for (let i = 0; i < floraAttempts; i++) {
      const h1 = seededHash(cx * 97 + cz * 193 + i * 17);
      const h2 = seededHash(cx * 211 - cz * 89 + i * 31);
      const h3 = seededHash(cx * 53 + cz * 131 + i * 71);
      const lx = (h1 - 0.5) * (CHUNK_SIZE - 12);
      const lz = (h2 - 0.5) * (CHUNK_SIZE - 12);
      const wx = originX + lx;
      const wz = originZ + lz;
      const ev = evaluateSuncarvedCanyonsPoint(wx, wz);
      if (
        ev.lava.inLavaChannel ||
        ev.oasis.inWaterPool ||
        ev.inTunnelCorridor ||
        ev.inWaterCave ||
        ev.inLavaCave ||
        ev.inDryMineralCave ||
        ev.inTempleBasin
      ) {
        continue;
      }

      let kind: DesertFloraKind = 'ephedra';
      if (ev.subBiome === 'crater_oasis') {
        kind = h3 < 0.45 ? 'date_palm' : h3 < 0.72 ? 'yucca' : 'prickly_pear';
      } else if (ev.subBiome === 'stratified_cliffs') {
        if (h3 < 0.30) kind = 'ephedra';
        else if (h3 < 0.55) kind = 'organ_pipe_cactus';
        else if (h3 < 0.76) kind = 'joshua_tree';
        else kind = 'prickly_pear';
      } else if (ev.subBiome === 'golden_dunes') {
        if (h3 < 0.18) kind = 'welwitschiophyllum';
        else if (h3 < 0.38) kind = 'saxaul';
        else if (h3 < 0.56) kind = 'saguaro_cactus';
        else if (h3 < 0.74) kind = 'yucca';
        else if (h3 < 0.88) kind = 'desert_bloodwood';
        else kind = 'prickly_pear';
      } else {
        kind = h3 < 0.5 ? 'ephedra' : 'saxaul';
      }

      flora.push({
        id: `${key}_fl_${i}`,
        kind,
        x: wx,
        y: ev.worldY - 0.08,
        z: wz,
        rotY: h1 * Math.PI * 2,
        scale: 0.88 + h2 * 0.34,
        harvestedUntil: 0,
      });
    }

    // Guarantee representative desert flora near (0, 0) spawn pad so players can immediately scan & harvest all guilds
    if (cx === 0 && cz === 0) {
      const starterFlora: Array<{ dx: number; dz: number; kind: DesertFloraKind }> = [
        { dx: -16, dz: -14, kind: 'ephedra' },
        { dx: 18, dz: -12, kind: 'welwitschiophyllum' },
        { dx: 24, dz: 18, kind: 'saguaro_cactus' },
        { dx: -26, dz: 24, kind: 'organ_pipe_cactus' },
        { dx: 14, dz: 22, kind: 'prickly_pear' },
        { dx: -22, dz: -24, kind: 'yucca' },
        { dx: 34, dz: -28, kind: 'joshua_tree' },
        { dx: -36, dz: -18, kind: 'desert_bloodwood' },
        { dx: 28, dz: 32, kind: 'saxaul' },
      ];
      for (let i = 0; i < starterFlora.length; i++) {
        const sf = starterFlora[i];
        const sy = evaluateSuncarvedCanyonsPoint(sf.dx, sf.dz).worldY;
        flora.push({
          id: `starter_fl_${i}`,
          kind: sf.kind,
          x: sf.dx,
          y: sy - 0.08,
          z: sf.dz,
          rotY: i * 0.7,
          scale: 1.0,
          harvestedUntil: 0,
        });
      }
    }

    // 8. Surface & Cliff Ores
    const oreAttempts = 6;
    for (let i = 0; i < oreAttempts; i++) {
      const h1 = seededHash(cx * 313 + cz * 71 + i * 43);
      const h2 = seededHash(cx * 149 - cz * 241 + i * 59);
      const h3 = seededHash(cx * 79 + cz * 353 + i * 19);
      const wx = originX + (h1 - 0.5) * (CHUNK_SIZE - 14);
      const wz = originZ + (h2 - 0.5) * (CHUNK_SIZE - 14);
      const ev = evaluateSuncarvedCanyonsPoint(wx, wz);
      if (ev.lava.inLavaChannel || ev.oasis.inWaterPool || ev.inTempleBasin) continue;

      let kind: DesertDepositKind = 'sandstone_slate';
      let label = 'Sandstone Slate';
      let requiredTier: 1 | 2 | 3 = 1;

      if (ev.lava.inGorge && h3 > 0.65) {
        kind = 'magma_sun_crystal';
        label = 'Magma Sun-Crystal';
        requiredTier = 3;
      } else if ((ev.subBiome === 'stratified_cliffs' || ev.lava.inGorge) && h3 > 0.52) {
        kind = 'amber_quartz_crystal';
        label = 'Amber Quartz Crystal';
        requiredTier = 2;
      } else if (h3 > 0.38) {
        kind = 'titanium_bauxite_ore';
        label = 'Titanium-Bauxite Ore';
        requiredTier = 1;
      }

      deposits.push({
        id: `${key}_ore_${i}`,
        kind,
        label,
        requiredTier,
        x: wx,
        y: ev.worldY - 0.12,
        z: wz,
        rotY: h1 * Math.PI * 2,
        scale: 0.95 + h2 * 0.3,
        cooldownUntil: 0,
      });
    }

    if (cx === 0 && cz === 0) {
      const starterSpots: Array<{ dx: number; dz: number; kind: DesertDepositKind; label: string; tier: 1 | 2 | 3 }> = [
        { dx: -18, dz: 14, kind: 'sandstone_slate', label: 'Sandstone Slate', tier: 1 },
        { dx: 22, dz: -16, kind: 'titanium_bauxite_ore', label: 'Titanium-Bauxite Ore', tier: 1 },
        { dx: -44, dz: 48, kind: 'amber_quartz_crystal', label: 'Amber Quartz Crystal', tier: 2 },
      ];
      for (let sIdx = 0; sIdx < starterSpots.length; sIdx++) {
        const sp = starterSpots[sIdx];
        const sy = evaluateSuncarvedCanyonsPoint(sp.dx, sp.dz).worldY;
        deposits.push({
          id: `starter_ore_${sIdx}`,
          kind: sp.kind,
          label: sp.label,
          requiredTier: sp.tier,
          x: sp.dx,
          y: sy - 0.1,
          z: sp.dz,
          rotY: sIdx * 1.1,
          scale: 1.12,
          cooldownUntil: 0,
        });
      }
    }

    this.scene.add(group);
    const box = new THREE.Box3(
      new THREE.Vector3(originX - HALF_CHUNK, minY - 6, originZ - HALF_CHUNK),
      new THREE.Vector3(originX + HALF_CHUNK, maxY + 18, originZ + HALF_CHUNK)
    );

    return {
      key,
      cx,
      cz,
      originX,
      originZ,
      group,
      disposableGeos,
      box,
      colliderPrefix,
      deposits,
      flora,
    };
  }

  private rebuildInstancedPools() {
    const floraCounts: Record<DesertFloraKind, number> = {
      ephedra: 0,
      welwitschiophyllum: 0,
      saguaro_cactus: 0,
      organ_pipe_cactus: 0,
      prickly_pear: 0,
      yucca: 0,
      joshua_tree: 0,
      desert_bloodwood: 0,
      date_palm: 0,
      saxaul: 0,
    };
    let slateCount = 0;
    let bauxCount = 0;
    let amberCount = 0;
    let magmaCount = 0;
    let prismCount = 0;
    let sulfurCount = 0;
    let obsidianCount = 0;
    let saltpeterCount = 0;
    let opalCount = 0;

    const pushInst = (mesh: THREE.InstancedMesh, idx: number, x: number, y: number, z: number, ry: number, s: number) => {
      if (idx >= MAX_INSTANCES_PER_BUCKET) return idx;
      this.dummy.position.set(x, y, z);
      this.dummy.rotation.set(0, ry, 0);
      this.dummy.scale.set(s, s, s);
      this.dummy.updateMatrix();
      mesh.setMatrixAt(idx, this.dummy.matrix);
      return idx + 1;
    };

    for (const chunk of this.activeChunks.values()) {
      for (let i = 0; i < chunk.flora.length; i++) {
        const f = chunk.flora[i];
        if (f.harvestedUntil > this.simTime) continue;
        floraCounts[f.kind] = pushInst(
          this.floraPools[f.kind],
          floraCounts[f.kind],
          f.x,
          f.y,
          f.z,
          f.rotY,
          f.scale
        );
      }
      for (let i = 0; i < chunk.deposits.length; i++) {
        const d = chunk.deposits[i];
        if (d.cooldownUntil > this.simTime) continue;
        if (d.kind === 'sandstone_slate') slateCount = pushInst(this.tier1SandstoneOreMesh, slateCount, d.x, d.y, d.z, d.rotY, d.scale);
        else if (d.kind === 'titanium_bauxite_ore') bauxCount = pushInst(this.tier1BauxiteOreMesh, bauxCount, d.x, d.y, d.z, d.rotY, d.scale);
        else if (d.kind === 'amber_quartz_crystal') amberCount = pushInst(this.tier2AmberQuartzMesh, amberCount, d.x, d.y, d.z, d.rotY, d.scale);
        else if (d.kind === 'magma_sun_crystal') magmaCount = pushInst(this.tier3MagmaCrystalMesh, magmaCount, d.x, d.y, d.z, d.rotY, d.scale);
        else if (d.kind === 'deep_tunnel_prism') prismCount = pushInst(this.tier3PrismShardMesh, prismCount, d.x, d.y, d.z, d.rotY, d.scale);
        else if (d.kind === 'sulfur_ore') sulfurCount = pushInst(this.sulfurOreMesh, sulfurCount, d.x, d.y, d.z, d.rotY, d.scale);
        else if (d.kind === 'obsidian_shard') obsidianCount = pushInst(this.obsidianShardMesh, obsidianCount, d.x, d.y, d.z, d.rotY, d.scale);
        else if (d.kind === 'saltpeter_ore') saltpeterCount = pushInst(this.saltpeterOreMesh, saltpeterCount, d.x, d.y, d.z, d.rotY, d.scale);
        else opalCount = pushInst(this.opalShellMesh, opalCount, d.x, d.y, d.z, d.rotY, d.scale);
      }
    }

    const finalizePool = (mesh: THREE.InstancedMesh, count: number) => {
      mesh.count = count;
      mesh.visible = count > 0;
      mesh.instanceMatrix.needsUpdate = true;
    };

    for (const kind of Object.keys(this.floraPools) as DesertFloraKind[]) {
      finalizePool(this.floraPools[kind], floraCounts[kind]);
    }
    finalizePool(this.tier1SandstoneOreMesh, slateCount);
    finalizePool(this.tier1BauxiteOreMesh, bauxCount);
    finalizePool(this.tier2AmberQuartzMesh, amberCount);
    finalizePool(this.tier3MagmaCrystalMesh, magmaCount);
    finalizePool(this.tier3PrismShardMesh, prismCount);
    finalizePool(this.sulfurOreMesh, sulfurCount);
    finalizePool(this.obsidianShardMesh, obsidianCount);
    finalizePool(this.saltpeterOreMesh, saltpeterCount);
    finalizePool(this.opalShellMesh, opalCount);
    this.instancesDirty = false;
  }

  public update(
    _dt: number,
    time: number,
    playerPos: THREE.Vector3,
    camera: THREE.Camera | null,
    activeRegion: ExpeditionRegionId
  ): SuncarvedFrameState {
    if (this.disposed || activeRegion !== 'suncarved_canyons') {
      if (this.activeChunks.size > 0) {
        this.clearAllChunks();
      }
      return {
        activeChunks: 0,
        inLavaChannel: false,
        lavaProximity: 0,
        inOasisWater: false,
        inWaterCave: false,
        inLavaCave: false,
        inDryMineralCave: false,
        inTempleBasin: false,
        inTunnel: false,
      };
    }

    this.simTime = time;
    this.lavaMat.emissiveIntensity = 1.35 + Math.sin(time * 3.1) * 0.28;
    this.relicEmissiveMat.emissiveIntensity = this.templeRelicClaimed
      ? 0.45
      : 1.25 + Math.sin(time * 2.6) * 0.3;

    const centerCX = Math.floor((playerPos.x + HALF_CHUNK) / CHUNK_SIZE);
    const centerCZ = Math.floor((playerPos.z + HALF_CHUNK) / CHUNK_SIZE);
    let chunksChanged = false;

    if (centerCX !== this.lastCenterCX || centerCZ !== this.lastCenterCZ) {
      this.lastCenterCX = centerCX;
      this.lastCenterCZ = centerCZ;
      const rad = Math.ceil(LOAD_RADIUS_M / CHUNK_SIZE);

      for (let dx = -rad; dx <= rad; dx++) {
        for (let dz = -rad; dz <= rad; dz++) {
          const cx = centerCX + dx;
          const cz = centerCZ + dz;
          const wx = cx * CHUNK_SIZE;
          const wz = cz * CHUNK_SIZE;
          if (Math.hypot(wx - playerPos.x, wz - playerPos.z) > LOAD_RADIUS_M + HALF_CHUNK) continue;
          if (Math.abs(wx) > 300_200 || Math.abs(wz) > 300_200) continue;
          const key = `${cx}_${cz}`;
          if (!this.activeChunks.has(key)) {
            this.activeChunks.set(key, this.buildChunk(cx, cz));
            chunksChanged = true;
          }
        }
      }

      for (const [key, chunk] of this.activeChunks.entries()) {
        const dist = Math.hypot(chunk.originX - playerPos.x, chunk.originZ - playerPos.z);
        if (dist > UNLOAD_RADIUS_M) {
          this.disposeChunk(chunk);
          this.activeChunks.delete(key);
          chunksChanged = true;
        }
      }
    }

    if (chunksChanged || this.instancesDirty) {
      this.rebuildInstancedPools();
    }

    if (camera) {
      camera.updateMatrixWorld();
      this.projMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      this.frustum.setFromProjectionMatrix(this.projMatrix);
      for (const chunk of this.activeChunks.values()) {
        chunk.group.visible = this.frustum.intersectsBox(chunk.box);
      }
    }

    const pEval = evaluateSuncarvedCanyonsPoint(playerPos.x, playerPos.z);
    const inLavaChannel =
      pEval.lava.inLavaChannel && playerPos.y <= pEval.lava.lavaSurfaceY + 1.35;
    const inOasisWater =
      (pEval.oasis.inWaterPool && playerPos.y <= pEval.oasis.waterSurfaceY + 0.65) ||
      (pEval.inWaterCave && pEval.waterCaveDepth > 0.25 && playerPos.y <= pEval.waterCaveSurfaceY + 0.75);

    return {
      activeChunks: this.activeChunks.size,
      inLavaChannel,
      lavaProximity: pEval.lava.lavaProximity,
      inOasisWater,
      inWaterCave: pEval.inWaterCave,
      inLavaCave: pEval.inLavaCave,
      inDryMineralCave: pEval.inDryMineralCave,
      inTempleBasin: pEval.inTempleBasin,
      inTunnel: pEval.inTunnelCorridor,
    };
  }

  public findMineableDepositInFront(
    playerPos: THREE.Vector3,
    ax: number,
    az: number,
    maxDist = 4.8
  ): DesertMineableHit | null {
    let best: DesertMineableHit | null = null;
    let bestScore = Infinity;

    for (const chunk of this.activeChunks.values()) {
      for (let i = 0; i < chunk.deposits.length; i++) {
        const d = chunk.deposits[i];
        if (d.cooldownUntil > this.simTime) continue;
        const dx = d.x - playerPos.x;
        const dz = d.z - playerPos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > maxDist) continue;
        const dot = dist > 0.01 ? (dx / dist) * ax + (dz / dist) * az : 1;
        if (dot < 0.25 && dist > 2.2) continue;
        const score = dist - dot * 1.2;
        if (score < bestScore) {
          bestScore = score;
          best = {
            id: d.id,
            kind: d.kind,
            label: d.label,
            requiredTier: d.requiredTier,
            position: new THREE.Vector3(d.x, d.y + 0.5, d.z),
            distance: dist,
          };
        }
      }
    }
    return best;
  }

  public harvestDeposit(id: string): DesertDepositKind | null {
    for (const chunk of this.activeChunks.values()) {
      for (let i = 0; i < chunk.deposits.length; i++) {
        const d = chunk.deposits[i];
        if (d.id === id && d.cooldownUntil <= this.simTime) {
          d.cooldownUntil = this.simTime + 45.0;
          this.instancesDirty = true;
          return d.kind;
        }
      }
    }
    return null;
  }

  public findGatherableDesertFlora(playerPos: THREE.Vector3, maxDist = 4.2): DesertFloraHit | null {
    let best: DesertFloraHit | null = null;
    let bestDist = maxDist;
    for (const chunk of this.activeChunks.values()) {
      for (let i = 0; i < chunk.flora.length; i++) {
        const f = chunk.flora[i];
        if (f.harvestedUntil > this.simTime) continue;
        const meta = DESERT_FLORA_META[f.kind];
        if (!meta.gatherable) continue;
        const dist = Math.hypot(f.x - playerPos.x, f.z - playerPos.z);
        if (dist < bestDist) {
          bestDist = dist;
          best = {
            id: f.id,
            kind: f.kind,
            compendiumId: meta.compendiumId,
            label: meta.label,
            position: new THREE.Vector3(f.x, f.y + 0.6, f.z),
            distance: dist,
            choppable: meta.choppable,
            gatherable: meta.gatherable,
          };
        }
      }
    }
    return best;
  }

  public findChoppableDesertFlora(
    playerPos: THREE.Vector3,
    ax: number,
    az: number,
    maxDist = 4.6
  ): DesertFloraHit | null {
    let best: DesertFloraHit | null = null;
    let bestScore = Infinity;
    for (const chunk of this.activeChunks.values()) {
      for (let i = 0; i < chunk.flora.length; i++) {
        const f = chunk.flora[i];
        if (f.harvestedUntil > this.simTime) continue;
        const meta = DESERT_FLORA_META[f.kind];
        if (!meta.choppable) continue;
        const dx = f.x - playerPos.x;
        const dz = f.z - playerPos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > maxDist) continue;
        const dot = dist > 0.01 ? (dx / dist) * ax + (dz / dist) * az : 1;
        if (dot < 0.25 && dist > 2.2) continue;
        const score = dist - dot * 1.1;
        if (score < bestScore) {
          bestScore = score;
          best = {
            id: f.id,
            kind: f.kind,
            compendiumId: meta.compendiumId,
            label: meta.label,
            position: new THREE.Vector3(f.x, f.y + 1.0, f.z),
            distance: dist,
            choppable: meta.choppable,
            gatherable: meta.gatherable,
          };
        }
      }
    }
    return best;
  }

  public findTargetedDesertFloraInRay(
    rayOrigin: THREE.Vector3,
    rayDir: THREE.Vector3,
    maxDist = 28
  ): DesertFloraHit | null {
    let best: DesertFloraHit | null = null;
    let bestDist = maxDist;
    for (const chunk of this.activeChunks.values()) {
      for (let i = 0; i < chunk.flora.length; i++) {
        const f = chunk.flora[i];
        if (f.harvestedUntil > this.simTime) continue;
        const meta = DESERT_FLORA_META[f.kind];
        const cy = f.y + meta.hitHeight * 0.45 * f.scale;
        this._rayToPlant.set(f.x - rayOrigin.x, cy - rayOrigin.y, f.z - rayOrigin.z);
        const along = this._rayToPlant.dot(rayDir);
        if (along < 0.5 || along > bestDist) continue;
        const perpSq = Math.max(0, this._rayToPlant.lengthSq() - along * along);
        const rad = meta.hitRadius * f.scale;
        if (perpSq <= rad * rad) {
          bestDist = along;
          best = {
            id: f.id,
            kind: f.kind,
            compendiumId: meta.compendiumId,
            label: meta.label,
            position: new THREE.Vector3(f.x, cy, f.z),
            distance: along,
            choppable: meta.choppable,
            gatherable: meta.gatherable,
          };
        }
      }
    }
    return best;
  }

  public harvestDesertFlora(id: string): DesertFloraKind | null {
    for (const chunk of this.activeChunks.values()) {
      for (let i = 0; i < chunk.flora.length; i++) {
        const f = chunk.flora[i];
        if (f.id === id && f.harvestedUntil <= this.simTime) {
          f.harvestedUntil = this.simTime + 60.0;
          this.instancesDirty = true;
          return f.kind;
        }
      }
    }
    return null;
  }

  public findTempleInteractionInFront(
    playerPos: THREE.Vector3,
    ax: number,
    az: number,
    maxDist = 4.6
  ): TempleInteractionHit | null {
    const ty = SUNCARVED_TEMPLE_POS.floorY + 2.2;
    const targets: Array<{ kind: 'temple_chest' | 'ancient_relic'; label: string; x: number; z: number; claimed: boolean }> = [
      {
        kind: 'temple_chest',
        label: 'Lost Oasis Desert Supply Chest',
        x: SUNCARVED_TEMPLE_POS.x + 2.4,
        z: SUNCARVED_TEMPLE_POS.z + 1.2,
        claimed: this.templeChestClaimed,
      },
      {
        kind: 'ancient_relic',
        label: 'Lost Oasis Ancient Relic Altar',
        x: SUNCARVED_TEMPLE_POS.x,
        z: SUNCARVED_TEMPLE_POS.z - 1.5,
        claimed: this.templeRelicClaimed,
      },
    ];
    let best: TempleInteractionHit | null = null;
    let bestDist = maxDist;
    for (const t of targets) {
      const dx = t.x - playerPos.x;
      const dz = t.z - playerPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > bestDist) continue;
      const dot = dist > 0.01 ? (dx / dist) * ax + (dz / dist) * az : 1;
      if (dot < 0.15 && dist > 2.2) continue;
      bestDist = dist;
      best = {
        kind: t.kind,
        label: t.label,
        position: new THREE.Vector3(t.x, ty, t.z),
        distance: dist,
        alreadyClaimed: t.claimed,
      };
    }
    return best;
  }

  public findTargetedTempleRelicInRay(
    rayOrigin: THREE.Vector3,
    rayDir: THREE.Vector3,
    maxDist = 26
  ): TempleInteractionHit | null {
    const rx = SUNCARVED_TEMPLE_POS.x;
    const ry = SUNCARVED_TEMPLE_POS.floorY + 3.4;
    const rz = SUNCARVED_TEMPLE_POS.z - 1.5;
    this._rayToPlant.set(rx - rayOrigin.x, ry - rayOrigin.y, rz - rayOrigin.z);
    const along = this._rayToPlant.dot(rayDir);
    if (along < 0.5 || along > maxDist) return null;
    const perpSq = Math.max(0, this._rayToPlant.lengthSq() - along * along);
    if (perpSq > 2.2 * 2.2) return null;
    return {
      kind: 'ancient_relic',
      label: 'Lost Oasis Ancient Relic',
      position: new THREE.Vector3(rx, ry, rz),
      distance: along,
      alreadyClaimed: this.templeRelicClaimed,
    };
  }

  public claimTempleReward(kind: 'temple_chest' | 'ancient_relic'): boolean {
    if (kind === 'temple_chest') {
      if (this.templeChestClaimed) return false;
      this.templeChestClaimed = true;
      return true;
    }
    if (this.templeRelicClaimed) return false;
    this.templeRelicClaimed = true;
    return true;
  }

  public getStats(): { activeChunks: number } {
    return { activeChunks: this.activeChunks.size };
  }

  public dispose() {
    this.disposed = true;
    this.clearAllChunks();
    const pools = this.allPoolMeshes();
    for (let i = 0; i < pools.length; i++) {
      this.scene.remove(pools[i]);
    }
    for (let i = 0; i < this.ownedGeos.length; i++) {
      this.ownedGeos[i].dispose();
    }
    for (let i = 0; i < this.ownedMats.length; i++) {
      this.ownedMats[i].dispose();
    }
  }
}
