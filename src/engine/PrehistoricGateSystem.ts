import * as THREE from 'three';
import { RealTerrainDEM } from './RealTerrainDEM';
import { AssetCache } from './AssetCache';
import { CollisionSystem } from './CollisionSystem';
import { AquaticBoundaryAI } from './AquaticBoundaryAI';
import { getEraWorldSpec } from './EraWorldRegistry';
import { CapturedSpecimen, ExpeditionRegionId, SanctuaryAnimal } from '../types/paleo';
import { bakeStaticGroupToAtlasMesh } from './RigOptimizationUtils';

const CAPTURED_STORAGE_KEY = 'strata_gate_captured_v1';
const SANCTUARY_STORAGE_KEY = 'strata_sanctuary_animals_v1';

export interface GateInteractionTarget {
  kind: 'gate' | 'supply_crate';
  prompt: string;
  x: number;
  z: number;
}

export class PrehistoricGateSystem {
  private static listeners: Set<() => void> = new Set();

  // =========================================================================
  // STATIC LOCALSTORAGE MANIFEST (CAPTURED SPECIMENS + SANCTUARY RESIDENTS)
  // =========================================================================
  public static subscribe(cb: () => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  private static notify(): void {
    this.listeners.forEach((cb) => cb());
  }

  public static getCapturedSpecimens(): CapturedSpecimen[] {
    try {
      const raw = localStorage.getItem(CAPTURED_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as CapturedSpecimen[]) : [];
    } catch {
      return [];
    }
  }

  private static saveCapturedSpecimens(list: CapturedSpecimen[]): void {
    try {
      localStorage.setItem(CAPTURED_STORAGE_KEY, JSON.stringify(list));
    } catch {
      // Ignore quota errors
    }
    this.notify();
  }

  public static getSanctuaryAnimals(): SanctuaryAnimal[] {
    try {
      const raw = localStorage.getItem(SANCTUARY_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as SanctuaryAnimal[]) : [];
    } catch {
      return [];
    }
  }

  private static saveSanctuaryAnimals(list: SanctuaryAnimal[]): void {
    try {
      localStorage.setItem(SANCTUARY_STORAGE_KEY, JSON.stringify(list));
    } catch {
      // Ignore quota errors
    }
    this.notify();
  }

  public static addCapturedSpecimen(input: Omit<CapturedSpecimen, 'id' | 'capturedAt'>): CapturedSpecimen {
    const entry: CapturedSpecimen = {
      ...input,
      id: `cap_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
      capturedAt: Date.now(),
    };
    const next = [entry, ...this.getCapturedSpecimens()];
    this.saveCapturedSpecimens(next);
    return entry;
  }

  public static removeCapturedSpecimen(id: string): void {
    const next = this.getCapturedSpecimens().filter((c) => c.id !== id);
    this.saveCapturedSpecimens(next);
  }

  public static releaseSpecimenToSanctuary(
    specimenId: string,
    customNickname?: string,
    paddockCenter?: { x: number; z: number }
  ): { animal: SanctuaryAnimal; spawnX: number; spawnZ: number } | null {
    const captured = this.getCapturedSpecimens();
    const spec = captured.find((c) => c.id === specimenId);
    if (!spec) return null;

    // Choose pleasant coastal paddock meadow spot in Costa Rica Sanctuary (away from deep lagoon)
    const residents = this.getSanctuaryAnimals();
    const angle = (residents.length * 1.37 + 0.6) % (Math.PI * 2);
    const radius = 14 + (residents.length % 4) * 6.5;
    const baseX = paddockCenter ? paddockCenter.x : -4;
    const baseZ = paddockCenter ? paddockCenter.z : -26;
    const spawnX = Number((baseX + Math.cos(angle) * radius).toFixed(2));
    const spawnZ = Number((baseZ + Math.sin(angle) * radius).toFixed(2));

    const trimmedName = customNickname?.trim();
    const animal: SanctuaryAnimal = {
      id: `sanc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
      speciesId: spec.speciesId,
      customNickname: trimmedName && trimmedName.length > 0 ? trimmedName : undefined,
      originRegionId: spec.originRegionId,
      isJuvenile: spec.isJuvenile,
      x: spawnX,
      z: spawnZ,
      releasedAt: Date.now(),
    };

    this.saveCapturedSpecimens(captured.filter((c) => c.id !== specimenId));
    this.saveSanctuaryAnimals([...residents, animal]);
    return { animal, spawnX, spawnZ };
  }

  public static removeSanctuaryAnimal(animalId: string): void {
    const next = this.getSanctuaryAnimals().filter((a) => a.id !== animalId);
    this.saveSanctuaryAnimals(next);
  }

  public static addSanctuaryAnimalDirect(animal: SanctuaryAnimal): void {
    const residents = this.getSanctuaryAnimals();
    this.saveSanctuaryAnimals([...residents, animal]);
  }

  public static replaceManifestState(
    captured: CapturedSpecimen[],
    sanctuary: SanctuaryAnimal[]
  ): void {
    this.saveCapturedSpecimens(Array.isArray(captured) ? captured : []);
    this.saveSanctuaryAnimals(Array.isArray(sanctuary) ? sanctuary : []);
  }

  // =========================================================================
  // 3D WORLD INSTANCE (CHRONO GATE + SUPPLY CRATE + COSTA RICA SANCTUARY PROP BAY)
  // =========================================================================
  private scene: THREE.Scene;
  private region: ExpeditionRegionId;
  private root = new THREE.Group();
  private ownedMaterials: THREE.Material[] = [];
  private ownedTextures: THREE.Texture[] = [];
  private colliderIds: string[] = [];

  private gatePos = new THREE.Vector3(10.5, 0, -10.5);
  private cratePos = new THREE.Vector3(7.5, 0, -8.5);
  private campCenter = new THREE.Vector3(0, 0, 0);
  private dockCenter = new THREE.Vector3(24, 0, -24);
  private dockDeckY = 1.6;
  private hasDock = false;
  private hasGateFloat = false;
  private gateFloatDeckY = 0;

  private portalRingOuter?: THREE.Group;
  private portalRingInner?: THREE.Group;
  private portalCoreMesh?: THREE.Mesh;
  private portalLight?: THREE.PointLight;
  private orbitCubes: THREE.Mesh[] = [];
  private gateGroup = new THREE.Group();
  private crateGroup = new THREE.Group();
  private sanctuaryPropsGroup = new THREE.Group();
  private simTime = 0;

  constructor(
    scene: THREE.Scene,
    region: ExpeditionRegionId,
    campCenter: { x: number; z: number } = { x: 0, z: 0 }
  ) {
    this.scene = scene;
    this.region = region;
    this.campCenter.set(campCenter.x, 0, campCenter.z);
    const spec = getEraWorldSpec(region);

    if (spec.isModernSanctuary) {
      this.gatePos.set(campCenter.x + 12.5, 0, campCenter.z - 10.5);
      this.cratePos.set(campCenter.x + 8.5, 0, campCenter.z - 8.0);
    } else {
      this.gatePos.set(campCenter.x + 10.5, 0, campCenter.z - 10.5);
      this.cratePos.set(campCenter.x + 7.2, 0, campCenter.z - 8.2);
    }

    this.root.add(this.gateGroup);
    this.root.add(this.crateGroup);
    this.root.add(this.sanctuaryPropsGroup);
    this.scene.add(this.root);

    this.buildAllStructures();
  }

  private makePixelMat(
    baseHex: string,
    grainHex: string,
    roughness = 0.86,
    metalness = 0.08,
    extra: Partial<THREE.MeshStandardMaterialParameters> = {}
  ): THREE.MeshStandardMaterial {
    const canvas = document.createElement('canvas');
    canvas.width = 16;
    canvas.height = 16;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = grainHex;
      for (let y = 0; y < 16; y += 2) {
        for (let x = 0; x < 16; x += 2) {
          if (((x * 13 + y * 29) % 5) === 0) {
            ctx.fillRect(x, y, 2, 2);
          }
        }
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    this.ownedTextures.push(tex);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness,
      metalness,
      ...extra,
    });
    this.ownedMaterials.push(mat);
    return mat;
  }

  private addBox(
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    pos: [number, number, number],
    rot: [number, number, number],
    mat: THREE.Material,
    castShadow = true
  ): THREE.Mesh {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(pos[0], pos[1], pos[2]);
    m.rotation.set(rot[0], rot[1], rot[2]);
    m.castShadow = castShadow;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  private clearGroup(g: THREE.Group): void {
    while (g.children.length > 0) {
      const child = g.children[0];
      child.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry.dispose();
        }
      });
      g.remove(child);
    }
  }

  private clearColliders(): void {
    for (const cid of this.colliderIds) {
      CollisionSystem.removeGlobalStaticCollider(cid);
    }
    this.colliderIds = [];
  }

  private registerCollider(id: string, x: number, z: number, radius: number): void {
    CollisionSystem.setGlobalStaticCollider(id, {
      x,
      z,
      radius,
      kind: 'camp_prop',
    });
    this.colliderIds.push(id);
  }

  private buildAllStructures(): void {
    this.clearColliders();
    this.clearGroup(this.gateGroup);
    this.clearGroup(this.crateGroup);
    this.clearGroup(this.sanctuaryPropsGroup);
    this.orbitCubes = [];
    this.hasDock = false;
    this.hasGateFloat = false;

    const basaltMat = this.makePixelMat('#2b3340', '#1a2029', 0.88, 0.14);
    const alloyMat = this.makePixelMat('#475569', '#64748b', 0.48, 0.55);
    const darkSteelMat = this.makePixelMat('#1e293b', '#0f172a', 0.42, 0.68);
    const cyanEmissiveMat = this.makePixelMat('#38bdf8', '#7dd3fc', 0.25, 0.2, {
      emissive: new THREE.Color('#0ea5e9'),
      emissiveIntensity: 1.4,
    });
    const violetPortalMat = new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: new THREE.Color('#6366f1'),
      emissiveIntensity: 1.15,
      transparent: true,
      opacity: 0.42,
      roughness: 0.15,
      metalness: 0.1,
    });
    this.ownedMaterials.push(violetPortalMat);

    // ---------------------------------------------------------------------
    // 1. PREHISTORIC CHRONO GATE (strict BoxGeometry portal arch)
    // ---------------------------------------------------------------------
    const gateTerrainY = RealTerrainDEM.getTerrainHeight(this.gatePos.x, this.gatePos.z);
    const gateWaterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(this.gatePos.x, this.gatePos.z);
    const isSubmergedGate = gateTerrainY < gateWaterY - 0.15;
    const gateY = isSubmergedGate ? gateWaterY + 0.58 : gateTerrainY;
    this.gatePos.y = gateY;
    this.gateGroup.position.set(this.gatePos.x, gateY, this.gatePos.z);
    // Face toward active camp spawn center
    const gateYaw = Math.atan2(this.campCenter.x - this.gatePos.x, this.campCenter.z - this.gatePos.z);
    this.gateGroup.rotation.y = gateYaw;

    // Foundation plinth with slope skirt extending -1.2m down (or buoyant pontoons over open pelagic water)
    if (isSubmergedGate) {
      this.hasGateFloat = true;
      this.gateFloatDeckY = gateY + 0.12;
      const pontoonMat = this.makePixelMat('#1e3a5f', '#0f243e', 0.62, 0.35);
      const deckMat = this.makePixelMat('#576574', '#3d4a59', 0.78, 0.2);
      for (const sx of [-2.4, 0, 2.4]) {
        this.addBox(this.gateGroup, 1.15, 0.64, 7.6, [sx, -0.58, 1.2], [0, 0, 0], pontoonMat);
      }
      this.addBox(this.gateGroup, 7.2, 0.24, 7.4, [0, -0.02, 1.2], [0, 0, 0], deckMat);
      // Connecting walkway finger back toward central pelagic research float
      this.addBox(this.gateGroup, 2.4, 0.22, 6.2, [0, -0.02, 7.8], [0, 0, 0], deckMat);
      this.addBox(this.gateGroup, 0.8, 0.56, 5.4, [-0.85, -0.54, 7.8], [0, 0, 0], pontoonMat);
      this.addBox(this.gateGroup, 0.8, 0.56, 5.4, [0.85, -0.54, 7.8], [0, 0, 0], pontoonMat);
    }
    this.addBox(this.gateGroup, 6.2, 1.4, 3.0, [0, -0.45, 0], [0, 0, 0], basaltMat);
    this.addBox(this.gateGroup, 5.2, 0.28, 2.2, [0, 0.34, 0], [0, 0, 0], alloyMat);
    // Stepped front threshold ramp
    this.addBox(this.gateGroup, 3.6, 0.18, 0.85, [0, 0.16, 1.38], [0, 0, 0], basaltMat);

    // Twin massive arch pylons
    for (const sx of [-2.15, 2.15]) {
      this.addBox(this.gateGroup, 0.96, 4.9, 1.10, [sx, 2.88, 0], [0, 0, 0], basaltMat);
      this.addBox(this.gateGroup, 0.62, 4.4, 1.22, [sx, 2.88, 0], [0, 0, 0], darkSteelMat);
      // Glowing chrono conduit strips
      this.addBox(this.gateGroup, 0.16, 4.1, 1.28, [sx * 0.86, 2.88, 0], [0, 0, 0], cyanEmissiveMat, false);
      // Buttress braces
      this.addBox(this.gateGroup, 0.55, 1.6, 1.6, [sx * 1.15, 1.1, 0], [0, 0, 0], alloyMat);
    }

    // Top chrono lintel + dorsal beacon crest
    this.addBox(this.gateGroup, 5.6, 0.92, 1.25, [0, 5.52, 0], [0, 0, 0], darkSteelMat);
    this.addBox(this.gateGroup, 4.4, 0.36, 1.36, [0, 6.08, 0], [0, 0, 0], basaltMat);
    this.addBox(this.gateGroup, 1.4, 0.32, 0.52, [0, 6.38, 0], [0, 0, 0], cyanEmissiveMat, false);

    // Rotating vortex portal rings & translucent energy sheet
    this.portalRingOuter = new THREE.Group();
    this.portalRingOuter.position.set(0, 2.95, 0);
    this.gateGroup.add(this.portalRingOuter);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      this.addBox(
        this.portalRingOuter,
        0.34,
        0.56,
        0.22,
        [Math.cos(a) * 1.56, Math.sin(a) * 1.78, 0],
        [0, 0, a],
        i % 2 === 0 ? cyanEmissiveMat : alloyMat,
        false
      );
    }

    this.portalRingInner = new THREE.Group();
    this.portalRingInner.position.set(0, 2.95, 0);
    this.gateGroup.add(this.portalRingInner);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const cube = this.addBox(
        this.portalRingInner,
        0.22,
        0.22,
        0.22,
        [Math.cos(a) * 1.05, Math.sin(a) * 1.18, 0],
        [0.4, a, 0.2],
        cyanEmissiveMat,
        false
      );
      this.orbitCubes.push(cube);
    }

    this.portalCoreMesh = this.addBox(
      this.gateGroup,
      2.95,
      3.95,
      0.14,
      [0, 2.92, 0],
      [0, 0, 0],
      violetPortalMat,
      false
    );

    this.portalLight = new THREE.PointLight(0x38bdf8, 3.2, 24.0, 1.3);
    this.portalLight.position.set(0, 3.0, 0.8);
    this.portalLight.castShadow = false;
    this.gateGroup.add(this.portalLight);

    // Bake portal rings & static arch into minimal draw calls
    bakeStaticGroupToAtlasMesh('chrono_ring_outer', this.portalRingOuter, {
      forceCastShadow: false,
      forceReceiveShadow: false,
      namePrefix: 'ChronoRingOuter',
    });
    bakeStaticGroupToAtlasMesh('chrono_ring_inner', this.portalRingInner, {
      forceCastShadow: false,
      forceReceiveShadow: false,
      namePrefix: 'ChronoRingInner',
    });
    this.orbitCubes = [];
    bakeStaticGroupToAtlasMesh('chrono_gate_arch', this.gateGroup, {
      skipObjects: new Set<THREE.Object3D>([
        this.portalRingOuter,
        this.portalRingInner,
        this.portalCoreMesh,
        this.portalLight,
      ]),
      namePrefix: 'ChronoGateArch',
    });

    // Register pillar colliders in world coordinates so portal opening stays walkable
    const cosY = Math.cos(gateYaw);
    const sinY = Math.sin(gateYaw);
    for (const [idx, lx] of [-2.15, 2.15].entries()) {
      const wx = this.gatePos.x + lx * cosY;
      const wz = this.gatePos.z - lx * sinY;
      this.registerCollider(`chrono_gate_pillar_${idx}`, wx, wz, 0.72);
    }

    // ---------------------------------------------------------------------
    // 2. BASE SUPPLY CRATE (Tranq Darts Restock Station)
    // ---------------------------------------------------------------------
    const crateTerrainY = RealTerrainDEM.getTerrainHeight(this.cratePos.x, this.cratePos.z);
    const crateWaterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(this.cratePos.x, this.cratePos.z);
    const crateY = crateTerrainY < crateWaterY - 0.15 ? crateWaterY + 0.68 : crateTerrainY;
    this.cratePos.y = crateY;
    this.crateGroup.position.set(this.cratePos.x, crateY, this.cratePos.z);

    const oliveCrateMat = this.makePixelMat('#3f5138', '#2a3825', 0.82, 0.14);
    const amberAccentMat = this.makePixelMat('#f59e0b', '#fbbf24', 0.45, 0.25);
    this.addBox(this.crateGroup, 1.48, 0.92, 0.96, [0, 0.42, 0], [0, 0.35, 0], oliveCrateMat);
    this.addBox(this.crateGroup, 1.54, 0.14, 1.02, [0, 0.88, 0], [0, 0.35, 0], darkSteelMat);
    this.addBox(this.crateGroup, 1.52, 0.14, 0.98, [0, 0.46, 0], [0, 0.35, 0], amberAccentMat);
    // Decorative cyan dart canisters neatly racked on lid
    for (const ox of [-0.34, 0, 0.34]) {
      this.addBox(this.crateGroup, 0.14, 0.14, 0.48, [ox, 1.02, 0], [0, 0.35, 0], cyanEmissiveMat, false);
    }
    bakeStaticGroupToAtlasMesh('chrono_supply_crate', this.crateGroup, {
      forceCastShadow: false,
      forceReceiveShadow: true,
      namePrefix: 'SupplyCrate',
    });
    this.registerCollider('base_supply_crate', this.cratePos.x, this.cratePos.z, 0.85);

    // ---------------------------------------------------------------------
    // 3. COSTA RICA SANCTUARY DOCK & VEHICLE GARAGE (0 Ma Modern Sanctuary)
    // ---------------------------------------------------------------------
    const spec = getEraWorldSpec(this.region);
    if (spec.isModernSanctuary) {
      this.buildCostaRicaSanctuaryStructures(darkSteelMat, alloyMat, amberAccentMat);
    }
  }

  private buildCostaRicaSanctuaryStructures(
    darkSteelMat: THREE.Material,
    alloyMat: THREE.Material,
    amberAccentMat: THREE.Material
  ): void {
    const timberPlankMat = this.makePixelMat('#9a6b3e', '#764e2b', 0.86, 0.04);
    const timberLogMat = this.makePixelMat('#6a4526', '#4a2e18', 0.9, 0.02);
    const canvasShadeMat = this.makePixelMat('#e5dec9', '#cbc1a6', 0.84, 0.02);
    const drumBlueMat = this.makePixelMat('#1d4ed8', '#1e40af', 0.55, 0.45);
    const concreteMat = this.makePixelMat('#94a3b8', '#64748b', 0.88, 0.05);

    // A) Coastal Research Dock near turquoise bay shore (+X, -Z)
    const waterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(26, -24);
    const shoreY = RealTerrainDEM.getTerrainHeight(22, -20);
    const deckY = Math.max(waterY + 0.72, shoreY + 0.45);
    this.dockCenter.set(26, deckY, -24);
    this.dockDeckY = deckY;
    this.hasDock = true;

    const dockRoot = new THREE.Group();
    dockRoot.position.set(this.dockCenter.x, deckY, this.dockCenter.z);
    this.sanctuaryPropsGroup.add(dockRoot);

    // Main pier deck (6.0m wide x 12.0m long)
    this.addBox(dockRoot, 5.8, 0.24, 12.0, [0, -0.12, 0], [0, 0, 0], timberPlankMat);
    this.addBox(dockRoot, 6.0, 0.18, 0.22, [0, -0.14, 5.9], [0, 0, 0], timberLogMat);
    this.addBox(dockRoot, 6.0, 0.18, 0.22, [0, -0.14, -5.9], [0, 0, 0], timberLogMat);

    // Full-depth pilings down to seafloor/shoreline
    for (const px of [-2.5, 2.5]) {
      for (const pz of [-5.2, -1.8, 1.8, 5.2]) {
        const gy = RealTerrainDEM.getTerrainHeight(this.dockCenter.x + px, this.dockCenter.z + pz);
        const drop = THREE.MathUtils.clamp(deckY - gy + 0.8, 1.4, 8.5);
        this.addBox(dockRoot, 0.34, drop + 1.0, 0.34, [px, -drop * 0.5 + 0.5, pz], [0, 0, 0], timberLogMat);
      }
    }

    // Shore ramp leading smoothly from shore terrain up onto dock (+Z end)
    for (let i = 0; i < 6; i++) {
      const f = i / 5;
      this.addBox(dockRoot, 3.2, 0.18, 0.65, [0, -0.15 - f * 0.55, 6.2 + f * 2.4], [0, 0, 0], timberPlankMat);
    }

    // Shade canopy frame + dock supply crates + warm harbor lamp
    for (const [cx, cz] of [[-2.3, -4.8], [2.3, -4.8], [-2.3, -0.6], [2.3, -0.6]] as [number, number][]) {
      this.addBox(dockRoot, 0.18, 2.8, 0.18, [cx, 1.4, cz], [0, 0, 0], timberLogMat);
    }
    this.addBox(dockRoot, 5.2, 0.14, 4.8, [0, 2.82, -2.7], [0.06, 0, 0], canvasShadeMat);
    this.addBox(dockRoot, 1.1, 0.72, 0.85, [-1.4, 0.36, -3.5], [0, 0.18, 0], amberAccentMat);
    this.addBox(dockRoot, 0.85, 0.62, 0.85, [1.5, 0.31, -2.4], [0, -0.12, 0], timberLogMat);

    bakeStaticGroupToAtlasMesh('sanctuary_dock', dockRoot, { namePrefix: 'SanctuaryDock' });

    const dockLamp = new THREE.PointLight(0xffbe55, 2.4, 18.0, 1.3);
    dockLamp.position.set(0, 2.4, -2.7);
    dockLamp.castShadow = false;
    dockRoot.add(dockLamp);

    // B) Field Vehicle Garage Bay (-14, 14)
    const gx = -14;
    const gz = 14;
    const gy = RealTerrainDEM.getTerrainHeight(gx, gz);
    const garageRoot = new THREE.Group();
    garageRoot.position.set(gx, gy, gz);
    this.sanctuaryPropsGroup.add(garageRoot);

    // Concrete motorpool slab + side ramp
    this.addBox(garageRoot, 8.2, 0.9, 7.2, [0, -0.32, 0], [0, 0, 0], concreteMat);
    // 6 heavy steel support columns
    for (const cx of [-3.6, 3.6]) {
      for (const cz of [-3.1, 0, 3.1]) {
        this.addBox(garageRoot, 0.28, 3.7, 0.28, [cx, 1.85, cz], [0, 0, 0], darkSteelMat);
        this.registerCollider(`garage_col_${cx}_${cz}`, gx + cx, gz + cz, 0.32);
      }
    }
    // Corrugated steel roof deck + eaves trusses
    this.addBox(garageRoot, 8.8, 0.22, 7.8, [0, 3.78, 0], [0, 0, 0.04], alloyMat);
    this.addBox(garageRoot, 8.6, 0.16, 0.22, [0, 3.55, -3.1], [0, 0, 0], darkSteelMat);
    this.addBox(garageRoot, 8.6, 0.16, 0.22, [0, 3.55, 3.1], [0, 0, 0], darkSteelMat);

    // Workbench, fuel drums & expedition spare tires (strictly BoxGeometry)
    this.addBox(garageRoot, 2.2, 0.95, 0.85, [-2.1, 0.56, -2.55], [0, 0, 0], timberPlankMat);
    this.addBox(garageRoot, 0.72, 0.95, 0.72, [2.4, 0.56, -2.55], [0, 0.3, 0], drumBlueMat);
    this.addBox(garageRoot, 0.72, 0.95, 0.72, [1.5, 0.56, -2.55], [0, -0.2, 0], amberAccentMat);
    this.registerCollider('garage_bench', gx - 2.1, gz - 2.55, 0.95);
    this.registerCollider('garage_drums', gx + 2.0, gz - 2.55, 0.95);

    bakeStaticGroupToAtlasMesh('sanctuary_garage', garageRoot, { namePrefix: 'SanctuaryGarage' });

    const garageLight = new THREE.PointLight(0xffe0a3, 2.2, 16.0, 1.3);
    garageLight.position.set(0, 3.35, 0);
    garageLight.castShadow = false;
    garageRoot.add(garageLight);
  }

  public resnapToTerrain(): void {
    this.buildAllStructures();
  }

  public getGatePosition(): THREE.Vector3 {
    return this.gatePos;
  }

  public findNearestInteraction(playerPos: THREE.Vector3): GateInteractionTarget | null {
    const dGate = Math.hypot(playerPos.x - this.gatePos.x, playerPos.z - this.gatePos.z);
    if (dGate <= 4.4) {
      return {
        kind: 'gate',
        prompt: '[E] Open Prehistoric Chrono Gate & Sanctuary Manifest',
        x: this.gatePos.x,
        z: this.gatePos.z,
      };
    }

    const dCrate = Math.hypot(playerPos.x - this.cratePos.x, playerPos.z - this.cratePos.z);
    if (dCrate <= 2.8) {
      return {
        kind: 'supply_crate',
        prompt: '[E] Restock Tranq Darts at Base Supply Crate',
        x: this.cratePos.x,
        z: this.cratePos.z,
      };
    }

    return null;
  }

  public getWalkableFloorHeight(x: number, z: number, currentFeetY: number): number | null {
    const maxStep = currentFeetY + 0.85;
    let best: number | null = null;

    // Gate plinth platform step
    const dxG = Math.abs(x - this.gatePos.x);
    const dzG = Math.abs(z - this.gatePos.z);
    if (dxG <= 3.1 && dzG <= 1.8) {
      const plinthTop = this.gatePos.y + 0.48;
      if (plinthTop <= maxStep) best = plinthTop;
    }

    // Floating Chrono Gate Pontoon & Catwalk (on 100%-submerged regions like Solomon Islands)
    if (this.hasGateFloat) {
      const gateYaw = this.gateGroup.rotation.y;
      const cosY = Math.cos(gateYaw);
      const sinY = Math.sin(gateYaw);
      const relX = x - this.gatePos.x;
      const relZ = z - this.gatePos.z;
      const localX = relX * cosY - relZ * sinY;
      const localZ = relX * sinY + relZ * cosY;
      const onMainFloat = Math.abs(localX) <= 3.7 && localZ >= -2.6 && localZ <= 5.0;
      const onCatwalk = Math.abs(localX) <= 1.3 && localZ > 5.0 && localZ <= 11.2;
      if ((onMainFloat || onCatwalk) && this.gateFloatDeckY <= maxStep) {
        if (best === null || this.gateFloatDeckY > best) {
          best = this.gateFloatDeckY;
        }
      }
    }

    // Costa Rica Coastal Research Dock
    if (this.hasDock) {
      const dxD = Math.abs(x - this.dockCenter.x);
      const dzD = z - this.dockCenter.z;
      if (dxD <= 2.95 && dzD >= -6.0 && dzD <= 6.0) {
        if (this.dockDeckY <= maxStep && (best === null || this.dockDeckY > best)) {
          best = this.dockDeckY;
        }
      } else if (dxD <= 1.75 && dzD > 6.0 && dzD <= 8.8) {
        const f = THREE.MathUtils.clamp((dzD - 6.0) / 2.8, 0, 1);
        const rampY = this.dockDeckY - f * 0.65;
        if (rampY <= maxStep && (best === null || rampY > best)) {
          best = rampY;
        }
      }
    }

    return best;
  }

  public getFloorSurfaceAt(x: number, z: number, currentFeetY: number): 'wood' | 'stone' | null {
    const maxStep = currentFeetY + 0.85;
    let bestY: number | null = null;
    let bestSurface: 'wood' | 'stone' | null = null;

    const dxG = Math.abs(x - this.gatePos.x);
    const dzG = Math.abs(z - this.gatePos.z);
    if (dxG <= 3.1 && dzG <= 1.8) {
      const plinthTop = this.gatePos.y + 0.48;
      if (plinthTop <= maxStep) {
        bestY = plinthTop;
        bestSurface = 'stone';
      }
    }

    if (this.hasGateFloat) {
      const gateYaw = this.gateGroup.rotation.y;
      const cosY = Math.cos(gateYaw);
      const sinY = Math.sin(gateYaw);
      const relX = x - this.gatePos.x;
      const relZ = z - this.gatePos.z;
      const localX = relX * cosY - relZ * sinY;
      const localZ = relX * sinY + relZ * cosY;
      const onMainFloat = Math.abs(localX) <= 3.7 && localZ >= -2.6 && localZ <= 5.0;
      const onCatwalk = Math.abs(localX) <= 1.3 && localZ > 5.0 && localZ <= 11.2;
      if ((onMainFloat || onCatwalk) && this.gateFloatDeckY <= maxStep) {
        if (bestY === null || this.gateFloatDeckY > bestY) {
          bestY = this.gateFloatDeckY;
          bestSurface = 'wood';
        }
      }
    }

    if (this.hasDock) {
      const dxD = Math.abs(x - this.dockCenter.x);
      const dzD = z - this.dockCenter.z;
      if (dxD <= 2.95 && dzD >= -6.0 && dzD <= 6.0) {
        if (this.dockDeckY <= maxStep && (bestY === null || this.dockDeckY > bestY)) {
          bestY = this.dockDeckY;
          bestSurface = 'wood';
        }
      } else if (dxD <= 1.75 && dzD > 6.0 && dzD <= 8.8) {
        const f = THREE.MathUtils.clamp((dzD - 6.0) / 2.8, 0, 1);
        const rampY = this.dockDeckY - f * 0.65;
        if (rampY <= maxStep && (bestY === null || rampY > bestY)) {
          bestY = rampY;
          bestSurface = 'wood';
        }
      }
    }

    return bestSurface;
  }

  public updateShadowCulling(refX: number, refZ: number): void {
    const dx = this.gatePos.x - refX;
    const dz = this.gatePos.z - refZ;
    const distSq = dx * dx + dz * dz;
    const wantVisible = distSq <= 165.0 * 165.0;
    if (this.gateGroup.visible !== wantVisible) {
      this.gateGroup.visible = wantVisible;
    }
    const allowShadow = wantVisible && distSq <= 38.0 * 38.0;
    if (this.gateGroup.userData._gateShadowOn !== allowShadow) {
      this.gateGroup.userData._gateShadowOn = allowShadow;
      this.gateGroup.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (!m.isMesh) return;
        if (m.userData._baseCastShadow === undefined) {
          m.userData._baseCastShadow = m.castShadow;
        }
        const want = allowShadow && Boolean(m.userData._baseCastShadow);
        if (m.castShadow !== want) m.castShadow = want;
      });
    }
    const cdx = this.cratePos.x - refX;
    const cdz = this.cratePos.z - refZ;
    const wantCrateVis = cdx * cdx + cdz * cdz <= 90.0 * 90.0;
    if (this.crateGroup.visible !== wantCrateVis) {
      this.crateGroup.visible = wantCrateVis;
    }
  }

  public update(delta: number): void {
    const dt = Math.min(delta, 0.05);
    this.simTime += dt;
    if (this.portalRingOuter) {
      this.portalRingOuter.rotation.z += dt * 0.42;
    }
    if (this.portalRingInner) {
      this.portalRingInner.rotation.z -= dt * 0.78;
    }
    if (this.portalCoreMesh) {
      const mat = this.portalCoreMesh.material as THREE.MeshStandardMaterial;
      mat.opacity = 0.36 + Math.sin(this.simTime * 3.1) * 0.08;
      mat.emissiveIntensity = 1.05 + Math.sin(this.simTime * 4.2) * 0.25;
    }
    if (this.portalLight) {
      this.portalLight.intensity = 2.9 + Math.sin(this.simTime * 4.8) * 0.45;
    }
    for (let i = 0; i < this.orbitCubes.length; i++) {
      this.orbitCubes[i].rotation.x += dt * 1.4;
      this.orbitCubes[i].rotation.y += dt * 1.1;
    }
  }

  public dispose(): void {
    this.clearColliders();
    this.clearGroup(this.gateGroup);
    this.clearGroup(this.crateGroup);
    this.clearGroup(this.sanctuaryPropsGroup);
    this.scene.remove(this.root);
    this.ownedMaterials.forEach((m) => m.dispose());
    this.ownedTextures.forEach((t) => t.dispose());
    this.ownedMaterials = [];
    this.ownedTextures = [];
  }
}
