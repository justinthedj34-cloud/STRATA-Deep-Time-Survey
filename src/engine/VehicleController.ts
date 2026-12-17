import * as THREE from 'three';
import { RealTerrainDEM } from './RealTerrainDEM';
import { AquaticBoundaryAI } from './AquaticBoundaryAI';

const getEffectiveWaterLevel = (x: number, z: number): number =>
  AquaticBoundaryAI.getEffectiveWaterLevelAt(x, z);
import { AssetCache } from './AssetCache';
import { CollisionSystem } from './CollisionSystem';
import { getActiveRegion } from './PermianCutlerBiome';
import { VALLEY_WATER_Y } from './CustomRiverSystem';
import { BetaFeatureManager } from './BetaFeatures';
import type { SavedVehiclePose } from './SaveManager';
import { bakeStaticGroupToAtlasMesh } from './RigOptimizationUtils';
import { evaluateLocalHeightSpread, findSafeVehicleParkingSpot } from './SafeSpawnSystem';

export type VehicleType = 'dirtbike' | 'rover_4x4' | 'bush_helicopter' | 'expedition_skiff' | 'bush_plane';

export interface VehicleEntity {
  id: string;
  type: VehicleType;
  name: string;
  rootGroup: THREE.Group;
  seatSocket: THREE.Group;
  gunnerSeatSocket?: THREE.Group;
  position: THREE.Vector3;
  rotation: THREE.Euler;
  velocity: THREE.Vector3;
  speedKmh: number;
  signedSpeedMs: number;
  steerInput: number;
  isTurbo: boolean;
  isHandbraking: boolean;
  engineRpm: number;
  isEngineOn: boolean;
  needsRepair: boolean;
  durability: number;
  isAnchored?: boolean;
  mooredPostId?: string | null;
  throttleLevel?: number;
  isAirborne?: boolean;
  headlight?: THREE.SpotLight;
  mainRotor?: THREE.Object3D;
  tailRotor?: THREE.Object3D;
  propeller?: THREE.Object3D;
  anchorCube?: THREE.Object3D;
  handlebars?: THREE.Object3D;
  steeringWheel?: THREE.Object3D;
  frontWheelPivots?: THREE.Object3D[];
  wheels: THREE.Object3D[];
  wheelRadius: number;
  /** Exact vertical offset (-localBox.min.y) so tires/skids sit flush on terrain with ZERO floating gap */
  groundOffsetY: number;
}

export interface VehicleUpdateResult {
  activePos?: THREE.Vector3;
  activeRotY?: number;
  steerInput: number;
  signedSpeedMs: number;
  speedKmh: number;
  vehicleType?: VehicleType;
}

/**
 * VehicleController
 * Manages 3 drivable/flyable vehicles (Trail Dirtbike, 4x4 Expedition Rover, Bush Helicopter)
 * modeled 100% in STRICT Blockbench cuboid style (BoxGeometry ONLY + NearestFilter pixel paint).
 * ZERO CylinderGeometry, SphereGeometry, CapsuleGeometry, or TorusGeometry!
 *
 * Coordinate Convention:
 * - Local +Z is vehicle FORWARD (headlights, hood, front wheel).
 * - Local -Z is vehicle REAR (tailgate, rear bumper, exhaust).
 * - Local +X is vehicle LEFT (North American LHD driver side).
 * - World forward vector = (Math.sin(rotation.y), 0, Math.cos(rotation.y)).
 */
export class VehicleController {
  private scene: THREE.Scene;
  public vehicles: Map<string, VehicleEntity> = new Map();
  public currentVehicleId: string | null = null;
  private ownedMaterials: THREE.Material[] = [];
  private campCenter = { x: 0, z: 0 };
  private spawnForward = { x: 0.435, z: -0.9 };
  private readonly _stepDirScratch = { dx: 0, dz: 0 };

  constructor(
    scene: THREE.Scene,
    campCenter: { x: number; z: number } = { x: 0, z: 0 },
    spawnForward: { x: number; z: number } = { x: 0.435, z: -0.9 }
  ) {
    this.scene = scene;
    this.campCenter = { x: campCenter.x, z: campCenter.z };
    const fl = Math.hypot(spawnForward.x, spawnForward.z) || 1;
    this.spawnForward = { x: spawnForward.x / fl, z: spawnForward.z / fl };
    this.buildWorldVehicles();
  }

  /**
   * Measures exact local Box3 minimum Y of a newly constructed vehicle group (tires / skids / landing gear)
   * so placing rootGroup.position.y = groundY + groundOffsetY seats tires flush on the ground with zero gap!
   */
  private computeVehicleGroundOffset(root: THREE.Group): number {
    const prevPos = root.position.clone();
    const prevRot = root.rotation.clone();
    root.position.set(0, 0, 0);
    root.rotation.set(0, 0, 0);
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);
    root.position.copy(prevPos);
    root.rotation.copy(prevRot);
    root.updateMatrixWorld(true);
    return Number.isFinite(box.min.y) ? -box.min.y : 0;
  }

  /**
   * Grounds a terrestrial/parked vehicle flush onto terrain with exact tire/landing-gear Box3 offset
   * and aligns pitch & roll smoothly to the terrain surface normal.
   */
  public groundVehicleFlush(
    v: VehicleEntity,
    allowRelocateIfUnsafe = false,
    anchor?: { x: number; z: number; forwardX?: number; forwardZ?: number },
    avoidPositions: ReadonlyArray<{ x: number; z: number; minSep: number }> = []
  ): void {
    if (v.type === 'expedition_skiff') {
      const wy = getEffectiveWaterLevel(v.position.x, v.position.z);
      const gy = RealTerrainDEM.getRawHeight(v.position.x, v.position.z);
      if (wy - gy < 0.65 && allowRelocateIfUnsafe) {
        v.position.copy(this.findSafeWaterPos(v.position.x, v.position.z));
      } else {
        v.position.y = wy + 0.12;
      }
      v.rootGroup.position.copy(v.position);
      return;
    }

    // Never yank an actively flown helicopter/plane out of mid-air
    const rawCenterY = RealTerrainDEM.getTerrainHeight(v.position.x, v.position.z);
    if (
      (v.type === 'bush_helicopter' || v.type === 'bush_plane') &&
      v.id === this.currentVehicleId &&
      v.position.y > rawCenterY + 1.2
    ) {
      return;
    }

    const localWaterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(v.position.x, v.position.z);
    if (allowRelocateIfUnsafe || rawCenterY < localWaterY + 0.25 || v.position.y < localWaterY + 0.1) {
      const spread = evaluateLocalHeightSpread(v.position.x, v.position.z);
      const waterY = localWaterY;
      const colRad = this.getVehicleCollisionRadius(v.type);
      CollisionSystem.removeVehicleCollider(v.id);
      const isUnsafe =
        spread.minY < waterY + 0.45 ||
        (allowRelocateIfUnsafe &&
          (spread.maxDiff >= 1.15 ||
            CollisionSystem.isSpotOverlappingStatic(v.position.x, v.position.z, colRad)));

      if (isUnsafe) {
        const refX = anchor?.x ?? this.campCenter.x ?? v.position.x;
        const refZ = anchor?.z ?? this.campCenter.z ?? v.position.z;
        const fx = anchor?.forwardX ?? this.spawnForward.x;
        const fz = anchor?.forwardZ ?? this.spawnForward.z;
        const side: 1 | -1 = v.type === 'rover_4x4' ? -1 : 1;
        const prefDist = v.type === 'dirtbike' ? 7.0 : v.type === 'rover_4x4' ? 8.8 : 13.5;
        const safeSpot = findSafeVehicleParkingSpot(
          refX,
          refZ,
          fx,
          fz,
          colRad + 0.5,
          side,
          prefDist,
          avoidPositions
        );
        v.position.x = safeSpot.x;
        v.position.z = safeSpot.z;
      }
    }

    const yaw = v.rotation.y;
    const fwdX = Math.sin(yaw);
    const fwdZ = Math.cos(yaw);
    const leftX = Math.cos(yaw);
    const leftZ = -Math.sin(yaw);

    // Sample wheelbase & track contact points so tires never hang over a convex ridge
    const halfLen = v.type === 'dirtbike' ? 0.72 : v.type === 'rover_4x4' ? 1.3 : v.type === 'bush_plane' ? 2.2 : 1.8;
    const halfWid = v.type === 'dirtbike' ? 0.25 : v.type === 'rover_4x4' ? 1.0 : 1.2;

    const hCenter = RealTerrainDEM.getTerrainHeight(v.position.x, v.position.z);
    const hF = RealTerrainDEM.getTerrainHeight(v.position.x + fwdX * halfLen, v.position.z + fwdZ * halfLen);
    const hB = RealTerrainDEM.getTerrainHeight(v.position.x - fwdX * halfLen, v.position.z - fwdZ * halfLen);
    const hL = RealTerrainDEM.getTerrainHeight(v.position.x + leftX * halfWid, v.position.z + leftZ * halfWid);
    const hR = RealTerrainDEM.getTerrainHeight(v.position.x - leftX * halfWid, v.position.z - leftZ * halfWid);
    const hAvg = (hCenter * 2 + hF + hB + hL + hR) / 6;

    // Slight 1.5cm tire seat into soil/sand guarantees ZERO visible floating gap under any wheel,
    // while strictly clamping above effective water surface so no terrestrial vehicle rests underwater!
    const contactGroundY = Math.min(hCenter, hAvg) - 0.015;
    const safeFinalWaterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(v.position.x, v.position.z);
    const safeGroundY = Math.max(contactGroundY, safeFinalWaterY + 0.05);
    v.position.y = safeGroundY + v.groundOffsetY;

    // Match pitch & roll subtly to the terrain surface normal
    const sn = RealTerrainDEM.sampleSurfaceNormal(v.position.x, v.position.z, Math.max(0.9, halfLen));
    const slopePitch = Math.asin(THREE.MathUtils.clamp(fwdX * sn.nx + fwdZ * sn.nz, -0.42, 0.42));
    const slopeRoll = Math.asin(THREE.MathUtils.clamp(-(leftX * sn.nx + leftZ * sn.nz), -0.34, 0.34));
    v.rotation.order = 'YXZ';
    v.rotation.x = slopePitch;
    v.rotation.z = slopeRoll;

    v.rootGroup.position.copy(v.position);
    v.rootGroup.rotation.copy(v.rotation);
  }

  /**
   * Re-grounds EVERY parked vehicle (tires/skids flush + surface-normal tilt) whenever terrain rebuilds
   * (initial load, GATE era switch, [M] Map travel, or Terrarium DEM tile decode).
   */
  public groundAllParkedVehicles(
    anchor?: { x: number; z: number; forwardX?: number; forwardZ?: number },
    allowRelocateIfUnsafe = true
  ): void {
    const avoid: { x: number; z: number; minSep: number }[] = [];
    for (const v of this.vehicles.values()) {
      this.groundVehicleFlush(v, allowRelocateIfUnsafe, anchor, avoid);
      if (v.rootGroup.visible && v.type !== 'expedition_skiff') {
        avoid.push({ x: v.position.x, z: v.position.z, minSep: 5.5 });
      }
    }
    this.syncParkedVehicleColliders();
  }

  /**
   * Relocates & grounds the primary expedition vehicles cleanly onto flat ground 6m-10m beside a new spawn/camp spot.
   */
  public parkCampVehiclesAroundSpawn(
    spawnX: number,
    spawnZ: number,
    forwardX: number,
    forwardZ: number
  ): void {
    this.campCenter = { x: spawnX, z: spawnZ };
    const fl = Math.hypot(forwardX, forwardZ) || 1;
    this.spawnForward = { x: forwardX / fl, z: forwardZ / fl };
    const scenicYaw = Math.atan2(this.spawnForward.x, this.spawnForward.z);
    const avoid: { x: number; z: number; minSep: number }[] = [];

    const order: { id: string; side: 1 | -1; dist: number; yawOff: number }[] = [
      { id: 'rover_01', side: -1, dist: 8.6, yawOff: 0.25 },
      { id: 'dirtbike_01', side: 1, dist: 6.8, yawOff: -0.32 },
      { id: 'bush_plane_01', side: 1, dist: 14.5, yawOff: 0.12 },
      { id: 'heli_01', side: -1, dist: 19.0, yawOff: -0.18 },
    ];

    const region = getActiveRegion();
    for (const item of order) {
      const v = this.vehicles.get(item.id);
      if (!v) continue;
      // Preserve distant rover/heli progression in Lost Basin unless already near camp
      if (region === 'lost_basin' && (item.id === 'rover_01' || item.id === 'heli_01')) {
        this.groundVehicleFlush(v, true, undefined, avoid);
        avoid.push({ x: v.position.x, z: v.position.z, minSep: 5.5 });
        continue;
      }
      const colRad = this.getVehicleCollisionRadius(v.type) + 0.5;
      const spot = findSafeVehicleParkingSpot(
        spawnX,
        spawnZ,
        this.spawnForward.x,
        this.spawnForward.z,
        colRad,
        item.side,
        item.dist,
        avoid
      );
      v.position.set(spot.x, spot.y, spot.z);
      v.rotation.set(0, scenicYaw + item.yawOff, 0, 'YXZ');
      v.velocity.set(0, 0, 0);
      v.speedKmh = 0;
      v.signedSpeedMs = 0;
      this.groundVehicleFlush(v, false);
      avoid.push({ x: v.position.x, z: v.position.z, minSep: 5.8 });
    }
    this.syncParkedVehicleColliders();
  }

  private addBox(
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    pos: [number, number, number],
    rot: [number, number, number],
    mat: THREE.Material,
    castShadow = true,
    receiveShadow = true
  ): THREE.Mesh {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(pos[0], pos[1], pos[2]);
    m.rotation.set(rot[0], rot[1], rot[2]);
    m.castShadow = castShadow;
    m.receiveShadow = receiveShadow;
    parent.add(m);
    return m;
  }

  /**
   * Builds a crisp Blockbench-style octagonal-silhouette wheel purely from overlapping rotated BoxGeometry cuboids
   */
  private buildBlockbenchWheel(
    radius: number,
    width: number,
    tireMat: THREE.Material,
    rimMat: THREE.Material
  ): THREE.Group {
    const wg = new THREE.Group();
    const d = radius * 1.85;
    const flat = radius * 0.84;

    // Crossed tire tread cuboids (45 deg offset) give unmistakable chunky Blockbench wheel silhouette
    this.addBox(wg, width, d, flat, [0, 0, 0], [0, 0, 0], tireMat);
    this.addBox(wg, width, flat, d, [0, 0, 0], [0, 0, 0], tireMat);
    this.addBox(wg, width * 0.96, d * 0.95, flat * 0.95, [0, 0, 0], [Math.PI / 4, 0, 0], tireMat);

    // Metallic hubcap + lug spokes
    const hubD = radius * 0.95;
    this.addBox(wg, width + 0.03, hubD, hubD * 0.52, [0, 0, 0], [0, 0, 0], rimMat);
    this.addBox(wg, width + 0.03, hubD * 0.52, hubD, [0, 0, 0], [0, 0, 0], rimMat);
    bakeStaticGroupToAtlasMesh('vehicle_wheel', wg, {
      forceCastShadow: false,
      forceReceiveShadow: true,
      namePrefix: 'VehicleWheel',
    });
    return wg;
  }

  private findSafeVehiclePos(
    prefX: number,
    prefZ: number,
    clearanceRadius = 2.4,
    avoidPositions: ReadonlyArray<{ x: number; z: number; minSep: number }> = []
  ): THREE.Vector3 {
    const spot = findSafeVehicleParkingSpot(
      prefX,
      prefZ,
      this.spawnForward.x,
      this.spawnForward.z,
      clearanceRadius,
      1,
      0.5,
      avoidPositions
    );
    return new THREE.Vector3(spot.x, spot.y, spot.z);
  }

  // ==========================================
  // ASSEMBLE 3 STRICT BLOCKBENCH VEHICLES
  // ==========================================
  private buildWorldVehicles() {
    const region = getActiveRegion();
    const parkAtCamp = region !== 'lost_basin';

    if (region === 'solomon_islands' || region === 'ediacaran_nilpena') {
      // Open marine / shallow Precambrian microbial shelf: moor Expedition Motor Skiff offshore (skip terrestrial vehicles!)
      const skiffPos = this.findSafeWaterPos(this.campCenter.x + 15, this.campCenter.z + 11);
      this.createExpeditionSkiff('skiff_01', skiffPos);
      this.syncParkedVehicleColliders();
      return;
    }

    const cx = this.campCenter.x;
    const cz = this.campCenter.z;
    const fx = this.spawnForward.x;
    const fz = this.spawnForward.z;
    const avoid: { x: number; z: number; minSep: number }[] = [];

    // 1. 4x4 Expedition Rover parked on flat open ground ~8.5m to the left side of camp (or along trail in Lost Basin)
    const roverSpot = parkAtCamp
      ? findSafeVehicleParkingSpot(cx, cz, fx, fz, 2.5, -1, 8.6, avoid)
      : findSafeVehicleParkingSpot(cx + 145, cz + 75, fx, fz, 2.5, -1, 4.0, avoid);
    this.createRover('rover_01', new THREE.Vector3(roverSpot.x, roverSpot.y, roverSpot.z));
    avoid.push({ x: roverSpot.x, z: roverSpot.z, minSep: 5.8 });

    // 2. Trail Dirtbike parked on flat ground ~6.8m to the right side of camp
    const bikeSpot = findSafeVehicleParkingSpot(cx, cz, fx, fz, 1.5, 1, 6.8, avoid);
    this.createDirtbike('dirtbike_01', new THREE.Vector3(bikeSpot.x, bikeSpot.y, bikeSpot.z));
    avoid.push({ x: bikeSpot.x, z: bikeSpot.z, minSep: 5.0 });

    // 3. Bush Helicopter on Flat Canyon Bench Clearing
    const heliSpot = parkAtCamp
      ? findSafeVehicleParkingSpot(cx, cz, fx, fz, 3.0, -1, 20.0, avoid)
      : findSafeVehicleParkingSpot(cx + 240, cz + 115, fx, fz, 3.0, -1, 4.0, avoid);
    this.createHelicopter('heli_01', new THREE.Vector3(heliSpot.x, heliSpot.y, heliSpot.z));
    avoid.push({ x: heliSpot.x, z: heliSpot.z, minSep: 6.5 });

    // 4. Expedition Motor Skiff moored at coastal piers, buoys & marine shelves
    if (region === 'eromanga_winton') {
      const skiffPos = this.findSafeWaterPos(136, -3172);
      this.createExpeditionSkiff('skiff_01', skiffPos);
    } else if (region === 'zealandia') {
      const skiffPos = this.findSafeWaterPos(22, 16);
      this.createExpeditionSkiff('skiff_01', skiffPos);
    } else if (region === 'antarctica_james_ross') {
      const skiffPos = this.findSafeWaterPos(476, 355);
      this.createExpeditionSkiff('skiff_01', skiffPos);
    } else if (region === 'wa_gingin_miria') {
      const skiffPos = this.findSafeWaterPos(415, 325);
      this.createExpeditionSkiff('skiff_01', skiffPos);
    } else if (region === 'tasman_rift_92ma') {
      const skiffPos = this.findSafeWaterPos(495, 335);
      this.createExpeditionSkiff('skiff_01', skiffPos);
    } else if (region === 'north_panthalassa_beringia') {
      const skiffPos = this.findSafeWaterPos(540, 425);
      this.createExpeditionSkiff('skiff_01', skiffPos);
    }

    // 5. [BETA] Flyable Camp Bush Plane (parked on flat strip ~14m beside camp; visible & boardable when BETA toggle is ON)
    const planeSpot = findSafeVehicleParkingSpot(cx, cz, fx, fz, 3.4, 1, 14.5, avoid);
    this.createBushPlane('bush_plane_01', new THREE.Vector3(planeSpot.x, planeSpot.y, planeSpot.z));

    // Align scenic heading & flush-ground tires/landing gear onto exact terrain surface normals!
    const scenicYaw = Math.atan2(fx, fz);
    for (const v of this.vehicles.values()) {
      if (v.type !== 'expedition_skiff') {
        v.rotation.y = scenicYaw + (v.type === 'rover_4x4' ? 0.25 : v.type === 'dirtbike' ? -0.32 : 0.12);
        this.groundVehicleFlush(v, false);
      }
    }

    this.syncBetaBushPlaneVisibility();
    this.syncParkedVehicleColliders();
  }

  public syncBetaBushPlaneVisibility(): void {
    const plane = this.vehicles.get('bush_plane_01');
    if (!plane) return;
    const enabled = BetaFeatureManager.isEnabled('flyableBushPlane');
    plane.rootGroup.visible = enabled;
    if (!enabled && this.currentVehicleId === plane.id) {
      // Gently land and exit if user disabled BETA mid-flight
      this.currentVehicleId = null;
      plane.isEngineOn = false;
      plane.velocity.set(0, 0, 0);
      plane.speedKmh = 0;
    }
    this.syncParkedVehicleColliders();
  }

  public findSafeWaterPos(prefX: number, prefZ: number): THREE.Vector3 {
    // Strictly offshore search (waterY - groundY >= 0.75m, up to 168m radius) so Skiffs NEVER beach on dry sand!
    for (let r = 0; r <= 168; r += 6) {
      const steps = r === 0 ? 1 : Math.min(28, Math.max(12, Math.round(r * 0.35)));
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const tx = prefX + Math.cos(a) * r;
        const tz = prefZ + Math.sin(a) * r;
        const waterY = getEffectiveWaterLevel(tx, tz);
        const groundY = RealTerrainDEM.getRawHeight(tx, tz);
        if (waterY - groundY >= 0.75) {
          return new THREE.Vector3(tx, waterY + 0.12, tz);
        }
      }
    }
    // Secondary pass allowing >= 0.60m depth if coast is ultra-shallow
    for (let r = 6; r <= 200; r += 10) {
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const tx = prefX + Math.cos(a) * r;
        const tz = prefZ + Math.sin(a) * r;
        const waterY = getEffectiveWaterLevel(tx, tz);
        const groundY = RealTerrainDEM.getRawHeight(tx, tz);
        if (waterY - groundY >= 0.6) {
          return new THREE.Vector3(tx, waterY + 0.12, tz);
        }
      }
    }
    const wy = getEffectiveWaterLevel(prefX, prefZ);
    return new THREE.Vector3(prefX, wy + 0.12, prefZ);
  }

  public deployCraftedSkiff(playerX: number, playerZ: number, heading: number): VehicleEntity {
    const prefX = playerX + Math.sin(heading) * 6.0;
    const prefZ = playerZ + Math.cos(heading) * 6.0;
    const waterPos = this.findSafeWaterPos(prefX, prefZ);
    const existing = this.vehicles.get('skiff_01');
    if (existing) {
      existing.position.copy(waterPos);
      existing.rotation.set(0, heading, 0, 'YXZ');
      existing.velocity.set(0, 0, 0);
      existing.isAnchored = true;
      existing.mooredPostId = null;
      existing.durability = 100;
      existing.rootGroup.position.copy(waterPos);
      existing.rootGroup.rotation.copy(existing.rotation);
      this.syncParkedVehicleColliders();
      return existing;
    }
    this.createExpeditionSkiff('skiff_01', waterPos);
    const created = this.vehicles.get('skiff_01')!;
    created.rotation.y = heading;
    created.rootGroup.rotation.y = heading;
    this.syncParkedVehicleColliders();
    return created;
  }

  public getVehicleCollisionRadius(type: VehicleType): number {
    if (type === 'dirtbike') return 0.95;
    if (type === 'rover_4x4') return 1.85;
    if (type === 'expedition_skiff') return 1.65;
    if (type === 'bush_plane') return 2.85;
    return 2.35;
  }

  public getVehicleMass(type: VehicleType): number {
    if (type === 'dirtbike') return 280;
    if (type === 'rover_4x4') return 1950;
    if (type === 'expedition_skiff') return 620;
    if (type === 'bush_plane') return 1650;
    return 1400;
  }

  public syncParkedVehicleColliders() {
    for (const v of this.vehicles.values()) {
      if (v.id === this.currentVehicleId || !v.rootGroup.visible) {
        CollisionSystem.removeVehicleCollider(v.id);
      } else {
        CollisionSystem.setVehicleCollider(
          v.id,
          v.position.x,
          v.position.z,
          this.getVehicleCollisionRadius(v.type)
        );
      }
    }
  }

  // 1. Strict Blockbench Trail Dirtbike (BoxGeometry ONLY, Facing +Z)
  private createDirtbike(id: string, pos: THREE.Vector3) {
    const root = new THREE.Group();
    root.position.copy(pos);
    root.rotation.order = 'YXZ';
    root.rotation.y = 0.65;

    const redMat = AssetCache.getPixelPaintMaterial('#c93428', 0.36, 0.35);
    const whiteMat = AssetCache.getPixelPaintMaterial('#e6dfd3', 0.45, 0.15);
    const chromeMat = AssetCache.getPixelPaintMaterial('#b9c3cc', 0.25, 0.78);
    const darkMetalMat = AssetCache.getPixelPaintMaterial('#292d33', 0.48, 0.55);
    const seatMat = AssetCache.getPixelPaintMaterial('#1c1a19', 0.88, 0.04);
    const tireMat = AssetCache.getPixelPaintMaterial('#1b1b1c', 0.94, 0.02);
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff5d6 });
    const tailLampMat = new THREE.MeshBasicMaterial({ color: 0xe63946 });
    this.ownedMaterials.push(lampMat, tailLampMat);

    // Skid Plate & Engine Block Cuboids
    this.addBox(root, 0.30, 0.36, 0.52, [0, 0.48, -0.02], [0.1, 0, 0], darkMetalMat);
    this.addBox(root, 0.34, 0.12, 0.38, [0, 0.52, 0.04], [0, 0, 0], chromeMat); // cooling fins
    // Rider Footpegs (straddle support for boots)
    this.addBox(root, 0.58, 0.05, 0.08, [0, 0.38, -0.06], [0, 0, 0], darkMetalMat);

    // Diagonal Main Frame Spine + Swingarm
    this.addBox(root, 0.14, 0.14, 1.15, [0, 0.74, 0.02], [-0.22, 0, 0], darkMetalMat);
    this.addBox(root, 0.22, 0.10, 0.62, [0, 0.40, -0.44], [0.06, 0, 0], chromeMat); // rear swingarm

    // Layered Red Fuel Tank & Side Shrouds
    this.addBox(root, 0.36, 0.28, 0.58, [0, 0.88, 0.22], [-0.14, 0, 0], redMat);
    this.addBox(root, 0.40, 0.20, 0.34, [0, 0.78, 0.34], [0.22, 0, 0], whiteMat); // radiator shroud

    // Stepped Dirtbike Saddle Seat
    this.addBox(root, 0.26, 0.14, 0.68, [0, 0.85, -0.26], [0.06, 0, 0], seatMat);
    // Upswept Rear Tail Fender + Red Taillight (clearly marks rear -Z!)
    this.addBox(root, 0.22, 0.06, 0.54, [0, 0.84, -0.78], [0.24, 0, 0], redMat);
    this.addBox(root, 0.14, 0.06, 0.05, [0, 0.88, -1.03], [0, 0, 0], tailLampMat);

    // Articulated Front Steering Fork + Handlebars + Headlight Assembly (turns cleanly with A/D!)
    const handlebars = new THREE.Group();
    handlebars.position.set(0, 1.05, 0.42);
    root.add(handlebars);

    for (const fx of [-0.12, 0.12]) {
      this.addBox(handlebars, 0.065, 0.94, 0.065, [fx, -0.31, 0.20], [-0.36, 0, 0], chromeMat);
    }
    this.addBox(handlebars, 0.20, 0.06, 0.56, [0, -0.27, 0.44], [-0.15, 0, 0], redMat); // high front mudguard
    // Handlebars, Crossbar & Rubber Grips (positioned so seated rider's hands reach cleanly!)
    this.addBox(handlebars, 0.82, 0.055, 0.055, [0, 0.12, -0.04], [0, 0, 0], chromeMat);
    this.addBox(handlebars, 0.18, 0.075, 0.075, [-0.35, 0.12, -0.04], [0, 0, 0], seatMat);
    this.addBox(handlebars, 0.18, 0.075, 0.075, [0.35, 0.12, -0.04], [0, 0, 0], seatMat);
    // Headlight Number-Plate Cowl + Glowing Lamp Cuboid
    this.addBox(handlebars, 0.24, 0.28, 0.12, [0, -0.06, 0.18], [-0.22, 0, 0], whiteMat);
    this.addBox(handlebars, 0.16, 0.12, 0.05, [0, -0.06, 0.24], [-0.22, 0, 0], lampMat);

    // Front Wheel mounted inside steering assembly so wheel steers with handlebars!
    const frontWheel = this.buildBlockbenchWheel(0.38, 0.15, tireMat, chromeMat);
    frontWheel.position.set(0, -0.67, 0.36);
    handlebars.add(frontWheel);

    // Upswept Exhaust Muffler Cuboid
    this.addBox(root, 0.09, 0.11, 0.72, [-0.19, 0.62, -0.44], [0.18, 0, 0], chromeMat);

    // Blockbench Knobby Rear Wheel
    const rearWheel = this.buildBlockbenchWheel(0.38, 0.18, tireMat, chromeMat);
    rearWheel.position.set(0, 0.38, -0.74);
    root.add(rearWheel);

    // Rider Seat Socket right on top of saddle (facing +Z, pelvis aligns directly here)
    const seatSocket = new THREE.Group();
    seatSocket.position.set(0, 0.90, -0.20);
    root.add(seatSocket);

    const gunnerSeatSocket = new THREE.Group();
    gunnerSeatSocket.position.set(0, 0.96, -0.72);
    root.add(gunnerSeatSocket);

    const headlight = new THREE.SpotLight(0xffeedd, 5.0, 45.0, Math.PI / 6, 0.4);
    headlight.position.set(0, 0.98, 0.68);
    headlight.target.position.set(0, 0.45, 11.0);
    root.add(headlight);
    root.add(headlight.target);

    bakeStaticGroupToAtlasMesh('dirtbike_bars', handlebars, {
      skipObjects: new Set<THREE.Object3D>([frontWheel]),
      forceCastShadow: false,
      forceReceiveShadow: true,
      namePrefix: 'DirtbikeBars',
    });
    bakeStaticGroupToAtlasMesh('dirtbike_body', root, {
      skipObjects: new Set<THREE.Object3D>([handlebars, rearWheel, seatSocket, gunnerSeatSocket, headlight, headlight.target]),
      namePrefix: 'DirtbikeBody',
    });

    const groundOffsetY = this.computeVehicleGroundOffset(root);
    this.scene.add(root);
    const entity: VehicleEntity = {
      id,
      type: 'dirtbike',
      name: 'Yamaha 450 Enduro Dirtbike',
      rootGroup: root,
      seatSocket,
      gunnerSeatSocket,
      position: pos.clone(),
      rotation: new THREE.Euler(0, 0.65, 0, 'YXZ'),
      velocity: new THREE.Vector3(0, 0, 0),
      speedKmh: 0,
      signedSpeedMs: 0,
      steerInput: 0,
      isTurbo: false,
      isHandbraking: false,
      engineRpm: 900,
      isEngineOn: false,
      needsRepair: false,
      durability: 100,
      headlight,
      handlebars,
      wheels: [frontWheel, rearWheel],
      wheelRadius: 0.38,
      groundOffsetY,
    };
    this.vehicles.set(id, entity);
    this.groundVehicleFlush(entity, false);
  }

  // 2. Strict Blockbench 4x4 Expedition Rover (BoxGeometry ONLY, Facing +Z, Hollow Cabin + Transparent Tinted Glass)
  private createRover(id: string, pos: THREE.Vector3) {
    const root = new THREE.Group();
    root.position.copy(pos);
    root.rotation.order = 'YXZ';

    const bodyMat = AssetCache.getPixelPaintMaterial('#d18a28', 0.42, 0.35);
    const interiorMat = AssetCache.getPixelPaintMaterial('#2f2b27', 0.86, 0.08);
    const seatMat = AssetCache.getPixelPaintMaterial('#3d3228', 0.90, 0.04);
    const roofMat = AssetCache.getPixelPaintMaterial('#ece5d5', 0.55, 0.12);
    const trimMat = AssetCache.getPixelPaintMaterial('#26292e', 0.62, 0.45);
    const tireMat = AssetCache.getPixelPaintMaterial('#19191a', 0.94, 0.02);
    const rimMat = AssetCache.getPixelPaintMaterial('#9ea7b0', 0.34, 0.72);
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff5dc });
    const tailLampMat = new THREE.MeshBasicMaterial({ color: 0xd93829 });
    // Semi-transparent tinted glass panes so the seated explorer inside the cabin is clearly visible!
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x3b6884,
      roughness: 0.14,
      metalness: 0.28,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    });
    this.ownedMaterials.push(lampMat, tailLampMat, glassMat);

    // Heavy Ladder Chassis & Front/Rear Steel Bull-Bars
    this.addBox(root, 1.78, 0.28, 3.9, [0, 0.62, 0], [0, 0, 0], trimMat);
    this.addBox(root, 2.04, 0.26, 0.28, [0, 0.74, 2.02], [0, 0, 0], trimMat); // front bullbar (+Z)
    this.addBox(root, 2.02, 0.24, 0.22, [0, 0.74, -2.0], [0, 0, 0], trimMat); // rear bumper (-Z)

    // Front Engine Bay Block (+Z hood) + Raised Hood Power Bulge
    this.addBox(root, 1.94, 0.86, 1.28, [0, 1.15, 1.29], [0, 0, 0], bodyMat);
    this.addBox(root, 1.72, 0.14, 1.22, [0, 1.60, 1.26], [0, 0, 0], bodyMat);

    // Hollow Cabin Floor Pan, Left/Right Side Doors & Rear Tailgate Panel (open interior for driver!)
    this.addBox(root, 1.86, 0.14, 2.58, [0, 0.82, -0.62], [0, 0, 0], interiorMat); // cabin floor (top y=0.89)
    this.addBox(root, 0.14, 0.72, 2.58, [0.90, 1.23, -0.62], [0, 0, 0], bodyMat); // left door wall (+X)
    this.addBox(root, 0.14, 0.72, 2.58, [-0.90, 1.23, -0.62], [0, 0, 0], bodyMat); // right door wall (-X)
    this.addBox(root, 1.94, 0.74, 0.14, [0, 1.23, -1.86], [0, 0, 0], bodyMat); // rear tailgate lower panel

    // Cabin Interior: Dashboard, Steering Column/Wheel (LHD +X), Front Bucket Seats & Rear Cargo Bench
    this.addBox(root, 1.68, 0.26, 0.34, [0, 1.40, 0.56], [0, 0, 0], interiorMat); // dashboard
    // Steering column + cuboid steering wheel at LHD (+X = driver left)
    this.addBox(root, 0.08, 0.08, 0.34, [0.42, 1.44, 0.38], [0.28, 0, 0], trimMat);
    const steeringWheel = new THREE.Group();
    steeringWheel.position.set(0.42, 1.48, 0.22);
    steeringWheel.rotation.x = 0.28;
    this.addBox(steeringWheel, 0.34, 0.05, 0.05, [0, 0.15, 0], [0, 0, 0], trimMat, false, false);
    this.addBox(steeringWheel, 0.34, 0.05, 0.05, [0, -0.15, 0], [0, 0, 0], trimMat, false, false);
    this.addBox(steeringWheel, 0.05, 0.34, 0.05, [0.15, 0, 0], [0, 0, 0], trimMat, false, false);
    this.addBox(steeringWheel, 0.05, 0.34, 0.05, [-0.15, 0, 0], [0, 0, 0], trimMat, false, false);
    this.addBox(steeringWheel, 0.28, 0.05, 0.05, [0, 0, 0], [0, 0, 0], trimMat, false, false);
    root.add(steeringWheel);

    // Driver (+X) & Passenger (-X) Bucket Seats (cushion top at y=1.16)
    for (const sx of [0.42, -0.42]) {
      this.addBox(root, 0.54, 0.16, 0.52, [sx, 1.04, -0.18], [0, 0, 0], seatMat, false, true);
      this.addBox(root, 0.52, 0.56, 0.12, [sx, 1.38, -0.44], [-0.10, 0, 0], seatMat, false, true);
    }

    // Crisp Cabin Roof Pillars (A, B, C, D pillars spanning y=1.58 to y=2.31 — clean window openings!)
    for (const px of [-0.88, 0.88]) {
      this.addBox(root, 0.11, 0.76, 0.11, [px, 1.95, 0.64], [-0.12, 0, 0], bodyMat); // A-pillar (sloped slightly)
      this.addBox(root, 0.11, 0.74, 0.12, [px, 1.95, -0.32], [0, 0, 0], trimMat); // B-pillar
      this.addBox(root, 0.11, 0.74, 0.12, [px, 1.95, -1.26], [0, 0, 0], trimMat); // C-pillar
      this.addBox(root, 0.12, 0.74, 0.14, [px, 1.95, -1.84], [0, 0, 0], bodyMat); // Rear D-pillar
    }
    // Top window header rails
    this.addBox(root, 1.84, 0.08, 0.12, [0, 2.28, 0.60], [0, 0, 0], bodyMat);
    this.addBox(root, 1.84, 0.08, 0.12, [0, 2.28, -1.84], [0, 0, 0], bodyMat);

    // Semi-Transparent Tinted Glass Panes (windshield, rear window, left & right side windows)
    const frontGlass = this.addBox(root, 1.66, 0.68, 0.04, [0, 1.94, 0.64], [-0.12, 0, 0], glassMat, false, false);
    const rearGlass = this.addBox(root, 1.64, 0.66, 0.04, [0, 1.94, -1.84], [0, 0, 0], glassMat, false, false);
    const leftGlass = this.addBox(root, 0.04, 0.66, 2.34, [0.89, 1.94, -0.60], [0, 0, 0], glassMat, false, false);
    const rightGlass = this.addBox(root, 0.04, 0.66, 2.34, [-0.89, 1.94, -0.60], [0, 0, 0], glassMat, false, false);
    frontGlass.renderOrder = 2;
    rearGlass.renderOrder = 2;
    leftGlass.renderOrder = 2;
    rightGlass.renderOrder = 2;

    // Safari White Roof (ceiling bottom at y = 2.31 — 26cm clearance above seated driver hat!) + Expedition Rack
    this.addBox(root, 1.90, 0.14, 2.62, [0, 2.38, -0.60], [0, 0, 0], roofMat);
    this.addBox(root, 1.68, 0.09, 1.95, [0, 2.50, -0.66], [0, 0, 0], trimMat);
    this.addBox(
      root,
      0.72,
      0.28,
      0.56,
      [-0.35, 2.66, -0.88],
      [0, 0, 0],
      AssetCache.getPixelPaintMaterial('#7c5c3e', 0.86, 0.04)
    );

    // Rear Spare Tire Mounted on Tailgate + Red Taillights (unmistakable rear -Z silhouette!)
    const spareWheel = this.buildBlockbenchWheel(0.42, 0.24, tireMat, rimMat);
    spareWheel.rotation.y = Math.PI / 2;
    spareWheel.position.set(-0.36, 1.24, -2.02);
    root.add(spareWheel);
    this.addBox(root, 0.24, 0.26, 0.06, [0.76, 1.24, -1.94], [0, 0, 0], tailLampMat, false, false);
    this.addBox(root, 0.24, 0.26, 0.06, [-0.76, 1.24, -1.94], [0, 0, 0], tailLampMat, false, false);

    // Wheel Arch Flares
    for (const sx of [-0.98, 0.98]) {
      this.addBox(root, 0.22, 0.20, 1.05, [sx, 1.04, 1.3], [0, 0, 0], trimMat);
      this.addBox(root, 0.22, 0.20, 1.05, [sx, 1.04, -1.3], [0, 0, 0], trimMat);
    }

    // Dual Square Headlights & Grille (+Z front)
    this.addBox(root, 1.32, 0.34, 0.08, [0, 1.18, 1.94], [0, 0, 0], trimMat);
    this.addBox(root, 0.26, 0.22, 0.08, [-0.68, 1.18, 1.95], [0, 0, 0], lampMat);
    this.addBox(root, 0.26, 0.22, 0.08, [0.68, 1.18, 1.95], [0, 0, 0], lampMat);

    // 4 Blockbench Off-Road Tires (front pair mounted in steering pivots so front tires visually turn!)
    const wheels: THREE.Object3D[] = [];
    const frontWheelPivots: THREE.Object3D[] = [];
    const wheelConfigs: { pos: [number, number, number]; isFront: boolean }[] = [
      { pos: [-1.02, 0.50, 1.3], isFront: true },
      { pos: [1.02, 0.50, 1.3], isFront: true },
      { pos: [-1.02, 0.50, -1.3], isFront: false },
      { pos: [1.02, 0.50, -1.3], isFront: false },
    ];
    wheelConfigs.forEach(({ pos: off, isFront }) => {
      const w = this.buildBlockbenchWheel(0.50, 0.34, tireMat, rimMat);
      if (isFront) {
        const pivot = new THREE.Group();
        pivot.position.set(off[0], off[1], off[2]);
        pivot.add(w);
        root.add(pivot);
        frontWheelPivots.push(pivot);
      } else {
        w.position.set(off[0], off[1], off[2]);
        root.add(w);
      }
      wheels.push(w);
    });

    // Driver Seat Socket inside cabin behind LHD steering wheel (scaled 0.82 -> hat top at y=2.03m, 28cm below y=2.31m roof!)
    const seatSocket = new THREE.Group();
    seatSocket.position.set(0.42, 1.16, -0.18);
    seatSocket.scale.setScalar(0.82);
    root.add(seatSocket);

    const gunnerSeatSocket = new THREE.Group();
    gunnerSeatSocket.position.set(-0.42, 1.24, -0.18);
    gunnerSeatSocket.scale.setScalar(0.82);
    root.add(gunnerSeatSocket);

    const headlight = new THREE.SpotLight(0xfff5ea, 6.0, 60.0, Math.PI / 5, 0.3);
    headlight.position.set(0, 1.2, 1.9);
    headlight.target.position.set(0, 0.5, 18.0);
    root.add(headlight);
    root.add(headlight.target);

    bakeStaticGroupToAtlasMesh('rover_steer', steeringWheel, {
      forceCastShadow: false,
      forceReceiveShadow: false,
      namePrefix: 'RoverSteer',
    });
    bakeStaticGroupToAtlasMesh('rover_body', root, {
      skipObjects: new Set<THREE.Object3D>([
        steeringWheel,
        seatSocket,
        gunnerSeatSocket,
        headlight,
        headlight.target,
        ...frontWheelPivots,
        ...wheels,
      ]),
      namePrefix: 'RoverBody',
    });

    const groundOffsetY = this.computeVehicleGroundOffset(root);
    this.scene.add(root);
    const entity: VehicleEntity = {
      id,
      type: 'rover_4x4',
      name: 'Land Cruiser 4x4 Expedition Rover',
      rootGroup: root,
      seatSocket,
      gunnerSeatSocket,
      position: pos.clone(),
      rotation: new THREE.Euler(0, 0, 0, 'YXZ'),
      velocity: new THREE.Vector3(0, 0, 0),
      speedKmh: 0,
      signedSpeedMs: 0,
      steerInput: 0,
      isTurbo: false,
      isHandbraking: false,
      engineRpm: 800,
      isEngineOn: false,
      needsRepair: false,
      durability: 100,
      headlight,
      steeringWheel,
      frontWheelPivots,
      wheels,
      wheelRadius: 0.50,
      groundOffsetY,
    };
    this.vehicles.set(id, entity);
    this.groundVehicleFlush(entity, false);
  }

  // 3. Strict Blockbench Bell 206 Bush Survey Helicopter (BoxGeometry ONLY, Facing +Z)
  private createHelicopter(id: string, pos: THREE.Vector3) {
    const root = new THREE.Group();
    root.position.copy(pos);
    root.rotation.order = 'YXZ';

    const fuseMat = AssetCache.getPixelPaintMaterial('#1c5799', 0.38, 0.45);
    const stripeMat = AssetCache.getPixelPaintMaterial('#e6b43c', 0.42, 0.25);
    const darkMat = AssetCache.getPixelPaintMaterial('#26292e', 0.48, 0.65);
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x305875,
      roughness: 0.14,
      metalness: 0.30,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    this.ownedMaterials.push(glassMat);

    // Main Cabin Fuselage + Tapered Nose + Gold Expedition Stripe
    this.addBox(root, 1.82, 1.56, 2.35, [0, 1.54, -0.60], [0, 0, 0], fuseMat); // aft cabin
    this.addBox(root, 1.82, 0.68, 1.35, [0, 1.08, 1.15], [0, 0, 0], fuseMat); // lower cockpit floor
    this.addBox(root, 1.56, 0.72, 1.25, [0, 1.14, 2.25], [0.16, 0, 0], fuseMat); // sloped nose
    this.addBox(root, 1.88, 0.22, 3.64, [0, 1.12, 0.0], [0, 0, 0], stripeMat); // livery stripe
    // Semi-transparent Bubble Cockpit Glass Cuboid so pilot is visible inside!
    const cockpitGlass = this.addBox(root, 1.66, 0.84, 1.48, [0, 1.82, 1.45], [0.18, 0, 0], glassMat, false, false);
    cockpitGlass.renderOrder = 2;
    // Top Turbine Cowling & Mast
    this.addBox(root, 1.12, 0.46, 2.15, [0, 2.52, -0.35], [0, 0, 0], fuseMat);
    this.addBox(root, 0.22, 0.42, 0.22, [0, 2.86, 0.0], [0, 0, 0], darkMat);

    // Tapered Cuboid Tail Boom + Vertical Fin + Horizontal Stabilizer
    this.addBox(root, 0.64, 0.68, 2.2, [0, 1.72, -2.85], [0, 0, 0], fuseMat);
    this.addBox(root, 0.42, 0.44, 2.6, [0, 1.82, -5.1], [0, 0, 0], fuseMat);
    this.addBox(root, 0.16, 1.65, 0.72, [0, 2.12, -6.35], [-0.18, 0, 0], stripeMat); // vertical tail fin
    this.addBox(root, 1.65, 0.12, 0.45, [0, 1.86, -4.7], [0, 0, 0], fuseMat); // horizontal stab

    // Cuboid Landing Skids & Struts (ZERO cylinders!)
    for (const sx of [-1.08, 1.08]) {
      this.addBox(root, 0.14, 0.12, 4.9, [sx, 0.16, 0.25], [0, 0, 0], darkMat);
      this.addBox(root, 0.12, 0.74, 0.12, [sx * 0.85, 0.52, 1.15], [0, 0, sx > 0 ? 0.24 : -0.24], darkMat);
      this.addBox(root, 0.12, 0.74, 0.12, [sx * 0.85, 0.52, -0.95], [0, 0, sx > 0 ? 0.24 : -0.24], darkMat);
    }

    // Pilot Seat Socket inside helicopter cockpit
    const seatSocket = new THREE.Group();
    seatSocket.position.set(0.32, 1.38, 1.15);
    seatSocket.scale.setScalar(0.76);
    root.add(seatSocket);

    const gunnerSeatSocket = new THREE.Group();
    gunnerSeatSocket.position.set(-0.34, 1.38, 1.15);
    gunnerSeatSocket.scale.setScalar(0.76);
    root.add(gunnerSeatSocket);

    // Main Rotor Hub & Twin Blades
    const mainRotor = new THREE.Group();
    mainRotor.position.set(0, 3.08, 0);
    this.addBox(mainRotor, 0.42, 0.16, 0.42, [0, 0, 0], [0, 0, 0], darkMat);
    this.addBox(mainRotor, 9.2, 0.06, 0.36, [0, 0.04, 0], [0, 0, 0], darkMat);
    this.addBox(mainRotor, 0.36, 0.06, 9.2, [0, 0.04, 0], [0, 0, 0], darkMat);
    root.add(mainRotor);

    // Tail Rotor Hub & Blades
    const tailRotor = new THREE.Group();
    tailRotor.position.set(0.24, 2.18, -6.45);
    this.addBox(tailRotor, 0.08, 1.55, 0.18, [0, 0, 0], [0, 0, 0], darkMat);
    this.addBox(tailRotor, 0.08, 0.18, 1.55, [0, 0, 0], [0, 0, 0], darkMat);
    root.add(tailRotor);

    // Search Light
    const headlight = new THREE.SpotLight(0xffffff, 8.0, 90.0, Math.PI / 4, 0.2);
    headlight.position.set(0, 0.8, 2.9);
    headlight.target.position.set(0, -5.0, 20.0);
    root.add(headlight);
    root.add(headlight.target);

    bakeStaticGroupToAtlasMesh('heli_main_rotor', mainRotor, {
      forceCastShadow: false,
      forceReceiveShadow: true,
      namePrefix: 'HeliMainRotor',
    });
    bakeStaticGroupToAtlasMesh('heli_tail_rotor', tailRotor, {
      forceCastShadow: false,
      forceReceiveShadow: true,
      namePrefix: 'HeliTailRotor',
    });
    bakeStaticGroupToAtlasMesh('heli_body', root, {
      skipObjects: new Set<THREE.Object3D>([mainRotor, tailRotor, seatSocket, gunnerSeatSocket, headlight, headlight.target]),
      namePrefix: 'HeliBody',
    });

    const groundOffsetY = this.computeVehicleGroundOffset(root);
    this.scene.add(root);
    const entity: VehicleEntity = {
      id,
      type: 'bush_helicopter',
      name: 'Bell 206 Bush Survey Helicopter',
      rootGroup: root,
      seatSocket,
      gunnerSeatSocket,
      position: pos.clone(),
      rotation: new THREE.Euler(0, 0, 0, 'YXZ'),
      velocity: new THREE.Vector3(0, 0, 0),
      speedKmh: 0,
      signedSpeedMs: 0,
      steerInput: 0,
      isTurbo: false,
      isHandbraking: false,
      engineRpm: 0,
      isEngineOn: false,
      needsRepair: true,
      durability: 100,
      headlight,
      mainRotor,
      tailRotor,
      wheels: [],
      wheelRadius: 0.5,
      groundOffsetY,
    };
    this.vehicles.set(id, entity);
    this.groundVehicleFlush(entity, false);
  }

  // ==========================================
  // 4. Strict Blockbench Expedition Raft / Motor Skiff (BoxGeometry ONLY, Buoyant Pontoon + Outboard Motor + Dive Anchor)
  private createExpeditionSkiff(id: string, pos: THREE.Vector3) {
    const root = new THREE.Group();
    root.position.copy(pos);
    root.rotation.order = 'YXZ';

    const hullMat = AssetCache.getPixelPaintMaterial('#2f6478', 0.48, 0.25);
    const pontoonMat = AssetCache.getPixelPaintMaterial('#d47e26', 0.52, 0.14);
    const deckMat = AssetCache.getPixelPaintMaterial('#8f643c', 0.84, 0.04);
    const gunwaleMat = AssetCache.getPixelPaintMaterial('#383e45', 0.50, 0.45);
    const motorMat = AssetCache.getPixelPaintMaterial('#23282e', 0.42, 0.62);
    const brassMat = AssetCache.getPixelPaintMaterial('#cfa13a', 0.34, 0.72);
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff6d6 });
    this.ownedMaterials.push(lampMat);

    // Twin Buoyant Side Pontoons + Tapered Cuboid Bow Prow
    this.addBox(root, 0.44, 0.46, 3.6, [-0.88, 0.04, 0], [0, 0, 0], pontoonMat);
    this.addBox(root, 0.44, 0.46, 3.6, [0.88, 0.04, 0], [0, 0, 0], pontoonMat);
    this.addBox(root, 0.38, 0.40, 0.68, [-0.76, 0.10, 1.98], [0, 0.30, 0], pontoonMat);
    this.addBox(root, 0.38, 0.40, 0.68, [0.76, 0.10, 1.98], [0, -0.30, 0], pontoonMat);
    this.addBox(root, 1.24, 0.34, 0.56, [0, 0.14, 2.08], [0.16, 0, 0], hullMat);

    // Central Planked Timber Deck + Cross-Thwart Benches
    this.addBox(root, 1.46, 0.14, 3.5, [0, 0.22, -0.05], [0, 0, 0], deckMat);
    this.addBox(root, 1.56, 0.18, 0.46, [0, 0.40, 1.15], [0, 0, 0], deckMat); // forward gear bench
    this.addBox(root, 1.56, 0.18, 0.48, [0, 0.42, -0.78], [0, 0, 0], deckMat); // helmsman bench

    // Protective Side Gunwale Rails & Bow Searchlight
    this.addBox(root, 0.10, 0.26, 3.3, [-0.84, 0.40, 0], [0, 0, 0], gunwaleMat);
    this.addBox(root, 0.10, 0.26, 3.3, [0.84, 0.40, 0], [0, 0, 0], gunwaleMat);
    this.addBox(root, 0.34, 0.24, 0.26, [0, 0.56, 2.04], [0, 0, 0], gunwaleMat);
    this.addBox(root, 0.22, 0.14, 0.08, [0, 0.56, 2.18], [0, 0, 0], lampMat);

    // Dive Anchor Winch & Deployable Anchor Cube at Bow
    this.addBox(root, 0.26, 0.24, 0.26, [0.46, 0.44, 1.72], [0, 0, 0], brassMat);
    const anchorCube = this.addBox(root, 0.24, 0.30, 0.24, [0.68, 0.12, 1.84], [0, 0.4, 0], gunwaleMat);

    // Rear Outboard Motor + Articulated Tiller + Spinning Cuboid Propeller
    const handlebars = new THREE.Group();
    handlebars.position.set(0, 0.56, -1.78);
    root.add(handlebars);
    this.addBox(handlebars, 0.34, 0.42, 0.42, [0, 0.14, -0.08], [0, 0, 0], motorMat); // cowl
    this.addBox(handlebars, 0.14, 0.72, 0.18, [0, -0.34, -0.08], [0, 0, 0], gunwaleMat); // lower shaft
    this.addBox(handlebars, 0.08, 0.08, 0.78, [0.16, 0.10, 0.38], [0.06, -0.18, 0], gunwaleMat); // tiller handle

    const propeller = new THREE.Group();
    propeller.position.set(0, -0.62, -0.20);
    handlebars.add(propeller);
    this.addBox(propeller, 0.36, 0.07, 0.05, [0, 0, 0], [0, 0, 0], brassMat);
    this.addBox(propeller, 0.07, 0.36, 0.05, [0, 0, 0], [0, 0, 0], brassMat);

    const seatSocket = new THREE.Group();
    seatSocket.position.set(0, 0.52, -0.76);
    root.add(seatSocket);

    const gunnerSeatSocket = new THREE.Group();
    gunnerSeatSocket.position.set(0, 0.56, 0.72);
    root.add(gunnerSeatSocket);

    const headlight = new THREE.SpotLight(0xfff5db, 5.2, 55.0, Math.PI / 5, 0.45);
    headlight.position.set(0, 0.65, 2.2);
    headlight.target.position.set(0, 0.2, 14.0);
    root.add(headlight);
    root.add(headlight.target);

    anchorCube.castShadow = false;
    bakeStaticGroupToAtlasMesh('skiff_prop', propeller, {
      forceCastShadow: false,
      forceReceiveShadow: false,
      namePrefix: 'SkiffProp',
    });
    bakeStaticGroupToAtlasMesh('skiff_motor', handlebars, {
      skipObjects: new Set<THREE.Object3D>([propeller]),
      forceCastShadow: false,
      forceReceiveShadow: true,
      namePrefix: 'SkiffMotor',
    });
    bakeStaticGroupToAtlasMesh('skiff_hull', root, {
      skipObjects: new Set<THREE.Object3D>([handlebars, anchorCube, seatSocket, gunnerSeatSocket, headlight, headlight.target]),
      namePrefix: 'SkiffHull',
    });

    this.scene.add(root);
    this.vehicles.set(id, {
      id,
      type: 'expedition_skiff',
      name: 'Expedition Motor Skiff',
      rootGroup: root,
      seatSocket,
      gunnerSeatSocket,
      position: pos.clone(),
      rotation: new THREE.Euler(0, 0, 0, 'YXZ'),
      velocity: new THREE.Vector3(0, 0, 0),
      speedKmh: 0,
      signedSpeedMs: 0,
      steerInput: 0,
      isTurbo: false,
      isHandbraking: false,
      engineRpm: 800,
      isEngineOn: false,
      needsRepair: false,
      durability: 100,
      isAnchored: true,
      mooredPostId: null,
      headlight,
      handlebars,
      propeller,
      anchorCube,
      wheels: [],
      wheelRadius: 0.4,
      groundOffsetY: 0,
    });
  }

  public toggleSkiffAnchor(vehicleId: string): { anchored: boolean; message: string } | null {
    const v = this.vehicles.get(vehicleId);
    if (!v || v.type !== 'expedition_skiff') return null;
    v.isAnchored = !v.isAnchored;
    v.mooredPostId = null;
    if (v.isAnchored) {
      v.velocity.set(0, 0, 0);
      v.speedKmh = 0;
      v.signedSpeedMs = 0;
    }
    return {
      anchored: v.isAnchored,
      message: v.isAnchored
        ? 'Dive Anchor dropped! Skiff locked in place — press [V] to disembark & dive.'
        : 'Dive Anchor raised! Motor Skiff ready for underway cruise.',
    };
  }

  public toggleMoorNearestSkiff(postId: string, postX: number, postZ: number): { ok: boolean; message: string } {
    let best: VehicleEntity | null = null;
    let bestD = 14.0;
    for (const v of this.vehicles.values()) {
      if (v.type !== 'expedition_skiff') continue;
      const d = Math.hypot(v.position.x - postX, v.position.z - postZ);
      if (d < bestD) {
        bestD = d;
        best = v;
      }
    }
    if (!best) {
      return { ok: false, message: 'No Expedition Skiff within 14m of this Mooring Post.' };
    }
    if (best.mooredPostId === postId) {
      best.mooredPostId = null;
      best.isAnchored = false;
      return { ok: true, message: 'Cast off Mooring Lines — Expedition Motor Skiff free to sail!' };
    }
    best.mooredPostId = postId;
    best.isAnchored = true;
    best.velocity.set(0, 0, 0);
    best.speedKmh = 0;
    return { ok: true, message: 'Expedition Motor Skiff moored securely to dock piling!' };
  }

  public repairNearbyVehicle(x: number, z: number, amount: number, radius = 6.5): VehicleEntity | null {
    let best: VehicleEntity | null = null;
    let bestD = radius;
    for (const v of this.vehicles.values()) {
      const d = Math.hypot(v.position.x - x, v.position.z - z);
      if (d < bestD) {
        bestD = d;
        best = v;
      }
    }
    if (!best) return null;
    best.durability = Math.min(100, (best.durability ?? 100) + amount);
    return best;
  }

  public getNearestSkiffDistance(x: number, z: number): number {
    let bestD = Infinity;
    for (const v of this.vehicles.values()) {
      if (v.type !== 'expedition_skiff') continue;
      const d = Math.hypot(v.position.x - x, v.position.z - z);
      if (d < bestD) bestD = d;
    }
    return bestD;
  }

  public updateShadowCulling(refX: number, refZ: number): void {
    const maxShadowSq = 38.0 * 38.0;
    const maxVisibleSq = 120.0 * 120.0;

    // Pick at most the closest 2 visible vehicles within 38m to cast shadows (zero allocations)
    let best1Id: string | null = null;
    let best1D = Infinity;
    let best2Id: string | null = null;
    let best2D = Infinity;

    for (const v of this.vehicles.values()) {
      if (!v.rootGroup.name) v.rootGroup.name = `Vehicle_${v.id}`;
      if (v.type === 'bush_plane' && !BetaFeatureManager.isEnabled('flyableBushPlane')) {
        if (v.rootGroup.visible) v.rootGroup.visible = false;
        continue;
      }
      const dx = v.position.x - refX;
      const dz = v.position.z - refZ;
      const distSq = dx * dx + dz * dz;
      const isDriven = this.currentVehicleId === v.id;
      const wantVisible = isDriven || distSq <= maxVisibleSq;
      if (v.rootGroup.visible !== wantVisible) {
        v.rootGroup.visible = wantVisible;
      }
      if (!wantVisible) continue;
      if (distSq <= maxShadowSq) {
        if (distSq < best1D) {
          best2Id = best1Id;
          best2D = best1D;
          best1Id = v.id;
          best1D = distSq;
        } else if (distSq < best2D) {
          best2Id = v.id;
          best2D = distSq;
        }
      }
    }

    for (const v of this.vehicles.values()) {
      if (!v.rootGroup.visible) continue;
      const allow = v.id === best1Id || v.id === best2Id;
      if (v.rootGroup.userData._vehShadowOn === allow) continue;
      v.rootGroup.userData._vehShadowOn = allow;
      v.rootGroup.traverse((obj) => {
        const ch = obj as THREE.Mesh;
        if (!ch.isMesh) return;
        if (ch.userData._baseCastShadow === undefined) {
          const mat = Array.isArray(ch.material) ? ch.material[0] : (ch.material as THREE.Material);
          const isGlassOrBasic =
            !!mat && (mat.transparent || (mat as THREE.MeshBasicMaterial).isMeshBasicMaterial);
          ch.userData._baseCastShadow = ch.castShadow && !isGlassOrBasic && ch !== v.anchorCube;
        }
        const want = allow && Boolean(ch.userData._baseCastShadow);
        if (ch.castShadow !== want) {
          ch.castShadow = want;
        }
      });
    }
  }

  // VEHICLE INTERACTION (ENTER / EXIT)
  // ==========================================
  public getNearbyVehicle(playerPos: THREE.Vector3): VehicleEntity | null {
    let best: VehicleEntity | null = null;
    let bestD = 5.8;
    for (const v of this.vehicles.values()) {
      if (!v.rootGroup.visible) continue;
      if (v.type === 'bush_plane' && !BetaFeatureManager.isEnabled('flyableBushPlane')) continue;
      const d = Math.hypot(v.position.x - playerPos.x, v.position.z - playerPos.z);
      if (d < bestD) {
        bestD = d;
        best = v;
      }
    }
    return best;
  }

  public enterVehicle(vehicleId: string): boolean {
    const v = this.vehicles.get(vehicleId);
    if (!v || !v.rootGroup.visible) return false;
    if (v.type === 'bush_plane' && !BetaFeatureManager.isEnabled('flyableBushPlane')) return false;
    if (v.needsRepair) {
      return false;
    }
    this.currentVehicleId = vehicleId;
    v.isEngineOn = true;
    if (v.type === 'bush_plane') {
      const groundFloor = Math.max(
        RealTerrainDEM.getTerrainHeight(v.position.x, v.position.z) + v.groundOffsetY - 0.015,
        getEffectiveWaterLevel(v.position.x, v.position.z) + 0.04
      );
      v.isAirborne = v.position.y > groundFloor + 0.45;
      v.velocity.y = Math.max(0, v.velocity.y);
      v.throttleLevel = Math.max(0, v.throttleLevel ?? 0);
    }
    // Immediately remove active vehicle's static collider so player & vehicle NEVER self-collide!
    this.syncParkedVehicleColliders();
    return true;
  }

  public exitVehicle(playerPos: THREE.Vector3): THREE.Vector3 {
    if (!this.currentVehicleId) return playerPos;
    const v = this.vehicles.get(this.currentVehicleId)!;
    v.isEngineOn = false;
    v.velocity.set(0, 0, 0);
    v.speedKmh = 0;
    v.signedSpeedMs = 0;
    v.steerInput = 0;
    v.isTurbo = false;
    v.isHandbraking = false;
    if (v.type === 'bush_plane') {
      v.throttleLevel = 0;
      v.isAirborne = false;
    }
    if (v.type === 'dirtbike') {
      v.rotation.z = 0;
    }
    v.rootGroup.rotation.copy(v.rotation);

    this.currentVehicleId = null;
    this.syncParkedVehicleColliders();

    // Place explorer cleanly to the driver-side left (+X local -> rotY + PI/2)
    const exitDist = v.type === 'dirtbike' ? 1.8 : v.type === 'expedition_skiff' ? 2.1 : 2.6;
    const exitPos = v.position.clone();
    exitPos.x += Math.sin(v.rotation.y + Math.PI / 2) * exitDist;
    exitPos.z += Math.cos(v.rotation.y + Math.PI / 2) * exitDist;
    CollisionSystem.resolveStaticCollisions(exitPos, 0.48, 3);
    const groundY = RealTerrainDEM.getTerrainHeight(exitPos.x, exitPos.z);
    if (v.type === 'expedition_skiff') {
      const waterY = getEffectiveWaterLevel(exitPos.x, exitPos.z);
      exitPos.y = waterY - groundY > 0.6 ? waterY - 0.55 : groundY;
    } else {
      exitPos.y = groundY;
    }
    return exitPos;
  }

  public repairHelicopter(vehicleId: string): boolean {
    const v = this.vehicles.get(vehicleId);
    if (!v || !v.needsRepair) return false;
    v.needsRepair = false;
    v.durability = 100;
    return true;
  }

  // ==========================================
  // VEHICLE PHYSICS & CONTROL SIMULATION
  // ==========================================
  public update(delta: number, keys: { [key: string]: boolean }): VehicleUpdateResult {
    // Keep parked/anchored skiffs bobbing gently on water surface
    const nowSec = performance.now() * 0.001;
    for (const veh of this.vehicles.values()) {
      if (veh.type === 'expedition_skiff' && veh.id !== this.currentVehicleId) {
        const wy = getEffectiveWaterLevel(veh.position.x, veh.position.z);
        const bob = Math.sin(nowSec * 1.9 + veh.position.x * 0.15) * 0.055;
        veh.position.y = wy + 0.12 + bob;
        veh.rootGroup.position.copy(veh.position);
        veh.rootGroup.rotation.z = Math.cos(nowSec * 1.45) * 0.032;
        if (veh.anchorCube) {
          veh.anchorCube.position.y = veh.isAnchored ? -0.58 : 0.12;
        }
      }
    }

    if (!this.currentVehicleId) {
      return { steerInput: 0, signedSpeedMs: 0, speedKmh: 0 };
    }

    const v = this.vehicles.get(this.currentVehicleId)!;
    const safeDt = Math.min(delta, 0.05);

    if (v.type === 'dirtbike') {
      this.updateGroundVehiclePhysics(v, safeDt, keys, {
        accel: 19.5,
        turboAccel: 28.0,
        reverseAccel: 11.0,
        brakeDecel: 26.0,
        handbrakeDecel: 34.0,
        maxForward: 21.5,
        maxTurbo: 28.5,
        maxReverse: -7.5,
        baseTurnRate: 2.35,
        coastDrag: 1.85,
        lateralGrip: 11.5,
        driftGrip: 3.4,
        maxClimbSlope: 0.80,
        bankGain: 0.34,
      });
    } else if (v.type === 'rover_4x4') {
      this.updateGroundVehiclePhysics(v, safeDt, keys, {
        accel: 15.5,
        turboAccel: 22.5,
        reverseAccel: 10.0,
        brakeDecel: 24.0,
        handbrakeDecel: 32.0,
        maxForward: 18.5,
        maxTurbo: 25.0,
        maxReverse: -7.2,
        baseTurnRate: 1.75,
        coastDrag: 2.05,
        lateralGrip: 10.5,
        driftGrip: 3.2,
        maxClimbSlope: 0.78,
        bankGain: 0.06,
      });
    } else if (v.type === 'bush_helicopter') {
      this.updateHelicopterPhysics(v, safeDt, keys);
    } else if (v.type === 'expedition_skiff') {
      this.updateSkiffPhysics(v, safeDt, keys);
    } else if (v.type === 'bush_plane') {
      this.updateBushPlanePhysics(v, safeDt, keys);
    }

    return {
      activePos: v.position,
      activeRotY: v.rotation.y,
      steerInput: v.steerInput,
      signedSpeedMs: v.signedSpeedMs,
      speedKmh: v.speedKmh,
      vehicleType: v.type,
    };
  }

  private updateSkiffPhysics(v: VehicleEntity, dt: number, keys: { [key: string]: boolean }) {
    const nowSec = performance.now() * 0.001;
    const throttle = (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0) - (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0);
    const steerInput = (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0) - (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0);
    const turbo = !!(keys['ShiftLeft'] || keys['ShiftRight']) && throttle > 0;

    v.steerInput = THREE.MathUtils.damp(v.steerInput, steerInput, 9.0, dt);
    v.isTurbo = turbo;

    if (v.anchorCube) {
      v.anchorCube.position.y = v.isAnchored ? -0.58 : 0.12;
    }

    // If Dive Anchor is dropped or moored, hold cleanly on water surface
    if (v.isAnchored || v.mooredPostId) {
      v.velocity.set(0, 0, 0);
      v.signedSpeedMs = 0;
      v.speedKmh = 0;
      v.engineRpm = 800;
      const wy = getEffectiveWaterLevel(v.position.x, v.position.z);
      v.position.y = wy + 0.12 + Math.sin(nowSec * 1.9) * 0.05;
      v.rotation.x = THREE.MathUtils.damp(v.rotation.x, 0, 6.0, dt);
      v.rotation.z = THREE.MathUtils.damp(v.rotation.z, Math.cos(nowSec * 1.45) * 0.03, 6.0, dt);
      v.rootGroup.position.copy(v.position);
      v.rootGroup.rotation.copy(v.rotation);
      return;
    }

    let fwdX = Math.sin(v.rotation.y);
    let fwdZ = Math.cos(v.rotation.y);
    let fwdSpeed = v.velocity.x * fwdX + v.velocity.z * fwdZ;

    if (throttle > 0) {
      const accel = turbo ? 14.0 : 9.5;
      const maxSpd = turbo ? 17.5 : 12.2;
      fwdSpeed = Math.min(maxSpd, fwdSpeed + accel * dt);
    } else if (throttle < 0) {
      fwdSpeed = Math.max(-5.2, fwdSpeed - 8.5 * dt);
    } else {
      fwdSpeed *= Math.exp(-1.55 * dt);
      if (Math.abs(fwdSpeed) < 0.06) fwdSpeed = 0;
    }

    if (Math.abs(steerInput) > 0.01) {
      const turnRate = 1.65 * (0.45 + Math.min(0.65, Math.abs(fwdSpeed) / 10.0));
      const dir = fwdSpeed >= -0.2 ? 1 : -1;
      v.rotation.y += steerInput * turnRate * dir * dt;
    }

    fwdX = Math.sin(v.rotation.y);
    fwdZ = Math.cos(v.rotation.y);
    v.velocity.x = fwdX * fwdSpeed;
    v.velocity.z = fwdZ * fwdSpeed;

    const nextX = v.position.x + v.velocity.x * dt;
    const nextZ = v.position.z + v.velocity.z * dt;
    const nextWaterY = getEffectiveWaterLevel(nextX, nextZ);
    const nextGroundY = RealTerrainDEM.getRawHeight(nextX, nextZ);

    // Stop cleanly before beaching onto dry land (> waterY - 0.34m)
    if (nextWaterY - nextGroundY >= 0.34) {
      v.position.x = nextX;
      v.position.z = nextZ;
    } else {
      v.velocity.multiplyScalar(0.15);
      fwdSpeed *= 0.15;
    }

    const wy = getEffectiveWaterLevel(v.position.x, v.position.z);
    const waveBob = Math.sin(nowSec * 2.4 + v.position.x * 0.2) * 0.06;
    v.position.y = THREE.MathUtils.damp(v.position.y, wy + 0.12 + waveBob, 14.0, dt);

    const bowPitch = -THREE.MathUtils.clamp(fwdSpeed / 18.0, -0.05, 0.14);
    const bankRoll = -v.steerInput * Math.min(1, Math.abs(fwdSpeed) / 8.0) * 0.14;
    v.rotation.x = THREE.MathUtils.damp(v.rotation.x, bowPitch, 6.0, dt);
    v.rotation.z = THREE.MathUtils.damp(v.rotation.z, bankRoll + Math.cos(nowSec * 1.6) * 0.025, 6.0, dt);

    if (v.handlebars) {
      v.handlebars.rotation.y = THREE.MathUtils.damp(v.handlebars.rotation.y, -v.steerInput * 0.48, 12.0, dt);
    }
    if (v.propeller) {
      v.propeller.rotation.z += (4.0 + Math.abs(fwdSpeed) * 2.6) * dt;
    }

    v.signedSpeedMs = fwdSpeed;
    v.speedKmh = Math.round(Math.abs(fwdSpeed) * 3.6);
    v.engineRpm = Math.round(850 + (Math.abs(fwdSpeed) / 17.5) * 4800);
    v.rootGroup.position.copy(v.position);
    v.rootGroup.rotation.copy(v.rotation);
  }

  /**
   * Frame-rate-independent ground vehicle driving physics with:
   * - W/Up forward throttle, S/Down brake & reverse, A/D steer, Space handbrake, Shift turbo boost
   * - Forward/lateral velocity decomposition (crisp cornering, no high-FPS drag stall at 0 km/h)
   * - Tangential collision sliding (grazing a rock never traps the vehicle at 0 km/h)
   * - Slope-climbing traction + smooth terrain-normal chassis pitch/roll alignment
   */
  private updateGroundVehiclePhysics(
    v: VehicleEntity,
    dt: number,
    keys: { [key: string]: boolean },
    cfg: {
      accel: number;
      turboAccel: number;
      reverseAccel: number;
      brakeDecel: number;
      handbrakeDecel: number;
      maxForward: number;
      maxTurbo: number;
      maxReverse: number;
      baseTurnRate: number;
      coastDrag: number;
      lateralGrip: number;
      driftGrip: number;
      maxClimbSlope: number;
      bankGain: number;
    }
  ) {
    const throttle = (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0) - (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0);
    // In Three.js right-handed Y-up: +yaw turns +Z toward +X (driver's LEFT), -yaw turns toward -X (driver's RIGHT)
    const steerInput = (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0) - (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0);
    const handbrake = !!keys['Space'];
    const turbo = !!(keys['ShiftLeft'] || keys['ShiftRight']) && throttle > 0 && !handbrake;

    v.steerInput = THREE.MathUtils.damp(v.steerInput, steerInput, 12.0, dt);
    v.isTurbo = turbo;
    v.isHandbraking = handbrake;

    // 1. Decompose horizontal velocity into vehicle forward (+Z local) and lateral (+X local) axes
    let fwdX = Math.sin(v.rotation.y);
    let fwdZ = Math.cos(v.rotation.y);
    let leftX = Math.cos(v.rotation.y);
    let leftZ = -Math.sin(v.rotation.y);

    let fwdSpeed = v.velocity.x * fwdX + v.velocity.z * fwdZ;
    let latSpeed = v.velocity.x * leftX + v.velocity.z * leftZ;

    // 2. Sample terrain normal under vehicle for realistic hill-climbing traction & chassis pitch/roll
    const sn = RealTerrainDEM.sampleSurfaceNormal(v.position.x, v.position.z, v.type === 'dirtbike' ? 0.9 : 1.5);
    // uphillDot > 0 when nose points uphill (against downhill horizontal normal)
    const uphillDot = -(fwdX * sn.nx + fwdZ * sn.nz);
    const climbTorqueScale =
      uphillDot > 0.12
        ? THREE.MathUtils.clamp(1.0 - (uphillDot - 0.12) * 0.45, 0.58, 1.0)
        : 1.0;
    // Gentle gravity assist on steep slopes (never overwhelms low-gear 4x4/enduro torque)
    const slopeGravity = -uphillDot * 3.2;

    // 3. Longitudinal throttle / braking / reverse / handbrake / coasting (100% frame-rate independent!)
    if (handbrake) {
      const decel = cfg.handbrakeDecel * dt;
      if (Math.abs(fwdSpeed) <= decel) {
        fwdSpeed = 0;
      } else {
        fwdSpeed -= Math.sign(fwdSpeed) * decel;
      }
    } else if (throttle > 0) {
      if (fwdSpeed < -0.5) {
        // Braking from reverse before launching forward
        fwdSpeed += cfg.brakeDecel * dt;
      } else {
        const a = (turbo ? cfg.turboAccel : cfg.accel) * climbTorqueScale;
        const maxSpd = turbo ? cfg.maxTurbo : cfg.maxForward;
        fwdSpeed = Math.min(maxSpd, fwdSpeed + (a + Math.max(0, slopeGravity)) * dt);
      }
    } else if (throttle < 0) {
      if (fwdSpeed > 0.5) {
        // Active service braking
        fwdSpeed -= cfg.brakeDecel * dt;
      } else {
        fwdSpeed = Math.max(cfg.maxReverse, fwdSpeed - cfg.reverseAccel * climbTorqueScale * dt);
      }
    } else {
      // Natural rolling resistance & engine braking
      fwdSpeed += slopeGravity * 0.35 * dt;
      fwdSpeed *= Math.exp(-cfg.coastDrag * dt);
      if (Math.abs(fwdSpeed) < 0.08) fwdSpeed = 0;
    }

    // 4. Responsive Steering (engages smoothly even at slow start speed, reverses when backing up)
    const absSpeed = Math.abs(fwdSpeed);
    if (Math.abs(steerInput) > 0.01 && (absSpeed > 0.15 || Math.abs(throttle) > 0)) {
      const speedSteerGain = THREE.MathUtils.clamp(absSpeed / 3.2, 0.28, 1.0);
      const highSpeedTaper = 1.0 / (1.0 + absSpeed * 0.028);
      const turnDir = fwdSpeed >= -0.25 ? 1 : -1;
      const handbrakeBoost = handbrake ? 1.32 : 1.0;
      v.rotation.y += steerInput * cfg.baseTurnRate * speedSteerGain * highSpeedTaper * handbrakeBoost * turnDir * dt;
    }

    // Recompute basis after yaw update and damp lateral tire slip (tight grip normally, fun slide on handbrake)
    fwdX = Math.sin(v.rotation.y);
    fwdZ = Math.cos(v.rotation.y);
    leftX = Math.cos(v.rotation.y);
    leftZ = -Math.sin(v.rotation.y);
    latSpeed *= Math.exp(-(handbrake ? cfg.driftGrip : cfg.lateralGrip) * dt);

    v.velocity.x = fwdX * fwdSpeed + leftX * latSpeed;
    v.velocity.z = fwdZ * fwdSpeed + leftZ * latSpeed;

    // 5. Integrate horizontal position with tangential collision sliding (never deadlocks at 0 km/h!)
    const prevX = v.position.x;
    const prevZ = v.position.z;
    this._stepDirScratch.dx = v.velocity.x * dt;
    this._stepDirScratch.dz = v.velocity.z * dt;
    const stepDir = this._stepDirScratch;
    v.position.x += stepDir.dx;
    v.position.z += stepDir.dz;

    // Allow vehicles to climb rugged badlands & glacial trails up to maxClimbSlope, sliding along sheer cliffs
    const hitCliff = CollisionSystem.resolveTerrainCliffBlocking(prevX, prevZ, v.position, cfg.maxClimbSlope);
    const hitProp = CollisionSystem.resolveStaticCollisions(
      v.position,
      this.getVehicleCollisionRadius(v.type),
      3,
      v.id,
      stepDir
    );

    if (hitCliff || hitProp) {
      // Preserve tangential sliding speed along obstacle/cliff instead of freezing to 0 km/h
      const actualDx = v.position.x - prevX;
      const actualDz = v.position.z - prevZ;
      const actualFwd = (actualDx * fwdX + actualDz * fwdZ) / Math.max(0.001, dt);
      v.velocity.x = actualDx / Math.max(0.001, dt);
      v.velocity.z = actualDz / Math.max(0.001, dt);
      fwdSpeed = actualFwd;
    }

    // 6. Smooth wheel height clamping to exact triangle terrain surface using Box3 tire groundOffsetY
    const targetGroundY = RealTerrainDEM.getTerrainHeight(v.position.x, v.position.z) + v.groundOffsetY - 0.015;
    if (Math.abs(v.position.y - targetGroundY) > 1.8) {
      v.position.y = targetGroundY;
    } else {
      v.position.y = THREE.MathUtils.damp(v.position.y, targetGroundY, 24.0, dt);
    }

    // 7. Smooth terrain-aligned pitch + roll (plus Dirtbike lean into A/D turns!)
    const snNow = RealTerrainDEM.sampleSurfaceNormal(v.position.x, v.position.z, v.type === 'dirtbike' ? 0.9 : 1.5);
    const slopePitch = Math.asin(THREE.MathUtils.clamp(fwdX * snNow.nx + fwdZ * snNow.nz, -0.58, 0.58));
    const slopeRoll = Math.asin(THREE.MathUtils.clamp(-(leftX * snNow.nx + leftZ * snNow.nz), -0.45, 0.45));
    const turnLeanSpeed = THREE.MathUtils.clamp(absSpeed / 8.0, 0, 1.0);
    // Turning left (+steerInput) leans Dirtbike left (-Z roll in right-handed +Z forward coords? Wait:
    // +Z forward, +Y up, +X left. Rotating +Y toward +X (leaning LEFT) is a NEGATIVE rotation around +Z!
    // Check: R_z(-theta) * [0, 1, 0] = [+sin(theta), cos(theta), 0] = leans toward +X (LEFT)! YES!)
    const turnRoll =
      v.type === 'dirtbike'
        ? -v.steerInput * cfg.bankGain * turnLeanSpeed
        : v.steerInput * cfg.bankGain * turnLeanSpeed; // Rover body rolls slightly outward in corners!

    v.rotation.x = THREE.MathUtils.damp(v.rotation.x, slopePitch, 10.0, dt);
    v.rotation.z = THREE.MathUtils.damp(v.rotation.z, slopeRoll + turnRoll, 10.0, dt);

    // 8. Live speedometer, engine RPM, signed wheel spin & steering visuals
    const linearSpeed = Math.hypot(v.velocity.x, v.velocity.z);
    v.signedSpeedMs = fwdSpeed;
    v.speedKmh = Math.round(linearSpeed * 3.6);
    v.engineRpm = Math.round(900 + (linearSpeed / cfg.maxTurbo) * 5800 + (turbo ? 900 : 0));

    const wheelSpinDelta = (fwdSpeed / Math.max(0.2, v.wheelRadius)) * dt;
    for (let i = 0; i < v.wheels.length; i++) {
      v.wheels[i].rotation.x += wheelSpinDelta;
    }

    if (v.handlebars) {
      v.handlebars.rotation.y = THREE.MathUtils.damp(v.handlebars.rotation.y, v.steerInput * 0.42, 14.0, dt);
    }
    if (v.steeringWheel) {
      v.steeringWheel.rotation.z = THREE.MathUtils.damp(v.steeringWheel.rotation.z, -v.steerInput * 0.95, 14.0, dt);
    }
    if (v.frontWheelPivots) {
      for (let i = 0; i < v.frontWheelPivots.length; i++) {
        v.frontWheelPivots[i].rotation.y = THREE.MathUtils.damp(
          v.frontWheelPivots[i].rotation.y,
          v.steerInput * 0.40,
          14.0,
          dt
        );
      }
    }

    v.rootGroup.position.copy(v.position);
    v.rootGroup.rotation.copy(v.rotation);
  }

  private updateHelicopterPhysics(v: VehicleEntity, dt: number, keys: { [key: string]: boolean }) {
    if (v.mainRotor) v.mainRotor.rotation.y += 24.0 * dt;
    if (v.tailRotor) v.tailRotor.rotation.x += 32.0 * dt;

    let lift = 0;
    let pitch = 0;
    let roll = 0;
    let yaw = 0;

    if (keys['Space']) lift += 16.5;
    if (keys['ShiftLeft'] || keys['ControlLeft']) lift -= 12.5;

    if (keys['KeyW'] || keys['ArrowUp']) pitch += 1.25;
    if (keys['KeyS'] || keys['ArrowDown']) pitch -= 1.25;
    if (keys['KeyA'] || keys['ArrowLeft']) roll += 1.2;
    if (keys['KeyD'] || keys['ArrowRight']) roll -= 1.2;

    if (keys['KeyQ']) yaw += 1.8;
    if (keys['KeyE']) yaw -= 1.8;

    v.steerInput = THREE.MathUtils.damp(v.steerInput, roll, 8.0, dt);
    v.rotation.y += yaw * dt;
    v.rotation.x = THREE.MathUtils.damp(v.rotation.x, pitch * 0.30, 4.5, dt);
    v.rotation.z = THREE.MathUtils.damp(v.rotation.z, -roll * 0.30, 4.5, dt);

    v.velocity.y += lift * dt - 9.8 * dt * 0.42;
    v.velocity.y *= Math.exp(-2.8 * dt);

    const fwdX = Math.sin(v.rotation.y);
    const fwdZ = Math.cos(v.rotation.y);
    const leftX = Math.cos(v.rotation.y);
    const leftZ = -Math.sin(v.rotation.y);
    v.velocity.x += (fwdX * pitch + leftX * roll) * 14.0 * dt;
    v.velocity.z += (fwdZ * pitch + leftZ * roll) * 14.0 * dt;
    const hDamp = Math.exp(-1.9 * dt);
    v.velocity.x *= hDamp;
    v.velocity.z *= hDamp;

    v.position.x += v.velocity.x * dt;
    v.position.y += v.velocity.y * dt;
    v.position.z += v.velocity.z * dt;

    const groundY = RealTerrainDEM.getTerrainHeight(v.position.x, v.position.z) + v.groundOffsetY - 0.015;
    if (v.position.y < groundY) {
      v.position.y = groundY;
      v.velocity.y = Math.max(0, v.velocity.y);
    }

    const linearSpeed = Math.hypot(v.velocity.x, v.velocity.z);
    v.signedSpeedMs = v.velocity.x * fwdX + v.velocity.z * fwdZ;
    v.speedKmh = Math.round(linearSpeed * 3.6);
    v.rootGroup.position.copy(v.position);
    v.rootGroup.rotation.copy(v.rotation);
  }

  /**
   * [BETA] Strict Blockbench Camp Propeller Bush Plane (BoxGeometry ONLY + NearestFilter pixel paint)
   * High-wing STOL tundra bush plane for rapid 6000m–9200m continental recon!
   */
  private createBushPlane(id: string, pos: THREE.Vector3): void {
    const root = new THREE.Group();
    root.position.copy(pos);
    const bodyCream = AssetCache.getPixelPaintMaterial('#efe7d6', 0.42, 0.14);
    const stripeRed = AssetCache.getPixelPaintMaterial('#c93b2b', 0.44, 0.16);
    const darkMetal = AssetCache.getPixelPaintMaterial('#2d333b', 0.45, 0.65);
    const propSteel = AssetCache.getPixelPaintMaterial('#94a3b8', 0.32, 0.78);
    const tireMat = AssetCache.getPixelPaintMaterial('#1c1e21', 0.92, 0.05);
    const rimMat = AssetCache.getPixelPaintMaterial('#cbd5e1', 0.38, 0.65);
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xaad8ec,
      transparent: true,
      opacity: 0.36,
      roughness: 0.12,
      metalness: 0.2,
    });
    this.ownedMaterials.push(glassMat);

    // Main fuselage + engine cowling + tapered tail boom (+Z is nose forward)
    this.addBox(root, 1.56, 1.44, 3.35, [0, 1.48, 0.42], [0, 0, 0], bodyCream);
    this.addBox(root, 1.60, 0.30, 3.42, [0, 1.32, 0.42], [0, 0, 0], stripeRed);
    this.addBox(root, 1.32, 1.12, 1.45, [0, 1.42, 2.75], [0, 0, 0], stripeRed);
    this.addBox(root, 1.18, 0.96, 2.65, [0, 1.42, -2.25], [0, 0, 0], bodyCream);
    this.addBox(root, 0.86, 0.68, 2.15, [0, 1.48, -4.35], [0, 0, 0], bodyCream);

    // Panoramic cockpit cabin glass + roof frame
    this.addBox(root, 1.48, 0.72, 1.75, [0, 2.18, 0.72], [0, 0, 0], glassMat, false);
    this.addBox(root, 1.54, 0.16, 1.85, [0, 2.58, 0.70], [0, 0, 0], bodyCream);
    this.addBox(root, 1.46, 0.14, 0.56, [0, 2.15, 1.78], [-0.42, 0, 0], darkMetal);

    // High-mounted wide STOL bush wings (10.4m wingspan) + red wingtips + lift struts
    this.addBox(root, 10.4, 0.22, 1.72, [0, 2.62, 0.68], [0, 0, 0], bodyCream);
    this.addBox(root, 0.72, 0.26, 1.76, [-5.15, 2.62, 0.68], [0, 0, 0], stripeRed);
    this.addBox(root, 0.72, 0.26, 1.76, [5.15, 2.62, 0.68], [0, 0, 0], stripeRed);
    this.addBox(root, 0.12, 2.18, 0.14, [-2.05, 1.72, 0.68], [0, 0, 0.74], darkMetal);
    this.addBox(root, 0.12, 2.18, 0.14, [2.05, 1.72, 0.68], [0, 0, -0.74], darkMetal);

    // Empennage: vertical fin + rudder + horizontal stabilizer
    this.addBox(root, 0.20, 1.92, 1.45, [0, 2.52, -4.95], [0, 0, 0], stripeRed);
    this.addBox(root, 3.65, 0.16, 1.05, [0, 1.76, -5.02], [0, 0, 0], bodyCream);

    // Nose propeller hub + twin spinning blades
    const propGroup = new THREE.Group();
    propGroup.position.set(0, 1.44, 3.56);
    root.add(propGroup);
    this.addBox(propGroup, 0.36, 0.36, 0.32, [0, 0, 0.08], [0, 0, 0], darkMetal);
    this.addBox(propGroup, 0.22, 2.38, 0.08, [0, 0, 0.16], [0, 0, 0], propSteel);
    this.addBox(propGroup, 0.22, 0.26, 0.10, [0, 1.12, 0.16], [0, 0, 0], stripeRed);
    this.addBox(propGroup, 0.22, 0.26, 0.10, [0, -1.12, 0.16], [0, 0, 0], stripeRed);

    // Tundra STOL landing gear struts, cross-brace, axles + oversized Blockbench bush tires + attached tail wheel
    const wheels: THREE.Object3D[] = [];
    this.addBox(root, 0.16, 1.18, 0.18, [-1.05, 0.85, 1.25], [0, 0, -0.32], darkMetal);
    this.addBox(root, 0.16, 1.18, 0.18, [1.05, 0.85, 1.25], [0, 0, 0.32], darkMetal);
    this.addBox(root, 0.12, 1.14, 0.14, [-0.96, 0.82, 0.78], [0.58, 0, -0.30], darkMetal);
    this.addBox(root, 0.12, 1.14, 0.14, [0.96, 0.82, 0.78], [0.58, 0, 0.30], darkMetal);
    this.addBox(root, 1.92, 0.08, 0.10, [0, 0.70, 1.25], [0, 0, 0], darkMetal);
    this.addBox(root, 0.34, 0.14, 0.14, [-1.22, 0.48, 1.28], [0, 0, 0], darkMetal);
    this.addBox(root, 0.34, 0.14, 0.14, [1.22, 0.48, 1.28], [0, 0, 0], darkMetal);
    for (const sx of [-1.26, 1.26]) {
      const w = this.buildBlockbenchWheel(0.48, 0.36, tireMat, rimMat);
      w.position.set(sx, 0.48, 1.28);
      root.add(w);
      wheels.push(w);
    }
    // Tail wheel oleo strut, fork yoke & axle anchored directly into tail boom underside
    this.addBox(root, 0.11, 1.08, 0.12, [0, 0.74, -4.88], [0.46, 0, 0], darkMetal);
    this.addBox(root, 0.06, 0.24, 0.10, [-0.11, 0.34, -5.06], [0.32, 0, 0], darkMetal);
    this.addBox(root, 0.06, 0.24, 0.10, [0.11, 0.34, -5.06], [0.32, 0, 0], darkMetal);
    this.addBox(root, 0.28, 0.10, 0.10, [0, 0.26, -5.12], [0, 0, 0], darkMetal);
    const tailWheel = this.buildBlockbenchWheel(0.24, 0.18, tireMat, rimMat);
    tailWheel.position.set(0, 0.26, -5.12);
    root.add(tailWheel);
    wheels.push(tailWheel);

    // Pilot seat socket
    const seatSocket = new THREE.Group();
    seatSocket.position.set(0.32, 1.38, 0.85);
    root.add(seatSocket);

    const gunnerSeatSocket = new THREE.Group();
    gunnerSeatSocket.position.set(-0.32, 1.38, 0.85);
    root.add(gunnerSeatSocket);

    const headlight = new THREE.SpotLight(0xfff4d6, 3.2, 55, Math.PI / 5, 0.35, 1.2);
    headlight.position.set(0, 1.35, 3.5);
    headlight.target.position.set(0, -1.5, 22);
    root.add(headlight);
    root.add(headlight.target);

    bakeStaticGroupToAtlasMesh('bush_plane_prop', propGroup, {
      forceCastShadow: false,
      forceReceiveShadow: false,
      namePrefix: 'BushPlaneProp',
    });
    bakeStaticGroupToAtlasMesh('bush_plane_body', root, {
      skipObjects: new Set<THREE.Object3D>([propGroup, seatSocket, gunnerSeatSocket, headlight, headlight.target, ...wheels]),
      namePrefix: 'BushPlaneBody',
    });

    const groundOffsetY = this.computeVehicleGroundOffset(root);
    this.scene.add(root);

    const entity: VehicleEntity = {
      id,
      type: 'bush_plane',
      name: '[BETA] Camp Bush Plane',
      rootGroup: root,
      seatSocket,
      gunnerSeatSocket,
      position: pos.clone(),
      rotation: new THREE.Euler(0, 0.4, 0, 'YXZ'),
      velocity: new THREE.Vector3(),
      speedKmh: 0,
      signedSpeedMs: 0,
      steerInput: 0,
      isTurbo: false,
      isHandbraking: false,
      engineRpm: 800,
      isEngineOn: false,
      needsRepair: false,
      durability: 100,
      throttleLevel: 0,
      isAirborne: false,
      headlight,
      propeller: propGroup,
      wheels,
      wheelRadius: 0.48,
      groundOffsetY,
    };
    this.vehicles.set(id, entity);
    this.groundVehicleFlush(entity, false);
  }

  private updateBushPlanePhysics(v: VehicleEntity, dt: number, keys: { [key: string]: boolean }) {
    const throttleIn = (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0) - (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0);
    const turnIn = (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0) - (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0);
    const climbIn = (keys['Space'] ? 1 : 0) - (keys['ControlLeft'] || keys['ControlRight'] ? 1 : 0);
    const turbo = !!(keys['ShiftLeft'] || keys['ShiftRight']);

    const curThrottle = v.throttleLevel ?? 0;
    let nextThrottle = curThrottle;
    if (throttleIn > 0) {
      nextThrottle = Math.min(1.0, curThrottle + dt * (v.isAirborne ? 1.45 : 2.35));
    } else if (throttleIn < 0) {
      nextThrottle = Math.max(0.0, curThrottle - dt * 1.15);
    } else if (!v.isAirborne) {
      nextThrottle = Math.max(0.0, curThrottle - dt * 0.35);
    }
    v.throttleLevel = nextThrottle;
    v.isTurbo = turbo && nextThrottle > 0.35;
    v.steerInput = THREE.MathUtils.damp(v.steerInput, turnIn, 6.5, dt);

    const groundY = Math.max(
      RealTerrainDEM.getTerrainHeight(v.position.x, v.position.z) + v.groundOffsetY - 0.015,
      getEffectiveWaterLevel(v.position.x, v.position.z) + 0.04
    );
    const altitudeAGL = Math.max(0, v.position.y - groundY);

    // Spin nose propeller briskly
    if (v.propeller) {
      v.propeller.rotation.z += (6.0 + nextThrottle * 36.0 + (v.isTurbo ? 14.0 : 0)) * dt;
    }

    // Target cruise speed: 0 -> 58 m/s (208 km/h), Turbo -> 76 m/s (274 km/h)
    // Strong STOL ground acceleration ensures [W] + [Space] reaches liftoff speed (> 8.5 m/s / ~31 km/h) in ~0.9-1.2s!
    const wasAirborne = Boolean(v.isAirborne) && altitudeAGL > 0.25;
    const maxAirSpeed = v.isTurbo ? 76.0 : 58.0;
    const minFlightSpeed = wasAirborne ? 15.0 : 0.0;
    const targetSpeed = Math.max(minFlightSpeed, nextThrottle * maxAirSpeed);
    const speedRate = throttleIn < 0 && !wasAirborne ? 4.6 : !wasAirborne && throttleIn > 0 ? 3.5 : 1.75;
    let fwdSpeed = THREE.MathUtils.damp(v.signedSpeedMs, targetSpeed, speedRate, dt);
    if (!wasAirborne && nextThrottle <= 0.02 && fwdSpeed < 0.25) fwdSpeed = 0;

    const airborne = altitudeAGL > 0.28 || (climbIn > 0 && fwdSpeed >= 8.2);
    v.isAirborne = airborne;

    // Coordinated bank & yaw turn
    const turnRate = airborne ? 1.05 : 1.35 * Math.min(1, fwdSpeed / 4.5 + 0.28);
    v.rotation.y += v.steerInput * turnRate * dt;

    // Vertical climb / glide / smooth touchdown flare (zero ground-scrape penalty)
    let targetVy = 0;
    if (climbIn > 0 && (airborne || fwdSpeed >= 7.8)) {
      const liftRatio = THREE.MathUtils.clamp((fwdSpeed - 6.8) / 11.0, 0.48, 1.0);
      targetVy = 18.5 * liftRatio;
    } else if (climbIn < 0 && airborne) {
      targetVy = -14.5;
    } else if (airborne) {
      // Gentle stable flight when throttle >= 0.22, smooth descent flare if throttle cut for landing!
      targetVy = nextThrottle < 0.22 ? -5.5 : 0.0;
    }
    v.velocity.y = THREE.MathUtils.damp(v.velocity.y, targetVy, climbIn > 0 ? 7.0 : 4.8, dt);

    const fwdX = Math.sin(v.rotation.y);
    const fwdZ = Math.cos(v.rotation.y);
    v.velocity.x = fwdX * fwdSpeed;
    v.velocity.z = fwdZ * fwdSpeed;

    v.position.x += v.velocity.x * dt;
    v.position.y += v.velocity.y * dt;
    v.position.z += v.velocity.z * dt;

    // Ceiling & smooth landing gear touchdown (flush with exact Box3 tire groundOffsetY; zero terrain damage!)
    const newGroundY = Math.max(
      RealTerrainDEM.getTerrainHeight(v.position.x, v.position.z) + v.groundOffsetY - 0.015,
      getEffectiveWaterLevel(v.position.x, v.position.z) + 0.04
    );
    const maxCeilY = newGroundY + 260;
    if (v.position.y > maxCeilY) {
      v.position.y = maxCeilY;
      v.velocity.y = Math.min(0, v.velocity.y);
    }
    if (v.position.y <= newGroundY) {
      v.position.y = newGroundY;
      if (v.velocity.y < 0) v.velocity.y = 0;
      if (!(climbIn > 0 && fwdSpeed >= 8.2)) {
        v.isAirborne = false;
      }
    }

    // Visual pitch & banking roll
    const targetPitch = v.isAirborne
      ? THREE.MathUtils.clamp(-v.velocity.y / 36.0, -0.34, 0.32)
      : climbIn > 0 && fwdSpeed >= 6.0
        ? -0.14
        : -0.05 * Math.min(1, fwdSpeed / 10.0);
    const targetRoll = v.isAirborne ? -v.steerInput * 0.46 : 0;
    v.rotation.x = THREE.MathUtils.damp(v.rotation.x, targetPitch, 5.5, dt);
    v.rotation.z = THREE.MathUtils.damp(v.rotation.z, targetRoll, 5.5, dt);

    // Spin tundra wheels on ground roll
    if (!v.isAirborne && fwdSpeed > 0.1) {
      const spin = (fwdSpeed * dt) / v.wheelRadius;
      for (const w of v.wheels) w.rotation.x += spin;
    }

    v.signedSpeedMs = fwdSpeed;
    v.speedKmh = Math.round(Math.abs(fwdSpeed) * 3.6);
    v.engineRpm = Math.round(900 + nextThrottle * 2400 + (v.isTurbo ? 500 : 0));
    v.rootGroup.position.copy(v.position);
    v.rootGroup.rotation.copy(v.rotation);
  }

  public exportVehiclePoses(): SavedVehiclePose[] {
    const out: SavedVehiclePose[] = [];
    for (const v of this.vehicles.values()) {
      out.push({
        id: v.id,
        type: v.type,
        x: Number(v.position.x.toFixed(2)),
        y: Number(v.position.y.toFixed(2)),
        z: Number(v.position.z.toFixed(2)),
        rotY: Number(v.rotation.y.toFixed(3)),
        durability: Math.round(v.durability ?? 100),
        isAnchored: v.isAnchored,
      });
    }
    return out;
  }

  public applySavedVehiclePoses(poses: SavedVehiclePose[]): void {
    for (const p of poses) {
      let v = this.vehicles.get(p.id);
      if (!v && p.type === 'expedition_skiff') {
        const wPos = this.findSafeWaterPos(p.x, p.z);
        this.createExpeditionSkiff(p.id, wPos);
        v = this.vehicles.get(p.id);
      }
      if (!v) continue;
      if (v.type === 'expedition_skiff') {
        const wy = getEffectiveWaterLevel(p.x, p.z);
        const gy = RealTerrainDEM.getRawHeight(p.x, p.z);
        if (wy - gy >= 0.65) {
          v.position.set(p.x, wy + 0.12, p.z);
        } else {
          v.position.copy(this.findSafeWaterPos(p.x, p.z));
        }
        v.isAnchored = p.isAnchored ?? true;
      } else {
        v.position.set(p.x, RealTerrainDEM.getTerrainHeight(p.x, p.z), p.z);
        v.rotation.set(0, p.rotY ?? 0, 0, 'YXZ');
        v.durability = p.durability ?? 100;
        this.groundVehicleFlush(v, true);
        continue;
      }
      v.rotation.set(0, p.rotY ?? 0, 0, 'YXZ');
      v.durability = p.durability ?? 100;
      v.rootGroup.position.copy(v.position);
      v.rootGroup.rotation.copy(v.rotation);
    }
    this.syncBetaBushPlaneVisibility();
    this.syncParkedVehicleColliders();
  }

  public dispose() {
    for (const v of this.vehicles.values()) {
      CollisionSystem.removeVehicleCollider(v.id);
      v.rootGroup.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry.dispose();
        }
      });
      this.scene.remove(v.rootGroup);
    }
    this.ownedMaterials.forEach((m) => m.dispose());
    this.ownedMaterials = [];
    this.vehicles.clear();
  }
}
