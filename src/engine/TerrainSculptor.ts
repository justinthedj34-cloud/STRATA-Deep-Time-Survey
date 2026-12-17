import * as THREE from 'three';
import { RealTerrainDEM, TerrainSample } from './RealTerrainDEM';
import { AssetCache } from './AssetCache';
import { RIVER_WATER_LEVEL } from './WaterEventSystem';
import { getActiveRegion } from './PermianCutlerBiome';
import { getEraWorldSpec } from './EraWorldRegistry';

const _tsPos = new THREE.Vector3();
const _tsRot = new THREE.Euler();
const _tsQuat = new THREE.Quaternion();
const _tsZeroQuat = new THREE.Quaternion();
const _tsScale = new THREE.Vector3();
const _tsOneScale = new THREE.Vector3(1, 1, 1);
const _tsMat = new THREE.Matrix4();

/**
 * TerrainSculptor.ts
 * Continuous 2,500m distant valley/horizon terrain skirt beneath & beyond streamed chunks
 * (eliminating any open sky void beneath the canyon floor), plus strict Blockbench cuboid
 * micro-detail ground dressing (stepped strata boulders, river cobbles & driftwood).
 */
export class TerrainSculptor {
  private scene: THREE.Scene;
  private horizonSkirtMesh: THREE.Mesh | null = null;
  private lastSkirtCenterX = Number.NaN;
  private lastSkirtCenterZ = Number.NaN;
  private unsubscribeDEM: (() => void) | null = null;

  private boulderGeo: THREE.BufferGeometry;
  private cobbleGeo: THREE.BufferGeometry;
  private driftwoodGeo: THREE.BufferGeometry;

  private boulderMat: THREE.MeshStandardMaterial;
  private cobbleMat: THREE.MeshStandardMaterial;
  private driftwoodMat: THREE.MeshStandardMaterial;

  constructor(scene: THREE.Scene) {
    this.scene = scene;

    // 100% Strict Blockbench Cuboid Micro-Dressing Geometries
    this.boulderGeo = this.mergeBoxes([
      { size: [1.55, 0.82, 1.32], pos: [0, 0.25, 0], rot: [0, 0.22, 0] },
      { size: [1.12, 0.56, 1.05], pos: [0.22, 0.62, -0.14], rot: [0.08, 0.68, -0.06] },
      { size: [0.85, 0.42, 0.88], pos: [-0.34, 0.46, 0.22], rot: [-0.05, -0.35, 0.08] },
    ]);

    this.cobbleGeo = this.mergeBoxes([
      { size: [0.52, 0.24, 0.44], pos: [0, 0.08, 0], rot: [0, 0.3, 0] },
      { size: [0.34, 0.16, 0.32], pos: [0.12, 0.16, -0.08], rot: [0, 0.8, 0] },
    ]);

    this.driftwoodGeo = this.mergeBoxes([
      { size: [3.6, 0.34, 0.36], pos: [0, 0.14, 0], rot: [0, 0, 0.02] },
      { size: [1.2, 0.22, 0.24], pos: [1.2, 0.24, 0.22], rot: [0.12, 0.45, 0.08] },
      { size: [0.9, 0.18, 0.20], pos: [-1.1, 0.20, -0.18], rot: [-0.1, -0.4, -0.05] },
    ]);

    const reg = getActiveRegion();
    const spec = getEraWorldSpec(reg);
    this.boulderMat = AssetCache.getPixelPaintMaterial(spec.shader.boulderHex, 0.92, 0.03);
    this.cobbleMat = AssetCache.getPixelPaintMaterial(spec.shader.cobbleHex, 0.86, 0.05);
    this.driftwoodMat = AssetCache.getPixelPaintMaterial(spec.shader.driftwoodHex, 0.94, 0.02);

    // Continuous horizon is now rendered seamlessly by QuadtreeTerrainSystem on the GPU
  }

  private mergeBoxes(
    specs: { size: [number, number, number]; pos: [number, number, number]; rot: [number, number, number] }[]
  ): THREE.BufferGeometry {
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
    geos.forEach((g) => {
      totalVerts += g.attributes.position.count;
    });

    const positions = new Float32Array(totalVerts * 3);
    const normals = new Float32Array(totalVerts * 3);
    const uvs = new Float32Array(totalVerts * 2);

    let offset = 0;
    for (const g of geos) {
      if (!g.attributes.normal) g.computeVertexNormals();
      const count = g.attributes.position.count;
      positions.set(g.attributes.position.array, offset * 3);
      normals.set(g.attributes.normal.array, offset * 3);
      if (g.attributes.uv) {
        uvs.set(g.attributes.uv.array, offset * 2);
      }
      offset += count;
      g.dispose();
    }

    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    return merged;
  }

  // ==========================================
  // MULTI-OCTAVE BADLANDS GULLY EROSION
  // ==========================================
  public static sculptErosion(x: number, z: number, baseSample: TerrainSample): number {
    const couleeFreq = 0.018;
    const gully = Math.abs(Math.sin(x * couleeFreq + Math.cos(z * couleeFreq) * 1.8));
    const sharpRidge = Math.pow(1.0 - gully, 3.0) * 8.5;
    const shelf = Math.sin(baseSample.y * 0.28) * 1.4;

    let terraceLeveling = 0;
    if (baseSample.distanceToRiver < 240) {
      const riverBench = Math.sin(z * 0.005) * 2.0;
      terraceLeveling = -riverBench * 0.4;
    }

    return baseSample.y + sharpRidge * (baseSample.slope > 0.3 ? 1.0 : 0.2) + shelf + terraceLeveling;
  }

  // ==========================================
  // CONTINUOUS 2,500m DISTANT VALLEY / HORIZON TERRAIN SKIRT
  // Sits safely beneath the active 9x9 chunks and rises seamlessly past their boundary
  // out to 2,600m at real valley elevation (~670m-780m ASL) so ZERO empty sky void can ever appear!
  // ==========================================
  private buildContinuousHorizonSkirt() {
    // 5200m x 5200m (extends 2,600m in every direction from player) with non-linear radial vertex density
    const segs = 72;
    const skirtGeo = new THREE.PlaneGeometry(5200, 5200, segs, segs);
    skirtGeo.rotateX(-Math.PI / 2);

    // Non-linear radial warp so vertices are concentrated near the chunk seam (220m-700m) and stretch to 2600m
    const pos = skirtGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const nx = pos.getX(i) / 2600; // -1..1
      const nz = pos.getZ(i) / 2600; // -1..1
      const wx = Math.sign(nx) * Math.pow(Math.abs(nx), 1.55) * 2600;
      const wz = Math.sign(nz) * Math.pow(Math.abs(nz), 1.55) * 2600;
      pos.setX(i, wx);
      pos.setZ(i, wz);
    }

    const reg = getActiveRegion();
    this.horizonSkirtMesh = new THREE.Mesh(skirtGeo, AssetCache.getTerrainMaterial(reg));
    this.horizonSkirtMesh.receiveShadow = false;
    this.horizonSkirtMesh.castShadow = false;
    this.horizonSkirtMesh.frustumCulled = false;
    this.scene.add(this.horizonSkirtMesh);

    this.updateHorizonCenter(0, 0);
  }

  public updateHorizonCenter(playerX: number, playerZ: number) {
    if (!this.horizonSkirtMesh) return;

    // Snap skirt center to 64m chunk grid so vertex heights only rebuild when crossing a chunk boundary
    const snapX = Math.floor(playerX / 64) * 64 + 32;
    const snapZ = Math.floor(playerZ / 64) * 64 + 32;

    if (snapX === this.lastSkirtCenterX && snapZ === this.lastSkirtCenterZ) return;
    this.lastSkirtCenterX = snapX;
    this.lastSkirtCenterZ = snapZ;

    this.horizonSkirtMesh.position.set(snapX, 0, snapZ);

    const geo = this.horizonSkirtMesh.geometry as THREE.BufferGeometry;
    const pos = geo.attributes.position;

    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      const lz = pos.getZ(i);
      const wx = snapX + lx;
      const wz = snapZ + lz;
      const chebyshevDist = Math.max(Math.abs(lx), Math.abs(lz));

      // Sample real Terrarium/DEM elevation directly (zero periodic sin*cos mesas!)
      const rawY = RealTerrainDEM.getRawHeight(wx, wz);

      // Inside active 9x9 streamed chunk footprint (< 252m), sink skirt safely below detailed chunks
      // so it acts as a solid under-floor sealant without z-fighting; outside 260m it rises flush to exact terrain!
      const underOffset = chebyshevDist < 245
        ? -14.0
        : chebyshevDist < 285
          ? -14.0 * (1.0 - (chebyshevDist - 245) / 40.0) - 0.6
          : -0.6;

      pos.setY(i, rawY + underOffset);
    }

    pos.needsUpdate = true;
    geo.computeVertexNormals();
  }

  // ==========================================
  // SCATTER MICRO-DETAIL GROUND DRESSING
  // ==========================================
  public scatterChunkGroundDressing(
    originX: number,
    originZ: number,
    chunkSize: number,
    scene: THREE.Scene,
    outMeshes: THREE.InstancedMesh[]
  ) {
    const centerSample = RealTerrainDEM.sampleTerrain(originX + chunkSize * 0.5, originZ + chunkSize * 0.5);

    if (centerSample.slope > 0.35) {
      const boulderCount = 8;
      const bMesh = new THREE.InstancedMesh(this.boulderGeo, this.boulderMat, boulderCount);
      bMesh.castShadow = false;
      bMesh.receiveShadow = true;

      for (let i = 0; i < boulderCount; i++) {
        const bx = originX + (Math.sin(i * 7.1) * 0.45 + 0.5) * chunkSize;
        const bz = originZ + (Math.cos(i * 5.9) * 0.45 + 0.5) * chunkSize;
        const s = RealTerrainDEM.sampleTerrain(bx, bz);

        if (s.y > RIVER_WATER_LEVEL + 1.5) {
          const sc = 0.65 + Math.random() * 0.65;
          _tsPos.set(bx, s.y - 0.18, bz);
          _tsRot.set(0, Math.random() * Math.PI * 2, 0);
          _tsQuat.setFromEuler(_tsRot);
          _tsScale.set(sc, sc, sc);
          _tsMat.compose(_tsPos, _tsQuat, _tsScale);
          bMesh.setMatrixAt(i, _tsMat);
        } else {
          _tsPos.set(0, -999, 0);
          _tsMat.compose(_tsPos, _tsZeroQuat, _tsOneScale);
          bMesh.setMatrixAt(i, _tsMat);
        }
      }
      bMesh.instanceMatrix.needsUpdate = true;
      bMesh.computeBoundingSphere();
      scene.add(bMesh);
      outMeshes.push(bMesh);
    }

    if (centerSample.distanceToRiver < 180) {
      const cobbleCount = 18;
      const cMesh = new THREE.InstancedMesh(this.cobbleGeo, this.cobbleMat, cobbleCount);

      for (let i = 0; i < cobbleCount; i++) {
        const cx = originX + (Math.sin(i * 4.4) * 0.45 + 0.5) * chunkSize;
        const cz = originZ + (Math.cos(i * 6.6) * 0.45 + 0.5) * chunkSize;
        const s = RealTerrainDEM.sampleTerrain(cx, cz);

        if (s.y > RIVER_WATER_LEVEL - 1.0 && s.y < RIVER_WATER_LEVEL + 2.5) {
          const sc = 0.8 + Math.random() * 0.6;
          _tsPos.set(cx, s.y - 0.06, cz);
          _tsRot.set(0, Math.random() * Math.PI * 2, 0);
          _tsQuat.setFromEuler(_tsRot);
          _tsScale.set(sc, sc, sc);
          _tsMat.compose(_tsPos, _tsQuat, _tsScale);
          cMesh.setMatrixAt(i, _tsMat);
        } else {
          _tsPos.set(0, -999, 0);
          _tsMat.compose(_tsPos, _tsZeroQuat, _tsOneScale);
          cMesh.setMatrixAt(i, _tsMat);
        }
      }
      cMesh.instanceMatrix.needsUpdate = true;
      cMesh.computeBoundingSphere();
      scene.add(cMesh);
      outMeshes.push(cMesh);

      const driftCount = 3;
      const dMesh = new THREE.InstancedMesh(this.driftwoodGeo, this.driftwoodMat, driftCount);
      dMesh.castShadow = false;
      dMesh.receiveShadow = true;
      for (let i = 0; i < driftCount; i++) {
        const dx = originX + (Math.cos(i * 8.3) * 0.4 + 0.5) * chunkSize;
        const dz = originZ + (Math.sin(i * 3.7) * 0.4 + 0.5) * chunkSize;
        const s = RealTerrainDEM.sampleTerrain(dx, dz);
        if (s.y > RIVER_WATER_LEVEL - 0.5 && s.y < RIVER_WATER_LEVEL + 3.0) {
          _tsPos.set(dx, s.y - 0.06, dz);
          _tsRot.set(0, i * 1.9, 0);
          _tsQuat.setFromEuler(_tsRot);
          _tsScale.set(0.9, 0.9, 0.9);
          _tsMat.compose(_tsPos, _tsQuat, _tsScale);
          dMesh.setMatrixAt(i, _tsMat);
        } else {
          _tsPos.set(0, -999, 0);
          _tsMat.compose(_tsPos, _tsZeroQuat, _tsOneScale);
          dMesh.setMatrixAt(i, _tsMat);
        }
      }
      dMesh.instanceMatrix.needsUpdate = true;
      dMesh.computeBoundingSphere();
      scene.add(dMesh);
      outMeshes.push(dMesh);
    }
  }

  public dispose() {
    if (this.unsubscribeDEM) {
      this.unsubscribeDEM();
      this.unsubscribeDEM = null;
    }
    if (this.horizonSkirtMesh) {
      this.scene.remove(this.horizonSkirtMesh);
      this.horizonSkirtMesh.geometry.dispose();
    }
    this.boulderGeo.dispose();
    this.cobbleGeo.dispose();
    this.driftwoodGeo.dispose();
  }
}
