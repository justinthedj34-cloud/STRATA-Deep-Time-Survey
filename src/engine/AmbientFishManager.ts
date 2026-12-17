import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RealTerrainDEM } from './RealTerrainDEM';
import { AquaticBoundaryAI } from './AquaticBoundaryAI';
import { PrehistoricFishSpeciesId } from './FishingLootTable';

interface AmbientFishAgent {
  speciesId: PrehistoricFishSpeciesId;
  x: number;
  y: number;
  z: number;
  heading: number;
  speed: number;
  turnPhase: number;
  turnSpeed: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  depthOffset: number;
  active: boolean;
}

const MAX_AMBIENT_FISH = 44;

const SPECIES_COLOR_HEX: Record<PrehistoricFishSpeciesId, number> = {
  metaceratodus: 0x738644, // olive-bronze billabong lungfish
  belonostomus: 0x6ba5c4,  // silver-blue coastal needle-gar
  flindersichthys: 0x2f6d8f, // metallic Queensland blue predator
  koonwarria: 0xb7ab6e,    // silver-gold polar stream fish
  pachyrhizodus: 0x5589a4, // reef silver-teal
  cooyoo: 0x3b718f,
  australopachycormus: 0x2a617a,
  gosfordia: 0x6c7c48,
};

/**
 * Renders ambient swimming prehistoric fish around waterways via ONE single THREE.InstancedMesh
 * with castShadow = false and zero per-frame heap allocations.
 */
export class AmbientFishManager {
  private scene: THREE.Scene;
  private instancedMesh: THREE.InstancedMesh;
  private geometry: THREE.BufferGeometry;
  private material: THREE.MeshStandardMaterial;
  private agents: AmbientFishAgent[] = [];

  private readonly dummy = new THREE.Object3D();
  private readonly scratchColor = new THREE.Color();
  private respawnCheckAccum = 0;

  constructor(scene: THREE.Scene) {
    this.scene = scene;

    // Build single fused fish silhouette (fusiform body + dorsal fin + tail fin) facing +Z
    const body = new THREE.BoxGeometry(0.18, 0.24, 0.68);
    const dorsal = new THREE.BoxGeometry(0.04, 0.14, 0.20);
    dorsal.translate(0, 0.15, -0.06);
    const tail = new THREE.BoxGeometry(0.05, 0.26, 0.24);
    tail.translate(0, 0.0, -0.44);
    const snout = new THREE.BoxGeometry(0.12, 0.15, 0.22);
    snout.translate(0, 0.0, 0.41);

    const merged = mergeGeometries([body, dorsal, tail, snout], false);
    body.dispose();
    dorsal.dispose();
    tail.dispose();
    snout.dispose();

    this.geometry = merged || new THREE.BoxGeometry(0.18, 0.24, 0.72);
    this.material = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.42,
      metalness: 0.18,
    });

    this.instancedMesh = new THREE.InstancedMesh(this.geometry, this.material, MAX_AMBIENT_FISH);
    this.instancedMesh.name = 'AmbientPrehistoricFish_Instanced';
    this.instancedMesh.castShadow = false;
    this.instancedMesh.receiveShadow = false;
    this.instancedMesh.frustumCulled = false;

    const paletteCycle: PrehistoricFishSpeciesId[] = [
      'metaceratodus',
      'belonostomus',
      'koonwarria',
      'flindersichthys',
      'pachyrhizodus',
    ];

    for (let i = 0; i < MAX_AMBIENT_FISH; i++) {
      const speciesId = paletteCycle[i % paletteCycle.length];
      const baseScale =
        speciesId === 'flindersichthys'
          ? 1.35
          : speciesId === 'metaceratodus'
            ? 1.05
            : speciesId === 'belonostomus'
              ? 0.92
              : 0.72;
      const sx = baseScale * (speciesId === 'belonostomus' ? 0.78 : 1.0);
      const sy = baseScale * (speciesId === 'belonostomus' ? 0.78 : 1.0);
      const sz = baseScale * (speciesId === 'belonostomus' ? 1.35 : 1.0);

      this.agents.push({
        speciesId,
        x: 0,
        y: -999,
        z: 0,
        heading: Math.random() * Math.PI * 2,
        speed: 0.85 + Math.random() * 0.95,
        turnPhase: Math.random() * Math.PI * 2,
        turnSpeed: 0.6 + Math.random() * 0.8,
        scaleX: sx,
        scaleY: sy,
        scaleZ: sz,
        depthOffset: 0.25 + Math.random() * 0.85,
        active: false,
      });

      this.scratchColor.setHex(SPECIES_COLOR_HEX[speciesId] || 0x5589a4);
      this.instancedMesh.setColorAt(i, this.scratchColor);
      this.dummy.position.set(0, -999, 0);
      this.dummy.scale.set(0.001, 0.001, 0.001);
      this.dummy.updateMatrix();
      this.instancedMesh.setMatrixAt(i, this.dummy.matrix);
    }
    if (this.instancedMesh.instanceColor) {
      this.instancedMesh.instanceColor.needsUpdate = true;
    }
    this.instancedMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.instancedMesh);
  }

  public update(dt: number, time: number, playerX: number, playerZ: number, activityMult = 1.0): void {
    const safeDt = Math.min(dt, 0.05);
    this.respawnCheckAccum += safeDt;
    const doPlacementSweep = this.respawnCheckAccum >= 0.45;
    if (doPlacementSweep) {
      this.respawnCheckAccum = 0;
    }

    for (let i = 0; i < MAX_AMBIENT_FISH; i++) {
      const a = this.agents[i];
      const distSq = (a.x - playerX) * (a.x - playerX) + (a.z - playerZ) * (a.z - playerZ);

      if (!a.active || distSq > 95 * 95) {
        if (doPlacementSweep) {
          // Sample up to 2 candidate water spots around player
          for (let attempt = 0; attempt < 2; attempt++) {
            const ang = Math.random() * Math.PI * 2;
            const r = 10 + Math.random() * 68;
            const tx = playerX + Math.cos(ang) * r;
            const tz = playerZ + Math.sin(ang) * r;
            const bedY = RealTerrainDEM.getTerrainHeight(tx, tz);
            const waterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(tx, tz);
            const depth = waterY - bedY;
            if (depth >= 0.55) {
              a.x = tx;
              a.z = tz;
              a.depthOffset = Math.min(depth - 0.22, 0.25 + Math.random() * Math.min(1.6, depth * 0.6));
              a.y = waterY - Math.max(0.20, a.depthOffset);
              a.heading = Math.random() * Math.PI * 2;
              a.active = true;
              break;
            }
          }
        }
        if (!a.active) {
          this.dummy.position.set(0, -999, 0);
          this.dummy.scale.set(0.001, 0.001, 0.001);
          this.dummy.updateMatrix();
          this.instancedMesh.setMatrixAt(i, this.dummy.matrix);
          continue;
        }
      }

      // Gently cruise forward & steer away from shallow shore
      a.heading += Math.sin(time * a.turnSpeed + a.turnPhase) * safeDt * 0.75;
      const moveStep = a.speed * activityMult * safeDt;
      const nx = a.x + Math.sin(a.heading) * moveStep;
      const nz = a.z + Math.cos(a.heading) * moveStep;
      const nextBedY = RealTerrainDEM.getTerrainHeight(nx, nz);
      const nextWaterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(nx, nz);
      const nextDepth = nextWaterY - nextBedY;

      if (nextDepth >= 0.45) {
        a.x = nx;
        a.z = nz;
        const maxSubmerge = Math.max(0.22, nextDepth - 0.18);
        const targetDepth = Math.min(maxSubmerge, a.depthOffset);
        const bob = Math.sin(time * 2.1 + a.turnPhase) * 0.05;
        a.y = THREE.MathUtils.lerp(a.y, nextWaterY - targetDepth + bob, Math.min(1, safeDt * 4.0));
      } else {
        // Turn cleanly back into deeper water
        a.heading += Math.PI * 0.75 + (i % 2 === 0 ? 0.35 : -0.35);
      }

      const yawWiggle = Math.sin(time * (6.2 * activityMult) + i) * 0.09;
      this.dummy.position.set(a.x, a.y, a.z);
      this.dummy.rotation.set(0, a.heading + yawWiggle, 0);
      this.dummy.scale.set(a.scaleX, a.scaleY, a.scaleZ);
      this.dummy.updateMatrix();
      this.instancedMesh.setMatrixAt(i, this.dummy.matrix);
    }

    this.instancedMesh.instanceMatrix.needsUpdate = true;
  }

  public dispose(): void {
    this.scene.remove(this.instancedMesh);
    this.geometry.dispose();
    this.material.dispose();
  }
}
