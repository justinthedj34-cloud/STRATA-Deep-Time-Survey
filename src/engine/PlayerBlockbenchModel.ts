import * as THREE from 'three';
import { AssetCache } from './AssetCache';
import { bakeStaticGroupToAtlasMesh } from './RigOptimizationUtils';

export interface PlayerVehiclePoseInput {
  type: 'dirtbike' | 'rover_4x4' | 'bush_helicopter' | 'expedition_skiff';
  steer: number;
  speedKmh: number;
}

export type PlayerActiveTool =
  | 'rock_hammer'
  | 'expedition_axe'
  | 'wood_spear'
  | 'stone_spear'
  | 'ore_hunting_pike'
  | 'crystal_desert_halberd'
  | 'wood_bow'
  | 'tranq_rifle'
  | 'crystal_magnum_rifle'
  | 'fishing_rod'
  | 'bio_scanner'
  | 'grapple_hook';

export interface PlayerAnimInput {
  movedDist: number;
  horizontalSpeed: number;
  isSprinting: boolean;
  isCrouching?: boolean;
  isAirborne: boolean;
  isScanning: boolean;
  isMining: boolean;
  /** Signed slope along explorer's facing axis (> 0 = facing uphill, < 0 = facing downhill) */
  facingSlope?: number;
  /** Signed cross-slope (> 0 = right side uphill, < 0 = left side uphill) */
  lateralSlope?: number;
  /** Overall terrain steepness under boots: sin(slopeAngle) in [0, 1] */
  groundSteepness?: number;
  /** True when sliding down a steep loose-scree badlands drop (> 0.58) */
  isScreeSliding?: boolean;
  /** Active vehicle riding/driving pose (keeps explorer clearly visible on Dirtbike & inside Rover!) */
  vehiclePose?: PlayerVehiclePoseInput | null;
  /** True when swimming or diving underwater in rivers / Bearpaw Sea */
  isSwimming?: boolean;
  /** True when actively diving beneath the water surface */
  isUnderwater?: boolean;
  /** Currently equipped hotbar tool */
  activeTool?: PlayerActiveTool;
  /** 0..1 when raising a spear to throw ([Hold RMB]) */
  spearAimCharge?: number;
  /** 0..1 when drawing the Wood Bow ([Hold LMB]) */
  bowDrawCharge?: number;
  /** True when aiming down sights with Tranq Rifle ([Hold RMB]) */
  tranqAds?: boolean;
  /** True when aiming down sights with Crystal-Core Magnum Rifle ([Hold RMB]) */
  magnumAds?: boolean;
  /** Current pickaxe tier (1 = Rock Hammer, 2 = Obsidian-Iron, 3 = Titanium-Core) */
  pickaxeTier?: 1 | 2 | 3;
  /** True when Heavy Tranq Darts are chambered */
  tranqIsHeavy?: boolean;
  /** True when handheld Resin Torch is lit ([F]) */
  torchLit?: boolean;
  /** True when Insulated Polar & Cold-Dive Parka is equipped */
  parkaEquipped?: boolean;
}

/**
 * PlayerBlockbenchModel.ts
 * 100% STRICT Blockbench Cuboid Paleontologist Rig (THREE.BoxGeometry ONLY).
 * ZERO SphereGeometry, ZERO CapsuleGeometry, ZERO CylinderGeometry.
 * Features:
 * - Crisp NearestFilter pixel-art face, field vest pockets, backpack & hat textures
 * - Layered wide-brim ranger hat + strapped 3D cuboid backpack with rolled sleeping mat & rock hammer
 * - Articulated 2-segment arms (shoulder -> elbow) & 2-segment legs (hip -> knee -> hiking boot)
 * - Stride-locked walking & sprinting with genuine knee bend, foot lift, arm counter-swing & idle breathing
 * - Visible handheld Blockbench Bio-Scanner ([E]) and Rock Hammer ([F])
 */
export class PlayerBlockbenchModel {
  public readonly root: THREE.Group;

  private pelvis: THREE.Group;
  private torso: THREE.Group;
  private head: THREE.Group;

  private legUpperL: THREE.Group;
  private legLowerL: THREE.Group;
  private legUpperR: THREE.Group;
  private legLowerR: THREE.Group;

  private armUpperL: THREE.Group;
  private armLowerL: THREE.Group;
  private armUpperR: THREE.Group;
  private armLowerR: THREE.Group;

  private backpack: THREE.Group;
  private packHammer: THREE.Group;
  private packAxe: THREE.Group;
  private handScanner: THREE.Group;
  private handHammer: THREE.Group;
  private handAxe: THREE.Group;
  private handWoodSpear: THREE.Group;
  private handStoneSpear: THREE.Group;
  private handOrePike: THREE.Group;
  private handCrystalHalberd: THREE.Group;
  private handWoodBow: THREE.Group;
  private handTranqRifle: THREE.Group;
  private handCrystalMagnum: THREE.Group;
  private handFishingRod: THREE.Group;
  private handGrapple: THREE.Group;
  private handTranqChamberMat: THREE.MeshStandardMaterial;
  private handTorch: THREE.Group;
  private handTorchFlame: THREE.Mesh;
  private handTorchLight: THREE.PointLight;
  private parkaCollar: THREE.Group;
  private scannerBeam: THREE.Mesh;

  private stridePhase = 0;
  private idleTime = 0;
  private mineAnimTime = 0;
  private ownedMaterials: THREE.Material[] = [];
  private ownedTextures: THREE.Texture[] = [];

  constructor(options?: { castShadow?: boolean; vestHex?: string; vestSideHex?: string; name?: string }) {
    this.root = new THREE.Group();
    this.root.name = options?.name ?? 'PlayerExplorer';

    const faceMaterials = this.createHeadMaterials();
    const vestMaterials = this.createVestMaterials(options?.vestHex, options?.vestSideHex);

    const skinMat = AssetCache.getPixelPaintMaterial('#d8a37b', 0.72, 0.02);
    const shirtMat = AssetCache.getPixelPaintMaterial('#c9b28a', 0.84, 0.02);
    const pantsMat = AssetCache.getPixelPaintMaterial('#48463c', 0.86, 0.02);
    const bootMat = AssetCache.getPixelPaintMaterial('#38261a', 0.82, 0.04);
    const soleMat = AssetCache.getPixelPaintMaterial('#1e1916', 0.92, 0.02);
    const hatMat = AssetCache.getPixelPaintMaterial('#664c34', 0.86, 0.02);
    const hatBandMat = AssetCache.getPixelPaintMaterial('#2f2218', 0.72, 0.08);
    const packMat = AssetCache.getPixelPaintMaterial('#42593e', 0.85, 0.03);
    const packPocketMat = AssetCache.getPixelPaintMaterial('#556e4d', 0.85, 0.03);
    const bedrollMat = AssetCache.getPixelPaintMaterial('#b57c42', 0.86, 0.02);
    const strapMat = AssetCache.getPixelPaintMaterial('#36291e', 0.76, 0.05);
    const woodMat = AssetCache.getPixelPaintMaterial('#7c5230', 0.82, 0.04);
    const steelMat = AssetCache.getPixelPaintMaterial('#78858f', 0.36, 0.62);
    const scannerBodyMat = AssetCache.getPixelPaintMaterial('#d99b26', 0.45, 0.25);
    const scannerDarkMat = AssetCache.getPixelPaintMaterial('#262b30', 0.48, 0.38);

    const screenMat = new THREE.MeshStandardMaterial({
      color: 0x38e8ff,
      emissive: 0x16b8d4,
      emissiveIntensity: 1.1,
      roughness: 0.2,
    });
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x45f2ff,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    });
    this.ownedMaterials.push(screenMat, beamMat);

    // =========================================================================
    // PELVIS ROOT (aligned so exact bottom of boot soles sits at minY = 0.000m!)
    // =========================================================================
    this.pelvis = new THREE.Group();
    this.pelvis.position.set(0, 0.855, 0);
    this.root.add(this.pelvis);

    // Belt & Hip Block
    this.addBox(this.pelvis, 0.38, 0.12, 0.23, [0, 0.04, 0], [0, 0, 0], pantsMat);
    this.addBox(this.pelvis, 0.40, 0.065, 0.25, [0, 0.09, 0], [0, 0, 0], strapMat);
    // Brass belt buckle
    this.addBox(this.pelvis, 0.08, 0.07, 0.03, [0, 0.09, 0.125], [0, 0, 0], scannerBodyMat);

    // =========================================================================
    // ARTICULATED 2-SEGMENT LEGS (Hip -> Thigh -> Knee -> Shin + Hiking Boot)
    // =========================================================================
    const buildLeg = (side: -1 | 1) => {
      const upper = new THREE.Group();
      upper.position.set(side * 0.105, -0.02, 0);
      this.pelvis.add(upper);

      // Thigh cuboid (tucked cleanly into hip)
      this.addBox(upper, 0.165, 0.42, 0.18, [0, -0.19, 0], [0, 0, 0], pantsMat);
      // Cargo pocket on outer thigh
      this.addBox(upper, 0.03, 0.14, 0.12, [side * 0.085, -0.18, 0.01], [0, 0, 0], packPocketMat);

      // Knee joint & lower shin + layered hiking boot
      const lower = new THREE.Group();
      lower.position.set(0, -0.39, 0);
      upper.add(lower);

      this.addBox(lower, 0.15, 0.31, 0.165, [0, -0.14, 0], [0, 0, 0], pantsMat);
      // Leather boot cuff & foot cuboid
      this.addBox(lower, 0.165, 0.14, 0.23, [0, -0.3575, 0.035], [0, 0, 0], bootMat);
      // Chunky rugged boot tread sole: 0.855 - 0.02 - 0.39 - 0.4225 - 0.0225 = 0.0000m (exact localY = 0.0!)
      this.addBox(lower, 0.172, 0.045, 0.25, [0, -0.4225, 0.04], [0, 0, 0], soleMat);

      return { upper, lower };
    };

    const leftLeg = buildLeg(-1);
    const rightLeg = buildLeg(1);
    this.legUpperL = leftLeg.upper;
    this.legLowerL = leftLeg.lower;
    this.legUpperR = rightLeg.upper;
    this.legLowerR = rightLeg.lower;

    // =========================================================================
    // TORSO, FIELD VEST, COLLAR & 3D CUBOID BACKPACK
    // =========================================================================
    this.torso = new THREE.Group();
    this.torso.position.set(0, 0.10, 0);
    this.pelvis.add(this.torso);

    // Main torso with pixel-art field vest pockets & shirt front
    const chestMesh = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.48, 0.24), vestMaterials);
    chestMesh.position.set(0, 0.24, 0);
    chestMesh.castShadow = true;
    chestMesh.receiveShadow = true;
    this.torso.add(chestMesh);

    // Collar flaps & shoulder straps
    this.addBox(this.torso, 0.26, 0.06, 0.22, [0, 0.49, 0], [0, 0, 0], shirtMat);
    for (const side of [-1, 1]) {
      this.addBox(this.torso, 0.065, 0.44, 0.265, [side * 0.145, 0.25, 0], [0, 0, 0], strapMat);
    }

    // 3D Cuboid Expedition Backpack
    const pack = new THREE.Group();
    pack.position.set(0, 0.25, -0.21);
    this.torso.add(pack);
    this.backpack = pack;
    this.addBox(pack, 0.34, 0.44, 0.19, [0, 0, 0], [0, 0, 0], packMat);
    this.addBox(pack, 0.36, 0.10, 0.21, [0, 0.19, 0], [0, 0, 0], packPocketMat); // top flap lid
    this.addBox(pack, 0.24, 0.18, 0.06, [0, -0.07, -0.11], [0, 0, 0], packPocketMat); // rear gear pouch
    // Buckles on rear pouch
    this.addBox(pack, 0.04, 0.12, 0.07, [-0.07, 0.12, -0.09], [0, 0, 0], strapMat);
    this.addBox(pack, 0.04, 0.12, 0.07, [0.07, 0.12, -0.09], [0, 0, 0], strapMat);

    // Rolled sleeping mat on top of backpack (layered cuboids — NO cylinder!)
    this.addBox(pack, 0.38, 0.11, 0.11, [0, 0.28, -0.01], [0, 0, 0], bedrollMat);
    this.addBox(pack, 0.035, 0.125, 0.125, [-0.11, 0.28, -0.01], [0, 0, 0], strapMat);
    this.addBox(pack, 0.035, 0.125, 0.125, [0.11, 0.28, -0.01], [0, 0, 0], strapMat);

    // Rock Hammer tucked on the right side of the backpack
    this.packHammer = new THREE.Group();
    this.packHammer.position.set(0.20, 0.04, -0.02);
    this.packHammer.rotation.set(0.18, 0, -0.14);
    pack.add(this.packHammer);
    this.addBox(this.packHammer, 0.04, 0.36, 0.04, [0, 0, 0], [0, 0, 0], woodMat);
    this.addBox(this.packHammer, 0.05, 0.06, 0.18, [0, 0.17, 0.02], [0, 0, 0], steelMat);

    // Expedition Axe strapped diagonally on the left side of the backpack when stowed
    const hickoryMat = AssetCache.getPixelPaintMaterial('#9c6b3d', 0.80, 0.03);
    const axeEdgeMat = AssetCache.getPixelPaintMaterial('#b8c4cc', 0.28, 0.78);
    this.packAxe = new THREE.Group();
    this.packAxe.position.set(-0.20, 0.06, -0.02);
    this.packAxe.rotation.set(-0.16, 0, 0.14);
    pack.add(this.packAxe);
    this.addBox(this.packAxe, 0.042, 0.50, 0.048, [0, 0, 0], [0, 0, 0], hickoryMat);
    this.addBox(this.packAxe, 0.055, 0.11, 0.14, [0, 0.21, 0.04], [0, 0, 0], steelMat);
    this.addBox(this.packAxe, 0.032, 0.14, 0.055, [0, 0.21, 0.12], [0, 0, 0], axeEdgeMat);

    // =========================================================================
    // HEAD & LAYERED WIDE-BRIM RANGER HAT (100% BoxGeometry!)
    // =========================================================================
    this.head = new THREE.Group();
    this.head.position.set(0, 0.51, 0);
    this.torso.add(this.head);

    // Neck cuboid
    this.addBox(this.head, 0.13, 0.08, 0.13, [0, 0.02, 0], [0, 0, 0], skinMat);

    // Cuboid Head with crisp NearestFilter pixel-art face
    const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.26), faceMaterials);
    headMesh.position.set(0, 0.16, 0);
    headMesh.castShadow = true;
    headMesh.receiveShadow = true;
    this.head.add(headMesh);

    // Layered Wide-Brim Paleontologist Ranger Hat (brim slab + leather hatband + stepped crown)
    const hatGroup = new THREE.Group();
    hatGroup.position.set(0, 0.28, 0);
    hatGroup.rotation.x = -0.06; // subtle jaunty tilt
    this.head.add(hatGroup);

    this.addBox(hatGroup, 0.50, 0.032, 0.52, [0, 0, 0], [0, 0, 0], hatMat); // flat wide brim
    // Gently upturned side brim accents (strict cuboids!)
    this.addBox(hatGroup, 0.06, 0.032, 0.44, [-0.26, 0.015, 0], [0, 0, -0.26], hatMat);
    this.addBox(hatGroup, 0.06, 0.032, 0.44, [0.26, 0.015, 0], [0, 0, 0.26], hatMat);
    this.addBox(hatGroup, 0.295, 0.042, 0.295, [0, 0.036, 0], [0, 0, 0], hatBandMat); // leather band
    this.addBox(hatGroup, 0.27, 0.11, 0.27, [0, 0.095, 0], [0, 0, 0], hatMat); // main crown
    this.addBox(hatGroup, 0.21, 0.03, 0.24, [0, 0.155, 0], [0, 0, 0], hatMat); // stepped top crease

    // =========================================================================
    // ARTICULATED 2-SEGMENT ARMS + HANDHELD BIO-SCANNER & ROCK HAMMER
    // =========================================================================
    const buildArm = (side: -1 | 1) => {
      const upper = new THREE.Group();
      // Tucked cleanly into shoulder vest socket
      upper.position.set(side * 0.26, 0.43, 0);
      this.torso.add(upper);

      const upperArmMesh = this.addBox(upper, 0.135, 0.28, 0.14, [0, -0.12, 0], [0, 0, 0], shirtMat);
      upperArmMesh.castShadow = false;

      const lower = new THREE.Group();
      lower.position.set(0, -0.25, 0);
      upper.add(lower);

      this.addBox(lower, 0.115, 0.22, 0.12, [0, -0.10, 0], [0, 0, 0], skinMat);
      this.addBox(lower, 0.11, 0.10, 0.115, [0, -0.24, 0.005], [0, 0, 0], skinMat); // hand cuboid
      return { upper, lower };
    };

    const leftArm = buildArm(-1);
    const rightArm = buildArm(1);
    this.armUpperL = leftArm.upper;
    this.armLowerL = leftArm.lower;
    this.armUpperR = rightArm.upper;
    this.armLowerR = rightArm.lower;

    // Handheld Blockbench Bio-Scanner (shown when holding [E] or Right-Click)
    this.handScanner = new THREE.Group();
    this.handScanner.position.set(0, -0.26, 0.09);
    this.handScanner.visible = false;
    this.armLowerR.add(this.handScanner);

    this.addBox(this.handScanner, 0.09, 0.14, 0.09, [0, 0.02, 0], [0, 0, 0], scannerDarkMat); // grip
    this.addBox(this.handScanner, 0.15, 0.12, 0.22, [0, 0.08, 0.09], [0, 0, 0], scannerBodyMat); // chassis
    this.addBox(this.handScanner, 0.11, 0.075, 0.02, [0, 0.085, 0.205], [0, 0, 0], screenMat); // emitter lens
    this.addBox(this.handScanner, 0.12, 0.02, 0.12, [0, 0.15, 0.08], [0, 0, 0], scannerDarkMat); // antenna fin

    this.scannerBeam = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 2.2), beamMat);
    this.scannerBeam.position.set(0, 0.085, 1.32);
    this.handScanner.add(this.scannerBeam);

    // Handheld Blockbench Rock Hammer
    this.handHammer = new THREE.Group();
    this.handHammer.position.set(0, -0.25, 0.06);
    this.handHammer.visible = false;
    this.armLowerR.add(this.handHammer);

    this.addBox(this.handHammer, 0.045, 0.045, 0.42, [0, 0, 0.18], [0, 0, 0], woodMat); // handle
    this.addBox(this.handHammer, 0.065, 0.24, 0.075, [0, 0.02, 0.38], [0, 0, 0], steelMat); // pick + hammer head
    this.addBox(this.handHammer, 0.05, 0.09, 0.05, [0, -0.14, 0.39], [0.25, 0, 0], steelMat); // pointed fossil pick tip

    // Handheld Blockbench Expedition Axe (hickory handle + leather grip + forged steel bit & honed edge)
    const axeHickoryMat = AssetCache.getPixelPaintMaterial('#9c6b3d', 0.80, 0.03);
    const axeSteelMat = AssetCache.getPixelPaintMaterial('#6c7a84', 0.34, 0.68);
    const axeEdgeMat2 = AssetCache.getPixelPaintMaterial('#becad2', 0.24, 0.82);
    this.handAxe = new THREE.Group();
    this.handAxe.position.set(0, -0.25, 0.06);
    this.handAxe.visible = false;
    this.armLowerR.add(this.handAxe);

    // Hickory haft with ergonomic grip pommel & leather wrap
    this.addBox(this.handAxe, 0.048, 0.062, 0.18, [0, 0, 0.04], [0, 0, 0], strapMat);
    this.addBox(this.handAxe, 0.046, 0.058, 0.44, [0, 0.008, 0.32], [0, 0, 0], axeHickoryMat);
    this.addBox(this.handAxe, 0.054, 0.068, 0.06, [0, -0.006, -0.06], [0, 0, 0], axeHickoryMat);
    // Forged steel eye, cheek & stepped chopping bit + bright steel edge
    this.addBox(this.handAxe, 0.068, 0.10, 0.11, [0, 0.01, 0.52], [0, 0, 0], axeSteelMat);
    this.addBox(this.handAxe, 0.052, 0.15, 0.10, [0, -0.09, 0.53], [0, 0, 0], axeSteelMat);
    this.addBox(this.handAxe, 0.034, 0.17, 0.05, [0, -0.175, 0.535], [0, 0, 0], axeEdgeMat2);

    // Handheld Blockbench Wood Spear & Stone-Tipped Spear (3rd-person right hand)
    const spearWoodMat = AssetCache.getPixelPaintMaterial('#9c6b3f', 0.82, 0.03);
    const spearFireMat = AssetCache.getPixelPaintMaterial('#4d331d', 0.86, 0.04);
    const cordageMat = AssetCache.getPixelPaintMaterial('#c9b183', 0.90, 0.02);
    const flintMat = AssetCache.getPixelPaintMaterial('#383d44', 0.44, 0.22);
    const flintEdgeMat = AssetCache.getPixelPaintMaterial('#707a86', 0.32, 0.35);

    this.handWoodSpear = new THREE.Group();
    this.handWoodSpear.position.set(0, -0.25, 0.06);
    this.handWoodSpear.visible = false;
    this.armLowerR.add(this.handWoodSpear);
    this.addBox(this.handWoodSpear, 0.045, 0.045, 1.50, [0, 0, 0.15], [0, 0, 0], spearWoodMat);
    this.addBox(this.handWoodSpear, 0.054, 0.054, 0.22, [0, 0, 0.0], [0, 0, 0], cordageMat);
    this.addBox(this.handWoodSpear, 0.036, 0.036, 0.16, [0, 0, 0.96], [0, 0, 0], spearFireMat);
    this.addBox(this.handWoodSpear, 0.022, 0.022, 0.14, [0, 0, 1.08], [0, 0, 0], spearFireMat);

    this.handStoneSpear = new THREE.Group();
    this.handStoneSpear.position.set(0, -0.25, 0.06);
    this.handStoneSpear.visible = false;
    this.armLowerR.add(this.handStoneSpear);
    this.addBox(this.handStoneSpear, 0.046, 0.046, 1.54, [0, 0, 0.15], [0, 0, 0], spearWoodMat);
    this.addBox(this.handStoneSpear, 0.058, 0.058, 0.22, [0, 0, 0.0], [0, 0, 0], cordageMat);
    this.addBox(this.handStoneSpear, 0.062, 0.062, 0.10, [0, 0, 0.92], [0, 0, 0], cordageMat);
    this.addBox(this.handStoneSpear, 0.072, 0.032, 0.18, [0, 0, 1.04], [0, 0, 0], flintMat);
    this.addBox(this.handStoneSpear, 0.042, 0.022, 0.14, [0, 0, 1.18], [0, 0, 0], flintEdgeMat);

    // Ore-Forged Hunting Pike (heavy iron-forged leaf blade + crossbar lug + reinforced haft)
    const pikeBladeMat = AssetCache.getPixelPaintMaterial('#9fb0bd', 0.24, 0.84);
    const pikeGuardMat = AssetCache.getPixelPaintMaterial('#c48f38', 0.34, 0.68);
    this.handOrePike = new THREE.Group();
    this.handOrePike.position.set(0, -0.25, 0.06);
    this.handOrePike.visible = false;
    this.armLowerR.add(this.handOrePike);
    this.addBox(this.handOrePike, 0.050, 0.050, 1.72, [0, 0, 0.22], [0, 0, 0], strapMat);
    this.addBox(this.handOrePike, 0.062, 0.062, 0.24, [0, 0, 0.0], [0, 0, 0], cordageMat);
    this.addBox(this.handOrePike, 0.068, 0.068, 0.14, [0, 0, 1.06], [0, 0, 0], steelMat);
    this.addBox(this.handOrePike, 0.22, 0.036, 0.042, [0, 0, 1.10], [0, 0, 0], pikeGuardMat);
    this.addBox(this.handOrePike, 0.095, 0.028, 0.24, [0, 0, 1.24], [0, 0, 0], pikeBladeMat);
    this.addBox(this.handOrePike, 0.052, 0.020, 0.18, [0, 0, 1.42], [0, 0, 0], pikeBladeMat);

    // Handheld Blockbench Wood Recurve Bow (3rd-person left hand!)
    this.handWoodBow = new THREE.Group();
    this.handWoodBow.position.set(0, -0.24, 0.09);
    this.handWoodBow.visible = false;
    this.armLowerL.add(this.handWoodBow);
    this.addBox(this.handWoodBow, 0.042, 0.22, 0.048, [0, 0, 0.06], [0, 0, 0], strapMat);
    this.addBox(this.handWoodBow, 0.036, 0.28, 0.042, [0, 0.23, 0.04], [-0.18, 0, 0], spearWoodMat);
    this.addBox(this.handWoodBow, 0.030, 0.22, 0.034, [0, 0.45, -0.04], [-0.46, 0, 0], spearWoodMat);
    this.addBox(this.handWoodBow, 0.036, 0.28, 0.042, [0, -0.23, 0.04], [0.18, 0, 0], spearWoodMat);
    this.addBox(this.handWoodBow, 0.030, 0.22, 0.034, [0, -0.45, -0.04], [0.46, 0, 0], spearWoodMat);
    this.addBox(this.handWoodBow, 0.012, 1.04, 0.012, [0, 0, -0.11], [0, 0, 0], cordageMat);

    // Handheld Blockbench Tranquilizer Rifle (dark steel + olive composite stock + glowing dart chamber)
    const gunmetalMat = AssetCache.getPixelPaintMaterial('#2a3138', 0.36, 0.72);
    const rifleStockMat = AssetCache.getPixelPaintMaterial('#485746', 0.72, 0.14);
    const rifleBrassMat = AssetCache.getPixelPaintMaterial('#c99438', 0.32, 0.72);
    this.handTranqChamberMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x0891b2,
      emissiveIntensity: 1.3,
      roughness: 0.2,
    });
    this.ownedMaterials.push(this.handTranqChamberMat);

    this.handTranqRifle = new THREE.Group();
    this.handTranqRifle.position.set(0, -0.25, 0.08);
    this.handTranqRifle.visible = false;
    this.armLowerR.add(this.handTranqRifle);
    this.addBox(this.handTranqRifle, 0.052, 0.10, 0.32, [0, 0.02, -0.12], [0, 0, 0], rifleStockMat); // stock
    this.addBox(this.handTranqRifle, 0.056, 0.09, 0.36, [0, 0.04, 0.16], [0, 0, 0], gunmetalMat); // receiver
    this.addBox(this.handTranqRifle, 0.036, 0.036, 0.44, [0, 0.05, 0.50], [0, 0, 0], gunmetalMat); // barrel
    this.addBox(this.handTranqRifle, 0.048, 0.048, 0.08, [0, 0.05, 0.72], [0, 0, 0], rifleBrassMat); // muzzle collar
    this.addBox(this.handTranqRifle, 0.062, 0.045, 0.14, [0, 0.055, 0.18], [0, 0, 0], this.handTranqChamberMat); // glowing dart chamber
    this.addBox(this.handTranqRifle, 0.042, 0.05, 0.22, [0, 0.115, 0.16], [0, 0, 0], gunmetalMat); // scope body

    // Crystal Desert Halberd (3rd-person: titanium haft + glowing magma-sun crystal axe-halberd blade)
    const titaniumMat = AssetCache.getPixelPaintMaterial('#9fb2c2', 0.28, 0.80);
    const magmaCrystalMat = new THREE.MeshStandardMaterial({
      color: 0xff6b1a,
      emissive: 0xd9480f,
      emissiveIntensity: 0.9,
      roughness: 0.25,
      metalness: 0.15,
    });
    const amberCrystalMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 0.9,
      roughness: 0.22,
      metalness: 0.15,
    });
    this.ownedMaterials.push(magmaCrystalMat, amberCrystalMat);

    this.handCrystalHalberd = new THREE.Group();
    this.handCrystalHalberd.position.set(0, -0.25, 0.06);
    this.handCrystalHalberd.visible = false;
    this.armLowerR.add(this.handCrystalHalberd);
    this.addBox(this.handCrystalHalberd, 0.048, 0.048, 1.82, [0, 0, 0.24], [0, 0, 0], titaniumMat);
    this.addBox(this.handCrystalHalberd, 0.062, 0.062, 0.26, [0, 0, 0.0], [0, 0, 0], strapMat);
    this.addBox(this.handCrystalHalberd, 0.072, 0.072, 0.16, [0, 0, 1.12], [0, 0, 0], gunmetalMat);
    this.addBox(this.handCrystalHalberd, 0.20, 0.032, 0.26, [0.06, 0, 1.24], [0, 0, 0], magmaCrystalMat);
    this.addBox(this.handCrystalHalberd, 0.056, 0.024, 0.24, [0, 0, 1.44], [0, 0, 0], amberCrystalMat);

    // Handheld Blockbench Crystal-Core Magnum Rifle (3rd-person right hand)
    this.handCrystalMagnum = new THREE.Group();
    this.handCrystalMagnum.position.set(0, -0.25, 0.08);
    this.handCrystalMagnum.visible = false;
    this.armLowerR.add(this.handCrystalMagnum);
    this.addBox(this.handCrystalMagnum, 0.052, 0.10, 0.30, [0, 0.02, -0.11], [0, 0, 0], strapMat);
    this.addBox(this.handCrystalMagnum, 0.060, 0.095, 0.38, [0, 0.045, 0.17], [0, 0, 0], titaniumMat);
    this.addBox(this.handCrystalMagnum, 0.038, 0.042, 0.50, [0, 0.055, 0.54], [0, 0, 0], gunmetalMat);
    this.addBox(this.handCrystalMagnum, 0.068, 0.050, 0.16, [0, 0.060, 0.18], [0, 0, 0], amberCrystalMat);
    this.addBox(this.handCrystalMagnum, 0.044, 0.052, 0.24, [0, 0.122, 0.16], [0, 0, 0], gunmetalMat);

    // Handheld Blockbench Stick & Fiber Fishing Rod (3rd-person right hand)
    const rodReedMat = AssetCache.getPixelPaintMaterial('#9c7041', 0.80, 0.04);
    const rodTipMat = AssetCache.getPixelPaintMaterial('#c9ab78', 0.84, 0.03);
    this.handFishingRod = new THREE.Group();
    this.handFishingRod.position.set(0, -0.25, 0.06);
    this.handFishingRod.visible = false;
    this.armLowerR.add(this.handFishingRod);
    this.addBox(this.handFishingRod, 0.046, 0.046, 0.24, [0, 0, 0.04], [0, 0, 0], strapMat); // cork/leather handle
    this.addBox(this.handFishingRod, 0.054, 0.058, 0.06, [0, -0.025, 0.16], [0, 0, 0], rifleBrassMat); // reel spool
    this.addBox(this.handFishingRod, 0.036, 0.036, 0.72, [0, 0.03, 0.50], [-0.07, 0, 0], rodReedMat); // mid shaft
    this.addBox(this.handFishingRod, 0.024, 0.024, 0.68, [0, 0.10, 1.15], [-0.15, 0, 0], rodTipMat); // tapered rod tip
    this.addBox(this.handFishingRod, 0.012, 0.26, 0.012, [0, 0.02, 1.48], [0, 0, 0], cordageMat); // hanging line

    // Handheld Blockbench Kinetic Cliff Grapple Launcher (3rd-person right hand)
    this.handGrapple = new THREE.Group();
    this.handGrapple.position.set(0, -0.25, 0.08);
    this.handGrapple.visible = false;
    this.armLowerR.add(this.handGrapple);
    this.addBox(this.handGrapple, 0.06, 0.11, 0.26, [0, 0.04, 0.10], [0, 0, 0], gunmetalMat);
    this.addBox(this.handGrapple, 0.075, 0.06, 0.10, [0, 0.04, 0.22], [0, 0, 0], scannerBodyMat);
    this.addBox(this.handGrapple, 0.13, 0.04, 0.09, [0, 0.04, 0.30], [0, 0, 0], pikeBladeMat);

    // Handheld Blockbench Amber Resin Torch (3rd-person left hand!)
    const torchEmberMat = new THREE.MeshBasicMaterial({ color: 0xff8c24 });
    const torchFlameMat = new THREE.MeshBasicMaterial({ color: 0xffe066 });
    this.ownedMaterials.push(torchEmberMat, torchFlameMat);

    this.handTorch = new THREE.Group();
    this.handTorch.position.set(0, -0.25, 0.08);
    this.handTorch.visible = false;
    this.armLowerL.add(this.handTorch);
    this.addBox(this.handTorch, 0.05, 0.42, 0.05, [0, 0.14, 0.06], [0.22, 0, 0], woodMat);
    this.addBox(this.handTorch, 0.09, 0.12, 0.09, [0, 0.36, 0.10], [0.22, 0, 0], torchEmberMat);
    this.handTorchFlame = this.addBox(this.handTorch, 0.08, 0.16, 0.08, [0, 0.48, 0.13], [0, 0.6, 0], torchFlameMat);
    this.handTorchLight = new THREE.PointLight(0xff9b3d, 3.4, 22.0, 1.2);
    this.handTorchLight.position.set(0, 0.56, 0.16);
    this.handTorch.add(this.handTorchLight);

    // Insulated Polar & Cold-Dive Parka fur-lined collar & shoulders (strict BoxGeometry!)
    const parkaBodyMat = AssetCache.getPixelPaintMaterial('#2d4a5c', 0.85, 0.05);
    const parkaTrimMat = AssetCache.getPixelPaintMaterial('#dfd7c5', 0.92, 0.02);
    this.parkaCollar = new THREE.Group();
    this.parkaCollar.visible = false;
    this.torso.add(this.parkaCollar);
    this.addBox(this.parkaCollar, 0.46, 0.12, 0.29, [0, 0.46, -0.01], [0, 0, 0], parkaTrimMat);
    this.addBox(this.parkaCollar, 0.46, 0.46, 0.27, [0, 0.24, 0], [0, 0, 0], parkaBodyMat);

    // Bake each articulated player rig segment & handheld tool into 1 atlas-batched draw call
    bakeStaticGroupToAtlasMesh('player_pelvis', this.pelvis, {
      skipObjects: new Set<THREE.Object3D>([this.torso, this.legUpperL, this.legUpperR]),
      forceCastShadow: false,
      forceReceiveShadow: true,
      namePrefix: 'PlayerPelvis',
    });
    bakeStaticGroupToAtlasMesh('player_leg_upper', this.legUpperL, {
      skipObjects: new Set<THREE.Object3D>([this.legLowerL]),
      forceCastShadow: false,
      forceReceiveShadow: true,
      namePrefix: 'PlayerLegUL',
    });
    bakeStaticGroupToAtlasMesh('player_leg_upper', this.legUpperR, {
      skipObjects: new Set<THREE.Object3D>([this.legLowerR]),
      forceCastShadow: false,
      forceReceiveShadow: true,
      namePrefix: 'PlayerLegUR',
    });
    bakeStaticGroupToAtlasMesh('player_leg_lower', this.legLowerL, {
      forceCastShadow: false,
      forceReceiveShadow: true,
      namePrefix: 'PlayerLegLL',
    });
    bakeStaticGroupToAtlasMesh('player_leg_lower', this.legLowerR, {
      forceCastShadow: false,
      forceReceiveShadow: true,
      namePrefix: 'PlayerLegLR',
    });
    bakeStaticGroupToAtlasMesh('player_torso', this.torso, {
      skipObjects: new Set<THREE.Object3D>([
        this.head,
        this.armUpperL,
        this.armUpperR,
        pack,
        this.parkaCollar,
      ]),
      forceCastShadow: false,
      forceReceiveShadow: true,
      namePrefix: 'PlayerTorsoTrim',
    });
    bakeStaticGroupToAtlasMesh('player_pack', pack, {
      skipObjects: new Set<THREE.Object3D>([this.packHammer, this.packAxe]),
      forceCastShadow: false,
      forceReceiveShadow: true,
      namePrefix: 'PlayerPack',
    });
    bakeStaticGroupToAtlasMesh('player_pack_hammer', this.packHammer, {
      forceCastShadow: false,
      forceReceiveShadow: true,
      namePrefix: 'PlayerPackHammer',
    });
    bakeStaticGroupToAtlasMesh('player_pack_axe', this.packAxe, {
      forceCastShadow: false,
      forceReceiveShadow: true,
      namePrefix: 'PlayerPackAxe',
    });
    bakeStaticGroupToAtlasMesh('player_hat', hatGroup, {
      forceCastShadow: false,
      forceReceiveShadow: true,
      namePrefix: 'PlayerHat',
    });
    bakeStaticGroupToAtlasMesh('player_arm_lower', this.armLowerL, {
      skipObjects: new Set<THREE.Object3D>([this.handWoodBow, this.handTorch]),
      forceCastShadow: false,
      forceReceiveShadow: true,
      namePrefix: 'PlayerArmLL',
    });
    bakeStaticGroupToAtlasMesh('player_arm_lower', this.armLowerR, {
      skipObjects: new Set<THREE.Object3D>([
        this.handScanner,
        this.handHammer,
        this.handAxe,
        this.handWoodSpear,
        this.handStoneSpear,
        this.handOrePike,
        this.handCrystalHalberd,
        this.handTranqRifle,
        this.handCrystalMagnum,
        this.handFishingRod,
        this.handGrapple,
      ]),
      forceCastShadow: false,
      forceReceiveShadow: true,
      namePrefix: 'PlayerArmLR',
    });
    bakeStaticGroupToAtlasMesh('player_hand_scanner', this.handScanner, {
      skipObjects: new Set<THREE.Object3D>([this.scannerBeam]),
      forceCastShadow: false,
      forceReceiveShadow: true,
      namePrefix: 'PlayerScanner',
    });
    bakeStaticGroupToAtlasMesh('player_hand_hammer', this.handHammer, {
      forceCastShadow: false,
      forceReceiveShadow: true,
      namePrefix: 'PlayerHammer',
    });
    bakeStaticGroupToAtlasMesh('player_hand_axe', this.handAxe, {
      forceCastShadow: false,
      forceReceiveShadow: true,
      namePrefix: 'PlayerAxe',
    });
    bakeStaticGroupToAtlasMesh('player_hand_wspear', this.handWoodSpear, {
      forceCastShadow: false,
      forceReceiveShadow: true,
      namePrefix: 'PlayerWoodSpear',
    });
    bakeStaticGroupToAtlasMesh('player_hand_sspear', this.handStoneSpear, {
      forceCastShadow: false,
      forceReceiveShadow: true,
      namePrefix: 'PlayerStoneSpear',
    });
    bakeStaticGroupToAtlasMesh('player_hand_orepike', this.handOrePike, {
      forceCastShadow: false,
      forceReceiveShadow: true,
      namePrefix: 'PlayerOrePike',
    });
    bakeStaticGroupToAtlasMesh('player_hand_crystal_halberd', this.handCrystalHalberd, {
      forceCastShadow: false,
      forceReceiveShadow: true,
      namePrefix: 'PlayerCrystalHalberd',
    });
    bakeStaticGroupToAtlasMesh('player_hand_bow', this.handWoodBow, {
      forceCastShadow: false,
      forceReceiveShadow: true,
      namePrefix: 'PlayerBow',
    });
    bakeStaticGroupToAtlasMesh('player_hand_tranq', this.handTranqRifle, {
      forceCastShadow: false,
      forceReceiveShadow: true,
      namePrefix: 'PlayerTranq',
    });
    bakeStaticGroupToAtlasMesh('player_hand_crystal_magnum', this.handCrystalMagnum, {
      forceCastShadow: false,
      forceReceiveShadow: true,
      namePrefix: 'PlayerCrystalMagnum',
    });
    bakeStaticGroupToAtlasMesh('player_hand_rod', this.handFishingRod, {
      forceCastShadow: false,
      forceReceiveShadow: false,
      namePrefix: 'PlayerFishingRod',
    });
    bakeStaticGroupToAtlasMesh('player_hand_grapple', this.handGrapple, {
      forceCastShadow: false,
      forceReceiveShadow: false,
      namePrefix: 'PlayerGrapple',
    });
    bakeStaticGroupToAtlasMesh('player_hand_torch', this.handTorch, {
      skipObjects: new Set<THREE.Object3D>([this.handTorchFlame, this.handTorchLight]),
      forceCastShadow: false,
      forceReceiveShadow: false,
      namePrefix: 'PlayerTorch',
    });
    bakeStaticGroupToAtlasMesh('player_parka', this.parkaCollar, {
      forceCastShadow: false,
      forceReceiveShadow: true,
      namePrefix: 'PlayerParka',
    });
  }

  private addBox(
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    pos: [number, number, number],
    rot: [number, number, number],
    mat: THREE.Material
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.rotation.set(rot[0], rot[1], rot[2]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  public setCastShadow(enabled: boolean): void {
    this.root.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.isMesh) m.castShadow = enabled;
    });
  }

  private createPixelTex(draw: (ctx: CanvasRenderingContext2D, s: number) => void, size = 16): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    draw(ctx, size);
    const tex = new THREE.CanvasTexture(canvas);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    this.ownedTextures.push(tex);
    return tex;
  }

  /**
   * 6-face NearestFilter pixel-art head materials (Front face has crisp eyes, brows, expression; back/sides have hair)
   */
  private createHeadMaterials(): THREE.Material[] {
    const frontTex = this.createPixelTex((ctx, s) => {
      ctx.fillStyle = '#d9a47b';
      ctx.fillRect(0, 0, s, s);
      // Warm skin cheek shading
      ctx.fillStyle = '#cf956c';
      ctx.fillRect(0, 12, s, 4);
      ctx.fillRect(0, 0, 2, s);
      ctx.fillRect(14, 0, 2, s);
      // Forehead hair bangs under hat
      ctx.fillStyle = '#3b291e';
      ctx.fillRect(0, 0, s, 3);
      ctx.fillRect(0, 3, 2, 4);
      ctx.fillRect(14, 3, 2, 4);
      // Brows
      ctx.fillStyle = '#473021';
      ctx.fillRect(3, 5, 3, 1);
      ctx.fillRect(10, 5, 3, 1);
      // Crisp pixel eyes (sclera + dark iris)
      ctx.fillStyle = '#f5f2eb';
      ctx.fillRect(3, 7, 3, 2);
      ctx.fillRect(10, 7, 3, 2);
      ctx.fillStyle = '#243542';
      ctx.fillRect(4, 7, 2, 2);
      ctx.fillRect(10, 7, 2, 2);
      // Nose bridge shadow & friendly determined mouth
      ctx.fillStyle = '#bd835b';
      ctx.fillRect(7, 9, 2, 2);
      ctx.fillStyle = '#8c533c';
      ctx.fillRect(6, 12, 4, 1);
    });

    const hairTex = this.createPixelTex((ctx, s) => {
      ctx.fillStyle = '#3b291e';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#4a3426';
      for (let y = 0; y < s; y += 2) {
        ctx.fillRect((y * 3) % s, y, 3, 1);
      }
    });

    const sideTex = this.createPixelTex((ctx, s) => {
      ctx.fillStyle = '#d9a47b';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#3b291e';
      ctx.fillRect(0, 0, s, 4);
      ctx.fillRect(0, 4, 9, 7);
      ctx.fillStyle = '#c48c64';
      ctx.fillRect(9, 8, 2, 3); // ear pixel
    });

    const frontMat = new THREE.MeshStandardMaterial({ map: frontTex, roughness: 0.72 });
    const hairMat = new THREE.MeshStandardMaterial({ map: hairTex, roughness: 0.85 });
    const sideMat = new THREE.MeshStandardMaterial({ map: sideTex, roughness: 0.78 });
    this.ownedMaterials.push(frontMat, hairMat, sideMat);

    // BoxGeometry face order: +X, -X, +Y, -Y, +Z (front), -Z (back)
    return [sideMat, sideMat, hairMat, sideMat, frontMat, hairMat];
  }

  /**
   * Pixel-art field paleontologist vest with khaki shirt, rust-terracotta vest, pockets & zipper
   */
  private createVestMaterials(vestHex = '#b4532a', vestSideHex = '#a34824'): THREE.Material[] {
    const vestFrontTex = this.createPixelTex((ctx, s) => {
      ctx.fillStyle = vestHex;
      ctx.fillRect(0, 0, s, s);
      // Central khaki shirt placket & zipper
      ctx.fillStyle = '#cbb38a';
      ctx.fillRect(6, 0, 4, s);
      ctx.fillStyle = '#524436';
      ctx.fillRect(7, 2, 2, s - 2);
      // Upper chest utility pockets with flap shadows
      ctx.fillStyle = vestSideHex;
      ctx.fillRect(1, 3, 4, 4);
      ctx.fillRect(11, 3, 4, 4);
      ctx.fillStyle = '#d67442';
      ctx.fillRect(1, 3, 4, 1);
      ctx.fillRect(11, 3, 4, 1);
      // Lower cargo pockets
      ctx.fillStyle = vestSideHex;
      ctx.fillRect(1, 9, 4, 5);
      ctx.fillRect(11, 9, 4, 5);
      // Brass snap buttons
      ctx.fillStyle = '#e6b84c';
      ctx.fillRect(2, 4, 1, 1);
      ctx.fillRect(13, 4, 1, 1);
    });

    const vestSideMat = AssetCache.getPixelPaintMaterial(vestSideHex, 0.82, 0.03);
    const frontMat = new THREE.MeshStandardMaterial({ map: vestFrontTex, roughness: 0.82 });
    this.ownedMaterials.push(frontMat);

    return [vestSideMat, vestSideMat, vestSideMat, vestSideMat, frontMat, vestSideMat];
  }

  /**
   * Stride-locked locomotion animation with slope-aware uphill/downhill posture,
   * genuine knee bend & foot grounding, arm counter-swing, loose scree gravel slide,
   * idle breathing, jump tuck, Bio-Scanner aim, and Rock Hammer excavation chop.
   */
  public update(dt: number, input: PlayerAnimInput): void {
    const safeDt = Math.min(dt, 0.05);
    this.idleTime += safeDt;

    const vehPose = input.vehiclePose ?? null;
    const isSwimming = !!input.isSwimming && !vehPose;

    const facingSlope = THREE.MathUtils.clamp(input.facingSlope ?? 0, -0.75, 0.75);
    const lateralSlope = THREE.MathUtils.clamp(input.lateralSlope ?? 0, -0.65, 0.65);
    const groundSteepness = THREE.MathUtils.clamp(input.groundSteepness ?? 0, 0, 0.85);
    const isScreeSliding = !!input.isScreeSliding && !input.isAirborne && !isSwimming && !vehPose;

    const uphillAmt = Math.max(0, facingSlope);
    const downhillAmt = Math.max(0, -facingSlope);
    const uphillT = THREE.MathUtils.smoothstep(uphillAmt, 0.08, 0.50);
    const downhillT = THREE.MathUtils.smoothstep(downhillAmt, 0.08, 0.50);

    // Distance-locked stride phase -> ZERO foot skating!
    const baseStrideRate = input.isSprinting ? 3.2 : 3.9;
    const slopeCadenceBoost = 1.0 + uphillT * 0.30 + downhillT * 0.20;
    this.stridePhase += input.movedDist * baseStrideRate * slopeCadenceBoost;

    const moving = input.horizontalSpeed > 0.12 && !input.isAirborne && !isScreeSliding && !isSwimming && !vehPose;
    const speedBlend = THREE.MathUtils.clamp(input.horizontalSpeed / 5.4, 0, 1.35);

    if (input.isMining && !vehPose) {
      this.mineAnimTime = 0.42;
    } else if (this.mineAnimTime > 0) {
      this.mineAnimTime = Math.max(0, this.mineAnimTime - safeDt);
    }

    const miningNow = this.mineAnimTime > 0 && !vehPose;
    const activeTool = input.activeTool ?? 'rock_hammer';
    const isCrouching = !!input.isCrouching && !vehPose && !isSwimming && !input.isAirborne;
    const spearAim = THREE.MathUtils.clamp(input.spearAimCharge ?? 0, 0, 1);
    const bowDraw = THREE.MathUtils.clamp(input.bowDrawCharge ?? 0, 0, 1);

    const holdingAxe = !vehPose && !isSwimming && !input.isScanning && activeTool === 'expedition_axe';
    const holdingHammer = !vehPose && !isSwimming && !input.isScanning && activeTool === 'rock_hammer';
    const holdingWoodSpear = !vehPose && !isSwimming && !input.isScanning && activeTool === 'wood_spear';
    const holdingStoneSpear = !vehPose && !isSwimming && !input.isScanning && activeTool === 'stone_spear';
    const holdingOrePike = !vehPose && !isSwimming && !input.isScanning && activeTool === 'ore_hunting_pike';
    const holdingCrystalHalberd = !vehPose && !isSwimming && !input.isScanning && activeTool === 'crystal_desert_halberd';
    const holdingBow = !vehPose && !isSwimming && !input.isScanning && activeTool === 'wood_bow';
    const holdingTranq = !vehPose && !isSwimming && !input.isScanning && activeTool === 'tranq_rifle';
    const holdingMagnum = !vehPose && !isSwimming && !input.isScanning && activeTool === 'crystal_magnum_rifle';
    const holdingFishingRod = !vehPose && !isSwimming && !input.isScanning && activeTool === 'fishing_rod';
    const holdingGrapple = !vehPose && !isSwimming && !input.isScanning && activeTool === 'grapple_hook';

    this.handScanner.visible = (input.isScanning || activeTool === 'bio_scanner') && !miningNow && !vehPose && !isSwimming;
    this.handAxe.visible = holdingAxe;
    this.handHammer.visible = holdingHammer;
    this.handWoodSpear.visible = holdingWoodSpear;
    this.handStoneSpear.visible = holdingStoneSpear;
    this.handOrePike.visible = holdingOrePike;
    this.handCrystalHalberd.visible = holdingCrystalHalberd;
    this.handWoodBow.visible = holdingBow;
    this.handTranqRifle.visible = holdingTranq;
    this.handCrystalMagnum.visible = holdingMagnum;
    this.handFishingRod.visible = holdingFishingRod;
    this.handGrapple.visible = holdingGrapple;
    if (holdingTranq) {
      if (input.tranqIsHeavy) {
        this.handTranqChamberMat.color.setHex(0xfbbf24);
        this.handTranqChamberMat.emissive.setHex(0xd97706);
      } else {
        this.handTranqChamberMat.color.setHex(0x22d3ee);
        this.handTranqChamberMat.emissive.setHex(0x0891b2);
      }
    }
    this.packHammer.visible = !holdingHammer;
    this.packAxe.visible = !holdingAxe;
    this.backpack.visible = !vehPose || vehPose.type === 'dirtbike' || vehPose.type === 'expedition_skiff';

    const showTorch = !!input.torchLit && !holdingBow && !isSwimming;
    this.handTorch.visible = showTorch;
    this.parkaCollar.visible = !!input.parkaEquipped;
    if (showTorch) {
      const f = 0.88 + Math.sin(this.idleTime * 15.0) * 0.18;
      this.handTorchFlame.scale.set(f, 0.85 + Math.cos(this.idleTime * 12.0) * 0.24, f);
      this.handTorchLight.intensity = 3.1 + Math.sin(this.idleTime * 11.0) * 0.45;
    }

    if (this.handScanner.visible) {
      const pulse = 0.85 + Math.sin(this.idleTime * 10.0) * 0.15;
      this.scannerBeam.scale.set(pulse, pulse, 1.0);
    }

    // Target joint angles
    let hipLX = 0;
    let hipLZ = 0;
    let kneeLX = 0;
    let hipRX = 0;
    let hipRZ = 0;
    let kneeRX = 0;
    let armLX = 0;
    let armLZ = 0;
    let elbowLX = -0.14;
    let armRX = 0;
    let armRZ = 0;
    let elbowRX = -0.14;
    let pelvisY = 0.855;
    let pelvisPitch = 0;
    let torsoPitch = 0;
    let torsoYaw = 0;
    let torsoRoll = 0;
    let headPitch = 0;
    let headLookY = moving || isScreeSliding ? -torsoYaw * 0.6 : Math.sin(this.idleTime * 0.85) * 0.14;

    // Side-slope boot-grounding bend: tuck uphill leg slightly so boots never sink into tilted hills
    const rightUphillBend = Math.max(0, lateralSlope) * 0.42;
    const leftUphillBend = Math.max(0, -lateralSlope) * 0.42;

    if (vehPose) {
      const steer = THREE.MathUtils.clamp(vehPose.steer, -1, 1);
      const speedNorm = THREE.MathUtils.clamp(vehPose.speedKmh / 65.0, 0, 1);
      const engineVib = Math.sin(this.idleTime * 28.0) * (0.004 + speedNorm * 0.008);

      if (vehPose.type === 'dirtbike') {
        // Seated Dirtbike Riding Pose:
        // Pelvis directly on saddle socket, legs angled down straddling the fuel tank/frame,
        // torso leaned forward athletically and banking into A/D turns, arms reaching forward gripping handlebars!
        pelvisY = 0.03 + engineVib;
        torsoPitch = 0.34 + speedNorm * 0.08;
        torsoRoll = -steer * 0.18;
        torsoYaw = steer * 0.10;
        headPitch = -torsoPitch * 0.72; // keep eyes level scanning the trail ahead
        headLookY = steer * 0.30;

        // Straddle frame cleanly (-X = left leg, +X = right leg) with boots resting on footpegs
        hipLX = -0.78;
        hipLZ = -0.26;
        kneeLX = 1.34;
        hipRX = -0.78;
        hipRZ = 0.26;
        kneeRX = 1.34;

        // Arms extended forward gripping the rubber handlebar grips (tracking handlebar steer turn!)
        armLX = -1.24 + steer * 0.16;
        armLZ = -0.14;
        elbowLX = -0.26 - Math.max(0, steer) * 0.10;
        armRX = -1.24 - steer * 0.16;
        armRZ = 0.14;
        elbowRX = -0.26 - Math.max(0, -steer) * 0.10;
      } else if (vehPose.type === 'expedition_skiff') {
        // Seated Expedition Motor Skiff helmsman pose: seated on thwart bench, right hand on rear tiller, left hand bracing gunwale
        pelvisY = 0.04 + engineVib * 0.4;
        torsoPitch = 0.06;
        torsoYaw = -0.22 + steer * 0.12;
        headPitch = -0.02;
        headLookY = 0.22 + steer * 0.24;

        hipLX = -1.24;
        hipLZ = -0.14;
        kneeLX = 1.28;
        hipRX = -1.24;
        hipRZ = 0.14;
        kneeRX = 1.28;

        armLX = -0.82;
        armLZ = -0.24;
        elbowLX = -0.45;
        armRX = 0.42 + steer * 0.22;
        armRZ = 0.28;
        elbowRX = -0.52;
      } else {
        // Seated Land Cruiser 4x4 Rover / Bush Helicopter Cabin Pose:
        // Pelvis seated cleanly on driver cushion, legs angled forward toward pedals,
        // upright posture well below the Rover roof ceiling, arms gripping the steering wheel/cyclic!
        pelvisY = 0.02 + engineVib * 0.5;
        torsoPitch = -0.05;
        torsoRoll = steer * 0.04;
        torsoYaw = steer * 0.06;
        headPitch = 0.04;
        headLookY = steer * 0.24;

        // Seated legs angled forward toward floor pedals inside footwell
        hipLX = -1.32;
        hipLZ = -0.07;
        kneeLX = 1.36;
        hipRX = -1.32;
        hipRZ = 0.07;
        kneeRX = 1.36;

        // Hands forward gripping left & right sides of steering wheel (tilting naturally as wheel turns!)
        armLX = -1.14 + steer * 0.18;
        armLZ = 0.10;
        elbowLX = -0.34;
        armRX = -1.14 - steer * 0.18;
        armRZ = -0.10;
        elbowRX = -0.34;
      }
    } else if (isSwimming) {
      // Streamlined Horizontal 3D Swimming & Underwater Diving Pose (breaststroke / crawl + flutter kick!)
      const swimFreq = input.isSprinting ? 7.8 : 5.2;
      const stroke = this.idleTime * swimFreq;
      const moveAmt = THREE.MathUtils.clamp(input.horizontalSpeed / 4.2, 0.25, 1.0);
      pelvisY = 0.68 + Math.sin(stroke) * 0.045;
      pelvisPitch = input.isUnderwater ? 1.24 : THREE.MathUtils.lerp(0.62, 1.02, moveAmt);
      torsoPitch = 0.14;
      torsoRoll = Math.sin(stroke * 0.5) * 0.14 * moveAmt;
      headPitch = -pelvisPitch * 0.78; // head lifted cleanly above or looking forward underwater
      headLookY = 0;

      // Crisp alternating flutter kick legs
      hipLX = 0.26 + Math.sin(stroke) * 0.48 * moveAmt;
      kneeLX = 0.34 + Math.max(0, -Math.sin(stroke)) * 0.42 * moveAmt;
      hipRX = 0.26 - Math.sin(stroke) * 0.48 * moveAmt;
      kneeRX = 0.34 + Math.max(0, Math.sin(stroke)) * 0.42 * moveAmt;

      // Sweeping forward paddling arms
      const armSweepL = Math.sin(stroke * 0.5);
      const armSweepR = Math.sin(stroke * 0.5 + (input.isSprinting ? Math.PI : 0));
      armLX = -1.42 + armSweepL * 0.65 * moveAmt;
      armLZ = -0.36 - Math.max(0, armSweepL) * 0.52 * moveAmt;
      elbowLX = -0.42;
      armRX = -1.42 + armSweepR * 0.65 * moveAmt;
      armRZ = 0.36 + Math.max(0, armSweepR) * 0.52 * moveAmt;
      elbowRX = -0.42;
    } else if (input.isAirborne) {
      // Athletic mid-air jump pose
      hipLX = -0.45;
      kneeLX = 0.72;
      hipRX = 0.28;
      kneeRX = 0.45;
      armLX = -0.55;
      armLZ = -0.16;
      elbowLX = -0.45;
      armRX = 0.35;
      armRZ = 0.16;
      elbowRX = -0.4;
      torsoPitch = 0.12;
    } else if (isScreeSliding) {
      // Controlled badlands loose-scree gravel-sliding stance (braced back, bent knees, balance arms)
      const wobble = Math.sin(this.idleTime * 9.5);
      pelvisY = 0.855 - 0.105 + Math.abs(wobble) * 0.014;
      torsoPitch = -0.25;
      torsoYaw = 0.16 + wobble * 0.05;
      headPitch = 0.18;
      headLookY = -torsoYaw * 0.6;

      hipLX = -0.44 + wobble * 0.04;
      kneeLX = 0.68;
      hipRX = -0.16 - wobble * 0.04;
      kneeRX = 0.56;

      armLX = -0.26 + wobble * 0.08;
      armLZ = -0.46 - wobble * 0.06;
      elbowLX = -0.48;
      armRX = -0.14 - wobble * 0.08;
      armRZ = 0.46 - wobble * 0.06;
      elbowRX = -0.44;
    } else if (moving) {
      const slopeAmpScale = 1.0 - uphillT * 0.15 - downhillT * 0.18;
      const amp = (input.isSprinting ? 0.72 : 0.48 * Math.min(1.0, speedBlend)) * slopeAmpScale;
      const pL = this.stridePhase;
      const pR = this.stridePhase + Math.PI;

      const swingL = Math.max(0, Math.sin(pL));
      const swingR = Math.max(0, Math.sin(pR));

      const uphillLiftHip = -uphillT * 0.22;
      const uphillKneeBoost = uphillT * 0.44;
      const downhillKneeCushion = downhillT * 0.30;
      const downhillHipBrake = -downhillT * 0.12;

      hipLX = Math.cos(pL) * amp + swingL * uphillLiftHip + downhillHipBrake - leftUphillBend * 0.45;
      kneeLX = swingL * (amp * 1.38 + uphillKneeBoost) + 0.06 + downhillKneeCushion + leftUphillBend * 0.85;

      hipRX = Math.cos(pR) * amp + swingR * uphillLiftHip + downhillHipBrake - rightUphillBend * 0.45;
      kneeRX = swingR * (amp * 1.38 + uphillKneeBoost) + 0.06 + downhillKneeCushion + rightUphillBend * 0.85;

      const armSwingGain = 0.82 + uphillT * 0.14 - downhillT * 0.22;
      armLX = -Math.cos(pL) * amp * armSwingGain - uphillT * 0.12;
      elbowLX = -0.22 - Math.max(0, -armLX) * 0.55 - uphillT * 0.22 - downhillT * 0.16;
      armLZ = -downhillT * 0.18;

      armRX = -Math.cos(pR) * amp * armSwingGain - uphillT * 0.12;
      elbowRX = -0.22 - Math.max(0, -armRX) * 0.55 - uphillT * 0.22 - downhillT * 0.16;
      armRZ = downhillT * 0.18;

      const strideBounce = Math.abs(Math.sin(pL)) * (input.isSprinting ? 0.062 : 0.038);
      const slopeRootOffset = uphillT * 0.055 - downhillT * 0.048 - groundSteepness * 0.02;
      pelvisY = 0.855 + strideBounce + slopeRootOffset;

      if (uphillT > 0.02) {
        const climbLean = THREE.MathUtils.lerp(0.14, 0.245, uphillT);
        torsoPitch = Math.min(0.30, (input.isSprinting ? 0.10 : 0.04) + climbLean);
        headPitch = -climbLean * 0.52;
      } else if (downhillT > 0.02) {
        const descentLean = THREE.MathUtils.lerp(0.105, 0.175, downhillT);
        torsoPitch = -descentLean + (input.isSprinting ? 0.03 : 0);
        headPitch = descentLean * 0.62;
      } else {
        torsoPitch = input.isSprinting ? 0.16 : 0.06;
      }

      torsoYaw = Math.cos(pL) * 0.08;
      headLookY = -torsoYaw * 0.6;
    } else {
      const breathe = Math.sin(this.idleTime * 2.1);
      const slopeStance = THREE.MathUtils.smoothstep(groundSteepness, 0.08, 0.48);

      pelvisY = 0.855 + Math.max(0, breathe * 0.008) - slopeStance * 0.035 + uphillT * 0.02;

      if (slopeStance > 0.02) {
        const foreStagger = facingSlope * 0.28;
        hipLX = -Math.max(0, foreStagger) - leftUphillBend * 0.55 - slopeStance * 0.08;
        kneeLX = Math.max(0, foreStagger) * 1.45 + leftUphillBend * 1.05 + slopeStance * 0.16;

        hipRX = Math.max(0, -foreStagger) * 0.5 - rightUphillBend * 0.55 - slopeStance * 0.06;
        kneeRX = Math.max(0, -foreStagger) * 1.15 + rightUphillBend * 1.05 + slopeStance * 0.12;

        torsoPitch = uphillT * 0.12 - downhillT * 0.09;
        headPitch = -torsoPitch * 0.5;
      }

      armLX = breathe * 0.03;
      armRX = -breathe * 0.03;
      armLZ = -slopeStance * 0.06;
      armRZ = slopeStance * 0.06;
      elbowLX = -0.14;
      elbowRX = -0.14;
    }

    // Stealth Crouch Posture (lowers silhouette + bent knees for 1.5x hunting crit stance!)
    if (isCrouching) {
      pelvisY -= 0.22;
      torsoPitch += 0.30;
      headPitch -= 0.26;
      hipLX -= 0.46;
      kneeLX += 0.92;
      hipRX -= 0.46;
      kneeRX += 0.92;
    }

    // Override arms for Weapons (Spear Thrust/Aim, Bow Draw), Bio-Scanner ([E]), or Hammer/Axe chop when on foot
    if (!vehPose && !isSwimming) {
      if (holdingBow) {
        // Left arm extends forward holding the bow; right arm draws string back to cheek!
        armLX = -1.42;
        armLZ = 0.18;
        elbowLX = -0.18;
        armRX = -1.32 - bowDraw * 0.24;
        armRZ = -0.22;
        elbowRX = -0.68 - bowDraw * 1.05;
        torsoYaw = -0.42 - bowDraw * 0.22;
        headLookY = 0.36 + bowDraw * 0.18;
      } else if (holdingTranq || holdingMagnum) {
        const ads = (holdingMagnum ? input.magnumAds : input.tranqAds) ? 1 : 0;
        const recoil = this.mineAnimTime > 0 ? Math.sin((1 - this.mineAnimTime / 0.42) * Math.PI) * 0.16 : 0;
        // Hip ready-carry when exploring; crisp raised shoulder-aim when [Right Click] is held!
        armRX = THREE.MathUtils.lerp(-1.18, -1.52, ads) - recoil;
        armRZ = THREE.MathUtils.lerp(-0.06, -0.14, ads);
        elbowRX = THREE.MathUtils.lerp(-0.56, -0.34, ads);
        armLX = THREE.MathUtils.lerp(-1.08, -1.44, ads) - recoil * 0.7;
        armLZ = THREE.MathUtils.lerp(0.20, 0.25, ads);
        elbowLX = THREE.MathUtils.lerp(-0.68, -0.58, ads);
        torsoYaw = THREE.MathUtils.lerp(-0.16, -0.28, ads);
        headLookY = THREE.MathUtils.lerp(0.14, 0.22, ads);
      } else if (holdingFishingRod) {
        // Ready angler stance with right forearm angled gently forward
        const castFlick = miningNow ? Math.sin((1.0 - this.mineAnimTime / 0.42) * Math.PI) * 0.65 : 0;
        armRX = -0.82 - castFlick;
        armRZ = 0.08;
        elbowRX = -0.42 + castFlick * 0.45;
      } else if (holdingWoodSpear || holdingStoneSpear || holdingOrePike || holdingCrystalHalberd) {
        if (spearAim > 0.02) {
          // Overhand spear-throwing wind-up stance!
          armRX = -2.35 - spearAim * 0.35;
          armRZ = 0.28;
          elbowRX = -0.82 - spearAim * 0.42;
          armLX = -1.05;
          elbowLX = -0.35;
          torsoYaw = 0.34 + spearAim * 0.24;
          headLookY = -0.28;
        } else if (miningNow) {
          // Crisp forward spear thrust
          const t = 1.0 - this.mineAnimTime / 0.42;
          const thrust = Math.sin(t * Math.PI);
          armRX = -1.45 - thrust * 0.35;
          elbowRX = -0.95 + thrust * 0.88;
          torsoYaw = -0.24 + thrust * 0.45;
        } else {
          // Ready spear carry pose
          armRX = -0.62;
          armRZ = 0.12;
          elbowRX = -0.68;
        }
      } else if (miningNow) {
        const t = 1.0 - this.mineAnimTime / 0.42;
        const swing = Math.sin(t * Math.PI);
        armRX = -1.65 + swing * 1.95;
        armRZ = 0;
        elbowRX = -0.35 - swing * 0.35;
        torsoYaw = -0.18 + swing * 0.32;
      } else if (holdingAxe || holdingHammer) {
        // Natural expedition right-hand tool carry while exploring in 3rd-person
        armRX = moving ? armRX * 0.55 - 0.34 : -0.36;
        armRZ = 0.06;
        elbowRX = -0.44;
      } else if (input.isScanning || activeTool === 'bio_scanner' || holdingGrapple) {
        armRX = -1.32;
        armRZ = 0;
        elbowRX = -0.32;
        torsoYaw = -0.12;
      }
      if (showTorch && !holdingTranq && !holdingMagnum) {
        // Raise left hand carrying lit Resin Torch forward!
        armLX = -1.18;
        armLZ = -0.16;
        elbowLX = -0.42;
      }
    }

    // Analytical boot-sole floor clamp ONLY when standing/walking grounded on land!
    if (!input.isAirborne && !vehPose && !isSwimming) {
      const reachL = 0.02 + 0.39 * Math.cos(hipLX) + 0.445 * Math.cos(hipLX + kneeLX);
      const reachR = 0.02 + 0.39 * Math.cos(hipRX) + 0.445 * Math.cos(hipRX + kneeRX);
      const minPelvisY = Math.max(reachL, reachR);
      if (pelvisY < minPelvisY) {
        pelvisY = minPelvisY;
      }
    }

    // Smoothly damp all joints for responsive, weighty feel (snap faster into vehicle seat so mount feels instant!)
    const k = vehPose ? 22.0 : 15.0;
    this.pelvis.position.y = THREE.MathUtils.damp(this.pelvis.position.y, pelvisY, k, safeDt);
    this.pelvis.rotation.x = THREE.MathUtils.damp(this.pelvis.rotation.x, pelvisPitch, 10.0, safeDt);
    this.torso.rotation.x = THREE.MathUtils.damp(this.torso.rotation.x, torsoPitch, 12.0, safeDt);
    this.torso.rotation.y = THREE.MathUtils.damp(this.torso.rotation.y, torsoYaw, k, safeDt);
    this.torso.rotation.z = THREE.MathUtils.damp(this.torso.rotation.z, torsoRoll, 12.0, safeDt);

    this.legUpperL.rotation.x = THREE.MathUtils.damp(this.legUpperL.rotation.x, hipLX, k, safeDt);
    this.legUpperL.rotation.z = THREE.MathUtils.damp(this.legUpperL.rotation.z, hipLZ, k, safeDt);
    this.legLowerL.rotation.x = THREE.MathUtils.damp(this.legLowerL.rotation.x, kneeLX, k, safeDt);
    this.legUpperR.rotation.x = THREE.MathUtils.damp(this.legUpperR.rotation.x, hipRX, k, safeDt);
    this.legUpperR.rotation.z = THREE.MathUtils.damp(this.legUpperR.rotation.z, hipRZ, k, safeDt);
    this.legLowerR.rotation.x = THREE.MathUtils.damp(this.legLowerR.rotation.x, kneeRX, k, safeDt);

    this.armUpperL.rotation.x = THREE.MathUtils.damp(this.armUpperL.rotation.x, armLX, k, safeDt);
    this.armUpperL.rotation.z = THREE.MathUtils.damp(this.armUpperL.rotation.z, armLZ, 12.0, safeDt);
    this.armLowerL.rotation.x = THREE.MathUtils.damp(this.armLowerL.rotation.x, elbowLX, k, safeDt);
    this.armUpperR.rotation.x = THREE.MathUtils.damp(this.armUpperR.rotation.x, armRX, k, safeDt);
    this.armUpperR.rotation.z = THREE.MathUtils.damp(this.armUpperR.rotation.z, armRZ, 12.0, safeDt);
    this.armLowerR.rotation.x = THREE.MathUtils.damp(this.armLowerR.rotation.x, elbowRX, k, safeDt);

    this.head.rotation.y = THREE.MathUtils.damp(this.head.rotation.y, headLookY, 8.0, safeDt);
    this.head.rotation.x = THREE.MathUtils.damp(this.head.rotation.x, headPitch, 10.0, safeDt);
  }

  public dispose(): void {
    this.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        (obj as THREE.Mesh).geometry.dispose();
      }
    });
    this.ownedMaterials.forEach((m) => m.dispose());
    this.ownedTextures.forEach((t) => t.dispose());
    this.ownedMaterials = [];
    this.ownedTextures = [];
  }
}

/**
 * FirstPersonToolRig
 * Strict Blockbench (BoxGeometry ONLY + NearestFilter pixel textures) camera-anchored
 * Expedition Axe & Rock Hammer first-person swing rig.
 * Appears crisply in the lower-right foreground during active swings (or while wielding the axe/hammer)
 * and drives a weighty diagonal chop animation with follow-through & recoil!
 */
export class FirstPersonToolRig {
  public readonly root: THREE.Group;
  private swingPivot: THREE.Group;
  private axeGroup: THREE.Group;
  private hammerGroup: THREE.Group;
  private woodSpearGroup: THREE.Group;
  private stoneSpearGroup: THREE.Group;
  private orePikeGroup: THREE.Group;
  private crystalHalberdGroup: THREE.Group;
  private bowGroup: THREE.Group;
  private bowStringTop: THREE.Mesh;
  private bowStringBot: THREE.Mesh;
  private bowNockedArrow: THREE.Group;
  private bowArrowTipWood: THREE.Mesh;
  private bowArrowTipFlint: THREE.Mesh;
  private bowArrowFletchA: THREE.Mesh;
  private bowArrowFletchB: THREE.Mesh;
  private tranqRifleGroup: THREE.Group;
  private crystalMagnumGroup: THREE.Group;
  private fishingRodGroup: THREE.Group;
  private grappleGroup: THREE.Group;
  private fpTranqChamberMat: THREE.MeshStandardMaterial;
  private tranqAdsBlend = 0;
  private fletchWoodMat: THREE.MeshStandardMaterial;
  private fletchStoneMat: THREE.MeshStandardMaterial;
  private fletchOreMat: THREE.MeshStandardMaterial;
  private fletchGoldMat: THREE.MeshStandardMaterial;

  private swingTimer = 0;
  private swingDuration = 0.34;
  private visibleBlend = 0;
  private bobPhase = 0;
  private activeTool: PlayerActiveTool = 'rock_hammer';

  constructor() {
    this.root = new THREE.Group();
    this.root.position.set(0.36, -0.32, -0.58);
    this.root.visible = false;

    this.swingPivot = new THREE.Group();
    this.root.add(this.swingPivot);

    const hickoryMat = AssetCache.getPixelPaintMaterial('#a16d3e', 0.78, 0.04);
    const darkWoodMat = AssetCache.getPixelPaintMaterial('#6c4526', 0.84, 0.04);
    const fireTipMat = AssetCache.getPixelPaintMaterial('#4d331d', 0.86, 0.04);
    const leatherMat = AssetCache.getPixelPaintMaterial('#38261a', 0.80, 0.06);
    const cordageMat = AssetCache.getPixelPaintMaterial('#d2bc90', 0.88, 0.02);
    const flintMat = AssetCache.getPixelPaintMaterial('#383d44', 0.44, 0.22);
    const flintEdgeMat = AssetCache.getPixelPaintMaterial('#707a86', 0.32, 0.35);
    const steelMat = AssetCache.getPixelPaintMaterial('#6a7882', 0.34, 0.72);
    const edgeMat = AssetCache.getPixelPaintMaterial('#c9d5de', 0.22, 0.86);
    const brassMat = AssetCache.getPixelPaintMaterial('#d19c38', 0.36, 0.65);
    this.fletchWoodMat = AssetCache.getPixelPaintMaterial('#e6dfd1', 0.88, 0.02);
    this.fletchStoneMat = AssetCache.getPixelPaintMaterial('#d65a3a', 0.82, 0.03);
    this.fletchOreMat = AssetCache.getPixelPaintMaterial('#38bdf8', 0.52, 0.35);
    this.fletchGoldMat = AssetCache.getPixelPaintMaterial('#f0be4a', 0.72, 0.08);

    const addBox = (
      parent: THREE.Object3D,
      w: number,
      h: number,
      d: number,
      pos: [number, number, number],
      rot: [number, number, number],
      mat: THREE.Material
    ) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(pos[0], pos[1], pos[2]);
      m.rotation.set(rot[0], rot[1], rot[2]);
      m.castShadow = false;
      m.receiveShadow = false;
      m.renderOrder = 20;
      parent.add(m);
      return m;
    };

    // 1. EXPEDITION AXE
    this.axeGroup = new THREE.Group();
    this.axeGroup.rotation.set(0.18, -0.26, 0.08);
    this.swingPivot.add(this.axeGroup);

    addBox(this.axeGroup, 0.046, 0.07, 0.056, [0, -0.18, 0], [0, 0, 0], darkWoodMat);
    addBox(this.axeGroup, 0.042, 0.16, 0.048, [0, -0.07, 0], [0, 0, 0], leatherMat);
    addBox(this.axeGroup, 0.045, 0.022, 0.051, [0, 0.02, 0], [0, 0, 0], brassMat);
    addBox(this.axeGroup, 0.038, 0.22, 0.046, [0, 0.14, -0.008], [-0.04, 0, 0], hickoryMat);
    addBox(this.axeGroup, 0.040, 0.18, 0.050, [0, 0.33, -0.018], [0.03, 0, 0], hickoryMat);
    addBox(this.axeGroup, 0.062, 0.11, 0.105, [0, 0.38, -0.02], [0, 0, 0], steelMat);
    addBox(this.axeGroup, 0.054, 0.085, 0.045, [0, 0.38, 0.045], [0, 0, 0], steelMat);
    addBox(this.axeGroup, 0.042, 0.155, 0.10, [0, 0.365, -0.115], [0, 0, 0], steelMat);
    addBox(this.axeGroup, 0.024, 0.185, 0.048, [0, 0.36, -0.182], [0, 0, 0], edgeMat);

    // 2. FIELD ROCK HAMMER
    this.hammerGroup = new THREE.Group();
    this.hammerGroup.rotation.set(0.20, -0.22, 0.06);
    this.hammerGroup.visible = false;
    this.swingPivot.add(this.hammerGroup);

    addBox(this.hammerGroup, 0.042, 0.15, 0.046, [0, -0.08, 0], [0, 0, 0], leatherMat);
    addBox(this.hammerGroup, 0.036, 0.30, 0.040, [0, 0.14, 0], [0, 0, 0], darkWoodMat);
    addBox(this.hammerGroup, 0.064, 0.075, 0.15, [0, 0.30, -0.01], [0, 0, 0], steelMat);
    addBox(this.hammerGroup, 0.042, 0.052, 0.12, [0, 0.295, -0.135], [-0.12, 0, 0], edgeMat);
    addBox(this.hammerGroup, 0.058, 0.068, 0.055, [0, 0.30, 0.085], [0, 0, 0], edgeMat);

    // 3. WOOD SPEAR (Fire-hardened wooden pole pointed forward along -Z)
    this.woodSpearGroup = new THREE.Group();
    this.woodSpearGroup.rotation.set(0.14, 0.08, 0.05);
    this.woodSpearGroup.visible = false;
    this.swingPivot.add(this.woodSpearGroup);

    addBox(this.woodSpearGroup, 0.036, 0.036, 1.18, [0, 0.04, -0.22], [0, 0, 0], hickoryMat);
    addBox(this.woodSpearGroup, 0.044, 0.044, 0.18, [0, 0.04, 0.04], [0, 0, 0], cordageMat);
    addBox(this.woodSpearGroup, 0.030, 0.030, 0.14, [0, 0.04, -0.84], [0, 0, 0], fireTipMat);
    addBox(this.woodSpearGroup, 0.020, 0.020, 0.12, [0, 0.04, -0.95], [0, 0, 0], fireTipMat);
    addBox(this.woodSpearGroup, 0.012, 0.012, 0.09, [0, 0.04, -1.04], [0, 0, 0], fireTipMat);

    // 4. STONE-TIPPED SPEAR (Knapped flint cuboid head + cordage lashing)
    this.stoneSpearGroup = new THREE.Group();
    this.stoneSpearGroup.rotation.set(0.14, 0.08, 0.05);
    this.stoneSpearGroup.visible = false;
    this.swingPivot.add(this.stoneSpearGroup);

    addBox(this.stoneSpearGroup, 0.038, 0.038, 1.22, [0, 0.04, -0.22], [0, 0, 0], darkWoodMat);
    addBox(this.stoneSpearGroup, 0.046, 0.046, 0.20, [0, 0.04, 0.04], [0, 0, 0], leatherMat);
    addBox(this.stoneSpearGroup, 0.052, 0.052, 0.09, [0, 0.04, -0.82], [0, 0, 0], cordageMat);
    addBox(this.stoneSpearGroup, 0.062, 0.026, 0.15, [0, 0.04, -0.92], [0, 0, 0], flintMat);
    addBox(this.stoneSpearGroup, 0.044, 0.020, 0.12, [0, 0.04, -1.03], [0, 0, 0], flintEdgeMat);
    addBox(this.stoneSpearGroup, 0.022, 0.014, 0.09, [0, 0.04, -1.12], [0, 0, 0], flintEdgeMat);

    // 4B. ORE-FORGED HUNTING PIKE (Heavy forged blade + brass crossbar lug + leather-wrapped shaft)
    this.orePikeGroup = new THREE.Group();
    this.orePikeGroup.rotation.set(0.13, 0.08, 0.04);
    this.orePikeGroup.visible = false;
    this.swingPivot.add(this.orePikeGroup);

    addBox(this.orePikeGroup, 0.042, 0.042, 1.38, [0, 0.04, -0.26], [0, 0, 0], darkWoodMat);
    addBox(this.orePikeGroup, 0.050, 0.050, 0.24, [0, 0.04, 0.02], [0, 0, 0], leatherMat);
    addBox(this.orePikeGroup, 0.056, 0.056, 0.12, [0, 0.04, -0.92], [0, 0, 0], steelMat);
    addBox(this.orePikeGroup, 0.18, 0.028, 0.036, [0, 0.04, -0.96], [0, 0, 0], brassMat);
    addBox(this.orePikeGroup, 0.082, 0.024, 0.20, [0, 0.04, -1.08], [0, 0, 0], steelMat);
    addBox(this.orePikeGroup, 0.052, 0.018, 0.16, [0, 0.04, -1.24], [0, 0, 0], edgeMat);
    addBox(this.orePikeGroup, 0.024, 0.014, 0.11, [0, 0.04, -1.36], [0, 0, 0], edgeMat);

    // 4C. CRYSTAL DESERT HALBERD (1st-person viewmodel)
    const fpTitaniumMat = AssetCache.getPixelPaintMaterial('#a8bac9', 0.24, 0.84);
    const fpMagmaCrystalMat = new THREE.MeshStandardMaterial({
      color: 0xff6b1a,
      emissive: 0xd9480f,
      emissiveIntensity: 0.95,
      roughness: 0.22,
      metalness: 0.15,
    });
    const fpAmberCrystalMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 0.95,
      roughness: 0.20,
      metalness: 0.15,
    });

    this.crystalHalberdGroup = new THREE.Group();
    this.crystalHalberdGroup.rotation.set(0.13, 0.08, 0.04);
    this.crystalHalberdGroup.visible = false;
    this.swingPivot.add(this.crystalHalberdGroup);

    addBox(this.crystalHalberdGroup, 0.042, 0.042, 1.42, [0, 0.04, -0.26], [0, 0, 0], fpTitaniumMat);
    addBox(this.crystalHalberdGroup, 0.052, 0.052, 0.24, [0, 0.04, 0.02], [0, 0, 0], leatherMat);
    addBox(this.crystalHalberdGroup, 0.058, 0.058, 0.14, [0, 0.04, -0.94], [0, 0, 0], steelMat);
    addBox(this.crystalHalberdGroup, 0.19, 0.028, 0.24, [0.06, 0.04, -1.06], [0, 0, 0], fpMagmaCrystalMat);
    addBox(this.crystalHalberdGroup, 0.052, 0.020, 0.22, [0, 0.04, -1.26], [0, 0, 0], fpAmberCrystalMat);

    // 5. WOOD BOW (Stepped-cuboid recurve limbs + 2-segment flexing pixel bowstring + nocked arrow)
    this.bowGroup = new THREE.Group();
    this.bowGroup.position.set(-0.24, 0.08, -0.06);
    this.bowGroup.rotation.set(0.05, 0.12, 0.16);
    this.bowGroup.visible = false;
    this.swingPivot.add(this.bowGroup);

    // Leather grip riser & recurve limbs
    addBox(this.bowGroup, 0.036, 0.18, 0.044, [0, 0, -0.14], [0, 0, 0], leatherMat);
    addBox(this.bowGroup, 0.030, 0.22, 0.036, [0, 0.18, -0.11], [0.22, 0, 0], hickoryMat);
    addBox(this.bowGroup, 0.024, 0.18, 0.028, [0, 0.35, -0.02], [0.56, 0, 0], darkWoodMat);
    addBox(this.bowGroup, 0.030, 0.22, 0.036, [0, -0.18, -0.11], [-0.22, 0, 0], hickoryMat);
    addBox(this.bowGroup, 0.024, 0.18, 0.028, [0, -0.35, -0.02], [-0.56, 0, 0], darkWoodMat);

    // Flexing 2-segment pixel bowstring (pivots pull back dynamically with bowDrawCharge!)
    this.bowStringTop = addBox(this.bowGroup, 0.008, 0.42, 0.008, [0, 0.21, 0.04], [0, 0, 0], cordageMat);
    this.bowStringBot = addBox(this.bowGroup, 0.008, 0.42, 0.008, [0, -0.21, 0.04], [0, 0, 0], cordageMat);

    // Nocked pixel arrow resting across grip shelf
    this.bowNockedArrow = new THREE.Group();
    this.bowNockedArrow.position.set(0.024, 0.015, -0.14);
    this.bowGroup.add(this.bowNockedArrow);
    addBox(this.bowNockedArrow, 0.014, 0.014, 0.56, [0, 0, -0.08], [0, 0, 0], hickoryMat);
    this.bowArrowFletchA = addBox(this.bowNockedArrow, 0.048, 0.008, 0.10, [0, 0, 0.14], [0, 0, 0], this.fletchWoodMat);
    this.bowArrowFletchB = addBox(this.bowNockedArrow, 0.008, 0.048, 0.10, [0, 0, 0.14], [0, 0, 0], this.fletchWoodMat);
    this.bowArrowTipWood = addBox(this.bowNockedArrow, 0.012, 0.012, 0.08, [0, 0, -0.39], [0, 0, 0], fireTipMat);
    this.bowArrowTipFlint = addBox(this.bowNockedArrow, 0.032, 0.014, 0.09, [0, 0, -0.40], [0, 0, 0], flintEdgeMat);
    this.bowArrowTipFlint.visible = false;

    // 6. TRANQUILIZER RIFLE (Dark-steel barrel + amber/cyan glowing dart chamber + optic rail)
    const gunmetalMat = AssetCache.getPixelPaintMaterial('#272e35', 0.34, 0.76);
    const gunStockMat = AssetCache.getPixelPaintMaterial('#485746', 0.74, 0.12);
    const scopeGlassMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.75,
      roughness: 0.15,
    });
    this.fpTranqChamberMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x0891b2,
      emissiveIntensity: 1.45,
      roughness: 0.2,
    });

    this.tranqRifleGroup = new THREE.Group();
    this.tranqRifleGroup.position.set(0.02, -0.02, -0.04);
    this.tranqRifleGroup.visible = false;
    this.swingPivot.add(this.tranqRifleGroup);

    // Stock, grip, receiver, forend & heavy tranquilizer barrel
    addBox(this.tranqRifleGroup, 0.046, 0.095, 0.26, [0, -0.025, 0.18], [0.06, 0, 0], gunStockMat);
    addBox(this.tranqRifleGroup, 0.038, 0.10, 0.055, [0, -0.085, 0.08], [0.35, 0, 0], leatherMat);
    addBox(this.tranqRifleGroup, 0.052, 0.082, 0.34, [0, 0.015, -0.08], [0, 0, 0], gunmetalMat);
    addBox(this.tranqRifleGroup, 0.058, 0.052, 0.18, [0, -0.015, -0.20], [0, 0, 0], gunStockMat);
    addBox(this.tranqRifleGroup, 0.030, 0.030, 0.42, [0, 0.026, -0.44], [0, 0, 0], gunmetalMat);
    addBox(this.tranqRifleGroup, 0.042, 0.042, 0.075, [0, 0.026, -0.63], [0, 0, 0], brassMat);
    // Illuminated pressurized dart chamber + visible dart indicator inside side slot
    addBox(this.tranqRifleGroup, 0.060, 0.038, 0.13, [0, 0.022, -0.09], [0, 0, 0], this.fpTranqChamberMat);
    addBox(this.tranqRifleGroup, 0.024, 0.024, 0.09, [-0.026, 0.022, -0.09], [0, 0, 0], brassMat);
    // Stepped cuboid field scope mounted on picatinny rail
    addBox(this.tranqRifleGroup, 0.028, 0.022, 0.18, [0, 0.064, -0.07], [0, 0, 0], gunmetalMat);
    addBox(this.tranqRifleGroup, 0.038, 0.038, 0.22, [0, 0.092, -0.08], [0, 0, 0], gunmetalMat);
    addBox(this.tranqRifleGroup, 0.044, 0.044, 0.045, [0, 0.092, -0.19], [0, 0, 0], brassMat);
    addBox(this.tranqRifleGroup, 0.030, 0.030, 0.015, [0, 0.092, 0.035], [0, 0, 0], scopeGlassMat);

    // 6B. CRYSTAL-CORE MAGNUM RIFLE (1st-person viewmodel)
    this.crystalMagnumGroup = new THREE.Group();
    this.crystalMagnumGroup.position.set(0.02, -0.02, -0.04);
    this.crystalMagnumGroup.visible = false;
    this.swingPivot.add(this.crystalMagnumGroup);

    addBox(this.crystalMagnumGroup, 0.048, 0.098, 0.26, [0, -0.025, 0.18], [0.06, 0, 0], darkWoodMat);
    addBox(this.crystalMagnumGroup, 0.040, 0.105, 0.056, [0, -0.085, 0.08], [0.35, 0, 0], leatherMat);
    addBox(this.crystalMagnumGroup, 0.056, 0.086, 0.36, [0, 0.018, -0.08], [0, 0, 0], fpTitaniumMat);
    addBox(this.crystalMagnumGroup, 0.034, 0.036, 0.48, [0, 0.028, -0.46], [0, 0, 0], gunmetalMat);
    addBox(this.crystalMagnumGroup, 0.048, 0.048, 0.08, [0, 0.028, -0.68], [0, 0, 0], fpAmberCrystalMat);
    addBox(this.crystalMagnumGroup, 0.066, 0.044, 0.15, [0, 0.026, -0.09], [0, 0, 0], fpAmberCrystalMat);
    addBox(this.crystalMagnumGroup, 0.040, 0.040, 0.24, [0, 0.096, -0.08], [0, 0, 0], gunmetalMat);
    addBox(this.crystalMagnumGroup, 0.032, 0.032, 0.016, [0, 0.096, 0.045], [0, 0, 0], fpAmberCrystalMat);

    // 7. STICK & FIBER FISHING ROD (1st-person viewmodel)
    this.fishingRodGroup = new THREE.Group();
    this.fishingRodGroup.position.set(0.02, -0.06, -0.02);
    this.fishingRodGroup.rotation.set(0.24, 0.08, -0.06);
    this.fishingRodGroup.visible = false;
    this.swingPivot.add(this.fishingRodGroup);

    addBox(this.fishingRodGroup, 0.036, 0.036, 0.24, [0, -0.02, 0.14], [0, 0, 0], leatherMat);
    addBox(this.fishingRodGroup, 0.044, 0.048, 0.065, [0, -0.045, 0.04], [0, 0, 0], brassMat);
    addBox(this.fishingRodGroup, 0.024, 0.024, 0.56, [0, 0.025, -0.22], [0.06, 0, 0], hickoryMat);
    addBox(this.fishingRodGroup, 0.015, 0.015, 0.58, [0, 0.085, -0.74], [0.14, 0, 0], cordageMat);
    addBox(this.fishingRodGroup, 0.010, 0.010, 0.36, [0, 0.165, -1.16], [0.24, 0, 0], darkWoodMat);

    // 8. KINETIC CLIFF GRAPPLE HOOK (1st-person viewmodel)
    this.grappleGroup = new THREE.Group();
    this.grappleGroup.position.set(0.02, -0.02, -0.04);
    this.grappleGroup.visible = false;
    this.swingPivot.add(this.grappleGroup);
    addBox(this.grappleGroup, 0.042, 0.095, 0.055, [0, -0.07, 0.06], [0.25, 0, 0], leatherMat);
    addBox(this.grappleGroup, 0.058, 0.082, 0.28, [0, 0.02, -0.08], [0, 0, 0], gunmetalMat);
    addBox(this.grappleGroup, 0.068, 0.068, 0.09, [0, 0.02, -0.24], [0, 0, 0], brassMat);
    addBox(this.grappleGroup, 0.12, 0.036, 0.08, [0, 0.02, -0.32], [0, 0, 0], edgeMat);
    addBox(this.grappleGroup, 0.036, 0.12, 0.08, [0, 0.02, -0.32], [0, 0, 0], edgeMat);

    // Bake each first-person viewmodel tool into 1 atlas-batched draw call
    bakeStaticGroupToAtlasMesh('fp_axe', this.axeGroup, { forceCastShadow: false, forceReceiveShadow: false, namePrefix: 'FpAxe' });
    bakeStaticGroupToAtlasMesh('fp_hammer', this.hammerGroup, { forceCastShadow: false, forceReceiveShadow: false, namePrefix: 'FpHammer' });
    bakeStaticGroupToAtlasMesh('fp_wspear', this.woodSpearGroup, { forceCastShadow: false, forceReceiveShadow: false, namePrefix: 'FpWoodSpear' });
    bakeStaticGroupToAtlasMesh('fp_sspear', this.stoneSpearGroup, { forceCastShadow: false, forceReceiveShadow: false, namePrefix: 'FpStoneSpear' });
    bakeStaticGroupToAtlasMesh('fp_orepike', this.orePikeGroup, { forceCastShadow: false, forceReceiveShadow: false, namePrefix: 'FpOrePike' });
    bakeStaticGroupToAtlasMesh('fp_crystal_halberd', this.crystalHalberdGroup, { forceCastShadow: false, forceReceiveShadow: false, namePrefix: 'FpCrystalHalberd' });
    bakeStaticGroupToAtlasMesh('fp_bow', this.bowGroup, {
      skipObjects: new Set<THREE.Object3D>([this.bowStringTop, this.bowStringBot, this.bowNockedArrow]),
      forceCastShadow: false,
      forceReceiveShadow: false,
      namePrefix: 'FpBow',
    });
    bakeStaticGroupToAtlasMesh('fp_tranq', this.tranqRifleGroup, { forceCastShadow: false, forceReceiveShadow: false, namePrefix: 'FpTranq' });
    bakeStaticGroupToAtlasMesh('fp_crystal_magnum', this.crystalMagnumGroup, { forceCastShadow: false, forceReceiveShadow: false, namePrefix: 'FpCrystalMagnum' });
    bakeStaticGroupToAtlasMesh('fp_fishing_rod', this.fishingRodGroup, { forceCastShadow: false, forceReceiveShadow: false, namePrefix: 'FpFishingRod' });
    bakeStaticGroupToAtlasMesh('fp_grapple', this.grappleGroup, { forceCastShadow: false, forceReceiveShadow: false, namePrefix: 'FpGrapple' });
  }

  public triggerSwing(tool: PlayerActiveTool): void {
    this.activeTool = tool;
    this.swingDuration =
      tool === 'tranq_rifle' || tool === 'crystal_magnum_rifle'
        ? 0.22
        : tool === 'wood_spear' || tool === 'stone_spear' || tool === 'ore_hunting_pike' || tool === 'crystal_desert_halberd'
          ? tool === 'ore_hunting_pike' || tool === 'crystal_desert_halberd' ? 0.30 : 0.26
          : tool === 'expedition_axe'
            ? 0.34
            : 0.28;
    this.swingTimer = this.swingDuration;
  }

  public update(
    dt: number,
    options: {
      activeTool: PlayerActiveTool;
      showIdle: boolean;
      horizontalSpeed: number;
      inVehicle: boolean;
      inBuildMode: boolean;
      isFirstPerson?: boolean;
      spearAimCharge?: number;
      bowDrawCharge?: number;
      activeArrowTier?: 'wood' | 'stone' | 'ore' | 'fletched_stone';
      hasArrows?: boolean;
      tranqAds?: boolean;
      magnumAds?: boolean;
      tranqIsHeavy?: boolean;
    }
  ): void {
    const safeDt = Math.min(dt, 0.05);
    this.activeTool = options.activeTool;

    if (this.swingTimer > 0) {
      this.swingTimer = Math.max(0, this.swingTimer - safeDt);
    }

    const isZoomedScope =
      (this.activeTool === 'tranq_rifle' && !!options.tranqAds) ||
      (this.activeTool === 'crystal_magnum_rifle' && !!options.magnumAds);
    const allowFirstPersonViewmodel = !!options.isFirstPerson || isZoomedScope;
    if (
      !allowFirstPersonViewmodel ||
      options.inVehicle ||
      options.inBuildMode ||
      this.activeTool === 'bio_scanner'
    ) {
      // Never render the oversized 1st-person weapon viewmodel while in 3rd-person camera!
      this.visibleBlend = 0;
      this.root.visible = false;
      return;
    }

    const isWeaponTool =
      this.activeTool === 'wood_spear' ||
      this.activeTool === 'stone_spear' ||
      this.activeTool === 'ore_hunting_pike' ||
      this.activeTool === 'crystal_desert_halberd' ||
      this.activeTool === 'wood_bow' ||
      this.activeTool === 'tranq_rifle' ||
      this.activeTool === 'crystal_magnum_rifle' ||
      this.activeTool === 'fishing_rod' ||
      this.activeTool === 'grapple_hook';
    const shouldShow = this.swingTimer > 0 || options.showIdle || isWeaponTool;
    this.visibleBlend = THREE.MathUtils.damp(this.visibleBlend, shouldShow ? 1 : 0, 14.0, safeDt);
    this.root.visible = this.visibleBlend > 0.02;
    if (!this.root.visible) return;

    this.axeGroup.visible = this.activeTool === 'expedition_axe';
    this.hammerGroup.visible = this.activeTool === 'rock_hammer';
    this.woodSpearGroup.visible = this.activeTool === 'wood_spear';
    this.stoneSpearGroup.visible = this.activeTool === 'stone_spear';
    this.orePikeGroup.visible = this.activeTool === 'ore_hunting_pike';
    this.crystalHalberdGroup.visible = this.activeTool === 'crystal_desert_halberd';
    this.bowGroup.visible = this.activeTool === 'wood_bow';
    this.tranqRifleGroup.visible = this.activeTool === 'tranq_rifle';
    this.crystalMagnumGroup.visible = this.activeTool === 'crystal_magnum_rifle';
    this.fishingRodGroup.visible = this.activeTool === 'fishing_rod';
    this.grappleGroup.visible = this.activeTool === 'grapple_hook';

    const wantAds =
      (this.activeTool === 'tranq_rifle' && !!options.tranqAds) ||
      (this.activeTool === 'crystal_magnum_rifle' && !!options.magnumAds);
    this.tranqAdsBlend = THREE.MathUtils.damp(this.tranqAdsBlend, wantAds ? 1 : 0, 16.0, safeDt);

    if (this.activeTool === 'tranq_rifle') {
      if (options.tranqIsHeavy) {
        this.fpTranqChamberMat.color.setHex(0xfbbf24);
        this.fpTranqChamberMat.emissive.setHex(0xd97706);
      } else {
        this.fpTranqChamberMat.color.setHex(0x22d3ee);
        this.fpTranqChamberMat.emissive.setHex(0x0891b2);
      }
    }

    this.bobPhase += safeDt * (2.2 + Math.min(options.horizontalSpeed, 8.0) * 1.15);
    const bobScale = (options.bowDrawCharge ?? 0) > 0.05 || this.tranqAdsBlend > 0.25 ? 0.18 : 1.0;
    const bobX =
      Math.cos(this.bobPhase * 0.5) * (0.008 + Math.min(0.018, options.horizontalSpeed * 0.0025)) * bobScale;
    const bobY =
      Math.abs(Math.sin(this.bobPhase * 0.5)) * (0.008 + Math.min(0.018, options.horizontalSpeed * 0.0025)) * bobScale;

    let swingPitch = 0;
    let swingYaw = 0;
    let swingRoll = 0;
    let swingPushZ = 0;
    let swingShiftX = 0;
    let swingShiftY = 0;

    const spearAim = THREE.MathUtils.clamp(options.spearAimCharge ?? 0, 0, 1);
    const bowDraw = THREE.MathUtils.clamp(options.bowDrawCharge ?? 0, 0, 1);

    if (this.activeTool === 'wood_bow') {
      // Center bow slightly when drawn & flex the 2-segment bowstring smoothly backward!
      const tier = options.activeArrowTier ?? 'wood';
      const hasArrows = options.hasArrows !== false;
      this.bowNockedArrow.visible = hasArrows;
      if (hasArrows) {
        this.bowArrowTipWood.visible = tier === 'wood';
        this.bowArrowTipFlint.visible = tier !== 'wood';
        const fMat =
          tier === 'fletched_stone'
            ? this.fletchGoldMat
            : tier === 'ore'
              ? this.fletchOreMat
              : tier === 'stone'
                ? this.fletchStoneMat
                : this.fletchWoodMat;
        this.bowArrowFletchA.material = fMat;
        this.bowArrowFletchB.material = fMat;
      }

      const pullBack = bowDraw * 0.24;
      const tremor = bowDraw > 0.85 ? Math.sin(this.bobPhase * 12.0) * 0.003 : 0;
      const strMidZ = 0.04 + pullBack * 0.5;
      const halfSpan = Math.hypot(0.42, pullBack);
      const strAngle = Math.atan2(pullBack, 0.42);

      this.bowStringTop.position.set(0, 0.21, strMidZ);
      this.bowStringTop.rotation.set(strAngle, 0, 0);
      this.bowStringTop.scale.set(1, halfSpan / 0.42, 1);

      this.bowStringBot.position.set(0, -0.21, strMidZ);
      this.bowStringBot.rotation.set(-strAngle, 0, 0);
      this.bowStringBot.scale.set(1, halfSpan / 0.42, 1);

      this.bowNockedArrow.position.set(0.024, 0.015, -0.14 + pullBack);

      swingShiftX = -bowDraw * 0.14 + tremor;
      swingShiftY = bowDraw * 0.07;
      swingPushZ = bowDraw * 0.06;
      swingRoll = -bowDraw * 0.12;
    } else if (
      this.activeTool === 'wood_spear' ||
      this.activeTool === 'stone_spear' ||
      this.activeTool === 'ore_hunting_pike' ||
      this.activeTool === 'crystal_desert_halberd'
    ) {
      if (spearAim > 0.02) {
        // Raised aiming throwing stance!
        swingShiftY = 0.16 * spearAim;
        swingShiftX = 0.05 * spearAim;
        swingPushZ = 0.22 * spearAim;
        swingPitch = -0.18 * spearAim;
        swingRoll = -0.16 * spearAim;
      } else if (this.swingTimer > 0) {
        // Crisp forward spear thrust
        const p = 1.0 - this.swingTimer / this.swingDuration;
        const thrust = Math.sin(p * Math.PI);
        swingPushZ = -0.44 * thrust;
        swingShiftX = -0.09 * thrust;
        swingShiftY = 0.04 * thrust;
        swingPitch = -0.10 * thrust;
      }
    } else if (this.activeTool === 'tranq_rifle' || this.activeTool === 'crystal_magnum_rifle') {
      const recoil = this.swingTimer > 0 ? Math.sin((1.0 - this.swingTimer / this.swingDuration) * Math.PI) : 0;
      swingShiftX = -0.34 * this.tranqAdsBlend;
      swingShiftY = 0.215 * this.tranqAdsBlend + recoil * 0.014;
      swingPushZ = 0.14 * this.tranqAdsBlend + recoil * 0.075;
      swingPitch = recoil * 0.11;
    } else if (this.swingTimer > 0) {
      const p = 1.0 - this.swingTimer / this.swingDuration;
      if (p < 0.22) {
        const u = p / 0.22;
        const ease = Math.sin(u * Math.PI * 0.5);
        swingPitch = 0.48 * ease;
        swingRoll = -0.28 * ease;
        swingYaw = -0.18 * ease;
        swingPushZ = 0.06 * ease;
      } else if (p < 0.54) {
        const u = (p - 0.22) / 0.32;
        const ease = 1.0 - Math.pow(1.0 - u, 3);
        swingPitch = THREE.MathUtils.lerp(0.48, -1.28, ease);
        swingYaw = THREE.MathUtils.lerp(-0.18, 0.46, ease);
        swingRoll = THREE.MathUtils.lerp(-0.28, 0.52, ease);
        swingPushZ = THREE.MathUtils.lerp(0.06, -0.16, ease);
        swingShiftX = THREE.MathUtils.lerp(0, -0.14, ease);
      } else {
        const u = (p - 0.54) / 0.46;
        const ease = 1.0 - Math.pow(1.0 - u, 2);
        swingPitch = THREE.MathUtils.lerp(-1.28, 0, ease);
        swingYaw = THREE.MathUtils.lerp(0.46, 0, ease);
        swingRoll = THREE.MathUtils.lerp(0.52, 0, ease);
        swingPushZ = THREE.MathUtils.lerp(-0.16, 0, ease);
        swingShiftX = THREE.MathUtils.lerp(-0.14, 0, ease);
      }
    }

    const hideDrop = (1.0 - this.visibleBlend) * -0.34;
    this.root.position.set(
      0.36 + bobX + swingShiftX,
      -0.32 - bobY + swingShiftY + hideDrop,
      -0.58 + swingPushZ
    );
    this.swingPivot.rotation.set(swingPitch, swingYaw, swingRoll);
  }

  public dispose(): void {
    this.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        (obj as THREE.Mesh).geometry.dispose();
      }
    });
  }
}
