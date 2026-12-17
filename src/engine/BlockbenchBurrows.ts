import * as THREE from 'three';
import { RealTerrainDEM } from './RealTerrainDEM';
import { CustomRiverSystem } from './CustomRiverSystem';
import { CircleCollider } from './CollisionSystem';
import { FloraLifecycleSystem } from './FloraLifecycleSystem';
import { TreeToppleSystem } from './TreeToppleSystem';
import { RIVER_WATER_LEVEL } from './WaterEventSystem';
import { classifyCutlerStrataEra, getActiveRegion } from './PermianCutlerBiome';
import { classifyAlbertaStrataEra } from './AlbertaCanyonBiome';
import { buildMergedVertexColoredBoxes } from './RigOptimizationUtils';

export type BurrowKind = 'earth_root_tunnel' | 'cliff_crevice';

export interface BurrowRecord {
  id: string;
  chunkKey: string;
  kind: BurrowKind;
  x: number;
  y: number;
  z: number;
  facingYaw: number;
  entrancePos: { x: number; y: number; z: number };
  interiorPos: { x: number; y: number; z: number };
  meshGroup: THREE.Group;
  residentCreatureId: string | null;
  residentOccupied: boolean;
  residentPeeking: boolean;
}

interface BurrowPartSpec {
  size: [number, number, number];
  pos: [number, number, number];
  rot?: [number, number, number];
  matKey: 'soil' | 'root' | 'sandstone' | 'ironstone' | 'void';
}

const EARTH_ROOT_PARTS: BurrowPartSpec[] = [
  // Mounded dark earth & soil apron (-0.30m base embed so zero edges ever float on slopes)
  { size: [0.92, 0.34, 0.86], pos: [0, -0.17, -0.18], rot: [0.02, 0, 0], matKey: 'soil' },
  // Left & right earthen side walls framing the ~0.35m tunnel mouth
  { size: [0.24, 0.42, 0.72], pos: [-0.295, 0.02, -0.18], rot: [0.04, 0.06, -0.12], matKey: 'soil' },
  { size: [0.24, 0.42, 0.72], pos: [0.295, 0.02, -0.18], rot: [0.04, -0.06, 0.12], matKey: 'soil' },
  // Overhanging turf mound & gnarled root arch lintel above the 0.24m tunnel ceiling
  { size: [0.74, 0.22, 0.68], pos: [0, 0.29, -0.22], rot: [-0.08, 0, 0], matKey: 'soil' },
  { size: [0.84, 0.12, 0.16], pos: [0, 0.26, 0.10], rot: [0.05, 0.08, -0.04], matKey: 'root' },
  { size: [0.14, 0.36, 0.18], pos: [-0.30, 0.12, 0.12], rot: [0.14, 0.12, 0.18], matKey: 'root' },
  { size: [0.14, 0.34, 0.18], pos: [0.31, 0.11, 0.11], rot: [0.12, -0.15, -0.16], matKey: 'root' },
  // Recessed pitch-black cuboid tunnel interior (~0.35m wide, ~0.62m deep)
  { size: [0.35, 0.24, 0.62], pos: [0, 0.10, -0.22], matKey: 'void' },
  // Back cap blocking light behind shaft
  { size: [0.46, 0.32, 0.12], pos: [0, 0.10, -0.54], matKey: 'soil' },
];

const CLIFF_CREVICE_PARTS: BurrowPartSpec[] = [
  // Stratified ironstone & sandstone threshold sill (-0.30m base embed for cliff talus)
  { size: [1.06, 0.34, 0.88], pos: [0, -0.17, -0.16], rot: [0.03, 0, 0], matKey: 'sandstone' },
  // Flanking stratified rock piers creating a narrow ~0.35m rock fissure
  { size: [0.30, 0.56, 0.78], pos: [-0.325, 0.08, -0.16], rot: [0, 0.08, -0.05], matKey: 'sandstone' },
  { size: [0.32, 0.52, 0.76], pos: [0.335, 0.06, -0.18], rot: [0.04, -0.1, 0.06], matKey: 'ironstone' },
  // Stratified dark sandstone/ironstone overhang & upper ledge
  { size: [0.98, 0.20, 0.72], pos: [0.01, 0.35, -0.20], rot: [-0.06, 0.04, 0.02], matKey: 'ironstone' },
  { size: [0.76, 0.18, 0.56], pos: [-0.04, 0.48, -0.28], rot: [-0.08, -0.06, -0.03], matKey: 'sandstone' },
  // Recessed pitch-black cuboid crevice interior (~0.35m wide, ~0.62m deep)
  { size: [0.35, 0.27, 0.62], pos: [0, 0.12, -0.20], matKey: 'void' },
  // Dark back rock plug
  { size: [0.52, 0.38, 0.14], pos: [0, 0.12, -0.54], matKey: 'ironstone' },
];

function createPixelRockTexture(baseHex: string, streakHex: string, speckHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 16;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 16, 16);

  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const n = Math.abs(Math.sin(x * 17.3 + y * 43.7) * 43758.5453) % 1;
      if (y % 4 === 1 && n < 0.72) {
        ctx.fillStyle = streakHex;
        ctx.fillRect(x, y, 1, 1);
      } else if (n > 0.78) {
        ctx.fillStyle = speckHex;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

const MAX_BURROWS_PER_KIND = 256;
const BURROW_PART_COLORS: Record<'soil' | 'root' | 'sandstone' | 'ironstone' | 'void', string> = {
  soil: '#4f3a27',
  root: '#593b25',
  sandstone: '#7d634a',
  ironstone: '#4e3d35',
  void: '#070606',
};

/**
 * BlockbenchBurrows
 * Procedural strict-BoxGeometry earth/root tunnels and stratified cliff-base rock crevices
 * streamed per-chunk, batched into ONLY 2 InstancedMesh draw calls total (instead of 7-9 meshes per burrow!).
 */
class BlockbenchBurrowsService {
  private scene: THREE.Scene | null = null;
  private initialized = false;

  private chunkBurrows: Map<string, BurrowRecord[]> = new Map();
  private burrowById: Map<string, BurrowRecord> = new Map();

  private earthInstancedMesh: THREE.InstancedMesh | null = null;
  private creviceInstancedMesh: THREE.InstancedMesh | null = null;
  private sharedMat: THREE.MeshStandardMaterial | null = null;
  private ownedTextures: THREE.Texture[] = [];
  private readonly dummy = new THREE.Object3D();

  public init(scene: THREE.Scene): void {
    this.scene = scene;
    if (this.initialized) return;
    this.initialized = true;

    // Crisp 16x16 subtle monochrome pixel-rock dither multiplied by per-part vertexColors
    const pixelNoiseTex = createPixelRockTexture('#f2f2f2', '#d2d2d2', '#ffffff');
    this.ownedTextures.push(pixelNoiseTex);

    this.sharedMat = new THREE.MeshStandardMaterial({
      map: pixelNoiseTex,
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.04,
    });

    const earthGeo = buildMergedVertexColoredBoxes(
      EARTH_ROOT_PARTS.map((p) => ({
        size: p.size,
        pos: p.pos,
        rot: p.rot,
        colorHex: BURROW_PART_COLORS[p.matKey],
      }))
    );
    const creviceGeo = buildMergedVertexColoredBoxes(
      CLIFF_CREVICE_PARTS.map((p) => ({
        size: p.size,
        pos: p.pos,
        rot: p.rot,
        colorHex: BURROW_PART_COLORS[p.matKey],
      }))
    );

    this.earthInstancedMesh = new THREE.InstancedMesh(earthGeo, this.sharedMat, MAX_BURROWS_PER_KIND);
    this.earthInstancedMesh.name = 'Burrows_EarthRoot_Instanced';
    this.earthInstancedMesh.count = 0;
    this.earthInstancedMesh.visible = false;
    this.earthInstancedMesh.frustumCulled = false;
    this.earthInstancedMesh.castShadow = false;
    this.earthInstancedMesh.receiveShadow = true;

    this.creviceInstancedMesh = new THREE.InstancedMesh(creviceGeo, this.sharedMat, MAX_BURROWS_PER_KIND);
    this.creviceInstancedMesh.name = 'Burrows_CliffCrevice_Instanced';
    this.creviceInstancedMesh.count = 0;
    this.creviceInstancedMesh.visible = false;
    this.creviceInstancedMesh.frustumCulled = false;
    this.creviceInstancedMesh.castShadow = false;
    this.creviceInstancedMesh.receiveShadow = true;

    scene.add(this.earthInstancedMesh);
    scene.add(this.creviceInstancedMesh);
  }

  private rebuildInstancedBuffers(): void {
    if (!this.earthInstancedMesh || !this.creviceInstancedMesh) return;
    let earthCount = 0;
    let creviceCount = 0;

    for (const b of this.burrowById.values()) {
      this.dummy.position.set(b.x, b.y, b.z);
      this.dummy.rotation.set(0, b.facingYaw, 0);
      this.dummy.scale.set(1, 1, 1);
      this.dummy.updateMatrix();
      if (b.kind === 'earth_root_tunnel') {
        if (earthCount < MAX_BURROWS_PER_KIND) {
          this.earthInstancedMesh.setMatrixAt(earthCount++, this.dummy.matrix);
        }
      } else {
        if (creviceCount < MAX_BURROWS_PER_KIND) {
          this.creviceInstancedMesh.setMatrixAt(creviceCount++, this.dummy.matrix);
        }
      }
    }

    this.earthInstancedMesh.count = earthCount;
    this.earthInstancedMesh.visible = earthCount > 0;
    if (earthCount > 0) this.earthInstancedMesh.instanceMatrix.needsUpdate = true;

    this.creviceInstancedMesh.count = creviceCount;
    this.creviceInstancedMesh.visible = creviceCount > 0;
    if (creviceCount > 0) this.creviceInstancedMesh.instanceMatrix.needsUpdate = true;
  }

  private seededRand(x: number, z: number, salt: number): number {
    const n = Math.sin(x * 19.31 + z * 83.47 + salt * 41.13) * 43758.5453;
    return n - Math.floor(n);
  }

  public populateChunkBurrows(
    chunkKey: string,
    originX: number,
    originZ: number,
    chunkSize: number,
    chunkColliders: CircleCollider[]
  ): void {
    if (!this.scene) return;
    const activeRegion = getActiveRegion();
    const isCutler = activeRegion === 'cutler_permian';
    const isLostBasin = activeRegion === 'lost_basin';
    const isBurrowEraWorld =
      activeRegion === 'flat_rocks_victoria' || activeRegion === 'chinle_painted_desert';
    if (!isCutler && !isLostBasin && !isBurrowEraWorld) return;
    const centerSample = RealTerrainDEM.sampleTerrain(originX, originZ);
    const cutlerCenterEra = isCutler
      ? classifyCutlerStrataEra(originX, originZ, centerSample.elevationASL)
      : null;
    if (
      isCutler &&
      cutlerCenterEra !== 'end_permian_252' &&
      cutlerCenterEra !== 'halgaito' &&
      cutlerCenterEra !== 'moenkopi_triassic'
    ) {
      return;
    }
    const albertaCenterEra = isLostBasin
      ? classifyAlbertaStrataEra(originX, originZ, centerSample.elevationASL)
      : null;
    if (!this.initialized) this.init(this.scene);

    // Clean any stale burrows for this chunk first (preserving resident links if possible via deterministic IDs)
    const oldResidents = new Map<string, string | null>();
    const prev = this.chunkBurrows.get(chunkKey);
    if (prev) {
      for (const b of prev) {
        oldResidents.set(b.id, b.residentCreatureId);
      }
      this.unregisterChunk(chunkKey);
    }

    const created: BurrowRecord[] = [];
    const targetCount = isCutler
      ? 1 + Math.floor(this.seededRand(originX, originZ, 7) * 2)
      : albertaCenterEra === 'scollard_kpg'
      ? 2 + Math.floor(this.seededRand(originX, originZ, 7) * 2)
      : 1 + Math.floor(this.seededRand(originX, originZ, 7) * 3); // 1–3 burrows per eligible chunk
    const floraNodes = FloraLifecycleSystem.getChunkNodes(chunkKey);
    const half = chunkSize * 0.44;

    const addBurrow = (kind: BurrowKind, wx: number, wz: number, facingYaw: number): boolean => {
      if (Math.hypot(wx, wz) < 23.0) return false;
      const sample = RealTerrainDEM.sampleTerrain(wx, wz);
      const groundY = RealTerrainDEM.getTerrainHeight(wx, wz);
      if (groundY <= RIVER_WATER_LEVEL + 0.32) return false;
      if (kind === 'earth_root_tunnel' && sample.slope > 0.36) return false;
      const minCreviceSlope = cutlerCenterEra === 'halgaito' ? 0.08 : 0.20;
      if (kind === 'cliff_crevice' && (sample.slope < minCreviceSlope || sample.slope > 0.62)) return false;

      // Avoid placing right inside another burrow
      for (let i = 0; i < created.length; i++) {
        if (Math.hypot(created[i].x - wx, created[i].z - wz) < 8.5) return false;
      }

      const id = `burrow_${chunkKey}_${created.length}`;
      const group = new THREE.Group();
      group.position.set(wx, groundY, wz);
      group.rotation.y = facingYaw;

      const fwdX = Math.sin(facingYaw);
      const fwdZ = Math.cos(facingYaw);
      const entranceX = wx + fwdX * 0.38;
      const entranceZ = wz + fwdZ * 0.38;
      const entranceY = RealTerrainDEM.getTerrainHeight(entranceX, entranceZ);

      const interiorX = wx - fwdX * 0.24;
      const interiorZ = wz - fwdZ * 0.24;

      const prevResident = oldResidents.get(id) ?? null;
      const rec: BurrowRecord = {
        id,
        chunkKey,
        kind,
        x: wx,
        y: groundY,
        z: wz,
        facingYaw,
        entrancePos: { x: entranceX, y: entranceY, z: entranceZ },
        interiorPos: { x: interiorX, y: groundY + 0.02, z: interiorZ },
        meshGroup: group,
        residentCreatureId: prevResident,
        residentOccupied: false,
        residentPeeking: false,
      };
      created.push(rec);
      this.burrowById.set(id, rec);
      return true;
    };

    // 1. Try Earth & Root Tunnels beside Metasequoia / Swamp Cypress roots or Fallen Logs (Alberta / End-Permian)
    if (cutlerCenterEra !== 'halgaito') {
      for (let i = 0; i < floraNodes.length && created.length < targetCount; i++) {
        const node = floraNodes[i];
        if (
          node.kind !== 'metasequoia' &&
          node.kind !== 'swamp_cypress' &&
          node.kind !== 'ginkgo'
        ) {
          continue;
        }
        if (this.seededRand(node.x, node.z, 19) > 0.42) continue;

        const ang = this.seededRand(node.x, node.z, 31) * Math.PI * 2;
        const rOff = 0.85 * node.scale;
        addBurrow('earth_root_tunnel', node.x + Math.sin(ang) * rOff, node.z + Math.cos(ang) * rOff, ang);
      }

      // Also try tucked beside a settled fallen log in this chunk if any
      const fallenLog = TreeToppleSystem.findNearestFallenLogPosition(originX, originZ, half);
      if (fallenLog && created.length < targetCount) {
        const ang = this.seededRand(fallenLog.x, fallenLog.z, 43) * Math.PI * 2;
        addBurrow('earth_root_tunnel', fallenLog.x + Math.sin(ang) * 0.72, fallenLog.z + Math.cos(ang) * 0.72, ang);
      }
    }

    // 2. Try Cliff-Base Rock & Sandstone Crevices beside hoodoos / boulders / talus slopes
    for (let i = 0; i < chunkColliders.length && created.length < targetCount; i++) {
      const col = chunkColliders[i];
      if (col.kind !== 'hoodoo' && col.kind !== 'boulder') continue;
      if (this.seededRand(col.x, col.z, 59) > 0.62) continue;

      const an = RealTerrainDEM.sampleAnalyticalNormal(col.x, col.z, 1.2);
      const downYaw = Math.atan2(an.nx, an.nz);
      const rOff = col.radius + 0.35;
      addBurrow('cliff_crevice', col.x + Math.sin(downYaw) * rOff, col.z + Math.cos(downYaw) * rOff, downYaw);
    }

    // 3. Probe chunk grid for Post-Impact K-Pg Ledges, Halgaito Sandstone Cracks, Riverbanks & Canyon Cliff Bases
    for (let attempt = 0; attempt < 18 && created.length < targetCount; attempt++) {
      const rx = originX + (this.seededRand(originX, originZ, 101 + attempt * 7) - 0.5) * chunkSize * 0.84;
      const rz = originZ + (this.seededRand(originX, originZ, 211 + attempt * 11) - 0.5) * chunkSize * 0.84;
      const s = RealTerrainDEM.sampleTerrain(rx, rz);
      const riverEval = CustomRiverSystem.evaluateRiverGeometry(rx, rz);

      if (cutlerCenterEra === 'halgaito' && s.slope >= 0.09 && s.slope <= 0.58 && s.y > RIVER_WATER_LEVEL + 0.45) {
        const an = RealTerrainDEM.sampleAnalyticalNormal(rx, rz, 1.0);
        const downYaw = Math.atan2(an.nx, an.nz);
        addBurrow('cliff_crevice', rx, rz, downYaw);
      } else if (albertaCenterEra === 'scollard_kpg' && s.elevationASL >= 819.5 && s.slope <= 0.34) {
        const yaw = this.seededRand(rx, rz, 307 + attempt) * Math.PI * 2;
        addBurrow('earth_root_tunnel', rx, rz, yaw);
      } else if (s.slope >= 0.24 && s.slope <= 0.56 && s.y > RIVER_WATER_LEVEL + 0.8) {
        const an = RealTerrainDEM.sampleAnalyticalNormal(rx, rz, 1.0);
        const downYaw = Math.atan2(an.nx, an.nz);
        addBurrow('cliff_crevice', rx, rz, downYaw);
      } else if (
        cutlerCenterEra !== 'halgaito' &&
        riverEval.distToWaterEdge >= 0.6 &&
        riverEval.distToWaterEdge <= 11.0 &&
        s.slope <= 0.32 &&
        s.y > RIVER_WATER_LEVEL + 0.35
      ) {
        const bankYaw = Math.atan2(riverEval.nearestX - rx, riverEval.nearestZ - rz);
        addBurrow('earth_root_tunnel', rx, rz, bankYaw);
      }
    }

    if (created.length > 0) {
      this.chunkBurrows.set(chunkKey, created);
      this.rebuildInstancedBuffers();
    }
  }

  public unregisterChunk(chunkKey: string): void {
    const list = this.chunkBurrows.get(chunkKey);
    if (!list) return;
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      this.burrowById.delete(b.id);
    }
    this.chunkBurrows.delete(chunkKey);
    this.rebuildInstancedBuffers();
  }

  public getBurrowById(id: string | null | undefined): BurrowRecord | null {
    if (!id) return null;
    return this.burrowById.get(id) ?? null;
  }

  public assignResident(creatureId: string, nearX: number, nearZ: number, maxRadius = 64): BurrowRecord | null {
    // Check if already assigned
    for (const b of this.burrowById.values()) {
      if (b.residentCreatureId === creatureId) return b;
    }

    let bestFree: BurrowRecord | null = null;
    let bestFreeDistSq = maxRadius * maxRadius;

    for (const b of this.burrowById.values()) {
      if (b.residentCreatureId !== null) continue;
      const dx = b.x - nearX;
      const dz = b.z - nearZ;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestFreeDistSq) {
        bestFreeDistSq = dSq;
        bestFree = b;
      }
    }

    if (bestFree) {
      bestFree.residentCreatureId = creatureId;
      return bestFree;
    }
    return null;
  }

  public releaseResident(creatureId: string): void {
    for (const b of this.burrowById.values()) {
      if (b.residentCreatureId === creatureId) {
        b.residentCreatureId = null;
        b.residentOccupied = false;
        b.residentPeeking = false;
      }
    }
  }

  public setOccupancy(burrowId: string | null | undefined, occupied: boolean, peeking = false): void {
    if (!burrowId) return;
    const b = this.burrowById.get(burrowId);
    if (!b) return;
    b.residentOccupied = occupied;
    b.residentPeeking = peeking;
  }

  public getNearestBurrow(x: number, z: number, maxRadius = 32): BurrowRecord | null {
    let best: BurrowRecord | null = null;
    let bestDistSq = maxRadius * maxRadius;
    for (const b of this.burrowById.values()) {
      const dx = b.x - x;
      const dz = b.z - z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = b;
      }
    }
    return best;
  }

  /**
   * Bio-Scanner ray target query for occupied or unoccupied cynodont tunnels & cliff crevices.
   */
  public findTargetedBurrow(
    rayOrigin: THREE.Vector3,
    rayDir: THREE.Vector3,
    maxDist = 20.0
  ): BurrowRecord | null {
    let best: BurrowRecord | null = null;
    let bestScore = Infinity;

    for (const b of this.burrowById.values()) {
      const vx = b.x - rayOrigin.x;
      const vy = b.y + 0.14 - rayOrigin.y;
      const vz = b.z - rayOrigin.z;
      const fwdDot = vx * rayDir.x + vy * rayDir.y + vz * rayDir.z;
      if (fwdDot < 0.4 || fwdDot > maxDist) continue;

      const perpDist = Math.hypot(
        vx - rayDir.x * fwdDot,
        vy - rayDir.y * fwdDot,
        vz - rayDir.z * fwdDot
      );
      if (perpDist > 1.45) continue;

      // Prefer occupied tunnels slightly over empty ones when aiming nearby
      const occBias = b.residentOccupied || b.residentPeeking ? 0.55 : 1.0;
      const score = (perpDist * 4.0 + fwdDot * 0.15) * occBias;
      if (score < bestScore) {
        bestScore = score;
        best = b;
      }
    }
    return best;
  }

  public dispose(): void {
    for (const chunkKey of Array.from(this.chunkBurrows.keys())) {
      this.unregisterChunk(chunkKey);
    }
    this.burrowById.clear();

    if (this.earthInstancedMesh) {
      if (this.scene) this.scene.remove(this.earthInstancedMesh);
      this.earthInstancedMesh.geometry.dispose();
      this.earthInstancedMesh.dispose();
      this.earthInstancedMesh = null;
    }
    if (this.creviceInstancedMesh) {
      if (this.scene) this.scene.remove(this.creviceInstancedMesh);
      this.creviceInstancedMesh.geometry.dispose();
      this.creviceInstancedMesh.dispose();
      this.creviceInstancedMesh = null;
    }
    if (this.sharedMat) {
      this.sharedMat.dispose();
      this.sharedMat = null;
    }
    this.ownedTextures.forEach((t) => t.dispose());
    this.ownedTextures = [];
    this.initialized = false;
    this.scene = null;
  }
}

export const BlockbenchBurrows = new BlockbenchBurrowsService();
