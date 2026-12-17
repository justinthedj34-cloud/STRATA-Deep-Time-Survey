import * as THREE from 'three';
import { Species } from '../types/paleo';
import { CreatureRig } from './BlockbenchPBRFactory';
import { RealTerrainDEM } from './RealTerrainDEM';
import { AssetCache } from './AssetCache';
import { CollisionSystem } from './CollisionSystem';

export type PredationFXMode = 'documentary' | 'minimal';
export type HarvestToolMode = 'hand' | 'hammer' | 'axe' | 'spear';
export type CarcassCladeGroup =
  | 'arthropod'
  | 'marine'
  | 'ice_age_mammal'
  | 'armored_horned'
  | 'theropod_bird_pterosaur'
  | 'general';

export interface CarcassHarvestDrops {
  rawMeat: number;
  primeMeat: number;
  marineFillet: number;
  hide: number;
  fossilBone: number;
  feathers: number;
  sharpClawsFangs: number;
  armorPlateShards: number;
  blubberOil: number;
  thickFurPelt: number;
  ivoryTuskShards: number;
  chitinShell: number;
  venomGland: number;
}

export interface CarcassHarvestResult {
  harvested: boolean;
  carcassId: string;
  speciesName: string;
  isFinalHarvest: boolean;
  remainingPercent: number;
  toolBonusApplied: boolean;
  xpAwarded: number;
  drops: CarcassHarvestDrops;
  summaryLabel: string;
}

export interface DownedCarcass {
  id: string;
  ownerPredatorId: string;
  species: Species;
  speciesId: string;
  speciesName: string;
  isJuvenile: boolean;
  x: number;
  y: number;
  z: number;
  heading: number;
  fallSide: -1 | 1;
  /** 0 -> 1 smooth physical knockdown over 0.85s */
  fallProgress: number;
  /** Surface normal alignment quaternion computed from getTerrainHeight / sampleSurfaceNormal */
  terrainAlignQuat: THREE.Quaternion;
  /** Pivot group aligned to terrain normal holding the downed Blockbench rig */
  pivotGroup: THREE.Group;
  rig: CreatureRig;
  /** Remaining persistence lifetime in seconds (default 90s) */
  life: number;
  maxLife: number;
  /** Remaining feeding bite charges for wild scavengers/predators */
  remainingBites: number;
  maxBites: number;
  /** Player harvest progress (0 -> totalChopsRequired) */
  chopsProgress: number;
  totalChopsRequired: number;
  harvestPercent: number;
  cladeGroup: CarcassCladeGroup;
  baseTotalDrops: CarcassHarvestDrops;
  /** Flank radius used to position feeding predator & interaction reach */
  torsoRadius: number;
  /** Settle/fade timer once all bites/harvest are consumed */
  depletedTimer: number;
  /** True once a dromaeosaurid (Saurornitholestes / Atrociraptor) has scavenged & scored jaw tooth marks */
  raptorScavenged?: boolean;
  /** Number of raking raptor bites applied to this carcass */
  raptorBiteCount?: number;
}

interface PooledTearParticle {
  mesh: THREE.Mesh;
  active: boolean;
  life: number;
  maxLife: number;
  vx: number;
  vy: number;
  vz: number;
  vrx: number;
  vrz: number;
  groundY: number;
  isDust: boolean;
}

const STORAGE_KEY = 'paleo_predation_fx';
const DEFAULT_CARCASS_LIFE_SEC = 90.0;
const CHUNK_UNLOAD_DISPOSE_DIST = 195.0;
const MAX_ACTIVE_CARCASSES = 6;

const _upVec = new THREE.Vector3(0, 1, 0);
const _normVec = new THREE.Vector3();
const _eulerScratch = new THREE.Euler(0, 0, 0, 'YXZ');
const _particlePosScratch = new THREE.Vector3();

function createEmptyDrops(): CarcassHarvestDrops {
  return {
    rawMeat: 0,
    primeMeat: 0,
    marineFillet: 0,
    hide: 0,
    fossilBone: 0,
    feathers: 0,
    sharpClawsFangs: 0,
    armorPlateShards: 0,
    blubberOil: 0,
    thickFurPelt: 0,
    ivoryTuskShards: 0,
    chitinShell: 0,
    venomGland: 0,
  };
}

export function classifyCarcassProfile(sp: Species): {
  cladeGroup: CarcassCladeGroup;
  isVenomousArachnid: boolean;
  hasIvoryTusks: boolean;
  usesPrimeMeat: boolean;
  isFlatBodyPlan: boolean;
} {
  const id = (sp.id || '').toLowerCase();
  const name = (sp.name || '').toLowerCase();
  const clade = (sp.clade || '').toLowerCase();
  const rig = (sp.rigTemplate || '').toLowerCase();
  const combo = `${id} ${name} ${clade} ${rig}`;

  const isArthropod =
    rig === 'prehistoric_arachnid' ||
    rig === 'horseshoe_crab' ||
    rig === 'arthropleura' ||
    rig === 'cambrian_anomalocaris' ||
    rig === 'ediacaran_dickinsonia' ||
    /scorpion|pulmonoscorpius|arachnid|spider|mongolarachne|megarachne|eurypterid|trilobite|isotelus|arthropleura|xiphosura|mesolimulus|horseshoe_crab|anomalocaris|opabinia|hallucigenia|marrella|chelicerata|arthropod/.test(
      combo
    );

  const isVenomousArachnid =
    rig === 'prehistoric_arachnid' ||
    /scorpion|pulmonoscorpius|spider|arachnid|mongolarachne|megarachne|atracid|eurypterid/.test(combo);

  const isMarine =
    !isArthropod &&
    (sp.habitat === 'aquatic' ||
      rig === 'mosasaur' ||
      rig === 'plesiosaur' ||
      rig === 'marine_turtle' ||
      rig === 'fish_predator' ||
      rig === 'coelacanth' ||
      rig === 'lungfish' ||
      rig === 'devonian_placoderm' ||
      rig === 'devonian_elmosteus' ||
      rig === 'placoderm_bothriolepis' ||
      rig === 'cambrian_fish' ||
      rig === 'ichthyosaur' ||
      /mosasaur|plesiosaur|pliosaur|ichthyosaur|kronosaur|tylosaur|protostega|xiphactinus|elmosteus|placoderm|bothriolepis|coelacanth|lungfish|shark|hybodus|cretoxyrhina/.test(
        combo
      ));

  const isIceAgeMammal =
    !isArthropod &&
    !isMarine &&
    (rig === 'mammoth' ||
      rig === 'ice_age_bison' ||
      rig === 'giant_beaver' ||
      rig === 'gondwanan_mammal' ||
      /mammuthus|mammoth|mastodon|proboscid|bison|castoroides|beaver|megaloceros|elasmotherium|homotherium|smilodon|arctodus|short_faced_bear|dire_wolf|camelops|equus_scotti|megatherium|glyptodon|diprotodon|thylacoleo|mammal|carnivora|ursid|felid|bovid|cervid/.test(
        combo
      ));

  const hasIvoryTusks = /mammuthus|mammoth|mastodon|proboscid|gomphothere|odobenus|walrus/.test(combo);

  const isArmoredOrHorned =
    !isArthropod &&
    !isMarine &&
    !isIceAgeMammal &&
    (rig === 'ceratopsian' ||
      rig === 'ankylosaur' ||
      rig === 'stegosaur' ||
      rig === 'scelidosaurus' ||
      /ceratops|ankylosaur|nodosaur|stegosaur|thyreophor|pachycephalosaur|triceratops|chasmosaurus|minmi|kunbarrasaurus/.test(
        combo
      ));

  const isTheropodBirdPterosaur =
    !isArthropod &&
    !isMarine &&
    !isIceAgeMammal &&
    !isArmoredOrHorned &&
    (sp.habitat === 'aerial' ||
      rig === 'theropod' ||
      rig === 'raptor' ||
      rig === 'therizinosaur' ||
      rig === 'ornithomimid' ||
      rig === 'pterosaur' ||
      rig === 'avian_diver' ||
      rig === 'avian_seabird' ||
      rig === 'avian_forest' ||
      rig === 'avian_wader' ||
      rig === 'avian_enantiornithine' ||
      /theropod|dromaeosaur|tyrannosaur|abelisaur|carcharodont|spinosaur|allosaur|megaraptor|troodont|oviraptor|ornithomim|pterosaur|azhdarch|aves|avian|ornith|raptor/.test(
        combo
      ));

  const cladeGroup: CarcassCladeGroup = isArthropod
    ? 'arthropod'
    : isMarine
      ? 'marine'
      : isIceAgeMammal
        ? 'ice_age_mammal'
        : isArmoredOrHorned
          ? 'armored_horned'
          : isTheropodBirdPterosaur
            ? 'theropod_bird_pterosaur'
            : 'general';

  const usesPrimeMeat =
    !isArthropod &&
    !isMarine &&
    (sp.weightTonnes >= 1.5 ||
      hasIvoryTusks ||
      rig === 'sauropod' ||
      (sp.diet === 'carnivore' && sp.lengthMeters >= 6.5));

  const isFlatBodyPlan =
    rig === 'prehistoric_arachnid' ||
    rig === 'horseshoe_crab' ||
    rig === 'arthropleura' ||
    rig === 'marine_turtle' ||
    rig === 'ediacaran_dickinsonia' ||
    rig === 'placoderm_bothriolepis' ||
    rig === 'devonian_elmosteus' ||
    rig === 'cambrian_anomalocaris';

  return {
    cladeGroup,
    isVenomousArachnid,
    hasIvoryTusks,
    usesPrimeMeat,
    isFlatBodyPlan,
  };
}

export function computeBaseCarcassTotals(sp: Species, isJuvenile: boolean): {
  cladeGroup: CarcassCladeGroup;
  totalChopsRequired: number;
  totals: CarcassHarvestDrops;
} {
  const profile = classifyCarcassProfile(sp);
  const scaleMass = sp.weightTonnes * (isJuvenile ? 0.35 : 1.0);
  const scaleLen = sp.lengthMeters * (isJuvenile ? 0.45 : 1.0);

  // Smooth logarithmic mass multiplier (1 -> micro critter, 2 -> small, 3 -> medium, 5 -> large, 7 -> colossal)
  const massFactor =
    scaleMass >= 14.0
      ? 7
      : scaleMass >= 4.0
        ? 5
        : scaleMass >= 1.2
          ? 4
          : scaleMass >= 0.25 || scaleLen >= 2.2
            ? 3
            : scaleLen >= 1.0
              ? 2
              : 1;

  const totalChopsRequired =
    scaleMass >= 2.5 ? 5 : scaleMass >= 0.4 ? 4 : 3;

  const totals = createEmptyDrops();

  if (profile.cladeGroup === 'arthropod') {
    totals.chitinShell = Math.max(2, massFactor + 1);
    if (profile.isVenomousArachnid) {
      totals.venomGland = Math.max(1, Math.min(3, Math.ceil(massFactor * 0.7)));
    }
    return { cladeGroup: profile.cladeGroup, totalChopsRequired, totals };
  }

  if (profile.cladeGroup === 'marine') {
    totals.marineFillet = Math.max(2, massFactor * 2);
    totals.blubberOil = Math.max(1, Math.ceil(massFactor * 0.9));
    if (scaleLen >= 1.4 || scaleMass >= 0.08) {
      totals.fossilBone = Math.max(1, Math.floor(massFactor * 0.7));
    }
    return { cladeGroup: profile.cladeGroup, totalChopsRequired, totals };
  }

  // General terrestrial / aerial vertebrates
  if (profile.usesPrimeMeat) {
    totals.primeMeat = Math.max(2, Math.ceil(massFactor * 1.4));
    totals.rawMeat = Math.max(1, Math.floor(massFactor * 0.6));
  } else {
    totals.rawMeat = Math.max(2, Math.ceil(massFactor * 1.5));
  }
  totals.hide = Math.max(1, Math.ceil(massFactor * 1.1));
  if (scaleLen >= 1.1 || scaleMass >= 0.05) {
    totals.fossilBone = Math.max(1, Math.ceil(massFactor * 0.8));
  }

  if (profile.cladeGroup === 'theropod_bird_pterosaur') {
    totals.feathers = Math.max(2, Math.min(8, massFactor + 1));
    totals.sharpClawsFangs = Math.max(1, Math.ceil(massFactor * 0.8));
  } else if (profile.cladeGroup === 'armored_horned') {
    totals.armorPlateShards = Math.max(2, Math.ceil(massFactor * 1.1));
  } else if (profile.cladeGroup === 'ice_age_mammal') {
    totals.thickFurPelt = Math.max(2, Math.ceil(massFactor * 1.1));
    if (profile.hasIvoryTusks) {
      totals.ivoryTuskShards = Math.max(2, Math.ceil(massFactor * 0.9));
    }
  } else if (sp.diet === 'carnivore') {
    totals.sharpClawsFangs = Math.max(1, Math.ceil(massFactor * 0.7));
  }

  return { cladeGroup: profile.cladeGroup, totalChopsRequired, totals };
}

export function formatHarvestSummary(drops: CarcassHarvestDrops): string {
  const parts: string[] = [];
  if (drops.primeMeat > 0) parts.push(`+${drops.primeMeat} Prime Meat`);
  if (drops.rawMeat > 0) parts.push(`+${drops.rawMeat} Raw Meat`);
  if (drops.marineFillet > 0) parts.push(`+${drops.marineFillet} Marine Fillet`);
  if (drops.hide > 0) parts.push(`+${drops.hide} Hide`);
  if (drops.fossilBone > 0) parts.push(`+${drops.fossilBone} Dino Bone`);
  if (drops.feathers > 0) parts.push(`+${drops.feathers} Feathers`);
  if (drops.sharpClawsFangs > 0) parts.push(`+${drops.sharpClawsFangs} Claws/Fangs`);
  if (drops.armorPlateShards > 0) parts.push(`+${drops.armorPlateShards} Armor/Horn Shards`);
  if (drops.blubberOil > 0) parts.push(`+${drops.blubberOil} Blubber Oil`);
  if (drops.thickFurPelt > 0) parts.push(`+${drops.thickFurPelt} Thick Fur Pelt`);
  if (drops.ivoryTuskShards > 0) parts.push(`+${drops.ivoryTuskShards} Ivory Tusk Shards`);
  if (drops.chitinShell > 0) parts.push(`+${drops.chitinShell} Chitin Shell`);
  if (drops.venomGland > 0) parts.push(`+${drops.venomGland} Venom Gland`);
  return parts.join(' · ');
}

/**
 * CarcassSystem.ts
 * Manages real knockdown transitions onto getTerrainHeight(x, z), persistent downed carcasses
 * (~90s lifetime, max 6 simultaneous, castShadow = false), mass- & clade-authentic inventory drops
 * with Axe/Spear/Knife 50% yield & speed bonus, pooled Blockbench scrap/dust particles,
 * and strict memory-bounded .dispose() on completion, expiration, or chunk unload.
 */
export class CarcassSystem {
  private static fxMode: PredationFXMode = CarcassSystem.loadInitialFxMode();

  private scene: THREE.Scene;
  public carcasses: Map<string, DownedCarcass> = new Map();
  private idCounter = 1;

  // Pooled strict Blockbench (BoxGeometry ONLY) meat-scrap & dirt-dust particles
  private particlePool: PooledTearParticle[] = [];
  private scrapGeo: THREE.BoxGeometry;
  private dustGeo: THREE.BoxGeometry;
  private scrapMat: THREE.MeshStandardMaterial;
  private dustMat: THREE.MeshStandardMaterial;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.scrapGeo = new THREE.BoxGeometry(0.11, 0.08, 0.12);
    this.dustGeo = new THREE.BoxGeometry(0.16, 0.14, 0.16);
    this.scrapMat = AssetCache.getPixelPaintMaterial('#6e2522', 0.68, 0.04);
    this.dustMat = AssetCache.getPixelPaintMaterial('#9c8364', 0.92, 0.02);

    const poolSize = 44;
    for (let i = 0; i < poolSize; i++) {
      const isDust = i % 2 === 1;
      const mesh = new THREE.Mesh(isDust ? this.dustGeo : this.scrapGeo, isDust ? this.dustMat : this.scrapMat);
      mesh.visible = false;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      this.scene.add(mesh);
      this.particlePool.push({
        mesh,
        active: false,
        life: 0,
        maxLife: 1,
        vx: 0,
        vy: 0,
        vz: 0,
        vrx: 0,
        vrz: 0,
        groundY: 0,
        isDust,
      });
    }
  }

  private static loadInitialFxMode(): PredationFXMode {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === 'minimal' || saved === 'documentary') return saved;
    } catch {
      // Ignore storage access errors in restricted iframes
    }
    return 'documentary';
  }

  public static getPredationFxMode(): PredationFXMode {
    return this.fxMode;
  }

  public static setPredationFxMode(mode: PredationFXMode): void {
    this.fxMode = mode;
    try {
      window.localStorage.setItem(STORAGE_KEY, mode);
    } catch {
      // Ignore storage access errors
    }
  }

  /**
   * Transitions ANY killed wild creature's existing Blockbench rig into a persistent downed carcass
   * (~90s lifetime, capped at <= 6 active carcasses, castShadow = false, aligned cleanly to getTerrainHeight).
   */
  public createCarcassFromKill(
    ownerPredatorId: string,
    preyRig: CreatureRig,
    x: number,
    z: number,
    heading: number,
    isJuvenile = false
  ): DownedCarcass {
    // Enforce strict <= 6 active carcasses memory & draw-call cap
    while (this.carcasses.size >= MAX_ACTIVE_CARCASSES) {
      const oldestId = this.carcasses.keys().next().value;
      if (!oldestId) break;
      this.removeCarcass(oldestId);
    }

    const normalSample = RealTerrainDEM.sampleSurfaceNormal(x, z, 1.2);
    const groundY = RealTerrainDEM.getTerrainHeight(x, z);

    _normVec.set(normalSample.nx, normalSample.ny, normalSample.nz).normalize();
    const terrainAlignQuat = new THREE.Quaternion().setFromUnitVectors(_upVec, _normVec);

    // Build terrain-aligned pivot group at exact ground height
    const pivotGroup = new THREE.Group();
    pivotGroup.position.set(x, groundY + 0.02, z);
    pivotGroup.quaternion.copy(terrainAlignQuat);
    this.scene.add(pivotGroup);

    // Re-parent the live prey's actual Blockbench rig cleanly into pivotGroup
    if (preyRig.rootGroup.parent) {
      preyRig.rootGroup.parent.remove(preyRig.rootGroup);
    }
    preyRig.rootGroup.position.set(0, 0, 0);
    preyRig.rootGroup.rotation.order = 'YXZ';
    preyRig.rootGroup.rotation.set(0, heading, 0);
    if (preyRig.contactShadow) {
      preyRig.contactShadow.visible = false;
    }
    preyRig.rootGroup.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.isMesh && m.castShadow) m.castShadow = false;
    });
    pivotGroup.add(preyRig.rootGroup);

    const effLen = Math.max(0.45, preyRig.species.lengthMeters * (isJuvenile ? 0.45 : 1.0));
    const torsoRadius = THREE.MathUtils.clamp(effLen * 0.22, 0.14, 1.35);
    const fallSide: -1 | 1 = Math.random() < 0.5 ? -1 : 1;
    const maxBites = isJuvenile ? 4 : 6;
    const id = `carcass_${this.idCounter++}`;
    const computed = computeBaseCarcassTotals(preyRig.species, isJuvenile);

    CollisionSystem.setGlobalStaticCollider(id, {
      x,
      z,
      radius: Math.max(0.35, torsoRadius * 0.85),
      kind: 'boulder',
    });

    const carcass: DownedCarcass = {
      id,
      ownerPredatorId,
      species: preyRig.species,
      speciesId: preyRig.species.id,
      speciesName: preyRig.species.name,
      isJuvenile,
      x,
      y: groundY,
      z,
      heading,
      fallSide,
      fallProgress: 0,
      terrainAlignQuat,
      pivotGroup,
      rig: preyRig,
      life: DEFAULT_CARCASS_LIFE_SEC,
      maxLife: DEFAULT_CARCASS_LIFE_SEC,
      remainingBites: maxBites,
      maxBites,
      chopsProgress: 0,
      totalChopsRequired: computed.totalChopsRequired,
      harvestPercent: 100,
      cladeGroup: computed.cladeGroup,
      baseTotalDrops: computed.totals,
      torsoRadius,
      depletedTimer: 14.0,
      raptorScavenged: false,
      raptorBiteCount: 0,
    };

    this.carcasses.set(id, carcass);
    return carcass;
  }

  public getCarcass(id: string | null | undefined): DownedCarcass | null {
    if (!id) return null;
    return this.carcasses.get(id) ?? null;
  }

  /**
   * Finds the nearest active carcass with remaining food/harvest within maxRange.
   * When freshOnly is true, returns carcasses within their fresh-scent attraction window (~60s).
   */
  public findNearestEdibleCarcass(
    x: number,
    z: number,
    maxRange: number,
    freshOnly = false
  ): DownedCarcass | null {
    let best: DownedCarcass | null = null;
    let bestD = maxRange;
    for (const c of this.carcasses.values()) {
      if (c.remainingBites <= 0 || c.harvestPercent <= 0) continue;
      if (freshOnly && c.maxLife - c.life > 60.0) continue;
      const d = Math.hypot(c.x - x, c.z - z);
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    return best;
  }

  /**
   * Finds the best scavengeable carcass within maxRange, giving strong priority to a preferred species
   * (e.g. 'albertosaurus' for Horseshoe Canyon raptor scavenging).
   */
  public findNearestScavengeableCarcass(
    x: number,
    z: number,
    maxRange: number,
    preferSpeciesId?: string
  ): DownedCarcass | null {
    let best: DownedCarcass | null = null;
    let bestScore = maxRange;
    for (const c of this.carcasses.values()) {
      if (c.remainingBites <= 0 || c.harvestPercent <= 0) continue;
      const d = Math.hypot(c.x - x, c.z - z);
      if (d > maxRange) continue;
      const score = preferSpeciesId && c.speciesId === preferSpeciesId ? d - 18.0 : d;
      if (score < bestScore) {
        bestScore = score;
        best = c;
      }
    }
    return best;
  }

  /**
   * Records raking raptor scavenging tooth marks on a downed carcass (2026 UofA ecology).
   */
  public markRaptorScavenged(carcassId: string): boolean {
    const c = this.carcasses.get(carcassId);
    if (!c) return false;
    c.raptorScavenged = true;
    c.raptorBiteCount = (c.raptorBiteCount ?? 0) + 1;
    return true;
  }

  /**
   * Finds the closest downed carcass intersected by the sight ray (Bio-Scanner or player look).
   */
  public findTargetedCarcass(
    rayOrigin: THREE.Vector3,
    rayDir: THREE.Vector3,
    maxDistance = 12.0,
    onlyHarvestable = false
  ): DownedCarcass | null {
    let best: DownedCarcass | null = null;
    let bestT = maxDistance;
    for (const c of this.carcasses.values()) {
      if (onlyHarvestable && (c.harvestPercent <= 0 || c.remainingBites <= 0)) continue;
      const cx = c.x;
      const cy = c.y + Math.max(0.28, c.torsoRadius * 0.65);
      const cz = c.z;
      const vx = cx - rayOrigin.x;
      const vy = cy - rayOrigin.y;
      const vz = cz - rayOrigin.z;
      const t = vx * rayDir.x + vy * rayDir.y + vz * rayDir.z;
      if (t < 0.25 || t > bestT) continue;
      const px = rayOrigin.x + rayDir.x * t - cx;
      const py = rayOrigin.y + rayDir.y * t - cy;
      const pz = rayOrigin.z + rayDir.z * t - cz;
      const perpSq = px * px + py * py + pz * pz;
      const hitRadius = Math.max(1.6, c.torsoRadius * 2.2);
      if (perpSq <= hitRadius * hitRadius) {
        bestT = t;
        best = c;
      }
    }
    return best;
  }

  /**
   * Finds the best harvestable carcass under the player's aim OR right at the player's feet.
   */
  public findHarvestableTarget(
    playerPos: THREE.Vector3,
    rayOrigin: THREE.Vector3,
    rayDir: THREE.Vector3,
    maxRange = 4.6
  ): { carcass: DownedCarcass; prompt: string } | null {
    const aimed = this.findTargetedCarcass(rayOrigin, rayDir, maxRange + 2.0, true);
    let target = aimed;
    if (target) {
      const flatDist = Math.hypot(target.x - playerPos.x, target.z - playerPos.z);
      if (flatDist > maxRange + target.torsoRadius * 1.15) {
        target = null;
      }
    }
    if (!target) {
      let bestD = Infinity;
      for (const c of this.carcasses.values()) {
        if (c.harvestPercent <= 0 || c.remainingBites <= 0) continue;
        const d = Math.hypot(c.x - playerPos.x, c.z - playerPos.z);
        const dy = Math.abs(c.y - playerPos.y);
        const reach = maxRange + c.torsoRadius * 0.9;
        if (d <= reach && dy <= 3.6 && d < bestD) {
          bestD = d;
          target = c;
        }
      }
    }
    if (!target) return null;
    const pctTag = target.harvestPercent < 100 ? ` (${target.harvestPercent}%)` : '';
    return {
      carcass: target,
      prompt: `[E] Harvest ${target.speciesName} Carcass${pctTag} (or Strike with Tool)`,
    };
  }

  /**
   * Harvests a chunk from a downed carcass using either bare hands ([E]) or an active tool ([LMB]).
   * Striking with Axe, Spear, or Knife/Halberd grants ~50% yield & speed bonus!
   */
  public harvestCarcass(
    carcassId: string,
    toolMode: HarvestToolMode,
    fxOrigin?: THREE.Vector3,
    fxHeading = 0
  ): CarcassHarvestResult | null {
    const c = this.carcasses.get(carcassId);
    if (!c || c.harvestPercent <= 0 || c.remainingBites <= 0) return null;

    const hasToolBonus = toolMode === 'axe' || toolMode === 'spear';
    const speedMult = hasToolBonus ? 1.5 : toolMode === 'hammer' ? 1.15 : 1.0;
    const yieldMult = hasToolBonus ? 1.5 : toolMode === 'hammer' ? 1.15 : 1.0;

    const prevProgress = c.chopsProgress;
    const nextProgress = Math.min(c.totalChopsRequired, prevProgress + speedMult);
    const prevFrac = prevProgress / Math.max(1, c.totalChopsRequired);
    const nextFrac = nextProgress / Math.max(1, c.totalChopsRequired);
    const deltaFrac = Math.max(0, nextFrac - prevFrac);

    c.chopsProgress = nextProgress;
    const remFrac = Math.max(0, 1.0 - nextFrac);
    c.harvestPercent = Math.max(0, Math.round(remFrac * 100));
    c.remainingBites = c.harvestPercent <= 0 ? 0 : Math.max(1, Math.ceil(remFrac * c.maxBites));

    const isFinalHarvest = c.harvestPercent <= 0;
    const drops = createEmptyDrops();
    const base = c.baseTotalDrops;

    // Deterministic cumulative-bucket allocation scaled by yieldMult so every chop feels crisp
    // and striking with Axe/Spear cleanly grants ~50% more total harvest!
    const computeChunk = (baseTotal: number, allowMinOne: boolean): number => {
      if (baseTotal <= 0) return 0;
      const prevCum = Math.round(baseTotal * prevFrac * yieldMult);
      const nextCum = Math.round(baseTotal * nextFrac * yieldMult);
      let gained = Math.max(0, nextCum - prevCum);
      if (allowMinOne && gained === 0 && deltaFrac > 0.15) {
        gained = 1;
      }
      return gained;
    };

    drops.primeMeat = computeChunk(base.primeMeat, isFinalHarvest && base.primeMeat > 0);
    drops.rawMeat = computeChunk(base.rawMeat, isFinalHarvest && base.rawMeat > 0);
    drops.marineFillet = computeChunk(base.marineFillet, isFinalHarvest && base.marineFillet > 0);
    drops.hide = computeChunk(base.hide, isFinalHarvest && base.hide > 0);
    drops.fossilBone = computeChunk(base.fossilBone, isFinalHarvest && base.fossilBone > 0);
    drops.feathers = computeChunk(base.feathers, isFinalHarvest && base.feathers > 0);
    drops.sharpClawsFangs = computeChunk(base.sharpClawsFangs, isFinalHarvest && base.sharpClawsFangs > 0);
    drops.armorPlateShards = computeChunk(base.armorPlateShards, isFinalHarvest && base.armorPlateShards > 0);
    drops.blubberOil = computeChunk(base.blubberOil, isFinalHarvest && base.blubberOil > 0);
    drops.thickFurPelt = computeChunk(base.thickFurPelt, isFinalHarvest && base.thickFurPelt > 0);
    drops.ivoryTuskShards = computeChunk(base.ivoryTuskShards, isFinalHarvest && base.ivoryTuskShards > 0);
    drops.chitinShell = computeChunk(base.chitinShell, isFinalHarvest && base.chitinShell > 0);
    drops.venomGland = computeChunk(base.venomGland, isFinalHarvest && base.venomGland > 0);

    // Subtle visual ribcage / body settle on every harvest strike
    const chest = c.rig.bones.get('chest');
    if (chest) {
      const ratio = c.harvestPercent / 100;
      chest.group.scale.set(0.84 + ratio * 0.16, 0.80 + ratio * 0.20, 0.90 + ratio * 0.10);
    }

    if (fxOrigin) {
      _particlePosScratch.set(c.x, c.y + Math.max(0.18, c.torsoRadius * 0.42), c.z);
    } else {
      _particlePosScratch.set(c.x, c.y + Math.max(0.18, c.torsoRadius * 0.42), c.z);
    }
    this.emitTearParticles(_particlePosScratch.x, _particlePosScratch.y, _particlePosScratch.z, fxHeading, c.y);

    if (isFinalHarvest) {
      c.remainingBites = 0;
      c.depletedTimer = 1.6;
    }

    const summaryLabel = formatHarvestSummary(drops);
    const xpAwarded = isFinalHarvest ? 35 : 10;

    return {
      harvested: true,
      carcassId: c.id,
      speciesName: c.speciesName,
      isFinalHarvest,
      remainingPercent: c.harvestPercent,
      toolBonusApplied: hasToolBonus,
      xpAwarded,
      drops,
      summaryLabel,
    };
  }

  /**
   * Computes the exact predator stand point (~1.5m from the downed torso rib/flank)
   * and the target ribcage world position so the predator lowers its jaws cleanly onto the flank.
   */
  public getFlankFeedPosition(
    carcass: DownedCarcass,
    predatorX: number,
    predatorZ: number
  ): { standX: number; standZ: number; ribX: number; ribY: number; ribZ: number } {
    const rightX = Math.cos(carcass.heading);
    const rightZ = -Math.sin(carcass.heading);

    const toPredDot = (predatorX - carcass.x) * rightX + (predatorZ - carcass.z) * rightZ;
    const side = toPredDot >= 0 ? 1 : -1;

    const standDist = THREE.MathUtils.clamp(carcass.torsoRadius + 1.15, 1.35, 2.35);
    const standX = carcass.x + rightX * side * standDist;
    const standZ = carcass.z + rightZ * side * standDist;

    const ribX = carcass.x + rightX * side * (carcass.torsoRadius * 0.35);
    const ribZ = carcass.z + rightZ * side * (carcass.torsoRadius * 0.35);
    const ribY = carcass.y + Math.max(0.22, carcass.torsoRadius * 0.45);

    return { standX, standZ, ribX, ribY, ribZ };
  }

  /**
   * Consumes 1 bite charge during the wild predator/scavenger Tear & Pull feeding phase.
   */
  public consumeBite(carcassId: string, mouthWorldPos: THREE.Vector3, predatorHeading: number): boolean {
    const c = this.carcasses.get(carcassId);
    if (!c || c.remainingBites <= 0) return false;

    c.remainingBites = Math.max(0, c.remainingBites - 1);
    const stepFrac = 1 / Math.max(1, c.maxBites);
    c.chopsProgress = Math.min(c.totalChopsRequired, c.chopsProgress + c.totalChopsRequired * stepFrac);
    c.harvestPercent = c.remainingBites <= 0 ? 0 : Math.max(0, Math.round((c.remainingBites / c.maxBites) * 100));
    if (c.remainingBites <= 0) {
      c.depletedTimer = Math.min(c.depletedTimer, 6.0);
    }

    const chest = c.rig.bones.get('chest');
    if (chest) {
      const ratio = c.remainingBites / Math.max(1, c.maxBites);
      chest.group.scale.set(
        0.86 + ratio * 0.14,
        0.84 + ratio * 0.16,
        0.92 + ratio * 0.08
      );
    }

    this.emitTearParticles(mouthWorldPos.x, mouthWorldPos.y, mouthWorldPos.z, predatorHeading, c.y);
    return true;
  }

  /**
   * Emits small pooled Blockbench meat-scrap & dry-dust particles during carcass tearing/harvesting.
   */
  public emitTearParticles(x: number, y: number, z: number, heading: number, groundY: number) {
    const mode = CarcassSystem.fxMode;
    const backX = -Math.sin(heading);
    const backZ = -Math.cos(heading);
    const desiredCount = mode === 'documentary' ? 8 : 4;
    let spawned = 0;

    for (let i = 0; i < this.particlePool.length && spawned < desiredCount; i++) {
      const p = this.particlePool[i];
      if (p.active) continue;
      if (mode === 'minimal' && !p.isDust) continue;

      p.active = true;
      p.maxLife = p.isDust ? 0.65 + Math.random() * 0.4 : 0.75 + Math.random() * 0.45;
      p.life = p.maxLife;
      p.groundY = groundY + 0.04;

      const spread = (Math.random() - 0.5) * 2.2;
      const pull = 0.6 + Math.random() * 1.4;
      p.vx = backX * pull + Math.cos(heading) * spread * 0.7;
      p.vz = backZ * pull - Math.sin(heading) * spread * 0.7;
      p.vy = p.isDust ? 0.9 + Math.random() * 1.1 : 1.5 + Math.random() * 1.8;
      p.vrx = (Math.random() - 0.5) * 10.0;
      p.vrz = (Math.random() - 0.5) * 10.0;

      p.mesh.position.set(
        x + (Math.random() - 0.5) * 0.25,
        Math.max(groundY + 0.12, y),
        z + (Math.random() - 0.5) * 0.25
      );
      p.mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      const s = p.isDust ? 0.75 + Math.random() * 0.65 : 0.6 + Math.random() * 0.55;
      p.mesh.scale.setScalar(s);
      p.mesh.visible = true;
      spawned++;
    }
  }

  /**
   * Smoothly animates knockdown pose (rotate torso onto side aligned to terrain, relax legs,
   * neck, head, jaw & tail on the ground), updates pooled tear particles, and enforces ~90s
   * lifetime, 0% depletion fade & chunk-unload disposal.
   */
  public update(delta: number, playerPos: THREE.Vector3) {
    const dt = Math.min(delta, 0.05);

    for (const [id, c] of Array.from(this.carcasses.entries())) {
      c.life -= dt;
      if (c.remainingBites <= 0 || c.harvestPercent <= 0) {
        c.depletedTimer -= dt;
      }

      const distToPlayer = Math.hypot(c.x - playerPos.x, c.z - playerPos.z);
      if (c.life <= 0 || c.depletedTimer <= 0 || distToPlayer > CHUNK_UNLOAD_DISPOSE_DIST) {
        this.removeCarcass(id);
        continue;
      }

      if (c.fallProgress < 1.0) {
        c.fallProgress = Math.min(1.0, c.fallProgress + dt / 0.85);
        const ease = 1.0 - Math.pow(1.0 - c.fallProgress, 3);
        const side = c.fallSide;
        const isFlat = classifyCarcassProfile(c.species).isFlatBodyPlan;

        const rollAngle = side * (isFlat ? Math.PI * 0.18 : Math.PI * 0.475) * ease;
        _eulerScratch.set((isFlat ? 0.09 : 0.05) * ease, c.heading, rollAngle, 'YXZ');
        c.rig.rootGroup.rotation.copy(_eulerScratch);

        const lieHeight = Math.max(isFlat ? 0.04 : 0.08, c.torsoRadius * (isFlat ? 0.25 : 0.46)) * ease;
        const sideShift = -side * (c.torsoRadius * (isFlat ? 0.15 : 0.42)) * ease;
        c.rig.rootGroup.position.set(
          Math.cos(c.heading) * sideShift,
          lieHeight,
          -Math.sin(c.heading) * sideShift
        );

        const limbRelax = (name: string, rx: number, rz: number) => {
          const b = c.rig.bones.get(name);
          if (!b) return;
          b.group.rotation.x = THREE.MathUtils.lerp(b.group.rotation.x, b.initialRotation.x + rx, ease);
          b.group.rotation.z = THREE.MathUtils.lerp(b.group.rotation.z, b.initialRotation.z + rz, ease);
        };

        limbRelax('thigh_L', 0.42, -side * 0.18);
        limbRelax('thigh_R', -0.28, -side * 0.26);
        limbRelax('leg_hind_L', 0.36, -side * 0.16);
        limbRelax('leg_hind_R', -0.22, -side * 0.24);
        limbRelax('shin_L', 0.55, 0);
        limbRelax('shin_R', 0.32, 0);
        limbRelax('ankle_L', -0.35, 0);
        limbRelax('ankle_R', -0.24, 0);
        limbRelax('leg_fore_L', 0.44, -side * 0.20);
        limbRelax('leg_fore_R', -0.18, -side * 0.25);
        limbRelax('arm_L', 0.48, -side * 0.18);
        limbRelax('arm_R', 0.22, -side * 0.24);

        for (let i = 1; i <= 7; i++) {
          const n = c.rig.bones.get(`neck_0${i}`);
          if (n) {
            n.group.rotation.x = THREE.MathUtils.lerp(n.group.rotation.x, n.initialRotation.x + 0.08, ease);
            n.group.rotation.y = THREE.MathUtils.lerp(n.group.rotation.y, n.initialRotation.y - side * 0.09, ease);
          }
        }
        const head = c.rig.bones.get('head');
        if (head) {
          head.group.rotation.x = THREE.MathUtils.lerp(head.group.rotation.x, head.initialRotation.x + 0.14, ease);
          head.group.rotation.y = THREE.MathUtils.lerp(head.group.rotation.y, head.initialRotation.y - side * 0.16, ease);
        }
        const jaw = c.rig.bones.get('jaw');
        if (jaw) {
          jaw.group.rotation.x = THREE.MathUtils.lerp(jaw.group.rotation.x, jaw.initialRotation.x + 0.22, ease);
        }

        for (let i = 1; i <= 5; i++) {
          const t = c.rig.bones.get(`tail_0${i}`);
          if (t) {
            t.group.rotation.y = THREE.MathUtils.lerp(t.group.rotation.y, t.initialRotation.y + side * 0.08 * i, ease);
            t.group.rotation.x = THREE.MathUtils.lerp(t.group.rotation.x, t.initialRotation.x - 0.03, ease);
          }
        }
      }

      const timeRemaining = c.remainingBites <= 0 || c.harvestPercent <= 0 ? c.depletedTimer : c.life;
      if (timeRemaining < 1.6) {
        const fadeT = Math.max(0, timeRemaining / 1.6);
        c.pivotGroup.position.y = c.y + 0.02 - (1.0 - fadeT) * Math.max(0.35, c.torsoRadius * 0.9);
      }
    }

    for (let i = 0; i < this.particlePool.length; i++) {
      const p = this.particlePool[i];
      if (!p.active) continue;

      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }

      const grav = p.isDust ? -2.8 : -11.5;
      p.vy += grav * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;

      if (p.mesh.position.y < p.groundY) {
        p.mesh.position.y = p.groundY;
        p.vx *= 0.45;
        p.vz *= 0.45;
        p.vy = Math.abs(p.vy) * 0.18;
      }

      p.mesh.rotation.x += p.vrx * dt;
      p.mesh.rotation.z += p.vrz * dt;

      const lifeFrac = p.life / p.maxLife;
      if (lifeFrac < 0.35) {
        p.mesh.scale.multiplyScalar(0.92);
      }
    }
  }

  public removeCarcass(id: string) {
    const c = this.carcasses.get(id);
    if (!c) return;

    CollisionSystem.removeGlobalStaticCollider(id);
    c.pivotGroup.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const geo = (obj as THREE.Mesh).geometry;
        if (geo && !geo.userData?._sharedSpeciesAsset) {
          geo.dispose();
        }
      }
    });
    this.scene.remove(c.pivotGroup);
    this.carcasses.delete(id);
  }

  public dispose() {
    for (const id of Array.from(this.carcasses.keys())) {
      this.removeCarcass(id);
    }
    for (const p of this.particlePool) {
      this.scene.remove(p.mesh);
    }
    this.particlePool = [];
    this.scrapGeo.dispose();
    this.dustGeo.dispose();
  }
}

