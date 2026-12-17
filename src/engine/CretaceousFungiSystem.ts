import * as THREE from 'three';
import { RealTerrainDEM } from './RealTerrainDEM';
import { AquaticBoundaryAI } from './AquaticBoundaryAI';
import { getActiveRegion } from './PermianCutlerBiome';
import { buildMergedVertexColoredBoxes } from './RigOptimizationUtils';

export interface FungiScanHit {
  id: string;
  label: string;
  position: THREE.Vector3;
}

interface FungiCluster {
  id: string;
  position: THREE.Vector3;
  yaw: number;
  scale: number;
  visible: boolean;
}

const MAX_FUNGI = 52;
const CULL_DIST = 68.0;
const REANCHOR_DIST = 76.0;

const FUNGI_ACTIVE_REGIONS = new Set<string>([
  'eromanga_winton',
  'lost_basin',
  'tremp_basin',
  'aguja_bayou',
  'patagonia_neuquen',
  'antarctica_james_ross',
  'eocene_tingamarra',
]);

/**
 * CretaceousFungiSystem
 * Single-draw-call InstancedMesh (castShadow = false) of wood-decaying polypore bracket fungi
 * and pale forest-floor mushrooms growing on damp humus & mossy banks.
 * Scannable with [5] Bio-Scanner to unlock `cretaceous_fungi` in the [G] Compendium!
 */
export class CretaceousFungiSystem {
  private scene: THREE.Scene;
  private active = false;
  private clusters: FungiCluster[] = [];
  private mesh: THREE.InstancedMesh;
  private geo: THREE.BufferGeometry;
  private mat: THREE.MeshStandardMaterial;
  private readonly dummy = new THREE.Object3D();
  private seeded = false;
  private reanchorTimer = 1.0;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.active = FUNGI_ACTIVE_REGIONS.has(getActiveRegion());

    // Strict Blockbench cuboid cluster: damp decaying log base + tiered ochre-amber polypore brackets + cream soil mushrooms
    this.geo = buildMergedVertexColoredBoxes([
      // Decaying mossy log stub
      { size: [0.58, 0.16, 0.22], pos: [0, 0.08, 0], rot: [0, 0.15, 0], colorHex: '#4f3b28' },
      { size: [0.54, 0.04, 0.18], pos: [0, 0.17, 0], rot: [0, 0.15, 0], colorHex: '#4e6f38' },
      // Tiered polypore bracket shelves
      { size: [0.22, 0.045, 0.16], pos: [-0.14, 0.14, 0.11], colorHex: '#c87d32' },
      { size: [0.16, 0.038, 0.12], pos: [0.08, 0.18, 0.10], colorHex: '#d99a4a' },
      { size: [0.14, 0.036, 0.11], pos: [-0.02, 0.11, -0.11], colorHex: '#b36b28' },
      // Trio of Paleomycelium forest-floor gilled mushrooms
      { size: [0.045, 0.16, 0.045], pos: [0.26, 0.08, 0.14], colorHex: '#e6dec8' },
      { size: [0.16, 0.055, 0.16], pos: [0.26, 0.17, 0.14], colorHex: '#b8703b' },
      { size: [0.036, 0.11, 0.036], pos: [0.36, 0.055, 0.04], colorHex: '#e6dec8' },
      { size: [0.11, 0.042, 0.11], pos: [0.36, 0.12, 0.04], colorHex: '#cf8a48' },
      { size: [0.034, 0.12, 0.034], pos: [-0.28, 0.06, 0.12], colorHex: '#dfd6be' },
      { size: [0.12, 0.044, 0.12], pos: [-0.28, 0.13, 0.12], colorHex: '#9c5c2d' },
    ]);

    this.mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.78,
      metalness: 0.02,
    });

    this.mesh = new THREE.InstancedMesh(this.geo, this.mat, MAX_FUNGI);
    this.mesh.name = 'CretaceousFungi_Instanced';
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;

    if (this.active) {
      this.scene.add(this.mesh);
    }
  }

  private pickDryForestSpotNear(px: number, pz: number, seed: number): THREE.Vector3 | null {
    for (let tries = 0; tries < 10; tries++) {
      const ang = ((seed * 137.5 + tries * 43.7) % 360) * (Math.PI / 180);
      const rad = 7.0 + ((seed * 19.3 + tries * 11.1) % 52.0);
      const x = px + Math.cos(ang) * rad;
      const z = pz + Math.sin(ang) * rad;
      const y = RealTerrainDEM.getTerrainHeight(x, z);
      const wy = AquaticBoundaryAI.getEffectiveWaterLevelAt(x, z);
      if (y > wy + 0.35 && y < wy + 22.0) {
        return new THREE.Vector3(x, y - 0.02, z);
      }
    }
    return null;
  }

  public update(delta: number, playerPos: THREE.Vector3): void {
    if (!this.active) return;

    if (!this.seeded) {
      this.seeded = true;
      for (let i = 0; i < MAX_FUNGI; i++) {
        const pos = this.pickDryForestSpotNear(playerPos.x, playerPos.z, i + 1);
        if (!pos) continue;
        this.clusters.push({
          id: `fungi_${i}`,
          position: pos,
          yaw: (i * 2.39996) % (Math.PI * 2),
          scale: 0.85 + ((i * 0.37) % 0.65),
          visible: true,
        });
      }
      this.syncMatrices(playerPos);
      return;
    }

    this.reanchorTimer -= Math.min(delta, 0.1);
    if (this.reanchorTimer <= 0) {
      this.reanchorTimer = 2.0;
      let moved = false;
      for (let i = 0; i < this.clusters.length; i++) {
        const c = this.clusters[i];
        if (Math.hypot(c.position.x - playerPos.x, c.position.z - playerPos.z) > REANCHOR_DIST) {
          const next = this.pickDryForestSpotNear(playerPos.x, playerPos.z, i + Math.floor(performance.now() * 0.01));
          if (next) {
            c.position.copy(next);
            moved = true;
          }
        }
      }
      if (moved) {
        this.syncMatrices(playerPos);
      }
    }
  }

  private syncMatrices(playerPos: THREE.Vector3): void {
    let vis = 0;
    for (let i = 0; i < this.clusters.length; i++) {
      const c = this.clusters[i];
      if (Math.hypot(c.position.x - playerPos.x, c.position.z - playerPos.z) > CULL_DIST) {
        c.visible = false;
        continue;
      }
      c.visible = true;
      this.dummy.position.copy(c.position);
      this.dummy.rotation.set(0, c.yaw, 0);
      this.dummy.scale.setScalar(c.scale);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(vis++, this.dummy.matrix);
    }
    this.mesh.count = vis;
    this.mesh.visible = vis > 0;
    if (vis > 0) {
      this.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  public findTargetInRay(
    rayOrigin: THREE.Vector3,
    rayDir: THREE.Vector3,
    maxDist = 14.0
  ): FungiScanHit | null {
    if (!this.active) return null;
    let best: FungiScanHit | null = null;
    let bestScore = Infinity;

    for (let i = 0; i < this.clusters.length; i++) {
      const c = this.clusters[i];
      if (!c.visible) continue;
      const vx = c.position.x - rayOrigin.x;
      const vy = c.position.y + 0.14 - rayOrigin.y;
      const vz = c.position.z - rayOrigin.z;
      const fwd = vx * rayDir.x + vy * rayDir.y + vz * rayDir.z;
      if (fwd < 0.3 || fwd > maxDist) continue;
      const perp = Math.hypot(vx - rayDir.x * fwd, vy - rayDir.y * fwd, vz - rayDir.z * fwd);
      if (perp > 1.25) continue;
      const score = perp * 3.0 + fwd * 0.12;
      if (score < bestScore) {
        bestScore = score;
        best = {
          id: c.id,
          label: 'Cretaceous Polypore & Forest Fungi',
          position: c.position,
        };
      }
    }
    return best;
  }

  public dispose(): void {
    if (this.active) {
      this.scene.remove(this.mesh);
    }
    this.geo.dispose();
    this.mat.dispose();
    this.mesh.dispose();
    this.clusters = [];
  }
}
