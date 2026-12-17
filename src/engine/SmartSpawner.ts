import * as THREE from 'three';
import { Species, CreatureState } from '../types/paleo';
import { SPECIES_CATALOG, getSpeciesSocialStructure } from '../data/speciesCatalog';
import { BlockbenchPBRFactory, CreatureRig } from './BlockbenchPBRFactory';
import { CreatureAnimator } from './CreatureAnimator';
import {
  CreatureAI,
  CreatureAttentionTarget,
  CreatureMotionData,
  CombatHitEvent,
  evaluateDirectionalHit,
  getCreatureMaxTorpor,
  getSpeciesArmorProfile,
  getSpeciesMaxHealth,
  getSpeciesWeaponType,
} from './CreatureAI';
import { WildlifeEventsDirector } from './WildlifeEventsDirector';
import { SanctuaryAnimal } from '../types/paleo';
import { PrehistoricGateSystem } from './PrehistoricGateSystem';
import { HerdManager } from './HerdManager';
import { RealTerrainDEM } from './RealTerrainDEM';
import { MusicDirector } from './MusicDirector';
import { RealAudioEngine } from './RealAudioEngine';
import { CollisionSystem, isSauropodSpecies } from './CollisionSystem';
import { WaterEventSystem, RIVER_WATER_LEVEL } from './WaterEventSystem';
import { BlockbenchAquaticPreyManager } from './BlockbenchAquaticPrey';
import { AquaticBoundaryAI } from './AquaticBoundaryAI';
import { CarcassSystem } from './CarcassSystem';
import { bakeStaticGroupToAtlasMesh, mergeStaticGroupMeshes } from './RigOptimizationUtils';
import { FloraLifecycleSystem } from './FloraLifecycleSystem';
import { TreeToppleSystem } from './TreeToppleSystem';
import { MudTrackSystem } from './MudTrackSystem';
import { CASCADE_PLUNGE_POOL, CustomRiverSystem, VALLEY_WATER_Y } from './CustomRiverSystem';
import { BlockbenchBurrows } from './BlockbenchBurrows';
import { WorldCalendar } from './WorldCalendar';
import {
  classifyCutlerStrataEra,
  getActiveRegion,
  MOENKOPI_TIDAL_POOLS,
  PANGAEAN_BAYOU_TARNS,
} from './PermianCutlerBiome';
import {
  ALBERTA_HORIZONS_BY_ID,
  classifyAlbertaStrataEra,
  evaluateBearpawBay,
  getActiveAlbertaHorizon,
} from './AlbertaCanyonBiome';
import { classifyIceAgeZone } from './IceAgeBiome';
import { classifyKemKemZone } from './KemKemBiome';
import {
  classifyEromangaState,
  classifyObsidianCalderaSubBiome,
  classifyQldSubBasin,
  classifyRedstonePlateauSubBiome,
  classifyUnifiedContinentRegion,
  classifyWaSubBasin,
  getEromangaSectorHasOceanAt,
  getNearestUnifiedSectorForContinent,
  getUnifiedCretaceousSectorAt,
  UNIFIED_CRETACEOUS_SECTORS,
} from './EromangaBiome';
import {
  getActiveHorizonSpecForZone,
  getActiveSiteStrataHorizon,
  resolvePuzzleZoneAtWorldPos,
} from './PrehistoricEarthAtlas';
import { getZealandiaSlice } from './ZealandiaBiome';
import { getActiveLaramidiaSliceSpec, getLaramidiaSlice } from './LaramidiaBiome';
import { validateCretaceousSectorSpawn } from '../data/cretaceousUniverseRoster';
import { getEraWorldSpec } from './EraWorldRegistry';
import { BlockbenchDragonflySwarmManager } from './BlockbenchDragonflySwarm';
import { BetaFeatureManager } from './BetaFeatures';
import {
  CAMPYLOGNATHOIDES_COASTAL_WHITELIST_REGIONS,
  CoastalFlightNetwork,
} from './CoastalFlightNetwork';

const _preySplashPosScratch = new THREE.Vector3();
const _EGG_MOUND_GEO = new THREE.BoxGeometry(1.45, 0.24, 1.45);
const _EGG_RIM_GEO = new THREE.BoxGeometry(1.18, 0.16, 1.18);
const _EGG_PIECE_GEO = new THREE.BoxGeometry(0.18, 0.26, 0.18);
import { AssetCache } from './AssetCache';

const SEMI_AQUATIC_SHORELINE_IDS = new Set([
  'champsosaurus',
  'eocyclotosaurus',
  'paracyclotosaurus',
  'isisfordia',
  'aegyptosuchus',
  'hesperornis',
  'deinosuchus',
  'rhamphosuchus',
  'mourasuchus',
  'aegisuchus',
  'acherontisuchus',
  'acresuchus',
  'acynodon',
  'bageherpeton',
  'koolasuchus',
  'steropodon',
  'acanthostega',
  'actinodon',
  'acerastia',
  'abiadisaurus',
  'alligator_prenasalis',
  'alligator_olseni',
  'alligator_mcgrewi',
  'alligator_thomsoni',
  'alligator_luicus',
  'alligator_mefferdi',
  'alligator_munensis',
  'alligator_hailensis',
  'alligator_sinensis',
  'alligator_mississippiensis',
]);

const UNIVERSAL_RANDOM_11_IDS = new Set([
  'schizooura',
  'allkaruen',
  'altmuehlopterus',
  'anhanguera',
  'acanthopholis',
  'achelousaurus',
  'acheroraptor',
  'achillesaurus',
  'achillobator',
  'acristavus',
  'acrocanthosaurus',
  'bridetherium',
  'paceyodon',
  'haramiyida',
  'acaenasuchus',
  'acompsosaurus',
  'acherontisuchus',
  'acresuchus',
  'hahnodon',
  'adamantinasuchus',
  'adzhosuchus',
  'adamanasuchus',
  'acynodon',
  'aegisuchus',
  'euharamiyida',
  'gondwanatheria',
  'aetobarbakinoides',
  'aetosauroides',
  'aetosaurus',
  'aegyptosuchus',
  'aeolodon',
  'acanthostega',
  'acherontiscus',
  'adelogyrinus',
  'adamanterpeton',
  'actiobates',
  'acroplous',
  'actinodon',
  'acerastia',
  'abiadisaurus',
  // Triassic–Jurassic Mammaliamorphs (forest floor & fern clearings — any era)
  'riograndia_guaibensis',
  'pachygenelus_monus',
  // Eocene–Modern Alligator lineage (random rivers, swamps, coves & sandy banks — any era)
  'alligator_prenasalis',
  'alligator_olseni',
  'alligator_mcgrewi',
  'alligator_thomsoni',
  'alligator_luicus',
  'alligator_mefferdi',
  'alligator_munensis',
  'alligator_hailensis',
  'alligator_sinensis',
  'alligator_mississippiensis',
]);

function createPterosaurSilhouetteGeometry(): THREE.BufferGeometry {
  // Low-poly swept-wing gliding rhamphorhynchid silhouette (1 draw call via InstancedMesh)
  // Forward = +Z, Wingspan = X (-0.95..+0.95), Long pointed tail = -Z
  const positions = new Float32Array([
    // Fuselage + pointed skull/beak (+Z)
    0, 0.04, 0.56,   -0.08, 0.0, 0.14,   0.08, 0.0, 0.14,
    0, 0.05, 0.56,   0.08, 0.0, 0.14,    0, -0.03, 0.16,
    0, 0.05, 0.56,   0, -0.03, 0.16,    -0.08, 0.0, 0.14,
    // Torso to tail base
    -0.08, 0.0, 0.14,  0.08, 0.0, 0.14,  0, 0.02, -0.22,
    // Long rhamphorhynchid tail & diamond vane (-Z)
    -0.03, 0.01, -0.20,  0.03, 0.01, -0.20,  0, 0.01, -0.78,
    0, 0.02, -0.62,     -0.09, 0.01, -0.78,  0, 0.01, -0.92,
    0, 0.02, -0.62,      0, 0.01, -0.92,     0.09, 0.01, -0.78,
    // Left inner + swept outer wing (subtle gull dihedral camber)
    -0.06, 0.02, 0.16,  -0.46, 0.08, 0.08,  -0.06, 0.01, -0.14,
    -0.46, 0.08, 0.08,  -0.42, 0.05, -0.12, -0.06, 0.01, -0.14,
    -0.46, 0.08, 0.08,  -0.96, 0.02, -0.18, -0.42, 0.05, -0.12,
    // Right inner + swept outer wing
    0.06, 0.02, 0.16,    0.06, 0.01, -0.14,  0.46, 0.08, 0.08,
    0.46, 0.08, 0.08,    0.06, 0.01, -0.14,  0.42, 0.05, -0.12,
    0.46, 0.08, 0.08,    0.42, 0.05, -0.12,  0.96, 0.02, -0.18,
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

interface DistantFlyerRecord {
  id: string;
  species: Species;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  roll: number;
  targetWaypointId: string | null;
  cruiseSpeed: number;
  flightState: 'transit_shore_to_shore' | 'coastal_patrol' | 'approach_perch' | 'flocking';
  flapPhase: number;
  isJuvenile: boolean;
}

const MASSIVE_TOPPLE_IDS = new Set([
  'brachiosaurus',
  'abydosaurus',
  'diplodocus',
  'tyrannosaurus',
  'triceratops',
  'woolly_mammoth',
  'mamenchisaurus',
  'supersaurus',
  'rebbachisaurus',
  'diamantinasaurus',
  'argentinosaurus',
  'giganotosaurus',
  'acrocanthosaurus',
  'abdarainurus',
  'adamantisaurus',
]);
const CHARGE_TOPPLE_IDS = new Set([
  'gorgosaurus',
  'albertosaurus',
  'tromerosaurus',
  'allosaurus',
  'chasmosaurus',
  'styracosaurus',
  'pachyrhinosaurus_perotorum',
  'achelousaurus',
  'acristavus',
  'adelolophus',
  'nanuqsaurus',
  'stegosaurus',
  'bison_antiquus',
  'helmeted_muskox',
  'spinosaurus',
  'carcharodontosaurus',
  'magnamanus',
  'strzelecki_megaraptorid',
]);

interface SpawnedEntry {
  state: CreatureState;
  rig: CreatureRig;
  motion: CreatureMotionData;
}

export interface SpawnerUpdateOptions {
  playerInVehicle: boolean;
  playerVehicleType?: string;
  playerVehicleSpeedKmh: number;
  playerTorchLit?: boolean;
  playerLookYaw?: number;
  playerAboveGround?: number;
  playerArmedWarning?: boolean;
  playerIsReloading?: boolean;
  playerWounded?: boolean;
  isInBuildMode?: boolean;
  isGatheringOrMining?: boolean;
  isIndoors?: boolean;
  playerInSkiff?: boolean;
  playerDivingFarFromSkiff?: boolean;
  scannedSpeciesIds?: Set<string>;
  feedingTroughs?: Array<{ x: number; z: number }>;
  activeFlares: { x: number; z: number; life: number }[];
  activeLures: { x: number; z: number; life: number }[];
  repellentBeacons?: { x: number; z: number; radius: number }[];
  floodlights?: { x: number; z: number; radius: number }[];
  ambushObstacles?: { x: number; z: number; radius: number; kind: 'gate' | 'barricade' | 'trap' }[];
  campfires?: { id: string; x: number; y: number; z: number }[];
  isStormy?: boolean;
  rainIntensity?: number;
  waterEvents?: WaterEventSystem;
  aquaticPrey?: BlockbenchAquaticPreyManager;
  dragonflySwarms?: BlockbenchDragonflySwarmManager;
  cameraFrustum?: THREE.Frustum;
  fogFar?: number;
  onCameraShake?: (intensity: number) => void;
  onDustBurst?: (
    pos: { x: number; y: number; z: number },
    dirX?: number,
    dirZ?: number,
    count?: number,
    spread?: number
  ) => void;
  onBetaEventToast?: (title: string, detail: string) => void;
  onFieldSightingToast?: (message: string) => void;
}

const LIVE_BEARING_SANCTUARY_IDS = new Set([
  'woolly_mammoth',
  'homotherium',
  'western_camel',
  'ice_age_horse',
  'bison_antiquus',
  'helmeted_muskox',
  'short_faced_bear',
  'aelurodon',
  'acrophyseter',
  'aegyptonycteris',
  'bishops_whitmorei',
  'steropodon',
  'adelobasileus',
  'multituberculate',
  'kronosaurus',
  'platypterygius',
  'acamptonectes',
  'umoonasaurus',
  'taniwhasaurus',
  'moanasaurus',
  'alexandronectes',
  'nichollsia',
  'mosasaurus',
  'prognathodon',
  'kaikaifilu',
  'miria_ammonite',
]);

interface SanctuaryBreedingClutch {
  id: string;
  species: Species;
  x: number;
  y: number;
  z: number;
  timer: number;
  meshGroup: THREE.Group;
}

const HERD_SPECIES_IDS = new Set([
  'chasmosaurus',
  'styracosaurus',
  'triceratops',
  'parasaurolophus',
  'plesiolophus',
  'edmontosaurus',
  'corythosaurus',
  'acrotholus',
  'stegosaurus',
  'edaphosaurus',
  'diadectes',
  'woolly_mammoth',
  'helmeted_muskox',
  'western_camel',
  'ice_age_horse',
  'bison_antiquus',
  'leaellynasaura',
  'gryposaurus',
  'mamenchisaurus',
  'supersaurus',
  'abydosaurus',
  'rebbachisaurus',
  'camarasaurus',
  'magnamanus',
  'adynomosaurus',
  'aelurodon',
  'diamantinasaurus',
  'tenuicruris',
  'fostoria',
  'weewarrasaurus',
  'qantassaurus',
  'argentinosaurus',
  'pachyrhinosaurus_perotorum',
  'achelousaurus',
  'acristavus',
  'abdarainurus',
  'adamantisaurus',
  'adelolophus',
  'ugrunaaluk',
  'trinisaura',
  'aegyptosaurus',
]);

export class SmartSpawner {
  private scene: THREE.Scene;
  public herdManager: HerdManager;
  public carcassSystem: CarcassSystem;
  private wildlifeDirector: WildlifeEventsDirector;
  private spawnedCreatures: Map<string, SpawnedEntry> = new Map();
  private vehicleRamCooldowns: Map<string, number> = new Map();
  private bleedTimers: Map<string, { remaining: number; dps: number; tickAcc: number }> = new Map();
  public static readonly MAX_ACTIVE_FAUNA_RIGS = 24;
  private static readonly MAX_SHADOW_CASTING_CREATURES = 6;
  private static readonly CREATURE_SHADOW_MAX_DIST_SQ = 45.0 * 45.0;
  private static readonly MAX_CONTACT_SHADOWS = 16;
  private static readonly ANIM_FULL_RATE_DIST_SQ = 60.0 * 60.0;
  private static readonly ANIM_MED_RATE_DIST_SQ = 92.0 * 92.0;
  private maxCreatures = SmartSpawner.MAX_ACTIVE_FAUNA_RIGS;
  private spawnRadius = 115;
  private despawnRadius = 155;
  private nextCreatureId = 1;
  private _frameTick = 0;
  private _cullSphereScratch = new THREE.Sphere();
  private _entriesScratch: Array<[string, SpawnedEntry]> = [];
  private _activeListScratch: SpawnedEntry[] = [];
  private _stateMapScratch: Map<string, CreatureState> = new Map();
  private _killedIdsScratch: string[] = [];
  private _transferredIdsScratch: Set<string> = new Set();
  private _combatHitsScratch: CombatHitEvent[] = [];
  private _remainingEntriesScratch: Array<[string, SpawnedEntry]> = [];
  private _remainingListScratch: SpawnedEntry[] = [];
  private _activeCreaturesCache: SpawnedEntry[] = [];
  private _activeCreaturesDirty = true;
  private zzzMesh: THREE.InstancedMesh;
  private zzzDummy = new THREE.Object3D();
  private eyeShineMesh: THREE.InstancedMesh;
  private eyeShineDummy = new THREE.Object3D();
  private distantFlyerMesh: THREE.InstancedMesh;
  private distantFlyerDummy = new THREE.Object3D();
  private distantFlyers: Map<string, DistantFlyerRecord> = new Map();
  private distantFlyerSteerTimer = 0;
  private distantFlyerSeedTimer = 1.5;
  private static readonly MAX_DISTANT_FLYER_SILHOUETTES = 32;
  private static readonly DISTANT_FLYER_STEER_STEP_SEC = 0.85;
  private _shadowCandidates: Array<{ id: string; distSq: number }> = [];
  private _allowedShadowIds: Set<string> = new Set();
  private activeScannedSpeciesIds: Set<string> = new Set();
  private _lastScannedSetRef: Set<string> | null = null;
  private multiRegionSpawnIds: Set<string> = new Set();
  private universalRoamSpawnIds: Set<string> = new Set();
  private betaHuntCooldown = 2.0;
  private betaBreedingTimer = 12.0;
  private sanctuaryFedTroughs: Array<{ x: number; z: number; expiresAt: number }> = [];
  private sanctuaryClutches: SanctuaryBreedingClutch[] = [];
  private lastPuzzleZoneKey: string | null = null;
  private zoneTransitionCheckTimer = 0;
  private wasPlayerFlying = false;
  private postFlightRefillTimer = 0;
  private postFlightRefillRemaining = 0;

  private spawnMode: 'site_authentic' | 'random_mix' = 'site_authentic';

  public setSpawnMode(mode: 'site_authentic' | 'random_mix') {
    this.spawnMode = mode;
  }

  public getSpawnMode(): 'site_authentic' | 'random_mix' {
    return this.spawnMode;
  }

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.herdManager = new HerdManager(scene);
    this.carcassSystem = new CarcassSystem(scene);
    this.wildlifeDirector = new WildlifeEventsDirector(scene);

    // Pooled nocturnal eye-shine cubes (strict BoxGeometry, visible only at night when BETA Day/Night is active)
    const eyeGeo = new THREE.BoxGeometry(0.11, 0.08, 0.11);
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffe066 });
    this.eyeShineMesh = new THREE.InstancedMesh(eyeGeo, eyeMat, 64);
    this.eyeShineMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.eyeShineMesh.frustumCulled = false;
    this.eyeShineMesh.count = 0;
    this.eyeShineMesh.visible = false;
    this.eyeShineDummy.position.set(0, -9999, 0);
    this.eyeShineDummy.scale.set(0, 0, 0);
    this.eyeShineDummy.updateMatrix();
    for (let i = 0; i < 64; i++) {
      this.eyeShineMesh.setMatrixAt(i, this.eyeShineDummy.matrix);
    }
    this.eyeShineMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.eyeShineMesh);

    // Pooled floating pixel Zzz cubes above tranquilized specimens (BoxGeometry ONLY)
    const zzzGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
    const zzzMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 1.4,
      roughness: 0.25,
    });
    this.zzzMesh = new THREE.InstancedMesh(zzzGeo, zzzMat, 48);
    this.zzzMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.zzzMesh.frustumCulled = false;
    this.zzzMesh.count = 0;
    this.zzzMesh.visible = false;
    this.zzzDummy.position.set(0, -9999, 0);
    this.zzzDummy.scale.set(0, 0, 0);
    this.zzzDummy.updateMatrix();
    for (let i = 0; i < 48; i++) {
      this.zzzMesh.setMatrixAt(i, this.zzzDummy.matrix);
    }
    this.zzzMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.zzzMesh);

    // Single InstancedMesh for decoupled distant gliding pterosaur silhouettes (0 extra draw calls per flyer)
    const silGeo = createPterosaurSilhouetteGeometry();
    const silMat = new THREE.MeshStandardMaterial({
      color: 0x262b34,
      roughness: 0.78,
      metalness: 0.06,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
    });
    this.distantFlyerMesh = new THREE.InstancedMesh(
      silGeo,
      silMat,
      SmartSpawner.MAX_DISTANT_FLYER_SILHOUETTES
    );
    this.distantFlyerMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.distantFlyerMesh.frustumCulled = false;
    this.distantFlyerMesh.count = 0;
    this.distantFlyerMesh.visible = false;
    this.distantFlyerDummy.position.set(0, -9999, 0);
    this.distantFlyerDummy.scale.set(0, 0, 0);
    this.distantFlyerDummy.updateMatrix();
    for (let i = 0; i < SmartSpawner.MAX_DISTANT_FLYER_SILHOUETTES; i++) {
      this.distantFlyerMesh.setMatrixAt(i, this.distantFlyerDummy.matrix);
    }
    this.distantFlyerMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.distantFlyerMesh);
  }

  public setScannedSpeciesIds(ids: Iterable<string> | null | undefined): void {
    this.activeScannedSpeciesIds.clear();
    if (!ids) return;
    for (const id of ids) {
      if (id) this.activeScannedSpeciesIds.add(id);
    }
  }

  private getEffectiveZoneEraCategory(region: string, x: number, z: number): string {
    const spec = getEraWorldSpec(region as any);
    if (region === 'eromanga_winton') {
      const continent = classifyUnifiedContinentRegion(x, z);
      if (continent === 'obsidian_caldera' || continent === 'redstone_plateau') {
        return 'MESOZOIC_ISLAND';
      }
      const pz = resolvePuzzleZoneAtWorldPos('eromanga_winton', x, z);
      if (pz && (continent === 'canadian_shield_manitoba' || pz.horizonSpecs)) {
        const hSpec = getActiveHorizonSpecForZone(pz, getActiveSiteStrataHorizon());
        return hSpec.eraCategory;
      }
    }
    return spec.eraCategory;
  }

  private isMarineSeawayWaterAt(region: string, x: number, z: number): boolean {
    if (region === 'suncarved_canyons' || region === 'cutler_permian' || region === 'pleistocene_ice_age') {
      return false;
    }
    if (region === 'eromanga_winton') {
      if (!getEromangaSectorHasOceanAt(x, z)) return false;
      return AquaticBoundaryAI.isStrictOceanMedium(x, z, 1.35, 1.75);
    }
    if (region === 'lost_basin') {
      const dem = RealTerrainDEM.sampleTerrain(x, z);
      const albEra = classifyAlbertaStrataEra(x, z, dem.elevationASL);
      const inSeaway =
        getActiveAlbertaHorizon() === 'bearpaw' ||
        evaluateBearpawBay(x, z).isCoastalZone ||
        albEra === 'clearwater';
      return inSeaway && AquaticBoundaryAI.isStrictOceanMedium(x, z, 1.35, 1.75);
    }
    if (region === 'kem_kem') {
      return (
        classifyKemKemZone(x, z) === 'tethys_delta_mouth' &&
        AquaticBoundaryAI.isStrictOceanMedium(x, z, 1.25, 1.65)
      );
    }
    const spec = getEraWorldSpec(region as any);
    if (spec.hasOcean === false) return false;
    return AquaticBoundaryAI.isStrictOceanMedium(x, z, 1.35, 1.75);
  }

  private isScannedSpeciesEraCompatible(species: Species, zoneEra: string): boolean {
    if (zoneEra === 'EDIACARAN' || species.era === 'ediacaran') return false;
    if (zoneEra === 'MESOZOIC_ISLAND') {
      return species.era === 'cretaceous' || species.era === 'jurassic';
    }
    if (zoneEra === 'CRETACEOUS') return species.era === 'cretaceous';
    if (zoneEra === 'JURASSIC') return species.era === 'jurassic';
    if (zoneEra === 'TRIASSIC') return species.era === 'triassic';
    if (zoneEra === 'PERMIAN') return species.era === 'permian';
    if (zoneEra === 'CENOZOIC') {
      return (
        species.era === 'pleistocene' ||
        species.era === 'eocene' ||
        species.era === 'miocene' ||
        (species.era as string) === 'pliocene' ||
        (species.era as string) === 'cenozoic'
      );
    }
    return false;
  }

  private getCompatibleMultiRegionScannedSpecies(
    region: string,
    x: number,
    z: number,
    surfaceMedium: 'OCEAN' | 'LAND' | 'AIR_COAST',
    terrainY: number,
    waterY: number,
    terrainSlope: number,
    strictBarrenZone: boolean
  ): Species[] {
    if (this.activeScannedSpeciesIds.size === 0 || strictBarrenZone) return [];
    const spec = getEraWorldSpec(region as any);
    if (spec.isModernSanctuary || spec.eraCategory === 'EDIACARAN') return [];

    // Strict paleontological isolation zones
    if (region === 'zealandia') {
      const zs = getZealandiaSlice();
      if (zs === 'nc_reemergence_30ma') return [];
    }
    if (region === 'eromanga_winton' && classifyUnifiedContinentRegion(x, z) === 'australia_png') {
      const st = classifyEromangaState(x, z);
      if (st === 'tas') return [];
    }

    const zoneEra = this.getEffectiveZoneEraCategory(region, x, z);
    if (zoneEra === 'EDIACARAN') return [];

    const isCoastalAirSpot =
      surfaceMedium !== 'OCEAN' &&
      terrainY >= waterY + 0.35 &&
      terrainSlope <= 0.45 &&
      CoastalFlightNetwork.isCoastalBiomeOrMargin(x, z, region as any);
    const isDryLandSpot =
      surfaceMedium !== 'OCEAN' && terrainY >= waterY + 0.45 && terrainSlope <= 0.45;
    const isSeawaySpot = surfaceMedium === 'OCEAN' && this.isMarineSeawayWaterAt(region, x, z);

    const countById = (id: string) => {
      let n = 0;
      for (const e of this.spawnedCreatures.values()) {
        if (e.state.species.id === id) n++;
      }
      return n;
    };

    const result: Species[] = [];
    for (const sid of this.activeScannedSpeciesIds) {
      const s = SPECIES_CATALOG.find((sp) => sp.id === sid);
      if (!s) continue;
      if (s.rigTemplate === 'prehistoric_insect') continue;
      if (!this.isScannedSpeciesEraCompatible(s, zoneEra)) continue;

      if (s.habitat === 'aquatic') {
        if (!isSeawaySpot) continue;
        if (region === 'zealandia' && getZealandiaSlice() === 'nc_submerged_75ma' && !s.id.includes('ammonite')) {
          continue;
        }
        const minD = Math.max(1.25, Math.min(3.1, s.lengthMeters * 0.24));
        const minC = Math.max(1.6, Math.min(3.3, minD + 0.45));
        if (!AquaticBoundaryAI.isStrictOceanMedium(x, z, minD, minC)) continue;
        const aquCap = s.diet === 'carnivore' && s.lengthMeters > 8 ? 2 : 4;
        if (countById(s.id) >= aquCap) continue;
        result.push(s);
      } else if (s.habitat === 'aerial') {
        if (region === 'solomon_islands') continue;
        if (region === 'zealandia' && getZealandiaSlice() === 'nc_submerged_75ma') continue;
        if (region === 'eromanga_winton' && classifyUnifiedContinentRegion(x, z) === 'australia_png' && classifyEromangaState(x, z) === 'png') {
          continue;
        }
        if (!isDryLandSpot && !isCoastalAirSpot) continue;
        if (countById(s.id) >= 3) continue;
        result.push(s);
      } else {
        // Strict terrestrial exclusion: NEVER in deep water, submerged reefs, PNG, Solomon Islands, or submerged Zealandia
        if (region === 'solomon_islands') continue;
        if (region === 'zealandia' && getZealandiaSlice() === 'nc_submerged_75ma') continue;
        if (region === 'eromanga_winton' && classifyUnifiedContinentRegion(x, z) === 'australia_png' && classifyEromangaState(x, z) === 'png') {
          continue;
        }
        if (!isDryLandSpot) continue;
        const landCap = isSauropodSpecies(s) || HERD_SPECIES_IDS.has(s.id) || s.diet === 'herbivore' ? 5 : 3;
        if (countById(s.id) >= landCap) continue;
        result.push(s);
      }
    }
    return result;
  }

  private spawnRandomScannedParty(
    species: Species,
    tx: number,
    tz: number,
    slotsLeft: number
  ): boolean {
    if (slotsLeft <= 0) return false;
    const opts = { allowMultiRegionScanned: true };
    if (species.habitat === 'aquatic') {
      const minD = Math.max(1.25, Math.min(3.1, species.lengthMeters * 0.24));
      const minC = Math.max(1.6, Math.min(3.3, minD + 0.45));
      const waterPt = AquaticBoundaryAI.findStrictDeepWaterPoint(tx, tz, 140, minD, minC);
      if (!waterPt) return false;
      const partyCount =
        species.lengthMeters > 9
          ? Math.min(slotsLeft, 1 + (Math.random() < 0.45 ? 1 : 0))
          : Math.min(slotsLeft, 2 + Math.floor(Math.random() * 2));
      let spawnedAny = false;
      for (let i = 0; i < partyCount; i++) {
        const px = waterPt.x + (i === 0 ? 0 : (i % 2 === 0 ? 1 : -1) * (5.5 + i * 2.5));
        const pz = waterPt.z + (i === 0 ? 0 : (i % 2 === 1 ? 1 : -1) * (5.0 + i * 2.0));
        if (!AquaticBoundaryAI.isStrictOceanMedium(px, pz, minD * 0.9, minC * 0.9)) continue;
        if (this.spawnCreatureAt(species, px, pz, opts)) spawnedAny = true;
      }
      return spawnedAny;
    }

    if (species.habitat === 'aerial') {
      const flockCount = Math.min(slotsLeft, 2 + Math.floor(Math.random() * 2));
      if (flockCount >= 2) {
        this.spawnBellubrunnusFlock(species, tx, tz, flockCount, opts);
        return true;
      }
      return Boolean(this.spawnCreatureAt(species, tx, tz, opts));
    }

    // Terrestrial randomized herds / packs ("random parties")
    const social = getSpeciesSocialStructure(species);
    if (species.diet === 'herbivore' || social === 'herd' || HERD_SPECIES_IDS.has(species.id)) {
      const herdSize = Math.min(slotsLeft, 2 + Math.floor(Math.random() * 3)); // 2..4
      if (herdSize >= 2) {
        const juvCount = herdSize >= 3 ? 1 : 0;
        return Boolean(this.spawnHerd(species, tx, tz, herdSize, juvCount, opts));
      }
      return Boolean(this.spawnCreatureAt(species, tx, tz, opts));
    }

    // Carnivores / predators spawn as random hunting pairs/packs (1..3) across matching biomes
    const roll = Math.random();
    const packSize =
      social === 'pack'
        ? Math.min(slotsLeft, 2 + Math.floor(Math.random() * 2))
        : roll < 0.55
          ? Math.min(slotsLeft, 2)
          : 1;
    if (packSize >= 2) {
      return Boolean(this.spawnHerd(species, tx, tz, packSize, 0, opts));
    }
    return Boolean(this.spawnCreatureAt(species, tx, tz, opts));
  }

  private seedMultiRegionScannedPartiesNear(px: number, pz: number): void {
    if (this.activeScannedSpeciesIds.size === 0) return;
    const region = getActiveRegion();
    const spec = getEraWorldSpec(region);
    if (spec.isModernSanctuary || spec.eraCategory === 'EDIACARAN') return;

    const slotsLeft = this.maxCreatures - this.spawnedCreatures.size;
    if (slotsLeft <= 0) return;

    let partiesSeeded = 0;
    const maxSeedParties = slotsLeft >= 4 ? 2 : 1;
    const usedIds = new Set<string>();

    for (let attempt = 0; attempt < 10 && partiesSeeded < maxSeedParties; attempt++) {
      const remSlots = this.maxCreatures - this.spawnedCreatures.size;
      if (remSlots <= 0) break;
      const ang = (attempt / 10) * Math.PI * 2 + Math.random() * 0.5;
      const rad = 46 + (attempt % 3) * 24;
      const tx = px + Math.cos(ang) * rad;
      const tz = pz + Math.sin(ang) * rad;
      const sample = RealTerrainDEM.sampleTerrain(tx, tz);
      const surf = AquaticBoundaryAI.classifySurfaceMedium(tx, tz);
      const pool = this.getCompatibleMultiRegionScannedSpecies(
        region,
        tx,
        tz,
        surf.medium,
        sample.y,
        surf.waterY,
        sample.slope,
        false
      ).filter((s) => !usedIds.has(s.id));

      if (pool.length === 0) continue;
      const chosen = pool[Math.floor(Math.random() * pool.length)];
      if (this.spawnRandomScannedParty(chosen, tx, tz, remSlots)) {
        usedIds.add(chosen.id);
        partiesSeeded++;
      }
    }
  }

  private findRandomValidUniversalSpot(
    px: number,
    pz: number,
    mode: 'land' | 'aerial' | 'shoreline_water',
    isMicro = false,
    allowDryShoreBank = false
  ): { x: number; z: number } | null {
    const region = getActiveRegion();
    const isLostBasin = getEraWorldSpec(region).terrainMode === 'legacy_lost_basin';
    for (let probe = 0; probe < 26; probe++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = 30 + Math.random() * 86;
      const cx = px + Math.cos(ang) * rad;
      const cz = pz + Math.sin(ang) * rad;
      if (isLostBasin && cx * cx + cz * cz < 24 * 24) continue;
      if (mode === 'aerial') {
        return { x: cx, z: cz };
      }
      if (mode === 'shoreline_water') {
        // Semi-aquatic crocs & Alligatoridae: target shallow rivers, swamps, coves, OR flat dry sandy banks right beside water!
        const surf = AquaticBoundaryAI.classifySurfaceMedium(cx, cz);
        const sample = RealTerrainDEM.sampleTerrain(cx, cz);
        const depth = surf.waterY - sample.y;
        if (
          allowDryShoreBank &&
          depth >= -1.05 &&
          depth <= 0.25 &&
          sample.slope <= 0.24 &&
          !CollisionSystem.isSpotOverlappingStatic(cx, cz, 1.4)
        ) {
          // Verify water is within ~14m so basking alligators sit on genuine riverbanks/coves
          const nearbyWater = AquaticBoundaryAI.findStrictDeepWaterPoint(cx, cz, 14, 0.35, 0.45);
          if (nearbyWater) {
            return { x: cx, z: cz };
          }
        }
        if (depth >= 0.40 && depth <= 5.5 && sample.slope <= 0.42) {
          return { x: cx, z: cz };
        }
        const waterPt = AquaticBoundaryAI.findStrictDeepWaterPoint(cx, cz, 85, allowDryShoreBank ? 0.42 : 0.52, allowDryShoreBank ? 0.60 : 0.72);
        if (waterPt) {
          // 40% chance for Alligators to haul out onto an adjacent dry sandy bank beside the discovered river/cove
          if (allowDryShoreBank && Math.random() < 0.42) {
            for (let b = 0; b < 6; b++) {
              const ba = (b / 6) * Math.PI * 2 + Math.random() * 0.5;
              const bx = waterPt.x + Math.cos(ba) * (4.5 + Math.random() * 6.5);
              const bz = waterPt.z + Math.sin(ba) * (4.5 + Math.random() * 6.5);
              if (isLostBasin && bx * bx + bz * bz < 24 * 24) continue;
              const bSurf = AquaticBoundaryAI.classifySurfaceMedium(bx, bz);
              const bSample = RealTerrainDEM.sampleTerrain(bx, bz);
              const bDepth = bSurf.waterY - bSample.y;
              if (
                bDepth >= -1.0 &&
                bDepth <= 0.18 &&
                bSample.slope <= 0.22 &&
                !CollisionSystem.isSpotOverlappingStatic(bx, bz, 1.4)
              ) {
                return { x: bx, z: bz };
              }
            }
          }
          return { x: waterPt.x, z: waterPt.z };
        }
        continue;
      }
      const surf = AquaticBoundaryAI.classifySurfaceMedium(cx, cz);
      const sample = RealTerrainDEM.sampleTerrain(cx, cz);
      if (
        surf.medium !== 'OCEAN' &&
        sample.y >= surf.waterY + 0.45 &&
        sample.slope <= (isMicro ? 0.52 : 0.45) &&
        !CollisionSystem.isSpotOverlappingStatic(cx, cz, isMicro ? 0.35 : 2.5)
      ) {
        if (isMicro) {
          // Prefer fern clearings & undergrowth cover when available (tiny ground plants are non-blocking)
          const fernCover = FloraLifecycleSystem.findNearestUndergrowthCover(cx, cz, 14);
          if (fernCover) {
            const fx = fernCover.x + (Math.random() - 0.5) * 1.4;
            const fz = fernCover.z + (Math.random() - 0.5) * 1.4;
            const fSurf = AquaticBoundaryAI.classifySurfaceMedium(fx, fz);
            const fSample = RealTerrainDEM.sampleTerrain(fx, fz);
            if (
              (!isLostBasin || fx * fx + fz * fz >= 24 * 24) &&
              fSurf.medium !== 'OCEAN' &&
              fSample.y >= fSurf.waterY + 0.45 &&
              fSample.slope <= 0.48 &&
              !CollisionSystem.isSpotOverlappingStatic(fx, fz, 0.35)
            ) {
              return { x: fx, z: fz };
            }
          }
        }
        return { x: cx, z: cz };
      }
    }
    return null;
  }

  private countActiveBySpeciesId(speciesId: string): number {
    let n = 0;
    for (const e of this.spawnedCreatures.values()) {
      if (e.state.species.id === speciesId) n++;
    }
    return n;
  }

  private seedUniversalRandomRosterNear(px: number, pz: number): void {
    const spec = getEraWorldSpec(getActiveRegion());
    if (spec.isModernSanctuary) return;
    if (this.spawnedCreatures.size >= this.maxCreatures) return;

    const pool = SPECIES_CATALOG.filter((s) => UNIVERSAL_RANDOM_11_IDS.has(s.id));
    if (pool.length === 0) return;
    // Shuffle Fisher-Yates so every load/seed picks fresh random taxa (land dinos, mammals, Triassic archosaurs, Cenozoic crocs & flyers)
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = pool[i];
      pool[i] = pool[j];
      pool[j] = tmp;
    }

    let seeded = 0;
    for (let i = 0; i < pool.length && seeded < 4; i++) {
      if (this.spawnedCreatures.size >= this.maxCreatures) break;
      const sp = pool[i];
      if (this.countActiveBySpeciesId(sp.id) >= 2) continue;
      const mode: 'land' | 'aerial' | 'shoreline_water' =
        sp.habitat === 'aerial'
          ? 'aerial'
          : sp.habitat === 'aquatic' || SEMI_AQUATIC_SHORELINE_IDS.has(sp.id)
            ? 'shoreline_water'
            : 'land';
      const isMicro =
        sp.rigTemplate === 'cynodont_mammaliaform' ||
        sp.rigTemplate === 'gondwanan_mammal' ||
        sp.id === 'acaenasuchus' ||
        sp.id === 'adamantinasuchus' ||
        sp.id === 'adzhosuchus' ||
        sp.id === 'actiobates' ||
        sp.id === 'adamanterpeton';
      const isAlligator = sp.clade === 'Alligatoridae' || sp.id.startsWith('alligator_');
      const spot = this.findRandomValidUniversalSpot(px, pz, mode, isMicro, isAlligator);
      if (!spot) continue;
      const cid = this.spawnCreatureAt(sp, spot.x, spot.z, { allowUniversalRoam: true });
      if (cid) {
        seeded++;
      }
    }
  }

  private tryAttemptUniversalRandomSpawn(playerPos: THREE.Vector3): boolean {
    if (this.spawnedCreatures.size >= this.maxCreatures) return false;
    const spec = getEraWorldSpec(getActiveRegion());
    if (spec.isModernSanctuary) return false;

    const eligible = SPECIES_CATALOG.filter(
      (s) => UNIVERSAL_RANDOM_11_IDS.has(s.id) && this.countActiveBySpeciesId(s.id) < 2
    );
    if (eligible.length === 0) return false;

    // Shuffle attempts so open oceans pick flyers/shorelines/swimmers while dry forests pick dinosaurs, mammals & Triassic archosaurs
    for (let i = eligible.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = eligible[i];
      eligible[i] = eligible[j];
      eligible[j] = tmp;
    }

    for (let k = 0; k < Math.min(5, eligible.length); k++) {
      const sp = eligible[k];
      const isAerial = sp.habitat === 'aerial';
      const mode: 'land' | 'aerial' | 'shoreline_water' =
        isAerial
          ? 'aerial'
          : sp.habitat === 'aquatic' || SEMI_AQUATIC_SHORELINE_IDS.has(sp.id)
            ? 'shoreline_water'
            : 'land';
      const isMicro =
        sp.rigTemplate === 'cynodont_mammaliaform' ||
        sp.rigTemplate === 'gondwanan_mammal' ||
        sp.id === 'acaenasuchus' ||
        sp.id === 'adamantinasuchus' ||
        sp.id === 'adzhosuchus' ||
        sp.id === 'actiobates' ||
        sp.id === 'adamanterpeton';
      const isAlligator = sp.clade === 'Alligatoridae' || sp.id.startsWith('alligator_');
      const spot = this.findRandomValidUniversalSpot(playerPos.x, playerPos.z, mode, isMicro, isAlligator);
      if (!spot) continue;
      const slotsLeft = this.maxCreatures - this.spawnedCreatures.size;
      const opts = { allowUniversalRoam: true };
      if (isAerial && slotsLeft >= 2 && Math.random() < 0.45 && this.countActiveBySpeciesId(sp.id) === 0) {
        this.spawnBellubrunnusFlock(sp, spot.x, spot.z, 2, opts);
        return true;
      }
      if (
        sp.id === 'aetosaurus' &&
        slotsLeft >= 2 &&
        this.countActiveBySpeciesId(sp.id) === 0
      ) {
        const gregariousCount = slotsLeft >= 3 && Math.random() < 0.55 ? 3 : 2;
        if (this.spawnHerd(sp, spot.x, spot.z, gregariousCount, 0, opts)) {
          return true;
        }
      }
      if (
        !isAerial &&
        slotsLeft >= 2 &&
        (sp.id === 'achelousaurus' ||
          sp.id === 'acristavus' ||
          sp.id === 'acheroraptor' ||
          sp.id === 'achillobator' ||
          sp.id === 'acompsosaurus' ||
          sp.id === 'adamanasuchus' ||
          sp.id === 'aetobarbakinoides' ||
          sp.id === 'aetosauroides' ||
          sp.id === 'euharamiyida' ||
          sp.id === 'gondwanatheria') &&
        Math.random() < 0.45 &&
        this.countActiveBySpeciesId(sp.id) === 0
      ) {
        if (this.spawnHerd(sp, spot.x, spot.z, 2, 0, opts)) {
          return true;
        }
      }
      if (this.spawnCreatureAt(sp, spot.x, spot.z, opts)) {
        return true;
      }
    }
    return false;
  }

  public getActiveCreatures(): { state: CreatureState; rig: CreatureRig }[] {
    if (this._activeCreaturesDirty) {
      this._activeCreaturesCache.length = 0;
      for (const entry of this.spawnedCreatures.values()) {
        this._activeCreaturesCache.push(entry);
      }
      this._activeCreaturesDirty = false;
    }
    return this._activeCreaturesCache;
  }

  /**
   * Immediately re-clamps all terrestrial dinosaurs to the newly resolved Terrarium DEM height
   * when async elevation tiles arrive so zero creatures ever hover or sink!
   */
  public resnapAllCreaturesToTerrain() {
    for (const item of this.spawnedCreatures.values()) {
      const { state, rig, motion } = item;
      motion.lastGroundX = Number.NaN;
      rig.rootGroup.userData._lastGroundX = Number.NaN;
      if (state.species.habitat === 'terrestrial') {
        const isMicroGround =
          state.species.rigTemplate === 'cynodont_mammaliaform' ||
          state.species.rigTemplate === 'gondwanan_mammal' ||
          state.species.rigTemplate === 'parareptile_micro';
        const isMicroSheltered =
          isMicroGround &&
          (state.behavior === 'hidden_inside' ||
            state.behavior === 'resting_in_burrow' ||
            state.behavior === 'peek_tunnel');
        if (isMicroSheltered) continue;
        if (state.species.id === 'spinosaurus') {
          const localWaterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(state.position.x, state.position.z);
          const rawY = RealTerrainDEM.getRawHeight(state.position.x, state.position.z);
          if (rawY <= localWaterY - 1.45) continue;
        }
        const isSauropod = isSauropodSpecies(state.species);
        const bodyRadius = CollisionSystem.computeCreatureDualCircles(state).frontR;
        const footRadius = isMicroGround
          ? 0.08
          : THREE.MathUtils.clamp(bodyRadius * 0.45, 0.25, 0.75);
        if (isSauropod) {
          const effLen = Math.max(4.0, state.species.lengthMeters * (state.isJuvenile ? 0.48 : 1.0));
          const span = THREE.MathUtils.clamp(effLen * 0.22, 2.8, 5.8);
          const fwdX = Math.sin(state.rotationY);
          const fwdZ = Math.cos(state.rotationY);
          const frontY = RealTerrainDEM.getFootprintHeight(state.position.x + fwdX * span, state.position.z + fwdZ * span, 0.95);
          const rearY = RealTerrainDEM.getFootprintHeight(state.position.x - fwdX * span, state.position.z - fwdZ * span, 0.95);
          const centerY = RealTerrainDEM.getFootprintHeight(state.position.x, state.position.z, 1.15);
          const avgY = (frontY + rearY) * 0.5;
          state.position.y = Math.max(centerY * 0.55 + avgY * 0.45, avgY);
        } else {
          state.position.y = RealTerrainDEM.getFootprintHeight(state.position.x, state.position.z, footRadius);
        }
        rig.rootGroup.position.set(state.position.x, state.position.y, state.position.z);
      } else if (SEMI_AQUATIC_SHORELINE_IDS.has(state.species.id)) {
        const localWaterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(state.position.x, state.position.z);
        const rawY = RealTerrainDEM.getRawHeight(state.position.x, state.position.z);
        if (rawY > localWaterY - 0.35) {
          state.position.y = RealTerrainDEM.getFootprintHeight(state.position.x, state.position.z, 0.32);
          rig.rootGroup.position.set(state.position.x, state.position.y, state.position.z);
        }
      }
    }
    this.herdManager.resnapAllNestsToTerrain();
  }

  /**
   * Seeds an immediate, rich Drumheller living ecosystem around the overlook and valley benches:
   * - Cohesive Chasmosaurus family herd (3 adults + 2 juveniles) with courtship/nest-guarding behavior
   * - Parasaurolophus herd (3 adults + 1 juvenile) migrating between prairie & river
   * - Solitary armored Euoplocephalus on the western terrace
   * - Stalking Gorgosaurus hunter further down the valley
   * - Soaring Quetzalcoatlus overhead
   */
  public seedInitialEcosystem() {
    const activeRegion = getActiveRegion();
    const activeSpec = getEraWorldSpec(activeRegion);
    if (activeSpec.terrainMode === 'paleo_dem') {
      this.seedPaleoDemNear(0, 0);
      return;
    }
    if (activeRegion === 'kem_kem') {
      this.seedKemKemZoneNear(0, 0);
      return;
    }

    if (getActiveRegion() === 'pleistocene_ice_age') {
      const mammoth = SPECIES_CATALOG.find((s) => s.id === 'woolly_mammoth');
      const homotherium = SPECIES_CATALOG.find((s) => s.id === 'homotherium');
      const muskox = SPECIES_CATALOG.find((s) => s.id === 'helmeted_muskox');
      const camel = SPECIES_CATALOG.find((s) => s.id === 'western_camel');
      const horse = SPECIES_CATALOG.find((s) => s.id === 'ice_age_horse');
      const bear = SPECIES_CATALOG.find((s) => s.id === 'short_faced_bear');
      const bison = SPECIES_CATALOG.find((s) => s.id === 'bison_antiquus');

      if (mammoth) {
        // Woolly Mammoth matriarch herd sweeping snow on the Mammoth Steppe
        this.spawnHerd(mammoth, 58, 42, 3, 1);
      }
      if (bison) {
        // Bison antiquus herd grazing the open western steppe terraces
        this.spawnHerd(bison, -78, 56, 4, 1);
      }
      if (muskox) {
        // Helmeted Muskox herd along the Boreal Spruce & Kettle Pond margin
        this.spawnHerd(muskox, -92, -62, 4, 1);
      }
      if (horse) {
        // Ice Age Horse herd trotting along Wally's Beach meltwater flats
        this.spawnHerd(horse, 68, -46, 4, 1);
      }
      if (camel) {
        // Western Camel band browsing loess flats along the St. Mary braids
        this.spawnHerd(camel, 128, -22, 3, 1);
      }
      if (homotherium) {
        // Scimitar-Toothed Cat pack stalking steppe grass edges
        this.spawnCreatureAt(homotherium, 92, 64);
        this.spawnCreatureAt(homotherium, 98, 72);
      }
      if (bear) {
        // Towering Giant Short-Faced Bear patrolling glacial & spruce margins
        this.spawnCreatureAt(bear, -48, -118);
        this.spawnCreatureAt(bear, 114, 118);
      }
      this.seedUniversalRandomRosterNear(0, 0);
      return;
    }

    if (getActiveRegion() === 'cutler_permian') {
      const dimetro = SPECIES_CATALOG.find((s) => s.id === 'dimetrodon');
      const edapho = SPECIES_CATALOG.find((s) => s.id === 'edaphosaurus');
      const eryops = SPECIES_CATALOG.find((s) => s.id === 'eryops');
      const diplo = SPECIES_CATALOG.find((s) => s.id === 'diplocaulus');
      const seymouria = SPECIES_CATALOG.find((s) => s.id === 'seymouria');
      const diadectes = SPECIES_CATALOG.find((s) => s.id === 'diadectes');
      const ortho = SPECIES_CATALOG.find((s) => s.id === 'orthacanthus');

      if (edapho) {
        // Herd basking & grazing across Cedar Mesa / Calamites terraces
        this.spawnHerd(edapho, 54, -34, 4, 1);
      }
      if (diadectes) {
        // Stocky grazing tetrapods along Lime Creek Wash
        this.spawnHerd(diadectes, -52, 36, 3, 1);
      }
      if (dimetro) {
        // Apex sail-backed synapsids basking on warm flat sandstone slabs & Red-Bed Bonebed
        this.spawnCreatureAt(dimetro, 72, -62);
        this.spawnCreatureAt(dimetro, -86, -118);
      }
      const sphenaco = SPECIES_CATALOG.find((s) => s.id === 'sphenacodon');
      if (sphenaco) {
        // Agile low-crested sphenacodontid competing along Halgaito / Organ Rock canyons
        this.spawnCreatureAt(sphenaco, 46, -54);
        this.spawnCreatureAt(sphenaco, -72, -96);
      }
      if (eryops) {
        // Giant temnospondyl amphibians along wet river mudbars
        this.spawnCreatureAt(eryops, -32, -48);
        this.spawnCreatureAt(eryops, 112, 34);
      }
      if (seymouria) {
        this.spawnCreatureAt(seymouria, 32, -24);
        this.spawnCreatureAt(seymouria, -46, -24);
      }
      const bolosaurid = SPECIES_CATALOG.find((s) => s.id === 'halgaito_bolosaurid');
      if (bolosaurid) {
        // Small banded parareptiles foraging along Halgaito Mud Creeks near sandstone cracks
        this.spawnCreatureAt(bolosaurid, -24, -42);
        this.spawnCreatureAt(bolosaurid, 26, -34);
        this.spawnCreatureAt(bolosaurid, -44, 18);
      }
      if (diplo) {
        const poolA = AquaticBoundaryAI.findStrictDeepWaterPoint(-28, -48, 55, 1.25, 1.45);
        const poolB = AquaticBoundaryAI.findStrictDeepWaterPoint(185, 125, 55, 1.25, 1.45);
        if (poolA) this.spawnCreatureAt(diplo, poolA.x, poolA.z);
        if (poolB) this.spawnCreatureAt(diplo, poolB.x, poolB.z);
      }
      if (ortho) {
        const deepA = AquaticBoundaryAI.findStrictDeepWaterPoint(-45, -62, 65, 1.5, 2.1);
        const deepB = AquaticBoundaryAI.findStrictDeepWaterPoint(-104, 118, 65, 1.5, 2.2);
        if (deepA) this.spawnCreatureAt(ortho, deepA.x, deepA.z);
        if (deepB) this.spawnCreatureAt(ortho, deepB.x, deepB.z);
      }
      this.seedUniversalRandomRosterNear(0, 0);
      return;
    }

    const horizonId = getActiveAlbertaHorizon();
    const horizonRoster = new Set(ALBERTA_HORIZONS_BY_ID[horizonId].speciesRoster);
    const pickSp = (id: string) => SPECIES_CATALOG.find((s) => s.id === id);

    // Note: Nests are NEVER forced onto exposed hilltops or unvalidated slopes!
    // HerdManager + NestBuilder + SeasonDirector automatically create strictly flat,
    // 4.0m-clear sheltered valley colonies in Spring/Summer (or rare grove compost mounds in Winter).
    if (horizonId === 'milk_river') {
      const acrotholus = pickSp('acrotholus');
      const grypho = pickSp('gryphoceratops');
      const sauron = pickSp('saurornitholestes');
      if (acrotholus) {
        this.spawnCreatureAt(acrotholus, 28, -26);
        this.spawnCreatureAt(acrotholus, -28, -34);
      }
      if (grypho) this.spawnHerd(grypho, 42, -32, 3, 1);
      if (sauron) this.spawnCreatureAt(sauron, 52, -56);
    } else if (horizonId === 'oldman') {
      const albertaceratops = pickSp('albertaceratops');
      const daspleto = pickSp('daspletosaurus');
      const plesioHadro = pickSp('plesiolophus');
      const sauron = pickSp('saurornitholestes');
      const champso = pickSp('champsosaurus');
      if (albertaceratops) this.spawnHerd(albertaceratops, 34, -28, 4, 1);
      if (plesioHadro) this.spawnHerd(plesioHadro, -38, -118, 3, 1);
      if (daspleto) this.spawnCreatureAt(daspleto, 74, -54);
      if (sauron) this.spawnCreatureAt(sauron, 46, -66);
      if (champso) {
        const spot = AquaticBoundaryAI.findStrictDeepWaterPoint(38, -142, 65, 1.0, 1.45);
        this.spawnCreatureAt(champso, spot ? spot.x : 38, spot ? spot.z : -142);
      }
    } else if (horizonId === 'dinosaur_park') {
      // Strictly Campanian Dinosaur Park Formation (76.5-74.4 Ma): ZERO Triceratops & ZERO T. rex!
      const chasmo = pickSp('chasmosaurus');
      const centro = pickSp('centrosaurus');
      const corytho = pickSp('corythosaurus');
      const para = pickSp('parasaurolophus');
      const daspleto = pickSp('daspletosaurus');
      const gorgo = pickSp('gorgosaurus');
      const euoplo = pickSp('euoplocephalus');
      const styraco = pickSp('styracosaurus');
      const sauron = pickSp('saurornitholestes');
      const struthio = pickSp('struthiomimus');
      const quetz = pickSp('quetzalcoatlus');
      if (chasmo) this.spawnHerd(chasmo, 34, -28, 4, 1);
      if (centro) this.spawnHerd(centro, -38, -42, 4, 1);
      if (corytho) this.spawnHerd(corytho, 88, -32, 3, 1);
      if (para) this.spawnHerd(para, 108, -26, 4, 1);
      if (daspleto) this.spawnCreatureAt(daspleto, 76, -54);
      if (gorgo) this.spawnCreatureAt(gorgo, -72, -60);
      if (euoplo) this.spawnCreatureAt(euoplo, -32, -26);
      if (styraco) this.spawnCreatureAt(styraco, -58, -96);
      if (sauron) this.spawnCreatureAt(sauron, 46, -66);
      if (struthio) this.spawnCreatureAt(struthio, 54, -84);
      if (quetz) this.spawnCreatureAt(quetz, 35, -40);
    } else if (horizonId === 'bearpaw') {
      // Bearpaw Marine Transgression (~74.4 Ma onset, +14m sea level rise)
      const mosa = pickSp('mosasaurus');
      const plesio = pickSp('plesiosaurus');
      const prog = pickSp('prognathodon');
      const prosauro = pickSp('prosaurolophus');
      const lambeo = pickSp('lambeosaurus');
      if (mosa) {
        const deepA = AquaticBoundaryAI.findStrictDeepWaterPoint(42, -165, 95, 1.5, 2.5);
        const deepB = AquaticBoundaryAI.findStrictDeepWaterPoint(-64, -92, 95, 1.5, 2.4);
        this.spawnCreatureAt(mosa, deepA ? deepA.x : 42, deepA ? deepA.z : -165);
        if (deepB) this.spawnCreatureAt(mosa, deepB.x, deepB.z);
      }
      if (plesio) {
        const deepP = AquaticBoundaryAI.findStrictDeepWaterPoint(-120, -240, 105, 1.5, 2.1);
        this.spawnCreatureAt(plesio, deepP ? deepP.x : -120, deepP ? deepP.z : -240);
      }
      if (prog) {
        const deepG = AquaticBoundaryAI.findStrictDeepWaterPoint(95, -80, 95, 1.4, 2.1);
        if (deepG) this.spawnCreatureAt(prog, deepG.x, deepG.z);
      }
      if (prosauro) this.spawnHerd(prosauro, 98, -32, 3, 1);
      if (lambeo) this.spawnHerd(lambeo, -56, -42, 3, 1);
    } else if (horizonId === 'horseshoe_canyon') {
      const saurolophus = pickSp('saurolophus');
      const anchiceratops = pickSp('anchiceratops');
      const eotriceratops = pickSp('eotriceratops');
      const alberto = pickSp('albertosaurus');
      const atroci = pickSp('atrociraptor');
      const edmonto = pickSp('edmontosaurus');
      const ornitho = pickSp('ornithomimus');
      const pachy = pickSp('pachyrhinosaurus');
      if (saurolophus) this.spawnHerd(saurolophus, 96, -28, 3, 1);
      if (anchiceratops) this.spawnHerd(anchiceratops, 34, -28, 4, 1);
      if (eotriceratops) this.spawnHerd(eotriceratops, -44, -36, 3, 1);
      if (alberto) this.spawnCreatureAt(alberto, -96, -88);
      if (atroci) this.spawnCreatureAt(atroci, -84, -76);
      if (edmonto) this.spawnCreatureAt(edmonto, -68, -64);
      if (ornitho) this.spawnCreatureAt(ornitho, 48, -58);
      if (pachy) this.spawnHerd(pachy, -84, -112, 3, 1);
    } else if (horizonId === 'scollard_kpg') {
      const rex = pickSp('tyrannosaurus');
      const trike = pickSp('triceratops');
      const ankylo = pickSp('ankylosaurus');
      const edmonto = pickSp('edmontosaurus');
      const champso = pickSp('champsosaurus');
      if (trike) this.spawnHerd(trike, 34, -28, 4, 1);
      if (edmonto) this.spawnHerd(edmonto, -68, -64, 3, 1);
      if (rex) this.spawnCreatureAt(rex, 76, -54);
      if (ankylo) this.spawnCreatureAt(ankylo, -32, -26);
      if (champso) {
        const spot = AquaticBoundaryAI.findStrictDeepWaterPoint(38, -142, 65, 1.0, 1.45);
        if (spot) this.spawnCreatureAt(champso, spot.x, spot.z);
      }
    }

    const adelo = horizonRoster.has('adelobasileus') ? pickSp('adelobasileus') : undefined;
    if (adelo) {
      this.spawnCreatureAt(adelo, 48, -42);
      this.spawnCreatureAt(adelo, 94, -32);
    }

    const multi = horizonRoster.has('multituberculate') ? pickSp('multituberculate') : undefined;
    if (multi) {
      this.spawnCreatureAt(multi, 56, -48);
      this.spawnCreatureAt(multi, 84, -38);
    }

    const alban = horizonRoster.has('albanerpetontid') ? pickSp('albanerpetontid') : undefined;
    if (alban) {
      this.spawnCreatureAt(alban, 38, -112);
      this.spawnCreatureAt(alban, 44, -118);
    }

    if (horizonId === 'dinosaur_park') {
      const bellu = pickSp('bellubrunnus');
      if (bellu) {
        this.spawnBellubrunnusFlock(bellu, 54, -158, 3);
        this.spawnBellubrunnusFlock(bellu, CASCADE_PLUNGE_POOL.x + 12, CASCADE_PLUNGE_POOL.z + 8, 2);
      }
    }

    // Seed horizon-appropriate Alberta Cretaceous Avian Species + Grounded Bird Twig Nests
    if (horizonRoster.has('hesperornis')) {
      const hesperornis = pickSp('hesperornis');
      if (hesperornis) {
        const diveSpot = AquaticBoundaryAI.findStrictDeepWaterPoint(28, -148, 52, 0.9, 1.8);
        this.spawnCreatureAt(hesperornis, diveSpot ? diveSpot.x : 28, diveSpot ? diveSpot.z : -148);
        this.spawnCreatureAt(hesperornis, diveSpot ? diveSpot.x + 5 : 33, diveSpot ? diveSpot.z - 4 : -152);
        this.herdManager.seedGroundedBirdNest('hesperornis', 18, -126);
      }
    }
    if (horizonRoster.has('ichthyornis')) {
      const ichthyornis = pickSp('ichthyornis');
      if (ichthyornis) {
        this.spawnBellubrunnusFlock(ichthyornis, 22, -134, 3);
        this.herdManager.seedGroundedBirdNest('ichthyornis', 26, -118);
      }
    }
    if (horizonRoster.has('palintropus')) {
      const palintropus = pickSp('palintropus');
      if (palintropus) {
        this.spawnCreatureAt(palintropus, 44, -46);
        this.spawnCreatureAt(palintropus, 49, -50);
        this.herdManager.seedGroundedBirdNest('palintropus', 42, -40);
      }
    }
    if (horizonRoster.has('cimolopteryx')) {
      const cimolopteryx = pickSp('cimolopteryx');
      if (cimolopteryx) {
        this.spawnCreatureAt(cimolopteryx, 14, -108);
        this.spawnCreatureAt(cimolopteryx, 18, -112);
        this.spawnCreatureAt(cimolopteryx, 12, -114);
        this.herdManager.seedGroundedBirdNest('cimolopteryx', 16, -102);
      }
    }
    if (horizonRoster.has('alberta_enantiornithine')) {
      const enantiornithine = pickSp('alberta_enantiornithine');
      if (enantiornithine) {
        this.spawnBellubrunnusFlock(enantiornithine, 62, -62, 2);
        this.herdManager.seedGroundedBirdNest('alberta_enantiornithine', 58, -56);
      }
    }

    this.seedMultiRegionScannedPartiesNear(0, 0);
    this.seedUniversalRandomRosterNear(0, 0);
  }

  /**
   * Seeds authentic prehistoric fauna and valid nests for any standalone 1:1 Paleo-DEM world.
   * Respects aquatic-only mammals/fish/crustaceans (zero egg nests for live-bearers & fish/arthropods).
   */
  public seedPaleoDemNear(px: number, pz: number) {
    const spec = getEraWorldSpec(getActiveRegion());
    if (spec.isModernSanctuary) {
      this.seedCostaRicaSanctuary();
      return;
    }
    if (spec.terrainMode !== 'paleo_dem') return;

    const NO_NEST_IDS = new Set([
      'acrophyseter',
      'mesolimulus',
      'onchopristis',
      'branchiosaurus',
      'bageherpeton',
      'nichollsia',
      'bishops_whitmorei',
      'adelobasileus',
      'multituberculate',
      'albanerpetontid',
      'aegyptonycteris',
      'aelurodon',
      'koolasuchus',
      'umoonasaurus',
      'platypterygius',
      'kronosaurus',
      'steropodon',
      'eromanga_ammonite',
      'eromanga_belemnite',
      'chimbuites_ammonite',
      'turonian_ammonite',
      'png_belemnite',
      'holaster_urchin',
      'lamellibranch_bivalve',
      'inoceramus_clam',
      'rudist_bivalve',
      'hoploparia_lobster',
      'png_shelf_fish',
      'taniwhasaurus',
      'moanasaurus',
      'kaikaifilu',
      'miria_ammonite',
      'alexandronectes',
      'radiolarian_bloom',
      'coccolithophore_bloom',
      'foraminifera_cluster',
      'diatom_silicoflagellate',
      'polysternon',
      'boremys_aguja',
      'lepisosteus_aguja',
      'axelrodichthys',
      'neoceratodus',
      'otodus_megalodon',
      'livyatan',
      'stupendemys',
      'basilosaurus',
      'wabascanthus',
      'clearwater_ammonite',
      'green_sea_turtle',
      'bull_shark',
      'cretolamna',
      'phoberomys',
      'moeritherium',
      'arsinoitherium',
      'barytherium',
      'gomphotherium',
      'teleoceras',
      'merycodus',
      'dinohippus',
      'thalassocnus',
      'astrapotere',
      'sivatherium',
      'stegodon',
      'bramatherium',
      'indarctos',
      'agilodocodon',
      'borealestes',
      'catenoleimus',
      'elbretornis',
    ]);

    const countById = (id: string) =>
      Array.from(this.spawnedCreatures.values()).filter((c) => c.state.species.id === id).length;

    const activeRegion = getActiveRegion();
    if (activeRegion === 'suncarved_canyons') {
      const pickSuncarved = (id: string) => SPECIES_CATALOG.find((s) => s.id === id);
      const seedAt = (id: string, wx: number, wz: number) => {
        if (this.spawnedCreatures.size >= SmartSpawner.MAX_ACTIVE_FAUNA_RIGS) return;
        const sp = pickSuncarved(id);
        if (!sp || countById(id) >= 2) return;
        this.spawnCreatureAt(sp, wx, wz);
      };
      // Lost Oasis Temple apex guards
      seedAt('alpkarakush', 145, -162);
      seedAt('alpkarakush', 166, -196);
      seedAt('aerosteon', 102, -135);
      // Dominant Canyon Apex Theropods
      seedAt('allosaurus', -78, 56);
      seedAt('appalachiosaurus', 86, 68);
      seedAt('aerosteon', -92, -108);
      // Cave-Mouth & Dry Mineral Cave Crocodyliforms
      seedAt('dentaneosuchus', -132, 148);
      seedAt('dzungarisuchus', -152, 174);
      seedAt('caipirasuchus', -122, 160);
      // Desert Sky Pterosaurs
      seedAt('arambourgiania', 54, -76);
      seedAt('ceoptera', -42, 74);
      // Prey Titanosaur Herd (3)
      const aegypt = pickSuncarved('aegyptosaurus');
      if (aegypt && countById('aegyptosaurus') === 0 && this.spawnedCreatures.size <= SmartSpawner.MAX_ACTIVE_FAUNA_RIGS - 3) {
        this.spawnHerd(aegypt, -68, -74, 3, 1);
      }
      // Rare shorebird near Crater Oasis & tiny cliff mammal
      seedAt('catenoleimus', 238, -194);
      seedAt('agilodocodon', -54, 72);
      return;
    }
    const zoneEra = this.getEffectiveZoneEraCategory(activeRegion, px, pz);
    const laramidiaSlice = getLaramidiaSlice();
    const eromangaContinent =
      activeRegion === 'eromanga_winton' ? classifyUnifiedContinentRegion(px, pz) : 'australia_png';
    let targetSpeciesIds: string[] = [];
    if (this.spawnMode === 'random_mix') {
      targetSpeciesIds = SPECIES_CATALOG
        .filter((s) => this.isScannedSpeciesEraCompatible(s, zoneEra) && s.rigTemplate !== 'prehistoric_insect')
        .map((s) => s.id);
      targetSpeciesIds.sort(() => Math.random() - 0.5);
    } else {
      const eromangaAllowedIds =
        activeRegion === 'eromanga_winton' ? this.getEromangaStateSpeciesPool(px, pz) : null;
      const zealandiaAllowedIds =
        activeRegion === 'zealandia' ? this.getZealandiaSliceSpeciesPool() : null;
      const laramidiaAllowedIds =
        activeRegion === 'laramidia_cedar_mountain'
          ? new Set(getActiveLaramidiaSliceSpec().nativeSpeciesIds)
          : null;
      targetSpeciesIds =
        eromangaAllowedIds &&
        (eromangaContinent === 'obsidian_caldera' ||
          eromangaContinent === 'redstone_plateau' ||
          eromangaContinent === 'canadian_shield_manitoba')
          ? Array.from(eromangaAllowedIds)
          : eromangaAllowedIds
            ? spec.nativeSpeciesIds.filter((id) => eromangaAllowedIds.has(id))
            : zealandiaAllowedIds
              ? spec.nativeSpeciesIds.filter((id) => zealandiaAllowedIds.has(id))
              : laramidiaAllowedIds
                ? spec.nativeSpeciesIds.filter((id) => laramidiaAllowedIds.has(id))
                : spec.nativeSpeciesIds;
    }
    const eromangaState =
      activeRegion === 'eromanga_winton' && eromangaContinent === 'australia_png'
        ? classifyEromangaState(px, pz)
        : null;
    // Strict paleontological accuracy: ZERO dinosaurs spawn in Tasmania's polar rainforest corridor!
    if (eromangaState === 'tas') return;
    if (targetSpeciesIds.length === 0) return;

    const reserveSlots = this.activeScannedSpeciesIds.size > 0 ? 4 : 3;
    const nativeCap = Math.max(8, SmartSpawner.MAX_ACTIVE_FAUNA_RIGS - reserveSlots);
    const totalSpecies = targetSpeciesIds.length;
    targetSpeciesIds.forEach((spId, idx) => {
      if (this.spawnedCreatures.size >= nativeCap) return;
      const sp = SPECIES_CATALOG.find((s) => s.id === spId);
      if (!sp) return;
      if (this.spawnMode !== 'random_mix' && !validateCretaceousSectorSpawn(sp, activeRegion, laramidiaSlice, px, pz)) return;

      const ang = (idx / Math.max(1, totalSpecies)) * Math.PI * 2 + 0.45;
      const rad = 52 + (idx % 3) * 28;

      if (sp.habitat === 'aquatic') {
        const minD =
          sp.id === 'acrophyseter'
            ? 1.8
            : sp.id === 'kronosaurus'
              ? 3.2
              : sp.id === 'tylosaurus_pembinensis' || sp.id === 'tusoteuthis_longa'
                ? 2.0
                : sp.id === 'xiphactinus' ||
                    sp.id === 'dolichorhynchops' ||
                    sp.id === 'protostega_gigas' ||
                    sp.id === 'trinacromerum_kirki'
                  ? 1.25
                  : sp.id === 'enchodus' ||
                      sp.id === 'hesperornis' ||
                      sp.id === 'pasquiaornis' ||
                      sp.id === 'isotelus' ||
                      sp.id === 'elmosteus_lundarensis' ||
                      sp.id === 'eurypterus_remipes' ||
                      sp.id === 'placenticeras_meeki'
                    ? 0.65
                    : sp.id === 'endoceras' || sp.id === 'terminonaris_robusta'
                      ? 1.15
                      : sp.id === 'moanasaurus' || sp.id === 'kaikaifilu'
                      ? 1.65
                      : sp.id === 'platypterygius'
                        ? 2.6
                        : sp.id === 'taniwhasaurus'
                          ? 1.2
                          : sp.id === 'alexandronectes'
                            ? 1.05
                            : sp.id === 'umoonasaurus'
                              ? 0.78
                        : sp.id === 'eromanga_ammonite' ||
                            sp.id === 'eromanga_belemnite' ||
                            sp.id === 'chimbuites_ammonite' ||
                            sp.id === 'turonian_ammonite' ||
                            sp.id === 'miria_ammonite' ||
                            sp.id === 'png_belemnite' ||
                            sp.id === 'png_shelf_fish' ||
                            sp.id === 'radiolarian_bloom' ||
                            sp.id === 'coccolithophore_bloom' ||
                            sp.id === 'foraminifera_cluster' ||
                            sp.id === 'diatom_silicoflagellate'
                          ? 1.15
                          : sp.id === 'holaster_urchin' ||
                              sp.id === 'lamellibranch_bivalve' ||
                              sp.id === 'inoceramus_clam' ||
                              sp.id === 'rudist_bivalve' ||
                              sp.id === 'hoploparia_lobster'
                            ? 0.52
                            : sp.id === 'koolasuchus'
                              ? 0.92
                              : sp.id === 'mesolimulus' || sp.id === 'branchiosaurus'
                                ? 0.55
                                : 0.88;
        const minC =
          sp.id === 'acrophyseter'
            ? 2.5
            : sp.id === 'kronosaurus'
              ? 3.4
              : sp.id === 'moanasaurus' || sp.id === 'kaikaifilu'
                ? 2.25
                : sp.id === 'platypterygius'
                  ? 2.8
                  : sp.id === 'taniwhasaurus'
                    ? 1.65
                    : sp.id === 'alexandronectes'
                      ? 1.5
                      : sp.id === 'umoonasaurus'
                        ? 1.05
                        : sp.id === 'eromanga_ammonite' ||
                            sp.id === 'eromanga_belemnite' ||
                            sp.id === 'chimbuites_ammonite' ||
                            sp.id === 'turonian_ammonite' ||
                            sp.id === 'miria_ammonite' ||
                            sp.id === 'png_belemnite' ||
                            sp.id === 'png_shelf_fish' ||
                            sp.id === 'radiolarian_bloom' ||
                            sp.id === 'coccolithophore_bloom' ||
                            sp.id === 'foraminifera_cluster' ||
                            sp.id === 'diatom_silicoflagellate'
                          ? 1.25
                          : sp.id === 'holaster_urchin' ||
                              sp.id === 'lamellibranch_bivalve' ||
                              sp.id === 'inoceramus_clam' ||
                              sp.id === 'rudist_bivalve' ||
                              sp.id === 'hoploparia_lobster'
                            ? 0.72
                            : sp.id === 'koolasuchus'
                              ? 1.25
                              : sp.id === 'mesolimulus' || sp.id === 'branchiosaurus'
                                ? 0.85
                                : 1.15;
        const probes =
          sp.id === 'kronosaurus' || sp.id === 'platypterygius'
            ? [
                { x: px + 115, z: pz + 95 },
                { x: px - 125, z: pz + 135 },
                { x: px + 185, z: pz - 85 },
                { x: px - 175, z: pz - 130 },
              ]
            : [
                { x: px + 85, z: pz + 75 },
                { x: px - 95, z: pz + 115 },
                { x: px + 145, z: pz - 65 },
                { x: px - 140, z: pz - 110 },
              ];
        const spawnedIds: string[] = [];
        const aquCap =
          sp.id === 'umoonasaurus'
            ? eromangaState === 'sa'
              ? 6
              : 4
            : sp.id === 'platypterygius'
              ? 4
              : sp.id === 'kronosaurus'
                ? 2
                : sp.id === 'png_shelf_fish' ||
                    sp.id === 'turonian_ammonite' ||
                    sp.id === 'miria_ammonite' ||
                    sp.id === 'png_belemnite' ||
                    sp.id === 'holaster_urchin' ||
                    sp.id === 'lamellibranch_bivalve' ||
                    sp.id === 'inoceramus_clam' ||
                    sp.id === 'rudist_bivalve' ||
                    sp.id === 'hoploparia_lobster' ||
                    sp.id === 'radiolarian_bloom' ||
                    sp.id === 'coccolithophore_bloom' ||
                    sp.id === 'foraminifera_cluster' ||
                    sp.id === 'diatom_silicoflagellate'
                  ? 7
                  : sp.id === 'eromanga_ammonite' || sp.id === 'eromanga_belemnite' || sp.id === 'chimbuites_ammonite'
                    ? 5
                    : sp.id === 'taniwhasaurus' || sp.id === 'alexandronectes'
                      ? 4
                      : 3;
        for (const p of probes) {
          if (countById(sp.id) >= aquCap) break;
          let waterPt = AquaticBoundaryAI.findStrictDeepWaterPoint(
            p.x,
            p.z,
            sp.id === 'kronosaurus' || sp.id === 'platypterygius' ? 380 : 260,
            minD,
            minC
          );
          if (!waterPt && (sp.id === 'kronosaurus' || sp.id === 'platypterygius')) {
            waterPt = AquaticBoundaryAI.findStrictDeepWaterPoint(
              p.x,
              p.z,
              420,
              sp.id === 'kronosaurus' ? 1.85 : 1.4,
              sp.id === 'kronosaurus' ? 2.45 : 1.9
            );
          }
          if (waterPt) {
            const cid = this.spawnCreatureAt(sp, waterPt.x, waterPt.z);
            if (cid) {
              spawnedIds.push(cid);
              // Platypterygius cruises swiftly in pairs: spawn a partner ~6.5m alongside!
              if (sp.id === 'platypterygius' && countById(sp.id) < aquCap) {
                const pairPt =
                  AquaticBoundaryAI.findStrictDeepWaterPoint(waterPt.x + 6.5, waterPt.z - 5.5, 36, minD * 0.9, minC * 0.9) ??
                  AquaticBoundaryAI.findStrictDeepWaterPoint(waterPt.x - 6.5, waterPt.z + 5.5, 42, 1.4, 1.9);
                if (pairPt) {
                  const pairId = this.spawnCreatureAt(sp, pairPt.x, pairPt.z);
                  if (pairId) spawnedIds.push(pairId);
                }
              }
              // Schooling marine cephalopods, bony shelf fish, plankton blooms, and benthic sea urchins/bivalves/decapods
              if (
                sp.id === 'umoonasaurus' ||
                sp.id === 'eromanga_ammonite' ||
                sp.id === 'eromanga_belemnite' ||
                sp.id === 'chimbuites_ammonite' ||
                sp.id === 'turonian_ammonite' ||
                sp.id === 'miria_ammonite' ||
                sp.id === 'png_belemnite' ||
                sp.id === 'png_shelf_fish' ||
                sp.id === 'holaster_urchin' ||
                sp.id === 'lamellibranch_bivalve' ||
                sp.id === 'inoceramus_clam' ||
                sp.id === 'rudist_bivalve' ||
                sp.id === 'hoploparia_lobster' ||
                sp.id === 'radiolarian_bloom' ||
                sp.id === 'coccolithophore_bloom' ||
                sp.id === 'foraminifera_cluster' ||
                sp.id === 'diatom_silicoflagellate'
              ) {
                const offsets =
                  sp.id === 'umoonasaurus'
                    ? [
                        { dx: 6.5, dz: -5.5 },
                        { dx: -6.0, dz: 6.5 },
                      ]
                    : [
                        { dx: 3.5, dz: -3.0 },
                        { dx: -3.2, dz: 3.8 },
                        { dx: 4.5, dz: 3.2 },
                        { dx: -4.2, dz: -2.8 },
                      ];
                for (const offset of offsets) {
                  if (countById(sp.id) >= aquCap) break;
                  const matePt = AquaticBoundaryAI.findStrictDeepWaterPoint(
                    waterPt.x + offset.dx,
                    waterPt.z + offset.dz,
                    24,
                    minD * 0.85,
                    minC * 0.85
                  );
                  if (matePt) {
                    const mateId = this.spawnCreatureAt(sp, matePt.x, matePt.z);
                    if (mateId) spawnedIds.push(mateId);
                  }
                }
                break;
              }
            }
          }
        }
        if (
          !NO_NEST_IDS.has(sp.id) &&
          (sp.id === 'deinosuchus' || sp.id === 'rhamphosuchus' || sp.id === 'mourasuchus' || sp.id === 'aegisuchus') &&
          spawnedIds[0]
        ) {
          const entry = this.spawnedCreatures.get(spawnedIds[0]);
          const bankPt = entry
            ? CreatureAI.findSafeSpawnPosition(entry.state.position.x + 18, entry.state.position.z - 14, sp, 45)
            : null;
          const nestPos = bankPt ?? { x: px + 44, z: pz - 32 };
          const nest = this.herdManager.seedGroundedSpeciesNest(sp.id, nestPos.x, nestPos.z, spawnedIds[0]);
          if (nest && entry) entry.state.nestId = nest.id;
        }
        return;
      }

      const sx = px + Math.cos(ang) * rad;
      const sz = pz + Math.sin(ang) * rad;

      if (
        sp.rigTemplate === 'rhamphorhynchid_pterosaur' ||
        sp.rigTemplate === 'archaeopteryx' ||
        sp.rigTemplate === 'eocene_bat' ||
        sp.id === 'haliskia'
      ) {
        if (countById(sp.id) < 4) {
          this.spawnBellubrunnusFlock(sp, sx, sz, 3);
          if (!NO_NEST_IDS.has(sp.id)) {
            this.herdManager.seedGroundedSpeciesNest(sp.id, sx + 6, sz - 6);
          }
        }
        return;
      }

      if (HERD_SPECIES_IDS.has(sp.id)) {
        if (countById(sp.id) < 4) {
          this.spawnHerd(sp, sx, sz, 3, 1);
          if (!NO_NEST_IDS.has(sp.id)) {
            this.herdManager.seedGroundedSpeciesNest(sp.id, sx + 12, sz - 10);
          }
        }
        return;
      }

      if (countById(sp.id) < (sp.id === 'steropodon' ? 3 : 2)) {
        const cid = this.spawnCreatureAt(sp, sx, sz);
        if (cid && (sp.id === 'bishops_whitmorei' || sp.id === 'steropodon')) {
          this.spawnCreatureAt(sp, sx - 16, sz + 14);
        }
        if (cid && !NO_NEST_IDS.has(sp.id)) {
          const nest = this.herdManager.seedGroundedSpeciesNest(sp.id, sx + 10, sz + 8, cid);
          const entry = this.spawnedCreatures.get(cid);
          if (nest && entry) entry.state.nestId = nest.id;
        }
      }
    });

    // Seed Campylognathoides shore-to-shore coastal pterosaur pairs & distant soaring silhouettes
    if (
      CAMPYLOGNATHOIDES_COASTAL_WHITELIST_REGIONS.has(activeRegion) &&
      CoastalFlightNetwork.isCoastalBiomeOrMargin(px, pz, activeRegion)
    ) {
      const campySp = SPECIES_CATALOG.find((s) => s.id === 'campylognathoides');
      if (campySp) {
        CoastalFlightNetwork.ensureGraphNear(px, pz);
        if (countById('campylognathoides') === 0 && this.spawnedCreatures.size < SmartSpawner.MAX_ACTIVE_FAUNA_RIGS - 1) {
          const shoreNode = CoastalFlightNetwork.findNearestCoastalNode(px, pz, 'shore');
          const sx = shoreNode ? shoreNode.x : px + 46;
          const sz = shoreNode ? shoreNode.z : pz - 42;
          this.spawnBellubrunnusFlock(campySp, sx, sz, 2);
        }
        this.seedDistantCoastalFlyers(campySp, px, pz, 4);
      }
    }

    this.seedMultiRegionScannedPartiesNear(px, pz);
    this.seedUniversalRandomRosterNear(px, pz);
  }

  /**
   * Returns state-authentic species IDs for the unified 8000x8000m Cretaceous Australia continent:
   * - W (WA): Tropical Broome Sandstone coast (Broome Coastal Stegosaur, Sauropods, Ammonites, Haliskia, Tenuicruris)
   * - NW (NT): Darwin coastal mudflats & northern sea edge
   * - NE/E (QLD): Richmond, Winton redwoods & Whitsunday arc (+ Minmi near QLD–NSW border)
   * - SW (SA): Coober Pedy cold ~70° S Bulldog Shale opal sea (abundant Umoonasaurus & Ammonites)
   * - SE (NSW): Lightning Ridge black-opal lagoons (Fostoria, Weewarrasaurus, Lightning Claw, Minmi, Steropodon)
   * - S-SE (VIC): Dinosaur Cove & Wonthaggi polar rift (Leaellynasaura, Qantassaurus, Timimus, Koolasuchus, Strzelecki Megaraptorid, Victorian Carcharodontosaur, Southern Raptor, Bishops whitmorei)
   * - Far S-SE (TAS): Polar Forest Corridor — STRICT ZERO DINOSAURS!
   */
  private getEromangaStateSpeciesPool(x: number, z: number): Set<string> {
    const outerContinent = classifyUnifiedContinentRegion(x, z);
    if (outerContinent === 'canadian_shield_manitoba') {
      const pz = resolvePuzzleZoneAtWorldPos('eromanga_winton', x, z);
      const hSpec = getActiveHorizonSpecForZone(pz, getActiveSiteStrataHorizon());
      return new Set(hSpec.speciesIds);
    }
    if (outerContinent !== 'australia_png') {
      const sec =
        getUnifiedCretaceousSectorAt(x, z) ??
        getNearestUnifiedSectorForContinent(x, z, outerContinent);
      if (sec) {
        const pz = resolvePuzzleZoneAtWorldPos('eromanga_winton', x, z);
        let rawIds: readonly string[];
        if (pz && pz.id === sec.id && pz.horizonSpecs) {
          const hSpec = getActiveHorizonSpecForZone(pz, getActiveSiteStrataHorizon());
          rawIds = hSpec.speciesIds;
        } else {
          rawIds = sec.speciesIds;
        }
        const pool = new Set(rawIds);
        if (outerContinent === 'obsidian_caldera') {
          const sub = classifyObsidianCalderaSubBiome(x, z);
          if (sub === 'humid_swamp') {
            pool.delete('chimerarachne_yingi');
          } else if (sub === 'warm_jungle') {
            pool.delete('pulmonoscorpius_kirktonensis');
            pool.delete('meganeura_monyi');
          } else {
            pool.delete('pulmonoscorpius_kirktonensis');
            pool.delete('meganeura_monyi');
            pool.delete('chimerarachne_yingi');
          }
        }
        if (outerContinent === 'redstone_plateau') {
          if (classifyRedstonePlateauSubBiome(x, z) !== 'jurassic_canyon_pocket') {
            pool.delete('mongolarachne_jurassica');
          }
        }
        return pool;
      }
      return new Set();
    }
    const state = classifyEromangaState(x, z);
    if (state === 'png') {
      // Papua New Guinea Northern Australian Shelf: STRICTLY marine reef & shelf fauna — ZERO dinosaurs!
      return new Set([
        'chimbuites_ammonite',
        'turonian_ammonite',
        'png_belemnite',
        'holaster_urchin',
        'lamellibranch_bivalve',
        'rudist_bivalve',
        'png_shelf_fish',
        'australopachycormus',
        'foraminifera_cluster',
        'radiolarian_bloom',
        'kronosaurus',
        'platypterygius',
        'umoonasaurus',
      ]);
    }
    if (state === 'tas') {
      // Strict paleontological accuracy: ZERO dinosaurs in Tasmania!
      return new Set();
    }
    if (state === 'wa') {
      const waSub = classifyWaSubBasin(x, z);
      if (waSub === 'carnarvon') {
        return new Set([
          'platypterygius',
          'umoonasaurus',
          'cooyoo',
          'australopachycormus',
          'eromanga_ammonite',
          'png_belemnite',
          'radiolarian_bloom',
          'haliskia',
        ]);
      }
      if (waSub === 'perth') {
        return new Set([
          'inoceramus_clam',
          'coccolithophore_bloom',
          'kronosaurus',
          'umoonasaurus',
          'cooyoo',
          'australopachycormus',
          'png_shelf_fish',
          'haliskia',
        ]);
      }
      // Broome Sandstone tropical dinosaur trackway coast
      return new Set([
        'broome_stegosaur',
        'diamantinasaurus',
        'eromanga_ammonite',
        'rudist_bivalve',
        'haliskia',
        'tenuicruris',
      ]);
    }
    if (state === 'vic') {
      return new Set([
        'leaellynasaura',
        'qantassaurus',
        'atlascopcosaurus',
        'diluvicursor',
        'galleonosaurus',
        'serendipaceratops',
        'timimus',
        'koolasuchus',
        'strzelecki_megaraptorid',
        'victorian_carcharodontosaur',
        'southern_raptor',
        'bishops_whitmorei',
      ]);
    }
    if (state === 'nt') {
      return new Set([
        'diamantinasaurus',
        'haliskia',
        'tenuicruris',
        'eromanga_ammonite',
        'eromanga_belemnite',
        'umoonasaurus',
        'platypterygius',
        'kronosaurus',
        'cooyoo',
        'australopachycormus',
      ]);
    }
    if (state === 'sa') {
      return new Set([
        'kakuru',
        'umoonasaurus',
        'platypterygius',
        'cooyoo',
        'eromanga_ammonite',
        'eromanga_belemnite',
        'kronosaurus',
        'haliskia',
        'tenuicruris',
      ]);
    }
    if (state === 'nsw') {
      return new Set([
        'fostoria',
        'weewarrasaurus',
        'fulgurotherium',
        'lightning_claw',
        'rapator',
        'minmi',
        'steropodon',
        'haliskia',
        'tenuicruris',
      ]);
    }
    const qldSub = classifyQldSubBasin(x, z);
    if (qldSub === 'laura_cape_york') {
      return new Set([
        'diamantinasaurus',
        'hoploparia_lobster',
        'inoceramus_clam',
        'cooyoo',
        'australopachycormus',
        'eromanga_ammonite',
        'eromanga_belemnite',
        'haliskia',
        'tenuicruris',
      ]);
    }
    if (qldSub === 'maryborough') {
      return new Set([
        'hoploparia_lobster',
        'inoceramus_clam',
        'lamellibranch_bivalve',
        'cooyoo',
        'eromanga_ammonite',
        'eromanga_belemnite',
        'umoonasaurus',
        'haliskia',
      ]);
    }
    // Queensland Richmond/Winton Eromanga Sea (deep bay marine reptiles + predatory fish + cephalopods + land/flying species)
    const qld = new Set([
      'kronosaurus',
      'platypterygius',
      'cooyoo',
      'australopachycormus',
      'eromanga_ammonite',
      'eromanga_belemnite',
      'umoonasaurus',
      'haliskia',
      'tenuicruris',
      'diamantinasaurus',
      'australotitan',
      'austrosaurus',
      'savannasaurus',
      'wintonotitan',
      'australovenator',
      'muttaburrasaurus',
      'kunbarrasaurus',
      'ferrodraco',
      'steropodon',
    ]);
    if (z > -450) qld.add('minmi');
    return qld;
  }

  /**
   * Seeds Kem Kem Escarpment fauna (strict zero-duplicate IDs, ZERO nests for Onchopristis sawfish):
   * - Spinosaurus aegyptiacus near delta channels + grounded sandbar nest
   * - Onchopristis numidus sawfish cruising deep braided riverbeds (NO nests)
   * - Rebbachisaurus garasbae high-spined herds in Taouz Oasis / gallery forests + nest
   * - Carcharodontosaurus saharicus on Hamada sandstone cliffs/plains + nest
   * - Alanqa saharica probing gravel bars & soaring thermals + cliff-scrape nest
   */
  public seedKemKemZoneNear(px: number, pz: number) {
    if (getActiveRegion() !== 'kem_kem') return;
    const zone = classifyKemKemZone(px, pz);

    const countById = (id: string) =>
      Array.from(this.spawnedCreatures.values()).filter((c) => c.state.species.id === id).length;

    const spino = SPECIES_CATALOG.find((s) => s.id === 'spinosaurus');
    const carcharo = SPECIES_CATALOG.find((s) => s.id === 'carcharodontosaurus');
    const delta = SPECIES_CATALOG.find((s) => s.id === 'deltadromeus');
    const oncho = SPECIES_CATALOG.find((s) => s.id === 'onchopristis');
    const alanqa = SPECIES_CATALOG.find((s) => s.id === 'alanqa');
    const sirocco = SPECIES_CATALOG.find((s) => s.id === 'siroccopteryx');
    const rebbachi = SPECIES_CATALOG.find((s) => s.id === 'rebbachisaurus');
    const shieldcroc = SPECIES_CATALOG.find((s) => s.id === 'aegisuchus');
    const elosuchus = SPECIES_CATALOG.find((s) => s.id === 'elosuchus');
    const hamadasuchus = SPECIES_CATALOG.find((s) => s.id === 'hamadasuchus');
    const axelrod = SPECIES_CATALOG.find((s) => s.id === 'axelrodichthys');
    const neoceratodus = SPECIES_CATALOG.find((s) => s.id === 'neoceratodus');

    // 1. Braided-river megafauna fish: Onchopristis sawfish, Axelrodichthys (Mawsonia) coelacanth, Neoceratodus lungfish (ZERO egg nests!)
    if (oncho && countById('onchopristis') < 2) {
      const ch1 = AquaticBoundaryAI.findStrictDeepWaterPoint(px + 130, pz + 90, 180, 0.92, 1.15);
      const ch2 = AquaticBoundaryAI.findStrictDeepWaterPoint(px - 110, pz + 135, 190, 0.92, 1.15);
      if (ch1) this.spawnCreatureAt(oncho, ch1.x, ch1.z);
      if (ch2) this.spawnCreatureAt(oncho, ch2.x, ch2.z);
    }
    if (axelrod && countById('axelrodichthys') < 2) {
      const chMaw = AquaticBoundaryAI.findStrictDeepWaterPoint(px + 95, pz - 110, 195, 1.05, 1.25);
      if (chMaw) this.spawnCreatureAt(axelrod, chMaw.x, chMaw.z);
    }
    if (neoceratodus && countById('neoceratodus') < 2) {
      const chLung = AquaticBoundaryAI.findStrictDeepWaterPoint(px - 85, pz - 95, 180, 0.65, 0.95);
      if (chLung) this.spawnCreatureAt(neoceratodus, chLung.x, chLung.z);
    }

    // 1b. Kem Kem crocodyliform guild: Aegisuchus ("Shieldcroc"), Elosuchus pholidosaur, Hamadasuchus terrestrial peirosaurid
    if (shieldcroc && countById('aegisuchus') < 2) {
      const chCroc = AquaticBoundaryAI.findStrictDeepWaterPoint(px + 75, pz - 85, 210, 0.95, 1.25);
      if (chCroc) {
        const acid = this.spawnCreatureAt(shieldcroc, chCroc.x, chCroc.z);
        const bankSpot = CreatureAI.findSafeSpawnPosition(chCroc.x + 16, chCroc.z - 14, shieldcroc, 48);
        const nestPt = bankSpot ?? { x: px + 44, z: pz - 32 };
        const nest = this.herdManager.seedGroundedSpeciesNest('aegisuchus', nestPt.x, nestPt.z, acid || undefined);
        const entry = acid ? this.spawnedCreatures.get(acid) : null;
        if (nest && entry) entry.state.nestId = nest.id;
      }
    }
    if (elosuchus && countById('elosuchus') < 2) {
      const chElo = AquaticBoundaryAI.findStrictDeepWaterPoint(px - 68, pz + 78, 185, 0.85, 1.1);
      if (chElo) this.spawnCreatureAt(elosuchus, chElo.x, chElo.z);
    }
    if (hamadasuchus && countById('hamadasuchus') < 2) {
      this.spawnCreatureAt(hamadasuchus, px + 56, pz + 44);
    }

    // 2. Spinosaurus along river channels & delta flats + sandbar nest
    if (spino && countById('spinosaurus') < 2) {
      const bankSpot =
        zone === 'gara_sbaa_delta'
          ? { x: px + 88, z: pz + 74 }
          : zone === 'tethys_delta_mouth'
            ? { x: px - 64, z: pz - 42 }
            : { x: px + 112, z: pz + 64 };
      const sid = this.spawnCreatureAt(spino, bankSpot.x, bankSpot.z);
      const nest = this.herdManager.seedGroundedSpeciesNest('spinosaurus', bankSpot.x - 16, bankSpot.z - 14, sid || undefined);
      const entry = sid ? this.spawnedCreatures.get(sid) : null;
      if (nest && entry) entry.state.nestId = nest.id;
    }

    // 3. Rebbachisaurus herd browsing oasis/gallery woodlands + grounded nest
    if (rebbachi && countById('rebbachisaurus') < 4 && (zone === 'taouz_oasis_flats' || zone === 'gara_sbaa_delta')) {
      this.spawnHerd(rebbachi, px - 72, pz - 48, 3, 1);
      this.herdManager.seedGroundedSpeciesNest('rebbachisaurus', px - 48, pz - 26);
    }

    // 4. Carcharodontosaurus & swift Deltadromeus agilis stalking Hamada escarpment & delta flats
    if (carcharo && countById('carcharodontosaurus') < 2 && (zone === 'hamada_red_cliffs' || zone === 'taouz_oasis_flats')) {
      const spotX = zone === 'hamada_red_cliffs' ? px + 76 : px - 126;
      const spotZ = zone === 'hamada_red_cliffs' ? pz + 68 : pz - 114;
      const cid = this.spawnCreatureAt(carcharo, spotX, spotZ);
      const nest = this.herdManager.seedGroundedSpeciesNest('carcharodontosaurus', spotX + 18, spotZ + 14, cid || undefined);
      const entry = cid ? this.spawnedCreatures.get(cid) : null;
      if (nest && entry) entry.state.nestId = nest.id;
    }
    if (delta && countById('deltadromeus') < 2) {
      this.spawnCreatureAt(delta, px - 84, pz + 62);
    }

    // 5. Alanqa azhdarchid & Siroccopteryx ornithocheirid pterosaurs striding gravel bars & thermaling off cliffs
    if (alanqa && countById('alanqa') < 2) {
      this.spawnCreatureAt(alanqa, px + 54, pz - 58);
      this.herdManager.seedGroundedSpeciesNest('alanqa', px + 44, pz - 46);
    }
    if (sirocco && countById('siroccopteryx') < 2) {
      this.spawnCreatureAt(sirocco, px - 68, pz + 44);
    }
    this.seedUniversalRandomRosterNear(px, pz);
  }

  /**
   * Cleanly flushes all active creatures, nests, and carcasses in-place when rolling a new sector.
   */
  public clearAll() {
    for (const id of Array.from(this.spawnedCreatures.keys())) {
      this.despawnCreature(id);
    }
    this.multiRegionSpawnIds.clear();
    this.universalRoamSpawnIds.clear();
    this.distantFlyers.clear();
    this.distantFlyerMesh.count = 0;
    this.distantFlyerMesh.visible = false;
    this.distantFlyerSteerTimer = 0;
    this.distantFlyerSeedTimer = 1.5;
    CoastalFlightNetwork.clearGraph();
    this.bleedTimers.clear();
    this.vehicleRamCooldowns.clear();
    this.wildlifeDirector.reset();
    this.wasPlayerFlying = false;
    this.postFlightRefillTimer = 0;
    this.postFlightRefillRemaining = 0;
    this.carcassSystem.dispose();
    this.herdManager.dispose();
    this.carcassSystem = new CarcassSystem(this.scene);
    this.herdManager = new HerdManager(this.scene);
  }

  // ==========================================
  // PLAYER ROCK HAMMER MELEE & VEHICLE RAMMING
  // ==========================================
  public applyPlayerHammerAttack(
    playerPos: THREE.Vector3,
    aimDirX: number,
    aimDirZ: number,
    playerInVehicle: boolean,
    onDustBurst?: SpawnerUpdateOptions['onDustBurst']
  ): {
    hit: boolean;
    creatureId?: string;
    creatureName?: string;
    killed?: boolean;
    isArmoredDeflect?: boolean;
    isWeakPointCrit?: boolean;
    xpAwarded: number;
    feathersAwarded: number;
    rawMeatAwarded: number;
    hideAwarded: number;
  } {
    if (playerInVehicle) {
      return { hit: false, xpAwarded: 0, feathersAwarded: 0, rawMeatAwarded: 0, hideAwarded: 0 };
    }

    const aimLen = Math.hypot(aimDirX, aimDirZ) || 1;
    const fx = aimDirX / aimLen;
    const fz = aimDirZ / aimLen;

    let bestEntry: SpawnedEntry | null = null;
    let bestDist = 4.4;

    for (const entry of this.spawnedCreatures.values()) {
      const st = entry.state;
      if (st.isDead) continue;
      const dx = st.position.x - playerPos.x;
      const dz = st.position.z - playerPos.z;
      const dy = Math.abs(st.position.y - playerPos.y);
      if (dy > 3.2) continue;

      const body = CollisionSystem.computeCreatureDualCircles(st);
      const effectiveReach = 3.5 + Math.max(body.frontR, body.rearR);
      const d = Math.hypot(dx, dz);
      if (d > effectiveReach) continue;

      const dot = (dx * fx + dz * fz) / Math.max(0.01, d);
      if (d > 1.85 && dot < 0.28) continue;

      if (d < bestDist) {
        bestDist = d;
        bestEntry = entry;
      }
    }

    if (!bestEntry) {
      return { hit: false, xpAwarded: 0, feathersAwarded: 0, rawMeatAwarded: 0, hideAwarded: 0 };
    }

    const dirHit = evaluateDirectionalHit(
      bestEntry.state,
      playerPos.x + fx * Math.min(bestDist, 2.2),
      playerPos.y + 1.05,
      playerPos.z + fz * Math.min(bestDist, 2.2),
      false,
      true
    );
    const scaledDamage = Math.max(1, Math.round(28 * dirHit.damageMultiplier));

    const killed = CreatureAI.applyDamage(
      'player',
      playerPos.x,
      playerPos.z,
      bestEntry.state,
      bestEntry.motion,
      scaledDamage,
      dirHit.isArmoredDeflect ? 2.2 : 5.5,
      playerPos,
      {
        playerInVehicle: false,
        playerVehicleSpeedKmh: 0,
        activeFlares: [],
        activeLures: [],
        herdManager: this.herdManager,
        onDustBurst,
      },
      { armorPiercing: false, interruptWindup: dirHit.isWeakPointCrit }
    );

    if (dirHit.isArmoredDeflect) {
      RealAudioEngine.playAction('armor_deflect', 0);
    }

    if (killed) {
      const st = bestEntry.state;
      this.bleedTimers.delete(st.id);
      this.carcassSystem.createCarcassFromKill(
        'player',
        bestEntry.rig,
        st.position.x,
        st.position.z,
        st.rotationY,
        !!st.isJuvenile
      );
      this.herdManager.removeCreature(st.id);
      this.spawnedCreatures.delete(st.id);
      this._activeCreaturesDirty = true;
    }

    return {
      hit: true,
      creatureId: bestEntry.state.id,
      creatureName: bestEntry.state.species.name,
      killed,
      isArmoredDeflect: dirHit.isArmoredDeflect,
      isWeakPointCrit: dirHit.isWeakPointCrit,
      xpAwarded: killed ? 65 : 10,
      feathersAwarded: 0,
      rawMeatAwarded: 0,
      hideAwarded: 0,
    };
  }

  /**
   * Direct damage hook for Primitive Weapons (Wood/Stone Spears melee & thrown, Wood/Stone/Ore/Crystal Arrows & Magnum).
   * Integrates directional weak-point & armor checks, poise stagger interrupts, bleed DoT, carcass creation, and XP.
   */
  public applyPlayerWeaponDamage(
    creatureId: string,
    damage: number,
    attackerPos: THREE.Vector3,
    knockStrength: number,
    options?: {
      applyBleed?: boolean;
      applyStagger?: boolean;
      armorPiercing?: boolean;
      isStarterWeapon?: boolean;
      interruptWindup?: boolean;
      hitPoint?: { x: number; y: number; z: number };
      onDustBurst?: SpawnerUpdateOptions['onDustBurst'];
    }
  ): {
    hit: boolean;
    creatureId?: string;
    creatureName?: string;
    killed: boolean;
    isArmoredDeflect?: boolean;
    isWeakPointCrit?: boolean;
    xpAwarded: number;
    feathersAwarded: number;
    rawMeatAwarded: number;
    hideAwarded: number;
  } {
    const entry = this.spawnedCreatures.get(creatureId);
    if (!entry || entry.state.isDead) {
      return { hit: false, killed: false, xpAwarded: 0, feathersAwarded: 0, rawMeatAwarded: 0, hideAwarded: 0 };
    }

    const st = entry.state;
    const hitX = options?.hitPoint?.x ?? st.position.x;
    const hitY = options?.hitPoint?.y ?? st.position.y + st.species.heightMeters * 0.52;
    const hitZ = options?.hitPoint?.z ?? st.position.z;
    const dirHit = evaluateDirectionalHit(
      st,
      hitX,
      hitY,
      hitZ,
      !!options?.armorPiercing,
      options?.isStarterWeapon ?? !options?.armorPiercing
    );
    const finalDamage = Math.max(1, Math.round(damage * dirHit.damageMultiplier));

    const killed = CreatureAI.applyDamage(
      'player',
      attackerPos.x,
      attackerPos.z,
      st,
      entry.motion,
      finalDamage,
      dirHit.isArmoredDeflect ? knockStrength * 0.35 : knockStrength,
      attackerPos,
      {
        playerInVehicle: false,
        playerVehicleSpeedKmh: 0,
        activeFlares: [],
        activeLures: [],
        herdManager: this.herdManager,
        onDustBurst: options?.onDustBurst,
      },
      {
        armorPiercing: options?.armorPiercing,
        interruptWindup: options?.interruptWindup || dirHit.isWeakPointCrit,
      }
    );

    if (dirHit.isArmoredDeflect) {
      RealAudioEngine.playAction('armor_deflect', 0);
    }

    if (!killed) {
      if (options?.applyStagger && st.behavior !== 'stagger' && !dirHit.isArmoredDeflect) {
        st.behavior = 'stagger';
        st.staggerTimer = Math.max(st.staggerTimer ?? 0, 0.75);
        st.stateTimer = Math.max(st.stateTimer, 0.75);
      }
      if (options?.applyBleed) {
        this.bleedTimers.set(st.id, { remaining: 5.5, dps: dirHit.isWeakPointCrit ? 6.5 : 4.5, tickAcc: 0 });
      }
    } else {
      this.bleedTimers.delete(st.id);
      this.carcassSystem.createCarcassFromKill(
        'player',
        entry.rig,
        st.position.x,
        st.position.z,
        st.rotationY,
        !!st.isJuvenile
      );
      this.herdManager.removeCreature(st.id);
      this.spawnedCreatures.delete(st.id);
      this._activeCreaturesDirty = true;
    }

    return {
      hit: true,
      creatureId: st.id,
      creatureName: st.species.name,
      killed,
      isArmoredDeflect: dirHit.isArmoredDeflect,
      isWeakPointCrit: dirHit.isWeakPointCrit,
      xpAwarded: killed ? 75 : 12,
      feathersAwarded: 0,
      rawMeatAwarded: 0,
      hideAwarded: 0,
    };
  }

  /**
   * Non-lethal Tranquilizer Dart sedation handler (never reduces HP to zero).
   */
  public applyPlayerTranqHit(
    creatureId: string,
    torporAmount: number,
    attackerPos: THREE.Vector3,
    onDustBurst?: SpawnerUpdateOptions['onDustBurst']
  ): {
    hit: boolean;
    creatureName?: string;
    fellAsleep: boolean;
    alreadyAsleep: boolean;
    torpor: number;
    maxTorpor: number;
  } {
    const entry = this.spawnedCreatures.get(creatureId);
    if (!entry || entry.state.isDead) {
      return { hit: false, fellAsleep: false, alreadyAsleep: false, torpor: 0, maxTorpor: 100 };
    }
    const res = CreatureAI.applyTorpor(
      attackerPos,
      entry.state,
      entry.motion,
      torporAmount,
      attackerPos,
      {
        playerInVehicle: false,
        playerVehicleSpeedKmh: 0,
        activeFlares: [],
        activeLures: [],
        herdManager: this.herdManager,
        onDustBurst,
      }
    );
    return {
      hit: true,
      creatureName: entry.state.species.name,
      fellAsleep: res.fellAsleep,
      alreadyAsleep: res.alreadyAsleep,
      torpor: res.torpor,
      maxTorpor: res.maxTorpor,
    };
  }

  public findNearestTranquilized(
    playerPos: THREE.Vector3,
    maxDist = 5.2
  ): {
    id: string;
    speciesId: string;
    speciesName: string;
    isJuvenile: boolean;
    weightKg: number;
    lengthM: number;
    prompt: string;
  } | null {
    let best: {
      id: string;
      speciesId: string;
      speciesName: string;
      isJuvenile: boolean;
      weightKg: number;
      lengthM: number;
      prompt: string;
    } | null = null;
    let bestD = Infinity;
    for (const { state } of this.spawnedCreatures.values()) {
      if (state.isDead || state.behavior !== 'tranquilized') continue;
      const bodyR = CollisionSystem.computeCreatureDualCircles(state).frontR;
      const reach = maxDist + Math.min(3.5, bodyR);
      const d = Math.hypot(state.position.x - playerPos.x, state.position.z - playerPos.z);
      if (d <= reach && d < bestD) {
        bestD = d;
        const scale = state.isJuvenile ? 0.45 : 1.0;
        best = {
          id: state.id,
          speciesId: state.species.id,
          speciesName: state.species.name,
          isJuvenile: !!state.isJuvenile,
          weightKg: Math.max(1, Math.round(state.species.weightTonnes * 1000 * Math.pow(scale, 3))),
          lengthM: Number((state.species.lengthMeters * scale).toFixed(2)),
          prompt: `[E] Capture ${state.species.name} & Send to Prehistoric Gate`,
        };
      }
    }
    return best;
  }

  public captureTranquilizedCreature(id: string): {
    captured: boolean;
    speciesId?: string;
    speciesName?: string;
    isJuvenile?: boolean;
    eraLabel?: string;
    weightKg?: number;
    lengthM?: number;
  } {
    const entry = this.spawnedCreatures.get(id);
    if (!entry || entry.state.isDead || entry.state.behavior !== 'tranquilized') {
      return { captured: false };
    }
    const st = entry.state;
    const scale = st.isJuvenile ? 0.45 : 1.0;
    const info = {
      captured: true,
      speciesId: st.species.id,
      speciesName: st.species.name,
      isJuvenile: !!st.isJuvenile,
      eraLabel: st.species.era || getEraWorldSpec(getActiveRegion()).eraLabel,
      weightKg: Math.max(1, Math.round(st.species.weightTonnes * 1000 * Math.pow(scale, 3))),
      lengthM: Number((st.species.lengthMeters * scale).toFixed(2)),
    };
    FloraLifecycleSystem.spawnLeafBurst(st.position.x, st.position.y + 0.8, st.position.z, 18, 0x38bdf8, 3.8);
    RealAudioEngine.playAction('gate_teleport', 0);
    this.despawnCreature(id);
    return info;
  }

  public seedCostaRicaSanctuary(): void {
    const residents = PrehistoricGateSystem.getSanctuaryAnimals();
    for (const animal of residents) {
      this.spawnSanctuaryAnimal(animal);
    }
  }

  public spawnSanctuaryAnimal(animal: SanctuaryAnimal): string | null {
    const sp = SPECIES_CATALOG.find((s) => s.id === animal.speciesId);
    if (!sp) return null;
    // Avoid double-spawning same sanctuary resident ID
    for (const { state } of this.spawnedCreatures.values()) {
      if (state.isSanctuaryResident && state.sanctuaryAnimalId === animal.id) {
        return state.id;
      }
    }
    let sx = animal.x;
    let sz = animal.z;
    if (sp.habitat === 'aquatic') {
      const wp = AquaticBoundaryAI.findStrictDeepWaterPoint(sx || 75, sz || 70, 180, 1.0, 1.3);
      if (wp) {
        sx = wp.x;
        sz = wp.z;
      }
    } else {
      const safe = CreatureAI.findSafeSpawnPosition(sx, sz, sp, 48);
      if (safe) {
        sx = safe.x;
        sz = safe.z;
      }
    }
    const id = this.spawnCreatureAt(sp, sx, sz, {
      isJuvenile: !!animal.isJuvenile,
    });
    const entry = this.spawnedCreatures.get(id);
    if (entry) {
      entry.state.isSanctuaryResident = true;
      entry.state.sanctuaryAnimalId = animal.id;
      entry.state.customNickname = animal.customNickname;
    }
    return id;
  }

  public calmNearbyHerbivores(x: number, z: number, radius = 14.0): number {
    let calmed = 0;
    for (const { state } of this.spawnedCreatures.values()) {
      if (state.isDead || state.species.diet === 'carnivore') continue;
      const d = Math.hypot(state.position.x - x, state.position.z - z);
      if (d <= radius) {
        state.fearTimer = 0;
        state.aggroTimer = 0;
        state.aggroTargetId = null;
        if (state.behavior === 'flee' || state.behavior === 'warn_threat') {
          state.behavior = 'graze';
        }
        calmed++;
      }
    }
    return calmed;
  }

  public notifySanctuaryTroughFed(x: number, z: number): void {
    const now = performance.now() * 0.001;
    const existing = this.sanctuaryFedTroughs.find((t) => Math.hypot(t.x - x, t.z - z) < 3.5);
    if (existing) {
      existing.expiresAt = now + 300;
    } else {
      this.sanctuaryFedTroughs.push({ x, z, expiresAt: now + 300 });
    }
    // Accelerate next breeding check so players see sanctuary pairs respond warmly!
    this.betaBreedingTimer = Math.min(this.betaBreedingTimer, 4.5);
  }

  private buildGroundedEggClutchMesh(x: number, y: number, z: number): THREE.Group {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const soilMat = AssetCache.getPixelPaintMaterial('#6c5236', 0.92, 0.02);
    const frondMat = AssetCache.getPixelPaintMaterial('#486e33', 0.88, 0.02);
    const eggMat = AssetCache.getPixelPaintMaterial('#efe6d2', 0.55, 0.04);

    const mound = new THREE.Mesh(_EGG_MOUND_GEO, soilMat);
    mound.position.set(0, 0.12, 0);
    g.add(mound);
    const rim = new THREE.Mesh(_EGG_RIM_GEO, frondMat);
    rim.position.set(0, 0.22, 0);
    g.add(rim);

    const eggOffsets: [number, number][] = [
      [-0.24, -0.18],
      [0.24, -0.16],
      [-0.18, 0.24],
      [0.22, 0.22],
      [0, 0],
    ];
    for (const [ex, ez] of eggOffsets) {
      const egg = new THREE.Mesh(_EGG_PIECE_GEO, eggMat);
      egg.position.set(ex, 0.34, ez);
      egg.rotation.y = (ex + ez) * 2.5;
      g.add(egg);
    }
    g.name = 'EggClutch';
    bakeStaticGroupToAtlasMesh('egg_clutch', g, {
      forceCastShadow: false,
      forceReceiveShadow: true,
      namePrefix: 'EggClutch',
    });
    this.scene.add(g);
    return g;
  }

  private updateBetaPredatorPreyAI(
    delta: number,
    activeList: SpawnedEntry[],
    options?: SpawnerUpdateOptions
  ): void {
    if (!BetaFeatureManager.isEnabled('predatorPreyAI')) return;
    this.betaHuntCooldown -= delta;

    const tod = WorldCalendar.getTimeOfDayHours();
    const isDuskOrNight = tod >= 17.0 || tod <= 6.5;

    for (const entry of activeList) {
      const pred = entry.state;
      if (pred.isDead || pred.behavior === 'tranquilized' || pred.isSanctuaryResident || pred.isTamed) continue;
      if (pred.species.diet !== 'carnivore') continue;

      // Determine authentic prey preferences per predator archetype
      const predId = pred.species.id;
      const isSpino = predId === 'spinosaurus';
      const isKrono =
        predId === 'kronosaurus' ||
        predId === 'taniwhasaurus' ||
        predId === 'moanasaurus' ||
        predId === 'kaikaifilu';
      const isMegaraptor =
        predId === 'lightning_claw' ||
        predId === 'strzelecki_megaraptorid' ||
        predId === 'southern_raptor' ||
        predId === 'victorian_carcharodontosaur' ||
        predId === 'giganotosaurus' ||
        predId === 'buitreraptor' ||
        predId === 'imperobator' ||
        predId === 'nanuqsaurus' ||
        predId === 'gorgosaurus' ||
        predId === 'allosaurus' ||
        predId === 'tyrannosaurus' ||
        predId === 'homotherium';

      if (!isSpino && !isKrono && !isMegaraptor) continue;

      let bestPrey: SpawnedEntry | null = null;
      let bestDist = isKrono ? 58 : isSpino ? 48 : isDuskOrNight ? 52 : 36;

      for (const cand of activeList) {
        const prey = cand.state;
        if (prey.id === pred.id || prey.isDead || prey.isSanctuaryResident || prey.isTamed) continue;
        if (prey.species.id === predId) continue;

        const validMatch = isSpino
          ? prey.species.id === 'onchopristis' || prey.species.habitat === 'aquatic'
          : isKrono
            ? prey.species.id === 'platypterygius' ||
              prey.species.id === 'umoonasaurus' ||
              prey.species.id === 'alexandronectes' ||
              prey.species.id === 'png_shelf_fish'
            : prey.species.habitat === 'terrestrial' &&
              prey.species.diet === 'herbivore' &&
              prey.species.lengthMeters <= pred.species.lengthMeters * 1.45;

        if (!validMatch) continue;
        const d = Math.hypot(prey.position.x - pred.position.x, prey.position.z - pred.position.z);
        if (d < bestDist) {
          bestDist = d;
          bestPrey = cand;
        }
      }

      if (!bestPrey) continue;
      const prey = bestPrey.state;
      const dx = prey.position.x - pred.position.x;
      const dz = prey.position.z - pred.position.z;
      const dist = Math.max(0.01, Math.hypot(dx, dz));
      const targetYaw = Math.atan2(dx, dz);

      // Smooth autonomous stalking & chase pursuit
      pred.targetCreatureId = prey.id;
      pred.targetPosition = { x: prey.position.x, y: prey.position.y, z: prey.position.z };
      pred.behavior = dist < 14 ? 'attack' : 'stalk';
      const chaseSpeed = (isKrono ? 8.2 : isSpino ? 6.2 : isDuskOrNight ? 6.8 : 5.2) * delta;
      pred.rotationY = THREE.MathUtils.lerp(pred.rotationY, targetYaw, Math.min(1, delta * 3.5));

      const stepX = (dx / dist) * chaseSpeed;
      const stepZ = (dz / dist) * chaseSpeed;
      const nextX = pred.position.x + stepX;
      const nextZ = pred.position.z + stepZ;

      if (isKrono) {
        const wy = AquaticBoundaryAI.getEffectiveWaterLevelAt(nextX, nextZ);
        const gy = RealTerrainDEM.getRawHeight(nextX, nextZ);
        if (wy - gy >= 1.2) {
          pred.position.x = nextX;
          pred.position.z = nextZ;
          pred.position.y = THREE.MathUtils.lerp(pred.position.y, prey.position.y, Math.min(1, delta * 2.5));
        }
      } else {
        pred.position.x = nextX;
        pred.position.z = nextZ;
      }

      // Prey reacts and tries to flee when predator closes in!
      if (dist < 22 && prey.behavior !== 'tranquilized') {
        prey.fearTimer = Math.max(prey.fearTimer ?? 0, 4.0);
        prey.behavior = 'flee';
      }

      // Autonomous Catch & Scavenging Resolution
      const strikeRange = Math.max(3.6, pred.species.lengthMeters * 0.42);
      if (dist <= strikeRange && this.betaHuntCooldown <= 0) {
        this.betaHuntCooldown = 9.5;
        prey.isDead = true;
        prey.behavior = 'dead';
        pred.attackAnimTimer = 0.85;

        if (prey.species.habitat !== 'terrestrial') {
          _preySplashPosScratch.set(prey.position.x, prey.position.y, prey.position.z);
          options?.waterEvents?.emitSplash(
            prey.position.x,
            prey.position.z,
            1.8,
            'dinosaur',
            _preySplashPosScratch,
            pred.id
          );
        }
        this.carcassSystem.createCarcassFromKill(
          pred.id,
          bestPrey.rig,
          prey.position.x,
          prey.position.z,
          prey.rotationY,
          !!prey.isJuvenile
        );
        this.herdManager.removeCreature(prey.id);
        this.spawnedCreatures.delete(prey.id);
        this._activeCreaturesDirty = true;

        options?.onBetaEventToast?.(
          'Ecosystem Hunt',
          `${pred.species.name} caught ${prey.species.name} in the wild!`
        );
      }
    }
  }

  private updateBetaSanctuaryBreeding(
    delta: number,
    activeList: SpawnedEntry[],
    options?: SpawnerUpdateOptions
  ): void {
    if (!BetaFeatureManager.isEnabled('sanctuaryBreeding')) return;
    if (getActiveRegion() !== 'costa_rica_sanctuary') return;

    // 1. Tick incubating grounded egg clutches -> Hatch into living 0.45x juveniles!
    for (let i = this.sanctuaryClutches.length - 1; i >= 0; i--) {
      const clutch = this.sanctuaryClutches[i];
      clutch.timer -= delta;
      if (clutch.timer <= 0) {
        this.scene.remove(clutch.meshGroup);
        clutch.meshGroup.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) (obj as THREE.Mesh).geometry.dispose();
        });
        this.sanctuaryClutches.splice(i, 1);

        const babyAnimal: SanctuaryAnimal = {
          id: `sanc_hatch_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          speciesId: clutch.species.id,
          customNickname: `${clutch.species.name} Hatchling`,
          originRegionId: 'costa_rica_sanctuary',
          isJuvenile: true,
          x: clutch.x + 1.1,
          z: clutch.z + 1.1,
          releasedAt: Date.now(),
        };
        PrehistoricGateSystem.addSanctuaryAnimalDirect(babyAnimal);
        this.spawnSanctuaryAnimal(babyAnimal);
        options?.onBetaEventToast?.(
          'Sanctuary Egg Hatched!',
          `A juvenile ${clutch.species.name} hatched in your Costa Rica enclosure!`
        );
      }
    }

    // 2. Periodically check fed pairs near Feeding Troughs
    this.betaBreedingTimer -= delta;
    if (this.betaBreedingTimer > 0) return;
    this.betaBreedingTimer = 26.0;

    const now = performance.now() * 0.001;
    this.sanctuaryFedTroughs = this.sanctuaryFedTroughs.filter((t) => t.expiresAt > now);
    const allTroughs = [
      ...(options?.feedingTroughs ?? []),
      ...this.sanctuaryFedTroughs.map((t) => ({ x: t.x, z: t.z })),
    ];
    if (allTroughs.length === 0) return;

    const residents = activeList.filter(
      (e) => e.state.isSanctuaryResident && !e.state.isJuvenile && !e.state.isDead
    );
    if (residents.length < 2 || PrehistoricGateSystem.getSanctuaryAnimals().length >= 28) return;

    const bySpecies = new Map<string, SpawnedEntry[]>();
    for (const r of residents) {
      const list = bySpecies.get(r.state.species.id) ?? [];
      list.push(r);
      bySpecies.set(r.state.species.id, list);
    }

    for (const [speciesId, group] of bySpecies.entries()) {
      if (group.length < 2) continue;
      // Avoid overcrowding one species
      const existingJuves = activeList.filter(
        (e) => e.state.isSanctuaryResident && e.state.isJuvenile && e.state.species.id === speciesId
      ).length;
      if (existingJuves >= 2) continue;
      if (this.sanctuaryClutches.some((c) => c.species.id === speciesId)) continue;

      const parent = group[0].state;
      const nearTrough = allTroughs.find(
        (t) => Math.hypot(t.x - parent.position.x, t.z - parent.position.z) <= 42.0
      );
      if (!nearTrough) continue;

      const isLiveBearing =
        LIVE_BEARING_SANCTUARY_IDS.has(speciesId) || parent.species.habitat === 'aquatic';

      if (isLiveBearing) {
        const calfAnimal: SanctuaryAnimal = {
          id: `sanc_calf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          speciesId,
          customNickname: `${parent.species.name} Calf`,
          originRegionId: 'costa_rica_sanctuary',
          isJuvenile: true,
          x: parent.position.x + 2.2,
          z: parent.position.z + 2.2,
          releasedAt: Date.now(),
        };
        PrehistoricGateSystem.addSanctuaryAnimalDirect(calfAnimal);
        this.spawnSanctuaryAnimal(calfAnimal);
        options?.onBetaEventToast?.(
          'Sanctuary Calf Born!',
          `Your fed ${parent.species.name} pair welcomed a live juvenile calf!`
        );
        break;
      } else {
        // Strict grounded dry-land egg clutch for dinosaurs, pterosaurs, birds & crocodylomorphs
        const nx = parent.position.x + 1.8;
        const nz = parent.position.z + 1.8;
        const ny = RealTerrainDEM.getTerrainHeight(nx, nz);
        const wy = AquaticBoundaryAI.getEffectiveWaterLevelAt(nx, nz);
        if (ny >= wy + 0.35) {
          const meshGroup = this.buildGroundedEggClutchMesh(nx, ny, nz);
          this.sanctuaryClutches.push({
            id: `clutch_${Date.now().toString(36)}`,
            species: parent.species,
            x: nx,
            y: ny,
            z: nz,
            timer: 22.0,
            meshGroup,
          });
          options?.onBetaEventToast?.(
            'Sanctuary Egg Clutch Laid!',
            `${parent.species.name} pair nested near your Feeding Trough (hatching soon)!`
          );
          break;
        }
      }
    }
  }

  private updateBetaNocturnalEyeShine(activeList: SpawnedEntry[]): void {
    const tod = WorldCalendar.getTimeOfDayHours();
    const isDuskNightOrMist = tod >= 17.0 || tod <= 7.5 || AssetCache.daylightUniform.value < 0.62;
    const showNightEyes =
      BetaFeatureManager.isEnabled('dayNightAuroras') && AssetCache.daylightUniform.value < 0.56;
    let idx = 0;
    if (showNightEyes || isDuskNightOrMist) {
      for (const { state } of activeList) {
        if (idx >= 62) break;
        if (state.isDead || state.isHiddenInBurrow) continue;
        const allowAmbushShine = Boolean(state.isAmbushStalker && isDuskNightOrMist);
        const isNocturnal =
          state.species.diet === 'carnivore' ||
          state.species.rigTemplate === 'gondwanan_mammal' ||
          state.species.rigTemplate === 'cynodont_mammaliaform';
        if (!allowAmbushShine && (!showNightEyes || !isNocturnal)) continue;
        const headH = Math.max(0.45, Math.min(3.4, state.species.lengthMeters * 0.24));
        const fwd = Math.max(0.45, Math.min(2.8, state.species.lengthMeters * 0.34));
        const sinY = Math.sin(state.rotationY);
        const cosY = Math.cos(state.rotationY);
        const eyeSep = Math.max(0.10, Math.min(0.32, state.species.lengthMeters * 0.045));
        for (const side of [-1, 1]) {
          if (idx >= 64) break;
          const ex = state.position.x + sinY * fwd + cosY * (side * eyeSep);
          const ez = state.position.z + cosY * fwd - sinY * (side * eyeSep);
          const ey = state.position.y + headH;
          this.eyeShineDummy.position.set(ex, ey, ez);
          this.eyeShineDummy.scale.set(1, 1, 1);
          this.eyeShineDummy.updateMatrix();
          this.eyeShineMesh.setMatrixAt(idx++, this.eyeShineDummy.matrix);
        }
      }
    }
    this.eyeShineMesh.count = idx;
    this.eyeShineMesh.visible = idx > 0;
    if (idx > 0) {
      this.eyeShineMesh.instanceMatrix.needsUpdate = true;
    }
  }

  public handleVehicleCreatureCollision(
    vehicleType: string,
    vehiclePos: THREE.Vector3,
    vehicleSpeedKmh: number,
    playerPos: THREE.Vector3,
    hitCreatures: { creature: CreatureState; nx: number; nz: number }[],
    onDustBurst?: SpawnerUpdateOptions['onDustBurst'],
    onCameraShake?: (intensity: number) => void
  ): { rammedCount: number; killedXp: number } {
    if (hitCreatures.length === 0 || vehicleSpeedKmh < 8.0) {
      return { rammedCount: 0, killedXp: 0 };
    }

    let rammedCount = 0;
    let killedXp = 0;
    const speedFactor = THREE.MathUtils.clamp((vehicleSpeedKmh - 6.0) / 34.0, 0.3, 1.5);
    const vehicleMult = vehicleType === 'rover_4x4' ? 1.45 : 0.95;

    for (const hit of hitCreatures) {
      const cid = hit.creature.id;
      if (hit.creature.isDead) continue;
      if ((this.vehicleRamCooldowns.get(cid) ?? 0) > 0) continue;

      const entry = this.spawnedCreatures.get(cid);
      if (!entry) continue;

      this.vehicleRamCooldowns.set(cid, 0.65);
      rammedCount++;

      const damage = Math.round(26 * speedFactor * vehicleMult);
      const knockStrength = 7.5 * speedFactor * vehicleMult;
      const killed = CreatureAI.applyDamage(
        'player',
        vehiclePos.x,
        vehiclePos.z,
        entry.state,
        entry.motion,
        damage,
        knockStrength,
        playerPos,
        {
          playerInVehicle: true,
          playerVehicleType: vehicleType,
          playerVehicleSpeedKmh: vehicleSpeedKmh,
          activeFlares: [],
          activeLures: [],
          herdManager: this.herdManager,
          onDustBurst,
        }
      );

      if (killed) {
        const st = entry.state;
        this.bleedTimers.delete(st.id);
        this.carcassSystem.createCarcassFromKill(
          'player',
          entry.rig,
          st.position.x,
          st.position.z,
          st.rotationY,
          !!st.isJuvenile
        );
        this.herdManager.removeCreature(st.id);
        this.spawnedCreatures.delete(st.id);
        this._activeCreaturesDirty = true;
        killedXp += 65;
      }
    }

    if (rammedCount > 0) {
      onCameraShake?.(vehicleType === 'rover_4x4' ? 0.42 : 0.65);
    }
    return { rammedCount, killedXp };
  }

  // ==========================================
  // UPDATE LOOP (HERDS, COMBAT AI, SEPARATION & KINEMATICS)
  // ==========================================
  public update(
    delta: number,
    playerPos: THREE.Vector3,
    isPlayerSprinting: boolean,
    isRaining: boolean,
    attentionTargets?: CreatureAttentionTarget[],
    options?: SpawnerUpdateOptions
  ): CombatHitEvent[] {
    this._frameTick = (this._frameTick + 1) | 0;
    const time = performance.now() * 0.001;
    let nearbyCarnivoreThreat = false;
    const combatHits = this._combatHitsScratch;
    combatHits.length = 0;

    if (options?.scannedSpeciesIds && options.scannedSpeciesIds !== this._lastScannedSetRef) {
      this._lastScannedSetRef = options.scannedSpeciesIds;
      this.setScannedSpeciesIds(options.scannedSpeciesIds);
    }

    // Dynamic Puzzle Zone Spawn Transition (strict non-contamination when crossing GPS zones!)
    this.zoneTransitionCheckTimer += delta;
    if (this.zoneTransitionCheckTimer >= 1.8 && getActiveRegion() === 'eromanga_winton') {
      this.zoneTransitionCheckTimer = 0;
      const curSec = getUnifiedCretaceousSectorAt(playerPos.x, playerPos.z);
      const curCont = classifyUnifiedContinentRegion(playerPos.x, playerPos.z);
      const curHorizon = curCont === 'canadian_shield_manitoba' ? getActiveSiteStrataHorizon() : 'mesozoic';
      const zoneKey = `${curSec ? curSec.id : curCont}:${curHorizon}`;
      if (this.lastPuzzleZoneKey && this.lastPuzzleZoneKey !== zoneKey) {
        const curZoneEra = this.getEffectiveZoneEraCategory('eromanga_winton', playerPos.x, playerPos.z);
        for (const [id, entry] of Array.from(this.spawnedCreatures.entries())) {
          if (entry.state.isSanctuaryResident || entry.state.isTamed || entry.state.behavior === 'tranquilized') continue;
          if (this.universalRoamSpawnIds.has(id)) continue;
          if (this.multiRegionSpawnIds.has(id)) {
            if (!this.isScannedSpeciesEraCompatible(entry.state.species, curZoneEra)) {
              this.despawnCreature(id, options?.aquaticPrey);
            }
            continue;
          }
          if (!validateCretaceousSectorSpawn(entry.state.species, 'eromanga_winton', undefined, playerPos.x, playerPos.z)) {
            this.despawnCreature(id, options?.aquaticPrey);
          }
        }
        this.seedPaleoDemNear(playerPos.x, playerPos.z);
      }
      this.lastPuzzleZoneKey = zoneKey;
    }

    for (const [cid, cd] of this.vehicleRamCooldowns.entries()) {
      if (cd - delta <= 0) this.vehicleRamCooldowns.delete(cid);
      else this.vehicleRamCooldowns.set(cid, cd - delta);
    }

    // Tick active Stone-Spear Bleed DoT timers
    if (this.bleedTimers.size > 0) {
      for (const [cid, bleed] of this.bleedTimers.entries()) {
        const target = this.spawnedCreatures.get(cid);
        if (!target || target.state.isDead) {
          this.bleedTimers.delete(cid);
          continue;
        }
        bleed.remaining -= delta;
        bleed.tickAcc += delta;
        if (bleed.tickAcc >= 1.0) {
          bleed.tickAcc -= 1.0;
          target.state.health = Math.max(0, target.state.health - bleed.dps);
          if (target.state.health <= 0 && !target.state.isDead) {
            target.state.isDead = true;
            target.state.behavior = 'dead';
            this.bleedTimers.delete(cid);
            this.carcassSystem.createCarcassFromKill(
              'player',
              target.rig,
              target.state.position.x,
              target.state.position.z,
              target.state.rotationY,
              !!target.state.isJuvenile
            );
            this.herdManager.removeCreature(cid);
            this.spawnedCreatures.delete(cid);
            this._activeCreaturesDirty = true;
          }
        }
        if (bleed.remaining <= 0) {
          this.bleedTimers.delete(cid);
        }
      }
    }

    // Reuse persistent scratch arrays/maps to eliminate per-frame GC allocations
    const entries = this._entriesScratch;
    entries.length = 0;
    const activeList = this._activeListScratch;
    activeList.length = 0;
    const stateMap = this._stateMapScratch;
    stateMap.clear();
    for (const pair of this.spawnedCreatures.entries()) {
      entries.push(pair);
      activeList.push(pair[1]);
      stateMap.set(pair[0], pair[1].state);
    }

    // 0. Update Cohesive Herds/Packs, Seasonal Courtship Pairs, Bonded Guarded Nests, Summer Hatching & Carcasses
    const herdDirectives = this.herdManager.update(
      delta,
      stateMap,
      playerPos,
      (hatch) => {
        if (this.spawnedCreatures.size >= this.maxCreatures) return;
        const sp = SPECIES_CATALOG.find((s) => s.id === hatch.speciesId);
        const herd = this.herdManager.herds.get(hatch.herdId);
        if (!sp || !herd || herd.memberIds.length >= 6) return;
        const juvId = this.spawnCreatureAt(sp, hatch.x, hatch.z, {
          isJuvenile: true,
          herdId: herd.id,
        });
        if (juvId) herd.memberIds.push(juvId);
      },
      options?.repellentBeacons
    );

    // 0B. Update persistent downed carcasses (knockdown pose, 120s decay, pooled tear particles & chunk-unload disposal)
    this.carcassSystem.update(delta, playerPos);

    // 0C. [BETA] Opt-in Live Predator-Prey AI, Costa Rica Sanctuary Breeding & Nocturnal Eye-Shine
    this.updateBetaPredatorPreyAI(delta, activeList, options);
    this.updateBetaSanctuaryBreeding(delta, activeList, options);
    this.updateBetaNocturnalEyeShine(activeList);

    // 1. Advance AI navigation, hunting/territorial combat, cliff-safe locomotion & turn-leading dynamics
    const killedIds = this._killedIdsScratch;
    killedIds.length = 0;
    const transferredToCarcassIds = this._transferredIdsScratch;
    transferredToCarcassIds.clear();
    const todHours = WorldCalendar.getTimeOfDayHours();
    const isHeavyStorm = !!options?.isStormy || (options?.rainIntensity ?? 0) >= 0.65;
    for (let ei = 0; ei < entries.length; ei++) {
      const [id, item] = entries[ei];
      const { state, rig, motion } = item;
      const distToPlayer = Math.hypot(state.position.x - playerPos.x, state.position.z - playerPos.z);

      if (distToPlayer > this.despawnRadius && !state.isSanctuaryResident && !state.isTamed && state.behavior !== 'tranquilized') {
        if (this.shouldDecoupleFlyerWhenDistant(state)) {
          this.demoteFlyerToDistant(id);
        } else {
          this.despawnCreature(id, options?.aquaticPrey);
        }
        continue;
      }

      if (state.isDead) {
        if (!transferredToCarcassIds.has(id)) {
          killedIds.push(id);
        }
        continue;
      }

      const isMarineAmbushThreat =
        !state.isTamed &&
        (state.species.id === 'mosasaurus' ||
          state.species.id === 'prognathodon' ||
          state.species.id === 'acrophyseter' ||
          state.species.id === 'kronosaurus' ||
          state.species.id === 'kaikaifilu' ||
          state.species.id === 'platypterygius') &&
        (motion.marinePhase === 'stalk_player' || motion.marinePhase === 'lunge') &&
        distToPlayer < 58;
      if ((state.species.diet === 'carnivore' && !state.isTamed && distToPlayer < 45) || isMarineAmbushThreat) {
        nearbyCarnivoreThreat = true;
      }

      // Stagger AI & steering updates for distant non-combat creatures (> 62m) to every 3rd frame (accumulating dt cleanly!)
      const numId = parseInt(id, 10) || 0;
      const isActiveCombatOrClose =
        distToPlayer <= 62.0 ||
        state.aggroTargetId !== null ||
        state.behavior === 'attack' ||
        state.behavior === 'ambush_sprint' ||
        state.isTamed;
      let aiStepDelta = delta;
      if (!isActiveCombatOrClose) {
        const prevAcc = (rig.rootGroup.userData._aiDtAccum as number) || 0;
        if ((numId + this._frameTick) % 3 !== 0) {
          rig.rootGroup.userData._aiDtAccum = Math.min(0.18, prevAcc + delta);
          continue;
        }
        aiStepDelta = Math.min(0.18, prevAcc + delta);
        rig.rootGroup.userData._aiDtAccum = 0;
      } else {
        rig.rootGroup.userData._aiDtAccum = 0;
      }

      CreatureAI.updateCreature(
        state,
        rig,
        motion,
        aiStepDelta,
        playerPos,
        isPlayerSprinting,
        attentionTargets,
        activeList,
        {
          playerInVehicle: options?.playerInVehicle ?? false,
          playerVehicleType: options?.playerVehicleType,
          playerVehicleSpeedKmh: options?.playerVehicleSpeedKmh ?? 0,
          playerTorchLit: options?.playerTorchLit ?? false,
          playerLookYaw: options?.playerLookYaw,
          playerArmedWarning: options?.playerArmedWarning,
          playerIsReloading: options?.playerIsReloading,
          playerWounded: options?.playerWounded,
          playerInSkiff: options?.playerInSkiff ?? false,
          playerDivingFarFromSkiff: options?.playerDivingFarFromSkiff ?? false,
          feedingTroughs: options?.feedingTroughs,
          activeFlares: options?.activeFlares ?? [],
          activeLures: options?.activeLures ?? [],
          repellentBeacons: options?.repellentBeacons,
          floodlights: options?.floodlights,
          campfires: options?.campfires,
          timeOfDayHours: todHours,
          isHeavyStorm,
          herdDirective: herdDirectives.get(id),
          herdManager: this.herdManager,
          carcassSystem: this.carcassSystem,
          waterEvents: options?.waterEvents,
          aquaticPrey: options?.aquaticPrey,
          dragonflySwarms: options?.dragonflySwarms,
          onCameraShake: options?.onCameraShake,
          onDustBurst: options?.onDustBurst,
          onCombatHit: (hit) => combatHits.push(hit),
          onPreyKilled: (predator, prey) => {
            if (prey.isDead) return;
            prey.isDead = true;
            prey.behavior = 'dead';
            const preyEntry = this.spawnedCreatures.get(prey.id);
            if (preyEntry) {
              // Transfer actual prey Blockbench rig to CarcassSystem (NO instant vanishing!)
              const carcass = this.carcassSystem.createCarcassFromKill(
                predator.id,
                preyEntry.rig,
                prey.position.x,
                prey.position.z,
                prey.rotationY,
                !!prey.isJuvenile
              );
              if (predator.species.habitat === 'terrestrial') {
                predator.carcassId = carcass.id;
                predator.behavior = 'feed';
                predator.currentAnimation = 'feed';
              }
              this.herdManager.removeCreature(prey.id);
              this.spawnedCreatures.delete(prey.id);
              this._activeCreaturesDirty = true;
              transferredToCarcassIds.add(prey.id);
              return;
            }
            killedIds.push(prey.id);
          },
        }
      );
    }

    // Cleanly despawn any non-carcass killed prey (e.g., shoreline Mosasaurus kills dragged underwater)
    for (const kid of killedIds) {
      if (!transferredToCarcassIds.has(kid)) {
        this.despawnCreature(kid, options?.aquaticPrey);
      }
    }

    // 2. Mass-Weighted Dual-Circle Creature ↔ Creature Separation (1 pass/frame with zero array allocations!)
    const remainingEntries = this._remainingEntriesScratch;
    remainingEntries.length = 0;
    const remainingList = this._remainingListScratch;
    remainingList.length = 0;
    for (const pair of this.spawnedCreatures.entries()) {
      remainingEntries.push(pair);
      remainingList.push(pair[1]);
    }
    CollisionSystem.resolveAllCreaturePairCollisions(remainingList, 1);

    const activeFrustum = options?.cameraFrustum;
    const activeFogFar = options?.fogFar ?? 220;

    // 3. Re-clamp separated terrestrial creatures against static props & exact triangle footprint height, then run LOD/frustum-culled kinematics
    for (let ri = 0; ri < remainingEntries.length; ri++) {
      const [id, item] = remainingEntries[ri];
      const { state, rig, motion } = item;

      if (state.species.habitat === 'terrestrial') {
        const isMicroGround =
          state.species.rigTemplate === 'cynodont_mammaliaform' ||
          state.species.rigTemplate === 'gondwanan_mammal' ||
          state.species.rigTemplate === 'parareptile_micro';
        const bodyRadius = CollisionSystem.computeCreatureDualCircles(state).frontR;
        const footRadius = isMicroGround ? 0.08 : THREE.MathUtils.clamp(bodyRadius * 0.45, 0.25, 0.75);

        // Big Dinosaurs Knocking Down Trees (Brachiosaurus/Diplodocus/T-Rex/Triceratops OR charging Gorgosaurus/Chasmosaurus/Stegosaurus)
        const spId = state.species.id;
        const isChargingOrPanicking =
          (state.behavior === 'attack' || state.behavior === 'ambush_sprint' || state.behavior === 'flee') &&
          motion.horizontalSpeed > 3.6;
        const canTopple =
          !state.isJuvenile &&
          !isMicroGround &&
          motion.horizontalSpeed > 1.1 &&
          (MASSIVE_TOPPLE_IDS.has(spId) || (CHARGE_TOPPLE_IDS.has(spId) && isChargingOrPanicking));

        if (canTopple) {
          const hitTree = FloraLifecycleSystem.findToppleableTreeAt(
            state.position.x + Math.sin(state.rotationY) * (bodyRadius * 0.6),
            state.position.z + Math.cos(state.rotationY) * (bodyRadius * 0.6),
            bodyRadius + 1.15
          );
          if (hitTree) {
            TreeToppleSystem.triggerTreeTopple(
              hitTree,
              Math.sin(state.rotationY),
              Math.cos(state.rotationY),
              playerPos,
              (ix, iz, scatterRad) => {
                for (const other of this.spawnedCreatures.values()) {
                  if (other.state.id === state.id || other.state.species.habitat !== 'terrestrial') continue;
                  if (Math.hypot(other.state.position.x - ix, other.state.position.z - iz) < scatterRad) {
                    other.state.fearTimer = Math.max(other.state.fearTimer ?? 0, 5.5);
                  }
                }
              }
            );
          }
        }

        const inBurrowThreshold =
          isMicroGround &&
          (state.behavior === 'hidden_inside' ||
            state.behavior === 'resting_in_burrow' ||
            state.behavior === 'peek_tunnel');

        const isBirdBurstFlying =
          (state.species.rigTemplate === 'avian_forest' || state.species.rigTemplate === 'avian_wader') &&
          state.currentAnimation === 'fly';

        const isSauropod = isSauropodSpecies(state.species);
        if (!inBurrowThreshold && !isBirdBurstFlying) {
          if (
            CollisionSystem.resolveStaticCollisions(
              state.position,
              bodyRadius,
              2,
              undefined,
              undefined,
              isSauropod ||
              isMicroGround ||
              state.species.id === 'acaenasuchus' ||
              state.species.id === 'adamantinasuchus' ||
              state.species.id === 'adzhosuchus' ||
              state.species.id === 'adamanasuchus' ||
              state.species.id === 'actiobates' ||
              state.species.id === 'adamanterpeton' ||
              state.species.id === 'aetosaurus' ||
              state.species.id === 'aetosauroides' ||
              state.species.id === 'aetobarbakinoides'
                ? { ignoreSmallFoliage: true, includeFoundations: true }
                : undefined
            )
          ) {
            const ud = rig.rootGroup.userData;
            const prevGX = typeof ud._lastGroundX === 'number' ? ud._lastGroundX : Number.NaN;
            const prevGZ = typeof ud._lastGroundZ === 'number' ? ud._lastGroundZ : Number.NaN;
            const prevGRot = typeof ud._lastGroundRotY === 'number' ? ud._lastGroundRotY : Number.NaN;
            const movedSq =
              (state.position.x - prevGX) * (state.position.x - prevGX) +
              (state.position.z - prevGZ) * (state.position.z - prevGZ);
            const needGroundRequery =
              !Number.isFinite(prevGX) ||
              movedSq >= 0.0625 || // > 0.25m horizontal travel
              (isSauropod && Math.abs(state.rotationY - prevGRot) > 0.14);

            if (isSauropod) {
              if (needGroundRequery || typeof ud._lastTargetY !== 'number') {
                const effLen = Math.max(4.0, state.species.lengthMeters * (state.isJuvenile ? 0.48 : 1.0));
                const span = THREE.MathUtils.clamp(effLen * 0.22, 2.8, 5.8);
                const fwdX = Math.sin(state.rotationY);
                const fwdZ = Math.cos(state.rotationY);
                const frontY = RealTerrainDEM.getFootprintHeight(state.position.x + fwdX * span, state.position.z + fwdZ * span, 0.95);
                const rearY = RealTerrainDEM.getFootprintHeight(state.position.x - fwdX * span, state.position.z - fwdZ * span, 0.95);
                const centerY = RealTerrainDEM.getFootprintHeight(state.position.x, state.position.z, 1.15);
                ud._lastTargetY = Math.max(centerY * 0.55 + (frontY + rearY) * 0.225, (frontY + rearY) * 0.5);
                ud._lastGroundX = state.position.x;
                ud._lastGroundZ = state.position.z;
                ud._lastGroundRotY = state.rotationY;
              }
              state.position.y = THREE.MathUtils.damp(state.position.y, ud._lastTargetY, 4.8, Math.min(delta, 0.05));
            } else if (needGroundRequery || typeof ud._lastGroundY !== 'number') {
              const gY = RealTerrainDEM.getFootprintHeight(state.position.x, state.position.z, footRadius);
              ud._lastGroundX = state.position.x;
              ud._lastGroundZ = state.position.z;
              ud._lastGroundY = gY;
              state.position.y = gY;
            } else {
              state.position.y = ud._lastGroundY;
            }
          }
        }
        // Strict continental containment inside the Expandable Cretaceous World Continental Atlas (universal roamers roam freely!)
        if (getActiveRegion() === 'eromanga_winton' && !this.universalRoamSpawnIds.has(state.id)) {
          if (!validateCretaceousSectorSpawn(state.species, 'eromanga_winton', undefined, state.position.x, state.position.z)) {
            let homeSector: (typeof UNIFIED_CRETACEOUS_SECTORS)[number] | undefined;
            let bestSectorDist = Infinity;
            for (let si = 0; si < UNIFIED_CRETACEOUS_SECTORS.length; si++) {
              const sec = UNIFIED_CRETACEOUS_SECTORS[si];
              if (!sec.speciesIds.includes(state.species.id)) continue;
              const sd = Math.hypot(state.position.x - sec.anchorX, state.position.z - sec.anchorZ);
              if (sd < bestSectorDist) {
                bestSectorDist = sd;
                homeSector = sec;
              }
            }
            if (homeSector) {
              const dx = state.position.x - homeSector.anchorX;
              const dz = state.position.z - homeSector.anchorZ;
              const dist = Math.hypot(dx, dz) || 1;
              const maxR = Math.max(40, homeSector.radiusM - 24);
              if (dist > maxR) {
                state.position.x = homeSector.anchorX + (dx / dist) * maxR;
                state.position.z = homeSector.anchorZ + (dz / dist) * maxR;
                state.rotationY = Math.atan2(-dx, -dz);
              }
            } else {
              // Authentic Australian/PNG creature: keep safely inside Australia+PNG heartland
              const dx = state.position.x;
              const dz = state.position.z;
              const dist = Math.hypot(dx, dz) || 1;
              state.position.x -= (dx / dist) * 6.0;
              state.position.z -= (dz / dist) * 6.0;
              state.rotationY = Math.atan2(-dx, -dz);
            }
            state.position.y = RealTerrainDEM.getFootprintHeight(state.position.x, state.position.z, footRadius);
          }
        }
        rig.rootGroup.position.set(state.position.x, state.position.y, state.position.z);
        rig.rootGroup.visible = !(isMicroGround && state.isHiddenInBurrow);

        // Stamp species-matched Mud & Footprint Trackways (skip 0.22–0.45m micro-fauna so zero giant tracks appear!)
        const minTrackSpeed = state.species.rigTemplate === 'arthropleurid' ? 0.25 : 0.35;
        if (!isMicroGround && motion.horizontalSpeed > minTrackSpeed) {
          const scale = state.isJuvenile ? 0.52 : 1.0;
          const cat = MudTrackSystem.classifySpeciesTrack(state.species);
          const isDiplichnites = cat === 'diplichnites';
          const footLen = isDiplichnites
            ? 1.15
            : THREE.MathUtils.clamp(state.species.lengthMeters * 0.085 * scale, 0.35, 1.35);
          const footWid = isDiplichnites
            ? 1.15
            : cat === 'sauropod'
              ? footLen * 0.95
              : cat === 'ceratopsian'
                ? footLen * 0.88
                : footLen * 0.72;
          const stride = isDiplichnites
            ? 0.85
            : THREE.MathUtils.clamp(state.species.lengthMeters * 0.24 * scale, 1.05, 3.2);
          const stance = isDiplichnites ? 0.0 : THREE.MathUtils.clamp(bodyRadius * 0.42, 0.25, 0.95);
          MudTrackSystem.trackEntityMovement(
            state.id,
            state.position.x,
            state.position.y,
            state.position.z,
            state.rotationY,
            cat,
            state.species.name,
            stride,
            footWid,
            footLen,
            stance,
            motion.horizontalSpeed
          );
        }
      } else if (state.species.habitat === 'aquatic') {
        const isSemiAquaticAmp = SEMI_AQUATIC_SHORELINE_IDS.has(state.species.id);
        const isShallowAqu =
          state.species.id === 'mesolimulus' ||
          state.species.id === 'branchiosaurus' ||
          state.species.id === 'acherontiscus' ||
          state.species.id === 'adelogyrinus' ||
          state.species.id === 'acroplous';
        const localWaterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(state.position.x, state.position.z);
        const bedRawY = RealTerrainDEM.getRawHeight(state.position.x, state.position.z);
        const onBankOrMargin = isSemiAquaticAmp && bedRawY > localWaterY - 0.35;

        if (onBankOrMargin) {
          const ud = rig.rootGroup.userData;
          const prevGX = typeof ud._lastGroundX === 'number' ? ud._lastGroundX : Number.NaN;
          const prevGZ = typeof ud._lastGroundZ === 'number' ? ud._lastGroundZ : Number.NaN;
          const movedSq =
            (state.position.x - prevGX) * (state.position.x - prevGX) +
            (state.position.z - prevGZ) * (state.position.z - prevGZ);
          if (!Number.isFinite(prevGX) || movedSq >= 0.0625 || typeof ud._lastGroundY !== 'number') {
            ud._lastGroundY = RealTerrainDEM.getFootprintHeight(state.position.x, state.position.z, 0.32);
            ud._lastGroundX = state.position.x;
            ud._lastGroundZ = state.position.z;
          }
          state.position.y = THREE.MathUtils.damp(state.position.y, ud._lastGroundY, 16.0, Math.min(delta, 0.05));
          if (motion.horizontalSpeed > 0.28) {
            MudTrackSystem.trackEntityMovement(
              state.id,
              state.position.x,
              state.position.y,
              state.position.z,
              state.rotationY,
              'swim_trail',
              state.species.name,
              0.9,
              0.9,
              0.9,
              0.0,
              motion.horizontalSpeed
            );
          }
        } else {
          const minDepth = isShallowAqu ? 0.42 : isSemiAquaticAmp ? 0.45 : AquaticBoundaryAI.MIN_WATER_DEPTH;
          if (AquaticBoundaryAI.getWaterDepth(state.position.x, state.position.z) < minDepth) {
            const { dx, dz } = AquaticBoundaryAI.computeDeepWaterDirection(state.position.x, state.position.z);
            state.position.x += dx * 0.65;
            state.position.z += dz * 0.65;
          }
          state.position.y = AquaticBoundaryAI.clampUnderwaterY(
            state.position.y,
            state.position.x,
            state.position.z,
            isShallowAqu ? 0.12 : 0.22,
            AquaticBoundaryAI.MIN_SUBMERGE_BELOW_SURFACE
          );
        }
        rig.rootGroup.position.set(state.position.x, state.position.y, state.position.z);
        rig.rootGroup.visible = true;
      } else {
        rig.rootGroup.visible = true;
      }

      // Distance culling & shadow-caster LOD to keep draw calls cleanly below 200 while preserving full nearby detail
      const dPlayerSq =
        (state.position.x - playerPos.x) * (state.position.x - playerPos.x) +
        (state.position.z - playerPos.z) * (state.position.z - playerPos.z);
      const sid = state.species.id;
      const tmpl: string = state.species.rigTemplate ?? '';
      const isSmallFauna =
        state.species.lengthMeters < 2.2 ||
        Boolean(state.species.traits?.frogBody) ||
        tmpl === 'prehistoric_insect' ||
        tmpl === 'prehistoric_arachnid' ||
        tmpl === 'archaeopteryx' ||
        tmpl.includes('fish') ||
        tmpl.startsWith('avian') ||
        sid.includes('ammonite') ||
        sid.includes('belemnite') ||
        sid.includes('conodont') ||
        sid.includes('urchin') ||
        sid.includes('bivalve') ||
        sid.includes('clam') ||
        sid.includes('lobster') ||
        sid.includes('fish') ||
        sid.includes('frog') ||
        sid.includes('batrachus') ||
        sid.includes('bloom') ||
        sid.includes('cluster') ||
        sid.includes('pollinator') ||
        sid.includes('fungi') ||
        sid === 'beelzebufo' ||
        sid === 'zhyraornis' ||
        sid === 'vegavis' ||
        sid === 'confuciusornis' ||
        sid === 'archaeopteryx' ||
        sid === 'rhamphorhynchid_pterosaur' ||
        sid === 'eocene_bat' ||
        sid === 'enchodus' ||
        sid === 'cavenderichthys' ||
        sid === 'aphnelepis' ||
        sid === 'brookvalia' ||
        sid === 'gosfordia' ||
        sid === 'mesolimulus' ||
        sid === 'branchiosaurus' ||
        sid === 'steropodon' ||
        sid === 'bishops_whitmorei' ||
        sid === 'nanantius' ||
        sid === 'altanulia' ||
        sid === 'apricosiren' ||
        sid === 'aralobatrachus' ||
        sid === 'purbeckodon' ||
        sid === 'adamantinasuchus' ||
        sid === 'adzhosuchus' ||
        sid === 'acaenasuchus' ||
        sid === 'hahnodon' ||
        sid === 'euharamiyida' ||
        sid === 'gondwanatheria' ||
        sid === 'acanthostega' ||
        sid === 'acherontiscus' ||
        sid === 'adelogyrinus' ||
        sid === 'actiobates' ||
        sid === 'acroplous' ||
        sid === 'adamanterpeton' ||
        sid === 'acerastia' ||
        sid === 'aetosaurus';
      const isBossOrGiant =
        !isSmallFauna &&
        (state.species.lengthMeters >= 12.0 ||
          state.species.habitat === 'aerial' ||
          sid === 'tyrannosaurus' ||
          sid === 'giganotosaurus' ||
          sid === 'spinosaurus' ||
          sid === 'carcharodontosaurus' ||
          sid === 'acrocanthosaurus' ||
          sid === 'kronosaurus' ||
          sid === 'mosasaurus' ||
          sid === 'argentinosaurus' ||
          sid === 'diamantinasaurus' ||
          sid === 'deinosuchus');
      const maxRenderDist = Math.min(
        isSmallFauna ? 58.0 : isBossOrGiant ? 135.0 : 90.0,
        activeFogFar + 18.0
      );
      let inCameraFrustum = true;
      if (dPlayerSq > maxRenderDist * maxRenderDist) {
        rig.rootGroup.visible = false;
        inCameraFrustum = false;
      } else if (rig.rootGroup.visible && activeFrustum) {
        const cullRad = Math.max(2.6, state.species.lengthMeters * 0.72);
        this._cullSphereScratch.center.set(
          state.position.x,
          state.position.y + Math.min(4.0, cullRad * 0.45),
          state.position.z
        );
        this._cullSphereScratch.radius = cullRad;
        inCameraFrustum = activeFrustum.intersectsSphere(this._cullSphereScratch);
        // Cull meshes behind the camera beyond 18m (keep close rear-adjacent large creatures visible so their shadows cast forward into view)
        if (!inCameraFrustum && dPlayerSq > 18.0 * 18.0) {
          rig.rootGroup.visible = false;
        }
      }

      // Cache per-frame visibility metadata on rootGroup.userData for zero-allocation shadow cap pass below
      rig.rootGroup.userData._dPlayerSq = dPlayerSq;
      rig.rootGroup.userData._isSmallFauna = isSmallFauna;
      rig.rootGroup.userData._inCameraFrustum = inCameraFrustum;

      if (rig.rootGroup.visible) {
        const numId = parseInt(id, 10) || 0;
        // Full 60 FPS limb/tail kinematics within 60m; throttle distant silhouettes to every 3rd–4th frame!
        let runAnim = true;
        let animDt = delta;
        if (!inCameraFrustum) {
          // Close rear shadow-caster: throttle to every 3rd frame
          const prevAnimAcc = (rig.rootGroup.userData._animDtAccum as number) || 0;
          if ((numId + this._frameTick) % 3 !== 0) {
            rig.rootGroup.userData._animDtAccum = Math.min(0.18, prevAnimAcc + delta);
            runAnim = false;
          } else {
            animDt = Math.min(0.18, prevAnimAcc + delta);
            rig.rootGroup.userData._animDtAccum = 0;
          }
        } else if (dPlayerSq > SmartSpawner.ANIM_FULL_RATE_DIST_SQ) {
          const strideFrames = dPlayerSq > SmartSpawner.ANIM_MED_RATE_DIST_SQ ? 4 : 3;
          const prevAnimAcc = (rig.rootGroup.userData._animDtAccum as number) || 0;
          if ((numId + this._frameTick) % strideFrames !== 0) {
            rig.rootGroup.userData._animDtAccum = Math.min(0.22, prevAnimAcc + delta);
            runAnim = false;
          } else {
            animDt = Math.min(0.22, prevAnimAcc + delta);
            rig.rootGroup.userData._animDtAccum = 0;
          }
        } else {
          rig.rootGroup.userData._animDtAccum = 0;
        }

        if (runAnim) {
          CreatureAnimator.update(
            rig,
            state.currentAnimation,
            time + numId * 1.7,
            1.0,
            motion.stridePhase,
            motion.blendToWalk,
            animDt,
            CreatureAI.getLookDynamics(motion)
          );
        }
      }
    }

    // Strict shadow-caster cap: enable castShadow ONLY on the closest 6 large creatures within 45m & in view (zero allocations!)
    let candCount = 0;
    this._allowedShadowIds.clear();
    for (const [id, { state, rig }] of this.spawnedCreatures.entries()) {
      if (!rig.rootGroup.visible || !rig.baseCastShadow) continue;
      if (rig.rootGroup.userData._isSmallFauna || state.species.lengthMeters < 2.2) continue;
      const dPlayerSq = rig.rootGroup.userData._dPlayerSq as number;
      if (dPlayerSq > SmartSpawner.CREATURE_SHADOW_MAX_DIST_SQ) continue;
      if (!rig.rootGroup.userData._inCameraFrustum && dPlayerSq > 18.0 * 18.0) continue;
      if (
        state.species.habitat === 'aquatic' &&
        AquaticBoundaryAI.getEffectiveWaterLevelAt(state.position.x, state.position.z) - state.position.y > 4.5
      ) {
        continue;
      }
      if (candCount < this._shadowCandidates.length) {
        this._shadowCandidates[candCount].id = id;
        this._shadowCandidates[candCount].distSq = dPlayerSq;
      } else {
        this._shadowCandidates.push({ id, distSq: dPlayerSq });
      }
      candCount++;
    }
    // Insertion sort (candCount <= 18, zero GC allocations)
    for (let i = 1; i < candCount; i++) {
      const curId = this._shadowCandidates[i].id;
      const curDist = this._shadowCandidates[i].distSq;
      let j = i - 1;
      while (j >= 0 && this._shadowCandidates[j].distSq > curDist) {
        this._shadowCandidates[j + 1].id = this._shadowCandidates[j].id;
        this._shadowCandidates[j + 1].distSq = this._shadowCandidates[j].distSq;
        j--;
      }
      this._shadowCandidates[j + 1].id = curId;
      this._shadowCandidates[j + 1].distSq = curDist;
    }
    const maxShadowCount = Math.min(candCount, SmartSpawner.MAX_SHADOW_CASTING_CREATURES);
    for (let i = 0; i < maxShadowCount; i++) {
      this._allowedShadowIds.add(this._shadowCandidates[i].id);
    }

    let contactShadowCount = 0;
    for (const [id, { state, rig, motion }] of this.spawnedCreatures.entries()) {
      const allowShadow = this._allowedShadowIds.has(id);
      if (rig.skinnedMeshes && rig.skinnedMeshes.length > 0) {
        for (let si = 0; si < rig.skinnedMeshes.length; si++) {
          const sm = rig.skinnedMeshes[si];
          const mat = sm.material as THREE.Material;
          // Only primary opaque SkinnedMesh casts directional shadow (max 1 shadow draw call per capped creature)
          const wantShadow = allowShadow && si === 0 && !mat.transparent;
          if (sm.castShadow !== wantShadow) {
            sm.castShadow = wantShadow;
          }
        }
      }
      if (rig.rootGroup.userData._extraShadowMeshes === undefined) {
        const skinnedSet = new Set<THREE.Object3D>(rig.skinnedMeshes ?? []);
        const extras: THREE.Mesh[] = [];
        rig.rootGroup.traverse((obj) => {
          const m = obj as THREE.Mesh;
          if (!m.isMesh || skinnedSet.has(m) || m === rig.contactShadow) return;
          const mat = m.material as THREE.Material;
          if (!mat || mat.transparent) return;
          if (m.castShadow) {
            extras.push(m);
          }
        });
        rig.rootGroup.userData._extraShadowMeshes = extras;
      }
      const extraShadowMeshes = rig.rootGroup.userData._extraShadowMeshes as THREE.Mesh[];
      for (let ei = 0; ei < extraShadowMeshes.length; ei++) {
        if (extraShadowMeshes[ei].castShadow !== false) {
          extraShadowMeshes[ei].castShadow = false;
        }
      }

      if (rig.contactShadow) {
        const dPlayerSq = rig.rootGroup.userData._dPlayerSq as number;
        const isSemiAmpBasking =
          SEMI_AQUATIC_SHORELINE_IDS.has(state.species.id) &&
          RealTerrainDEM.getRawHeight(state.position.x, state.position.z) >
            AquaticBoundaryAI.getEffectiveWaterLevelAt(state.position.x, state.position.z) - 0.35;
        const isAzhdarchidWalking =
          state.species.rigTemplate === 'azhdarchid_pterosaur' && motion.aerialPhase === 'perch_idle';
        const localGroundWaterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(state.position.x, state.position.z);
        const onDryOrShallowSurface = state.position.y >= localGroundWaterY - 0.12;
        // Grounded contact shadows for small/medium fauna & creatures outside the directional shadow cap
        const wantContact =
          rig.rootGroup.visible &&
          !allowShadow &&
          onDryOrShallowSurface &&
          contactShadowCount < SmartSpawner.MAX_CONTACT_SHADOWS &&
          dPlayerSq <= 28.0 * 28.0 &&
          ((state.species.habitat === 'terrestrial' && motion.aerialPhase !== ('fly' as any)) ||
            isSemiAmpBasking ||
            isAzhdarchidWalking) &&
          !state.isHiddenInBurrow &&
          state.behavior !== 'peek_tunnel';
        if (wantContact) contactShadowCount++;
        if (rig.contactShadow.visible !== wantContact) {
          rig.contactShadow.visible = wantContact;
        }
      }
    }

    if (nearbyCarnivoreThreat) {
      MusicDirector.setMusicState('threat_tension');
    } else if (isRaining) {
      MusicDirector.setMusicState('swamp_rain');
    } else if (playerPos.y > -20) {
      MusicDirector.setMusicState('cliff_mystery');
    } else {
      MusicDirector.setMusicState('living_floodplain');
    }

    // Post-flight staggered refill when landing from Bush Plane / Helicopter or descending below 8m
    const isFlyingHigh =
      !!options?.playerInVehicle &&
      (options?.playerVehicleType === 'bush_plane' ||
        options?.playerVehicleType === 'helicopter' ||
        (options?.playerAboveGround ?? 0) > 12.0);
    if (isFlyingHigh) {
      this.wasPlayerFlying = true;
    } else if (this.wasPlayerFlying && (options?.playerAboveGround ?? 0) < 8.0) {
      this.wasPlayerFlying = false;
      if (this.spawnedCreatures.size < 10) {
        this.postFlightRefillRemaining = 6;
        this.postFlightRefillTimer = 0.04;
      }
    }

    if (this.postFlightRefillRemaining > 0 && this.spawnedCreatures.size < 10) {
      this.postFlightRefillTimer -= delta;
      if (this.postFlightRefillTimer <= 0) {
        this.postFlightRefillTimer = 0.18;
        const burst = Math.min(2, this.postFlightRefillRemaining);
        this.postFlightRefillRemaining -= burst;
        for (let r = 0; r < burst && this.spawnedCreatures.size < this.maxCreatures; r++) {
          this.attemptSpawnNatural(playerPos);
        }
      }
    } else if (this.spawnedCreatures.size < this.maxCreatures && Math.random() < (this.spawnedCreatures.size < 6 ? 0.12 : 0.045)) {
      this.attemptSpawnNatural(playerPos);
    }

    // Dynamic Wildlife Events Director (Migrating herds, pack chases, carnivore pairs, coastal boils, lurking predator ambushes)
    this.wildlifeDirector.update(delta, {
      playerPos,
      playerLookYaw: options?.playerLookYaw ?? 0,
      playerInVehicle: options?.playerInVehicle ?? false,
      playerAboveGround: options?.playerAboveGround ?? 0,
      isInBuildMode: options?.isInBuildMode,
      isGatheringOrMining: options?.isGatheringOrMining,
      isIndoors: options?.isIndoors,
      repellentBeacons: options?.repellentBeacons,
      campfires: options?.campfires,
      waterEvents: options?.waterEvents,
      activeCount: this.spawnedCreatures.size,
      maxActiveRigs: SmartSpawner.MAX_ACTIVE_FAUNA_RIGS,
      getCandidateSpecies: (px, pz) => this.getEventCandidateSpeciesPool(px, pz),
      getActiveCreatures: () => {
        if (this._activeCreaturesDirty) {
          this._activeCreaturesCache.length = 0;
          for (const entry of this.spawnedCreatures.values()) {
            this._activeCreaturesCache.push(entry);
          }
          this._activeCreaturesDirty = false;
        }
        return this._activeCreaturesCache;
      },
      recycleDistantRigs: (neededSlots, px, pz, minDist = 132) => {
        let freed = 0;
        const cands: Array<{ id: string; dist: number }> = [];
        for (const [cid, entry] of this.spawnedCreatures.entries()) {
          if (entry.state.isSanctuaryResident || entry.state.isTamed || entry.state.behavior === 'tranquilized') continue;
          const d = Math.hypot(entry.state.position.x - px, entry.state.position.z - pz);
          if (d >= minDist) cands.push({ id: cid, dist: d });
        }
        cands.sort((a, b) => b.dist - a.dist);
        for (let i = 0; i < cands.length && freed < neededSlots; i++) {
          this.despawnCreature(cands[i].id, options?.aquaticPrey);
          freed++;
        }
        return freed;
      },
      spawnEventCreature: (sp, ex, ez, evOpts) => this.spawnCreatureAt(sp, ex, ez, evOpts),
      createEventHerd: (sp, memberIds, anchorX, anchorZ) => {
        if (memberIds.length === 0) return null;
        const herd = this.herdManager.createHerd(sp, memberIds[0], memberIds, anchorX, anchorZ);
        for (const mid of memberIds) {
          const ent = this.spawnedCreatures.get(mid);
          if (ent) ent.state.herdId = herd.id;
        }
        return herd.id;
      },
      onFieldSightingToast: options?.onFieldSightingToast,
    });

    // Update floating pixel Zzz cubes above tranquilized creatures (hide completely when 0 tranquilized!)
    let zIdx = 0;
    for (const { state } of this.spawnedCreatures.values()) {
      if (state.isDead || state.behavior !== 'tranquilized') continue;
      const headH = Math.max(0.7, Math.min(2.6, state.species.heightMeters * (state.isJuvenile ? 0.35 : 0.6)));
      for (let k = 0; k < 3 && zIdx < 48; k++) {
        const cyc = ((time * 0.65 + k * 0.33 + Number(state.id) * 0.17) % 1.0);
        const floatY = state.position.y + headH + cyc * 1.45;
        const bobX = state.position.x + Math.sin(time * 2.4 + k * 2.1) * 0.24;
        const bobZ = state.position.z + Math.cos(time * 2.0 + k * 1.7) * 0.24;
        const sc = (0.7 + k * 0.16) * (1.0 - cyc * 0.55);
        this.zzzDummy.position.set(bobX, floatY, bobZ);
        this.zzzDummy.rotation.set(0, time * 1.6 + k, cyc * 0.5);
        this.zzzDummy.scale.set(sc, sc, sc);
        this.zzzDummy.updateMatrix();
        this.zzzMesh.setMatrixAt(zIdx++, this.zzzDummy.matrix);
      }
    }
    this.zzzMesh.count = zIdx;
    this.zzzMesh.visible = zIdx > 0;
    if (zIdx > 0) {
      this.zzzMesh.instanceMatrix.needsUpdate = true;
    }

    // Decoupled distant coastal pterosaur simulation + single InstancedMesh silhouette render
    this.updateDistantFlyers(delta, playerPos);

    return combatHits;
  }

  private getEventCandidateSpeciesPool(px: number, pz: number): Species[] {
    const region = getActiveRegion();
    const spec = getEraWorldSpec(region);
    if (spec.isModernSanctuary) return [];
    if (region === 'eromanga_winton') {
      const pool = this.getEromangaStateSpeciesPool(px, pz);
      return SPECIES_CATALOG.filter((s) => pool.has(s.id));
    }
    if (region === 'zealandia') {
      const pool = this.getZealandiaSliceSpeciesPool();
      return SPECIES_CATALOG.filter((s) => pool.has(s.id));
    }
    if (region === 'laramidia_cedar_mountain') {
      const pool = new Set(getActiveLaramidiaSliceSpec().nativeSpeciesIds);
      return SPECIES_CATALOG.filter((s) => pool.has(s.id));
    }
    if (spec.terrainMode === 'legacy_lost_basin') {
      const roster = new Set(ALBERTA_HORIZONS_BY_ID[getActiveAlbertaHorizon()].speciesRoster);
      return SPECIES_CATALOG.filter((s) => roster.has(s.id));
    }
    const native = new Set(spec.nativeSpeciesIds);
    return SPECIES_CATALOG.filter((s) => native.has(s.id));
  }

  // ==========================================
  // NATURAL PROXIMITY SPAWN (HERDS + SOLITARY PREDATORS)
  // ==========================================
  private attemptSpawnNatural(playerPos: THREE.Vector3) {
    if (getEraWorldSpec(getActiveRegion()).isModernSanctuary) return;
    if (Math.random() < 0.26 && this.tryAttemptUniversalRandomSpawn(playerPos)) {
      return;
    }
    const region = getActiveRegion();
    const spec = getEraWorldSpec(region);
    const isCutler = region === 'cutler_permian';
    const isIceAge = region === 'pleistocene_ice_age';
    const isKemKem = region === 'kem_kem';
    const isPaleoDem = spec.terrainMode === 'paleo_dem';

    let sx = playerPos.x;
    let sz = playerPos.z;
    let sample = RealTerrainDEM.sampleTerrain(sx, sz);
    // 3-probe retry loop across the 40m-110m spawn ring so steep slopes/edges don't skip spawns
    for (let probe = 0; probe < 3; probe++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = 40 + Math.random() * 70;
      const cx = playerPos.x + Math.cos(angle) * dist;
      const cz = playerPos.z + Math.sin(angle) * dist;
      const cs = RealTerrainDEM.sampleTerrain(cx, cz);
      sx = cx;
      sz = cz;
      sample = cs;
      if (cs.slope <= 0.45) break;
    }
    const albertaEra =
      spec.terrainMode === 'legacy_lost_basin'
        ? classifyAlbertaStrataEra(sx, sz, sample.elevationASL)
        : null;
    const isPostImpactKpg = albertaEra === 'scollard_kpg' && sample.elevationASL >= 819.5;
    const permEra = isCutler ? classifyCutlerStrataEra(sx, sz, sample.elevationASL) : null;
    const iceZone = isIceAge ? classifyIceAgeZone(sx, sz, sample.elevationASL) : null;
    const kemZone = isKemKem ? classifyKemKemZone(sx, sz, sample.elevationASL) : null;
    const isPerchedPoolZone =
      permEra === 'moenkopi_triassic' ||
      permEra === 'pangaean_bayou' ||
      isPostImpactKpg ||
      albertaEra === 'clearwater';

    const nativeIdSet = new Set(spec.nativeSpeciesIds);
    const nativeCatalog = SPECIES_CATALOG.filter((s) => nativeIdSet.has(s.id));
    const hasShallowAqu =
      region === 'solnhofen_lagoons' || region === 'rio_do_rasto_brazil';
    // Hard Medium ID Tagging: every spawn probe is classified as 'OCEAN', 'LAND', or 'AIR_COAST'
    const surfaceMeta = AquaticBoundaryAI.classifySurfaceMedium(sx, sz);

    let candidateSpecies: Species[];
    let targetSpawnX = sx;
    let targetSpawnZ = sz;
    if (
      !isIceAge &&
      surfaceMeta.medium === 'OCEAN' &&
      AquaticBoundaryAI.isStrictOceanMedium(
        sx,
        sz,
        hasShallowAqu
          ? 0.58
          : isKemKem
            ? 0.92
            : isPaleoDem && region !== 'pisco_coast'
              ? 0.85
              : isPerchedPoolZone
                ? 0.95
                : AquaticBoundaryAI.MIN_SPAWN_DEPTH,
        hasShallowAqu
          ? 0.85
          : isKemKem
            ? 1.15
            : isPaleoDem && region !== 'pisco_coast'
              ? 1.15
              : isPerchedPoolZone
                ? 1.15
                : 2.0
      )
    ) {
      candidateSpecies = SPECIES_CATALOG.filter((s) => {
        if (s.habitat !== 'aquatic') return false;
        if (isKemKem) {
          return (
            s.id === 'onchopristis' ||
            s.id === 'aegisuchus' ||
            s.id === 'axelrodichthys' ||
            s.id === 'neoceratodus' ||
            s.id === 'elosuchus'
          );
        }
        if (isPaleoDem) {
          const isOuterEromanga =
            region === 'eromanga_winton' && classifyUnifiedContinentRegion(sx, sz) !== 'australia_png';
          if (this.spawnMode === 'random_mix') {
            const zoneEra = this.getEffectiveZoneEraCategory(region, sx, sz);
            if (!this.isScannedSpeciesEraCompatible(s, zoneEra)) return false;
          } else {
            if (!isOuterEromanga && !nativeIdSet.has(s.id)) return false;
            if (region === 'eromanga_winton' && !this.getEromangaStateSpeciesPool(sx, sz).has(s.id)) {
              return false;
            }
            if (region === 'zealandia' && !this.getZealandiaSliceSpeciesPool().has(s.id)) {
              return false;
            }
          }
          if (s.id === 'kronosaurus') return AquaticBoundaryAI.isStrictOceanMedium(sx, sz, 3.0, 3.2);
          if (s.id === 'moanasaurus' || s.id === 'kaikaifilu') {
            return AquaticBoundaryAI.isStrictOceanMedium(sx, sz, 1.65, 2.25);
          }
          if (s.id === 'taniwhasaurus') return AquaticBoundaryAI.isStrictOceanMedium(sx, sz, 1.2, 1.65);
          if (s.id === 'alexandronectes') return AquaticBoundaryAI.isStrictOceanMedium(sx, sz, 1.05, 1.5);
          if (s.id === 'platypterygius') return AquaticBoundaryAI.isStrictOceanMedium(sx, sz, 2.4, 2.6);
          if (s.id === 'umoonasaurus') return AquaticBoundaryAI.isStrictOceanMedium(sx, sz, 0.78, 1.05);
          if (
            s.id === 'eromanga_ammonite' ||
            s.id === 'eromanga_belemnite' ||
            s.id === 'chimbuites_ammonite' ||
            s.id === 'turonian_ammonite' ||
            s.id === 'miria_ammonite' ||
            s.id === 'png_belemnite' ||
            s.id === 'png_shelf_fish' ||
            s.id === 'radiolarian_bloom' ||
            s.id === 'coccolithophore_bloom' ||
            s.id === 'foraminifera_cluster' ||
            s.id === 'diatom_silicoflagellate'
          ) {
            return AquaticBoundaryAI.isStrictOceanMedium(sx, sz, 1.05, 1.2);
          }
          if (
            s.id === 'holaster_urchin' ||
            s.id === 'lamellibranch_bivalve' ||
            s.id === 'inoceramus_clam' ||
            s.id === 'rudist_bivalve' ||
            s.id === 'hoploparia_lobster'
          ) {
            return AquaticBoundaryAI.isStrictOceanMedium(sx, sz, 0.52, 0.72);
          }
          return true;
        }
        if (isCutler) {
          if (permEra === 'moenkopi_triassic') return s.id === 'eocyclotosaurus';
          if (permEra === 'pangaean_bayou') return s.id === 'bageherpeton' || s.id === 'branchiosaurus';
          return (
            s.regionId === 'cutler_permian' &&
            s.id !== 'eocyclotosaurus' &&
            s.id !== 'bageherpeton' &&
            s.id !== 'branchiosaurus'
          );
        }
        if (s.regionId !== 'lost_basin') return false;
        const activeHorizonRoster = new Set(
          ALBERTA_HORIZONS_BY_ID[getActiveAlbertaHorizon()].speciesRoster
        );
        if (albertaEra === 'clearwater') return s.id === 'nichollsia';
        if (isPostImpactKpg) return s.id === 'champsosaurus';
        return activeHorizonRoster.has(s.id);
      });
      const scannedAquPool = this.getCompatibleMultiRegionScannedSpecies(
        region,
        sx,
        sz,
        'OCEAN',
        sample.y,
        surfaceMeta.waterY,
        sample.slope,
        isPostImpactKpg || permEra === 'end_permian_252'
      );
      if (scannedAquPool.length > 0 && (candidateSpecies.length === 0 || Math.random() < 0.28)) {
        const pickedAqu = scannedAquPool[Math.floor(Math.random() * scannedAquPool.length)];
        const slotsLeft = this.maxCreatures - this.spawnedCreatures.size;
        if (this.spawnRandomScannedParty(pickedAqu, sx, sz, slotsLeft)) {
          return;
        }
      }
    } else if (surfaceMeta.medium !== 'LAND' && sample.y < surfaceMeta.waterY + 0.9) {
      // Coastal / shallow water margin ('AIR_COAST' or shallow edge):
      // Allow Campylognathoides in whitelisted coastal biomes, otherwise seek nearest strict OCEAN channel
      if (
        CAMPYLOGNATHOIDES_COASTAL_WHITELIST_REGIONS.has(region) &&
        CoastalFlightNetwork.isCoastalBiomeOrMargin(sx, sz, region) &&
        Math.random() < 0.28
      ) {
        const campy = SPECIES_CATALOG.find((s) => s.id === 'campylognathoides');
        const activeCampy = Array.from(this.spawnedCreatures.values()).filter(
          (c) => c.state.species.id === 'campylognathoides'
        ).length;
        if (campy && activeCampy < 4) {
          this.spawnBellubrunnusFlock(campy, sx, sz, Math.min(2, this.maxCreatures - this.spawnedCreatures.size));
          return;
        }
      }
      if (isPaleoDem && nativeCatalog.some((s) => s.habitat === 'aquatic')) {
        const statePool =
          region === 'eromanga_winton'
            ? this.getEromangaStateSpeciesPool(sx, sz)
            : region === 'zealandia'
              ? this.getZealandiaSliceSpeciesPool()
              : null;
        const aquPool = nativeCatalog.filter((s) => s.habitat === 'aquatic' && (!statePool || statePool.has(s.id)));
        if (aquPool.length === 0) return;
        const aquSp = aquPool[Math.floor(Math.random() * aquPool.length)];
        const activeCount = Array.from(this.spawnedCreatures.values()).filter(
          (c) => c.state.species.id === aquSp.id
        ).length;
        const maxCap =
          aquSp.id === 'kronosaurus'
            ? 2
            : aquSp.id === 'platypterygius'
              ? 4
              : aquSp.id === 'umoonasaurus' ||
                  aquSp.id === 'eromanga_ammonite' ||
                  aquSp.id === 'eromanga_belemnite' ||
                  aquSp.id === 'miria_ammonite' ||
                  aquSp.id === 'png_belemnite' ||
                  aquSp.id === 'inoceramus_clam' ||
                  aquSp.id === 'rudist_bivalve' ||
                  aquSp.id === 'hoploparia_lobster' ||
                  aquSp.id === 'coccolithophore_bloom'
                ? 6
                : 5;
        if (activeCount < maxCap) {
          const minD =
            aquSp.id === 'acrophyseter'
              ? 1.8
              : aquSp.id === 'kronosaurus'
                ? 3.1
                : aquSp.id === 'kaikaifilu' || aquSp.id === 'moanasaurus'
                  ? 1.65
                  : aquSp.id === 'platypterygius'
                    ? 2.5
                    : aquSp.id === 'acamptonectes'
                      ? 1.4
                      : aquSp.id === 'umoonasaurus'
                      ? 0.78
                      : aquSp.id === 'eromanga_ammonite' ||
                          aquSp.id === 'eromanga_belemnite' ||
                          aquSp.id === 'chimbuites_ammonite' ||
                          aquSp.id === 'turonian_ammonite' ||
                          aquSp.id === 'miria_ammonite' ||
                          aquSp.id === 'png_belemnite' ||
                          aquSp.id === 'png_shelf_fish' ||
                          aquSp.id === 'radiolarian_bloom' ||
                          aquSp.id === 'coccolithophore_bloom' ||
                          aquSp.id === 'foraminifera_cluster' ||
                          aquSp.id === 'diatom_silicoflagellate'
                        ? 1.05
                        : aquSp.id === 'holaster_urchin' ||
                            aquSp.id === 'lamellibranch_bivalve' ||
                            aquSp.id === 'inoceramus_clam' ||
                            aquSp.id === 'rudist_bivalve' ||
                            aquSp.id === 'hoploparia_lobster'
                          ? 0.52
                          : aquSp.id === 'koolasuchus'
                            ? 0.92
                            : hasShallowAqu
                              ? 0.58
                              : 0.88;
          const minC =
            aquSp.id === 'acrophyseter'
              ? 2.5
              : aquSp.id === 'kronosaurus'
                ? 3.3
                : aquSp.id === 'kaikaifilu' || aquSp.id === 'moanasaurus'
                  ? 2.25
                  : aquSp.id === 'platypterygius'
                    ? 2.7
                    : aquSp.id === 'acamptonectes'
                      ? 1.75
                      : aquSp.id === 'umoonasaurus'
                      ? 1.05
                      : aquSp.id === 'eromanga_ammonite' ||
                          aquSp.id === 'eromanga_belemnite' ||
                          aquSp.id === 'chimbuites_ammonite' ||
                          aquSp.id === 'turonian_ammonite' ||
                          aquSp.id === 'miria_ammonite' ||
                          aquSp.id === 'png_belemnite' ||
                          aquSp.id === 'png_shelf_fish' ||
                          aquSp.id === 'radiolarian_bloom' ||
                          aquSp.id === 'coccolithophore_bloom' ||
                          aquSp.id === 'foraminifera_cluster' ||
                          aquSp.id === 'diatom_silicoflagellate'
                        ? 1.2
                        : aquSp.id === 'holaster_urchin' ||
                            aquSp.id === 'lamellibranch_bivalve' ||
                            aquSp.id === 'inoceramus_clam' ||
                            aquSp.id === 'rudist_bivalve' ||
                            aquSp.id === 'hoploparia_lobster'
                          ? 0.72
                          : aquSp.id === 'koolasuchus'
                            ? 1.25
                            : hasShallowAqu
                              ? 0.85
                              : 1.15;
          const waterPt = AquaticBoundaryAI.findStrictDeepWaterPoint(sx, sz, 150, minD, minC);
          if (waterPt) this.spawnCreatureAt(aquSp, waterPt.x, waterPt.z);
        }
      }
      return;
    } else if (isKemKem && kemZone) {
      const countById = (id: string) =>
        Array.from(this.spawnedCreatures.values()).filter((c) => c.state.species.id === id).length;

      // Ensure Kem Kem aquatic guild (Onchopristis, Aegisuchus, Elosuchus, Axelrodichthys, Neoceratodus) inhabits braided channels
      const kemAquaticRoll = Math.random();
      if (kemAquaticRoll < 0.38) {
        const aquCandidates = [
          { id: 'onchopristis', cap: 3, minD: 0.92, minC: 1.15 },
          { id: 'aegisuchus', cap: 2, minD: 0.95, minC: 1.25 },
          { id: 'elosuchus', cap: 2, minD: 0.85, minC: 1.1 },
          { id: 'axelrodichthys', cap: 2, minD: 1.05, minC: 1.25 },
          { id: 'neoceratodus', cap: 3, minD: 0.65, minC: 0.95 },
        ].filter((c) => countById(c.id) < c.cap);
        if (aquCandidates.length > 0) {
          const pick = aquCandidates[Math.floor(Math.random() * aquCandidates.length)];
          const sp = SPECIES_CATALOG.find((s) => s.id === pick.id);
          const ch = AquaticBoundaryAI.findStrictDeepWaterPoint(sx, sz, 150, pick.minD, pick.minC);
          if (sp && ch) {
            this.spawnCreatureAt(sp, ch.x, ch.z);
            return;
          }
        }
      }

      const kemAllowedIds: Record<typeof kemZone, Set<string>> = {
        taouz_oasis_flats: new Set(['rebbachisaurus', 'spinosaurus', 'deltadromeus', 'hamadasuchus', 'alanqa', 'siroccopteryx']),
        gara_sbaa_delta: new Set(['spinosaurus', 'rebbachisaurus', 'hamadasuchus', 'deltadromeus', 'alanqa', 'siroccopteryx']),
        hamada_red_cliffs: new Set(['carcharodontosaurus', 'deltadromeus', 'hamadasuchus', 'alanqa', 'siroccopteryx']),
        tethys_delta_mouth: new Set(['spinosaurus', 'hamadasuchus', 'alanqa', 'siroccopteryx']),
      };
      const caps: Record<string, number> = {
        spinosaurus: 2,
        carcharodontosaurus: 2,
        deltadromeus: 3,
        hamadasuchus: 3,
        alanqa: 2,
        siroccopteryx: 2,
        rebbachisaurus: 5,
      };
      const allowed = kemAllowedIds[kemZone];
      candidateSpecies = SPECIES_CATALOG.filter(
        (s) => s.regionId === 'kem_kem' && s.habitat !== 'aquatic' && allowed.has(s.id) && countById(s.id) < (caps[s.id] ?? 3)
      );
    } else if (isPaleoDem) {
      const countById = (id: string) =>
        Array.from(this.spawnedCreatures.values()).filter((c) => c.state.species.id === id).length;

      const statePool =
        region === 'eromanga_winton'
          ? this.getEromangaStateSpeciesPool(sx, sz)
          : region === 'zealandia'
            ? this.getZealandiaSliceSpeciesPool()
            : null;
      const spContAqu =
        region === 'eromanga_winton' ? classifyUnifiedContinentRegion(sx, sz) : 'australia_png';
      const aquSourceCatalog =
        region === 'eromanga_winton' && spContAqu !== 'australia_png'
          ? SPECIES_CATALOG
          : nativeCatalog;
      const aquNative = aquSourceCatalog.filter(
        (s) => s.habitat === 'aquatic' && (!statePool || statePool.has(s.id))
      );
      if (
        aquNative.length > 0 &&
        (nativeCatalog.every((s) => s.habitat === 'aquatic') ||
          (spContAqu === 'canadian_shield_manitoba'
            ? Math.random() < 0.78
            : region === 'zealandia'
              ? Math.random() < 0.72
              : Math.random() < 0.35))
      ) {
        const aquSp = aquNative[Math.floor(Math.random() * aquNative.length)];
        const maxAquCap =
          aquSp.id === 'kronosaurus'
            ? 2
            : aquSp.id === 'brookvalia'
              ? 7
              : aquSp.id === 'gosfordia' || aquSp.id === 'paracyclotosaurus'
                ? 3
                : aquSp.id === 'platypterygius'
                  ? 4
                  : aquSp.id === 'umoonasaurus' ||
                      aquSp.id === 'eromanga_ammonite' ||
                      aquSp.id === 'eromanga_belemnite' ||
                      aquSp.id === 'miria_ammonite' ||
                      aquSp.id === 'png_belemnite' ||
                      aquSp.id === 'inoceramus_clam' ||
                      aquSp.id === 'rudist_bivalve' ||
                      aquSp.id === 'hoploparia_lobster' ||
                      aquSp.id === 'coccolithophore_bloom'
                    ? 6
                    : 5;
        if (countById(aquSp.id) < maxAquCap) {
          const minD =
            aquSp.id === 'acrophyseter'
              ? 1.8
              : aquSp.id === 'kronosaurus'
                ? 3.1
                : aquSp.id === 'moanasaurus' || aquSp.id === 'kaikaifilu'
                  ? 1.65
                  : aquSp.id === 'platypterygius'
                    ? 2.5
                    : aquSp.id === 'acamptonectes'
                      ? 1.4
                      : aquSp.id === 'taniwhasaurus'
                      ? 1.2
                      : aquSp.id === 'alexandronectes'
                        ? 1.05
                        : aquSp.id === 'umoonasaurus'
                          ? 0.78
                          : aquSp.id === 'eromanga_ammonite' ||
                              aquSp.id === 'eromanga_belemnite' ||
                              aquSp.id === 'chimbuites_ammonite' ||
                              aquSp.id === 'turonian_ammonite' ||
                              aquSp.id === 'miria_ammonite' ||
                              aquSp.id === 'png_belemnite' ||
                              aquSp.id === 'png_shelf_fish' ||
                              aquSp.id === 'radiolarian_bloom' ||
                              aquSp.id === 'coccolithophore_bloom' ||
                              aquSp.id === 'foraminifera_cluster' ||
                              aquSp.id === 'diatom_silicoflagellate'
                            ? 1.05
                            : aquSp.id === 'holaster_urchin' ||
                                aquSp.id === 'lamellibranch_bivalve' ||
                                aquSp.id === 'inoceramus_clam' ||
                                aquSp.id === 'rudist_bivalve' ||
                                aquSp.id === 'hoploparia_lobster'
                              ? 0.52
                              : aquSp.id === 'brookvalia' || aquSp.id === 'gosfordia'
                                ? 0.45
                                : aquSp.id === 'paracyclotosaurus'
                                  ? 0.55
                                  : aquSp.id === 'koolasuchus'
                                    ? 0.92
                                    : hasShallowAqu
                                      ? 0.58
                                      : 0.88;
          const minC =
            aquSp.id === 'acrophyseter'
              ? 2.5
              : aquSp.id === 'kronosaurus'
                ? 3.3
                : aquSp.id === 'moanasaurus' || aquSp.id === 'kaikaifilu'
                  ? 2.25
                  : aquSp.id === 'platypterygius'
                    ? 2.7
                    : aquSp.id === 'acamptonectes'
                      ? 1.75
                      : aquSp.id === 'taniwhasaurus'
                      ? 1.65
                      : aquSp.id === 'alexandronectes'
                        ? 1.5
                        : aquSp.id === 'umoonasaurus'
                          ? 1.05
                          : aquSp.id === 'eromanga_ammonite' ||
                              aquSp.id === 'eromanga_belemnite' ||
                              aquSp.id === 'chimbuites_ammonite' ||
                              aquSp.id === 'turonian_ammonite' ||
                              aquSp.id === 'miria_ammonite' ||
                              aquSp.id === 'png_belemnite' ||
                              aquSp.id === 'png_shelf_fish' ||
                              aquSp.id === 'radiolarian_bloom' ||
                              aquSp.id === 'coccolithophore_bloom' ||
                              aquSp.id === 'foraminifera_cluster' ||
                              aquSp.id === 'diatom_silicoflagellate'
                            ? 1.2
                            : aquSp.id === 'holaster_urchin' ||
                                aquSp.id === 'lamellibranch_bivalve' ||
                                aquSp.id === 'inoceramus_clam' ||
                                aquSp.id === 'rudist_bivalve' ||
                                aquSp.id === 'hoploparia_lobster'
                              ? 0.72
                              : aquSp.id === 'brookvalia' || aquSp.id === 'gosfordia'
                                ? 0.68
                                : aquSp.id === 'paracyclotosaurus'
                                  ? 0.78
                                  : aquSp.id === 'koolasuchus'
                                    ? 1.25
                                    : hasShallowAqu
                                      ? 0.85
                                      : 1.15;
          const waterPt = AquaticBoundaryAI.findStrictDeepWaterPoint(sx, sz, 160, minD, minC);
          if (waterPt) {
            this.spawnCreatureAt(aquSp, waterPt.x, waterPt.z);
            return;
          }
        }
      }

      const laramidiaPool =
        region === 'laramidia_cedar_mountain'
          ? new Set(getActiveLaramidiaSliceSpec().nativeSpeciesIds)
          : null;
      const curLaramidiaSlice = getLaramidiaSlice();
      const spContinent =
        region === 'eromanga_winton' ? classifyUnifiedContinentRegion(sx, sz) : 'australia_png';
      const isSpecialIsland =
        spContinent === 'obsidian_caldera' ||
        spContinent === 'redstone_plateau' ||
        spContinent === 'canadian_shield_manitoba';
      const isOuterContinent = region === 'eromanga_winton' && spContinent !== 'australia_png';
      const sourceCatalog = isOuterContinent ? SPECIES_CATALOG : nativeCatalog;
      if (region === 'suncarved_canyons') {
        // Carnivore-heavy (~68% carnivores/predators, ~20% titanosaurs, ~12% rare birds/mammals/anurognathus)
        const suncarvedWeights: Array<{ id: string; weight: number; cap: number }> = [
          { id: 'allosaurus', weight: 12, cap: 2 },
          { id: 'aerosteon', weight: 12, cap: 2 },
          { id: 'alpkarakush', weight: 12, cap: 2 },
          { id: 'appalachiosaurus', weight: 11, cap: 2 },
          { id: 'dentaneosuchus', weight: 10, cap: 2 },
          { id: 'dzungarisuchus', weight: 10, cap: 2 },
          { id: 'caipirasuchus', weight: 10, cap: 2 },
          { id: 'arambourgiania', weight: 8, cap: 2 },
          { id: 'ceoptera', weight: 8, cap: 2 },
          { id: 'aegyptosaurus', weight: 20, cap: 4 },
          { id: 'protoischnurus_axelrodorum', weight: 4, cap: 2 },
          { id: 'catenoleimus', weight: 3, cap: 1 },
          { id: 'elbretornis', weight: 3, cap: 1 },
          { id: 'agilodocodon', weight: 2, cap: 1 },
          { id: 'borealestes', weight: 2, cap: 1 },
          { id: 'anurognathus', weight: 2, cap: 1 },
        ];
        const expandedPool: Species[] = [];
        for (const entry of suncarvedWeights) {
          if (countById(entry.id) >= entry.cap) continue;
          const spObj = SPECIES_CATALOG.find((s) => s.id === entry.id);
          if (!spObj) continue;
          for (let w = 0; w < entry.weight; w++) expandedPool.push(spObj);
        }
        candidateSpecies = expandedPool;
      } else if (this.spawnMode === 'random_mix') {
        const zoneEra = this.getEffectiveZoneEraCategory(region, sx, sz);
        candidateSpecies = SPECIES_CATALOG.filter((s) => {
          if (s.habitat === 'aquatic') return false;
          if (s.rigTemplate === 'prehistoric_insect') return false;
          if (!this.isScannedSpeciesEraCompatible(s, zoneEra)) return false;
          const cap = isSauropodSpecies(s) ? 5 : 4;
          return countById(s.id) < cap;
        });
      } else {
        candidateSpecies = sourceCatalog.filter((s) => {
          if (s.habitat === 'aquatic') return false;
          if (s.rigTemplate === 'prehistoric_insect') return false;
          if (statePool && !statePool.has(s.id)) return false;
          if (laramidiaPool && !laramidiaPool.has(s.id)) return false;
          if (!validateCretaceousSectorSpawn(s, region, curLaramidiaSlice, sx, sz)) return false;
          // Reflect Zealandia's scarce terrestrial dinosaur record with low caps on island dinosaurs
          const cap =
            s.rigTemplate === 'prehistoric_arachnid'
              ? 3
              : s.id === 'nz_ankylosaur'
                ? 1
                : s.id === 'mangahouanga_ornithopod' || s.id === 'mangahouanga_pterosaur'
                  ? 2
                  : isSpecialIsland
                    ? 3
                    : isSauropodSpecies(s)
                      ? 5
                      : s.rigTemplate === 'cynodont_mammaliaform' || s.rigTemplate === 'gondwanan_mammal'
                        ? 4
                        : 4;
          return countById(s.id) < cap;
        });
      }
    } else if (isIceAge && iceZone) {
      const iceAllowedIds: Record<typeof iceZone, Set<string>> = {
        laurentide_glacier: new Set(['woolly_mammoth', 'helmeted_muskox', 'short_faced_bear']),
        wallys_beach_flats: new Set(['woolly_mammoth', 'ice_age_horse', 'western_camel', 'bison_antiquus', 'homotherium']),
        mammoth_steppe: new Set(['woolly_mammoth', 'bison_antiquus', 'ice_age_horse', 'western_camel', 'homotherium']),
        boreal_kettle_ponds: new Set(['helmeted_muskox', 'short_faced_bear', 'woolly_mammoth', 'homotherium']),
      };
      const allowed = iceAllowedIds[iceZone];
      candidateSpecies = SPECIES_CATALOG.filter(
        (s) => s.regionId === 'pleistocene_ice_age' && allowed.has(s.id)
      );
    } else if (isCutler && permEra) {
      const eraAllowedIds: Record<typeof permEra, Set<string>> = {
        honaker_trail: new Set(['arthropleura', 'eryops', 'diplocaulus', 'seymouria', 'halgaito_bolosaurid']),
        halgaito: new Set(['eryops', 'diadectes', 'seymouria', 'edaphosaurus', 'sphenacodon', 'halgaito_bolosaurid']),
        cedar_mesa: new Set(['edaphosaurus', 'diadectes', 'seymouria', 'dimetrodon', 'sphenacodon']),
        organ_rock: new Set(['dimetrodon', 'sphenacodon', 'seymouria', 'diadectes', 'edaphosaurus']),
        kaibab_white_rim: new Set(['dimetrodon', 'seymouria']),
        pangaean_bayou: new Set(['eryops', 'arthropleura', 'seymouria']),
        end_permian_252:
          sample.elevationASL >= 1714.0
            ? new Set(['seymouria', 'adelobasileus'])
            : new Set(['seymouria']),
        moenkopi_triassic: new Set(['arizonasaurus', 'seymouria', 'adelobasileus']),
      };
      const allowed = eraAllowedIds[permEra];
      candidateSpecies = SPECIES_CATALOG.filter(
        (s) => s.habitat !== 'aquatic' && s.rigTemplate !== 'prehistoric_insect' && allowed.has(s.id)
      );
      // Cap Halgaito Bolosaurid micro-reptiles cleanly
      const activeBolosaurids = Array.from(this.spawnedCreatures.values()).filter(
        (c) => c.state.species.rigTemplate === 'parareptile_micro'
      ).length;
      if (activeBolosaurids >= 5) {
        candidateSpecies = candidateSpecies.filter((s) => s.rigTemplate !== 'parareptile_micro');
      }
      // Keep 252 Ma Boundary Ridge & 245 Ma Moenkopi sparse and eerie
      if ((permEra === 'end_permian_252' || permEra === 'moenkopi_triassic') && Math.random() > 0.48) {
        return;
      }
    } else if (albertaEra) {
      const selectedAlbertaHorizon = getActiveAlbertaHorizon();
      const selectedHorizonSet = new Set(ALBERTA_HORIZONS_BY_ID[selectedAlbertaHorizon].speciesRoster);
      const allowed = isPostImpactKpg
        ? new Set(['adelobasileus', 'parectypodus', 'multituberculate'])
        : albertaEra === 'clearwater'
          ? new Set(['borealopelta', 'tromerosaurus', 'saurornitholestes', 'ornithomimus', 'adelobasileus'])
          : selectedHorizonSet;
      candidateSpecies = SPECIES_CATALOG.filter(
        (s) => s.habitat !== 'aquatic' && s.rigTemplate !== 'prehistoric_insect' && allowed.has(s.id)
      );
      if ((albertaEra === 'scollard_kpg' || selectedAlbertaHorizon === 'scollard_kpg') && Math.random() > 0.58) {
        return;
      }
    } else {
      candidateSpecies = SPECIES_CATALOG.filter(
        (s) =>
          s.habitat !== 'aquatic' &&
          s.rigTemplate !== 'prehistoric_insect' &&
          s.drumhellerNative &&
          s.regionId !== 'cutler_permian' &&
          s.era !== 'permian'
      );
    }

    // Multi-region decoupled spawning for scanned Field Guide species across matching terrestrial biomes
    if (surfaceMeta.medium !== 'OCEAN' && sample.y >= surfaceMeta.waterY + 0.45 && sample.slope <= 0.45) {
      const scannedLandPool = this.getCompatibleMultiRegionScannedSpecies(
        region,
        sx,
        sz,
        surfaceMeta.medium,
        sample.y,
        surfaceMeta.waterY,
        sample.slope,
        isPostImpactKpg || permEra === 'end_permian_252'
      );
      if (scannedLandPool.length > 0 && (candidateSpecies.length === 0 || Math.random() < 0.32)) {
        const pickedLand = scannedLandPool[Math.floor(Math.random() * scannedLandPool.length)];
        const slotsLeft = this.maxCreatures - this.spawnedCreatures.size;
        if (this.spawnRandomScannedParty(pickedLand, sx, sz, slotsLeft)) {
          return;
        }
      }
    }

    if (candidateSpecies.length === 0) {
      this.tryAttemptUniversalRandomSpawn(playerPos);
      return;
    }

    // Multi-biome coastal eligibility for Campylognathoides on coastal cliffs, beaches, wetlands, floodplains & island margins
    if (
      surfaceMeta.medium !== 'OCEAN' &&
      CAMPYLOGNATHOIDES_COASTAL_WHITELIST_REGIONS.has(region) &&
      CoastalFlightNetwork.isCoastalBiomeOrMargin(sx, sz, region)
    ) {
      const campy = SPECIES_CATALOG.find((s) => s.id === 'campylognathoides');
      const activeCampy = Array.from(this.spawnedCreatures.values()).filter(
        (c) => c.state.species.id === 'campylognathoides'
      ).length;
      if (campy && activeCampy < 4 && !candidateSpecies.some((c) => c.id === 'campylognathoides')) {
        candidateSpecies.push(campy);
      }
    }

    // Weighted land-biome probability table: strongly prefers native biome fauna (~90%)
    // while allowing rare compatible cross-biome terrestrial visitors (~10%) for organic overlap
    let species = this.pickWeightedTerrestrialOrNativeSpecies(
      candidateSpecies,
      region,
      sx,
      sz,
      surfaceMeta.medium,
      isPostImpactKpg || permEra === 'end_permian_252'
    );

    if (region === 'suncarved_canyons') {
      if (
        (species.id === 'caipirasuchus' || species.id === 'dentaneosuchus' || species.id === 'dzungarisuchus') &&
        Math.hypot(playerPos.x - -140, playerPos.z - 165) < 235
      ) {
        targetSpawnX = -140 + (Math.random() - 0.5) * 32;
        targetSpawnZ = 165 + (Math.random() - 0.5) * 32;
      } else if (
        (species.id === 'catenoleimus' || species.id === 'elbretornis') &&
        Math.hypot(playerPos.x - 215, playerPos.z - 195) < 250
      ) {
        targetSpawnX = 215 + (Math.random() - 0.5) * 28;
        targetSpawnZ = 195 + (Math.random() - 0.5) * 28;
      } else if (
        (species.id === 'catenoleimus' || species.id === 'elbretornis') &&
        Math.hypot(playerPos.x - 255, playerPos.z - -205) < 250
      ) {
        targetSpawnX = 255 + (Math.random() - 0.5) * 34;
        targetSpawnZ = -205 + (Math.random() - 0.5) * 34;
      } else if (
        (species.id === 'alpkarakush' || species.id === 'aerosteon') &&
        Math.hypot(playerPos.x - 145, playerPos.z - -185) < 240
      ) {
        targetSpawnX = 145 + (Math.random() - 0.5) * 42;
        targetSpawnZ = -185 + (Math.random() - 0.5) * 42;
      }
    }

    // Prefer spawning Paleocene Champsosaurus near the Recovery Pond if none are active nearby
    if (isPostImpactKpg && species.habitat === 'terrestrial') {
      const activeChampso = Array.from(this.spawnedCreatures.values()).filter(
        (c) => c.state.species.id === 'champsosaurus'
      ).length;
      if (activeChampso < 2 && Math.hypot(playerPos.x - -1445, playerPos.z - -1355) < 190 && Math.random() < 0.28) {
        const champso = SPECIES_CATALOG.find((s) => s.id === 'champsosaurus');
        if (champso) {
          species = champso;
          targetSpawnX = -1445 + (Math.random() - 0.5) * 16;
          targetSpawnZ = -1355 + (Math.random() - 0.5) * 12;
        }
      }
    } else if (albertaEra === 'clearwater' && species.habitat === 'terrestrial') {
      const activeNichollsia = Array.from(this.spawnedCreatures.values()).filter(
        (c) => c.state.species.id === 'nichollsia'
      ).length;
      if (activeNichollsia < 2 && Math.random() < 0.26) {
        const nichollsia = SPECIES_CATALOG.find((s) => s.id === 'nichollsia');
        if (nichollsia) {
          const zCh = THREE.MathUtils.clamp(playerPos.z + (Math.random() - 0.5) * 140, -1860, -1380);
          species = nichollsia;
          targetSpawnX = 278.0 + Math.sin(zCh * 0.0052) * 58.0 + (Math.random() - 0.5) * 14;
          targetSpawnZ = zCh;
        }
      }
    } else if (permEra === 'moenkopi_triassic' && species.habitat === 'terrestrial') {
      const activeEocyclo = Array.from(this.spawnedCreatures.values()).filter(
        (c) => c.state.species.id === 'eocyclotosaurus'
      ).length;
      if (activeEocyclo < 2 && Math.random() < 0.30) {
        const eocyclo = SPECIES_CATALOG.find((s) => s.id === 'eocyclotosaurus');
        if (eocyclo) {
          const pool = MOENKOPI_TIDAL_POOLS[Math.floor(Math.random() * MOENKOPI_TIDAL_POOLS.length)];
          species = eocyclo;
          targetSpawnX = pool.centerX + (Math.random() - 0.5) * 14;
          targetSpawnZ = pool.centerZ + (Math.random() - 0.5) * 12;
        }
      }
    } else if (permEra === 'pangaean_bayou' && species.habitat === 'terrestrial') {
      const activeBage = Array.from(this.spawnedCreatures.values()).filter(
        (c) => c.state.species.id === 'bageherpeton'
      ).length;
      const activeBranchio = Array.from(this.spawnedCreatures.values()).filter(
        (c) => c.state.species.id === 'branchiosaurus'
      ).length;
      if ((activeBage < 3 || activeBranchio < 4) && Math.random() < 0.52) {
        const targetId = activeBage < 2 ? 'bageherpeton' : 'branchiosaurus';
        const bayouSp = SPECIES_CATALOG.find((s) => s.id === targetId);
        if (bayouSp) {
          const tarn = PANGAEAN_BAYOU_TARNS[Math.floor(Math.random() * PANGAEAN_BAYOU_TARNS.length)];
          species = bayouSp;
          targetSpawnX = tarn.centerX + (Math.random() - 0.5) * tarn.radiusX * 0.65;
          targetSpawnZ = tarn.centerZ + (Math.random() - 0.5) * tarn.radiusZ * 0.65;
        }
      }
    }

    // Prefer spawning tiny Adelobasileus & Parectypodus specifically beside ferns, Equisetum, cycads & fallen logs (Lost Basin only)
    if (spec.terrainMode === 'legacy_lost_basin' && species.habitat !== 'aquatic') {
      const activeMicroCount = Array.from(this.spawnedCreatures.values()).filter(
        (c) => c.state.species.rigTemplate === 'cynodont_mammaliaform'
      ).length;
      if (species.rigTemplate === 'cynodont_mammaliaform' && activeMicroCount >= 5) {
        const nonMicro = candidateSpecies.filter((s) => s.rigTemplate !== 'cynodont_mammaliaform');
        if (nonMicro.length > 0) {
          species = nonMicro[Math.floor(Math.random() * nonMicro.length)];
        }
      } else if (
        species.habitat === 'terrestrial' &&
        activeMicroCount < 4 &&
        Math.random() < (isPostImpactKpg ? 0.52 : 0.22)
      ) {
        const microId = isPostImpactKpg && Math.random() < 0.58 ? 'parectypodus' : 'adelobasileus';
        const microSp = SPECIES_CATALOG.find((s) => s.id === microId);
        if (microSp) {
          const log = TreeToppleSystem.findNearestFallenLogPosition(playerPos.x + (Math.random() - 0.5) * 60, playerPos.z + (Math.random() - 0.5) * 60, 32);
          const flora = FloraLifecycleSystem.findNearestUndergrowthCover(
            playerPos.x + (Math.random() - 0.5) * 64,
            playerPos.z + (Math.random() - 0.5) * 64,
            30
          );
          if (log) {
            species = microSp;
            targetSpawnX = log.x + (Math.random() - 0.5) * 1.2;
            targetSpawnZ = log.z + (Math.random() - 0.5) * 1.2;
          } else if (flora) {
            species = microSp;
            targetSpawnX = flora.x + (Math.random() - 0.5) * 0.85;
            targetSpawnZ = flora.z + (Math.random() - 0.5) * 0.85;
          }
        }
      }

      const activeRhamphoCount = Array.from(this.spawnedCreatures.values()).filter(
        (c) => c.state.species.rigTemplate === 'rhamphorhynchid_pterosaur'
      ).length;
      if (species.rigTemplate === 'rhamphorhynchid_pterosaur' && activeRhamphoCount >= 7) {
        const nonRhampho = candidateSpecies.filter((s) => s.rigTemplate !== 'rhamphorhynchid_pterosaur');
        if (nonRhampho.length > 0) {
          species = nonRhampho[Math.floor(Math.random() * nonRhampho.length)];
        }
      } else if (
        albertaEra !== 'scollard_kpg' &&
        (species.rigTemplate === 'rhamphorhynchid_pterosaur' ||
          (activeRhamphoCount < 5 && Math.random() < 0.24))
      ) {
        const bellu = SPECIES_CATALOG.find((s) => s.id === 'bellubrunnus');
        if (bellu) {
          const probeX = playerPos.x + (Math.random() - 0.5) * 140;
          const probeZ = playerPos.z + (Math.random() - 0.5) * 140;
          const skimFlora = FloraLifecycleSystem.findNearestPerchOrSkimFlora(probeX, probeZ, 44, 'skim');
          const riverEval = CustomRiverSystem.evaluateRiverGeometry(probeX, probeZ);
          const dWaterfall = Math.hypot(playerPos.x - CASCADE_PLUNGE_POOL.x, playerPos.z - CASCADE_PLUNGE_POOL.z);
          if (dWaterfall < 185 && Math.random() < 0.32) {
            species = bellu;
            targetSpawnX = CASCADE_PLUNGE_POOL.x + (Math.random() - 0.5) * 16;
            targetSpawnZ = CASCADE_PLUNGE_POOL.z + (Math.random() - 0.5) * 16;
          } else if (skimFlora && Math.random() < 0.45) {
            species = bellu;
            targetSpawnX = skimFlora.x;
            targetSpawnZ = skimFlora.z;
          } else if (riverEval.distToWaterEdge < 65) {
            species = bellu;
            targetSpawnX = riverEval.nearestX;
            targetSpawnZ = riverEval.nearestZ;
          }
        }
      }
    }

    // Spawn cohesive social groups according to species.socialStructure while strictly respecting MAX_ACTIVE_FAUNA_RIGS!
    const slotsLeft = this.maxCreatures - this.spawnedCreatures.size;
    if (slotsLeft <= 0) return;
    const social = getSpeciesSocialStructure(species);
    if (
      species.rigTemplate === 'rhamphorhynchid_pterosaur' ||
      species.rigTemplate === 'archaeopteryx' ||
      species.rigTemplate === 'avian_enantiornithine' ||
      species.id === 'haliskia'
    ) {
      const targetPair = social === 'pair' ? 2 : 3;
      const flockCount = Math.min(slotsLeft, targetPair);
      if (flockCount >= 2) {
        this.spawnBellubrunnusFlock(species, targetSpawnX, targetSpawnZ, flockCount);
      } else {
        this.spawnCreatureAt(species, targetSpawnX, targetSpawnZ);
      }
    } else if (social === 'herd' && slotsLeft >= 2) {
      // HERD (3–5, clamped by remaining rig cap) with 1–2 juveniles
      const herdSize = Math.min(slotsLeft, 3 + Math.floor(Math.random() * 3));
      const juvCount = herdSize >= 4 ? (Math.random() < 0.5 ? 2 : 1) : herdSize >= 3 ? 1 : 0;
      this.spawnHerd(species, targetSpawnX, targetSpawnZ, herdSize, juvCount);
    } else if (social === 'pack' && slotsLeft >= 2) {
      // PACK (2–4 agile pack hunters sharing a coordinated herdId/packId, clamped by remaining rig cap)
      const packSize = Math.min(slotsLeft, 2 + Math.floor(Math.random() * 3));
      this.spawnHerd(species, targetSpawnX, targetSpawnZ, packSize, 0);
    } else if (social === 'pair' && slotsLeft >= 2 && species.habitat === 'terrestrial') {
      // PAIR (2 bonded territorial/armored/swamp/avian mates, clamped by remaining rig cap)
      this.spawnHerd(species, targetSpawnX, targetSpawnZ, 2, 0);
    } else {
      // SOLITARY (1) or last slot remaining
      this.spawnCreatureAt(species, targetSpawnX, targetSpawnZ);
    }
  }

  public spawnBellubrunnusFlock(
    species: Species,
    centerX: number,
    centerZ: number,
    flockSize = 3,
    opts?: { allowMultiRegionScanned?: boolean; allowUniversalRoam?: boolean }
  ) {
    const count = THREE.MathUtils.clamp(flockSize, 2, 4);
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + Math.random() * 0.6;
      const rad = i === 0 ? 0 : 3.2 + Math.random() * 2.8;
      this.spawnCreatureAt(species, centerX + Math.cos(ang) * rad, centerZ + Math.sin(ang) * rad, opts);
    }
  }

  /**
   * Finds a de-overlapped spawn position satisfying:
   * 1. Clear radius >= 22m from Crash Plane origin (0, 0)
   * 2. Separation >= minSeparation (>= 7.0m) from all active dinosaurs
   * 3. Clear of static colliders (hoodoos, boulders, trees, plane wreckage)
   */
  public findDeOverlappedSpawnPoint(
    initX: number,
    initZ: number,
    species: Species,
    minSeparation = 7.0
  ): { x: number; y: number; z: number } | null {
    const isMicro =
      species.rigTemplate === 'cynodont_mammaliaform' ||
      species.rigTemplate === 'gondwanan_mammal' ||
      species.rigTemplate === 'parareptile_micro';
    const isRhampho =
      species.rigTemplate === 'rhamphorhynchid_pterosaur' ||
      species.rigTemplate === 'archaeopteryx' ||
      species.rigTemplate === 'avian_enantiornithine' ||
      species.id === 'haliskia' ||
      species.id === 'altmuehlopterus' ||
      species.id === 'anhanguera';
    const skimAltOffset = species.id === 'haliskia' || species.id === 'anhanguera' ? 5.0 : 3.8;
    let pos = CreatureAI.findSafeSpawnPosition(initX, initZ, species, 42);
    if (!pos && species.habitat !== 'aquatic') {
      const dem = RealTerrainDEM.sampleTerrain(initX, initZ);
      const effW = AquaticBoundaryAI.getEffectiveWaterLevelAt(initX, initZ);
      pos = {
        x: initX,
        y: isRhampho ? Math.max(dem.y, effW) + skimAltOffset : dem.y,
        z: initZ,
      };
    }
    if (!pos) return null;

    const ringOffsets = [
      { dx: 0, dz: 0 },
      { dx: 7.5, dz: 0 },
      { dx: -7.5, dz: 0 },
      { dx: 0, dz: 7.5 },
      { dx: 0, dz: -7.5 },
      { dx: 8.5, dz: 8.5 },
      { dx: -8.5, dz: 8.5 },
      { dx: 8.5, dz: -8.5 },
      { dx: -8.5, dz: -8.5 },
      { dx: 15.0, dz: 0 },
      { dx: -15.0, dz: 0 },
      { dx: 0, dz: 15.0 },
      { dx: 0, dz: -15.0 },
      { dx: 16.0, dz: 14.0 },
      { dx: -16.0, dz: 14.0 },
      { dx: 14.0, dz: -16.0 },
      { dx: -14.0, dz: -16.0 },
    ];

    const active = Array.from(this.spawnedCreatures.values());
    const minSep = isMicro ? 2.5 : isRhampho ? 3.0 : minSeparation;
    const minSepSq = minSep * minSep;
    const CRASH_CLEAR_RADIUS = 22.0;
    const CRASH_CLEAR_SQ = CRASH_CLEAR_RADIUS * CRASH_CLEAR_RADIUS;

    for (const offset of ringOffsets) {
      const testX = pos.x + offset.dx;
      const testZ = pos.z + offset.dz;

      // Terrestrial creatures must NEVER spawn inside the crash plane 22m safe zone
      if (species.habitat !== 'aquatic' && testX * testX + testZ * testZ < CRASH_CLEAR_SQ) {
        continue;
      }

      // Check static collisions (micro-fauna can shelter right next to cycad/tree bases & logs!)
      if (!isRhampho && CollisionSystem.isSpotOverlappingStatic(testX, testZ, isMicro ? 0.35 : 2.5)) {
        continue;
      }

      // Check separation from all active creatures (at least 7m for dinosaurs, 2.5m-3m for micro-fauna/flocks)
      let hasCreatureConflict = false;
      for (let i = 0; i < active.length; i++) {
        const otherPos = active[i].state.position;
        const ddx = testX - otherPos.x;
        const ddz = testZ - otherPos.z;
        if (ddx * ddx + ddz * ddz < minSepSq) {
          hasCreatureConflict = true;
          break;
        }
      }
      if (hasCreatureConflict) continue;

      // Verify terrain walkable slope and dry elevation above local flood waterline
      const sample = RealTerrainDEM.sampleTerrain(testX, testZ);
      const effWaterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(testX, testZ);
      if (species.habitat === 'terrestrial') {
        const surf = AquaticBoundaryAI.classifySurfaceMedium(testX, testZ);
        if (surf.medium === 'OCEAN') continue;
        if (sample.normalY < (isMicro ? 0.55 : 0.72)) continue;
        if (sample.y < effWaterY + 0.42) continue;
      }

      const aerialAlt = isRhampho ? Math.max(sample.y, effWaterY) + skimAltOffset : Math.max(sample.y, effWaterY) + 28.0;
      return {
        x: testX,
        y: species.habitat === 'aerial' ? aerialAlt : sample.y,
        z: testZ,
      };
    }

    // Push outside 22m safe zone if candidate was too close to plane
    let fallbackX = pos.x;
    let fallbackZ = pos.z;
    const distSq = fallbackX * fallbackX + fallbackZ * fallbackZ;
    if (species.habitat !== 'aquatic' && distSq < CRASH_CLEAR_SQ) {
      const d = Math.sqrt(distSq) || 1;
      fallbackX = (fallbackX / d) * (CRASH_CLEAR_RADIUS + 4.0);
      fallbackZ = (fallbackZ / d) * (CRASH_CLEAR_RADIUS + 4.0);
    }
    const dem = RealTerrainDEM.sampleTerrain(fallbackX, fallbackZ);
    const effFallbackWaterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(fallbackX, fallbackZ);
    if (species.habitat === 'terrestrial') {
      const fbSurf = AquaticBoundaryAI.classifySurfaceMedium(fallbackX, fallbackZ);
      if (fbSurf.medium === 'OCEAN' || dem.y < effFallbackWaterY + 0.42 || dem.normalY < (isMicro ? 0.55 : 0.72)) {
        return null;
      }
    }
    const fallbackAerialY = isRhampho ? Math.max(dem.y, effFallbackWaterY) + skimAltOffset : Math.max(dem.y, effFallbackWaterY) + 28.0;
    return {
      x: fallbackX,
      y: species.habitat === 'aerial' ? fallbackAerialY : dem.y,
      z: fallbackZ,
    };
  }

  // ==========================================
  // SPAWN COHESIVE SPECIES HERD (3–6 MEMBERS + 1–2 JUVENILES)
  // ==========================================
  public spawnHerd(
    species: Species,
    centerX: number,
    centerZ: number,
    totalCount = 4,
    juvenileCount = 1,
    opts?: { allowMultiRegionScanned?: boolean; allowUniversalRoam?: boolean }
  ) {
    // Keep herd anchor safely outside the 22m crash clearing
    let ax = centerX;
    let az = centerZ;
    if (species.habitat !== 'aquatic' && Math.hypot(ax, az) < 25.0) {
      const d = Math.hypot(ax, az) || 1;
      ax = (ax / d) * 28.0;
      az = (az / d) * 28.0;
    }
    const safeAnchor = this.findDeOverlappedSpawnPoint(ax, az, species, 8.0);
    if (!safeAnchor) return null;

    const count = THREE.MathUtils.clamp(totalCount, 2, 6);
    const maxJuvs = Math.max(0, Math.min(2, count - 2));
    const juvs = juvenileCount <= 0 ? 0 : THREE.MathUtils.clamp(juvenileCount, 1, maxJuvs);
    const adultCount = count - juvs;

    const memberIds: string[] = [];
    for (let i = 0; i < count; i++) {
      const isJuvenile = i >= adultCount;
      const ang = (i / count) * Math.PI * 2 + 0.35;
      const r = i === 0 ? 0 : isJuvenile ? 7.5 + (i - adultCount) * 3.5 : 8.5 + (i % 2) * 4.5;
      const mx = safeAnchor.x + Math.cos(ang) * r;
      const mz = safeAnchor.z + Math.sin(ang) * r;
      const id = this.spawnCreatureAt(species, mx, mz, {
        isJuvenile,
        isHerdLeader: i === 0,
        allowMultiRegionScanned: opts?.allowMultiRegionScanned,
        allowUniversalRoam: opts?.allowUniversalRoam,
      });
      if (id) {
        memberIds.push(id);
      }
    }
    if (memberIds.length === 0) return null;

    const herd = this.herdManager.createHerd(
      species,
      memberIds[0],
      memberIds,
      safeAnchor.x,
      safeAnchor.z
    );
    for (const mid of memberIds) {
      const entry = this.spawnedCreatures.get(mid);
      if (entry) {
        entry.state.herdId = herd.id;
      }
    }
    return herd;
  }

  // ==========================================
  // SPAWN EXACT SPECIES AT WALKABLE TARGET SPOT (ADULT OR 0.45x JUVENILE)
  // ==========================================
  private getZealandiaSliceSpeciesPool(): Set<string> {
    const zSlice = getZealandiaSlice();
    if (zSlice === 'nc_submerged_75ma') {
      // Northern Zealandia (~75 Ma Submerged): 100% open ocean, ZERO land, ZERO dinosaurs — deep pelagic ammonites & fish only
      return new Set(['eromanga_ammonite']);
    }
    if (zSlice === 'nc_reemergence_30ma') {
      // Northern Zealandia (~35–20 Ma Uplift): STRICT ZERO dinosaurs & ZERO Cretaceous marine reptiles (only buzzing forest insect swarms!)
      return new Set();
    }
    // Zealandia: New Zealand Shelf (85–66 Ma): Dominant marine reptiles + rare low-island dinosaurs & pterosaurs
    return new Set([
      'taniwhasaurus',
      'moanasaurus',
      'alexandronectes',
      'eromanga_ammonite',
      'mangahouanga_pterosaur',
      'nz_ankylosaur',
      'mangahouanga_ornithopod',
    ]);
  }

  public spawnCreatureAt(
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
      allowMultiRegionScanned?: boolean;
      allowUniversalRoam?: boolean;
    }
  ): string {
    // Strict Zero-Crash Active Rig Cap (MAX_ACTIVE_FAUNA_RIGS = 20):
    // Recycle any distant creature (> 145m from spawn point) before allocating a new rig.
    if (this.spawnedCreatures.size >= SmartSpawner.MAX_ACTIVE_FAUNA_RIGS) {
      let furthestId: string | null = null;
      let furthestDist = 145;
      for (const [cid, entry] of this.spawnedCreatures.entries()) {
        if (entry.state.isSanctuaryResident || entry.state.isTamed || entry.state.behavior === 'tranquilized') continue;
        const d = Math.hypot(entry.state.position.x - x, entry.state.position.z - z);
        if (d > furthestDist) {
          furthestDist = d;
          furthestId = cid;
        }
      }
      if (furthestId) {
        const furthestEntry = this.spawnedCreatures.get(furthestId);
        if (furthestEntry && this.shouldDecoupleFlyerWhenDistant(furthestEntry.state)) {
          this.demoteFlyerToDistant(furthestId);
        } else {
          this.despawnCreature(furthestId);
        }
      } else {
        return '';
      }
    }
    const activeReg = getActiveRegion();
    const isUniversalRoam = Boolean(opts?.allowUniversalRoam && UNIVERSAL_RANDOM_11_IDS.has(species.id));
    if (!isUniversalRoam) {
      // Strict Cretaceous Universe Era + Continent Purity Guard:
      // Multi-region decoupled Field Guide scans bypass single-locality lock while preserving era & strict habitat purity.
      if (opts?.allowMultiRegionScanned) {
        const zoneEra = this.getEffectiveZoneEraCategory(activeReg, x, z);
        if (!this.isScannedSpeciesEraCompatible(species, zoneEra)) {
          return '';
        }
      } else if (!validateCretaceousSectorSpawn(species, activeReg, getLaramidiaSlice(), x, z)) {
        return '';
      }
      const isAuHeartland =
        activeReg === 'eromanga_winton' &&
        classifyUnifiedContinentRegion(x, z) === 'australia_png';
      // Strict paleontological guard: NEVER spawn dinosaurs inside Tasmania's polar forest corridor
      if (isAuHeartland && classifyEromangaState(x, z) === 'tas') {
        return '';
      }
      // Strict paleontological guard: NEVER spawn terrestrial dinosaurs inside Papua New Guinea's submerged northern shelf
      if (
        isAuHeartland &&
        classifyEromangaState(x, z) === 'png' &&
        species.habitat !== 'aquatic'
      ) {
        return '';
      }
      // Strict paleontological guard: NEVER spawn dinosaurs (or Cretaceous marine reptiles) in New Caledonia ~75 Ma submerged or ~35–20 Ma re-emergence!
      if (activeReg === 'zealandia') {
        const zSlice = getZealandiaSlice();
        if (zSlice === 'nc_reemergence_30ma') {
          return '';
        }
        if (zSlice === 'nc_submerged_75ma' && !species.id.includes('ammonite')) {
          return '';
        }
      }
      // Strict paleontological guard: Solomon Islands Cretaceous was 100% submerged pelagic marine (ZERO dinosaurs or terrestrial animals!)
      if (activeReg === 'solomon_islands' && species.habitat !== 'aquatic') {
        return '';
      }
    }
    const candidate = this.findDeOverlappedSpawnPoint(x, z, species, opts?.isJuvenile ? 5.5 : 7.0);
    if (!candidate) {
      if (species.habitat === 'aquatic') return '';
      if (species.habitat === 'terrestrial') {
        const isMicroSpecies = species.lengthMeters <= 1.25;
        const fbSurf = AquaticBoundaryAI.classifySurfaceMedium(x, z);
        if (fbSurf.medium === 'OCEAN' || fbSurf.terrainY < fbSurf.waterY + 0.42 || fbSurf.slope > (isMicroSpecies ? 0.45 : 0.28)) {
          return '';
        }
      }
    }
    const isRhampho =
      species.rigTemplate === 'rhamphorhynchid_pterosaur' ||
      species.rigTemplate === 'archaeopteryx' ||
      species.rigTemplate === 'avian_enantiornithine' ||
      species.id === 'haliskia' ||
      species.id === 'altmuehlopterus' ||
      species.id === 'anhanguera';
    const spawnX = candidate ? candidate.x : x;
    const spawnZ = candidate ? candidate.z : z;
    // Hard medium enforcement: strictly marine/aquatic creatures must spawn in 'OCEAN' medium; terrestrial strictly on dry land
    if (species.habitat === 'aquatic' && !SEMI_AQUATIC_SHORELINE_IDS.has(species.id)) {
      if (!AquaticBoundaryAI.isStrictOceanMedium(spawnX, spawnZ, 0.45, 0.65)) {
        return '';
      }
      if (opts?.allowMultiRegionScanned && !this.isMarineSeawayWaterAt(activeReg, spawnX, spawnZ)) {
        return '';
      }
    }
    if (species.habitat === 'terrestrial') {
      const isMicroSpecies = species.lengthMeters <= 1.25;
      const spawnSurf = AquaticBoundaryAI.classifySurfaceMedium(spawnX, spawnZ);
      if (spawnSurf.medium === 'OCEAN' || spawnSurf.terrainY < spawnSurf.waterY + 0.42 || spawnSurf.slope > (isMicroSpecies ? 0.45 : 0.28)) {
        return '';
      }
    }
    const rawFallbackDemY = RealTerrainDEM.sampleTerrain(x, z).y;
    const effSpawnWaterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(spawnX, spawnZ);
    const spawnY = candidate
      ? candidate.y
      : isRhampho
        ? Math.max(rawFallbackDemY, effSpawnWaterY) + (species.id === 'haliskia' || species.id === 'anhanguera' ? 5.0 : 3.8)
        : Math.max(rawFallbackDemY, effSpawnWaterY) + (species.habitat === 'aerial' ? 28.0 : 0);

    const id = (this.nextCreatureId++).toString();
    if (opts?.allowMultiRegionScanned) {
      this.multiRegionSpawnIds.add(id);
    }
    if (isUniversalRoam) {
      this.universalRoamSpawnIds.add(id);
    }
    const isJuvenile = !!opts?.isJuvenile;
    const initialHeading = opts?.rotationY ?? Math.random() * Math.PI * 2;
    const rig = BlockbenchPBRFactory.createRig(species, isJuvenile);
    rig.rootGroup.rotation.order = 'YXZ';
    rig.rootGroup.position.set(spawnX, spawnY, spawnZ);
    rig.rootGroup.rotation.y = initialHeading;

    if (isJuvenile) {
      // 0.45x juvenile scale with slightly larger cute head & eyes!
      rig.rootGroup.scale.multiplyScalar(0.45);
      const headBone = rig.bones.get('head');
      if (headBone) {
        // Scale child meshes inside head bone so CreatureAnimator bone-scale damping never shrinks it!
        headBone.group.children.forEach((child) => {
          if (child instanceof THREE.Mesh) {
            child.scale.multiplyScalar(1.26);
          }
        });
      }
    }

    this.scene.add(rig.rootGroup);

    const isMicroGround =
      species.rigTemplate === 'cynodont_mammaliaform' ||
      species.rigTemplate === 'gondwanan_mammal' ||
      species.rigTemplate === 'parareptile_micro';
    const maxHealth = getSpeciesMaxHealth(species, isJuvenile);
    const armorProfile = getSpeciesArmorProfile(species);
    const isAlligatorOnDryBank =
      (species.clade === 'Alligatoridae' || species.id.startsWith('alligator_')) &&
      RealTerrainDEM.getRawHeight(spawnX, spawnZ) > effSpawnWaterY - 0.35;
    const defaultBehavior: CreatureState['behavior'] =
      opts?.behavior ??
      (species.rigTemplate === 'parareptile_micro'
        ? 'forage_insects'
        : species.rigTemplate === 'cynodont_mammaliaform' || species.rigTemplate === 'gondwanan_mammal'
          ? 'scurry'
          : isRhampho
            ? 'flutter_glide'
            : isAlligatorOnDryBank
              ? 'sun_bask'
              : species.habitat === 'terrestrial'
                ? 'graze'
                : 'patrol');
    const defaultAnimation: CreatureState['currentAnimation'] =
      defaultBehavior === 'crouch_freeze'
        ? 'crouch_freeze'
        : defaultBehavior === 'sun_bask'
          ? 'sun_bask'
          : species.rigTemplate === 'parareptile_micro'
            ? 'forage_insects'
            : species.rigTemplate === 'cynodont_mammaliaform' || species.rigTemplate === 'gondwanan_mammal'
              ? 'scurry'
              : species.habitat === 'aerial'
                ? 'fly'
                : species.habitat === 'aquatic'
                  ? 'swim'
                  : 'idle';

    const state: CreatureState = {
      id,
      species,
      position: { x: spawnX, y: spawnY, z: spawnZ },
      rotationY: initialHeading,
      velocity: { x: 0, y: 0, z: 0 },
      behavior: defaultBehavior,
      currentAnimation: defaultAnimation,
      animationTime: 0,
      targetPosition: opts?.targetPosition ?? null,
      targetCreatureId: opts?.targetCreatureId ?? null,
      stateTimer: 3.0 + Math.random() * 5.0,
      health: maxHealth,
      maxHealth,
      torpor: 0,
      maxTorpor: getCreatureMaxTorpor(species, isJuvenile),
      tranquilizedTimer: 0,
      weaponType: getSpeciesWeaponType(species),
      staggerTimer: 0,
      backUpTimer: 0,
      aggroTargetId: null,
      aggroTimer: 0,
      combatRole: 'none',
      distressCooldown: 0,
      corneredTimer: 0,
      isJuvenile,
      herdId: opts?.herdId ?? null,
      isHerdLeader: !!opts?.isHerdLeader,
      mateId: null,
      nestId: null,
      carcassId: null,
      warningTimer: 0,
      attackCooldown: 0,
      attackAnimTimer: 0,
      fearTimer: 0,
      isArmored: armorProfile.isArmored,
      isAmbushStalker: !!opts?.isAmbushStalker,
      ambushGoal: opts?.ambushTargetKind,
      ambushMode: opts?.ambushTargetKind,
      isDead: false,
    };

    const motion = CreatureAI.createMotionData(initialHeading);
    motion.roamHomeX = spawnX;
    motion.roamHomeZ = spawnZ;
    if (isAlligatorOnDryBank) {
      motion.sunBaskTimer = 14.0 + Math.random() * 10.0;
    }

    // Pair Adelobasileus, Bishops whitmorei & Halgaito Bolosaurid 1:1 with a local tunnel or sandstone cliff crevice (universal world-roamers stay visible outdoors foraging!)
    if (isMicroGround && !isUniversalRoam) {
      const burrow = BlockbenchBurrows.assignResident(id, spawnX, spawnZ, 84);
      if (burrow) {
        state.homeBurrowId = burrow.id;
        motion.burrowId = burrow.id;
        if (
          species.rigTemplate === 'cynodont_mammaliaform' ||
          species.rigTemplate === 'gondwanan_mammal'
        ) {
          const tod = WorldCalendar.getTimeOfDayHours();
          const isMidday = tod >= 8.5 && tod <= 17.0;
          if (isMidday) {
            const startPeeking = parseInt(id, 10) % 2 === 0;
            if (startPeeking) {
              motion.burrowPhase = 'peek_tunnel';
              motion.burrowPhaseTimer = 4.2 + Math.random() * 2.5;
              state.behavior = 'peek_tunnel';
              state.currentAnimation = 'peek_tunnel';
              state.isHiddenInBurrow = false;
              state.position.x = THREE.MathUtils.lerp(burrow.interiorPos.x, burrow.entrancePos.x, 0.58);
              state.position.y = THREE.MathUtils.lerp(burrow.interiorPos.y, burrow.entrancePos.y, 0.58);
              state.position.z = THREE.MathUtils.lerp(burrow.interiorPos.z, burrow.entrancePos.z, 0.58);
              state.rotationY = burrow.facingYaw;
              BlockbenchBurrows.setOccupancy(burrow.id, true, true);
            } else {
              motion.burrowPhase = 'resting_in_burrow';
              motion.burrowPeekCooldown = 5.0 + Math.random() * 9.0;
              state.behavior = 'resting_in_burrow';
              state.currentAnimation = 'crouch_freeze';
              state.isHiddenInBurrow = true;
              state.position.x = burrow.interiorPos.x;
              state.position.y = burrow.interiorPos.y;
              state.position.z = burrow.interiorPos.z;
              state.rotationY = burrow.facingYaw;
              rig.rootGroup.visible = false;
              BlockbenchBurrows.setOccupancy(burrow.id, true, false);
            }
            rig.rootGroup.position.set(state.position.x, state.position.y, state.position.z);
            rig.rootGroup.rotation.y = state.rotationY;
          }
        }
      }
    }

    this.spawnedCreatures.set(id, { state, rig, motion });
    this._activeCreaturesDirty = true;
    return id;
  }

  private despawnCreature(id: string, aquaticPrey?: BlockbenchAquaticPreyManager) {
    const item = this.spawnedCreatures.get(id);
    if (item) {
      if (item.motion.marineCaughtPreyId) {
        aquaticPrey?.finishSwallowedPrey(item.motion.marineCaughtPreyId);
        item.motion.marineCaughtPreyId = null;
      }
      BlockbenchBurrows.releaseResident(id);
      this.herdManager.removeCreature(id);
      this.scene.remove(item.rig.rootGroup);
      item.rig.rootGroup.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const geo = (obj as THREE.Mesh).geometry;
          if (geo && !geo.userData?._sharedSpeciesAsset) {
            geo.dispose();
          }
        }
      });
      if (item.rig.sailMaterial && !item.rig.sailMaterial.userData?._sharedSpeciesAsset) {
        item.rig.sailMaterial.dispose();
      }
      this.spawnedCreatures.delete(id);
      this._activeCreaturesDirty = true;
      this.multiRegionSpawnIds.delete(id);
      this.universalRoamSpawnIds.delete(id);
    }
  }

  private pickWeightedTerrestrialOrNativeSpecies(
    nativeCandidates: Species[],
    region: string,
    x: number,
    z: number,
    surfaceMedium: 'OCEAN' | 'LAND' | 'AIR_COAST',
    strictBarrenZone: boolean
  ): Species {
    if (nativeCandidates.length <= 1 || surfaceMedium === 'OCEAN' || strictBarrenZone) {
      return nativeCandidates[Math.floor(Math.random() * nativeCandidates.length)];
    }

    const activeRegion = getActiveRegion();
    const regionSpec = getEraWorldSpec(activeRegion);
    const laramidiaSlice = getLaramidiaSlice();
    const nativeIdSet = new Set(nativeCandidates.map((s) => s.id));
    const weighted: Array<{ species: Species; weight: number }> = [];

    for (let i = 0; i < nativeCandidates.length; i++) {
      const s = nativeCandidates[i];
      let w = 10.0;
      if (s.id === 'campylognathoides' && surfaceMedium === 'AIR_COAST') {
        w = 13.5;
      }
      weighted.push({ species: s, weight: w });
    }

    // Add rare (~10% total) cross-biome terrestrial visitors from the same region/era that still obey strict sector guards
    const crossVisitors: Species[] = [];
    const regionLandPool = new Set(regionSpec.nativeSpeciesIds);
    for (let i = 0; i < SPECIES_CATALOG.length; i++) {
      const s = SPECIES_CATALOG[i];
      if (s.habitat === 'aquatic' || s.rigTemplate === 'prehistoric_insect') continue;
      if (nativeIdSet.has(s.id)) continue;
      const sameRegionOrEra =
        regionLandPool.has(s.id) ||
        s.regionId === region ||
        (s.regionId === 'lost_basin' && region === 'lost_basin');
      if (!sameRegionOrEra) continue;
      if (!validateCretaceousSectorSpawn(s, activeRegion, laramidiaSlice, x, z)) continue;
      if (
        activeRegion === 'eromanga_winton' &&
        classifyUnifiedContinentRegion(x, z) === 'australia_png'
      ) {
        const st = classifyEromangaState(x, z);
        if (st === 'tas' || st === 'png') continue;
      }
      if (activeRegion === 'solomon_islands') continue;
      crossVisitors.push(s);
    }

    if (crossVisitors.length > 0) {
      const totalNativeWeight = weighted.reduce((acc, item) => acc + item.weight, 0);
      const visitorBudget = totalNativeWeight * 0.11;
      const perVisitorWeight = visitorBudget / crossVisitors.length;
      for (let i = 0; i < crossVisitors.length; i++) {
        weighted.push({ species: crossVisitors[i], weight: perVisitorWeight });
      }
    }

    let total = 0;
    for (let i = 0; i < weighted.length; i++) total += weighted[i].weight;
    let roll = Math.random() * total;
    for (let i = 0; i < weighted.length; i++) {
      roll -= weighted[i].weight;
      if (roll <= 0) return weighted[i].species;
    }
    return nativeCandidates[0];
  }

  private shouldDecoupleFlyerWhenDistant(state: CreatureState): boolean {
    if (state.isDead || state.isTamed || state.behavior === 'tranquilized') return false;
    return (
      state.species.id === 'campylognathoides' ||
      state.species.id === 'mangahouanga_pterosaur' ||
      (state.species.rigTemplate === 'rhamphorhynchid_pterosaur' &&
        CoastalFlightNetwork.isCoastalBiomeOrMargin(state.position.x, state.position.z))
    );
  }

  private demoteFlyerToDistant(id: string): void {
    const entry = this.spawnedCreatures.get(id);
    if (!entry) return;
    if (this.distantFlyers.size >= SmartSpawner.MAX_DISTANT_FLYER_SILHOUETTES) {
      this.despawnCreature(id);
      return;
    }
    const { state, motion } = entry;
    const speed = Math.max(7.2, Math.hypot(state.velocity.x, state.velocity.z) || 9.2);
    const yaw = state.rotationY;
    const wp =
      CoastalFlightNetwork.getNodeById(motion.flightWaypointId) ??
      CoastalFlightNetwork.pickShoreToShoreDestination(state.position.x, state.position.z, null, true);

    this.distantFlyers.set(id, {
      id: `dist_${id}`,
      species: state.species,
      x: state.position.x,
      y: Math.max(state.position.y, AquaticBoundaryAI.getEffectiveWaterLevelAt(state.position.x, state.position.z) + 6.5),
      z: state.position.z,
      vx: Math.sin(yaw) * speed,
      vy: 0,
      vz: Math.cos(yaw) * speed,
      yaw,
      roll: motion.smoothedRoll,
      targetWaypointId: wp ? wp.id : null,
      cruiseSpeed: speed,
      flightState: 'transit_shore_to_shore',
      flapPhase: Math.random() * Math.PI * 2,
      isJuvenile: !!state.isJuvenile,
    });
    this.despawnCreature(id);
  }

  private seedDistantCoastalFlyers(species: Species, px: number, pz: number, targetCount: number): void {
    const region = getActiveRegion();
    if (!CAMPYLOGNATHOIDES_COASTAL_WHITELIST_REGIONS.has(region)) return;
    CoastalFlightNetwork.ensureGraphNear(px, pz);

    let existing = 0;
    for (const f of this.distantFlyers.values()) {
      if (f.species.id === species.id) existing++;
    }
    let idx = 0;
    while (
      existing < targetCount &&
      this.distantFlyers.size < SmartSpawner.MAX_DISTANT_FLYER_SILHOUETTES &&
      idx < 10
    ) {
      idx++;
      const ang = (idx / Math.max(1, targetCount + 1)) * Math.PI * 2 + Math.random() * 0.7;
      const dist = 175 + Math.random() * 280;
      const fx = px + Math.cos(ang) * dist;
      const fz = pz + Math.sin(ang) * dist;
      const wp = CoastalFlightNetwork.pickShoreToShoreDestination(fx, fz, null, true);
      if (!wp) continue;
      const toX = wp.x - fx;
      const toZ = wp.z - fz;
      const yaw = Math.atan2(toX, toZ);
      const speed = 8.8 + Math.random() * 2.2;
      const fid = `sil_${this.nextCreatureId++}`;
      const waterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(fx, fz);
      this.distantFlyers.set(fid, {
        id: fid,
        species,
        x: fx,
        y: Math.max(wp.y + 2.5, waterY + 9.0),
        z: fz,
        vx: Math.sin(yaw) * speed,
        vy: 0,
        vz: Math.cos(yaw) * speed,
        yaw,
        roll: 0,
        targetWaypointId: wp.id,
        cruiseSpeed: speed,
        flightState: 'transit_shore_to_shore',
        flapPhase: Math.random() * Math.PI * 2,
        isJuvenile: false,
      });
      existing++;
    }
  }

  private updateDistantFlyers(delta: number, playerPos: THREE.Vector3): void {
    const region = getActiveRegion();
    const regionWhitelisted = CAMPYLOGNATHOIDES_COASTAL_WHITELIST_REGIONS.has(region);

    // Top up distant cross-island silhouettes periodically in whitelisted coastal regions
    this.distantFlyerSeedTimer -= delta;
    if (this.distantFlyerSeedTimer <= 0) {
      this.distantFlyerSeedTimer = 6.5;
      if (regionWhitelisted && CoastalFlightNetwork.isCoastalBiomeOrMargin(playerPos.x, playerPos.z, region)) {
        const campySp = SPECIES_CATALOG.find((s) => s.id === 'campylognathoides');
        if (campySp) {
          this.seedDistantCoastalFlyers(campySp, playerPos.x, playerPos.z, 4);
        }
      }
    }

    if (this.distantFlyers.size === 0) {
      this.distantFlyerMesh.count = 0;
      this.distantFlyerMesh.visible = false;
      return;
    }

    this.distantFlyerSteerTimer += delta;
    const shouldMacroStep = this.distantFlyerSteerTimer >= SmartSpawner.DISTANT_FLYER_STEER_STEP_SEC;
    if (shouldMacroStep) {
      this.distantFlyerSteerTimer = 0;
      CoastalFlightNetwork.ensureGraphNear(playerPos.x, playerPos.z);
    }

    const toPromote: DistantFlyerRecord[] = [];
    const toRemove: string[] = [];

    for (const [id, flyer] of this.distantFlyers.entries()) {
      const distPlayer = Math.hypot(flyer.x - playerPos.x, flyer.z - playerPos.z);
      if (!regionWhitelisted || distPlayer > 760) {
        toRemove.push(id);
        continue;
      }

      if (shouldMacroStep) {
        let wp = CoastalFlightNetwork.getNodeById(flyer.targetWaypointId);
        if (!wp || Math.hypot(wp.x - flyer.x, wp.z - flyer.z) < 26) {
          wp = CoastalFlightNetwork.pickShoreToShoreDestination(flyer.x, flyer.z, wp?.id ?? null, true);
          flyer.targetWaypointId = wp ? wp.id : null;
        }
        if (wp) {
          const dx = wp.x - flyer.x;
          const dz = wp.z - flyer.z;
          const desiredYaw = Math.atan2(dx, dz) + Math.sin(flyer.flapPhase * 0.25) * 0.14;
          let yawDiff = ((desiredYaw - flyer.yaw + Math.PI) % (Math.PI * 2)) - Math.PI;
          if (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
          flyer.yaw += THREE.MathUtils.clamp(yawDiff, -0.48, 0.48);
          flyer.roll = THREE.MathUtils.clamp(-yawDiff * 0.65, -0.42, 0.42);
          flyer.vx = Math.sin(flyer.yaw) * flyer.cruiseSpeed;
          flyer.vz = Math.cos(flyer.yaw) * flyer.cruiseSpeed;
          const targetY = Math.max(wp.y + 3.0, wp.waterY + 8.5);
          flyer.vy = THREE.MathUtils.clamp((targetY - flyer.y) * 0.5, -2.5, 2.5);
        }
      }

      // Cheap coarse position integration (zero per-frame terrain raycasts!)
      flyer.x += flyer.vx * delta;
      flyer.y += flyer.vy * delta;
      flyer.z += flyer.vz * delta;
      flyer.flapPhase += delta * 2.6;

      if (distPlayer < 122 && this.spawnedCreatures.size < this.maxCreatures) {
        toPromote.push(flyer);
      }
    }

    for (let i = 0; i < toRemove.length; i++) {
      this.distantFlyers.delete(toRemove[i]);
    }

    for (let i = 0; i < toPromote.length; i++) {
      const f = toPromote[i];
      if (this.spawnedCreatures.size >= this.maxCreatures) break;
      this.distantFlyers.delete(f.id);
      const spawnedId = this.spawnCreatureAt(f.species, f.x, f.z, {
        isJuvenile: f.isJuvenile,
        rotationY: f.yaw,
      });
      if (spawnedId) {
        const entry = this.spawnedCreatures.get(spawnedId);
        if (entry) {
          entry.state.position.y = f.y;
          entry.motion.flightState = 'transit_shore_to_shore';
          entry.motion.flightWaypointId = f.targetWaypointId;
        }
      }
    }

    let silIdx = 0;
    for (const flyer of this.distantFlyers.values()) {
      if (silIdx >= SmartSpawner.MAX_DISTANT_FLYER_SILHOUETTES) break;
      const spanScale = flyer.species.lengthMeters * (flyer.isJuvenile ? 0.45 : 0.68);
      const wingFlex = 1.0 + Math.sin(flyer.flapPhase) * 0.08;
      this.distantFlyerDummy.position.set(flyer.x, flyer.y, flyer.z);
      this.distantFlyerDummy.rotation.order = 'YXZ';
      this.distantFlyerDummy.rotation.set(-flyer.vy * 0.04, flyer.yaw, flyer.roll);
      this.distantFlyerDummy.scale.set(spanScale, spanScale * wingFlex, spanScale);
      this.distantFlyerDummy.updateMatrix();
      this.distantFlyerMesh.setMatrixAt(silIdx++, this.distantFlyerDummy.matrix);
    }
    this.distantFlyerMesh.count = silIdx;
    this.distantFlyerMesh.visible = silIdx > 0;
    if (silIdx > 0) {
      this.distantFlyerMesh.instanceMatrix.needsUpdate = true;
    }
  }

  public dispose() {
    for (const id of Array.from(this.spawnedCreatures.keys())) {
      this.despawnCreature(id);
    }
    this.distantFlyers.clear();
    this.scene.remove(this.distantFlyerMesh);
    this.distantFlyerMesh.geometry.dispose();
    (this.distantFlyerMesh.material as THREE.Material).dispose();
    CoastalFlightNetwork.clearGraph();
    this.scene.remove(this.zzzMesh);
    this.zzzMesh.geometry.dispose();
    (this.zzzMesh.material as THREE.Material).dispose();
    this.scene.remove(this.eyeShineMesh);
    this.eyeShineMesh.geometry.dispose();
    (this.eyeShineMesh.material as THREE.Material).dispose();
    for (const clutch of this.sanctuaryClutches) {
      this.scene.remove(clutch.meshGroup);
      clutch.meshGroup.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) (obj as THREE.Mesh).geometry.dispose();
      });
    }
    this.sanctuaryClutches = [];
    this.wildlifeDirector.dispose();
    this.carcassSystem.dispose();
    this.herdManager.dispose();
  }
}
