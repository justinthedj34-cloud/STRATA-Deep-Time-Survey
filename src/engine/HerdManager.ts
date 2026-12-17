import * as THREE from 'three';
import {
  CreatureState,
  DocumentaryBehaviorKind,
  Species,
} from '../types/paleo';
import { RealTerrainDEM } from './RealTerrainDEM';
import { RealAudioEngine } from './RealAudioEngine';
import { AssetCache } from './AssetCache';
import { CollisionSystem, isSauropodSpecies } from './CollisionSystem';
import {
  NestBuilder,
  getSpeciesNestProfile,
  getSpeciesNestCladeBehavior,
  canSpeciesLayEggs,
  isLiveBearingMammal,
  InstancedNestInstance,
} from './NestBuilder';
import { AquaticBoundaryAI } from './AquaticBoundaryAI';
import { SeasonDirector, SeasonEcologyProfile } from './SeasonDirector';
import { mergeStaticGroupMeshes } from './RigOptimizationUtils';

const _nestUpVec = new THREE.Vector3(0, 1, 0);
const _nestNormalVec = new THREE.Vector3();
const _nestTiltQuat = new THREE.Quaternion();
const _nestYawQuat = new THREE.Quaternion();

export type HerdPhase = 'prairie_graze' | 'migrate_water' | 'drink' | 'alarm_flee' | 'defensive_ring';

export interface HerdGroup {
  id: string;
  speciesId: string;
  rigTemplate: Species['rigTemplate'];
  leaderId: string;
  memberIds: string[];
  phase: HerdPhase;
  phaseTimer: number;
  anchorX: number;
  anchorZ: number;
  waterTargetX: number;
  waterTargetZ: number;
  threatX: number;
  threatZ: number;
  threatCreatureId: string | null;
  alarmTimer: number;
  courtshipCooldown: number;
  /** Primary nest ID (kept for convenience) */
  nestId: string | null;
  /** All colonial nests (2–3 in Spring/Summer) belonging to this herd */
  nestIds: string[];
  patrolOriginX: number;
  patrolOriginZ: number;
  isCarnivorePack: boolean;
}

export interface CourtshipPair {
  id: string;
  herdId: string;
  adultAId: string;
  adultBId: string;
  centerX: number;
  centerZ: number;
  orbitAngle: number;
  timer: number;
  callTimer: number;
}

export interface GuardedNest extends InstancedNestInstance {
  id: string;
  herdId: string;
  speciesId: string;
  ownerParentId: string;
  guardianIds: string[];
  x: number;
  y: number;
  z: number;
  groundAnchorY: number;
  normalX: number;
  normalY: number;
  normalZ: number;
  isCompostMound: boolean;
  meshGroup: THREE.Group | null;
  life: number;
  /** Periodic parent brooding / rim-inspection cycle */
  tendTimer: number;
  tendSubState: 'patrol_close' | 'inspect_rim';
  /** Hatching timer during Summer Hatching season */
  hatchTimer: number;
  hasHatched: boolean;
}

export interface CarcassProp {
  id: string;
  ownerPredatorId: string;
  speciesName: string;
  x: number;
  y: number;
  z: number;
  meshGroup: THREE.Group;
  life: number;
}

export interface HerdMemberDirective {
  mode:
    | 'graze'
    | 'migrate_water'
    | 'drink'
    | 'defensive_ring'
    | 'alarm_flee'
    | 'court'
    | 'nest_guard'
    | 'tend_nest'
    | 'lookout_scan'
    | 'cautious_crossing'
    | 'juvenile_follow';
  documentaryState?: DocumentaryBehaviorKind | null;
  targetX: number;
  targetZ: number;
  faceX?: number;
  faceZ?: number;
  nestId?: string;
  nestX?: number;
  nestZ?: number;
  tendSubState?: 'patrol_close' | 'inspect_rim';
  threatX?: number;
  threatZ?: number;
  speedScale: number;
}

export interface HatchRequest {
  herdId: string;
  speciesId: string;
  x: number;
  z: number;
}

export interface CombatDistressCall {
  id: string;
  callerId: string;
  callerSpeciesId: string;
  callerHerdId: string | null;
  isCarnivorePack: boolean;
  attackerId: string; // 'player' or creature.id
  attackerX: number;
  attackerZ: number;
  locationX: number;
  locationZ: number;
  expiresAt: number;
}

export interface PackFlankDirective {
  role: 'bait_front' | 'flank_left' | 'flank_right';
  attackerId: string;
  targetX: number;
  targetZ: number;
  flankAngleOffset: number;
}

// Water surface elevation is queried dynamically per (x, z) via AquaticBoundaryAI.getEffectiveWaterLevelAt
// so Alberta rivers/Bearpaw Sea, Utah Cutler washes, and Ice Age meltwater channels all validate accurately.

/**
 * HerdManager.ts
 * Coordinates cohesive herbivore herds (3–6 members + 1–2 juveniles), prairie grazing <->
 * Red Deer River drinking migrations, shared predator alarm calls, Ceratopsian defensive rings,
 * seasonal courtship rituals (SeasonDirector), strictly grounded colonial nests (NestBuilder)
 * tended by bonded parent dinosaurs, and predator feeding carcasses.
 */
export class HerdManager {
  private scene: THREE.Scene;
  public herds: Map<string, HerdGroup> = new Map();
  public courtships: Map<string, CourtshipPair> = new Map();
  public nests: Map<string, GuardedNest> = new Map();
  public carcasses: Map<string, CarcassProp> = new Map();
  public combatDistressCalls: Map<string, CombatDistressCall> = new Map();

  private idCounter = 1;
  private maxActiveCarcasses = 3;
  private lastEffectiveSeason: string = '';
  private colonySeedTimer = 4.0;
  private simTime = 0;
  private nestsDirty = false;

  private carcassBoneMat: THREE.MeshStandardMaterial | null = null;
  private carcassMeatMat: THREE.MeshStandardMaterial | null = null;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  private ensureCarcassMaterials() {
    if (this.carcassBoneMat) return;
    this.carcassBoneMat = AssetCache.getPixelPaintMaterial('#dfd4be', 0.78, 0.04);
    this.carcassMeatMat = AssetCache.getPixelPaintMaterial('#7a2926', 0.65, 0.05);
  }

  public createHerd(
    species: Species,
    leaderId: string,
    memberIds: string[],
    anchorX: number,
    anchorZ: number
  ): HerdGroup {
    const id = `herd_${this.idCounter++}`;
    const isCarnivorePack = species.diet === 'carnivore';
    const waterSpot = isCarnivorePack
      ? { x: anchorX, z: anchorZ, valid: false }
      : this.findWalkableRiverBankNear(anchorX, anchorZ, false, isSauropodSpecies(species));
    const initWp = CollisionSystem.findValidatedTerrestrialWaypoint(anchorX, anchorZ, 35, 75, {
      maxSlope: isSauropodSpecies(species) ? 0.28 : 0.26,
      maxWaterDepth: isSauropodSpecies(species) ? 1.8 : 0.35,
      minCorridorWidth: isSauropodSpecies(species) ? 6.0 : 2.8,
      homeX: anchorX,
      homeZ: anchorZ,
      maxHomeRadius: isSauropodSpecies(species) || species.lengthMeters >= 7.5 ? 160 : 115,
    });
    const herd: HerdGroup = {
      id,
      speciesId: species.id,
      rigTemplate: species.rigTemplate,
      leaderId,
      memberIds: [...memberIds],
      phase: 'prairie_graze',
      phaseTimer: 14 + Math.random() * 11,
      anchorX: initWp ? initWp.x : anchorX,
      anchorZ: initWp ? initWp.z : anchorZ,
      waterTargetX: waterSpot.x,
      waterTargetZ: waterSpot.z,
      threatX: 0,
      threatZ: 0,
      threatCreatureId: null,
      alarmTimer: 0,
      courtshipCooldown: 10 + Math.random() * 12,
      nestId: null,
      nestIds: [],
      patrolOriginX: anchorX,
      patrolOriginZ: anchorZ,
      isCarnivorePack,
    };
    this.herds.set(id, herd);
    return herd;
  }

  private getGroupPatrolProfile(species: Species) {
    const isSauropod = isSauropodSpecies(species);
    const id = species.id;
    const isColossalOrApex =
      isSauropod ||
      (species.diet === 'carnivore' && species.lengthMeters >= 7.5) ||
      id === 'australotitan' ||
      id === 'diamantinasaurus' ||
      id === 'abydosaurus' ||
      id === 'adamantisaurus' ||
      id === 'abdarainurus' ||
      id === 'acrocanthosaurus' ||
      id === 'abelisaurus' ||
      id === 'rapator';
    if (isColossalOrApex) {
      return { patrolRadiusMax: 160, legMin: 48, legMax: 90, holdMin: 14, holdMax: 24 };
    }
    const isSmallOrMicro =
      species.lengthMeters < 1.8 ||
      species.rigTemplate === 'cynodont_mammaliaform' ||
      species.rigTemplate === 'gondwanan_mammal' ||
      species.rigTemplate === 'parareptile_micro';
    if (isSmallOrMicro) {
      return { patrolRadiusMax: 45, legMin: 15, legMax: 28, holdMin: 10, holdMax: 18 };
    }
    return { patrolRadiusMax: 115, legMin: 36, legMax: 72, holdMin: 12, holdMax: 22 };
  }

  public removeCreature(creatureId: string) {
    for (const [hid, herd] of Array.from(this.herds.entries())) {
      const idx = herd.memberIds.indexOf(creatureId);
      if (idx !== -1) {
        herd.memberIds.splice(idx, 1);
        if (herd.leaderId === creatureId && herd.memberIds.length > 0) {
          herd.leaderId = herd.memberIds[0];
        }
        if (herd.memberIds.length === 0) {
          this.herds.delete(hid);
        }
      }
    }
    for (const [cid, pair] of Array.from(this.courtships.entries())) {
      if (pair.adultAId === creatureId || pair.adultBId === creatureId) {
        this.courtships.delete(cid);
      }
    }
    // Remove creature from nest guardians; if a nest loses ALL bonded parents, retire it (no orphaned nests!)
    for (const [nid, nest] of Array.from(this.nests.entries())) {
      nest.guardianIds = nest.guardianIds.filter((id) => id !== creatureId);
      if (nest.ownerParentId === creatureId && nest.guardianIds.length > 0) {
        nest.ownerParentId = nest.guardianIds[0];
      }
      if (nest.guardianIds.length === 0) {
        this.removeNest(nid);
      }
    }
  }

  /**
   * Finds a gentle, walkable spot heading down-gradient toward the Red Deer River
   * (or sheltered valley cottonwood/spruce grove in cold winter weather).
   */
  private findWalkableRiverBankNear(
    startX: number,
    startZ: number,
    preferTrees = false,
    isSauropod = false
  ): { x: number; z: number; valid: boolean } {
    let bestX = startX;
    let bestZ = startZ;
    let bestScore = -Infinity;
    let foundValid = false;

    const startS = RealTerrainDEM.sampleTerrain(startX, startZ);
    const radii = isSauropod ? [42, 66, 92] : [18, 36, 54, 72];

    for (const r of radii) {
      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2;
        const cx = startX + Math.cos(ang) * r;
        const cz = startZ + Math.sin(ang) * r;
        const s = RealTerrainDEM.sampleTerrain(cx, cz);
        const localWaterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(cx, cz);
        const waterDepth = localWaterY - s.y;
        if (s.y <= localWaterY + (isSauropod ? 1.2 : 1.8) || waterDepth > 2.0 || s.slope > (isSauropod ? 0.28 : 0.30)) {
          continue;
        }
        if (
          isSauropod &&
          !CollisionSystem.validateSauropodPath(startX, startZ, cx, cz, {
            maxSlope: 0.28,
            maxWaterDepth: 2.0,
            minCorridorWidth: 6.0,
          })
        ) {
          continue;
        }

        let score = (startS.distanceToRiver - s.distanceToRiver) * 0.6 - s.slope * 40.0;
        if (preferTrees) {
          const trees = CollisionSystem.countTreesInRing(cx, cz, 4.0, 20.0);
          score += Math.min(trees, 6) * 18.0;
          if (s.y < localWaterY + 14.0) score += 22.0;
        }
        if (score > bestScore) {
          bestScore = score;
          bestX = cx;
          bestZ = cz;
          foundValid = true;
        }
      }
    }
    return { x: bestX, z: bestZ, valid: foundValid };
  }

  /**
   * Validates & spawns a strictly grounded Blockbench earthen scrape nest via NestBuilder:
   * - Flat ground (slope < 0.14 across full nest footprint)
   * - Dry land above Red Deer River level
   * - Strict 4.0m clear radius free of ALL cacti, shrubs, junipers, boulders, hoodoos, and tree trunks
   * - Owned by bonded parent dinosaur(s) (never orphaned!)
   */
  public spawnNestMound(
    herdId: string,
    speciesId: string,
    guardianIds: string[],
    anchorX: number,
    anchorZ: number,
    seasonProfile?: SeasonEcologyProfile
  ): GuardedNest | null {
    // STRICT PALEONTOLOGICAL FILTER:
    // NEVER spawn eggs or nests for live-bearing mammals, viviparous marine reptiles,
    // fish, sharks, amphibians, or invertebrates!
    const speciesProfile = getSpeciesNestProfile(speciesId);
    if (!speciesProfile) return null;

    const profile = seasonProfile ?? SeasonDirector.getProfile();
    if (guardianIds.length === 0) return null;
    if (this.nests.size >= profile.maxActiveNests) return null;
    if (!profile.allowOpenColonialNests && !profile.allowShelteredCompostNests) return null;

    const requireShelteredCompost = !profile.allowOpenColonialNests && profile.allowShelteredCompostNests;
    if (requireShelteredCompost && speciesProfile.nestStyle === 'rock_sand_scrape') {
      // Small reptiles/pterosaurs don't build winter compost mounds
      return null;
    }

    const validSite = NestBuilder.findBestNestSite(anchorX, anchorZ, {
      requireShelteredCompost,
      preferValleyColony: speciesProfile.isColonialHerbivore || profile.preferShelteredValleyGroves,
      clearRadius: Math.max(2.6, speciesProfile.rimRadius + 2.2),
      footprintRadius: speciesProfile.rimRadius,
      searchRadius: requireShelteredCompost ? 68.0 : 46.0,
    });

    if (!validSite) return null;

    const group = NestBuilder.buildGroundedNestMesh(validSite, speciesId);
    const hasInteractiveChildren = Boolean(group && group.children.length > 0);
    if (group && hasInteractiveChildren) {
      this.scene.add(group);
    }

    const id = `nest_${this.idCounter++}`;
    CollisionSystem.setGlobalStaticCollider(id, {
      x: validSite.x,
      z: validSite.z,
      radius: Math.max(0.75, speciesProfile.rimRadius * 1.25),
      kind: 'nest',
    });

    const isOviraptorid = getSpeciesNestCladeBehavior(speciesId) === 'oviraptorid_brooder';
    const nest: GuardedNest = {
      id,
      herdId,
      speciesId,
      ownerParentId: guardianIds[0],
      guardianIds: [...guardianIds],
      x: validSite.x,
      y: validSite.groundAnchorY,
      z: validSite.z,
      groundAnchorY: validSite.groundAnchorY,
      normalX: validSite.normalX,
      normalY: validSite.normalY,
      normalZ: validSite.normalZ,
      isCompostMound: validSite.isCompostMound,
      biome: validSite.biome,
      elevationASL: validSite.elevationASL,
      meshGroup: hasInteractiveChildren ? group : null,
      life: 240.0,
      tendTimer: isOviraptorid ? 14.0 + Math.random() * 6.0 : 4.5 + Math.random() * 4.5,
      tendSubState: 'inspect_rim',
      hatchTimer: 32.0 + Math.random() * 18.0,
      hasHatched: false,
    };

    this.nests.set(id, nest);
    this.nestsDirty = true;
    const herd = herdId ? this.herds.get(herdId) : undefined;
    if (herd) {
      if (!herd.nestId) herd.nestId = id;
      if (!herd.nestIds.includes(id)) herd.nestIds.push(id);
    }

    return nest;
  }

  /**
   * Attempts to establish a natural 2–3 nest sheltered valley colony for an egg-laying herd
   * during Spring Nesting / Summer Hatching (or at most 1 rare deep-grove compost nest in Winter).
   * Strictly skips live-bearing mammals, marine reptiles, fish, amphibians & invertebrates.
   */
  public trySeedSeasonalColonyForHerd(
    herd: HerdGroup,
    creatureMap: Map<string, CreatureState>,
    seasonProfile?: SeasonEcologyProfile
  ): number {
    if (!canSpeciesLayEggs(herd.speciesId)) return 0;
    const profile = seasonProfile ?? SeasonDirector.getProfile();
    if (profile.maxActiveNests <= 0 || this.nests.size >= profile.maxActiveNests) return 0;

    const adults = herd.memberIds
      .map((id) => creatureMap.get(id))
      .filter((c): c is CreatureState => !!c && !c.isDead && !c.isJuvenile);

    if (adults.length === 0) return 0;

    // Pair/assign each adult to at most one nest so every nest has its own devoted parent!
    const targetNests = Math.min(profile.colonyNestsPerHerd, Math.max(1, Math.min(3, adults.length)));
    let spawned = 0;

    for (let slot = herd.nestIds.length; slot < targetNests; slot++) {
      if (this.nests.size >= profile.maxActiveNests) break;

      // Pick an adult not yet tending a nest (or share with primary pair)
      const freeAdult = adults.find((a) => !a.nestId) ?? adults[slot % adults.length];
      const partner = adults.find((a) => a.id !== freeAdult.id && !a.nestId);
      const guardians = partner ? [freeAdult.id, partner.id] : [freeAdult.id];

      // Space colonial nests naturally 6–12m apart around the first nest or herd clearing
      const baseNest = herd.nestIds.length > 0 ? this.nests.get(herd.nestIds[0]) : null;
      const searchX = baseNest ? baseNest.x + Math.cos(slot * 2.2) * 8.5 : freeAdult.position.x;
      const searchZ = baseNest ? baseNest.z + Math.sin(slot * 2.2) * 8.5 : freeAdult.position.z;

      const nest = this.spawnNestMound(herd.id, herd.speciesId, guardians, searchX, searchZ, profile);
      if (nest) {
        for (const gid of guardians) {
          const g = creatureMap.get(gid);
          if (g && !g.nestId) g.nestId = nest.id;
        }
        spawned++;
      } else {
        break;
      }
    }

    return spawned;
  }

  /**
   * Builds a temporary 100% STRICT Blockbench (BoxGeometry ONLY) prey carcass mound
   * when a predator makes a kill so it can feed & fiercely defend its prize.
   */
  public spawnCarcass(ownerPredatorId: string, speciesName: string, x: number, z: number): CarcassProp {
    if (this.carcasses.size >= this.maxActiveCarcasses) {
      const oldest = this.carcasses.keys().next().value;
      if (oldest) this.removeCarcass(oldest);
    }

    this.ensureCarcassMaterials();
    const s = RealTerrainDEM.sampleTerrain(x, z);
    const group = new THREE.Group();
    group.position.set(x, s.y - 0.04, z);
    group.rotation.y = Math.random() * Math.PI * 2;

    const addBox = (
      w: number,
      h: number,
      d: number,
      px: number,
      py: number,
      pz: number,
      rx: number,
      ry: number,
      rz: number,
      mat: THREE.Material
    ) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(px, py, pz);
      m.rotation.set(rx, ry, rz);
      m.castShadow = true;
      m.receiveShadow = true;
      group.add(m);
    };

    addBox(1.25, 0.42, 1.85, 0, 0.22, 0, 0, 0, 0.14, this.carcassMeatMat!);
    addBox(0.32, 0.26, 2.25, 0.1, 0.44, 0, 0, 0.08, 0, this.carcassBoneMat!);
    for (let r = -2; r <= 2; r++) {
      addBox(0.95, 0.12, 0.14, -0.05, 0.46, r * 0.34, 0.08, 0, -0.42, this.carcassBoneMat!);
      addBox(0.75, 0.12, 0.14, 0.22, 0.38, r * 0.34, -0.06, 0, 0.52, this.carcassBoneMat!);
    }

    mergeStaticGroupMeshes(group, { forceCastShadow: false, namePrefix: 'Carcass' });
    this.scene.add(group);
    const id = `carcass_${this.idCounter++}`;
    const prop: CarcassProp = {
      id,
      ownerPredatorId,
      speciesName,
      x,
      y: s.y,
      z,
      meshGroup: group,
      life: 48.0,
    };
    this.carcasses.set(id, prop);
    return prop;
  }

  public removeNest(id: string) {
    const nest = this.nests.get(id);
    if (!nest) return;
    CollisionSystem.removeGlobalStaticCollider(id);
    if (nest.meshGroup) {
      nest.meshGroup.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) (obj as THREE.Mesh).geometry.dispose();
      });
      this.scene.remove(nest.meshGroup);
    }
    this.nests.delete(id);
    this.nestsDirty = true;
    const herd = this.herds.get(nest.herdId);
    if (herd) {
      herd.nestIds = herd.nestIds.filter((nid) => nid !== id);
      if (herd.nestId === id) herd.nestId = herd.nestIds[0] ?? null;
    }
  }

  public removeCarcass(id: string) {
    const c = this.carcasses.get(id);
    if (!c) return;
    c.meshGroup.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) (obj as THREE.Mesh).geometry.dispose();
    });
    this.scene.remove(c.meshGroup);
    this.carcasses.delete(id);
  }

  /**
   * Re-snaps all active nests and carcasses to updated post-carving DEM heights and local slope normals
   * when terrain tiles decode asynchronously. Any nest whose ground becomes steep (> 0.20) or within
   * 1.0m of water after tile decoding is immediately removed so ZERO eggs ever float, clip, or submerge.
   */
  public resnapAllNestsToTerrain() {
    for (const [nid, nest] of Array.from(this.nests.entries())) {
      const speciesProfile = getSpeciesNestProfile(nest.speciesId);
      if (!speciesProfile) {
        this.removeNest(nid);
        continue;
      }
      const ground = NestBuilder.sampleAndVerifyGround(nest.x, nest.z, speciesProfile.rimRadius);
      if (!ground.valid) {
        this.removeNest(nid);
        continue;
      }
      nest.y = ground.groundAnchorY;
      nest.groundAnchorY = ground.groundAnchorY;
      nest.normalX = ground.normalX;
      nest.normalY = ground.normalY;
      nest.normalZ = ground.normalZ;
      this.nestsDirty = true;
      if (nest.meshGroup) {
        nest.meshGroup.position.set(nest.x, ground.groundAnchorY - 0.08, nest.z);
        _nestNormalVec.set(ground.normalX, ground.normalY, ground.normalZ).normalize();
        _nestTiltQuat.setFromUnitVectors(_nestUpVec, _nestNormalVec);
        const yaw = (Math.sin(nest.x * 13.1 + nest.z * 29.7) * 43758.5453) % (Math.PI * 2);
        _nestYawQuat.setFromAxisAngle(_nestUpVec, yaw);
        nest.meshGroup.quaternion.copy(_nestTiltQuat).multiply(_nestYawQuat);
      }
    }
    if (this.nestsDirty) {
      NestBuilder.syncInstancedNests(this.scene, this.nests.values());
      this.nestsDirty = false;
    }
    for (const carcass of this.carcasses.values()) {
      const groundY = RealTerrainDEM.getTerrainHeight(carcass.x, carcass.z);
      carcass.y = groundY;
      carcass.meshGroup.position.set(carcass.x, groundY - 0.04, carcass.z);
    }
  }

  /**
   * Enforces seasonal ecology immediately whenever weather temp or Settings Season Mode changes:
   * - Winter (< 4°C) / Autumn: clears any exposed non-compost nests immediately
   * - Spring Nesting / Summer Hatching: seeds flat, clear colonial nests beside active herds
   */
  private reconcileSeasonEcology(
    profile: SeasonEcologyProfile,
    creatureMap: Map<string, CreatureState>
  ) {
    // 1. Clean out nests that do not belong in the current season/temperature
    for (const [nid, nest] of Array.from(this.nests.entries())) {
      if (!profile.allowOpenColonialNests) {
        if (!profile.allowShelteredCompostNests || !nest.isCompostMound) {
          for (const gid of nest.guardianIds) {
            const g = creatureMap.get(gid);
            if (g && g.nestId === nid) g.nestId = null;
          }
          this.removeNest(nid);
        }
      }
    }

    // 2. If in Spring Nesting or Summer Hatching, help herds establish sheltered valley colonies!
    if (profile.allowOpenColonialNests && this.nests.size < profile.maxActiveNests) {
      for (const herd of this.herds.values()) {
        if (herd.nestIds.length < profile.colonyNestsPerHerd) {
          this.trySeedSeasonalColonyForHerd(herd, creatureMap, profile);
        }
      }
    }
  }

  /**
   * Main ecosystem coordinator tick:
   * - Enforces SeasonDirector temperature/season rules (winter grove sheltering vs spring/summer colonies)
   * - Updates herd phases (graze <-> valley groves / river migration <-> drink <-> shared alarm <-> Ceratopsian ring)
   * - Runs courtship rituals, parent nest-tending cycles (`tend_nest`), and Summer Hatching
   * - Retires any orphaned nests immediately if all bonded parents are gone
   */
  public update(
    delta: number,
    creatureMap: Map<string, CreatureState>,
    playerPos: THREE.Vector3,
    onHatchRequest?: (req: HatchRequest) => void,
    repellentBeacons?: { x: number; z: number; radius: number }[]
  ): Map<string, HerdMemberDirective> {
    const dt = Math.min(delta, 0.05);
    this.simTime += dt;
    const directives = new Map<string, HerdMemberDirective>();
    const seasonProfile = SeasonDirector.getProfile();

    // Expire and refresh active 35m combat distress calls
    for (const [did, call] of Array.from(this.combatDistressCalls.entries())) {
      if (this.simTime >= call.expiresAt) {
        this.combatDistressCalls.delete(did);
        continue;
      }
      if (call.attackerId === 'player') {
        call.attackerX = playerPos.x;
        call.attackerZ = playerPos.z;
      } else {
        const atk = creatureMap.get(call.attackerId);
        if (!atk || atk.isDead) {
          this.combatDistressCalls.delete(did);
          continue;
        }
        call.attackerX = atk.position.x;
        call.attackerZ = atk.position.z;
      }
      const caller = creatureMap.get(call.callerId);
      if (caller && !caller.isDead) {
        call.locationX = caller.position.x;
        call.locationZ = caller.position.z;
      }
    }

    // Detect season or live-temperature regime transitions immediately
    const seasonKey = `${seasonProfile.mode}_${seasonProfile.effectiveSeason}`;
    if (seasonKey !== this.lastEffectiveSeason) {
      this.lastEffectiveSeason = seasonKey;
      this.reconcileSeasonEcology(seasonProfile, creatureMap);
    }

    // Clear any stale nestId references or documentary flags from previous tick
    for (const c of creatureMap.values()) {
      if (c.nestId && !this.nests.has(c.nestId)) {
        c.nestId = null;
      }
      c.documentaryState = null;
    }

    // Periodically seed valid sheltered colonies in Spring/Summer as chunks stream in
    this.colonySeedTimer -= dt;
    if (this.colonySeedTimer <= 0) {
      this.colonySeedTimer = seasonProfile.allowOpenColonialNests ? 6.5 : 18.0;
      if (seasonProfile.allowOpenColonialNests && this.nests.size < seasonProfile.maxActiveNests) {
        let seeded = false;
        for (const herd of this.herds.values()) {
          if (canSpeciesLayEggs(herd.speciesId) && herd.nestIds.length < seasonProfile.colonyNestsPerHerd) {
            if (this.trySeedSeasonalColonyForHerd(herd, creatureMap, seasonProfile) > 0) {
              seeded = true;
              break;
            }
          }
        }
        // Also allow solitary true egg-layers (dinosaurs, pterosaurs, early reptiles & Permian synapsids)
        // to establish up to 2 grounded dirt-rim or sheltered rock/sand-scrape clutches!
        if (!seeded && this.nests.size < seasonProfile.maxActiveNests) {
          let solitaryNestCount = 0;
          for (const n of this.nests.values()) {
            if (!n.herdId) solitaryNestCount++;
          }
          if (solitaryNestCount < 2) {
            for (const c of creatureMap.values()) {
              if (
                c.isDead ||
                c.isJuvenile ||
                c.herdId ||
                c.nestId ||
                !canSpeciesLayEggs(c.species.id)
              ) {
                continue;
              }
              const nest = this.spawnNestMound(
                '',
                c.species.id,
                [c.id],
                c.position.x,
                c.position.z,
                seasonProfile
              );
              if (nest) {
                c.nestId = nest.id;
                break;
              }
            }
          }
        }
      } else if (
        !seasonProfile.allowOpenColonialNests &&
        seasonProfile.allowShelteredCompostNests &&
        this.nests.size < seasonProfile.maxActiveNests
      ) {
        // Rare winter insulated compost mound ONLY if an egg-laying herd is deep inside a sheltered low-valley grove
        for (const herd of this.herds.values()) {
          if (canSpeciesLayEggs(herd.speciesId) && herd.nestIds.length === 0) {
            this.trySeedSeasonalColonyForHerd(herd, creatureMap, seasonProfile);
            break;
          }
        }
      }
    }

    // Collect live terrestrial carnivores for herd & colony threat detection
    const predators: CreatureState[] = [];
    for (const c of creatureMap.values()) {
      if (!c.isDead && c.species.habitat === 'terrestrial' && c.species.diet === 'carnivore') {
        predators.push(c);
      }
    }

    // 1. Update Nests (bonded parent verification, tend cycle, summer hatching & cleanup)
    for (const [nid, nest] of Array.from(this.nests.entries())) {
      nest.life -= dt;

      // Verify at least one living bonded parent still exists — NEVER leave orphaned nests!
      nest.guardianIds = nest.guardianIds.filter((gid) => {
        const g = creatureMap.get(gid);
        return !!g && !g.isDead;
      });
      if (nest.guardianIds.length === 0) {
        this.removeNest(nid);
        continue;
      }
      if (!nest.guardianIds.includes(nest.ownerParentId)) {
        nest.ownerParentId = nest.guardianIds[0];
      }

      // Advance parent nest-tending rhythm (patrol 4–8m <-> walk to rim & crouch/turn eggs)
      nest.tendTimer -= dt;
      if (nest.tendTimer <= 0) {
        if (nest.tendSubState === 'inspect_rim') {
          nest.tendSubState = 'patrol_close';
          nest.tendTimer = 7.5 + Math.random() * 5.0;
        } else {
          nest.tendSubState = 'inspect_rim';
          nest.tendTimer = 8.5 + Math.random() * 5.5;
        }
      }

      // Summer Hatching: mature tended nests hatch a cute 0.45x juvenile beside the nest!
      if (seasonProfile.hatchingActive && !nest.hasHatched) {
        nest.hatchTimer -= dt;
        if (nest.hatchTimer <= 0) {
          nest.hasHatched = true;
          onHatchRequest?.({
            herdId: nest.herdId,
            speciesId: nest.speciesId,
            x: nest.x + 1.8,
            z: nest.z + 1.2,
          });
        }
      }

      const distPlayer = Math.hypot(nest.x - playerPos.x, nest.z - playerPos.z);
      if (nest.life <= 0 || distPlayer > 240) {
        for (const gid of nest.guardianIds) {
          const g = creatureMap.get(gid);
          if (g && g.nestId === nid) g.nestId = null;
        }
        this.removeNest(nid);
      }
    }

    // Clean up expired carcasses
    for (const [cid, carcass] of Array.from(this.carcasses.entries())) {
      carcass.life -= dt;
      const distPlayer = Math.hypot(carcass.x - playerPos.x, carcass.z - playerPos.z);
      if (carcass.life <= 0 || distPlayer > 220) {
        this.removeCarcass(cid);
      }
    }

    // 2. Update Courtship Rituals
    for (const [pairId, pair] of Array.from(this.courtships.entries())) {
      const a = creatureMap.get(pair.adultAId);
      const b = creatureMap.get(pair.adultBId);
      const herd = this.herds.get(pair.herdId);
      if (!a || !b || a.isDead || b.isDead || !herd || herd.phase === 'alarm_flee' || herd.phase === 'defensive_ring') {
        if (a) a.mateId = null;
        if (b) b.mateId = null;
        this.courtships.delete(pairId);
        continue;
      }

      pair.timer -= dt;
      pair.orbitAngle += dt * 0.42;
      pair.callTimer -= dt;

      if (pair.callTimer <= 0) {
        pair.callTimer = 4.2 + Math.random() * 2.5;
        const distPlayer = Math.hypot(pair.centerX - playerPos.x, pair.centerZ - playerPos.z);
        RealAudioEngine.playCreatureCall(a.species.soundType, a.species.lengthMeters, distPlayer);
      }

      const sep = Math.max(2.6, a.species.lengthMeters * 0.46);
      const ax = pair.centerX + Math.cos(pair.orbitAngle) * sep;
      const az = pair.centerZ + Math.sin(pair.orbitAngle) * sep;
      const bx = pair.centerX - Math.cos(pair.orbitAngle) * sep;
      const bz = pair.centerZ - Math.sin(pair.orbitAngle) * sep;

      directives.set(a.id, {
        mode: 'court',
        documentaryState: 'courtship_display',
        targetX: ax,
        targetZ: az,
        faceX: b.position.x,
        faceZ: b.position.z,
        speedScale: 0.55,
      });
      directives.set(b.id, {
        mode: 'court',
        documentaryState: 'courtship_display',
        targetX: bx,
        targetZ: bz,
        faceX: a.position.x,
        faceZ: a.position.z,
        speedScale: 0.55,
      });

      if (pair.timer <= 0) {
        if (canSpeciesLayEggs(herd.speciesId)) {
          // Egg-laying dinosaurs & synapsids -> construct a strictly validated grounded nest!
          if (herd.nestIds.length < seasonProfile.colonyNestsPerHerd) {
            const nest = this.spawnNestMound(
              herd.id,
              herd.speciesId,
              [a.id, b.id],
              pair.centerX,
              pair.centerZ,
              seasonProfile
            );
            if (nest) {
              a.nestId = nest.id;
              b.nestId = nest.id;
            }
          }
        } else if (isLiveBearingMammal(herd.speciesId)) {
          // Live-bearing mammals (Mammoths, Muskoxen, Bison, Camels, Horses) NEVER build egg nests:
          // instead, they bear a live scaled-down juvenile/calf follower walking beside adults!
          let juvCount = 0;
          for (const mid of herd.memberIds) {
            const m = creatureMap.get(mid);
            if (m && !m.isDead && m.isJuvenile) juvCount++;
          }
          if (juvCount < 2 && herd.memberIds.length < 6) {
            onHatchRequest?.({
              herdId: herd.id,
              speciesId: herd.speciesId,
              x: a.position.x + 1.8,
              z: a.position.z + 1.4,
            });
          }
        }
        a.mateId = null;
        b.mateId = null;
        this.courtships.delete(pairId);
      }
    }

    // 3. Update Each Cohesive Herbivore Herd
    for (const [hid, herd] of Array.from(this.herds.entries())) {
      const members: CreatureState[] = [];
      for (const mid of herd.memberIds) {
        const m = creatureMap.get(mid);
        if (m && !m.isDead) members.push(m);
      }
      if (members.length === 0) {
        this.herds.delete(hid);
        continue;
      }

      let leader = members.find((m) => m.id === herd.leaderId && !m.isJuvenile);
      if (!leader) {
        leader = members.find((m) => !m.isJuvenile) || members[0];
        herd.leaderId = leader.id;
      }
      for (let mi = 0; mi < members.length; mi++) {
        members[mi].isHerdLeader = members[mi].id === leader.id;
      }
      if (herd.isCarnivorePack === undefined) {
        herd.isCarnivorePack = leader.species.diet === 'carnivore';
      }
      if (herd.patrolOriginX === undefined) {
        herd.patrolOriginX = leader.position.x;
        herd.patrolOriginZ = leader.position.z;
      }

      let cx = 0;
      let cz = 0;
      for (const m of members) {
        cx += m.position.x;
        cz += m.position.z;
      }
      cx /= members.length;
      cz /= members.length;

      // A. Shared Predator Alarm Detection (herbivore herds only; 34m herd alert)
      let nearestPred: CreatureState | null = null;
      if (!herd.isCarnivorePack) {
        let nearestPredDist = 34.0;
        for (const pred of predators) {
          for (const m of members) {
            const d = Math.hypot(pred.position.x - m.position.x, pred.position.z - m.position.z);
            if (d < nearestPredDist) {
              nearestPredDist = d;
              nearestPred = pred;
            }
          }
        }
      }

      const wasAlarmed = herd.phase === 'alarm_flee' || herd.phase === 'defensive_ring';
      if (!herd.isCarnivorePack && nearestPred) {
        herd.threatX = nearestPred.position.x;
        herd.threatZ = nearestPred.position.z;
        herd.threatCreatureId = nearestPred.id;
        herd.alarmTimer = 8.5;

        const isDefensiveRingClade =
          herd.rigTemplate === 'ceratopsian' ||
          herd.rigTemplate === 'thyreophoran' ||
          herd.rigTemplate === 'bovid_horned' ||
          herd.rigTemplate === 'proboscidean_mammoth';
        const hasActiveNest = herd.nestIds.length > 0;
        // Horned herds, armored thyreophorans, mammoths & colonial parents hold ground in a defensive phalanx ring!
        herd.phase = isDefensiveRingClade || hasActiveNest ? 'defensive_ring' : 'alarm_flee';

        if (!wasAlarmed) {
          const distPlayer = Math.hypot(cx - playerPos.x, cz - playerPos.z);
          RealAudioEngine.playCreatureCall(leader.species.soundType, leader.species.lengthMeters, distPlayer);
        }
      } else if (!herd.isCarnivorePack && herd.alarmTimer > 0) {
        herd.alarmTimer -= dt;
        if (herd.alarmTimer <= 0) {
          herd.phase = 'prairie_graze';
          herd.phaseTimer = 14 + Math.random() * 10;
          herd.anchorX = cx;
          herd.anchorZ = cz;
        }
      } else {
        // B. Calm Coordinated Herd / Pack Cycle: Long-Range Clade-Scaled Patrol <-> River Migration <-> Drink
        herd.phaseTimer -= dt;
        herd.courtshipCooldown -= dt * seasonProfile.courtshipRateMultiplier;

        const isSauropodHerd = isSauropodSpecies(leader.species);
        const patrolCfg = this.getGroupPatrolProfile(leader.species);
        const distLeaderToAnchor = Math.hypot(leader.position.x - herd.anchorX, leader.position.z - herd.anchorZ);

        if (herd.phase === 'prairie_graze') {
          // Brief natural pause upon reaching anchor before committing to next long 35-90m leg
          if (herd.nestIds.length === 0 && distLeaderToAnchor < 9.0 && herd.phaseTimer > 6.5) {
            herd.phaseTimer = 4.0 + Math.random() * 2.5;
          }
          if (herd.phaseTimer <= 0) {
            const wantRiverTrek = !herd.isCarnivorePack && herd.nestIds.length === 0 && Math.random() < 0.28;
            const preferGroves = seasonProfile.preferShelteredValleyGroves;
            const waterSpot = wantRiverTrek
              ? this.findWalkableRiverBankNear(leader.position.x, leader.position.z, preferGroves, isSauropodHerd)
              : null;
            const riverS = waterSpot ? RealTerrainDEM.sampleTerrain(waterSpot.x, waterSpot.z) : null;
            const curS = RealTerrainDEM.sampleTerrain(leader.position.x, leader.position.z);

            if (
              waterSpot &&
              waterSpot.valid &&
              riverS &&
              (riverS.distanceToRiver < curS.distanceToRiver - 6 || preferGroves)
            ) {
              herd.waterTargetX = waterSpot.x;
              herd.waterTargetZ = waterSpot.z;
              herd.phase = 'migrate_water';
              herd.phaseTimer = isSauropodHerd ? 34.0 : 26.0;
            } else {
              // Stay near colony nests if nesting, else leader commits to a long validated 35-90m terrain waypoint!
              if (herd.nestIds.length > 0) {
                const primaryNest = this.nests.get(herd.nestIds[0]);
                if (primaryNest) {
                  herd.anchorX = primaryNest.x;
                  herd.anchorZ = primaryNest.z;
                }
              } else {
                const validated = CollisionSystem.findValidatedTerrestrialWaypoint(
                  leader.position.x,
                  leader.position.z,
                  patrolCfg.legMin,
                  patrolCfg.legMax,
                  {
                    preferHeading: leader.rotationY,
                    maxSlope: isSauropodHerd ? 0.28 : 0.26,
                    maxWaterDepth: isSauropodHerd ? 1.8 : 0.35,
                    minCorridorWidth: isSauropodHerd ? 6.0 : 2.8,
                    homeX: herd.patrolOriginX,
                    homeZ: herd.patrolOriginZ,
                    maxHomeRadius: patrolCfg.patrolRadiusMax,
                    repellentBeacons,
                  }
                );
                if (validated) {
                  herd.anchorX = validated.x;
                  herd.anchorZ = validated.z;
                } else if (isSauropodHerd) {
                  const wp = CollisionSystem.findValidatedSauropodWaypoint(leader.position.x, leader.position.z, 40, 100, {
                    preferHeading: leader.rotationY,
                    preferDryLand: true,
                  });
                  if (wp) {
                    herd.anchorX = wp.x;
                    herd.anchorZ = wp.z;
                  }
                }
              }
              herd.phaseTimer = patrolCfg.holdMin + Math.random() * (patrolCfg.holdMax - patrolCfg.holdMin);
            }
          }
        } else if (herd.phase === 'migrate_water') {
          const distWater = Math.hypot(leader.position.x - herd.waterTargetX, leader.position.z - herd.waterTargetZ);
          if (distWater < 9.5 || herd.phaseTimer <= 0) {
            herd.phase = 'drink';
            herd.phaseTimer = 10.0 + Math.random() * 5.0;
          }
        } else if (herd.phase === 'drink') {
          if (herd.phaseTimer <= 0) {
            herd.phase = 'prairie_graze';
            const nextWp = CollisionSystem.findValidatedTerrestrialWaypoint(
              leader.position.x,
              leader.position.z,
              patrolCfg.legMin,
              patrolCfg.legMax,
              {
                preferHeading: leader.rotationY,
                maxSlope: isSauropodHerd ? 0.28 : 0.26,
                maxWaterDepth: isSauropodHerd ? 1.8 : 0.35,
                minCorridorWidth: isSauropodHerd ? 6.0 : 2.8,
                homeX: herd.patrolOriginX,
                homeZ: herd.patrolOriginZ,
                maxHomeRadius: patrolCfg.patrolRadiusMax,
                repellentBeacons,
              }
            );
            herd.anchorX = nextWp ? nextWp.x : leader.position.x;
            herd.anchorZ = nextWp ? nextWp.z : leader.position.z;
            herd.phaseTimer = patrolCfg.holdMin + Math.random() * (patrolCfg.holdMax - patrolCfg.holdMin);
          }
        }

        // C. Seasonal Courtship / Bonding Ritual
        // - True egg-layers court in Spring/Summer to establish grounded egg nests.
        // - Live-bearing mammal herds bond to bring a scaled-down calf/foal follower into the herd (ZERO eggs/nests!).
        const isEggLayerHerd = canSpeciesLayEggs(herd.speciesId);
        const isMammalHerd = isLiveBearingMammal(herd.speciesId);
        const curJuvCount = members.filter((m) => m.isJuvenile).length;
        const canEggLayerCourt =
          isEggLayerHerd &&
          seasonProfile.allowOpenColonialNests &&
          herd.nestIds.length < seasonProfile.colonyNestsPerHerd &&
          this.nests.size < seasonProfile.maxActiveNests;
        const canMammalBond = isMammalHerd && curJuvCount < 2 && members.length < 6;

        if (
          (canEggLayerCourt || canMammalBond) &&
          herd.phase === 'prairie_graze' &&
          herd.courtshipCooldown <= 0
        ) {
          const freeAdults = members.filter((m) => !m.isJuvenile && !m.mateId && !m.nestId);
          if (freeAdults.length >= 2) {
            const a = freeAdults[0];
            const b = freeAdults[1];
            const midX = (a.position.x + b.position.x) * 0.5;
            const midZ = (a.position.z + b.position.z) * 0.5;
            const midS = RealTerrainDEM.sampleTerrain(midX, midZ);
            const midWaterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(midX, midZ);
            if (midS.slope <= 0.24 && midS.y > midWaterY + 2.5) {
              const pairId = `court_${this.idCounter++}`;
              a.mateId = b.id;
              b.mateId = a.id;
              this.courtships.set(pairId, {
                id: pairId,
                herdId: herd.id,
                adultAId: a.id,
                adultBId: b.id,
                centerX: midX,
                centerZ: midZ,
                orbitAngle: Math.atan2(a.position.z - midZ, a.position.x - midX),
                timer: 12.0,
                callTimer: 1.0,
              });
              herd.courtshipCooldown = 42.0 + Math.random() * 18.0;
            } else {
              herd.courtshipCooldown = 12.0;
            }
          }
        }
      }

      // D. Assign Formation Directives for Every Herd Member
      const adults = members.filter((m) => !m.isJuvenile);
      const juveniles = members.filter((m) => m.isJuvenile);

      if (herd.phase === 'defensive_ring') {
        const dirToThreat = Math.atan2(herd.threatX - cx, herd.threatZ - cz);
        const arcSpread = Math.min(Math.PI * 0.75, adults.length * 0.58);
        const ringR = Math.max(3.6, leader.species.lengthMeters * 0.72);

        adults.forEach((adult, idx) => {
          if (directives.has(adult.id)) return;
          const frac = adults.length === 1 ? 0 : idx / (adults.length - 1) - 0.5;
          const slotAngle = dirToThreat + frac * arcSpread;
          directives.set(adult.id, {
            mode: 'defensive_ring',
            documentaryState: 'phalanx_defense',
            targetX: cx + Math.sin(slotAngle) * ringR,
            targetZ: cz + Math.cos(slotAngle) * ringR,
            faceX: herd.threatX,
            faceZ: herd.threatZ,
            threatX: herd.threatX,
            threatZ: herd.threatZ,
            speedScale: 1.05,
          });
        });

        juveniles.forEach((juv, idx) => {
          const backAng = dirToThreat + Math.PI + (idx - (juveniles.length - 1) * 0.5) * 0.55;
          directives.set(juv.id, {
            mode: 'juvenile_follow',
            documentaryState: 'phalanx_defense',
            targetX: cx + Math.sin(backAng) * 3.4,
            targetZ: cz + Math.cos(backAng) * 3.4,
            faceX: cx,
            faceZ: cz,
            speedScale: 1.15,
          });
        });
      } else if (herd.phase === 'alarm_flee') {
        const fleeAngle = Math.atan2(cx - herd.threatX, cz - herd.threatZ);
        members.forEach((m, idx) => {
          if (directives.has(m.id)) return;
          const spread = (idx - (members.length - 1) * 0.5) * 0.26;
          const ang = fleeAngle + spread;
          directives.set(m.id, {
            mode: 'alarm_flee',
            targetX: m.position.x + Math.sin(ang) * 24,
            targetZ: m.position.z + Math.cos(ang) * 24,
            threatX: herd.threatX,
            threatZ: herd.threatZ,
            speedScale: m.isJuvenile ? 1.12 : 1.0,
          });
        });
      } else {
        // Calm herd behaviors: Clade-Authentic Nesting, Lookout Sentinels, Cautious River Crossings, Drinking, Grazing
        const maxLookouts = !herd.isCarnivorePack && adults.length >= 3 ? (adults.length >= 5 ? 2 : 1) : 0;
        let lookoutAssigned = 0;

        adults.forEach((adult, idx) => {
          if (directives.has(adult.id)) return;

          const ownedNest = adult.nestId ? this.nests.get(adult.nestId) : null;
          if (ownedNest && ownedNest.guardianIds.includes(adult.id)) {
            const isPrimaryBrooder = ownedNest.ownerParentId === adult.id;
            const cladeNest = getSpeciesNestCladeBehavior(ownedNest.speciesId);
            const roleAng = (idx * 2.15 + 0.6) % (Math.PI * 2);

            if (isPrimaryBrooder && ownedNest.tendSubState === 'inspect_rim') {
              if (cladeNest === 'oviraptorid_brooder') {
                // Oviraptorids (Citipati, Chirostenotes, Citipes) crouch directly over the egg ring with feathered arms spread!
                directives.set(adult.id, {
                  mode: 'tend_nest',
                  documentaryState: 'brooding_nest',
                  tendSubState: 'inspect_rim',
                  targetX: ownedNest.x,
                  targetZ: ownedNest.z,
                  faceX: ownedNest.x + Math.cos(roleAng) * 2.0,
                  faceZ: ownedNest.z + Math.sin(roleAng) * 2.0,
                  nestId: ownedNest.id,
                  nestX: ownedNest.x,
                  nestZ: ownedNest.z,
                  speedScale: 0.72,
                });
              } else {
                const rimDist = cladeNest === 'sauropod_sand' ? 4.2 : 2.15;
                directives.set(adult.id, {
                  mode: 'tend_nest',
                  documentaryState: 'brooding_nest',
                  tendSubState: 'inspect_rim',
                  targetX: ownedNest.x + Math.cos(roleAng) * rimDist,
                  targetZ: ownedNest.z + Math.sin(roleAng) * rimDist,
                  faceX: ownedNest.x,
                  faceZ: ownedNest.z,
                  nestId: ownedNest.id,
                  nestX: ownedNest.x,
                  nestZ: ownedNest.z,
                  speedScale: 0.72,
                });
              }
            } else {
              // Patrol nest rim (sauropods guard sand-nest rim without crushing eggs)
              const orbitR = cladeNest === 'sauropod_sand' ? 6.8 : isPrimaryBrooder ? 4.6 : 6.2;
              const slowDrift = roleAng + Math.sin(ownedNest.life * 0.08 + idx) * 0.85;
              directives.set(adult.id, {
                mode: 'tend_nest',
                documentaryState: 'lookout_scan',
                tendSubState: 'patrol_close',
                targetX: ownedNest.x + Math.cos(slowDrift) * orbitR,
                targetZ: ownedNest.z + Math.sin(slowDrift) * orbitR,
                faceX: ownedNest.x,
                faceZ: ownedNest.z,
                nestId: ownedNest.id,
                nestX: ownedNest.x,
                nestZ: ownedNest.z,
                speedScale: 0.78,
              });
            }
            return;
          }

          const isSauropodMember = isSauropodSpecies(adult.species);
          if (herd.phase === 'migrate_water') {
            const offsetAng = (idx / Math.max(1, adults.length)) * Math.PI * 2;
            const waterLevel = AquaticBoundaryAI.getEffectiveWaterLevelAt(adult.position.x, adult.position.z);
            const terrainY = RealTerrainDEM.getRawHeight(adult.position.x, adult.position.z);
            const wadingDepth = waterLevel - terrainY;
            const isCautiousCrossing = wadingDepth > 0.06 || Math.hypot(adult.position.x - herd.waterTargetX, adult.position.z - herd.waterTargetZ) < 16.0;
            const r = isSauropodMember
              ? idx === 0
                ? 0
                : isCautiousCrossing
                  ? 8.5 + (idx % 2) * 3.5
                  : 11.0 + (idx % 2) * 5.0
              : idx === 0
                ? 0
                : isCautiousCrossing
                  ? 2.8 + (idx % 2) * 1.4
                  : 4.2 + (idx % 2) * 2.2;
            directives.set(adult.id, {
              mode: 'migrate_water',
              documentaryState: isCautiousCrossing ? 'cautious_crossing' : null,
              targetX: herd.waterTargetX + Math.cos(offsetAng) * r,
              targetZ: herd.waterTargetZ + Math.sin(offsetAng) * r,
              speedScale: isCautiousCrossing ? 0.54 : 0.92,
            });
          } else if (herd.phase === 'drink') {
            if (lookoutAssigned < maxLookouts && idx === adults.length - 1) {
              lookoutAssigned++;
              directives.set(adult.id, {
                mode: 'lookout_scan',
                documentaryState: 'lookout_scan',
                targetX: adult.position.x,
                targetZ: adult.position.z,
                faceX: adult.position.x + Math.cos(this.simTime * 0.25 + idx) * 12,
                faceZ: adult.position.z + Math.sin(this.simTime * 0.25 + idx) * 12,
                speedScale: 0.0,
              });
            } else {
              const offsetAng = (idx / Math.max(1, adults.length)) * Math.PI * 2;
              const drinkR = isSauropodMember ? 11.5 : 4.5;
              directives.set(adult.id, {
                mode: 'drink',
                targetX: herd.waterTargetX + Math.cos(offsetAng) * drinkR,
                targetZ: herd.waterTargetZ + Math.sin(offsetAng) * drinkR,
                speedScale: 0.7,
              });
            }
          } else {
            // Leader commits to long-range validated anchor; designate 1-2 Lookout Sentinels rotating on outer flank
            const isSentinelWindow =
              !herd.isCarnivorePack &&
              adult.id !== leader.id &&
              lookoutAssigned < maxLookouts &&
              Math.floor(this.simTime * 0.12 + idx) % 3 === 0;

            if (isSentinelWindow) {
              lookoutAssigned++;
              const scanYaw = this.simTime * 0.4 + idx * 1.9;
              directives.set(adult.id, {
                mode: 'lookout_scan',
                documentaryState: 'lookout_scan',
                targetX: adult.position.x,
                targetZ: adult.position.z,
                faceX: adult.position.x + Math.sin(scanYaw) * 14,
                faceZ: adult.position.z + Math.cos(scanYaw) * 14,
                speedScale: 0.0,
              });
            } else if (adult.id === leader.id) {
              directives.set(adult.id, {
                mode: 'graze',
                targetX: herd.anchorX,
                targetZ: herd.anchorZ,
                speedScale: herd.isCarnivorePack ? 0.96 : 0.90,
              });
            } else {
              const travelDx = herd.anchorX - leader.position.x;
              const travelDz = herd.anchorZ - leader.position.z;
              const travelYaw =
                Math.hypot(travelDx, travelDz) > 2.2 ? Math.atan2(travelDx, travelDz) : leader.rotationY;
              const sideSign = idx % 2 === 1 ? 1 : -1;
              const rank = Math.floor((idx + 1) / 2);
              const lateralBase = isSauropodMember ? 8.5 : 4.2;
              const trailBase = isSauropodMember ? 7.5 : 4.0;
              const lateral = sideSign * (lateralBase + (rank - 1) * (isSauropodMember ? 3.5 : 2.2));
              const trail = -(trailBase + (rank - 1) * (isSauropodMember ? 3.8 : 2.4));
              const fwdX = Math.sin(travelYaw);
              const fwdZ = Math.cos(travelYaw);
              const rightX = Math.cos(travelYaw);
              const rightZ = -Math.sin(travelYaw);
              let tx = leader.position.x + fwdX * trail + rightX * lateral;
              let tz = leader.position.z + fwdZ * trail + rightZ * lateral;
              const ts = RealTerrainDEM.sampleTerrain(tx, tz);
              const tDepth = AquaticBoundaryAI.getEffectiveWaterLevelAt(tx, tz) - ts.y;
              if (ts.slope > 0.28 || tDepth > (isSauropodMember ? 1.8 : 0.45)) {
                tx = leader.position.x;
                tz = leader.position.z;
              }
              directives.set(adult.id, {
                mode: 'graze',
                targetX: tx,
                targetZ: tz,
                speedScale: herd.isCarnivorePack ? 0.96 : 0.88,
              });
            }
          }
        });

        // Juveniles stay close beside their assigned adult protector (or shelter in compost mound cover)!
        juveniles.forEach((juv, idx) => {
          const protector = adults[idx % Math.max(1, adults.length)] || leader;
          const sideSign = idx % 2 === 0 ? 1 : -1;
          const protHeading = protector.rotationY;
          const sideX = Math.cos(protHeading) * sideSign;
          const sideZ = -Math.sin(protHeading) * sideSign;
          const backX = -Math.sin(protHeading);
          const backZ = -Math.cos(protHeading);
          const followDist = Math.max(2.1, protector.species.lengthMeters * 0.36);

          directives.set(juv.id, {
            mode: herd.phase === 'drink' ? 'drink' : 'juvenile_follow',
            targetX: protector.position.x + sideX * followDist + backX * 1.4,
            targetZ: protector.position.z + sideZ * followDist + backZ * 1.4,
            speedScale: 1.0,
          });
        });
      }
    }

    // 4. Solitary Egg-Layer Nest Tending (including oviraptorid brooders & pterosaur rookeries)
    for (const nest of this.nests.values()) {
      if (nest.herdId) continue;
      for (const gid of nest.guardianIds) {
        if (directives.has(gid)) continue;
        const parent = creatureMap.get(gid);
        if (!parent || parent.isDead || parent.isJuvenile) continue;
        if (
          parent.aggroTargetId ||
          parent.behavior === 'stalk' ||
          parent.behavior === 'ambush_sprint' ||
          parent.behavior === 'attack' ||
          parent.behavior === 'fight_back' ||
          parent.behavior === 'flee'
        ) {
          continue;
        }
        const profile = getSpeciesNestProfile(nest.speciesId);
        const cladeNest = getSpeciesNestCladeBehavior(nest.speciesId);
        const rimDist = cladeNest === 'oviraptorid_brooder' ? 0.0 : Math.max(1.35, (profile?.rimRadius ?? 0.9) + 0.95);
        const orbitR = Math.max(3.2, (profile?.rimRadius ?? 0.9) * 3.8);
        const slowDrift = 0.7 + Math.sin(nest.life * 0.09) * 0.95;

        if (nest.tendSubState === 'inspect_rim') {
          directives.set(parent.id, {
            mode: 'tend_nest',
            documentaryState: 'brooding_nest',
            tendSubState: 'inspect_rim',
            targetX: nest.x + (rimDist > 0 ? Math.cos(slowDrift) * rimDist : 0),
            targetZ: nest.z + (rimDist > 0 ? Math.sin(slowDrift) * rimDist : 0),
            faceX: rimDist > 0 ? nest.x : nest.x + Math.cos(slowDrift) * 2.5,
            faceZ: rimDist > 0 ? nest.z : nest.z + Math.sin(slowDrift) * 2.5,
            nestId: nest.id,
            nestX: nest.x,
            nestZ: nest.z,
            speedScale: 0.72,
          });
        } else {
          directives.set(parent.id, {
            mode: 'tend_nest',
            documentaryState: 'lookout_scan',
            tendSubState: 'patrol_close',
            targetX: nest.x + Math.cos(slowDrift) * orbitR,
            targetZ: nest.z + Math.sin(slowDrift) * orbitR,
            faceX: nest.x,
            faceZ: nest.z,
            nestId: nest.id,
            nestX: nest.x,
            nestZ: nest.z,
            speedScale: 0.78,
          });
        }
      }
    }

    if (this.nestsDirty) {
      NestBuilder.syncInstancedNests(this.scene, this.nests.values());
      this.nestsDirty = false;
    }

    return directives;
  }

  /**
   * Broadcasts an urgent 35m distress/rally call whenever a dinosaur is attacked or ambushed.
   * Nearby adult herdmates or packmates immediately abandon grazing and rally to back up the victim.
   */
  public emitCombatDistress(
    caller: CreatureState,
    attackerId: string,
    attackerX: number,
    attackerZ: number
  ) {
    const isCarnivorePack = caller.species.diet === 'carnivore';
    const key = `${caller.species.id}_${attackerId}`;
    this.combatDistressCalls.set(key, {
      id: key,
      callerId: caller.id,
      callerSpeciesId: caller.species.id,
      callerHerdId: caller.herdId ?? null,
      isCarnivorePack,
      attackerId,
      attackerX,
      attackerZ,
      locationX: caller.position.x,
      locationZ: caller.position.z,
      expiresAt: this.simTime + 11.0,
    });

    if (caller.herdId) {
      const herd = this.herds.get(caller.herdId);
      if (herd) {
        herd.threatX = attackerX;
        herd.threatZ = attackerZ;
        herd.threatCreatureId = attackerId === 'player' ? null : attackerId;
        herd.alarmTimer = 11.0;
        const isHornedOrArmored =
          herd.rigTemplate === 'ceratopsian' ||
          herd.rigTemplate === 'thyreophoran' ||
          herd.rigTemplate === 'bovid_horned' ||
          herd.rigTemplate === 'proboscidean_mammoth' ||
          herd.nestIds.length > 0;
        if (isHornedOrArmored) {
          herd.phase = 'defensive_ring';
        }
      }
    }
  }

  /**
   * Returns an active distress call within `radius` (35m) that an adult dinosaur should rally to.
   */
  public getActiveDistressRally(creature: CreatureState, radius = 35.0): CombatDistressCall | null {
    if (creature.isJuvenile || creature.isDead) return null;
    const isCarnivore = creature.species.diet === 'carnivore';
    let best: CombatDistressCall | null = null;
    let bestDist = radius;

    for (const call of this.combatDistressCalls.values()) {
      if (call.callerId === creature.id || call.attackerId === creature.id) continue;
      if (call.isCarnivorePack !== isCarnivore) continue;

      const sameHerd = !!creature.herdId && creature.herdId === call.callerHerdId;
      const sameSpecies = creature.species.id === call.callerSpeciesId;
      if (!sameHerd && !sameSpecies) continue;

      const distToCall = Math.hypot(creature.position.x - call.locationX, creature.position.z - call.locationZ);
      const distToAttacker = Math.hypot(creature.position.x - call.attackerX, creature.position.z - call.attackerZ);
      const effectiveDist = Math.min(distToCall, distToAttacker);
      if (effectiveDist <= bestDist) {
        bestDist = effectiveDist;
        best = call;
      }
    }
    return best;
  }

  /**
   * Coordinates pack flanking for carnivores (Gorgosaurus, Albertosaurus, Allosaurus, Velociraptor):
   * Lead predator baits from the front while packmates circle wide (±65°) to flank side/rear.
   */
  public getPackFlankDirective(
    predator: CreatureState,
    targetId: string,
    targetX: number,
    targetZ: number,
    allCreatures: CreatureState[]
  ): PackFlankDirective {
    const mates = allCreatures.filter(
      (c) =>
        !c.isDead &&
        !c.isJuvenile &&
        c.species.diet === 'carnivore' &&
        (c.species.id === predator.species.id ||
          (c.aggroTargetId === targetId && c.aggroTargetId != null)) &&
        Math.hypot(c.position.x - targetX, c.position.z - targetZ) <= 40.0
    );

    mates.sort((a, b) => {
      const da = Math.hypot(a.position.x - targetX, a.position.z - targetZ);
      const db = Math.hypot(b.position.x - targetX, b.position.z - targetZ);
      if (Math.abs(da - db) > 1.5) return da - db;
      return a.id.localeCompare(b.id);
    });

    const idx = Math.max(0, mates.findIndex((m) => m.id === predator.id));
    const role: PackFlankDirective['role'] =
      idx === 0 ? 'bait_front' : idx % 2 === 1 ? 'flank_left' : 'flank_right';

    const lead = mates[0] || predator;
    const baseAngle = Math.atan2(lead.position.x - targetX, lead.position.z - targetZ);
    const flankDeg = 65 * (Math.PI / 180); // ±65° tactical flank angle
    const angleOffset = role === 'bait_front' ? 0 : role === 'flank_left' ? flankDeg : -flankDeg;
    const flankWorldAngle = baseAngle + angleOffset * (1 + Math.floor(Math.max(0, idx - 1) / 2) * 0.45);
    const flankRadius = role === 'bait_front' ? 5.2 : 8.5;

    return {
      role,
      attackerId: targetId,
      targetX: targetX + Math.sin(flankWorldAngle) * flankRadius,
      targetZ: targetZ + Math.cos(flankWorldAngle) * flankRadius,
      flankAngleOffset: angleOffset,
    };
  }

  /**
   * Returns nearest Guarded Nest belonging to a herd or creature within `radius` (default 12.0m colony defense zone)
   */
  public findNearbyColonyNest(herdId: string | null | undefined, x: number, z: number, radius = 12.0): GuardedNest | null {
    for (const nest of this.nests.values()) {
      if (herdId && nest.herdId !== herdId) continue;
      if (Math.hypot(nest.x - x, nest.z - z) <= radius) {
        return nest;
      }
    }
    return null;
  }

  /**
   * Seeds a strictly grounded Blockbench bird twig/mud nest (slope < 0.20, dry gravel shore or ledge)
   * with tiny speckled cuboid eggs and a collectible molted pixel feather beside the rim.
   */
  public seedGroundedBirdNest(speciesId: string, anchorX: number, anchorZ: number): GuardedNest | null {
    const speciesProfile = getSpeciesNestProfile(speciesId);
    if (!speciesProfile || speciesProfile.nestStyle !== 'bird_twig_nest') return null;

    const validSite = NestBuilder.findBestNestSite(anchorX, anchorZ, {
      requireShelteredCompost: false,
      preferValleyColony: false,
      clearRadius: 1.6,
      footprintRadius: speciesProfile.rimRadius,
      searchRadius: 34.0,
    });
    if (!validSite) return null;

    const group = NestBuilder.buildGroundedNestMesh(validSite, speciesId);
    const hasChildren = Boolean(group && group.children.length > 0);
    if (group && hasChildren) {
      this.scene.add(group);
    }

    const id = `bird_nest_${this.idCounter++}`;
    const nest: GuardedNest = {
      id,
      herdId: '',
      speciesId,
      ownerParentId: 'wild_avian',
      guardianIds: ['wild_avian'],
      x: validSite.x,
      y: validSite.groundAnchorY,
      z: validSite.z,
      groundAnchorY: validSite.groundAnchorY,
      normalX: validSite.normalX,
      normalY: validSite.normalY,
      normalZ: validSite.normalZ,
      isCompostMound: false,
      biome: validSite.biome,
      elevationASL: validSite.elevationASL,
      meshGroup: hasChildren ? group : null,
      life: 9999.0,
      tendTimer: 999.0,
      tendSubState: 'patrol_close',
      hatchTimer: 9999.0,
      hasHatched: true,
    };
    this.nests.set(id, nest);
    this.nestsDirty = true;
    return nest;
  }

  /**
   * Seeds a strictly grounded species nest (e.g. Archaeopteryx limestone ledge scrape or
   * Deinosuchus schwimmeri golden sandbank clutch) and optionally links a guardian creature ID.
   */
  public seedGroundedSpeciesNest(
    speciesId: string,
    anchorX: number,
    anchorZ: number,
    ownerParentId?: string
  ): GuardedNest | null {
    const speciesProfile = getSpeciesNestProfile(speciesId);
    if (!speciesProfile) return null;

    const validSite = NestBuilder.findBestNestSite(anchorX, anchorZ, {
      requireShelteredCompost: false,
      preferValleyColony: false,
      clearRadius: Math.max(1.8, speciesProfile.rimRadius + 0.9),
      footprintRadius: speciesProfile.rimRadius,
      searchRadius: 42.0,
    });
    if (!validSite) return null;

    const group = NestBuilder.buildGroundedNestMesh(validSite, speciesId);
    const hasChildren = Boolean(group && group.children.length > 0);
    if (group && hasChildren) {
      this.scene.add(group);
    }

    const id = `species_nest_${this.idCounter++}`;
    const owner = ownerParentId || `wild_${speciesId}`;
    const isOviraptorid = getSpeciesNestCladeBehavior(speciesId) === 'oviraptorid_brooder';
    const nest: GuardedNest = {
      id,
      herdId: '',
      speciesId,
      ownerParentId: owner,
      guardianIds: [owner],
      x: validSite.x,
      y: validSite.groundAnchorY,
      z: validSite.z,
      groundAnchorY: validSite.groundAnchorY,
      normalX: validSite.normalX,
      normalY: validSite.normalY,
      normalZ: validSite.normalZ,
      isCompostMound: false,
      biome: validSite.biome,
      elevationASL: validSite.elevationASL,
      meshGroup: hasChildren ? group : null,
      life: 9999.0,
      tendTimer: isOviraptorid ? 14.0 + Math.random() * 6.0 : 999.0,
      tendSubState: isOviraptorid ? 'inspect_rim' : 'patrol_close',
      hatchTimer: 9999.0,
      hasHatched: true,
    };
    this.nests.set(id, nest);
    this.nestsDirty = true;
    return nest;
  }

  public findNearestNestFeather(playerPos: THREE.Vector3): { nestId: string; prompt: string } | null {
    let bestId: string | null = null;
    let bestDist = 3.1;
    let bestSpecies = '';
    for (const [id, nest] of this.nests.entries()) {
      if (!nest.meshGroup) continue;
      const featherProp = nest.meshGroup.getObjectByName('molted_feather_prop');
      if (!featherProp || !featherProp.visible) continue;
      const d = Math.hypot(nest.x - playerPos.x, nest.z - playerPos.z);
      if (d < bestDist && Math.abs(nest.y - playerPos.y) < 2.6) {
        bestDist = d;
        bestId = id;
        bestSpecies = nest.speciesId;
      }
    }
    if (!bestId) return null;
    const label = bestSpecies.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    return { nestId: bestId, prompt: `[E] Gather Molted ${label} Feather (+1 Feather)` };
  }

  public tryCollectNearbyNestFeather(playerPos: THREE.Vector3): { collected: boolean; speciesLabel?: string } {
    const found = this.findNearestNestFeather(playerPos);
    if (!found) return { collected: false };
    const nest = this.nests.get(found.nestId);
    if (!nest || !nest.meshGroup) return { collected: false };
    const featherProp = nest.meshGroup.getObjectByName('molted_feather_prop');
    if (!featherProp || !featherProp.visible) return { collected: false };
    featherProp.visible = false;
    const speciesLabel = nest.speciesId.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    return { collected: true, speciesLabel };
  }

  public getCarcass(id: string | null | undefined): CarcassProp | null {
    if (!id) return null;
    return this.carcasses.get(id) ?? null;
  }

  public dispose() {
    for (const id of Array.from(this.nests.keys())) {
      this.removeNest(id);
    }
    for (const id of Array.from(this.carcasses.keys())) {
      this.removeCarcass(id);
    }
    NestBuilder.dispose();
    this.herds.clear();
    this.courtships.clear();
    this.combatDistressCalls.clear();
  }
}
