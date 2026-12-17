import * as THREE from 'three';
import { CreatureState, ExpeditionRegionId, Species } from '../types/paleo';
import { AquaticBoundaryAI } from './AquaticBoundaryAI';
import { CreatureMotionData } from './CreatureAI';
import { classifyEromangaState, classifyUnifiedContinentRegion } from './EromangaBiome';
import { validateCretaceousSectorSpawn } from '../data/cretaceousUniverseRoster';
import { getEraWorldSpec } from './EraWorldRegistry';
import { getLaramidiaSlice } from './LaramidiaBiome';
import { getActiveRegion } from './PermianCutlerBiome';
import { RealAudioEngine } from './RealAudioEngine';
import { RealTerrainDEM } from './RealTerrainDEM';
import { CollisionSystem } from './CollisionSystem';
import { WaterEventSystem } from './WaterEventSystem';
import { WorldCalendar } from './WorldCalendar';
import { getZealandiaSlice } from './ZealandiaBiome';

export type DynamicWildlifeEventKind =
  | 'migrating_herbivore_herd'
  | 'predator_pack_chase'
  | 'migrating_carnivore_pair'
  | 'sky_crossing_flock'
  | 'coastal_feeding_surge'
  | 'lurking_predator_ambush';

export interface ActiveWildlifeDirectorContext {
  playerPos: THREE.Vector3;
  playerLookYaw: number;
  playerInVehicle: boolean;
  playerAboveGround: number;
  isInBuildMode?: boolean;
  isGatheringOrMining?: boolean;
  isIndoors?: boolean;
  repellentBeacons?: { x: number; z: number; radius: number }[];
  campfires?: { id: string; x: number; y: number; z: number }[];
  waterEvents?: WaterEventSystem;
  activeCount: number;
  maxActiveRigs: number;
  getCandidateSpecies: (px: number, pz: number) => Species[];
  getActiveCreatures: () => Array<{ state: CreatureState; motion: CreatureMotionData }>;
  recycleDistantRigs: (neededSlots: number, px: number, pz: number, minDist?: number) => number;
  spawnEventCreature: (
    species: Species,
    x: number,
    z: number,
    opts?: {
      isJuvenile?: boolean;
      isHerdLeader?: boolean;
      herdId?: string | null;
      behavior?: CreatureState['behavior'];
      targetPosition?: { x: number; y: number; z: number } | null;
      targetCreatureId?: string | null;
      isAmbushStalker?: boolean;
      ambushTargetKind?: 'stalk_prey' | 'stalk_player';
      rotationY?: number;
    }
  ) => string;
  createEventHerd?: (
    species: Species,
    memberIds: string[],
    anchorX: number,
    anchorZ: number
  ) => string | null;
  onFieldSightingToast?: (message: string) => void;
}

interface BaitfishBoilState {
  active: boolean;
  x: number;
  y: number;
  z: number;
  timer: number;
  splashTimer: number;
}

const MAX_BAITFISH_INSTANCES = 40;
const BAITFISH_PHASES = Array.from({ length: MAX_BAITFISH_INSTANCES }, (_, i) => i * 0.73);

export class WildlifeEventsDirector {
  private readonly baitfishMesh: THREE.InstancedMesh;
  private readonly baitfishMat: THREE.MeshStandardMaterial;
  private readonly boil: BaitfishBoilState = {
    active: false,
    x: 0,
    y: 0,
    z: 0,
    timer: 0,
    splashTimer: 0,
  };

  private eventCooldown = 26.0;
  private ambushCooldown = 38.0;
  private lastEventKind: DynamicWildlifeEventKind | null = null;
  private elapsed = 0;

  // Scratch objects (zero per-frame allocations!)
  private readonly scratchMat = new THREE.Matrix4();
  private readonly scratchPos = new THREE.Vector3();
  private readonly scratchQuat = new THREE.Quaternion();
  private readonly scratchEuler = new THREE.Euler();
  private readonly scratchScale = new THREE.Vector3();
  private readonly scratchSplashPos = new THREE.Vector3();

  constructor(private readonly scene: THREE.Scene) {
    const geo = new THREE.BoxGeometry(0.14, 0.1, 0.38);
    this.baitfishMat = new THREE.MeshStandardMaterial({
      color: 0x8cc7d4,
      roughness: 0.35,
      metalness: 0.28,
    });
    this.baitfishMesh = new THREE.InstancedMesh(geo, this.baitfishMat, MAX_BAITFISH_INSTANCES);
    this.baitfishMesh.castShadow = false;
    this.baitfishMesh.receiveShadow = false;
    this.baitfishMesh.frustumCulled = false;
    this.baitfishMesh.count = 0;
    this.baitfishMesh.visible = false;
    this.scene.add(this.baitfishMesh);
  }

  public reset(): void {
    this.eventCooldown = 24.0 + Math.random() * 10.0;
    this.ambushCooldown = 34.0;
    this.boil.active = false;
    this.boil.timer = 0;
    this.baitfishMesh.count = 0;
    this.baitfishMesh.visible = false;
  }

  private isZoneBlockedForEvents(region: ExpeditionRegionId, px: number, pz: number): boolean {
    if (getEraWorldSpec(region).isModernSanctuary) return true;
    if (region === 'eromanga_winton' && classifyUnifiedContinentRegion(px, pz) === 'australia_png') {
      if (classifyEromangaState(px, pz) === 'tas') return true;
    }
    if (region === 'zealandia') {
      const zSlice = getZealandiaSlice();
      if (zSlice === 'nc_reemergence_30ma') return true;
    }
    return false;
  }

  private filterPureSpecies(
    candidates: Species[],
    region: ExpeditionRegionId,
    px: number,
    pz: number
  ): Species[] {
    const slice = getLaramidiaSlice();
    const zSlice = region === 'zealandia' ? getZealandiaSlice() : null;
    const isPng =
      region === 'eromanga_winton' &&
      classifyUnifiedContinentRegion(px, pz) === 'australia_png' &&
      classifyEromangaState(px, pz) === 'png';
    return candidates.filter((sp) => {
      if (sp.rigTemplate === 'prehistoric_insect' || sp.rigTemplate === 'prehistoric_arachnid') {
        return false;
      }
      if (isPng && sp.habitat !== 'aquatic') return false;
      if (region === 'solomon_islands' && sp.habitat !== 'aquatic') return false;
      if (zSlice === 'nc_submerged_75ma' && sp.id !== 'eromanga_ammonite') return false;
      if (!validateCretaceousSectorSpawn(sp, region, slice, px, pz)) return false;
      return true;
    });
  }

  public update(delta: number, ctx: ActiveWildlifeDirectorContext): void {
    this.elapsed += delta;

    // 1. Update Coastal Feeding Surge pooled Baitfish Boil (castShadow = false)
    if (this.boil.active) {
      this.boil.timer -= delta;
      this.boil.splashTimer -= delta;
      if (this.boil.timer <= 0) {
        this.boil.active = false;
        this.baitfishMesh.count = 0;
        this.baitfishMesh.visible = false;
      } else {
        if (this.boil.splashTimer <= 0) {
          this.boil.splashTimer = 1.65;
          this.scratchSplashPos.set(
            this.boil.x + (Math.random() - 0.5) * 4.5,
            this.boil.y,
            this.boil.z + (Math.random() - 0.5) * 4.5
          );
          ctx.waterEvents?.emitSplash(
            this.scratchSplashPos.x,
            this.scratchSplashPos.z,
            0.95,
            'dinosaur',
            this.scratchSplashPos
          );
        }
        for (let i = 0; i < MAX_BAITFISH_INSTANCES; i++) {
          const ph = BAITFISH_PHASES[i];
          const t = this.elapsed * 3.1 + ph;
          const r = 1.2 + (i % 7) * 0.65;
          const fx = this.boil.x + Math.cos(t) * r;
          const fz = this.boil.z + Math.sin(t * 0.92) * r;
          const arc = Math.max(-0.22, Math.sin(this.elapsed * 5.2 + ph * 1.9) * 0.52);
          const fy = this.boil.y + arc;
          const heading = Math.atan2(-Math.sin(t), Math.cos(t * 0.92));
          this.scratchPos.set(fx, fy, fz);
          this.scratchEuler.set(-arc * 0.9, heading, 0);
          this.scratchQuat.setFromEuler(this.scratchEuler);
          const sc = 0.8 + (i % 4) * 0.18;
          this.scratchScale.set(sc, sc, sc);
          this.scratchMat.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
          this.baitfishMesh.setMatrixAt(i, this.scratchMat);
        }
        this.baitfishMesh.count = MAX_BAITFISH_INSTANCES;
        this.baitfishMesh.visible = true;
        this.baitfishMesh.instanceMatrix.needsUpdate = true;
      }
    }

    const region = getActiveRegion();
    if (this.isZoneBlockedForEvents(region, ctx.playerPos.x, ctx.playerPos.z)) {
      return;
    }

    this.eventCooldown -= delta;
    this.ambushCooldown -= delta;
    if (this.eventCooldown > 0) return;

    this.eventCooldown = 55.0 + Math.random() * 40.0;
    this.triggerDynamicEvent(region, ctx);
  }

  private ensureCapacity(ctx: ActiveWildlifeDirectorContext, neededSlots: number): number {
    const free = ctx.maxActiveRigs - ctx.activeCount;
    if (free >= neededSlots) return neededSlots;
    const deficit = neededSlots - free;
    ctx.recycleDistantRigs(deficit, ctx.playerPos.x, ctx.playerPos.z, 132);
    return Math.max(0, ctx.maxActiveRigs - ctx.activeCount);
  }

  private triggerDynamicEvent(
    region: ExpeditionRegionId,
    ctx: ActiveWildlifeDirectorContext
  ): void {
    const px = ctx.playerPos.x;
    const pz = ctx.playerPos.z;
    const purePool = this.filterPureSpecies(ctx.getCandidateSpecies(px, pz), region, px, pz);
    if (purePool.length === 0) return;

    const herbivores = purePool.filter(
      (s) => s.habitat === 'terrestrial' && s.diet === 'herbivore' && s.lengthMeters >= 1.8
    );
    const carnivores = purePool.filter(
      (s) =>
        s.habitat === 'terrestrial' &&
        (s.diet === 'carnivore' || s.diet === 'piscivore') &&
        s.lengthMeters >= 1.5
    );
    const packHunters = carnivores.filter((s) => s.lengthMeters <= 5.8);
    const flyers = purePool.filter((s) => s.habitat === 'aerial');
    const marinePreds = purePool.filter(
      (s) =>
        s.habitat === 'aquatic' &&
        (s.diet === 'carnivore' || s.diet === 'piscivore') &&
        s.lengthMeters >= 1.6
    );

    const tod = WorldCalendar.getTimeOfDayHours();
    const isDuskOrDawn = tod >= 17.0 || tod <= 7.5;
    const nearBeaconOrFire =
      Boolean(
        ctx.repellentBeacons?.some((b) => Math.hypot(b.x - px, b.z - pz) <= b.radius + 8)
      ) ||
      Boolean(ctx.campfires?.some((f) => Math.hypot(f.x - px, f.z - pz) <= 16.0));

    const canAmbush =
      !ctx.playerInVehicle &&
      ctx.playerAboveGround < 6.0 &&
      !ctx.isIndoors &&
      !nearBeaconOrFire &&
      this.ambushCooldown <= 0 &&
      carnivores.length > 0;

    const deepWaterProbe = AquaticBoundaryAI.findStrictDeepWaterPoint(
      px + (Math.random() - 0.5) * 90,
      pz + (Math.random() - 0.5) * 90,
      85,
      0.85,
      1.15
    );

    const availableKinds: DynamicWildlifeEventKind[] = [];
    if (herbivores.length > 0) availableKinds.push('migrating_herbivore_herd');
    if (packHunters.length > 0 && herbivores.length > 0) availableKinds.push('predator_pack_chase');
    if (carnivores.length > 0) availableKinds.push('migrating_carnivore_pair');
    if (flyers.length > 0) availableKinds.push('sky_crossing_flock');
    if (deepWaterProbe && (marinePreds.length > 0 || flyers.length > 0)) {
      availableKinds.push('coastal_feeding_surge');
    }
    if (canAmbush) {
      availableKinds.push('lurking_predator_ambush');
      if (ctx.isInBuildMode || ctx.isGatheringOrMining || isDuskOrDawn) {
        availableKinds.push('lurking_predator_ambush');
      }
    }

    if (availableKinds.length === 0) return;

    // Avoid repeating the exact same event twice in a row when alternatives exist
    const nonRepeat =
      availableKinds.length > 1 && this.lastEventKind
        ? availableKinds.filter((k) => k !== this.lastEventKind)
        : availableKinds;
    const chosen = nonRepeat[Math.floor(Math.random() * nonRepeat.length)];
    this.lastEventKind = chosen;

    if (chosen === 'migrating_herbivore_herd') {
      const sp = herbivores[Math.floor(Math.random() * herbivores.length)];
      const slots = this.ensureCapacity(ctx, 4);
      if (slots < 2) return;
      const count = Math.min(slots, 4 + Math.floor(Math.random() * 3));
      const baseAngle = Math.random() * Math.PI * 2;
      const sx = px + Math.cos(baseAngle) * 76;
      const sz = pz + Math.sin(baseAngle) * 76;
      const destAngle = baseAngle + Math.PI * 0.55;
      const destX = px + Math.cos(destAngle) * 84;
      const destZ = pz + Math.sin(destAngle) * 84;
      const destY = RealTerrainDEM.getTerrainHeight(destX, destZ);

      const memberIds: string[] = [];
      for (let i = 0; i < count; i++) {
        const offA = (i / count) * Math.PI * 2;
        const id = ctx.spawnEventCreature(
          sp,
          sx + Math.cos(offA) * (i === 0 ? 0 : 7.5),
          sz + Math.sin(offA) * (i === 0 ? 0 : 7.5),
          {
            isJuvenile: i === count - 1 && count >= 4,
            isHerdLeader: i === 0,
            behavior: 'graze',
            targetPosition: { x: destX, y: destY, z: destZ },
          }
        );
        if (id) memberIds.push(id);
      }
      if (memberIds.length > 0) {
        ctx.createEventHerd?.(sp, memberIds, sx, sz);
        ctx.onFieldSightingToast?.(
          `Field Sighting: Migrating herd of ${sp.name} crossing nearby`
        );
      }
      return;
    }

    if (chosen === 'predator_pack_chase') {
      const predSp = packHunters[Math.floor(Math.random() * packHunters.length)];
      const preySp = herbivores[Math.floor(Math.random() * herbivores.length)];
      const slots = this.ensureCapacity(ctx, 4);
      if (slots < 3) return;
      const preyCount = Math.min(2, Math.floor(slots / 2));
      const predCount = Math.min(slots - preyCount, 3);
      const ang = Math.random() * Math.PI * 2;
      const leadX = px + Math.cos(ang) * 74;
      const leadZ = pz + Math.sin(ang) * 74;
      const fleeX = px + Math.cos(ang + 1.35) * 95;
      const fleeZ = pz + Math.sin(ang + 1.35) * 95;
      const fleeY = RealTerrainDEM.getTerrainHeight(fleeX, fleeZ);

      const preyIds: string[] = [];
      for (let i = 0; i < preyCount; i++) {
        const pid = ctx.spawnEventCreature(
          preySp,
          leadX + (i - 0.5) * 6,
          leadZ + (i - 0.5) * 5,
          {
            behavior: 'flee',
            targetPosition: { x: fleeX, y: fleeY, z: fleeZ },
          }
        );
        if (pid) preyIds.push(pid);
      }
      if (preyIds.length === 0) return;

      let spawnedPreds = 0;
      for (let i = 0; i < predCount; i++) {
        const cid = ctx.spawnEventCreature(
          predSp,
          leadX - Math.cos(ang) * 14 + (i - 1) * 5,
          leadZ - Math.sin(ang) * 14 + (i - 1) * 5,
          {
            behavior: 'stalk',
            targetCreatureId: preyIds[i % preyIds.length],
          }
        );
        if (cid) spawnedPreds++;
      }
      if (spawnedPreds > 0) {
        ctx.onFieldSightingToast?.(
          `Field Sighting: ${predSp.name} pack pursuing ${preySp.name}!`
        );
      }
      return;
    }

    if (chosen === 'migrating_carnivore_pair') {
      const predSp = carnivores[Math.floor(Math.random() * carnivores.length)];
      const slots = this.ensureCapacity(ctx, 2);
      if (slots < 2) return;
      const ang = Math.random() * Math.PI * 2;
      const sx = px + Math.cos(ang) * 72;
      const sz = pz + Math.sin(ang) * 72;
      const destX = px + Math.cos(ang + 1.2) * 86;
      const destZ = pz + Math.sin(ang + 1.2) * 86;
      const destY = RealTerrainDEM.getTerrainHeight(destX, destZ);
      const ids: string[] = [];
      for (let i = 0; i < 2; i++) {
        const id = ctx.spawnEventCreature(predSp, sx + i * 7, sz + i * 6, {
          isHerdLeader: i === 0,
          behavior: 'patrol',
          targetPosition: { x: destX, y: destY, z: destZ },
        });
        if (id) ids.push(id);
      }
      if (ids.length > 0) {
        ctx.createEventHerd?.(predSp, ids, sx, sz);
        ctx.onFieldSightingToast?.(
          `Field Sighting: Mated pair of ${predSp.name} patrolling territory`
        );
      }
      return;
    }

    if (chosen === 'sky_crossing_flock') {
      const flySp = flyers[Math.floor(Math.random() * flyers.length)];
      const slots = this.ensureCapacity(ctx, 4);
      if (slots < 2) return;
      const count = Math.min(slots, 4 + Math.floor(Math.random() * 2));
      const ang = Math.random() * Math.PI * 2;
      const sx = px + Math.cos(ang) * 82;
      const sz = pz + Math.sin(ang) * 82;
      const destX = px - Math.cos(ang) * 95;
      const destZ = pz - Math.sin(ang) * 95;
      const destY = RealTerrainDEM.getTerrainHeight(destX, destZ) + 28;
      let countSpawned = 0;
      for (let i = 0; i < count; i++) {
        const id = ctx.spawnEventCreature(
          flySp,
          sx + (i - count * 0.5) * 7.5,
          sz + Math.abs(i - count * 0.5) * 5.0,
          {
            targetPosition: { x: destX, y: destY, z: destZ },
          }
        );
        if (id) countSpawned++;
      }
      if (countSpawned > 0) {
        ctx.onFieldSightingToast?.(
          `Field Sighting: Flock of ${flySp.name} crossing overhead`
        );
      }
      return;
    }

    if (chosen === 'coastal_feeding_surge' && deepWaterProbe) {
      const wy = AquaticBoundaryAI.getEffectiveWaterLevelAt(deepWaterProbe.x, deepWaterProbe.z);
      this.boil.active = true;
      this.boil.x = deepWaterProbe.x;
      this.boil.y = wy + 0.05;
      this.boil.z = deepWaterProbe.z;
      this.boil.timer = 18.0;
      this.boil.splashTimer = 0.2;

      const slots = this.ensureCapacity(ctx, 2);
      const hunter =
        marinePreds.length > 0
          ? marinePreds[Math.floor(Math.random() * marinePreds.length)]
          : flyers[Math.floor(Math.random() * flyers.length)];
      if (slots > 0 && hunter) {
        ctx.spawnEventCreature(
          hunter,
          deepWaterProbe.x + (Math.random() - 0.5) * 26,
          deepWaterProbe.z + (Math.random() - 0.5) * 26,
          {
            targetPosition: { x: deepWaterProbe.x, y: wy, z: deepWaterProbe.z },
          }
        );
      }
      ctx.onFieldSightingToast?.(
        `Field Sighting: Coastal baitfish boil attracting ${hunter?.name ?? 'marine predators'}!`
      );
      return;
    }

    if (chosen === 'lurking_predator_ambush') {
      const isPackType = (s: Species) =>
        s.lengthMeters <= 3.6 &&
        (s.clade === 'Dromaeosauridae' || s.socialStructure === 'pack' || s.id === 'ozraptor' || s.id === 'southern_raptor');
      const ambushPred = carnivores[Math.floor(Math.random() * carnivores.length)];
      const spawnCount = isPackType(ambushPred) ? 2 : 1;
      const slots = this.ensureCapacity(ctx, spawnCount);
      if (slots < 1) return;

      // Spawn 24m–34m BEHIND player's current look yaw, favoring natural cover (trees/boulders)
      const behindYaw = ctx.playerLookYaw + Math.PI;
      let chosenX = px + Math.sin(behindYaw) * 28;
      let chosenZ = pz + Math.cos(behindYaw) * 28;
      let foundSpot = false;

      for (let attempt = 0; attempt < 8; attempt++) {
        const ang = behindYaw + (Math.random() - 0.5) * 1.15;
        const dist = 24.0 + Math.random() * 10.0;
        const tx = px + Math.sin(ang) * dist;
        const tz = pz + Math.cos(ang) * dist;
        const dem = RealTerrainDEM.sampleTerrain(tx, tz);
        const wy = AquaticBoundaryAI.getEffectiveWaterLevelAt(tx, tz);
        if (dem.y < wy + 0.35 || dem.slope > 0.45) continue;
        // Must NEVER spawn inside player structures/bases
        if (CollisionSystem.isSpotOverlappingStatic(tx, tz, 2.2)) continue;
        chosenX = tx;
        chosenZ = tz;
        foundSpot = true;
        break;
      }

      if (!foundSpot) return;

      // 50% stalk nearby herbivore / 50% stalk player
      let targetPreyId: string | null = null;
      const wantPrey = Math.random() < 0.5;
      if (wantPrey) {
        let bestPreyD = 55;
        for (const { state } of ctx.getActiveCreatures()) {
          if (state.isDead || state.species.diet !== 'herbivore' || state.species.habitat !== 'terrestrial') {
            continue;
          }
          const d = Math.hypot(state.position.x - chosenX, state.position.z - chosenZ);
          if (d < bestPreyD) {
            bestPreyD = d;
            targetPreyId = state.id;
          }
        }
      }

      const ambushKind: 'stalk_prey' | 'stalk_player' = targetPreyId ? 'stalk_prey' : 'stalk_player';
      const faceYaw = Math.atan2(px - chosenX, pz - chosenZ);
      let spawnedAny = false;
      const actualCount = Math.min(slots, spawnCount);
      for (let i = 0; i < actualCount; i++) {
        const id = ctx.spawnEventCreature(
          ambushPred,
          chosenX + i * 3.8,
          chosenZ - i * 3.2,
          {
            behavior: 'crouch_freeze',
            targetCreatureId: targetPreyId,
            isAmbushStalker: true,
            ambushTargetKind: ambushKind,
            rotationY: faceYaw,
          }
        );
        if (id) spawnedAny = true;
      }

      if (spawnedAny) {
        this.ambushCooldown = 95.0;
        // Subtle atmospheric twig-snap behind player without a giant popup!
        RealAudioEngine.playAction('wood_crack', 22);
      }
    }
  }

  public dispose(): void {
    this.scene.remove(this.baitfishMesh);
    this.baitfishMesh.geometry.dispose();
    this.baitfishMat.dispose();
  }
}
