import * as THREE from 'three';
import { RealTerrainDEM } from './RealTerrainDEM';
import { CustomRiverSystem } from './CustomRiverSystem';
import { PaleoWeatherDirector } from './PaleoWeatherDirector';
import { AssetCache } from './AssetCache';
import { RIVER_WATER_LEVEL } from './WaterEventSystem';

export type RiverFlowZone = 'dry' | 'shallow_bar' | 'mid_channel' | 'oxbow_calm';

export interface RiverFlowSample {
  /** Downstream X velocity in m/s */
  vx: number;
  /** Downstream Z velocity in m/s */
  vz: number;
  /** Flow speed magnitude in m/s */
  speed: number;
  /** Normalized downstream flow unit vector */
  dirX: number;
  dirZ: number;
  /** Water depth at (x, z) in meters (<= 0 on dry land) */
  depth: number;
  /** Current effective river water surface Y */
  waterLevel: number;
  /** Flow zone classification */
  zone: RiverFlowZone;
}

interface DriftDebrisItem {
  x: number;
  z: number;
  yaw: number;
  spin: number;
  bobPhase: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  isLog: boolean;
}

/**
 * RiverCurrentSystem.ts
 * Directional Lost Basin river flow field driven directly by CustomRiverSystem splines:
 * - Analytical downstream tangent following the meandering main river, western tributary,
 *   plunge pool outflow, and calm oxbow lagoons
 * - Strongest in mid-channel deep water & below Cascade Gorge waterfall (2.5 - 4.6 m/s),
 *   gentler across shallow gravel crossings like Great Bend Ford (0.6 - 1.3 m/s),
 *   and calm in the 2 oxbow lagoons (0.14 - 0.35 m/s)
 */
export class RiverCurrentSystem {
  public static getRiverCenterX(z: number): number {
    return CustomRiverSystem.evaluateRiverGeometry(0, z).nearestX;
  }

  public static getRiverCenterSlopeX(z: number): number {
    const g = CustomRiverSystem.evaluateRiverGeometry(0, z);
    return g.dirX / Math.max(0.15, Math.abs(g.dirZ));
  }

  public static getEffectiveWaterLevel(): number {
    const offset = PaleoWeatherDirector.currentWeather.riverLevelOffset ?? 0;
    return RIVER_WATER_LEVEL + offset;
  }

  public static getSeasonalFlowMultiplier(): number {
    const w = PaleoWeatherDirector.currentWeather;
    const rainBoost = (w.rainIntensity ?? 0) * 0.22;

    if (w.climateSource === 'live_modern') {
      return THREE.MathUtils.clamp(0.88 + rainBoost * 1.4, 0.72, 1.38);
    }

    switch (w.seasonId) {
      case 'monsoon':
        return THREE.MathUtils.clamp(1.34 + rainBoost, 1.28, 1.58);
      case 'summer':
        return THREE.MathUtils.clamp(0.60 + rainBoost * 0.7, 0.58, 0.85);
      case 'cool_wet':
        return THREE.MathUtils.clamp(0.94 + rainBoost * 0.8, 0.88, 1.15);
      case 'spring':
      default:
        return THREE.MathUtils.clamp(1.02 + rainBoost * 0.8, 0.96, 1.22);
    }
  }

  /**
   * Evaluates the continuous directional river current at world coordinates (x, z)
   * directly from CustomRiverSystem spline tangents and local water depth.
   */
  public static getRiverFlow(x: number, z: number): RiverFlowSample {
    const waterLevel = this.getEffectiveWaterLevel();
    const bedY = RealTerrainDEM.getRawHeight(x, z);
    const depth = waterLevel - bedY;

    if (depth <= 0.02) {
      return {
        vx: 0,
        vz: 0,
        speed: 0,
        dirX: 0,
        dirZ: 1,
        depth,
        waterLevel,
        zone: 'dry',
      };
    }

    const riverEval = CustomRiverSystem.evaluateRiverGeometry(x, z);
    const dirX = riverEval.dirX;
    const dirZ = riverEval.dirZ;

    const halfW = Math.max(8, riverEval.channelHalfWidth);
    const centerFactor = THREE.MathUtils.clamp(1.0 - riverEval.distToCenterline / halfW, 0.0, 1.0);

    const isOxbow = riverEval.zone === 'oxbow_lagoon';
    const isSeaBay = riverEval.zone === 'bearpaw_seaway';
    const bankCalm = THREE.MathUtils.smoothstep(1.15, 0.22, depth) * 0.44;
    const calmMask = isOxbow || isSeaBay ? 0.84 : THREE.MathUtils.clamp(bankCalm, 0.0, 0.75);

    const shallowBase = THREE.MathUtils.lerp(0.54, 1.22, THREE.MathUtils.smoothstep(depth, 0.08, 1.05));
    const deepCoreBoost =
      THREE.MathUtils.smoothstep(depth, 0.85, 2.75) * (0.48 + 0.52 * centerFactor * centerFactor) * 2.85;

    const seasonalScale = this.getSeasonalFlowMultiplier();

    let speed = (shallowBase + deepCoreBoost) * riverEval.speedFactor * seasonalScale;
    speed *= 1.0 - calmMask * 0.76;
    if (isOxbow || isSeaBay) {
      speed = THREE.MathUtils.clamp(speed, 0.14, 0.36);
    } else if (riverEval.isFord) {
      speed = THREE.MathUtils.clamp(speed, 0.45, 1.45);
    } else {
      speed = THREE.MathUtils.clamp(speed, 0.16, 5.4);
    }

    let zone: RiverFlowZone = 'mid_channel';
    if (isOxbow || isSeaBay || calmMask > 0.52) {
      zone = 'oxbow_calm';
    } else if (riverEval.isFord || depth < 1.05 || centerFactor < 0.34) {
      zone = 'shallow_bar';
    }

    return {
      vx: dirX * speed,
      vz: dirZ * speed,
      speed,
      dirX,
      dirZ,
      depth,
      waterLevel,
      zone,
    };
  }
}

export class RiverDebrisSystem {
  private scene: THREE.Scene;
  private readonly logCount = 34;
  private readonly leafCount = 56;
  private logMesh: THREE.InstancedMesh;
  private leafMesh: THREE.InstancedMesh;
  private items: DriftDebrisItem[] = [];
  private readonly dummy = new THREE.Object3D();
  private elapsed = 0;

  constructor(scene: THREE.Scene) {
    this.scene = scene;

    const logGeo = new THREE.BoxGeometry(0.18, 0.14, 1.45);
    const logMat = AssetCache.getPixelPaintMaterial('#6b4f35', 0.86, 0.03);
    this.logMesh = new THREE.InstancedMesh(logGeo, logMat, this.logCount);
    this.logMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.logMesh.frustumCulled = false;

    const leafGeo = new THREE.BoxGeometry(0.20, 0.03, 0.24);
    const leafMat = AssetCache.getPixelPaintMaterial('#c99438', 0.76, 0.02);
    this.leafMesh = new THREE.InstancedMesh(leafGeo, leafMat, this.leafCount);
    this.leafMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.leafMesh.frustumCulled = false;

    const logTints = [
      new THREE.Color('#7a5b3e'),
      new THREE.Color('#5c432d'),
      new THREE.Color('#8c6d4d'),
      new THREE.Color('#4f3b2a'),
    ];
    const leafTints = [
      new THREE.Color('#6f8f3c'),
      new THREE.Color('#c7973c'),
      new THREE.Color('#8ba64b'),
      new THREE.Color('#d28955'),
    ];

    for (let i = 0; i < this.logCount; i++) {
      this.logMesh.setColorAt(i, logTints[i % logTints.length]);
      this.items.push(this.createDebrisItem(true, 100, 0));
    }
    for (let i = 0; i < this.leafCount; i++) {
      this.leafMesh.setColorAt(i, leafTints[i % leafTints.length]);
      this.items.push(this.createDebrisItem(false, 100, 0));
    }

    if (this.logMesh.instanceColor) this.logMesh.instanceColor.needsUpdate = true;
    if (this.leafMesh.instanceColor) this.leafMesh.instanceColor.needsUpdate = true;

    this.scene.add(this.logMesh);
    this.scene.add(this.leafMesh);
  }

  private createDebrisItem(isLog: boolean, anchorX: number, anchorZ = 0): DriftDebrisItem {
    const guide = CustomRiverSystem.evaluateRiverGeometry(anchorX, anchorZ);
    const along = (Math.random() - 0.5) * 180;
    const across = (Math.random() - 0.5) * Math.max(18, guide.channelHalfWidth * 1.4);
    const perpX = guide.dirZ;
    const perpZ = -guide.dirX;
    const x = guide.nearestX + guide.dirX * along + perpX * across;
    const z = guide.nearestZ + guide.dirZ * along + perpZ * across;
    const yaw = Math.atan2(guide.dirX, guide.dirZ) + (Math.random() - 0.5) * (isLog ? 0.55 : Math.PI * 2);

    return {
      x,
      z,
      yaw,
      spin: (Math.random() - 0.5) * (isLog ? 0.22 : 0.75),
      bobPhase: Math.random() * Math.PI * 2,
      scaleX: isLog ? 0.65 + Math.random() * 0.75 : 0.7 + Math.random() * 0.9,
      scaleY: isLog ? 0.7 + Math.random() * 0.6 : 1.0,
      scaleZ: isLog ? 0.55 + Math.random() * 1.15 : 0.7 + Math.random() * 0.9,
      isLog,
    };
  }

  private respawnUpstream(item: DriftDebrisItem, anchorX: number, anchorZ: number) {
    const guide = CustomRiverSystem.evaluateRiverGeometry(anchorX, anchorZ);
    const upDist = 55 + Math.random() * 55;
    const across = (Math.random() - 0.5) * Math.max(16, guide.channelHalfWidth * 1.3);
    const perpX = guide.dirZ;
    const perpZ = -guide.dirX;
    item.x = guide.nearestX - guide.dirX * upDist + perpX * across;
    item.z = guide.nearestZ - guide.dirZ * upDist + perpZ * across;
    item.yaw = Math.atan2(guide.dirX, guide.dirZ) + (Math.random() - 0.5) * (item.isLog ? 0.45 : Math.PI * 2);
  }

  public update(delta: number, playerPos: THREE.Vector3) {
    const dt = Math.min(delta, 0.05);
    this.elapsed += dt;

    let logIdx = 0;
    let leafIdx = 0;

    for (let i = 0; i < this.items.length; i++) {
      const item = this.items[i];
      const flow = RiverCurrentSystem.getRiverFlow(item.x, item.z);
      const distPlayer = Math.hypot(item.x - playerPos.x, item.z - playerPos.z);

      if (flow.depth < 0.14 || distPlayer > 165) {
        this.respawnUpstream(item, playerPos.x, playerPos.z);
      } else {
        // Drift directly downstream at the exact RiverCurrentSystem flow velocity!
        const drag = item.isLog ? 0.88 : 1.02;
        item.x += flow.vx * drag * dt;
        item.z += flow.vz * drag * dt;

        // Driftwood aligns naturally along stream lines with gentle eddy wobble
        if (item.isLog) {
          const targetYaw = Math.atan2(flow.dirX, flow.dirZ) + Math.sin(this.elapsed * 0.9 + item.bobPhase) * 0.24;
          let diff = targetYaw - item.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          item.yaw += diff * Math.min(1, dt * 1.4);
        } else {
          item.yaw += item.spin * dt;
        }
      }

      const freshFlow = RiverCurrentSystem.getRiverFlow(item.x, item.z);
      const visible = freshFlow.depth >= 0.14;
      const bob = Math.sin(this.elapsed * (item.isLog ? 2.6 : 3.8) + item.bobPhase) * (item.isLog ? 0.032 : 0.018);

      if (visible) {
        this.dummy.position.set(
          item.x,
          freshFlow.waterLevel + (item.isLog ? -0.015 : 0.025) + bob,
          item.z
        );
        this.dummy.rotation.set(
          Math.sin(this.elapsed * 2.1 + item.bobPhase) * (item.isLog ? 0.06 : 0.04),
          item.yaw,
          Math.cos(this.elapsed * 1.9 + item.bobPhase) * (item.isLog ? 0.08 : 0.04)
        );
        this.dummy.scale.set(item.scaleX, item.scaleY, item.scaleZ);
      } else {
        this.dummy.position.set(0, -999, 0);
        this.dummy.scale.set(0.001, 0.001, 0.001);
      }
      this.dummy.updateMatrix();

      if (item.isLog) {
        this.logMesh.setMatrixAt(logIdx++, this.dummy.matrix);
      } else {
        this.leafMesh.setMatrixAt(leafIdx++, this.dummy.matrix);
      }
    }

    this.logMesh.instanceMatrix.needsUpdate = true;
    this.leafMesh.instanceMatrix.needsUpdate = true;
  }

  public dispose() {
    this.scene.remove(this.logMesh);
    this.scene.remove(this.leafMesh);
    this.logMesh.geometry.dispose();
    this.leafMesh.geometry.dispose();
  }
}
