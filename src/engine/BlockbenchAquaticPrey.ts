import * as THREE from 'three';
import { AssetCache } from './AssetCache';
import { bakeStaticGroupToAtlasMesh } from './RigOptimizationUtils';
import { WaterEventSystem } from './WaterEventSystem';
import { AquaticBoundaryAI } from './AquaticBoundaryAI';
import { getActiveRegion } from './PermianCutlerBiome';

export type AquaticPreyKind = 'xiphactinus' | 'enchodus' | 'ammonite' | 'dolichorhynchops';

export type XiphEatPhase = 'none' | 'thrash' | 'swallow';

export interface AquaticPreyEntity {
  id: string;
  kind: AquaticPreyKind;
  name: string;
  root: THREE.Group;
  tailGroup?: THREE.Group;
  jawGroup?: THREE.Group;
  jawCatchSocket?: THREE.Group;
  flipperFL?: THREE.Group;
  flipperFR?: THREE.Group;
  flipperHL?: THREE.Group;
  flipperHR?: THREE.Group;
  tentacles?: THREE.Group[];
  position: THREE.Vector3;
  heading: number;
  pitch: number;
  roll: number;
  speed: number;
  baseDepthBelowSurface: number;
  schoolId: number;
  phase: number;
  fleeTimer: number;
  consumed: boolean;
  /** True while physically held inside a predator's jawCatchSocket (thrashing / swallowing) */
  capturedByPredator: boolean;
  capturedBaseScale: number;
  /** Xiphactinus predatory hunting, thrash-shake (1.4s) & inertial swallow (1.2s) state */
  eatPhase: XiphEatPhase;
  eatTimer: number;
  caughtPreyId: string | null;
  huntCooldown: number;
}

const MIN_PREY_WATER_DEPTH = AquaticBoundaryAI.MIN_WATER_DEPTH; // Strictly underwater (waterDepth >= 1.2m)
const THRASH_DURATION = 1.4;
const SWALLOW_DURATION = 1.2;

/**
 * BlockbenchAquaticPrey.ts
 * 100% Strict Blockbench (THREE.BoxGeometry ONLY + NearestFilter pixel paint)
 * underwater Cretaceous river & sea ecosystem:
 * - Predatory Cretaceous fish (Xiphactinus hunting Enchodus with real jaw-snatch, 1.4s thrash & 1.2s inertial swallow!)
 * - Schooling river fish (Enchodus)
 * - Coiled/shelled Cretaceous ammonites (Placenticeras) with solid inner-whorl cores
 * - Agile small polycotylid plesiosaurs (Dolichorhynchops)
 *
 * Strictly enforces AquaticBoundaryAI (waterDepth >= 1.2m, 3m lookahead shallow steering,
 * entity.y <= waterLevel - 0.35m) AND supports real physical re-parenting into Mosasaurus /
 * Prognathodon / Xiphactinus jawCatchSockets (ZERO instant despawn on catch!).
 */
export class BlockbenchAquaticPreyManager {
  private scene: THREE.Scene;
  private prey: Map<string, AquaticPreyEntity> = new Map();
  private nextId = 1;
  private nextSchoolId = 1;
  private readonly maxPrey = 12;
  private respawnCooldown = 0;

  // Shared strict NearestFilter pixel-paint materials (disposed cleanly via AssetCache)
  private fishBackMat: THREE.MeshStandardMaterial;
  private fishSilverMat: THREE.MeshStandardMaterial;
  private fishFinMat: THREE.MeshStandardMaterial;
  private enchoGreenMat: THREE.MeshStandardMaterial;
  private shellOchreMat: THREE.MeshStandardMaterial;
  private shellStripeMat: THREE.MeshStandardMaterial;
  private tentacleMat: THREE.MeshStandardMaterial;
  private dolichoBackMat: THREE.MeshStandardMaterial;
  private dolichoBellyMat: THREE.MeshStandardMaterial;
  private eyeMat: THREE.MeshStandardMaterial;
  private teethMat: THREE.MeshStandardMaterial;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.fishBackMat = AssetCache.getPixelPaintMaterial('#244c63', 0.42, 0.25);
    this.fishSilverMat = AssetCache.getPixelPaintMaterial('#c4dbe3', 0.35, 0.32);
    this.fishFinMat = AssetCache.getPixelPaintMaterial('#4d7c91', 0.55, 0.12);
    this.enchoGreenMat = AssetCache.getPixelPaintMaterial('#32635c', 0.44, 0.22);
    this.shellOchreMat = AssetCache.getPixelPaintMaterial('#c29558', 0.65, 0.08);
    this.shellStripeMat = AssetCache.getPixelPaintMaterial('#6e4829', 0.72, 0.05);
    this.tentacleMat = AssetCache.getPixelPaintMaterial('#9c4738', 0.75, 0.04);
    this.dolichoBackMat = AssetCache.getPixelPaintMaterial('#2b4a5e', 0.48, 0.16);
    this.dolichoBellyMat = AssetCache.getPixelPaintMaterial('#d6e5eb', 0.55, 0.08);
    this.eyeMat = AssetCache.getPixelPaintMaterial('#f2c14e', 0.2, 0.1);
    this.teethMat = AssetCache.getPixelPaintMaterial('#f5f1e6', 0.3, 0.05);
  }

  public getActivePrey(): AquaticPreyEntity[] {
    const out: AquaticPreyEntity[] = [];
    for (const p of this.prey.values()) {
      if (!p.consumed && !p.capturedByPredator) out.push(p);
    }
    return out;
  }

  public findNearestPrey(x: number, z: number, maxRange: number): AquaticPreyEntity | null {
    let best: AquaticPreyEntity | null = null;
    let bestD = maxRange;
    for (const p of this.prey.values()) {
      if (p.consumed || p.capturedByPredator) continue;
      const d = Math.hypot(p.position.x - x, p.position.z - z);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  public getPreyById(id: string): AquaticPreyEntity | null {
    const p = this.prey.get(id);
    return p && !p.consumed ? p : null;
  }

  /**
   * Re-parents a caught swimming prey mesh directly into a predator's jawCatchSocket
   * instead of deleting it instantly, so it visibly dangles, twitches, and slides down the throat!
   */
  public attachPreyToJawSocket(
    preyId: string,
    socket: THREE.Group,
    predatorRigScale = 1.0,
    waterEvents?: WaterEventSystem,
    playerPos?: THREE.Vector3,
    predatorHeading = 0
  ): boolean {
    const p = this.prey.get(preyId);
    if (!p || p.consumed || p.capturedByPredator) return false;

    // If this prey (e.g., a Xiphactinus) was itself holding a smaller fish, finish that inner fish cleanly
    if (p.caughtPreyId) {
      this.finishSwallowedPrey(p.caughtPreyId);
      p.caughtPreyId = null;
      p.eatPhase = 'none';
    }

    p.capturedByPredator = true;
    const invScale = 1.0 / Math.max(0.25, predatorRigScale);
    // Keep prey realistically proportioned inside the predator's mouth
    p.capturedBaseScale = THREE.MathUtils.clamp(invScale * 0.92, 0.14, 1.0);

    if (p.root.parent) {
      p.root.parent.remove(p.root);
    }
    socket.add(p.root);
    // Orient prey crosswise/angled naturally between the toothed jaws
    p.root.position.set(0, -0.02, 0.04);
    p.root.rotation.set(0.1, Math.PI * 0.45, 0.15);
    p.root.scale.setScalar(p.capturedBaseScale);

    if (waterEvents && playerPos) {
      waterEvents.emitSprayBurst(p.position.x, p.position.z, predatorHeading, 1.35, playerPos);
    }
    return true;
  }

  /**
   * Animates a captured prey mesh inside its predator's jawCatchSocket:
   * - 'thrash' (1.4s): prey dangles & twitches frantically as predator shakes head left/right
   * - 'swallow' (1.2s): prey aligns lengthwise and slides backward into the gullet (localZ shift)
   *   in two distinct inertial gulp steps while scaling down smoothly.
   */
  public updateCapturedPreyInSocket(
    preyId: string,
    phase: 'thrash' | 'swallow',
    progress: number,
    time: number
  ) {
    const p = this.prey.get(preyId);
    if (!p || p.consumed || !p.capturedByPredator) return;

    const t = THREE.MathUtils.clamp(progress, 0, 1);

    if (phase === 'thrash') {
      // Frantic dangling & struggling twitch in jaws during 1.4s head-shake
      const twitch = Math.sin(time * 28.0 + p.phase);
      const dangle = Math.cos(time * 19.0 + p.phase);
      p.root.position.set(
        Math.sin(time * 22.0) * 0.06,
        -0.03 + Math.abs(dangle) * 0.04,
        0.06 + Math.sin(time * 15.0) * 0.04
      );
      p.root.rotation.set(
        0.12 + twitch * 0.32,
        Math.PI * 0.45 + dangle * 0.35,
        0.18 + twitch * 0.48
      );
      p.root.scale.setScalar(p.capturedBaseScale);

      if (p.tailGroup) {
        p.tailGroup.rotation.y = Math.sin(time * 32.0) * 0.72;
      }
      if (p.flipperFL && p.flipperFR) {
        const flail = Math.sin(time * 26.0) * 0.65;
        p.flipperFL.rotation.z = flail;
        p.flipperFR.rotation.z = -flail;
      }
      if (p.tentacles) {
        for (let i = 0; i < p.tentacles.length; i++) {
          p.tentacles[i].rotation.x = Math.sin(time * 24.0 + i * 0.9) * 0.55;
        }
      }
    } else {
      // Inertial Swallowing (1.2s): two distinct jaw-snap gulp steps pulling prey down the throat!
      // Step 1 (0.0 -> 0.48): align head-first & gulp halfway back into pharynx
      // Step 2 (0.48 -> 1.0): second gulp slides prey deep down gullet & vanishes cleanly
      const gulp1 = THREE.MathUtils.smoothstep(t, 0.08, 0.44);
      const gulp2 = THREE.MathUtils.smoothstep(t, 0.52, 0.94);
      const slideProgress = gulp1 * 0.48 + gulp2 * 0.52;

      const localZ = THREE.MathUtils.lerp(0.08, -1.05, slideProgress);
      const localY = THREE.MathUtils.lerp(-0.02, -0.06, slideProgress);
      const alignYaw = THREE.MathUtils.lerp(Math.PI * 0.45, 0.0, Math.min(1, t * 2.4));
      const shrink = THREE.MathUtils.lerp(1.0, 0.14, Math.pow(slideProgress, 1.35));

      p.root.position.set(0, localY, localZ);
      p.root.rotation.set(Math.sin(t * Math.PI * 4) * 0.08, alignYaw, 0);
      p.root.scale.setScalar(p.capturedBaseScale * shrink);

      if (p.tailGroup) {
        p.tailGroup.rotation.y = Math.sin(time * 18.0) * 0.35 * (1 - slideProgress);
      }
    }
  }

  /**
   * Finalizes swallowing once the prey has completely slid down the predator's throat,
   * cleanly detaching and disposing all BoxGeometry buffers.
   */
  public finishSwallowedPrey(preyId: string): boolean {
    const p = this.prey.get(preyId);
    if (!p) return false;
    p.consumed = true;
    this.removePreyMesh(p);
    this.prey.delete(preyId);
    return true;
  }

  /**
   * Backwards-compatible immediate consume helper (only used if a socket isn't available).
   */
  public consumePrey(
    preyId: string,
    predatorHeading: number,
    waterEvents: WaterEventSystem | undefined,
    playerPos: THREE.Vector3
  ): boolean {
    const p = this.prey.get(preyId);
    if (!p || p.consumed) return false;
    if (waterEvents) {
      waterEvents.emitSprayBurst(p.position.x, p.position.z, predatorHeading, 1.15, playerPos);
    }
    return this.finishSwallowedPrey(preyId);
  }

  /**
   * Seed initial underwater schools along the deep Red Deer River centerline
   * so the river immediately teems with Cretaceous fish, ammonites, and small plesiosaurs.
   */
  public seedInitialSchools() {
    const activeRegion = getActiveRegion();
    if (activeRegion === 'kem_kem') {
      this.spawnSchoolNear(-510, 710, 'xiphactinus', 4);
      this.spawnSchoolNear(-120, 420, 'enchodus', 5);
      this.spawnSchoolNear(185, 110, 'enchodus', 5);
      this.spawnSchoolNear(860, 540, 'xiphactinus', 4);
      this.spawnSchoolNear(1360, 860, 'enchodus', 5);
      return;
    }
    if (activeRegion === 'pleistocene_ice_age') {
      this.spawnSchoolNear(-165, 195, 'enchodus', 4);
      this.spawnSchoolNear(185, 135, 'enchodus', 4);
      this.spawnSchoolNear(-480, 165, 'enchodus', 3);
      return;
    }
    if (activeRegion === 'cutler_permian' || activeRegion === 'rio_do_rasto_brazil') {
      this.spawnSchoolNear(-28, -48, 'enchodus', 4);
      this.spawnSchoolNear(62, 34, 'enchodus', 4);
      this.spawnSchoolNear(-105, 118, 'enchodus', 4);
      return;
    }
    if (activeRegion === 'lost_basin') {
      this.spawnSchoolNear(-145, -325, 'xiphactinus', 3);
      this.spawnSchoolNear(42, -175, 'enchodus', 5);
      this.spawnSchoolNear(215, 118, 'enchodus', 4);
      this.spawnSchoolNear(-194, -160, 'ammonite', 3);
      this.spawnSchoolNear(282, 145, 'dolichorhynchops', 2);
      return;
    }
    if (
      activeRegion === 'eromanga_winton' ||
      activeRegion === 'ediacaran_nilpena' ||
      activeRegion === 'triassic_hawkesbury'
    ) {
      // Eromanga Inland Sea, Ediacaran Nilpena (~555 Ma, strictly ZERO fish), and Triassic Hawkesbury
      // (uses native Gosfordia & Brookvalia via SmartSpawner) skip generic Cretaceous Enchodus/Xiphactinus prey!
      return;
    }
    // Standalone 1:1 Paleo-DEM worlds (coastal bays, lagoons, river basins)
    const isMarine =
      activeRegion === 'pisco_coast' ||
      activeRegion === 'fayum_coast' ||
      activeRegion === 'tremp_basin' ||
      activeRegion === 'clearwater_coast' ||
      activeRegion === 'solnhofen_lagoons' ||
      activeRegion === 'aguja_bayou' ||
      activeRegion === 'wa_gingin_miria' ||
      activeRegion === 'tasman_rift_92ma' ||
      activeRegion === 'antarctica_james_ross' ||
      activeRegion === 'north_panthalassa_beringia';
    this.spawnSchoolNear(0, 0, 'enchodus', 5);
    this.spawnSchoolNear(140, 120, isMarine ? 'xiphactinus' : 'enchodus', 4);
    this.spawnSchoolNear(-180, -140, 'enchodus', 4);
    if (activeRegion === 'solomon_islands') {
      this.spawnSchoolNear(45, -35, 'enchodus', 5);
      this.spawnSchoolNear(-90, 65, 'ammonite', 4);
      this.spawnSchoolNear(180, 140, 'enchodus', 4);
      this.spawnSchoolNear(-650, 520, 'ammonite', 3);
      this.spawnSchoolNear(610, 480, 'enchodus', 4);
      return;
    }
    if (
      activeRegion === 'solnhofen_lagoons' ||
      activeRegion === 'clearwater_coast' ||
      activeRegion === 'wa_gingin_miria' ||
      activeRegion === 'tasman_rift_92ma' ||
      activeRegion === 'antarctica_james_ross'
    ) {
      this.spawnSchoolNear(95, -110, 'ammonite', 3);
      if (activeRegion === 'wa_gingin_miria' || activeRegion === 'tasman_rift_92ma') {
        this.spawnSchoolNear(460, 320, 'ammonite', 4);
      }
    }
  }

  private spawnSchoolNear(nearX: number, nearZ: number, kind: AquaticPreyKind, count: number) {
    const anchor = AquaticBoundaryAI.findStrictDeepWaterPoint(nearX, nearZ, 65, 1.4, 2.2);
    if (!anchor) return;

    const schoolId = this.nextSchoolId++;
    const baseHeading = Math.random() * Math.PI * 2;
    const waterLevel = AquaticBoundaryAI.getEffectiveWaterLevel();

    for (let i = 0; i < count; i++) {
      if (this.prey.size >= this.maxPrey) break;
      const ox = (Math.random() - 0.5) * 6.5;
      const oz = (Math.random() - 0.5) * 6.5;
      const px = anchor.x + ox;
      const pz = anchor.z + oz;
      if (!AquaticBoundaryAI.isValidDeepSpawn(px, pz, 1.35, 1.8)) continue;

      const bedY = AquaticBoundaryAI.getBedHeight(px, pz);
      const depth = waterLevel - bedY;
      if (depth < MIN_PREY_WATER_DEPTH) continue;

      const built = this.buildPreyRig(kind);
      const baseDepthBelowSurface =
        kind === 'ammonite'
          ? Math.min(Math.max(0.85, depth - 0.52), 1.35 + Math.random() * 0.55)
          : Math.min(Math.max(0.55, depth - 0.45), 0.78 + Math.random() * 0.75);
      const topMargin = kind === 'ammonite' ? 0.65 : 0.42;
      const y = AquaticBoundaryAI.clampUnderwaterY(
        waterLevel - baseDepthBelowSurface,
        px,
        pz,
        0.38,
        topMargin
      );

      built.root.rotation.order = 'YXZ';
      built.root.position.set(px, y, pz);
      built.root.rotation.y = baseHeading;
      this.scene.add(built.root);

      const id = `prey_${this.nextId++}`;
      const entity: AquaticPreyEntity = {
        id,
        kind,
        name:
          kind === 'xiphactinus'
            ? 'Xiphactinus'
            : kind === 'enchodus'
              ? 'Enchodus'
              : kind === 'ammonite'
                ? 'Placenticeras Ammonite'
                : 'Dolichorhynchops',
        root: built.root,
        tailGroup: built.tailGroup,
        jawGroup: built.jawGroup,
        jawCatchSocket: built.jawCatchSocket,
        flipperFL: built.flipperFL,
        flipperFR: built.flipperFR,
        flipperHL: built.flipperHL,
        flipperHR: built.flipperHR,
        tentacles: built.tentacles,
        position: new THREE.Vector3(px, y, pz),
        heading: baseHeading + (Math.random() - 0.5) * 0.4,
        pitch: 0,
        roll: 0,
        speed: kind === 'ammonite' ? 1.15 : kind === 'dolichorhynchops' ? 3.2 : kind === 'xiphactinus' ? 3.1 : 2.5,
        baseDepthBelowSurface,
        schoolId,
        phase: Math.random() * Math.PI * 2,
        fleeTimer: 0,
        consumed: false,
        capturedByPredator: false,
        capturedBaseScale: 1.0,
        eatPhase: 'none',
        eatTimer: 0,
        caughtPreyId: null,
        huntCooldown: 3.0 + Math.random() * 5.0,
      };
      this.prey.set(id, entity);
    }
  }

  private addBox(
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    pos: [number, number, number],
    rot: [number, number, number],
    mat: THREE.Material
  ) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(pos[0], pos[1], pos[2]);
    m.rotation.set(rot[0], rot[1], rot[2]);
    parent.add(m);
    return m;
  }

  private buildPreyRig(kind: AquaticPreyKind): {
    root: THREE.Group;
    tailGroup?: THREE.Group;
    jawGroup?: THREE.Group;
    jawCatchSocket?: THREE.Group;
    flipperFL?: THREE.Group;
    flipperFR?: THREE.Group;
    flipperHL?: THREE.Group;
    flipperHR?: THREE.Group;
    tentacles?: THREE.Group[];
  } {
    const root = new THREE.Group();
    root.name = `AquaticPrey_${kind}`;

    if (kind === 'xiphactinus' || kind === 'enchodus') {
      // Strict Blockbench Cretaceous Predatory Fish (BoxGeometry ONLY)
      const isXiph = kind === 'xiphactinus';
      const scale = isXiph ? 1.35 : 0.68;
      const backMat = isXiph ? this.fishBackMat : this.enchoGreenMat;

      // Sleek silvery body + dark dorsal countershading
      this.addBox(root, 0.28 * scale, 0.38 * scale, 1.18 * scale, [0, 0, 0], [0, 0, 0], this.fishSilverMat);
      this.addBox(root, 0.24 * scale, 0.16 * scale, 1.14 * scale, [0, 0.16 * scale, 0], [0, 0, 0], backMat);
      // Upper bulldog skull + fang teeth on Xiphactinus
      this.addBox(root, 0.24 * scale, 0.24 * scale, 0.44 * scale, [0, 0.05 * scale, 0.72 * scale], [0.04, 0, 0], backMat);
      if (isXiph) {
        for (const s of [-1, 1]) {
          for (let t = 0; t < 3; t++) {
            this.addBox(
              root,
              0.025 * scale,
              0.07 * scale,
              0.025 * scale,
              [s * 0.09 * scale, -0.08 * scale, (0.68 + t * 0.10) * scale],
              [0, 0, 0],
              this.teethMat
            );
          }
        }
      }

      // Articulated bulldog lower jaw group + jawCatchSocket inside mouth!
      const jawGroup = new THREE.Group();
      jawGroup.position.set(0, -0.09 * scale, 0.56 * scale);
      root.add(jawGroup);
      this.addBox(jawGroup, 0.22 * scale, 0.13 * scale, 0.38 * scale, [0, -0.03 * scale, 0.20 * scale], [-0.14, 0, 0], this.fishSilverMat);
      if (isXiph) {
        for (const s of [-1, 1]) {
          for (let t = 0; t < 3; t++) {
            this.addBox(
              jawGroup,
              0.025 * scale,
              0.065 * scale,
              0.025 * scale,
              [s * 0.085 * scale, 0.04 * scale, (0.12 + t * 0.10) * scale],
              [0, 0, 0],
              this.teethMat
            );
          }
        }
      }

      const jawCatchSocket = new THREE.Group();
      jawCatchSocket.name = 'jawCatchSocket';
      jawCatchSocket.position.set(0, -0.03 * scale, 0.88 * scale);
      root.add(jawCatchSocket);

      for (const s of [-1, 1]) {
        this.addBox(root, 0.05 * scale, 0.08 * scale, 0.08 * scale, [s * 0.12 * scale, 0.08 * scale, 0.74 * scale], [0, 0, 0], this.eyeMat);
        // Pectoral fins
        this.addBox(root, 0.32 * scale, 0.04 * scale, 0.18 * scale, [s * 0.24 * scale, -0.10 * scale, 0.28 * scale], [0, -s * 0.35, -s * 0.25], this.fishFinMat);
      }
      // Dorsal fin
      this.addBox(root, 0.05 * scale, 0.24 * scale, 0.30 * scale, [0, 0.30 * scale, -0.22 * scale], [-0.24, 0, 0], this.fishFinMat);

      // Articulated forked tail fin
      const tailGroup = new THREE.Group();
      tailGroup.position.set(0, 0, -0.58 * scale);
      root.add(tailGroup);
      this.addBox(tailGroup, 0.16 * scale, 0.24 * scale, 0.42 * scale, [0, 0, -0.18 * scale], [0, 0, 0], backMat);
      this.addBox(tailGroup, 0.05 * scale, 0.38 * scale, 0.22 * scale, [0, 0.18 * scale, -0.46 * scale], [-0.42, 0, 0], this.fishFinMat);
      this.addBox(tailGroup, 0.05 * scale, 0.36 * scale, 0.22 * scale, [0, -0.18 * scale, -0.46 * scale], [0.42, 0, 0], this.fishFinMat);

      bakeStaticGroupToAtlasMesh(`prey_${kind}_jaw`, jawGroup, {
        forceCastShadow: false,
        namePrefix: 'PreyJaw',
      });
      bakeStaticGroupToAtlasMesh(`prey_${kind}_tail`, tailGroup, {
        forceCastShadow: false,
        namePrefix: 'PreyTail',
      });
      bakeStaticGroupToAtlasMesh(`prey_${kind}_body`, root, {
        skipObjects: new Set<THREE.Object3D>([jawGroup, tailGroup, jawCatchSocket]),
        forceCastShadow: false,
        namePrefix: 'PreyBody',
      });
      return { root, tailGroup, jawGroup, jawCatchSocket };
    }

    if (kind === 'ammonite') {
      // Strict Blockbench Coiled Cretaceous Ammonite (stepped spiral cuboids + solid inner-whorl core + tentacles)
      const shell = new THREE.Group();
      root.add(shell);
      // Outer coiled whorl built from 8 stepped angled cuboids in banded ochre/amber
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        const r = 0.25 + (i / 8) * 0.13;
        const thick = 0.16 + (i / 8) * 0.11;
        this.addBox(
          shell,
          thick * 0.88,
          thick,
          0.25,
          [0, Math.sin(ang) * r, Math.cos(ang) * r],
          [ang, 0, 0],
          i % 2 === 0 ? this.shellOchreMat : this.shellStripeMat
        );
      }
      // Solid central inner-whorl core cuboids (eliminates any hollow donut gap in the center!)
      this.addBox(shell, 0.21, 0.56, 0.56, [0, 0, 0], [0, 0, 0], this.shellOchreMat);
      this.addBox(shell, 0.23, 0.48, 0.48, [0, 0, 0], [Math.PI * 0.25, 0, 0], this.shellStripeMat);
      this.addBox(shell, 0.25, 0.28, 0.28, [0, 0, 0], [0, 0, 0], this.shellOchreMat);
      this.addBox(shell, 0.27, 0.14, 0.14, [0, 0, 0], [Math.PI * 0.25, 0, 0], this.shellStripeMat);
      // Soft cephalopod hood + pixel eyes protruding from aperture
      this.addBox(root, 0.22, 0.20, 0.26, [0, -0.06, 0.42], [0, 0, 0], this.tentacleMat);
      for (const s of [-1, 1]) {
        this.addBox(root, 0.05, 0.07, 0.07, [s * 0.11, 0.01, 0.46], [0, 0, 0], this.eyeMat);
      }

      const tentacles: THREE.Group[] = [];
      for (let cluster = 0; cluster < 2; cluster++) {
        const tg = new THREE.Group();
        tg.position.set(0, -0.08, 0.52);
        for (let k = 0; k < 3; k++) {
          const t = cluster * 3 + k;
          const ang = (t / 6) * Math.PI * 2;
          this.addBox(
            tg,
            0.045,
            0.045,
            0.36,
            [Math.cos(ang) * 0.07, Math.sin(ang) * 0.06, 0.18],
            [0, 0, 0],
            this.tentacleMat
          );
        }
        bakeStaticGroupToAtlasMesh(`prey_ammo_tent_${cluster}`, tg, {
          forceCastShadow: false,
          namePrefix: 'PreyTentacle',
        });
        root.add(tg);
        tentacles.push(tg);
      }

      bakeStaticGroupToAtlasMesh('prey_ammonite_shell', root, {
        skipObjects: new Set<THREE.Object3D>(tentacles),
        forceCastShadow: false,
        namePrefix: 'PreyAmmonite',
      });
      return { root, tentacles };
    }

    // Dolichorhynchops / Small Polycotylid Plesiosaur (3.1m nimble sea reptile — 100% BoxGeometry!)
    this.addBox(root, 0.68, 0.46, 1.25, [0, 0, 0], [0, 0, 0], this.dolichoBackMat);
    this.addBox(root, 0.54, 0.16, 1.18, [0, -0.20, 0], [0, 0, 0], this.dolichoBellyMat);
    // Agile short neck & slender toothed snout
    this.addBox(root, 0.32, 0.28, 0.62, [0, 0.08, 0.84], [-0.14, 0, 0], this.dolichoBackMat);
    this.addBox(root, 0.24, 0.20, 0.58, [0, 0.14, 1.34], [0.06, 0, 0], this.dolichoBackMat);
    this.addBox(root, 0.18, 0.08, 0.50, [0, 0.03, 1.32], [0, 0, 0], this.dolichoBellyMat);
    for (const s of [-1, 1]) {
      this.addBox(root, 0.05, 0.07, 0.07, [s * 0.12, 0.19, 1.18], [0, 0, 0], this.eyeMat);
    }

    const makeFlipper = (side: -1 | 1, zPos: number, len: number) => {
      const f = new THREE.Group();
      f.position.set(side * 0.32, -0.10, zPos);
      this.addBox(f, len, 0.06, 0.28, [side * len * 0.48, 0, -0.06], [0, -side * 0.28, 0], this.dolichoBackMat);
      this.addBox(f, len * 0.65, 0.04, 0.18, [side * len * 0.85, 0, -0.14], [0, -side * 0.38, 0], this.dolichoBellyMat);
      bakeStaticGroupToAtlasMesh(`prey_dolicho_flip_${side}_${zPos > 0 ? 'f' : 'h'}`, f, {
        forceCastShadow: false,
        namePrefix: 'PreyFlipper',
      });
      root.add(f);
      return f;
    };

    const flipperFL = makeFlipper(-1, 0.36, 0.78);
    const flipperFR = makeFlipper(1, 0.36, 0.78);
    const flipperHL = makeFlipper(-1, -0.34, 0.72);
    const flipperHR = makeFlipper(1, -0.34, 0.72);

    const tailGroup = new THREE.Group();
    tailGroup.position.set(0, 0, -0.60);
    root.add(tailGroup);
    this.addBox(tailGroup, 0.26, 0.22, 0.52, [0, 0, -0.24], [0, 0, 0], this.dolichoBackMat);
    this.addBox(tailGroup, 0.08, 0.28, 0.32, [0, 0.04, -0.58], [0, 0, 0], this.fishFinMat);
    bakeStaticGroupToAtlasMesh('prey_dolicho_tail', tailGroup, {
      forceCastShadow: false,
      namePrefix: 'PreyTail',
    });
    bakeStaticGroupToAtlasMesh('prey_dolicho_body', root, {
      skipObjects: new Set<THREE.Object3D>([tailGroup, flipperFL, flipperFR, flipperHL, flipperHR]),
      forceCastShadow: false,
      namePrefix: 'PreyDolicho',
    });

    return { root, tailGroup, flipperFL, flipperFR, flipperHL, flipperHR };
  }

  public update(
    delta: number,
    playerPos: THREE.Vector3,
    predatorPositions: { x: number; z: number }[],
    waterEvents?: WaterEventSystem
  ) {
    const dt = Math.min(delta, 0.05);
    const nowSec = performance.now() * 0.001;
    const waterLevel = AquaticBoundaryAI.getEffectiveWaterLevel();

    // 1. Update swimming, Xiphactinus jaw-snatch/thrash/swallow, depth bounds (>= 1.2m) & animations
    for (const [id, p] of this.prey.entries()) {
      if (p.consumed || p.capturedByPredator) continue;

      const distToPlayer = Math.hypot(p.position.x - playerPos.x, p.position.z - playerPos.z);
      if (distToPlayer > 270) {
        if (p.caughtPreyId) {
          this.finishSwallowedPrey(p.caughtPreyId);
          p.caughtPreyId = null;
        }
        this.removePreyMesh(p);
        this.prey.delete(id);
        continue;
      }

      // Distance-cull small underwater prey beyond 60m (75m for larger predators)
      const visDist = p.kind === 'enchodus' || p.kind === 'ammonite' ? 60 : 75;
      p.root.visible = distToPlayer <= visDist;

      if (p.huntCooldown > 0) p.huntCooldown = Math.max(0, p.huntCooldown - dt);

      // --- Xiphactinus Thrash & Shake (1.4s) + Inertial Swallowing (1.2s) Sequence ---
      if (p.kind === 'xiphactinus' && p.eatPhase !== 'none') {
        p.eatTimer -= dt;
        p.phase += dt * 16.0;

        if (p.eatPhase === 'thrash') {
          const progress = 1.0 - Math.max(0, p.eatTimer) / THRASH_DURATION;
          // Violent left-right head shake in water spray while caught fish twitches in jaws
          const shakeYaw = Math.sin(nowSec * 24.0) * 0.34;
          const shakeRoll = Math.cos(nowSec * 24.0) * 0.24;
          p.pitch = THREE.MathUtils.damp(p.pitch, -0.10, 8.0, dt);
          p.roll = THREE.MathUtils.damp(p.roll, shakeRoll, 16.0, dt);

          // Hold just beneath surface so thrashing spray is clearly visible
          const thrashY = AquaticBoundaryAI.clampUnderwaterY(waterLevel - 0.42, p.position.x, p.position.z, 0.35, 0.36);
          p.position.y = THREE.MathUtils.damp(p.position.y, thrashY, 7.0, dt);
          p.root.position.copy(p.position);
          p.root.rotation.set(p.pitch, p.heading + shakeYaw, p.roll);

          if (p.jawGroup) p.jawGroup.rotation.x = 0.28;
          if (p.tailGroup) p.tailGroup.rotation.y = Math.sin(nowSec * 26.0) * 0.62;
          if (p.caughtPreyId) {
            this.updateCapturedPreyInSocket(p.caughtPreyId, 'thrash', progress, nowSec);
          }

          if (waterEvents && Math.random() < dt * 5.0) {
            waterEvents.emitSprayBurst(p.position.x, p.position.z, p.heading + shakeYaw, 0.85, playerPos);
          }

          if (p.eatTimer <= 0) {
            p.eatPhase = 'swallow';
            p.eatTimer = SWALLOW_DURATION;
          }
          continue;
        } else if (p.eatPhase === 'swallow') {
          const progress = 1.0 - Math.max(0, p.eatTimer) / SWALLOW_DURATION;
          // Surface slightly & tilt snout upward 25° (-0.436 rad) while snapping jaws twice to gulp prey down throat!
          const tiltUp = -0.436 * Math.sin(Math.min(1, progress * 1.15) * Math.PI * 0.85);
          p.pitch = THREE.MathUtils.damp(p.pitch, tiltUp, 9.0, dt);
          p.roll = THREE.MathUtils.damp(p.roll, 0, 9.0, dt);

          const swallowY = AquaticBoundaryAI.clampUnderwaterY(waterLevel - 0.36, p.position.x, p.position.z, 0.35, 0.35);
          p.position.y = THREE.MathUtils.damp(p.position.y, swallowY, 7.5, dt);
          p.root.position.copy(p.position);
          p.root.rotation.set(p.pitch, p.heading, p.roll);

          // Two distinct inertial-feeding jaw-open & snap cycles
          const snapPulse = Math.max(0, Math.sin(progress * Math.PI * 4.0));
          if (p.jawGroup) p.jawGroup.rotation.x = 0.10 + snapPulse * 0.56;
          if (p.tailGroup) p.tailGroup.rotation.y = Math.sin(nowSec * 9.0) * 0.28;
          if (p.caughtPreyId) {
            this.updateCapturedPreyInSocket(p.caughtPreyId, 'swallow', progress, nowSec);
          }

          if (p.eatTimer <= 0) {
            if (p.caughtPreyId) {
              this.finishSwallowedPrey(p.caughtPreyId);
              p.caughtPreyId = null;
            }
            p.eatPhase = 'none';
            p.huntCooldown = 14.0 + Math.random() * 8.0;
            if (waterEvents) {
              waterEvents.emitVWake(p.position.x, p.position.z, p.heading, 0.9);
            }
          }
          continue;
        }
      }

      p.phase += dt * (p.fleeTimer > 0 ? 11.0 : 5.2);
      if (p.fleeTimer > 0) p.fleeTimer = Math.max(0, p.fleeTimer - dt);

      // Check if a Mosasaurus / Prognathodon is closing in -> scatter & flee!
      let fleeingFromPred = false;
      for (let i = 0; i < predatorPositions.length; i++) {
        const pred = predatorPositions[i];
        const dx = p.position.x - pred.x;
        const dz = p.position.z - pred.z;
        const d = Math.hypot(dx, dz);
        if (d < 14.0 && d > 0.1) {
          const awayHeading = Math.atan2(dx, dz);
          let diff = awayHeading - p.heading;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          p.heading += diff * Math.min(1, dt * 5.0);
          p.fleeTimer = 2.0;
          fleeingFromPred = true;
          break;
        }
      }

      // Xiphactinus actively hunts smaller Enchodus fish in deep water!
      let huntingSmallFish = false;
      if (!fleeingFromPred && p.kind === 'xiphactinus' && p.huntCooldown <= 0 && p.jawCatchSocket) {
        let nearestFish: AquaticPreyEntity | null = null;
        let bestD = 16.0;
        for (const other of this.prey.values()) {
          if (other.id === p.id || other.consumed || other.capturedByPredator || other.kind !== 'enchodus') continue;
          const d = Math.hypot(other.position.x - p.position.x, other.position.z - p.position.z);
          if (d < bestD) {
            bestD = d;
            nearestFish = other;
          }
        }
        if (nearestFish) {
          huntingSmallFish = true;
          const aimHeading = Math.atan2(nearestFish.position.x - p.position.x, nearestFish.position.z - p.position.z);
          let diff = aimHeading - p.heading;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          p.heading += diff * Math.min(1, dt * 5.5);

          if (p.jawGroup) {
            p.jawGroup.rotation.x = bestD < 3.5 ? 0.44 : 0.18;
          }

          if (bestD < 1.75) {
            // Physical Jaw-Snatch! Re-parent Enchodus right into Xiphactinus's jawCatchSocket!
            const attached = this.attachPreyToJawSocket(
              nearestFish.id,
              p.jawCatchSocket,
              1.0,
              waterEvents,
              playerPos,
              p.heading
            );
            if (attached) {
              p.caughtPreyId = nearestFish.id;
              p.eatPhase = 'thrash';
              p.eatTimer = THRASH_DURATION;
              continue;
            }
          }
        }
      }

      if (!fleeingFromPred && !huntingSmallFish) {
        p.heading += Math.sin(p.phase * 0.25 + p.schoolId * 1.7) * dt * 0.55;
        if (p.jawGroup) {
          p.jawGroup.rotation.x = THREE.MathUtils.damp(p.jawGroup.rotation.x, 0.04, 6.0, dt);
        }
      }

      // Probe 3m ahead along swim vector via AquaticBoundaryAI:
      // Steer sharply back into deeper river channel BEFORE touching shallow sand (< 1.0m ahead or < 1.2m current)!
      const boundary = AquaticBoundaryAI.evaluateBoundary(
        p.position.x,
        p.position.z,
        p.heading,
        AquaticBoundaryAI.LOOKAHEAD_PROBE_DIST,
        MIN_PREY_WATER_DEPTH,
        AquaticBoundaryAI.LOOKAHEAD_MIN_DEPTH
      );

      if (boundary.needsSteer) {
        let diff = boundary.safeHeading - p.heading;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const turnGain = boundary.isTooShallow ? 12.0 : 7.5;
        p.heading += diff * Math.min(1, dt * turnGain);
      }

      const curSpeed =
        p.speed * (p.fleeTimer > 0 ? 1.85 : huntingSmallFish ? 1.55 : boundary.isTooShallow ? 1.45 : 1.0);
      const nextX = p.position.x + Math.sin(p.heading) * curSpeed * dt;
      const nextZ = p.position.z + Math.cos(p.heading) * curSpeed * dt;

      if (AquaticBoundaryAI.isStepAllowed(p.position.x, p.position.z, nextX, nextZ, MIN_PREY_WATER_DEPTH)) {
        p.position.x = nextX;
        p.position.z = nextZ;
      } else {
        const recSpeed = Math.max(curSpeed, 2.2);
        const rx = p.position.x + boundary.deepDirX * recSpeed * dt;
        const rz = p.position.z + boundary.deepDirZ * recSpeed * dt;
        if (AquaticBoundaryAI.isStepAllowed(p.position.x, p.position.z, rx, rz, MIN_PREY_WATER_DEPTH)) {
          p.position.x = rx;
          p.position.z = rz;
        }
        p.heading = boundary.safeHeading;
      }

      const topMargin = p.kind === 'ammonite' ? 0.62 : 0.42;
      const rawTargetY = waterLevel - p.baseDepthBelowSurface + Math.sin(p.phase * 0.45) * 0.14;
      const targetY = AquaticBoundaryAI.clampUnderwaterY(
        rawTargetY,
        p.position.x,
        p.position.z,
        0.36,
        topMargin
      );
      p.position.y = THREE.MathUtils.damp(p.position.y, targetY, 6.0, dt);
      p.position.y = AquaticBoundaryAI.clampUnderwaterY(
        p.position.y,
        p.position.x,
        p.position.z,
        0.32,
        topMargin
      );

      p.pitch = THREE.MathUtils.damp(p.pitch, 0, 6.0, dt);
      p.roll = THREE.MathUtils.damp(p.roll, 0, 6.0, dt);

      p.root.position.copy(p.position);
      p.root.rotation.set(p.pitch, p.heading, p.roll);

      // Animate Blockbench fins, tails & tentacles
      if (p.tailGroup) {
        p.tailGroup.rotation.y = Math.sin(p.phase) * (p.fleeTimer > 0 || huntingSmallFish ? 0.52 : 0.30);
      }
      if (p.flipperFL && p.flipperFR) {
        const stroke = Math.cos(p.phase * 0.85) * 0.42;
        p.flipperFL.rotation.z = stroke;
        p.flipperFR.rotation.z = -stroke;
      }
      if (p.flipperHL && p.flipperHR) {
        const strokeH = Math.cos(p.phase * 0.85 - 1.1) * 0.32;
        p.flipperHL.rotation.z = strokeH;
        p.flipperHR.rotation.z = -strokeH;
      }
      if (p.tentacles) {
        for (let t = 0; t < p.tentacles.length; t++) {
          p.tentacles[t].rotation.x = Math.sin(p.phase * 0.9 + t * 0.8) * 0.28;
        }
      }
    }

    // 2. Keep deep river channel populated with prey schools as the explorer moves along the valley
    this.respawnCooldown -= dt;
    if (this.respawnCooldown <= 0 && this.prey.size < this.maxPrey - 3) {
      this.respawnCooldown = 4.5;
      const reg = getActiveRegion();
      if (reg === 'eromanga_winton' || reg === 'ediacaran_nilpena' || reg === 'triassic_hawkesbury') return;
      const kinds: AquaticPreyKind[] = reg === 'lost_basin'
        ? ['xiphactinus', 'enchodus', 'ammonite', 'dolichorhynchops']
        : reg === 'solomon_islands'
          ? ['enchodus', 'ammonite']
          : ['enchodus'];
      const chosen = kinds[Math.floor(Math.random() * kinds.length)];
      const ang = Math.random() * Math.PI * 2;
      const dist = 28 + Math.random() * 85;
      this.spawnSchoolNear(
        playerPos.x + Math.cos(ang) * dist,
        playerPos.z + Math.sin(ang) * dist,
        chosen,
        chosen === 'dolichorhynchops' ? 2 : 3
      );
    }
  }

  private removePreyMesh(p: AquaticPreyEntity) {
    if (p.root.parent) {
      p.root.parent.remove(p.root);
    } else {
      this.scene.remove(p.root);
    }
    p.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        (obj as THREE.Mesh).geometry.dispose();
      }
    });
  }

  public dispose() {
    for (const p of this.prey.values()) {
      this.removePreyMesh(p);
    }
    this.prey.clear();
  }
}
