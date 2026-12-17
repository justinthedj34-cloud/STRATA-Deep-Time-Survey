import * as THREE from 'three';
import { AssetCache } from './AssetCache';
import { RealTerrainDEM } from './RealTerrainDEM';
import { AquaticBoundaryAI } from './AquaticBoundaryAI';
import { FloraLifecycleSystem, PrehistoricFloraKind } from './FloraLifecycleSystem';
import { getActiveRegion } from './PermianCutlerBiome';
import { buildMergedVertexColoredBoxes } from './RigOptimizationUtils';

export type CretaceousInsectGuild = 'odonate' | 'pollinator' | 'forest_insect';

export interface CretaceousInsectScanHit {
  id: string;
  guild: CretaceousInsectGuild;
  label: string;
  position: THREE.Vector3;
}

interface OdonateAgent {
  id: string;
  isDamselfly: boolean;
  anchor: THREE.Vector3;
  position: THREE.Vector3;
  heading: number;
  speed: number;
  phase: number;
  hoverTimer: number;
  color: THREE.Color;
  scale: number;
  visible: boolean;
}

interface PollinatorAgent {
  id: string;
  isBee: boolean; // true = early primitive bee, false = primitive butterfly/moth
  anchor: THREE.Vector3;
  position: THREE.Vector3;
  heading: number;
  orbitRadius: number;
  orbitSpeed: number;
  phase: number;
  dipTimer: number;
  bodyColor: THREE.Color;
  wingColor: THREE.Color;
  scale: number;
  visible: boolean;
}

interface ForestInsectAgent {
  id: string;
  isBeetle: boolean; // true = forest jewel/ground beetle, false = grasshopper/cricket
  anchor: THREE.Vector3;
  position: THREE.Vector3;
  heading: number;
  phase: number;
  moveTimer: number;
  hopProgress: number; // 0 = grounded, >0..1 = airborne parabolic leap
  hopStart: THREE.Vector3;
  hopEnd: THREE.Vector3;
  hopHeight: number;
  color: THREE.Color;
  scale: number;
  visible: boolean;
}

const MAX_ODONATES = 32;
const MAX_POLLINATORS = 44;
const MAX_FOREST = 36;
const CULL_DIST = 64.0;
const REANCHOR_DIST = 68.0;

const ODONATE_FLORA_KINDS: ReadonlySet<PrehistoricFloraKind> = new Set(['water_lily', 'equisetum', 'phyllotheca']);
const POLLINATOR_FLORA_KINDS: ReadonlySet<PrehistoricFloraKind> = new Set([
  'blossom_understory',
  'angiosperm_tree',
  'lovellea',
]);
const FOREST_FLORA_KINDS: ReadonlySet<PrehistoricFloraKind> = new Set([
  'cycad',
  'ground_fern',
  'tree_fern',
  'taeniopteris',
  'phyllopteroides',
  'roebuckia',
  'sphenopteris',
]);

/**
 * CretaceousInsectSwarmManager (Koonwarra / Winton Australian Ecology)
 * High-FPS InstancedMesh manager (strictly 6 InstancedMeshes total, 0 shadow-pass calls) for:
 *  1. Dragonflies & Damselflies hovering/darting over shallow algae mats, water lilies & shoreline reeds.
 *  2. Early Primitive Bees & Butterflies/Moths flitting around creamy Magnolia blossoms (angiosperm co-evolution).
 *  3. Forest Beetles & Grasshoppers/Crickets scuttling/hopping around Cycad trunks & Cladophlebis ferns.
 */
export class CretaceousInsectSwarmManager {
  private scene: THREE.Scene;
  private active = false;

  private odonates: OdonateAgent[] = [];
  private pollinators: PollinatorAgent[] = [];
  private forestInsects: ForestInsectAgent[] = [];

  private odonateBodyGeo: THREE.BufferGeometry;
  private odonateBodyMat: THREE.MeshStandardMaterial;
  private odonateBodyMesh: THREE.InstancedMesh;
  private odonateWingGeo: THREE.BoxGeometry;
  private odonateWingMat: THREE.MeshStandardMaterial;
  private odonateWingMesh: THREE.InstancedMesh;

  private pollinatorBodyGeo: THREE.BufferGeometry;
  private pollinatorBodyMat: THREE.MeshStandardMaterial;
  private pollinatorBodyMesh: THREE.InstancedMesh;
  private pollinatorWingGeo: THREE.BoxGeometry;
  private pollinatorWingMat: THREE.MeshStandardMaterial;
  private pollinatorWingMesh: THREE.InstancedMesh;

  private forestBodyGeo: THREE.BufferGeometry;
  private forestBodyMat: THREE.MeshStandardMaterial;
  private forestBodyMesh: THREE.InstancedMesh;
  private forestWingGeo: THREE.BoxGeometry;
  private forestWingMat: THREE.MeshStandardMaterial;
  private forestWingMesh: THREE.InstancedMesh;

  private readonly bodyDummy = new THREE.Object3D();
  private readonly wingLocalDummy = new THREE.Object3D();
  private readonly wingWorldMat = new THREE.Matrix4();
  private readonly zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);

  private reanchorCooldown = 0.6;
  private seededInitial = false;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    const region = getActiveRegion();
    // Active across Cretaceous land biomes, Jurassic Talbragar lakebed midges, and Eocene/Pleistocene bush;
    // strictly DISABLED in Ediacaran Precambrian ocean, Solomon pelagic open ocean, and Triassic Hawkesbury.
    this.active =
      region === 'eromanga_winton' ||
      region === 'lost_basin' ||
      region === 'tremp_basin' ||
      region === 'aguja_bayou' ||
      region === 'kem_kem' ||
      region === 'patagonia_neuquen' ||
      region === 'jurassic_walloon_talbragar' ||
      region === 'eocene_tingamarra' ||
      region === 'pleistocene_australia';

    // 1. Odonates (Dragonflies & Damselflies) — vertex-colored Blockbench cuboids + tinted per-instance
    this.odonateBodyGeo = buildMergedVertexColoredBoxes([
      { size: [0.032, 0.030, 0.048], pos: [0, 0, 0], colorHex: '#d8f3dc' }, // thorax (multiplied by instanceColor)
      { size: [0.038, 0.028, 0.022], pos: [0, 0.004, 0.032], colorHex: '#b7e4c7' }, // head
      { size: [0.015, 0.022, 0.020], pos: [-0.018, 0.006, 0.034], colorHex: '#ffd166' }, // compound eye L
      { size: [0.015, 0.022, 0.020], pos: [0.018, 0.006, 0.034], colorHex: '#ffd166' }, // compound eye R
      { size: [0.015, 0.015, 0.068], pos: [0, -0.002, -0.056], colorHex: '#e8e4dc' }, // abdomen 1
      { size: [0.012, 0.012, 0.072], pos: [0, -0.003, -0.122], colorHex: '#95d5b2' }, // abdomen 2
    ]);
    this.odonateBodyMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.30,
      metalness: 0.32,
    });
    this.odonateBodyMesh = new THREE.InstancedMesh(this.odonateBodyGeo, this.odonateBodyMat, MAX_ODONATES);
    this.odonateBodyMesh.name = 'KoonwarraOdonatesBodies_Instanced';
    this.odonateBodyMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.odonateBodyMesh.frustumCulled = false;
    this.odonateBodyMesh.castShadow = false;
    this.odonateBodyMesh.receiveShadow = false;
    this.odonateBodyMesh.count = 0;

    this.odonateWingGeo = new THREE.BoxGeometry(0.105, 0.004, 0.028);
    this.odonateWingMat = AssetCache.getDragonflyWingMaterial();
    this.odonateWingMesh = new THREE.InstancedMesh(this.odonateWingGeo, this.odonateWingMat, MAX_ODONATES * 4);
    this.odonateWingMesh.name = 'KoonwarraOdonatesWings_Instanced';
    this.odonateWingMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.odonateWingMesh.frustumCulled = false;
    this.odonateWingMesh.castShadow = false;
    this.odonateWingMesh.receiveShadow = false;
    this.odonateWingMesh.count = 0;

    // 2. Early Primitive Bees & Butterflies/Moths — banded fuzzy pollinator body + broad instanced wings
    this.pollinatorBodyGeo = buildMergedVertexColoredBoxes([
      { size: [0.036, 0.034, 0.044], pos: [0, 0, 0.008], colorHex: '#f6d365' }, // fuzzy thorax
      { size: [0.030, 0.028, 0.026], pos: [0, -0.002, 0.038], colorHex: '#2b2118' }, // head
      { size: [0.040, 0.034, 0.026], pos: [0, -0.005, -0.024], colorHex: '#2b2118' }, // stripe 1
      { size: [0.042, 0.036, 0.024], pos: [0, -0.006, -0.048], colorHex: '#f6d365' }, // stripe 2
      { size: [0.034, 0.028, 0.024], pos: [0, -0.008, -0.070], colorHex: '#2b2118' }, // stripe 3
    ]);
    this.pollinatorBodyMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.62,
      metalness: 0.05,
    });
    this.pollinatorBodyMesh = new THREE.InstancedMesh(
      this.pollinatorBodyGeo,
      this.pollinatorBodyMat,
      MAX_POLLINATORS
    );
    this.pollinatorBodyMesh.name = 'KoonwarraPollinatorsBodies_Instanced';
    this.pollinatorBodyMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.pollinatorBodyMesh.frustumCulled = false;
    this.pollinatorBodyMesh.castShadow = false;
    this.pollinatorBodyMesh.receiveShadow = false;
    this.pollinatorBodyMesh.count = 0;

    this.pollinatorWingGeo = new THREE.BoxGeometry(0.088, 0.004, 0.068);
    this.pollinatorWingMat = new THREE.MeshStandardMaterial({
      color: 0xe8e4dc,
      roughness: 0.42,
      metalness: 0.04,
      transparent: true,
      opacity: 0.86,
      side: THREE.DoubleSide,
    });
    this.pollinatorWingMesh = new THREE.InstancedMesh(
      this.pollinatorWingGeo,
      this.pollinatorWingMat,
      MAX_POLLINATORS * 2
    );
    this.pollinatorWingMesh.name = 'KoonwarraPollinatorsWings_Instanced';
    this.pollinatorWingMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.pollinatorWingMesh.frustumCulled = false;
    this.pollinatorWingMesh.castShadow = false;
    this.pollinatorWingMesh.receiveShadow = false;
    this.pollinatorWingMesh.count = 0;

    // 3. Forest Beetles & Grasshoppers/Crickets — domed elytra / leaping orthopteran body + mid-hop wings
    this.forestBodyGeo = buildMergedVertexColoredBoxes([
      { size: [0.044, 0.028, 0.064], pos: [0, 0.016, -0.008], colorHex: '#e8e4dc' }, // carapace/abdomen
      { size: [0.032, 0.024, 0.026], pos: [0, 0.015, 0.034], colorHex: '#342c24' }, // pronotum/head
      { size: [0.012, 0.026, 0.034], pos: [-0.024, 0.016, -0.018], colorHex: '#59503d' }, // hind femur L
      { size: [0.012, 0.026, 0.034], pos: [0.024, 0.016, -0.018], colorHex: '#59503d' }, // hind femur R
    ]);
    this.forestBodyMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.34,
      metalness: 0.38,
    });
    this.forestBodyMesh = new THREE.InstancedMesh(this.forestBodyGeo, this.forestBodyMat, MAX_FOREST);
    this.forestBodyMesh.name = 'KoonwarraForestInsectsBodies_Instanced';
    this.forestBodyMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.forestBodyMesh.frustumCulled = false;
    this.forestBodyMesh.castShadow = false;
    this.forestBodyMesh.receiveShadow = false;
    this.forestBodyMesh.count = 0;

    this.forestWingGeo = new THREE.BoxGeometry(0.064, 0.004, 0.028);
    this.forestWingMat = new THREE.MeshStandardMaterial({
      color: 0xd9cfa8,
      roughness: 0.55,
      metalness: 0.05,
      transparent: true,
      opacity: 0.68,
    });
    this.forestWingMesh = new THREE.InstancedMesh(this.forestWingGeo, this.forestWingMat, MAX_FOREST * 2);
    this.forestWingMesh.name = 'KoonwarraForestInsectsWings_Instanced';
    this.forestWingMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.forestWingMesh.frustumCulled = false;
    this.forestWingMesh.castShadow = false;
    this.forestWingMesh.receiveShadow = false;
    this.forestWingMesh.count = 0;

    if (this.active) {
      this.scene.add(this.odonateBodyMesh);
      this.scene.add(this.odonateWingMesh);
      this.scene.add(this.pollinatorBodyMesh);
      this.scene.add(this.pollinatorWingMesh);
      this.scene.add(this.forestBodyMesh);
      this.scene.add(this.forestWingMesh);
    }
  }

  private pickShallowWaterAnchorNear(px: number, pz: number): THREE.Vector3 {
    const flora = FloraLifecycleSystem.findNearbyFloraByKinds(px, pz, 54, ODONATE_FLORA_KINDS, 14);
    if (flora.length > 0) {
      const f = flora[Math.floor(Math.random() * flora.length)];
      const wy = AquaticBoundaryAI.getEffectiveWaterLevelAt(f.x, f.z);
      return new THREE.Vector3(f.x, Math.max(f.y, wy) + 0.55, f.z);
    }
    const shallow = AquaticBoundaryAI.findStrictDeepWaterPoint(
      px + (Math.random() - 0.5) * 40,
      pz + (Math.random() - 0.5) * 40,
      46,
      0.15,
      0.5
    );
    if (shallow) {
      const wy = AquaticBoundaryAI.getEffectiveWaterLevelAt(shallow.x, shallow.z);
      return new THREE.Vector3(shallow.x, wy + 0.62, shallow.z);
    }
    const rx = px + (Math.random() - 0.5) * 34;
    const rz = pz + (Math.random() - 0.5) * 34;
    const wy = AquaticBoundaryAI.getEffectiveWaterLevelAt(rx, rz);
    const ty = RealTerrainDEM.getTerrainHeight(rx, rz);
    return new THREE.Vector3(rx, Math.max(ty, wy) + 0.72, rz);
  }

  private pickBlossomAnchorNear(px: number, pz: number): THREE.Vector3 {
    const blossoms = FloraLifecycleSystem.findNearbyFloraByKinds(px, pz, 56, POLLINATOR_FLORA_KINDS, 18);
    if (blossoms.length > 0) {
      const b = blossoms[Math.floor(Math.random() * blossoms.length)];
      const crownLift =
        b.kind === 'angiosperm_tree'
          ? 2.4 * b.scale
          : b.kind === 'lovellea'
            ? 2.1 * b.scale
            : 0.75 * b.scale;
      return new THREE.Vector3(b.x, b.y + crownLift, b.z);
    }
    // Dry bank fallback near player
    for (let tries = 0; tries < 8; tries++) {
      const rx = px + (Math.random() - 0.5) * 42;
      const rz = pz + (Math.random() - 0.5) * 42;
      const ty = RealTerrainDEM.getTerrainHeight(rx, rz);
      const wy = AquaticBoundaryAI.getEffectiveWaterLevelAt(rx, rz);
      if (ty > wy + 0.35) {
        return new THREE.Vector3(rx, ty + 1.05, rz);
      }
    }
    const ty = RealTerrainDEM.getTerrainHeight(px, pz);
    return new THREE.Vector3(px + (Math.random() - 0.5) * 18, ty + 1.1, pz + (Math.random() - 0.5) * 18);
  }

  private pickForestFloorAnchorNear(px: number, pz: number): THREE.Vector3 {
    const plants = FloraLifecycleSystem.findNearbyFloraByKinds(px, pz, 54, FOREST_FLORA_KINDS, 18);
    if (plants.length > 0) {
      const p = plants[Math.floor(Math.random() * plants.length)];
      return new THREE.Vector3(p.x, p.y + 0.08, p.z);
    }
    for (let tries = 0; tries < 8; tries++) {
      const rx = px + (Math.random() - 0.5) * 42;
      const rz = pz + (Math.random() - 0.5) * 42;
      const ty = RealTerrainDEM.getTerrainHeight(rx, rz);
      const wy = AquaticBoundaryAI.getEffectiveWaterLevelAt(rx, rz);
      if (ty > wy + 0.35) {
        return new THREE.Vector3(rx, ty + 0.06, rz);
      }
    }
    const ty = RealTerrainDEM.getTerrainHeight(px, pz);
    return new THREE.Vector3(px + (Math.random() - 0.5) * 16, ty + 0.06, pz + (Math.random() - 0.5) * 16);
  }

  private seedAllGuildsNear(playerPos: THREE.Vector3) {
    this.seededInitial = true;
    const odonatePalette = [0x14b8a6, 0x06b6d4, 0x22c55e, 0x3b82f6, 0x0ea5e9];
    for (let i = 0; i < MAX_ODONATES; i++) {
      const anchor = this.pickShallowWaterAnchorNear(playerPos.x, playerPos.z);
      const isDamselfly = i % 2 === 1;
      const pos = anchor.clone().add(
        new THREE.Vector3((Math.random() - 0.5) * 4.5, (Math.random() - 0.2) * 0.6, (Math.random() - 0.5) * 4.5)
      );
      this.odonates.push({
        id: `kw_odo_${i}`,
        isDamselfly,
        anchor,
        position: pos,
        heading: Math.random() * Math.PI * 2,
        speed: isDamselfly ? 1.45 + Math.random() * 0.9 : 2.5 + Math.random() * 1.9,
        phase: Math.random() * Math.PI * 2,
        hoverTimer: 0.4 + Math.random() * 1.2,
        color: new THREE.Color(odonatePalette[i % odonatePalette.length]),
        scale: isDamselfly ? 0.82 : 1.08,
        visible: true,
      });
    }

    const butterflyWingPalette = [0xf6e2a8, 0xe8b86d, 0xf2f0d8, 0xd9a773, 0xcbe0a8];
    for (let i = 0; i < MAX_POLLINATORS; i++) {
      const anchor = this.pickBlossomAnchorNear(playerPos.x, playerPos.z);
      const isBee = i % 2 === 0;
      const orbitRadius = isBee ? 0.45 + Math.random() * 1.15 : 0.85 + Math.random() * 2.1;
      const phase = Math.random() * Math.PI * 2;
      const pos = new THREE.Vector3(
        anchor.x + Math.cos(phase) * orbitRadius,
        anchor.y + (Math.random() - 0.2) * 0.55,
        anchor.z + Math.sin(phase) * orbitRadius
      );
      this.pollinators.push({
        id: `kw_poll_${i}`,
        isBee,
        anchor,
        position: pos,
        heading: phase + Math.PI * 0.5,
        orbitRadius,
        orbitSpeed: isBee ? 1.8 + Math.random() * 1.4 : 0.95 + Math.random() * 0.75,
        phase,
        dipTimer: Math.random() * 2.5,
        bodyColor: new THREE.Color(isBee ? 0xf5b72f : 0x3b2f26),
        wingColor: new THREE.Color(
          isBee ? 0xe5f4ff : butterflyWingPalette[i % butterflyWingPalette.length]
        ),
        scale: isBee ? 0.85 : 1.18,
        visible: true,
      });
    }

    const beetlePalette = [0x2a7b58, 0x8c5a2b, 0x206050, 0xa86f2d, 0x3d5c32];
    const cricketPalette = [0x6e8538, 0x847a44, 0x5c7330, 0x998752];
    for (let i = 0; i < MAX_FOREST; i++) {
      const anchor = this.pickForestFloorAnchorNear(playerPos.x, playerPos.z);
      const isBeetle = i % 2 === 0;
      const ang = Math.random() * Math.PI * 2;
      const rad = 0.5 + Math.random() * 2.6;
      const px = anchor.x + Math.cos(ang) * rad;
      const pz = anchor.z + Math.sin(ang) * rad;
      const py = RealTerrainDEM.getTerrainHeight(px, pz) + 0.03;
      const pos = new THREE.Vector3(px, py, pz);
      this.forestInsects.push({
        id: `kw_for_${i}`,
        isBeetle,
        anchor,
        position: pos,
        heading: Math.random() * Math.PI * 2,
        phase: Math.random() * Math.PI * 2,
        moveTimer: 0.5 + Math.random() * 2.2,
        hopProgress: 0,
        hopStart: pos.clone(),
        hopEnd: pos.clone(),
        hopHeight: 0.45,
        color: new THREE.Color(
          isBeetle ? beetlePalette[i % beetlePalette.length] : cricketPalette[i % cricketPalette.length]
        ),
        scale: isBeetle ? 1.05 : 1.15,
        visible: true,
      });
    }
  }

  public update(delta: number, playerPos: THREE.Vector3) {
    if (!this.active) return;
    if (!this.seededInitial) {
      this.seedAllGuildsNear(playerPos);
    }

    const dt = Math.min(delta, 0.05);
    const now = performance.now() * 0.001;

    // Periodically re-anchor distant swarms onto live nearby Magnolia blossoms, Water Lilies, Cycads & Ferns
    this.reanchorCooldown -= dt;
    if (this.reanchorCooldown <= 0) {
      this.reanchorCooldown = 2.4;
      for (const o of this.odonates) {
        if (Math.hypot(o.anchor.x - playerPos.x, o.anchor.z - playerPos.z) > REANCHOR_DIST) {
          o.anchor.copy(this.pickShallowWaterAnchorNear(playerPos.x, playerPos.z));
          o.position.copy(o.anchor).add(new THREE.Vector3((Math.random() - 0.5) * 3.5, 0.3, (Math.random() - 0.5) * 3.5));
        }
      }
      for (const p of this.pollinators) {
        if (Math.hypot(p.anchor.x - playerPos.x, p.anchor.z - playerPos.z) > REANCHOR_DIST) {
          p.anchor.copy(this.pickBlossomAnchorNear(playerPos.x, playerPos.z));
          p.position.copy(p.anchor).add(new THREE.Vector3((Math.random() - 0.5) * 2.0, 0.25, (Math.random() - 0.5) * 2.0));
        }
      }
      for (const f of this.forestInsects) {
        if (Math.hypot(f.anchor.x - playerPos.x, f.anchor.z - playerPos.z) > REANCHOR_DIST) {
          f.anchor.copy(this.pickForestFloorAnchorNear(playerPos.x, playerPos.z));
          const py = RealTerrainDEM.getTerrainHeight(f.anchor.x, f.anchor.z) + 0.03;
          f.position.set(f.anchor.x, py, f.anchor.z);
          f.hopProgress = 0;
        }
      }
    }

    // ---------------------------------------------------------------------
    // 1. UPDATE ODONATES (Dragonflies & Damselflies over water lilies/reeds)
    // ---------------------------------------------------------------------
    let odoVis = 0;
    const odoWingSpecs: Array<[number, number, number, number, number, number]> = [
      [-0.015, 0.015, 0.011, -0.054, 1.0, 0],
      [0.015, 0.015, 0.011, 0.054, 1.0, 0],
      [-0.015, 0.013, -0.011, -0.048, 0.88, 1],
      [0.015, 0.013, -0.011, 0.048, 0.88, 1],
    ];
    for (let i = 0; i < this.odonates.length; i++) {
      const o = this.odonates[i];
      if (Math.hypot(o.position.x - playerPos.x, o.position.z - playerPos.z) > CULL_DIST) {
        o.visible = false;
        continue;
      }
      o.visible = true;

      o.hoverTimer -= dt;
      if (o.hoverTimer <= 0) {
        o.hoverTimer = o.isDamselfly ? 0.55 + Math.random() * 1.1 : 0.4 + Math.random() * 1.0;
        const dx = o.anchor.x - o.position.x;
        const dz = o.anchor.z - o.position.z;
        if (Math.hypot(dx, dz) > 5.8) {
          o.heading = Math.atan2(dx, dz) + (Math.random() - 0.5) * 0.65;
        } else {
          o.heading += (Math.random() - 0.5) * 2.1;
        }
        o.speed = Math.random() < 0.42 ? 0.25 : o.isDamselfly ? 1.5 + Math.random() * 1.1 : 2.6 + Math.random() * 2.1;
      }

      o.position.x += Math.sin(o.heading) * o.speed * dt;
      o.position.z += Math.cos(o.heading) * o.speed * dt;
      const wy = AquaticBoundaryAI.getEffectiveWaterLevelAt(o.position.x, o.position.z);
      const groundY = Math.max(RealTerrainDEM.getTerrainHeight(o.position.x, o.position.z), wy);
      const targetY = groundY + (o.isDamselfly ? 0.42 : 0.72) + Math.sin(now * 2.8 + o.phase) * 0.26;
      o.position.y = THREE.MathUtils.damp(o.position.y, targetY, 6.5, dt);

      const pitchX = THREE.MathUtils.clamp((o.speed - 1.0) * 0.05, -0.04, 0.14);
      this.bodyDummy.position.copy(o.position);
      this.bodyDummy.rotation.set(pitchX, o.heading, 0);
      this.bodyDummy.scale.set(
        o.isDamselfly ? o.scale * 0.75 : o.scale,
        o.isDamselfly ? o.scale * 0.78 : o.scale,
        o.isDamselfly ? o.scale * 1.18 : o.scale
      );
      this.bodyDummy.updateMatrix();
      this.odonateBodyMesh.setMatrixAt(odoVis, this.bodyDummy.matrix);
      this.odonateBodyMesh.setColorAt(odoVis, o.color);

      const beatRate = o.isDamselfly ? 28.0 : 44.0;
      const flapF = Math.sin(now * beatRate + o.phase) * 0.48;
      const flapH = Math.sin(now * beatRate + o.phase + 1.1) * 0.44;
      for (let w = 0; w < 4; w++) {
        const [xP, yP, zP, halfSpan, scX, isHind] = odoWingSpecs[w];
        const flap = isHind ? flapH : flapF;
        const sign = halfSpan < 0 ? 1 : -1;
        const rz = flap * sign;
        const cosR = Math.cos(rz);
        const sinR = Math.sin(rz);
        this.wingLocalDummy.position.set(xP + halfSpan * cosR, yP + halfSpan * sinR, zP - 0.004);
        this.wingLocalDummy.rotation.set(0, 0, rz);
        this.wingLocalDummy.scale.set(scX, 1, isHind ? 1.1 : 1.0);
        this.wingLocalDummy.updateMatrix();
        this.wingWorldMat.multiplyMatrices(this.bodyDummy.matrix, this.wingLocalDummy.matrix);
        this.odonateWingMesh.setMatrixAt(odoVis * 4 + w, this.wingWorldMat);
      }
      odoVis++;
    }
    this.odonateBodyMesh.count = odoVis;
    this.odonateWingMesh.count = odoVis * 4;
    this.odonateBodyMesh.visible = odoVis > 0;
    this.odonateWingMesh.visible = odoVis > 0;
    if (odoVis > 0) {
      this.odonateBodyMesh.instanceMatrix.needsUpdate = true;
      if (this.odonateBodyMesh.instanceColor) this.odonateBodyMesh.instanceColor.needsUpdate = true;
      this.odonateWingMesh.instanceMatrix.needsUpdate = true;
    } else {
      this.odonateBodyMesh.setMatrixAt(0, this.zeroMat);
    }

    // ---------------------------------------------------------------------
    // 2. UPDATE POLLINATORS (Primitive Bees & Butterflies/Moths around Magnolias)
    // ---------------------------------------------------------------------
    let pollVis = 0;
    for (let i = 0; i < this.pollinators.length; i++) {
      const p = this.pollinators[i];
      if (Math.hypot(p.position.x - playerPos.x, p.position.z - playerPos.z) > CULL_DIST) {
        p.visible = false;
        continue;
      }
      p.visible = true;

      p.phase += dt * p.orbitSpeed;
      p.dipTimer -= dt;
      const fig8X = Math.cos(p.phase) * p.orbitRadius;
      const fig8Z = Math.sin(p.phase * (p.isBee ? 1.0 : 2.0) * 0.5) * p.orbitRadius * (p.isBee ? 1.0 : 0.85);
      const dipLift = p.isBee
        ? Math.sin(p.phase * 2.2) * 0.24
        : Math.sin(p.phase * 1.45) * 0.42 + Math.abs(Math.sin(now * 5.2 + i)) * 0.08;

      const nextX = p.anchor.x + fig8X;
      const nextZ = p.anchor.z + fig8Z;
      const minGroundY = Math.max(
        RealTerrainDEM.getTerrainHeight(nextX, nextZ),
        AquaticBoundaryAI.getEffectiveWaterLevelAt(nextX, nextZ)
      ) + 0.28;
      const nextY = Math.max(minGroundY, p.anchor.y + dipLift);

      const vx = nextX - p.position.x;
      const vz = nextZ - p.position.z;
      if (vx * vx + vz * vz > 0.00001) {
        p.heading = Math.atan2(vx, vz);
      }
      p.position.set(
        THREE.MathUtils.damp(p.position.x, nextX, 5.2, dt),
        THREE.MathUtils.damp(p.position.y, nextY, 5.2, dt),
        THREE.MathUtils.damp(p.position.z, nextZ, 5.2, dt)
      );

      this.bodyDummy.position.copy(p.position);
      this.bodyDummy.rotation.set(p.isBee ? 0.14 : 0.08, p.heading, 0);
      this.bodyDummy.scale.set(
        p.isBee ? p.scale : p.scale * 0.52,
        p.isBee ? p.scale : p.scale * 0.52,
        p.isBee ? p.scale * 0.92 : p.scale * 1.25
      );
      this.bodyDummy.updateMatrix();
      this.pollinatorBodyMesh.setMatrixAt(pollVis, this.bodyDummy.matrix);
      this.pollinatorBodyMesh.setColorAt(pollVis, p.bodyColor);

      // Rapid buzzing wings on primitive bees; broad slow graceful butterfly/moth wingbeats!
      const wingFreq = p.isBee ? 46.0 : 10.5;
      const wingAmp = p.isBee ? 0.58 : 0.88;
      const flap = Math.sin(now * wingFreq + i * 1.7) * wingAmp + (p.isBee ? 0.12 : 0.22);
      const wingScaleX = p.isBee ? 0.72 : 1.65;
      const wingScaleZ = p.isBee ? 0.45 : 1.60;
      const halfSpan = 0.044 * wingScaleX;

      for (let s = 0; s < 2; s++) {
        const side = s === 0 ? -1 : 1;
        const rz = -side * flap;
        const cosR = Math.cos(rz);
        const sinR = Math.sin(rz);
        this.wingLocalDummy.position.set(
          side * (0.016 + halfSpan * cosR),
          0.018 + halfSpan * sinR,
          -0.004
        );
        this.wingLocalDummy.rotation.set(0, 0, rz);
        this.wingLocalDummy.scale.set(wingScaleX, 1, wingScaleZ);
        this.wingLocalDummy.updateMatrix();
        this.wingWorldMat.multiplyMatrices(this.bodyDummy.matrix, this.wingLocalDummy.matrix);
        const wIdx = pollVis * 2 + s;
        this.pollinatorWingMesh.setMatrixAt(wIdx, this.wingWorldMat);
        this.pollinatorWingMesh.setColorAt(wIdx, p.wingColor);
      }
      pollVis++;
    }
    this.pollinatorBodyMesh.count = pollVis;
    this.pollinatorWingMesh.count = pollVis * 2;
    this.pollinatorBodyMesh.visible = pollVis > 0;
    this.pollinatorWingMesh.visible = pollVis > 0;
    if (pollVis > 0) {
      this.pollinatorBodyMesh.instanceMatrix.needsUpdate = true;
      if (this.pollinatorBodyMesh.instanceColor) this.pollinatorBodyMesh.instanceColor.needsUpdate = true;
      this.pollinatorWingMesh.instanceMatrix.needsUpdate = true;
      if (this.pollinatorWingMesh.instanceColor) this.pollinatorWingMesh.instanceColor.needsUpdate = true;
    } else {
      this.pollinatorBodyMesh.setMatrixAt(0, this.zeroMat);
    }

    // ---------------------------------------------------------------------
    // 3. UPDATE FOREST INSECTS (Beetles & Grasshoppers/Crickets around Cycads/Ferns)
    // ---------------------------------------------------------------------
    let forVis = 0;
    let forWingVis = 0;
    for (let i = 0; i < this.forestInsects.length; i++) {
      const f = this.forestInsects[i];
      if (Math.hypot(f.position.x - playerPos.x, f.position.z - playerPos.z) > CULL_DIST) {
        f.visible = false;
        continue;
      }
      f.visible = true;

      let airborne = false;
      if (f.hopProgress > 0) {
        airborne = true;
        f.hopProgress += dt * (f.isBeetle ? 1.55 : 2.15);
        if (f.hopProgress >= 1.0) {
          f.hopProgress = 0;
          f.position.copy(f.hopEnd);
          f.moveTimer = f.isBeetle ? 1.8 + Math.random() * 2.5 : 1.1 + Math.random() * 2.4;
        } else {
          const p = f.hopProgress;
          const arcY = Math.sin(p * Math.PI) * f.hopHeight;
          f.position.set(
            THREE.MathUtils.lerp(f.hopStart.x, f.hopEnd.x, p),
            THREE.MathUtils.lerp(f.hopStart.y, f.hopEnd.y, p) + arcY,
            THREE.MathUtils.lerp(f.hopStart.z, f.hopEnd.z, p)
          );
        }
      } else {
        f.moveTimer -= dt;
        if (f.isBeetle) {
          // Scuttle steadily around Cycad roots and fern litter; occasional short buzz-hop
          const spd = f.moveTimer > 0.6 ? 0.42 : 0.0;
          if (spd > 0) {
            f.position.x += Math.sin(f.heading) * spd * dt;
            f.position.z += Math.cos(f.heading) * spd * dt;
            const wy = AquaticBoundaryAI.getEffectiveWaterLevelAt(f.position.x, f.position.z);
            const ty = RealTerrainDEM.getTerrainHeight(f.position.x, f.position.z);
            if (ty <= wy + 0.15) {
              f.heading += Math.PI * 0.8;
            } else {
              f.position.y = ty + 0.025;
            }
          }
        }
        if (f.moveTimer <= 0) {
          const dx = f.anchor.x - f.position.x;
          const dz = f.anchor.z - f.position.z;
          if (Math.hypot(dx, dz) > 4.2) {
            f.heading = Math.atan2(dx, dz) + (Math.random() - 0.5) * 0.7;
          } else {
            f.heading += (Math.random() - 0.5) * 2.2;
          }
          // Crickets/grasshoppers perform frequent spring-hops; beetles mostly scuttle with rare short flights
          const shouldHop = f.isBeetle ? Math.random() < 0.22 : Math.random() < 0.78;
          if (shouldHop) {
            const hopDist = f.isBeetle ? 0.55 + Math.random() * 0.65 : 0.65 + Math.random() * 0.95;
            const tx = f.position.x + Math.sin(f.heading) * hopDist;
            const tz = f.position.z + Math.cos(f.heading) * hopDist;
            const wy = AquaticBoundaryAI.getEffectiveWaterLevelAt(tx, tz);
            const ty = RealTerrainDEM.getTerrainHeight(tx, tz);
            if (ty > wy + 0.18) {
              f.hopStart.copy(f.position);
              f.hopEnd.set(tx, ty + 0.03, tz);
              f.hopHeight = f.isBeetle ? 0.34 : 0.48 + Math.random() * 0.28;
              f.hopProgress = 0.001;
            } else {
              f.heading += Math.PI;
              f.moveTimer = 0.8;
            }
          } else {
            f.moveTimer = 1.2 + Math.random() * 2.0;
          }
        }
      }

      const pitchX = airborne ? (0.5 - f.hopProgress) * 0.42 : 0;
      this.bodyDummy.position.copy(f.position);
      this.bodyDummy.rotation.set(pitchX, f.heading, 0);
      this.bodyDummy.scale.set(
        f.isBeetle ? f.scale * 1.15 : f.scale * 0.78,
        f.isBeetle ? f.scale * 0.95 : f.scale * 1.05,
        f.isBeetle ? f.scale * 1.0 : f.scale * 1.42
      );
      this.bodyDummy.updateMatrix();
      this.forestBodyMesh.setMatrixAt(forVis, this.bodyDummy.matrix);
      this.forestBodyMesh.setColorAt(forVis, f.color);
      forVis++;

      // Show fluttering underwings during hops/flights for grasshoppers, crickets & beetles
      if (airborne) {
        const flap = Math.sin(now * 38.0 + f.phase) * 0.55 + 0.18;
        for (let s = 0; s < 2; s++) {
          const side = s === 0 ? -1 : 1;
          const rz = -side * flap;
          this.wingLocalDummy.position.set(side * 0.038, 0.028, -0.004);
          this.wingLocalDummy.rotation.set(0, 0, rz);
          this.wingLocalDummy.scale.set(1, 1, 1);
          this.wingLocalDummy.updateMatrix();
          this.wingWorldMat.multiplyMatrices(this.bodyDummy.matrix, this.wingLocalDummy.matrix);
          this.forestWingMesh.setMatrixAt(forWingVis++, this.wingWorldMat);
        }
      }
    }
    this.forestBodyMesh.count = forVis;
    this.forestWingMesh.count = forWingVis;
    this.forestBodyMesh.visible = forVis > 0;
    this.forestWingMesh.visible = forWingVis > 0;
    if (forVis > 0) {
      this.forestBodyMesh.instanceMatrix.needsUpdate = true;
      if (this.forestBodyMesh.instanceColor) this.forestBodyMesh.instanceColor.needsUpdate = true;
    } else {
      this.forestBodyMesh.setMatrixAt(0, this.zeroMat);
    }
    if (forWingVis > 0) {
      this.forestWingMesh.instanceMatrix.needsUpdate = true;
    } else {
      this.forestWingMesh.setMatrixAt(0, this.zeroMat);
    }
  }

  /**
   * Scanner ray test across all 3 Koonwarra / Winton insect guilds for [5] Bio-Scanner lock!
   */
  public findTargetInRay(
    rayOrigin: THREE.Vector3,
    rayDir: THREE.Vector3,
    maxDist = 18.0
  ): CretaceousInsectScanHit | null {
    if (!this.active) return null;
    let best: CretaceousInsectScanHit | null = null;
    let bestScore = Infinity;

    const testList = (
      list: Array<{ id: string; position: THREE.Vector3; visible: boolean }>,
      guild: CretaceousInsectGuild,
      labelFn: (idx: number) => string
    ) => {
      for (let i = 0; i < list.length; i++) {
        const item = list[i];
        if (!item.visible) continue;
        const vx = item.position.x - rayOrigin.x;
        const vy = item.position.y - rayOrigin.y;
        const vz = item.position.z - rayOrigin.z;
        const fwdDot = vx * rayDir.x + vy * rayDir.y + vz * rayDir.z;
        if (fwdDot < 0.25 || fwdDot > maxDist) continue;
        const perp = Math.hypot(
          vx - rayDir.x * fwdDot,
          vy - rayDir.y * fwdDot,
          vz - rayDir.z * fwdDot
        );
        if (perp > 1.45) continue;
        const score = perp * 3.4 + fwdDot * 0.1;
        if (score < bestScore) {
          bestScore = score;
          best = {
            id: item.id,
            guild,
            label: labelFn(i),
            position: item.position,
          };
        }
      }
    };

    testList(this.odonates, 'odonate', (i) =>
      this.odonates[i].isDamselfly ? 'Koonwarra Damselfly' : 'Koonwarra Dragonfly'
    );
    testList(this.pollinators, 'pollinator', (i) =>
      this.pollinators[i].isBee ? 'Early Cretaceous Primitive Bee' : 'Cretaceous Magnolia Moth / Butterfly'
    );
    testList(this.forestInsects, 'forest_insect', (i) =>
      this.forestInsects[i].isBeetle ? 'Cretaceous Forest Beetle' : 'Cretaceous Fern Grasshopper / Cricket'
    );

    return best;
  }

  public dispose() {
    if (this.active) {
      this.scene.remove(this.odonateBodyMesh);
      this.scene.remove(this.odonateWingMesh);
      this.scene.remove(this.pollinatorBodyMesh);
      this.scene.remove(this.pollinatorWingMesh);
      this.scene.remove(this.forestBodyMesh);
      this.scene.remove(this.forestWingMesh);
    }
    this.odonateBodyGeo.dispose();
    this.odonateBodyMat.dispose();
    this.odonateBodyMesh.dispose();
    this.odonateWingGeo.dispose();
    this.odonateWingMesh.dispose();

    this.pollinatorBodyGeo.dispose();
    this.pollinatorBodyMat.dispose();
    this.pollinatorBodyMesh.dispose();
    this.pollinatorWingGeo.dispose();
    this.pollinatorWingMat.dispose();
    this.pollinatorWingMesh.dispose();

    this.forestBodyGeo.dispose();
    this.forestBodyMat.dispose();
    this.forestBodyMesh.dispose();
    this.forestWingGeo.dispose();
    this.forestWingMat.dispose();
    this.forestWingMesh.dispose();

    this.odonates = [];
    this.pollinators = [];
    this.forestInsects = [];
  }
}
