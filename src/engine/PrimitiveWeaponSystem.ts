import * as THREE from 'three';
import { RealTerrainDEM } from './RealTerrainDEM';
import { AssetCache } from './AssetCache';
import { CollisionSystem } from './CollisionSystem';
import { RealAudioEngine } from './RealAudioEngine';
import { FloraLifecycleSystem } from './FloraLifecycleSystem';
import { SmartSpawner } from './SmartSpawner';
import { BaseBuilderSystem } from './BaseBuilderSystem';
import { bakeStaticGroupToAtlasMesh } from './RigOptimizationUtils';
import { getSpeciesArmorProfile } from './CreatureAI';

export type PrimitiveRecipeId =
  | 'wood_spear'
  | 'stone_spear'
  | 'ore_hunting_pike'
  | 'wood_bow'
  | 'wood_arrows'
  | 'stone_arrows'
  | 'ore_arrows'
  | 'fletched_stone_arrows'
  | 'tranq_darts'
  | 'heavy_tranq_darts';

export type ArrowTier = 'wood' | 'stone' | 'ore' | 'fletched_stone';
export type TranqTier = 'standard' | 'heavy';
export type ProjectileKind =
  | 'wood_spear'
  | 'stone_spear'
  | 'wood_arrow'
  | 'stone_arrow'
  | 'ore_arrow'
  | 'fletched_stone_arrow'
  | 'tranq_dart'
  | 'heavy_tranq_dart'
  | 'magnum_round';

export interface PrimitiveWeaponRecipe {
  id: PrimitiveRecipeId;
  name: string;
  shortName: string;
  timberCost: number;
  stoneCost: number;
  oreCost?: number;
  fiberCost?: number;
  resinCost?: number;
  hideCost?: number;
  featherCost?: number;
  yieldLabel: string;
  description: string;
}

export const PRIMITIVE_WEAPON_RECIPES: PrimitiveWeaponRecipe[] = [
  {
    id: 'wood_spear',
    name: 'Wood Spear',
    shortName: 'Wood Spear',
    timberCost: 2,
    stoneCost: 0,
    yieldLabel: '+1 Spear',
    description: 'Fire-hardened wooden pole. Fast melee thrust [LMB] & throwable [Hold RMB].',
  },
  {
    id: 'stone_spear',
    name: 'Flint-Tipped Spear',
    shortName: 'Flint Spear',
    timberCost: 2,
    stoneCost: 2,
    fiberCost: 2,
    resinCost: 1,
    yieldLabel: '+1 Spear',
    description: 'Longer-reach flint spearhead with bonus stagger against charging predators & bleed.',
  },
  {
    id: 'ore_hunting_pike',
    name: 'Ore-Forged Hunting Pike',
    shortName: 'Hunting Pike',
    timberCost: 3,
    stoneCost: 0,
    oreCost: 3,
    hideCost: 2,
    resinCost: 1,
    yieldLabel: 'Pike',
    description: 'Heavy high-damage melee polearm (5.2m reach) for tough Cretaceous carnivores.',
  },
  {
    id: 'wood_bow',
    name: 'Expedition Field Bow',
    shortName: 'Field Bow',
    timberCost: 3,
    stoneCost: 0,
    fiberCost: 3,
    resinCost: 1,
    yieldLabel: 'Bow',
    description: 'Resin-backed recurve hunting bow. [Hold LMB] to draw, release to fire.',
  },
  {
    id: 'wood_arrows',
    name: 'Wood Arrows (×5)',
    shortName: 'Wood Arr ×5',
    timberCost: 1,
    stoneCost: 0,
    yieldLabel: '+5 Arrows',
    description: 'Lightweight sharpened shafts with pixel feather fletching.',
  },
  {
    id: 'stone_arrows',
    name: 'Flint Arrows (×6)',
    shortName: 'Flint Arr ×6',
    timberCost: 1,
    stoneCost: 1,
    fiberCost: 1,
    yieldLabel: '+6 Arrows',
    description: 'Knapped flint arrowheads. Flatter arc, high velocity, strong armor penetration.',
  },
  {
    id: 'ore_arrows',
    name: 'Ore-Tipped Arrows (×6)',
    shortName: 'Ore Arr ×6',
    timberCost: 1,
    stoneCost: 0,
    oreCost: 1,
    fiberCost: 1,
    yieldLabel: '+6 Arrows',
    description: 'Heavy iron-forged bodkin arrows that punch through predator hide & armor.',
  },
  {
    id: 'fletched_stone_arrows',
    name: 'Fletched Stone Arrows (×5)',
    shortName: 'Fletched ×5',
    timberCost: 1,
    stoneCost: 1,
    featherCost: 1,
    yieldLabel: '+5 Arrows',
    description: 'Precision bird-feathered flint arrows. Laser-flat flight arc & high velocity!',
  },
  {
    id: 'tranq_darts',
    name: 'Tranq Darts (×5)',
    shortName: 'Tranq Dart ×5',
    timberCost: 1,
    stoneCost: 1,
    yieldLabel: '+5 Darts',
    description: 'Cyan-tipped non-lethal sedation darts for the [6] Tranq Rifle (+50 Torpor).',
  },
  {
    id: 'heavy_tranq_darts',
    name: 'Heavy Tranq Darts (×3)',
    shortName: 'Heavy Dart ×3',
    timberCost: 2,
    stoneCost: 2,
    yieldLabel: '+3 Heavy',
    description: 'Amber-chambered high-potency sedation darts for apexes & sauropods (+100 Torpor).',
  },
];

export interface WeaponInventoryState {
  woodSpears: number;
  stoneSpears: number;
  hasOrePike: boolean;
  hasWoodBow: boolean;
  woodArrows: number;
  stoneArrows: number;
  oreArrows: number;
  fletchedStoneArrows: number;
  feathers: number;
  activeArrowTier: ArrowTier;
  tranqDarts: number;
  heavyTranqDarts: number;
  activeTranqTier: TranqTier;
  pickaxeTier: 1 | 2 | 3;
  hasObsidianPickaxe: boolean;
  hasTitaniumCorePickaxe: boolean;
  hasCrystalHalberd: boolean;
  hasCrystalMagnum: boolean;
  magnumAmmo: number;
}

export interface ProjectileEvent {
  kind: 'hit' | 'crit' | 'deflect' | 'kill' | 'stick' | 'pickup' | 'tranq_hit' | 'tranq_sleep';
  message: string;
  xpAwarded: number;
  shakeIntensity: number;
  tone: 'timber' | 'stone' | 'build' | 'info' | 'warn';
  creatureId?: string;
  isArmoredDeflect?: boolean;
  isWeakPointCrit?: boolean;
  rawMeatAwarded?: number;
  hideAwarded?: number;
}

interface ActiveProjectile {
  id: string;
  kind: ProjectileKind;
  mesh: THREE.Group;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  gravity: number;
  damage: number;
  isCrouchingShot: boolean;
  state: 'flying' | 'embedded_world' | 'embedded_creature' | 'deflected';
  age: number;
  embeddedAge: number;
  attachedCreatureId?: string;
  attachedRig?: THREE.Object3D;
  localOffset?: THREE.Vector3;
  localQuat?: THREE.Quaternion;
}

const STORAGE_KEY = 'strata_primitive_weapons_v1';
const MAX_EMBEDDED_PROJECTILES = 36;
const COMBAT_LOCK_TTL_MS = 6000;

const _prevPos = new THREE.Vector3();
const _stepDelta = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();
const _upVec = new THREE.Vector3(0, 1, 0);
const _tmpWorldPos = new THREE.Vector3();
const _tmpInvMat = new THREE.Matrix4();
const _tmpParentQuat = new THREE.Quaternion();

/**
 * PrimitiveWeaponSystem.ts
 * Strict Blockbench (BoxGeometry ONLY + NearestFilter pixel textures) primitive weapon crafting,
 * spear melee thrust + thrown ballistics, bow & two arrow tiers, armor deflection, stealth crouch crits,
 * and embedded recoverable projectiles (world, cabin walls, trees, and creatures).
 */
export class PrimitiveWeaponSystem {
  private scene: THREE.Scene;
  private projectiles: ActiveProjectile[] = [];
  private projectilePool: Map<ProjectileKind, THREE.Group[]> = new Map();
  private projCounter = 1;
  private lastCombatHitCreatureId: string | null = null;
  private lastCombatHitAtMs = 0;

  // Shared strict Blockbench materials
  private woodShaftMat: THREE.MeshStandardMaterial;
  private fireTipMat: THREE.MeshStandardMaterial;
  private cordageMat: THREE.MeshStandardMaterial;
  private flintMat: THREE.MeshStandardMaterial;
  private flintEdgeMat: THREE.MeshStandardMaterial;
  private oreBladeMat: THREE.MeshStandardMaterial;
  private fletchWoodMat: THREE.MeshStandardMaterial;
  private fletchStoneMat: THREE.MeshStandardMaterial;
  private fletchOreMat: THREE.MeshStandardMaterial;
  private fletchGoldMat: THREE.MeshStandardMaterial;
  private steelDartMat: THREE.MeshStandardMaterial;
  private cyanSerumMat: THREE.MeshStandardMaterial;
  private amberSerumMat: THREE.MeshStandardMaterial;

  public inventory: WeaponInventoryState;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.woodShaftMat = AssetCache.getPixelPaintMaterial('#9c6b3f', 0.82, 0.03);
    this.fireTipMat = AssetCache.getPixelPaintMaterial('#4d331d', 0.86, 0.04);
    this.cordageMat = AssetCache.getPixelPaintMaterial('#c9b183', 0.90, 0.02);
    this.flintMat = AssetCache.getPixelPaintMaterial('#383d44', 0.44, 0.22);
    this.flintEdgeMat = AssetCache.getPixelPaintMaterial('#707a86', 0.32, 0.35);
    this.oreBladeMat = AssetCache.getPixelPaintMaterial('#8f9aa6', 0.28, 0.72);
    this.fletchWoodMat = AssetCache.getPixelPaintMaterial('#e6dfd1', 0.88, 0.02);
    this.fletchStoneMat = AssetCache.getPixelPaintMaterial('#d65a3a', 0.82, 0.03);
    this.fletchOreMat = AssetCache.getPixelPaintMaterial('#38bdf8', 0.68, 0.14);
    this.fletchGoldMat = AssetCache.getPixelPaintMaterial('#f0be4a', 0.72, 0.08);
    this.steelDartMat = AssetCache.getPixelPaintMaterial('#2f3740', 0.35, 0.76);
    this.cyanSerumMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x0891b2,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    });
    this.amberSerumMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    });

    this.inventory = this.loadInventory();
  }

  private loadInventory(): WeaponInventoryState {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const p = JSON.parse(raw) as Partial<WeaponInventoryState>;
        return {
          woodSpears: typeof p.woodSpears === 'number' ? Math.max(0, p.woodSpears) : 1,
          stoneSpears: typeof p.stoneSpears === 'number' ? Math.max(0, p.stoneSpears) : 0,
          hasOrePike: !!p.hasOrePike,
          hasWoodBow: !!p.hasWoodBow,
          woodArrows: typeof p.woodArrows === 'number' ? Math.max(0, p.woodArrows) : 0,
          stoneArrows: typeof p.stoneArrows === 'number' ? Math.max(0, p.stoneArrows) : 0,
          oreArrows: typeof p.oreArrows === 'number' ? Math.max(0, p.oreArrows) : 0,
          fletchedStoneArrows: typeof p.fletchedStoneArrows === 'number' ? Math.max(0, p.fletchedStoneArrows) : 0,
          feathers: typeof p.feathers === 'number' ? Math.max(0, p.feathers) : 0,
          activeArrowTier:
            p.activeArrowTier === 'fletched_stone'
              ? 'fletched_stone'
              : p.activeArrowTier === 'ore'
                ? 'ore'
                : p.activeArrowTier === 'stone'
                  ? 'stone'
                  : 'wood',
          tranqDarts: typeof p.tranqDarts === 'number' ? Math.max(0, p.tranqDarts) : 10,
          heavyTranqDarts: typeof p.heavyTranqDarts === 'number' ? Math.max(0, p.heavyTranqDarts) : 2,
          activeTranqTier: p.activeTranqTier === 'heavy' ? 'heavy' : 'standard',
          pickaxeTier: p.pickaxeTier === 3 ? 3 : p.pickaxeTier === 2 ? 2 : 1,
          hasObsidianPickaxe: !!p.hasObsidianPickaxe || p.pickaxeTier === 2 || p.pickaxeTier === 3,
          hasTitaniumCorePickaxe: !!p.hasTitaniumCorePickaxe || p.pickaxeTier === 3,
          hasCrystalHalberd: !!p.hasCrystalHalberd,
          hasCrystalMagnum: !!p.hasCrystalMagnum,
          magnumAmmo: typeof p.magnumAmmo === 'number' ? Math.max(0, p.magnumAmmo) : 0,
        };
      }
    } catch {
      // Ignore storage error
    }
    // Starter loadout includes 1 Wood Spear + 10 Tranq Darts + 2 Heavy Darts!
    return {
      woodSpears: 1,
      stoneSpears: 0,
      hasOrePike: false,
      hasWoodBow: false,
      woodArrows: 0,
      stoneArrows: 0,
      oreArrows: 0,
      fletchedStoneArrows: 0,
      feathers: 0,
      activeArrowTier: 'wood',
      tranqDarts: 10,
      heavyTranqDarts: 2,
      activeTranqTier: 'standard',
      pickaxeTier: 1,
      hasObsidianPickaxe: false,
      hasTitaniumCorePickaxe: false,
      hasCrystalHalberd: false,
      hasCrystalMagnum: false,
      magnumAmmo: 0,
    };
  }

  public saveInventory(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.inventory));
    } catch {
      // Ignore storage error
    }
  }

  public getInventorySnapshot(): WeaponInventoryState {
    return { ...this.inventory };
  }

  public recordCombatHit(creatureId: string | undefined, nowMs = performance.now()): void {
    if (!creatureId) return;
    this.lastCombatHitCreatureId = creatureId;
    this.lastCombatHitAtMs = nowMs;
  }

  public getRecentCombatHitCreatureId(nowMs = performance.now()): string | null {
    if (!this.lastCombatHitCreatureId) return null;
    if (nowMs - this.lastCombatHitAtMs > COMBAT_LOCK_TTL_MS) {
      this.lastCombatHitCreatureId = null;
      return null;
    }
    return this.lastCombatHitCreatureId;
  }

  public addFeathers(count: number): void {
    if (count <= 0) return;
    this.inventory.feathers += count;
    this.saveInventory();
  }

  public toggleArrowTier(): ArrowTier {
    const order: ArrowTier[] = ['wood', 'stone', 'ore', 'fletched_stone'];
    const idx = order.indexOf(this.inventory.activeArrowTier);
    this.inventory.activeArrowTier = order[(idx + 1) % order.length];
    this.saveInventory();
    return this.inventory.activeArrowTier;
  }

  public setArrowTier(tier: ArrowTier): void {
    this.inventory.activeArrowTier = tier;
    this.saveInventory();
  }

  public toggleTranqTier(): TranqTier {
    this.inventory.activeTranqTier = this.inventory.activeTranqTier === 'standard' ? 'heavy' : 'standard';
    this.saveInventory();
    return this.inventory.activeTranqTier;
  }

  public restockTranqDarts(): { addedStd: number; addedHeavy: number } {
    const prevStd = this.inventory.tranqDarts;
    const prevHeavy = this.inventory.heavyTranqDarts;
    this.inventory.tranqDarts = Math.min(40, Math.max(10, prevStd + 6));
    this.inventory.heavyTranqDarts = Math.min(18, Math.max(2, prevHeavy + 2));
    this.saveInventory();
    return {
      addedStd: this.inventory.tranqDarts - prevStd,
      addedHeavy: this.inventory.heavyTranqDarts - prevHeavy,
    };
  }

  public addTranqDarts(stdCount: number, heavyCount = 0): void {
    if (stdCount > 0) {
      this.inventory.tranqDarts = Math.min(99, this.inventory.tranqDarts + stdCount);
    }
    if (heavyCount > 0) {
      this.inventory.heavyTranqDarts = Math.min(99, this.inventory.heavyTranqDarts + heavyCount);
    }
    this.saveInventory();
  }

  public craftRecipe(
    recipeId: PrimitiveRecipeId,
    materials: {
      timber: number;
      flint_stone: number;
      scrap_metal?: number;
      plant_fiber?: number;
      amber_resin?: number;
      hide?: number;
    },
    freeBuild: boolean
  ): { crafted: boolean; message: string; tone: 'timber' | 'stone' | 'build' | 'warn' } {
    const recipe = PRIMITIVE_WEAPON_RECIPES.find((r) => r.id === recipeId);
    if (!recipe) return { crafted: false, message: 'Unknown recipe', tone: 'warn' };

    if (recipeId === 'wood_bow' && this.inventory.hasWoodBow) {
      return { crafted: false, message: 'Expedition Field Bow already crafted ([4] to equip)', tone: 'warn' };
    }
    if (recipeId === 'ore_hunting_pike' && this.inventory.hasOrePike) {
      return { crafted: false, message: 'Ore-Forged Hunting Pike already crafted ([3] to equip)', tone: 'warn' };
    }

    const fCost = recipe.featherCost ?? 0;
    const oreCost = recipe.oreCost ?? 0;
    const fiberCost = recipe.fiberCost ?? 0;
    const resinCost = recipe.resinCost ?? 0;
    const hideCost = recipe.hideCost ?? 0;

    if (!freeBuild) {
      if (
        materials.timber < recipe.timberCost ||
        materials.flint_stone < recipe.stoneCost ||
        (oreCost > 0 && (materials.scrap_metal ?? 0) < oreCost) ||
        (fiberCost > 0 && (materials.plant_fiber ?? 0) < fiberCost) ||
        (resinCost > 0 && (materials.amber_resin ?? 0) < resinCost) ||
        (hideCost > 0 && (materials.hide ?? 0) < hideCost) ||
        this.inventory.feathers < fCost
      ) {
        const parts: string[] = [];
        if (recipe.timberCost > 0) parts.push(`${recipe.timberCost} Wood`);
        if (recipe.stoneCost > 0) parts.push(`${recipe.stoneCost} Flint`);
        if (oreCost > 0) parts.push(`${oreCost} Ore`);
        if (fiberCost > 0) parts.push(`${fiberCost} Fiber`);
        if (resinCost > 0) parts.push(`${resinCost} Resin`);
        if (hideCost > 0) parts.push(`${hideCost} Hide`);
        if (fCost > 0) parts.push(`${fCost} Feather`);
        return {
          crafted: false,
          message: `Need ${parts.join(' + ')}`,
          tone: 'warn',
        };
      }
      materials.timber -= recipe.timberCost;
      materials.flint_stone -= recipe.stoneCost;
      if (oreCost > 0 && materials.scrap_metal !== undefined) materials.scrap_metal -= oreCost;
      if (fiberCost > 0 && materials.plant_fiber !== undefined) materials.plant_fiber -= fiberCost;
      if (resinCost > 0 && materials.amber_resin !== undefined) materials.amber_resin -= resinCost;
      if (hideCost > 0 && materials.hide !== undefined) materials.hide -= hideCost;
      this.inventory.feathers -= fCost;
    }

    switch (recipeId) {
      case 'wood_spear':
        this.inventory.woodSpears += 1;
        RealAudioEngine.playAction('build_place', 0);
        this.saveInventory();
        return { crafted: true, message: `Crafted Wood Spear (${this.inventory.woodSpears} held · [3])`, tone: 'timber' };
      case 'stone_spear':
        this.inventory.stoneSpears += 1;
        RealAudioEngine.playAction('stone_chip', 0);
        this.saveInventory();
        return { crafted: true, message: `Crafted Flint-Tipped Spear (${this.inventory.stoneSpears} held · [3])`, tone: 'stone' };
      case 'ore_hunting_pike':
        this.inventory.hasOrePike = true;
        RealAudioEngine.playAction('stone_pierce', 0);
        this.saveInventory();
        return { crafted: true, message: 'Forged Ore Hunting Pike! Press [3] to equip heavy 5.2m polearm.', tone: 'build' };
      case 'wood_bow':
        this.inventory.hasWoodBow = true;
        if (
          this.inventory.woodArrows === 0 &&
          this.inventory.stoneArrows === 0 &&
          this.inventory.oreArrows === 0 &&
          this.inventory.fletchedStoneArrows === 0
        ) {
          this.inventory.stoneArrows = 5;
          this.inventory.activeArrowTier = 'stone';
        }
        RealAudioEngine.playAction('bow_release', 0);
        this.saveInventory();
        return { crafted: true, message: 'Crafted Expedition Field Bow (+5 Starter Flint Arrows · [4])', tone: 'build' };
      case 'wood_arrows':
        this.inventory.woodArrows += 5;
        RealAudioEngine.playAction('build_place', 0);
        this.saveInventory();
        return { crafted: true, message: `Crafted +5 Wood Arrows (${this.inventory.woodArrows} total)`, tone: 'timber' };
      case 'stone_arrows':
        this.inventory.stoneArrows += 6;
        this.inventory.activeArrowTier = 'stone';
        RealAudioEngine.playAction('stone_chip', 0);
        this.saveInventory();
        return { crafted: true, message: `Crafted +6 Flint Arrows (${this.inventory.stoneArrows} total)`, tone: 'stone' };
      case 'ore_arrows':
        this.inventory.oreArrows += 6;
        this.inventory.activeArrowTier = 'ore';
        RealAudioEngine.playAction('stone_pierce', 0);
        this.saveInventory();
        return { crafted: true, message: `Crafted +6 Ore-Tipped Arrows (${this.inventory.oreArrows} total · Armor Piercing!)`, tone: 'build' };
      case 'fletched_stone_arrows':
        this.inventory.fletchedStoneArrows += 5;
        this.inventory.activeArrowTier = 'fletched_stone';
        RealAudioEngine.playAction('stone_chip', 0);
        this.saveInventory();
        return {
          crafted: true,
          message: `Crafted +5 Fletched Stone Arrows (${this.inventory.fletchedStoneArrows} total · Flat Arc!)`,
          tone: 'build',
        };
      case 'tranq_darts':
        this.inventory.tranqDarts += 5;
        this.inventory.activeTranqTier = 'standard';
        RealAudioEngine.playAction('build_place', 0);
        this.saveInventory();
        return {
          crafted: true,
          message: `Crafted +5 Tranq Darts (${this.inventory.tranqDarts} total · [6] Rifle)`,
          tone: 'build',
        };
      case 'heavy_tranq_darts':
        this.inventory.heavyTranqDarts += 3;
        this.inventory.activeTranqTier = 'heavy';
        RealAudioEngine.playAction('stone_chip', 0);
        this.saveInventory();
        return {
          crafted: true,
          message: `Crafted +3 Heavy Tranq Darts (${this.inventory.heavyTranqDarts} total · 2× Torpor!)`,
          tone: 'build',
        };
    }
  }

  /** Grants weapon/tool/ammo directly when fabricated from the [C] CraftingModal */
  public grantCraftedWeaponFromModal(
    recipeId:
      | 'flint_spear'
      | 'ore_hunting_pike'
      | 'expedition_field_bow'
      | 'flint_arrows'
      | 'ore_arrows'
      | 'obsidian_iron_pickaxe'
      | 'titanium_core_pickaxe'
      | 'crystal_desert_halberd'
      | 'crystal_magnum_rifle'
      | 'magnum_ammo'
      | 'cave_blackpowder_magnum_ammo'
      | 'venom_heavy_tranq_darts'
      | 'claw_fletched_arrows'
      | 'ivory_flint_spear_bundle'
  ): string {
    if (recipeId === 'venom_heavy_tranq_darts') {
      this.inventory.heavyTranqDarts += 5;
      this.inventory.activeTranqTier = 'heavy';
      this.saveInventory();
      return `Synthesized +5 Potent Venom Tranq Darts (${this.inventory.heavyTranqDarts} Heavy Darts ready · [6] Tranq)!`;
    }
    if (recipeId === 'claw_fletched_arrows') {
      this.inventory.fletchedStoneArrows += 8;
      this.inventory.activeArrowTier = 'fletched_stone';
      this.saveInventory();
      return `Fletched +8 Predator-Claw Arrows (${this.inventory.fletchedStoneArrows} Fletched ready · [4] Bow)!`;
    }
    if (recipeId === 'ivory_flint_spear_bundle') {
      this.inventory.stoneSpears += 3;
      this.saveInventory();
      return `Crafted +3 Ivory-Pointed Throwing Spears (${this.inventory.stoneSpears} Flint/Ivory Spears · [3])!`;
    }
    if (recipeId === 'obsidian_iron_pickaxe') {
      this.inventory.hasObsidianPickaxe = true;
      this.inventory.pickaxeTier = Math.max(this.inventory.pickaxeTier, 2) as 1 | 2 | 3;
      this.saveInventory();
      return 'Upgraded to Tier 2 Obsidian-Iron Pickaxe ([1] · 2× Speed · Mines Amber-Quartz & Titanium-Bauxite)!';
    }
    if (recipeId === 'titanium_core_pickaxe') {
      this.inventory.hasObsidianPickaxe = true;
      this.inventory.hasTitaniumCorePickaxe = true;
      this.inventory.pickaxeTier = 3;
      this.saveInventory();
      return 'Forged Tier 3 Titanium-Core Pickaxe ([1] · 3× Speed · Mines Magma-Sun & Deep-Tunnel Prisms)!';
    }
    if (recipeId === 'crystal_desert_halberd') {
      this.inventory.hasCrystalHalberd = true;
      this.saveInventory();
      return 'Forged Crystal Desert Halberd! Press [3] to equip apex 5.6m canyon polearm.';
    }
    if (recipeId === 'crystal_magnum_rifle') {
      this.inventory.hasCrystalMagnum = true;
      this.inventory.magnumAmmo += 6;
      this.saveInventory();
      return 'Assembled Crystal-Core Magnum Rifle (+6 Rounds · Equip with [8], [RMB] Zoom)!';
    }
    if (recipeId === 'magnum_ammo' || recipeId === 'cave_blackpowder_magnum_ammo') {
      const gained = recipeId === 'cave_blackpowder_magnum_ammo' ? 8 : 6;
      this.inventory.magnumAmmo += gained;
      this.saveInventory();
      return `Crafted +${gained} Crystal Magnum Rounds (${this.inventory.magnumAmmo} total · [8] Magnum)!`;
    }
    if (recipeId === 'flint_spear') {
      this.inventory.stoneSpears += 1;
      this.saveInventory();
      return `Crafted Flint-Tipped Spear (${this.inventory.stoneSpears} held · Equip with [3])!`;
    }
    if (recipeId === 'ore_hunting_pike') {
      this.inventory.hasOrePike = true;
      this.saveInventory();
      return 'Forged Ore-Forged Hunting Pike! Press [3] to equip heavy melee polearm.';
    }
    if (recipeId === 'expedition_field_bow') {
      this.inventory.hasWoodBow = true;
      this.inventory.stoneArrows += 5;
      this.inventory.activeArrowTier = 'stone';
      this.saveInventory();
      return 'Crafted Expedition Field Bow (+5 Flint Arrows · Equip with [4])!';
    }
    if (recipeId === 'flint_arrows') {
      this.inventory.stoneArrows += 6;
      this.inventory.activeArrowTier = 'stone';
      this.saveInventory();
      return `Crafted +6 Flint Arrows (${this.inventory.stoneArrows} total · [4] Field Bow)!`;
    }
    this.inventory.oreArrows += 6;
    this.inventory.activeArrowTier = 'ore';
    this.saveInventory();
    return `Crafted +6 Ore-Tipped Arrows (${this.inventory.oreArrows} total · Armor Piercing)!`;
  }

  // =========================================================================
  // STRICT BLOCKBENCH PROJECTILE MESH BUILDERS (BoxGeometry ONLY + +Z Forward)
  // =========================================================================
  private buildProjectileMesh(kind: ProjectileKind): THREE.Group {
    const group = new THREE.Group();
    const addBox = (
      w: number,
      h: number,
      d: number,
      x: number,
      y: number,
      z: number,
      mat: THREE.Material
    ) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      m.castShadow = false;
      m.receiveShadow = false;
      group.add(m);
    };

    if (kind === 'wood_spear' || kind === 'stone_spear') {
      // 1.92m long spear oriented along +Z (tip at +Z)
      addBox(0.048, 0.048, 1.56, 0, 0, -0.05, this.woodShaftMat);
      // Grip leather/cord wrap near balance point
      addBox(0.058, 0.058, 0.24, 0, 0, -0.22, this.cordageMat);
      if (kind === 'wood_spear') {
        // Tapered fire-hardened stepped cuboid wooden point
        addBox(0.040, 0.040, 0.14, 0, 0, 0.78, this.fireTipMat);
        addBox(0.028, 0.028, 0.13, 0, 0, 0.90, this.fireTipMat);
        addBox(0.016, 0.016, 0.10, 0, 0, 1.00, this.fireTipMat);
      } else {
        // Cordage lashing collar + knapped flint cuboid spearhead
        addBox(0.064, 0.064, 0.10, 0, 0, 0.74, this.cordageMat);
        addBox(0.072, 0.032, 0.16, 0, 0, 0.85, this.flintMat);
        addBox(0.052, 0.026, 0.14, 0, 0, 0.97, this.flintEdgeMat);
        addBox(0.026, 0.018, 0.10, 0, 0, 1.07, this.flintEdgeMat);
      }
    } else {
      // 0.78m arrow oriented along +Z (tip at +Z, fletching at -Z)
      addBox(0.020, 0.020, 0.66, 0, 0, 0, this.woodShaftMat);
      const fletchMat =
        kind === 'fletched_stone_arrow'
          ? this.fletchGoldMat
          : kind === 'ore_arrow'
            ? this.fletchOreMat
            : kind === 'stone_arrow'
              ? this.fletchStoneMat
              : this.fletchWoodMat;
      // Pixel feather fletching fins (+X/-X and +Y/-Y cuboids)
      const fletchLen = kind === 'fletched_stone_arrow' || kind === 'ore_arrow' ? 0.16 : 0.13;
      addBox(0.078, 0.012, fletchLen, 0, 0, -0.26, fletchMat);
      addBox(0.012, 0.078, fletchLen, 0, 0, -0.26, fletchMat);

      if (kind === 'wood_arrow') {
        addBox(0.016, 0.016, 0.08, 0, 0, 0.36, this.fireTipMat);
        addBox(0.010, 0.010, 0.06, 0, 0, 0.42, this.fireTipMat);
      } else if (kind === 'ore_arrow') {
        // Forged iron bodkin arrowhead + dark cordage collar
        addBox(0.028, 0.028, 0.045, 0, 0, 0.33, this.cordageMat);
        addBox(0.046, 0.022, 0.085, 0, 0, 0.39, this.oreBladeMat);
        addBox(0.024, 0.016, 0.075, 0, 0, 0.45, this.oreBladeMat);
      } else {
        // Knapped flint arrowhead + cord wrap
        addBox(0.026, 0.026, 0.04, 0, 0, 0.33, this.cordageMat);
        addBox(0.042, 0.018, 0.07, 0, 0, 0.38, this.flintMat);
        addBox(0.024, 0.014, 0.06, 0, 0, 0.43, this.flintEdgeMat);
      }
    }

    if (kind === 'tranq_dart' || kind === 'heavy_tranq_dart') {
      // Rebuild cleanly using strict BoxGeometry dart silhouette (+Z needle tip, -Z stabilizer tuft)
      while (group.children.length > 0) {
        const ch = group.children[0];
        group.remove(ch);
        if ((ch as THREE.Mesh).isMesh) (ch as THREE.Mesh).geometry.dispose();
      }
      const serumMat = kind === 'heavy_tranq_dart' ? this.amberSerumMat : this.cyanSerumMat;
      addBox(0.028, 0.028, 0.24, 0, 0, 0.04, this.steelDartMat);
      addBox(0.036, 0.036, 0.14, 0, 0, 0.14, serumMat);
      addBox(0.016, 0.016, 0.14, 0, 0, 0.28, serumMat);
      addBox(0.075, 0.014, 0.11, 0, 0, -0.11, this.fletchStoneMat);
      addBox(0.014, 0.075, 0.11, 0, 0, -0.11, this.fletchStoneMat);
    }

    if (kind === 'magnum_round') {
      while (group.children.length > 0) {
        const ch = group.children[0];
        group.remove(ch);
        if ((ch as THREE.Mesh).isMesh) (ch as THREE.Mesh).geometry.dispose();
      }
      addBox(0.034, 0.034, 0.16, 0, 0, -0.04, this.steelDartMat);
      addBox(0.042, 0.042, 0.18, 0, 0, 0.10, this.amberSerumMat);
      addBox(0.022, 0.022, 0.11, 0, 0, 0.23, this.amberSerumMat);
    }

    bakeStaticGroupToAtlasMesh(`projectile_${kind}`, group, {
      forceCastShadow: false,
      forceReceiveShadow: false,
      namePrefix: `Projectile_${kind}`,
    });
    return group;
  }

  // =========================================================================
  // SPEAR & HUNTING PIKE MELEE THRUST ([Left Click])
  // =========================================================================
  public performSpearMelee(
    tier: 'wood' | 'stone' | 'ore_pike' | 'crystal_halberd',
    playerPos: THREE.Vector3,
    aimDirX: number,
    aimDirZ: number,
    isCrouching: boolean,
    spawner: SmartSpawner,
    onDustBurst?: (pos: { x: number; y: number; z: number }, dirX?: number, dirZ?: number, count?: number, spread?: number) => void
  ): ProjectileEvent | null {
    RealAudioEngine.playAction('spear_thrust', 0);

    const aimLen = Math.hypot(aimDirX, aimDirZ) || 1;
    const fx = aimDirX / aimLen;
    const fz = aimDirZ / aimLen;
    const reachBonus = tier === 'crystal_halberd' ? 5.6 : tier === 'ore_pike' ? 5.2 : tier === 'stone' ? 4.6 : 3.7;

    let bestId: string | null = null;
    let bestDist = Infinity;
    let bestEntry: ReturnType<SmartSpawner['getActiveCreatures']>[number] | null = null;

    for (const entry of spawner.getActiveCreatures()) {
      const st = entry.state;
      if (st.isDead) continue;
      const dx = st.position.x - playerPos.x;
      const dz = st.position.z - playerPos.z;
      const dy = Math.abs(st.position.y - playerPos.y);
      if (dy > 3.6) continue;

      const body = CollisionSystem.computeCreatureDualCircles(st);
      const maxReach = reachBonus + Math.max(body.frontR, body.rearR);
      const d = Math.hypot(dx, dz);
      if (d > maxReach) continue;

      const dot = (dx * fx + dz * fz) / Math.max(0.01, d);
      if (d > 1.7 && dot < 0.35) continue;

      if (d < bestDist) {
        bestDist = d;
        bestId = st.id;
        bestEntry = entry;
      }
    }

    if (!bestId || !bestEntry) return null;

    const st = bestEntry.state;
    const isArmored = getSpeciesArmorProfile(st.species).isArmored;
    const isChargingPredator =
      st.species.diet === 'carnivore' &&
      (st.behavior === 'attack' ||
        st.behavior === 'ambush_sprint' ||
        st.behavior === 'stalk' ||
        st.behavior === 'fight_back' ||
        st.behavior === 'flank');
    // Flanking/stealth check: crouching + striking side/rear deals 1.5x critical hunting damage!
    const creatureFwdX = Math.sin(st.rotationY);
    const creatureFwdZ = Math.cos(st.rotationY);
    const hitDotFacing = fx * creatureFwdX + fz * creatureFwdZ;
    const isCrit = isCrouching && hitDotFacing > -0.35;

    let baseDmg = tier === 'crystal_halberd' ? 84 : tier === 'ore_pike' ? 64 : tier === 'stone' ? 42 : 24;
    if (tier === 'crystal_halberd' && (st.species.diet === 'carnivore' || isArmored)) {
      baseDmg = Math.round(baseDmg * 1.20);
    } else if (tier === 'ore_pike' && st.species.diet === 'carnivore') {
      baseDmg = Math.round(baseDmg * 1.15); // Heavy carnivore-stopping bonus
    }
    const finalDmg = isCrit ? Math.round(baseDmg * 1.5) : baseDmg;

    const impactX = st.position.x - fx * 0.5;
    const impactZ = st.position.z - fz * 0.5;
    const impactY = st.position.y + Math.min(1.6, Math.max(0.6, st.species.heightMeters * 0.45));
    const isArmorPiercing = tier === 'ore_pike' || tier === 'crystal_halberd';
    const isStarterWeapon = tier === 'wood' || tier === 'stone';

    const knock = tier === 'crystal_halberd' ? 10.6 : tier === 'ore_pike' ? 9.2 : tier === 'stone' ? (isChargingPredator ? 8.0 : 6.8) : 4.8;
    const res = spawner.applyPlayerWeaponDamage(bestId, finalDmg, playerPos, knock, {
      applyBleed: tier === 'stone' || tier === 'ore_pike' || tier === 'crystal_halberd',
      applyStagger: tier === 'stone' || tier === 'ore_pike' || tier === 'crystal_halberd',
      armorPiercing: isArmorPiercing,
      isStarterWeapon,
      interruptWindup: tier !== 'wood',
      hitPoint: { x: impactX, y: impactY, z: impactZ },
      onDustBurst,
    });

    if (!res.hit) return null;
    this.recordCombatHit(bestId);

    // Bonus stagger interruption against charging predators for Flint-Tipped Spear, Ore Pike & Crystal Halberd!
    if (!res.isArmoredDeflect) {
      if (tier === 'crystal_halberd') {
        st.staggerTimer = Math.max(st.staggerTimer ?? 0, 1.9);
      } else if (tier === 'ore_pike') {
        st.staggerTimer = Math.max(st.staggerTimer ?? 0, 1.6);
      } else if (tier === 'stone' && isChargingPredator) {
        st.staggerTimer = Math.max(st.staggerTimer ?? 0, 1.35);
      }
    }

    FloraLifecycleSystem.spawnLeafBurst(
      impactX,
      impactY,
      impactZ,
      res.isArmoredDeflect ? 10 : tier === 'crystal_halberd' ? 20 : tier === 'ore_pike' ? 16 : tier === 'stone' ? 12 : 8,
      res.isArmoredDeflect ? 0xffe49e : tier === 'crystal_halberd' ? 0xf59e0b : tier === 'ore_pike' ? 0xdc2626 : tier === 'stone' ? 0xb53c32 : 0xc7a97e,
      res.isArmoredDeflect ? 3.2 : tier === 'crystal_halberd' ? 3.8 : tier === 'ore_pike' ? 3.2 : 2.6
    );
    if (!res.isArmoredDeflect) {
      RealAudioEngine.playAction(tier !== 'wood' ? 'stone_pierce' : 'arrow_impact', 0);
    }

    const weaponLabel =
      tier === 'crystal_halberd'
        ? 'Crystal Desert Halberd'
        : tier === 'ore_pike'
          ? 'Ore Hunting Pike'
          : tier === 'stone'
            ? 'Flint-Tipped Spear'
            : 'Wood Spear';

    if (res.killed) {
      return {
        kind: 'kill',
        message: `${res.creatureName} Downed with ${weaponLabel} (+${res.xpAwarded} XP · [E] Harvest Carcass or Strike with Tool)`,
        xpAwarded: res.xpAwarded,
        shakeIntensity: tier === 'crystal_halberd' ? 0.58 : tier === 'ore_pike' ? 0.52 : 0.44,
        tone: 'build',
        creatureId: bestId,
        isArmoredDeflect: res.isArmoredDeflect,
        isWeakPointCrit: res.isWeakPointCrit,
        rawMeatAwarded: 0,
        hideAwarded: 0,
      };
    }

    if (res.isArmoredDeflect) {
      return {
        kind: 'deflect',
        message: `ARMORED! ${weaponLabel} glanced off ${res.creatureName} armor — aim for flank/belly or use Ore Pike!`,
        xpAwarded: res.xpAwarded,
        shakeIntensity: 0.14,
        tone: 'warn',
        creatureId: bestId,
        isArmoredDeflect: true,
        isWeakPointCrit: false,
      };
    }

    const critPrefix = isCrit
      ? '1.5× STEALTH CRIT!'
      : res.isWeakPointCrit
        ? 'WEAK-POINT CRIT!'
        : '';

    return {
      kind: isCrit || res.isWeakPointCrit ? 'crit' : 'hit',
      message: critPrefix
        ? `${critPrefix} ${weaponLabel} struck ${res.creatureName}${tier !== 'wood' ? ' (Stagger + Bleed)' : ''}`
        : `${weaponLabel} ${tier === 'crystal_halberd' ? 'Cleaved' : tier === 'ore_pike' ? 'Impaled' : tier === 'stone' ? 'Staggered' : 'Hit'} ${res.creatureName} (-${finalDmg} HP${tier !== 'wood' ? ' · Stagger' : ''})`,
      xpAwarded: res.xpAwarded,
      shakeIntensity: isCrit || res.isWeakPointCrit ? 0.36 : tier === 'crystal_halberd' ? 0.34 : tier === 'ore_pike' ? 0.30 : 0.22,
      tone: tier === 'crystal_halberd' || tier === 'ore_pike' ? 'build' : tier === 'stone' ? 'stone' : 'timber',
      creatureId: bestId,
      isArmoredDeflect: false,
      isWeakPointCrit: res.isWeakPointCrit || isCrit,
    };
  }

  // =========================================================================
  // SPEAR THROW ([Hold Right Click -> Release]) & BOW SHOT ([Hold Left Click -> Release])
  // =========================================================================
  public throwSpear(
    tier: 'wood' | 'stone',
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    charge01: number,
    isCrouching: boolean,
    freeBuild: boolean
  ): { fired: boolean; reason?: string } {
    const hasCount = tier === 'stone' ? this.inventory.stoneSpears : this.inventory.woodSpears;
    if (!freeBuild && hasCount <= 0) {
      return { fired: false, reason: `Out of ${tier === 'stone' ? 'Stone' : 'Wood'} Spears — Craft more [K]` };
    }

    if (!freeBuild) {
      if (tier === 'stone') this.inventory.stoneSpears = Math.max(0, this.inventory.stoneSpears - 1);
      else this.inventory.woodSpears = Math.max(0, this.inventory.woodSpears - 1);
      this.saveInventory();
    }

    const kind: ProjectileKind = tier === 'stone' ? 'stone_spear' : 'wood_spear';
    const power = THREE.MathUtils.clamp(charge01, 0.25, 1.0);
    const speed = tier === 'stone' ? 23.0 + power * 13.0 : 21.0 + power * 11.5;
    const damage = tier === 'stone' ? Math.round(36 + power * 24) : Math.round(22 + power * 14);
    const gravity = tier === 'stone' ? 15.0 : 16.5;

    this.spawnProjectile(kind, origin, direction, speed, gravity, damage, isCrouching);
    RealAudioEngine.playAction('spear_throw', 0);
    return { fired: true };
  }

  public fireBowArrow(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    drawCharge01: number,
    isCrouching: boolean,
    freeBuild: boolean
  ): { fired: boolean; tierUsed?: ArrowTier; reason?: string } {
    if (!this.inventory.hasWoodBow && !freeBuild) {
      return { fired: false, reason: 'Craft an Expedition Field Bow first ([C] or [K])' };
    }

    let tier = this.inventory.activeArrowTier;
    const countOf = (t: ArrowTier) =>
      t === 'fletched_stone'
        ? this.inventory.fletchedStoneArrows
        : t === 'ore'
          ? this.inventory.oreArrows
          : t === 'stone'
            ? this.inventory.stoneArrows
            : this.inventory.woodArrows;

    if (!freeBuild) {
      if (countOf(tier) <= 0) {
        const fallbackOrder: ArrowTier[] = ['ore', 'fletched_stone', 'stone', 'wood'];
        const foundAlt = fallbackOrder.find((t) => countOf(t) > 0);
        if (foundAlt) {
          tier = foundAlt;
          this.inventory.activeArrowTier = foundAlt;
        } else {
          return { fired: false, reason: 'Out of Arrows — Craft Flint or Ore Arrows in [C] / [K]' };
        }
      }
      if (tier === 'fletched_stone') {
        this.inventory.fletchedStoneArrows = Math.max(0, this.inventory.fletchedStoneArrows - 1);
      } else if (tier === 'ore') {
        this.inventory.oreArrows = Math.max(0, this.inventory.oreArrows - 1);
      } else if (tier === 'stone') {
        this.inventory.stoneArrows = Math.max(0, this.inventory.stoneArrows - 1);
      } else {
        this.inventory.woodArrows = Math.max(0, this.inventory.woodArrows - 1);
      }
      this.saveInventory();
    }

    const kind: ProjectileKind =
      tier === 'fletched_stone'
        ? 'fletched_stone_arrow'
        : tier === 'ore'
          ? 'ore_arrow'
          : tier === 'stone'
            ? 'stone_arrow'
            : 'wood_arrow';
    const power = THREE.MathUtils.clamp(drawCharge01, 0.22, 1.0);
    const speed =
      tier === 'ore'
        ? 31.0 + power * 36.0
        : tier === 'fletched_stone'
          ? 30.0 + power * 36.0
          : tier === 'stone'
            ? 25.0 + power * 34.0
            : 19.0 + power * 25.0;
    const gravity = tier === 'fletched_stone' ? 5.2 : tier === 'ore' ? 6.4 : tier === 'stone' ? 9.2 : 13.2;
    const damage =
      tier === 'ore'
        ? Math.round(34 + power * 30)
        : tier === 'fletched_stone'
          ? Math.round(30 + power * 28)
          : tier === 'stone'
            ? Math.round(24 + power * 26)
            : Math.round(12 + power * 14);

    this.spawnProjectile(kind, origin, direction, speed, gravity, damage, isCrouching);
    RealAudioEngine.playAction('bow_release', 0);
    return { fired: true, tierUsed: tier };
  }

  public fireTranqDart(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    isCrouching: boolean,
    freeBuild: boolean
  ): { fired: boolean; tierUsed?: TranqTier; reason?: string } {
    let tier = this.inventory.activeTranqTier;
    if (!freeBuild) {
      if (tier === 'heavy' && this.inventory.heavyTranqDarts <= 0) {
        if (this.inventory.tranqDarts > 0) {
          tier = 'standard';
          this.inventory.activeTranqTier = 'standard';
        } else {
          return { fired: false, reason: 'Out of Tranq Darts — Craft [K] or Restock at Supply Crate [E]' };
        }
      } else if (tier === 'standard' && this.inventory.tranqDarts <= 0) {
        if (this.inventory.heavyTranqDarts > 0) {
          tier = 'heavy';
          this.inventory.activeTranqTier = 'heavy';
        } else {
          return { fired: false, reason: 'Out of Tranq Darts — Craft [K] or Restock at Supply Crate [E]' };
        }
      }
      if (tier === 'heavy') {
        this.inventory.heavyTranqDarts = Math.max(0, this.inventory.heavyTranqDarts - 1);
      } else {
        this.inventory.tranqDarts = Math.max(0, this.inventory.tranqDarts - 1);
      }
      this.saveInventory();
    }

    const kind: ProjectileKind = tier === 'heavy' ? 'heavy_tranq_dart' : 'tranq_dart';
    const speed = tier === 'heavy' ? 68.0 : 62.0;
    const gravity = 4.2; // crisp slight drop arc
    const torporPower = tier === 'heavy' ? 100 : 50;
    this.spawnProjectile(kind, origin, direction, speed, gravity, torporPower, isCrouching);
    RealAudioEngine.playAction('tranq_fire', 0);
    return { fired: true, tierUsed: tier };
  }

  public fireMagnumRound(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    isCrouching: boolean,
    freeBuild: boolean
  ): { fired: boolean; reason?: string } {
    if (!freeBuild && !this.inventory.hasCrystalMagnum) {
      return { fired: false, reason: 'Craft the Crystal-Core Magnum Rifle in [C] Crafting first' };
    }
    if (!freeBuild) {
      if (this.inventory.magnumAmmo <= 0) {
        return { fired: false, reason: 'Out of Crystal Magnum Rounds — Craft more in [C] Crafting' };
      }
      this.inventory.magnumAmmo = Math.max(0, this.inventory.magnumAmmo - 1);
      this.saveInventory();
    }
    this.spawnProjectile('magnum_round', origin, direction, 118.0, 1.5, 115, isCrouching);
    RealAudioEngine.playAction('tranq_fire', 0);
    return { fired: true };
  }

  private acquireProjectileMesh(kind: ProjectileKind): THREE.Group {
    const bucket = this.projectilePool.get(kind);
    if (bucket && bucket.length > 0) {
      const reused = bucket.pop()!;
      reused.visible = true;
      reused.rotation.set(0, 0, 0);
      reused.scale.set(1, 1, 1);
      return reused;
    }
    return this.buildProjectileMesh(kind);
  }

  private releaseProjectileMesh(kind: ProjectileKind, mesh: THREE.Group): void {
    if (mesh.parent) mesh.parent.remove(mesh);
    mesh.visible = false;
    let bucket = this.projectilePool.get(kind);
    if (!bucket) {
      bucket = [];
      this.projectilePool.set(kind, bucket);
    }
    if (bucket.length < 24) {
      bucket.push(mesh);
    } else {
      mesh.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry.dispose();
        }
      });
    }
  }

  private spawnProjectile(
    kind: ProjectileKind,
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    speed: number,
    gravity: number,
    damage: number,
    isCrouchingShot: boolean
  ): void {
    const dir = direction.clone().normalize();
    const startPos = origin.clone().addScaledVector(dir, 0.72);
    const mesh = this.acquireProjectileMesh(kind);
    mesh.position.copy(startPos);
    _lookTarget.copy(startPos).add(dir);
    mesh.up.copy(_upVec);
    mesh.lookAt(_lookTarget);
    this.scene.add(mesh);

    this.projectiles.push({
      id: `proj_${this.projCounter++}`,
      kind,
      mesh,
      position: startPos,
      velocity: dir.multiplyScalar(speed),
      gravity,
      damage,
      isCrouchingShot,
      state: 'flying',
      age: 0,
      embeddedAge: 0,
    });

    this.pruneOldEmbedded();
  }

  private pruneOldEmbedded(): void {
    let embeddedCount = 0;
    for (let i = 0; i < this.projectiles.length; i++) {
      if (this.projectiles[i].state !== 'flying') embeddedCount++;
    }
    while (embeddedCount > MAX_EMBEDDED_PROJECTILES) {
      const idx = this.projectiles.findIndex((p) => p.state !== 'flying');
      if (idx < 0) break;
      this.removeProjectileAt(idx);
      embeddedCount--;
    }
  }

  private removeProjectileAt(index: number): void {
    const p = this.projectiles[index];
    if (!p) return;
    this.releaseProjectileMesh(p.kind, p.mesh);
    this.projectiles.splice(index, 1);
  }

  private getProjectileLabel(kind: ProjectileKind): string {
    switch (kind) {
      case 'wood_spear': return 'Wood Spear';
      case 'stone_spear': return 'Flint-Tipped Spear';
      case 'wood_arrow': return 'Wood Arrow';
      case 'stone_arrow': return 'Flint Arrow';
      case 'ore_arrow': return 'Ore-Tipped Arrow';
      case 'fletched_stone_arrow': return 'Fletched Stone Arrow';
      case 'tranq_dart': return 'Tranq Dart';
      case 'heavy_tranq_dart': return 'Heavy Tranq Dart';
      case 'magnum_round': return 'Crystal Magnum Round';
    }
  }

  private collectProjectile(index: number): ProjectileEvent {
    const p = this.projectiles[index];
    const label = this.getProjectileLabel(p.kind);
    switch (p.kind) {
      case 'wood_spear':
        this.inventory.woodSpears += 1;
        break;
      case 'stone_spear':
        this.inventory.stoneSpears += 1;
        break;
      case 'wood_arrow':
        this.inventory.woodArrows += 1;
        break;
      case 'stone_arrow':
        this.inventory.stoneArrows += 1;
        break;
      case 'ore_arrow':
        this.inventory.oreArrows += 1;
        break;
      case 'fletched_stone_arrow':
        this.inventory.fletchedStoneArrows += 1;
        break;
      case 'tranq_dart':
        this.inventory.tranqDarts += 1;
        break;
      case 'heavy_tranq_dart':
        this.inventory.heavyTranqDarts += 1;
        break;
      case 'magnum_round':
        this.inventory.magnumAmmo += 1;
        break;
    }
    this.saveInventory();
    this.removeProjectileAt(index);
    RealAudioEngine.playAction('door_toggle', 0);
    return {
      kind: 'pickup',
      message: `Recovered ${label}`,
      xpAwarded: 0,
      shakeIntensity: 0,
      tone: 'info',
    };
  }

  public findNearestRecoverable(playerPos: THREE.Vector3): { index: number; prompt: string } | null {
    let bestIdx = -1;
    let bestDist = 2.9;

    for (let i = 0; i < this.projectiles.length; i++) {
      const p = this.projectiles[i];
      if (p.state === 'flying' || p.embeddedAge < 0.35) continue;
      if (p.state === 'embedded_creature' && p.attachedRig) {
        p.mesh.getWorldPosition(_tmpWorldPos);
        const d = _tmpWorldPos.distanceTo(playerPos);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      } else {
        const d = p.position.distanceTo(playerPos);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }
    }

    if (bestIdx < 0) return null;
    return {
      index: bestIdx,
      prompt: `[E] Recover ${this.getProjectileLabel(this.projectiles[bestIdx].kind)}`,
    };
  }

  public tryPickupNearest(playerPos: THREE.Vector3): ProjectileEvent | null {
    const found = this.findNearestRecoverable(playerPos);
    if (!found) return null;
    return this.collectProjectile(found.index);
  }

  // =========================================================================
  // REAL BALLISTICS, ARMOR DEFLECTION, EMBEDDING & AUTO-RECOVERY
  // =========================================================================
  public update(
    delta: number,
    playerPos: THREE.Vector3,
    spawner: SmartSpawner,
    baseBuilder: BaseBuilderSystem,
    onDustBurst?: (pos: { x: number; y: number; z: number }, dirX?: number, dirZ?: number, count?: number, spread?: number) => void
  ): ProjectileEvent[] {
    const dt = Math.min(delta, 0.05);
    const events: ProjectileEvent[] = [];
    const activeCreatures = spawner.getActiveCreatures();

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.age += dt;

      if (p.state === 'embedded_world' || p.state === 'embedded_creature') {
        p.embeddedAge += dt;

        // If creature died and was removed from spawnedCreatures, detach projectile onto the ground for pickup!
        if (p.state === 'embedded_creature' && p.attachedCreatureId) {
          const stillAlive = activeCreatures.some((c) => c.state.id === p.attachedCreatureId && !c.state.isDead);
          if (!stillAlive) {
            p.mesh.getWorldPosition(_tmpWorldPos);
            const groundY = RealTerrainDEM.getTerrainHeight(_tmpWorldPos.x, _tmpWorldPos.z);
            this.scene.add(p.mesh);
            p.position.set(_tmpWorldPos.x, groundY + 0.14, _tmpWorldPos.z);
            p.mesh.position.copy(p.position);
            p.state = 'embedded_world';
            p.attachedCreatureId = undefined;
            p.attachedRig = undefined;
          }
        }

        // Walk-over auto-collect after brief settle delay
        if (p.state === 'embedded_world' && p.embeddedAge > 0.65) {
          const dx = p.position.x - playerPos.x;
          const dz = p.position.z - playerPos.z;
          const dy = Math.abs(p.position.y - (playerPos.y + 0.8));
          if (dx * dx + dz * dz < 1.65 * 1.65 && dy < 1.8) {
            events.push(this.collectProjectile(i));
            continue;
          }
        }
        continue;
      }

      if (p.state === 'deflected') {
        p.velocity.y -= 18.0 * dt;
        p.position.addScaledVector(p.velocity, dt);
        p.mesh.position.copy(p.position);
        p.mesh.rotation.x += dt * 11.0;
        p.mesh.rotation.z += dt * 8.0;
        const gy = RealTerrainDEM.getTerrainHeight(p.position.x, p.position.z);
        if (p.position.y <= gy + 0.08) {
          p.position.y = gy + 0.08;
          p.mesh.position.copy(p.position);
          p.state = 'embedded_world';
          p.embeddedAge = 0;
        }
        continue;
      }

      // Despawn lost flying shots after 12s
      if (p.age > 12.0) {
        this.removeProjectileAt(i);
        continue;
      }

      // Substepped ballistic integration (2 substeps for crisp hit detection)
      const subSteps = 2;
      const subDt = dt / subSteps;
      let stopped = false;

      for (let s = 0; s < subSteps && !stopped; s++) {
        _prevPos.copy(p.position);
        p.velocity.y -= p.gravity * subDt;
        p.position.addScaledVector(p.velocity, subDt);

        // Align projectile forward (+Z) smoothly along its flight velocity vector
        if (p.velocity.lengthSq() > 0.25) {
          _lookTarget.copy(p.position).add(p.velocity);
          p.mesh.up.copy(_upVec);
          p.mesh.lookAt(_lookTarget);
        }
        p.mesh.position.copy(p.position);

        // 1. Check Creature Hitboxes
        for (let cIdx = 0; cIdx < activeCreatures.length; cIdx++) {
          const entry = activeCreatures[cIdx];
          const st = entry.state;
          if (st.isDead) continue;

          const body = CollisionSystem.computeCreatureDualCircles(st);
          const scale = st.isJuvenile ? 0.55 : 1.0;
          const isAquaticHit = st.species.habitat === 'aquatic';
          const hMax = Math.max(isAquaticHit ? 1.45 : 0.9, st.species.heightMeters * scale * 1.12);
          const yLowPad = isAquaticHit ? 0.85 : 0.15;
          if (p.position.y < st.position.y - yLowPad || p.position.y > st.position.y + hMax) continue;

          const dFront = Math.hypot(p.position.x - body.frontX, p.position.z - body.frontZ);
          const dRear = Math.hypot(p.position.x - body.rearX, p.position.z - body.rearZ);
          const hitPad = isAquaticHit ? 0.55 : 0.34;
          const hitFront = dFront <= body.frontR + hitPad;
          const hitRear = dRear <= body.rearR + hitPad;
          if (!hitFront && !hitRear) continue;

          // Non-lethal Tranquilizer Dart hit resolution (bypasses armor & health damage)
          if (p.kind === 'tranq_dart' || p.kind === 'heavy_tranq_dart') {
            const torporGain = Math.round(p.damage * (p.isCrouchingShot ? 1.25 : 1.0));
            const res = spawner.applyPlayerTranqHit(st.id, torporGain, playerPos, onDustBurst);
            const isHeavy = p.kind === 'heavy_tranq_dart';
            FloraLifecycleSystem.spawnLeafBurst(
              p.position.x,
              p.position.y,
              p.position.z,
              res.fellAsleep ? 16 : 9,
              isHeavy ? 0xfbbf24 : 0x22d3ee,
              2.6
            );
            RealAudioEngine.playAction(
              res.fellAsleep ? 'tranq_sleep' : 'tranq_hit',
              p.position.distanceTo(playerPos)
            );
            events.push({
              kind: res.fellAsleep ? 'tranq_sleep' : 'tranq_hit',
              message: res.fellAsleep
                ? `${st.species.name} Tranquilized! Walk close & press [E] Capture`
                : res.alreadyAsleep
                  ? `${st.species.name} is Already Asleep — [E] Capture`
                  : `${st.species.name} Torpor: ${Math.round(res.torpor)}/${res.maxTorpor}`,
              xpAwarded: res.fellAsleep ? 35 : 5,
              shakeIntensity: res.fellAsleep ? 0.18 : 0.08,
              tone: 'build',
            });
            // Remove consumed dart cleanly on creature impact
            this.removeProjectileAt(i);
            stopped = true;
            break;
          }

          // Determine armor deflection vs flank/head pierce!
          const isArmored = getSpeciesArmorProfile(st.species).isArmored;
          const isMagnum = p.kind === 'magnum_round';
          const isStoneTip =
            isMagnum ||
            p.kind === 'stone_spear' ||
            p.kind === 'stone_arrow' ||
            p.kind === 'ore_arrow' ||
            p.kind === 'fletched_stone_arrow';
          const isWoodArrow = p.kind === 'wood_arrow';
          const isArmorPiercing = isMagnum || p.kind === 'ore_arrow' || p.kind === 'fletched_stone_arrow';
          const isStarterWeapon = p.kind === 'wood_arrow' || p.kind === 'wood_spear';
          const hitHeightFrac = (p.position.y - st.position.y) / Math.max(0.6, hMax);

          const velFlatLen = Math.hypot(p.velocity.x, p.velocity.z) || 1;
          const vfx = p.velocity.x / velFlatLen;
          const vfz = p.velocity.z / velFlatLen;
          const cFwdX = Math.sin(st.rotationY);
          const cFwdZ = Math.cos(st.rotationY);
          const facingDot = vfx * cFwdX + vfz * cFwdZ; // -1 = head-on into frill/chest, 0 = flank, +1 = rear

          // Heavily armored creatures deflect weak Wood Arrows off dorsal plates or Ceratopsian frills!
          const hitsFrillOrDorsal =
            (st.species.id === 'chasmosaurus' || st.species.id === 'triceratops' || st.species.id === 'achelousaurus')
              ? hitFront && facingDot < -0.35
              : hitHeightFrac > 0.52;

          if (isArmored && isWoodArrow && hitsFrillOrDorsal) {
            // Deflect with clink & bright spark!
            RealAudioEngine.playAction('armor_deflect', p.position.distanceTo(playerPos));
            FloraLifecycleSystem.spawnLeafBurst(p.position.x, p.position.y, p.position.z, 10, 0xffe49e, 3.6);
            spawner.applyPlayerWeaponDamage(st.id, 3, playerPos, 1.0, {
              armorPiercing: false,
              isStarterWeapon: true,
              hitPoint: { x: p.position.x, y: p.position.y, z: p.position.z },
              onDustBurst,
            });
            this.recordCombatHit(st.id);
            p.velocity.set(-p.velocity.x * 0.28 + (Math.random() - 0.5) * 4, 4.5, -p.velocity.z * 0.28 + (Math.random() - 0.5) * 4);
            p.state = 'deflected';
            events.push({
              kind: 'deflect',
              message: `ARMORED! Wood Arrow Deflected off ${st.species.name} Armor! Use Flint/Ore Arrows or aim for Flanks`,
              xpAwarded: 0,
              shakeIntensity: 0.12,
              tone: 'warn',
              creatureId: st.id,
              isArmoredDeflect: true,
            });
            stopped = true;
            break;
          }

          // Stealth Crouch Headshot / Flank Critical (1.5x hunting damage!)
          const isHeadOrFlank = hitHeightFrac >= 0.62 || Math.abs(facingDot) < 0.68 || facingDot > 0.2;
          const isCrit = p.isCrouchingShot && isHeadOrFlank;
          let dmg = p.damage;
          if (isMagnum) {
            dmg = isArmored ? Math.round(dmg * 1.25) : dmg; // Crystal Magnum punches straight through armor
          } else if (p.kind === 'ore_arrow') {
            dmg = Math.round(dmg * 1.22); // Ore-tipped armor-piercing bonus
          } else if (isStoneTip && !hitsFrillOrDorsal) {
            dmg = Math.round(dmg * 1.15); // Flint-tipped flank penetration bonus
          }
          if (isCrit) {
            dmg = Math.round(dmg * 1.5);
          }

          const res = spawner.applyPlayerWeaponDamage(
            st.id,
            dmg,
            playerPos,
            isMagnum ? 9.6 : p.kind === 'stone_spear' ? 7.2 : p.kind === 'ore_arrow' ? 5.4 : isStoneTip ? 4.4 : 2.8,
            {
              applyBleed: isMagnum || p.kind === 'stone_spear' || p.kind === 'ore_arrow',
              applyStagger: isMagnum || p.kind === 'stone_spear' || p.kind === 'ore_arrow' || isCrit,
              armorPiercing: isArmorPiercing,
              isStarterWeapon,
              interruptWindup: isMagnum || p.kind === 'ore_arrow' || p.kind === 'stone_spear',
              hitPoint: { x: p.position.x, y: p.position.y, z: p.position.z },
              onDustBurst,
            }
          );

          this.recordCombatHit(st.id);

          if (!res.isArmoredDeflect) {
            RealAudioEngine.playAction(isStoneTip ? 'stone_pierce' : 'arrow_impact', p.position.distanceTo(playerPos));
          }
          FloraLifecycleSystem.spawnLeafBurst(
            p.position.x,
            p.position.y,
            p.position.z,
            res.isArmoredDeflect ? 10 : isMagnum ? 18 : isCrit || res.isWeakPointCrit ? 16 : 10,
            res.isArmoredDeflect ? 0xffe49e : isMagnum ? 0xfbbf24 : isCrit || res.isWeakPointCrit ? 0xd93829 : 0xb5483a,
            isMagnum ? 3.8 : 3.0
          );

          if (res.killed) {
            if (isMagnum) {
              this.removeProjectileAt(i);
            } else {
              // Drop cleanly on terrain at kill site so player can recover it right beside the carcass!
              const gy = RealTerrainDEM.getTerrainHeight(p.position.x, p.position.z);
              p.position.y = Math.max(gy + 0.14, p.position.y - 0.35);
              p.mesh.position.copy(p.position);
              p.state = 'embedded_world';
              p.embeddedAge = 0;
            }
            events.push({
              kind: 'kill',
              message: `${st.species.name} Downed${isCrit ? ' (1.5× STEALTH CRIT!)' : res.isWeakPointCrit ? ' (WEAK-POINT CRIT!)' : ''} · +${res.xpAwarded} XP · [E] Harvest Carcass or Strike with Tool`,
              xpAwarded: res.xpAwarded,
              shakeIntensity: isMagnum ? 0.50 : 0.38,
              tone: 'build',
              creatureId: st.id,
              isArmoredDeflect: res.isArmoredDeflect,
              isWeakPointCrit: res.isWeakPointCrit || isCrit,
              rawMeatAwarded: 0,
              hideAwarded: 0,
            });
          } else {
            if (isMagnum) {
              this.removeProjectileAt(i);
            } else {
              // Embed visibly into the living creature's rig at the exact impact angle!
              entry.rig.rootGroup.updateMatrixWorld(true);
              _tmpInvMat.copy(entry.rig.rootGroup.matrixWorld).invert();
              const localPos = p.position.clone().applyMatrix4(_tmpInvMat);
              entry.rig.rootGroup.getWorldQuaternion(_tmpParentQuat);
              const localQuat = _tmpParentQuat.invert().multiply(p.mesh.quaternion);
              entry.rig.rootGroup.add(p.mesh);
              p.mesh.position.copy(localPos);
              p.mesh.quaternion.copy(localQuat);
              p.state = 'embedded_creature';
              p.embeddedAge = 0;
              p.attachedCreatureId = st.id;
              p.attachedRig = entry.rig.rootGroup;
            }

            if (res.isArmoredDeflect) {
              events.push({
                kind: 'deflect',
                message: `ARMORED! ${this.getProjectileLabel(p.kind)} reduced by ${st.species.name} armor — aim for flanks/belly or use Ore Arrows`,
                xpAwarded: res.xpAwarded,
                shakeIntensity: 0.12,
                tone: 'warn',
                creatureId: st.id,
                isArmoredDeflect: true,
                isWeakPointCrit: false,
              });
            } else {
              const critTag = isCrit ? '1.5× STEALTH CRIT!' : res.isWeakPointCrit ? 'WEAK-POINT CRIT!' : '';
              events.push({
                kind: isCrit || res.isWeakPointCrit ? 'crit' : 'hit',
                message: critTag
                  ? `${critTag} ${this.getProjectileLabel(p.kind)} struck ${st.species.name}`
                  : `${this.getProjectileLabel(p.kind)} Hit ${st.species.name} (-${dmg} HP${p.kind === 'stone_spear' || isMagnum ? ' · Stagger' : ''})`,
                xpAwarded: res.xpAwarded,
                shakeIntensity: isCrit || res.isWeakPointCrit ? 0.28 : isMagnum ? 0.24 : 0.14,
                tone: isStoneTip ? 'stone' : 'timber',
                creatureId: st.id,
                isArmoredDeflect: false,
                isWeakPointCrit: res.isWeakPointCrit || isCrit,
              });
            }
          }
          stopped = true;
          break;
        }
        if (stopped) break;

        // 2. Check Player-Built Walls / Foundations / Roofs
        const buildHit = baseBuilder.checkProjectileHit(_prevPos, p.position);
        if (buildHit) {
          p.position.copy(buildHit.point);
          p.mesh.position.copy(p.position);
          p.state = 'embedded_world';
          p.embeddedAge = 0;
          RealAudioEngine.playAction('arrow_impact', p.position.distanceTo(playerPos));
          FloraLifecycleSystem.spawnLeafBurst(p.position.x, p.position.y, p.position.z, 6, 0xc89962, 2.0);
          stopped = true;
          break;
        }

        // 3. Check Solid Tree Trunks / Boulders via spatial hash
        _stepDelta.subVectors(p.position, _prevPos);
        const nearbyStatic = CollisionSystem.queryNearbyStatic(p.position.x, p.position.z, 0.55);
        for (let k = 0; k < nearbyStatic.length; k++) {
          const c = nearbyStatic[k];
          if (c.kind !== 'tree' && c.kind !== 'boulder' && c.kind !== 'hoodoo') continue;
          const dist = Math.hypot(p.position.x - c.x, p.position.z - c.z);
          if (dist <= c.radius + 0.14) {
            const baseY = RealTerrainDEM.getTerrainHeight(c.x, c.z);
            const maxH = c.kind === 'tree' ? 8.5 : c.radius * 1.9 + 1.2;
            if (p.position.y >= baseY && p.position.y <= baseY + maxH) {
              if (c.kind === 'boulder' || c.kind === 'hoodoo') {
                // Ricochet/clink off hard rock!
                RealAudioEngine.playAction('armor_deflect', p.position.distanceTo(playerPos));
                FloraLifecycleSystem.spawnLeafBurst(p.position.x, p.position.y, p.position.z, 7, 0xd4cfc7, 2.5);
                p.velocity.set(-p.velocity.x * 0.25, 3.2, -p.velocity.z * 0.25);
                p.state = 'deflected';
              } else {
                // Stick crisply into tree trunk!
                p.state = 'embedded_world';
                p.embeddedAge = 0;
                RealAudioEngine.playAction('arrow_impact', p.position.distanceTo(playerPos));
                FloraLifecycleSystem.spawnLeafBurst(p.position.x, p.position.y, p.position.z, 7, 0xc89962, 2.2);
              }
              stopped = true;
              break;
            }
          }
        }
        if (stopped) break;

        // 4. Check Terrain Height
        const groundY = RealTerrainDEM.getTerrainHeight(p.position.x, p.position.z);
        if (p.position.y <= groundY + 0.04) {
          p.position.y = groundY + 0.04;
          p.mesh.position.copy(p.position);
          p.state = 'embedded_world';
          p.embeddedAge = 0;
          RealAudioEngine.playAction('arrow_impact', p.position.distanceTo(playerPos));
          if (onDustBurst) {
            onDustBurst({ x: p.position.x, y: groundY + 0.1, z: p.position.z }, 0, 1, 5, 0.7);
          }
          stopped = true;
          break;
        }
      }
    }

    return events;
  }

  public dispose(): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      if (p.mesh.parent) p.mesh.parent.remove(p.mesh);
      p.mesh.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry.dispose();
        }
      });
    }
    this.projectiles = [];
    for (const bucket of this.projectilePool.values()) {
      for (const mesh of bucket) {
        mesh.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            (obj as THREE.Mesh).geometry.dispose();
          }
        });
      }
    }
    this.projectilePool.clear();
  }
}
