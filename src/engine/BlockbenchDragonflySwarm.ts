import * as THREE from 'three';
import { AssetCache } from './AssetCache';
import { CustomRiverSystem, VALLEY_WATER_Y } from './CustomRiverSystem';
import { RealTerrainDEM } from './RealTerrainDEM';
import { getEffectiveWaterLevel } from './AquaticBoundaryAI';
import { getActiveRegion } from './PermianCutlerBiome';
import { classifyAlbertaStrataEra } from './AlbertaCanyonBiome';
import { getZealandiaSlice } from './ZealandiaBiome';
import { buildMergedVertexColoredBoxes } from './RigOptimizationUtils';

export interface DragonflyEntity {
  id: string;
  swarmId: number;
  root: THREE.Group;
  anchor: THREE.Vector3;
  position: THREE.Vector3;
  heading: number;
  speed: number;
  phase: number;
  hoverTimer: number;
  caught: boolean;
  respawnTimer: number;
  visible: boolean;
}

const MAX_DRAGONFLIES = 48;

/**
 * BlockbenchDragonflySwarm.ts
 * Strict Blockbench (THREE.BoxGeometry ONLY + NearestFilter pixel textures)
 * swarming manager for Cordualadensa acorni (First Canadian Cretaceous Dragonfly, ~75 Ma).
 *
 * Batched into ONLY 2 InstancedMesh draw calls total (1 vertex-colored body InstancedMesh +
 * 1 fluttering 4-wing InstancedMesh) instead of 220-360 individual cuboid meshes!
 */
export class BlockbenchDragonflySwarmManager {
  private scene: THREE.Scene;
  private entities: Map<string, DragonflyEntity> = new Map();
  private entityList: DragonflyEntity[] = [];
  private swarmAnchors: { id: number; pos: THREE.Vector3 }[] = [];
  private nextId = 1;

  private bodyGeo: THREE.BufferGeometry;
  private bodyMat: THREE.MeshStandardMaterial;
  private bodyInstancedMesh: THREE.InstancedMesh;

  private wingGeo: THREE.BoxGeometry;
  private wingMat: THREE.MeshStandardMaterial;
  private wingInstancedMesh: THREE.InstancedMesh;

  private readonly bodyDummy = new THREE.Object3D();
  private readonly wingLocalDummy = new THREE.Object3D();
  private readonly wingWorldMat = new THREE.Matrix4();
  private readonly zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);

  constructor(scene: THREE.Scene) {
    this.scene = scene;

    // 1. Merged vertex-colored Blockbench dragonfly body (thorax + head + 2 amber eyes + 2-segment abdomen)
    this.bodyGeo = buildMergedVertexColoredBoxes([
      { size: [0.036, 0.034, 0.052], pos: [0, 0, 0], colorHex: '#168aad' },
      { size: [0.042, 0.03, 0.024], pos: [0, 0.004, 0.036], colorHex: '#023e8a' },
      { size: [0.018, 0.026, 0.022], pos: [-0.02, 0.006, 0.038], colorHex: '#ffb703' },
      { size: [0.018, 0.026, 0.022], pos: [0.02, 0.006, 0.038], colorHex: '#ffb703' },
      { size: [0.018, 0.018, 0.068], pos: [0, -0.002, -0.058], colorHex: '#168aad' },
      { size: [0.014, 0.014, 0.066], pos: [0, -0.003, -0.122], colorHex: '#023e8a' },
    ]);
    this.bodyMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.36,
      metalness: 0.22,
    });

    this.bodyInstancedMesh = new THREE.InstancedMesh(this.bodyGeo, this.bodyMat, MAX_DRAGONFLIES);
    this.bodyInstancedMesh.name = 'DragonflySwarmBodies_Instanced';
    this.bodyInstancedMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.bodyInstancedMesh.frustumCulled = false;
    this.bodyInstancedMesh.castShadow = false;
    this.bodyInstancedMesh.receiveShadow = false;
    this.bodyInstancedMesh.count = 0;

    // 2. Shared Blockbench wing blade (4 wing instances per active dragonfly = 1 draw call!)
    this.wingGeo = new THREE.BoxGeometry(0.112, 0.004, 0.032);
    this.wingMat = AssetCache.getDragonflyWingMaterial();
    this.wingInstancedMesh = new THREE.InstancedMesh(this.wingGeo, this.wingMat, MAX_DRAGONFLIES * 4);
    this.wingInstancedMesh.name = 'DragonflySwarmWings_Instanced';
    this.wingInstancedMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.wingInstancedMesh.frustumCulled = false;
    this.wingInstancedMesh.castShadow = false;
    this.wingInstancedMesh.receiveShadow = false;
    this.wingInstancedMesh.count = 0;

    const activeRegion = getActiveRegion();
    if (activeRegion === 'lost_basin') {
      this.scene.add(this.bodyInstancedMesh);
      this.scene.add(this.wingInstancedMesh);
      this.seedRiverbankSwarms();
    } else if (activeRegion === 'zealandia' && getZealandiaSlice() === 'nc_reemergence_30ma') {
      this.scene.add(this.bodyInstancedMesh);
      this.scene.add(this.wingInstancedMesh);
      this.seedNewCaledoniaForestSwarms();
    } else if (activeRegion === 'triassic_hawkesbury') {
      this.scene.add(this.bodyInstancedMesh);
      this.scene.add(this.wingInstancedMesh);
      this.seedTriassicHawkesburySwarms();
    }
  }

  private seedRiverbankSwarms() {
    const probeSpots: [number, number][] = [
      [48, -148],
      [74, -84],
      [-58, -126],
      [-118, -268],
      [126, -34],
    ];

    let swarmId = 1;
    for (const [px, pz] of probeSpots) {
      const river = CustomRiverSystem.evaluateRiverGeometry(px, pz);
      const ax = river.nearestX + (Math.random() - 0.5) * 4.0;
      const az = river.nearestZ + (Math.random() - 0.5) * 4.0;
      const dem = RealTerrainDEM.sampleTerrain(ax, az);
      const ay = Math.max(dem.y, VALLEY_WATER_Y) + 1.05;
      const anchor = new THREE.Vector3(ax, ay, az);
      this.swarmAnchors.push({ id: swarmId, pos: anchor });

      const count = 4 + (swarmId % 2);
      for (let i = 0; i < count; i++) {
        this.spawnInSwarm(swarmId, anchor);
      }
      swarmId++;
    }
  }

  private seedNewCaledoniaForestSwarms() {
    const probeSpots: [number, number][] = [
      [26, -24],
      [-48, 32],
      [68, 44],
      [-74, -56],
      [112, -98],
      [-120, 88],
    ];
    let swarmId = 1;
    for (const [px, pz] of probeSpots) {
      const dem = RealTerrainDEM.sampleTerrain(px, pz);
      const ay = Math.max(dem.y, VALLEY_WATER_Y) + 1.35;
      const anchor = new THREE.Vector3(px, ay, pz);
      this.swarmAnchors.push({ id: swarmId, pos: anchor });
      const count = 5 + (swarmId % 2);
      for (let i = 0; i < count; i++) {
        this.spawnInSwarm(swarmId, anchor);
      }
      swarmId++;
    }
  }

  private seedTriassicHawkesburySwarms() {
    const probeSpots: [number, number][] = [
      [18, -16],
      [-24, 22],
      [42, 34],
      [-46, -32],
      [78, -54],
      [-84, 64],
    ];
    let swarmId = 1;
    for (const [px, pz] of probeSpots) {
      const dem = RealTerrainDEM.sampleTerrain(px, pz);
      const waterY = getEffectiveWaterLevel(px, pz);
      const ay = Math.max(dem.y, waterY) + 1.15;
      const anchor = new THREE.Vector3(px, ay, pz);
      this.swarmAnchors.push({ id: swarmId, pos: anchor });
      const count = 5 + (swarmId % 2);
      for (let i = 0; i < count; i++) {
        this.spawnInSwarm(swarmId, anchor);
      }
      swarmId++;
    }
  }

  private spawnInSwarm(swarmId: number, anchor: THREE.Vector3) {
    if (this.entityList.length >= MAX_DRAGONFLIES) return;
    const id = `df_${this.nextId++}`;
    const ang = Math.random() * Math.PI * 2;
    const rad = 1.0 + Math.random() * 5.0;
    const pos = new THREE.Vector3(
      anchor.x + Math.cos(ang) * rad,
      anchor.y + (Math.random() - 0.3) * 0.85,
      anchor.z + Math.sin(ang) * rad
    );
    const heading = Math.random() * Math.PI * 2;
    const dummyRoot = new THREE.Group();
    dummyRoot.position.copy(pos);
    dummyRoot.rotation.y = heading;

    const entity: DragonflyEntity = {
      id,
      swarmId,
      root: dummyRoot,
      anchor: anchor.clone(),
      position: pos,
      heading,
      speed: 2.8 + Math.random() * 1.8,
      phase: Math.random() * Math.PI * 2,
      hoverTimer: Math.random() * 1.8,
      caught: false,
      respawnTimer: 0,
      visible: true,
    };
    this.entities.set(id, entity);
    this.entityList.push(entity);
  }

  public update(delta: number, playerPos: THREE.Vector3) {
    const activeRegion = getActiveRegion();
    const isNewCaledoniaUplift =
      activeRegion === 'zealandia' && getZealandiaSlice() === 'nc_reemergence_30ma';
    const isTriassicHawkesbury = activeRegion === 'triassic_hawkesbury';
    if (activeRegion !== 'lost_basin' && !isNewCaledoniaUplift && !isTriassicHawkesbury) return;
    if (this.entityList.length === 0) return;

    const dt = Math.min(delta, 0.05);
    const now = performance.now() * 0.001;

    if (isNewCaledoniaUplift || isTriassicHawkesbury) {
      for (const swarm of this.swarmAnchors) {
        if (swarm.pos.distanceTo(playerPos) > 125) {
          const nx = playerPos.x + (Math.random() - 0.5) * 48;
          const nz = playerPos.z + (Math.random() - 0.5) * 48;
          const d = RealTerrainDEM.sampleTerrain(nx, nz);
          const waterY = isTriassicHawkesbury ? getEffectiveWaterLevel(nx, nz) : VALLEY_WATER_Y;
          if (!isTriassicHawkesbury ? d.y > waterY + 0.8 : d.y >= waterY - 0.2 && d.y < waterY + 6.5) {
            swarm.pos.set(nx, Math.max(d.y, waterY) + 1.15, nz);
            for (const df of this.entityList) {
              if (df.swarmId === swarm.id) {
                df.anchor.copy(swarm.pos);
                df.position.set(
                  swarm.pos.x + (Math.random() - 0.5) * 5.0,
                  swarm.pos.y + Math.random() * 0.8,
                  swarm.pos.z + (Math.random() - 0.5) * 5.0
                );
              }
            }
          }
        }
      }
    } else {
      const playerDem = RealTerrainDEM.sampleTerrain(playerPos.x, playerPos.z);
      const playerEra = classifyAlbertaStrataEra(playerPos.x, playerPos.z, playerDem.elevationASL);
      if (playerEra === 'oldman' || playerEra === 'dinosaur_park') {
        for (const swarm of this.swarmAnchors) {
          if (swarm.pos.distanceTo(playerPos) > 155) {
            const river = CustomRiverSystem.evaluateRiverGeometry(
              playerPos.x + (Math.random() - 0.5) * 44,
              playerPos.z + (Math.random() - 0.5) * 44
            );
            if (river.distToWaterEdge < 65) {
              const nx = river.nearestX + (Math.random() - 0.5) * 5.0;
              const nz = river.nearestZ + (Math.random() - 0.5) * 5.0;
              const d = RealTerrainDEM.sampleTerrain(nx, nz);
              swarm.pos.set(nx, Math.max(d.y, VALLEY_WATER_Y) + 1.05, nz);
              for (const df of this.entityList) {
                if (df.swarmId === swarm.id) {
                  df.anchor.copy(swarm.pos);
                  df.position.set(
                    swarm.pos.x + (Math.random() - 0.5) * 4.5,
                    swarm.pos.y + Math.random() * 0.6,
                    swarm.pos.z + (Math.random() - 0.5) * 4.5
                  );
                }
              }
            }
          }
        }
      }
    }

    let visibleCount = 0;
    const wingSpecs: Array<[number, number, number, number, number, number]> = [
      // [xPivot, yPivot, zPivot, halfSpan, scaleX, isHind]
      [-0.016, 0.016, 0.012, -0.057, 1.0, 0],
      [0.016, 0.016, 0.012, 0.057, 1.0, 0],
      [-0.016, 0.014, -0.012, -0.051, 0.9, 1],
      [0.016, 0.014, -0.012, 0.051, 0.9, 1],
    ];

    for (let idx = 0; idx < this.entityList.length; idx++) {
      const df = this.entityList[idx];
      if (df.caught) {
        df.respawnTimer -= dt;
        if (df.respawnTimer <= 0) {
          df.caught = false;
          df.visible = true;
          df.position.set(
            df.anchor.x + (Math.random() - 0.5) * 4.5,
            df.anchor.y + Math.random() * 0.6,
            df.anchor.z + (Math.random() - 0.5) * 4.5
          );
        } else {
          df.visible = false;
          df.root.visible = false;
          continue;
        }
      }

      const dPlayer = Math.hypot(df.position.x - playerPos.x, df.position.z - playerPos.z);
      if (dPlayer > 85) {
        df.visible = false;
        df.root.visible = false;
        continue;
      }
      df.visible = true;
      df.root.visible = true;

      df.hoverTimer -= dt;
      if (df.hoverTimer <= 0) {
        df.hoverTimer = 0.45 + Math.random() * 1.1;
        const dx = df.anchor.x - df.position.x;
        const dz = df.anchor.z - df.position.z;
        const distAnchor = Math.hypot(dx, dz);
        if (distAnchor > 6.5) {
          df.heading = Math.atan2(dx, dz) + (Math.random() - 0.5) * 0.7;
        } else {
          df.heading += (Math.random() - 0.5) * 2.2;
        }
        df.speed = Math.random() < 0.35 ? 0.35 : 2.6 + Math.random() * 2.4;
      }

      df.position.x += Math.sin(df.heading) * df.speed * dt;
      df.position.z += Math.cos(df.heading) * df.speed * dt;

      const localWaterY = isTriassicHawkesbury
        ? getEffectiveWaterLevel(df.position.x, df.position.z)
        : VALLEY_WATER_Y;
      const groundY = Math.max(RealTerrainDEM.getTerrainHeight(df.position.x, df.position.z), localWaterY);
      const targetY = groundY + 0.65 + Math.sin(now * 2.4 + df.phase) * 0.42;
      df.position.y = THREE.MathUtils.damp(df.position.y, targetY, 6.0, dt);

      const pitchX = THREE.MathUtils.clamp((df.speed - 1.2) * 0.06, -0.05, 0.16);
      df.root.position.copy(df.position);
      df.root.rotation.set(pitchX, df.heading, 0);

      this.bodyDummy.position.copy(df.position);
      this.bodyDummy.rotation.set(pitchX, df.heading, 0);
      this.bodyDummy.scale.set(1, 1, 1);
      this.bodyDummy.updateMatrix();
      this.bodyInstancedMesh.setMatrixAt(visibleCount, this.bodyDummy.matrix);

      const flapF = Math.sin(now * 44.0 + df.phase) * 0.48;
      const flapH = Math.sin(now * 44.0 + df.phase + 1.15) * 0.44;
      for (let w = 0; w < 4; w++) {
        const [xP, yP, zP, halfSpan, scX, isHind] = wingSpecs[w];
        const flap = isHind ? flapH : flapF;
        const sign = halfSpan < 0 ? 1 : -1;
        const rz = flap * sign;
        const cosR = Math.cos(rz);
        const sinR = Math.sin(rz);
        // Position wing plate offset around pivot in dragonfly local space
        this.wingLocalDummy.position.set(xP + halfSpan * cosR, yP + halfSpan * sinR, zP - 0.004);
        this.wingLocalDummy.rotation.set(0, 0, rz);
        this.wingLocalDummy.scale.set(scX, 1, isHind ? 1.12 : 1.0);
        this.wingLocalDummy.updateMatrix();
        this.wingWorldMat.multiplyMatrices(this.bodyDummy.matrix, this.wingLocalDummy.matrix);
        this.wingInstancedMesh.setMatrixAt(visibleCount * 4 + w, this.wingWorldMat);
      }

      visibleCount++;
    }

    // Hide any trailing slots cleanly
    this.bodyInstancedMesh.count = visibleCount;
    this.wingInstancedMesh.count = visibleCount * 4;
    this.bodyInstancedMesh.visible = visibleCount > 0;
    this.wingInstancedMesh.visible = visibleCount > 0;
    if (visibleCount > 0) {
      this.bodyInstancedMesh.instanceMatrix.needsUpdate = true;
      this.wingInstancedMesh.instanceMatrix.needsUpdate = true;
    } else {
      this.bodyInstancedMesh.setMatrixAt(0, this.zeroMat);
    }
  }

  public findNearestActive(x: number, z: number, maxRange: number): DragonflyEntity | null {
    let best: DragonflyEntity | null = null;
    let bestD = maxRange;
    for (const df of this.entityList) {
      if (df.caught) continue;
      const d = Math.hypot(df.position.x - x, df.position.z - z);
      if (d < bestD) {
        bestD = d;
        best = df;
      }
    }
    return best;
  }

  public catchDragonfly(id: string): boolean {
    const df = this.entities.get(id);
    if (!df || df.caught) return false;
    df.caught = true;
    df.respawnTimer = 18.0;
    df.visible = false;
    df.root.visible = false;
    return true;
  }

  public findTargetInRay(
    rayOrigin: THREE.Vector3,
    rayDir: THREE.Vector3,
    maxDist = 18.0
  ): DragonflyEntity | null {
    let best: DragonflyEntity | null = null;
    let bestScore = Infinity;
    for (const df of this.entityList) {
      if (df.caught || !df.visible) continue;
      const vx = df.position.x - rayOrigin.x;
      const vy = df.position.y - rayOrigin.y;
      const vz = df.position.z - rayOrigin.z;
      const fwdDot = vx * rayDir.x + vy * rayDir.y + vz * rayDir.z;
      if (fwdDot < 0.3 || fwdDot > maxDist) continue;
      const perp = Math.hypot(
        vx - rayDir.x * fwdDot,
        vy - rayDir.y * fwdDot,
        vz - rayDir.z * fwdDot
      );
      if (perp > 1.35) continue;
      const score = perp * 3.5 + fwdDot * 0.1;
      if (score < bestScore) {
        bestScore = score;
        best = df;
      }
    }
    return best;
  }

  public dispose() {
    this.scene.remove(this.bodyInstancedMesh);
    this.scene.remove(this.wingInstancedMesh);
    this.bodyGeo.dispose();
    this.bodyMat.dispose();
    this.bodyInstancedMesh.dispose();
    this.wingGeo.dispose();
    this.wingInstancedMesh.dispose();
    this.entities.clear();
    this.entityList = [];
    this.swarmAnchors = [];
  }
}
