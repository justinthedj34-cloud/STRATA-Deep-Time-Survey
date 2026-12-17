import * as THREE from 'three';
import { RealTerrainDEM } from './RealTerrainDEM';
import { CustomRiverSystem } from './CustomRiverSystem';
import { AquaticBoundaryAI } from './AquaticBoundaryAI';
import { WorldCalendar } from './WorldCalendar';
import { WeatherData } from './RealWeatherService';
import { Species } from '../types/paleo';
import { getActiveRegion } from './PermianCutlerBiome';

export type TrackCategory =
  | 'theropod'
  | 'hadrosaur'
  | 'ceratopsian'
  | 'sauropod'
  | 'boot'
  | 'tire'
  | 'diplichnites'
  | 'swim_trail';

const TRACK_TYPE_INDEX: Record<TrackCategory, number> = {
  theropod: 0,
  hadrosaur: 1,
  ceratopsian: 2,
  sauropod: 3,
  boot: 4,
  tire: 5,
  diplichnites: 6,
  swim_trail: 7,
};

export interface TrackDecalRecord {
  active: boolean;
  id: number;
  category: TrackCategory;
  speciesName: string;
  x: number;
  y: number;
  z: number;
  headingRad: number;
  headingCardinal: string;
  width: number;
  length: number;
  createdDay: number;
  maxAgeDays: number; // 1.2 - 2.0 in-game days for sun-dried persistence
  isDried: boolean;
  /** Local baked matrix stored so switching wet -> dried is instantaneous with zero trig recompute */
  matrix: THREE.Matrix4;
  scanned: boolean;
}

export interface TrackwayScanResult {
  trackId: number;
  speciesName: string;
  headingCardinal: string;
  isDried: boolean;
  label: string; // e.g. "Dried Gorgosaurus Trackway · Heading NW"
  distance: number;
  xpReward: number;
  alreadyScanned: boolean;
}

interface MudSplatterCube {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  scale: number;
  life: number;
  maxLife: number;
}

const MAX_TRACK_DECALS = 600;
const MAX_MUD_SPLATTERS = 120;

const _upVec = new THREE.Vector3(0, 1, 0);
const _normVec = new THREE.Vector3();
const _fwdVec = new THREE.Vector3();
const _rightVec = new THREE.Vector3();
const _basisMat = new THREE.Matrix4();
const _scaleVec = new THREE.Vector3();
const _posVec = new THREE.Vector3();
const _zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
const _splatDummy = new THREE.Object3D();

function headingToCardinal(rad: number): string {
  // Three.js world heading: +Z is South (180°), -Z is North (0°), +X is East (90°), -X is West (270°)
  // Creature/player forward vector is (sin(yaw), cos(yaw))
  const fx = Math.sin(rad);
  const fz = Math.cos(rad);
  let deg = (Math.atan2(fx, -fz) * 180) / Math.PI;
  if (deg < 0) deg += 360;
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(deg / 45) % 8];
}

/**
 * MudTrackSystem.ts
 * Dynamic weather-driven Mud & Footprint Trackway System:
 * 1. Global + local groundMoisture (0.0 – 1.0) driven by Rain/Monsoon/Drizzle & Red Deer River proximity (0.65+ flats).
 * 2. Memory-capped 600-decal ring buffer split cleanly across two PBR InstancedMeshes:
 *    - Fresh Wet Mud Tracks (dark glossy sunken mud, roughness: 0.20, polygonOffset enabled)
 *    - Sun-Dried Hardened Tracks (lighter cracked sun-dried clay, roughness: 0.92, persists 1–2 in-game days!)
 * 3. Crisp NearestFilter 6-tile pixel-art track atlas (Theropod 3-toed claws, Hadrosaur blunt pads,
 *    Ceratopsian/Armored rounded prints, Sauropod deep basins, Explorer boot treads, Knobby Dirtbike/4x4 tires).
 * 4. Wet-feet carryover: stepping out of the Red Deer River leaves 6 muddy/wet prints even on dry banks!
 * 5. Pooled Blockbench mud-splatter cubes kicked up behind boots, paws, and tires in deep mud.
 * 6. Bio-Scanner [E] Trackway reading ("Fresh/Dried <Species> Trackway · Heading <Dir>") + tracking XP.
 */
class MudTrackManager {
  private scene: THREE.Scene | null = null;
  public globalMoisture = 0.28;

  // Dual PBR InstancedMeshes sharing a strict 600-slot ring buffer (never > 600 active decals!)
  private wetMesh: THREE.InstancedMesh | null = null;
  private dryMesh: THREE.InstancedMesh | null = null;
  private wetTypeAttr: THREE.InstancedBufferAttribute | null = null;
  private dryTypeAttr: THREE.InstancedBufferAttribute | null = null;
  private atlasTexWet: THREE.CanvasTexture | null = null;
  private atlasTexDry: THREE.CanvasTexture | null = null;

  private records: TrackDecalRecord[] = [];
  private ringCursor = 0;
  private nextTrackId = 1;

  // Pooled Blockbench mud-splatter cubes
  private splatterMesh: THREE.InstancedMesh | null = null;
  private splatters: MudSplatterCube[] = [];
  private splatterCursor = 0;

  // Per-entity wet-feet carryover & footstep spacing trackers (keyed by entity id: 'player', vehicleId, creatureId)
  private wetStepsRemaining: Map<string, number> = new Map();
  private lastStepPos: Map<string, { x: number; z: number; leftFoot: boolean }> = new Map();

  private drySyncTimer = 0;
  private unsubscribeCalendar: (() => void) | null = null;

  public init(scene: THREE.Scene): void {
    this.scene = scene;
    if (this.wetMesh) return;

    this.atlasTexWet = this.buildTrackAtlasTexture(false);
    this.atlasTexDry = this.buildTrackAtlasTexture(true);

    const buildTrackGeo = () => {
      const plane = new THREE.PlaneGeometry(1, 1);
      plane.rotateX(-Math.PI / 2); // Lies flat in XZ plane, facing +Y
      const types = new Float32Array(MAX_TRACK_DECALS);
      const attr = new THREE.InstancedBufferAttribute(types, 1);
      attr.setUsage(THREE.DynamicDrawUsage);
      plane.setAttribute('aTrackType', attr);
      return { geo: plane, attr };
    };

    const makeTrackMat = (tex: THREE.CanvasTexture, roughness: number, cacheKey: string) => {
      const mat = new THREE.MeshStandardMaterial({
        map: tex,
        transparent: true,
        alphaTest: 0.35,
        roughness,
        metalness: 0.04,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -4,
      });
      mat.customProgramCacheKey = () => `mud_track_atlas_v2_${cacheKey}`;
      mat.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader.replace(
          '#include <common>',
          `
          #include <common>
          attribute float aTrackType;
          varying float vTrackType;
          `
        );
        shader.vertexShader = shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          vTrackType = aTrackType;
          `
        );
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <common>',
          `
          #include <common>
          varying float vTrackType;
          `
        );
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <map_fragment>',
          `
          #ifdef USE_MAP
            vec2 atlasUv = vec2((vMapUv.x + floor(vTrackType + 0.5)) / 8.0, vMapUv.y);
            vec4 sampledDiffuseColor = texture2D(map, atlasUv);
            diffuseColor *= sampledDiffuseColor;
          #endif
          `
        );
      };
      return mat;
    };

    const wetG = buildTrackGeo();
    const dryG = buildTrackGeo();
    this.wetTypeAttr = wetG.attr;
    this.dryTypeAttr = dryG.attr;

    this.wetMesh = new THREE.InstancedMesh(wetG.geo, makeTrackMat(this.atlasTexWet, 0.20, 'wet'), MAX_TRACK_DECALS);
    this.dryMesh = new THREE.InstancedMesh(dryG.geo, makeTrackMat(this.atlasTexDry, 0.92, 'dry'), MAX_TRACK_DECALS);

    this.wetMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.dryMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.wetMesh.frustumCulled = false;
    this.dryMesh.frustumCulled = false;
    this.wetMesh.receiveShadow = true;
    this.dryMesh.receiveShadow = true;
    this.wetMesh.castShadow = false;
    this.dryMesh.castShadow = false;

    this.records = [];
    for (let i = 0; i < MAX_TRACK_DECALS; i++) {
      this.wetMesh.setMatrixAt(i, _zeroMat);
      this.dryMesh.setMatrixAt(i, _zeroMat);
      this.records.push({
        active: false,
        id: 0,
        category: 'boot',
        speciesName: 'Explorer',
        x: 0,
        y: -9999,
        z: 0,
        headingRad: 0,
        headingCardinal: 'N',
        width: 0.3,
        length: 0.4,
        createdDay: 0,
        maxAgeDays: 1.5,
        isDried: false,
        matrix: new THREE.Matrix4(),
        scanned: false,
      });
    }
    this.wetMesh.instanceMatrix.needsUpdate = true;
    this.dryMesh.instanceMatrix.needsUpdate = true;
    scene.add(this.wetMesh);
    scene.add(this.dryMesh);

    // Pooled Blockbench mud-splatter cubes
    const splatGeo = new THREE.BoxGeometry(0.12, 0.10, 0.12);
    const splatMat = new THREE.MeshStandardMaterial({
      color: 0x3b2a1d,
      roughness: 0.28,
      metalness: 0.04,
    });
    this.splatterMesh = new THREE.InstancedMesh(splatGeo, splatMat, MAX_MUD_SPLATTERS);
    this.splatterMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.splatterMesh.frustumCulled = false;
    this.splatters = [];
    for (let i = 0; i < MAX_MUD_SPLATTERS; i++) {
      this.splatterMesh.setMatrixAt(i, _zeroMat);
      this.splatters.push({
        active: false,
        x: 0,
        y: -9999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        scale: 1,
        life: 0,
        maxLife: 0.6,
      });
    }
    this.splatterMesh.instanceMatrix.needsUpdate = true;
    scene.add(this.splatterMesh);

    if (!this.unsubscribeCalendar) {
      this.unsubscribeCalendar = WorldCalendar.subscribe((_info, daysJumped) => {
        // Advancing time dries wet prints and weathers away prints older than 1–2 in-game days
        if (daysJumped >= 0.15) {
          this.globalMoisture = Math.max(0.18, this.globalMoisture - daysJumped * 0.45);
        }
        this.refreshTrackAging();
      });
    }
  }

  /**
   * Paints a crisp 6-column NearestFilter pixel-art track atlas (192x32, 32x32 per tile):
   * 0: Theropod sharp 3-toed clawed print
   * 1: Hadrosaur broad 3-toed blunt pad print
   * 2: Ceratopsian / Armored heavy rounded multi-toed print
   * 3: Sauropod massive deep basin track
   * 4: Explorer boot-tread footprint
   * 5: Knobby Dirtbike / 4x4 tire tread
   */
  private buildTrackAtlasTexture(isSunDried: boolean): THREE.CanvasTexture {
    const tile = 32;
    const canvas = document.createElement('canvas');
    canvas.width = tile * 8;
    canvas.height = tile;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Wet fresh print = deep glossy dark sunken mud; Sun-dried = baked pale cracked clay rim + medium ochre pit!
    const deep = isSunDried ? '#7e684e' : '#241810';
    const mid = isSunDried ? '#998263' : '#352418';
    const rim = isSunDried ? '#bfa784' : '#4a3525';
    const crack = isSunDried ? '#5d4a36' : '#1a110b';

    const px = (colIdx: number, x: number, y: number, w: number, h: number, c: string) => {
      ctx.fillStyle = c;
      ctx.fillRect(colIdx * tile + x, y, w, h);
    };

    // Note: Forward (+Z in track local space) points toward +Y on UV (y=0 top -> y=31 bottom; rotateX(-PI/2) maps v=1 -> -Z, v=0 -> +Z)
    // We orient toes toward y = 26..30 (front) so track points cleanly along creature forward heading!

    // --- 0. THEROPOD: Sharp 3-toed clawed track ---
    px(0, 12, 5, 8, 8, rim);
    px(0, 13, 6, 6, 7, deep); // heel pad
    // Center long middle toe + claw
    px(0, 13, 12, 6, 12, mid);
    px(0, 14, 13, 4, 11, deep);
    px(0, 15, 24, 2, 5, crack); // sharp middle claw
    // Left angled toe + claw
    px(0, 7, 13, 5, 8, mid);
    px(0, 8, 14, 3, 7, deep);
    px(0, 5, 20, 3, 5, crack);
    // Right angled toe + claw
    px(0, 20, 13, 5, 8, mid);
    px(0, 21, 14, 3, 7, deep);
    px(0, 24, 20, 3, 5, crack);
    if (isSunDried) {
      px(0, 15, 16, 1, 5, crack);
      px(0, 11, 10, 4, 1, rim);
    }

    // --- 1. HADROSAUR: Broad 3-toed blunt pad track ---
    px(1, 9, 5, 14, 9, rim);
    px(1, 10, 6, 12, 8, deep); // broad heel cushion
    // Wide blunt middle toe
    px(1, 12, 13, 8, 13, mid);
    px(1, 13, 14, 6, 11, deep);
    px(1, 13, 25, 6, 2, rim);
    // Broad blunt side toes
    px(1, 4, 13, 7, 10, mid);
    px(1, 5, 14, 5, 8, deep);
    px(1, 21, 13, 7, 10, mid);
    px(1, 22, 14, 5, 8, deep);
    if (isSunDried) {
      px(1, 14, 9, 5, 1, crack);
      px(1, 16, 16, 1, 6, crack);
    }

    // --- 2. CERATOPSIAN / ARMORED: Heavy rounded multi-toed print ---
    px(2, 6, 6, 20, 18, rim);
    px(2, 8, 8, 16, 14, mid);
    px(2, 10, 10, 12, 10, deep);
    // 4 stout blunt toe pads along front edge
    px(2, 5, 20, 4, 5, deep);
    px(2, 10, 22, 5, 6, deep);
    px(2, 17, 22, 5, 6, deep);
    px(2, 23, 20, 4, 5, deep);
    if (isSunDried) {
      px(2, 12, 14, 8, 1, crack);
      px(2, 15, 11, 1, 8, crack);
    }

    // --- 3. SAUROPOD: Massive deep basin track with mud displacement rim ---
    px(3, 3, 3, 26, 26, rim);
    px(3, 5, 5, 22, 22, mid);
    px(3, 7, 7, 18, 18, deep);
    px(3, 10, 10, 12, 12, crack);
    // Crescent front claw impressions
    px(3, 9, 25, 4, 3, deep);
    px(3, 14, 26, 4, 3, deep);
    px(3, 19, 25, 4, 3, deep);
    if (isSunDried) {
      px(3, 10, 15, 12, 1, rim);
      px(3, 16, 9, 1, 13, rim);
    }

    // --- 4. EXPLORER BOOT-TREAD FOOTPRINT ---
    // Heel block
    px(4, 10, 4, 12, 8, rim);
    px(4, 11, 5, 10, 6, deep);
    px(4, 11, 7, 10, 1, mid);
    // Sole & lug tread bars
    px(4, 9, 14, 14, 14, rim);
    px(4, 10, 15, 12, 12, mid);
    for (let y = 16; y <= 25; y += 3) {
      px(4, 10, y, 12, 2, deep);
    }

    // --- 5. KNOBBY DIRTBIKE / 4x4 TIRE TRACK ---
    px(5, 6, 1, 20, 30, rim);
    px(5, 8, 1, 16, 30, mid);
    for (let y = 2; y < 30; y += 5) {
      // Staggered off-road knobby chevrons
      px(5, 7, y, 6, 3, deep);
      px(5, 19, y, 6, 3, deep);
      px(5, 13, y + 2, 6, 2, crack);
    }

    // --- 6. DIPLICHNITES: Twin parallel Arthropleura millipede leg-tip trackway + light median drag ---
    px(6, 15, 2, 2, 28, mid);
    for (let y = 2; y < 30; y += 4) {
      // Staggered outer twin-rail leg-tip dashes
      px(6, 3, y, 4, 2, rim);
      px(6, 4, y, 3, 2, deep);
      px(6, 7, y + 1, 3, 2, crack);

      px(6, 25, y + 1, 4, 2, rim);
      px(6, 25, y + 1, 3, 2, deep);
      px(6, 22, y + 2, 3, 2, crack);
    }

    // --- 7. SWIM TRAIL: Paired lateral webbed paddle swipes + sinuous tail-drag groove ---
    for (let y = 1; y < 31; y++) {
      const waveX = Math.round(15 + Math.sin(y * 0.38) * 2.2);
      px(7, waveX, y, 2, 1, deep);
      if (isSunDried && y % 6 === 0) px(7, waveX - 1, y, 4, 1, rim);
    }
    // Left & right sweeping claw/paddle strokes
    px(7, 3, 6, 6, 4, rim);
    px(7, 4, 7, 4, 3, deep);
    px(7, 3, 18, 6, 4, rim);
    px(7, 4, 19, 4, 3, deep);
    px(7, 23, 10, 6, 4, rim);
    px(7, 24, 11, 4, 3, deep);
    px(7, 23, 22, 6, 4, rim);
    px(7, 24, 23, 4, 3, deep);

    const tex = new THREE.CanvasTexture(canvas);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  /**
   * Computes exact local soil moisture (0.0 – 1.0) at world (x, z):
   * Combines global weather-driven groundMoisture with high riverbank/oxbow wetness (0.65+ near waterLevel).
   */
  public getLocalMoisture(x: number, z: number): number {
    const sample = RealTerrainDEM.sampleTerrain(x, z);
    const waterLevel = AquaticBoundaryAI.getEffectiveWaterLevelAt(x, z);
    const heightAboveWater = sample.y - waterLevel;
    const riverEval = CustomRiverSystem.evaluateRiverGeometry(x, z);
    const elev = CustomRiverSystem.evaluateElevatedWater(x, z);
    // Gently sloped riverbanks, elevated pond rims & oxbow flats stay muddy (0.68..0.95) even on sunny days!
    let riverMoist = 0;
    const nearElevatedRim = !!elev && heightAboveWater >= -0.35 && heightAboveWater < 2.6;
    if ((heightAboveWater >= -0.35 && heightAboveWater < 4.2) || riverEval.distToWaterEdge < 18.0 || nearElevatedRim) {
      const bankFade = 1.0 - THREE.MathUtils.clamp((heightAboveWater - 0.5) / 3.7, 0, 1);
      const edgeFade = nearElevatedRim
        ? THREE.MathUtils.clamp(1.0 - Math.max(0, heightAboveWater) / 2.6, 0, 1)
        : 1.0 - THREE.MathUtils.clamp(riverEval.distToWaterEdge / 20.0, 0, 1);
      const flatBonus = 1.0 - THREE.MathUtils.clamp((sample.slope - 0.14) / 0.28, 0, 1);
      riverMoist = Math.max(bankFade, edgeFade * 0.85) * (0.68 + 0.28 * flatBonus);
    }
    // Steep rocky cliffs shed water quickly (dry rock)
    const slopeShed = 1.0 - THREE.MathUtils.clamp((sample.slope - 0.28) / 0.24, 0, 1);
    return THREE.MathUtils.clamp(Math.max(this.globalMoisture * slopeShed, riverMoist), 0, 1);
  }

  /**
   * Slight sprint / dirtbike traction reduction in deep mud (moisture > 0.55 on flat soil).
   * Returns a smooth speed multiplier in [0.78, 1.0].
   */
  public getMudTractionMultiplier(x: number, z: number): number {
    const m = this.getLocalMoisture(x, z);
    if (m <= 0.48) return 1.0;
    const t = THREE.MathUtils.clamp((m - 0.48) / 0.52, 0, 1);
    return THREE.MathUtils.lerp(1.0, 0.80, t);
  }

  /**
   * Classifies any prehistoric species into its exact pixel-art track silhouette.
   */
  public classifySpeciesTrack(species: Species): TrackCategory {
    if (species.rigTemplate === 'arthropleurid') return 'diplichnites';
    if (
      species.id === 'champsosaurus' ||
      species.id === 'eocyclotosaurus' ||
      species.id === 'eryops' ||
      species.rigTemplate === 'terror_croc' ||
      species.rigTemplate === 'archegosaur_gharial' ||
      species.rigTemplate === 'giant_gharial' ||
      species.rigTemplate === 'pancake_caiman' ||
      species.rigTemplate === 'sawfish_rostrum'
    ) {
      return 'swim_trail';
    }
    if (
      species.rigTemplate === 'proboscidean_mammoth' ||
      species.rigTemplate === 'mamenchisaur' ||
      species.rigTemplate === 'diplodocid_whiptail' ||
      species.rigTemplate === 'rebbachisaur_arch'
    ) {
      return 'sauropod';
    }
    if (
      species.rigTemplate === 'sabertooth_felid' ||
      species.rigTemplate === 'ursid_bear' ||
      species.rigTemplate === 'archaeopteryx' ||
      species.rigTemplate === 'azhdarchid_pterosaur'
    ) {
      return 'theropod';
    }
    if (
      species.rigTemplate === 'bovid_horned' ||
      species.rigTemplate === 'camelid_browser' ||
      species.rigTemplate === 'equid_grazer'
    ) {
      return 'ceratopsian';
    }
    if (
      species.rigTemplate === 'theropod' ||
      species.rigTemplate === 'spinosaur_sail' ||
      species.rigTemplate === 'carcharodontosaur'
    ) {
      return 'theropod';
    }
    if (species.rigTemplate === 'ornithopod' || species.rigTemplate === 'pachycephalosaur' || species.id === 'seymouria') {
      return 'hadrosaur';
    }
    if (species.rigTemplate === 'sauropod') return 'sauropod';
    return 'ceratopsian';
  }

  /**
   * Tracks entity footsteps & wet-feet carryover (6 steps after stepping out of the Red Deer River!).
   * Automatically stamps a track decal & kicks up Blockbench mud-splatter cubes when moving across mud!
   */
  public trackEntityMovement(
    entityId: string,
    x: number,
    y: number,
    z: number,
    headingRad: number,
    category: TrackCategory,
    speciesName: string,
    stepStrideM: number,
    footWidth: number,
    footLength: number,
    lateralStance: number,
    speedMps: number
  ): void {
    // Stepping in water charges 6 wet-foot prints once they step back onto dry sand/bank!
    const waterLevelHere = AquaticBoundaryAI.getEffectiveWaterLevelAt(x, z);
    if (y <= waterLevelHere + 0.18) {
      this.wetStepsRemaining.set(entityId, 6);
      return;
    }

    let last = this.lastStepPos.get(entityId);
    if (!last) {
      last = { x, z, leftFoot: true };
      this.lastStepPos.set(entityId, last);
      return;
    }

    const dx = x - last.x;
    const dz = z - last.z;
    if (dx * dx + dz * dz < stepStrideM * stepStrideM) return;

    last.x = x;
    last.z = z;
    const isLeft = last.leftFoot;
    last.leftFoot = !last.leftFoot;

    const localMoisture = this.getLocalMoisture(x, z);
    const wetSteps = this.wetStepsRemaining.get(entityId) ?? 0;
    const allowDryLimestoneTrack = category === 'diplichnites' && localMoisture > 0.08;
    // Wally's Beach silt/loess flats & snow-dusted glacial banks preserve crisp hoof/pad/mammoth tracks!
    const allowIceAgeLoessTrack =
      getActiveRegion() === 'pleistocene_ice_age' &&
      (localMoisture > 0.14 || CustomRiverSystem.evaluateRiverGeometry(x, z).distToWaterEdge < 65.0);

    if (localMoisture <= 0.35 && wetSteps <= 0 && !allowDryLimestoneTrack && !allowIceAgeLoessTrack) return;

    if (localMoisture <= 0.35 && wetSteps > 0) {
      this.wetStepsRemaining.set(entityId, wetSteps - 1);
    }

    // Offset left/right foot cleanly perpendicular to travel heading
    const rightX = Math.cos(headingRad);
    const rightZ = -Math.sin(headingRad);
    const side = isLeft ? -lateralStance : lateralStance;
    const fx = x + rightX * side;
    const fz = z + rightZ * side;

    const sample = RealTerrainDEM.sampleTerrain(fx, fz);
    const footWaterLevel = AquaticBoundaryAI.getEffectiveWaterLevelAt(fx, fz);
    if (sample.slope > 0.42 || sample.y <= footWaterLevel + 0.04) return;

    this.stampTrack(
      fx,
      sample.y,
      fz,
      headingRad,
      category,
      speciesName,
      footWidth,
      footLength,
      localMoisture > 0.35 || wetSteps > 0
    );

    // Kick up crisp Blockbench mud-splatter cubes behind boots, paws & tires when moving briskly in mud!
    if (localMoisture > 0.48 && speedMps > 2.4) {
      const splatCount = category === 'tire' ? 5 : category === 'sauropod' ? 6 : 3;
      this.spawnMudSplatter(fx, sample.y + 0.08, fz, -Math.sin(headingRad), -Math.cos(headingRad), splatCount, speedMps);
    }
  }

  public stampTrack(
    x: number,
    groundY: number,
    z: number,
    headingRad: number,
    category: TrackCategory,
    speciesName: string,
    width: number,
    length: number,
    startWet = true
  ): void {
    if (!this.wetMesh || !this.dryMesh || !this.wetTypeAttr || !this.dryTypeAttr) return;

    const idx = this.ringCursor % MAX_TRACK_DECALS;
    this.ringCursor++;

    // Align track quad cleanly to exact analytical terrain normal + creature/vehicle heading
    const an = RealTerrainDEM.sampleAnalyticalNormal(x, z, 0.5);
    _normVec.set(an.nx, an.ny, an.nz).normalize();

    // Forward along travel heading projected onto terrain tangent plane
    _fwdVec.set(Math.sin(headingRad), 0, Math.cos(headingRad));
    _rightVec.crossVectors(_normVec, _fwdVec);
    if (_rightVec.lengthSq() < 0.0001) {
      _rightVec.set(1, 0, 0);
    } else {
      _rightVec.normalize();
    }
    _fwdVec.crossVectors(_rightVec, _normVec).normalize();

    _posVec.set(x, groundY + 0.032, z);
    _scaleVec.set(width, 1.0, length);
    _basisMat.makeBasis(_rightVec, _normVec, _fwdVec);
    _basisMat.scale(_scaleVec);
    _basisMat.setPosition(_posVec);

    const rec = this.records[idx];
    rec.active = true;
    rec.id = this.nextTrackId++;
    rec.category = category;
    rec.speciesName = speciesName;
    rec.x = x;
    rec.y = groundY;
    rec.z = z;
    rec.headingRad = headingRad;
    rec.headingCardinal = headingToCardinal(headingRad);
    rec.width = width;
    rec.length = length;
    rec.createdDay = WorldCalendar.getTotalDays();
    rec.maxAgeDays = 1.25 + (idx % 7) * 0.12; // 1.25 – 2.0 in-game days sun-dried persistence!
    rec.isDried = !startWet;
    rec.matrix.copy(_basisMat);
    rec.scanned = false;

    const typeIdx = TRACK_TYPE_INDEX[category];
    if (rec.isDried) {
      this.dryMesh.setMatrixAt(idx, rec.matrix);
      this.wetMesh.setMatrixAt(idx, _zeroMat);
      this.dryTypeAttr.setX(idx, typeIdx);
      this.dryTypeAttr.needsUpdate = true;
    } else {
      this.wetMesh.setMatrixAt(idx, rec.matrix);
      this.dryMesh.setMatrixAt(idx, _zeroMat);
      this.wetTypeAttr.setX(idx, typeIdx);
      this.wetTypeAttr.needsUpdate = true;
    }
    this.wetMesh.instanceMatrix.needsUpdate = true;
    this.dryMesh.instanceMatrix.needsUpdate = true;
  }

  public spawnMudSplatter(
    x: number,
    y: number,
    z: number,
    backX: number,
    backZ: number,
    count: number,
    speedMps: number
  ): void {
    if (!this.splatterMesh) return;
    const kick = THREE.MathUtils.clamp(speedMps * 0.32, 1.0, 4.5);
    for (let i = 0; i < count; i++) {
      const idx = this.splatterCursor % MAX_MUD_SPLATTERS;
      this.splatterCursor++;
      const p = this.splatters[idx];
      p.active = true;
      p.x = x + (Math.random() - 0.5) * 0.28;
      p.y = y + Math.random() * 0.1;
      p.z = z + (Math.random() - 0.5) * 0.28;
      p.vx = backX * kick * (0.5 + Math.random() * 0.7) + (Math.random() - 0.5) * 1.4;
      p.vy = 1.1 + Math.random() * 1.8;
      p.vz = backZ * kick * (0.5 + Math.random() * 0.7) + (Math.random() - 0.5) * 1.4;
      p.scale = 0.65 + Math.random() * 0.85;
      p.life = 0;
      p.maxLife = 0.42 + Math.random() * 0.35;
    }
  }

  /**
   * Two-stage track aging:
   * - While wet/raining (local moisture >= 0.42), tracks remain dark glossy sunken mud (roughness 0.20).
   * - When rain clears & sun dries ground (local moisture < 0.36), prints bake into lighter cracked
   *   sun-dried clay footprints (roughness 0.92) persisting 1–2 in-game days before weathering away!
   */
  public refreshTrackAging(): void {
    if (!this.wetMesh || !this.dryMesh || !this.wetTypeAttr || !this.dryTypeAttr) return;
    const nowDay = WorldCalendar.getTotalDays();
    let wetDirty = false;
    let dryDirty = false;

    for (let i = 0; i < MAX_TRACK_DECALS; i++) {
      const rec = this.records[i];
      if (!rec.active) continue;

      const ageDays = nowDay - rec.createdDay;
      if (ageDays > rec.maxAgeDays) {
        // Gradually weathered away after 1–2 in-game days
        rec.active = false;
        this.wetMesh.setMatrixAt(i, _zeroMat);
        this.dryMesh.setMatrixAt(i, _zeroMat);
        wetDirty = true;
        dryDirty = true;
        continue;
      }

      const localM = this.getLocalMoisture(rec.x, rec.z);
      const shouldBeDried = localM < 0.36 || ageDays > 0.22;

      if (shouldBeDried && !rec.isDried) {
        rec.isDried = true;
        this.wetMesh.setMatrixAt(i, _zeroMat);
        this.dryMesh.setMatrixAt(i, rec.matrix);
        this.dryTypeAttr.setX(i, TRACK_TYPE_INDEX[rec.category]);
        this.dryTypeAttr.needsUpdate = true;
        wetDirty = true;
        dryDirty = true;
      } else if (!shouldBeDried && rec.isDried && localM > 0.62) {
        // Heavy rain re-wets dried clay prints into glossy mud!
        rec.isDried = false;
        this.dryMesh.setMatrixAt(i, _zeroMat);
        this.wetMesh.setMatrixAt(i, rec.matrix);
        this.wetTypeAttr.setX(i, TRACK_TYPE_INDEX[rec.category]);
        this.wetTypeAttr.needsUpdate = true;
        wetDirty = true;
        dryDirty = true;
      }
    }

    if (wetDirty) this.wetMesh.instanceMatrix.needsUpdate = true;
    if (dryDirty) this.dryMesh.instanceMatrix.needsUpdate = true;
  }

  /**
   * Bio-Scanner [E] Trackway Detection:
   * Checks if the player's camera aim ray intersects near any active fresh or sun-dried footprint within 18m!
   */
  public findTargetedTrackway(
    rayOrigin: THREE.Vector3,
    rayDir: THREE.Vector3,
    maxDist = 18.0
  ): TrackwayScanResult | null {
    let bestRec: TrackDecalRecord | null = null;
    let bestScore = Infinity;
    let bestDist = maxDist;

    for (let i = 0; i < MAX_TRACK_DECALS; i++) {
      const rec = this.records[i];
      if (!rec.active) continue;
      // Skip explorer's own boot prints when scanning wildlife trackways
      if (rec.category === 'boot') continue;

      const toX = rec.x - rayOrigin.x;
      const toY = rec.y - rayOrigin.y;
      const toZ = rec.z - rayOrigin.z;
      const along = toX * rayDir.x + toY * rayDir.y + toZ * rayDir.z;
      if (along < 1.0 || along > maxDist) continue;

      const px = toX - rayDir.x * along;
      const py = toY - rayDir.y * along;
      const pz = toZ - rayDir.z * along;
      const perpDist = Math.hypot(px, py, pz);
      const hitRadius = Math.max(0.95, Math.max(rec.width, rec.length) * 1.15);
      if (perpDist > hitRadius) continue;

      const score = perpDist + along * 0.04;
      if (score < bestScore) {
        bestScore = score;
        bestRec = rec;
        bestDist = along;
      }
    }

    if (!bestRec) return null;
    const prefix = bestRec.isDried ? 'Dried' : 'Fresh';
    const baseXp = bestRec.category === 'diplichnites' ? 40 : bestRec.category === 'swim_trail' ? 35 : 25;
    return {
      trackId: bestRec.id,
      speciesName: bestRec.speciesName,
      headingCardinal: bestRec.headingCardinal,
      isDried: bestRec.isDried,
      label: `${prefix} ${bestRec.speciesName} Trackway · Heading ${bestRec.headingCardinal}`,
      distance: bestDist,
      xpReward: bestRec.scanned ? 0 : baseXp,
      alreadyScanned: bestRec.scanned,
    };
  }

  public markTrackScanned(trackId: number): boolean {
    for (let i = 0; i < MAX_TRACK_DECALS; i++) {
      const rec = this.records[i];
      if (rec.active && rec.id === trackId) {
        if (rec.scanned) return false;
        rec.scanned = true;
        return true;
      }
    }
    return false;
  }

  /**
   * Updates global groundMoisture from weather (Rain / Monsoon / Drizzle -> rises; Sunny / Dry Wind -> dries),
   * animates mud-splatter cubes, and periodically refreshes wet -> sun-dried trackway aging.
   */
  public update(delta: number, weather: WeatherData): void {
    const dt = Math.min(delta, 0.05);

    // 1. Weather-driven groundMoisture dynamics (0.0 – 1.0)
    const rainAmt = weather.rainIntensity ?? (weather.isRaining ? 0.55 : 0);
    const isWetWeather = weather.isRaining || weather.isStormy || rainAmt > 0.08;
    if (isWetWeather) {
      const riseRate = (0.045 + rainAmt * 0.14) * (weather.isStormy ? 1.45 : 1.0);
      this.globalMoisture = Math.min(1.0, this.globalMoisture + riseRate * dt);
    } else {
      // Dries gradually under Warm Sunny / Dry Wind conditions
      const sunFactor = 1.0 - (weather.cloudCover ?? 30) / 130;
      const windDry = 1.0 + Math.min(1.2, (weather.windSpeedKmh ?? 12) / 28);
      const dryRate = 0.016 * Math.max(0.35, sunFactor) * windDry;
      this.globalMoisture = Math.max(0.08, this.globalMoisture - dryRate * dt);
    }

    // 2. Periodic wet -> sun-dried clay track transition check
    this.drySyncTimer += dt;
    if (this.drySyncTimer >= 2.2) {
      this.drySyncTimer = 0;
      this.refreshTrackAging();
    }

    // 3. Animate pooled Blockbench mud-splatter cubes
    if (this.splatterMesh) {
      let dirty = false;
      for (let i = 0; i < MAX_MUD_SPLATTERS; i++) {
        const p = this.splatters[i];
        if (!p.active) continue;
        dirty = true;
        p.life += dt;
        if (p.life >= p.maxLife) {
          p.active = false;
          this.splatterMesh.setMatrixAt(i, _zeroMat);
          continue;
        }
        p.vy -= 9.8 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        const s = p.scale * (1.0 - p.life / p.maxLife);
        _splatDummy.position.set(p.x, p.y, p.z);
        _splatDummy.rotation.set(p.life * 6.0, i, p.life * 4.0);
        _splatDummy.scale.set(s, s, s);
        _splatDummy.updateMatrix();
        this.splatterMesh.setMatrixAt(i, _splatDummy.matrix);
      }
      if (dirty) this.splatterMesh.instanceMatrix.needsUpdate = true;
    }
  }

  public dispose(): void {
    if (this.unsubscribeCalendar) {
      this.unsubscribeCalendar();
      this.unsubscribeCalendar = null;
    }
    if (this.scene) {
      if (this.wetMesh) {
        this.scene.remove(this.wetMesh);
        this.wetMesh.geometry.dispose();
        (this.wetMesh.material as THREE.Material).dispose();
      }
      if (this.dryMesh) {
        this.scene.remove(this.dryMesh);
        this.dryMesh.geometry.dispose();
        (this.dryMesh.material as THREE.Material).dispose();
      }
      if (this.splatterMesh) {
        this.scene.remove(this.splatterMesh);
        this.splatterMesh.geometry.dispose();
        (this.splatterMesh.material as THREE.Material).dispose();
      }
    }
    this.atlasTexWet?.dispose();
    this.atlasTexDry?.dispose();
    this.wetMesh = null;
    this.dryMesh = null;
    this.splatterMesh = null;
    this.atlasTexWet = null;
    this.atlasTexDry = null;
    this.wetStepsRemaining.clear();
    this.lastStepPos.clear();
    this.scene = null;
  }
}

export const MudTrackSystem = new MudTrackManager();
