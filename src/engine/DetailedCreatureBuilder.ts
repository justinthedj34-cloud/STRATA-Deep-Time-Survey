import * as THREE from 'three';
import { Species } from '../types/paleo';
import { AssetCache } from './AssetCache';
import {
  bakeCreatureRigToSkinnedMesh,
  cacheSpeciesRigTemplate,
  CachedBoneSpec,
  getCachedSpeciesRigTemplate,
  getSharedUnitContactShadowGeo,
} from './RigOptimizationUtils';

export interface RigNode {
  name: string;
  mesh: THREE.Mesh;
  group: THREE.Group;
  initialRotation: THREE.Euler;
  initialPosition: THREE.Vector3;
  children: RigNode[];
}

export interface CreatureRig {
  rootGroup: THREE.Group;
  bones: Map<string, RigNode>;
  species: Species;
  contactShadow: THREE.Mesh;
  scaleFactor: number;
  jawCatchSocket?: THREE.Group;
  sailMaterial?: THREE.MeshStandardMaterial;
  skinnedMeshes?: THREE.SkinnedMesh[];
  baseCastShadow?: boolean;
}

const DUMMY_RIG_NODE_MESH = new THREE.Mesh();

interface LegDims {
  thighW: number;
  thighH: number;
  thighD: number;
  shinW: number;
  shinH: number;
  shinD: number;
  ankleW: number;
  ankleH: number;
  ankleD: number;
  footW: number;
  footH: number;
  footD: number;
  clawLen: number;
  hasDewclaw?: boolean;
  isPillar?: boolean;
  hasHooves?: boolean;
}

/**
 * DetailedCreatureBuilder.ts
 * STRICT Blockbench-style cuboid modeling engine (THREE.BoxGeometry ONLY).
 * ZERO SphereGeometry, ZERO CapsuleGeometry, ZERO CylinderGeometry, ZERO ConeGeometry,
 * ZERO LatheGeometry, ZERO ExtrudeGeometry anywhere on any creature.
 * Every species is assembled from 45-95+ finely angled, stepped cuboids with
 * articulated multi-segment spines, S-curved necks, 5-segment tapering tails,
 * 4-segment digitigrade legs with clawed toes, multi-cube skulls with pixel-grid eyes
 * and tooth cubes, and bespoke paleontological attachments.
 */
export class DetailedCreatureBuilder {
  // =========================================================================
  // CORE STRICT-CUBOID BLOCKBENCH PRIMITIVES (BoxGeometry ONLY)
  // =========================================================================

  private static addBox(
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    pos: [number, number, number],
    rot: [number, number, number],
    mat: THREE.Material
  ): THREE.Mesh {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.rotation.set(rot[0], rot[1], rot[2]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  private static makeBone(
    bones: Map<string, RigNode>,
    name: string,
    parent: THREE.Object3D,
    pos: [number, number, number],
    rot: [number, number, number] = [0, 0, 0],
    primaryMesh?: THREE.Mesh
  ): THREE.Group {
    // Instantiate as a true THREE.Bone so the entire cuboid rig bakes cleanly into 1 SkinnedMesh draw call!
    const bone = new THREE.Bone();
    const group = bone as unknown as THREE.Group;
    group.name = name;
    group.position.set(pos[0], pos[1], pos[2]);
    group.rotation.set(rot[0], rot[1], rot[2]);
    parent.add(group);

    const placeholderMesh = primaryMesh || new THREE.Mesh();
    bones.set(name, {
      name,
      mesh: placeholderMesh,
      group,
      initialRotation: group.rotation.clone(),
      initialPosition: group.position.clone(),
      children: [],
    });
    return group;
  }

  /**
   * Stepped curved Blockbench horn / spike built from 3-4 tapered angled cuboids
   */
  private static addSteppedHorn(
    parent: THREE.Object3D,
    length: number,
    baseWidth: number,
    pos: [number, number, number],
    rot: [number, number, number],
    curvePitchPerSeg: number,
    mat: THREE.Material,
    segments = 3
  ): void {
    const root = new THREE.Group();
    root.position.set(pos[0], pos[1], pos[2]);
    root.rotation.set(rot[0], rot[1], rot[2]);
    parent.add(root);

    let currParent: THREE.Object3D = root;
    const segLen = length / segments;
    for (let i = 0; i < segments; i++) {
      const t = i / segments;
      const w = baseWidth * (1 - t * 0.66);
      const segGroup = new THREE.Group();
      if (i > 0) {
        segGroup.position.set(0, segLen * 0.92, 0);
        segGroup.rotation.x = curvePitchPerSeg;
      }
      currParent.add(segGroup);
      this.addBox(segGroup, w, segLen * 1.05, w, [0, segLen * 0.5, 0], [0, 0, 0], mat);
      currParent = segGroup;
    }
  }

  /**
   * Recessed orbital socket cubes + crisp pixel-grid eye cubes + angular brow ridge cubes
   */
  private static addPixelEyes(
    headGroup: THREE.Object3D,
    halfW: number,
    y: number,
    z: number,
    eyeSize: number,
    eyeMat: THREE.Material,
    browMat: THREE.Material,
    socketMat: THREE.Material,
    banditMask = false
  ): void {
    for (const side of [-1, 1]) {
      // Optional dark orbital "bandit mask" stripe concealing eye glare in open sunlit floodplains
      if (banditMask) {
        this.addBox(
          headGroup,
          eyeSize * 0.34,
          eyeSize * 1.15,
          eyeSize * 3.1,
          [side * (halfW - eyeSize * 0.04), y, z - eyeSize * 0.12],
          [0.04, 0, 0],
          socketMat
        );
      }
      // Recessed dark socket rim cube
      this.addBox(
        headGroup,
        eyeSize * 0.45,
        eyeSize * 1.32,
        eyeSize * 1.38,
        [side * (halfW - eyeSize * 0.08), y, z],
        [0, 0, 0],
        socketMat
      );
      // Crisp pixel-grid eye cube
      this.addBox(
        headGroup,
        eyeSize * 0.42,
        eyeSize,
        eyeSize,
        [side * (halfW + eyeSize * 0.04), y, z],
        [0, 0, 0],
        eyeMat
      );
      // Overhanging Blockbench brow ridge cube
      this.addBox(
        headGroup,
        eyeSize * 0.72,
        eyeSize * 0.42,
        eyeSize * 1.75,
        [side * (halfW - eyeSize * 0.04), y + eyeSize * 0.72, z + eyeSize * 0.05],
        [0.08, 0, -side * 0.14],
        browMat
      );
    }
  }

  /**
   * Individual crisp white tooth cubes lining upper or lower predator jaw margins
   */
  private static addToothRow(
    parent: THREE.Object3D,
    countPerSide: number,
    halfW: number,
    y: number,
    zStart: number,
    zEnd: number,
    toothW: number,
    toothH: number,
    pointingDown: boolean,
    teethMat: THREE.Material
  ): void {
    for (let i = 0; i < countPerSide; i++) {
      const t = countPerSide === 1 ? 0.5 : i / (countPerSide - 1);
      const z = THREE.MathUtils.lerp(zStart, zEnd, t);
      const xInset = halfW * (1 - t * 0.16);
      const hScale = 1.0 - Math.abs(t - 0.35) * 0.35;
      const th = toothH * hScale;
      const yOff = pointingDown ? y - th * 0.48 : y + th * 0.48;
      for (const side of [-1, 1]) {
        this.addBox(
          parent,
          toothW,
          th,
          toothW * 1.15,
          [side * xInset, yOff, z],
          [pointingDown ? 0.12 : -0.1, 0, 0],
          teethMat
        );
      }
    }
  }

  /**
   * True 4-segment Blockbench Digitigrade Hind Leg:
   * Thigh -> backward-tilted Shin -> forward-angled Metatarsal Ankle -> Foot + 3 splayed Toes + 3 curved Claws
   */
  private static addDigitigradeHindLeg(
    bones: Map<string, RigNode>,
    parent: THREE.Object3D,
    side: -1 | 1,
    hipPos: [number, number, number],
    d: LegDims,
    skinMat: THREE.Material,
    accentMat: THREE.Material,
    clawMat: THREE.Material,
    bonePrefix: 'thigh' | 'leg_hind' = 'thigh'
  ): void {
    const suffix = side < 0 ? 'L' : 'R';
    const thighPitch = d.isPillar ? 0.06 : 0.34;
    const shinPitch = d.isPillar ? -0.14 : -0.78;
    const anklePitch = d.isPillar ? 0.08 : 0.62;

    const thighName = bonePrefix === 'thigh' ? `thigh_${suffix}` : `leg_hind_${suffix}`;
    const thigh = this.makeBone(bones, thighName, parent, hipPos, [thighPitch, 0, 0]);
    // Muscular hip-socket bridge tucked inward 28% into pelvis so ZERO air gap appears from behind or side
    this.addBox(
      thigh,
      d.thighW * 0.78,
      d.thighH * 0.54,
      d.thighD * 0.86,
      [-side * d.thighW * 0.36, -d.thighH * 0.16, 0],
      [0, 0, 0],
      skinMat
    );
    // Muscular upper thigh cuboid + outer haunch flank + overlapping knee cap
    this.addBox(thigh, d.thighW, d.thighH * 1.06, d.thighD, [-side * d.thighW * 0.1, -d.thighH * 0.44, 0], [0, 0, 0], skinMat);
    this.addBox(
      thigh,
      d.thighW * 0.34,
      d.thighH * 0.64,
      d.thighD * 0.76,
      [side * d.thighW * 0.3, -d.thighH * 0.3, -d.thighD * 0.06],
      [0.08, 0, 0],
      accentMat
    );
    this.addBox(
      thigh,
      d.shinW * 1.08,
      d.shinW * 0.78,
      d.shinD * 1.08,
      [-side * d.thighW * 0.08, -d.thighH * 0.9, d.thighD * 0.12],
      [0.12, 0, 0],
      skinMat
    );

    // Backward-tilted shin / calf
    const shin = this.makeBone(
      bones,
      `shin_${suffix}`,
      thigh,
      [0, -d.thighH * 0.92, d.thighD * 0.08],
      [shinPitch, 0, 0]
    );
    this.addBox(shin, d.shinW, d.shinH, d.shinD, [0, -d.shinH * 0.48, 0], [0, 0, 0], skinMat);
    // Calf muscle bulge behind knee
    this.addBox(
      shin,
      d.shinW * 0.82,
      d.shinH * 0.46,
      d.shinD * 0.52,
      [0, -d.shinH * 0.28, -d.shinD * 0.42],
      [-0.12, 0, 0],
      accentMat
    );

    // Forward-angled slender metatarsal / ankle
    const ankle = this.makeBone(
      bones,
      `ankle_${suffix}`,
      shin,
      [0, -d.shinH * 0.94, 0],
      [anklePitch, 0, 0]
    );
    this.addBox(ankle, d.ankleW, d.ankleH, d.ankleD, [0, -d.ankleH * 0.48, 0], [0, 0, 0], skinMat);

    // Flat planted foot pad + 3 separate splayed toes + 3 curved claw cubes
    const footRotX = -(thighPitch + shinPitch + anklePitch);
    const foot = this.makeBone(
      bones,
      `foot_${suffix}`,
      ankle,
      [0, -d.ankleH * 0.96, d.ankleD * 0.18],
      [footRotX, 0, 0]
    );
    this.addBox(foot, d.footW * 0.78, d.footH, d.footD * 0.56, [0, -d.footH * 0.42, 0], [0, 0, 0], skinMat);

    const toeAngles = [-0.26, 0, 0.26];
    const toeLengths = [d.footD * 0.62, d.footD * 0.78, d.footD * 0.62];
    const toeXs = [-d.footW * 0.34, 0, d.footW * 0.34];

    for (let t = 0; t < 3; t++) {
      const toeW = d.footW * (t === 1 ? 0.3 : 0.25);
      const toeH = d.footH * 0.85;
      const toeL = toeLengths[t];
      const toeGroup = new THREE.Group();
      toeGroup.position.set(toeXs[t], -d.footH * 0.48, d.footD * 0.22);
      toeGroup.rotation.y = toeAngles[t];
      foot.add(toeGroup);

      this.addBox(toeGroup, toeW, toeH, toeL, [0, 0, toeL * 0.5], [0, 0, 0], skinMat);
      if (d.hasHooves) {
        // Broad flat keratinized pedal hoof cap (2025 Edmontosaurus soft-tissue anatomy)
        this.addBox(
          toeGroup,
          toeW * 1.18,
          toeH * 1.04,
          d.clawLen * 0.86,
          [0, -toeH * 0.04, toeL + d.clawLen * 0.34],
          [0.08, 0, 0],
          clawMat
        );
      } else {
        // Curved downward-angled Blockbench claw cube
        this.addBox(
          toeGroup,
          toeW * 0.66,
          toeH * 0.78,
          d.clawLen,
          [0, -toeH * 0.08, toeL + d.clawLen * 0.42],
          [0.24, 0, 0],
          clawMat
        );
      }
    }

    // Optional theropod hallux / dewclaw cube on inner ankle
    if (d.hasDewclaw) {
      this.addBox(
        ankle,
        d.ankleW * 0.4,
        d.footH * 0.7,
        d.clawLen * 0.85,
        [-side * d.ankleW * 0.42, -d.ankleH * 0.76, -d.ankleD * 0.55],
        [-0.35, 0, 0],
        clawMat
      );
    }
  }

  /**
   * Articulated 4-segment Quadruped Forelimb (Shoulder -> angled Humerus -> Forearm -> Foot + Toes/Claws)
   */
  private static addQuadrupedForeleg(
    bones: Map<string, RigNode>,
    parent: THREE.Object3D,
    side: -1 | 1,
    shoulderPos: [number, number, number],
    dims: {
      upperW: number;
      upperH: number;
      upperD: number;
      lowerW: number;
      lowerH: number;
      lowerD: number;
      footW: number;
      footH: number;
      footD: number;
      clawLen: number;
      isPillar?: boolean;
      hasThumbHoof?: boolean;
      inwardPalms?: boolean;
      hasHooves?: boolean;
    },
    skinMat: THREE.Material,
    accentMat: THREE.Material,
    clawMat: THREE.Material
  ): void {
    const suffix = side < 0 ? 'L' : 'R';
    const upperPitch = dims.isPillar ? -0.06 : -0.28;
    const lowerPitch = dims.isPillar ? 0.08 : 0.36;

    const fore = this.makeBone(bones, `leg_fore_${suffix}`, parent, shoulderPos, [upperPitch, 0, 0]);
    // Shoulder socket bridge tucked inward 28% into chest ribcage + scapula cap + upper humerus
    this.addBox(
      fore,
      dims.upperW * 0.76,
      dims.upperH * 0.52,
      dims.upperD * 0.92,
      [-side * dims.upperW * 0.38, -dims.upperH * 0.12, 0],
      [0, 0, 0],
      skinMat
    );
    this.addBox(
      fore,
      dims.upperW * 1.08,
      dims.upperH * 0.46,
      dims.upperD * 1.08,
      [-side * dims.upperW * 0.04, -dims.upperH * 0.12, 0],
      [0, 0, 0],
      accentMat
    );
    this.addBox(fore, dims.upperW, dims.upperH * 1.06, dims.upperD, [-side * dims.upperW * 0.08, -dims.upperH * 0.5, 0], [0, 0, 0], skinMat);

    // Forearm / radius angled forward with tight elbow overlap
    const forearm = new THREE.Group();
    forearm.position.set(-side * dims.upperW * 0.08, -dims.upperH * 0.9, 0);
    forearm.rotation.x = lowerPitch;
    fore.add(forearm);
    this.addBox(forearm, dims.lowerW, dims.lowerH * 1.06, dims.lowerD, [0, -dims.lowerH * 0.46, 0], [0, 0, 0], skinMat);

    // Wrist + spread front foot / inward-facing hadrosaur palm mitten
    const foot = new THREE.Group();
    foot.position.set(0, -dims.lowerH * 0.95, dims.lowerD * 0.12);
    foot.rotation.x = -(upperPitch + lowerPitch);
    if (dims.inwardPalms) {
      foot.rotation.y = -side * 0.44;
      foot.rotation.z = side * 0.16;
    }
    forearm.add(foot);
    this.addBox(
      foot,
      dims.inwardPalms ? dims.footW * 0.84 : dims.footW,
      dims.footH,
      dims.inwardPalms ? dims.footD * 0.92 : dims.footD * 0.72,
      [0, -dims.footH * 0.4, 0],
      [0, 0, 0],
      skinMat
    );

    if (dims.inwardPalms) {
      // Hadrosaur fused manual hoof mitten + keratin hoof pad facing medially
      this.addBox(
        foot,
        dims.footW * 0.92,
        dims.footH * 0.96,
        dims.footD * 0.54,
        [0, -dims.footH * 0.48, dims.footD * 0.48],
        [0.10, 0, 0],
        clawMat
      );
    } else {
      for (let t = -1; t <= 1; t++) {
        this.addBox(
          foot,
          dims.footW * 0.28,
          dims.footH * 0.85,
          dims.footD * 0.46,
          [t * dims.footW * 0.34, -dims.footH * 0.46, dims.footD * 0.44],
          [0, t * 0.18, 0],
          skinMat
        );
        this.addBox(
          foot,
          dims.hasHooves ? dims.footW * 0.30 : dims.footW * 0.22,
          dims.hasHooves ? dims.footH * 0.92 : dims.footH * 0.78,
          dims.clawLen,
          [t * dims.footW * 0.36, -dims.footH * 0.5, dims.footD * 0.68 + dims.clawLen * 0.35],
          [dims.hasHooves ? 0.08 : 0.18, t * 0.18, 0],
          clawMat
        );
      }
    }

    if (dims.hasThumbHoof) {
      this.addBox(
        foot,
        dims.footW * 0.24,
        dims.footH * 0.95,
        dims.clawLen * 1.45,
        [-side * dims.footW * 0.48, -dims.footH * 0.35, dims.footD * 0.25],
        [0.2, -side * 0.5, 0],
        clawMat
      );
    }
  }

  /**
   * 5-Segment Articulated Tapering Tail (tail_01 through tail_05) with natural pitch arc,
   * pale belly keel cubes, dorsal spine scutes, and optional species attachments!
   */
  private static addTailChain(
    bones: Map<string, RigNode>,
    parent: THREE.Object3D,
    startPos: [number, number, number],
    cfg: {
      baseW: number;
      baseH: number;
      segLengths: [number, number, number, number, number];
      pitches: [number, number, number, number, number];
      taper: number; // width/height retained at tail_05 (e.g. 0.16)
      dorsalRidge?: boolean;
      tailQuills?: boolean;
      tailClub?: boolean;
      thagomizer?: boolean;
      featherFan?: boolean;
      bilobedFin?: boolean;
      diamondVane?: boolean;
      caudofemoralis?: boolean;
    },
    skinMat: THREE.Material,
    bellyMat: THREE.Material,
    accentMat: THREE.Material,
    hornMat: THREE.Material
  ): THREE.Group[] {
    const groups: THREE.Group[] = [];
    let currParent = parent;
    let prevLen = 0;

    const addCaudofemoralis =
      cfg.caudofemoralis !== false &&
      (Boolean(cfg.dorsalRidge) || Boolean(cfg.featherFan) || Boolean(cfg.tailQuills) || Boolean(cfg.thagomizer) || Boolean(cfg.tailClub) || cfg.baseH >= 0.48);

    for (let i = 0; i < 5; i++) {
      const frac = i / 4;
      const scale = THREE.MathUtils.lerp(1.0, cfg.taper, Math.pow(frac, 0.85));
      const w = cfg.baseW * scale;
      const h = cfg.baseH * scale;
      const len = cfg.segLengths[i];

      const pos: [number, number, number] = i === 0 ? startPos : [0, 0, -prevLen * 0.84];
      const boneGroup = this.makeBone(bones, `tail_0${i + 1}`, currParent, pos, [cfg.pitches[i], 0, 0]);
      groups.push(boneGroup);

      // Main sculpted tail cuboid (1.08x overlap length eliminates inter-segment gaps during swing)
      this.addBox(boneGroup, w, h, len * 1.08, [0, 0, -len * 0.48], [0, 0, 0], skinMat);

      // Heavy tapering M. caudofemoralis pelvis-to-tail muscle mass bridging femur to anterior caudals
      if (addCaudofemoralis && i <= 1) {
        const cfW = i === 0 ? w * 1.20 : w * 1.04;
        const cfH = i === 0 ? h * 0.68 : h * 0.56;
        const cfLen = i === 0 ? len * 1.22 : len * 1.02;
        const cfZ = i === 0 ? -len * 0.36 : -len * 0.46;
        this.addBox(boneGroup, cfW, cfH, cfLen, [0, -h * 0.14, cfZ], [0.06, 0, 0], skinMat);
      }

      // Pale ventral under-tail strip on segments 1-3 (embedded flush)
      if (i < 3) {
        this.addBox(
          boneGroup,
          w * 0.74,
          h * 0.24,
          len * 0.96,
          [0, -h * 0.4, -len * 0.48],
          [0, 0, 0],
          bellyMat
        );
      }

      // Dorsal ridge scutes on segments 1-4 (embedded flush inside dorsal surface — zero floating!)
      if (cfg.dorsalRidge && i < 4) {
        for (let s = 0; s < 2; s++) {
          const z = -len * (0.28 + s * 0.44);
          this.addBox(
            boneGroup,
            Math.max(0.03, w * 0.22),
            h * 0.22,
            len * 0.28,
            [0, h * 0.44, z],
            [-0.1, 0, 0],
            accentMat
          );
        }
      }

      // Chasmosaurus / Triceratops dorsal epidermal tail-quill fin cubes (flush-embedded roots)
      if (cfg.tailQuills && i <= 1) {
        const qCount = i === 0 ? 5 : 4;
        for (let q = 0; q < qCount; q++) {
          const qt = q / qCount;
          const qz = -len * (0.14 + qt * 0.76);
          const qh = cfg.baseH * (i === 0 ? 0.54 - qt * 0.1 : 0.4 - qt * 0.12);
          this.addBox(
            boneGroup,
            0.04,
            qh,
            0.055,
            [0, h * 0.36 + qh * 0.34, qz],
            [-0.24, 0, 0],
            hornMat
          );
        }
      }

      // Stegosaurus 4 thagomizer tail-spike cubes angled cleanly upward/outward at 40 degrees (~0.70 rad)
      if (cfg.thagomizer && (i === 3 || i === 4)) {
        const spikeLen = i === 3 ? cfg.baseH * 1.48 : cfg.baseH * 1.18;
        const spikeW = Math.max(0.06, w * 0.44);
        for (const side of [-1, 1]) {
          this.addSteppedHorn(
            boneGroup,
            spikeLen,
            spikeW,
            [side * w * 0.32, h * 0.16, -len * 0.48],
            [-0.22, side * 0.22, -side * 0.7],
            -0.04,
            hornMat,
            3
          );
        }
      }

      // Euoplocephalus / Ankylosaurus heavy 3-cube bone tail club on tail_05
      if (cfg.tailClub && i === 4) {
        const clubCoreW = cfg.baseW * 0.85;
        const clubCoreH = cfg.baseH * 0.72;
        const clubLen = len * 0.95;
        // Central fused handle block overlapping tail_05
        this.addBox(boneGroup, clubCoreW, clubCoreH, clubLen, [0, 0, -len * 0.88], [0, 0, 0], hornMat);
        // Left & right massive bulbous bone hammer cuboids
        for (const side of [-1, 1]) {
          this.addBox(
            boneGroup,
            clubCoreW * 0.68,
            clubCoreH * 1.08,
            clubLen * 1.18,
            [side * clubCoreW * 0.52, 0, -len * 0.92],
            [0, side * 0.16, 0],
            accentMat
          );
        }
      }

      // Ornithomimus layered cuboid tail feather fan on tail_04 & tail_05
      if (cfg.featherFan && i >= 3) {
        for (const side of [-1, 1]) {
          this.addBox(
            boneGroup,
            w * 1.75,
            h * 0.32,
            len * 1.08,
            [side * w * 0.84, 0, -len * 0.5],
            [0, side * 0.14, 0],
            accentMat
          );
        }
      }

      // Rhamphorhynchus diamond-angled cuboid tail vane at tail_05
      if (cfg.diamondVane && i === 4) {
        const vane = this.makeBone(bones, 'tail_fin', boneGroup, [0, 0, -len * 0.88], [0, Math.PI / 4, 0]);
        this.addBox(vane, len * 0.85, 0.045, len * 0.85, [0, 0, 0], [0, 0, 0], accentMat);
      }

      // Mosasaurus / Prognathodon / Ichthyosaurus / Dunkleosteus thick-peduncle bilobed tail fluke
      if (cfg.bilobedFin && i === 4) {
        const fin = this.makeBone(bones, 'tail_fin', boneGroup, [0, 0, -len * 0.74], [0, 0, 0]);
        // Thick overlapping caudal peduncle core bridging tail_05 seamlessly into both fluke lobes (ZERO stick gap!)
        this.addBox(fin, w * 0.92, h * 1.15, len * 0.58, [0, 0, -len * 0.12], [0, 0, 0], skinMat);
        // Upper tail lobe (2 stepped angled cuboids rooted inside peduncle)
        this.addBox(fin, Math.max(0.08, w * 0.56), cfg.baseH * 1.08, len * 0.72, [0, cfg.baseH * 0.38, -len * 0.34], [-0.46, 0, 0], skinMat);
        this.addBox(fin, Math.max(0.06, w * 0.4), cfg.baseH * 0.82, len * 0.46, [0, cfg.baseH * 0.96, -len * 0.72], [-0.6, 0, 0], accentMat);
        // Lower fluke lobe (2 stepped angled cuboids rooted inside peduncle)
        this.addBox(fin, Math.max(0.08, w * 0.56), cfg.baseH * 1.02, len * 0.68, [0, -cfg.baseH * 0.36, -len * 0.32], [0.5, 0, 0], skinMat);
        this.addBox(fin, Math.max(0.06, w * 0.4), cfg.baseH * 0.76, len * 0.42, [0, -cfg.baseH * 0.88, -len * 0.66], [0.62, 0, 0], accentMat);
      }

      currParent = boneGroup;
      prevLen = len;
    }

    return groups;
  }

  // =========================================================================
  // MAIN ENTRY POINT
  // =========================================================================
  public static createRig(species: Species, isJuvenile = false): CreatureRig {
    const templateKey =
      isJuvenile && (species.id === 'ornithomimus' || species.id === 'timimus' || species.id === 'kakuru')
        ? `${species.id}_juv`
        : species.id;
    // Fast-path: reuse cached GPU SkinnedMesh BufferGeometries, PBR atlas Materials & BoneInverses per species!
    const cachedTemplate = getCachedSpeciesRigTemplate(templateKey);
    if (cachedTemplate) {
      const rootGroup = new THREE.Group();
      rootGroup.name = `CreatureRig_${species.id}`;
      const bones = new Map<string, RigNode>();
      const boneList: THREE.Bone[] = new Array(cachedTemplate.boneSpecs.length);

      for (let i = 0; i < cachedTemplate.boneSpecs.length; i++) {
        const spec = cachedTemplate.boneSpecs[i];
        const b = new THREE.Bone();
        b.name = spec.name;
        b.position.set(spec.px, spec.py, spec.pz);
        b.rotation.set(spec.rx, spec.ry, spec.rz);
        b.scale.set(spec.sx, spec.sy, spec.sz);
        boneList[i] = b;
        if (spec.parentIndex < 0) {
          rootGroup.add(b);
        } else {
          boneList[spec.parentIndex].add(b);
        }
        if (spec.boneMapKeys.length > 0) {
          const rigNode: RigNode = {
            name: spec.boneMapKeys[0],
            mesh: DUMMY_RIG_NODE_MESH,
            group: b as unknown as THREE.Group,
            initialPosition: new THREE.Vector3(spec.px, spec.py, spec.pz),
            initialRotation: new THREE.Euler(spec.baseRotX, spec.baseRotY, spec.baseRotZ),
            children: [],
          };
          for (let k = 0; k < spec.boneMapKeys.length; k++) {
            bones.set(spec.boneMapKeys[k], rigNode);
          }
        }
      }

      let jawCatchSocket: THREE.Group | undefined;
      if (
        cachedTemplate.jawSocketParentBoneIndex >= 0 &&
        cachedTemplate.jawSocketParentBoneIndex < boneList.length
      ) {
        jawCatchSocket = new THREE.Group();
        jawCatchSocket.name = 'jawCatchSocket';
        jawCatchSocket.position.set(
          cachedTemplate.jawSocketPos[0],
          cachedTemplate.jawSocketPos[1],
          cachedTemplate.jawSocketPos[2]
        );
        boneList[cachedTemplate.jawSocketParentBoneIndex].add(jawCatchSocket);
      }

      const contactShadow = new THREE.Mesh(
        getSharedUnitContactShadowGeo(),
        AssetCache.getContactShadowMaterial()
      );
      contactShadow.scale.set(cachedTemplate.shadowW, 1, cachedTemplate.shadowD);
      contactShadow.position.y = cachedTemplate.shadowY;
      contactShadow.visible = cachedTemplate.contactShadowVisible;
      rootGroup.add(contactShadow);

      const skeleton = new THREE.Skeleton(boneList, cachedTemplate.boneInverses);
      const skinnedMeshes: THREE.SkinnedMesh[] = [];
      for (let i = 0; i < cachedTemplate.meshSpecs.length; i++) {
        const ms = cachedTemplate.meshSpecs[i];
        const sm = new THREE.SkinnedMesh(ms.geometry, ms.material);
        sm.name = ms.name;
        sm.castShadow = ms.isPrimaryOpaque && cachedTemplate.baseCastShadow;
        sm.receiveShadow = ms.receiveShadow;
        sm.frustumCulled = false;
        rootGroup.add(sm);
        sm.bind(skeleton, new THREE.Matrix4());
        skinnedMeshes.push(sm);
      }

      return {
        rootGroup,
        bones,
        species,
        contactShadow,
        scaleFactor: cachedTemplate.scaleFactor,
        jawCatchSocket,
        sailMaterial: cachedTemplate.sailMaterial,
        skinnedMeshes,
        baseCastShadow: cachedTemplate.baseCastShadow,
      };
    }

    const rootGroup = new THREE.Group();
    const bones = new Map<string, RigNode>();

    const skinMat = AssetCache.getSpeciesMaterial(species);
    const secondaryMat = AssetCache.getAccentPixelMaterial(species.colorPalette.secondary, species.colorPalette.primary, 0.78);
    const bellyMat = AssetCache.getAccentPixelMaterial(species.colorPalette.underbelly, species.colorPalette.secondary, 0.82);
    const accentMat = AssetCache.getAccentPixelMaterial(species.colorPalette.accent, species.colorPalette.specular, 0.74);
    const darkMat = AssetCache.getAccentPixelMaterial(species.colorPalette.specular, species.colorPalette.primary, 0.78);
    const eyeMat = AssetCache.getGlossyEyeMaterial(species.colorPalette.eye);
    const hornMat = AssetCache.getKeratinMaterial('#d9cca8', false);
    const beakMat = AssetCache.getKeratinMaterial('#544335', false);
    const clawMat = AssetCache.getKeratinMaterial('#241d18', true);
    const teethMat = AssetCache.getTeethMaterial();
    const plateCrestMat = AssetCache.getPlateCrestMaterial(species);

    const mats: Record<string, THREE.Material> = {
      skinMat,
      secondaryMat,
      bellyMat,
      accentMat,
      darkMat,
      eyeMat,
      hornMat,
      beakMat,
      clawMat,
      teethMat,
      plateCrestMat,
    };

    const assemblyBone = new THREE.Bone();
    assemblyBone.name = 'rig_root_bone';
    const assembly = assemblyBone as unknown as THREE.Group;
    rootGroup.add(assembly);

    let sailMaterial: THREE.MeshStandardMaterial | undefined;

    if (species.id === 'cretaceous_fungi') {
      this.buildCretaceousFungi(assembly, bones, mats);
    } else if (
      species.id === 'dickinsonia' ||
      species.id === 'tribrachidium' ||
      species.id === 'spriggina' ||
      species.id === 'charniodiscus' ||
      species.id === 'kimberella' ||
      species.id === 'parvancorina'
    ) {
      this.buildEdiacaranBiota(species, assembly, bones, mats);
    } else if (species.id === 'diprotodon') {
      this.buildDiprotodon(assembly, bones, mats);
    } else if (species.id === 'procoptodon') {
      this.buildProcoptodon(assembly, bones, mats);
    } else if (species.id === 'genyornis') {
      this.buildGenyornis(assembly, bones, mats);
    } else if (species.id === 'tingamarra_turtle') {
      this.buildFreshwaterTurtle(assembly, bones, mats);
    } else switch (species.rigTemplate) {
      case 'ceratopsian':
        this.buildCeratopsian(species, assembly, bones, mats);
        break;
      case 'theropod':
        this.buildTheropod(species, assembly, bones, mats, isJuvenile);
        break;
      case 'ornithopod':
        this.buildOrnithopod(species, assembly, bones, mats);
        break;
      case 'thyreophoran':
        this.buildThyreophoran(species, assembly, bones, mats);
        break;
      case 'sauropod':
        this.buildSauropod(species, assembly, bones, mats);
        break;
      case 'pterosaur':
        this.buildPterosaur(species, assembly, bones, mats);
        break;
      case 'rhamphorhynchid_pterosaur':
        this.buildRhamphorhynchidPterosaur(species, assembly, bones, mats);
        break;
      case 'marine_reptile':
        this.buildMarineReptile(species, assembly, bones, mats);
        break;
      case 'marine_invertebrate':
        this.buildMarineInvertebrate(species, assembly, bones, mats);
        break;
      case 'cynodont_mammaliaform':
        this.buildCynodontMammaliaform(species, assembly, bones, mats);
        break;
      case 'parareptile_micro':
        this.buildParareptileMicro(species, assembly, bones, mats);
        break;
      case 'prehistoric_insect':
        this.buildPrehistoricInsect(species, assembly, bones, mats);
        break;
      case 'prehistoric_arachnid':
        this.buildPrehistoricArachnid(species, assembly, bones, mats);
        break;
      case 'sailback_synapsid':
        sailMaterial = AssetCache.createPermianSailMaterial(species);
        this.buildSailbackSynapsid(species, assembly, bones, mats, sailMaterial);
        break;
      case 'giant_amphibian':
        this.buildGiantAmphibian(species, assembly, bones, mats);
        break;
      case 'boomerang_amphibian':
        this.buildBoomerangAmphibian(species, assembly, bones, mats);
        break;
      case 'freshwater_shark':
        this.buildFreshwaterShark(species, assembly, bones, mats);
        break;
      case 'pachycephalosaur':
        this.buildPachycephalosaur(species, assembly, bones, mats);
        break;
      case 'arthropleurid':
        this.buildArthropleurid(species, assembly, bones, mats);
        break;
      case 'proboscidean_mammoth':
        this.buildProboscideanMammoth(species, assembly, bones, mats);
        break;
      case 'sabertooth_felid':
        this.buildSabertoothFelid(species, assembly, bones, mats);
        break;
      case 'bovid_horned':
        this.buildBovidHorned(species, assembly, bones, mats);
        break;
      case 'camelid_browser':
        this.buildCamelidBrowser(species, assembly, bones, mats);
        break;
      case 'equid_grazer':
        this.buildEquidGrazer(species, assembly, bones, mats);
        break;
      case 'ursid_bear':
        this.buildUrsidBear(species, assembly, bones, mats);
        break;
      case 'avian_diver':
        this.buildAvianDiver(species, assembly, bones, mats);
        break;
      case 'avian_seabird':
        this.buildAvianSeabird(species, assembly, bones, mats);
        break;
      case 'avian_forest':
        this.buildAvianForest(species, assembly, bones, mats);
        break;
      case 'avian_wader':
        this.buildAvianWader(species, assembly, bones, mats);
        break;
      case 'avian_enantiornithine':
        this.buildAvianEnantiornithine(species, assembly, bones, mats);
        break;
      case 'archegosaur_gharial':
        this.buildArchegosaurGharial(species, assembly, bones, mats);
        break;
      case 'gilled_amphibian':
        this.buildGilledAmphibian(species, assembly, bones, mats);
        break;
      case 'archaeopteryx':
        this.buildArchaeopteryx(species, assembly, bones, mats);
        break;
      case 'gondwanan_mammal':
        this.buildGondwananMammal(species, assembly, bones, mats);
        break;
      case 'terror_croc':
        this.buildTerrorCroc(species, assembly, bones, mats);
        break;
      case 'horseshoe_crab':
        this.buildHorseshoeCrab(species, assembly, bones, mats);
        break;
      case 'giant_gharial':
        this.buildGiantGharial(species, assembly, bones, mats);
        break;
      case 'pancake_caiman':
        this.buildPancakeCaiman(species, assembly, bones, mats);
        break;
      case 'killer_sperm_whale':
        this.buildKillerSpermWhale(species, assembly, bones, mats);
        break;
      case 'mamenchisaur':
        this.buildMamenchisaur(species, assembly, bones, mats);
        break;
      case 'diplodocid_whiptail':
        this.buildDiplodocidWhiptail(species, assembly, bones, mats);
        break;
      case 'azhdarchid_pterosaur':
        this.buildAzhdarchidPterosaur(species, assembly, bones, mats);
        break;
      case 'spinosaur_sail':
        this.buildSpinosaurSail(species, assembly, bones, mats);
        break;
      case 'carcharodontosaur':
        this.buildCarcharodontosaur(species, assembly, bones, mats);
        break;
      case 'sawfish_rostrum':
        this.buildSawfishRostrum(species, assembly, bones, mats);
        break;
      case 'rebbachisaur_arch':
        this.buildRebbachisaurArch(species, assembly, bones, mats);
        break;
      case 'shieldcroc':
        this.buildShieldcroc(species, assembly, bones, mats);
        break;
      case 'iguanodontian':
        this.buildIguanodontian(species, assembly, bones, mats);
        break;
      case 'eocene_bat':
        this.buildEoceneBat(species, assembly, bones, mats);
        break;
      case 'bone_crushing_canid':
        this.buildBoneCrushingCanid(species, assembly, bones, mats);
        break;
      case 'megaraptorid':
        this.buildMegaraptorid(species, assembly, bones, mats);
        break;
      default:
        this.buildTheropod(species, assembly, bones, mats, isJuvenile);
        break;
    }

    // Guarantee mathematically coplanar 4-foot ground contact on ALL sauropods (stop floating front legs!)
    if (
      species.rigTemplate === 'sauropod' ||
      species.rigTemplate === 'mamenchisaur' ||
      species.rigTemplate === 'diplodocid_whiptail' ||
      species.rigTemplate === 'rebbachisaur_arch'
    ) {
      assembly.updateMatrixWorld(true);
      const flBone = bones.get('leg_fore_L');
      const frBone = bones.get('leg_fore_R');
      const hlBone = bones.get('leg_hind_L') || bones.get('thigh_L');
      const hrBone = bones.get('leg_hind_R') || bones.get('thigh_R');
      if (flBone && frBone && hlBone && hrBone) {
        const flBox = new THREE.Box3().setFromObject(flBone.group);
        const frBox = new THREE.Box3().setFromObject(frBone.group);
        const hlBox = new THREE.Box3().setFromObject(hlBone.group);
        const hrBox = new THREE.Box3().setFromObject(hrBone.group);
        const foreMinY = Math.min(flBox.min.y, frBox.min.y);
        const hindMinY = Math.min(hlBox.min.y, hrBox.min.y);
        const diffY = foreMinY - hindMinY;
        if (Math.abs(diffY) > 0.015) {
          if (diffY > 0) {
            // Front feet were higher than rear feet: extend columnar forelegs down flush to rear foot plane!
            const foreH = Math.max(0.5, Math.max(flBox.max.y, frBox.max.y) - foreMinY);
            const extendScaleY = THREE.MathUtils.clamp((foreH + diffY) / foreH, 1.0, 1.48);
            flBone.group.scale.y *= extendScaleY;
            frBone.group.scale.y *= extendScaleY;
            // Re-measure residual and nudge shoulder socket slightly if needed for exact 0.0m match
            assembly.updateMatrixWorld(true);
            const remDiff = new THREE.Box3().setFromObject(flBone.group).min.y - hindMinY;
            if (Math.abs(remDiff) > 0.005) {
              flBone.group.position.y -= remDiff;
              frBone.group.position.y -= remDiff;
              flBone.initialPosition.y = flBone.group.position.y;
              frBone.initialPosition.y = frBone.group.position.y;
            }
          } else {
            // Rear feet were higher than front feet: extend hind pillars down flush to front foot plane!
            const hindH = Math.max(0.5, Math.max(hlBox.max.y, hrBox.max.y) - hindMinY);
            const extendScaleY = THREE.MathUtils.clamp((hindH - diffY) / hindH, 1.0, 1.48);
            hlBone.group.scale.y *= extendScaleY;
            hrBone.group.scale.y *= extendScaleY;
            assembly.updateMatrixWorld(true);
            const remDiff = new THREE.Box3().setFromObject(hlBone.group).min.y - foreMinY;
            if (Math.abs(remDiff) > 0.005) {
              hlBone.group.position.y -= remDiff;
              hrBone.group.position.y -= remDiff;
              hlBone.initialPosition.y = hlBone.group.position.y;
              hrBone.initialPosition.y = hrBone.group.position.y;
            }
          }
        }
      }
    }

    // Scale precisely to real-world target length / wingspan (preserve true 0.22m cynodont, 0.28m Bishops, 0.35m Mesolimulus, 0.50m Archaeopteryx, 9.5m Deinosuchus, 28m Mamenchisaurus, 35m Supersaurus)
    assembly.updateMatrixWorld(true);
    const rawBox = new THREE.Box3().setFromObject(assembly);
    const rawSize = new THREE.Vector3();
    rawBox.getSize(rawSize);
    const isPterosaurWingspan =
      species.rigTemplate === 'pterosaur' ||
      species.rigTemplate === 'rhamphorhynchid_pterosaur' ||
      species.rigTemplate === 'azhdarchid_pterosaur' ||
      species.rigTemplate === 'avian_seabird' ||
      species.rigTemplate === 'eocene_bat';
    const rawSpan = Math.max(0.18, isPterosaurWingspan ? rawSize.x : rawSize.z);
    const isSmallAvian =
      species.rigTemplate === 'avian_seabird' ||
      species.rigTemplate === 'avian_forest' ||
      species.rigTemplate === 'avian_wader' ||
      species.rigTemplate === 'avian_enantiornithine' ||
      species.rigTemplate === 'archaeopteryx';
    const targetLength =
      species.rigTemplate === 'cynodont_mammaliaform' || species.rigTemplate === 'gondwanan_mammal'
        ? Math.max(0.11, species.lengthMeters)
        : species.id === 'acherontiscus'
          ? Math.max(0.14, species.lengthMeters)
          : species.id === 'altanulia' || species.id === 'apricosiren' || species.id === 'aralobatrachus'
            ? Math.max(0.18, species.lengthMeters)
            : species.id === 'actiobates'
              ? Math.max(0.35, species.lengthMeters)
              : species.id === 'adelogyrinus' || species.id === 'acanthostega'
                ? Math.max(0.45, species.lengthMeters)
                : species.id === 'adamantinasuchus' || species.id === 'acaenasuchus' || species.id === 'adzhosuchus'
                  ? Math.max(0.45, species.lengthMeters)
                  : species.rigTemplate === 'parareptile_micro' ||
                      species.rigTemplate === 'horseshoe_crab' ||
                      species.rigTemplate === 'gilled_amphibian'
                    ? Math.max(0.28, species.lengthMeters)
                    : species.rigTemplate === 'prehistoric_insect'
                      ? Math.max(0.14, species.lengthMeters)
                      : species.rigTemplate === 'prehistoric_arachnid'
                        ? Math.max(0.11, species.lengthMeters)
                        : species.rigTemplate === 'rhamphorhynchid_pterosaur'
                          ? Math.max(0.24, species.lengthMeters)
                          : species.rigTemplate === 'eocene_bat'
                            ? Math.max(0.45, species.lengthMeters)
                            : isSmallAvian
                              ? Math.max(0.22, species.lengthMeters)
                              : species.rigTemplate === 'avian_diver'
                                ? Math.max(1.2, species.lengthMeters)
                                : species.rigTemplate === 'giant_amphibian' ||
                                    species.rigTemplate === 'boomerang_amphibian' ||
                                    species.rigTemplate === 'archegosaur_gharial'
                                  ? Math.max(0.65, species.lengthMeters)
                                  : Math.max(0.95, species.lengthMeters);
    const scaleFactor = targetLength / rawSpan;

    assembly.scale.setScalar(scaleFactor);
    assembly.updateMatrixWorld(true);

    // Ground bottom-center cleanly at Y = 0
    const scaledBox = new THREE.Box3().setFromObject(assembly);
    const center = new THREE.Vector3();
    scaledBox.getCenter(center);
    assembly.position.set(-center.x, -scaledBox.min.y, -center.z);

    // Subtle rectangular contact shadow plane under feet (scaled proportionally for micro-fauna)
    const finalSize = new THREE.Vector3();
    scaledBox.getSize(finalSize);
    const isMicro =
      species.rigTemplate === 'cynodont_mammaliaform' ||
      species.rigTemplate === 'gondwanan_mammal' ||
      species.rigTemplate === 'horseshoe_crab' ||
      species.rigTemplate === 'gilled_amphibian' ||
      species.rigTemplate === 'parareptile_micro' ||
      species.rigTemplate === 'prehistoric_insect' ||
      species.rigTemplate === 'prehistoric_arachnid' ||
      species.rigTemplate === 'rhamphorhynchid_pterosaur' ||
      species.rigTemplate === 'eocene_bat' ||
      species.rigTemplate === 'archaeopteryx';
    const shadowW = isMicro ? Math.max(0.10, finalSize.x * 0.72) : Math.max(0.8, finalSize.x * 1.05);
    const shadowD = isMicro ? Math.max(0.12, finalSize.z * 0.72) : Math.max(0.9, finalSize.z * 0.85);
    const shadowY = isMicro ? 0.004 : 0.012;
    const contactShadow = new THREE.Mesh(getSharedUnitContactShadowGeo(), AssetCache.getContactShadowMaterial());
    contactShadow.scale.set(shadowW, 1, shadowD);
    contactShadow.position.y = shadowY;
    if (
      species.habitat === 'aquatic' ||
      species.rigTemplate === 'prehistoric_insect' ||
      species.rigTemplate === 'prehistoric_arachnid'
    ) {
      contactShadow.visible = false;
    }
    rootGroup.add(contactShadow);

    // Locate or create jawCatchSocket inside the head bone for physical jaw-snatching & feeding particles
    let jawCatchSocket = assembly.getObjectByName('jawCatchSocket') as THREE.Group | undefined;
    if (!jawCatchSocket) {
      const headNode = bones.get('head');
      if (headNode) {
        jawCatchSocket = new THREE.Group();
        jawCatchSocket.name = 'jawCatchSocket';
        jawCatchSocket.position.set(0, -0.10, 0.72);
        headNode.group.add(jawCatchSocket);
      }
    }

    // Bake all 45-110+ separate BoxGeometry cuboids into 1 SINGLE THREE.SkinnedMesh draw call!
    // Disable castShadow on tiny micro-fauna, frogs, birds, fish, insects, and cephalopods to keep shadow pass fast.
    const tmpl: string = species.rigTemplate ?? '';
    const sid = species.id;
    const baseCastShadow =
      !isMicro &&
      species.lengthMeters >= 2.2 &&
      !species.traits?.frogBody &&
      tmpl !== 'prehistoric_insect' &&
      tmpl !== 'prehistoric_arachnid' &&
      tmpl !== 'archaeopteryx' &&
      !tmpl.includes('fish') &&
      !tmpl.startsWith('avian') &&
      !sid.includes('ammonite') &&
      !sid.includes('belemnite') &&
      !sid.includes('conodont') &&
      !sid.includes('batrachus') &&
      sid !== 'beelzebufo' &&
      sid !== 'zhyraornis' &&
      sid !== 'nanantius' &&
      sid !== 'vegavis' &&
      sid !== 'confuciusornis' &&
      sid !== 'archaeopteryx' &&
      sid !== 'hylonomus_lyelli' &&
      sid !== 'protostega_gigas' &&
      sid !== 'eurypterus_remipes' &&
      sid !== 'pachygenelus_monus' &&
      sid !== 'clevosaurus_bairdi' &&
      sid !== 'placenticeras_meeki' &&
      sid !== 'trinacromerum_kirki' &&
      sid !== 'tusoteuthis_longa';

    if (
      species.habitat === 'aquatic' ||
      tmpl === 'prehistoric_insect' ||
      tmpl === 'prehistoric_arachnid' ||
      tmpl.includes('fish')
    ) {
      contactShadow.visible = false;
    }

    const skinnedMeshes = bakeCreatureRigToSkinnedMesh(
      species.id,
      rootGroup,
      assemblyBone,
      skinMat,
      sailMaterial,
      baseCastShadow,
      species.habitat === 'aquatic'
    );
    rootGroup.name = `CreatureRig_${species.id}`;

    // Cache baked species template (shared GPU BufferGeometries, PBR atlas Materials & BoneInverses)
    // so every future instance of this species spawns with ZERO geometry rebuilding or texture baking!
    if (skinnedMeshes.length > 0 && skinnedMeshes[0].skeleton) {
      const skel = skinnedMeshes[0].skeleton;
      const boneIdxMap = new Map<THREE.Object3D, number>();
      for (let i = 0; i < skel.bones.length; i++) {
        boneIdxMap.set(skel.bones[i], i);
      }
      const keysByBone = new Map<THREE.Object3D, { keys: string[]; baseRot: THREE.Euler }>();
      for (const [bKey, bNode] of bones.entries()) {
        const existing = keysByBone.get(bNode.group);
        if (existing) {
          existing.keys.push(bKey);
        } else {
          keysByBone.set(bNode.group, { keys: [bKey], baseRot: bNode.initialRotation });
        }
      }
      const boneSpecs: CachedBoneSpec[] = skel.bones.map((b) => {
        const pIdx = b.parent ? (boneIdxMap.get(b.parent) ?? -1) : -1;
        const meta = keysByBone.get(b as unknown as THREE.Object3D);
        return {
          name: b.name,
          parentIndex: pIdx,
          px: b.position.x,
          py: b.position.y,
          pz: b.position.z,
          rx: b.rotation.x,
          ry: b.rotation.y,
          rz: b.rotation.z,
          sx: b.scale.x,
          sy: b.scale.y,
          sz: b.scale.z,
          boneMapKeys: meta ? meta.keys : [],
          baseRotX: meta ? meta.baseRot.x : b.rotation.x,
          baseRotY: meta ? meta.baseRot.y : b.rotation.y,
          baseRotZ: meta ? meta.baseRot.z : b.rotation.z,
        };
      });
      const jawParentIdx =
        jawCatchSocket && jawCatchSocket.parent
          ? (boneIdxMap.get(jawCatchSocket.parent) ?? -1)
          : -1;
      cacheSpeciesRigTemplate({
        speciesId: templateKey,
        boneSpecs,
        boneInverses: skel.boneInverses,
        meshSpecs: skinnedMeshes.map((sm, idx) => ({
          geometry: sm.geometry,
          material: sm.material as THREE.Material,
          name: sm.name,
          isPrimaryOpaque: idx === 0 && !(sm.material as THREE.Material).transparent,
          receiveShadow: sm.receiveShadow,
        })),
        scaleFactor,
        baseCastShadow,
        shadowW,
        shadowD,
        shadowY,
        contactShadowVisible: contactShadow.visible,
        jawSocketParentBoneIndex: jawParentIdx,
        jawSocketPos: jawCatchSocket
          ? [jawCatchSocket.position.x, jawCatchSocket.position.y, jawCatchSocket.position.z]
          : [0, -0.1, 0.72],
        sailMaterial,
      });
    }

    return {
      rootGroup,
      bones,
      species,
      contactShadow,
      scaleFactor,
      jawCatchSocket,
      sailMaterial,
      skinnedMeshes,
      baseCastShadow,
    };
  }

  // =========================================================================
  // 1. CERATOPSIAN (Chasmosaurus belli, Triceratops, Styracosaurus) — 75-90+ cubes
  // =========================================================================
  private static buildCeratopsian(
    species: Species,
    root: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ) {
    const isTrike = species.id === 'triceratops';
    const isStyraco = species.id === 'styracosaurus';
    const isChasmo = species.id === 'chasmosaurus';
    const isCoahuila = species.id === 'coahuilaceratops_magnacuerna';
    const isPachy = species.id === 'pachyrhinosaurus_perotorum';
    const isAchelousaurus = species.id === 'achelousaurus' || Boolean(species.traits.bossCeratopsid);
    const isSerendipa = species.id === 'serendipaceratops';
    const isBagaceratops = species.id === 'bagaceratops_rozhdestvenskyi';
    const frillMat = AssetCache.getFrillMaterial(species);

    // Pelvis (muscular hips)
    const pelvis = this.makeBone(bones, 'pelvis', root, [0, 1.32, -0.58], [-0.06, 0, 0]);
    this.addBox(pelvis, 1.08, 0.94, 0.92, [0, 0, 0], [0, 0, 0], m.skinMat);
    this.addBox(pelvis, 0.86, 0.24, 0.84, [0, -0.45, 0.04], [0.06, 0, 0], m.bellyMat);
    this.addBox(pelvis, 0.3, 0.16, 0.78, [0, 0.5, 0], [0, 0, 0], m.darkMat);

    // Stepped Lumbar Waist -> Deep Barrel Ribcage -> Sloped Shoulders (Chest)
    const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.06, 0.56], [0.05, 0, 0]);
    // Waist transition cuboid
    this.addBox(chest, 1.0, 0.88, 0.52, [0, -0.02, 0.12], [-0.04, 0, 0], m.skinMat);
    // Deep barrel ribcage cuboid
    this.addBox(chest, 1.24, 1.12, 1.08, [0, 0.02, 0.72], [0.04, 0, 0], m.skinMat);
    this.addBox(chest, 0.96, 0.28, 1.02, [0, -0.52, 0.72], [0, 0, 0], m.bellyMat);
    // High muscular shoulder hump / withers
    this.addBox(chest, 1.12, 0.92, 0.64, [0, 0.02, 1.34], [0.16, 0, 0], m.skinMat);
    // Dorsal ridge scutes embedded flush down the spine (no floating bricks!)
    for (let i = 0; i < 4; i++) {
      const zPos = 0.24 + i * 0.34;
      const yBase = i === 0 ? 0.38 : i === 3 ? 0.42 : 0.52;
      this.addBox(chest, 0.24, 0.14, 0.28, [0, yBase, zPos], [0.05, 0, 0], m.accentMat);
    }

    // 3-Segment Thick Muscular Neck
    const neck1 = this.makeBone(bones, 'neck_01', chest, [0, 0.06, 1.62], [0.08, 0, 0]);
    this.addBox(neck1, 0.82, 0.76, 0.42, [0, 0, 0.18], [0, 0, 0], m.skinMat);
    this.addBox(neck1, 0.64, 0.22, 0.4, [0, -0.34, 0.18], [0, 0, 0], m.bellyMat);

    const neck2 = this.makeBone(bones, 'neck_02', neck1, [0, 0.02, 0.36], [-0.06, 0, 0]);
    this.addBox(neck2, 0.74, 0.7, 0.38, [0, 0, 0.16], [0, 0, 0], m.skinMat);

    const neck3 = this.makeBone(bones, 'neck_03', neck2, [0, 0.02, 0.32], [-0.06, 0, 0]);
    this.addBox(neck3, 0.68, 0.64, 0.32, [0, 0, 0.12], [0, 0, 0], m.skinMat);

    // Detailed Multi-Cube Ceratopsian Skull
    const head = this.makeBone(bones, 'head', neck3, [0, 0.08, 0.28], [0.1, 0, 0]);
    // Cranium box
    this.addBox(head, 0.74, 0.68, 0.72, [0, 0.04, 0.32], [0, 0, 0], m.skinMat);
    // Flared cheek jugals + pointed epijugal cheek horns
    for (const side of [-1, 1]) {
      this.addBox(head, 0.2, 0.38, 0.46, [side * 0.42, -0.1, 0.22], [0, side * 0.14, -side * 0.18], m.skinMat);
      this.addBox(head, 0.18, 0.14, 0.16, [side * 0.56, -0.22, 0.18], [0, side * 0.25, -side * 0.55], m.hornMat);
    }
    // Narrow sculpted upper snout / maxilla + stepped nasal bridge
    this.addBox(head, 0.52, 0.48, 0.62, [0, -0.04, 0.86], [0.16, 0, 0], m.skinMat);
    this.addBox(head, 0.38, 0.22, 0.56, [0, 0.22, 0.82], [0.22, 0, 0], m.accentMat);
    // Nostril recess cubes
    for (const side of [-1, 1]) {
      this.addBox(head, 0.06, 0.14, 0.16, [side * 0.26, -0.02, 1.02], [0, 0, 0], m.darkMat);
    }
    // Crisp Hooked Upper Keratin Parrot Beak
    this.addBox(head, 0.38, 0.34, 0.34, [0, -0.14, 1.24], [0.32, 0, 0], m.beakMat);
    this.addBox(head, 0.28, 0.24, 0.2, [0, -0.28, 1.38], [0.58, 0, 0], m.beakMat);

    // Pixel-Grid Eyes + Brow Ridges
    this.addPixelEyes(head, 0.38, 0.18, 0.48, 0.13, m.eyeMat, m.accentMat, m.darkMat);

    // Hinged Lower Jaw + Predentary Keratin Beak
    const jaw = this.makeBone(bones, 'jaw', head, [0, -0.24, 0.36], [0, 0, 0]);
    this.addBox(jaw, 0.48, 0.24, 0.72, [0, -0.04, 0.36], [0, 0, 0], m.bellyMat);
    this.addBox(jaw, 0.32, 0.2, 0.34, [0, -0.04, 0.82], [-0.14, 0, 0], m.beakMat);

    // =====================================================================
    // SPECIES-SPECIFIC MULTI-CUBE FRILLS & HORNS
    // =====================================================================
    const frillTilt = isChasmo ? -0.54 : isTrike ? -0.44 : -0.5;
    const frill = this.makeBone(bones, 'frill', head, [0, 0.28, 0.12], [frillTilt, 0, 0]);

    if (isChasmo) {
      // CHASMOSAURUS BELLI: Authentic heart-shaped frill built from left & right tall upper lobes
      // angled outward/backward (~12° = 0.21 rad) with a distinct center V-notch dip at the top,
      // recessed dark fenestra shadow patches, and organic curved yellow/blue feather-spot markings!

      // Central lower parietal bridge & midline ridge (stops cleanly below top to form the center V-notch!)
      this.addBox(frill, 0.54, 0.78, 0.10, [0, 0.38, -0.04], [0, 0, 0], m.skinMat);
      this.addBox(frill, 0.22, 0.96, 0.11, [0, 0.48, -0.07], [0, 0, 0], m.darkMat);
      this.addBox(frill, 0.34, 0.22, 0.09, [0, 0.92, -0.05], [0, 0, 0], m.skinMat); // low V-notch saddle floor

      // Left & Right tall heart-shaped upper lobes angled 12° outward & backward
      for (const side of [-1, 1]) {
        const lobe = new THREE.Group();
        lobe.position.set(side * 0.46, 0.68, -0.05);
        // 12° backward pitch (-0.21 rad X), 12° outward flare (side * 0.21 rad Y), subtle heart splay (-side * 0.16 rad Z)
        lobe.rotation.set(-0.21, side * 0.21, -side * 0.16);
        frill.add(lobe);

        // Main tall lobe display shield slab (organic curved yellow/blue feather-spots + slate rim)
        this.addBox(lobe, 0.78, 1.18, 0.085, [0, 0.04, 0], [0, 0, 0], frillMat);
        // Stepped upper-outer heart crest peak (creates unmistakable rounded heart crown dipping to center V-notch!)
        this.addBox(lobe, 0.56, 0.24, 0.08, [side * 0.08, 0.68, 0], [0, 0, -side * 0.10], frillMat);
        // Rear bone backing plate + outer squamosal bone rail
        this.addBox(lobe, 0.72, 1.10, 0.075, [0, 0.02, -0.065], [0, 0, 0], m.skinMat);
        this.addBox(lobe, 0.13, 1.14, 0.11, [side * 0.40, 0.04, -0.02], [0, 0, -side * 0.04], m.skinMat);

        // Recessed 3D dark fenestra shadow patch inset on the lobe face + raised outer bone brow
        this.addBox(lobe, 0.36, 0.52, 0.032, [side * 0.02, -0.10, 0.034], [0, 0, 0], m.darkMat);
        this.addBox(lobe, 0.40, 0.07, 0.055, [side * 0.02, 0.18, 0.036], [0, 0, -side * 0.08], m.skinMat);

        // Epoccipital hornlets hugging the arched heart-lobe rim & squamosal flank (leaving center V-notch clean!)
        this.addBox(lobe, 0.15, 0.17, 0.10, [-side * 0.12, 0.80, -0.01], [0, 0, side * 0.22], m.hornMat);
        this.addBox(lobe, 0.16, 0.19, 0.10, [side * 0.10, 0.84, -0.01], [0, 0, -side * 0.08], m.hornMat);
        this.addBox(lobe, 0.16, 0.17, 0.10, [side * 0.34, 0.72, -0.01], [0, 0, -side * 0.42], m.hornMat);
        for (let j = 0; j < 3; j++) {
          this.addBox(
            lobe,
            0.16,
            0.14,
            0.10,
            [side * 0.46, -0.32 + j * 0.36, -0.01],
            [0, 0, -side * 0.56],
            m.hornMat
          );
        }
      }

      // Medium upward-curved brow horns + nasal horn embedded flush into cranium
      for (const side of [-1, 1]) {
        this.addSteppedHorn(head, 0.42, 0.11, [side * 0.25, 0.3, 0.48], [0.42, side * 0.18, -side * 0.22], 0.1, m.hornMat, 3);
      }
      this.addSteppedHorn(head, 0.38, 0.13, [0, 0.18, 1.04], [0.18, 0, 0], -0.12, m.hornMat, 3);
    } else if (isCoahuila) {
      // COAHUILACERATOPS MAGNACUERNA: Broad rectangular chasmosaurine frill + massive ~1.2m forward-curving brow horns!
      this.addBox(frill, 2.02, 1.38, 0.10, [0, 0.66, -0.04], [0, 0, 0], frillMat);
      this.addBox(frill, 1.88, 1.28, 0.09, [0, 0.62, -0.10], [0, 0, 0], m.skinMat);
      // Paired dark fenestra recesses & midline parietal keel
      this.addBox(frill, 0.24, 1.30, 0.11, [0, 0.64, -0.04], [0, 0, 0], m.secondaryMat);
      for (const side of [-1, 1]) {
        this.addBox(frill, 0.52, 0.68, 0.04, [side * 0.54, 0.68, 0.02], [0, 0, 0], m.secondaryMat);
      }
      // Scalloped rectangular frill border epoccipitals
      for (let i = 0; i < 7; i++) {
        const rx = -0.84 + i * 0.28;
        this.addBox(frill, 0.16, 0.16, 0.11, [rx, 1.38, -0.04], [0, 0, 0], m.hornMat);
      }
      for (const side of [-1, 1]) {
        for (let j = 0; j < 4; j++) {
          this.addBox(frill, 0.16, 0.15, 0.11, [side * 1.06, 0.22 + j * 0.34, -0.04], [0, 0, -side * 0.48], m.hornMat);
        }
        // MASSIVE ~1.2m forward-curving supraorbital brow horns!
        this.addSteppedHorn(head, 1.42, 0.19, [side * 0.28, 0.32, 0.46], [1.14, side * 0.16, -side * 0.22], -0.20, m.hornMat, 4);
      }
      // Low compact nasal horn
      this.addSteppedHorn(head, 0.26, 0.12, [0, 0.18, 1.04], [0.22, 0, 0], -0.08, m.hornMat, 2);
    } else if (isTrike) {
      // TRICERATOPS: Unified broad solid fan frill + rear bone plate + huge forward-swept brow horns
      this.addBox(frill, 1.88, 1.24, 0.1, [0, 0.58, -0.02], [0, 0, 0], frillMat);
      this.addBox(frill, 1.74, 1.14, 0.1, [0, 0.54, -0.08], [0, 0, 0], m.skinMat);
      for (let i = 0; i < 11; i++) {
        const ang = -Math.PI * 0.44 + (i / 10) * Math.PI * 0.88;
        const rx = Math.sin(ang) * 0.96;
        const ry = 0.24 + Math.cos(ang) * 0.96;
        this.addBox(frill, 0.14, 0.16, 0.13, [rx, ry, -0.03], [0, 0, -ang], m.hornMat);
      }
      for (const side of [-1, 1]) {
        this.addSteppedHorn(head, 1.18, 0.17, [side * 0.28, 0.3, 0.46], [1.05, side * 0.18, -side * 0.24], -0.16, m.hornMat, 4);
      }
      this.addSteppedHorn(head, 0.34, 0.13, [0, 0.18, 1.06], [0.22, 0, 0], -0.1, m.hornMat, 3);
    } else if (isPachy) {
      // PACHYRHINOSAURUS PEROTORUM: Thick Arctic shoulder coat + massive keratinized nasal battering boss + central parietal horn!
      this.addBox(chest, 1.28, 0.24, 0.86, [0, 0.56, 0.82], [0.06, 0, 0], m.accentMat);
      this.addBox(frill, 1.72, 1.16, 0.11, [0, 0.56, -0.02], [0, 0, 0], frillMat);
      this.addBox(frill, 1.58, 1.06, 0.1, [0, 0.52, -0.08], [0, 0, 0], m.skinMat);
      // Curved top parietal crown horns + iconic central forward-jutting unicorn hornlet!
      this.addSteppedHorn(frill, 0.38, 0.13, [0, 0.94, 0.04], [0.72, 0, 0], -0.1, m.hornMat, 3);
      for (const side of [-1, 1]) {
        this.addSteppedHorn(frill, 0.56, 0.14, [side * 0.62, 0.92, -0.02], [-0.12, 0, -side * 0.54], -0.08, m.hornMat, 3);
        this.addBox(frill, 0.16, 0.16, 0.12, [side * 0.88, 0.44, -0.02], [0, 0, -side * 0.85], m.hornMat);
        // Roughened supraorbital brow bosses (no long brow horns)
        this.addBox(head, 0.22, 0.18, 0.28, [side * 0.26, 0.34, 0.44], [0.1, side * 0.1, 0], m.hornMat);
      }
      // MASSIVE STEPPED KERATIN NASAL BATTERING BOSS (replaces nasal horn!)
      this.addBox(head, 0.52, 0.26, 0.68, [0, 0.26, 0.86], [0.12, 0, 0], m.hornMat);
      this.addBox(head, 0.44, 0.16, 0.54, [0, 0.38, 0.88], [0.14, 0, 0], m.accentMat);
      this.addBox(head, 0.36, 0.10, 0.38, [0, 0.44, 0.90], [0.14, 0, 0], m.hornMat);
    } else if (isAchelousaurus) {
      // ACHELOUSAURUS HORNERI: Broad fenestrated frill crowned by TWO long sweeping curved frill spikes + thick sculpted nasal & brow BOSSES (ZERO pointed nasal/brow horns!)
      this.addBox(frill, 1.72, 1.16, 0.11, [0, 0.56, -0.02], [0, 0, 0], frillMat);
      this.addBox(frill, 1.58, 1.06, 0.1, [0, 0.52, -0.08], [0, 0, 0], m.skinMat);
      // Recessed fenestra shadow patches + midline ridge
      for (const side of [-1, 1]) {
        this.addBox(frill, 0.46, 0.56, 0.035, [side * 0.42, 0.56, 0.045], [0, 0, -side * 0.08], m.darkMat);
        // Long sweeping curved parietal frill spikes (2 iconic posterior spikes)
        this.addSteppedHorn(frill, 1.06, 0.16, [side * 0.46, 1.04, -0.03], [-0.28, side * 0.16, -side * 0.44], -0.18, m.hornMat, 4);
        // Subtle lateral squamosal scallops
        this.addBox(frill, 0.16, 0.16, 0.12, [side * 0.88, 0.68, -0.02], [0, 0, -side * 0.72], m.hornMat);
        this.addBox(frill, 0.15, 0.15, 0.12, [side * 0.88, 0.36, -0.02], [0, 0, -side * 0.92], m.hornMat);
        // Thick furrowed supraorbital brow BOSSES (blunt sculpted pachyostotic pads, NO pointed brow horns)
        this.addBox(head, 0.24, 0.20, 0.34, [side * 0.25, 0.34, 0.44], [0.12, side * 0.08, -side * 0.08], m.hornMat);
        this.addBox(head, 0.20, 0.14, 0.26, [side * 0.24, 0.42, 0.46], [0.14, 0, 0], m.accentMat);
      }
      // Thick elongated furrowed NASAL BOSS along snout bridge (NO pointed nasal horn!)
      this.addBox(head, 0.44, 0.24, 0.64, [0, 0.25, 0.88], [0.14, 0, 0], m.hornMat);
      this.addBox(head, 0.38, 0.14, 0.52, [0, 0.35, 0.90], [0.16, 0, 0], m.accentMat);
      this.addBox(head, 0.32, 0.10, 0.36, [0, 0.40, 0.94], [0.16, 0, 0], m.darkMat);
    } else if (isBagaceratops) {
      // BAGACERATOPS ROZHDESTVENSKYI: Compact solid triangular Gobi protoceratopsid frill + modest nasal hornlet (ZERO brow horns!)
      this.addBox(frill, 1.06, 0.72, 0.09, [0, 0.36, -0.02], [0, 0, 0], frillMat);
      this.addBox(frill, 0.94, 0.62, 0.08, [0, 0.32, -0.07], [0, 0, 0], m.skinMat);
      this.addBox(frill, 0.22, 0.68, 0.10, [0, 0.36, -0.02], [0, 0, 0], m.accentMat);
      this.addSteppedHorn(head, 0.32, 0.12, [0, 0.20, 1.02], [0.18, 0, 0], -0.10, m.hornMat, 2);
    } else if (isSerendipa) {
      // SERENDIPACERATOPS ARTHURCCLARKII: Compact basal polar neoceratopsian — modest rounded hornless skull frill & thick russet-pine shoulder coat (ZERO long ceratopsid horns!)
      this.addBox(chest, 1.18, 0.22, 0.82, [0, 0.50, 0.78], [0.04, 0, 0], m.accentMat);
      this.addBox(frill, 1.12, 0.68, 0.09, [0, 0.34, -0.02], [0, 0, 0], frillMat);
      this.addBox(frill, 1.02, 0.60, 0.08, [0, 0.30, -0.07], [0, 0, 0], m.skinMat);
      // Subtle low scalloped rim along modest hornless frill edge
      for (let i = 0; i < 5; i++) {
        const ang = -0.85 + i * 0.425;
        this.addBox(frill, 0.12, 0.10, 0.08, [Math.sin(ang) * 0.56, 0.24 + Math.cos(ang) * 0.44, -0.03], [0, 0, -ang], m.accentMat);
      }
    } else {
      // STYRACOSAURUS: Unified rounded frill plate + 6 dramatic radiating spikes + towering nasal horn!
      this.addBox(frill, 1.66, 1.12, 0.1, [0, 0.54, -0.02], [0, 0, 0], frillMat);
      this.addBox(frill, 1.54, 1.02, 0.09, [0, 0.5, -0.08], [0, 0, 0], m.skinMat);
      const spikeAngles = [-0.92, -0.52, -0.18, 0.18, 0.52, 0.92];
      const spikeLens = [0.62, 0.86, 0.98, 0.98, 0.86, 0.62];
      for (let i = 0; i < 6; i++) {
        const a = spikeAngles[i];
        const sx = Math.sin(a) * 0.82;
        const sy = 0.26 + Math.cos(a) * 0.8;
        this.addSteppedHorn(frill, spikeLens[i], 0.14, [sx, sy, -0.03], [-0.14, 0, -a * 1.1], -0.06, m.hornMat, 3);
      }
      for (const side of [-1, 1]) {
        this.addBox(head, 0.12, 0.16, 0.14, [side * 0.26, 0.3, 0.46], [0.2, 0, -side * 0.2], m.hornMat);
      }
      this.addSteppedHorn(head, 0.92, 0.17, [0, 0.18, 1.02], [0.1, 0, 0], -0.12, m.hornMat, 4);
    }

    // 4-Segment Articulated Hind Legs & Stout Splayed Forelegs (tucked inward 25% into pelvis/chest sockets!)
    const hindDims: LegDims = {
      thighW: 0.36, thighH: 0.72, thighD: 0.52,
      shinW: 0.26, shinH: 0.52, shinD: 0.32,
      ankleW: 0.22, ankleH: 0.28, ankleD: 0.24,
      footW: 0.38, footH: 0.16, footD: 0.38,
      clawLen: 0.14,
    };
    const foreDims = {
      upperW: 0.32, upperH: 0.58, upperD: 0.38,
      lowerW: 0.24, lowerH: 0.52, lowerD: 0.28,
      footW: 0.36, footH: 0.14, footD: 0.32,
      clawLen: 0.11,
    };
    for (const side of [-1, 1] as const) {
      this.addDigitigradeHindLeg(bones, pelvis, side, [side * 0.48, -0.04, -0.02], hindDims, m.skinMat, m.accentMat, m.clawMat, 'leg_hind');
      this.addQuadrupedForeleg(bones, chest, side, [side * 0.52, -0.18, 1.24], foreDims, m.skinMat, m.accentMat, m.clawMat);
    }

    // 5-Segment Tapering Tail (with dorsal tail-quill fin cubes on Chasmosaurus & Triceratops)
    this.addTailChain(
      bones,
      pelvis,
      [0, 0.08, -0.44],
      {
        baseW: 0.64,
        baseH: 0.66,
        segLengths: [0.58, 0.54, 0.48, 0.44, 0.42],
        pitches: [-0.14, -0.08, -0.04, 0.04, 0.06],
        taper: 0.18,
        dorsalRidge: !isChasmo && !isStyraco,
        tailQuills: Boolean(species.traits.tailQuills),
      },
      m.skinMat,
      m.bellyMat,
      m.accentMat,
      m.hornMat
    );
  }

  // =========================================================================
  // 2. THEROPOD (Gorgosaurus, Albertosaurus, Tyrannosaurus, Allosaurus, Ceratosaurus, Ornithomimus)
  // =========================================================================
  private static buildTheropod(
    species: Species,
    root: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>,
    isJuvenile = false
  ) {
    const isRex = species.id === 'tyrannosaurus';
    const isAllo = species.id === 'allosaurus';
    const isCerato = species.id === 'ceratosaurus';
    const isAbelisaur = species.id === 'abelisaurus' || Boolean(species.traits.vestigialForelimbs);
    const isNanuq = species.id === 'nanuqsaurus';
    const isBuitre = species.id === 'buitreraptor';
    const isImpero = species.id === 'imperobator';
    const isAcheroraptor = species.id === 'acheroraptor';
    const isAchillobator = species.id === 'achillobator';
    const isAdasaurus = species.id === 'adasaurus' || Boolean(species.traits.reducedSickleClaw);
    const isBalaur = species.id === 'balaur' || Boolean(species.traits.doubleSickleClaw);
    const isAlvarezsaur = species.id === 'achillesaurus' || Boolean(species.traits.stubbySingleClawForelimb);
    const isAppalachio = species.id === 'appalachiosaurus';
    const isAlpkarakush = species.id === 'alpkarakush';
    const isTromero = species.id === 'tromerosaurus' || isNanuq || isAlpkarakush || Boolean(species.traits.lacrimalHorns);
    const isDromaeo =
      species.clade === 'Dromaeosauridae' ||
      species.clade === 'Paraves' ||
      Boolean(species.traits.sickleClaw) ||
      isAdasaurus ||
      isBalaur;
    const isTimimus = species.id === 'timimus';
    const isKakuru = species.id === 'kakuru';
    const isChirostenotes = species.id === 'chirostenotes_pergracilis';
    const isCitipati = species.id === 'citipati_osmolskae';
    const isCitipes = species.id === 'citipes_elegans';
    const isOviraptorosaur = isChirostenotes || isCitipati || isCitipes;
    const isChingkanko = species.id === 'chingkankousaurus_fragilis';
    const isBistahi = species.id === 'bistahieversor_sealeyi';
    const isBambi = species.id === 'bambiraptor_feinbergi';
    const isBeipiao = species.id === 'beipiaosaurus_inexpectus' || species.clade === 'Therizinosauridae';
    const isChindesaurus = species.id === 'chindesaurus_bryansmalli';
    const isChuandongo = species.id === 'chuandongocoelurus_primitivus';
    const isOstrich = species.id === 'ornithomimus' || isTimimus || isKakuru;
    const twoFingers =
      isRex || species.id === 'gorgosaurus' || species.id === 'albertosaurus' || isTromero || isBalaur || isChingkanko || isBistahi;

    const hipH = isTimimus ? 1.66 : isKakuru ? 1.60 : isBeipiao ? 1.48 : isOviraptorosaur ? 1.48 : isAlvarezsaur ? 1.56 : isOstrich ? 1.52 : isChindesaurus || isChuandongo ? 1.42 : isAchillobator ? 1.38 : isImpero ? 1.32 : isBalaur ? 1.04 : isDromaeo ? 1.18 : 1.72;
    const bodyW = isTimimus || isKakuru ? 0.44 : isBeipiao ? 0.72 : isOviraptorosaur ? 0.48 : isAlvarezsaur ? 0.46 : isChindesaurus ? 0.48 : isChuandongo ? 0.54 : isOstrich ? 0.56 : isAchillobator ? 0.60 : isBalaur ? 0.56 : isImpero ? 0.56 : isDromaeo ? 0.44 : isRex ? 1.05 : isAbelisaur ? 0.88 : isTromero ? 0.8 : 0.84;
    const bodyH = isTimimus || isKakuru ? 0.48 : isBeipiao ? 0.76 : isOviraptorosaur ? 0.52 : isAlvarezsaur ? 0.50 : isChindesaurus ? 0.52 : isChuandongo ? 0.58 : isOstrich ? 0.58 : isAchillobator ? 0.62 : isBalaur ? 0.54 : isImpero ? 0.58 : isDromaeo ? 0.48 : isRex ? 1.08 : isAbelisaur ? 0.92 : isTromero ? 0.84 : 0.88;

    // Muscular Pelvis / Hips
    const pelvis = this.makeBone(bones, 'pelvis', root, [0, hipH, -0.15], [0.05, 0, 0]);
    this.addBox(pelvis, bodyW, bodyH * 0.9, 0.96, [0, 0.06, 0], [0, 0, 0], m.skinMat);
    this.addBox(pelvis, bodyW * 0.72, bodyH * 0.24, 0.86, [0, -bodyH * 0.42, 0.02], [0.06, 0, 0], m.bellyMat);
    // Pubic boot / ilium crest detail
    this.addBox(pelvis, bodyW * 0.34, bodyH * 0.16, 0.88, [0, bodyH * 0.5, 0], [0, 0, 0], m.darkMat);

    // 3-Segment Stepped Torso (Narrow Waist -> Deep Ribcage -> Sloped Shoulders)
    const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.06, 0.46], [-0.08, 0, 0]);
    // Waist
    this.addBox(chest, bodyW * 0.88, bodyH * 0.82, 0.46, [0, 0.0, 0.16], [-0.04, 0, 0], m.skinMat);
    // Deep barrel ribcage
    this.addBox(chest, bodyW * 1.12, bodyH * 1.06, 0.96, [0, 0.02, 0.72], [0.04, 0, 0], m.skinMat);
    this.addBox(chest, bodyW * 0.82, bodyH * 0.28, 0.92, [0, -bodyH * 0.48, 0.72], [0.06, 0, 0], m.bellyMat);
    // Sloped pectoral shoulder block
    this.addBox(chest, bodyW * 0.92, bodyH * 0.84, 0.52, [0, 0.06, 1.28], [0.16, 0, 0], m.skinMat);
    // Dorsal spine osteoderms / feather ridge embedded flush inside torso
    const scuteCount = isCerato ? 6 : isDromaeo ? 5 : 4;
    for (let i = 0; i < scuteCount; i++) {
      const zPos = 0.2 + i * (1.05 / scuteCount);
      const yAnchor = zPos < 0.38 ? bodyH * 0.38 : zPos > 1.05 ? bodyH * 0.42 : bodyH * 0.48;
      this.addBox(
        chest,
        bodyW * (isDromaeo || isNanuq ? 0.34 : 0.18),
        isCerato ? 0.16 : isDromaeo || isNanuq ? 0.11 : 0.1,
        0.18,
        [0, yAnchor, zPos],
        [0, 0, 0],
        m.accentMat
      );
    }
    if (isNanuq || isImpero || isBalaur || isOviraptorosaur || isBeipiao || isBambi) {
      // Polar winter feather mantle or shaggy proto-feathered / iridescent dorsal plumage ruff
      this.addBox(chest, bodyW * 1.16, bodyH * (isBeipiao ? 0.34 : 0.24), 0.78, [0, bodyH * 0.44, 0.82], [0.06, 0, 0], isBalaur || isOviraptorosaur || isBeipiao ? m.secondaryMat : m.accentMat);
    }
    if (isAdasaurus || isChindesaurus) {
      // Crisp cream-barred stripes along back & flanks (Adasaurus & Chinle Chindesaurus!)
      for (let b = 0; b < 3; b++) {
        this.addBox(chest, bodyW * 1.14, bodyH * 0.16, 0.14, [0, bodyH * 0.34, 0.42 + b * 0.32], [0.04, 0, 0], m.secondaryMat);
      }
    }

    // Multi-Segment S-Curved Neck (tight overlapping bone joints so zero gaps appear)
    let headParent: THREE.Group;
    if (isOstrich || isAlvarezsaur || isOviraptorosaur || isBeipiao) {
      const n1 = this.makeBone(bones, 'neck_01', chest, [0, 0.2, 1.4], [-0.58, 0, 0]);
      this.addBox(n1, 0.3, 0.32, 0.52, [0, 0, 0.2], [0, 0, 0], m.skinMat);
      const n2 = this.makeBone(bones, 'neck_02', n1, [0, 0, 0.4], [-0.24, 0, 0]);
      this.addBox(n2, 0.25, 0.27, 0.5, [0, 0, 0.18], [0, 0, 0], m.skinMat);
      const n3 = this.makeBone(bones, 'neck_03', n2, [0, 0, 0.38], [0.22, 0, 0]);
      this.addBox(n3, 0.22, 0.23, 0.46, [0, 0, 0.16], [0, 0, 0], m.skinMat);
      const n4 = this.makeBone(bones, 'neck_04', n3, [0, 0, 0.34], [0.64, 0, 0]);
      this.addBox(n4, 0.2, 0.21, 0.38, [0, 0, 0.14], [0, 0, 0], m.skinMat);
      headParent = n4;
    } else if (isDromaeo) {
      const n1 = this.makeBone(bones, 'neck_01', chest, [0, 0.12, 1.4], [-0.46, 0, 0]);
      this.addBox(n1, isAchillobator ? 0.32 : 0.24, isAchillobator ? 0.34 : 0.26, 0.44, [0, 0, 0.16], [0, 0, 0], m.skinMat);
      const n2 = this.makeBone(bones, 'neck_02', n1, [0, 0.02, 0.32], [-0.18, 0, 0]);
      this.addBox(n2, isAchillobator ? 0.28 : 0.21, isAchillobator ? 0.30 : 0.23, 0.42, [0, 0, 0.15], [0, 0, 0], m.skinMat);
      const n3 = this.makeBone(bones, 'neck_03', n2, [0, 0.02, 0.3], [0.5, 0, 0]);
      this.addBox(n3, isAchillobator ? 0.25 : 0.19, isAchillobator ? 0.26 : 0.2, 0.36, [0, 0, 0.12], [0, 0, 0], m.skinMat);
      headParent = n3;
    } else {
      const n1 = this.makeBone(bones, 'neck_01', chest, [0, 0.14, 1.4], [-0.38, 0, 0]);
      this.addBox(n1, bodyW * 0.68, bodyH * 0.64, 0.54, [0, 0, 0.18], [0, 0, 0], m.skinMat);
      this.addBox(n1, bodyW * 0.48, bodyH * 0.18, 0.48, [0, -bodyH * 0.28, 0.18], [0, 0, 0], m.bellyMat);

      const n2 = this.makeBone(bones, 'neck_02', n1, [0, 0.03, 0.36], [-0.14, 0, 0]);
      this.addBox(n2, bodyW * 0.6, bodyH * 0.56, 0.52, [0, 0, 0.16], [0, 0, 0], m.skinMat);

      const n3 = this.makeBone(bones, 'neck_03', n2, [0, 0.02, 0.34], [0.42, 0, 0]);
      this.addBox(n3, bodyW * 0.56, bodyH * 0.5, 0.46, [0, 0, 0.14], [0, 0, 0], m.skinMat);
      headParent = n3;
    }

    // Detailed Multi-Cube Skull (overlapping neck_03 cleanly)
    const head = this.makeBone(bones, 'head', headParent, [0, 0.03, isOstrich || isDromaeo || isAlvarezsaur || isOviraptorosaur || isBeipiao ? 0.24 : 0.28], [0.1, 0, 0]);

    const hasBanditMask =
      isDromaeo ||
      isOstrich ||
      species.id === 'sinosauropteryx' ||
      species.id === 'compsognathus' ||
      species.id === 'deltadromeus';

    if (isBeipiao) {
      // BEIPIAOSAURUS INEXPECTUS: Shaggy proto-feathered therizinosaur head, long filamentous neck tufts & leafy-fern beak!
      this.addBox(head, 0.24, 0.24, 0.34, [0, 0.02, 0.15], [0, 0, 0], m.skinMat);
      this.addBox(head, 0.18, 0.12, 0.28, [0, 0.16, 0.02], [-0.24, 0, 0], m.secondaryMat);
      this.addBox(head, 0.16, 0.14, 0.36, [0, -0.01, 0.44], [0.08, 0, 0], m.beakMat);
      this.addPixelEyes(head, 0.12, 0.05, 0.18, 0.082, m.eyeMat, m.accentMat, m.darkMat);
      const jaw = this.makeBone(bones, 'jaw', head, [0, -0.07, 0.12], [0, 0, 0]);
      this.addBox(jaw, 0.14, 0.08, 0.46, [0, -0.02, 0.22], [0, 0, 0], m.beakMat);
    } else if (isOviraptorosaur) {
      // OVIRAPTOROSAURS (Chirostenotes, Citipati, Citipes): Rounded cassowary-like cranial crest + curved toothless beak!
      const crestH = isCitipati ? 1.32 : isCitipes ? 0.72 : 1.0;
      this.addBox(head, 0.22, 0.24, 0.30, [0, 0.02, 0.14], [0, 0, 0], m.skinMat);
      // Rounded oviraptorosaur crest dome rising above skull
      this.addBox(head, 0.08, 0.24 * crestH, 0.32, [0, 0.18 + 0.06 * crestH, 0.22], [-0.08, 0, 0], m.accentMat);
      this.addBox(head, 0.065, 0.16 * crestH, 0.22, [0, 0.28 + 0.10 * crestH, 0.20], [-0.12, 0, 0], m.secondaryMat);
      // Curved toothless parrot-like beak
      this.addBox(head, 0.14, 0.15, 0.26, [0, -0.01, 0.38], [0.18, 0, 0], m.beakMat);
      this.addBox(head, 0.10, 0.10, 0.14, [0, -0.05, 0.52], [0.38, 0, 0], m.hornMat);
      this.addPixelEyes(head, 0.115, 0.05, 0.18, 0.082, m.eyeMat, m.accentMat, m.darkMat);
      const jaw = this.makeBone(bones, 'jaw', head, [0, -0.08, 0.12], [0, 0, 0]);
      this.addBox(jaw, 0.12, 0.09, 0.36, [0, -0.02, 0.18], [0.06, 0, 0], m.beakMat);
    } else if (isOstrich) {
      // ORNITHOMIMUS / TIMIMUS: Sleek avian polar runner skull with crisp beak + feathered ruff on Timimus
      this.addBox(head, 0.22, 0.22, 0.3, [0, 0.02, 0.14], [0, 0, 0], m.skinMat);
      this.addBox(head, 0.14, 0.12, 0.34, [0, 0.0, 0.42], [0.06, 0, 0], m.beakMat);
      if (isTimimus) {
        // Feathered occipital polar tuft + larger bright twilight eyes
        this.addBox(head, 0.18, 0.10, 0.24, [0, 0.14, 0.02], [-0.28, 0, 0], m.accentMat);
        this.addPixelEyes(head, 0.115, 0.05, 0.18, 0.092, m.eyeMat, m.accentMat, m.darkMat, hasBanditMask);
      } else {
        this.addPixelEyes(head, 0.11, 0.05, 0.18, 0.075, m.eyeMat, m.accentMat, m.darkMat, hasBanditMask);
      }
      const jaw = this.makeBone(bones, 'jaw', head, [0, -0.06, 0.12], [0, 0, 0]);
      this.addBox(jaw, 0.13, 0.07, 0.46, [0, -0.02, 0.22], [0, 0, 0], m.beakMat);
    } else if (isAlvarezsaur) {
      // ACHILLESAURUS MANAZZONEI: Narrow pointed insectivore snout + crest accent + bright eyes
      this.addBox(head, 0.24, 0.23, 0.32, [0, 0.02, 0.15], [0, 0, 0], m.skinMat);
      this.addBox(head, 0.15, 0.13, 0.42, [0, -0.01, 0.46], [0.06, 0, 0], m.skinMat);
      this.addBox(head, 0.16, 0.07, 0.22, [0, 0.13, 0.04], [-0.24, 0, 0], m.accentMat);
      this.addPixelEyes(head, 0.12, 0.05, 0.18, 0.08, m.eyeMat, m.accentMat, m.darkMat);
      const jaw = this.makeBone(bones, 'jaw', head, [0, -0.06, 0.12], [0, 0, 0]);
      this.addBox(jaw, 0.14, 0.07, 0.50, [0, -0.02, 0.24], [0, 0, 0], m.bellyMat);
    } else if (isDromaeo) {
      // DROMAEOSAURID RAPTOR (Saurornitholestes / Atrociraptor / Buitreraptor / Imperobator / Acheroraptor / Achillobator)
      const skullW = isAchillobator ? 0.36 : isImpero ? 0.34 : isAcheroraptor ? 0.26 : isBuitre ? 0.24 : 0.28;
      const skullH = isAchillobator ? 0.34 : isImpero ? 0.31 : isAcheroraptor ? 0.24 : isBuitre ? 0.22 : 0.26;
      const snoutL = isBuitre ? 0.66 : isAcheroraptor ? 0.62 : isAchillobator ? 0.56 : isImpero ? 0.56 : 0.48;
      const snoutW = skullW * (isBuitre || isAcheroraptor ? 0.58 : 0.74);
      const snoutH = skullH * (isBuitre || isAcheroraptor ? 0.56 : 0.72);
      this.addBox(head, skullW, skullH, 0.36, [0, 0.03, 0.16], [0, 0, 0], m.skinMat);
      this.addBox(head, snoutW, snoutH, snoutL, [0, 0.02, 0.3 + snoutL * 0.4], [0.05, 0, 0], m.skinMat);
      // Scaly extra-oral maxillary lips enclosing resting ziphodont teeth
      for (const side of [-1, 1]) {
        this.addBox(head, 0.032, 0.052, snoutL * 0.96, [side * (snoutW * 0.48), -skullH * 0.24, 0.30 + snoutL * 0.42], [0.05, 0, 0], m.skinMat);
      }
      // Swept-back feathered head crest cuboids
      this.addBox(head, skullW * 0.56, isAchillobator ? 0.11 : 0.08, isAchillobator ? 0.34 : 0.28, [0, skullH * 0.46, 0.02], [-0.24, 0, 0], isAchillobator ? m.secondaryMat : m.accentMat);
      this.addPixelEyes(head, skullW * 0.5, 0.07, 0.24, 0.072, m.eyeMat, m.accentMat, m.darkMat, hasBanditMask);
      this.addToothRow(head, 5, skullW * 0.23, -skullH * 0.23, 0.32, 0.3 + snoutL * 0.80, 0.022, isAchillobator ? 0.046 : 0.036, true, m.teethMat);

      const jaw = this.makeBone(bones, 'jaw', head, [0, -skullH * 0.26, 0.12], [0.04, 0, 0]);
      this.addBox(jaw, skullW * 0.68, skullH * 0.32, 0.26, [0, -0.03, 0.12], [0, 0, 0], m.skinMat);
      const jawSnoutW = skullW * (isBuitre || isAcheroraptor ? 0.46 : 0.56);
      this.addBox(jaw, jawSnoutW, skullH * 0.26, snoutL * 0.9, [0, -0.03, 0.24 + snoutL * 0.4], [0, 0, 0], m.bellyMat);
      for (const side of [-1, 1]) {
        this.addBox(jaw, 0.028, 0.044, snoutL * 0.88, [side * (jawSnoutW * 0.46), 0.015, 0.24 + snoutL * 0.40], [0, 0, 0], m.skinMat);
      }
      this.addToothRow(jaw, 4, skullW * 0.18, 0.02, 0.24, 0.24 + snoutL * 0.76, 0.018, isAchillobator ? 0.036 : 0.028, false, m.teethMat);
    } else {
      // APEX THEROPOD SKULL (Gorgosaurus, Albertosaurus, Tromerosaurus, Tyrannosaurus, Allosaurus, Ceratosaurus, Abelisaurus)
      const skullW = isRex ? 0.66 : isAbelisaur ? 0.52 : isTromero ? 0.48 : 0.5;
      const skullH = isRex ? 0.62 : isAbelisaur ? 0.56 : isTromero ? 0.46 : 0.48;
      const snoutL = isRex ? 0.84 : isAbelisaur ? 0.46 : isTromero ? 0.76 : 0.78;
      const maxillaW = skullW * (isAbelisaur ? 0.82 : 0.72);

      // Cranium & cheek masseter muscles
      this.addBox(head, skullW, skullH, isAbelisaur ? 0.52 : 0.58, [0, 0.06, 0.24], [0, 0, 0], m.skinMat);
      for (const side of [-1, 1]) {
        this.addBox(head, skullW * 0.22, skullH * 0.56, 0.38, [side * skullW * 0.5, -0.06, 0.16], [0, 0, 0], m.accentMat);
      }
      // Sculpted Upper Maxilla / Snout + Nasal Ridge + Rounded Premaxilla Tip
      this.addBox(head, maxillaW, skullH * (isAbelisaur ? 0.86 : 0.66), snoutL, [0, isAbelisaur ? 0.02 : 0.04, 0.44 + snoutL * 0.42], [isAbelisaur ? 0.12 : 0.05, 0, 0], m.skinMat);
      this.addBox(head, skullW * (isAbelisaur ? 0.56 : 0.44), skullH * (isAbelisaur ? 0.28 : 0.24), snoutL * 0.92, [0, skullH * 0.44, 0.42 + snoutL * 0.4], [0.1, 0, 0], m.accentMat);
      this.addBox(head, skullW * (isAbelisaur ? 0.72 : 0.58), skullH * (isAbelisaur ? 0.74 : 0.54), 0.22, [0, -0.02, 0.46 + snoutL * 0.9], [0.18, 0, 0], m.skinMat);
      // Scaly extra-oral maxillary lips enclosing resting ziphodont teeth
      for (const side of [-1, 1]) {
        this.addBox(head, 0.055, 0.095, snoutL * 1.04, [side * (maxillaW * 0.48), -skullH * 0.23, 0.44 + snoutL * 0.44], [0.05, 0, 0], m.skinMat);
      }

      // Lacrimal Brow Crests embedded flush into skull cranium
      // Tromerosaurus: distinct forward-pointing "Lonely Mountain" lacrimal eye-horns!
      for (const side of [-1, 1]) {
        if (isTromero) {
          this.addSteppedHorn(
            head,
            0.34,
            0.105,
            [side * skullW * 0.36, skullH * 0.32, 0.46],
            [0.92, side * 0.16, -side * 0.18],
            -0.08,
            m.accentMat,
            3
          );
          this.addBox(
            head,
            0.055,
            0.065,
            0.12,
            [side * skullW * 0.40, skullH * 0.42, 0.74],
            [0.92, side * 0.16, -side * 0.18],
            m.hornMat
          );
        } else if (isAbelisaur) {
          // Abelisaurus: thick sculpted dorsal brow & postorbital osteoderm bosses along deep square cranium
          this.addBox(
            head,
            0.14,
            0.13,
            0.44,
            [side * skullW * 0.38, skullH * 0.44, 0.42],
            [0.06, side * 0.06, -side * 0.14],
            m.accentMat
          );
          this.addBox(
            head,
            0.10,
            0.12,
            0.18,
            [side * skullW * 0.44, skullH * 0.34, 0.22],
            [-0.12, 0, -side * 0.22],
            m.hornMat
          );
        } else {
          const crestH = isAllo ? 0.2 : 0.13;
          this.addBox(
            head,
            0.11,
            crestH,
            0.26,
            [side * skullW * 0.34, skullH * 0.34, 0.48],
            [-0.18, side * 0.1, -side * 0.16],
            m.accentMat
          );
        }
      }

      // Ceratosaurus iconic nasal horn cube or Appalachiosaurus low 6-bump nasal crest!
      if (isCerato) {
        this.addSteppedHorn(head, 0.36, 0.12, [0, skullH * 0.42, 1.02], [0.16, 0, 0], -0.1, m.hornMat, 3);
      } else if (isAppalachio || isBistahi) {
        for (let nb = 0; nb < 5; nb++) {
          this.addBox(head, 0.12, 0.08 + (nb % 2) * 0.03, 0.11, [0, skullH * 0.46, 0.56 + nb * 0.14], [0.06, 0, 0], m.hornMat);
        }
      }

      // Pixel-Grid Eyes (with dark bandit mask on agile open-floodplain taxa)
      this.addPixelEyes(head, skullW * 0.5, 0.14, 0.38, 0.11, m.eyeMat, m.accentMat, m.darkMat, hasBanditMask);

      // Medially recessed tooth cubes enclosed behind extra-oral lips when jaws rest closed
      this.addToothRow(
        head,
        isRex ? 7 : 6,
        skullW * 0.24,
        -skullH * 0.24,
        0.54,
        0.48 + snoutL * 0.86,
        0.042,
        isRex ? 0.082 : 0.065,
        true,
        m.teethMat
      );

      // Hinged Lower Jaw + Scaly Lower Lip Margin + Recessed Lower Tooth Row
      const jaw = this.makeBone(bones, 'jaw', head, [0, -skullH * 0.28, 0.22], [0.06, 0, 0]);
      const dentaryW = skullW * 0.58;
      this.addBox(jaw, skullW * 0.72, skullH * (isBistahi ? 0.46 : 0.36), 0.42, [0, -0.06, 0.2], [0, 0, 0], m.skinMat);
      this.addBox(jaw, dentaryW, skullH * (isBistahi ? 0.36 : 0.28), snoutL * 0.94, [0, -0.06, 0.36 + snoutL * 0.44], [0, 0, 0], m.bellyMat);
      for (const side of [-1, 1]) {
        this.addBox(jaw, 0.048, 0.075, snoutL * 0.94, [side * (dentaryW * 0.47), 0.015, 0.36 + snoutL * 0.44], [0, 0, 0], m.skinMat);
      }
      this.addToothRow(
        jaw,
        5,
        skullW * 0.19,
        0.04,
        0.38,
        0.36 + snoutL * 0.80,
        0.036,
        0.056,
        false,
        m.teethMat
      );
    }

    // Articulated Forearms / Clawed Arms (extra long grasping claws on Beipiaosaurus, long wing arms on Bambiraptor/Oviraptorosaurs)
    const armLenScale = isAlvarezsaur ? 0.24 : isAbelisaur ? 0.28 : isBalaur ? 0.72 : isOstrich || isOviraptorosaur || isBeipiao || isBambi ? 1.55 : isDromaeo ? 1.25 : twoFingers ? 0.62 : 1.0;
    for (const side of [-1, 1] as const) {
      const suffix = side < 0 ? 'L' : 'R';
      const arm = this.makeBone(
        bones,
        `arm_${suffix}`,
        chest,
        [side * (bodyW * 0.42), -bodyH * 0.2, 1.16],
        [isAbelisaur || isAlvarezsaur ? 0.65 : isBalaur ? 0.50 : 0.42, 0, side * (isAbelisaur || isAlvarezsaur ? 0.18 : 0.08)]
      );
      const hLen = 0.42 * armLenScale;
      const fLen = 0.38 * armLenScale;
      // Shoulder socket cap embedded into chest
      this.addBox(arm, isAbelisaur || isAlvarezsaur ? 0.10 : 0.15, isAbelisaur || isAlvarezsaur ? 0.11 : 0.16, isAbelisaur || isAlvarezsaur ? 0.11 : 0.16, [-side * 0.04, -0.02, 0], [0, 0, 0], m.skinMat);
      this.addBox(arm, isAbelisaur || isAlvarezsaur ? 0.08 : isBalaur ? 0.15 : 0.13, hLen, isAbelisaur || isAlvarezsaur ? 0.09 : isBalaur ? 0.16 : 0.14, [0, -hLen * 0.46, 0], [0, 0, 0], m.skinMat);

      const forearm = new THREE.Group();
      forearm.position.set(0, -hLen * 0.88, 0);
      forearm.rotation.x = isAbelisaur || isAlvarezsaur ? -0.45 : isBalaur ? -0.78 : -0.88;
      arm.add(forearm);
      this.addBox(forearm, isAbelisaur || isAlvarezsaur ? 0.065 : isBalaur ? 0.12 : 0.1, fLen, isAbelisaur || isAlvarezsaur ? 0.075 : isBalaur ? 0.13 : 0.11, [0, -fLen * 0.45, 0], [0, 0, 0], m.skinMat);

      // Shafted forelimb wing feathers on ADULT Ornithomimus/Ostrich-mimics (juveniles stay downy/wingless!) plus Dromaeosaurids, Oviraptorosaurs & Beipiaosaurus
      if ((isOstrich && !isJuvenile) || isDromaeo || isOviraptorosaur || isBeipiao) {
        const vaneCount = isBalaur ? 3 : isOstrich ? 5 : 4;
        for (let f = 0; f < vaneCount; f++) {
          this.addBox(
            forearm,
            0.045,
            fLen * (isBalaur ? 0.48 : isCitipati || isOstrich ? 0.62 : 0.56),
            isAchillobator ? 0.28 : isBalaur ? 0.18 : isCitipati || isOstrich ? 0.28 : isDromaeo || isOviraptorosaur || isBeipiao ? 0.24 : 0.26,
            [side * 0.02, -fLen * (0.18 + f * (isBalaur ? 0.26 : isOstrich ? 0.19 : 0.22)), isBalaur ? -0.10 : -0.13],
            [0.12, 0, 0],
            (isAchillobator || isAdasaurus || isBalaur || isOviraptorosaur || isBeipiao || isOstrich) && f % 2 === 1 ? m.secondaryMat : m.accentMat
          );
        }
      }

      // 1 robust digging thumb-claw on Achillesaurus, 2 on Abelisaurus/Tyrannosaurs/Balaur, 3 curved claws on Therizinosaurs & Theropods
      const fingerCount = isAlvarezsaur ? 1 : isAbelisaur ? 2 : twoFingers ? 2 : 3;
      const clawScale = isBeipiao ? 2.15 : isAlvarezsaur ? 1.45 : isOviraptorosaur ? 1.18 : isAbelisaur ? 0.42 : isBalaur ? 0.92 : 1.0;
      for (let f = 0; f < fingerCount; f++) {
        const fx = (f - (fingerCount - 1) / 2) * (0.065 * clawScale);
        this.addBox(forearm, 0.045 * clawScale, 0.11 * clawScale, 0.055 * clawScale, [fx, -fLen - 0.035 * clawScale, 0.02], [0.22, 0, 0], m.skinMat);
        this.addBox(forearm, 0.036 * clawScale, 0.14 * clawScale, 0.045 * clawScale, [fx, -fLen - 0.12 * clawScale, 0.07 * clawScale], [0.68, 0, 0], m.clawMat);
      }
    }

    // Powerful 4-Segment Digitigrade Hind Legs (stout stocky feathered legs on Balaur bondoc!)
    const legDims: LegDims = isOstrich || isAlvarezsaur || isOviraptorosaur
      ? {
          thighW: 0.24, thighH: 0.62, thighD: 0.34,
          shinW: 0.15, shinH: 0.72, shinD: 0.18,
          ankleW: 0.11, ankleH: 0.54, ankleD: 0.13,
          footW: 0.28, footH: 0.1, footD: 0.42,
          clawLen: 0.14,
          hasDewclaw: false,
        }
      : isBalaur
        ? {
            thighW: 0.30, thighH: 0.44, thighD: 0.38,
            shinW: 0.21, shinH: 0.42, shinD: 0.24,
            ankleW: 0.16, ankleH: 0.25, ankleD: 0.18,
            footW: 0.32, footH: 0.10, footD: 0.36,
            clawLen: 0.15,
            hasDewclaw: false,
          }
        : isDromaeo
          ? {
              thighW: isAchillobator ? 0.30 : 0.24, thighH: isAchillobator ? 0.58 : 0.52, thighD: isAchillobator ? 0.38 : 0.32,
              shinW: isAchillobator ? 0.19 : 0.15, shinH: isAchillobator ? 0.56 : 0.52, shinD: isAchillobator ? 0.22 : 0.18,
              ankleW: isAchillobator ? 0.14 : 0.11, ankleH: isAchillobator ? 0.36 : 0.34, ankleD: isAchillobator ? 0.16 : 0.13,
              footW: isAchillobator ? 0.31 : 0.26, footH: 0.09, footD: isAchillobator ? 0.38 : 0.34,
              clawLen: 0.14,
              hasDewclaw: false,
            }
          : {
              thighW: isRex ? 0.44 : 0.36, thighH: 0.88, thighD: isRex ? 0.64 : 0.54,
              shinW: isRex ? 0.28 : 0.23, shinH: 0.78, shinD: isRex ? 0.34 : 0.28,
              ankleW: isRex ? 0.2 : 0.17, ankleH: 0.5, ankleD: isRex ? 0.22 : 0.18,
              footW: isRex ? 0.46 : 0.38, footH: 0.15, footD: 0.56,
              clawLen: isRex ? 0.22 : 0.19,
              hasDewclaw: true,
            };

    for (const side of [-1, 1] as const) {
      this.addDigitigradeHindLeg(bones, pelvis, side, [side * (bodyW * 0.46), -0.06, -0.02], legDims, m.skinMat, m.accentMat, m.clawMat, 'thigh');
      // Hyperextendable Sickle Claw(s) on inner hind foot for Dromaeosaurids & Balaur bondoc!
      if (isDromaeo) {
        const suf = side < 0 ? 'L' : 'R';
        const footNode = bones.get(`foot_${suf}`);
        if (isBalaur) {
          // Balaur bondoc: stout feathered leg trouser cuffs on shin & ankle + DOUBLE sickle claws (digits I + II)!
          const shinNode = bones.get(`shin_${suf}`);
          if (shinNode) {
            this.addBox(shinNode.group, 0.25, 0.22, 0.28, [0, -0.22, -0.04], [0.12, 0, 0], m.secondaryMat);
            this.addBox(shinNode.group, 0.22, 0.16, 0.24, [side * 0.02, -0.34, -0.05], [0.18, 0, 0], m.accentMat);
          }
          const ankleNode = bones.get(`ankle_${suf}`);
          if (ankleNode) {
            this.addBox(ankleNode.group, 0.18, 0.16, 0.20, [0, -0.10, -0.04], [-0.14, 0, 0], m.secondaryMat);
          }
          if (footNode) {
            // Digit II hyperextendable sickle claw
            this.addSteppedHorn(
              footNode.group,
              0.27,
              0.055,
              [-side * 0.12, 0.05, 0.11],
              [-0.80, -side * 0.10, side * 0.10],
              0.24,
              m.clawMat,
              3
            );
            // Digit I functional hypertrophied DOUBLE sickle claw right beside Digit II!
            this.addSteppedHorn(
              footNode.group,
              0.25,
              0.052,
              [-side * 0.185, 0.05, 0.05],
              [-0.76, -side * 0.24, side * 0.16],
              0.24,
              m.clawMat,
              3
            );
          }
        } else if (footNode) {
          // Adasaurus mongoliensis: noticeably smaller/reduced sickle claw on toe II!
          const sickleLen = isAchillobator ? 0.34 : isAdasaurus ? 0.14 : 0.26;
          const sickleW = isAchillobator ? 0.068 : isAdasaurus ? 0.036 : 0.052;
          this.addSteppedHorn(
            footNode.group,
            sickleLen,
            sickleW,
            [-side * (isAchillobator ? 0.13 : 0.11), 0.05, 0.10],
            [-0.78, -side * 0.12, side * 0.12],
            0.22,
            m.clawMat,
            isAdasaurus ? 2 : 3
          );
        }
      }
    }

    // Balanced Horizontal 5-Segment Tapering Tail
    const theropodTailGroups = this.addTailChain(
      bones,
      pelvis,
      [0, 0.14, -0.44],
      {
        baseW: bodyW * 0.72,
        baseH: bodyH * 0.68,
        segLengths: isBalaur ? [0.64, 0.66, 0.64, 0.60, 0.56] : isDromaeo ? [0.76, 0.78, 0.78, 0.76, 0.74] : isAlvarezsaur ? [0.72, 0.74, 0.72, 0.68, 0.64] : [0.84, 0.82, 0.76, 0.72, 0.68],
        pitches: [-0.04, 0.02, 0.04, 0.03, 0.02],
        taper: 0.14,
        dorsalRidge: !isOstrich && !isDromaeo && !isAlvarezsaur,
        featherFan: isOstrich || isDromaeo,
      },
      m.skinMat,
      m.bellyMat,
      m.accentMat,
      m.hornMat
    );
    if (isAlvarezsaur) {
      // Achillesaurus: bold dark-barred tail bands along all 5 slender tail segments
      for (let t = 0; t < theropodTailGroups.length; t++) {
        const tg = theropodTailGroups[t];
        const bw = Math.max(0.11, 0.28 - t * 0.035);
        this.addBox(tg, bw, bw * 0.92, 0.16, [0, 0, -0.22], [0, 0, 0], m.secondaryMat);
        this.addBox(tg, bw * 0.94, bw * 0.86, 0.14, [0, 0, -0.48], [0, 0, 0], m.secondaryMat);
      }
    } else if ((isAcheroraptor || isAdasaurus || isBalaur) && theropodTailGroups[3] && theropodTailGroups[4]) {
      // Acheroraptor charcoal-rust chevron, Adasaurus rust-cream barred tail fan, Balaur slate-copper iridescent fan
      for (const idx of [3, 4]) {
        const tg = theropodTailGroups[idx];
        for (const side of [-1, 1]) {
          this.addBox(tg, isBalaur ? 0.24 : 0.28, 0.055, 0.16, [side * 0.16, 0.01, -0.24], [0, side * 0.28, 0], m.secondaryMat);
          this.addBox(tg, isBalaur ? 0.20 : 0.24, 0.05, 0.14, [side * 0.14, 0.01, -0.52], [0, side * 0.28, 0], m.secondaryMat);
        }
      }
    }
  }

  // =========================================================================
  // 3. ORNITHOPOD (Parasaurolophus, Corythosaurus, Edmontosaurus)
  // =========================================================================
  private static buildOrnithopod(
    species: Species,
    root: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ) {
    const isPara = species.id === 'parasaurolophus';
    const isCory = species.id === 'corythosaurus';
    const isBrachylopho = species.id === 'brachylophosaurus_canadensis';
    const isEdmonto = species.id === 'edmontosaurus' || species.id === 'ugrunaaluk';
    const isAcristavus = species.id === 'acristavus' || Boolean(species.traits.uncrestedFlatSkull);
    const isAdelolophus = species.id === 'adelolophus' || Boolean(species.traits.emergingParasaurolophinCrest);
    const isFostoria = species.id === 'fostoria';
    const isWeewarra = species.id === 'weewarrasaurus';
    const isLeaellyn = species.id === 'leaellynasaura';
    const isTrinisaura = species.id === 'trinisaura';
    const isQantas = species.id === 'qantassaurus';
    const isAtlascopco = species.id === 'atlascopcosaurus';
    const isDiluvicursor = species.id === 'diluvicursor';
    const isGalleono = species.id === 'galleonosaurus';
    const isFulguro = species.id === 'fulgurotherium';
    const isAgileElasmaria = isAtlascopco || isDiluvicursor || isGalleono || isFulguro;
    const isPolarBiped = isLeaellyn || isQantas || isTrinisaura || isAgileElasmaria;
    const isAdynomo = !isAcristavus && !isAdelolophus && (species.id === 'adynomosaurus' || isWeewarra || Boolean(species.traits.slenderForelimbs));
    const isPlesio = !isAcristavus && !isAdelolophus && !isAdynomo && !isFostoria && !isPolarBiped && (species.id === 'plesiolophus' || Boolean(species.traits.archedNasals));

    // Muscular High Hips / Pelvis (compact polar bipeds for Australian & Antarctic Elasmaria)
    const bodyScaleX = isLeaellyn || isGalleono || isFulguro ? 0.68 : isTrinisaura || isAtlascopco ? 0.74 : isDiluvicursor ? 0.78 : isQantas ? 0.84 : isWeewarra ? 0.72 : isAdynomo ? 0.80 : isFostoria ? 0.90 : isPlesio ? 0.88 : 1.0;
    const pelvis = this.makeBone(bones, 'pelvis', root, [0, 1.72, -0.32], [0.06, 0, 0]);
    this.addBox(pelvis, 1.02 * bodyScaleX, 1.06, 1.08, [0, 0.06, 0], [0, 0, 0], m.skinMat);
    this.addBox(pelvis, 0.78 * bodyScaleX, 0.26, 0.96, [0, -0.48, 0.02], [0.04, 0, 0], m.bellyMat);
    this.addBox(pelvis, 0.24 * bodyScaleX, 0.22, 0.92, [0, 0.62, 0], [0, 0, 0], m.accentMat);

    // 3-Segment Arched Hadrosaur Torso
    const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.04, 0.54], [0.08, 0, 0]);
    this.addBox(chest, 0.96 * bodyScaleX, 1.0, 0.52, [0, 0.0, 0.18], [-0.04, 0, 0], m.skinMat);
    this.addBox(chest, 1.12 * bodyScaleX, 1.14, 1.02, [0, -0.04, 0.78], [0.08, 0, 0], m.skinMat);
    this.addBox(chest, 0.84 * bodyScaleX, 0.28, 0.96, [0, -0.58, 0.78], [0.06, 0, 0], m.bellyMat);
    this.addBox(chest, (isAdynomo || isPolarBiped ? 0.76 : 0.92) * bodyScaleX, isAdynomo || isPolarBiped ? 0.80 : 0.88, 0.56, [0, -0.1, 1.38], [0.16, 0, 0], m.skinMat);
    // Tall neural-spine dorsal ridge cubes embedded flush along curved torso
    for (let i = 0; i < 5; i++) {
      const zPos = 0.18 + i * 0.3;
      const yAnchor = i === 0 ? 0.44 : i === 4 ? 0.32 : 0.48 - i * 0.04;
      this.addBox(chest, 0.18, 0.18, 0.26, [0, yAnchor, zPos], [0.08, 0, 0], m.accentMat);
    }
    if (isAdelolophus || isBrachylopho) {
      // Amber / mossy-teal flank & dorsal stripes over olive-tan hide
      for (let s = 0; s < 4; s++) {
        this.addBox(chest, 1.15 * bodyScaleX, 0.56, 0.14, [0, 0.12, 0.28 + s * 0.30], [0.08, 0, 0], m.secondaryMat);
      }
      this.addBox(pelvis, 1.05 * bodyScaleX, 0.52, 0.16, [0, 0.16, -0.10], [0.04, 0, 0], m.secondaryMat);
    }

    // 4-Segment S-Curved Hadrosaur Neck (overlapping joints)
    const n1 = this.makeBone(bones, 'neck_01', chest, [0, 0.02, 1.52], [-0.48, 0, 0]);
    this.addBox(n1, 0.6 * bodyScaleX, 0.64, 0.58, [0, 0, 0.2], [0, 0, 0], m.skinMat);
    this.addBox(n1, 0.46 * bodyScaleX, 0.18, 0.52, [0, -0.28, 0.2], [0, 0, 0], m.bellyMat);

    const n2 = this.makeBone(bones, 'neck_02', n1, [0, 0.02, 0.4], [-0.26, 0, 0]);
    this.addBox(n2, 0.5 * bodyScaleX, 0.54, 0.54, [0, 0, 0.18], [0, 0, 0], m.skinMat);

    const n3 = this.makeBone(bones, 'neck_03', n2, [0, 0.02, 0.38], [0.18, 0, 0]);
    this.addBox(n3, 0.44 * bodyScaleX, 0.46, 0.5, [0, 0, 0.16], [0, 0, 0], m.skinMat);

    const n4 = this.makeBone(bones, 'neck_04', n3, [0, 0, 0.34], [0.54, 0, 0]);
    this.addBox(n4, 0.4 * bodyScaleX, 0.42, 0.42, [0, 0, 0.14], [0, 0, 0], m.skinMat);

    // Multi-Cube Skull (Short deep stubby snout on Qantassaurus; big twilight eyes on Leaellynasaura)
    const head = this.makeBone(bones, 'head', n4, [0, 0.04, 0.26], [0.08, 0, 0]);
    if (isQantas) {
      // QANTASSAURUS INTREPIDUS: Deep, short-snouted sturdy polar herbivore skull
      this.addBox(head, 0.46, 0.52, 0.54, [0, 0.05, 0.22], [0, 0, 0], m.skinMat);
      this.addBox(head, 0.36, 0.38, 0.32, [0, -0.02, 0.56], [0.24, 0, 0], m.skinMat);
      this.addBox(head, 0.34, 0.22, 0.20, [0, -0.10, 0.74], [0.22, 0, 0], m.beakMat);
      this.addPixelEyes(head, 0.23, 0.12, 0.32, 0.125, m.eyeMat, m.accentMat, m.darkMat);
      const jaw = this.makeBone(bones, 'jaw', head, [0, -0.18, 0.20], [0, 0, 0]);
      this.addBox(jaw, 0.38, 0.24, 0.44, [0, -0.05, 0.22], [0, 0, 0], m.bellyMat);
      this.addBox(jaw, 0.32, 0.18, 0.20, [0, -0.06, 0.48], [0, 0, 0], m.beakMat);
    } else if (isLeaellyn || isAgileElasmaria) {
      // AUSTRALIAN ELASMARIA (Leaellynasaura, Atlascopcosaurus, Diluvicursor, Galleonosaurus, Fulgurotherium):
      // Agile polar hypsilophodont skull with compact browsing beak & bright alert eyes!
      this.addBox(head, 0.42, 0.46, 0.52, [0, 0.05, 0.22], [0, 0, 0], m.skinMat);
      this.addBox(head, 0.30, 0.28, 0.38, [0, -0.03, 0.58], [0.22, 0, 0], m.skinMat);
      this.addBox(head, 0.26, 0.16, 0.20, [0, -0.11, 0.82], [0.20, 0, 0], m.beakMat);
      this.addPixelEyes(head, 0.215, 0.12, 0.34, isLeaellyn ? 0.168 : 0.128, m.eyeMat, m.accentMat, m.darkMat);
      const jaw = this.makeBone(bones, 'jaw', head, [0, -0.16, 0.22], [0, 0, 0]);
      this.addBox(jaw, 0.30, 0.16, 0.50, [0, -0.04, 0.25], [0, 0, 0], m.bellyMat);
      this.addBox(jaw, 0.24, 0.13, 0.20, [0, -0.05, 0.56], [0, 0, 0], m.beakMat);
    } else {
      // Cranium & cheeks
      this.addBox(head, 0.44, 0.46, 0.56, [0, 0.04, 0.24], [0, 0, 0], m.skinMat);
      // Sloping nasal bridge + wide flared duckbill snout
      this.addBox(head, 0.36, 0.32, 0.58, [0, -0.02, 0.72], [0.22, 0, 0], m.skinMat);
      this.addBox(head, 0.44, 0.18, 0.34, [0, -0.14, 1.06], [0.18, 0, 0], m.beakMat);
      // Flush ridged snout bridge
      this.addBox(head, 0.24, 0.14, 0.48, [0, 0.12, 0.7], [0.24, 0, 0], m.accentMat);

      // Pixel Eyes + Brow Ridges
      this.addPixelEyes(head, 0.22, 0.12, 0.34, 0.1, m.eyeMat, m.accentMat, m.darkMat);

      // Hinged Lower Jaw + Lower Duckbill
      const jaw = this.makeBone(bones, 'jaw', head, [0, -0.18, 0.24], [0, 0, 0]);
      this.addBox(jaw, 0.36, 0.18, 0.64, [0, -0.04, 0.32], [0, 0, 0], m.bellyMat);
      this.addBox(jaw, 0.4, 0.14, 0.34, [0, -0.06, 0.78], [0, 0, 0], m.beakMat);
    }

    // =====================================================================
    // SPECIES-SPECIFIC HADROSAUR CRESTS (Chained & Flush-Embedded >= 0.08m inside Skull!)
    // =====================================================================
    if (isPara) {
      // PARASAUROLOPHUS: Chained backward-swept resonant tube starting deep inside top-back of cranium (ZERO floating gaps!)
      const crestBase = new THREE.Group();
      crestBase.position.set(0, 0.18, 0.38); // cranium top is 0.27 -> deep 0.09m+ embed!
      crestBase.rotation.set(0.46, 0, 0);
      head.add(crestBase);
      this.addBox(crestBase, 0.18, 0.24, 0.66, [0, 0.04, -0.26], [0, 0, 0], m.plateCrestMat);

      const crestMid = new THREE.Group();
      crestMid.position.set(0, 0.02, -0.54);
      crestMid.rotation.set(-0.1, 0, 0);
      crestBase.add(crestMid);
      this.addBox(crestMid, 0.15, 0.2, 0.72, [0, 0.02, -0.32], [0, 0, 0], m.skinMat);

      const crestTip = new THREE.Group();
      crestTip.position.set(0, 0.0, -0.62);
      crestTip.rotation.set(-0.14, 0, 0);
      crestMid.add(crestTip);
      this.addBox(crestTip, 0.12, 0.15, 0.58, [0, 0.0, -0.24], [0, 0, 0], m.plateCrestMat);

      // Flush neck-to-crest connective skin membrane web tucked directly onto cranium back
      this.addBox(crestBase, 0.09, 0.22, 0.54, [0, -0.1, -0.34], [0, 0, 0], m.darkMat);
    } else if (isAdelolophus) {
      // ADELOLOPHUS HUTCHISONI: Swept-back emerging parasaurolophin hollow head crest (deeply rooted into cranium!)
      const crestBase = new THREE.Group();
      crestBase.position.set(0, 0.19, 0.42);
      crestBase.rotation.set(0.52, 0, 0);
      head.add(crestBase);
      this.addBox(crestBase, 0.19, 0.26, 0.54, [0, 0.05, -0.20], [0, 0, 0], m.plateCrestMat);
      this.addBox(crestBase, 0.14, 0.20, 0.38, [0, 0.12, -0.44], [-0.14, 0, 0], m.secondaryMat);
      this.addBox(crestBase, 0.12, 0.14, 0.28, [0, 0.14, -0.68], [-0.18, 0, 0], m.accentMat);
      this.addBox(crestBase, 0.10, 0.18, 0.36, [0, -0.06, -0.26], [0, 0, 0], m.darkMat);
    } else if (isAdynomo) {
      // ADYNOMOSAURUS ARCANUS: Sleek slate-striped arched nasal snout crest rising smoothly along the nasal bridge
      const snoutCrest = new THREE.Group();
      snoutCrest.position.set(0, 0.16, 0.62);
      snoutCrest.rotation.set(0.26, 0, 0);
      head.add(snoutCrest);
      this.addBox(snoutCrest, 0.14, 0.22, 0.42, [0, 0.04, -0.12], [0, 0, 0], m.plateCrestMat);
      this.addBox(snoutCrest, 0.11, 0.18, 0.34, [0, 0.14, -0.28], [-0.22, 0, 0], m.darkMat);
      this.addBox(snoutCrest, 0.10, 0.12, 0.22, [0, 0.0, 0.14], [0.22, 0, 0], m.accentMat);
    } else if (isPlesio) {
      // PLESIOLOPHUS: Moderate arched nasal crest stopping over mid-cranium (shorter ancestor to Parasaurolophus)
      const nasalArch = new THREE.Group();
      nasalArch.position.set(0, 0.18, 0.52);
      nasalArch.rotation.set(0.32, 0, 0);
      head.add(nasalArch);
      this.addBox(nasalArch, 0.17, 0.22, 0.44, [0, 0.06, -0.16], [0, 0, 0], m.plateCrestMat);
      this.addBox(nasalArch, 0.14, 0.18, 0.34, [0, 0.12, -0.36], [-0.24, 0, 0], m.accentMat);
      this.addBox(nasalArch, 0.12, 0.12, 0.18, [0, 0.02, 0.1], [0.22, 0, 0], m.plateCrestMat);
    } else if (isCory) {
      // CORYTHOSAURUS: Stepped rounded helmet crest rooted deeply inside skull top (ZERO gaps!)
      this.addBox(head, 0.16, 0.36, 0.66, [0, 0.28, 0.34], [0.06, 0, 0], m.plateCrestMat);
      this.addBox(head, 0.14, 0.32, 0.56, [0, 0.52, 0.26], [-0.06, 0, 0], m.skinMat);
      this.addBox(head, 0.12, 0.22, 0.4, [0, 0.68, 0.2], [-0.12, 0, 0], m.plateCrestMat);
      this.addBox(head, 0.14, 0.28, 0.34, [0, 0.22, 0.62], [0.36, 0, 0], m.plateCrestMat);
      this.addBox(head, 0.13, 0.28, 0.34, [0, 0.42, 0.04], [-0.34, 0, 0], m.plateCrestMat);
    } else if (isFostoria) {
      // FOSTORIA DHIMBANGUNMAL: Ornate arched Australian iguanodontian nasal dome + iridescent opal-cyan ridge
      this.addBox(head, 0.22, 0.24, 0.44, [0, 0.17, 0.62], [0.22, 0, 0], m.accentMat);
      this.addBox(head, 0.16, 0.18, 0.34, [0, 0.26, 0.44], [0.06, 0, 0], m.plateCrestMat);
      this.addBox(head, 0.12, 0.12, 0.24, [0, 0.22, 0.18], [-0.14, 0, 0], m.accentMat);
    } else if (isAcristavus) {
      // ACRISTAVUS GAGSLARSONI: Flat, completely uncrested duck-billed hadrosaurid skull with broad supraorbital brow ridges
      this.addBox(head, 0.44, 0.08, 0.56, [0, 0.24, 0.24], [0, 0, 0], m.skinMat);
      for (const side of [-1, 1]) {
        this.addBox(head, 0.11, 0.09, 0.34, [side * 0.21, 0.23, 0.34], [0.06, 0, -side * 0.08], m.accentMat);
      }
    } else if (isBrachylopho) {
      // BRACHYLOPHOSAURUS CANADENSIS: Iconic flat paddle-shaped bony crest swept backward flat over skull roof!
      this.addBox(head, 0.38, 0.075, 0.68, [0, 0.26, 0.16], [-0.04, 0, 0], m.plateCrestMat);
      this.addBox(head, 0.42, 0.06, 0.34, [0, 0.27, -0.10], [-0.06, 0, 0], m.secondaryMat);
    }
    if (isEdmonto) {
      // 2025 EDMONTOSAURUS SOFT-TISSUE RECONSTRUCTION:
      // Fleshy midline dorsal crest running continuously from cranium across neck, back, and rump!
      this.addBox(head, 0.16, 0.22, 0.42, [0, 0.24, 0.22], [-0.1, 0, 0], m.plateCrestMat);
      this.addBox(head, 0.13, 0.16, 0.28, [0, 0.36, 0.12], [-0.18, 0, 0], m.accentMat);
      this.addBox(n4, 0.11, 0.18, 0.40, [0, 0.24, 0.14], [0, 0, 0], m.plateCrestMat);
      this.addBox(n3, 0.11, 0.18, 0.48, [0, 0.26, 0.16], [0, 0, 0], m.plateCrestMat);
      this.addBox(n2, 0.12, 0.20, 0.52, [0, 0.29, 0.18], [0, 0, 0], m.plateCrestMat);
      this.addBox(n1, 0.13, 0.21, 0.56, [0, 0.33, 0.20], [0, 0, 0], m.plateCrestMat);
      for (let i = 0; i < 6; i++) {
        const zP = 0.16 + i * 0.26;
        const yP = 0.52 - i * 0.03;
        this.addBox(chest, 0.13, 0.22, 0.26, [0, yP, zP], [0.06, 0, 0], i % 2 === 0 ? m.plateCrestMat : m.accentMat);
      }
      this.addBox(pelvis, 0.13, 0.22, 0.96, [0, 0.64, 0.0], [0, 0, 0], m.plateCrestMat);
    }

    // 4-Segment Digitigrade Hind Legs + Facultative Forelegs (2025 Edmontosaurus hind hooves & inward-facing hadrosaur palms!)
    const isTrueHadrosaur = !isPolarBiped;
    const hindDims: LegDims = {
      thighW: isAdynomo ? 0.34 : 0.38, thighH: 0.86, thighD: isAdynomo ? 0.52 : 0.58,
      shinW: isAdynomo ? 0.22 : 0.25, shinH: 0.74, shinD: isAdynomo ? 0.28 : 0.32,
      ankleW: isAdynomo ? 0.17 : 0.19, ankleH: 0.48, ankleD: 0.22,
      footW: isAdynomo ? 0.38 : 0.42, footH: 0.16, footD: 0.5,
      clawLen: 0.14,
      hasHooves: isEdmonto || isTrueHadrosaur,
    };
    const foreDims = isAdynomo
      ? {
          upperW: 0.14, upperH: 0.58, upperD: 0.17,
          lowerW: 0.11, lowerH: 0.64, lowerD: 0.13,
          footW: 0.15, footH: 0.11, footD: 0.17,
          clawLen: 0.07,
          hasThumbHoof: false,
          inwardPalms: true,
        }
      : {
          upperW: 0.24, upperH: 0.62, upperD: 0.28,
          lowerW: 0.18, lowerH: 0.66, lowerD: 0.2,
          footW: 0.24, footH: 0.14, footD: 0.24,
          clawLen: 0.1,
          hasThumbHoof: isEdmonto || Boolean(species.traits.thumbSpike),
          inwardPalms: isTrueHadrosaur,
          hasHooves: isEdmonto || isTrueHadrosaur,
        };
    for (const side of [-1, 1] as const) {
      this.addDigitigradeHindLeg(bones, pelvis, side, [side * (isAdynomo ? 0.38 : 0.45), -0.06, -0.04], hindDims, m.skinMat, m.accentMat, m.clawMat, 'thigh');
      this.addQuadrupedForeleg(bones, chest, side, [side * (isAdynomo ? 0.33 : 0.44), -0.22, 1.28], foreDims, m.skinMat, m.accentMat, m.clawMat);
    }

    // Deep Flat-Sided Tail (extra-long ~3x body-length balanced whip tail on Leaellynasaura; midline tail spikes on Edmontosaurus!)
    const tailGroups = this.addTailChain(
      bones,
      pelvis,
      [0, 0.12, -0.5],
      isLeaellyn
        ? {
            baseW: 0.44,
            baseH: 0.56,
            segLengths: [1.32, 1.34, 1.32, 1.28, 1.24],
            pitches: [-0.02, 0.01, 0.02, 0.01, 0.0],
            taper: 0.14,
            dorsalRidge: true,
          }
        : {
            baseW: (isDiluvicursor ? 0.78 : 0.64) * bodyScaleX,
            baseH: isDiluvicursor ? 0.96 : isQantas ? 0.74 : isAgileElasmaria ? 0.76 : 0.92,
            segLengths: isDiluvicursor
              ? [0.96, 0.92, 0.86, 0.80, 0.74]
              : [0.86, 0.84, 0.8, 0.76, 0.72],
            pitches: [-0.04, 0.01, 0.03, 0.02, 0.02],
            taper: 0.18,
            dorsalRidge: !isEdmonto,
          },
      m.skinMat,
      m.bellyMat,
      m.accentMat,
      m.hornMat
    );
    if (isEdmonto) {
      // Interlocking keratinized midline dorsal tail spikes & osteoderm ridge (2025 Edmontosaurus mummy anatomy!)
      for (let t = 0; t < tailGroups.length; t++) {
        const tg = tailGroups[t];
        const segScale = 1.0 - t * 0.15;
        for (let s = 0; s < 3; s++) {
          const tz = -0.18 - s * 0.25;
          const spH = (0.18 - s * 0.015) * segScale;
          this.addBox(tg, 0.08 * segScale, spH, 0.16 * segScale, [0, 0.42 * segScale + spH * 0.4, tz], [-0.22, 0, 0], m.hornMat);
        }
      }
    }
    if (isLeaellyn && tailGroups[4]) {
      // Extra slender whip-tail extension rooted on tail_05 (strict BoxGeometry)
      this.addBox(tailGroups[4], 0.055, 0.07, 0.88, [0, 0, -1.58], [0, 0, 0], m.skinMat);
      this.addBox(tailGroups[4], 0.038, 0.048, 0.68, [0, 0, -2.26], [0, 0, 0], m.accentMat);
    }
  }

  // =========================================================================
  // 4. THYREOPHORAN (Euoplocephalus, Ankylosaurus, Stegosaurus) — 80-95+ cubes
  // =========================================================================
  private static buildThyreophoran(
    species: Species,
    root: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ) {
    const isAdratiklit = species.id === 'adratiklit' || Boolean(species.traits.moroccanStegoPlates);
    const isChungkingo = species.id === 'chungkingosaurus_jiangbeiensis';
    const isStego = species.id === 'stegosaurus' || species.id === 'broome_stegosaur' || isAdratiklit || isChungkingo || Boolean(species.traits.tailSpikes);

    if (isStego) {
      // ===============================================================
      // STEGOSAURUS / ADRATIKLIT / CHUNGKINGOSAURUS: High-arched back + dorsal plates + 4 thagomizer spikes!
      // ===============================================================
      const pelvis = this.makeBone(bones, 'pelvis', root, [0, isChungkingo ? 1.48 : isAdratiklit ? 1.56 : 1.72, -0.45], [-0.14, 0, 0]);
      this.addBox(pelvis, 1.06, 1.08, 1.06, [0, 0.08, 0], [0, 0, 0], m.skinMat);
      this.addBox(pelvis, 0.8, 0.24, 0.96, [0, -0.46, 0], [0, 0, 0], m.bellyMat);

      // Sloped arched spine down to lower shoulders
      const chest = this.makeBone(bones, 'chest', pelvis, [0, -0.02, 0.56], [0.24, 0, 0]);
      this.addBox(chest, 1.12, 1.08, 0.94, [0, 0.0, 0.44], [0.06, 0, 0], m.skinMat);
      this.addBox(chest, 0.88, 0.24, 0.9, [0, -0.52, 0.44], [0, 0, 0], m.bellyMat);
      this.addBox(chest, 0.96, 0.88, 0.72, [0, -0.14, 1.18], [0.16, 0, 0], m.skinMat);

      // 3-Segment Thickened Muscular Neck + Collar Junction into Skull (ZERO pinch or neck gap!)
      const n1 = this.makeBone(bones, 'neck_01', chest, [0, -0.1, 1.46], [0.06, 0, 0]);
      this.addBox(n1, 0.62, 0.62, 0.54, [0, 0, 0.2], [0, 0, 0], m.skinMat);
      this.addBox(n1, 0.48, 0.18, 0.48, [0, -0.28, 0.2], [0, 0, 0], m.bellyMat);
      const n2 = this.makeBone(bones, 'neck_02', n1, [0, -0.03, 0.38], [-0.04, 0, 0]);
      this.addBox(n2, 0.5, 0.5, 0.5, [0, 0, 0.18], [0, 0, 0], m.skinMat);
      const n3 = this.makeBone(bones, 'neck_03', n2, [0, -0.02, 0.34], [-0.12, 0, 0]);
      this.addBox(n3, 0.4, 0.4, 0.46, [0, 0, 0.16], [0, 0, 0], m.skinMat);

      const head = this.makeBone(bones, 'head', n3, [0, -0.01, 0.3], [0.14, 0, 0]);
      // Thickened occiput collar overlapping neck_03 cleanly
      this.addBox(head, 0.36, 0.34, 0.24, [0, 0, 0.04], [0, 0, 0], m.skinMat);
      this.addBox(head, 0.32, 0.3, 0.44, [0, 0, 0.22], [0, 0, 0], m.skinMat);
      this.addBox(head, 0.24, 0.23, 0.38, [0, -0.04, 0.54], [0.16, 0, 0], m.skinMat);
      this.addBox(head, 0.18, 0.16, 0.2, [0, -0.08, 0.76], [0.25, 0, 0], m.beakMat);
      this.addPixelEyes(head, 0.16, 0.06, 0.28, 0.075, m.eyeMat, m.accentMat, m.darkMat);
      const jaw = this.makeBone(bones, 'jaw', head, [0, -0.1, 0.2], [0, 0, 0]);
      this.addBox(jaw, 0.22, 0.11, 0.48, [0, -0.02, 0.24], [0, 0, 0], m.bellyMat);

      // Tall Hind Legs + Shorter Bowed Forelegs (tucked inward 25% into pelvis/chest!)
      const hindDims: LegDims = {
        thighW: 0.38, thighH: 0.92, thighD: 0.52,
        shinW: 0.28, shinH: 0.68, shinD: 0.34,
        ankleW: 0.24, ankleH: 0.26, ankleD: 0.26,
        footW: 0.4, footH: 0.16, footD: 0.4,
        clawLen: 0.12,
        isPillar: true,
      };
      const foreDims = {
        upperW: 0.32, upperH: 0.58, upperD: 0.36,
        lowerW: 0.24, lowerH: 0.52, lowerD: 0.26,
        footW: 0.34, footH: 0.14, footD: 0.32,
        clawLen: 0.1,
      };
      for (const side of [-1, 1] as const) {
        this.addDigitigradeHindLeg(bones, pelvis, side, [side * 0.47, -0.04, -0.02], hindDims, m.skinMat, m.accentMat, m.clawMat, 'leg_hind');
        this.addQuadrupedForeleg(bones, chest, side, [side * 0.45, -0.34, 1.18], foreDims, m.skinMat, m.accentMat, m.clawMat);
      }

      // 5-Segment Tail with 4 Angled 40-deg Thagomizer Tail-Spike Cubes
      const tailGroups = this.addTailChain(
        bones,
        pelvis,
        [0, 0.14, -0.48],
        {
          baseW: 0.72,
          baseH: 0.76,
          segLengths: [0.68, 0.64, 0.6, 0.54, 0.5],
          pitches: [-0.08, -0.06, -0.02, 0.04, 0.06],
          taper: 0.24,
          thagomizer: true,
        },
        m.skinMat,
        m.bellyMat,
        m.accentMat,
        m.hornMat
      );

      // Dorsal Plates (Chungkingosaurus: thick paired upright ochre plates; Stegosaurus: alternating diamonds!)
      const addDiamondPlate = (parent: THREE.Object3D, xOff: number, yOff: number, zOff: number, size: number) => {
        if (isChungkingo) {
          // Chungkingosaurus jiangbeiensis: thick paired ochre spine-plates flanking the midline
          for (const side of [-1, 1]) {
            const px = side * Math.max(0.14, Math.abs(xOff));
            this.addBox(parent, 0.13, size * 0.66, size * 0.44, [px, yOff + size * 0.28, zOff], [-0.14, 0, -side * 0.16], m.accentMat);
            this.addBox(parent, 0.09, size * 0.44, size * 0.28, [px, yOff + size * 0.62, zOff - 0.04], [-0.22, 0, -side * 0.18], m.plateCrestMat);
          }
          return;
        }
        // Flush base root stem anchored deeply inside the spine cuboid
        this.addBox(parent, 0.1, size * 0.42, size * 0.38, [xOff, yOff + size * 0.06, zOff], [0, 0, 0], m.darkMat);
        // Diamond-angled plate cube with warm amber-ivory plateCrestMat
        this.addBox(parent, 0.08, size, size, [xOff, yOff + size * 0.54, zOff], [Math.PI / 4, 0, xOff > 0 ? -0.1 : 0.1], m.plateCrestMat);
        // Subtle raised central ridge keel
        this.addBox(parent, 0.095, size * 0.46, size * 0.46, [xOff, yOff + size * 0.54, zOff], [Math.PI / 4, 0, xOff > 0 ? -0.1 : 0.1], m.hornMat);
      };

      // Neck plates (4 — seated flush inside neck cuboids)
      addDiamondPlate(n3, -0.09, 0.12, 0.16, 0.26);
      addDiamondPlate(n2, 0.11, 0.16, 0.18, 0.34);
      addDiamondPlate(n1, -0.13, 0.2, 0.22, 0.44);
      addDiamondPlate(n1, 0.14, 0.22, 0.02, 0.5);
      // Chest/back plates (6 — seated flush inside curved back)
      addDiamondPlate(chest, -0.16, 0.22, 1.18, 0.58);
      addDiamondPlate(chest, 0.17, 0.38, 0.84, 0.72);
      addDiamondPlate(chest, -0.18, 0.44, 0.48, 0.82);
      addDiamondPlate(chest, 0.18, 0.46, 0.14, 0.88);
      addDiamondPlate(pelvis, -0.18, 0.48, 0.24, 0.9);
      addDiamondPlate(pelvis, 0.18, 0.46, -0.22, 0.84);
      // Tail plates (4 — seated flush inside tail_01..03)
      addDiamondPlate(tailGroups[0], -0.14, 0.28, -0.2, 0.68);
      addDiamondPlate(tailGroups[0], 0.13, 0.24, -0.52, 0.56);
      addDiamondPlate(tailGroups[1], -0.11, 0.2, -0.26, 0.44);
      addDiamondPlate(tailGroups[2], 0.09, 0.16, -0.22, 0.32);
      return;
    }

    // ===============================================================
    // ANKYLOSAURID / NODOSAURID (Euoplocephalus, Borealopelta):
    // Broad flattened carapace + dorsal osteoderm plates/spikes + optional shoulder spikes + optional tail club!
    // ===============================================================
    const isMinmi = species.id === 'minmi';
    const isKunbarra = species.id === 'kunbarrasaurus';
    const isAntarcto = species.id === 'antarctopelta';
    const isAcantho = species.id === 'acantholipan';
    const isAcanthopholis = species.id === 'acanthopholis';
    const isChuanqilong = species.id === 'chuanqilong_chaoyangensis';
    const isAcompsosaurus = species.id === 'acompsosaurus';
    const isAdamanasuchus =
      species.id === 'adamanasuchus' || Boolean(species.traits.narrowArchedAetosaurPlates);
    const isAetobarbakinoides =
      species.id === 'aetobarbakinoides' || Boolean(species.traits.gracileAetosaurLegs);
    const isAetosauroides =
      species.id === 'aetosauroides' || Boolean(species.traits.longAetosaurTail);
    const isAetosaurus =
      species.id === 'aetosaurus' || Boolean(species.traits.bluntAetosaurSnout);
    const isAetosaur =
      isAcompsosaurus ||
      isAdamanasuchus ||
      isAetobarbakinoides ||
      isAetosauroides ||
      isAetosaurus ||
      Boolean(species.traits.upturnedAetosaurSnout);
    const isNodosaur = species.id === 'borealopelta' || isKunbarra || isAcantho || isAcanthopholis || isChuanqilong || species.traits.tailClub === false;
    const hasShoulderSpikes =
      !isMinmi &&
      !isKunbarra &&
      !isAntarcto &&
      !isChuanqilong &&
      !isAetosaur &&
      (isNodosaur || Boolean(species.traits.shoulderSpikes) || Boolean(species.traits.lateralFlankSpikes));
    const bodyWidthScale =
      isAdamanasuchus || isAetobarbakinoides
        ? 0.60
        : isAetosaurus
          ? 0.64
          : isAetosaur
            ? 0.68
            : isMinmi || isKunbarra
              ? 0.96
              : isAntarcto || isChuanqilong
                ? 0.92
                : isNodosaur
                  ? 0.9
                  : 1.0;

    const pelvis = this.makeBone(bones, 'pelvis', root, [0, isAetobarbakinoides ? 1.02 : isAetosaur ? 0.94 : isMinmi || isKunbarra || isAntarcto ? 0.84 : isAcantho ? 0.92 : 0.98, -0.62], [0, 0, 0]);
    this.addBox(pelvis, 1.56 * bodyWidthScale, 0.72, 1.06, [0, 0.04, 0], [0, 0, 0], m.skinMat);
    this.addBox(pelvis, 1.28 * bodyWidthScale, 0.22, 0.96, [0, -0.34, 0], [0, 0, 0], m.bellyMat);

    // Broad Armored Carapace Torso (3 wide stepped tiers)
    const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.02, 0.56], [0, 0, 0]);
    this.addBox(chest, 1.88 * bodyWidthScale, 0.84, 1.24, [0, 0.04, 0.58], [0, 0, 0], m.skinMat);
    this.addBox(chest, 1.52 * bodyWidthScale, 0.24, 1.18, [0, -0.38, 0.58], [0, 0, 0], m.bellyMat);
    if (isMinmi) {
      // MINMI PARAVERTEBRA: Signature interlocking ventral belly ossicle armor cuboids!
      for (const bz of [0.18, 0.52, 0.86, 1.16]) {
        for (const bx of [-0.46, -0.15, 0.15, 0.46]) {
          this.addBox(chest, 0.24, 0.10, 0.24, [bx, -0.49, bz], [0, 0, 0], m.accentMat);
        }
      }
      for (const bx of [-0.36, 0, 0.36]) {
        this.addBox(pelvis, 0.24, 0.10, 0.28, [bx, -0.44, 0], [0, 0, 0], m.accentMat);
      }
    }
    // Anterior armored shoulder dome
    this.addBox(chest, 1.62 * bodyWidthScale, 0.74, 0.68, [0, 0.0, 1.38], [0.06, 0, 0], m.skinMat);
    // Raised dorsal armor shield cap plates (or rectangular/arched transverse aetosaur plates!)
    if (!isAetosaur) {
      this.addBox(chest, 1.66 * bodyWidthScale, 0.16, 1.12, [0, 0.48, 0.58], [0, 0, 0], isNodosaur ? m.plateCrestMat : m.accentMat);
      this.addBox(pelvis, 1.38 * bodyWidthScale, 0.15, 0.94, [0, 0.42, 0], [0, 0, 0], isNodosaur ? m.plateCrestMat : m.accentMat);
    }

    // 22+ Individual Osteoderm Armor Spike & Scute Cubes across Back & Flanks!
    const zRows = [0.06, 0.44, 0.82, 1.2, 1.54];
    for (let r = 0; r < zRows.length; r++) {
      const zr = zRows[r];
      const rowW = (r === 0 || r === 4 ? 0.58 : 0.76) * bodyWidthScale;
      if (isAdamanasuchus) {
        // ADAMANASUCHUS EISENHARDTAE: Narrow strongly arched dorsal armor plates + low pyramidal lateral spikes!
        for (const xSide of [-1, 1]) {
          this.addBox(
            chest,
            0.40 * bodyWidthScale,
            0.16,
            0.28,
            [xSide * 0.22 * bodyWidthScale, 0.52, zr],
            [0, 0, -xSide * 0.22],
            r % 2 === 0 ? m.accentMat : m.secondaryMat
          );
          // Low pyramidal lateral spike boss projecting from outer plate margin
          this.addBox(
            chest,
            0.18,
            0.18,
            0.22,
            [xSide * 0.78 * bodyWidthScale, 0.34, zr],
            [0, 0, -xSide * 0.42],
            m.secondaryMat
          );
          this.addBox(
            chest,
            0.12,
            0.16,
            0.14,
            [xSide * 0.92 * bodyWidthScale, 0.36, zr],
            [0, 0, -xSide * 0.95],
            m.hornMat
          );
        }
        continue;
      }
      if (isAetosaur) {
        // ACOMPSOSAURUS: Broad rectangular transverse Stagonolepis-like dorsal armor bands!
        for (const xSide of [-1, 1]) {
          this.addBox(
            chest,
            0.52 * bodyWidthScale,
            0.13,
            0.30,
            [xSide * 0.30 * bodyWidthScale, 0.49, zr],
            [0, 0, -xSide * 0.08],
            r % 2 === 0 ? m.accentMat : m.plateCrestMat
          );
          // Lateral rectangular flank armor plate
          this.addBox(
            chest,
            0.14,
            0.24,
            0.29,
            [xSide * 0.86 * bodyWidthScale, 0.24, zr],
            [0, 0, -xSide * 0.22],
            m.secondaryMat
          );
        }
        continue;
      }
      // 4 dorsal scute cubes per transverse band
      for (const xFrac of [-0.72, -0.26, 0.26, 0.72]) {
        const isOuter = Math.abs(xFrac) > 0.5;
        this.addBox(
          chest,
          isNodosaur ? 0.24 : 0.2,
          isOuter ? (isNodosaur ? 0.22 : 0.26) : 0.19,
          0.24,
          [xFrac * rowW, 0.58, zr],
          [0, 0, -Math.sign(xFrac) * (isOuter ? 0.34 : 0.08)],
          isOuter ? (isNodosaur ? m.plateCrestMat : m.hornMat) : isNodosaur ? m.plateCrestMat : m.accentMat
        );
        if (isAcanthopholis) {
          // Acanthopholis: keeled oval dorsal back scute ridges running along each plate!
          this.addBox(
            chest,
            0.075,
            0.14,
            0.26,
            [xFrac * rowW, 0.68, zr],
            [0, 0, -Math.sign(xFrac) * (isOuter ? 0.24 : 0.04)],
            m.hornMat
          );
        }
      }
      // Lateral flank defense spike cubes (extra-prominent parascapular & mid-flank spines on Acantholipan, Acanthopholis & Borealopelta)
      for (const side of [-1, 1]) {
        const flankX = (r === 0 || r === 4 ? 0.86 : 0.98) * bodyWidthScale;
        this.addBox(
          chest,
          isAcantho ? 0.54 : isNodosaur ? 0.4 : 0.34,
          isAcantho ? 0.19 : 0.16,
          0.22,
          [side * flankX, 0.12, zr],
          [0, -side * (isAcantho ? 0.34 : 0.26), side * 0.14],
          m.hornMat
        );
      }
    }
    // Massive Forward-Swept Shoulder & Lateral Flank Spikes on Nodosaurids (Borealopelta / Acantholipan / Acanthopholis)!
    if (hasShoulderSpikes) {
      for (const side of [-1, 1]) {
        this.addSteppedHorn(
          chest,
          isAcantho ? 0.92 : isAcanthopholis ? 0.82 : 0.84,
          0.24,
          [side * (0.86 * bodyWidthScale), 0.16, 1.38],
          [1.16, side * 0.44, -side * 0.62],
          0.08,
          m.hornMat,
          3
        );
        this.addSteppedHorn(
          chest,
          isAcantho ? 0.64 : isAcanthopholis ? 0.56 : 0.5,
          0.16,
          [side * (0.9 * bodyWidthScale), 0.18, 1.06],
          [0.92, side * 0.38, -side * 0.78],
          0.06,
          m.hornMat,
          2
        );
        if (isAcantho || isAcanthopholis || species.traits.lateralFlankSpikes) {
          this.addSteppedHorn(
            chest,
            0.52,
            0.15,
            [side * (0.94 * bodyWidthScale), 0.14, 0.56],
            [0.32, side * 0.22, -side * 1.18],
            0.05,
            m.hornMat,
            2
          );
        }
      }
    }
    // Pelvis osteoderm rows
    for (const zP of [-0.28, 0.16]) {
      if (isAdamanasuchus) {
        for (const xSide of [-1, 1]) {
          this.addBox(pelvis, 0.38 * bodyWidthScale, 0.15, 0.28, [xSide * 0.20 * bodyWidthScale, 0.46, zP], [0, 0, -xSide * 0.22], m.accentMat);
          this.addBox(pelvis, 0.16, 0.16, 0.20, [xSide * 0.70 * bodyWidthScale, 0.28, zP], [0, 0, -xSide * 0.38], m.secondaryMat);
          this.addBox(pelvis, 0.10, 0.14, 0.12, [xSide * 0.82 * bodyWidthScale, 0.30, zP], [0, 0, -xSide * 0.92], m.hornMat);
        }
        continue;
      }
      if (isAetosaur) {
        for (const xSide of [-1, 1]) {
          this.addBox(pelvis, 0.48 * bodyWidthScale, 0.13, 0.30, [xSide * 0.28 * bodyWidthScale, 0.44, zP], [0, 0, -xSide * 0.08], m.accentMat);
          this.addBox(pelvis, 0.14, 0.22, 0.28, [xSide * 0.78 * bodyWidthScale, 0.20, zP], [0, 0, -xSide * 0.18], m.secondaryMat);
        }
        continue;
      }
      for (const xP of [-0.46, 0, 0.46]) {
        this.addBox(
          pelvis,
          0.2,
          0.2,
          0.24,
          [xP * bodyWidthScale, 0.52, zP],
          [0, 0, -Math.sign(xP) * 0.18],
          isNodosaur ? m.plateCrestMat : m.accentMat
        );
      }
      for (const side of [-1, 1]) {
        this.addBox(pelvis, 0.3, 0.15, 0.2, [side * 0.82 * bodyWidthScale, 0.1, zP], [0, -side * 0.26, side * 0.12], m.hornMat);
      }
    }

    // Armored Neck Half-Rings (2 segments; Acanthopholis bears prominent paired cervical neck spines)
    const neck1 = this.makeBone(bones, 'neck_01', chest, [0, -0.04, 1.7], [0.06, 0, 0]);
    this.addBox(neck1, 0.86 * bodyWidthScale, 0.56, 0.34, [0, 0, 0.16], [0, 0, 0], m.skinMat);
    if (isAetosaur) {
      for (const xSide of [-1, 1]) {
        this.addBox(neck1, 0.34 * bodyWidthScale, 0.11, 0.28, [xSide * 0.20 * bodyWidthScale, 0.30, 0.16], [0, 0, -xSide * 0.14], m.accentMat);
        if (isAdamanasuchus) {
          this.addBox(neck1, 0.09, 0.12, 0.12, [xSide * 0.44 * bodyWidthScale, 0.26, 0.16], [0, 0, -xSide * 0.85], m.hornMat);
        }
      }
    } else {
      for (const side of [-1, 1]) {
        if (isAcanthopholis) {
          this.addSteppedHorn(neck1, 0.46, 0.14, [side * 0.40 * bodyWidthScale, 0.22, 0.16], [0.52, side * 0.28, -side * 0.68], 0.04, m.hornMat, 2);
        } else {
          this.addBox(neck1, 0.2, 0.24, 0.22, [side * 0.38 * bodyWidthScale, 0.28, 0.16], [0, 0, -side * 0.42], m.hornMat);
        }
      }
    }
    const neck2 = this.makeBone(bones, 'neck_02', neck1, [0, -0.02, 0.3], [0.04, 0, 0]);
    this.addBox(neck2, 0.74 * bodyWidthScale, 0.5, 0.28, [0, 0, 0.12], [0, 0, 0], m.skinMat);
    if (isAetosaur) {
      for (const xSide of [-1, 1]) {
        this.addBox(neck2, 0.30 * bodyWidthScale, 0.10, 0.24, [xSide * 0.18 * bodyWidthScale, 0.27, 0.12], [0, 0, -xSide * 0.14], isAdamanasuchus ? m.secondaryMat : m.plateCrestMat);
      }
    } else if (isAcanthopholis) {
      for (const side of [-1, 1]) {
        this.addSteppedHorn(neck2, 0.38, 0.12, [side * 0.34 * bodyWidthScale, 0.22, 0.12], [0.44, side * 0.24, -side * 0.62], 0.03, m.hornMat, 2);
      }
    }

    // Armored Skull (Aetosaurs: upturned rooting snout; Nodosaur/Ankylosaur: armored cranial shield)
    const head = this.makeBone(bones, 'head', neck2, [0, -0.02, 0.24], [0.08, 0, 0]);
    if (isAetosaur) {
      const headW = isAetosaurus ? 0.48 : 0.52;
      this.addBox(head, headW, 0.38, 0.58, [0, 0.02, 0.26], [0, 0, 0], m.skinMat);
      this.addBox(head, headW * 0.86, 0.10, 0.50, [0, 0.23, 0.24], [0, 0, 0], m.accentMat);
      if (isAetosaurus) {
        // Aetosaurus ferratus: compact blunt herbivore snout (less upturned pig-nose than Stagonolepis/Acompsosaurus)
        this.addBox(head, 0.30, 0.24, 0.44, [0, -0.05, 0.66], [0.14, 0, 0], m.skinMat);
        this.addBox(head, 0.26, 0.18, 0.18, [0, -0.07, 0.90], [0.10, 0, 0], m.beakMat);
      } else {
        // Tapered rooting muzzle + upturned shovel-tipped aetosaur snout
        this.addBox(head, 0.34, 0.24, 0.52, [0, -0.05, 0.70], [0.10, 0, 0], m.skinMat);
        this.addBox(head, 0.30, 0.18, 0.30, [0, -0.02, 1.02], [-0.36, 0, 0], m.accentMat);
        this.addBox(head, 0.32, 0.14, 0.16, [0, 0.05, 1.15], [-0.46, 0, 0], m.beakMat);
      }
      this.addPixelEyes(head, 0.24, 0.07, 0.38, 0.085, m.eyeMat, m.accentMat, m.darkMat);
    } else {
      const headW = isChuanqilong ? 0.68 : isNodosaur ? 0.72 : 0.88;
      const snoutLen = isChuanqilong ? 0.58 : isNodosaur ? 0.54 : 0.42;
      this.addBox(head, headW, 0.48, 0.66, [0, 0.02, 0.3], [0, 0, 0], m.skinMat);
      this.addBox(head, headW * 0.82, 0.14, 0.56, [0, 0.28, 0.28], [0, 0, 0], isNodosaur ? m.plateCrestMat : m.accentMat);
      this.addBox(head, headW * (isChuanqilong ? 0.56 : 0.66), 0.36, snoutLen, [0, -0.04, 0.74], [0.16, 0, 0], m.skinMat);
      // Broad cropping keratin beak
      this.addBox(head, headW * (isChuanqilong ? 0.48 : 0.54), 0.2, 0.22, [0, -0.14, 0.76 + snoutLen * 0.5], [0.22, 0, 0], m.beakMat);
      // Cheek & Upper Squamosal Horn Cubes (more subtle on nodosaurid Borealopelta)
      for (const side of [-1, 1]) {
        this.addSteppedHorn(
          head,
          isNodosaur ? 0.22 : 0.36,
          isNodosaur ? 0.11 : 0.15,
          [side * (headW * 0.48), 0.2, 0.08],
          [-0.45, side * 0.35, -side * 0.92],
          0,
          m.hornMat,
          2
        );
        this.addSteppedHorn(
          head,
          isNodosaur ? 0.2 : 0.32,
          isNodosaur ? 0.11 : 0.14,
          [side * (headW * 0.5), -0.14, 0.16],
          [-0.2, side * 0.25, -side * 1.25],
          0,
          m.hornMat,
          2
        );
      }
      this.addPixelEyes(head, headW * 0.49, 0.08, 0.42, 0.1, m.eyeMat, m.hornMat, m.darkMat);
    }

    const jaw = this.makeBone(bones, 'jaw', head, [0, -0.2, 0.24], [0, 0, 0]);
    this.addBox(jaw, isAetosaur ? 0.30 : (isChuanqilong ? 0.68 : isNodosaur ? 0.72 : 0.88) * 0.58, 0.16, isAetosaurus ? 0.56 : 0.68, [0, -0.04, isAetosaurus ? 0.28 : 0.34], [0, 0, 0], m.bellyMat);

    // Heavy Low-Slung 4-Segment Armored Legs (extra slender gracile runner legs on Aetobarbakinoides!)
    const hindDims: LegDims = {
      thighW: isAetobarbakinoides ? 0.22 : isAetosaur ? 0.32 : 0.42,
      thighH: isAetobarbakinoides ? 0.64 : isAetosaur ? 0.58 : 0.48,
      thighD: isAetobarbakinoides ? 0.32 : 0.42,
      shinW: isAetobarbakinoides ? 0.16 : isAetosaur ? 0.24 : 0.32,
      shinH: isAetobarbakinoides ? 0.52 : isAetosaur ? 0.46 : 0.38,
      shinD: isAetobarbakinoides ? 0.22 : 0.30,
      ankleW: isAetobarbakinoides ? 0.15 : 0.22,
      ankleH: 0.18,
      ankleD: isAetobarbakinoides ? 0.16 : 0.22,
      footW: isAetobarbakinoides ? 0.22 : isAetosaur ? 0.32 : 0.42,
      footH: 0.14,
      footD: isAetobarbakinoides ? 0.28 : 0.36,
      clawLen: 0.11,
      isPillar: !isAetobarbakinoides,
    };
    const foreDims = {
      upperW: isAetobarbakinoides ? 0.19 : isAetosaur ? 0.28 : 0.38,
      upperH: isAetobarbakinoides ? 0.58 : isAetosaur ? 0.54 : 0.46,
      upperD: isAetobarbakinoides ? 0.26 : 0.34,
      lowerW: isAetobarbakinoides ? 0.15 : isAetosaur ? 0.22 : 0.28,
      lowerH: isAetobarbakinoides ? 0.50 : isAetosaur ? 0.46 : 0.4,
      lowerD: isAetobarbakinoides ? 0.20 : 0.26,
      footW: isAetobarbakinoides ? 0.21 : isAetosaur ? 0.30 : 0.38,
      footH: 0.14,
      footD: isAetobarbakinoides ? 0.26 : 0.32,
      clawLen: 0.10,
      isPillar: !isAetobarbakinoides,
    };
    for (const side of [-1, 1] as const) {
      this.addDigitigradeHindLeg(bones, pelvis, side, [side * 0.66 * bodyWidthScale, -0.06, -0.04], hindDims, m.skinMat, m.accentMat, m.clawMat, 'leg_hind');
      this.addQuadrupedForeleg(bones, chest, side, [side * 0.72 * bodyWidthScale, -0.12, 1.32], foreDims, m.skinMat, m.accentMat, m.clawMat);
    }

    // 5-Segment Tail: Armored Tail on Aetosaurs (extra-long armored tail on Aetosauroides!), Macuahuitl on Antarctopelta, Club on Ankylosaurids
    const armorTailGroups = this.addTailChain(
      bones,
      pelvis,
      [0, 0.0, -0.52],
      {
        baseW: 0.66 * bodyWidthScale,
        baseH: isAetosaur ? 0.44 : 0.52,
        segLengths: isAetosauroides
          ? [0.78, 0.74, 0.70, 0.66, 0.60]
          : isAetosaur
            ? [0.64, 0.60, 0.58, 0.54, 0.50]
            : [0.56, 0.52, 0.5, 0.48, 0.48],
        pitches: [-0.04, 0.02, 0.02, 0.02, 0.0],
        taper: isNodosaur || isAetosaur ? 0.22 : 0.34,
        dorsalRidge: true,
        tailClub: !isNodosaur && !isAntarcto && !isAetosaur,
      },
      m.skinMat,
      m.bellyMat,
      isNodosaur || isAetosaur ? m.plateCrestMat : m.accentMat,
      m.hornMat
    );
    if (isAetosaur) {
      for (let t = 0; t < armorTailGroups.length; t++) {
        const tw = Math.max(0.16, 0.54 - t * 0.08);
        this.addBox(armorTailGroups[t], tw, 0.09, 0.42, [0, 0.20 - t * 0.02, -0.25], [0, 0, 0], t % 2 === 0 ? m.accentMat : m.plateCrestMat);
        if (isAdamanasuchus && t < 3) {
          for (const xSide of [-1, 1]) {
            this.addBox(armorTailGroups[t], 0.11, 0.10, 0.12, [xSide * (tw * 0.62), 0.12, -0.25], [0, 0, -xSide * 0.85], m.hornMat);
          }
        }
      }
    }
    if (isAntarcto && armorTailGroups[3] && armorTailGroups[4]) {
      // ANTARCTOPELTA PARANKYLOSAUR MACUAHUITL: 7 pairs of flat interlocking saw-blade osteoderms fanning along tail tip!
      for (let b = 0; b < 4; b++) {
        const bz = -0.08 - b * 0.13;
        const bw = 0.30 - b * 0.02;
        for (const side of [-1, 1]) {
          this.addBox(armorTailGroups[3], bw, 0.065, 0.11, [side * (0.12 + bw * 0.45), 0.0, bz], [0, side * 0.22, 0], m.hornMat);
        }
      }
      for (let b = 0; b < 3; b++) {
        const bz = -0.06 - b * 0.13;
        const bw = 0.26 - b * 0.04;
        for (const side of [-1, 1]) {
          this.addBox(armorTailGroups[4], bw, 0.06, 0.10, [side * (0.10 + bw * 0.45), 0.0, bz], [0, side * 0.24, 0], m.hornMat);
        }
      }
      this.addBox(armorTailGroups[4], 0.18, 0.07, 0.20, [0, 0, -0.46], [0, 0, 0], m.accentMat);
    } else if (isKunbarra) {
      // KUNBARRASAURUS IEVERI: Distinctive sharp lateral triangular osteoderm tail plates along sides of tail!
      for (let t = 0; t < armorTailGroups.length; t++) {
        const tg = armorTailGroups[t];
        const plateW = Math.max(0.11, 0.24 - t * 0.025);
        for (const side of [-1, 1]) {
          this.addBox(tg, plateW, 0.06, 0.18, [side * (0.18 - t * 0.02 + plateW * 0.42), 0.02, -0.14], [0, side * 0.34, 0], m.hornMat);
          this.addBox(tg, plateW * 0.88, 0.055, 0.16, [side * (0.16 - t * 0.02 + plateW * 0.38), 0.02, -0.36], [0, side * 0.34, 0], m.accentMat);
        }
      }
    }
  }

  // =========================================================================
  // 5. SAUROPOD (Brachiosaurus, Abydosaurus, Diplodocus) — 78-90+ cubes
  // =========================================================================
  private static buildSauropod(
    species: Species,
    root: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ) {
    const isAbydo = species.id === 'abydosaurus';
    const isChondrosteosaurus = species.id === 'chondrosteosaurus_gigas';
    const isBrachio = species.id === 'brachiosaurus' || isAbydo || isChondrosteosaurus;
    const isDiamantina = species.id === 'diamantinasaurus' || species.id === 'savannasaurus';
    const isAustralotitan = species.id === 'australotitan';
    const isAustrosaurus = species.id === 'austrosaurus' || species.id === 'wintonotitan';
    const isAbdarainurus = species.id === 'abdarainurus' || Boolean(species.traits.caudalVertebralRidge);
    const isAdamantisaurus = species.id === 'adamantisaurus' || Boolean(species.traits.forwardCaudalSpines);
    const isChoconsaurus = species.id === 'choconsaurus_baileywillisi';
    const isChucarosaurus = species.id === 'chucarosaurus_diripienda';
    const isChubutisaurus = species.id === 'chubutisaurus_insignis';
    const isCienciargentina = species.id === 'cienciargentina_sanchezi';
    const isBonitasaura = species.id === 'bonitasaura_salgadoi';
    const isChinshakiango = species.id === 'chinshakiangosaurus_chunghoensis';
    const isChromogi = species.id === 'chromogisaurus_novasi';
    const isChuxiongo = species.id === 'chuxiongosaurus_lufengensis';
    const isAdeopappo =
      species.id === 'adeopapposaurus' ||
      isChromogi ||
      isChuxiongo ||
      Boolean(species.traits.prosauropodBeak);
    const isTitanosaur =
      isDiamantina ||
      isAustralotitan ||
      isAustrosaurus ||
      isAbdarainurus ||
      isAdamantisaurus ||
      isChoconsaurus ||
      isChucarosaurus ||
      isChubutisaurus ||
      isBonitasaura;
    const isArgentino = species.id === 'argentinosaurus' || isAustralotitan || isChucarosaurus;

    // Pelvis / Hips (Adeopapposaurus / Chromogisaurus / Chuxiongosaurus: nimble slender early sauropodomorphs)
    const pelvis = this.makeBone(
      bones,
      'pelvis',
      root,
      [0, isChromogi ? 1.56 : isAdeopappo ? 1.72 : isBrachio ? 2.68 : isArgentino ? 2.52 : isTitanosaur ? 2.28 : 2.38, -1.1],
      [isAdeopappo ? -0.10 : isBrachio ? -0.22 : isTitanosaur || isArgentino ? -0.06 : 0.02, 0, 0]
    );
    const bodyWScale = isChromogi ? 0.54 : isAdeopappo ? 0.62 : 1.0;
    const bodyHScale = isChromogi ? 0.58 : isAdeopappo ? 0.66 : 1.0;
    this.addBox(pelvis, (isArgentino ? 1.88 : isTitanosaur ? 1.72 : 1.48) * bodyWScale, (isArgentino ? 1.54 : 1.38) * bodyHScale, 1.44, [0, 0, 0], [0, 0, 0], m.skinMat);
    this.addBox(pelvis, (isArgentino ? 1.48 : isTitanosaur ? 1.34 : 1.12) * bodyWScale, 0.34 * bodyHScale, 1.32, [0, -0.66 * bodyHScale, 0], [0, 0, 0], m.bellyMat);

    // 3-Segment Vaulted Sauropod Torso
    const chest = this.makeBone(
      bones,
      'chest',
      pelvis,
      [0, isBrachio ? 0.14 : isTitanosaur || isArgentino ? 0.06 : 0.0, 0.72],
      [isBrachio ? -0.18 : isTitanosaur || isArgentino ? -0.06 : 0.04, 0, 0]
    );
    this.addBox(chest, isArgentino ? 2.06 : isTitanosaur ? 1.88 : 1.62, isArgentino ? 1.82 : isTitanosaur ? 1.64 : 1.54, 1.18, [0, 0.06, 0.58], [0, 0, 0], m.skinMat);
    this.addBox(chest, isArgentino ? 1.60 : isTitanosaur ? 1.46 : 1.24, 0.38, 1.12, [0, -0.72, 0.58], [0, 0, 0], m.bellyMat);
    // Anterior chest & high shoulder withers
    this.addBox(
      chest,
      isArgentino ? 1.94 : isTitanosaur ? 1.78 : 1.58,
      isBrachio ? 1.82 : isArgentino ? 1.72 : isTitanosaur ? 1.56 : 1.32,
      1.24,
      [0, isBrachio ? 0.34 : isTitanosaur || isArgentino ? 0.14 : -0.02, 1.64],
      [isBrachio ? -0.12 : isTitanosaur || isArgentino ? -0.06 : 0.06, 0, 0],
      m.skinMat
    );
    this.addBox(chest, isArgentino ? 1.50 : isTitanosaur ? 1.36 : 1.2, 0.34, 1.14, [0, isBrachio ? -0.56 : -0.64, 1.64], [0, 0, 0], m.bellyMat);

    // Dorsal spine nodules & Titanosaur osteoderm armor scutes
    for (let i = 0; i < 6; i++) {
      this.addBox(
        chest,
        0.24,
        isArgentino ? 0.30 : 0.18,
        0.28,
        [0, (isBrachio ? 0.88 + i * 0.07 : isArgentino ? 0.96 : isTitanosaur ? 0.86 : 0.76), 0.18 + i * 0.38],
        [0, 0, 0],
        m.accentMat
      );
      if (isTitanosaur || isArgentino) {
        for (const side of [-1, 1]) {
          this.addBox(chest, 0.20, 0.14, 0.24, [side * (isArgentino ? 0.60 : 0.52), 0.72, 0.24 + i * 0.36], [0, 0, -side * 0.28], isAdamantisaurus ? m.secondaryMat : m.accentMat);
        }
      }
    }
    if (isAdamantisaurus || isChucarosaurus) {
      // Dark saddle & flank bands over dusty ochre/sandstone hide (Adamantisaurus & towering Chucarosaurus!)
      for (const side of [-1, 1]) {
        this.addBox(chest, 0.14, 0.62, 0.54, [side * (isChucarosaurus ? 0.98 : 0.90), 0.22, 0.66], [0.06, 0, 0], m.secondaryMat);
        this.addBox(chest, 0.14, 0.56, 0.48, [side * (isChucarosaurus ? 0.94 : 0.85), 0.28, 1.56], [-0.08, 0, 0], m.secondaryMat);
        this.addBox(pelvis, 0.14, 0.52, 0.50, [side * (isChucarosaurus ? 0.92 : 0.82), 0.18, -0.06], [0, 0, 0], m.secondaryMat);
      }
      if (isChucarosaurus) {
        // Transverse dark saddle bands across the upper back
        this.addBox(chest, 1.98, 0.14, 0.46, [0, 0.88, 0.62], [0, 0, 0], m.secondaryMat);
        this.addBox(chest, 1.86, 0.14, 0.44, [0, 0.92, 1.58], [-0.06, 0, 0], m.secondaryMat);
      }
    }
    if (isCienciargentina) {
      // Cienciargentina sanchezi: Patagonian-ochre hide with crisp olive flank stripes & elevated neural arch
      for (const side of [-1, 1]) {
        for (let s = 0; s < 3; s++) {
          this.addBox(chest, 0.12, 0.72, 0.24, [side * 0.82, 0.16, 0.36 + s * 0.64], [0, 0, 0], m.secondaryMat);
        }
      }
    }

    // 7-Segment Sauropod Neck
    const neckPitches = isBrachio
      ? [-0.62, -0.14, -0.08, -0.04, 0.08, 0.16, 0.32]
      : isTitanosaur
        ? [-0.64, -0.02, 0.0, 0.01, 0.02, 0.03, 0.14]
        : [-0.26, -0.06, 0.02, 0.04, 0.04, 0.08, 0.14];
    const neckLen = isChromogi ? 0.56 : isChuxiongo ? 0.82 : isBrachio ? 0.82 : isTitanosaur ? 0.72 : 0.78;
    const neckWidthScale = isAdeopappo ? 0.68 : 1.0;
    let currNeckParent: THREE.Object3D = chest;
    for (let i = 0; i < 7; i++) {
      const t = i / 6;
      const w = THREE.MathUtils.lerp(isTitanosaur ? 0.94 : 0.86, isTitanosaur ? 0.44 : 0.38, t) * neckWidthScale;
      const h = THREE.MathUtils.lerp(isTitanosaur ? 1.04 : 0.98, isTitanosaur ? 0.48 : 0.42, t) * neckWidthScale;
      const pos: [number, number, number] =
        i === 0 ? [0, isBrachio ? 0.82 : isTitanosaur ? 0.46 : 0.22, 2.18] : [0, 0, neckLen * 0.9];
      const seg = this.makeBone(bones, `neck_0${i + 1}`, currNeckParent, pos, [neckPitches[i], 0, 0]);
      this.addBox(seg, w, h, neckLen, [0, 0, neckLen * 0.5], [0, 0, 0], m.skinMat);
      this.addBox(seg, w * 0.68, h * 0.22, neckLen * 0.92, [0, -h * 0.44, neckLen * 0.5], [0, 0, 0], m.bellyMat);
      this.addBox(seg, w * 0.26, h * 0.16, neckLen * 0.42, [0, h * 0.52, neckLen * 0.5], [0, 0, 0], m.accentMat);
      currNeckParent = seg;
    }

    // Detailed Small Multi-Cube Sauropod Skull
    const head = this.makeBone(bones, 'head', currNeckParent, [0, 0.02, neckLen * 0.92], [isBrachio ? 0.65 : isTitanosaur ? 0.42 : 0.28, 0, 0]);
    this.addBox(head, isChinshakiango ? 0.50 : 0.42, 0.42, 0.48, [0, 0.04, 0.22], [0, 0, 0], m.skinMat);
    if (isBrachio) {
      // Brachiosaurus / Abydosaurus: high boxy skull with raised nasal arch!
      this.addBox(head, isAbydo ? 0.28 : 0.24, isAbydo ? 0.30 : 0.34, isAbydo ? 0.38 : 0.34, [0, 0.34, 0.34], [0.16, 0, 0], m.accentMat);
      this.addBox(head, isAbydo ? 0.38 : 0.34, isAbydo ? 0.28 : 0.24, isAbydo ? 0.48 : 0.44, [0, -0.02, 0.62], [0.20, 0, 0], m.skinMat);
    } else if (isBonitasaura) {
      // Bonitasaura salgadoi: wide-muzzled titanosaur with squared shearing keratin lower jaw
      this.addBox(head, 0.50, 0.28, 0.52, [0, -0.02, 0.58], [0.18, 0, 0], m.skinMat);
      this.addBox(head, 0.48, 0.14, 0.20, [0, -0.06, 0.86], [0.16, 0, 0], m.beakMat);
    } else if (isTitanosaur) {
      // Diamantinasaurus / Abdarainurus: blunt titanosaur snout with modest nasal boss
      this.addBox(head, 0.38, 0.28, 0.48, [0, -0.02, 0.58], [0.20, 0, 0], m.skinMat);
      this.addBox(head, 0.24, 0.14, 0.28, [0, 0.18, 0.44], [0.14, 0, 0], m.accentMat);
    } else if (isChinshakiango) {
      // Chinshakiangosaurus chunghoensis: broad rounded U-shaped early eusauropod muzzle & cheeked jaw
      this.addBox(head, 0.48, 0.28, 0.52, [0, -0.02, 0.56], [0.14, 0, 0], m.skinMat);
      this.addBox(head, 0.44, 0.16, 0.24, [0, -0.06, 0.84], [0.20, 0, 0], m.accentMat);
    } else if (isAdeopappo) {
      // Adeopapposaurus / Chromogisaurus / Chuxiongosaurus: tapered early sauropodomorph snout with keratinous beak
      this.addBox(head, 0.30, 0.22, 0.50, [0, -0.04, 0.62], [0.16, 0, 0], m.skinMat);
      this.addBox(head, 0.22, 0.16, 0.22, [0, -0.08, 0.90], [0.24, 0, 0], m.beakMat);
    } else {
      // Diplodocus long sloped boxy snout + peg teeth
      this.addBox(head, 0.38, 0.24, 0.62, [0, -0.04, 0.68], [0.18, 0, 0], m.skinMat);
      this.addToothRow(head, 3, 0.15, -0.14, 0.86, 0.98, 0.032, 0.08, true, m.teethMat);
    }
    this.addPixelEyes(head, isChinshakiango || isBonitasaura ? 0.25 : 0.21, 0.12, 0.28, 0.085, m.eyeMat, m.accentMat, m.darkMat);
    const jaw = this.makeBone(bones, 'jaw', head, [0, -0.16, 0.22], [0, 0, 0]);
    this.addBox(jaw, isChinshakiango || isBonitasaura ? 0.44 : 0.32, isBonitasaura ? 0.18 : 0.14, 0.62, [0, -0.04, 0.3], [0, 0, 0], m.bellyMat);

    // Massive Columnar Pillar Legs (Ultra-long towering colossosaur limbs on Chucarosaurus & tall front pillars on Brachiosaurus!)
    const colossosaurLegScale = isChucarosaurus ? 1.22 : 1.0;
    const hindDims: LegDims = {
      thighW: 0.58, thighH: 1.24 * colossosaurLegScale, thighD: 0.66,
      shinW: 0.46, shinH: 1.02 * colossosaurLegScale, shinD: 0.5,
      ankleW: 0.42, ankleH: 0.36 * colossosaurLegScale, ankleD: 0.44,
      footW: 0.58, footH: 0.22, footD: 0.58,
      clawLen: 0.14,
      isPillar: true,
    };
    const foreDims = {
      upperW: 0.56, upperH: (isBrachio ? 1.88 : 1.08) * colossosaurLegScale, upperD: 0.62,
      lowerW: 0.44, lowerH: (isBrachio ? 1.54 : 0.96) * colossosaurLegScale, lowerD: 0.48,
      footW: 0.54, footH: 0.22, footD: 0.52,
      clawLen: 0.14,
      isPillar: true,
      hasThumbHoof: true,
    };
    for (const side of [-1, 1] as const) {
      this.addDigitigradeHindLeg(bones, pelvis, side, [side * 0.68, -0.14, -0.06], hindDims, m.skinMat, m.accentMat, m.clawMat, 'leg_hind');
      this.addQuadrupedForeleg(bones, chest, side, [side * 0.72, isBrachio ? 0.02 : -0.26, 1.66], foreDims, m.skinMat, m.accentMat, m.clawMat);
    }

    // 5-Segment Tapering Tail (Abdarainurus: anterior vertebral ridge; Adamantisaurus: elevated sigmoidal tail + forward-angled caudal spines!)
    const sauropodTailGroups = this.addTailChain(
      bones,
      pelvis,
      [0, 0.08, -0.68],
      {
        baseW: 0.96,
        baseH: 1.04,
        segLengths: isBrachio ? [1.05, 0.96, 0.86, 0.78, 0.72] : isTitanosaur ? [1.18, 1.12, 1.02, 0.92, 0.84] : [1.45, 1.48, 1.44, 1.38, 1.35],
        pitches: isBrachio
          ? [-0.1, -0.06, -0.02, 0.02, 0.04]
          : isAdamantisaurus
            ? [0.12, 0.06, -0.09, -0.06, 0.04]
            : [-0.04, 0.0, 0.02, 0.02, 0.01],
        taper: isBrachio ? 0.16 : isTitanosaur ? 0.14 : 0.08,
        dorsalRidge: true,
      },
      m.skinMat,
      m.bellyMat,
      m.accentMat,
      m.hornMat
    );
    if (isAdamantisaurus) {
      // Adamantisaurus mezzalirai: distinctive FORWARD-ANGLED caudal neural spines along the elevated sigmoidal tail!
      for (let t = 0; t < 4; t++) {
        const tg = sauropodTailGroups[t];
        if (!tg) continue;
        const spineH = 0.44 - t * 0.08;
        const baseY = (1.04 * (1 - t * 0.14)) * 0.44;
        const count = t < 2 ? 3 : 2;
        for (let s = 0; s < count; s++) {
          const zOff = -0.22 - s * 0.34;
          this.addBox(tg, 0.14 - t * 0.018, spineH, 0.20, [0, baseY + spineH * 0.36, zOff], [0.36, 0, 0], m.secondaryMat);
          this.addBox(tg, 0.10 - t * 0.012, spineH * 0.56, 0.14, [0, baseY + spineH * 0.76, zOff + 0.08], [0.40, 0, 0], m.accentMat);
        }
      }
    } else if (isAbdarainurus) {
      // Abdarainurus barsboldi: pronounced keeled neural-spine vertebral ridges on anterior tail_01..tail_03
      for (let t = 0; t < 3; t++) {
        const tg = sauropodTailGroups[t];
        if (!tg) continue;
        const ridgeH = 0.42 - t * 0.09;
        const baseY = (1.04 * (1 - t * 0.14)) * 0.46;
        for (let s = 0; s < 3; s++) {
          this.addBox(tg, 0.16 - t * 0.02, ridgeH, 0.24, [0, baseY + ridgeH * 0.34, -0.20 - s * 0.34], [-0.14, 0, 0], m.accentMat);
          this.addBox(tg, 0.11 - t * 0.015, ridgeH * 0.55, 0.16, [0, baseY + ridgeH * 0.72, -0.22 - s * 0.34], [-0.16, 0, 0], m.hornMat);
        }
      }
    }
  }

  // =========================================================================
  // 6. PTEROSAUR (Quetzalcoatlus, Rhamphorhynchus) — 60-72+ cubes
  // =========================================================================
  private static buildPterosaur(
    species: Species,
    root: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ) {
    const isQuetz = species.id === 'quetzalcoatlus';
    const isAerodraco = species.id === 'aerodraco' || Boolean(species.traits.bulbousSnoutCrest);
    const isAetodactylus = species.id === 'aetodactylus' || Boolean(species.traits.crestlessToothedJaw);
    const isArgentinadraco = species.id === 'argentinadraco' || Boolean(species.traits.tallRidgedCrest);
    const isBalaenognathus = species.id === 'balaenognathus' || Boolean(species.traits.spoonBillSnout);
    const isBoreopterus = species.id === 'boreopterus_cuiae';
    const isCaiuajara = species.id === 'caiuajara_dobruskii';
    const isCamposipterus = species.id === 'camposipterus_nasutus';
    const isAltmuehlopterus = species.id === 'altmuehlopterus';
    const isAnhanguera = species.id === 'anhanguera' || Boolean(species.traits.anhanguerianKeelCrest);
    const isHaliskia = species.id === 'haliskia' || species.id === 'ferrodraco' || isAerodraco;
    const isShortTailPtero =
      isQuetz ||
      isHaliskia ||
      isAetodactylus ||
      isArgentinadraco ||
      isBalaenognathus ||
      isBoreopterus ||
      isCaiuajara ||
      isCamposipterus ||
      isAltmuehlopterus ||
      isAnhanguera;

    // Compact Keel-Chested Torso (3 stepped cuboids)
    const pelvis = this.makeBone(bones, 'pelvis', root, [0, 1.35, -0.25], [-0.12, 0, 0]);
    this.addBox(pelvis, 0.44, 0.42, 0.54, [0, 0, 0], [0, 0, 0], m.skinMat);

    const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.06, 0.3], [0.06, 0, 0]);
    this.addBox(chest, 0.62, 0.58, 0.78, [0, 0.04, 0.36], [0, 0, 0], m.skinMat);
    this.addBox(chest, 0.46, 0.22, 0.72, [0, -0.26, 0.36], [0.08, 0, 0], m.bellyMat);
    this.addBox(chest, 0.52, 0.46, 0.38, [0, 0.06, 0.82], [0.08, 0, 0], m.skinMat);

    // Multi-Segment Neck
    let headParent: THREE.Group;
    if (isQuetz) {
      const n1 = this.makeBone(bones, 'neck_01', chest, [0, 0.18, 0.96], [-0.46, 0, 0]);
      this.addBox(n1, 0.28, 0.3, 0.66, [0, 0, 0.32], [0, 0, 0], m.skinMat);
      const n2 = this.makeBone(bones, 'neck_02', n1, [0, 0, 0.62], [-0.14, 0, 0]);
      this.addBox(n2, 0.24, 0.26, 0.64, [0, 0, 0.3], [0, 0, 0], m.skinMat);
      const n3 = this.makeBone(bones, 'neck_03', n2, [0, 0, 0.6], [0.1, 0, 0]);
      this.addBox(n3, 0.22, 0.24, 0.6, [0, 0, 0.28], [0, 0, 0], m.skinMat);
      const n4 = this.makeBone(bones, 'neck_04', n3, [0, 0, 0.56], [0.54, 0, 0]);
      this.addBox(n4, 0.2, 0.22, 0.44, [0, 0, 0.2], [0, 0, 0], m.skinMat);
      headParent = n4;
    } else {
      const neckL1 = isHaliskia || isAetodactylus || isArgentinadraco || isBalaenognathus ? 0.54 : 0.38;
      const neckL2 = isHaliskia || isAetodactylus || isArgentinadraco || isBalaenognathus ? 0.46 : 0.34;
      const n1 = this.makeBone(bones, 'neck_01', chest, [0, 0.12, 0.94], [-0.2, 0, 0]);
      this.addBox(n1, 0.26, 0.26, neckL1, [0, 0, neckL1 * 0.46], [0, 0, 0], m.skinMat);
      const n2 = this.makeBone(bones, 'neck_02', n1, [0, 0, neckL1 * 0.88], [0.2, 0, 0]);
      this.addBox(n2, 0.24, 0.24, neckL2, [0, 0, neckL2 * 0.45], [0, 0, 0], m.skinMat);
      headParent = n2;
    }

    // Multi-Cube Pterosaur Skull + Species-Specific Rostrum / Crest / Spoon-Bill Spatula
    const head = this.makeBone(bones, 'head', headParent, [0, 0.04, isQuetz ? 0.4 : isShortTailPtero ? 0.38 : 0.3], [0.06, 0, 0]);
    this.addBox(head, 0.28, 0.3, 0.44, [0, 0.04, 0.2], [0, 0, 0], m.skinMat);
    const beakLen = isQuetz
      ? 1.65
      : isAnhanguera
        ? 1.56
        : isBalaenognathus
          ? 1.48
          : isArgentinadraco
            ? 1.44
            : isBoreopterus
              ? 1.42
              : isHaliskia
                ? 1.42
                : isCamposipterus
                  ? 1.38
                  : isAltmuehlopterus
                    ? 1.36
                    : isAetodactylus
                      ? 1.32
                      : isCaiuajara
                        ? 0.96
                        : 0.72;
    const beakWScale = isAetodactylus ? 0.76 : isAltmuehlopterus ? 0.80 : isBoreopterus ? 0.84 : isCaiuajara ? 0.86 : 1.0;
    const beakHScale = isBoreopterus ? 0.68 : isAltmuehlopterus ? 0.78 : isCaiuajara ? 0.94 : beakWScale;
    this.addBox(head, 0.18 * beakWScale, 0.22 * beakHScale, beakLen * 0.42, [0, 0.03, 0.38 + beakLen * 0.2], [isCaiuajara ? 0.14 : 0.04, 0, 0], m.beakMat);
    this.addBox(head, 0.13 * beakWScale, 0.15 * beakHScale, beakLen * 0.36, [0, isCaiuajara ? -0.02 : 0.01, 0.38 + beakLen * 0.56], [isCaiuajara ? 0.24 : 0.06, 0, 0], m.beakMat);
    if (isAnhanguera) {
      // Anhanguera blittersdorffi: Expanded anterior toothed rosette jaw tip!
      this.addBox(head, 0.20, 0.12, 0.26, [0, -0.01, 0.38 + beakLen * 0.88], [0.06, 0, 0], m.beakMat);
      this.addBox(head, 0.16, 0.095, 0.14, [0, -0.02, 0.38 + beakLen * 1.02], [0.08, 0, 0], m.hornMat);
    } else if (isBalaenognathus) {
      // Balaenognathus maeuseri: Distinctive wide spoon-billed spatula snout lined with fine comb filter teeth!
      this.addBox(head, 0.34, 0.075, beakLen * 0.34, [0, -0.02, 0.38 + beakLen * 0.88], [0.08, 0, 0], m.accentMat);
      this.addBox(head, 0.38, 0.055, beakLen * 0.16, [0, -0.03, 0.38 + beakLen * 1.02], [0.08, 0, 0], m.hornMat);
      // Dense fine comb filter-feeding teeth along both edges of the spoon-bill
      this.addToothRow(head, 14, 0.15, -0.055, 0.52, 0.38 + beakLen * 1.02, 0.012, 0.078, true, m.teethMat);
    } else if (isBoreopterus) {
      // Boreopterus cuiae: Long low rounded snout tip + prominent interlocking needle-teeth fish trap!
      this.addBox(head, 0.115, 0.082, beakLen * 0.30, [0, -0.012, 0.38 + beakLen * 0.88], [0.05, 0, 0], m.hornMat);
      this.addBox(head, 0.125, 0.068, 0.14, [0, -0.018, 0.38 + beakLen * 1.03], [0.04, 0, 0], m.accentMat);
      this.addToothRow(head, 12, 0.058, -0.056, 0.44, 0.38 + beakLen * 0.99, 0.014, 0.098, true, m.teethMat);
    } else if (isCamposipterus) {
      // Camposipterus nasutus: Bluntly rounded upturned lanceodontian snout tip + coastal fish-snatching teeth!
      this.addBox(head, 0.15, 0.16, beakLen * 0.28, [0, 0.02, 0.38 + beakLen * 0.86], [-0.08, 0, 0], m.accentMat);
      this.addBox(head, 0.13, 0.13, 0.14, [0, 0.04, 0.38 + beakLen * 1.0], [-0.14, 0, 0], m.hornMat);
      this.addToothRow(head, 9, 0.068, -0.07, 0.48, 0.38 + beakLen * 0.96, 0.020, 0.088, true, m.teethMat);
    } else if (isCaiuajara) {
      // Caiuajara dobruskii: Down-curved toothless tapejarid beak tip + towering swept crimson sail crest!
      this.addBox(head, 0.09, 0.10, beakLen * 0.26, [0, -0.08, 0.38 + beakLen * 0.84], [0.34, 0, 0], m.hornMat);
    } else {
      this.addBox(head, 0.08 * beakWScale, 0.09 * beakWScale, beakLen * 0.28, [0, -0.02, 0.38 + beakLen * 0.86], [0.08, 0, 0], m.hornMat);
    }

    if (isQuetz) {
      this.addBox(head, 0.06, 0.44, 0.72, [0, 0.32, 0.32], [-0.14, 0, 0], m.accentMat);
      this.addBox(head, 0.05, 0.26, 0.48, [0, 0.56, 0.2], [-0.22, 0, 0], m.hornMat);
      this.addBox(head, 0.06, 0.18, 0.36, [0, 0.2, -0.14], [-0.36, 0, 0], m.accentMat);
    } else if (isArgentinadraco) {
      // Argentinadraco barrealensis: Tall swept amber cranial crest + deep ridged lower jaw!
      this.addBox(head, 0.065, 0.46, 0.78, [0, 0.30, 0.24], [-0.18, 0, 0], m.accentMat);
      this.addBox(head, 0.055, 0.28, 0.52, [0, 0.56, 0.12], [-0.26, 0, 0], m.hornMat);
      this.addBox(head, 0.06, 0.22, 0.42, [0, 0.18, 0.72], [0.12, 0, 0], m.accentMat);
    } else if (isBalaenognathus) {
      // Subtle low occipital crest on Balaenognathus
      this.addBox(head, 0.05, 0.14, 0.34, [0, 0.18, 0.06], [-0.24, 0, 0], m.accentMat);
    } else if (isAerodraco) {
      // Aerodraco sedgwickii: Bulbous rounded premaxillary snout crest + long interlocking fish-catching teeth!
      this.addBox(head, 0.072, 0.28, 0.68, [0, 0.18, 0.38 + beakLen * 0.64], [0.06, 0, 0], m.accentMat);
      this.addBox(head, 0.066, 0.18, 0.44, [0, 0.31, 0.38 + beakLen * 0.68], [0.05, 0, 0], m.accentMat);
      this.addBox(head, 0.056, 0.10, 0.26, [0, 0.38, 0.38 + beakLen * 0.70], [0.04, 0, 0], m.hornMat);
      this.addToothRow(head, 9, 0.072, -0.08, 0.48, 0.38 + beakLen * 0.96, 0.022, 0.10, true, m.teethMat);
    } else if (isAnhanguera) {
      // Anhanguera: Signature tall semi-circular premaxillary crest + interlocking fish-catching fangs!
      this.addBox(head, 0.062, 0.24, 0.72, [0, 0.17, 0.38 + beakLen * 0.62], [0.05, 0, 0], m.accentMat);
      this.addBox(head, 0.054, 0.22, 0.54, [0, 0.30, 0.38 + beakLen * 0.66], [0.05, 0, 0], m.accentMat);
      this.addBox(head, 0.046, 0.14, 0.36, [0, 0.40, 0.38 + beakLen * 0.68], [0.04, 0, 0], m.hornMat);
      this.addBox(head, 0.040, 0.10, 0.22, [0, 0.14, -0.04], [-0.28, 0, 0], m.secondaryMat);
      this.addToothRow(head, 10, 0.076, -0.085, 0.46, 0.38 + beakLen * 1.00, 0.022, 0.115, true, m.teethMat);
    } else if (isAltmuehlopterus) {
      // Altmuehlopterus rhamphastinus: Low elongated Solnhofen dorsal snout-to-orbit ridge + slender fish teeth!
      this.addBox(head, 0.055, 0.11, 0.68, [0, 0.14, 0.36 + beakLen * 0.34], [-0.04, 0, 0], m.accentMat);
      this.addBox(head, 0.045, 0.07, 0.42, [0, 0.20, 0.32 + beakLen * 0.24], [-0.06, 0, 0], m.hornMat);
      this.addToothRow(head, 9, 0.058, -0.068, 0.44, 0.38 + beakLen * 0.94, 0.017, 0.078, true, m.teethMat);
    } else if (isHaliskia) {
      // Haliskia peterseni: Signature rounded anhanguerian premaxillary snout crest + sharp interlocking fish teeth!
      this.addBox(head, 0.055, 0.24, 0.62, [0, 0.16, 0.38 + beakLen * 0.66], [0.06, 0, 0], m.accentMat);
      this.addBox(head, 0.05, 0.14, 0.34, [0, 0.26, 0.38 + beakLen * 0.72], [0.08, 0, 0], m.skinMat);
      this.addToothRow(head, 7, 0.075, -0.08, 0.52, 0.38 + beakLen * 0.94, 0.022, 0.09, true, m.teethMat);
    } else if (isCaiuajara) {
      // Caiuajara dobruskii: Towering swept crimson tapejarid head crest (toothless!)
      this.addBox(head, 0.055, 0.56, 0.86, [0, 0.36, 0.38], [-0.24, 0, 0], m.accentMat);
      this.addBox(head, 0.048, 0.42, 0.62, [0, 0.68, 0.22], [-0.34, 0, 0], m.accentMat);
      this.addBox(head, 0.042, 0.24, 0.42, [0, 0.88, 0.06], [-0.42, 0, 0], m.secondaryMat);
    } else if (isCamposipterus) {
      // Low rounded premaxillary ridge on Camposipterus
      this.addBox(head, 0.065, 0.10, 0.38, [0, 0.12, 0.38 + beakLen * 0.72], [0.02, 0, 0], m.secondaryMat);
    } else if (isBoreopterus) {
      // Sleek low-profile crestless boreopterid skull roof
      this.addBox(head, 0.22, 0.06, 0.36, [0, 0.16, 0.22], [0.04, 0, 0], m.secondaryMat);
    } else if (isAetodactylus) {
      // Aetodactylus halli: Slender crestless elongated jaw lined with fine fish-skimming teeth!
      this.addToothRow(head, 10, 0.052, -0.065, 0.46, 0.38 + beakLen * 0.94, 0.018, 0.072, true, m.teethMat);
    } else {
      this.addToothRow(head, 5, 0.08, -0.08, 0.48, 0.38 + beakLen * 0.88, 0.024, 0.08, true, m.teethMat);
    }

    this.addPixelEyes(head, 0.14, 0.08, 0.28, 0.08, m.eyeMat, m.accentMat, m.darkMat);

    const jaw = this.makeBone(bones, 'jaw', head, [0, -0.08, 0.22], [0, 0, 0]);
    this.addBox(jaw, 0.16 * beakWScale, 0.12 * beakWScale, beakLen * 0.48, [0, -0.03, beakLen * 0.24], [0, 0, 0], m.bellyMat);
    this.addBox(jaw, (isBalaenognathus ? 0.30 : isAnhanguera ? 0.14 : 0.1) * beakWScale, 0.09 * beakWScale, beakLen * 0.48, [0, -0.03, beakLen * 0.7], [0, 0, 0], m.beakMat);
    if (isArgentinadraco) {
      // Deeply ridged lower mandibular symphysis keel
      this.addBox(jaw, 0.075, 0.16, beakLen * 0.58, [0, -0.11, beakLen * 0.56], [0, 0, 0], m.accentMat);
    } else if (isAnhanguera) {
      // Anhanguera: Matching deep semi-circular mandibular symphysis keel + anterior rosette fangs!
      this.addBox(jaw, 0.17, 0.085, 0.20, [0, -0.025, beakLen * 0.94], [0, 0, 0], m.hornMat);
      this.addBox(jaw, 0.056, 0.20, 0.62, [0, -0.14, beakLen * 0.68], [0, 0, 0], m.accentMat);
      this.addBox(jaw, 0.048, 0.12, 0.38, [0, -0.23, beakLen * 0.70], [0, 0, 0], m.hornMat);
      this.addToothRow(jaw, 9, 0.068, 0.042, 0.28, beakLen * 0.96, 0.020, 0.098, false, m.teethMat);
    } else if (isAltmuehlopterus) {
      this.addToothRow(jaw, 8, 0.050, 0.038, 0.28, beakLen * 0.90, 0.015, 0.068, false, m.teethMat);
    } else if (isBalaenognathus) {
      // Matching lower spatula rim + comb filter teeth
      this.addBox(jaw, 0.34, 0.055, beakLen * 0.22, [0, -0.04, beakLen * 0.94], [0, 0, 0], m.accentMat);
      this.addToothRow(jaw, 12, 0.135, 0.035, 0.36, beakLen * 0.96, 0.011, 0.068, false, m.teethMat);
    } else if (isHaliskia) {
      // Lower mandibular keel crest + interlocking fish-snatch teeth!
      this.addBox(jaw, isAerodraco ? 0.06 : 0.05, isAerodraco ? 0.18 : 0.16, 0.54, [0, -0.13, beakLen * 0.72], [0, 0, 0], m.accentMat);
      this.addToothRow(jaw, isAerodraco ? 8 : 6, 0.065, 0.04, 0.32, beakLen * 0.90, 0.020, 0.082, false, m.teethMat);
    } else if (isBoreopterus) {
      // Lower jaw needle-teeth interlocking with upper rostrum!
      this.addBox(jaw, 0.11, 0.055, 0.14, [0, -0.03, beakLen * 0.96], [0, 0, 0], m.accentMat);
      this.addToothRow(jaw, 11, 0.052, 0.038, 0.26, beakLen * 0.96, 0.013, 0.088, false, m.teethMat);
    } else if (isCamposipterus) {
      this.addToothRow(jaw, 8, 0.06, 0.04, 0.30, beakLen * 0.92, 0.018, 0.078, false, m.teethMat);
    } else if (isCaiuajara) {
      // Toothless lower tapejarid mandible with small chin keel
      this.addBox(jaw, 0.065, 0.14, 0.36, [0, -0.10, beakLen * 0.62], [0.16, 0, 0], m.accentMat);
    } else if (isAetodactylus) {
      this.addToothRow(jaw, 9, 0.048, 0.035, 0.28, beakLen * 0.90, 0.016, 0.062, false, m.teethMat);
    } else if (!isQuetz) {
      this.addToothRow(jaw, 4, 0.07, 0.04, 0.28, beakLen * 0.84, 0.022, 0.07, false, m.teethMat);
    }

    // 3-Segment Swept Wing Spars + Thin Layered Cuboid Wing Membranes (STRICT BoxGeometry!)
    const wingSpanScale = isQuetz ? 1.25 : isAnhanguera ? 1.18 : isHaliskia ? 1.15 : isAetodactylus || isAltmuehlopterus ? 1.04 : 0.95;
    for (const side of [-1, 1] as const) {
      const suffix = side < 0 ? 'L' : 'R';
      const wInner = 1.05 * wingSpanScale;
      const wMid = 1.25 * wingSpanScale;
      const wTip = 1.55 * wingSpanScale;

      // Segment 1: Humerus spar + inner wing membrane panels
      const wing = this.makeBone(bones, `wing_${suffix}`, chest, [side * 0.32, 0.16, 0.68], [0, -side * 0.18, side * 0.12]);
      this.addBox(wing, wInner, 0.14, 0.16, [side * wInner * 0.5, 0, 0], [0, 0, 0], m.skinMat);
      this.addBox(wing, wInner * 0.96, 0.045, 0.88, [side * wInner * 0.5, -0.02, -0.46], [0, 0, 0], m.accentMat);
      this.addBox(wing, wInner * 0.82, 0.04, 0.54, [side * wInner * 0.44, -0.02, -1.04], [0, side * 0.14, 0], m.bellyMat);

      // Segment 2: Forearm/metacarpal spar + 3 clawed wing-thumb cubes + mid membrane
      const wingMid = new THREE.Group();
      wingMid.position.set(side * wInner, 0, 0);
      wingMid.rotation.set(0, side * 0.22, -side * 0.08);
      wing.add(wingMid);
      this.addBox(wingMid, wMid, 0.11, 0.13, [side * wMid * 0.5, 0, 0], [0, 0, 0], m.skinMat);
      this.addBox(wingMid, wMid * 0.98, 0.04, 0.78, [side * wMid * 0.5, -0.02, -0.4], [0, 0, 0], m.accentMat);
      this.addBox(wingMid, wMid * 0.88, 0.036, 0.46, [side * wMid * 0.46, -0.02, -0.88], [0, side * 0.12, 0], m.bellyMat);
      // 3 clawed wing-hand fingers at wrist joint
      for (let c = 0; c < 3; c++) {
        this.addBox(wingMid, 0.045, 0.05, 0.2, [side * (wMid - 0.04), -0.03 + c * 0.03, 0.14 + c * 0.02], [0.22, -side * 0.2, 0], m.clawMat);
      }

      // Segment 3: Elongated swept wing-finger tip spar + tapered tip membrane panels
      const wingTip = this.makeBone(bones, `wing_tip_${suffix}`, wingMid, [side * wMid, 0, 0], [0, side * 0.28, -side * 0.1]);
      this.addBox(wingTip, wTip, 0.08, 0.09, [side * wTip * 0.5, 0, 0], [0, 0, 0], m.skinMat);
      this.addBox(wingTip, wTip * 0.62, 0.035, 0.58, [side * wTip * 0.32, -0.01, -0.3], [0, 0, 0], m.accentMat);
      this.addBox(wingTip, wTip * 0.46, 0.03, 0.34, [side * wTip * 0.74, -0.01, -0.18], [0, -side * 0.22, 0], m.bellyMat);
    }

    // Articulated Hind Legs
    const legDims: LegDims = {
      thighW: 0.14, thighH: 0.54, thighD: 0.16,
      shinW: 0.1, shinH: 0.58, shinD: 0.12,
      ankleW: 0.08, ankleH: 0.24, ankleD: 0.1,
      footW: 0.2, footH: 0.07, footD: 0.28,
      clawLen: 0.09,
    };
    for (const side of [-1, 1] as const) {
      this.addDigitigradeHindLeg(bones, pelvis, side, [side * 0.22, -0.08, -0.04], legDims, m.skinMat, m.accentMat, m.clawMat, 'thigh');
    }

    // Tail (short stub on Quetzalcoatlus, Haliskia, Aerodraco & Aetodactylus; long 5-segment tail with diamond vane on Rhamphorhynchus!)
    if (isShortTailPtero) {
      const t1 = this.makeBone(bones, 'tail_01', pelvis, [0, 0.04, -0.26], [-0.12, 0, 0]);
      this.addBox(t1, 0.22, 0.2, 0.32, [0, 0, -0.14], [0, 0, 0], m.skinMat);
      const t2 = this.makeBone(bones, 'tail_02', t1, [0, 0, -0.28], [-0.08, 0, 0]);
      this.addBox(t2, 0.12, 0.12, 0.24, [0, 0, -0.1], [0, 0, 0], m.accentMat);
    } else {
      this.addTailChain(
        bones,
        pelvis,
        [0, 0.04, -0.26],
        {
          baseW: 0.16,
          baseH: 0.16,
          segLengths: [0.46, 0.46, 0.44, 0.42, 0.38],
          pitches: [0.02, 0.02, 0.02, 0.0, 0.0],
          taper: 0.35,
          diamondVane: true,
        },
        m.skinMat,
        m.bellyMat,
        m.accentMat,
        m.hornMat
      );
    }
  }

  // =========================================================================
  // 7. MARINE REPTILE & ARMORED FISH (Mosasaurus, Prognathodon, Plesiosaurus, Ichthyosaurus, Dunkleosteus, Tiktaalik, Eusthenopteron)
  // =========================================================================
  private static buildMarineReptile(
    species: Species,
    root: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ) {
    if (
      species.id === 'eromanga_ammonite' ||
      species.id === 'eromanga_belemnite' ||
      species.id === 'chimbuites_ammonite' ||
      species.id === 'turonian_ammonite' ||
      species.id === 'miria_ammonite' ||
      species.id === 'clearwater_ammonite' ||
      species.id === 'holaster_urchin' ||
      species.id === 'lamellibranch_bivalve' ||
      species.id === 'png_shelf_fish' ||
      species.id === 'inoceramus_clam' ||
      species.id === 'rudist_bivalve' ||
      species.id === 'hoploparia_lobster' ||
      species.id === 'png_belemnite' ||
      species.id === 'cooyoo' ||
      species.id === 'australopachycormus' ||
      species.id === 'pachyrhizodus' ||
      species.id === 'belonostomus' ||
      species.id === 'flindersichthys' ||
      species.id === 'koonwarria' ||
      species.id === 'cretaceous_sea_biscuit' ||
      species.id === 'cretaceous_coral_reef' ||
      species.id === 'cretaceous_crinoid' ||
      species.id === 'placenticeras_meeki' ||
      species.id === 'tusoteuthis_longa' ||
      species.id === 'eurypterus_remipes'
    ) {
      this.buildMarineInvertebrate(species, root, bones, m);
      return;
    }

    if (species.id === 'protostega_gigas') {
      // PROTOSTEGA GIGAS (~3.4m Late Cretaceous Pierre Shale Giant Sea Turtle · 4.7m Sweeping Front Flipper Span)
      const pelvis = this.makeBone(bones, 'pelvis', root, [0, 0.72, -0.22], [0, 0, 0]);
      // Streamlined leathery domed carapace (slate-olive with mottled cream ridge & pale plastron)
      this.addBox(pelvis, 1.38, 0.34, 1.48, [0, 0.08, 0.14], [0, 0, 0], m.skinMat);
      this.addBox(pelvis, 1.12, 0.18, 1.24, [0, 0.28, 0.16], [0, 0, 0], m.secondaryMat);
      this.addBox(pelvis, 0.56, 0.10, 1.10, [0, 0.38, 0.16], [0, 0, 0], m.accentMat);
      this.addBox(pelvis, 1.20, 0.14, 1.32, [0, -0.10, 0.14], [0, 0, 0], m.bellyMat);

      const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.02, 0.64], [0, 0, 0]);
      this.addBox(chest, 1.24, 0.30, 0.68, [0, 0.06, 0.24], [0, 0, 0], m.skinMat);
      this.addBox(chest, 0.96, 0.14, 0.56, [0, 0.22, 0.22], [0, 0, 0], m.secondaryMat);
      this.addBox(chest, 1.06, 0.12, 0.58, [0, -0.10, 0.24], [0, 0, 0], m.bellyMat);

      const neck = this.makeBone(bones, 'neck_01', chest, [0, 0.02, 0.54], [-0.04, 0, 0]);
      this.addBox(neck, 0.34, 0.26, 0.32, [0, 0, 0.14], [0, 0, 0], m.accentMat);

      const head = this.makeBone(bones, 'head', neck, [0, 0.02, 0.28], [0.06, 0, 0]);
      this.addBox(head, 0.44, 0.34, 0.44, [0, 0.02, 0.18], [0, 0, 0], m.skinMat);
      // Hooked turtle beak
      this.addBox(head, 0.30, 0.22, 0.24, [0, -0.02, 0.46], [0.16, 0, 0], m.beakMat);
      this.addPixelEyes(head, 0.22, 0.08, 0.24, 0.075, m.eyeMat, m.accentMat, m.darkMat);
      const jaw = this.makeBone(bones, 'jaw', head, [0, -0.11, 0.14], [0, 0, 0]);
      this.addBox(jaw, 0.30, 0.10, 0.36, [0, -0.03, 0.18], [0, 0, 0], m.bellyMat);

      // Colossal sweeping 4.7m-span front hydrofoil flippers & trailing rear steering paddles
      for (const side of [-1, 1] as const) {
        const suf = side < 0 ? 'L' : 'R';
        const fFlip = this.makeBone(bones, `flipper_F${suf}`, chest, [side * 0.60, -0.04, 0.34], [0, -side * 0.22, -side * 0.12]);
        this.addBox(fFlip, 0.68, 0.13, 0.40, [side * 0.32, 0, -0.04], [0, 0, 0], m.skinMat);
        this.addBox(fFlip, 0.92, 0.095, 0.36, [side * 0.96, 0, -0.16], [0, -side * 0.16, 0], m.secondaryMat);
        this.addBox(fFlip, 0.72, 0.065, 0.24, [side * 1.56, 0, -0.34], [0, -side * 0.28, 0], m.accentMat);

        const hFlip = this.makeBone(bones, `flipper_H${suf}`, pelvis, [side * 0.52, -0.06, -0.46], [0, -side * 0.42, -side * 0.10]);
        this.addBox(hFlip, 0.46, 0.085, 0.30, [side * 0.20, 0, -0.06], [0, 0, 0], m.skinMat);
        this.addBox(hFlip, 0.42, 0.06, 0.24, [side * 0.54, 0, -0.14], [0, -side * 0.22, 0], m.secondaryMat);
      }

      const tail = this.makeBone(bones, 'tail_01', pelvis, [0, -0.04, -0.58], [-0.06, 0, 0]);
      this.addBox(tail, 0.18, 0.12, 0.34, [0, 0, -0.16], [0, 0, 0], m.accentMat);
      return;
    }

    if (species.id === 'gosfordia' || species.id === 'metaceratodus') {
      // GOSFORDIA / METACERATODUS WOLLASTONI (Australian Lobe-Finned Lungfish)
      const pelvis = this.makeBone(bones, 'pelvis', root, [0, 0.34, -0.14], [0, 0, 0]);
      this.addBox(pelvis, 0.24, 0.28, 0.42, [0, 0, 0], [0, 0, 0], m.skinMat);
      this.addBox(pelvis, 0.20, 0.10, 0.40, [0, -0.11, 0], [0, 0, 0], m.bellyMat);

      const chest = this.makeBone(bones, 'chest', pelvis, [0, 0, 0.18], [0, 0, 0]);
      this.addBox(chest, 0.26, 0.30, 0.46, [0, 0, 0.19], [0, 0, 0], m.skinMat);
      this.addBox(chest, 0.22, 0.11, 0.42, [0, -0.11, 0.19], [0, 0, 0], m.bellyMat);
      // Mottled lateral lungfish scales & dorsal ridge (embedded into spine)
      this.addBox(chest, 0.04, 0.15, 0.36, [0, 0.17, 0.10], [-0.08, 0, 0], m.accentMat);

      const head = this.makeBone(bones, 'head', chest, [0, 0, 0.36], [0, 0, 0]);
      this.addBox(head, 0.24, 0.24, 0.30, [0, -0.01, 0.11], [0.06, 0, 0], m.skinMat);
      this.addBox(head, 0.18, 0.14, 0.16, [0, -0.03, 0.26], [0.14, 0, 0], m.secondaryMat);
      this.addPixelEyes(head, 0.11, 0.04, 0.16, 0.055, m.eyeMat, m.darkMat, m.darkMat);

      // Fleshy lobed dipnoan pectoral & pelvic paddles rooted inside body flanks
      for (const side of [-1, 1] as const) {
        const suf = side < 0 ? 'L' : 'R';
        const pec = this.makeBone(bones, `flipper_F${suf}`, chest, [side * 0.11, -0.07, 0.28], [0, -side * 0.28, -side * 0.22]);
        this.addBox(pec, 0.16, 0.055, 0.09, [side * 0.06, 0, -0.02], [0, 0, 0], m.skinMat);
        this.addBox(pec, 0.18, 0.028, 0.10, [side * 0.18, 0, -0.03], [0, 0, 0], m.accentMat);

        const pelvFin = this.makeBone(bones, `flipper_H${suf}`, pelvis, [side * 0.10, -0.09, -0.08], [0, -side * 0.24, -side * 0.26]);
        this.addBox(pelvFin, 0.12, 0.045, 0.08, [side * 0.04, 0, -0.02], [0, 0, 0], m.skinMat);
        this.addBox(pelvFin, 0.13, 0.025, 0.085, [side * 0.12, 0, -0.03], [0, 0, 0], m.accentMat);
      }

      // Continuous leaf-shaped diphycercal caudal & dorsal-ventral fin along tail_01..tail_04
      const tGroups = this.addTailChain(
        bones,
        pelvis,
        [0, 0, -0.20],
        {
          baseW: 0.16,
          baseH: 0.24,
          segLengths: [0.20, 0.19, 0.17, 0.15, 0.12],
          pitches: [0, 0, 0, 0, 0],
          taper: 0.22,
          dorsalRidge: false,
        },
        m.skinMat,
        m.bellyMat,
        m.accentMat,
        m.accentMat
      );
      for (let i = 0; i < tGroups.length; i++) {
        const finH = 0.16 * (1.0 - i * 0.14);
        this.addBox(tGroups[i], 0.032, finH, 0.22, [0, 0.14 * (1 - i * 0.12), -0.10], [0, 0, 0], m.accentMat);
        this.addBox(tGroups[i], 0.032, finH * 0.85, 0.20, [0, -0.13 * (1 - i * 0.12), -0.10], [0, 0, 0], m.accentMat);
      }
      return;
    }

    if (species.id === 'brookvalia') {
      // BROOKVALIA GRACILIS (Brookvale Shale Ray-Finned Schooling Fish)
      const pelvis = this.makeBone(bones, 'pelvis', root, [0, 0.26, -0.08], [0, 0, 0]);
      this.addBox(pelvis, 0.12, 0.20, 0.28, [0, 0, 0], [0, 0, 0], m.skinMat);
      this.addBox(pelvis, 0.10, 0.07, 0.26, [0, -0.08, 0], [0, 0, 0], m.bellyMat);
      // Dorsal ray fin + anal ray fin
      this.addBox(pelvis, 0.025, 0.14, 0.16, [0, 0.15, -0.02], [-0.22, 0, 0], m.accentMat);
      this.addBox(pelvis, 0.025, 0.11, 0.14, [0, -0.13, -0.05], [0.22, 0, 0], m.accentMat);

      const chest = this.makeBone(bones, 'chest', pelvis, [0, 0, 0.14], [0, 0, 0]);
      this.addBox(chest, 0.13, 0.20, 0.24, [0, 0, 0.10], [0, 0, 0], m.skinMat);
      this.addBox(chest, 0.10, 0.07, 0.22, [0, -0.08, 0.10], [0, 0, 0], m.bellyMat);

      const head = this.makeBone(bones, 'head', chest, [0, 0, 0.22], [0, 0, 0]);
      this.addBox(head, 0.11, 0.17, 0.16, [0, 0, 0.07], [0.06, 0, 0], m.skinMat);
      this.addBox(head, 0.08, 0.10, 0.09, [0, -0.02, 0.16], [0.14, 0, 0], m.accentMat);
      this.addPixelEyes(head, 0.058, 0.025, 0.09, 0.042, m.eyeMat, m.darkMat, m.darkMat);

      for (const side of [-1, 1] as const) {
        const suf = side < 0 ? 'L' : 'R';
        const pec = this.makeBone(bones, `flipper_F${suf}`, chest, [side * 0.07, -0.04, 0.14], [0, -side * 0.25, -side * 0.30]);
        this.addBox(pec, 0.13, 0.022, 0.075, [side * 0.06, 0, -0.01], [0, 0, 0], m.accentMat);
      }

      const tGroups = this.addTailChain(
        bones,
        pelvis,
        [0, 0, -0.14],
        {
          baseW: 0.085,
          baseH: 0.14,
          segLengths: [0.10, 0.09, 0.08, 0.06, 0.05],
          pitches: [0, 0, 0, 0, 0],
          taper: 0.28,
          dorsalRidge: false,
        },
        m.skinMat,
        m.bellyMat,
        m.accentMat,
        m.accentMat
      );
      const tip = tGroups[tGroups.length - 1];
      if (tip) {
        this.addBox(tip, 0.022, 0.18, 0.15, [0, 0.09, -0.14], [0.46, 0, 0], m.accentMat);
        this.addBox(tip, 0.022, 0.15, 0.13, [0, -0.08, -0.13], [-0.42, 0, 0], m.accentMat);
      }
      return;
    }

    // =========================================================================
    // PELAGIC METRIORHYNCHID MARINE CROC: CRICOSAURUS (2.6m · Jagua Fm, Cuba)
    // Smooth scaleless streamlined torso, hydrofoil paddles, downturned tail fluke!
    // =========================================================================
    if (species.id === 'cricosaurus_vignaudi' || Boolean(species.traits.metriorhynchidMarineCroc)) {
      const pelvis = this.makeBone(bones, 'pelvis', root, [0, 0.72, -0.35], [0, 0, 0]);
      this.addBox(pelvis, 0.56, 0.44, 0.96, [0, 0, 0], [0, 0, 0], m.skinMat);
      this.addBox(pelvis, 0.46, 0.16, 0.92, [0, -0.18, 0], [0, 0, 0], m.bellyMat);

      const chest = this.makeBone(bones, 'chest', pelvis, [0, 0, 0.46], [0, 0, 0]);
      this.addBox(chest, 0.62, 0.48, 1.06, [0, 0.01, 0.50], [0, 0, 0], m.skinMat);
      this.addBox(chest, 0.50, 0.18, 1.02, [0, -0.19, 0.50], [0, 0, 0], m.bellyMat);
      for (const side of [-1, 1] as const) {
        this.addBox(chest, 0.05, 0.14, 0.98, [side * 0.30, -0.04, 0.50], [0, 0, 0], m.accentMat);
      }

      const neck1 = this.makeBone(bones, 'neck_01', chest, [0, 0.01, 1.00], [0, 0, 0]);
      this.addBox(neck1, 0.44, 0.36, 0.44, [0, 0, 0.20], [0, 0, 0], m.skinMat);
      this.addBox(neck1, 0.36, 0.13, 0.40, [0, -0.14, 0.20], [0, 0, 0], m.bellyMat);

      const head = this.makeBone(bones, 'head', neck1, [0, 0.02, 0.38], [0, 0, 0]);
      this.addBox(head, 0.38, 0.26, 0.44, [0, 0.02, 0.18], [0, 0, 0], m.skinMat);
      this.addBox(head, 0.22, 0.15, 0.88, [0, -0.01, 0.78], [0.03, 0, 0], m.skinMat);
      this.addBox(head, 0.16, 0.11, 0.24, [0, -0.02, 1.26], [0.04, 0, 0], m.secondaryMat);
      this.addPixelEyes(head, 0.19, 0.06, 0.26, 0.078, m.eyeMat, m.accentMat, m.darkMat);
      this.addToothRow(head, 9, 0.095, -0.08, 0.42, 1.24, 0.022, 0.068, true, m.teethMat);

      const jaw = this.makeBone(bones, 'jaw', head, [0, -0.08, 0.16], [0, 0, 0]);
      this.addBox(jaw, 0.30, 0.11, 0.36, [0, -0.03, 0.16], [0, 0, 0], m.bellyMat);
      this.addBox(jaw, 0.18, 0.09, 0.96, [0, -0.03, 0.74], [0, 0, 0], m.bellyMat);
      this.addToothRow(jaw, 8, 0.08, 0.03, 0.36, 1.14, 0.02, 0.056, false, m.teethMat);

      // Hydrofoil marine croc flippers (compact fore-paddles + slightly larger hind paddles)
      for (const side of [-1, 1] as const) {
        const suf = side < 0 ? 'L' : 'R';
        const fFlip = this.makeBone(bones, `flipper_F${suf}`, chest, [side * 0.28, -0.10, 0.76], [0, -side * 0.32, -side * 0.20]);
        this.addBox(fFlip, 0.42, 0.075, 0.20, [side * 0.20, 0, -0.04], [0, 0, 0], m.skinMat);
        this.addBox(fFlip, 0.32, 0.055, 0.16, [side * 0.46, 0, -0.08], [0, -side * 0.18, 0], m.accentMat);

        const hFlip = this.makeBone(bones, `flipper_H${suf}`, pelvis, [side * 0.25, -0.11, -0.14], [0, -side * 0.36, -side * 0.18]);
        this.addBox(hFlip, 0.48, 0.08, 0.24, [side * 0.22, 0, -0.06], [0, 0, 0], m.skinMat);
        this.addBox(hFlip, 0.38, 0.055, 0.18, [side * 0.54, 0, -0.12], [0, -side * 0.20, 0], m.accentMat);
      }

      // Streamlined tail + signature metriorhynchid vertical crescent fluke (downturned lower lobe!)
      const tGroups = this.addTailChain(
        bones,
        pelvis,
        [0, 0, -0.46],
        {
          baseW: 0.38,
          baseH: 0.36,
          segLengths: [0.46, 0.44, 0.42, 0.38, 0.34],
          pitches: [0, 0, -0.02, -0.06, -0.14],
          taper: 0.24,
          dorsalRidge: false,
          bilobedFin: false,
        },
        m.skinMat,
        m.bellyMat,
        m.accentMat,
        m.secondaryMat
      );
      const tip = tGroups[tGroups.length - 1];
      if (tip) {
        this.addBox(tip, 0.055, 0.48, 0.24, [0, 0.22, -0.22], [-0.46, 0, 0], m.accentMat);
        this.addBox(tip, 0.065, 0.56, 0.26, [0, -0.24, -0.26], [0.54, 0, 0], m.skinMat);
      }
      return;
    }

    // =========================================================================
    // OLIGOCENE CARIBBEAN DUGONGID SEA COW: PRISCOSIREN ATLANTICA (2.8m · Puerto Rico)
    // Plump hydrodynamic body, downturned grazing muzzle, pectoral paddles, horizontal fluke!
    // =========================================================================
    if (species.id === 'priscosiren_atlantica' || Boolean(species.traits.sirenianDugong)) {
      const pelvis = this.makeBone(bones, 'pelvis', root, [0, 0.80, -0.28], [0, 0, 0]);
      this.addBox(pelvis, 0.88, 0.72, 1.06, [0, 0, 0], [0, 0, 0], m.skinMat);
      this.addBox(pelvis, 0.72, 0.22, 1.00, [0, -0.30, 0], [0, 0, 0], m.bellyMat);

      const chest = this.makeBone(bones, 'chest', pelvis, [0, 0, 0.48], [0, 0, 0]);
      this.addBox(chest, 1.02, 0.84, 1.24, [0, 0.02, 0.56], [0, 0, 0], m.skinMat);
      this.addBox(chest, 0.82, 0.24, 1.18, [0, -0.34, 0.56], [0, 0, 0], m.bellyMat);
      this.addBox(chest, 0.82, 0.68, 0.48, [0, 0.01, 1.26], [0, 0, 0], m.skinMat);

      const neck1 = this.makeBone(bones, 'neck_01', chest, [0, 0.01, 1.44], [0.06, 0, 0]);
      this.addBox(neck1, 0.64, 0.54, 0.26, [0, 0, 0.10], [0, 0, 0], m.secondaryMat);

      const head = this.makeBone(bones, 'head', neck1, [0, -0.02, 0.22], [0.16, 0, 0]);
      this.addBox(head, 0.52, 0.44, 0.46, [0, 0.02, 0.20], [0, 0, 0], m.skinMat);
      // Signature downturned rounded dugong seagrass-grazing muzzle + upper sensory bristles pad
      this.addBox(head, 0.42, 0.34, 0.38, [0, -0.10, 0.52], [0.42, 0, 0], m.accentMat);
      this.addBox(head, 0.36, 0.16, 0.22, [0, -0.22, 0.68], [0.52, 0, 0], m.bellyMat);
      this.addPixelEyes(head, 0.26, 0.08, 0.28, 0.056, m.eyeMat, m.darkMat, m.darkMat);

      const jaw = this.makeBone(bones, 'jaw', head, [0, -0.14, 0.18], [0.12, 0, 0]);
      this.addBox(jaw, 0.32, 0.14, 0.42, [0, -0.06, 0.24], [0.22, 0, 0], m.bellyMat);

      // Broad paddle pectoral flippers (sirenians have NO hind flippers!)
      for (const side of [-1, 1] as const) {
        const suf = side < 0 ? 'L' : 'R';
        const fFlip = this.makeBone(bones, `flipper_F${suf}`, chest, [side * 0.48, -0.18, 0.96], [0, -side * 0.24, -side * 0.26]);
        this.addBox(fFlip, 0.44, 0.10, 0.28, [side * 0.20, 0, -0.04], [0, 0, 0], m.skinMat);
        this.addBox(fFlip, 0.36, 0.075, 0.32, [side * 0.48, 0, -0.08], [0, -side * 0.14, 0], m.accentMat);
      }

      // Muscular sirenian tail tapering into a broad HORIZONTAL notched dugong fluke!
      const tGroups = this.addTailChain(
        bones,
        pelvis,
        [0, -0.02, -0.50],
        {
          baseW: 0.68,
          baseH: 0.54,
          segLengths: [0.40, 0.36, 0.32, 0.28, 0.24],
          pitches: [0, 0, 0, 0, 0],
          taper: 0.32,
          dorsalRidge: false,
          bilobedFin: false,
        },
        m.skinMat,
        m.bellyMat,
        m.accentMat,
        m.secondaryMat
      );
      const tip = tGroups[tGroups.length - 1];
      if (tip) {
        // Horizontal crescent dugong tail fluke (left & right swept lobes!)
        for (const side of [-1, 1] as const) {
          this.addBox(tip, 0.56, 0.065, 0.34, [side * 0.28, 0, -0.18], [0, side * 0.38, 0], m.skinMat);
          this.addBox(tip, 0.36, 0.048, 0.22, [side * 0.58, 0, -0.34], [0, side * 0.52, 0], m.accentMat);
        }
      }
      return;
    }

    // =========================================================================
    // DEDICATED GIANT PLIOSAUR RIG: KRONOSAURUS & GALLARDOSAURUS
    // =========================================================================
    if (species.id === 'kronosaurus' || species.id === 'gallardosaurus_iturraldei') {
      const bodyW = 1.46;
      const bodyH = 1.04;

      // Wide hydrodynamic pliosaur torso (pelvis + flared barrel chest + pale cream ventral plastron)
      const pelvis = this.makeBone(bones, 'pelvis', root, [0, 1.08, -0.58], [0, 0, 0]);
      this.addBox(pelvis, bodyW * 0.94, bodyH * 0.92, 1.24, [0, 0.02, 0], [0, 0, 0], m.skinMat);
      this.addBox(pelvis, bodyW * 0.80, bodyH * 0.28, 1.18, [0, -bodyH * 0.38, 0], [0, 0, 0], m.bellyMat);
      // Pale mottled sea-grey flank transition panels
      for (const side of [-1, 1] as const) {
        this.addBox(pelvis, 0.12, bodyH * 0.34, 1.14, [side * bodyW * 0.44, -bodyH * 0.14, 0], [0, 0, 0], m.accentMat);
      }

      const chest = this.makeBone(bones, 'chest', pelvis, [0, 0, 0.56], [0, 0, 0]);
      // Main wide hydrodynamic barrel torso
      this.addBox(chest, bodyW * 1.14, bodyH * 1.08, 1.48, [0, 0.04, 0.62], [0, 0, 0], m.skinMat);
      this.addBox(chest, bodyW * 0.94, bodyH * 0.32, 1.42, [0, -bodyH * 0.44, 0.62], [0, 0, 0], m.bellyMat);
      // Broad muscular pectoral shoulder girdle tapering smoothly forward
      this.addBox(chest, bodyW * 1.02, bodyH * 0.96, 0.88, [0, 0.02, 1.62], [0, 0, 0], m.skinMat);
      this.addBox(chest, bodyW * 0.82, bodyH * 0.28, 0.84, [0, -bodyH * 0.38, 1.62], [0, 0, 0], m.bellyMat);
      // Mottled sea-grey hydrodynamic flank bands
      for (const side of [-1, 1] as const) {
        this.addBox(chest, 0.14, bodyH * 0.38, 1.38, [side * bodyW * 0.53, -bodyH * 0.12, 0.62], [0, 0, 0], m.accentMat);
        this.addBox(chest, 0.12, bodyH * 0.34, 0.82, [side * bodyW * 0.47, -bodyH * 0.12, 1.60], [0, 0, 0], m.accentMat);
      }
      // Subtle low flush dorsal keel ridge (NO shark dorsal fin!)
      for (let k = 0; k < 5; k++) {
        this.addBox(chest, 0.16, 0.09, 0.34, [0, bodyH * 0.55, 0.06 + k * 0.36], [0, 0, 0], m.secondaryMat);
      }

      // Short thick muscular 2-segment neck (authentic short-necked giant pliosaur!)
      const neck1 = this.makeBone(bones, 'neck_01', chest, [0, 0.04, 1.98], [0, 0, 0]);
      this.addBox(neck1, bodyW * 0.78, bodyH * 0.82, 0.48, [0, 0, 0.20], [0, 0, 0], m.skinMat);
      this.addBox(neck1, bodyW * 0.64, bodyH * 0.24, 0.44, [0, -bodyH * 0.34, 0.20], [0, 0, 0], m.bellyMat);

      const neck2 = this.makeBone(bones, 'neck_02', neck1, [0, 0.01, 0.38], [0, 0, 0]);
      this.addBox(neck2, bodyW * 0.72, bodyH * 0.76, 0.42, [0, 0, 0.18], [0, 0, 0], m.skinMat);
      this.addBox(neck2, bodyW * 0.58, bodyH * 0.22, 0.38, [0, -bodyH * 0.32, 0.18], [0, 0, 0], m.bellyMat);

      // MASSIVE ELONGATED 2.4m PLIOSAUR SKULL (heavy snout, nostril ridges, amber eyes, hinged jaw + conical crushing teeth)
      const head = this.makeBone(bones, 'head', neck2, [0, 0.02, 0.34], [0, 0, 0]);
      const sw = 1.04;
      const sh = 0.82;
      const snoutLen = 1.88;
      // Broad muscular cranium + tall sagittal temporal crest + heavy jaw cheeks
      this.addBox(head, sw, sh, 0.84, [0, 0.06, 0.36], [0, 0, 0], m.skinMat);
      this.addBox(head, sw * 0.46, sh * 0.26, 0.76, [0, sh * 0.50, 0.34], [0.06, 0, 0], m.secondaryMat);
      // Mid-snout heavy maxilla tapering to powerful premaxillary rosette
      this.addBox(head, sw * 0.72, sh * 0.58, snoutLen * 0.62, [0, 0.04, 0.74 + snoutLen * 0.28], [0.05, 0, 0], m.skinMat);
      this.addBox(head, sw * 0.50, sh * 0.46, snoutLen * 0.46, [0, -0.01, 0.74 + snoutLen * 0.76], [0.06, 0, 0], m.skinMat);
      // Sculpted dorsal snout crest & paired raised nostril ridges + recessed naris slots
      this.addBox(head, sw * 0.32, sh * 0.22, snoutLen * 0.86, [0, sh * 0.32, 0.70 + snoutLen * 0.40], [0.08, 0, 0], m.secondaryMat);
      for (const side of [-1, 1] as const) {
        // Raised bony nostril ridge + naris groove
        this.addBox(head, 0.11, 0.12, 0.64, [side * sw * 0.21, sh * 0.34, 1.18], [0.09, side * 0.04, 0], m.accentMat);
        this.addBox(head, 0.06, 0.06, 0.14, [side * sw * 0.23, sh * 0.28, 1.38], [0, 0, 0], m.darkMat);
        // Heavy orbital brow over amber eyes
        this.addBox(head, 0.14, 0.13, 0.32, [side * sw * 0.46, sh * 0.34, 0.56], [0.04, 0, -side * 0.12], m.secondaryMat);
      }
      // Crisp glowing amber pixel eyes
      this.addPixelEyes(head, sw * 0.50, sh * 0.18, 0.58, 0.15, m.eyeMat, m.accentMat, m.darkMat);

      // Large conical crushing teeth (dual-tier stepped conical cuboids along upper jaw!)
      const upperToothCount = 9;
      for (let ti = 0; ti < upperToothCount; ti++) {
        const frac = ti / (upperToothCount - 1);
        const tz = 0.78 + frac * (snoutLen * 0.90);
        const tx = THREE.MathUtils.lerp(sw * 0.33, sw * 0.20, frac);
        const isCaniniform = ti >= 6 && ti <= 7; // Massive anterior crushing fangs!
        const tW = isCaniniform ? 0.068 : 0.056;
        const tH = isCaniniform ? 0.19 : 0.145;
        for (const side of [-1, 1] as const) {
          // Wide conical tooth root + sharp tapered tip
          this.addBox(head, tW, tH * 0.58, tW, [side * tx, -sh * 0.21, tz], [0.06, 0, 0], m.teethMat);
          this.addBox(head, tW * 0.58, tH * 0.52, tW * 0.58, [side * tx, -sh * 0.21 - tH * 0.48, tz + 0.01], [0.08, 0, 0], m.teethMat);
        }
      }

      // Hinged massive lower jaw + pale cream chin + interlocking lower conical crushing teeth
      const jaw = this.makeBone(bones, 'jaw', head, [0, -sh * 0.26, 0.24], [0.06, 0, 0]);
      this.addBox(jaw, sw * 0.78, sh * 0.32, 0.72, [0, -0.05, 0.34], [0, 0, 0], m.skinMat);
      this.addBox(jaw, sw * 0.62, sh * 0.26, snoutLen * 0.62, [0, -0.05, 0.66 + snoutLen * 0.28], [0, 0, 0], m.bellyMat);
      this.addBox(jaw, sw * 0.44, sh * 0.22, snoutLen * 0.42, [0, -0.04, 0.66 + snoutLen * 0.74], [0, 0, 0], m.bellyMat);
      const lowerToothCount = 8;
      for (let ti = 0; ti < lowerToothCount; ti++) {
        const frac = ti / (lowerToothCount - 1);
        const tz = 0.62 + frac * (snoutLen * 0.84);
        const tx = THREE.MathUtils.lerp(sw * 0.28, sw * 0.17, frac);
        const tW = ti >= 5 ? 0.058 : 0.048;
        const tH = ti >= 5 ? 0.155 : 0.125;
        for (const side of [-1, 1] as const) {
          this.addBox(jaw, tW, tH * 0.58, tW, [side * tx, 0.075, tz], [-0.06, 0, 0], m.teethMat);
          this.addBox(jaw, tW * 0.56, tH * 0.50, tW * 0.56, [side * tx, 0.075 + tH * 0.46, tz + 0.01], [-0.08, 0, 0], m.teethMat);
        }
      }

      const catchSocket = new THREE.Group();
      catchSocket.name = 'jawCatchSocket';
      catchSocket.position.set(0, -sh * 0.12, 0.74 + snoutLen * 0.54);
      head.add(catchSocket);

      // 4 LARGE ARTICULATED 2-SEGMENT PADDLE FLIPPERS (fore & hind nested-FK hydrofoil wings!)
      const addPliosaurPaddle = (
        name: string,
        parent: THREE.Object3D,
        side: -1 | 1,
        pos: [number, number, number],
        len: number,
        width: number,
        sweepYaw: number
      ) => {
        const rootFlipper = this.makeBone(bones, name, parent, pos, [0, -side * sweepYaw, -side * 0.16]);
        // Muscular shoulder/hip joint + proximal hydrofoil blade
        this.addBox(rootFlipper, len * 0.34, 0.21, width * 0.82, [side * len * 0.14, 0, 0], [0, 0, 0], m.skinMat);
        this.addBox(rootFlipper, len * 0.32, 0.08, width * 0.72, [side * len * 0.14, -0.09, 0], [0, 0, 0], m.bellyMat);
        this.addBox(rootFlipper, len * 0.38, 0.14, width * 1.04, [side * len * 0.44, 0, -width * 0.08], [0, -side * 0.10, 0], m.skinMat);
        this.addBox(rootFlipper, len * 0.36, 0.065, width * 0.88, [side * len * 0.44, -0.06, -width * 0.08], [0, -side * 0.10, 0], m.bellyMat);
        // Leading-edge mottled sea-grey hydrofoil spar
        this.addBox(rootFlipper, len * 0.48, 0.11, width * 0.24, [side * len * 0.32, 0.01, width * 0.40], [0, -side * 0.08, 0], m.accentMat);

        // Articulated nested-FK outer hydrofoil paddle tip for smooth underwater "flight" flex!
        const tipFlipper = this.makeBone(
          bones,
          `${name}_tip`,
          rootFlipper,
          [side * len * 0.58, 0, -width * 0.12],
          [0, -side * 0.16, 0]
        );
        this.addBox(tipFlipper, len * 0.38, 0.10, width * 0.78, [side * len * 0.18, 0, -width * 0.04], [0, 0, 0], m.skinMat);
        this.addBox(tipFlipper, len * 0.36, 0.055, width * 0.64, [side * len * 0.18, -0.04, -width * 0.04], [0, 0, 0], m.bellyMat);
        this.addBox(tipFlipper, len * 0.34, 0.075, width * 0.46, [side * len * 0.46, 0, -width * 0.14], [0, -side * 0.14, 0], m.accentMat);
      };

      for (const side of [-1, 1] as const) {
        const suffix = side < 0 ? 'L' : 'R';
        addPliosaurPaddle(`flipper_F${suffix}`, chest, side, [side * bodyW * 0.44, -bodyH * 0.22, 1.46], 1.88, 0.72, 0.24);
        addPliosaurPaddle(`flipper_H${suffix}`, pelvis, side, [side * bodyW * 0.40, -bodyH * 0.20, -0.10], 2.04, 0.76, 0.30);
      }

      // Short tapered 5-segment nested FK pliosaur rudder tail
      this.addTailChain(
        bones,
        pelvis,
        [0, 0.0, -0.52],
        {
          baseW: bodyW * 0.76,
          baseH: bodyH * 0.76,
          segLengths: [0.54, 0.48, 0.42, 0.36, 0.32],
          pitches: [0, 0, 0, 0, 0],
          taper: 0.18,
          dorsalRidge: false,
          bilobedFin: false,
        },
        m.skinMat,
        m.bellyMat,
        m.accentMat,
        m.hornMat
      );
      return;
    }

    // =========================================================================
    // DEDICATED AUSTRALIAN ICHTHYOSAUR RIG: PLATYPTERYGIUS AUSTRALIS (6.5m)
    // Streamlined teardrop hull, tall triangular dorsal fin, 8 nested FK body/tail
    // segments + vertical crescent tail fin, sclerotic-ringed large eyes, long toothed rostrum
    // =========================================================================
    if (species.id === 'platypterygius' || species.id === 'acamptonectes') {
      const isAcamptonectes = species.id === 'acamptonectes' || Boolean(species.traits.ophthalmosaurEye);
      const bodyW = isAcamptonectes ? 0.90 : 0.96;
      const bodyH = isAcamptonectes ? 0.96 : 1.04;

      // Teardrop fusiform torso (pelvis + deep mid-body chest + silver-slate lateral stripe + white underbelly)
      const pelvis = this.makeBone(bones, 'pelvis', root, [0, 1.06, -0.35], [0, 0, 0]);
      this.addBox(pelvis, bodyW * 0.88, bodyH * 0.88, 0.96, [0, 0, 0], [0, 0, 0], m.skinMat);
      this.addBox(pelvis, bodyW * 0.72, bodyH * 0.28, 0.92, [0, -bodyH * 0.36, 0], [0, 0, 0], m.bellyMat);
      for (const side of [-1, 1] as const) {
        this.addBox(pelvis, 0.08, bodyH * 0.20, 0.94, [side * bodyW * 0.43, -bodyH * 0.08, 0], [0, 0, 0], m.accentMat);
      }

      const chest = this.makeBone(bones, 'chest', pelvis, [0, 0, 0.44], [0, 0, 0]);
      // Deep teardrop mid-body
      this.addBox(chest, bodyW * 1.12, bodyH * 1.08, 1.24, [0, 0.02, 0.56], [0, 0, 0], m.skinMat);
      this.addBox(chest, bodyW * 0.88, bodyH * 0.32, 1.18, [0, -bodyH * 0.44, 0.56], [0, 0, 0], m.bellyMat);
      // Forward teardrop taper seamlessly into cranium (NO neck constriction!)
      this.addBox(chest, bodyW * 0.92, bodyH * 0.88, 0.78, [0, 0.01, 1.42], [0, 0, 0], m.skinMat);
      this.addBox(chest, bodyW * 0.72, bodyH * 0.26, 0.74, [0, -bodyH * 0.36, 1.42], [0, 0, 0], m.bellyMat);
      // Sleek silver-slate horizontal lateral countershading stripe
      for (const side of [-1, 1] as const) {
        this.addBox(chest, 0.09, bodyH * 0.22, 1.20, [side * bodyW * 0.54, -bodyH * 0.08, 0.56], [0, 0, 0], m.accentMat);
        this.addBox(chest, 0.08, bodyH * 0.19, 0.74, [side * bodyW * 0.44, -bodyH * 0.08, 1.40], [0, 0, 0], m.accentMat);
      }

      // Tall swept triangular dorsal fin (3 crisp stepped hydrodynamic cuboids)
      this.addBox(chest, 0.11, 0.48, 0.62, [0, bodyH * 0.62, 0.52], [-0.28, 0, 0], m.skinMat);
      this.addBox(chest, 0.08, 0.44, 0.40, [0, bodyH * 0.92, 0.32], [-0.46, 0, 0], m.skinMat);
      this.addBox(chest, 0.055, 0.32, 0.22, [0, bodyH * 1.16, 0.16], [-0.58, 0, 0], m.accentMat);

      // Streamlined Ichthyosaur Skull + Huge Ophthalmosaurid Eyes Ringed by Bony Sclerotic Rings + Long Narrow Toothed Rostrum
      const head = this.makeBone(bones, 'head', chest, [0, 0.02, 1.72], [0, 0, 0]);
      const sw = isAcamptonectes ? 0.60 : 0.64;
      const sh = isAcamptonectes ? 0.60 : 0.62;
      const snoutLen = isAcamptonectes ? 1.38 : 1.48;
      // Smooth sloped cranium
      this.addBox(head, sw, sh, 0.66, [0, 0.04, 0.26], [0.06, 0, 0], m.skinMat);
      this.addBox(head, sw * 0.74, sh * 0.22, 0.60, [0, -sh * 0.38, 0.26], [0, 0, 0], m.bellyMat);
      // Long narrow toothed rostrum (2 tapering upper beak cuboids + silver nasal ridge)
      this.addBox(head, sw * 0.44, sh * 0.36, snoutLen * 0.56, [0, -0.02, 0.52 + snoutLen * 0.26], [0.04, 0, 0], m.skinMat);
      this.addBox(head, sw * 0.26, sh * 0.22, snoutLen * 0.52, [0, -0.05, 0.52 + snoutLen * 0.74], [0.04, 0, 0], m.skinMat);
      this.addBox(head, sw * 0.20, sh * 0.12, snoutLen * 0.84, [0, sh * 0.14, 0.52 + snoutLen * 0.40], [0.06, 0, 0], m.accentMat);

      // Oversized ophthalmosaurid eyes ringed by 4-part bony sclerotic rings!
      const eyeSize = isAcamptonectes ? 0.25 : 0.20;
      const ringSpan = isAcamptonectes ? 0.32 : 0.28;
      const ringOffset = isAcamptonectes ? 0.145 : 0.125;
      this.addPixelEyes(head, sw * 0.50, sh * 0.10, 0.38, eyeSize, m.eyeMat, m.accentMat, m.darkMat);
      for (const side of [-1, 1] as const) {
        const ringX = side * (sw * 0.50 + 0.015);
        // Subtle bony sclerotic ring framing the oversized orbit (top, bottom, front, rear bony ossicle plates)
        this.addBox(head, 0.032, 0.045, ringSpan, [ringX, sh * 0.10 + ringOffset, 0.38], [0, 0, 0], m.hornMat);
        this.addBox(head, 0.032, 0.045, ringSpan, [ringX, sh * 0.10 - ringOffset, 0.38], [0, 0, 0], m.hornMat);
        this.addBox(head, 0.032, ringSpan * 0.80, 0.045, [ringX, sh * 0.10, 0.38 + ringOffset], [0, 0, 0], m.hornMat);
        this.addBox(head, 0.032, ringSpan * 0.80, 0.045, [ringX, sh * 0.10, 0.38 - ringOffset], [0, 0, 0], m.hornMat);
      }

      // Fine sharp piscivore teeth along upper narrow rostrum
      this.addToothRow(head, 11, sw * 0.16, -sh * 0.18, 0.62, 0.52 + snoutLen * 0.94, 0.026, 0.088, true, m.teethMat);

      // Hinged narrow toothed lower rostrum (white chin + fine lower teeth)
      const jaw = this.makeBone(bones, 'jaw', head, [0, -sh * 0.22, 0.22], [0.04, 0, 0]);
      this.addBox(jaw, sw * 0.54, sh * 0.24, 0.44, [0, -0.04, 0.20], [0, 0, 0], m.bellyMat);
      this.addBox(jaw, sw * 0.36, sh * 0.18, snoutLen * 0.54, [0, -0.04, 0.40 + snoutLen * 0.26], [0, 0, 0], m.bellyMat);
      this.addBox(jaw, sw * 0.22, sh * 0.14, snoutLen * 0.48, [0, -0.03, 0.40 + snoutLen * 0.72], [0, 0, 0], m.bellyMat);
      this.addToothRow(jaw, 10, sw * 0.13, 0.05, 0.48, 0.40 + snoutLen * 0.90, 0.024, 0.075, false, m.teethMat);

      const catchSocket = new THREE.Group();
      catchSocket.name = 'jawCatchSocket';
      catchSocket.position.set(0, -sh * 0.10, 0.52 + snoutLen * 0.58);
      head.add(catchSocket);

      // Front steering flippers + noticeably smaller rear stabilizing flippers
      const addIchthyoFlipper = (
        name: string,
        parent: THREE.Object3D,
        side: -1 | 1,
        pos: [number, number, number],
        len: number,
        width: number,
        sweepYaw: number
      ) => {
        const f = this.makeBone(bones, name, parent, pos, [0, -side * sweepYaw, -side * 0.24]);
        this.addBox(f, len * 0.42, 0.12, width * 0.84, [side * len * 0.18, 0, 0], [0, 0, 0], m.skinMat);
        this.addBox(f, len * 0.46, 0.085, width * 0.96, [side * len * 0.54, 0, -width * 0.10], [0, -side * 0.14, 0], m.skinMat);
        this.addBox(f, len * 0.34, 0.055, width * 0.56, [side * len * 0.86, 0, -width * 0.22], [0, -side * 0.24, 0], m.accentMat);
        this.addBox(f, len * 0.56, 0.045, width * 0.68, [side * len * 0.44, -0.045, -width * 0.06], [0, -side * 0.10, 0], m.bellyMat);
      };

      for (const side of [-1, 1] as const) {
        const suffix = side < 0 ? 'L' : 'R';
        addIchthyoFlipper(`flipper_F${suffix}`, chest, side, [side * bodyW * 0.44, -bodyH * 0.26, 1.24], 1.18, 0.48, 0.34);
        addIchthyoFlipper(`flipper_H${suffix}`, pelvis, side, [side * bodyW * 0.32, -bodyH * 0.26, -0.04], 0.56, 0.28, 0.42);
      }

      // 8 NESTED FK BODY/TAIL SEGMENTS SWEEPING SIDE-TO-SIDE + VERTICAL CRESCENT-SHAPED TAIL FIN!
      let currTailParent: THREE.Object3D = pelvis;
      const tailLengths = [0.46, 0.44, 0.42, 0.40, 0.38, 0.36, 0.34, 0.32];
      let prevSegLen = 0;
      for (let i = 0; i < 8; i++) {
        const frac = i / 7;
        const w = THREE.MathUtils.lerp(bodyW * 0.80, 0.14, Math.pow(frac, 0.82));
        const h = THREE.MathUtils.lerp(bodyH * 0.82, 0.22, Math.pow(frac, 0.78));
        const len = tailLengths[i];
        const segPos: [number, number, number] = i === 0 ? [0, 0, -0.44] : [0, 0, -prevSegLen * 0.84];
        const seg = this.makeBone(bones, `tail_0${i + 1}`, currTailParent, segPos, [0, 0, 0]);
        this.addBox(seg, w, h, len * 1.10, [0, 0, -len * 0.48], [0, 0, 0], m.skinMat);
        if (i < 5) {
          this.addBox(seg, w * 0.76, h * 0.26, len * 1.0, [0, -h * 0.38, -len * 0.48], [0, 0, 0], m.bellyMat);
          for (const side of [-1, 1] as const) {
            this.addBox(seg, 0.055, h * 0.20, len * 1.0, [side * w * 0.48, -h * 0.06, -len * 0.48], [0, 0, 0], m.accentMat);
          }
        }
        currTailParent = seg;
        prevSegLen = len;
      }

      // Vertical crescent-shaped (lunate) ichthyosaur tail fluke on tail_08
      const fluke = this.makeBone(bones, 'tail_fin', currTailParent, [0, 0, -prevSegLen * 0.78], [0, 0, 0]);
      // Sleek peduncle bridge
      this.addBox(fluke, 0.14, 0.32, 0.28, [0, 0, -0.08], [0, 0, 0], m.skinMat);
      // Swept upper crescent lobe (3 stepped curved cuboids)
      this.addBox(fluke, 0.095, 0.56, 0.34, [0, 0.28, -0.20], [-0.42, 0, 0], m.skinMat);
      this.addBox(fluke, 0.072, 0.52, 0.24, [0, 0.72, -0.44], [-0.58, 0, 0], m.skinMat);
      this.addBox(fluke, 0.048, 0.34, 0.14, [0, 1.06, -0.68], [-0.72, 0, 0], m.accentMat);
      // Swept lower crescent lobe (3 stepped curved cuboids — symmetrical lunate crescent!)
      this.addBox(fluke, 0.095, 0.56, 0.34, [0, -0.28, -0.20], [0.42, 0, 0], m.skinMat);
      this.addBox(fluke, 0.072, 0.52, 0.24, [0, -0.72, -0.44], [0.58, 0, 0], m.skinMat);
      this.addBox(fluke, 0.048, 0.34, 0.14, [0, -1.06, -0.68], [0.72, 0, 0], m.accentMat);
      return;
    }

    const isUmoona = species.id === 'umoonasaurus' || species.id === 'trinacromerum_kirki';
    const isAlexandro = species.id === 'alexandronectes';
    const isVinialesaurus = species.id === 'vinialesaurus_caroli';
    const isPlesio = species.id === 'plesiosaurus' || species.id === 'nichollsia' || isVinialesaurus || isUmoona || isAlexandro;
    const isNichollsia = species.id === 'nichollsia' || isVinialesaurus;
    const isIchthyo = species.id === 'ichthyosaurus';
    const isKrono = false;
    const isDunk = species.id === 'dunkleosteus';
    const isFishapod = species.id === 'tiktaalik' || species.id === 'eusthenopteron';
    const isTaniwha = species.id === 'taniwhasaurus' || species.id === 'kaikaifilu';
    const isMoana = species.id === 'moanasaurus' || species.id === 'kaikaifilu';
    const isMosa = species.id === 'mosasaurus' || species.id === 'prognathodon' || isTaniwha || isMoana;

    // Streamlined 4-Segment Stepped Hull
    const pelvis = this.makeBone(bones, 'pelvis', root, [0, 1.05, -0.45], [0, 0, 0]);
    const bodyW = isUmoona
      ? 0.98
      : isAlexandro
        ? 1.16
        : isNichollsia
          ? 1.04
          : isPlesio
            ? 1.18
            : isKrono
              ? 1.24
              : isMoana
                ? 1.14
                : isTaniwha
                  ? 0.88
                  : isFishapod
                    ? 0.96
                    : 0.94;
    const bodyH = isUmoona
      ? 0.58
      : isAlexandro
        ? 0.66
        : isNichollsia
          ? 0.64
          : isPlesio
            ? 0.72
            : isKrono
              ? 1.02
              : isMoana
                ? 1.08
                : isTaniwha
                  ? 0.86
                  : isFishapod
                    ? 0.52
                    : 0.96;
    this.addBox(pelvis, bodyW * 0.96, bodyH * 0.92, 1.12, [0, 0, 0], [0, 0, 0], m.skinMat);
    this.addBox(pelvis, bodyW * 0.74, bodyH * 0.26, 1.04, [0, -bodyH * 0.4, 0], [0, 0, 0], m.bellyMat);

    const chest = this.makeBone(bones, 'chest', pelvis, [0, 0, 0.5], [0, 0, 0]);
    this.addBox(chest, bodyW * 1.14, bodyH * 1.08, 1.3, [0, 0.02, 0.56], [0, 0, 0], m.skinMat);
    this.addBox(chest, bodyW * 0.88, bodyH * 0.3, 1.24, [0, -bodyH * 0.46, 0.56], [0, 0, 0], m.bellyMat);
    this.addBox(chest, bodyW * 0.98, bodyH * 0.92, 0.82, [0, 0.0, 1.44], [0, 0, 0], m.skinMat);
    this.addBox(chest, bodyW * 0.76, bodyH * 0.24, 0.78, [0, -bodyH * 0.4, 1.44], [0, 0, 0], m.bellyMat);

    // Tall Dorsal Fin ONLY on Ichthyosaurs & Dunkleosteus — NEVER on Pliosaurs/Mosasaurs!
    if (isIchthyo || isDunk) {
      this.addBox(chest, 0.1, 0.62, 0.48, [0, bodyH * 0.64, 0.42], [-0.36, 0, 0], m.accentMat);
      this.addBox(chest, 0.07, 0.44, 0.3, [0, bodyH * 0.94, 0.22], [-0.52, 0, 0], m.skinMat);
    } else if (isMosa || isKrono) {
      // Subtle low flush dorsal keel ridge only (NO shark fin!)
      const keelCount = isMoana ? 6 : 5;
      for (let s = 0; s < keelCount; s++) {
        this.addBox(
          chest,
          isMoana ? 0.16 : 0.12,
          isMoana ? 0.13 : 0.09,
          0.28,
          [0, bodyH * 0.51, 0.04 + s * 0.31],
          [0, 0, 0],
          m.accentMat
        );
      }
    }

    // Neck (6-segment serpentine neck on Plesiosaurus/Nichollsia/Alexandronectes; compact agile neck on Umoonasaurus)
    let headParent: THREE.Group = chest;
    let headZ = 1.78;
    if (isPlesio) {
      let curr: THREE.Object3D = chest;
      const segL = isUmoona ? 0.36 : isAlexandro ? 0.45 : isNichollsia ? 0.48 : 0.54;
      const pitches = isAlexandro
        ? [-0.14, -0.06, 0.0, 0.04, 0.06, 0.08]
        : [-0.22, -0.12, -0.04, 0.06, 0.12, 0.16];
      for (let i = 0; i < 6; i++) {
        const frac = i / 5;
        const w = THREE.MathUtils.lerp(
          isUmoona ? 0.38 : isAlexandro ? 0.54 : isNichollsia ? 0.4 : 0.46,
          isUmoona ? 0.22 : isAlexandro ? 0.34 : isNichollsia ? 0.2 : 0.24,
          frac
        );
        const h = THREE.MathUtils.lerp(
          isUmoona ? 0.33 : isAlexandro ? 0.4 : isNichollsia ? 0.36 : 0.42,
          isUmoona ? 0.2 : isAlexandro ? 0.24 : isNichollsia ? 0.19 : 0.22,
          frac
        );
        const pos: [number, number, number] = i === 0 ? [0, 0.12, 1.76] : [0, 0, segL * 0.86];
        const seg = this.makeBone(bones, `neck_0${i + 1}`, curr, pos, [pitches[i], 0, 0]);
        this.addBox(seg, w, h, segL * 1.06, [0, 0, segL * 0.48], [0, 0, 0], m.skinMat);
        this.addBox(seg, w * 0.74, h * 0.26, segL * 0.94, [0, -h * 0.4, segL * 0.48], [0, 0, 0], m.bellyMat);
        curr = seg;
      }
      headParent = curr as THREE.Group;
      headZ = segL * 0.88;
    } else if (!isIchthyo && !isDunk) {
      const n1 = this.makeBone(bones, 'neck_01', chest, [0, 0.02, 1.76], [0, 0, 0]);
      this.addBox(n1, bodyW * (isKrono ? 0.82 : 0.8), bodyH * (isKrono ? 0.82 : 0.76), isKrono ? 0.48 : 0.56, [0, 0, 0.22], [0, 0, 0], m.skinMat);
      this.addBox(n1, bodyW * 0.62, bodyH * 0.22, isKrono ? 0.44 : 0.52, [0, -bodyH * 0.34, 0.22], [0, 0, 0], m.bellyMat);
      headParent = n1;
      headZ = isKrono ? 0.38 : 0.44;
    }

    // Multi-Cube Marine Skull + Toothed Jaws
    // (Colossal Pliosaur Skull on Kronosaurus; 3 Crests on Umoonasaurus; Wide Aristonectine Filter-Feeding Skull on Alexandronectes; Tylosaurine Ramming Prow on Taniwhasaurus!)
    const head = this.makeBone(bones, 'head', headParent, [0, 0.02, headZ], [0, 0, 0]);
    if (isDunk) {
      this.addBox(head, 0.96, 0.88, 0.86, [0, 0.08, 0.36], [0, 0, 0], m.accentMat);
      this.addBox(head, 0.84, 0.24, 0.94, [0, 0.44, 0.4], [0.1, 0, 0], m.darkMat);
      for (const side of [-1, 1]) {
        this.addBox(head, 0.16, 0.54, 0.64, [side * 0.5, -0.06, 0.32], [0, 0, 0], m.skinMat);
        this.addBox(head, 0.1, 0.24, 0.32, [side * 0.34, -0.34, 0.66], [0.18, 0, 0], m.teethMat);
      }
      this.addPixelEyes(head, 0.48, 0.14, 0.5, 0.13, m.eyeMat, m.darkMat, m.darkMat);
      const jaw = this.makeBone(bones, 'jaw', head, [0, -0.3, 0.24], [0.12, 0, 0]);
      this.addBox(jaw, 0.78, 0.28, 0.68, [0, -0.08, 0.34], [0, 0, 0], m.skinMat);
      for (const side of [-1, 1]) {
        this.addBox(jaw, 0.09, 0.22, 0.28, [side * 0.3, 0.12, 0.56], [-0.15, 0, 0], m.teethMat);
      }
    } else if (isAlexandro) {
      // ALEXANDRONECTES ZEALANDIENSIS: Signature broad, flattened U-shaped aristonectine filter-feeding skull & comb-tooth sieve!
      const sw = 0.74;
      const sh = 0.23;
      const snoutLen = 0.68;
      // Wide cranium + flared postorbital cheeks
      this.addBox(head, sw, sh, 0.52, [0, 0.04, 0.22], [0, 0, 0], m.skinMat);
      // Broad flattened U-shaped filter snout
      this.addBox(head, sw * 0.88, sh * 0.62, snoutLen, [0, 0.02, 0.44 + snoutLen * 0.44], [0.03, 0, 0], m.skinMat);
      this.addBox(head, sw * 0.72, sh * 0.44, 0.18, [0, 0.01, 0.44 + snoutLen * 0.94], [0.04, 0, 0], m.accentMat);
      this.addBox(head, sw * 0.42, sh * 0.26, snoutLen * 0.82, [0, sh * 0.34, 0.42 + snoutLen * 0.38], [0.05, 0, 0], m.accentMat);
      this.addPixelEyes(head, sw * 0.48, sh * 0.22, 0.34, 0.105, m.eyeMat, m.accentMat, m.darkMat);
      // Dense comb-like suspension-feeding tooth sieve (11 fine teeth per side)
      this.addToothRow(head, 11, sw * 0.39, -sh * 0.22, 0.44, 0.44 + snoutLen * 0.92, 0.018, 0.088, true, m.teethMat);

      const jaw = this.makeBone(bones, 'jaw', head, [0, -sh * 0.24, 0.2], [0.08, 0, 0]);
      this.addBox(jaw, sw * 0.86, sh * 0.3, 0.44, [0, -0.04, 0.2], [0, 0, 0], m.skinMat);
      this.addBox(jaw, sw * 0.82, sh * 0.24, snoutLen * 0.96, [0, -0.04, 0.38 + snoutLen * 0.45], [0, 0, 0], m.bellyMat);
      this.addToothRow(jaw, 10, sw * 0.35, 0.05, 0.38, 0.38 + snoutLen * 0.88, 0.016, 0.078, false, m.teethMat);

      const catchSocket = new THREE.Group();
      catchSocket.name = 'jawCatchSocket';
      catchSocket.position.set(0, -sh * 0.1, 0.44 + snoutLen * 0.55);
      head.add(catchSocket);
    } else {
      const sw = isUmoona
        ? 0.34
        : isNichollsia
          ? 0.3
          : isPlesio
            ? 0.34
            : isIchthyo
              ? 0.56
              : isKrono
                ? 0.96
                : isMoana
                  ? 0.88
                  : isTaniwha
                    ? 0.68
                    : isFishapod
                      ? 0.36
                      : 0.74;
      const sh = isUmoona
        ? 0.25
        : isNichollsia
          ? 0.24
          : isPlesio
            ? 0.28
            : isKrono
              ? 0.76
              : isMoana
                ? 0.68
                : isTaniwha
                  ? 0.52
                  : isFishapod
                    ? 0.36
                    : 0.58;
      const snoutLen = isIchthyo
        ? 1.18
        : isKrono
          ? 1.56
          : isTaniwha
            ? 1.18
            : isMoana
              ? 1.14
              : isUmoona
                ? 0.52
                : isNichollsia
                  ? 0.56
                  : isPlesio
                    ? 0.48
                    : 0.98;

      this.addBox(head, sw, sh, isKrono || isMoana ? 0.74 : 0.58, [0, 0.06, isKrono || isMoana ? 0.32 : 0.24], [0, 0, 0], m.skinMat);
      this.addBox(head, sw * (isKrono ? 0.64 : isTaniwha ? 0.66 : 0.72), sh * 0.58, snoutLen, [0, 0.04, (isKrono ? 0.64 : 0.46) + snoutLen * 0.44], [0.06, 0, 0], m.skinMat);
      this.addBox(head, sw * 0.44, sh * (isKrono || isMoana ? 0.28 : 0.22), snoutLen * 0.88, [0, sh * 0.3, (isKrono ? 0.62 : 0.46) + snoutLen * 0.4], [0.1, 0, 0], m.accentMat);

      if (isTaniwha) {
        // Signature Tylosaurine toothless premaxillary ramming prow at tip of Taniwhasaurus snout!
        this.addBox(head, sw * 0.42, sh * 0.36, 0.34, [0, 0.03, 0.46 + snoutLen * 0.98], [0.05, 0, 0], m.accentMat);
      }

      if (isUmoona) {
        // Signature THREE thin raised crest-ridges on Umoonasaurus: 1 midline snout crest + 2 supraorbital brow crests!
        this.addBox(head, 0.044, 0.095, snoutLen * 0.78, [0, sh * 0.54, 0.46 + snoutLen * 0.36], [0.08, 0, 0], m.accentMat);
        this.addBox(head, 0.030, 0.055, snoutLen * 0.44, [0, sh * 0.68, 0.46 + snoutLen * 0.42], [0.08, 0, 0], m.hornMat);
        for (const side of [-1, 1] as const) {
          this.addBox(head, 0.036, 0.092, 0.28, [side * sw * 0.38, sh * 0.56, 0.34], [0.06, side * 0.05, -side * 0.1], m.accentMat);
          this.addBox(head, 0.026, 0.052, 0.17, [side * sw * 0.39, sh * 0.70, 0.32], [0.06, side * 0.05, -side * 0.1], m.hornMat);
        }
      }

      this.addPixelEyes(head, sw * 0.5, sh * 0.18, isKrono ? 0.54 : 0.36, isIchthyo ? 0.16 : isKrono || isMoana ? 0.13 : 0.11, m.eyeMat, m.accentMat, m.darkMat);

      this.addToothRow(head, isPlesio ? 5 : isKrono || isMoana ? 8 : 7, sw * 0.28, -sh * 0.2, isKrono ? 0.62 : 0.48, (isKrono ? 0.64 : 0.46) + snoutLen * 0.88, isKrono || isMoana ? 0.052 : 0.042, isKrono || isMoana ? 0.145 : 0.11, true, m.teethMat);

      const jaw = this.makeBone(bones, 'jaw', head, [0, -sh * 0.26, 0.22], [0.06, 0, 0]);
      this.addBox(jaw, sw * 0.68, sh * 0.3, isKrono || isMoana ? 0.58 : 0.42, [0, -0.04, isKrono || isMoana ? 0.28 : 0.2], [0, 0, 0], m.skinMat);
      this.addBox(jaw, sw * 0.54, sh * 0.24, snoutLen * 0.94, [0, -0.04, (isKrono ? 0.50 : 0.36) + snoutLen * 0.45], [0, 0, 0], m.bellyMat);
      this.addToothRow(jaw, isPlesio ? 4 : isKrono || isMoana ? 7 : 6, sw * 0.22, 0.06, isKrono ? 0.48 : 0.36, (isKrono ? 0.50 : 0.36) + snoutLen * 0.82, isKrono || isMoana ? 0.046 : 0.036, isKrono || isMoana ? 0.12 : 0.085, false, m.teethMat);

      const catchSocket = new THREE.Group();
      catchSocket.name = 'jawCatchSocket';
      catchSocket.position.set(0, -sh * 0.14, (isKrono ? 0.64 : 0.46) + snoutLen * 0.52);
      head.add(catchSocket);
    }

    // 4 Multi-Cube Paddle Flippers (Kronosaurus sports 4 colossal hydrofoil paddles!)
    const addMultiCubeFlipper = (
      name: string,
      parent: THREE.Object3D,
      side: -1 | 1,
      pos: [number, number, number],
      len: number,
      width: number,
      sweepYaw: number
    ) => {
      const f = this.makeBone(bones, name, parent, pos, [0, -side * sweepYaw, -side * 0.22]);
      this.addBox(f, len * 0.38, 0.17, width * 0.78, [side * len * 0.1, 0, 0], [0, 0, 0], m.skinMat);
      this.addBox(f, len * 0.46, 0.11, width, [side * len * 0.48, 0, -width * 0.08], [0, -side * 0.12, 0], m.skinMat);
      this.addBox(f, len * 0.38, 0.075, width * 0.68, [side * len * 0.84, 0, -width * 0.16], [0, -side * 0.22, 0], m.accentMat);
      this.addBox(f, len * 0.5, 0.055, width * 0.34, [side * len * 0.54, 0, -width * 0.58], [0, -side * 0.16, 0], m.bellyMat);
    };

    const frontLen = isUmoona
      ? 1.28
      : isAlexandro
        ? 1.62
        : isNichollsia
          ? 1.44
          : isPlesio
            ? 1.55
            : isKrono
              ? 1.72
              : isMoana
                ? 1.62
                : isMosa
                  ? 1.52
                  : isFishapod
                    ? 0.68
                    : 1.15;
    const hindLen = isUmoona
      ? 1.18
      : isAlexandro
        ? 1.52
        : isNichollsia
          ? 1.38
          : isPlesio
            ? 1.48
            : isKrono
              ? 1.82
              : isMoana
                ? 0.88
                : isMosa
                  ? 0.76
                  : isFishapod
                    ? 0.56
                    : 0.78;
    const frontW = isUmoona ? 0.46 : isAlexandro ? 0.56 : isPlesio ? 0.52 : isKrono ? 0.64 : isMoana ? 0.64 : isMosa ? 0.58 : 0.42;
    const hindW = isUmoona ? 0.42 : isAlexandro ? 0.52 : isPlesio ? 0.48 : isKrono ? 0.68 : isMoana ? 0.36 : isMosa ? 0.3 : 0.32;
    const sweepYaw = isMosa ? 0.42 : 0.28;

    for (const side of [-1, 1] as const) {
      const suffix = side < 0 ? 'L' : 'R';
      addMultiCubeFlipper(`flipper_F${suffix}`, chest, side, [side * bodyW * 0.42, -bodyH * 0.24, 1.32], frontLen, frontW, sweepYaw);
      addMultiCubeFlipper(`flipper_H${suffix}`, pelvis, side, [side * bodyW * 0.36, -bodyH * 0.22, -0.06], hindLen, hindW, sweepYaw + 0.06);
    }

    // 5-Segment Tail (short muscular tail on Kronosaurus; long undulating fluke on Ichthyosaurs/Mosasaurs)
    this.addTailChain(
      bones,
      pelvis,
      [0, 0.0, -0.44],
      {
        baseW: isMosa ? bodyW * 0.88 : bodyW * 0.78,
        baseH: isMosa ? bodyH * 0.88 : bodyH * 0.78,
        segLengths: isPlesio || isKrono ? [0.46, 0.44, 0.42, 0.38, 0.36] : isMoana ? [0.98, 0.96, 0.92, 0.86, 0.8] : [0.88, 0.86, 0.82, 0.78, 0.72],
        pitches: [0, 0, 0, 0, 0],
        taper: isMosa ? 0.36 : 0.26,
        dorsalRidge: !isPlesio && !isMosa && !isKrono,
        bilobedFin: !isKrono,
      },
      m.skinMat,
      m.bellyMat,
      m.accentMat,
      m.hornMat
    );
  }

  // =========================================================================
  // 8. MARINE INVERTEBRATE (Anomalocaris, Isotelus, Orthoceras, Jaekelopterus, Opabinia, Bothriolepis, Hallucigenia)
  // 100% STRICT BoxGeometry Multi-Segment Craftsmanship (48-70+ cubes!)
  // =========================================================================
  private static buildMarineInvertebrate(
    species: Species,
    root: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ) {
    const id = species.id;

    if (species.traits.conodontEelBody || species.clade === 'Conodonta') {
      // SLEEK MULTI-ERA CONODONT EEL (Silurian / Carboniferous / Triassic) for [G] Compendium 3D Preview
      const pelvis = this.makeBone(bones, 'pelvis', root, [0, 0.32, 0], [0, 0, 0]);
      this.addBox(pelvis, 0.14, 0.15, 0.52, [0, 0, 0], [0, 0, 0], m.skinMat);
      this.addBox(pelvis, 0.10, 0.05, 0.48, [0, -0.06, 0], [0, 0, 0], m.bellyMat);
      const head = this.makeBone(bones, 'head', pelvis, [0, 0, 0.28], [0, 0, 0]);
      this.addBox(head, 0.17, 0.17, 0.26, [0, 0.01, 0.12], [0, 0, 0], m.skinMat);
      this.addBox(head, 0.13, 0.09, 0.12, [0, -0.02, 0.25], [0, 0, 0], m.accentMat);
      this.addPixelEyes(head, 0.088, 0.03, 0.17, 0.062, m.eyeMat, m.accentMat, m.darkMat);
      let prev: THREE.Object3D = pelvis;
      for (let i = 0; i < 4; i++) {
        const segLen = 0.26 - i * 0.02;
        const t = this.makeBone(bones, `tail_0${i + 1}`, prev, [0, 0, i === 0 ? -0.26 : -segLen], [0, 0, 0]);
        this.addBox(t, 0.12 - i * 0.022, 0.13 - i * 0.018, segLen, [0, 0, -segLen * 0.5], [0, 0, 0], i % 2 === 0 ? m.skinMat : m.secondaryMat);
        // Translucent dorsal/caudal fin ridge
        this.addBox(t, 0.028, 0.14 + (i === 3 ? 0.08 : 0), segLen * 0.92, [0, 0.04, -segLen * 0.5], [0, 0, 0], m.accentMat);
        prev = t;
      }
      return;
    }

    if (id === 'eromanga_ammonite' || id === 'miria_ammonite' || id === 'placenticeras_meeki') {
      // EROMANGA & MIRIA MARL AMMONITE (Coiled Spiral Shell / Straight Baculitid Shaft + Textured Nacre & Curved Tentacles)
      const isMiria = id === 'miria_ammonite';
      const shellMat = AssetCache.getAmmoniteShellMaterial(species);
      const pelvis = this.makeBone(bones, 'pelvis', root, [0, 0.55, 0], [0, 0, 0]);
      const chest = this.makeBone(bones, 'chest', pelvis, [0, -0.05, 0.25], [0, 0, 0]);

      if (isMiria) {
        // Eubaculites / Miria Marl ribbed straight heteromorph shaft + coiled starter spire!
        for (let i = 0; i < 6; i++) {
          const w = 0.24 - i * 0.028;
          this.addBox(pelvis, w, w * 1.15, 0.24, [0, 0.08, -0.14 - i * 0.20], [0, 0, 0], i % 2 === 0 ? shellMat : m.secondaryMat);
          this.addBox(pelvis, w * 1.1, w * 1.22, 0.045, [0, 0.08, -0.14 - i * 0.20], [0, 0, 0], m.accentMat);
        }
        // Coiled initial protoconch spire at tail tip
        this.addBox(pelvis, 0.16, 0.22, 0.22, [0, 0.14, -1.28], [0.4, 0, 0], m.darkMat);
      } else {
        // 20 tightly overlapped stepped logarithmic spiral/heteromorph ribbed whorl cuboids
        const whorlCount = 20;
        for (let i = 0; i < whorlCount; i++) {
          const t = i / (whorlCount - 1);
          const theta = t * Math.PI * 3.35 - Math.PI * 0.45;
          const heteroFlare = i >= whorlCount - 3 ? (i - (whorlCount - 4)) * 0.028 : 0;
          const radius = 0.085 + t * 0.39 + heteroFlare;
          const tubeW = 0.14 + t * 0.29;
          const tubeH = 0.14 + t * 0.27;
          const segLen = (0.14 + t * 0.24) * 1.25;
          const cy = Math.sin(theta) * radius + 0.09;
          const cz = Math.cos(theta) * radius - 0.18;
          const mat = i % 2 === 0 ? shellMat : m.secondaryMat;
          this.addBox(pelvis, tubeW, tubeH, segLen, [0, cy, cz], [-theta, 0, 0], mat);
          // Raised ribbed suture collar cuboid between chambers
          if (i > 1) {
            this.addBox(pelvis, tubeW * 1.10, tubeH * 1.10, 0.048, [0, cy, cz], [-theta, 0, 0], m.accentMat);
          }
        }
        // Darker recessed inner umbilicus core (eliminates stark flat white square)
        this.addBox(pelvis, 0.21, 0.24, 0.24, [0, 0.09, -0.18], [0, 0, 0], m.darkMat);
      }

      // Peeking cephalopod head + armored aptychus hood + bright pixel eyes + 8 articulated curved tentacles
      const head = this.makeBone(bones, 'head', chest, [0, -0.14, 0.12], [0, 0, 0]);
      this.addBox(head, 0.34, 0.28, 0.30, [0, 0, 0.14], [0, 0, 0], m.bellyMat);
      this.addBox(head, 0.38, 0.10, 0.34, [0, 0.15, 0.14], [0.12, 0, 0], m.accentMat);
      this.addPixelEyes(head, 0.17, 0.03, 0.18, 0.098, m.eyeMat, m.accentMat, m.darkMat);

      for (let t = 0; t < 8; t++) {
        const ang = (t / 8) * Math.PI * 2;
        const tx = Math.cos(ang) * 0.115;
        const ty = Math.sin(ang) * 0.088 - 0.02;
        const tent = this.makeBone(
          bones,
          `tentacle_${t}`,
          head,
          [tx, ty, 0.26],
          [Math.sin(ang) * 0.14 + 0.06, Math.cos(ang) * 0.14, 0]
        );
        this.addBox(tent, 0.048, 0.048, 0.18, [0, 0, 0.09], [0, 0, 0], m.secondaryMat);
        const mid = new THREE.Group();
        mid.position.set(0, 0, 0.16);
        mid.rotation.set(0.18, Math.cos(ang) * 0.08, 0);
        tent.add(mid);
        this.addBox(mid, 0.036, 0.036, 0.18, [0, 0, 0.09], [0, 0, 0], m.bellyMat);
        const tip = new THREE.Group();
        tip.position.set(0, 0, 0.16);
        tip.rotation.set(0.24, Math.cos(ang) * 0.10, 0);
        mid.add(tip);
        this.addBox(tip, 0.024, 0.024, 0.16, [0, 0, 0.08], [0, 0, 0], m.accentMat);
      }
      return;
    }

    if (id === 'chimbuites_ammonite' || id === 'turonian_ammonite' || id === 'clearwater_ammonite') {
      // CHIMBUITES GIANT AMMONITE, TURONIAN ORNATE AMMONITE & CLEARWATER BEUDANTICERAS AMMONITE
      const isSpiky = id === 'turonian_ammonite';
      const shellMat = AssetCache.getAmmoniteShellMaterial(species);
      const pelvis = this.makeBone(bones, 'pelvis', root, [0, 0.62, 0], [0, 0, 0]);
      const chest = this.makeBone(bones, 'chest', pelvis, [0, -0.04, 0.28], [0, 0, 0]);

      const whorlCount = isSpiky ? 18 : 20;
      for (let i = 0; i < whorlCount; i++) {
        const t = i / (whorlCount - 1);
        const theta = t * Math.PI * 3.35 - Math.PI * 0.48;
        const radius = 0.09 + t * (isSpiky ? 0.36 : 0.44);
        const tubeW = (isSpiky ? 0.14 : 0.18) + t * (isSpiky ? 0.24 : 0.34);
        const tubeH = (isSpiky ? 0.14 : 0.17) + t * (isSpiky ? 0.24 : 0.32);
        const segLen = (0.15 + t * 0.24) * 1.25;
        const cy = Math.sin(theta) * radius + 0.10;
        const cz = Math.cos(theta) * radius - 0.18;
        const mat = i % 2 === 0 ? shellMat : m.secondaryMat;
        this.addBox(pelvis, tubeW, tubeH, segLen, [0, cy, cz], [-theta, 0, 0], mat);

        // Pronounced sinuous ribs or prominent thorny lateral tubercles
        if (i > 1) {
          this.addBox(pelvis, tubeW * 1.10, tubeH * 1.10, 0.046, [0, cy, cz], [-theta, 0, 0], m.accentMat);
          if (isSpiky && i >= 5) {
            const spkH = 0.08 + t * 0.11;
            const outY = cy + Math.sin(theta) * (tubeH * 0.56);
            const outZ = cz + Math.cos(theta) * (tubeH * 0.56);
            this.addBox(pelvis, 0.045, spkH, 0.045, [-tubeW * 0.42, outY, outZ], [-theta, 0, 0.35], m.accentMat);
            this.addBox(pelvis, 0.045, spkH, 0.045, [tubeW * 0.42, outY, outZ], [-theta, 0, -0.35], m.accentMat);
          }
        }
      }
      // Darker recessed inner umbilicus core (zero pure-white square)
      this.addBox(pelvis, 0.23, 0.25, 0.25, [0, 0.10, -0.18], [0, 0, 0], m.darkMat);

      const head = this.makeBone(bones, 'head', chest, [0, -0.15, 0.12], [0, 0, 0]);
      this.addBox(head, 0.36, 0.30, 0.32, [0, 0, 0.14], [0, 0, 0], m.bellyMat);
      this.addBox(head, 0.40, 0.10, 0.36, [0, 0.16, 0.14], [0.12, 0, 0], m.accentMat);
      this.addPixelEyes(head, 0.18, 0.03, 0.18, 0.095, m.eyeMat, m.accentMat, m.darkMat);

      const tentCount = isSpiky ? 6 : 8;
      for (let t = 0; t < tentCount; t++) {
        const ang = (t / tentCount) * Math.PI * 2;
        const tx = Math.cos(ang) * 0.12;
        const ty = Math.sin(ang) * 0.095 - 0.02;
        const tent = this.makeBone(
          bones,
          `tentacle_${t}`,
          head,
          [tx, ty, 0.28],
          [Math.sin(ang) * 0.14 + 0.06, Math.cos(ang) * 0.14, 0]
        );
        this.addBox(tent, 0.050, 0.050, 0.18, [0, 0, 0.09], [0, 0, 0], m.secondaryMat);
        const mid = new THREE.Group();
        mid.position.set(0, 0, 0.16);
        mid.rotation.set(0.18, Math.cos(ang) * 0.08, 0);
        tent.add(mid);
        this.addBox(mid, 0.038, 0.038, 0.18, [0, 0, 0.09], [0, 0, 0], m.bellyMat);
        const tip = new THREE.Group();
        tip.position.set(0, 0, 0.16);
        tip.rotation.set(0.24, Math.cos(ang) * 0.10, 0);
        mid.add(tip);
        this.addBox(tip, 0.024, 0.024, 0.16, [0, 0, 0.08], [0, 0, 0], m.accentMat);
      }
      return;
    }

    if (id === 'holaster_urchin') {
      // HOLASTER SEA URCHIN (~0.20m heart-shaped spiked pixel echinoid resting on sandy seafloor)
      const pelvis = this.makeBone(bones, 'pelvis', root, [0, 0.18, 0], [0, 0, 0]);
      const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.04, 0], [0, 0, 0]);
      // Stepped heart-shaped calcite test
      this.addBox(pelvis, 0.56, 0.22, 0.62, [0, 0.0, 0], [0, 0, 0], m.skinMat);
      this.addBox(pelvis, 0.44, 0.14, 0.48, [0, 0.14, -0.03], [0.06, 0, 0], m.accentMat);
      this.addBox(pelvis, 0.26, 0.08, 0.28, [0, 0.22, -0.04], [0, 0, 0], m.secondaryMat);
      // Radial Blockbench spines bristling outward from upper test
      for (let s = 0; s < 12; s++) {
        const ang = (s / 12) * Math.PI * 2;
        const sx = Math.cos(ang) * 0.28;
        const sz = Math.sin(ang) * 0.30;
        this.addBox(chest, 0.038, 0.26, 0.038, [sx, 0.08, sz], [Math.sin(ang) * 0.72, 0, -Math.cos(ang) * 0.72], m.secondaryMat);
      }
      for (let s = 0; s < 6; s++) {
        const ang = (s / 6) * Math.PI * 2 + 0.3;
        const sx = Math.cos(ang) * 0.14;
        const sz = Math.sin(ang) * 0.15;
        this.addBox(chest, 0.036, 0.24, 0.036, [sx, 0.18, sz], [Math.sin(ang) * 0.32, 0, -Math.cos(ang) * 0.32], m.accentMat);
      }
      return;
    }

    if (id === 'lamellibranch_bivalve') {
      // WAPENAMANDA LAMELLIBRANCH BIVALVE (~0.25m hinged shell cluster resting on shallow sandy seafloor)
      const pelvis = this.makeBone(bones, 'pelvis', root, [0, 0.12, 0], [0, 0, 0]);
      const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.06, -0.22], [0, 0, 0]);
      // Lower valve nestled in sand + pearl interior lining
      this.addBox(pelvis, 0.62, 0.12, 0.56, [0, 0.0, 0], [0, 0, 0], m.secondaryMat);
      this.addBox(pelvis, 0.52, 0.06, 0.46, [0, 0.06, 0.02], [0, 0, 0], m.bellyMat);
      // Hinged upper ribbed valve slightly agape to filter-feed
      this.addBox(chest, 0.60, 0.11, 0.54, [0, 0.06, 0.22], [-0.28, 0, 0], m.skinMat);
      this.addBox(chest, 0.46, 0.08, 0.40, [0, 0.12, 0.20], [-0.28, 0, 0], m.accentMat);
      // Companion smaller bivalve clustered alongside on the seafloor
      this.addBox(pelvis, 0.36, 0.12, 0.34, [0.42, -0.01, -0.18], [0.06, 0.55, 0.12], m.skinMat);
      this.addBox(pelvis, 0.30, 0.10, 0.28, [-0.40, -0.01, 0.22], [-0.08, -0.45, -0.10], m.secondaryMat);
      return;
    }

    if (
      id === 'png_shelf_fish' ||
      id === 'cooyoo' ||
      id === 'australopachycormus' ||
      id === 'pachyrhizodus' ||
      id === 'belonostomus' ||
      id === 'flindersichthys' ||
      id === 'koonwarria'
    ) {
      // WATERTIGHT CRETACEOUS BONY FISH RIG (ZERO DETACHED HEADS OR FLOATING FINS):
      const isSword = id === 'australopachycormus' || Boolean(species.traits.swordNosedFish);
      const isCooyoo = id === 'cooyoo';
      const isPngShelf = id === 'png_shelf_fish';
      const isNeedleGar = id === 'belonostomus';
      const isFlinders = id === 'flindersichthys';
      const isKoonwarria = id === 'koonwarria';

      // Shaded silvery-slate & ocean-blue fin materials (replaces flat icy-white fin squares)
      const finDarkMat = AssetCache.getPixelPaintMaterial(
        isSword
          ? '#1f4459'
          : isFlinders
            ? '#1d4b66'
            : isNeedleGar
              ? '#2e5d79'
              : isKoonwarria
                ? '#556970'
                : isCooyoo
                  ? '#254d66'
                  : isPngShelf
                    ? '#25526b'
                    : '#2e5c75',
        0.58,
        0.12
      );
      const finBladeMat = AssetCache.getPixelPaintMaterial(
        isSword
          ? '#3d6f8a'
          : isFlinders
            ? '#6497b5'
            : isNeedleGar
              ? '#7ab5d4'
              : isKoonwarria
                ? '#b89f5c'
                : isCooyoo
                  ? '#467794'
                  : isPngShelf
                    ? '#487f9c'
                    : '#588ca8',
        0.52,
        0.14
      );

      const bodyLen = isSword ? 1.16 : isNeedleGar ? 1.12 : isFlinders ? 1.06 : isCooyoo ? 1.04 : isKoonwarria ? 0.64 : isPngShelf ? 0.68 : 0.78;
      const bodyH = isFlinders ? 0.44 : isCooyoo ? 0.42 : isSword ? 0.36 : isNeedleGar ? 0.23 : isKoonwarria ? 0.30 : isPngShelf ? 0.34 : 0.34;
      const bodyW = isFlinders ? 0.27 : isCooyoo ? 0.26 : isNeedleGar ? 0.16 : isKoonwarria ? 0.20 : isPngShelf ? 0.22 : 0.23;

      const pelvis = this.makeBone(bones, 'pelvis', root, [0, 0.48, 0], [0, 0, 0]);
      // Anchor chest solidly INSIDE the anterior torso (26% forward of center -> zero seam!)
      const chestZ = bodyLen * 0.26;
      const chest = this.makeBone(bones, 'chest', pelvis, [0, 0, chestZ], [0, 0, 0]);

      // Streamlined countershaded fusiform torso + anterior shoulder collar bridging smoothly into head
      this.addBox(pelvis, bodyW, bodyH, bodyLen, [0, 0, 0], [0, 0, 0], m.skinMat);
      this.addBox(pelvis, bodyW * 0.94, bodyH * 0.90, bodyLen * 0.28, [0, 0, bodyLen * 0.42], [0, 0, 0], m.skinMat);
      this.addBox(pelvis, bodyW * 0.84, bodyH * 0.32, bodyLen * 0.92, [0, -bodyH * 0.36, 0], [0, 0, 0], m.bellyMat);
      this.addBox(pelvis, bodyW * 0.86, bodyH * 0.24, bodyLen * 0.94, [0, bodyH * 0.39, 0], [0, 0, 0], m.secondaryMat);

      // Tapered Dorsal Fin (parented directly onto pelvis, embedded 18% INSIDE dorsal ridge!)
      const dorsalZ = isCooyoo || isNeedleGar ? -bodyLen * 0.28 : isPngShelf ? -0.02 : -bodyLen * 0.06;
      const dorsalH = isSword ? 0.26 : isFlinders ? 0.24 : isNeedleGar ? 0.14 : isCooyoo ? 0.21 : 0.19;
      const dorsalL = isSword ? 0.36 : isFlinders ? 0.34 : isNeedleGar ? 0.20 : isPngShelf ? 0.38 : 0.26;
      this.addBox(pelvis, 0.044, dorsalH * 0.56, dorsalL, [0, bodyH * 0.46, dorsalZ], [-0.16, 0, 0], finDarkMat);
      this.addBox(pelvis, 0.032, dorsalH * 0.52, dorsalL * 0.72, [0, bodyH * 0.46 + dorsalH * 0.38, dorsalZ - dorsalL * 0.18], [-0.28, 0, 0], finBladeMat);
      this.addBox(pelvis, 0.022, dorsalH * 0.36, dorsalL * 0.44, [0, bodyH * 0.46 + dorsalH * 0.66, dorsalZ - dorsalL * 0.34], [-0.36, 0, 0], finBladeMat);

      // Tapered Anal Fin (embedded cleanly inside ventral keel)
      const analZ = -bodyLen * 0.30;
      this.addBox(pelvis, 0.038, 0.11, 0.20, [0, -bodyH * 0.46, analZ], [0.18, 0, 0], finDarkMat);
      this.addBox(pelvis, 0.026, 0.09, 0.13, [0, -bodyH * 0.46 - 0.065, analZ - 0.055], [0.30, 0, 0], finBladeMat);

      // Paired Pelvic Fins (anchored cleanly INTO the lower belly flanks — never floating!)
      for (const side of [-1, 1] as const) {
        this.addBox(
          pelvis,
          0.11,
          0.03,
          0.13,
          [side * (bodyW * 0.32), -bodyH * 0.42, -bodyLen * 0.06],
          [0.14, -side * 0.32, -side * 0.48],
          finDarkMat
        );
        this.addBox(
          pelvis,
          0.08,
          0.022,
          0.09,
          [side * (bodyW * 0.44), -bodyH * 0.48, -bodyLen * 0.11],
          [0.18, -side * 0.42, -side * 0.56],
          finBladeMat
        );
      }

      // WATERTIGHT HEAD PIVOT: anchored INSIDE the front of the torso (6-8% overlap!)
      const headPivotOnChest = bodyLen * 0.50 - chestZ - bodyLen * 0.07;
      const head = this.makeBone(bones, 'head', chest, [0, 0, headPivotOnChest], [0, 0, 0]);
      const headLen = isSword ? 0.44 : isNeedleGar ? 0.34 : isFlinders ? 0.42 : isCooyoo ? 0.42 : isPngShelf ? 0.32 : 0.36;
      // Cranium extends -0.07m behind the head pivot so it overlaps solidly inside the shoulder collar!
      this.addBox(head, bodyW * 0.90, bodyH * 0.84, headLen, [0, 0.01, headLen * 0.5 - 0.07], [0, 0, 0], m.skinMat);
      // Darker dorsal skull roof & gill operculum collar flush over the seam
      this.addBox(head, bodyW * 0.84, bodyH * 0.22, headLen * 0.86, [0, bodyH * 0.34, headLen * 0.44 - 0.06], [0.05, 0, 0], m.secondaryMat);
      this.addBox(head, bodyW * 0.95, bodyH * 0.72, 0.08, [0, -0.01, 0.02], [0, 0, 0], m.secondaryMat);

      const snoutBaseZ = headLen - 0.09;
      if (isSword) {
        // Long sharp toothed sword-like rostrum on Australopachycormus (overlapped cleanly into skull!)
        this.addBox(head, 0.13, 0.14, 0.46, [0, 0.04, snoutBaseZ + 0.16], [0.04, 0, 0], m.secondaryMat);
        this.addBox(head, 0.075, 0.075, 0.40, [0, 0.04, snoutBaseZ + 0.50], [0.02, 0, 0], finBladeMat);
        this.addToothRow(head, 5, 0.052, -0.025, snoutBaseZ - 0.02, snoutBaseZ + 0.34, 0.020, 0.046, true, m.teethMat);
      } else if (isNeedleGar) {
        // Long slender needle-gar upper jaw on Belonostomus
        this.addBox(head, 0.09, 0.09, 0.44, [0, 0.025, snoutBaseZ + 0.18], [0.02, 0, 0], m.skinMat);
        this.addBox(head, 0.055, 0.055, 0.36, [0, 0.025, snoutBaseZ + 0.48], [0.01, 0, 0], finBladeMat);
        this.addToothRow(head, 5, 0.036, -0.02, snoutBaseZ - 0.02, snoutBaseZ + 0.36, 0.016, 0.032, true, m.teethMat);
      } else if (isCooyoo || isFlinders) {
        // Fierce bulldog/predatory snout & needle teeth on Cooyoo & Flindersichthys
        this.addBox(head, 0.19, 0.20, 0.26, [0, 0.03, snoutBaseZ + 0.08], [isFlinders ? 0.04 : -0.08, 0, 0], m.skinMat);
        this.addToothRow(head, 5, 0.082, -0.035, snoutBaseZ - 0.06, snoutBaseZ + 0.16, 0.022, 0.060, true, m.teethMat);
      } else {
        // Sleek tapered silvery-blue teleost snout (no flat white square!)
        this.addBox(head, bodyW * 0.66, bodyH * 0.56, 0.20, [0, -0.005, snoutBaseZ + 0.06], [0.08, 0, 0], m.skinMat);
        this.addBox(head, bodyW * 0.48, bodyH * 0.36, 0.12, [0, -0.015, snoutBaseZ + 0.15], [0.10, 0, 0], finDarkMat);
      }
      this.addPixelEyes(head, bodyW * 0.46, 0.055, headLen * 0.44, isPngShelf || isKoonwarria ? 0.072 : 0.082, m.eyeMat, m.secondaryMat, m.darkMat);

      // Articulated Lower Jaw hinged cleanly underneath cranium with rear overlap
      const jawLen = isSword ? 0.48 : isNeedleGar ? 0.56 : isCooyoo || isFlinders ? 0.34 : isPngShelf ? 0.26 : 0.30;
      const jaw = this.makeBone(bones, 'jaw', head, [0, -bodyH * 0.24, 0.05], [isCooyoo ? -0.14 : 0, 0, 0]);
      this.addBox(jaw, bodyW * 0.74, 0.085, jawLen, [0, -0.02, jawLen * 0.5 - 0.04], [0, 0, 0], m.bellyMat);

      // Sweeping Tapered Pectoral Fins rooted DIRECTLY INSIDE lower flanks behind the gill plate!
      const pecSpan = isSword ? 0.54 : isFlinders ? 0.44 : isCooyoo ? 0.36 : isNeedleGar ? 0.22 : isPngShelf || isKoonwarria ? 0.22 : 0.26;
      const pecZOnChest = headPivotOnChest - 0.07;
      for (const side of [-1, 1] as const) {
        const suf = side < 0 ? 'L' : 'R';
        const fin = this.makeBone(
          bones,
          `flipper_F${suf}`,
          chest,
          [side * (bodyW * 0.39), -bodyH * 0.22, pecZOnChest],
          [0, 0, -side * 0.34]
        );
        // Inner fin root embeds inside the torso flank (starts at -side*0.02!) -> ZERO floating gap!
        this.addBox(fin, pecSpan * 0.52, 0.042, 0.15, [side * (pecSpan * 0.20), 0, -0.03], [0, -side * 0.34, 0], finDarkMat);
        // Swept tapered mid-blade
        this.addBox(fin, pecSpan * 0.50, 0.030, 0.115, [side * (pecSpan * 0.56), 0, -0.09], [0, -side * 0.44, 0], finBladeMat);
        // Fine swept tip
        this.addBox(fin, pecSpan * 0.34, 0.020, 0.075, [side * (pecSpan * 0.86), 0, -0.15], [0, -side * 0.52, 0], finBladeMat);
      }

      // Muscular Tail Peduncle & Watertight Deeply-Forked Lunate Caudal Fin (zero floating lobes!)
      const t1Len = isPngShelf ? 0.32 : 0.42;
      const tail1 = this.makeBone(bones, 'tail_01', pelvis, [0, 0, -bodyLen * 0.44], [0, 0, 0]);
      // Overlaps +0.06m forward into pelvis!
      this.addBox(tail1, bodyW * 0.68, bodyH * 0.68, t1Len, [0, 0, -t1Len * 0.5 + 0.06], [0, 0, 0], m.skinMat);
      this.addBox(tail1, bodyW * 0.54, bodyH * 0.24, t1Len * 0.86, [0, -bodyH * 0.24, -t1Len * 0.5 + 0.06], [0, 0, 0], m.bellyMat);

      const t2Len = isPngShelf ? 0.24 : 0.30;
      const tail2 = this.makeBone(bones, 'tail_02', tail1, [0, 0, -(t1Len - 0.11)], [0, 0, 0]);
      this.addBox(tail2, bodyW * 0.42, bodyH * 0.40, t2Len, [0, 0, -t2Len * 0.5 + 0.05], [0, 0, 0], m.secondaryMat);

      // Caudal fin base web solidly embedded into tail_02 + stepped tapered upper & lower lunate lobes!
      const caudalRootZ = -(t2Len - 0.06);
      const lobeH = isSword ? 0.46 : isCooyoo ? 0.42 : isPngShelf ? 0.28 : 0.32;
      this.addBox(tail2, 0.048, bodyH * 0.44, 0.15, [0, 0, caudalRootZ - 0.04], [0, 0, 0], finDarkMat);
      // Upper caudal lobe (base + tapered tip seamlessly connected to central web)
      this.addBox(tail2, 0.038, lobeH * 0.56, 0.18, [0, lobeH * 0.24, caudalRootZ - 0.11], [0.44, 0, 0], finDarkMat);
      this.addBox(tail2, 0.024, lobeH * 0.50, 0.13, [0, lobeH * 0.56, caudalRootZ - 0.21], [0.54, 0, 0], finBladeMat);
      // Lower caudal lobe (base + tapered tip seamlessly connected to central web)
      this.addBox(tail2, 0.038, lobeH * 0.52, 0.18, [0, -lobeH * 0.23, caudalRootZ - 0.11], [-0.44, 0, 0], finDarkMat);
      this.addBox(tail2, 0.024, lobeH * 0.48, 0.13, [0, -lobeH * 0.53, caudalRootZ - 0.21], [-0.54, 0, 0], finBladeMat);
      return;
    }

    if (id === 'cretaceous_sea_biscuit') {
      // CRETACEOUS IRREGULAR ECHINOID / SEA BISCUIT (Clypeopygus / Micraster — 5-petal rosette precursor)
      const pelvis = this.makeBone(bones, 'pelvis', root, [0, 0.14, 0], [0, 0, 0]);
      const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.04, 0], [0, 0, 0]);
      this.addBox(pelvis, 0.68, 0.14, 0.74, [0, 0, 0], [0, 0, 0], m.skinMat);
      this.addBox(pelvis, 0.56, 0.08, 0.60, [0, 0.08, 0], [0, 0, 0], m.bellyMat);
      // 5 radiating ambulacral petal ridges forming a star-petal rosette
      for (let p = 0; p < 5; p++) {
        const ang = (p / 5) * Math.PI * 2;
        this.addBox(chest, 0.28, 0.055, 0.09, [Math.cos(ang) * 0.16, 0.09, Math.sin(ang) * 0.16], [0, -ang, 0], m.accentMat);
      }
      this.addBox(chest, 0.10, 0.06, 0.10, [0, 0.10, 0], [0, 0, 0], m.secondaryMat);
      return;
    }

    if (id === 'cretaceous_coral_reef') {
      // SCLERACTINIAN FAVIID BRAIN CORAL + BRANCHING CORAL + CONICAL RUDIST CLUSTER
      const pelvis = this.makeBone(bones, 'pelvis', root, [0, 0.22, 0], [0, 0, 0]);
      const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.18, 0], [0, 0, 0]);
      this.addBox(pelvis, 0.86, 0.18, 0.82, [0, -0.06, 0], [0, 0, 0], m.secondaryMat);
      // Domed Allaru brain coral head
      this.addBox(pelvis, 0.44, 0.34, 0.42, [-0.18, 0.18, 0.08], [0, 0.3, 0], m.skinMat);
      this.addBox(pelvis, 0.32, 0.26, 0.32, [-0.18, 0.32, 0.08], [0, 0.8, 0], m.accentMat);
      // Conical upright Rudist reef bivalves alongside
      this.addBox(chest, 0.18, 0.56, 0.18, [0.22, 0.24, -0.08], [0.12, 0.2, -0.14], m.bellyMat);
      this.addBox(chest, 0.20, 0.07, 0.20, [0.24, 0.52, -0.06], [0.12, 0.2, -0.14], m.secondaryMat);
      // Branching scleractinian antler arms
      this.addBox(chest, 0.09, 0.44, 0.09, [-0.02, 0.30, -0.22], [-0.32, 0, 0.16], m.accentMat);
      this.addBox(chest, 0.08, 0.38, 0.08, [0.06, 0.26, 0.24], [0.34, 0, -0.22], m.skinMat);
      return;
    }

    if (id === 'cretaceous_crinoid') {
      // STALKED SEA LILY (Isocrinus Cretaceous Crinoid)
      const pelvis = this.makeBone(bones, 'pelvis', root, [0, 0.14, 0], [0, 0, 0]);
      this.addBox(pelvis, 0.26, 0.08, 0.26, [0, -0.06, 0], [0, 0.4, 0], m.secondaryMat);
      this.addBox(pelvis, 0.07, 0.62, 0.07, [0, 0.28, 0], [0, 0, 0], m.skinMat);
      const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.62, 0], [0, 0, 0]);
      this.addBox(chest, 0.18, 0.14, 0.18, [0, 0.06, 0], [0, 0, 0], m.accentMat);
      for (let a = 0; a < 5; a++) {
        const ang = (a / 5) * Math.PI * 2;
        const arm = this.makeBone(bones, `tentacle_${a}`, chest, [Math.cos(ang) * 0.08, 0.12, Math.sin(ang) * 0.08], [0, -ang, -0.52]);
        this.addBox(arm, 0.065, 0.44, 0.11, [0.08, 0.22, 0], [0, 0, -0.24], m.accentMat);
      }
      return;
    }

    if (id === 'radiolarian_bloom') {
      // RADIOLARIAN SILICEOUS PLANKTON (Concentric silica lattice globe + 10 radiating axopod spines + drifting satellite cells)
      const pelvis = this.makeBone(bones, 'pelvis', root, [0, 0.56, 0], [0, 0, 0]);
      const chest = this.makeBone(bones, 'chest', pelvis, [0, 0, 0], [0, 0, 0]);
      // Inner medullary silica core + outer porous cortical lattice frame
      this.addBox(pelvis, 0.26, 0.26, 0.26, [0, 0, 0], [0.4, 0.4, 0], m.secondaryMat);
      for (const rot of [
        [0, 0, 0],
        [Math.PI * 0.25, Math.PI * 0.25, 0],
        [0, Math.PI * 0.25, Math.PI * 0.25],
      ] as [number, number, number][]) {
        this.addBox(chest, 0.52, 0.07, 0.52, [0, 0, 0], rot, m.skinMat);
        this.addBox(chest, 0.07, 0.52, 0.52, [0, 0, 0], rot, m.accentMat);
      }
      // 10 radiating opaline silica axopod spines animated as tentacles
      const dirs: [number, number, number][] = [
        [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1],
        [0, 0, -1], [0.7, 0.7, 0], [-0.7, 0.7, 0], [0.7, -0.7, 0], [-0.7, -0.7, 0],
      ];
      for (let t = 0; t < dirs.length; t++) {
        const [dx, dy, dz] = dirs[t];
        const tent = this.makeBone(bones, `tentacle_${t}`, chest, [dx * 0.24, dy * 0.24, dz * 0.24], [0, 0, 0]);
        this.addBox(tent, 0.045, 0.045, 0.36, [dx * 0.16, dy * 0.16, dz * 0.16], [dy * 0.6, dx * 0.6, 0], m.accentMat);
        this.addBox(tent, 0.08, 0.08, 0.08, [dx * 0.36, dy * 0.36, dz * 0.36], [0, 0, 0], m.eyeMat);
      }
      return;
    }

    if (id === 'coccolithophore_bloom') {
      // COCCOLITHOPHORE NANNOPLANKTON (Overlapping geometric calcite coccolith shields forming a glowing plankton cluster)
      const pelvis = this.makeBone(bones, 'pelvis', root, [0, 0.54, 0], [0, 0, 0]);
      const chest = this.makeBone(bones, 'chest', pelvis, [0, 0, 0], [0, 0, 0]);
      this.addBox(pelvis, 0.34, 0.34, 0.34, [0, 0, 0], [0.25, 0.35, 0.15], m.accentMat);
      // 12 interlocking circular/octagonal calcite coccolith discs around the cell
      const plateOffsets: [number, number, number, number, number][] = [
        [0, 0.24, 0, 0, 0], [0, -0.24, 0, 0, 0],
        [0.24, 0, 0, 0, Math.PI * 0.5], [-0.24, 0, 0, 0, Math.PI * 0.5],
        [0, 0, 0.24, Math.PI * 0.5, 0], [0, 0, -0.24, Math.PI * 0.5, 0],
        [0.17, 0.17, 0.12, 0.6, -0.6], [-0.17, 0.17, 0.12, 0.6, 0.6],
        [0.17, -0.17, -0.12, -0.6, -0.6], [-0.17, -0.17, -0.12, -0.6, 0.6],
      ];
      for (let i = 0; i < plateOffsets.length; i++) {
        const [px, py, pz, rx, rz] = plateOffsets[i];
        const disc = this.makeBone(bones, `tentacle_${i}`, chest, [px, py, pz], [rx, 0, rz]);
        this.addBox(disc, 0.24, 0.055, 0.24, [0, 0, 0], [0, i * 0.4, 0], i % 2 === 0 ? m.skinMat : m.bellyMat);
        this.addBox(disc, 0.12, 0.075, 0.12, [0, 0.01, 0], [0, 0, 0], m.secondaryMat);
      }
      return;
    }

    if (id === 'foraminifera_cluster') {
      // PLANKTONIC FORAMINIFERA (Trochospiral inflated calcite test chambers + trailing rhizopod filaments)
      const pelvis = this.makeBone(bones, 'pelvis', root, [0, 0.54, 0], [0, 0, 0]);
      const chest = this.makeBone(bones, 'chest', pelvis, [0, 0, 0.08], [0, 0, 0]);
      const chambers = 9;
      for (let i = 0; i < chambers; i++) {
        const t = i / (chambers - 1);
        const theta = t * Math.PI * 2.8;
        const rad = 0.06 + t * 0.24;
        const sz = 0.11 + t * 0.22;
        const cx = Math.cos(theta) * rad;
        const cy = (t - 0.5) * 0.16;
        const cz = Math.sin(theta) * rad;
        this.addBox(pelvis, sz, sz * 0.92, sz, [cx, cy, cz], [0.2, theta, 0.15], i % 2 === 0 ? m.skinMat : m.bellyMat);
        this.addBox(pelvis, sz * 1.06, 0.04, sz * 1.06, [cx, cy, cz], [0, theta, 0], m.secondaryMat);
      }
      // 8 delicate planktonic rhizopod filaments extending outward
      for (let t = 0; t < 8; t++) {
        const ang = (t / 8) * Math.PI * 2;
        const tent = this.makeBone(bones, `tentacle_${t}`, chest, [Math.cos(ang) * 0.18, Math.sin(ang) * 0.14, 0.12], [0, 0, 0]);
        this.addBox(tent, 0.032, 0.032, 0.42, [Math.cos(ang) * 0.06, Math.sin(ang) * 0.06, 0.22], [Math.sin(ang) * 0.22, Math.cos(ang) * 0.22, 0], m.accentMat);
      }
      return;
    }

    if (id === 'diatom_silicoflagellate') {
      // DIATOM & SILICOFLAGELLATE BLOOM (Centric pillbox frustule disc + hexagonal silicoflagellate star ring)
      const pelvis = this.makeBone(bones, 'pelvis', root, [0, 0.52, 0], [0, 0, 0]);
      const chest = this.makeBone(bones, 'chest', pelvis, [0, 0, 0], [0, 0, 0]);
      // Centric pillbox diatom valves (epitheca + hypotheca + golden-emerald chloroplast band)
      this.addBox(pelvis, 0.58, 0.12, 0.58, [0, 0.08, 0], [0, 0, 0], m.skinMat);
      this.addBox(pelvis, 0.54, 0.11, 0.54, [0, -0.07, 0], [0, 0.39, 0], m.bellyMat);
      this.addBox(pelvis, 0.46, 0.16, 0.46, [0, 0, 0], [0, 0.78, 0], m.accentMat);
      // Companion pennate diatom & spiked silicoflagellate star frame
      this.addBox(chest, 0.18, 0.14, 0.84, [0.22, 0.16, 0], [0.14, 0.52, 0], m.secondaryMat);
      this.addBox(chest, 0.78, 0.12, 0.16, [-0.18, -0.14, 0.08], [0, -0.45, 0.12], m.skinMat);
      for (let t = 0; t < 6; t++) {
        const ang = (t / 6) * Math.PI * 2;
        const tent = this.makeBone(bones, `tentacle_${t}`, chest, [Math.cos(ang) * 0.28, 0, Math.sin(ang) * 0.28], [0, -ang, 0]);
        this.addBox(tent, 0.045, 0.045, 0.28, [0, 0, 0.14], [0, 0, 0], m.accentMat);
      }
      return;
    }

    if (id === 'inoceramus_clam') {
      // GIANT INOCERAMUS CHALK CLAM (~1.25m concentrically corrugated bivalve resting on Gingin Chalk seafloor)
      const pelvis = this.makeBone(bones, 'pelvis', root, [0, 0.16, 0], [0, 0, 0]);
      const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.08, -0.44], [0, 0, 0]);
      // Thick lower chalky shell valve + iridescent mother-of-pearl lining
      this.addBox(pelvis, 1.08, 0.14, 0.96, [0, 0, 0], [0, 0, 0], m.secondaryMat);
      this.addBox(pelvis, 0.92, 0.07, 0.82, [0, 0.08, 0.02], [0, 0, 0], m.bellyMat);
      // Hinge umbo boss + concentric corrugated upper shell ribs
      this.addBox(chest, 0.36, 0.18, 0.22, [0, 0.04, 0.04], [0, 0, 0], m.secondaryMat);
      for (let r = 0; r < 5; r++) {
        const t = r / 4;
        const w = THREE.MathUtils.lerp(0.38, 1.02, t);
        const d = THREE.MathUtils.lerp(0.24, 0.86, t);
        const yOff = 0.12 - t * 0.04;
        this.addBox(chest, w, 0.075, d, [0, yOff, 0.36 + t * 0.16], [-0.14, 0, 0], r % 2 === 0 ? m.skinMat : m.accentMat);
      }
      return;
    }

    if (id === 'rudist_bivalve') {
      // CRETACEOUS RUDIST REEF BIVALVE (Cone-shaped upright horn/vase reef clams with flat opercular cap-valves)
      const pelvis = this.makeBone(bones, 'pelvis', root, [0, 0.12, 0], [0, 0, 0]);
      const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.56, 0], [0, 0, 0]);
      // Main central upright fluted cone-shell tower (5 stepped expanding cuboids)
      for (let i = 0; i < 5; i++) {
        const t = i / 4;
        const w = THREE.MathUtils.lerp(0.20, 0.46, t);
        this.addBox(pelvis, w, 0.14, w, [0, 0.07 + i * 0.12, 0], [0, i * 0.18, 0], i % 2 === 0 ? m.skinMat : m.secondaryMat);
      }
      // Flat articulated opercular cap-valve slightly lifted at rim
      this.addBox(chest, 0.48, 0.075, 0.48, [0, 0.04, 0], [-0.18, 0.2, 0], m.accentMat);
      this.addBox(chest, 0.30, 0.06, 0.30, [0, 0.09, 0], [-0.18, 0.2, 0], m.bellyMat);
      // 2 clustered reef-building sister cones beside main tower
      const buds: [number, number, number, number][] = [
        [-0.36, 0.24, 0.16, 0.22],
        [0.34, -0.18, -0.18, -0.18],
      ];
      for (const [bx, bz, rx, rz] of buds) {
        this.addBox(pelvis, 0.24, 0.46, 0.24, [bx, 0.22, bz], [rx, 0.4, rz], m.skinMat);
        this.addBox(pelvis, 0.28, 0.06, 0.28, [bx, 0.45, bz], [rx, 0.4, rz], m.accentMat);
      }
      return;
    }

    if (id === 'hoploparia_lobster') {
      // HOPLOPARIA REEF LOBSTER / PROSOPON DECAPOD (~0.52m armored crimson Maryborough crustacean)
      const pelvis = this.makeBone(bones, 'pelvis', root, [0, 0.20, 0], [0, 0, 0]);
      const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.02, 0.18], [0, 0, 0]);
      // Armored cephalothorax carapace + pointed spiny rostrum + stalked eyes
      this.addBox(chest, 0.34, 0.20, 0.44, [0, 0.02, 0.12], [0, 0, 0], m.skinMat);
      this.addBox(chest, 0.30, 0.06, 0.38, [0, 0.12, 0.12], [0.06, 0, 0], m.secondaryMat);
      const head = this.makeBone(bones, 'head', chest, [0, 0.02, 0.34], [0, 0, 0]);
      this.addBox(head, 0.10, 0.055, 0.20, [0, 0.04, 0.10], [-0.08, 0, 0], m.accentMat);
      this.addPixelEyes(head, 0.11, 0.06, 0.08, 0.052, m.eyeMat, m.secondaryMat, m.darkMat);
      // 2 long sweeping sensory antennae animated as tentacles
      for (const side of [-1, 1] as const) {
        const idx = side < 0 ? 0 : 1;
        const ant = this.makeBone(bones, `tentacle_${idx}`, head, [side * 0.08, 0.02, 0.16], [0.06, side * 0.32, 0]);
        this.addBox(ant, 0.026, 0.026, 0.48, [0, 0, 0.24], [0, 0, 0], m.accentMat);
      }
      // Heavy asymmetric chelipeds (crushing claws!)
      for (const side of [-1, 1] as const) {
        const suf = side < 0 ? 'L' : 'R';
        const claw = this.makeBone(bones, `flipper_F${suf}`, chest, [side * 0.18, -0.04, 0.28], [0, -side * 0.24, 0]);
        this.addBox(claw, 0.09, 0.08, 0.24, [side * 0.04, 0, 0.12], [0, 0, 0], m.secondaryMat);
        // Heavy armored pincer palm & movable dactyl finger
        const palmW = side < 0 ? 0.15 : 0.12;
        this.addBox(claw, palmW, 0.10, 0.26, [side * 0.05, 0, 0.32], [0, -side * 0.12, 0], m.skinMat);
        this.addBox(claw, 0.045, 0.055, 0.18, [side * 0.02, 0.02, 0.48], [0, side * 0.18, 0], m.accentMat);
      }
      // 6 jointed walking legs
      for (let i = 0; i < 3; i++) {
        for (const side of [-1, 1]) {
          this.addBox(pelvis, 0.20, 0.035, 0.04, [side * 0.22, -0.06, 0.18 - i * 0.12], [0, 0, -side * 0.45], m.secondaryMat);
        }
      }
      // 4-segment armored abdomen & fanned tail telson
      const t1 = this.makeBone(bones, 'tail_01', pelvis, [0, 0.0, -0.14], [-0.08, 0, 0]);
      this.addBox(t1, 0.28, 0.15, 0.16, [0, 0, -0.08], [0, 0, 0], m.skinMat);
      this.addBox(t1, 0.22, 0.13, 0.15, [0, -0.01, -0.22], [-0.10, 0, 0], m.secondaryMat);
      const t2 = this.makeBone(bones, 'tail_02', t1, [0, -0.02, -0.28], [-0.10, 0, 0]);
      this.addBox(t2, 0.18, 0.10, 0.15, [0, 0, -0.07], [0, 0, 0], m.skinMat);
      // Fanned tail uropods & telson
      this.addBox(t2, 0.34, 0.03, 0.16, [0, 0, -0.18], [-0.14, 0, 0], m.accentMat);
      return;
    }

    if (id === 'tusoteuthis_longa') {
      // TUSOTEUTHIS LONGA (~6m Late Cretaceous Manitoba Pierre Shale Giant Squid Cephalopod)
      const pelvis = this.makeBone(bones, 'pelvis', root, [0, 0.62, -0.10], [0, 0, 0]);
      const chest = this.makeBone(bones, 'chest', pelvis, [0, 0, 0.42], [0, 0, 0]);
      // Elongated torpedo crimson-plum mantle + collar + pale countershaded underside
      this.addBox(pelvis, 0.36, 0.34, 1.15, [0, 0, -0.12], [0, 0, 0], m.skinMat);
      this.addBox(pelvis, 0.32, 0.30, 0.18, [0, 0, 0.44], [0, 0, 0], m.secondaryMat);
      this.addBox(pelvis, 0.28, 0.11, 1.04, [0, -0.14, -0.12], [0, 0, 0], m.bellyMat);

      const tail1 = this.makeBone(bones, 'tail_01', pelvis, [0, 0, -0.66], [0, 0, 0]);
      this.addBox(tail1, 0.28, 0.26, 0.56, [0, 0, -0.24], [0, 0, 0], m.skinMat);
      const tail2 = this.makeBone(bones, 'tail_02', tail1, [0, 0, -0.48], [0, 0, 0]);
      this.addBox(tail2, 0.16, 0.15, 0.44, [0, 0, -0.20], [0, 0, 0], m.accentMat);

      // Sweeping lateral diamond arrow-fins along posterior mantle
      for (const side of [-1, 1] as const) {
        this.addBox(tail1, 0.42, 0.032, 0.48, [side * 0.28, 0.02, -0.24], [0, side * 0.52, 0], m.secondaryMat);
        this.addBox(tail2, 0.28, 0.026, 0.36, [side * 0.18, 0.02, -0.14], [0, side * 0.64, 0], m.accentMat);
      }

      const head = this.makeBone(bones, 'head', chest, [0, 0, 0.10], [0, 0, 0]);
      this.addBox(head, 0.30, 0.28, 0.34, [0, 0, 0.14], [0, 0, 0], m.skinMat);
      this.addPixelEyes(head, 0.155, 0.03, 0.18, 0.105, m.eyeMat, m.accentMat, m.darkMat);

      // 8 powerful arms + 2 extra-long club-tipped feeding tentacles
      for (let t = 0; t < 10; t++) {
        const ang = (t / 10) * Math.PI * 2;
        const isLongTent = t === 0 || t === 5;
        const armMat = isLongTent ? m.accentMat : t % 2 === 0 ? m.secondaryMat : m.bellyMat;
        const segLen = isLongTent ? 0.42 : 0.24;
        const tent = this.makeBone(
          bones,
          `tentacle_${t}`,
          head,
          [Math.cos(ang) * 0.105, Math.sin(ang) * 0.088, 0.30],
          [Math.sin(ang) * 0.07 + 0.04, Math.cos(ang) * 0.07, 0]
        );
        this.addBox(tent, 0.048, 0.046, segLen, [0, 0, segLen * 0.46], [0, 0, 0], armMat);
        const mid = new THREE.Group();
        mid.position.set(0, 0, segLen * 0.88);
        mid.rotation.set(0.10 - Math.sin(ang) * 0.05, Math.cos(ang) * 0.05, 0);
        tent.add(mid);
        this.addBox(mid, 0.036, 0.034, segLen, [0, 0, segLen * 0.46], [0, 0, 0], armMat);
        const tip = new THREE.Group();
        tip.position.set(0, 0, segLen * 0.88);
        tip.rotation.set(0.12, Math.cos(ang) * 0.06, 0);
        mid.add(tip);
        this.addBox(tip, isLongTent ? 0.052 : 0.022, isLongTent ? 0.038 : 0.022, segLen * 0.82, [0, 0, segLen * 0.4], [0, 0, 0], m.accentMat);
      }
      return;
    }

    if (id === 'png_belemnite' || id === 'eromanga_belemnite') {
      // PERATOBELUS / DIMITOBELUS BELEMNITE (~0.64m darting bullet-shaped squid cephalopod with zero joint gaps & 10 curved arms)
      const pelvis = this.makeBone(bones, 'pelvis', root, [0, 0.56, 0], [0, 0, 0]);
      const chest = this.makeBone(bones, 'chest', pelvis, [0, 0, 0.19], [0, 0, 0]);
      // Streamlined cylindrical mantle + overlapping collar cuff + pale countershaded underside
      this.addBox(pelvis, 0.25, 0.24, 0.58, [0, 0, -0.04], [0, 0, 0], m.skinMat);
      this.addBox(pelvis, 0.22, 0.21, 0.10, [0, 0, 0.23], [0, 0, 0], m.secondaryMat);
      this.addBox(pelvis, 0.19, 0.085, 0.52, [0, -0.095, -0.04], [0, 0, 0], m.bellyMat);

      // Tapered posterior mantle -> pointed torpedo guard (rostrum) with ONE clean symmetrical lateral diamond fin pair
      const tail1 = this.makeBone(bones, 'tail_01', pelvis, [0, 0, -0.28], [0, 0, 0]);
      this.addBox(tail1, 0.20, 0.19, 0.26, [0, 0, -0.10], [0, 0, 0], m.skinMat);
      const tail2 = this.makeBone(bones, 'tail_02', tail1, [0, 0, -0.21], [0, 0, 0]);
      this.addBox(tail2, 0.13, 0.13, 0.18, [0, 0, -0.07], [0, 0, 0], m.accentMat);
      this.addBox(tail2, 0.075, 0.075, 0.13, [0, 0, -0.19], [0, 0, 0], m.accentMat);
      this.addBox(tail2, 0.036, 0.036, 0.08, [0, 0, -0.27], [0, 0, 0], m.hornMat);

      // Single symmetrical pair of matching lateral diamond fins bridging tail_01 cleanly
      for (const side of [-1, 1] as const) {
        this.addBox(tail1, 0.22, 0.024, 0.22, [side * 0.14, 0.01, -0.11], [0, side * Math.PI * 0.25, 0], m.secondaryMat);
        this.addBox(tail1, 0.08, 0.020, 0.18, [side * 0.22, 0.01, -0.13], [0, side * 0.42, 0], m.accentMat);
      }

      // Head overlaps mantle collar cleanly (zero air gap!) + brachial crown + bright pixel eyes
      const head = this.makeBone(bones, 'head', chest, [0, 0, 0.04], [0, 0, 0]);
      this.addBox(head, 0.21, 0.19, 0.22, [0, 0, 0.08], [0, 0, 0], m.skinMat);
      this.addBox(head, 0.17, 0.16, 0.09, [0, 0, 0.18], [0, 0, 0], m.secondaryMat);
      this.addPixelEyes(head, 0.106, 0.02, 0.10, 0.068, m.eyeMat, m.secondaryMat, m.darkMat);

      // 8 sleek curved tapered squid arms + 2 longer curved club-tipped feeding tentacles
      for (let t = 0; t < 10; t++) {
        const ang = (t / 10) * Math.PI * 2;
        const isLongTent = t === 0 || t === 5;
        const armMat = isLongTent ? m.accentMat : t % 2 === 0 ? m.secondaryMat : m.bellyMat;
        const segLen = isLongTent ? 0.16 : 0.105;
        const tent = this.makeBone(
          bones,
          `tentacle_${t}`,
          head,
          [Math.cos(ang) * 0.068, Math.sin(ang) * 0.058, 0.20],
          [Math.sin(ang) * 0.08 + 0.06, Math.cos(ang) * 0.08, 0]
        );
        this.addBox(tent, 0.032, 0.030, segLen, [0, 0, segLen * 0.45], [0, 0, 0], armMat);

        const mid = new THREE.Group();
        mid.position.set(0, 0, segLen * 0.85);
        mid.rotation.set(0.14 - Math.sin(ang) * 0.06, Math.cos(ang) * 0.06, 0);
        tent.add(mid);
        this.addBox(mid, 0.024, 0.022, segLen, [0, 0, segLen * 0.45], [0, 0, 0], armMat);

        const tip = new THREE.Group();
        tip.position.set(0, 0, segLen * 0.85);
        tip.rotation.set(0.20 - Math.sin(ang) * 0.08, Math.cos(ang) * 0.08, 0);
        mid.add(tip);
        this.addBox(tip, 0.015, 0.015, segLen * 0.95, [0, 0, segLen * 0.42], [0, 0, 0], m.accentMat);
        if (isLongTent) {
          this.addBox(tip, 0.028, 0.024, 0.065, [0, 0, segLen * 0.85], [0.12, 0, 0], m.hornMat);
        }
      }
      return;
    }

    if (id === 'orthoceras') {
      // ORTHOCERAS: 8-Segment Stepped Straight Cuboid Nautiloid Shell + Hooded Head + 10 Articulated Tentacles
      const pelvis = this.makeBone(bones, 'pelvis', root, [0, 0.72, 0], [0, 0, 0]);
      const chest = this.makeBone(bones, 'chest', pelvis, [0, 0, 0.4], [0, 0, 0]);

      // 8 stepped tapering straight-cone shell cuboids going backward
      let zCurr = 0.3;
      for (let i = 0; i < 8; i++) {
        const frac = i / 7;
        const w = THREE.MathUtils.lerp(0.68, 0.12, frac);
        const len = 0.46;
        const mat = i % 2 === 0 ? m.skinMat : m.accentMat;
        this.addBox(pelvis, w, w, len, [0, 0, zCurr - len * 0.5], [0, 0, 0], mat);
        // Shell suture collar cube
        if (i < 7) {
          this.addBox(pelvis, w * 1.06, w * 1.06, 0.06, [0, 0, zCurr - len], [0, 0, 0], m.darkMat);
        }
        zCurr -= len * 0.96;
      }

      // Soft body head hood + large pixel eyes + parrot beak + 10 multi-cube tentacles
      const head = this.makeBone(bones, 'head', chest, [0, 0, 0.12], [0, 0, 0]);
      this.addBox(head, 0.56, 0.52, 0.46, [0, 0, 0.2], [0, 0, 0], m.bellyMat);
      this.addBox(head, 0.64, 0.18, 0.54, [0, 0.28, 0.22], [0.1, 0, 0], m.accentMat);
      this.addPixelEyes(head, 0.29, 0.06, 0.26, 0.14, m.eyeMat, m.accentMat, m.darkMat);
      this.addBox(head, 0.16, 0.16, 0.16, [0, -0.06, 0.48], [0.2, 0, 0], m.beakMat);

      for (let t = 0; t < 10; t++) {
        const ang = (t / 10) * Math.PI * 2;
        const tx = Math.cos(ang) * 0.22;
        const ty = Math.sin(ang) * 0.18;
        const tent = this.makeBone(bones, `tentacle_${t}`, head, [tx, ty, 0.42], [Math.sin(ang) * 0.14, Math.cos(ang) * 0.14, 0]);
        this.addBox(tent, 0.08, 0.08, 0.42, [0, 0, 0.2], [0, 0, 0], m.bellyMat);
        this.addBox(tent, 0.06, 0.06, 0.38, [0, -0.02, 0.58], [0.1, 0, 0], m.accentMat);
        this.addBox(tent, 0.04, 0.04, 0.32, [0, -0.05, 0.9], [0.18, 0, 0], m.skinMat);
      }
      return;
    }

    if (id === 'hallucigenia') {
      // HALLUCIGENIA: 8-Segment Worm-like Body + 7 Pairs of Rigid Dorsal Spine Cubes + 7 Pairs of Clawed Legs!
      const pelvis = this.makeBone(bones, 'pelvis', root, [0, 0.56, 0], [0, 0, 0]);
      const chest = this.makeBone(bones, 'chest', pelvis, [0, 0, 0.2], [0, 0, 0]);

      for (let i = 0; i < 8; i++) {
        const z = 0.85 - i * 0.26;
        const r = 0.18 - Math.abs(i - 3.5) * 0.015;
        this.addBox(pelvis, r * 1.4, r * 1.3, 0.28, [0, 0, z], [0, 0, 0], i % 2 === 0 ? m.skinMat : m.accentMat);
        if (i < 7) {
          // Pair of towering rigid dorsal spine cubes
          for (const side of [-1, 1]) {
            this.addSteppedHorn(pelvis, 0.62, 0.055, [side * r * 0.5, r * 0.6, z], [0, 0, -side * 0.34], 0, m.hornMat, 2);
          }
          // Pair of delicate tentacle-legs
          const leg = this.makeBone(bones, `tentacle_${i}`, pelvis, [0, -r * 0.5, z], [0, 0, 0]);
          for (const side of [-1, 1]) {
            this.addBox(leg, 0.045, 0.44, 0.045, [side * r * 0.65, -0.22, 0], [0, 0, side * 0.22], m.bellyMat);
            this.addBox(leg, 0.04, 0.08, 0.07, [side * (r * 0.65 + 0.06), -0.44, 0.02], [0.2, 0, 0], m.clawMat);
          }
        }
      }
      const head = this.makeBone(bones, 'head', chest, [0, 0.02, 0.82], [0, 0, 0]);
      this.addBox(head, 0.22, 0.22, 0.28, [0, 0, 0.14], [0, 0, 0], m.skinMat);
      this.addPixelEyes(head, 0.11, 0.04, 0.18, 0.055, m.eyeMat, m.accentMat, m.darkMat);
      return;
    }

    // ANOMALOCARIS, OPABINIA, ISOTELUS, JAEKELOPTERUS, EURYPTERUS, BOTHRIOLEPIS
    const isArthropodPincer = id === 'jaekelopterus' || id === 'eurypterus_remipes';
    const isTrilobite = id === 'isotelus' || id === 'bothriolepis';
    const isOpabinia = id === 'opabinia';

    const pelvis = this.makeBone(bones, 'pelvis', root, [0, 0.58, -0.2], [0, 0, 0]);
    const chest = this.makeBone(bones, 'chest', pelvis, [0, 0, 0.32], [0, 0, 0]);

    // Segmented Armored Carapace Plates + Overlapping Lateral Swimming Flaps
    const segCount = 7;
    const flapL = this.makeBone(bones, 'flap_L', chest, [-0.42, -0.02, 0.1], [0, 0, 0]);
    const flapR = this.makeBone(bones, 'flap_R', chest, [0.42, -0.02, 0.1], [0, 0, 0]);

    for (let i = 0; i < segCount; i++) {
      const frac = i / (segCount - 1);
      const z = 0.72 - i * 0.28;
      const w = (isTrilobite ? 1.18 : 0.76) * (1 - Math.abs(frac - 0.35) * 0.42);
      const h = isTrilobite ? 0.24 : 0.3;

      this.addBox(pelvis, w, h, 0.28, [0, 0, z], [0, 0, 0], i % 2 === 0 ? m.skinMat : m.accentMat);
      // Axial dorsal keel ridge cube
      this.addBox(pelvis, w * 0.34, h * 0.42, 0.26, [0, h * 0.62, z], [0, 0, 0], m.darkMat);

      if (!isTrilobite) {
        // Swimming lobes on both sides (animated via flap_L / flap_R!)
        const lobeW = 0.42 * (1 - Math.abs(frac - 0.4) * 0.5);
        this.addBox(flapL, lobeW, 0.055, 0.24, [-lobeW * 0.48, 0, z - 0.3], [0, 0.14, 0.08], m.accentMat);
        this.addBox(flapR, lobeW, 0.055, 0.24, [lobeW * 0.48, 0, z - 0.3], [0, -0.14, -0.08], m.accentMat);
      } else if (i < 5) {
        // Trilobite pleural border spines & under-legs
        for (const side of [-1, 1]) {
          this.addBox(pelvis, 0.18, 0.06, 0.12, [side * (w * 0.56), -0.06, z - 0.06], [0, -side * 0.45, 0], m.hornMat);
          this.addBox(pelvis, 0.06, 0.18, 0.06, [side * (w * 0.34), -h * 0.75, z], [0, 0, side * 0.35], m.darkMat);
        }
      }
    }

    // Head Shield + Stalked Cuboid Compound Eyes
    const head = this.makeBone(bones, 'head', chest, [0, 0.02, 0.56], [0, 0, 0]);
    const headW = isTrilobite ? 1.24 : 0.74;
    this.addBox(head, headW, 0.32, 0.56, [0, 0, 0.24], [0, 0, 0], m.skinMat);
    this.addBox(head, headW * 0.66, 0.16, 0.46, [0, 0.2, 0.22], [0, 0, 0], m.accentMat);

    if (isOpabinia) {
      // OPABINIA: 5 iconic stalked cuboid eyes + long clawed frontal proboscis!
      const eyeXs = [-0.26, -0.14, 0, 0.14, 0.26];
      const eyeZs = [0.22, 0.38, 0.3, 0.38, 0.22];
      for (let e = 0; e < 5; e++) {
        this.addBox(head, 0.05, 0.22, 0.05, [eyeXs[e], 0.24, eyeZs[e]], [0, 0, -eyeXs[e] * 0.6], m.darkMat);
        this.addBox(head, 0.09, 0.09, 0.09, [eyeXs[e] * 1.15, 0.38, eyeZs[e]], [0, 0, 0], m.eyeMat);
      }
      const prob = this.makeBone(bones, 'tentacle_0', head, [0, -0.04, 0.52], [0.2, 0, 0]);
      this.addBox(prob, 0.1, 0.1, 0.44, [0, 0, 0.22], [0, 0, 0], m.bellyMat);
      this.addBox(prob, 0.08, 0.08, 0.42, [0, -0.08, 0.62], [0.34, 0, 0], m.accentMat);
      for (const side of [-1, 1]) {
        this.addBox(prob, 0.045, 0.06, 0.18, [side * 0.07, -0.16, 0.88], [0.2, -side * 0.3, 0], m.clawMat);
      }
    } else if (isTrilobite) {
      // Raised crescent calcite eye cubes on dorsal cephalon
      for (const side of [-1, 1]) {
        this.addBox(head, 0.14, 0.14, 0.22, [side * headW * 0.28, 0.22, 0.24], [0, 0, 0], m.eyeMat);
        // Genal cheek spines
        this.addBox(head, 0.16, 0.09, 0.58, [side * headW * 0.54, -0.04, -0.18], [0, side * 0.14, 0], m.accentMat);
      }
    } else {
      // Stalked compound eye cubes (Anomalocaris / Jaekelopterus)
      for (const side of [-1, 1]) {
        this.addBox(head, 0.22, 0.07, 0.07, [side * 0.44, 0.12, 0.24], [0, 0, side * 0.25], m.darkMat);
        this.addBox(head, 0.15, 0.15, 0.15, [side * 0.58, 0.16, 0.24], [0, 0, 0], m.eyeMat);
      }
      // Two multi-segment curved grasping frontal appendages / giant pincers!
      for (let t = 0; t < 2; t++) {
        const side = t === 0 ? -1 : 1;
        const app = this.makeBone(bones, `tentacle_${t}`, head, [side * 0.24, -0.06, 0.48], [0.24, side * 0.16, 0]);
        const segL = isArthropodPincer ? 0.52 : 0.34;
        this.addBox(app, 0.13, 0.13, segL, [0, 0, segL * 0.5], [0, 0, 0], m.accentMat);
        this.addBox(app, 0.11, 0.11, segL, [0, -0.08, segL * 1.4], [0.35, -side * 0.18, 0], m.skinMat);
        // Toothed grasping spines / pincer jaws
        this.addBox(app, 0.07, 0.09, segL * 0.88, [side * 0.05, -0.22, segL * 2.1], [0.45, -side * 0.26, 0], m.hornMat);
        this.addBox(app, 0.06, 0.07, segL * 0.72, [-side * 0.06, -0.2, segL * 2.04], [0.42, side * 0.14, 0], m.clawMat);
      }
    }

    // Segmented Telson / Fanned Tail Flukes
    const tail1 = this.makeBone(bones, 'tail_01', pelvis, [0, 0, -1.16], [0, 0, 0]);
    this.addBox(tail1, 0.46, 0.18, 0.44, [0, 0, -0.2], [0, 0, 0], m.skinMat);
    const tail2 = this.makeBone(bones, 'tail_02', tail1, [0, 0, -0.4], [0, 0, 0]);
    this.addBox(tail2, 0.32, 0.14, 0.38, [0, 0, -0.18], [0, 0, 0], m.accentMat);
    const tailFin = this.makeBone(bones, 'tail_fin', tail2, [0, 0, -0.34], [0, 0, 0]);
    this.addBox(tailFin, 0.22, 0.08, 0.46, [0, 0, -0.22], [0, 0, 0], m.hornMat);
    for (const side of [-1, 1]) {
      this.addBox(tailFin, 0.44, 0.05, 0.48, [side * 0.28, 0.04, -0.18], [0.1, side * 0.38, side * 0.18], m.accentMat);
    }
  }

  // =========================================================================
  // 9. CYNODONT MAMMALIAFORM (Adelobasileus cromptoni — 0.22m Proto-Mammal)
  // 100% STRICT BoxGeometry Multi-Segment Craftsmanship
  // - Shrew-like tapered snout, dark pixel nose tip, subtle flat pixel whisker strips,
  //   glossy dark eye pixels, hinged tiny lower jaw, small notched cuboid ear pinnae
  // - Low elongated ribcage + arched spine + narrow hips
  // - 4 semi-erect clawed 5-toed feet + flexible tail_01..tail_03
  // =========================================================================
  private static buildCynodontMammaliaform(
    species: Species,
    root: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ) {
    const isBridetherium = species.id === 'bridetherium' || Boolean(species.traits.shrewTwitchSnout);
    const isPaceyodon = species.id === 'paceyodon' || Boolean(species.traits.robustMorganucodontJaw);
    const isRiograndia = species.id === 'riograndia_guaibensis' || Boolean(species.traits.plumpBurrowerCynodont);
    // 1. Narrow Hips (Pelvis — plumper burrower haunches on Riograndia guaibensis)
    const pelvis = this.makeBone(bones, 'pelvis', root, [0, isRiograndia ? 0.42 : 0.44, -0.34], [-0.04, 0, 0]);
    this.addBox(pelvis, isRiograndia ? 0.50 : isPaceyodon ? 0.44 : 0.40, isRiograndia ? 0.41 : isPaceyodon ? 0.37 : 0.34, isRiograndia ? 0.44 : 0.42, [0, 0, 0], [0, 0, 0], m.skinMat);
    this.addBox(pelvis, isRiograndia ? 0.38 : 0.30, 0.12, 0.38, [0, isRiograndia ? -0.17 : -0.15, 0.02], [0.04, 0, 0], m.bellyMat);
    this.addBox(pelvis, isRiograndia ? 0.34 : 0.24, 0.11, 0.36, [0, isRiograndia ? 0.20 : 0.17, 0], [-0.05, 0, 0], m.accentMat);

    // 2. Supple Low Elongated Ribcage + Arched Spine (Chest — stocky plump burrower barrel on Riograndia)
    const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.03, 0.24], [0.04, 0, 0]);
    // Supple waist transition
    this.addBox(chest, isRiograndia ? 0.50 : isPaceyodon ? 0.42 : 0.38, isRiograndia ? 0.39 : 0.32, 0.26, [0, 0.01, 0.10], [-0.05, 0, 0], m.skinMat);
    // Low elongated thoracic ribcage
    this.addBox(chest, isRiograndia ? 0.56 : isPaceyodon ? 0.50 : 0.46, isRiograndia ? 0.45 : isPaceyodon ? 0.41 : 0.38, 0.48, [0, 0.02, 0.36], [0.03, 0, 0], m.skinMat);
    // Arched dorsal spine ridge
    this.addBox(chest, isRiograndia ? 0.36 : 0.28, 0.12, 0.44, [0, isRiograndia ? 0.23 : 0.20, 0.32], [-0.04, 0, 0], m.accentMat);
    // Tapered shoulder girdle
    this.addBox(chest, isRiograndia ? 0.48 : isPaceyodon ? 0.44 : 0.40, isRiograndia ? 0.36 : 0.32, 0.28, [0, -0.01, 0.62], [0.08, 0, 0], m.skinMat);
    // Pale cream-tan chest & belly wrap
    this.addBox(chest, isRiograndia ? 0.44 : 0.36, 0.12, 0.64, [0, isRiograndia ? -0.20 : -0.17, 0.36], [0, 0, 0], m.bellyMat);

    // 3. Short Supple Neck (neck_01)
    const neck1 = this.makeBone(bones, 'neck_01', chest, [0, 0.03, 0.72], [-0.06, 0, 0]);
    this.addBox(neck1, isRiograndia ? 0.38 : isPaceyodon ? 0.35 : 0.30, isRiograndia ? 0.31 : isPaceyodon ? 0.29 : 0.26, 0.22, [0, 0, 0.09], [0, 0, 0], m.skinMat);
    this.addBox(neck1, isRiograndia ? 0.30 : 0.24, 0.10, 0.20, [0, -0.11, 0.09], [0, 0, 0], m.bellyMat);

    // 4. Shrew-Like Skull & Snout (Riograndia shorter compact nibbling snout; Bridetherium extra-slender; Paceyodon robust jaw!)
    const head = this.makeBone(bones, 'head', neck1, [0, 0.03, 0.18], [0.08, 0, 0]);
    // Cranium box
    this.addBox(head, isRiograndia ? 0.40 : isPaceyodon ? 0.40 : 0.34, isRiograndia ? 0.30 : isPaceyodon ? 0.29 : 0.26, 0.32, [0, 0.02, 0.14], [0, 0, 0], m.skinMat);
    // Cheek/chin margin on cranium
    this.addBox(head, isRiograndia ? 0.36 : isPaceyodon ? 0.35 : 0.30, 0.09, 0.28, [0, -0.09, 0.14], [0, 0, 0], m.bellyMat);
    // Tapered shrew snout (mid rostrum + narrow anterior tip; blunter compact muzzle on Riograndia)
    this.addBox(head, isRiograndia ? 0.28 : isPaceyodon ? 0.26 : 0.22, isRiograndia ? 0.20 : isPaceyodon ? 0.19 : 0.16, isRiograndia ? 0.20 : 0.24, [0, -0.01, isRiograndia ? 0.34 : 0.36], [0.08, 0, 0], m.skinMat);
    this.addBox(head, isRiograndia ? 0.19 : isPaceyodon ? 0.18 : 0.13, isRiograndia ? 0.14 : isPaceyodon ? 0.14 : 0.10, isBridetherium ? 0.26 : isRiograndia ? 0.16 : 0.20, [0, -0.035, isBridetherium ? 0.55 : isRiograndia ? 0.47 : 0.52], [0.12, 0, 0], m.skinMat);
    // Pale muzzle lip margin
    this.addBox(head, 0.17, 0.05, isRiograndia ? 0.22 : 0.26, [0, -0.075, isRiograndia ? 0.37 : 0.40], [0.08, 0, 0], m.bellyMat);
    // Dark/pink pixel nose tip cube at snout tip
    this.addBox(head, 0.085, 0.07, 0.065, [0, -0.04, isBridetherium ? 0.69 : isRiograndia ? 0.57 : 0.635], [0.10, 0, 0], isBridetherium ? m.accentMat : m.clawMat);

    // Subtle flat pixel whisker strips (2 delicate vibrissae cuboids per side)
    for (const side of [-1, 1]) {
      this.addBox(
        head,
        0.19,
        0.012,
        0.014,
        [side * 0.14, -0.045, isBridetherium ? 0.57 : 0.52],
        [0.02, -side * 0.24, side * 0.06],
        m.darkMat
      );
      this.addBox(
        head,
        0.16,
        0.012,
        0.014,
        [side * 0.13, -0.065, isBridetherium ? 0.55 : 0.50],
        [0.02, -side * 0.18, -side * 0.05],
        m.darkMat
      );
    }

    // Glossy dark eye pixels set cleanly in cranium sides
    this.addPixelEyes(head, isPaceyodon ? 0.20 : 0.17, 0.045, 0.20, 0.078, m.eyeMat, m.accentMat, m.darkMat);

    // Small notched cuboid ear pinnae
    for (const side of [-1, 1]) {
      // Outer furred pinna cup
      this.addBox(
        head,
        0.05,
        isBridetherium ? 0.17 : 0.15,
        isBridetherium ? 0.12 : 0.11,
        [side * (isPaceyodon ? 0.20 : 0.175), 0.15, 0.03],
        [-0.18, side * 0.34, -side * 0.26],
        m.skinMat
      );
      // Inner pale notched ear hollow
      this.addBox(
        head,
        0.026,
        0.095,
        0.065,
        [side * (isPaceyodon ? 0.195 : 0.17), 0.15, 0.05],
        [-0.18, side * 0.34, -side * 0.26],
        m.bellyMat
      );
      // Subtle lower-outer pinna notch tip
      this.addBox(
        head,
        0.04,
        0.05,
        0.045,
        [side * (isPaceyodon ? 0.22 : 0.195), 0.21, 0.01],
        [-0.18, side * 0.34, -side * 0.26],
        m.accentMat
      );
    }

    // Hinged lower jaw (Paceyodon gets extra-deep robust morganucodontan jaw + heavy shearing molars!)
    const jaw = this.makeBone(bones, 'jaw', head, [0, -0.09, 0.16], [0, 0, 0]);
    this.addBox(jaw, isPaceyodon ? 0.27 : 0.22, isPaceyodon ? 0.085 : 0.06, 0.24, [0, -0.01, 0.12], [0, 0, 0], m.bellyMat);
    this.addBox(jaw, isPaceyodon ? 0.16 : 0.12, isPaceyodon ? 0.065 : 0.045, isBridetherium ? 0.25 : 0.22, [0, -0.01, 0.32], [0.06, 0, 0], m.bellyMat);
    this.addToothRow(head, 4, isPaceyodon ? 0.084 : 0.068, -0.085, 0.28, 0.56, isPaceyodon ? 0.024 : 0.018, isPaceyodon ? 0.032 : 0.022, true, m.teethMat);
    this.addToothRow(jaw, 3, isPaceyodon ? 0.070 : 0.054, 0.012, 0.18, 0.39, isPaceyodon ? 0.022 : 0.016, isPaceyodon ? 0.028 : 0.018, false, m.teethMat);

    // Jaw socket for insect foraging / audio / FX anchor
    const jawSocket = new THREE.Group();
    jawSocket.name = 'jawCatchSocket';
    jawSocket.position.set(0, -0.04, 0.62);
    head.add(jawSocket);

    // 5. Four Semi-Erect Clawed 5-Toed Limbs (leg_fore_L/R, leg_hind_L/R)
    const addFiveToedFoot = (footParent: THREE.Object3D, footW: number, footD: number, toeLen: number) => {
      this.addBox(footParent, footW, 0.04, footD * 0.62, [0, -0.02, 0.01], [0, 0, 0], m.skinMat);
      const toeSpread = [-0.42, -0.21, 0, 0.21, 0.42];
      const toeXFrac = [-0.42, -0.21, 0, 0.21, 0.42];
      const toeScale = [0.78, 0.94, 1.0, 0.94, 0.78];
      for (let t = 0; t < 5; t++) {
        const tl = toeLen * toeScale[t];
        const tw = footW * 0.16;
        const toeGrp = new THREE.Group();
        toeGrp.position.set(toeXFrac[t] * footW, -0.024, footD * 0.24);
        toeGrp.rotation.y = toeSpread[t];
        footParent.add(toeGrp);
        this.addBox(toeGrp, tw, 0.028, tl, [0, 0, tl * 0.5], [0, 0, 0], m.bellyMat);
        // Tiny sharp dark claw cube at each of the 5 toes
        this.addBox(toeGrp, tw * 0.68, 0.022, tl * 0.52, [0, -0.004, tl + tl * 0.22], [0.22, 0, 0], m.clawMat);
      }
    };

    for (const side of [-1, 1] as const) {
      const suffix = side < 0 ? 'L' : 'R';
      // Semi-erect Forelimb (angled slightly outward & backward at elbow, forward at forearm)
      const fore = this.makeBone(bones, `leg_fore_${suffix}`, chest, [side * 0.20, -0.08, 0.60], [-0.28, 0, side * 0.10]);
      this.addBox(fore, 0.10, 0.19, 0.10, [-side * 0.01, -0.08, 0], [0, 0, 0], m.skinMat);
      const forearm = new THREE.Group();
      forearm.position.set(0, -0.17, 0);
      forearm.rotation.set(0.42, 0, -side * 0.08);
      fore.add(forearm);
      this.addBox(forearm, 0.085, 0.18, 0.085, [0, -0.08, 0], [0, 0, 0], m.skinMat);
      const foreFoot = new THREE.Group();
      foreFoot.position.set(0, -0.16, 0.02);
      foreFoot.rotation.set(-0.14, side * 0.12, 0);
      forearm.add(foreFoot);
      addFiveToedFoot(foreFoot, isRiograndia ? 0.175 : 0.145, isRiograndia ? 0.14 : 0.12, isRiograndia ? 0.084 : 0.068);

      // Semi-erect Hindlimb (stronger crouched haunch + forward ankle + 5-toed clawed foot)
      const hind = this.makeBone(bones, `leg_hind_${suffix}`, pelvis, [side * (isRiograndia ? 0.24 : 0.21), -0.08, -0.04], [0.42, 0, side * 0.10]);
      this.addBox(hind, isRiograndia ? 0.14 : 0.125, 0.22, 0.14, [-side * 0.01, -0.09, 0], [0, 0, 0], m.skinMat);
      const shin = new THREE.Group();
      shin.position.set(0, -0.19, 0.01);
      shin.rotation.set(-0.74, 0, -side * 0.08);
      hind.add(shin);
      this.addBox(shin, 0.09, 0.21, 0.095, [0, -0.09, 0], [0, 0, 0], m.skinMat);
      const hindFoot = new THREE.Group();
      hindFoot.position.set(0, -0.185, 0.02);
      hindFoot.rotation.set(0.32, side * 0.10, 0);
      shin.add(hindFoot);
      addFiveToedFoot(hindFoot, isRiograndia ? 0.18 : 0.16, 0.15, isRiograndia ? 0.092 : 0.082);
    }

    // 6. Flexible 3-Segment Balancing Tail (tail_01..tail_03 — stouter shorter burrower tail on Riograndia)
    const tailSegs: [number, number, number][] = isRiograndia
      ? [
          [0.16, 0.145, 0.26],
          [0.115, 0.105, 0.24],
          [0.075, 0.070, 0.20],
        ]
      : [
          [0.14, 0.13, 0.34],
          [0.10, 0.095, 0.32],
          [0.068, 0.065, 0.28],
        ];
    const tailPitches = [-0.14, 0.10, 0.12];
    let tailParent: THREE.Object3D = pelvis;
    let prevTailLen = 0;
    for (let i = 0; i < 3; i++) {
      const [tw, th, tl] = tailSegs[i];
      const tPos: [number, number, number] = i === 0 ? [0, 0.02, -0.21] : [0, 0, -prevTailLen * 0.86];
      const tBone = this.makeBone(bones, `tail_0${i + 1}`, tailParent, tPos, [tailPitches[i], 0, 0]);
      this.addBox(tBone, tw, th, tl * 1.08, [0, 0, -tl * 0.48], [0, 0, 0], i === 2 ? m.accentMat : m.skinMat);
      if (i < 2) {
        this.addBox(tBone, tw * 0.68, th * 0.26, tl * 0.94, [0, -th * 0.38, -tl * 0.48], [0, 0, 0], m.bellyMat);
      }
      tailParent = tBone;
      prevTailLen = tl;
    }
  }

  // =========================================================================
  // 10. RHAMPHORHYNCHID PTEROSAUR (Bellubrunnus rothgaengeri — ~0.32m wingspan)
  // 100% STRICT BoxGeometry Multi-Segment Craftsmanship:
  // - Short pointed beak + tiny white pixel teeth + bright amber-orange eyes
  // - Crimson-red fuzzy head crest & cheek flush
  // - Charcoal-black fuzzy pycnofiber torso & arm spars + 3-clawed tiny wing-hands
  // - Pale silvery-white thin cuboid wing membranes + bold black tiger-striped outer wingtips
  // - Signature forward-curving distal wingtip spars unique to Bellubrunnus
  // - Flexible charcoal-banded tail_01..tail_04 + flat diamond/oval red-and-black striped tail_fin vane
  // =========================================================================
  private static buildRhamphorhynchidPterosaur(
    _species: Species,
    root: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ) {
    const isCacibupteryx = _species.id === 'cacibupteryx_caribensis';
    const isNesodactylus = _species.id === 'nesodactylus_hesperius' || Boolean(_species.traits.oxfordianRhamphorhynchid);
    const isCaelestiventus = _species.id === 'caelestiventus_hanseni';
    const isAllkaruen = _species.id === 'allkaruen' || Boolean(_species.traits.basalMonofenestratan);
    const customPalettePtero = isCacibupteryx || isNesodactylus || isCaelestiventus || isAllkaruen;
    const membraneMat = customPalettePtero ? m.bellyMat : AssetCache.getRhamphorhynchidWingMembraneMaterial();
    const wingTipMat = customPalettePtero ? m.accentMat : AssetCache.getRhamphorhynchidWingTipMaterial();
    const tailBandMat = customPalettePtero ? m.secondaryMat : AssetCache.getRhamphorhynchidTailBandMaterial();
    const tailVaneMat = customPalettePtero ? m.accentMat : AssetCache.getRhamphorhynchidTailVaneMaterial();

    // 1. Compact Charcoal-Black Fuzzy Pycnofiber Torso (pelvis + keeled chest)
    const pelvis = this.makeBone(bones, 'pelvis', root, [0, 0.56, -0.14], [-0.08, 0, 0]);
    this.addBox(pelvis, 0.24, 0.22, 0.28, [0, 0, 0], [0, 0, 0], m.skinMat);
    this.addBox(pelvis, 0.18, 0.08, 0.24, [0, -0.10, 0.01], [0.05, 0, 0], m.bellyMat);

    const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.03, 0.13], [0.05, 0, 0]);
    this.addBox(chest, 0.32, 0.30, 0.42, [0, 0.02, 0.20], [0, 0, 0], m.skinMat);
    // Broad shoulder girdle & keeled sternum
    this.addBox(chest, 0.35, 0.26, 0.22, [0, 0.03, 0.38], [0.06, 0, 0], m.skinMat);
    this.addBox(chest, 0.22, 0.12, 0.38, [0, -0.13, 0.21], [0.06, 0, 0], m.bellyMat);
    // Fuzzy dorsal pycnofiber mantle tufts
    for (let i = 0; i < 3; i++) {
      this.addBox(chest, 0.10, 0.05, 0.12, [0, 0.17, 0.10 + i * 0.13], [-0.14, 0, 0], m.darkMat);
    }

    // 2. Nimble 2-Segment Neck (neck_01, neck_02)
    const neck1 = this.makeBone(bones, 'neck_01', chest, [0, 0.06, 0.45], [-0.22, 0, 0]);
    this.addBox(neck1, 0.16, 0.16, isAllkaruen ? 0.25 : 0.20, [0, 0, isAllkaruen ? 0.11 : 0.09], [0, 0, 0], m.skinMat);
    const neck2 = this.makeBone(bones, 'neck_02', neck1, [0, 0.01, isAllkaruen ? 0.21 : 0.17], [0.22, 0, 0]);
    this.addBox(neck2, 0.14, 0.14, isAllkaruen ? 0.22 : 0.18, [0, 0, isAllkaruen ? 0.10 : 0.08], [0, 0, 0], m.skinMat);

    const isFrogMouth = _species.id === 'anurognathus' || Boolean(_species.traits.frogMouthPterosaur);
    // 3. Head, Crest, Eyes & Short/Broad/Transitional Beak
    const head = this.makeBone(bones, 'head', neck2, [0, 0.03, isAllkaruen ? 0.20 : 0.16], [0.05, 0, 0]);
    this.addBox(
      head,
      isFrogMouth ? 0.28 : isCacibupteryx ? 0.27 : isAllkaruen ? 0.20 : 0.22,
      isCaelestiventus ? 0.26 : isCacibupteryx ? 0.18 : isAllkaruen ? 0.19 : 0.20,
      isFrogMouth ? 0.20 : isCacibupteryx || isAllkaruen ? 0.28 : 0.24,
      [0, 0.02, 0.10],
      [0, 0, 0],
      m.skinMat
    );
    if (isCacibupteryx) {
      // Cacibupteryx caribensis: Signature broad flat skull roof with bronze supraorbital brow ridges!
      this.addBox(head, 0.30, 0.055, 0.28, [0, 0.115, 0.11], [0.03, 0, 0], m.secondaryMat);
      this.addBox(head, 0.24, 0.045, 0.18, [0, 0.12, 0.24], [0.06, 0, 0], m.accentMat);
    } else if (isCaelestiventus) {
      // Caelestiventus hanseni: Deep vaulted dimorphodontid cranial ridge
      this.addBox(head, 0.09, 0.14, 0.26, [0, 0.16, 0.18], [0.08, 0, 0], m.accentMat);
    } else if (isAllkaruen) {
      // Allkaruen koi: Transitional monofenestratan sagittal cranial crest & brow ridges
      this.addBox(head, 0.052, 0.11, 0.32, [0, 0.14, 0.16], [-0.08, 0, 0], m.accentMat);
      this.addBox(head, 0.042, 0.075, 0.18, [0, 0.17, 0.00], [-0.22, 0, 0], m.secondaryMat);
    } else if (!isFrogMouth) {
      for (const side of [-1, 1]) {
        this.addBox(head, 0.042, 0.095, 0.14, [side * 0.106, -0.02, 0.12], [0.04, side * 0.06, 0], m.plateCrestMat);
      }
      this.addBox(head, 0.072, 0.10, 0.15, [0, 0.14, 0.13], [-0.20, 0, 0], m.plateCrestMat);
      this.addBox(head, 0.060, 0.15, 0.17, [0, 0.18, 0.04], [-0.38, 0, 0], m.plateCrestMat);
      this.addBox(head, 0.048, 0.12, 0.18, [0, 0.17, -0.08], [-0.52, 0, 0], m.plateCrestMat);
      this.addBox(head, 0.036, 0.08, 0.12, [0, 0.21, -0.15], [-0.64, 0, 0], m.plateCrestMat);
    }

    // Bright amber-orange eyes (extra large forward dusk eyes on Anurognathus)
    this.addPixelEyes(head, isFrogMouth ? 0.138 : 0.112, 0.042, 0.145, isFrogMouth ? 0.085 : 0.068, m.eyeMat, m.darkMat, m.darkMat);

    // Beak + tiny white pixel teeth
    if (isFrogMouth) {
      this.addBox(head, 0.26, 0.095, 0.12, [0, -0.012, 0.21], [0.04, 0, 0], m.beakMat);
      const jaw = this.makeBone(bones, 'jaw', head, [0, -0.055, 0.12], [0, 0, 0]);
      this.addBox(jaw, 0.24, 0.052, 0.13, [0, -0.01, 0.08], [0, 0, 0], m.beakMat);
    } else if (isAllkaruen) {
      // Allkaruen koi: Elongated monofenestratan pointed rostrum + sharp forward-tilted teeth!
      this.addBox(head, 0.115, 0.105, 0.22, [0, -0.005, 0.30], [0.05, 0, 0], m.beakMat);
      this.addBox(head, 0.082, 0.078, 0.20, [0, -0.018, 0.47], [0.08, 0, 0], m.beakMat);
      this.addBox(head, 0.048, 0.048, 0.10, [0, -0.032, 0.59], [0.11, 0, 0], m.hornMat);
      this.addToothRow(head, 6, 0.036, -0.052, 0.26, 0.54, 0.014, 0.038, true, m.teethMat);

      const jaw = this.makeBone(bones, 'jaw', head, [0, -0.055, 0.14], [0, 0, 0]);
      this.addBox(jaw, 0.105, 0.055, 0.20, [0, -0.01, 0.12], [0, 0, 0], m.beakMat);
      this.addBox(jaw, 0.068, 0.042, 0.22, [0, -0.016, 0.30], [0.02, 0, 0], m.beakMat);
      this.addToothRow(jaw, 5, 0.030, 0.024, 0.14, 0.38, 0.012, 0.032, false, m.teethMat);
    } else if (isCaelestiventus) {
      // Caelestiventus hanseni: Deep dimorphodontid snout, spiky fangs, and signature tall crimson lower-jaw crest keel!
      this.addBox(head, 0.15, 0.18, 0.18, [0, 0.02, 0.26], [0.06, 0, 0], m.beakMat);
      this.addBox(head, 0.11, 0.14, 0.14, [0, -0.01, 0.39], [0.10, 0, 0], m.beakMat);
      this.addToothRow(head, 6, 0.048, -0.072, 0.22, 0.44, 0.018, 0.056, true, m.teethMat);

      const jaw = this.makeBone(bones, 'jaw', head, [0, -0.065, 0.14], [0, 0, 0]);
      this.addBox(jaw, 0.13, 0.075, 0.16, [0, -0.01, 0.08], [0, 0, 0], m.beakMat);
      this.addBox(jaw, 0.085, 0.065, 0.16, [0, -0.018, 0.22], [0.02, 0, 0], m.beakMat);
      // Tall crimson lower-jaw keel crest unique to Caelestiventus!
      this.addBox(jaw, 0.052, 0.16, 0.22, [0, -0.10, 0.19], [0.06, 0, 0], m.accentMat);
      this.addToothRow(jaw, 5, 0.038, 0.030, 0.10, 0.29, 0.016, 0.048, false, m.teethMat);
    } else {
      this.addBox(head, 0.135, 0.115, 0.16, [0, -0.005, 0.26], [0.06, 0, 0], m.beakMat);
      this.addBox(head, 0.092, 0.082, 0.14, [0, -0.018, 0.38], [0.10, 0, 0], m.beakMat);
      this.addBox(head, 0.052, 0.052, 0.09, [0, -0.032, 0.47], [0.14, 0, 0], m.hornMat);
      this.addToothRow(head, 4, 0.042, -0.052, 0.24, 0.43, 0.016, 0.036, true, m.teethMat);

      const jaw = this.makeBone(bones, 'jaw', head, [0, -0.055, 0.14], [0, 0, 0]);
      this.addBox(jaw, 0.12, 0.058, 0.15, [0, -0.01, 0.08], [0, 0, 0], m.beakMat);
      this.addBox(jaw, 0.072, 0.044, 0.16, [0, -0.016, 0.22], [0.02, 0, 0], m.beakMat);
      this.addToothRow(jaw, 3, 0.034, 0.022, 0.12, 0.29, 0.014, 0.030, false, m.teethMat);
    }

    const jawSocket = new THREE.Group();
    jawSocket.name = 'jawCatchSocket';
    jawSocket.position.set(0, -0.03, isFrogMouth ? 0.28 : 0.44);
    head.add(jawSocket);

    // 4. Forward-Curving Wings (charcoal-black arm spars, 3-clawed wing-hands,
    //    pale silvery-white membrane plates & bold black tiger-striped forward-curved outer wingtips!)
    for (const side of [-1, 1] as const) {
      const suffix = side < 0 ? 'L' : 'R';
      const wInner = 0.38;
      const wMid = 0.44;
      const wTip1 = 0.30;
      const wTip2 = 0.26;

      // Segment 1: Charcoal fuzzy humerus spar + silvery-white inner membrane plates
      const wing = this.makeBone(bones, `wing_${suffix}`, chest, [side * 0.16, 0.08, 0.36], [0, -side * 0.18, side * 0.08]);
      this.addBox(wing, wInner, 0.074, 0.082, [side * wInner * 0.5, 0, 0], [0, 0, 0], m.skinMat);
      this.addBox(wing, wInner * 0.96, 0.024, 0.36, [side * wInner * 0.5, -0.01, -0.19], [0, 0, 0], membraneMat);
      this.addBox(wing, wInner * 0.84, 0.022, 0.24, [side * wInner * 0.45, -0.01, -0.44], [0, side * 0.12, 0], membraneMat);

      // Segment 2: Charcoal forearm/metacarpal spar + 3-clawed wing-hand + silvery-white mid membrane
      const wingMid = this.makeBone(bones, `wing_mid_${suffix}`, wing, [side * wInner, 0, 0], [0, side * 0.14, -side * 0.06]);
      this.addBox(wingMid, wMid, 0.062, 0.072, [side * wMid * 0.5, 0, 0], [0, 0, 0], m.skinMat);
      this.addBox(wingMid, wMid * 0.98, 0.022, 0.34, [side * wMid * 0.5, -0.01, -0.18], [0, 0, 0], membraneMat);
      this.addBox(wingMid, wMid * 0.88, 0.020, 0.20, [side * wMid * 0.46, -0.01, -0.40], [0, side * 0.08, 0], membraneMat);

      // 3-clawed tiny wing-hand digits at wrist joint
      for (let c = 0; c < 3; c++) {
        this.addBox(
          wingMid,
          0.024,
          0.026,
          0.105,
          [side * (wMid - 0.02), -0.016 + c * 0.016, 0.075 + c * 0.01],
          [0.24, -side * 0.22, 0],
          m.skinMat
        );
        this.addBox(
          wingMid,
          0.018,
          0.020,
          0.055,
          [side * (wMid - 0.012), -0.026 + c * 0.016, 0.135 + c * 0.01],
          [0.36, -side * 0.24, 0],
          m.clawMat
        );
      }

      // Segment 3: Signature FORWARD-CURVING distal wingtip spar + bold black tiger-striped outer wingtips!
      // Note: ry = -side * angle bends the wingtip spar smoothly FORWARD (+Z) in Three.js!
      const wingTip = this.makeBone(bones, `wing_tip_${suffix}`, wingMid, [side * wMid, 0, 0], [0, -side * 0.28, -side * 0.04]);
      // Inner half of distal wing finger + silvery-white -> tiger-striped membrane
      this.addBox(wingTip, wTip1, 0.048, 0.056, [side * wTip1 * 0.5, 0, 0], [0, 0, 0], m.skinMat);
      this.addBox(wingTip, wTip1 * 0.96, 0.020, 0.28, [side * wTip1 * 0.5, -0.008, -0.15], [0, 0, 0], wingTipMat);

      // Forward-curving distal tip sub-group (extra -side * 0.34 yaw bend forward!)
      const forwardHook = new THREE.Group();
      forwardHook.position.set(side * wTip1, 0, 0);
      forwardHook.rotation.set(0, -side * 0.34, -side * 0.04);
      wingTip.add(forwardHook);
      this.addBox(forwardHook, wTip2, 0.036, 0.042, [side * wTip2 * 0.5, 0, 0], [0, 0, 0], m.skinMat);
      this.addBox(forwardHook, wTip2 * 0.88, 0.018, 0.19, [side * wTip2 * 0.44, -0.006, -0.10], [0, side * 0.16, 0], wingTipMat);
      this.addBox(forwardHook, wTip2 * 0.48, 0.016, 0.10, [side * wTip2 * 0.82, -0.005, -0.05], [0, side * 0.28, 0], wingTipMat);
    }

    // 5. Compact Articulated Hind Legs (feet rest cleanly at Y ≈ 0 for perch_idle)
    const legDims: LegDims = {
      thighW: 0.085, thighH: 0.24, thighD: 0.095,
      shinW: 0.062, shinH: 0.26, shinD: 0.072,
      ankleW: 0.048, ankleH: 0.11, ankleD: 0.056,
      footW: 0.11, footH: 0.036, footD: 0.15,
      clawLen: 0.045,
    };
    for (const side of [-1, 1] as const) {
      this.addDigitigradeHindLeg(bones, pelvis, side, [side * 0.11, -0.04, -0.02], legDims, m.skinMat, m.darkMat, m.clawMat, 'thigh');
    }

    // 6. Flexible 4-Segment Charcoal-Banded Tail (tail_01..tail_04) + Flat Diamond/Oval Red-and-Black Striped Tail Vane
    const tailSegs: [number, number, number][] = [
      [0.090, 0.088, 0.30],
      [0.072, 0.070, 0.30],
      [0.056, 0.054, 0.28],
      [0.044, 0.042, 0.26],
    ];
    const tailPitches = [0.02, 0.01, 0.0, -0.01];
    let currTailParent: THREE.Object3D = pelvis;
    let prevSegLen = 0;
    for (let i = 0; i < 4; i++) {
      const [tw, th, tl] = tailSegs[i];
      const tPos: [number, number, number] = i === 0 ? [0, 0.02, -0.14] : [0, 0, -prevSegLen * 0.90];
      const tBone = this.makeBone(bones, `tail_0${i + 1}`, currTailParent, tPos, [tailPitches[i], 0, 0]);
      this.addBox(tBone, tw, th, tl * 1.06, [0, 0, -tl * 0.48], [0, 0, 0], tailBandMat);
      currTailParent = tBone;
      prevSegLen = tl;
    }

    // Flat diamond/kite rudder tail vane (`tail_fin`) — enlarged kite-tip on Cacibupteryx!
    const kiteScale = isCacibupteryx ? 1.38 : 1.0;
    const tailFin = this.makeBone(bones, 'tail_fin', currTailParent, [0, 0, -prevSegLen * 0.94], [0, 0, 0]);
    this.addBox(tailFin, 0.036, 0.032, 0.24 * kiteScale, [0, 0, -0.11 * kiteScale], [0, 0, 0], m.darkMat);
    // Layered horizontal diamond/kite vane plates (BoxGeometry ONLY)
    this.addBox(tailFin, 0.20 * kiteScale, 0.016, 0.16 * kiteScale, [0, 0.002, -0.12 * kiteScale], [0, 0, 0], tailVaneMat);
    this.addBox(tailFin, 0.14 * kiteScale, 0.014, 0.14 * kiteScale, [0, 0.002, -0.12 * kiteScale], [0, Math.PI * 0.25, 0], isCacibupteryx ? m.skinMat : tailVaneMat);
    this.addBox(tailFin, 0.11 * kiteScale, 0.014, 0.08 * kiteScale, [0, 0.002, -0.22 * kiteScale], [0, 0, 0], tailVaneMat);
  }

  // =========================================================================
  // SEMI-SPRAWLING EARLY PERMIAN LIMB HELPER (BoxGeometry ONLY)
  // =========================================================================
  private static addSprawlingLeg(
    bones: Map<string, RigNode>,
    parent: THREE.Object3D,
    side: -1 | 1,
    hipPos: [number, number, number],
    boneName: string,
    dims: {
      upperLen: number;
      upperThick: number;
      lowerLen: number;
      lowerThick: number;
      footW: number;
      footD: number;
      clawLen: number;
      sprawlRoll: number;
    },
    skinMat: THREE.Material,
    accentMat: THREE.Material,
    clawMat: THREE.Material
  ): void {
    const leg = this.makeBone(bones, boneName, parent, hipPos, [0.06, 0, -side * dims.sprawlRoll]);
    // Muscular socket bridge tucked into torso
    this.addBox(
      leg,
      dims.upperThick * 1.15,
      dims.upperThick * 0.95,
      dims.upperThick * 1.1,
      [-side * dims.upperLen * 0.18, 0, 0],
      [0, 0, 0],
      skinMat
    );
    // Outward-angled humerus / femur
    this.addBox(
      leg,
      dims.upperLen * 1.05,
      dims.upperThick,
      dims.upperThick * 1.04,
      [side * dims.upperLen * 0.45, -0.02, 0],
      [0, 0, 0],
      skinMat
    );
    this.addBox(
      leg,
      dims.upperLen * 0.65,
      dims.upperThick * 0.5,
      dims.upperThick * 0.95,
      [side * dims.upperLen * 0.42, dims.upperThick * 0.24, 0],
      [0, 0, 0],
      accentMat
    );

    // Downward forearm / shin counter-rotated upright
    const lower = new THREE.Group();
    lower.position.set(side * dims.upperLen * 0.88, -0.02, 0);
    lower.rotation.set(0, 0, side * dims.sprawlRoll);
    leg.add(lower);
    this.addBox(
      lower,
      dims.lowerThick,
      dims.lowerLen * 1.08,
      dims.lowerThick * 1.05,
      [0, -dims.lowerLen * 0.48, 0],
      [0, 0, 0],
      skinMat
    );

    // Broad planted 4-toed Permian foot pad + clawed tips
    const foot = new THREE.Group();
    foot.position.set(0, -dims.lowerLen * 0.96, dims.footD * 0.14);
    foot.rotation.set(-0.06, side * 0.18, 0);
    lower.add(foot);
    this.addBox(foot, dims.footW, 0.08, dims.footD * 0.65, [0, -0.03, 0], [0, 0, 0], skinMat);
    for (let t = -1; t <= 1; t++) {
      this.addBox(
        foot,
        dims.footW * 0.25,
        0.07,
        dims.footD * 0.42,
        [t * dims.footW * 0.34, -0.035, dims.footD * 0.42],
        [0, t * 0.22, 0],
        skinMat
      );
      this.addBox(
        foot,
        dims.footW * 0.18,
        0.06,
        dims.clawLen,
        [t * dims.footW * 0.36, -0.04, dims.footD * 0.64 + dims.clawLen * 0.35],
        [0.16, t * 0.22, 0],
        clawMat
      );
    }
  }

  // =========================================================================
  // 11. SAILBACK SYNAPSID & POPOSAURID ARCHOSAUR (Dimetrodon, Edaphosaurus, Sphenacodon, Arizonasaurus)
  // =========================================================================
  private static buildSailbackSynapsid(
    species: Species,
    root: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>,
    sailMat: THREE.MeshStandardMaterial
  ) {
    const isEdapho = species.id === 'edaphosaurus' || Boolean(species.traits.crossbarSpines);
    const isSphenaco = species.id === 'sphenacodon' || Boolean(species.traits.lowJaggedCrest);
    const isArizona = species.id === 'arizonasaurus';

    // Semi-erect Triassic poposaurid archosaur posture on Arizonasaurus vs low sprawling Permian synapsids
    const pelvisY = isArizona ? 0.88 : 0.64;
    const pelvis = this.makeBone(bones, 'pelvis', root, [0, pelvisY, -0.68], [0.02, 0, 0]);
    this.addBox(pelvis, isArizona ? 0.52 : isSphenaco ? 0.54 : 0.62, isSphenaco ? 0.5 : 0.56, 0.64, [0, 0, 0], [0, 0, 0], m.skinMat);
    this.addBox(pelvis, isArizona ? 0.40 : isSphenaco ? 0.42 : 0.48, 0.16, 0.60, [0, -0.24, 0], [0, 0, 0], m.bellyMat);

    // Deep muscular chest + ribcage (wider barrel for Edaphosaurus, narrower agile archosaur chest for Arizonasaurus)
    const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.04, 0.38], [0, 0, 0]);
    const chestW = isEdapho ? 0.88 : isArizona ? 0.56 : isSphenaco ? 0.62 : 0.72;
    const chestH = isEdapho ? 0.76 : isArizona ? 0.60 : isSphenaco ? 0.58 : 0.66;
    this.addBox(chest, chestW * 0.88, chestH * 0.88, 0.56, [0, 0, 0.24], [0, 0, 0], m.skinMat);
    this.addBox(chest, chestW, chestH, 0.92, [0, -0.02, 0.82], [0.02, 0, 0], m.skinMat);
    this.addBox(chest, chestW * 0.76, 0.20, 1.30, [0, -chestH * 0.46, 0.68], [0, 0, 0], m.bellyMat);
    this.addBox(chest, chestW * 0.82, chestH * 0.82, 0.42, [0, 0.02, 1.38], [0.08, 0, 0], m.skinMat);

    // Prominent Dorsal Sail OR Sphenacodon Short Jagged Dorsal Ridge (`sail` bone attached to `chest`)
    const sail = this.makeBone(bones, 'sail', chest, [0, chestH * 0.42, 0.66], [0, 0, 0]);
    const spineCount = 11;
    const spineSpacing = 0.14;
    for (let i = 0; i < spineCount; i++) {
      const t = i / (spineCount - 1); // 0 rear -> 1 front
      const zOff = -0.68 + i * spineSpacing;
      const arch = isArizona ? Math.sin(Math.pow(t, 0.78) * Math.PI) : Math.sin(t * Math.PI);
      const jagged = isSphenaco ? (i % 2 === 0 ? 1.16 : 0.82) : 1.0;
      const spineH = isSphenaco
        ? (0.12 + arch * 0.17) * jagged
        : isArizona
          ? 0.26 + arch * 0.82
          : isEdapho
            ? 0.34 + arch * 0.74
            : 0.32 + arch * 0.94;
      const spinePitch = (t - 0.5) * 0.18;

      // Neural spine rib cube
      this.addBox(
        sail,
        isSphenaco ? 0.05 : 0.042,
        spineH,
        isSphenaco ? 0.065 : 0.045,
        [0, spineH * 0.48, zOff],
        [spinePitch, 0, 0],
        isSphenaco || isArizona ? m.accentMat : m.hornMat
      );

      // Edaphosaurus horizontal tuberculated crossbar knobs along each neural spine
      if (isEdapho && i >= 1 && i <= spineCount - 2) {
        const bars = spineH > 0.85 ? 3 : 2;
        for (let b = 0; b < bars; b++) {
          const by = 0.22 + b * 0.24;
          if (by < spineH * 0.88) {
            this.addBox(sail, 0.13, 0.032, 0.036, [0, by, zOff], [0, 0, 0], m.hornMat);
          }
        }
      }

      // Continuous dorsal membrane panels (tall barred sail on Dimetrodon/Edaphosaurus/Arizonasaurus)
      if (i < spineCount - 1) {
        const nextT = (i + 1) / (spineCount - 1);
        const nextArch = isArizona ? Math.sin(Math.pow(nextT, 0.78) * Math.PI) : Math.sin(nextT * Math.PI);
        const nextBase = isSphenaco
          ? 0.12 + nextArch * 0.17
          : isArizona
            ? 0.26 + nextArch * 0.82
            : isEdapho
              ? 0.34 + nextArch * 0.74
              : 0.32 + nextArch * 0.94;
        const panelH = Math.min(spineH, nextBase) * (isSphenaco ? 0.58 : 0.92);
        this.addBox(
          sail,
          isSphenaco ? 0.032 : 0.022,
          panelH,
          spineSpacing * 1.12,
          [0, panelH * 0.48, zOff + spineSpacing * 0.5],
          [0, 0, 0],
          sailMat
        );
      }
    }

    // Muscular Neck (longer archosaur neck on Arizonasaurus)
    const neckLen = isArizona ? 0.52 : 0.38;
    const neck = this.makeBone(bones, 'neck_01', chest, [0, isArizona ? 0.10 : 0.06, 1.54], [isArizona ? -0.18 : -0.08, 0, 0]);
    this.addBox(neck, isEdapho ? 0.36 : isArizona ? 0.34 : 0.48, isEdapho ? 0.34 : isArizona ? 0.36 : 0.46, neckLen, [0, 0, neckLen * 0.4], [0, 0, 0], m.skinMat);

    // Distinct Skull: Arizonasaurus narrow elongated poposaurid archosaur skull vs Dimetrodon deep fang skull vs Edaphosaurus blunt herbivore head
    const head = this.makeBone(bones, 'head', neck, [0, 0.02, isArizona ? 0.42 : 0.28], [isArizona ? 0.16 : 0.06, 0, 0]);
    if (isEdapho) {
      // Edaphosaurus: tiny blunt rounded-box herbivore skull
      this.addBox(head, 0.26, 0.24, 0.36, [0, 0.02, 0.16], [0.08, 0, 0], m.skinMat);
      this.addBox(head, 0.22, 0.16, 0.22, [0, -0.02, 0.36], [0.16, 0, 0], m.beakMat);
      this.addPixelEyes(head, 0.13, 0.06, 0.18, 0.065, m.eyeMat, m.accentMat, m.darkMat);
      const jaw = this.makeBone(bones, 'jaw', head, [0, -0.07, 0.14], [0, 0, 0]);
      this.addBox(jaw, 0.20, 0.09, 0.36, [0, -0.02, 0.16], [0, 0, 0], m.bellyMat);
    } else if (isArizona) {
      // Arizonasaurus: narrow elongated Triassic poposaurid archosaur skull + curved serrated teeth
      this.addBox(head, 0.30, 0.32, 0.42, [0, 0.03, 0.20], [0, 0, 0], m.skinMat);
      this.addBox(head, 0.22, 0.24, 0.68, [0, 0.0, 0.64], [0.05, 0, 0], m.skinMat);
      this.addBox(head, 0.15, 0.09, 0.60, [0, 0.14, 0.56], [0.06, 0, 0], m.accentMat);
      this.addPixelEyes(head, 0.15, 0.09, 0.24, 0.082, m.eyeMat, m.accentMat, m.darkMat);
      this.addToothRow(head, 6, 0.09, -0.10, 0.32, 0.88, 0.026, 0.075, true, m.teethMat);

      const jaw = this.makeBone(bones, 'jaw', head, [0, -0.10, 0.18], [0.04, 0, 0]);
      this.addBox(jaw, 0.22, 0.12, 0.78, [0, -0.04, 0.38], [0, 0, 0], m.bellyMat);
      this.addToothRow(jaw, 5, 0.075, 0.02, 0.22, 0.70, 0.022, 0.055, false, m.teethMat);
    } else {
      // Dimetrodon / Sphenacodon: deep laterally-compressed predatory synapsid skull + differentiated sabre fangs!
      this.addBox(head, 0.38, 0.44, 0.44, [0, 0.04, 0.20], [0, 0, 0], m.skinMat);
      this.addBox(head, 0.28, 0.36, 0.56, [0, 0.02, 0.58], [0.06, 0, 0], m.skinMat);
      this.addBox(head, 0.20, 0.12, 0.52, [0, 0.21, 0.48], [0.08, 0, 0], m.accentMat);
      this.addPixelEyes(head, 0.19, 0.12, 0.24, 0.085, m.eyeMat, m.accentMat, m.darkMat);

      // Differentiated anterior maxillary fangs + serrated cheek teeth
      for (const side of [-1, 1]) {
        this.addBox(head, 0.042, 0.14, 0.052, [side * 0.11, -0.18, 0.72], [0.08, 0, 0], m.teethMat);
        this.addBox(head, 0.036, 0.11, 0.044, [side * 0.10, -0.16, 0.80], [0.12, 0, 0], m.teethMat);
      }
      this.addToothRow(head, 5, 0.115, -0.13, 0.36, 0.66, 0.032, 0.075, true, m.teethMat);

      const jaw = this.makeBone(bones, 'jaw', head, [0, -0.13, 0.18], [0.04, 0, 0]);
      this.addBox(jaw, 0.30, 0.16, 0.68, [0, -0.05, 0.34], [0, 0, 0], m.bellyMat);
      this.addToothRow(jaw, 5, 0.095, 0.03, 0.22, 0.58, 0.028, 0.062, false, m.teethMat);
    }

    // 4 Limbs: semi-erect archosaur pillar-like stance on Arizonasaurus vs semi-sprawling Permian synapsid limbs
    const limbDims = isArizona
      ? {
          upperLen: 0.24,
          upperThick: 0.18,
          lowerLen: 0.64,
          lowerThick: 0.15,
          footW: 0.24,
          footD: 0.26,
          clawLen: 0.10,
          sprawlRoll: 0.18,
        }
      : {
          upperLen: 0.34,
          upperThick: 0.20,
          lowerLen: 0.46,
          lowerThick: 0.17,
          footW: 0.28,
          footD: 0.28,
          clawLen: 0.11,
          sprawlRoll: 0.52,
        };
    for (const side of [-1, 1] as const) {
      const suf = side < 0 ? 'L' : 'R';
      this.addSprawlingLeg(bones, pelvis, side, [side * (isArizona ? 0.24 : 0.28), -0.06, -0.02], `leg_hind_${suf}`, limbDims, m.skinMat, m.accentMat, m.clawMat);
      this.addSprawlingLeg(bones, chest, side, [side * (chestW * 0.45), -0.12, 1.24], `leg_fore_${suf}`, limbDims, m.skinMat, m.accentMat, m.clawMat);
    }

    // 5-Segment Tail
    this.addTailChain(
      bones,
      pelvis,
      [0, -0.02, -0.28],
      {
        baseW: isArizona ? 0.36 : 0.42,
        baseH: isArizona ? 0.36 : 0.40,
        segLengths: isArizona ? [0.52, 0.50, 0.46, 0.42, 0.38] : [0.48, 0.46, 0.44, 0.40, 0.36],
        pitches: isArizona ? [-0.02, 0.01, 0.02, 0.02, 0.01] : [-0.08, -0.04, 0.02, 0.04, 0.04],
        taper: 0.18,
        dorsalRidge: !isEdapho,
      },
      m.skinMat,
      m.bellyMat,
      m.accentMat,
      m.hornMat
    );
  }

  // =========================================================================
  // 12. GIANT AMPHIBIAN / EARLY REPTILIOMORPH / CHORISTODERE
  //     (Eryops, Seymouria, Diadectes, Eocyclotosaurus, Champsosaurus)
  // =========================================================================
  private static buildGiantAmphibian(
    species: Species,
    root: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ) {
    const isEryops = species.id === 'eryops';
    const isDiadectes = species.id === 'diadectes';
    const isEocyclo = species.id === 'eocyclotosaurus';
    const isKoolasuchus = species.id === 'koolasuchus';
    const isParacyclo = species.id === 'paracyclotosaurus';
    const isChampso = species.id === 'champsosaurus';
    const isAcanthostega = species.id === 'acanthostega' || Boolean(species.traits.acanthostegaPaddle);
    const isEelTetrapod =
      species.id === 'acherontiscus' ||
      species.id === 'adelogyrinus' ||
      Boolean(species.traits.eelTetrapodBody);
    const isAdamanterpeton =
      species.id === 'adamanterpeton' || Boolean(species.traits.cochleosaurWalker);
    const isActiobates =
      species.id === 'actiobates' || Boolean(species.traits.trematopidWalker);
    const isAcroplous =
      species.id === 'acroplous' || Boolean(species.traits.dvinosaurParabolicSkull);
    const isActinodon =
      species.id === 'actinodon' || Boolean(species.traits.eryopidSturdy);
    const isAcerastia =
      species.id === 'acerastia' || Boolean(species.traits.rhytidosteidTriangleSkull);
    const isAbiadisaurus =
      species.id === 'abiadisaurus' || Boolean(species.traits.capitosaurFlatSkull);

    // -------------------------------------------------------------------------
    // LIMBLESS EEL-LIKE CARBONIFEROUS ADELOSPONDYLS (Acherontiscus & Adelogyrinus)
    // -------------------------------------------------------------------------
    if (isEelTetrapod) {
      const pelvis = this.makeBone(bones, 'pelvis', root, [0, 0.22, -0.34], [0, 0, 0]);
      this.addBox(pelvis, 0.16, 0.17, 0.68, [0, 0, 0], [0, 0, 0], m.skinMat);
      this.addBox(pelvis, 0.12, 0.055, 0.64, [0, -0.065, 0], [0, 0, 0], m.bellyMat);
      this.addBox(pelvis, 0.025, 0.06, 0.62, [0, 0.105, 0], [0, 0, 0], m.accentMat);

      const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.01, 0.34], [0, 0, 0]);
      this.addBox(chest, 0.17, 0.17, 0.72, [0, 0, 0.36], [0, 0, 0], m.skinMat);
      this.addBox(chest, 0.13, 0.055, 0.68, [0, -0.065, 0.36], [0, 0, 0], m.bellyMat);
      this.addBox(chest, 0.025, 0.055, 0.66, [0, 0.10, 0.36], [0, 0, 0], m.accentMat);

      const neck = this.makeBone(bones, 'neck_01', chest, [0, 0.01, 0.72], [0, 0, 0]);
      this.addBox(neck, 0.15, 0.14, 0.22, [0, 0, 0.09], [0, 0, 0], m.skinMat);

      const head = this.makeBone(bones, 'head', neck, [0, 0.01, 0.18], [0, 0, 0]);
      this.addBox(head, 0.165, 0.11, 0.24, [0, 0.015, 0.11], [0.03, 0, 0], m.skinMat);
      this.addBox(head, 0.11, 0.08, 0.16, [0, 0.0, 0.25], [0.06, 0, 0], m.accentMat);
      this.addPixelEyes(head, 0.08, 0.04, 0.18, 0.042, m.eyeMat, m.accentMat, m.darkMat);

      const jaw = this.makeBone(bones, 'jaw', head, [0, -0.035, 0.08], [0, 0, 0]);
      this.addBox(jaw, 0.12, 0.042, 0.22, [0, -0.01, 0.11], [0, 0, 0], m.bellyMat);

      let prev: THREE.Object3D = pelvis;
      const tailSegs = [0.50, 0.48, 0.46, 0.42, 0.38];
      for (let i = 0; i < tailSegs.length; i++) {
        const len = tailSegs[i];
        const t = this.makeBone(bones, `tail_0${i + 1}`, prev, [0, 0, i === 0 ? -0.34 : -tailSegs[i - 1]], [0, 0, 0]);
        const w = Math.max(0.035, 0.14 - i * 0.024);
        const h = Math.max(0.06, 0.15 - i * 0.018);
        this.addBox(t, w, h, len, [0, 0, -len * 0.5], [0, 0, 0], i % 2 === 0 ? m.skinMat : m.secondaryMat);
        // Continuous lateral-compressed ribbon tail fin
        this.addBox(t, 0.022, h + 0.09, len * 0.94, [0, 0.02, -len * 0.5], [0, 0, 0], m.accentMat);
        prev = t;
      }
      return;
    }

    const hipH =
      isDiadectes
        ? 0.56
        : isAdamanterpeton || isActiobates
          ? 0.46
          : isActinodon || isEryops
            ? 0.41
            : isAcanthostega || isAcroplous || isAcerastia
              ? 0.30
              : isAbiadisaurus || isEocyclo || isKoolasuchus || isParacyclo
                ? 0.34
                : isChampso
                  ? 0.36
                  : 0.42;
    const bodyW =
      isDiadectes
        ? 0.78
        : isKoolasuchus || isParacyclo || isAbiadisaurus
          ? 0.84
          : isActinodon || isEryops
            ? 0.78
            : isAcerastia || isAcroplous || isEocyclo
              ? 0.72
              : isAdamanterpeton || isChampso
                ? 0.58
                : isAcanthostega || isActiobates
                  ? 0.54
                  : 0.52;
    const bodyH =
      isDiadectes
        ? 0.56
        : isActinodon || isEryops
          ? 0.42
          : isAdamanterpeton
            ? 0.36
            : isEocyclo || isKoolasuchus || isParacyclo || isAbiadisaurus || isAcerastia || isAcroplous
              ? 0.30
              : isAcanthostega
                ? 0.28
                : isChampso
                  ? 0.32
                  : 0.34;

    const pelvis = this.makeBone(bones, 'pelvis', root, [0, hipH, -0.52], [0, 0, 0]);
    this.addBox(pelvis, bodyW * 0.9, bodyH, 0.56, [0, 0, 0], [0, 0, 0], m.skinMat);
    this.addBox(pelvis, bodyW * 0.72, bodyH * 0.32, 0.52, [0, -bodyH * 0.38, 0], [0, 0, 0], m.bellyMat);

    const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.02, 0.34], [0, 0, 0]);
    this.addBox(chest, bodyW, bodyH * 1.06, 0.96, [0, 0, 0.44], [0, 0, 0], m.skinMat);
    this.addBox(chest, bodyW * 0.78, bodyH * 0.32, 0.92, [0, -bodyH * 0.42, 0.44], [0, 0, 0], m.bellyMat);

    if (isAcanthostega || isAcroplous) {
      // Lateral-line sensory flank stripes along Devonian/Permian aquatic amphibians
      for (const side of [-1, 1]) {
        this.addBox(chest, 0.03, 0.045, 0.88, [side * (bodyW * 0.51), 0.04, 0.44], [0, 0, 0], m.accentMat);
      }
    }

    if (isEryops || isActinodon || isDiadectes || isChampso || isKoolasuchus || isParacyclo || isAbiadisaurus || isAdamanterpeton) {
      for (let i = 0; i < 4; i++) {
        this.addBox(chest, 0.12, 0.06, 0.14, [0, bodyH * 0.52, 0.16 + i * 0.24], [0, 0, 0], m.accentMat);
      }
    }

    const neck = this.makeBone(bones, 'neck_01', chest, [0, 0.02, 0.92], [0, 0, 0]);
    this.addBox(neck, bodyW * (isChampso ? 0.68 : 0.78), bodyH * 0.78, isChampso ? 0.36 : 0.28, [0, 0, isChampso ? 0.14 : 0.10], [0, 0, 0], m.skinMat);

    const head = this.makeBone(bones, 'head', neck, [0, 0.02, isChampso ? 0.28 : 0.22], [0, 0, 0]);
    if (isEryops || isActinodon) {
      this.addBox(head, 0.70, 0.25, 0.56, [0, 0.04, 0.24], [0.02, 0, 0], m.skinMat);
      this.addBox(head, 0.60, 0.19, 0.44, [0, 0.01, 0.62], [0.06, 0, 0], m.skinMat);
      this.addBox(head, 0.46, 0.14, 0.24, [0, 0.0, 0.85], [0.10, 0, 0], m.skinMat);
      for (const side of [-1, 1]) {
        this.addBox(head, 0.12, 0.10, 0.14, [side * 0.22, 0.16, 0.28], [0, 0, 0], m.accentMat);
        this.addBox(head, 0.09, 0.07, 0.09, [side * 0.22, 0.19, 0.30], [0, 0, 0], m.eyeMat);
      }
      this.addToothRow(head, 6, 0.23, -0.07, 0.28, 0.84, 0.034, 0.072, true, m.teethMat);
      const jaw = this.makeBone(bones, 'jaw', head, [0, -0.07, 0.16], [0, 0, 0]);
      this.addBox(jaw, 0.62, 0.11, 0.74, [0, -0.03, 0.34], [0, 0, 0], m.bellyMat);
      this.addToothRow(jaw, 5, 0.20, 0.02, 0.22, 0.66, 0.028, 0.055, false, m.teethMat);
    } else if (isAcerastia) {
      // Acerastia: Wide sharply TRIANGULAR flat rhytidosteid wedge skull (NO tabular horns!)
      this.addBox(head, 0.94, 0.15, 0.36, [0, 0.02, 0.16], [0.01, 0, 0], m.skinMat);
      this.addBox(head, 0.64, 0.13, 0.34, [0, 0.01, 0.44], [0.03, 0, 0], m.skinMat);
      this.addBox(head, 0.34, 0.10, 0.26, [0, 0.0, 0.68], [0.05, 0, 0], m.accentMat);
      for (const side of [-1, 1]) {
        this.addBox(head, 0.10, 0.07, 0.11, [side * 0.24, 0.10, 0.32], [0, 0, 0], m.accentMat);
        this.addBox(head, 0.075, 0.055, 0.075, [side * 0.24, 0.125, 0.34], [0, 0, 0], m.eyeMat);
      }
      this.addToothRow(head, 5, 0.22, -0.045, 0.30, 0.72, 0.026, 0.052, true, m.teethMat);
      const jaw = this.makeBone(bones, 'jaw', head, [0, -0.055, 0.12], [0, 0, 0]);
      this.addBox(jaw, 0.80, 0.085, 0.30, [0, -0.02, 0.16], [0, 0, 0], m.bellyMat);
      this.addBox(jaw, 0.50, 0.08, 0.42, [0, -0.02, 0.46], [0, 0, 0], m.bellyMat);
    } else if (isAcanthostega || isAcroplous) {
      // Acanthostega (broad Devonian horseshoe skull) & Acroplous (broad parabolic dvinosaur skull)
      const hw = isAcroplous ? 0.80 : 0.64;
      this.addBox(head, hw, 0.16, 0.42, [0, 0.02, 0.18], [0.02, 0, 0], m.skinMat);
      this.addBox(head, hw * 0.78, 0.13, 0.36, [0, 0.01, 0.46], [0.05, 0, 0], m.skinMat);
      this.addBox(head, hw * 0.52, 0.10, 0.20, [0, 0.0, 0.68], [0.08, 0, 0], m.accentMat);
      for (const side of [-1, 1]) {
        this.addBox(head, 0.10, 0.075, 0.11, [side * (hw * 0.24), 0.11, 0.28], [0, 0, 0], m.accentMat);
        this.addBox(head, 0.075, 0.055, 0.075, [side * (hw * 0.24), 0.13, 0.30], [0, 0, 0], m.eyeMat);
      }
      this.addToothRow(head, 5, hw * 0.26, -0.045, 0.24, 0.68, 0.024, 0.048, true, m.teethMat);
      const jaw = this.makeBone(bones, 'jaw', head, [0, -0.05, 0.12], [0, 0, 0]);
      this.addBox(jaw, hw * 0.78, 0.08, 0.62, [0, -0.02, 0.28], [0, 0, 0], m.bellyMat);
    } else if (isAdamanterpeton || isActiobates) {
      // Adamanterpeton (sculpted croc-like cochleosaur skull) & Actiobates (trematopid keyhole-nostril walker)
      const hw = isAdamanterpeton ? 0.54 : 0.44;
      this.addBox(head, hw, 0.20, 0.42, [0, 0.03, 0.18], [0.02, 0, 0], m.skinMat);
      this.addBox(head, hw * 0.72, 0.16, 0.44, [0, 0.01, 0.52], [0.05, 0, 0], m.skinMat);
      for (const side of [-1, 1]) {
        this.addBox(head, 0.08, 0.05, 0.32, [side * (hw * 0.28), 0.12, 0.34], [0, 0, 0], m.accentMat);
        if (isActiobates) {
          this.addBox(head, 0.06, 0.045, 0.09, [side * (hw * 0.22), 0.08, 0.56], [0, 0, 0], m.darkMat);
        }
      }
      this.addPixelEyes(head, hw * 0.38, 0.10, 0.26, 0.068, m.eyeMat, m.accentMat, m.darkMat);
      this.addToothRow(head, 6, hw * 0.28, -0.055, 0.26, 0.68, 0.025, 0.052, true, m.teethMat);
      const jaw = this.makeBone(bones, 'jaw', head, [0, -0.06, 0.12], [0, 0, 0]);
      this.addBox(jaw, hw * 0.78, 0.09, 0.60, [0, -0.025, 0.28], [0, 0, 0], m.bellyMat);
    } else if (isEocyclo || isKoolasuchus || isParacyclo || isAbiadisaurus) {
      // Koolasuchus / Paracyclotosaurus / Abiadisaurus / Eocyclotosaurus: Broad flat parabolic horseshoe temnospondyl skull!
      const hw = isKoolasuchus ? 0.94 : isAbiadisaurus ? 0.92 : isParacyclo ? 0.88 : 0.78;
      this.addBox(head, hw, 0.18, 0.48, [0, 0.03, 0.20], [0.01, 0, 0], m.skinMat);
      if (isKoolasuchus || isParacyclo || isAbiadisaurus) {
        // Broad swept tabular skull horns at rear cheeks!
        for (const side of [-1, 1]) {
          this.addBox(head, 0.20, 0.15, 0.26, [side * (hw * 0.48), 0.03, 0.04], [0, side * 0.26, 0], m.accentMat);
        }
      }
      this.addBox(head, hw * 0.82, 0.15, 0.46, [0, 0.01, 0.56], [0.03, 0, 0], m.skinMat);
      this.addBox(head, hw * 0.58, 0.12, 0.28, [0, 0.0, 0.82], [0.06, 0, 0], m.skinMat);
      for (const side of [-1, 1]) {
        this.addBox(head, 0.12, 0.08, 0.13, [side * (hw * 0.28), 0.12, 0.32], [0, 0, 0], m.accentMat);
        this.addBox(head, 0.09, 0.06, 0.09, [side * (hw * 0.28), 0.145, 0.34], [0, 0, 0], m.eyeMat);
      }
      this.addToothRow(head, 6, hw * 0.30, -0.055, 0.28, 0.84, 0.032, 0.064, true, m.teethMat);
      const jaw = this.makeBone(bones, 'jaw', head, [0, -0.06, 0.14], [0, 0, 0]);
      this.addBox(jaw, hw * 0.82, 0.10, 0.76, [0, -0.025, 0.36], [0, 0, 0], m.bellyMat);
      this.addToothRow(jaw, 5, hw * 0.26, 0.015, 0.22, 0.68, 0.026, 0.050, false, m.teethMat);
    } else if (isChampso) {
      // Champsosaurus: Heart-shaped expanded rear temporal cranium + very long slender gharial snout!
      this.addBox(head, 0.54, 0.20, 0.34, [0, 0.03, 0.16], [0, 0, 0], m.skinMat);
      for (const side of [-1, 1]) {
        this.addBox(head, 0.14, 0.17, 0.24, [side * 0.22, 0.02, 0.12], [0, side * 0.24, 0], m.accentMat);
      }
      // Slender elongated gharial rostrum
      this.addBox(head, 0.18, 0.12, 0.88, [0, -0.01, 0.70], [0.03, 0, 0], m.skinMat);
      this.addBox(head, 0.12, 0.06, 0.78, [0, 0.05, 0.68], [0.03, 0, 0], m.accentMat);
      this.addPixelEyes(head, 0.16, 0.07, 0.28, 0.065, m.eyeMat, m.accentMat, m.darkMat);
      this.addToothRow(head, 9, 0.068, -0.06, 0.36, 1.06, 0.018, 0.048, true, m.teethMat);

      const jaw = this.makeBone(bones, 'jaw', head, [0, -0.06, 0.12], [0, 0, 0]);
      this.addBox(jaw, 0.44, 0.09, 0.26, [0, -0.02, 0.12], [0, 0, 0], m.bellyMat);
      this.addBox(jaw, 0.15, 0.075, 0.86, [0, -0.02, 0.58], [0, 0, 0], m.bellyMat);
      this.addToothRow(jaw, 8, 0.055, 0.015, 0.26, 0.92, 0.016, 0.040, false, m.teethMat);
    } else if (isDiadectes) {
      // Diadectes: Deep chunky herbivore crushing skull
      this.addBox(head, 0.44, 0.34, 0.46, [0, 0.04, 0.22], [0.06, 0, 0], m.skinMat);
      this.addBox(head, 0.34, 0.24, 0.26, [0, 0.0, 0.48], [0.14, 0, 0], m.beakMat);
      this.addPixelEyes(head, 0.22, 0.09, 0.22, 0.075, m.eyeMat, m.accentMat, m.darkMat);
      const jaw = this.makeBone(bones, 'jaw', head, [0, -0.10, 0.16], [0, 0, 0]);
      this.addBox(jaw, 0.36, 0.14, 0.44, [0, -0.03, 0.20], [0, 0, 0], m.bellyMat);
    } else {
      // Seymouria: Triangular agile reptiliomorph skull
      this.addBox(head, 0.34, 0.20, 0.34, [0, 0.03, 0.16], [0.04, 0, 0], m.skinMat);
      this.addBox(head, 0.24, 0.15, 0.24, [0, 0.01, 0.38], [0.08, 0, 0], m.skinMat);
      this.addPixelEyes(head, 0.17, 0.07, 0.18, 0.062, m.eyeMat, m.accentMat, m.darkMat);
      const jaw = this.makeBone(bones, 'jaw', head, [0, -0.05, 0.12], [0, 0, 0]);
      this.addBox(jaw, 0.28, 0.08, 0.36, [0, -0.02, 0.18], [0, 0, 0], m.bellyMat);
    }

    if (isAcanthostega) {
      // ACANTHOSTEGA GUNNARI: Famous polydactyl 8-toed Devonian webbed paddle limbs!
      for (const side of [-1, 1] as const) {
        const suf = side < 0 ? 'L' : 'R';
        for (const isFore of [true, false]) {
          const bName = isFore ? `leg_fore_${suf}` : `leg_hind_${suf}`;
          const parentB = isFore ? chest : pelvis;
          const anchorZ = isFore ? 0.72 : -0.02;
          const leg = this.makeBone(bones, bName, parentB, [side * (bodyW * 0.45), -0.04, anchorZ], [0, 0, -side * 0.55]);
          this.addBox(leg, 0.14, 0.10, 0.22, [side * 0.11, -0.04, 0], [0, side * 0.25, 0], m.skinMat);
          this.addBox(leg, 0.22, 0.045, 0.22, [side * 0.22, -0.09, 0.08], [0, side * 0.35, 0], m.secondaryMat);
          // 8 fanning polydactyl paddle toes!
          for (let d = 0; d < 8; d++) {
            const fanAng = ((d - 3.5) / 3.5) * 0.75;
            const toeX = side * 0.28 + Math.sin(fanAng) * 0.085;
            const toeZ = 0.18 + Math.cos(fanAng) * 0.065;
            this.addBox(leg, 0.026, 0.026, 0.075, [toeX, -0.10, toeZ], [0, -fanAng * side * 0.5, 0], m.accentMat);
          }
        }
      }
    } else {
      const limbDims = {
        upperLen: isDiadectes ? 0.28 : isAdamanterpeton || isActiobates ? 0.27 : isAcroplous ? 0.16 : 0.26,
        upperThick: isDiadectes ? 0.20 : isActinodon ? 0.18 : isAcroplous ? 0.10 : 0.15,
        lowerLen: isDiadectes ? 0.34 : isEocyclo || isChampso || isAcerastia ? 0.20 : isAcroplous ? 0.14 : 0.24,
        lowerThick: isDiadectes ? 0.17 : isAcroplous ? 0.09 : 0.13,
        footW: isDiadectes ? 0.26 : isAcroplous ? 0.18 : 0.24,
        footD: isDiadectes ? 0.24 : 0.24,
        clawLen: isAcroplous || isAcerastia ? 0.02 : 0.08,
        sprawlRoll: isDiadectes ? 0.42 : isAdamanterpeton || isActiobates ? 0.38 : isAcroplous ? 0.80 : 0.65,
      };
      for (const side of [-1, 1] as const) {
        const suf = side < 0 ? 'L' : 'R';
        this.addSprawlingLeg(bones, pelvis, side, [side * (bodyW * 0.42), -0.04, -0.02], `leg_hind_${suf}`, limbDims, m.skinMat, m.accentMat, m.clawMat);
        this.addSprawlingLeg(bones, chest, side, [side * (bodyW * 0.45), -0.04, 0.72], `leg_fore_${suf}`, limbDims, m.skinMat, m.accentMat, m.clawMat);
      }
    }

    // Thick laterally-flattened swimming/balancing tail (tall dermal fin-ray blades on Acanthostega & Acroplous!)
    const tailGroups = this.addTailChain(
      bones,
      pelvis,
      [0, -0.02, -0.24],
      {
        baseW: isChampso ? 0.26 : isAcanthostega || isAcroplous ? 0.22 : bodyW * 0.52,
        baseH: isChampso || isAcanthostega || isAcroplous ? 0.34 : isEocyclo ? 0.36 : bodyH * 0.85,
        segLengths: isChampso ? [0.42, 0.42, 0.38, 0.36, 0.32] : [0.36, 0.34, 0.32, 0.28, 0.24],
        pitches: [-0.02, 0, 0.02, 0.02, 0],
        taper: 0.22,
        dorsalRidge: isEryops || isActinodon || isEocyclo || isChampso || isAcanthostega || isAcroplous || isAbiadisaurus,
      },
      m.skinMat,
      m.bellyMat,
      m.accentMat,
      m.hornMat
    );
    if (isAcanthostega || isAcroplous) {
      for (let ti = 0; ti < tailGroups.length; ti++) {
        const tg = tailGroups[ti];
        const bladeH = 0.26 - ti * 0.028;
        this.addBox(tg, 0.03, bladeH, 0.28, [0, 0.14 - ti * 0.015, -0.15], [0, 0, 0], m.accentMat);
        this.addBox(tg, 0.03, bladeH * 0.72, 0.26, [0, -0.11 + ti * 0.01, -0.15], [0, 0, 0], m.bellyMat);
      }
    }
  }

  // =========================================================================
  // 13. BOOMERANG-HEADED AMPHIBIAN (Diplocaulus magnicornis)
  // =========================================================================
  private static buildBoomerangAmphibian(
    _species: Species,
    root: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ) {
    // Low flattened aquatic salamander torso
    const pelvis = this.makeBone(bones, 'pelvis', root, [0, 0.18, -0.24], [0, 0, 0]);
    this.addBox(pelvis, 0.34, 0.18, 0.32, [0, 0, 0], [0, 0, 0], m.skinMat);

    const chest = this.makeBone(bones, 'chest', pelvis, [0, 0, 0.18], [0, 0, 0]);
    this.addBox(chest, 0.40, 0.20, 0.46, [0, 0, 0.22], [0, 0, 0], m.skinMat);
    this.addBox(chest, 0.34, 0.07, 0.44, [0, -0.09, 0.22], [0, 0, 0], m.bellyMat);

    const neck = this.makeBone(bones, 'neck_01', chest, [0, 0.01, 0.44], [0, 0, 0]);
    this.addBox(neck, 0.28, 0.16, 0.16, [0, 0, 0.06], [0, 0, 0], m.skinMat);

    // Iconic WIDE Boomerang Tabular Skull (strict stepped BoxGeometry horns sweeping backward!)
    const head = this.makeBone(bones, 'head', neck, [0, 0.01, 0.12], [0, 0, 0]);
    // Central flattened snout & skull table
    this.addBox(head, 0.32, 0.12, 0.26, [0, 0.02, 0.12], [0.04, 0, 0], m.skinMat);
    this.addBox(head, 0.22, 0.09, 0.14, [0, 0.0, 0.26], [0.08, 0, 0], m.skinMat);
    // Swept-back boomerang tabular horns (left & right stepped wing cuboids)
    for (const side of [-1, 1]) {
      this.addBox(head, 0.38, 0.10, 0.20, [side * 0.24, 0.01, 0.06], [0, -side * 0.56, -side * 0.04], m.skinMat);
      this.addBox(head, 0.34, 0.08, 0.14, [side * 0.44, 0.0, -0.08], [0, -side * 0.72, -side * 0.06], m.accentMat);
      this.addBox(head, 0.18, 0.06, 0.09, [side * 0.58, -0.01, -0.22], [0, -side * 0.85, 0], m.hornMat);
      // Upward-facing dorsal eyes
      this.addBox(head, 0.06, 0.045, 0.065, [side * 0.08, 0.085, 0.14], [0, 0, 0], m.eyeMat);
    }
    const jaw = this.makeBone(bones, 'jaw', head, [0, -0.04, 0.08], [0, 0, 0]);
    this.addBox(jaw, 0.22, 0.055, 0.22, [0, -0.01, 0.10], [0, 0, 0], m.bellyMat);

    // Small tucked amphibian paddle limbs
    const paddleDims = {
      upperLen: 0.14,
      upperThick: 0.07,
      lowerLen: 0.12,
      lowerThick: 0.06,
      footW: 0.12,
      footD: 0.14,
      clawLen: 0.02,
      sprawlRoll: 0.78,
    };
    for (const side of [-1, 1] as const) {
      const suf = side < 0 ? 'L' : 'R';
      this.addSprawlingLeg(bones, pelvis, side, [side * 0.16, -0.03, 0], `leg_hind_${suf}`, paddleDims, m.skinMat, m.accentMat, m.clawMat);
      this.addSprawlingLeg(bones, chest, side, [side * 0.18, -0.03, 0.36], `leg_fore_${suf}`, paddleDims, m.skinMat, m.accentMat, m.clawMat);
    }

    // Long laterally flattened undulating paddle tail (tail_01..tail_05)
    this.addTailChain(
      bones,
      pelvis,
      [0, 0, -0.14],
      {
        baseW: 0.14,
        baseH: 0.22,
        segLengths: [0.22, 0.22, 0.20, 0.20, 0.18],
        pitches: [0, 0, 0, 0, 0],
        taper: 0.25,
        dorsalRidge: true,
      },
      m.skinMat,
      m.bellyMat,
      m.accentMat,
      m.hornMat
    );
  }

  // =========================================================================
  // 14. FRESHWATER PERMIAN SHARK (Orthacanthus texensis)
  // =========================================================================
  private static buildFreshwaterShark(
    _species: Species,
    root: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ) {
    // Sleek eel-like chondrichthyan body
    const pelvis = this.makeBone(bones, 'pelvis', root, [0, 0.42, -0.32], [0, 0, 0]);
    this.addBox(pelvis, 0.42, 0.46, 0.72, [0, 0, 0], [0, 0, 0], m.skinMat);
    this.addBox(pelvis, 0.34, 0.14, 0.68, [0, -0.18, 0], [0, 0, 0], m.bellyMat);
    // Tall continuous dorsal ribbon fin over pelvis
    this.addBox(pelvis, 0.05, 0.28, 0.74, [0, 0.32, 0], [0, 0, 0], m.accentMat);

    const chest = this.makeBone(bones, 'chest', pelvis, [0, 0, 0.46], [0, 0, 0]);
    this.addBox(chest, 0.50, 0.52, 0.86, [0, 0, 0.38], [0, 0, 0], m.skinMat);
    this.addBox(chest, 0.40, 0.16, 0.82, [0, -0.20, 0.38], [0, 0, 0], m.bellyMat);
    // Gill-slit dark accent bars behind head
    for (const side of [-1, 1]) {
      for (let g = 0; g < 3; g++) {
        this.addBox(chest, 0.03, 0.24, 0.035, [side * 0.25, -0.02, 0.56 + g * 0.08], [0, 0, 0], m.darkMat);
      }
      // Broad swept pectoral fins
      const pec = this.makeBone(bones, `pectoral_${side < 0 ? 'L' : 'R'}`, chest, [side * 0.24, -0.16, 0.52], [0.06, -side * 0.28, -side * 0.16]);
      this.addBox(pec, 0.48, 0.05, 0.30, [side * 0.22, 0, -0.05], [0, 0, 0], m.skinMat);
      this.addBox(pec, 0.32, 0.04, 0.18, [side * 0.36, 0, -0.12], [0, -side * 0.18, 0], m.accentMat);
    }

    // Continuous dorsal ribbon fin behind occipital spine
    this.addBox(chest, 0.05, 0.24, 0.62, [0, 0.34, 0.26], [0, 0, 0], m.accentMat);

    // Head + Signature Occipital Dorsal Head-Spine + Sub-terminal Shark Jaw
    const head = this.makeBone(bones, 'head', chest, [0, 0.02, 0.84], [0, 0, 0]);
    this.addBox(head, 0.44, 0.38, 0.48, [0, 0.04, 0.22], [0.06, 0, 0], m.skinMat);
    this.addBox(head, 0.34, 0.24, 0.32, [0, 0.03, 0.52], [0.14, 0, 0], m.skinMat);
    this.addPixelEyes(head, 0.22, 0.08, 0.34, 0.085, m.eyeMat, m.darkMat, m.darkMat);

    // Orthacanthus straight cephalic dorsal spine projecting backward from occiput!
    this.addSteppedHorn(head, 0.62, 0.075, [0, 0.22, 0.08], [-1.05, 0, 0], -0.04, m.hornMat, 3);

    this.addToothRow(head, 6, 0.14, -0.11, 0.18, 0.54, 0.028, 0.065, true, m.teethMat);
    const jaw = this.makeBone(bones, 'jaw', head, [0, -0.12, 0.10], [0.05, 0, 0]);
    this.addBox(jaw, 0.36, 0.12, 0.50, [0, -0.03, 0.24], [0, 0, 0], m.bellyMat);
    this.addToothRow(jaw, 5, 0.12, 0.02, 0.14, 0.44, 0.024, 0.052, false, m.teethMat);

    // Long eel-like undulating tail with continuous ribbon fin (tail_01..tail_05)
    const groups = this.addTailChain(
      bones,
      pelvis,
      [0, 0, -0.34],
      {
        baseW: 0.32,
        baseH: 0.40,
        segLengths: [0.44, 0.42, 0.40, 0.38, 0.42],
        pitches: [0, 0, 0, 0, 0],
        taper: 0.20,
      },
      m.skinMat,
      m.bellyMat,
      m.accentMat,
      m.hornMat
    );
    // Dorsal & ventral ribbon fin plates along each tail segment
    for (let i = 0; i < groups.length; i++) {
      const hScale = 1.0 - i * 0.14;
      this.addBox(groups[i], 0.045, 0.24 * hScale, 0.42, [0, 0.24 * hScale, -0.18], [0, 0, 0], m.accentMat);
      if (i >= 2) {
        this.addBox(groups[i], 0.04, 0.16 * hScale, 0.38, [0, -0.18 * hScale, -0.18], [0, 0, 0], m.accentMat);
      }
    }
  }

  // =========================================================================
  // 15. HALGAITO BOLOSAURID MICRO-PARAREPTILE (~0.45m · Cutler Group)
  // =========================================================================
  private static buildParareptileMicro(
    _species: Species,
    root: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ) {
    if (_species.id === 'hylonomus_lyelli') {
      // HYLONOMUS LYELLI (~20cm Late Carboniferous Joggins earliest reptile/amniote):
      // Slender agile lizard-like torso, tapered insectivore snout, splayed digits & long whip tail (1 baked SkinnedMesh, castShadow = false).
      const pelvis = this.makeBone(bones, 'pelvis', root, [0, 0.16, -0.22], [0, 0, 0]);
      this.addBox(pelvis, 0.22, 0.14, 0.28, [0, 0, 0], [0, 0, 0], m.skinMat);
      this.addBox(pelvis, 0.16, 0.05, 0.26, [0, -0.06, 0], [0, 0, 0], m.bellyMat);

      const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.01, 0.18], [0, 0, 0]);
      this.addBox(chest, 0.25, 0.15, 0.44, [0, 0, 0.20], [0, 0, 0], m.skinMat);
      this.addBox(chest, 0.18, 0.05, 0.42, [0, -0.065, 0.20], [0, 0, 0], m.bellyMat);
      for (let i = 0; i < 4; i++) {
        this.addBox(chest, 0.06, 0.025, 0.08, [0, 0.085, 0.04 + i * 0.11], [0, 0, 0], m.accentMat);
      }

      const neck = this.makeBone(bones, 'neck_01', chest, [0, 0.015, 0.41], [0, 0, 0]);
      this.addBox(neck, 0.16, 0.12, 0.14, [0, 0, 0.06], [0, 0, 0], m.skinMat);

      const head = this.makeBone(bones, 'head', neck, [0, 0.015, 0.11], [0.03, 0, 0]);
      this.addBox(head, 0.18, 0.13, 0.20, [0, 0.015, 0.09], [0, 0, 0], m.skinMat);
      this.addBox(head, 0.12, 0.09, 0.15, [0, 0.0, 0.23], [0.06, 0, 0], m.skinMat);
      this.addBox(head, 0.08, 0.04, 0.10, [0, 0.05, 0.20], [0.06, 0, 0], m.accentMat);
      this.addPixelEyes(head, 0.09, 0.035, 0.12, 0.042, m.eyeMat, m.accentMat, m.darkMat);

      const jaw = this.makeBone(bones, 'jaw', head, [0, -0.04, 0.04], [0, 0, 0]);
      this.addBox(jaw, 0.12, 0.045, 0.25, [0, -0.012, 0.13], [0, 0, 0], m.bellyMat);

      const limbDims = {
        upperLen: 0.12,
        upperThick: 0.052,
        lowerLen: 0.13,
        lowerThick: 0.044,
        footW: 0.095,
        footD: 0.11,
        clawLen: 0.03,
        sprawlRoll: 0.72,
      };
      for (const side of [-1, 1] as const) {
        const suf = side < 0 ? 'L' : 'R';
        this.addSprawlingLeg(bones, pelvis, side, [side * 0.11, -0.02, 0], `leg_hind_${suf}`, limbDims, m.skinMat, m.accentMat, m.clawMat);
        this.addSprawlingLeg(bones, chest, side, [side * 0.12, -0.02, 0.34], `leg_fore_${suf}`, limbDims, m.skinMat, m.accentMat, m.clawMat);
      }

      this.addTailChain(
        bones,
        pelvis,
        [0, -0.005, -0.14],
        {
          baseW: 0.11,
          baseH: 0.10,
          segLengths: [0.16, 0.16, 0.15, 0.14, 0.13],
          pitches: [-0.03, 0.01, 0.02, 0.02, 0.01],
          taper: 0.15,
          dorsalRidge: false,
        },
        m.skinMat,
        m.bellyMat,
        m.accentMat,
        m.hornMat
      );
      return;
    }

    if (_species.id === 'clevosaurus_bairdi') {
      // CLEVOSAURUS BAIRDI (~30cm Early Jurassic Fundy Rift Crested Sphenodontid Tuatara Relative)
      const pelvis = this.makeBone(bones, 'pelvis', root, [0, 0.18, -0.22], [0, 0, 0]);
      this.addBox(pelvis, 0.25, 0.16, 0.30, [0, 0, 0], [0, 0, 0], m.skinMat);
      this.addBox(pelvis, 0.18, 0.055, 0.28, [0, -0.07, 0], [0, 0, 0], m.bellyMat);
      this.addBox(pelvis, 0.045, 0.055, 0.07, [0, 0.10, -0.04], [0, 0, 0], m.accentMat);
      this.addBox(pelvis, 0.045, 0.055, 0.07, [0, 0.10, 0.08], [0, 0, 0], m.accentMat);

      const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.01, 0.19], [0, 0, 0]);
      this.addBox(chest, 0.28, 0.18, 0.44, [0, 0, 0.20], [0, 0, 0], m.skinMat);
      this.addBox(chest, 0.20, 0.06, 0.42, [0, -0.075, 0.20], [0, 0, 0], m.bellyMat);
      // Iconic tuatara-style sphenodontid dorsal crest spines
      for (let i = 0; i < 5; i++) {
        this.addBox(chest, 0.042, 0.07 + (i === 2 ? 0.02 : 0), 0.065, [0, 0.125, 0.02 + i * 0.095], [0, 0, 0], m.accentMat);
      }

      const neck = this.makeBone(bones, 'neck_01', chest, [0, 0.02, 0.41], [0, 0, 0]);
      this.addBox(neck, 0.19, 0.15, 0.14, [0, 0, 0.06], [0, 0, 0], m.skinMat);
      this.addBox(neck, 0.042, 0.065, 0.08, [0, 0.105, 0.06], [0, 0, 0], m.accentMat);

      // Wedge-shaped sphenodontid skull with hooked premaxillary beak
      const head = this.makeBone(bones, 'head', neck, [0, 0.02, 0.11], [0.04, 0, 0]);
      this.addBox(head, 0.22, 0.16, 0.22, [0, 0.015, 0.10], [0, 0, 0], m.skinMat);
      this.addBox(head, 0.14, 0.12, 0.13, [0, -0.005, 0.23], [0.14, 0, 0], m.secondaryMat);
      this.addPixelEyes(head, 0.11, 0.04, 0.13, 0.048, m.eyeMat, m.accentMat, m.darkMat);

      const jaw = this.makeBone(bones, 'jaw', head, [0, -0.045, 0.05], [0, 0, 0]);
      this.addBox(jaw, 0.15, 0.055, 0.23, [0, -0.015, 0.11], [0, 0, 0], m.bellyMat);

      const limbDims = {
        upperLen: 0.13,
        upperThick: 0.062,
        lowerLen: 0.14,
        lowerThick: 0.052,
        footW: 0.105,
        footD: 0.115,
        clawLen: 0.032,
        sprawlRoll: 0.66,
      };
      for (const side of [-1, 1] as const) {
        const suf = side < 0 ? 'L' : 'R';
        this.addSprawlingLeg(bones, pelvis, side, [side * 0.12, -0.02, 0], `leg_hind_${suf}`, limbDims, m.skinMat, m.accentMat, m.clawMat);
        this.addSprawlingLeg(bones, chest, side, [side * 0.13, -0.02, 0.34], `leg_fore_${suf}`, limbDims, m.skinMat, m.accentMat, m.clawMat);
      }

      this.addTailChain(
        bones,
        pelvis,
        [0, -0.005, -0.14],
        {
          baseW: 0.12,
          baseH: 0.11,
          segLengths: [0.15, 0.15, 0.14, 0.13, 0.12],
          pitches: [-0.03, 0.01, 0.02, 0.02, 0.01],
          taper: 0.18,
          dorsalRidge: true,
        },
        m.skinMat,
        m.bellyMat,
        m.accentMat,
        m.hornMat
      );
      return;
    }

    // Stocky low early parareptile torso (strict BoxGeometry; NO mammal ears or whiskers)
    const pelvis = this.makeBone(bones, 'pelvis', root, [0, 0.24, -0.24], [0, 0, 0]);
    this.addBox(pelvis, 0.38, 0.24, 0.34, [0, 0, 0], [0, 0, 0], m.skinMat);
    this.addBox(pelvis, 0.30, 0.08, 0.32, [0, -0.11, 0], [0, 0, 0], m.bellyMat);

    const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.01, 0.20], [0, 0, 0]);
    this.addBox(chest, 0.44, 0.28, 0.48, [0, 0, 0.22], [0, 0, 0], m.skinMat);
    this.addBox(chest, 0.34, 0.09, 0.46, [0, -0.12, 0.22], [0, 0, 0], m.bellyMat);
    // Subtle banded dorsal scale ridge along spine
    for (let i = 0; i < 3; i++) {
      this.addBox(chest, 0.10, 0.04, 0.10, [0, 0.15, 0.08 + i * 0.15], [0, 0, 0], m.accentMat);
    }

    const neck = this.makeBone(bones, 'neck_01', chest, [0, 0.02, 0.44], [0, 0, 0]);
    this.addBox(neck, 0.28, 0.20, 0.14, [0, 0, 0.05], [0, 0, 0], m.skinMat);

    // Blunt high-rounded bolosaurid parareptile skull + stout chewing jaw
    const head = this.makeBone(bones, 'head', neck, [0, 0.02, 0.10], [0.04, 0, 0]);
    this.addBox(head, 0.28, 0.21, 0.24, [0, 0.02, 0.11], [0, 0, 0], m.skinMat);
    // Blunt snout tip (no sharp theropod muzzle)
    this.addBox(head, 0.22, 0.16, 0.12, [0, -0.01, 0.24], [0.10, 0, 0], m.skinMat);
    this.addBox(head, 0.14, 0.06, 0.08, [0, 0.08, 0.22], [0.12, 0, 0], m.accentMat);
    this.addPixelEyes(head, 0.14, 0.05, 0.14, 0.058, m.eyeMat, m.accentMat, m.darkMat);

    const jaw = this.makeBone(bones, 'jaw', head, [0, -0.06, 0.06], [0, 0, 0]);
    this.addBox(jaw, 0.20, 0.075, 0.22, [0, -0.02, 0.11], [0, 0, 0], m.bellyMat);

    // Short nimble semi-sprawling legs
    const limbDims = {
      upperLen: 0.14,
      upperThick: 0.085,
      lowerLen: 0.16,
      lowerThick: 0.07,
      footW: 0.12,
      footD: 0.13,
      clawLen: 0.035,
      sprawlRoll: 0.56,
    };
    for (const side of [-1, 1] as const) {
      const suf = side < 0 ? 'L' : 'R';
      this.addSprawlingLeg(bones, pelvis, side, [side * 0.17, -0.03, 0], `leg_hind_${suf}`, limbDims, m.skinMat, m.accentMat, m.clawMat);
      this.addSprawlingLeg(bones, chest, side, [side * 0.19, -0.03, 0.36], `leg_fore_${suf}`, limbDims, m.skinMat, m.accentMat, m.clawMat);
    }

    // Short nimble 5-segment tapering tail (shorter segLengths for compact ~0.45m silhouette)
    this.addTailChain(
      bones,
      pelvis,
      [0, -0.01, -0.16],
      {
        baseW: 0.16,
        baseH: 0.15,
        segLengths: [0.12, 0.11, 0.10, 0.09, 0.08],
        pitches: [-0.04, 0.01, 0.03, 0.03, 0.02],
        taper: 0.22,
        dorsalRidge: false,
      },
      m.skinMat,
      m.bellyMat,
      m.accentMat,
      m.hornMat
    );
  }

  // =========================================================================
  // 16. CORDUALADENSA ACORNI PREHISTORIC DRAGONFLY (~0.18m · Dinosaur Park)
  // =========================================================================
  private static buildPrehistoricInsect(
    species: Species,
    root: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ) {
    const wingMat = AssetCache.getDragonflyWingMaterial();

    if (species.id === 'koonwarra_pollinators') {
      // KOONWARRA / WINTON CRETACEOUS POLLINATOR & FOREST INSECT DIORAMA RIG
      // Showcases early angiosperm co-evolution: creamy Magnolia blossom + fern sprig with
      // hovering golden primitive bee, cream-gold primitive butterfly/moth, teal damselfly & bronze forest beetle!
      const petalMat = AssetCache.getPixelPaintMaterial('#f6ecd6', 0.58, 0.02);
      const stamenMat = AssetCache.getPixelPaintMaterial('#e2a93b', 0.65, 0.04);
      const fernMat = AssetCache.getPixelPaintMaterial('#3f6b32', 0.84, 0.02);
      const beeGoldMat = AssetCache.getPixelPaintMaterial('#e6a825', 0.52, 0.08);
      const beeDarkMat = AssetCache.getPixelPaintMaterial('#241c14', 0.45, 0.14);
      const mothWingMat = AssetCache.getPixelPaintMaterial('#f2d79c', 0.62, 0.04);
      const beetleMat = AssetCache.getPixelPaintMaterial('#2f6e52', 0.28, 0.48);

      const base = this.makeBone(bones, 'pelvis', root, [0, 0.10, 0], [0, 0, 0]);
      // Woody stem + Cladophlebis fern sprig
      this.addBox(base, 0.05, 0.20, 0.05, [0, 0.02, -0.02], [0.06, 0, 0], fernMat);
      this.addBox(base, 0.34, 0.022, 0.12, [-0.14, 0.04, 0.02], [0.12, 0.3, 0.18], fernMat);
      this.addBox(base, 0.32, 0.022, 0.11, [0.14, 0.05, -0.04], [-0.1, -0.35, -0.16], fernMat);
      // Creamy early Cretaceous Magnolia blossom (6 cupped Blockbench petals + golden central stamen cone)
      for (let p = 0; p < 6; p++) {
        const ang = (p / 6) * Math.PI * 2;
        this.addBox(
          base,
          0.11,
          0.028,
          0.19,
          [Math.sin(ang) * 0.11, 0.13, Math.cos(ang) * 0.11 - 0.02],
          [-0.32 * Math.cos(ang), ang, 0.32 * Math.sin(ang)],
          petalMat
        );
      }
      this.addBox(base, 0.075, 0.09, 0.075, [0, 0.16, -0.02], [0, 0.4, 0], stamenMat);

      // Bronze-emerald Cretaceous Forest Beetle resting on fern leaf
      this.addBox(base, 0.068, 0.042, 0.095, [-0.16, 0.085, 0.03], [0, 0.52, 0], beetleMat);
      this.addBox(base, 0.046, 0.032, 0.042, [-0.135, 0.082, 0.082], [0, 0.52, 0], beeDarkMat);

      // Hovering Primitive Cretaceous Bee (chest + striped abdomen + animated translucent forewings)
      const chest = this.makeBone(bones, 'chest', root, [0.02, 0.38, 0.06], [0.14, -0.25, 0]);
      this.addBox(chest, 0.095, 0.085, 0.11, [0, 0, 0], [0, 0, 0], beeGoldMat);
      this.addBox(chest, 0.082, 0.072, 0.075, [0, -0.005, 0.085], [0, 0, 0], beeDarkMat);
      this.addBox(chest, 0.025, 0.045, 0.045, [-0.046, 0.006, 0.092], [0, 0, 0], m.eyeMat);
      this.addBox(chest, 0.025, 0.045, 0.045, [0.046, 0.006, 0.092], [0, 0, 0], m.eyeMat);
      // Striped primitive bee abdomen (tail_01..tail_02)
      const t1 = this.makeBone(bones, 'tail_01', chest, [0, -0.015, -0.06], [-0.18, 0, 0]);
      this.addBox(t1, 0.105, 0.092, 0.065, [0, 0, -0.035], [0, 0, 0], beeDarkMat);
      this.addBox(t1, 0.108, 0.094, 0.055, [0, 0, -0.092], [0, 0, 0], beeGoldMat);
      const t2 = this.makeBone(bones, 'tail_02', t1, [0, -0.005, -0.12], [-0.12, 0, 0]);
      this.addBox(t2, 0.085, 0.075, 0.065, [0, 0, -0.035], [0, 0, 0], beeDarkMat);
      this.addBox(t2, 0.062, 0.055, 0.045, [0, 0, -0.082], [0, 0, 0], beeGoldMat);

      for (const side of [-1, 1] as const) {
        const suf = side < 0 ? 'L' : 'R';
        const wingF = this.makeBone(bones, `wing_F${suf}`, chest, [side * 0.048, 0.048, 0.01], [0, -side * 0.12, 0]);
        this.addBox(wingF, 0.24, 0.008, 0.095, [side * 0.12, 0, -0.02], [0, 0, 0], wingMat);
      }

      // Broad-winged Cretaceous Butterfly / Moth flitting on opposite petal (uses wing_HL / wing_HR!)
      const mothBody = this.makeBone(bones, 'head', chest, [-0.22, -0.05, -0.16], [0.18, 0.55, 0]);
      this.addBox(mothBody, 0.042, 0.042, 0.14, [0, 0, 0], [0, 0, 0], beeDarkMat);
      for (const side of [-1, 1] as const) {
        const suf = side < 0 ? 'L' : 'R';
        const wingH = this.makeBone(bones, `wing_H${suf}`, mothBody, [side * 0.024, 0.02, 0.01], [0, 0, 0]);
        this.addBox(wingH, 0.19, 0.008, 0.15, [side * 0.095, 0, 0.02], [0, 0, 0], mothWingMat);
        this.addBox(wingH, 0.14, 0.009, 0.10, [side * 0.075, 0.002, -0.075], [0, 0, 0], beeGoldMat);
      }

      // Shimmering Teal-Cyan Koonwarra Damselfly hovering high behind the blossom
      const t3 = this.makeBone(bones, 'tail_03', base, [0.22, 0.36, -0.16], [0.06, -0.85, 0]);
      this.addBox(t3, 0.042, 0.038, 0.09, [0, 0, 0.02], [0, 0, 0], m.secondaryMat);
      this.addBox(t3, 0.022, 0.022, 0.22, [0, 0, -0.13], [0, 0, 0], m.secondaryMat);
      this.addBox(t3, 0.24, 0.006, 0.052, [0, 0.022, 0.01], [0, 0, 0], wingMat);
      return;
    }

    // Iridescent teal-blue thorax (chest root)
    const chest = this.makeBone(bones, 'chest', root, [0, 0.34, 0.06], [0, 0, 0]);
    this.addBox(chest, 0.16, 0.16, 0.24, [0, 0, 0], [0, 0, 0], m.skinMat);
    this.addBox(chest, 0.12, 0.05, 0.20, [0, 0.09, 0], [0, 0, 0], m.darkMat);

    // Wide compound-eyed dragonfly head
    const head = this.makeBone(bones, 'head', chest, [0, 0.02, 0.15], [0, 0, 0]);
    this.addBox(head, 0.18, 0.14, 0.11, [0, 0, 0.04], [0, 0, 0], m.skinMat);
    for (const side of [-1, 1]) {
      this.addBox(head, 0.075, 0.13, 0.11, [side * 0.095, 0.01, 0.045], [0, 0, 0], m.eyeMat);
    }

    // 6 slender tucked insect legs under thorax
    for (const side of [-1, 1]) {
      for (let l = 0; l < 3; l++) {
        this.addBox(
          chest,
          0.02,
          0.11,
          0.022,
          [side * 0.075, -0.09, 0.07 - l * 0.065],
          [0.36, 0, side * 0.26],
          m.darkMat
        );
      }
    }

    // 4 translucent dark-veined BoxGeometry wing plates (forewings & hindwings)
    for (const side of [-1, 1] as const) {
      const suf = side < 0 ? 'L' : 'R';
      const wingF = this.makeBone(bones, `wing_F${suf}`, chest, [side * 0.075, 0.075, 0.05], [0, -side * 0.08, 0]);
      this.addBox(wingF, 0.62, 0.012, 0.16, [side * 0.31, 0, -0.02], [0, 0, 0], wingMat);

      const wingH = this.makeBone(bones, `wing_H${suf}`, chest, [side * 0.075, 0.065, -0.06], [0, side * 0.14, 0]);
      this.addBox(wingH, 0.56, 0.012, 0.19, [side * 0.28, 0, -0.03], [0, 0, 0], wingMat);
    }

    // Slender segmented iridescent teal-blue abdomen (tail_01..tail_03)
    const seg1 = this.makeBone(bones, 'tail_01', chest, [0, 0.0, -0.12], [-0.04, 0, 0]);
    this.addBox(seg1, 0.075, 0.075, 0.22, [0, 0, -0.10], [0, 0, 0], m.skinMat);
    this.addBox(seg1, 0.08, 0.08, 0.04, [0, 0, -0.19], [0, 0, 0], m.darkMat);

    const seg2 = this.makeBone(bones, 'tail_02', seg1, [0, 0, -0.20], [0.02, 0, 0]);
    this.addBox(seg2, 0.065, 0.065, 0.24, [0, 0, -0.11], [0, 0, 0], m.skinMat);
    this.addBox(seg2, 0.07, 0.07, 0.04, [0, 0, -0.21], [0, 0, 0], m.darkMat);

    const seg3 = this.makeBone(bones, 'tail_03', seg2, [0, 0, -0.22], [0.04, 0, 0]);
    this.addBox(seg3, 0.055, 0.055, 0.22, [0, 0, -0.10], [0, 0, 0], m.accentMat);

    // Distinct lacewing eyespot wings for Oregramma illecebrosa & broad fossil stonefly/bug morphology for Duncanovelia extensa
    if (species.id === 'oregramma_illecebrosa') {
      const spotOuterMat = AssetCache.getPixelPaintMaterial('#1e1612', 0.45, 0.06);
      const spotRingMat = AssetCache.getPixelPaintMaterial('#d98a2b', 0.50, 0.05);
      for (const side of [-1, 1] as const) {
        const suf = side < 0 ? 'L' : 'R';
        const wF = bones.get(`wing_F${suf}`);
        const wH = bones.get(`wing_H${suf}`);
        if (wF) {
          this.addBox(wF.group, 0.16, 0.016, 0.14, [side * 0.34, 0.003, -0.02], [0, 0, 0], spotRingMat);
          this.addBox(wF.group, 0.08, 0.019, 0.08, [side * 0.34, 0.005, -0.02], [0, 0, 0], spotOuterMat);
        }
        if (wH) {
          this.addBox(wH.group, 0.14, 0.016, 0.13, [side * 0.30, 0.003, -0.03], [0, 0, 0], spotRingMat);
          this.addBox(wH.group, 0.07, 0.019, 0.07, [side * 0.30, 0.005, -0.03], [0, 0, 0], spotOuterMat);
        }
      }
    } else if (species.id === 'duncanovelia_extensa') {
      this.addBox(head, 0.018, 0.018, 0.22, [-0.04, 0.04, 0.14], [-0.25, 0.35, 0], m.darkMat);
      this.addBox(head, 0.018, 0.018, 0.22, [0.04, 0.04, 0.14], [-0.25, -0.35, 0], m.darkMat);
    }
  }

  // =========================================================================
  // 16B. PREHISTORIC ARACHNIDS (Scorpions & Spiders — 1 Shared Lightweight Rig)
  // =========================================================================
  private static buildPrehistoricArachnid(
    species: Species,
    root: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ) {
    const isScorpion =
      species.id === 'pulmonoscorpius_kirktonensis' || species.id === 'protoischnurus_axelrodorum';
    const isWhipSpider = species.id === 'chimerarachne_yingi';

    if (isScorpion) {
      // Scorpion mesosoma/pelvis + prosoma carapace + large pincers + curled venomous stinger tail
      const pelvis = this.makeBone(bones, 'pelvis', root, [0, 0.13, -0.04], [0, 0, 0]);
      this.addBox(pelvis, 0.26, 0.11, 0.38, [0, 0, 0], [0, 0, 0], m.skinMat);
      // Segmented dorsal tergite ridges
      for (let r = 0; r < 4; r++) {
        this.addBox(pelvis, 0.275, 0.025, 0.06, [0, 0.055, 0.12 - r * 0.085], [0, 0, 0], m.darkMat);
      }

      const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.01, 0.21], [0, 0, 0]);
      this.addBox(chest, 0.22, 0.10, 0.18, [0, 0, 0.05], [0, 0, 0], m.skinMat);
      const head = this.makeBone(bones, 'head', chest, [0, 0.02, 0.12], [0, 0, 0]);
      this.addBox(head, 0.12, 0.07, 0.09, [0, 0, 0.03], [0, 0, 0], m.darkMat);
      this.addBox(head, 0.032, 0.032, 0.032, [-0.036, 0.038, 0.03], [0, 0, 0], m.eyeMat);
      this.addBox(head, 0.032, 0.032, 0.032, [0.036, 0.038, 0.03], [0, 0, 0], m.eyeMat);

      // Articulated pedipalp arms & chela pincer claws (arm_L / arm_R)
      for (const side of [-1, 1] as const) {
        const suf = side < 0 ? 'L' : 'R';
        const arm = this.makeBone(bones, `arm_${suf}`, chest, [side * 0.12, 0, 0.11], [0, side * 0.35, 0]);
        this.addBox(arm, 0.065, 0.055, 0.18, [side * 0.05, 0, 0.08], [0, -side * 0.22, 0], m.accentMat);
        // Chela claw palm + twin pincer fingers
        this.addBox(arm, 0.11, 0.08, 0.16, [side * 0.02, 0.01, 0.23], [0, -side * 0.55, 0], m.skinMat);
        this.addBox(arm, 0.038, 0.042, 0.12, [-side * 0.02, 0.01, 0.33], [0, -side * 0.45, 0], m.clawMat);
        this.addBox(arm, 0.032, 0.036, 0.11, [side * 0.03, 0.01, 0.32], [0, -side * 0.35, 0], m.clawMat);
      }

      // 4 pairs of splayed articulated scorpion legs (`leg_0_L..3_L`, `leg_0_R..3_R`)
      for (const side of [-1, 1] as const) {
        const suf = side < 0 ? 'L' : 'R';
        for (let l = 0; l < 4; l++) {
          const zOff = 0.14 - l * 0.095;
          const leg = this.makeBone(
            bones,
            `leg_${l}_${suf}`,
            pelvis,
            [side * 0.12, -0.02, zOff],
            [0, side * (0.28 - l * 0.18), 0]
          );
          this.addBox(leg, 0.20, 0.034, 0.034, [side * 0.09, 0.02, 0], [0, 0, side * 0.34], m.accentMat);
          this.addBox(leg, 0.032, 0.15, 0.032, [side * 0.18, -0.05, 0], [0, 0, -side * 0.22], m.darkMat);
        }
      }

      // Overhead curled metasoma tail + venomous telson stinger (`tail_01..tail_04`)
      const t1 = this.makeBone(bones, 'tail_01', pelvis, [0, 0.02, -0.19], [0.58, 0, 0]);
      this.addBox(t1, 0.11, 0.09, 0.16, [0, 0, -0.07], [0, 0, 0], m.skinMat);
      const t2 = this.makeBone(bones, 'tail_02', t1, [0, 0, -0.15], [0.72, 0, 0]);
      this.addBox(t2, 0.095, 0.08, 0.16, [0, 0, -0.07], [0, 0, 0], m.accentMat);
      const t3 = this.makeBone(bones, 'tail_03', t2, [0, 0, -0.15], [0.78, 0, 0]);
      this.addBox(t3, 0.085, 0.075, 0.15, [0, 0, -0.07], [0, 0, 0], m.skinMat);
      const t4 = this.makeBone(bones, 'tail_04', t3, [0, 0, -0.14], [0.68, 0, 0]);
      // Bulbous venom vesicle + curved dark aculeus barb
      this.addBox(t4, 0.095, 0.095, 0.11, [0, 0, -0.05], [0, 0, 0], m.accentMat);
      this.addBox(t4, 0.032, 0.032, 0.12, [0, -0.02, -0.14], [0.45, 0, 0], m.clawMat);
      return;
    }

    // Spider (Mongolarachne orb-weaver or Chimerarachne tailed Cretaceous spider)
    const pelvis = this.makeBone(bones, 'pelvis', root, [0, 0.14, -0.08], [0, 0, 0]);
    this.addBox(pelvis, 0.24, 0.19, 0.28, [0, 0.02, 0], [0, 0, 0], m.skinMat);
    this.addBox(pelvis, 0.17, 0.04, 0.20, [0, 0.11, 0], [0, 0, 0], m.accentMat);
    // Spinnerets
    this.addBox(pelvis, 0.04, 0.04, 0.06, [-0.04, -0.04, -0.15], [0, 0, 0], m.darkMat);
    this.addBox(pelvis, 0.04, 0.04, 0.06, [0.04, -0.04, -0.15], [0, 0, 0], m.darkMat);

    if (isWhipSpider) {
      // Chimerarachne's distinctive segmented whip-like posterior flagellum!
      const t1 = this.makeBone(bones, 'tail_01', pelvis, [0, 0.01, -0.15], [0.16, 0, 0]);
      this.addBox(t1, 0.025, 0.025, 0.18, [0, 0, -0.09], [0, 0, 0], m.darkMat);
      const t2 = this.makeBone(bones, 'tail_02', t1, [0, 0, -0.18], [0.12, 0, 0]);
      this.addBox(t2, 0.018, 0.018, 0.18, [0, 0, -0.09], [0, 0, 0], m.accentMat);
    }

    const chest = this.makeBone(bones, 'chest', pelvis, [0, -0.02, 0.16], [0, 0, 0]);
    this.addBox(chest, 0.16, 0.11, 0.16, [0, 0, 0.06], [0, 0, 0], m.darkMat);
    const head = this.makeBone(bones, 'head', chest, [0, 0.01, 0.13], [0, 0, 0]);
    this.addBox(head, 0.10, 0.075, 0.08, [0, 0, 0.02], [0, 0, 0], m.darkMat);
    this.addBox(head, 0.032, 0.032, 0.025, [-0.028, 0.022, 0.055], [0, 0, 0], m.eyeMat);
    this.addBox(head, 0.032, 0.032, 0.025, [0.028, 0.022, 0.055], [0, 0, 0], m.eyeMat);
    // Short sensory pedipalps (`arm_L` / `arm_R`)
    for (const side of [-1, 1] as const) {
      const suf = side < 0 ? 'L' : 'R';
      const arm = this.makeBone(bones, `arm_${suf}`, head, [side * 0.065, -0.02, 0.03], [0.22, side * 0.18, 0]);
      this.addBox(arm, 0.032, 0.032, 0.12, [0, 0, 0.06], [0, 0, 0], m.accentMat);
    }

    // 4 pairs of long splayed arachnid legs (`leg_0_L..3_L`, `leg_0_R..3_R`)
    const legReach = species.id === 'mongolarachne_jurassica' ? 0.34 : 0.22;
    for (const side of [-1, 1] as const) {
      const suf = side < 0 ? 'L' : 'R';
      for (let l = 0; l < 4; l++) {
        const angleY = side * (0.62 - l * 0.42);
        const leg = this.makeBone(bones, `leg_${l}_${suf}`, chest, [side * 0.08, -0.02, 0.09 - l * 0.045], [0, angleY, 0]);
        this.addBox(leg, legReach, 0.024, 0.024, [side * (legReach * 0.5), 0.05, 0], [0, 0, side * 0.42], m.darkMat);
        this.addBox(
          leg,
          0.022,
          legReach * 0.72,
          0.022,
          [side * (legReach * 0.96), -0.04, 0],
          [0, 0, -side * 0.18],
          m.accentMat
        );
      }
    }
  }

  // =========================================================================
  // 17. PACHYCEPHALOSAUR (Acrotholus audeti · ~1.8m · Milk River Formation)
  //     Strict BoxGeometry: thick stepped solid bone dome + squamosal spike rim
  // =========================================================================
  private static buildPachycephalosaur(
    _species: Species,
    root: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ) {
    // Nimble bipedal pelvis
    const pelvis = this.makeBone(bones, 'pelvis', root, [0, 1.04, -0.26], [0.06, 0, 0]);
    this.addBox(pelvis, 0.62, 0.60, 0.68, [0, 0.02, 0], [0, 0, 0], m.skinMat);
    this.addBox(pelvis, 0.46, 0.16, 0.62, [0, -0.26, 0], [0, 0, 0], m.bellyMat);
    this.addBox(pelvis, 0.18, 0.14, 0.56, [0, 0.36, 0], [0, 0, 0], m.accentMat);

    // Compact forward-pitched bipedal torso
    const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.04, 0.36], [0.12, 0, 0]);
    this.addBox(chest, 0.58, 0.58, 0.44, [0, 0.0, 0.16], [0, 0, 0], m.skinMat);
    this.addBox(chest, 0.66, 0.64, 0.54, [0, -0.02, 0.52], [0.06, 0, 0], m.skinMat);
    this.addBox(chest, 0.48, 0.18, 0.78, [0, -0.32, 0.44], [0.04, 0, 0], m.bellyMat);
    for (let i = 0; i < 4; i++) {
      this.addBox(chest, 0.14, 0.10, 0.16, [0, 0.32, 0.12 + i * 0.22], [0, 0, 0], m.accentMat);
    }

    // 3-segment curved neck poised for horizontal ramming alignment
    const n1 = this.makeBone(bones, 'neck_01', chest, [0, 0.04, 0.80], [-0.34, 0, 0]);
    this.addBox(n1, 0.36, 0.38, 0.32, [0, 0, 0.12], [0, 0, 0], m.skinMat);

    const n2 = this.makeBone(bones, 'neck_02', n1, [0, 0.02, 0.24], [-0.14, 0, 0]);
    this.addBox(n2, 0.30, 0.32, 0.28, [0, 0, 0.10], [0, 0, 0], m.skinMat);

    const n3 = this.makeBone(bones, 'neck_03', n2, [0, 0.02, 0.20], [0.34, 0, 0]);
    this.addBox(n3, 0.28, 0.28, 0.24, [0, 0, 0.08], [0, 0, 0], m.skinMat);

    // Acrotholus Skull: Thick Stepped Solid Bone Dome + Squamosal Osteoderm Spike Ring!
    const head = this.makeBone(bones, 'head', n3, [0, 0.04, 0.16], [0.14, 0, 0]);
    // Braincase & cheeks
    this.addBox(head, 0.46, 0.34, 0.48, [0, 0.0, 0.22], [0, 0, 0], m.skinMat);
    // 3-tier stepped high bone dome (`m.plateCrestMat`) rooted deeply into cranium
    this.addBox(head, 0.44, 0.16, 0.44, [0, 0.20, 0.24], [0.06, 0, 0], m.plateCrestMat);
    this.addBox(head, 0.36, 0.14, 0.36, [0, 0.31, 0.23], [0.04, 0, 0], m.plateCrestMat);
    this.addBox(head, 0.26, 0.10, 0.24, [0, 0.40, 0.22], [0.02, 0, 0], m.plateCrestMat);
    // Squamosal & parietal osteoderm hornlet spikes ringing the back/sides of the dome
    for (const side of [-1, 1]) {
      this.addBox(head, 0.09, 0.10, 0.14, [side * 0.21, 0.14, -0.02], [0.35, side * 0.28, 0], m.hornMat);
      this.addBox(head, 0.08, 0.09, 0.12, [side * 0.25, 0.08, 0.08], [0.18, side * 0.48, -side * 0.18], m.hornMat);
      this.addBox(head, 0.08, 0.08, 0.11, [side * 0.10, 0.17, -0.04], [0.42, side * 0.12, 0], m.hornMat);
    }
    // Short snout + keratin beak
    this.addBox(head, 0.28, 0.24, 0.30, [0, -0.04, 0.50], [0.22, 0, 0], m.skinMat);
    this.addBox(head, 0.22, 0.15, 0.16, [0, -0.10, 0.66], [0.26, 0, 0], m.beakMat);
    // Small nasal hornlet nodes
    this.addBox(head, 0.12, 0.08, 0.14, [0, 0.08, 0.50], [0.24, 0, 0], m.hornMat);

    this.addPixelEyes(head, 0.22, 0.04, 0.30, 0.085, m.eyeMat, m.accentMat, m.darkMat);

    const jaw = this.makeBone(bones, 'jaw', head, [0, -0.14, 0.16], [0, 0, 0]);
    this.addBox(jaw, 0.24, 0.11, 0.42, [0, -0.03, 0.22], [0, 0, 0], m.bellyMat);

    // Short 3-fingered agile grasping forearms
    for (const side of [-1, 1] as const) {
      const suf = side < 0 ? 'L' : 'R';
      const arm = this.makeBone(bones, `arm_${suf}`, chest, [side * 0.31, -0.14, 0.68], [0.44, 0, side * 0.1]);
      this.addBox(arm, 0.10, 0.24, 0.11, [0, -0.11, 0], [0, 0, 0], m.skinMat);
      const forearm = new THREE.Group();
      forearm.position.set(0, -0.21, 0);
      forearm.rotation.x = -0.82;
      arm.add(forearm);
      this.addBox(forearm, 0.085, 0.22, 0.09, [0, -0.10, 0], [0, 0, 0], m.skinMat);
      for (let f = 0; f < 3; f++) {
        const fx = (f - 1) * 0.032;
        this.addBox(forearm, 0.028, 0.075, 0.035, [fx, -0.22, 0.02], [0.35, 0, 0], m.clawMat);
      }
    }

    // Agile 4-Segment Digitigrade Hind Legs
    const legDims: LegDims = {
      thighW: 0.26, thighH: 0.54, thighD: 0.36,
      shinW: 0.16, shinH: 0.48, shinD: 0.20,
      ankleW: 0.12, ankleH: 0.30, ankleD: 0.14,
      footW: 0.26, footH: 0.10, footD: 0.34,
      clawLen: 0.10,
      hasDewclaw: false,
    };
    for (const side of [-1, 1] as const) {
      this.addDigitigradeHindLeg(bones, pelvis, side, [side * 0.31, -0.04, -0.02], legDims, m.skinMat, m.accentMat, m.clawMat, 'thigh');
    }

    // Stiffened 5-Segment Horizontal Counterbalancing Tail
    this.addTailChain(
      bones,
      pelvis,
      [0, 0.08, -0.32],
      {
        baseW: 0.36,
        baseH: 0.34,
        segLengths: [0.44, 0.42, 0.40, 0.36, 0.32],
        pitches: [-0.02, 0.01, 0.02, 0.01, 0.0],
        taper: 0.18,
        dorsalRidge: true,
      },
      m.skinMat,
      m.bellyMat,
      m.accentMat,
      m.hornMat
    );
  }

  // =========================================================================
  // 18. ARTHROPLEURID GIANT MILLIPEDE (Arthropleura armata · ~2.0m · Honaker Trail)
  //     Strict BoxGeometry: 13 articulated overlapping tergite plates + 24 legs!
  // =========================================================================
  private static buildArthropleurid(
    _species: Species,
    root: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ) {
    let legIndex = 0;
    const addTergiteVisuals = (parent: THREE.Object3D, width: number, depth: number, zOff = 0) => {
      // Dark charcoal domed dorsal tergite arch
      this.addBox(parent, width * 0.72, 0.20, depth * 1.12, [0, 0.02, zOff], [0, 0, 0], m.skinMat);
      // Raised median armor ridge
      this.addBox(parent, width * 0.24, 0.07, depth * 1.04, [0, 0.13, zOff], [0, 0, 0], m.darkMat);
      // Lateral ochre overlapping pleural flange lobes (trilobed arthropod silhouette!)
      for (const side of [-1, 1]) {
        this.addBox(parent, width * 0.34, 0.11, depth * 1.08, [side * width * 0.38, -0.01, zOff], [0, 0, -side * 0.18], m.accentMat);
        this.addBox(parent, width * 0.16, 0.06, depth * 0.88, [side * width * 0.52, -0.05, zOff], [0, 0, -side * 0.26], m.hornMat);
      }
      // Pale sternite ventral shield
      this.addBox(parent, width * 0.56, 0.08, depth * 0.96, [0, -0.09, zOff], [0, 0, 0], m.bellyMat);
    };

    const addLegPair = (parent: THREE.Object3D, width: number, zOff = 0) => {
      const idx = legIndex++;
      for (const side of [-1, 1] as const) {
        const suf = side < 0 ? 'L' : 'R';
        const leg = this.makeBone(bones, `mleg_${suf}_${idx}`, parent, [side * width * 0.28, -0.10, zOff], [0, 0, -side * 0.28]);
        // Upper coxa/femur extending outward
        this.addBox(leg, 0.18, 0.06, 0.065, [side * 0.08, -0.01, 0], [0, 0, 0], m.darkMat);
        // Lower tarsus angled down cleanly to Y=0 ground contact
        this.addBox(leg, 0.06, 0.16, 0.055, [side * 0.16, -0.09, 0], [0, 0, side * 0.34], m.skinMat);
        this.addBox(leg, 0.04, 0.05, 0.045, [side * 0.17, -0.17, 0], [0, 0, side * 0.2], m.clawMat);
      }
    };

    // Core anterior-mid tergite (`pelvis` root)
    const pelvis = this.makeBone(bones, 'pelvis', root, [0, 0.26, 0.58], [0, 0, 0]);
    addTergiteVisuals(pelvis, 0.78, 0.26, 0);
    addLegPair(pelvis, 0.78, 0);

    // Anterior thorax (`chest`, carries 2 front tergite segments + leg pairs + armored head shield)
    const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.0, 0.24], [0, 0, 0]);
    addTergiteVisuals(chest, 0.74, 0.25, 0.02);
    addLegPair(chest, 0.74, 0.02);
    addTergiteVisuals(chest, 0.68, 0.24, 0.25);
    addLegPair(chest, 0.68, 0.25);

    // Rounded-box Head Shield + Segmented Antennae Cuboids (`head`)
    const head = this.makeBone(bones, 'head', chest, [0, -0.01, 0.42], [0.06, 0, 0]);
    this.addBox(head, 0.56, 0.17, 0.24, [0, 0.0, 0.10], [0, 0, 0], m.skinMat);
    this.addBox(head, 0.42, 0.08, 0.18, [0, 0.08, 0.10], [0, 0, 0], m.accentMat);
    for (const side of [-1, 1]) {
      const suf = side < 0 ? 'L' : 'R';
      // Lateral compound-eye cluster cubes
      this.addBox(head, 0.075, 0.065, 0.075, [side * 0.25, 0.04, 0.16], [0, 0, 0], m.eyeMat);
      // 3-segment jointed antennae cuboids
      const ant = this.makeBone(bones, `antenna_${suf}`, head, [side * 0.15, -0.01, 0.22], [0.16, -side * 0.38, 0]);
      this.addBox(ant, 0.036, 0.036, 0.14, [0, 0, 0.06], [0, 0, 0], m.darkMat);
      this.addBox(ant, 0.028, 0.028, 0.12, [side * 0.02, 0.02, 0.18], [-0.14, -side * 0.16, 0], m.accentMat);
      this.addBox(ant, 0.022, 0.022, 0.10, [side * 0.04, 0.05, 0.28], [-0.22, -side * 0.20, 0], m.hornMat);
    }

    // 10 Chained Overlapping Posterior Tergite Segments (`seg_01`..`seg_10`) so curl_defense spirals inward!
    let currParent: THREE.Object3D = pelvis;
    const segCount = 10;
    for (let i = 0; i < segCount; i++) {
      const t = i / (segCount - 1);
      // Taper gracefully on the last 4 segments
      const width = i < 6 ? 0.78 - i * 0.012 : THREE.MathUtils.lerp(0.70, 0.38, (i - 5) / 4);
      const depth = i < 6 ? 0.25 : THREE.MathUtils.lerp(0.24, 0.18, (i - 5) / 4);
      const zStep = i === 0 ? -0.23 : -depth * 0.90;
      const seg = this.makeBone(bones, `seg_${String(i + 1).padStart(2, '0')}`, currParent, [0, 0, zStep], [0, 0, 0]);
      addTergiteVisuals(seg, width, depth, -depth * 0.10);
      if (i < segCount - 1) {
        addLegPair(seg, width, -depth * 0.10);
      }
      // Rounded pygidial tail-shield cap on final segment
      if (i === segCount - 1) {
        this.addBox(seg, width * 0.56, 0.13, depth * 0.88, [0, -0.01, -depth * 0.52], [0.08, 0, 0], m.accentMat);
      }
      void t;
      currParent = seg;
    }
  }

  // =========================================================================
  // 19. WOOLLY MAMMOTH (Mammuthus primigenius) — Strict BoxGeometry ONLY
  // Shaggy chestnut-black fur skirt, high domed head, sweeping stepped ivory tusks,
  // and articulated 4-segment trunk_01..trunk_04!
  // =========================================================================
  private static addSegmentedTail(
    bones: Map<string, RigNode>,
    parent: THREE.Object3D,
    startPos: [number, number, number],
    cfg: {
      baseW: number;
      baseH: number;
      segLengths: [number, number, number, number, number];
      pitchOffset: number;
    },
    skinMat: THREE.Material,
    tuftMat: THREE.Material
  ) {
    let currParent = parent;
    let prevLen = 0;
    for (let i = 0; i < 5; i++) {
      const frac = i / 4;
      const scale = THREE.MathUtils.lerp(1.0, 0.45, frac);
      const w = cfg.baseW * scale;
      const h = cfg.baseH * scale;
      const len = cfg.segLengths[i];
      const pos: [number, number, number] = i === 0 ? startPos : [0, 0, -prevLen * 0.82];
      const pitch = i === 0 ? cfg.pitchOffset : -0.08;
      const bone = this.makeBone(bones, `tail_0${i + 1}`, currParent, pos, [pitch, 0, 0]);
      this.addBox(bone, w, h, len * 1.08, [0, 0, -len * 0.48], [0, 0, 0], i >= 3 ? tuftMat : skinMat);
      if (i === 4) {
        this.addBox(bone, w * 1.45, h * 1.45, len * 1.15, [0, 0, -len * 0.65], [0, 0, 0], tuftMat);
      }
      currParent = bone;
      prevLen = len;
    }
  }

  private static buildProboscideanMammoth(
    species: Species,
    root: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ) {
    // Pelvis (sloping hindquarters)
    const pelvis = this.makeBone(bones, 'pelvis', root, [0, 1.88, -0.58], [-0.14, 0, 0]);
    this.addBox(pelvis, 1.38, 1.18, 1.18, [0, 0.0, 0.0], [0, 0, 0], m.skinMat);
    // Shaggy hanging hindquarters fur skirt cuboids
    this.addBox(pelvis, 1.44, 0.44, 1.12, [0, -0.52, 0.02], [0, 0, 0], m.darkMat);
    this.addBox(pelvis, 1.24, 0.28, 0.92, [0, 0.62, 0.06], [-0.16, 0, 0], m.accentMat);

    // Chest & towering Mammoth Shoulder Hump
    const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.28, 0.88], [0.10, 0, 0]);
    this.addBox(chest, 1.56, 1.48, 1.44, [0, 0.05, 0.26], [0, 0, 0], m.skinMat);
    // High shaggy shoulder hump crest
    this.addBox(chest, 1.30, 0.56, 1.16, [0, 0.92, 0.34], [0.06, 0, 0], m.skinMat);
    this.addBox(chest, 1.02, 0.26, 0.86, [0, 1.22, 0.40], [0, 0, 0], m.darkMat);
    // Long shaggy belly & flank wool curtain (BoxGeometry blocks)
    this.addBox(chest, 1.62, 0.54, 1.36, [0, -0.68, 0.24], [0, 0, 0], m.darkMat);
    for (const side of [-1, 1]) {
      this.addBox(chest, 0.22, 0.86, 1.18, [side * 0.82, -0.26, 0.26], [0, 0, side * 0.06], m.accentMat);
    }

    // Thick short neck
    const neck1 = this.makeBone(bones, 'neck_01', chest, [0, 0.34, 0.92], [0.04, 0, 0]);
    this.addBox(neck1, 1.04, 1.02, 0.64, [0, 0.08, 0.24], [0, 0, 0], m.skinMat);
    this.addBox(neck1, 0.94, 0.38, 0.58, [0, 0.64, 0.22], [0.12, 0, 0], m.darkMat);

    // Iconic High-Domed Woolly Mammoth Skull (`head`)
    const head = this.makeBone(bones, 'head', neck1, [0, 0.16, 0.54], [0.06, 0, 0]);
    // Main cranium block + iconic stepped vertical crown dome
    this.addBox(head, 0.96, 1.02, 0.94, [0, 0.06, 0.36], [0, 0, 0], m.skinMat);
    this.addBox(head, 0.82, 0.54, 0.72, [0, 0.72, 0.26], [-0.08, 0, 0], m.skinMat);
    this.addBox(head, 0.64, 0.30, 0.52, [0, 1.06, 0.22], [0, 0, 0], m.darkMat);
    // Shaggy cheek & temple locks
    this.addBox(head, 1.06, 0.46, 0.62, [0, -0.18, 0.30], [0, 0, 0], m.darkMat);

    // Small cold-adapted fuzzy Blockbench ears
    for (const side of [-1, 1]) {
      this.addBox(head, 0.14, 0.52, 0.44, [side * 0.56, 0.16, 0.06], [0, -side * 0.36, -side * 0.12], m.accentMat);
    }

    // Pixel-grid eyes
    this.addPixelEyes(head, 0.48, 0.20, 0.54, 0.11, m.eyeMat, m.darkMat, m.accentMat);

    // Lower jaw tucked behind tusks
    const jaw = this.makeBone(bones, 'jaw', head, [0, -0.40, 0.32], [0, 0, 0]);
    this.addBox(jaw, 0.54, 0.24, 0.58, [0, -0.06, 0.24], [0, 0, 0], m.darkMat);

    // MASSIVE CURVED STEPPED-CUBOID IVORY TUSKS (BoxGeometry ONLY — 7 angled tapered segments each!)
    const tuskMat = m.teethMat;
    for (const side of [-1, 1]) {
      const tuskSocket = new THREE.Group();
      tuskSocket.position.set(side * 0.34, -0.26, 0.74);
      tuskSocket.rotation.set(0.54, side * 0.24, side * 0.08);
      head.add(tuskSocket);

      // Tusk sheath block
      this.addBox(tuskSocket, 0.22, 0.22, 0.34, [0, 0, 0.12], [0, 0, 0], m.darkMat);

      let currTusk: THREE.Object3D = tuskSocket;
      const tuskSegs = [
        { len: 0.44, w: 0.165, rx: 0.10, ry: side * 0.10 },
        { len: 0.46, w: 0.150, rx: -0.16, ry: side * 0.14 },
        { len: 0.46, w: 0.135, rx: -0.26, ry: side * 0.08 },
        { len: 0.44, w: 0.118, rx: -0.32, ry: -side * 0.08 },
        { len: 0.42, w: 0.098, rx: -0.30, ry: -side * 0.20 },
        { len: 0.38, w: 0.078, rx: -0.24, ry: -side * 0.26 },
        { len: 0.30, w: 0.056, rx: -0.18, ry: -side * 0.22 },
      ];
      let prevZ = 0.24;
      for (let i = 0; i < tuskSegs.length; i++) {
        const s = tuskSegs[i];
        const sg = new THREE.Group();
        sg.position.set(0, 0, prevZ);
        sg.rotation.set(s.rx, s.ry, 0);
        currTusk.add(sg);
        this.addBox(sg, s.w, s.w, s.len * 1.08, [0, 0, s.len * 0.5], [0, 0, 0], tuskMat);
        currTusk = sg;
        prevZ = s.len * 0.92;
      }
    }

    // ARTICULATED 4-SEGMENT TRUNK (`trunk_01`..`trunk_04`) for snow-sweeping, trumpeting & tusk-toss!
    const trunk1 = this.makeBone(bones, 'trunk_01', head, [0, -0.14, 0.80], [0.34, 0, 0]);
    this.addBox(trunk1, 0.38, 0.62, 0.38, [0, -0.28, 0.04], [0, 0, 0], m.skinMat);
    const trunk2 = this.makeBone(bones, 'trunk_02', trunk1, [0, -0.56, 0.04], [0.16, 0, 0]);
    this.addBox(trunk2, 0.31, 0.56, 0.31, [0, -0.26, 0], [0, 0, 0], m.skinMat);
    const trunk3 = this.makeBone(bones, 'trunk_03', trunk2, [0, -0.50, 0], [0.10, 0, 0]);
    this.addBox(trunk3, 0.24, 0.50, 0.24, [0, -0.23, 0], [0, 0, 0], m.accentMat);
    const trunk4 = this.makeBone(bones, 'trunk_04', trunk3, [0, -0.45, 0], [-0.24, 0, 0]);
    this.addBox(trunk4, 0.18, 0.42, 0.18, [0, -0.19, 0.02], [0, 0, 0], m.darkMat);
    // Two-fingered prehensile trunk tip cuboids
    this.addBox(trunk4, 0.07, 0.14, 0.10, [0, -0.40, 0.08], [0.3, 0, 0], m.darkMat);
    this.addBox(trunk4, 0.07, 0.10, 0.08, [0, -0.39, -0.04], [-0.2, 0, 0], m.darkMat);

    // 4 Thick Columnar Pillar Legs with broad cushioned feet & ivory toenails
    const pillarHind: LegDims = {
      thighW: 0.44, thighH: 0.82, thighD: 0.48,
      shinW: 0.38, shinH: 0.72, shinD: 0.40,
      ankleW: 0.36, ankleH: 0.26, ankleD: 0.38,
      footW: 0.44, footH: 0.18, footD: 0.46,
      clawLen: 0.08, isPillar: true,
    };
    for (const side of [-1, 1] as const) {
      const suf = side < 0 ? 'L' : 'R';
      this.addDigitigradeHindLeg(bones, pelvis, side, [side * 0.56, -0.18, -0.06], pillarHind, m.skinMat, m.darkMat, m.hornMat, 'leg_hind');
      // Pillar Foreleg
      const fore = this.makeBone(bones, `leg_fore_${suf}`, chest, [side * 0.62, -0.24, 0.42], [0, 0, 0]);
      this.addBox(fore, 0.46, 0.92, 0.48, [0, -0.44, 0], [0, 0, 0], m.skinMat);
      this.addBox(fore, 0.40, 0.82, 0.42, [0, -1.24, 0.02], [0, 0, 0], m.darkMat);
      this.addBox(fore, 0.46, 0.22, 0.48, [0, -1.72, 0.04], [0, 0, 0], m.darkMat);
      for (const n of [-0.14, 0, 0.14]) {
        this.addBox(fore, 0.09, 0.10, 0.08, [n, -1.77, 0.28], [0, 0, 0], m.hornMat);
      }
    }

    // Short shaggy tufted mammoth tail
    this.addSegmentedTail(bones, pelvis, [0, 0.14, -0.58], {
      baseW: 0.16, baseH: 0.16, segLengths: [0.24, 0.22, 0.22, 0.20, 0.22],
      pitchOffset: -0.95,
    }, m.skinMat, m.darkMat);
    void species;
  }

  // =========================================================================
  // 20. SCIMITAR-TOOTHED CAT (Homotherium serum) — Strict BoxGeometry ONLY
  // Sleek tawny-spotted ambush predator, sloping back, serrated scimitar fangs
  // =========================================================================
  private static buildSabertoothFelid(
    species: Species,
    root: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ) {
    // Lower hindquarters + sloping back characteristic of Homotherium
    const pelvis = this.makeBone(bones, 'pelvis', root, [0, 0.86, -0.46], [0.06, 0, 0]);
    this.addBox(pelvis, 0.48, 0.44, 0.56, [0, 0, 0], [0, 0, 0], m.skinMat);
    this.addBox(pelvis, 0.36, 0.14, 0.48, [0, -0.22, 0.02], [0, 0, 0], m.bellyMat);

    // Taller muscular forequarters & broad predator chest
    const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.10, 0.54], [-0.04, 0, 0]);
    this.addBox(chest, 0.56, 0.54, 0.68, [0, 0.04, 0.16], [0, 0, 0], m.skinMat);
    this.addBox(chest, 0.42, 0.14, 0.58, [0, -0.24, 0.16], [0, 0, 0], m.bellyMat);
    // Slight feline shoulder blade ridge
    this.addBox(chest, 0.46, 0.14, 0.36, [0, 0.32, 0.28], [0.06, 0, 0], m.accentMat);

    // Powerful predatory neck
    const neck1 = this.makeBone(bones, 'neck_01', chest, [0, 0.14, 0.46], [-0.14, 0, 0]);
    this.addBox(neck1, 0.38, 0.36, 0.34, [0, 0.04, 0.14], [0, 0, 0], m.skinMat);

    // Blocky Feline Skull with Flat Serrated Scimitar Fangs!
    const head = this.makeBone(bones, 'head', neck1, [0, 0.06, 0.28], [0.16, 0, 0]);
    this.addBox(head, 0.38, 0.34, 0.38, [0, 0.02, 0.14], [0, 0, 0], m.skinMat);
    // Broad snout & dark feline nose bridge
    this.addBox(head, 0.28, 0.22, 0.26, [0, -0.02, 0.38], [0.06, 0, 0], m.skinMat);
    this.addBox(head, 0.12, 0.08, 0.08, [0, 0.02, 0.50], [0, 0, 0], m.darkMat);

    // Rounded-box alert feline ears
    for (const side of [-1, 1]) {
      this.addBox(head, 0.09, 0.13, 0.08, [side * 0.15, 0.22, 0.04], [0.10, 0, -side * 0.18], m.darkMat);
    }
    this.addPixelEyes(head, 0.18, 0.08, 0.24, 0.065, m.eyeMat, m.accentMat, m.darkMat);

    // FLAT SERRATED SCIMITAR FANGS descending past the jaw (2 stepped tapered ivory cuboids per fang)
    for (const side of [-1, 1]) {
      this.addBox(head, 0.028, 0.14, 0.065, [side * 0.095, -0.16, 0.41], [0.10, 0, 0], m.teethMat);
      this.addBox(head, 0.022, 0.11, 0.048, [side * 0.095, -0.27, 0.40], [0.24, 0, 0], m.teethMat);
    }

    // Lower jaw
    const jaw = this.makeBone(bones, 'jaw', head, [0, -0.10, 0.14], [0, 0, 0]);
    this.addBox(jaw, 0.24, 0.10, 0.34, [0, -0.04, 0.16], [0, 0, 0], m.bellyMat);

    // Agile predatory legs (longer forelimbs for Homotherium's authentic sloping stance)
    const felidHind: LegDims = {
      thighW: 0.18, thighH: 0.40, thighD: 0.24,
      shinW: 0.14, shinH: 0.36, shinD: 0.16,
      ankleW: 0.12, ankleH: 0.20, ankleD: 0.13,
      footW: 0.16, footH: 0.08, footD: 0.18,
      clawLen: 0.05,
    };
    for (const side of [-1, 1] as const) {
      const suf = side < 0 ? 'L' : 'R';
      this.addDigitigradeHindLeg(bones, pelvis, side, [side * 0.22, -0.04, -0.08], felidHind, m.skinMat, m.accentMat, m.clawMat, 'leg_hind');
      const fore = this.makeBone(bones, `leg_fore_${suf}`, chest, [side * 0.24, -0.02, 0.32], [0, 0, 0]);
      this.addBox(fore, 0.18, 0.48, 0.20, [0, -0.22, 0], [0.06, 0, 0], m.skinMat);
      this.addBox(fore, 0.14, 0.42, 0.15, [0, -0.62, 0.02], [-0.08, 0, 0], m.accentMat);
      this.addBox(fore, 0.17, 0.09, 0.20, [0, -0.84, 0.06], [0, 0, 0], m.bellyMat);
      this.addBox(fore, 0.12, 0.04, 0.06, [0, -0.86, 0.17], [0, 0, 0], m.clawMat);
    }

    // Authentic short lynx-like bobbed tail of Homotherium
    this.addSegmentedTail(bones, pelvis, [0, 0.08, -0.28], {
      baseW: 0.11, baseH: 0.11, segLengths: [0.16, 0.14, 0.12, 0.10, 0.08],
      pitchOffset: -0.45,
    }, m.skinMat, m.darkMat);
    void species;
  }

  // =========================================================================
  // 21. HORNED PLEISTOCENE BOVIDS (Helmeted Muskox & Bison antiquus) — Strict BoxGeometry ONLY
  // =========================================================================
  private static buildBovidHorned(
    species: Species,
    root: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ) {
    const isBison = !!species.traits.wideSweepHorns;
    const pelvis = this.makeBone(bones, 'pelvis', root, [0, 1.18, -0.56], [0, 0, 0]);
    this.addBox(pelvis, 0.72, 0.68, 0.76, [0, 0, 0], [0, 0, 0], m.skinMat);
    // Shaggy lower coat skirt
    this.addBox(pelvis, 0.76, 0.34, 0.72, [0, -0.34, 0], [0, 0, 0], m.darkMat);

    // Massive shaggy forequarters & towering Bison/Muskox shoulder hump
    const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.10, 0.68], [0, 0, 0]);
    this.addBox(chest, isBison ? 0.94 : 0.84, isBison ? 0.98 : 0.84, 0.92, [0, 0.06, 0.22], [0, 0, 0], m.skinMat);
    this.addBox(chest, isBison ? 0.76 : 0.66, isBison ? 0.44 : 0.26, 0.72, [0, isBison ? 0.68 : 0.54, 0.24], [0.06, 0, 0], m.darkMat);
    // Thick shaggy winter cape & beard skirt
    this.addBox(chest, isBison ? 1.0 : 0.90, isBison ? 0.48 : 0.52, 0.88, [0, -0.44, 0.24], [0, 0, 0], m.darkMat);

    // Thick low muscular neck
    const neck1 = this.makeBone(bones, 'neck_01', chest, [0, 0.06, 0.64], [0.16, 0, 0]);
    this.addBox(neck1, 0.62, 0.64, 0.42, [0, 0.0, 0.16], [0, 0, 0], m.darkMat);

    // Broad horned bovid skull
    const head = this.makeBone(bones, 'head', neck1, [0, -0.02, 0.34], [0.24, 0, 0]);
    this.addBox(head, 0.54, 0.56, 0.54, [0, 0.02, 0.22], [0, 0, 0], m.darkMat);
    this.addBox(head, 0.38, 0.34, 0.32, [0, -0.10, 0.52], [0.10, 0, 0], m.accentMat);
    // Shaggy chin beard cuboid
    this.addBox(head, 0.26, 0.34, 0.22, [0, -0.34, 0.38], [0.12, 0, 0], m.darkMat);
    this.addPixelEyes(head, 0.27, 0.08, 0.30, 0.075, m.eyeMat, m.darkMat, m.accentMat);

    const jaw = this.makeBone(bones, 'jaw', head, [0, -0.20, 0.24], [0, 0, 0]);
    this.addBox(jaw, 0.30, 0.12, 0.36, [0, -0.04, 0.18], [0, 0, 0], m.accentMat);

    if (species.traits.hornBoss) {
      // HELMETED MUSKOX (Bootherium): Heavy fused cranial horn-boss curving down cheeks and hooking forward-up!
      this.addBox(head, 0.60, 0.20, 0.32, [0, 0.32, 0.16], [0, 0, 0], m.hornMat);
      for (const side of [-1, 1]) {
        this.addBox(head, 0.16, 0.30, 0.18, [side * 0.32, 0.16, 0.16], [0, 0, side * 0.22], m.hornMat);
        this.addBox(head, 0.13, 0.24, 0.14, [side * 0.36, -0.06, 0.24], [0.35, 0, -side * 0.24], m.hornMat);
        this.addBox(head, 0.09, 0.22, 0.10, [side * 0.34, -0.04, 0.42], [1.18, -side * 0.18, 0], m.clawMat);
      }
    } else {
      // BISON ANTIQUUS: Massive 1.1m+ wide sweeping stepped-cuboid horns!
      for (const side of [-1, 1]) {
        this.addSteppedHorn(head, 0.88, 0.15, [side * 0.26, 0.24, 0.14], [0.18, -side * 0.12, -side * 1.24], -0.26, m.clawMat, 4);
      }
    }

    // Sturdy hoofed legs
    const bovidHind: LegDims = {
      thighW: 0.24, thighH: 0.48, thighD: 0.30,
      shinW: 0.17, shinH: 0.42, shinD: 0.19,
      ankleW: 0.14, ankleH: 0.24, ankleD: 0.15,
      footW: 0.16, footH: 0.11, footD: 0.18,
      clawLen: 0.02,
    };
    for (const side of [-1, 1] as const) {
      const suf = side < 0 ? 'L' : 'R';
      this.addDigitigradeHindLeg(bones, pelvis, side, [side * 0.30, -0.10, -0.06], bovidHind, m.skinMat, m.accentMat, m.clawMat, 'leg_hind');
      const fore = this.makeBone(bones, `leg_fore_${suf}`, chest, [side * 0.34, -0.16, 0.34], [0, 0, 0]);
      this.addBox(fore, 0.26, 0.50, 0.28, [0, -0.24, 0], [0, 0, 0], m.darkMat);
      this.addBox(fore, 0.17, 0.46, 0.18, [0, -0.68, 0.02], [0, 0, 0], m.accentMat);
      this.addBox(fore, 0.17, 0.12, 0.19, [0, -0.96, 0.03], [0, 0, 0], m.clawMat);
    }

    // Tufted bovid tail
    this.addSegmentedTail(bones, pelvis, [0, 0.10, -0.38], {
      baseW: 0.10, baseH: 0.10, segLengths: [0.16, 0.16, 0.16, 0.14, 0.16],
      pitchOffset: -0.95,
    }, m.skinMat, m.darkMat);
  }

  // =========================================================================
  // 22. WESTERN CAMEL (Camelops hesternus) — Strict BoxGeometry ONLY
  // Tall slender legs, split-pad feet, single wool hump, S-curved neck
  // =========================================================================
  private static buildCamelidBrowser(
    species: Species,
    root: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ) {
    const pelvis = this.makeBone(bones, 'pelvis', root, [0, 1.46, -0.50], [0, 0, 0]);
    this.addBox(pelvis, 0.64, 0.62, 0.72, [0, 0, 0], [0, 0, 0], m.skinMat);
    this.addBox(pelvis, 0.50, 0.16, 0.62, [0, -0.30, 0.04], [0, 0, 0], m.bellyMat);

    const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.06, 0.66], [0, 0, 0]);
    this.addBox(chest, 0.72, 0.74, 0.86, [0, 0.02, 0.18], [0, 0, 0], m.skinMat);
    // Iconic single stepped wool-tufted Camelops dorsal hump!
    this.addBox(chest, 0.54, 0.34, 0.64, [0, 0.50, -0.08], [0, 0, 0], m.skinMat);
    this.addBox(chest, 0.38, 0.20, 0.42, [0, 0.74, -0.08], [0, 0, 0], m.accentMat);

    // Graceful S-curved Camelid Neck (neck_01 -> neck_02)
    const neck1 = this.makeBone(bones, 'neck_01', chest, [0, 0.06, 0.56], [0.22, 0, 0]);
    this.addBox(neck1, 0.34, 0.36, 0.54, [0, -0.04, 0.24], [0, 0, 0], m.skinMat);
    const neck2 = this.makeBone(bones, 'neck_02', neck1, [0, -0.04, 0.48], [-0.92, 0, 0]);
    this.addBox(neck2, 0.28, 0.30, 0.66, [0, 0.04, 0.30], [0, 0, 0], m.skinMat);

    // Elongated Camelops head & fuzzy ears
    const head = this.makeBone(bones, 'head', neck2, [0, 0.04, 0.60], [0.76, 0, 0]);
    this.addBox(head, 0.28, 0.28, 0.36, [0, 0.02, 0.14], [0, 0, 0], m.skinMat);
    this.addBox(head, 0.20, 0.20, 0.34, [0, -0.03, 0.42], [0.06, 0, 0], m.bellyMat);
    for (const side of [-1, 1]) {
      this.addBox(head, 0.07, 0.11, 0.07, [side * 0.14, 0.17, 0.04], [0, 0, -side * 0.25], m.accentMat);
    }
    this.addPixelEyes(head, 0.14, 0.06, 0.22, 0.06, m.eyeMat, m.accentMat, m.darkMat);

    const jaw = this.makeBone(bones, 'jaw', head, [0, -0.10, 0.18], [0, 0, 0]);
    this.addBox(jaw, 0.18, 0.08, 0.38, [0, -0.03, 0.18], [0, 0, 0], m.bellyMat);

    // Tall slender camelid legs with broad cushioned split-pad feet
    const camelHind: LegDims = {
      thighW: 0.20, thighH: 0.58, thighD: 0.26,
      shinW: 0.14, shinH: 0.54, shinD: 0.16,
      ankleW: 0.11, ankleH: 0.32, ankleD: 0.12,
      footW: 0.19, footH: 0.09, footD: 0.23,
      clawLen: 0.02,
    };
    for (const side of [-1, 1] as const) {
      const suf = side < 0 ? 'L' : 'R';
      this.addDigitigradeHindLeg(bones, pelvis, side, [side * 0.26, -0.10, -0.08], camelHind, m.skinMat, m.accentMat, m.darkMat, 'leg_hind');
      const fore = this.makeBone(bones, `leg_fore_${suf}`, chest, [side * 0.28, -0.16, 0.34], [0, 0, 0]);
      this.addBox(fore, 0.20, 0.62, 0.22, [0, -0.30, 0], [0, 0, 0], m.skinMat);
      this.addBox(fore, 0.13, 0.64, 0.14, [0, -0.90, 0.02], [0, 0, 0], m.accentMat);
      this.addBox(fore, 0.20, 0.10, 0.24, [0, -1.26, 0.05], [0, 0, 0], m.darkMat);
    }

    this.addSegmentedTail(bones, pelvis, [0, 0.12, -0.36], {
      baseW: 0.09, baseH: 0.09, segLengths: [0.16, 0.14, 0.14, 0.14, 0.14],
      pitchOffset: -1.0,
    }, m.skinMat, m.accentMat);
    void species;
  }

  // =========================================================================
  // 23. ICE AGE HORSE (Equus conversidens) — Strict BoxGeometry ONLY
  // Athletic steppe barrel, upright dark steppe mane cuboids, dark hooves
  // =========================================================================
  private static buildEquidGrazer(
    species: Species,
    root: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ) {
    const pelvis = this.makeBone(bones, 'pelvis', root, [0, 1.14, -0.46], [0, 0, 0]);
    this.addBox(pelvis, 0.56, 0.54, 0.66, [0, 0, 0], [0, 0, 0], m.skinMat);
    this.addBox(pelvis, 0.44, 0.12, 0.58, [0, -0.26, 0.02], [0, 0, 0], m.bellyMat);

    const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.04, 0.58], [0, 0, 0]);
    this.addBox(chest, 0.60, 0.62, 0.76, [0, 0.02, 0.18], [0, 0, 0], m.skinMat);
    this.addBox(chest, 0.44, 0.14, 0.66, [0, -0.28, 0.18], [0, 0, 0], m.bellyMat);
    // Dark dorsal steppe stripe
    this.addBox(chest, 0.10, 0.05, 0.76, [0, 0.34, 0.16], [0, 0, 0], m.darkMat);

    // Arched Equine Neck with upright wild Przewalski-style stepped mane cuboids!
    const neck1 = this.makeBone(bones, 'neck_01', chest, [0, 0.16, 0.48], [-0.58, 0, 0]);
    this.addBox(neck1, 0.30, 0.40, 0.64, [0, 0.04, 0.28], [0, 0, 0], m.skinMat);
    for (let i = 0; i < 5; i++) {
      this.addBox(neck1, 0.10, 0.14, 0.12, [0, 0.28, 0.06 + i * 0.12], [0.15, 0, 0], m.darkMat);
    }

    // Tapered Equine Skull & Muzzle
    const head = this.makeBone(bones, 'head', neck1, [0, 0.10, 0.56], [0.94, 0, 0]);
    this.addBox(head, 0.28, 0.28, 0.34, [0, 0.02, 0.14], [0, 0, 0], m.skinMat);
    this.addBox(head, 0.20, 0.20, 0.36, [0, -0.04, 0.44], [0.06, 0, 0], m.bellyMat);
    this.addBox(head, 0.18, 0.14, 0.10, [0, -0.05, 0.62], [0, 0, 0], m.darkMat);
    for (const side of [-1, 1]) {
      this.addBox(head, 0.06, 0.15, 0.06, [side * 0.11, 0.20, 0.05], [0.08, 0, -side * 0.12], m.darkMat);
    }
    this.addPixelEyes(head, 0.14, 0.06, 0.22, 0.058, m.eyeMat, m.accentMat, m.darkMat);

    const jaw = this.makeBone(bones, 'jaw', head, [0, -0.10, 0.18], [0, 0, 0]);
    this.addBox(jaw, 0.18, 0.09, 0.38, [0, -0.03, 0.18], [0, 0, 0], m.skinMat);

    // Athletic hooved horse legs
    const equidHind: LegDims = {
      thighW: 0.18, thighH: 0.46, thighD: 0.24,
      shinW: 0.13, shinH: 0.44, shinD: 0.15,
      ankleW: 0.10, ankleH: 0.24, ankleD: 0.11,
      footW: 0.13, footH: 0.10, footD: 0.15,
      clawLen: 0.01,
    };
    for (const side of [-1, 1] as const) {
      const suf = side < 0 ? 'L' : 'R';
      this.addDigitigradeHindLeg(bones, pelvis, side, [side * 0.23, -0.08, -0.06], equidHind, m.skinMat, m.darkMat, m.clawMat, 'leg_hind');
      const fore = this.makeBone(bones, `leg_fore_${suf}`, chest, [side * 0.24, -0.12, 0.32], [0, 0, 0]);
      this.addBox(fore, 0.18, 0.48, 0.20, [0, -0.24, 0], [0, 0, 0], m.skinMat);
      this.addBox(fore, 0.12, 0.48, 0.13, [0, -0.68, 0.01], [0, 0, 0], m.darkMat);
      this.addBox(fore, 0.14, 0.11, 0.15, [0, -0.96, 0.02], [0, 0, 0], m.clawMat);
    }

    // Flowing dark equine tail
    this.addSegmentedTail(bones, pelvis, [0, 0.14, -0.34], {
      baseW: 0.12, baseH: 0.12, segLengths: [0.18, 0.18, 0.18, 0.16, 0.16],
      pitchOffset: -1.05,
    }, m.darkMat, m.darkMat);
    void species;
  }

  // =========================================================================
  // 24. GIANT SHORT-FACED BEAR (Arctodus simus) — Strict BoxGeometry ONLY
  // Towering long-legged shaggy apex bear with broad blunt short-faced muzzle
  // =========================================================================
  private static buildUrsidBear(
    species: Species,
    root: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ) {
    const pelvis = this.makeBone(bones, 'pelvis', root, [0, 1.24, -0.56], [0.06, 0, 0]);
    this.addBox(pelvis, 0.88, 0.82, 0.86, [0, 0, 0], [0, 0, 0], m.skinMat);
    this.addBox(pelvis, 0.92, 0.30, 0.80, [0, -0.34, 0], [0, 0, 0], m.darkMat);

    // Massive broad shoulders & tall ursid hump
    const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.12, 0.72], [-0.04, 0, 0]);
    this.addBox(chest, 1.04, 0.98, 1.02, [0, 0.06, 0.24], [0, 0, 0], m.skinMat);
    this.addBox(chest, 0.86, 0.34, 0.74, [0, 0.64, 0.28], [0.08, 0, 0], m.darkMat);
    this.addBox(chest, 1.08, 0.36, 0.94, [0, -0.44, 0.24], [0, 0, 0], m.darkMat);

    // Thick muscular bear neck
    const neck1 = this.makeBone(bones, 'neck_01', chest, [0, 0.12, 0.68], [0.08, 0, 0]);
    this.addBox(neck1, 0.66, 0.64, 0.44, [0, 0.02, 0.16], [0, 0, 0], m.skinMat);

    // Broad Short-Faced Skull (`head`) — noticeably wider & shorter muzzle than a grizzly!
    const head = this.makeBone(bones, 'head', neck1, [0, 0.06, 0.38], [0.10, 0, 0]);
    this.addBox(head, 0.62, 0.56, 0.54, [0, 0.04, 0.18], [0, 0, 0], m.skinMat);
    // Broad blunt short muzzle + big dark nose block
    this.addBox(head, 0.38, 0.30, 0.26, [0, -0.04, 0.50], [0.05, 0, 0], m.accentMat);
    this.addBox(head, 0.18, 0.12, 0.10, [0, 0.04, 0.62], [0, 0, 0], m.darkMat);
    // Rounded-box bear ears
    for (const side of [-1, 1]) {
      this.addBox(head, 0.14, 0.15, 0.10, [side * 0.26, 0.32, 0.06], [0, 0, -side * 0.16], m.darkMat);
    }
    this.addPixelEyes(head, 0.30, 0.12, 0.34, 0.072, m.eyeMat, m.darkMat, m.accentMat);

    const jaw = this.makeBone(bones, 'jaw', head, [0, -0.16, 0.20], [0, 0, 0]);
    this.addBox(jaw, 0.34, 0.16, 0.38, [0, -0.05, 0.20], [0, 0, 0], m.darkMat);
    this.addToothRow(head, 3, 0.14, -0.14, 0.36, 0.52, 0.036, 0.075, true, m.teethMat);

    // Long striding Arctodus bear limbs & massive clawed paws
    const bearHind: LegDims = {
      thighW: 0.32, thighH: 0.58, thighD: 0.38,
      shinW: 0.26, shinH: 0.50, shinD: 0.28,
      ankleW: 0.22, ankleH: 0.20, ankleD: 0.24,
      footW: 0.28, footH: 0.12, footD: 0.34,
      clawLen: 0.10,
    };
    for (const side of [-1, 1] as const) {
      const suf = side < 0 ? 'L' : 'R';
      this.addDigitigradeHindLeg(bones, pelvis, side, [side * 0.38, -0.12, -0.06], bearHind, m.skinMat, m.darkMat, m.clawMat, 'leg_hind');
      const fore = this.makeBone(bones, `leg_fore_${suf}`, chest, [side * 0.44, -0.10, 0.38], [0, 0, 0]);
      this.addBox(fore, 0.34, 0.66, 0.36, [0, -0.32, 0], [0, 0, 0], m.skinMat);
      this.addBox(fore, 0.28, 0.54, 0.28, [0, -0.88, 0.04], [0, 0, 0], m.darkMat);
      this.addBox(fore, 0.30, 0.14, 0.34, [0, -1.20, 0.10], [0, 0, 0], m.darkMat);
      for (const c of [-0.09, 0, 0.09]) {
        this.addBox(fore, 0.045, 0.06, 0.12, [c, -1.23, 0.30], [0.15, 0, 0], m.clawMat);
      }
    }

    // Stubby bear tail
    this.addSegmentedTail(bones, pelvis, [0, 0.12, -0.44], {
      baseW: 0.15, baseH: 0.14, segLengths: [0.12, 0.10, 0.08, 0.06, 0.05],
      pitchOffset: -0.75,
    }, m.darkMat, m.darkMat);
    void species;
  }

  // =========================================================================
  // 18. HESPERORNIS (~1.6m Flightless Toothed Diving Bird — Strict BoxGeometry)
  // =========================================================================
  private static buildAvianDiver(
    species: Species,
    parent: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ): void {
    const pelvis = this.makeBone(bones, 'pelvis', parent, [0, 0.48, 0], [0, 0, 0]);
    // Streamlined slate-black back & silver-white diving torpedo hull
    this.addBox(pelvis, 0.44, 0.34, 0.72, [0, 0.04, -0.10], [0, 0, 0], m.skinMat);
    this.addBox(pelvis, 0.40, 0.16, 0.68, [0, -0.14, -0.06], [0, 0, 0], m.bellyMat);

    const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.04, 0.32], [0, 0, 0]);
    this.addBox(chest, 0.42, 0.34, 0.56, [0, 0.02, 0.18], [0, 0, 0], m.skinMat);
    this.addBox(chest, 0.38, 0.16, 0.52, [0, -0.14, 0.18], [0, 0, 0], m.bellyMat);
    // Tiny vestigial flightless stub wings tucked along flanks
    for (const side of [-1, 1] as const) {
      const suf = side < 0 ? 'L' : 'R';
      const w = this.makeBone(bones, `wing_${suf}`, chest, [side * 0.22, 0.05, 0.18], [0, 0, 0]);
      this.addBox(w, 0.04, 0.10, 0.24, [side * 0.02, -0.02, -0.08], [0.06, -side * 0.08, 0], m.darkMat);
    }

    // Long slender diving neck + serrated toothed fish-spearing beak
    const neck1 = this.makeBone(bones, 'neck_01', chest, [0, 0.12, 0.44], [-0.42, 0, 0]);
    this.addBox(neck1, 0.19, 0.18, 0.34, [0, 0.02, 0.15], [0, 0, 0], m.skinMat);
    this.addBox(neck1, 0.16, 0.08, 0.32, [0, -0.07, 0.15], [0, 0, 0], m.bellyMat);
    const neck2 = this.makeBone(bones, 'neck_02', neck1, [0, 0.02, 0.30], [0.22, 0, 0]);
    this.addBox(neck2, 0.16, 0.16, 0.32, [0, 0.02, 0.14], [0, 0, 0], m.skinMat);
    this.addBox(neck2, 0.13, 0.07, 0.30, [0, -0.06, 0.14], [0, 0, 0], m.bellyMat);

    const head = this.makeBone(bones, 'head', neck2, [0, 0.03, 0.28], [0.20, 0, 0]);
    this.addBox(head, 0.17, 0.16, 0.24, [0, 0.02, 0.09], [0, 0, 0], m.skinMat);
    this.addBox(head, 0.09, 0.075, 0.36, [0, 0.01, 0.36], [0.04, 0, 0], m.accentMat);
    this.addPixelEyes(head, 0.085, 0.04, 0.14, 0.036, m.eyeMat, m.darkMat, m.darkMat);
    const jaw = this.makeBone(bones, 'jaw', head, [0, -0.035, 0.14], [0, 0, 0]);
    this.addBox(jaw, 0.08, 0.045, 0.34, [0, -0.01, 0.18], [0, 0, 0], m.accentMat);
    this.addToothRow(head, 5, 0.038, -0.02, 0.22, 0.48, 0.012, 0.024, true, m.teethMat);

    // Backward-set powerful webbed paddling legs (authentic Hesperornis propulsion!)
    for (const side of [-1, 1] as const) {
      const suf = side < 0 ? 'L' : 'R';
      const thigh = this.makeBone(bones, `thigh_${suf}`, pelvis, [side * 0.22, -0.10, -0.34], [0.42, 0, side * 0.14]);
      this.addBox(thigh, 0.12, 0.26, 0.14, [0, -0.11, 0], [0, 0, 0], m.darkMat);
      const shin = this.makeBone(bones, `shin_${suf}`, thigh, [0, -0.22, 0], [-0.48, 0, 0]);
      this.addBox(shin, 0.08, 0.26, 0.09, [0, -0.12, 0], [0, 0, 0], m.accentMat);
      // Wide lobed/webbed diving foot
      this.addBox(shin, 0.24, 0.04, 0.32, [0, -0.24, 0.12], [0.08, 0, 0], m.accentMat);
    }

    // Short stiff rudder tail
    const t1 = this.makeBone(bones, 'tail_01', pelvis, [0, 0.02, -0.46], [0, 0, 0]);
    this.addBox(t1, 0.26, 0.06, 0.24, [0, 0, -0.11], [0, 0, 0], m.darkMat);
    void species;
  }

  // =========================================================================
  // 19. ICHTHYORNIS (~0.43m Wingspan Gull-Like Toothed Seabird — Strict BoxGeometry)
  // =========================================================================
  private static buildAvianSeabird(
    species: Species,
    parent: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ): void {
    const isVegavis = species.id === 'vegavis';
    const pelvis = this.makeBone(bones, 'pelvis', parent, [0, 0.42, 0], [0, 0, 0]);
    this.addBox(pelvis, isVegavis ? 0.26 : 0.22, 0.20, 0.44, [0, 0, 0], [0, 0, 0], m.skinMat);
    this.addBox(pelvis, 0.20, 0.08, 0.40, [0, 0.09, -0.02], [0, 0, 0], m.secondaryMat);

    const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.02, 0.18], [0, 0, 0]);
    this.addBox(chest, isVegavis ? 0.28 : 0.24, 0.22, 0.28, [0, 0, 0.08], [0, 0, 0], m.skinMat);
    this.addBox(chest, 0.22, 0.09, 0.26, [0, 0.09, 0.08], [0, 0, 0], m.secondaryMat);

    const neck1 = this.makeBone(bones, 'neck_01', chest, [0, 0.06, 0.20], [-0.18, 0, 0]);
    this.addBox(neck1, 0.13, 0.13, isVegavis ? 0.22 : 0.16, [0, 0.02, 0.07], [0, 0, 0], isVegavis ? m.secondaryMat : m.skinMat);
    const head = this.makeBone(bones, 'head', neck1, [0, 0.03, isVegavis ? 0.19 : 0.15], [0.16, 0, 0]);
    this.addBox(head, 0.14, 0.14, 0.18, [0, 0.02, 0.06], [0, 0, 0], isVegavis ? m.secondaryMat : m.skinMat);
    // Broad flat waterfowl duck-bill on Vegavis vs sharp toothed bill on Ichthyornis
    this.addBox(head, isVegavis ? 0.09 : 0.06, isVegavis ? 0.042 : 0.055, isVegavis ? 0.20 : 0.24, [0, 0.0, isVegavis ? 0.22 : 0.24], [0.05, 0, 0], m.accentMat);
    this.addPixelEyes(head, 0.072, 0.04, 0.09, 0.03, m.eyeMat, m.darkMat, m.secondaryMat);
    const jaw = this.makeBone(bones, 'jaw', head, [0, -0.03, 0.10], [0, 0, 0]);
    this.addBox(jaw, isVegavis ? 0.08 : 0.052, 0.032, isVegavis ? 0.18 : 0.21, [0, -0.008, 0.12], [0, 0, 0], m.accentMat);
    if (!isVegavis) {
      this.addToothRow(head, 4, 0.025, -0.018, 0.15, 0.30, 0.009, 0.018, true, m.teethMat);
    }

    // Long gull-like articulated 3-segment flapping wings (slate-grey coverts + black primaries!)
    for (const side of [-1, 1] as const) {
      const suf = side < 0 ? 'L' : 'R';
      const w1 = this.makeBone(bones, `wing_${suf}`, chest, [side * 0.12, 0.06, 0.08], [0, 0, 0]);
      this.addBox(w1, 0.42, 0.045, 0.24, [side * 0.21, 0, -0.03], [0, 0, 0], m.secondaryMat);
      const w2 = this.makeBone(bones, `wing_mid_${suf}`, w1, [side * 0.41, 0, -0.02], [0, 0, 0]);
      this.addBox(w2, 0.38, 0.036, 0.20, [side * 0.19, 0, -0.04], [0, -side * 0.14, 0], m.secondaryMat);
      const w3 = this.makeBone(bones, `wing_tip_${suf}`, w2, [side * 0.37, 0, -0.06], [0, 0, 0]);
      this.addBox(w3, 0.30, 0.026, 0.14, [side * 0.15, 0, -0.04], [0, -side * 0.22, 0], m.accentMat);
    }

    // Tucked webbed seabird legs + fanned white tail
    for (const side of [-1, 1] as const) {
      const suf = side < 0 ? 'L' : 'R';
      const thigh = this.makeBone(bones, `thigh_${suf}`, pelvis, [side * 0.08, -0.10, -0.06], [0.22, 0, 0]);
      this.addBox(thigh, 0.045, 0.18, 0.045, [0, -0.09, 0], [0, 0, 0], m.accentMat);
      this.addBox(thigh, 0.09, 0.025, 0.12, [0, -0.18, 0.04], [0, 0, 0], m.accentMat);
    }
    const t1 = this.makeBone(bones, 'tail_01', pelvis, [0, 0.02, -0.22], [0, 0, 0]);
    this.addBox(t1, 0.26, 0.032, 0.24, [0, 0, -0.12], [0, 0, 0], m.skinMat);
    void species;
  }

  // =========================================================================
  // 20. PALINTROPUS (~0.45m Speckled Upland Forest Bird — Strict BoxGeometry)
  // =========================================================================
  private static buildAvianForest(
    species: Species,
    parent: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ): void {
    const pelvis = this.makeBone(bones, 'pelvis', parent, [0, 0.44, 0], [-0.14, 0, 0]);
    // Plump speckled russet & buff grouse-like forest body
    this.addBox(pelvis, 0.30, 0.26, 0.46, [0, 0.04, 0], [0, 0, 0], m.skinMat);
    this.addBox(pelvis, 0.26, 0.12, 0.40, [0, -0.08, 0.02], [0, 0, 0], m.bellyMat);
    // Speckled back plumage patches
    this.addBox(pelvis, 0.26, 0.06, 0.34, [0, 0.16, -0.02], [0, 0, 0], m.secondaryMat);

    const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.06, 0.20], [0.12, 0, 0]);
    this.addBox(chest, 0.28, 0.24, 0.24, [0, 0.02, 0.08], [0, 0, 0], m.skinMat);
    this.addBox(chest, 0.24, 0.12, 0.20, [0, -0.07, 0.09], [0, 0, 0], m.bellyMat);

    const neck1 = this.makeBone(bones, 'neck_01', chest, [0, 0.12, 0.14], [-0.36, 0, 0]);
    this.addBox(neck1, 0.14, 0.18, 0.14, [0, 0.06, 0.04], [0, 0, 0], m.secondaryMat);
    const head = this.makeBone(bones, 'head', neck1, [0, 0.14, 0.06], [0.36, 0, 0]);
    this.addBox(head, 0.15, 0.14, 0.18, [0, 0.02, 0.04], [0, 0, 0], m.skinMat);
    // Subtle russet crest tuft & sturdy omnivore bill
    this.addBox(head, 0.08, 0.05, 0.12, [0, 0.10, -0.02], [-0.15, 0, 0], m.accentMat);
    this.addBox(head, 0.06, 0.055, 0.14, [0, 0.0, 0.18], [0.10, 0, 0], m.accentMat);
    this.addPixelEyes(head, 0.078, 0.04, 0.08, 0.032, m.eyeMat, m.accentMat, m.secondaryMat);

    // Broad rounded wings folded neatly at sides (spread cleanly on burst flight!)
    for (const side of [-1, 1] as const) {
      const suf = side < 0 ? 'L' : 'R';
      const w1 = this.makeBone(bones, `wing_${suf}`, chest, [side * 0.16, 0.04, 0.04], [0, 0, -side * 1.18]);
      this.addBox(w1, 0.30, 0.05, 0.28, [side * 0.14, 0, -0.08], [0, 0, 0], m.secondaryMat);
      const w2 = this.makeBone(bones, `wing_tip_${suf}`, w1, [side * 0.28, 0, -0.06], [0, 0, 0]);
      this.addBox(w2, 0.22, 0.038, 0.22, [side * 0.10, 0, -0.04], [0, 0, 0], m.accentMat);
    }

    // Sturdy forest scratching legs
    for (const side of [-1, 1] as const) {
      const suf = side < 0 ? 'L' : 'R';
      const thigh = this.makeBone(bones, `thigh_${suf}`, pelvis, [side * 0.11, -0.08, 0.0], [0.22, 0, 0]);
      this.addBox(thigh, 0.09, 0.18, 0.10, [0, -0.08, 0], [0, 0, 0], m.skinMat);
      const shin = this.makeBone(bones, `shin_${suf}`, thigh, [0, -0.16, 0], [-0.12, 0, 0]);
      this.addBox(shin, 0.048, 0.22, 0.048, [0, -0.11, 0], [0, 0, 0], m.accentMat);
      // 3-toed scratching foot
      this.addBox(shin, 0.12, 0.03, 0.16, [0, -0.22, 0.05], [0, 0, 0], m.accentMat);
    }

    // Broad barred forest tail fan
    const t1 = this.makeBone(bones, 'tail_01', pelvis, [0, 0.06, -0.24], [0.24, 0, 0]);
    this.addBox(t1, 0.24, 0.04, 0.32, [0, 0.02, -0.15], [0, 0, 0], m.accentMat);
    void species;
  }

  // =========================================================================
  // 21. CIMOLOPTERYX (~0.32m Black-Capped Cream/Sand Wader — Strict BoxGeometry)
  // =========================================================================
  private static buildAvianWader(
    species: Species,
    parent: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ): void {
    const isTenuicruris = species.id === 'tenuicruris';
    const pelvis = this.makeBone(bones, 'pelvis', parent, [0, 0.56, 0], [-0.08, 0, 0]);
    this.addBox(pelvis, 0.20, 0.18, 0.38, [0, 0.02, 0], [0, 0, 0], m.skinMat);
    this.addBox(pelvis, 0.18, 0.09, 0.34, [0, -0.06, 0.02], [0, 0, 0], m.bellyMat);

    const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.03, 0.16], [0.06, 0, 0]);
    this.addBox(chest, 0.20, 0.19, 0.20, [0, 0.02, 0.06], [0, 0, 0], m.bellyMat);
    this.addBox(chest, 0.21, 0.055, 0.12, [0, 0.04, 0.11], [0, 0, 0], m.accentMat);

    const neck1 = this.makeBone(bones, 'neck_01', chest, [0, 0.10, 0.10], [-0.24, 0, 0]);
    this.addBox(neck1, 0.11, 0.12, 0.11, [0, 0.04, 0.03], [0, 0, 0], isTenuicruris ? m.skinMat : m.secondaryMat);
    const head = this.makeBone(bones, 'head', neck1, [0, 0.10, 0.04], [0.24, 0, 0]);
    this.addBox(head, 0.13, 0.11, 0.16, [0, 0.01, 0.03], [0, 0, 0], isTenuicruris ? m.skinMat : m.secondaryMat);
    this.addBox(head, 0.135, 0.045, 0.165, [0, 0.06, 0.03], [0, 0, 0], m.accentMat);
    this.addBox(head, 0.044, 0.038, isTenuicruris ? 0.24 : 0.22, [0, -0.004, 0.20], [0.04, 0, 0], m.accentMat);
    if (isTenuicruris) {
      // Tenuicruris piscanexum: sharp toothed enantiornithine wading bill!
      this.addToothRow(head, 4, 0.016, -0.020, 0.14, 0.29, 0.008, 0.015, true, m.teethMat);
      const jaw = this.makeBone(bones, 'jaw', head, [0, -0.026, 0.09], [0, 0, 0]);
      this.addBox(jaw, 0.038, 0.024, 0.19, [0, -0.006, 0.11], [0, 0, 0], m.secondaryMat);
    }
    this.addPixelEyes(head, 0.068, 0.025, 0.06, 0.028, m.eyeMat, m.accentMat, m.accentMat);

    for (const side of [-1, 1] as const) {
      const suf = side < 0 ? 'L' : 'R';
      const w1 = this.makeBone(bones, `wing_${suf}`, chest, [side * 0.11, 0.04, 0.02], [0, 0, -side * 1.24]);
      this.addBox(w1, 0.28, 0.038, 0.22, [side * 0.14, 0, -0.06], [0, 0, 0], m.skinMat);
      const w2 = this.makeBone(bones, `wing_tip_${suf}`, w1, [side * 0.27, 0, -0.05], [0, 0, 0]);
      this.addBox(w2, 0.24, 0.028, 0.14, [side * 0.12, 0, -0.04], [0, -side * 0.18, 0], m.accentMat);
    }

    for (const side of [-1, 1] as const) {
      const suf = side < 0 ? 'L' : 'R';
      const thigh = this.makeBone(bones, `thigh_${suf}`, pelvis, [side * 0.075, -0.08, 0.0], [0.10, 0, 0]);
      this.addBox(thigh, 0.042, isTenuicruris ? 0.22 : 0.18, 0.042, [0, isTenuicruris ? -0.11 : -0.09, 0], [0, 0, 0], m.accentMat);
      const shin = this.makeBone(bones, `shin_${suf}`, thigh, [0, isTenuicruris ? -0.22 : -0.18, 0], [-0.06, 0, 0]);
      this.addBox(shin, 0.030, isTenuicruris ? 0.36 : 0.30, 0.030, [0, isTenuicruris ? -0.18 : -0.15, 0], [0, 0, 0], m.accentMat);
      this.addBox(shin, 0.10, 0.024, 0.13, [0, isTenuicruris ? -0.36 : -0.30, 0.04], [0, 0, 0], m.accentMat);
    }

    const t1 = this.makeBone(bones, 'tail_01', pelvis, [0, 0.03, -0.19], [0.06, 0, 0]);
    this.addBox(t1, 0.16, 0.03, 0.20, [0, 0, -0.10], [0, 0, 0], m.accentMat);
  }

  // =========================================================================
  // 22. ALBERTA ENANTIORNITHINE (TMP 79.14.247 — Iridescent Bronze/Ochre Clawed Bird + Ribbon Tail!)
  // =========================================================================
  private static buildAvianEnantiornithine(
    species: Species,
    parent: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ): void {
    const isSchizooura = species.id === 'schizooura' || Boolean(species.traits.forkedTailFan);
    const isToothless = isSchizooura || Boolean(species.traits.toothlessBeak);

    const pelvis = this.makeBone(bones, 'pelvis', parent, [0, 0.42, 0], [-0.10, 0, 0]);
    // Iridescent dark-bronze/slate-teal back & warm ochre/cream belly
    this.addBox(pelvis, 0.20, 0.18, 0.36, [0, 0.02, 0], [0, 0, 0], m.skinMat);
    this.addBox(pelvis, 0.18, 0.08, 0.32, [0, -0.06, 0.02], [0, 0, 0], m.bellyMat);

    const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.04, 0.15], [0.08, 0, 0]);
    this.addBox(chest, 0.22, 0.19, 0.22, [0, 0.02, 0.06], [0, 0, 0], m.skinMat);
    if (isSchizooura) {
      // Schizooura lii: Fiery rust-amber ornithurine breast bib + slate-teal wing coverts
      this.addBox(chest, 0.20, 0.11, 0.20, [0, -0.05, 0.09], [0.08, 0, 0], m.accentMat);
      this.addBox(chest, 0.23, 0.07, 0.20, [0, 0.09, 0.04], [0, 0, 0], m.secondaryMat);
    } else {
      // Iridescent teal-bronze shoulder cape
      this.addBox(chest, 0.23, 0.07, 0.20, [0, 0.09, 0.04], [0, 0, 0], m.accentMat);
    }

    const neck1 = this.makeBone(bones, 'neck_01', chest, [0, 0.08, 0.14], [-0.26, 0, 0]);
    this.addBox(neck1, 0.11, 0.12, 0.12, [0, 0.04, 0.04], [0, 0, 0], m.skinMat);
    const head = this.makeBone(bones, 'head', neck1, [0, 0.08, 0.08], [0.22, 0, 0]);
    this.addBox(head, 0.13, 0.12, 0.17, [0, 0.02, 0.05], [0, 0, 0], isSchizooura ? m.skinMat : m.accentMat);
    if (isSchizooura) {
      // Cheek / crown plumage patch
      this.addBox(head, 0.136, 0.05, 0.12, [0, 0.06, 0.04], [0, 0, 0], m.secondaryMat);
      this.addBox(head, 0.138, 0.04, 0.08, [0, -0.02, 0.07], [0, 0, 0], m.accentMat);
    }

    if (isToothless) {
      // Tapered toothless keratin ornithurine beak (ZERO teeth!)
      this.addBox(head, 0.062, 0.048, 0.12, [0, -0.004, 0.17], [0.05, 0, 0], m.beakMat);
      this.addBox(head, 0.036, 0.030, 0.09, [0, -0.012, 0.26], [0.10, 0, 0], m.hornMat);
      this.addPixelEyes(head, 0.068, 0.03, 0.08, 0.03, m.eyeMat, m.darkMat, m.darkMat);
      const jaw = this.makeBone(bones, 'jaw', head, [0, -0.028, 0.09], [0, 0, 0]);
      this.addBox(jaw, 0.050, 0.024, 0.16, [0, -0.005, 0.10], [0, 0, 0], m.beakMat);
    } else {
      // Toothed enantiornithine snout + crisp amber eyes
      this.addBox(head, 0.062, 0.052, 0.17, [0, -0.005, 0.19], [0.04, 0, 0], m.secondaryMat);
      this.addPixelEyes(head, 0.068, 0.03, 0.08, 0.03, m.eyeMat, m.darkMat, m.darkMat);
      const jaw = this.makeBone(bones, 'jaw', head, [0, -0.03, 0.09], [0, 0, 0]);
      this.addBox(jaw, 0.054, 0.03, 0.15, [0, -0.006, 0.10], [0, 0, 0], m.secondaryMat);
      this.addToothRow(head, 3, 0.024, -0.018, 0.13, 0.24, 0.009, 0.016, true, m.teethMat);
    }

    // Wings (ornithurine streamlined flight wings on Schizooura; clawed "opposite bird" wings on enantiornithines)
    for (const side of [-1, 1] as const) {
      const suf = side < 0 ? 'L' : 'R';
      const w1 = this.makeBone(bones, `wing_${suf}`, chest, [side * 0.11, 0.05, 0.06], [0, 0, 0]);
      this.addBox(w1, 0.30, 0.04, 0.22, [side * 0.15, 0, -0.04], [0, 0, 0], m.skinMat);
      if (!isSchizooura) {
        // Signature enantiornithine wing-claw cuboids protruding forward from wrist!
        this.addBox(w1, 0.022, 0.022, 0.075, [side * 0.28, 0.01, 0.09], [0.18, -side * 0.25, 0], m.clawMat);
        this.addBox(w1, 0.018, 0.018, 0.055, [side * 0.25, 0.01, 0.08], [0.22, -side * 0.35, 0], m.clawMat);
      } else {
        // Neat ornithurine alula wing covert tuft
        this.addBox(w1, 0.10, 0.026, 0.06, [side * 0.24, 0.016, 0.03], [0, -side * 0.18, 0], m.accentMat);
      }
      const w2 = this.makeBone(bones, `wing_mid_${suf}`, w1, [side * 0.29, 0, -0.03], [0, 0, 0]);
      this.addBox(w2, isSchizooura ? 0.29 : 0.26, 0.032, isSchizooura ? 0.21 : 0.19, [side * (isSchizooura ? 0.145 : 0.13), 0, -0.04], [0, -side * 0.12, 0], m.secondaryMat);
      const w3 = this.makeBone(bones, `wing_tip_${suf}`, w2, [side * (isSchizooura ? 0.28 : 0.25), 0, -0.04], [0, 0, 0]);
      this.addBox(w3, isSchizooura ? 0.24 : 0.20, 0.024, isSchizooura ? 0.14 : 0.13, [side * (isSchizooura ? 0.12 : 0.10), 0, -0.03], [0, -side * 0.20, 0], isSchizooura ? m.skinMat : m.accentMat);
    }

    // Arboreal / shoreline perching legs
    for (const side of [-1, 1] as const) {
      const suf = side < 0 ? 'L' : 'R';
      const thigh = this.makeBone(bones, `thigh_${suf}`, pelvis, [side * 0.07, -0.08, 0.0], [0.18, 0, 0]);
      this.addBox(thigh, 0.045, 0.14, 0.045, [0, -0.07, 0], [0, 0, 0], m.secondaryMat);
      const shin = this.makeBone(bones, `shin_${suf}`, thigh, [0, -0.14, 0], [-0.14, 0, 0]);
      this.addBox(shin, 0.034, 0.16, 0.034, [0, -0.08, 0], [0, 0, 0], m.secondaryMat);
      this.addBox(shin, 0.085, 0.026, 0.12, [0, -0.16, 0.03], [0, 0, 0], m.clawMat);
    }

    // Tail: Schizooura deeply forked V-shaped twin-fan rectrices vs Enantiornithine ribbon streamers!
    const isFeitianius = species.id === 'feitianius';
    const t1 = this.makeBone(bones, 'tail_01', pelvis, [0, 0.04, -0.18], [-0.04, 0, 0]);
    this.addBox(t1, 0.14, 0.035, 0.14, [0, 0, -0.07], [0, 0, 0], m.skinMat);
    const t2 = this.makeBone(bones, 'tail_02', t1, [0, 0, -0.14], [0, 0, 0]);

    if (isSchizooura) {
      // Deeply forked swallow-like twin-fan tail (clear V-notch down the centerline)
      for (const side of [-1, 1]) {
        // Inner fanned rectrices
        this.addBox(t2, 0.072, 0.016, 0.24, [side * 0.068, 0, -0.12], [0, side * 0.24, 0], m.secondaryMat);
        // Outer diverging forked blades
        this.addBox(t2, 0.055, 0.015, 0.34, [side * 0.115, 0.004, -0.17], [0, side * 0.34, 0], m.skinMat);
      }
      const t3 = this.makeBone(bones, 'tail_03', t2, [0, 0, -0.26], [0, 0, 0]);
      for (const side of [-1, 1]) {
        this.addBox(t3, 0.052, 0.014, 0.28, [side * 0.195, 0.005, -0.12], [0, side * 0.38, 0], m.skinMat);
        this.addBox(t3, 0.036, 0.012, 0.18, [side * 0.245, 0.006, -0.19], [0, side * 0.42, 0], m.accentMat);
      }
    } else {
      const plumeMidLen = isFeitianius ? 0.56 : 0.34;
      const plumeTipLen = isFeitianius ? 0.44 : 0.24;
      for (const side of [-1, 1]) {
        this.addBox(
          t2,
          isFeitianius ? 0.052 : 0.045,
          0.016,
          plumeMidLen,
          [side * (isFeitianius ? 0.07 : 0.055), 0, -plumeMidLen * 0.5],
          [0, side * (isFeitianius ? 0.12 : 0.08), 0],
          m.secondaryMat
        );
        if (isFeitianius) {
          // Ornate secondary outer flank streamers for Feitianius paradisi
          this.addBox(t2, 0.034, 0.014, 0.42, [side * 0.12, 0.01, -0.22], [0.04, side * 0.22, 0], m.accentMat);
        }
      }
      const t3 = this.makeBone(bones, 'tail_03', t2, [0, 0, -plumeMidLen], [0, 0, 0]);
      for (const side of [-1, 1]) {
        this.addBox(
          t3,
          isFeitianius ? 0.095 : 0.072,
          0.018,
          plumeTipLen,
          [side * (isFeitianius ? 0.12 : 0.085), 0, -plumeTipLen * 0.5],
          [0, side * (isFeitianius ? 0.16 : 0.10), 0],
          m.accentMat
        );
      }
    }
  }

  // =========================================================================
  // ARCHAEOPTERYX LITHOGRAPHICA (~0.50m Proto-Bird · 2025–2026 Chicago Specimen)
  // Dark charcoal-slate & cream-banded flight-feather wing plates (with inner tertials!),
  // tiny 3-digit wing-claw cuboids, toothed snout, long bony feathered tail, gripping toe pads.
  // =========================================================================
  private static buildArchaeopteryx(
    species: Species,
    parent: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ): void {
    const isJixiangornis = species.id === 'jixiangornis';
    const isYandangornis = species.id === 'yandangornis' || Boolean(species.traits.longLeggedParavian);
    const hipY = isYandangornis ? 0.58 : 0.44;
    const pelvis = this.makeBone(bones, 'pelvis', parent, [0, hipY, 0], [-0.08, 0, 0]);
    this.addBox(pelvis, 0.20, 0.17, 0.34, [0, 0.02, 0], [0, 0, 0], m.skinMat);
    this.addBox(pelvis, 0.17, 0.07, 0.30, [0, -0.055, 0.02], [0, 0, 0], m.bellyMat);

    const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.04, 0.14], [0.08, 0, 0]);
    this.addBox(chest, 0.22, 0.18, 0.24, [0, 0.02, 0.06], [0, 0, 0], m.skinMat);
    // Banded shoulder mantle plumage
    this.addBox(chest, 0.23, 0.055, 0.18, [0, 0.085, 0.04], [0, 0, 0], m.secondaryMat);

    const neck1 = this.makeBone(bones, 'neck_01', chest, [0, 0.07, 0.16], [-0.28, 0, 0]);
    this.addBox(neck1, 0.105, isYandangornis ? 0.16 : 0.13, 0.12, [0, 0.06, 0.04], [0, 0, 0], m.skinMat);
    const head = this.makeBone(bones, 'head', neck1, [0, isYandangornis ? 0.13 : 0.10, 0.07], [0.26, 0, 0]);
    this.addBox(head, 0.125, 0.115, 0.16, [0, 0.015, 0.04], [0, 0, 0], m.skinMat);
    // Agile bird beak (toothless on Jixiangornis & Yandangornis, toothed on Jurassic Archaeopteryx)
    this.addBox(head, 0.064, 0.052, isJixiangornis ? 0.19 : 0.17, [0, -0.008, 0.18], [0.04, 0, 0], m.accentMat);
    this.addPixelEyes(head, 0.064, 0.028, 0.08, 0.03, m.eyeMat, m.darkMat, m.darkMat);
    const jaw = this.makeBone(bones, 'jaw', head, [0, -0.032, 0.08], [0, 0, 0]);
    this.addBox(jaw, 0.054, 0.026, isJixiangornis ? 0.17 : 0.16, [0, -0.005, 0.10], [0, 0, 0], m.accentMat);
    if (!isJixiangornis && !isYandangornis) {
      this.addToothRow(head, 5, 0.024, -0.024, 0.12, 0.25, 0.008, 0.014, true, m.teethMat);
    }

    // Flight-feather wing plates + clawed wingtips (slightly sleeker running wings on Yandangornis)
    const wScale = isYandangornis ? 0.82 : isJixiangornis ? 1.08 : 1.0;
    for (const side of [-1, 1] as const) {
      const suf = side < 0 ? 'L' : 'R';
      const w1 = this.makeBone(bones, `wing_${suf}`, chest, [side * 0.11, 0.05, 0.06], [0, isYandangornis ? -side * 0.25 : 0, 0]);
      this.addBox(w1, 0.30 * wScale, 0.038, 0.25 * wScale, [side * 0.15 * wScale, 0, -0.06], [0, 0, 0], m.skinMat);
      this.addBox(w1, 0.28 * wScale, 0.022, 0.06, [side * 0.14 * wScale, 0.014, -0.15 * wScale], [0, 0, 0], m.secondaryMat);
      // 3 curved early-bird wing-claw cuboids protruding forward from wrist
      this.addBox(w1, 0.018, 0.018, 0.072, [side * 0.28 * wScale, 0.008, 0.095], [0.18, -side * 0.22, 0], m.clawMat);
      this.addBox(w1, 0.016, 0.016, 0.084, [side * 0.30 * wScale, 0.005, 0.105], [0.16, -side * 0.14, 0], m.clawMat);
      this.addBox(w1, 0.015, 0.015, 0.056, [side * 0.25 * wScale, 0.010, 0.082], [0.22, -side * 0.32, 0], m.clawMat);

      const w2 = this.makeBone(bones, `wing_mid_${suf}`, w1, [side * 0.29 * wScale, 0, -0.04], [0, 0, 0]);
      this.addBox(w2, 0.28 * wScale, 0.030, 0.22 * wScale, [side * 0.14 * wScale, 0, -0.05], [0, -side * 0.10, 0], m.skinMat);
      this.addBox(w2, 0.26 * wScale, 0.020, 0.055, [side * 0.13 * wScale, 0.012, -0.13 * wScale], [0, -side * 0.10, 0], m.secondaryMat);

      const w3 = this.makeBone(bones, `wing_tip_${suf}`, w2, [side * 0.27 * wScale, 0, -0.05], [0, 0, 0]);
      this.addBox(w3, 0.22 * wScale, 0.022, 0.15 * wScale, [side * 0.11 * wScale, 0, -0.04], [0, -side * 0.18, 0], m.darkMat);
      this.addBox(w3, 0.16 * wScale, 0.018, 0.045, [side * 0.08 * wScale, 0.010, -0.09 * wScale], [0, -side * 0.18, 0], m.secondaryMat);
    }

    // Feathered thighs + slender legs (elongated cursorial roadrunner-like legs on Yandangornis!)
    const thighH = isYandangornis ? 0.22 : 0.16;
    const shinH = isYandangornis ? 0.28 : 0.18;
    for (const side of [-1, 1] as const) {
      const suf = side < 0 ? 'L' : 'R';
      const thigh = this.makeBone(bones, `thigh_${suf}`, pelvis, [side * 0.075, -0.07, 0.0], [0.16, 0, 0]);
      this.addBox(thigh, 0.068, thighH, 0.072, [0, -thighH * 0.45, 0], [0, 0, 0], m.skinMat);
      const shin = this.makeBone(bones, `shin_${suf}`, thigh, [0, -thighH * 0.94, 0], [-0.14, 0, 0]);
      this.addBox(shin, 0.036, shinH, 0.036, [0, -shinH * 0.5, 0], [0, 0, 0], m.accentMat);
      // Gripping toe pads (3 forward toes + hallux)
      this.addBox(shin, 0.095, 0.024, 0.13, [0, -shinH, 0.035], [0, 0, 0], m.clawMat);
      this.addBox(shin, 0.028, 0.020, 0.055, [0, -shinH, -0.05], [0, 0, 0], m.clawMat);
    }

    // Long bony feathered frond tail (4 articulated segments with banded lateral feather plates!)
    let prevTail = pelvis;
    const tailSegs = [
      { name: 'tail_01', zOff: -0.17, len: isYandangornis ? 0.24 : 0.20, vaneW: 0.17, band: false },
      { name: 'tail_02', zOff: isYandangornis ? -0.23 : -0.19, len: isYandangornis ? 0.25 : 0.22, vaneW: 0.20, band: true },
      { name: 'tail_03', zOff: isYandangornis ? -0.24 : -0.21, len: isYandangornis ? 0.25 : 0.22, vaneW: 0.22, band: false },
      { name: 'tail_04', zOff: isYandangornis ? -0.24 : -0.21, len: 0.20, vaneW: 0.16, band: true },
    ];
    for (const seg of tailSegs) {
      const t = this.makeBone(bones, seg.name, prevTail, [0, seg.name === 'tail_01' ? 0.03 : 0, seg.zOff], [0, 0, 0]);
      this.addBox(t, 0.045, 0.04, seg.len, [0, 0, -seg.len * 0.5], [0, 0, 0], m.skinMat);
      this.addBox(t, seg.vaneW, 0.018, seg.len * 0.96, [0, 0, -seg.len * 0.5], [0, 0, 0], seg.band ? m.secondaryMat : m.skinMat);
      prevTail = t;
    }
  }

  // =========================================================================
  // BISHOPS WHITMOREI (~0.28m Early Gondwanan Ausktribosphenid Mammal)
  // Warm russet-brown pixel fur, pale silver-tan belly, pointed whiskered snout,
  // rounded ears, nimble 4-toed paws, and slender tail.
  // =========================================================================
  private static buildGondwananMammal(
    species: Species,
    parent: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ): void {
    if (species.id === 'borikenomys_praecursor' || Boolean(species.traits.caribbeanIslandRodent)) {
      // BORIKENOMYS PRAECURSOR (~0.18m Early Oligocene Puerto Rican Caviomorph Island Rodent)
      const pelvis = this.makeBone(bones, 'pelvis', parent, [0, 0.14, -0.02], [0, 0, 0]);
      this.addBox(pelvis, 0.24, 0.18, 0.28, [0, 0.02, 0], [0, 0, 0], m.skinMat);
      this.addBox(pelvis, 0.20, 0.06, 0.25, [0, -0.05, 0.01], [0, 0, 0], m.bellyMat);

      const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.01, 0.14], [0, 0, 0]);
      this.addBox(chest, 0.22, 0.17, 0.24, [0, 0.02, 0.10], [0, 0, 0], m.skinMat);
      this.addBox(chest, 0.18, 0.055, 0.21, [0, -0.048, 0.10], [0, 0, 0], m.bellyMat);

      const neck1 = this.makeBone(bones, 'neck_01', chest, [0, 0.02, 0.20], [0, 0, 0]);
      this.addBox(neck1, 0.16, 0.13, 0.08, [0, 0, 0.03], [0, 0, 0], m.secondaryMat);

      const head = this.makeBone(bones, 'head', neck1, [0, 0.02, 0.07], [0.06, 0, 0]);
      this.addBox(head, 0.17, 0.14, 0.18, [0, 0.01, 0.07], [0, 0, 0], m.skinMat);
      this.addBox(head, 0.11, 0.09, 0.11, [0, -0.015, 0.19], [0.04, 0, 0], m.accentMat);
      this.addBox(head, 0.045, 0.032, 0.032, [0, 0.005, 0.25], [0, 0, 0], m.darkMat);
      // Rounded caviomorph ears & signature bright chisel incisors
      for (const side of [-1, 1] as const) {
        this.addBox(head, 0.045, 0.072, 0.026, [side * 0.085, 0.095, 0.03], [0, side * 0.25, -side * 0.22], m.secondaryMat);
        this.addBox(head, 0.018, 0.048, 0.016, [side * 0.016, -0.068, 0.225], [0.12, 0, 0], m.teethMat);
      }
      this.addPixelEyes(head, 0.088, 0.032, 0.125, 0.036, m.eyeMat, m.darkMat, m.darkMat);

      const jaw = this.makeBone(bones, 'jaw', head, [0, -0.042, 0.08], [0, 0, 0]);
      this.addBox(jaw, 0.10, 0.036, 0.14, [0, -0.01, 0.07], [0, 0, 0], m.bellyMat);

      for (const side of [-1, 1] as const) {
        const suf = side < 0 ? 'L' : 'R';
        const fl = this.makeBone(bones, `leg_fore_${suf}`, chest, [side * 0.105, -0.045, 0.11], [0, 0, 0]);
        this.addBox(fl, 0.052, 0.105, 0.055, [0, -0.05, 0], [0, 0, 0], m.secondaryMat);
        this.addBox(fl, 0.065, 0.022, 0.085, [0, -0.10, 0.02], [0, 0, 0], m.accentMat);

        const hl = this.makeBone(bones, `leg_hind_${suf}`, pelvis, [side * 0.115, -0.035, -0.04], [0, 0, 0]);
        this.addBox(hl, 0.065, 0.115, 0.078, [0, -0.055, 0], [0, 0, 0], m.secondaryMat);
        this.addBox(hl, 0.072, 0.024, 0.115, [0, -0.11, 0.032], [0, 0, 0], m.accentMat);
      }

      const t1 = this.makeBone(bones, 'tail_01', pelvis, [0, 0.0, -0.14], [-0.08, 0, 0]);
      this.addBox(t1, 0.055, 0.050, 0.16, [0, 0, -0.08], [0, 0, 0], m.secondaryMat);
      const t2 = this.makeBone(bones, 'tail_02', t1, [0, 0, -0.15], [0.06, 0, 0]);
      this.addBox(t2, 0.040, 0.038, 0.16, [0, 0, -0.08], [0, 0, 0], m.accentMat);
      const t3 = this.makeBone(bones, 'tail_03', t2, [0, 0, -0.15], [0.06, 0, 0]);
      this.addBox(t3, 0.028, 0.028, 0.14, [0, 0, -0.07], [0, 0, 0], m.darkMat);
      return;
    }

    if (species.id === 'steropodon') {
      // STEROPODON GALMANI (~0.48m Early Platypus-Like Monotreme · Griman Creek Fm., Lightning Ridge NSW)
      // Wet-chocolate brown & russet-slate pixel fur, warm cream-buff belly, slate-grey duck-like bill
      // with tiny ancestral cheek teeth, short sprawling webbed limbs, nested FK neck & broad flattened beaver tail!
      const pelvis = this.makeBone(bones, 'pelvis', parent, [0, 0.135, -0.02], [0, 0, 0]);
      // Compact otter/platypus lower torso + russet-slate flanks + cream-buff belly
      this.addBox(pelvis, 0.28, 0.155, 0.34, [0, 0.01, 0], [0, 0, 0], m.skinMat);
      this.addBox(pelvis, 0.295, 0.075, 0.28, [0, -0.015, 0], [0, 0, 0], m.secondaryMat);
      this.addBox(pelvis, 0.23, 0.055, 0.31, [0, -0.056, 0.01], [0, 0, 0], m.bellyMat);

      const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.005, 0.16], [0, 0, 0]);
      this.addBox(chest, 0.27, 0.15, 0.26, [0, 0.01, 0.10], [0, 0, 0], m.skinMat);
      this.addBox(chest, 0.285, 0.072, 0.22, [0, -0.012, 0.10], [0, 0, 0], m.secondaryMat);
      this.addBox(chest, 0.22, 0.052, 0.23, [0, -0.052, 0.10], [0, 0, 0], m.bellyMat);

      // Nested FK neck_01 -> neck_02 -> head for smooth creek-bottom probing & shoreline sniffing
      const neck1 = this.makeBone(bones, 'neck_01', chest, [0, 0.012, 0.22], [0, 0, 0]);
      this.addBox(neck1, 0.21, 0.125, 0.085, [0, 0, 0.032], [0, 0, 0], m.skinMat);
      this.addBox(neck1, 0.17, 0.042, 0.075, [0, -0.048, 0.032], [0, 0, 0], m.bellyMat);

      const neck2 = this.makeBone(bones, 'neck_02', neck1, [0, 0.006, 0.068], [0, 0, 0]);
      this.addBox(neck2, 0.195, 0.118, 0.068, [0, 0, 0.025], [0, 0, 0], m.secondaryMat);

      const head = this.makeBone(bones, 'head', neck2, [0, 0.008, 0.056], [0.03, 0, 0]);
      this.addBox(head, 0.195, 0.125, 0.175, [0, 0.006, 0.055], [0, 0, 0], m.skinMat);
      this.addBox(head, 0.15, 0.04, 0.12, [0, -0.046, 0.055], [0, 0, 0], m.bellyMat);

      // Wide leathery slate-grey duck-like bill (electroreceptive shield + flared tip + nostril bumps)
      this.addBox(head, 0.172, 0.040, 0.21, [0, -0.016, 0.215], [0.04, 0, 0], m.accentMat);
      this.addBox(head, 0.198, 0.030, 0.105, [0, -0.021, 0.315], [0.02, 0, 0], m.accentMat);
      this.addBox(head, 0.186, 0.016, 0.055, [0, -0.024, 0.362], [0, 0, 0], m.darkMat);
      // Nostril ridges on upper bill
      for (const side of [-1, 1]) {
        this.addBox(head, 0.024, 0.014, 0.032, [side * 0.038, 0.006, 0.285], [0, 0, 0], m.darkMat);
        // Tiny pale ancestral cheek teeth (upper molars preserved in opalized Steropodon!)
        for (let t = 0; t < 3; t++) {
          this.addBox(head, 0.015, 0.018, 0.018, [side * 0.064, -0.038, 0.145 + t * 0.024], [0, 0, 0], m.clawMat);
        }
      }
      // Glossy dark platypus eyes with subtle warm buff cheek fleck
      this.addPixelEyes(head, 0.098, 0.032, 0.095, 0.030, m.eyeMat, m.darkMat, m.darkMat);
      for (const side of [-1, 1]) {
        this.addBox(head, 0.016, 0.018, 0.032, [side * 0.098, 0.008, 0.075], [0, 0, 0], m.bellyMat);
      }

      const jaw = this.makeBone(bones, 'jaw', head, [0, -0.042, 0.095], [0, 0, 0]);
      this.addBox(jaw, 0.148, 0.026, 0.23, [0, -0.005, 0.115], [0, 0, 0], m.accentMat);
      for (const side of [-1, 1]) {
        // Matching lower ancestral cheek teeth (three tribosphenic-like molar cusps!)
        for (let t = 0; t < 3; t++) {
          this.addBox(jaw, 0.014, 0.016, 0.017, [side * 0.056, 0.012, 0.05 + t * 0.024], [0, 0, 0], m.clawMat);
        }
      }

      // 4 Short Sprawling Webbed Paddling Limbs (slate-grey fanned paddle webbing + tiny digging claws)
      for (const side of [-1, 1] as const) {
        const suf = side < 0 ? 'L' : 'R';
        const fl = this.makeBone(bones, `leg_fore_${suf}`, chest, [side * 0.145, -0.042, 0.12], [0, 0, side * 0.34]);
        this.addBox(fl, 0.068, 0.095, 0.068, [0, -0.046, 0], [0, 0, 0], m.secondaryMat);
        this.addBox(fl, 0.132, 0.022, 0.135, [side * 0.025, -0.090, 0.028], [0, -side * 0.12, 0], m.accentMat);
        this.addBox(fl, 0.095, 0.016, 0.032, [side * 0.025, -0.092, 0.098], [0, 0, 0], m.darkMat);

        const hl = this.makeBone(bones, `leg_hind_${suf}`, pelvis, [side * 0.155, -0.042, -0.065], [0, 0, side * 0.32]);
        this.addBox(hl, 0.072, 0.10, 0.075, [0, -0.048, 0], [0, 0, 0], m.secondaryMat);
        this.addBox(hl, 0.135, 0.022, 0.145, [side * 0.025, -0.095, 0.025], [0, side * 0.14, 0], m.accentMat);
        this.addBox(hl, 0.095, 0.016, 0.032, [side * 0.025, -0.096, 0.10], [0, 0, 0], m.darkMat);
      }

      // Broad Flattened 4-Segment Nested FK Beaver/Platypus Swimming Tail!
      const t1 = this.makeBone(bones, 'tail_01', pelvis, [0, -0.01, -0.17], [-0.04, 0, 0]);
      this.addBox(t1, 0.165, 0.064, 0.135, [0, 0, -0.068], [0, 0, 0], m.secondaryMat);
      const t2 = this.makeBone(bones, 'tail_02', t1, [0, 0, -0.13], [0, 0, 0]);
      this.addBox(t2, 0.225, 0.042, 0.165, [0, 0, -0.082], [0, 0, 0], m.skinMat);
      this.addBox(t2, 0.195, 0.018, 0.155, [0, -0.022, -0.082], [0, 0, 0], m.darkMat);
      const t3 = this.makeBone(bones, 'tail_03', t2, [0, 0, -0.158], [0.02, 0, 0]);
      this.addBox(t3, 0.215, 0.034, 0.155, [0, 0, -0.076], [0, 0, 0], m.secondaryMat);
      const t4 = this.makeBone(bones, 'tail_04', t3, [0, 0, -0.148], [0.02, 0, 0]);
      this.addBox(t4, 0.145, 0.026, 0.115, [0, 0, -0.056], [0, 0, 0], m.darkMat);
      return;
    }

    if (species.id === 'albanerpetontid') {
      // ALBANERPETON POCKET SALAMANDER (~0.22m burrowing Cretaceous lissamphibian with interlocking neck,
      // broad dermal-scaled skull, sticky ballistic tongue pad, and keeled tail)
      const pelvis = this.makeBone(bones, 'pelvis', parent, [0, 0.12, 0], [0, 0, 0]);
      this.addBox(pelvis, 0.22, 0.13, 0.30, [0, 0.01, 0], [0, 0, 0], m.skinMat);
      this.addBox(pelvis, 0.18, 0.05, 0.26, [0, -0.045, 0], [0, 0, 0], m.bellyMat);

      const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.005, 0.15], [0, 0, 0]);
      this.addBox(chest, 0.21, 0.13, 0.22, [0, 0.01, 0.09], [0, 0, 0], m.skinMat);
      this.addBox(chest, 0.17, 0.05, 0.19, [0, -0.045, 0.09], [0, 0, 0], m.bellyMat);
      // Bony dermal scale crest plates down back
      this.addBox(chest, 0.09, 0.032, 0.20, [0, 0.075, 0.09], [0, 0, 0], m.accentMat);

      const neck1 = this.makeBone(bones, 'neck_01', chest, [0, 0.01, 0.19], [0, 0, 0]);
      this.addBox(neck1, 0.19, 0.11, 0.08, [0, 0, 0.02], [0, 0, 0], m.secondaryMat);

      const head = this.makeBone(bones, 'head', neck1, [0, 0.01, 0.06], [0.02, 0, 0]);
      // Broad wedge-shaped burrowing salamander skull + golden orbital eyes
      this.addBox(head, 0.23, 0.10, 0.20, [0, 0.01, 0.08], [0.04, 0, 0], m.skinMat);
      this.addBox(head, 0.18, 0.07, 0.10, [0, -0.005, 0.18], [0.08, 0, 0], m.accentMat);
      this.addPixelEyes(head, 0.105, 0.042, 0.11, 0.042, m.eyeMat, m.secondaryMat, m.darkMat);

      const jaw = this.makeBone(bones, 'jaw', head, [0, -0.036, 0.07], [0, 0, 0]);
      this.addBox(jaw, 0.18, 0.032, 0.17, [0, -0.005, 0.09], [0, 0, 0], m.bellyMat);

      // 4 Sprawling 4-toed salamander limbs
      for (const side of [-1, 1] as const) {
        const suf = side < 0 ? 'L' : 'R';
        const fl = this.makeBone(bones, `leg_fore_${suf}`, chest, [side * 0.11, -0.04, 0.12], [0, 0, side * 0.34]);
        this.addBox(fl, 0.055, 0.10, 0.055, [0, -0.05, 0], [0, 0, 0], m.secondaryMat);
        this.addBox(fl, 0.08, 0.022, 0.08, [side * 0.02, -0.095, 0.02], [0, 0, 0], m.accentMat);

        const hl = this.makeBone(bones, `leg_hind_${suf}`, pelvis, [side * 0.12, -0.04, -0.06], [0, 0, side * 0.34]);
        this.addBox(hl, 0.062, 0.105, 0.062, [0, -0.05, 0], [0, 0, 0], m.secondaryMat);
        this.addBox(hl, 0.09, 0.022, 0.09, [side * 0.02, -0.10, 0.02], [0, 0, 0], m.accentMat);
      }

      // Keeled amphibious tail
      const t1 = this.makeBone(bones, 'tail_01', pelvis, [0, 0, -0.15], [-0.04, 0, 0]);
      this.addBox(t1, 0.08, 0.09, 0.18, [0, 0, -0.09], [0, 0, 0], m.skinMat);
      const t2 = this.makeBone(bones, 'tail_02', t1, [0, 0, -0.18], [0, 0, 0]);
      this.addBox(t2, 0.055, 0.075, 0.20, [0, 0, -0.10], [0, 0, 0], m.secondaryMat);
      const t3 = this.makeBone(bones, 'tail_03', t2, [0, 0, -0.19], [0.02, 0, 0]);
      this.addBox(t3, 0.036, 0.055, 0.16, [0, 0, -0.08], [0, 0, 0], m.accentMat);
      return;
    }

    const isMultituberculate = species.id === 'multituberculate';
    const isEuharamiyida = species.id === 'euharamiyida' || Boolean(species.traits.glidingPatagium);
    const isHaramiyida =
      species.id === 'haramiyida' || isEuharamiyida || Boolean(species.traits.bushySquirrelTail);
    const isGondwanatheria =
      species.id === 'gondwanatheria' || Boolean(species.traits.marmotChunkyBody);
    const isPachygenelus =
      species.id === 'pachygenelus_monus' || Boolean(species.traits.sleekShrewTritheledont);

    const torsoW = isGondwanatheria ? 0.32 : isPachygenelus ? 0.20 : 0.24;
    const torsoH = isGondwanatheria ? 0.23 : isPachygenelus ? 0.155 : 0.19;
    const pelvis = this.makeBone(bones, 'pelvis', parent, [0, isPachygenelus ? 0.18 : 0.20, 0], [0, 0, 0]);
    this.addBox(pelvis, torsoW, torsoH, isPachygenelus ? 0.38 : 0.36, [0, 0.02, 0], [0, 0, 0], m.skinMat);
    this.addBox(pelvis, torsoW * 0.84, 0.075, 0.32, [0, -0.06, 0.01], [0, 0, 0], m.bellyMat);
    if (isPachygenelus) {
      this.addBox(pelvis, torsoW * 0.72, 0.045, 0.34, [0, 0.09, 0], [0, 0, 0], m.secondaryMat);
    }
    if (isGondwanatheria) {
      // Dark banded dorsal fur saddle across stout marmot-like back
      this.addBox(pelvis, torsoW * 0.96, 0.07, 0.11, [0, 0.11, -0.04], [0, 0, 0], m.secondaryMat);
    }

    const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.01, 0.16], [0, 0, 0]);
    this.addBox(chest, torsoW * 0.96, torsoH * 0.95, isPachygenelus ? 0.28 : 0.25, [0, 0.015, 0.09], [0, 0, 0], m.skinMat);
    this.addBox(chest, torsoW * 0.80, 0.065, 0.22, [0, -0.055, 0.09], [0, 0, 0], m.bellyMat);
    if (isPachygenelus) {
      this.addBox(chest, torsoW * 0.70, 0.045, 0.24, [0, 0.085, 0.09], [0, 0, 0], m.secondaryMat);
    }
    if (isGondwanatheria) {
      this.addBox(chest, torsoW * 0.92, 0.065, 0.10, [0, 0.105, 0.11], [0, 0, 0], m.secondaryMat);
    }
    if (isEuharamiyida) {
      // Gliding patagium skin membrane folds tucked neatly between fore & hind flanks
      for (const side of [-1, 1]) {
        this.addBox(chest, 0.09, 0.022, 0.26, [side * 0.145, -0.015, 0.01], [0, 0, -side * 0.14], m.secondaryMat);
        this.addBox(chest, 0.06, 0.018, 0.24, [side * 0.18, -0.02, 0.01], [0, 0, -side * 0.16], m.accentMat);
      }
    }

    const neck1 = this.makeBone(bones, 'neck_01', chest, [0, 0.03, isPachygenelus ? 0.22 : 0.20], [0, 0, 0]);
    this.addBox(neck1, isGondwanatheria ? 0.22 : isPachygenelus ? 0.135 : 0.15, isGondwanatheria ? 0.16 : isPachygenelus ? 0.115 : 0.13, 0.11, [0, 0, 0.03], [0, 0, 0], m.skinMat);

    const head = this.makeBone(bones, 'head', neck1, [0, 0.02, 0.09], [0.06, 0, 0]);
    this.addBox(
      head,
      isGondwanatheria ? 0.24 : isHaramiyida ? 0.19 : isPachygenelus ? 0.155 : 0.17,
      isGondwanatheria ? 0.17 : isHaramiyida ? 0.155 : isPachygenelus ? 0.125 : 0.14,
      0.19,
      [0, 0.01, 0.06],
      [0, 0, 0],
      m.skinMat
    );
    if (isGondwanatheria) {
      // Vintana / Adalatherium flared cheek flanges
      for (const side of [-1, 1]) {
        this.addBox(head, 0.045, 0.085, 0.09, [side * 0.125, -0.015, 0.05], [0, 0, side * 0.18], m.secondaryMat);
      }
    }
    // Pointed shrew snout (sleek tapered muzzle on Pachygenelus!) or squirrel-like compact rounded muzzle + crisp whiskers
    this.addBox(
      head,
      isGondwanatheria ? 0.14 : isHaramiyida ? 0.115 : isPachygenelus ? 0.082 : 0.095,
      isGondwanatheria ? 0.11 : isHaramiyida ? 0.095 : isPachygenelus ? 0.072 : 0.085,
      isGondwanatheria ? 0.14 : isHaramiyida ? 0.14 : isPachygenelus ? 0.21 : 0.18,
      [0, -0.018, isGondwanatheria || isHaramiyida ? 0.18 : isPachygenelus ? 0.23 : 0.21],
      [0.05, 0, 0],
      m.accentMat
    );
    this.addBox(head, 0.042, 0.038, 0.042, [0, -0.014, isGondwanatheria || isHaramiyida ? 0.26 : isPachygenelus ? 0.34 : 0.31], [0, 0, 0], m.darkMat);
    // Rounded mammalian pinnae ears
    for (const side of [-1, 1]) {
      this.addBox(
        head,
        0.034,
        isHaramiyida ? 0.092 : isGondwanatheria ? 0.058 : 0.075,
        0.068,
        [side * (isGondwanatheria ? 0.125 : 0.092), isHaramiyida ? 0.095 : 0.085, 0.03],
        [0, 0, -side * 0.18],
        m.secondaryMat
      );
      if (isHaramiyida) {
        this.addBox(head, 0.018, 0.058, 0.040, [side * 0.090, 0.095, 0.048], [0, 0, -side * 0.18], m.bellyMat);
      }
      // Whisker pixel cuboids fanning from snout!
      this.addBox(head, 0.11, 0.010, 0.010, [side * 0.09, -0.02, isGondwanatheria || isHaramiyida ? 0.22 : 0.26], [0, -side * 0.24, 0.08], m.bellyMat);
      this.addBox(head, 0.10, 0.010, 0.010, [side * 0.085, -0.035, isGondwanatheria || isHaramiyida ? 0.21 : 0.25], [0, -side * 0.30, -0.10], m.bellyMat);
    }
    this.addPixelEyes(head, isGondwanatheria ? 0.12 : isHaramiyida ? 0.095 : 0.086, 0.035, 0.12, 0.038, m.eyeMat, m.darkMat, m.darkMat);

    const jaw = this.makeBone(bones, 'jaw', head, [0, -0.05, 0.09], [0, 0, 0]);
    this.addBox(jaw, isGondwanatheria ? 0.12 : 0.085, 0.04, isGondwanatheria || isHaramiyida ? 0.13 : 0.16, [0, -0.005, 0.08], [0, 0, 0], m.bellyMat);
    if (isMultituberculate || isHaramiyida || isGondwanatheria) {
      // Prominent chisel-like gnawing incisors
      this.addBox(head, 0.036, 0.044, 0.024, [0, -0.038, isGondwanatheria || isHaramiyida ? 0.24 : 0.28], [0.06, 0, 0], m.clawMat);
      this.addBox(jaw, 0.030, 0.048, 0.024, [0, 0.022, isGondwanatheria || isHaramiyida ? 0.13 : 0.16], [-0.18, 0, 0], m.clawMat);
    }

    // 4 Nimble scurrying/climbing/digging limbs with clawed paws (stout digging claws on Gondwanatheria!)
    for (const side of [-1, 1] as const) {
      const suf = side < 0 ? 'L' : 'R';
      const fl = this.makeBone(bones, `leg_fore_${suf}`, chest, [side * (isGondwanatheria ? 0.145 : 0.11), -0.06, 0.12], [0, 0, 0]);
      this.addBox(fl, isGondwanatheria ? 0.075 : 0.055, 0.14, isGondwanatheria ? 0.075 : 0.055, [0, -0.07, 0], [0, 0, 0], m.secondaryMat);
      this.addBox(fl, isGondwanatheria ? 0.095 : 0.072, 0.030, isHaramiyida ? 0.105 : 0.09, [0, -0.14, 0.025], [0, 0, 0], m.clawMat);
      if (isGondwanatheria) {
        for (const cx of [-0.025, 0, 0.025]) {
          this.addBox(fl, 0.016, 0.020, 0.055, [cx, -0.145, 0.08], [0.18, 0, 0], m.clawMat);
        }
      }

      const hl = this.makeBone(bones, `leg_hind_${suf}`, pelvis, [side * (isGondwanatheria ? 0.155 : 0.12), -0.06, -0.06], [0, 0, 0]);
      this.addBox(hl, isGondwanatheria ? 0.085 : 0.065, 0.15, isGondwanatheria ? 0.09 : 0.075, [0, -0.07, 0], [0, 0, 0], m.secondaryMat);
      this.addBox(hl, isGondwanatheria ? 0.10 : 0.078, 0.030, isHaramiyida ? 0.12 : 0.105, [0, -0.145, 0.025], [0, 0, 0], m.clawMat);
    }

    if (isHaramiyida) {
      // HARAMIYIDA / EUHARAMIYIDA: Bushy multi-segment nested-FK squirrel-like tail curving gracefully upward!
      const t1 = this.makeBone(bones, 'tail_01', pelvis, [0, 0.01, -0.17], [0.36, 0, 0]);
      this.addBox(t1, 0.12, 0.12, 0.18, [0, 0, -0.09], [0, 0, 0], m.skinMat);
      this.addBox(t1, 0.09, 0.06, 0.16, [0, 0.07, -0.09], [0, 0, 0], m.accentMat);
      const t2 = this.makeBone(bones, 'tail_02', t1, [0, 0.01, -0.17], [0.58, 0, 0]);
      this.addBox(t2, 0.16, 0.17, 0.20, [0, 0, -0.10], [0, 0, 0], m.accentMat);
      this.addBox(t2, 0.11, 0.09, 0.18, [0, 0.09, -0.10], [0, 0, 0], m.bellyMat);
      const t3 = this.makeBone(bones, 'tail_03', t2, [0, 0.01, -0.19], [0.42, 0, 0]);
      this.addBox(t3, 0.17, 0.18, 0.19, [0, 0, -0.095], [0, 0, 0], m.skinMat);
      this.addBox(t3, 0.12, 0.09, 0.17, [0, 0.10, -0.095], [0, 0, 0], m.bellyMat);
      const t4 = this.makeBone(bones, 'tail_04', t3, [0, 0.01, -0.18], [-0.34, 0, 0]);
      this.addBox(t4, 0.12, 0.12, 0.14, [0, 0, -0.07], [0, 0, 0], m.secondaryMat);
    } else if (isGondwanatheria) {
      // Short sturdy marmot-like digging mammal tail
      const t1 = this.makeBone(bones, 'tail_01', pelvis, [0, -0.01, -0.18], [0.08, 0, 0]);
      this.addBox(t1, 0.11, 0.10, 0.14, [0, 0, -0.07], [0, 0, 0], m.secondaryMat);
      const t2 = this.makeBone(bones, 'tail_02', t1, [0, 0, -0.13], [0.12, 0, 0]);
      this.addBox(t2, 0.085, 0.08, 0.12, [0, 0, -0.06], [0, 0, 0], m.accentMat);
    } else {
      // Slender or semi-bushy articulated mammalian tail
      const tailThickness = isMultituberculate ? 1.55 : 1.0;
      const t1 = this.makeBone(bones, 'tail_01', pelvis, [0, -0.01, -0.17], [-0.08, 0, 0]);
      this.addBox(t1, 0.055 * tailThickness, 0.052 * tailThickness, 0.18, [0, 0, -0.09], [0, 0, 0], m.secondaryMat);
      const t2 = this.makeBone(bones, 'tail_02', t1, [0, 0, -0.18], [0, 0, 0]);
      this.addBox(t2, 0.042 * tailThickness, 0.040 * tailThickness, 0.20, [0, 0, -0.10], [0, 0, 0], m.secondaryMat);
      const t3 = this.makeBone(bones, 'tail_03', t2, [0, 0, -0.20], [0.05, 0, 0]);
      this.addBox(t3, 0.030 * tailThickness, 0.028 * tailThickness, 0.18, [0, 0, -0.09], [0, 0, 0], m.accentMat);
    }
  }

  // =========================================================================
  // DEINOSUCHUS SCHWIMMERI (~9.5m Saltwater-Tolerant "Terror Croc" · 2025–2026)
  // Massive broad dark swamp-green & obsidian-banded eusuchian cuboid rig, heavy
  // bulbous snout tip, raised rows of thick armored dorsal osteoderms, huge paddle tail.
  // =========================================================================
  private static buildTerrorCroc(
    species: Species,
    parent: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ): void {
    const isAcaenasuchus = species.id === 'acaenasuchus' || Boolean(species.traits.spikedPseudosuchianArmor);
    const isAcresuchus = species.id === 'acresuchus' || Boolean(species.traits.hornedCaimanSkull);
    const isAdzhosuchus = species.id === 'adzhosuchus' || Boolean(species.traits.shartegosuchidMarsh);
    const isAraripe =
      species.id === 'araripesuchus' ||
      isAdzhosuchus ||
      Boolean(species.traits.nocturnalNotosuchian) ||
      Boolean(species.traits.terrestrialCroc);
    const isShortBroadSnout = Boolean(species.traits.shortBroadSnoutCroc);
    const isFlatArmored = Boolean(species.traits.flatArmoredCroc);
    const isNocturnalNotosuchian = Boolean(species.traits.nocturnalNotosuchian);
    const gatorProfile = species.traits.alligatorSnoutProfile;
    const isAlligator = Boolean(gatorProfile) || species.clade === 'Alligatoridae';
    const hasExtraVentralArmor = Boolean(species.traits.extraVentralArmor);
    const hasFlankBellyBands = Boolean(species.traits.flankBellyBands);

    // Distinct Alligatoridae cranial & body proportions per species (zero identical clones!)
    const gatorDims = (() => {
      switch (gatorProfile) {
        case 'ancestral_medium': // Alligator prenasalis (~1.8m)
          return { torsoW: 1.32, torsoH: 0.58, craniumW: 0.94, craniumH: 0.36, snoutW: 0.74, snoutLen: 1.00, snoutH: 0.26 };
        case 'narrower': // Alligator olseni (~1.7m, slightly narrower snout)
          return { torsoW: 1.24, torsoH: 0.56, craniumW: 0.88, craniumH: 0.34, snoutW: 0.60, snoutLen: 1.08, snoutH: 0.24 };
        case 'compact_short_broad': // Alligator mcgrewi (~1.5m, compact short broad snout)
          return { torsoW: 1.36, torsoH: 0.58, craniumW: 0.98, craniumH: 0.36, snoutW: 0.84, snoutLen: 0.74, snoutH: 0.27 };
        case 'heavy_broad': // Alligator thomsoni (~3.2m, heavy robust broad-skulled)
          return { torsoW: 1.54, torsoH: 0.68, craniumW: 1.16, craniumH: 0.44, snoutW: 0.96, snoutLen: 1.04, snoutH: 0.33 };
        case 'asian_early': // Alligator luicus (~1.8m, early Asian lineage)
          return { torsoW: 1.30, torsoH: 0.58, craniumW: 0.92, craniumH: 0.36, snoutW: 0.70, snoutLen: 0.92, snoutH: 0.26 };
        case 'transitional_american': // Alligator mefferdi (~2.8m, transitional American build)
          return { torsoW: 1.44, torsoH: 0.63, craniumW: 1.04, craniumH: 0.40, snoutW: 0.84, snoutLen: 1.08, snoutH: 0.29 };
        case 'short_deep_crushing': // Alligator munensis (~1.8m, SHORT DEEP BLUNT snail-crushing snout!)
          return { torsoW: 1.46, torsoH: 0.66, craniumW: 1.16, craniumH: 0.52, snoutW: 0.98, snoutLen: 0.62, snoutH: 0.42 };
        case 'giant_heavy': // Alligator hailensis (~4.0m, giant heavy-set Florida fossil gator)
          return { torsoW: 1.62, torsoH: 0.72, craniumW: 1.22, craniumH: 0.46, snoutW: 1.00, snoutLen: 1.12, snoutH: 0.34 };
        case 'sinensis_upturned': // Alligator sinensis (~1.7m, small heavily armored + upturned snout tip!)
          return { torsoW: 1.38, torsoH: 0.60, craniumW: 0.96, craniumH: 0.37, snoutW: 0.76, snoutLen: 0.84, snoutH: 0.27 };
        case 'classic_u_broad': // Alligator mississippiensis (~4.0m, classic broad U-shaped snout)
          return { torsoW: 1.52, torsoH: 0.66, craniumW: 1.12, craniumH: 0.42, snoutW: 0.94, snoutLen: 1.16, snoutH: 0.30 };
        default:
          return null;
      }
    })();

    const pelvis = this.makeBone(bones, 'pelvis', parent, [0, isAraripe ? (isAcaenasuchus ? 0.68 : isAdzhosuchus ? 0.72 : 0.82) : 0.54, 0], [0, 0, 0]);
    // Massive broad low-slung armored torso (slender upright terrestrial stance on Araripesuchus, Adamantinasuchus, Adzhosuchus & Acaenasuchus; custom per-species Alligator proportions!)
    const torsoW = gatorDims
      ? gatorDims.torsoW
      : isAraripe
        ? (isAdzhosuchus ? 0.86 : 0.94)
        : isShortBroadSnout
          ? 1.62
          : isAcresuchus
            ? 1.46
            : isFlatArmored
              ? 1.54
              : 1.38;
    const torsoH = gatorDims
      ? gatorDims.torsoH
      : isAraripe
        ? (isAdzhosuchus ? 0.56 : 0.62)
        : isShortBroadSnout
          ? 0.68
          : isFlatArmored
            ? 0.56
            : 0.62;
    this.addBox(pelvis, torsoW, torsoH, 1.82, [0, 0.08, 0], [0, 0, 0], m.skinMat);
    this.addBox(pelvis, torsoW * 0.88, 0.24, 1.74, [0, -0.26, 0], [0, 0, 0], m.bellyMat);
    if (hasExtraVentralArmor) {
      // Ossified ventral belly armor scutes (Alligator prenasalis & Alligator sinensis)
      for (let vz = -0.72; vz <= 0.72; vz += 0.36) {
        for (const vx of [-torsoW * 0.26, 0, torsoW * 0.26]) {
          this.addBox(pelvis, torsoW * 0.24, 0.08, 0.26, [vx, -0.37, vz], [0, 0, 0], m.accentMat);
        }
      }
    }
    // Transverse camouflage bands (pale yellow-cream flank/belly bands on Alligator sinensis; dark spots on Adamantinasuchus!)
    if (hasFlankBellyBands) {
      for (const bz of [-0.56, -0.06, 0.44]) {
        this.addBox(pelvis, torsoW + 0.05, 0.26, 0.20, [0, -0.02, bz], [0, 0, 0], m.accentMat);
        this.addBox(pelvis, torsoW * 0.94, 0.14, 0.22, [0, -0.20, bz], [0, 0, 0], m.bellyMat);
      }
    } else if (isNocturnalNotosuchian) {
      for (const sx of [-0.46, 0.46]) {
        for (const sz of [-0.55, -0.05, 0.45]) {
          this.addBox(pelvis, 0.08, 0.16, 0.20, [sx, 0.14, sz], [0, 0, 0], m.secondaryMat);
        }
      }
    } else {
      this.addBox(pelvis, torsoW + 0.04, 0.34, 0.34, [0, 0.16, -0.45], [0, 0, 0], m.secondaryMat);
      this.addBox(pelvis, torsoW + 0.04, 0.34, 0.34, [0, 0.16, 0.35], [0, 0, 0], m.secondaryMat);
    }
    // Dorsal osteoderm cuboids (extra-heavy armored rows on A. sinensis & A. prenasalis; spiked on Acaenasuchus!)
    const scuteH = isFlatArmored ? 0.18 : hasExtraVentralArmor ? 0.16 : 0.12;
    for (let rz = -0.68; rz <= 0.68; rz += 0.34) {
      if (isAcaenasuchus) {
        for (const ox of [-0.24, 0.24]) {
          this.addBox(pelvis, 0.16, 0.12, 0.24, [ox, 0.40, rz], [0, 0, 0], m.secondaryMat);
          this.addBox(pelvis, 0.08, 0.22, 0.11, [ox * 1.15, 0.53, rz], [-0.18, 0, -Math.sign(ox) * 0.22], m.hornMat);
        }
        for (const side of [-1, 1]) {
          this.addBox(pelvis, 0.24, 0.09, 0.11, [side * 0.56, 0.18, rz], [0, -side * 0.26, side * 0.14], m.hornMat);
        }
      } else {
        for (const ox of isAraripe ? [-0.28, -0.10, 0.10, 0.28] : [-0.44, -0.15, 0.15, 0.44]) {
          this.addBox(pelvis, isFlatArmored || hasExtraVentralArmor ? 0.20 : 0.16, scuteH, 0.26, [ox, torsoH * 0.5 + 0.09, rz], [0, 0, 0], m.secondaryMat);
        }
      }
    }

    const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.02, 0.88], [0, 0, 0]);
    this.addBox(chest, torsoW + 0.05, torsoH + 0.02, 1.42, [0, 0.06, 0.62], [0, 0, 0], m.skinMat);
    this.addBox(chest, torsoW * 0.90, 0.24, 1.34, [0, -0.26, 0.62], [0, 0, 0], m.bellyMat);
    if (hasExtraVentralArmor) {
      for (let vz = 0.10; vz <= 1.14; vz += 0.34) {
        for (const vx of [-torsoW * 0.27, 0, torsoW * 0.27]) {
          this.addBox(chest, torsoW * 0.25, 0.08, 0.25, [vx, -0.37, vz], [0, 0, 0], m.accentMat);
        }
      }
    }
    if (hasFlankBellyBands) {
      for (const bz of [0.24, 0.78]) {
        this.addBox(chest, torsoW + 0.09, 0.26, 0.20, [0, -0.02, bz], [0, 0, 0], m.accentMat);
      }
    }
    for (let rz = 0.12; rz <= 1.12; rz += 0.34) {
      if (isAcaenasuchus) {
        for (const ox of [-0.26, 0.26]) {
          this.addBox(chest, 0.16, 0.12, 0.24, [ox, 0.40, rz], [0, 0, 0], m.secondaryMat);
          this.addBox(chest, 0.08, 0.24, 0.11, [ox * 1.15, 0.54, rz], [-0.18, 0, -Math.sign(ox) * 0.24], m.hornMat);
        }
        for (const side of [-1, 1]) {
          this.addBox(chest, 0.28, 0.095, 0.12, [side * 0.60, 0.18, rz], [0, -side * 0.28, side * 0.16], m.hornMat);
        }
      } else {
        for (const ox of isAraripe ? [-0.30, -0.11, 0.11, 0.30] : [-0.46, -0.16, 0.16, 0.46]) {
          this.addBox(chest, isFlatArmored || hasExtraVentralArmor ? 0.20 : 0.16, scuteH + 0.01, 0.26, [ox, torsoH * 0.5 + 0.09, rz], [0, 0, 0], m.secondaryMat);
        }
      }
    }

    const neck1 = this.makeBone(bones, 'neck_01', chest, [0, 0.06, 1.28], [0, 0, 0]);
    this.addBox(neck1, isAraripe ? 0.76 : isFlatArmored ? 1.18 : gatorDims ? gatorDims.craniumW * 0.96 : 1.06, gatorDims ? gatorDims.torsoH * 0.80 : 0.50, 0.72, [0, 0.04, 0.30], [0, 0, 0], m.skinMat);
    this.addBox(neck1, isAraripe ? 0.66 : gatorDims ? gatorDims.craniumW * 0.84 : 0.94, 0.18, 0.68, [0, -0.20, 0.30], [0, 0, 0], m.bellyMat);
    // Heavy cervical nuchal osteoderm cluster
    for (const ox of [-0.26, 0.0, 0.26]) {
      this.addBox(neck1, 0.18, isFlatArmored || hasExtraVentralArmor ? 0.19 : 0.14, 0.28, [ox, 0.34, 0.28], [0, 0, 0], m.secondaryMat);
      if (isAcaenasuchus && ox !== 0) {
        this.addBox(neck1, 0.07, 0.18, 0.10, [ox, 0.44, 0.28], [-0.15, 0, -Math.sign(ox) * 0.2], m.hornMat);
      }
    }

    const head = this.makeBone(bones, 'head', neck1, [0, 0.08, 0.64], [0, 0, 0]);
    // Cranium table tailored by clade & Alligatoridae species profile
    const craniumW = gatorDims
      ? gatorDims.craniumW
      : isAraripe
        ? 0.72
        : isFlatArmored
          ? 1.14
          : isShortBroadSnout
            ? 1.16
            : isAcresuchus
              ? 1.06
              : 0.98;
    const craniumH = gatorDims
      ? gatorDims.craniumH
      : isAraripe
        ? 0.52
        : isFlatArmored
          ? 0.26
          : isShortBroadSnout
            ? 0.40
            : 0.38;
    const snoutW = gatorDims
      ? gatorDims.snoutW
      : isAraripe
        ? (isNocturnalNotosuchian ? 0.42 : 0.48)
        : isShortBroadSnout
          ? 1.04
          : isAcresuchus
            ? 0.86
            : isFlatArmored
              ? 0.88
              : 0.76;
    const snoutLen = gatorDims
      ? gatorDims.snoutLen
      : isNocturnalNotosuchian
        ? 0.62
        : isShortBroadSnout
          ? 0.60
          : isAcresuchus
            ? 0.96
            : isFlatArmored
              ? 1.28
              : 1.12;
    const snoutH = gatorDims
      ? gatorDims.snoutH
      : isNocturnalNotosuchian
        ? 0.44
        : isAraripe
          ? 0.38
          : isFlatArmored
            ? 0.20
            : 0.28;
    const eyeScale = isNocturnalNotosuchian ? 0.165 : 0.095;
    this.addBox(head, craniumW, craniumH, 0.74, [0, 0.08, 0.30], [0, 0, 0], m.skinMat);
    for (const side of [-1, 1]) {
      this.addBox(
        head,
        0.18,
        isFlatArmored ? 0.22 : 0.16,
        0.24,
        [side * (isAraripe ? 0.26 : craniumW * 0.36), isFlatArmored ? 0.28 : craniumH * 0.5 + 0.12, 0.42],
        [0, 0, 0],
        m.accentMat
      );
      if (isAcresuchus) {
        // ACRESUCHUS PACHYTEMPORALIS: TWO prominent bony horn knobs jutting up & back from rear of skull!
        this.addBox(head, 0.24, 0.22, 0.28, [side * 0.41, 0.33, 0.14], [-0.22, 0, -side * 0.16], m.accentMat);
        this.addBox(head, 0.17, 0.26, 0.20, [side * 0.44, 0.50, 0.08], [-0.36, 0, -side * 0.22], m.hornMat);
        this.addBox(head, 0.10, 0.15, 0.12, [side * 0.46, 0.65, 0.03], [-0.46, 0, -side * 0.26], m.plateCrestMat);
      } else if (isAcaenasuchus) {
        this.addBox(head, 0.11, 0.15, 0.14, [side * 0.31, 0.37, 0.14], [-0.24, 0, -side * 0.25], m.hornMat);
      }
    }
    this.addPixelEyes(
      head,
      isAraripe ? 0.33 : isFlatArmored ? 0.40 : craniumW * 0.36,
      isAraripe ? 0.22 : isFlatArmored ? 0.32 : craniumH * 0.5 + 0.14,
      0.48,
      eyeScale,
      m.eyeMat,
      m.darkMat,
      m.darkMat
    );
    this.addBox(head, snoutW, snoutH, snoutLen, [0, gatorProfile === 'short_deep_crushing' ? 0.07 : 0.02, 0.62 + snoutLen * 0.48], [0, 0, 0], m.skinMat);
    if (gatorProfile === 'short_deep_crushing') {
      // ALLIGATOR MUNENSIS: Extra-deep domed blunt snail-crushing rostrum & steep anterior profile!
      this.addBox(head, snoutW * 0.90, snoutH * 0.62, snoutLen * 0.84, [0, 0.22, 0.62 + snoutLen * 0.42], [0.16, 0, 0], m.secondaryMat);
      this.addBox(head, snoutW * 0.92, snoutH * 0.94, 0.22, [0, 0.05, 0.62 + snoutLen + 0.04], [0.06, 0, 0], m.skinMat);
      this.addBox(head, 0.13, 0.08, 0.13, [-0.16, snoutH * 0.72, 0.62 + snoutLen + 0.03], [0, 0, 0], m.darkMat);
      this.addBox(head, 0.13, 0.08, 0.13, [0.16, snoutH * 0.72, 0.62 + snoutLen + 0.03], [0, 0, 0], m.darkMat);
    } else if (gatorProfile === 'sinensis_upturned') {
      // ALLIGATOR SINENSIS: Distinctively upturned premaxillary snout tip + elevated narial boss!
      this.addBox(head, snoutW * 0.88, snoutH * 0.92, 0.26, [0, 0.065, 0.62 + snoutLen + 0.07], [-0.28, 0, 0], m.skinMat);
      this.addBox(head, snoutW * 0.72, snoutH * 0.62, 0.14, [0, 0.125, 0.62 + snoutLen + 0.18], [-0.36, 0, 0], m.secondaryMat);
      this.addBox(head, 0.11, 0.07, 0.11, [-0.14, snoutH * 0.78, 0.62 + snoutLen + 0.14], [-0.24, 0, 0], m.darkMat);
      this.addBox(head, 0.11, 0.07, 0.11, [0.14, snoutH * 0.78, 0.62 + snoutLen + 0.14], [-0.24, 0, 0], m.darkMat);
    } else if (isAlligator) {
      // Broad U-shaped rounded Alligatoridae snout tip (scales smoothly with each species' width!)
      const tipLen = gatorProfile === 'classic_u_broad' || gatorProfile === 'giant_heavy' ? 0.30 : 0.24;
      this.addBox(head, snoutW * 0.92, snoutH * 0.92, tipLen, [0, 0.015, 0.62 + snoutLen + tipLen * 0.25], [0, 0, 0], m.skinMat);
      this.addBox(head, snoutW * 0.74, snoutH * 0.76, 0.14, [0, 0.01, 0.62 + snoutLen + tipLen * 0.65], [0, 0, 0], m.secondaryMat);
      const narisX = Math.max(0.11, snoutW * 0.18);
      this.addBox(head, 0.12, 0.07, 0.12, [-narisX, snoutH * 0.62, 0.62 + snoutLen + tipLen * 0.36], [0, 0, 0], m.darkMat);
      this.addBox(head, 0.12, 0.07, 0.12, [narisX, snoutH * 0.62, 0.62 + snoutLen + tipLen * 0.36], [0, 0, 0], m.darkMat);
    } else if (isNocturnalNotosuchian) {
      // Adamantinasuchus: short tall triangular snout tapering forward cleanly
      this.addBox(head, 0.28, 0.34, 0.28, [0, 0.01, 0.62 + snoutLen + 0.08], [0.06, 0, 0], m.skinMat);
      this.addBox(head, 0.18, 0.22, 0.18, [0, -0.02, 0.62 + snoutLen + 0.24], [0.10, 0, 0], m.accentMat);
    } else if (!isAraripe && !isShortBroadSnout && !isAcresuchus) {
      this.addBox(head, snoutW + 0.08, snoutH + 0.04, 0.38, [0, 0.05, 0.62 + snoutLen + 0.08], [0, 0, 0], m.secondaryMat);
      this.addBox(head, 0.16, 0.09, 0.16, [-0.18, snoutH * 0.72, 0.62 + snoutLen + 0.12], [0, 0, 0], m.darkMat);
      this.addBox(head, 0.16, 0.09, 0.16, [0.18, snoutH * 0.72, 0.62 + snoutLen + 0.12], [0, 0, 0], m.darkMat);
    } else if (isShortBroadSnout || isAcresuchus) {
      // Broad blunt caiman/alligatoroid snout tip for Acynodon & Acresuchus
      this.addBox(head, snoutW * 0.94, snoutH, 0.26, [0, 0.02, 0.62 + snoutLen + 0.05], [0, 0, 0], m.secondaryMat);
      this.addBox(head, 0.14, 0.08, 0.14, [-0.16, snoutH * 0.66, 0.62 + snoutLen + 0.07], [0, 0, 0], m.darkMat);
      this.addBox(head, 0.14, 0.08, 0.14, [0.16, snoutH * 0.66, 0.62 + snoutLen + 0.07], [0, 0, 0], m.darkMat);
    }
    const isBluntCrusher = isShortBroadSnout || gatorProfile === 'short_deep_crushing';
    this.addToothRow(
      head,
      isBluntCrusher ? 5 : 8,
      isAraripe ? 0.21 : snoutW * 0.44,
      -0.12,
      0.68,
      0.62 + snoutLen,
      isBluntCrusher ? 0.072 : 0.048,
      isBluntCrusher ? 0.072 : isAlligator ? 0.095 : 0.12,
      true,
      m.teethMat
    );

    // Massive hinged lower mandible (extra-deep crushing mandible on Alligator munensis; overbite fit on all Alligators!)
    const jawLen = snoutLen + (gatorProfile === 'short_deep_crushing' ? 0.30 : 0.36);
    const jawDepth = gatorProfile === 'short_deep_crushing' ? 0.28 : 0.20;
    const jaw = this.makeBone(bones, 'jaw', head, [0, -0.10, 0.28], [0, 0, 0]);
    this.addBox(jaw, snoutW * (isAlligator ? 0.88 : 0.96), jawDepth, jawLen, [0, -jawDepth * 0.42, jawLen * 0.54], [0, 0, 0], m.skinMat);
    this.addBox(jaw, snoutW * (isAlligator ? 0.80 : 0.86), 0.12, jawLen * 0.94, [0, -jawDepth * 0.82, jawLen * 0.54], [0, 0, 0], m.bellyMat);
    this.addToothRow(
      jaw,
      isBluntCrusher ? 5 : 7,
      isAraripe ? 0.19 : snoutW * (isAlligator ? 0.36 : 0.40),
      0.04,
      0.54,
      jawLen * 0.94,
      isBluntCrusher ? 0.056 : 0.044,
      isBluntCrusher ? 0.068 : isAlligator ? 0.08 : 0.10,
      false,
      m.teethMat
    );

    // Upright cursorial dog-croc legs on Araripesuchus, Adamantinasuchus & Acaenasuchus vs sprawling muscular aquatic limbs!
    for (const side of [-1, 1] as const) {
      const suf = side < 0 ? 'L' : 'R';
      const legTilt = isAraripe ? 0 : -side * 0.22;
      const limbH = isAcaenasuchus ? 0.54 : isAraripe ? 0.68 : 0.44;
      const fl = this.makeBone(bones, `leg_fore_${suf}`, chest, [side * (isAraripe ? 0.46 : torsoW * 0.50), -0.08, 0.84], [0, 0, legTilt]);
      this.addBox(fl, 0.30, limbH, 0.34, [side * (isAraripe ? 0.04 : 0.12), -limbH * 0.5, 0], [0, 0, 0], m.skinMat);
      this.addBox(fl, 0.36, 0.14, 0.46, [side * (isAraripe ? 0.06 : 0.16), -limbH - 0.04, 0.14], [0, side * 0.12, 0], m.secondaryMat);
      for (const c of [-0.12, 0, 0.12]) {
        this.addBox(fl, 0.06, 0.07, 0.14, [side * (isAraripe ? 0.06 : 0.16) + c, -limbH - 0.06, 0.40], [0, 0, 0], m.clawMat);
      }

      const hl = this.makeBone(bones, `leg_hind_${suf}`, pelvis, [side * (isAraripe ? 0.46 : torsoW * 0.49), -0.08, -0.45], [0, 0, legTilt]);
      this.addBox(hl, 0.34, limbH + 0.04, 0.42, [side * (isAraripe ? 0.04 : 0.14), -(limbH + 0.04) * 0.5, 0], [0, 0, 0], m.skinMat);
      this.addBox(hl, 0.42, 0.14, 0.54, [side * (isAraripe ? 0.06 : 0.18), -limbH - 0.06, 0.12], [0, side * 0.12, 0], m.secondaryMat);
      for (const c of [-0.14, 0, 0.14]) {
        this.addBox(hl, 0.065, 0.07, 0.15, [side * (isAraripe ? 0.06 : 0.18) + c, -limbH - 0.08, 0.42], [0, 0, 0], m.clawMat);
      }
    }

    // Colossal laterally-flattened paddle tail (with cream-yellow lateral cross-bands on Alligator sinensis!)
    let prev = pelvis;
    const tailSpecs = [
      { name: 'tail_01', zOff: -0.90, w: 0.92, h: 0.58, len: 1.05, scuteH: 0.22 },
      { name: 'tail_02', zOff: -1.02, w: 0.68, h: 0.54, len: 1.05, scuteH: 0.26 },
      { name: 'tail_03', zOff: -1.02, w: 0.46, h: 0.50, len: 1.02, scuteH: 0.30 },
      { name: 'tail_04', zOff: -0.98, w: 0.28, h: 0.44, len: 0.95, scuteH: 0.28 },
      { name: 'tail_05', zOff: -0.90, w: 0.16, h: 0.34, len: 0.85, scuteH: 0.20 },
    ];
    for (let i = 0; i < tailSpecs.length; i++) {
      const s = tailSpecs[i];
      const t = this.makeBone(bones, s.name, prev, [0, i === 0 ? 0.02 : 0, s.zOff], [0, 0, 0]);
      this.addBox(t, s.w, s.h, s.len, [0, 0, -s.len * 0.5], [0, 0, 0], i % 2 === 0 ? m.skinMat : m.secondaryMat);
      this.addBox(t, s.w * 0.84, s.h * 0.28, s.len * 0.96, [0, -s.h * 0.42, -s.len * 0.5], [0, 0, 0], m.bellyMat);
      if (hasFlankBellyBands && i < 4) {
        this.addBox(t, s.w + 0.04, s.h * 0.46, 0.22, [0, -0.04, -s.len * 0.5], [0, 0, 0], m.accentMat);
      }
      if (isAcaenasuchus) {
        // Banded ring-armored tail osteoderms + thorny dorsal/lateral tail spikes!
        for (const rFrac of [0.3, 0.72]) {
          const rz = -s.len * rFrac;
          this.addBox(t, s.w * 1.16, s.h * 1.14, 0.14, [0, 0.01, rz], [0, 0, 0], m.secondaryMat);
          this.addBox(t, 0.10, 0.18, 0.12, [0, s.h * 0.62, rz], [-0.18, 0, 0], m.hornMat);
          for (const side of [-1, 1]) {
            this.addBox(t, 0.14, 0.07, 0.10, [side * (s.w * 0.62), 0.02, rz], [0, -side * 0.24, 0], m.accentMat);
          }
        }
      } else {
        // Tall vertical swimming paddle scute crest along top of tail!
        this.addBox(t, 0.12, s.scuteH, s.len * 0.85, [0, s.h * 0.5 + s.scuteH * 0.4, -s.len * 0.5], [0, 0, 0], m.secondaryMat);
      }
      prev = t;
    }
    void species;
  }

  // =========================================================================
  // MESOLIMULUS WALCHI (~0.35m Solnhofen Horseshoe Crab)
  // Domed horseshoe prosoma carapace, compound eyes, opisthosoma & long telson spine.
  // =========================================================================
  private static buildHorseshoeCrab(
    species: Species,
    parent: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ): void {
    const pelvis = this.makeBone(bones, 'pelvis', parent, [0, 0.09, 0], [0, 0, 0]);
    // Broad domed horseshoe-shaped prosoma shield (stepped cuboids)
    this.addBox(pelvis, 0.52, 0.11, 0.38, [0, 0.02, 0.14], [0, 0, 0], m.skinMat);
    this.addBox(pelvis, 0.38, 0.09, 0.30, [0, 0.09, 0.16], [0, 0, 0], m.accentMat);
    this.addBox(pelvis, 0.34, 0.08, 0.16, [0, 0.01, 0.36], [0, 0, 0], m.skinMat);
    // Lateral compound eyes + central ridge
    this.addBox(pelvis, 0.06, 0.05, 0.26, [0, 0.14, 0.14], [0, 0, 0], m.secondaryMat);
    this.addPixelEyes(pelvis, 0.19, 0.11, 0.20, 0.032, m.eyeMat, m.darkMat, m.darkMat);

    // Hinged opisthosoma (abdomen plate with marginal spines)
    const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.02, -0.06], [0, 0, 0]);
    this.addBox(chest, 0.36, 0.09, 0.26, [0, 0.01, -0.12], [0, 0, 0], m.secondaryMat);
    for (const side of [-1, 1]) {
      this.addBox(chest, 0.05, 0.04, 0.18, [side * 0.20, -0.01, -0.10], [0, -side * 0.25, 0], m.accentMat);
    }

    // Long slender trailing telson tail spine
    const t1 = this.makeBone(bones, 'tail_01', chest, [0, 0.01, -0.25], [0, 0, 0]);
    this.addBox(t1, 0.042, 0.038, 0.26, [0, 0, -0.13], [0, 0, 0], m.secondaryMat);
    const t2 = this.makeBone(bones, 'tail_02', t1, [0, 0, -0.26], [0, 0, 0]);
    this.addBox(t2, 0.024, 0.024, 0.24, [0, 0, -0.12], [0, 0, 0], m.accentMat);
    void species;
  }

  // =========================================================================
  // BAGEHERPETON LONGIGNATHUS (~2.0m Gharial-Snouted Permian Amphibian)
  // Mud-olive & charcoal-barred body, pale ochre belly, 4-toed webbed feet,
  // tall paddle tail, and long narrow gharial snout studded with white teeth.
  // =========================================================================
  private static buildArchegosaurGharial(
    species: Species,
    parent: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ): void {
    const pelvis = this.makeBone(bones, 'pelvis', parent, [0, 0.26, 0], [0, 0, 0]);
    this.addBox(pelvis, 0.56, 0.26, 0.96, [0, 0.02, 0], [0, 0, 0], m.skinMat);
    this.addBox(pelvis, 0.50, 0.10, 0.90, [0, -0.12, 0], [0, 0, 0], m.bellyMat);
    this.addBox(pelvis, 0.58, 0.14, 0.18, [0, 0.08, -0.22], [0, 0, 0], m.secondaryMat);
    this.addBox(pelvis, 0.58, 0.14, 0.18, [0, 0.08, 0.24], [0, 0, 0], m.secondaryMat);

    const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.01, 0.46], [0, 0, 0]);
    this.addBox(chest, 0.54, 0.25, 0.62, [0, 0.02, 0.26], [0, 0, 0], m.skinMat);
    this.addBox(chest, 0.48, 0.10, 0.58, [0, -0.11, 0.26], [0, 0, 0], m.bellyMat);

    const neck1 = this.makeBone(bones, 'neck_01', chest, [0, 0.02, 0.56], [0, 0, 0]);
    this.addBox(neck1, 0.40, 0.20, 0.26, [0, 0.01, 0.11], [0, 0, 0], m.skinMat);

    const head = this.makeBone(bones, 'head', neck1, [0, 0.02, 0.24], [0, 0, 0]);
    // Flat triangular archegosaur skull table + raised dorsal eyes
    this.addBox(head, 0.42, 0.17, 0.34, [0, 0.02, 0.14], [0, 0, 0], m.skinMat);
    this.addPixelEyes(head, 0.15, 0.12, 0.22, 0.048, m.eyeMat, m.darkMat, m.darkMat);
    // Signature long narrow gharial snout studded with needle-sharp white pixel teeth!
    this.addBox(head, 0.17, 0.11, 0.88, [0, 0.005, 0.72], [0, 0, 0], m.skinMat);
    this.addBox(head, 0.21, 0.12, 0.16, [0, 0.01, 1.14], [0, 0, 0], m.secondaryMat);
    this.addToothRow(head, 9, 0.075, -0.052, 0.34, 1.12, 0.018, 0.044, true, m.teethMat);

    const jaw = this.makeBone(bones, 'jaw', head, [0, -0.04, 0.12], [0, 0, 0]);
    this.addBox(jaw, 0.16, 0.07, 1.04, [0, -0.03, 0.56], [0, 0, 0], m.bellyMat);
    this.addToothRow(jaw, 8, 0.068, 0.015, 0.26, 0.98, 0.016, 0.038, false, m.teethMat);

    // Sprawling 4-toed webbed amphibian feet
    for (const side of [-1, 1] as const) {
      const suf = side < 0 ? 'L' : 'R';
      const fl = this.makeBone(bones, `leg_fore_${suf}`, chest, [side * 0.28, -0.04, 0.36], [0, 0, -side * 0.24]);
      this.addBox(fl, 0.16, 0.22, 0.16, [side * 0.08, -0.10, 0], [0, 0, 0], m.skinMat);
      this.addBox(fl, 0.26, 0.06, 0.28, [side * 0.12, -0.21, 0.06], [0, side * 0.2, 0], m.accentMat);

      const hl = this.makeBone(bones, `leg_hind_${suf}`, pelvis, [side * 0.28, -0.04, -0.24], [0, 0, -side * 0.22]);
      this.addBox(hl, 0.18, 0.24, 0.18, [side * 0.09, -0.11, 0], [0, 0, 0], m.skinMat);
      this.addBox(hl, 0.28, 0.06, 0.32, [side * 0.14, -0.22, 0.06], [0, side * 0.2, 0], m.accentMat);
    }

    // Tall laterally-flattened paddle tail (5 articulated segments)
    let prev = pelvis;
    const segs = [
      { name: 'tail_01', zOff: -0.48, w: 0.34, h: 0.30, len: 0.46 },
      { name: 'tail_02', zOff: -0.45, w: 0.22, h: 0.34, len: 0.46 },
      { name: 'tail_03', zOff: -0.45, w: 0.14, h: 0.36, len: 0.44 },
      { name: 'tail_04', zOff: -0.42, w: 0.09, h: 0.30, len: 0.40 },
      { name: 'tail_05', zOff: -0.38, w: 0.06, h: 0.20, len: 0.34 },
    ];
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      const t = this.makeBone(bones, s.name, prev, [0, 0, s.zOff], [0, 0, 0]);
      this.addBox(t, s.w, s.h, s.len, [0, 0.02, -s.len * 0.5], [0, 0, 0], i % 2 === 0 ? m.skinMat : m.secondaryMat);
      prev = t;
    }
    void species;
  }

  // =========================================================================
  // BRANCHIOSAURUS (~0.40m Gilled Salamander-Amphibian · Pangaean Ash-Spring Tarns)
  // Compact mossy-amber & slate salamander body, short broad head, stubby 4-toed limbs,
  // swaying tadpole finned tail, and 3 CORAL-PINK EXTERNAL GILL-FEATHER CUBOIDS per side!
  // =========================================================================
  private static buildGilledAmphibian(
    species: Species,
    parent: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ): void {
    // 1. ALTANULIA ALIFANOVI (~12cm Cretaceous Discoglossid Frog — Nemegt Basin, Mongolia)
    // Compact tailless olive-emerald body, bulging amber frog eyes, cream vocal sac, folded muscular Z-shaped hopping hind legs!
    if (species.id === 'altanulia' || species.id === 'aralobatrachus' || species.id === 'beelzebufo' || species.traits.frogBody) {
      const isDevilFrog = species.id === 'beelzebufo' || Boolean(species.traits.hornedDevilFrog);
      const sturdyW = isDevilFrog ? 1.38 : species.id === 'aralobatrachus' ? 1.14 : 1.0;
      const pelvis = this.makeBone(bones, 'pelvis', parent, [0, 0.13, -0.02], [-0.22, 0, 0]);
      this.addBox(pelvis, 0.24 * sturdyW, 0.15, 0.24, [0, 0.01, 0], [0, 0, 0], m.skinMat);
      this.addBox(pelvis, 0.20 * sturdyW, 0.06, 0.22, [0, -0.055, 0], [0, 0, 0], m.bellyMat);
      // Olive-emerald dorsal wart stripes / armored osteoderm plates on Beelzebufo
      this.addBox(pelvis, 0.05 * sturdyW, isDevilFrog ? 0.04 : 0.025, 0.20, [-0.07 * sturdyW, 0.085, 0], [0, 0, 0], m.accentMat);
      this.addBox(pelvis, 0.05 * sturdyW, isDevilFrog ? 0.04 : 0.025, 0.20, [0.07 * sturdyW, 0.085, 0], [0, 0, 0], m.accentMat);

      const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.02, 0.11], [0.10, 0, 0]);
      this.addBox(chest, 0.25 * sturdyW, 0.15, 0.18, [0, 0.01, 0.07], [0, 0, 0], m.skinMat);
      this.addBox(chest, 0.21 * sturdyW, 0.06, 0.16, [0, -0.055, 0.07], [0, 0, 0], m.bellyMat);

      const head = this.makeBone(bones, 'head', chest, [0, 0.03, 0.15], [0.12, 0, 0]);
      // Broad rounded frog snout + cream throat vocal sac + prominent bulging dorsal eyes
      this.addBox(head, 0.24 * sturdyW, 0.11, 0.19, [0, 0.01, 0.08], [0, 0, 0], m.skinMat);
      this.addBox(head, 0.19 * sturdyW, 0.075, 0.09, [0, -0.01, 0.19], [0, 0, 0], m.secondaryMat);
      this.addBox(head, 0.18 * sturdyW, 0.055, 0.15, [0, -0.05, 0.09], [0, 0, 0], m.bellyMat);
      if (isDevilFrog) {
        // Beelzebufo ampinga: Armored skull osteoderm shield + twin horned brow ridges!
        this.addBox(head, 0.29, 0.045, 0.18, [0, 0.075, 0.06], [0.06, 0, 0], m.accentMat);
        this.addBox(head, 0.055, 0.065, 0.065, [-0.115, 0.11, 0.11], [-0.25, 0, 0.25], m.hornMat);
        this.addBox(head, 0.055, 0.065, 0.065, [0.115, 0.11, 0.11], [-0.25, 0, -0.25], m.hornMat);
      }
      this.addPixelEyes(head, 0.09 * sturdyW, 0.085, 0.11, 0.048, m.eyeMat, m.darkMat, m.darkMat);

      // Short bracing frog forelimbs + folded muscular Z-shaped hopping hind legs!
      for (const side of [-1, 1] as const) {
        const suf = side < 0 ? 'L' : 'R';
        const fl = this.makeBone(bones, `leg_fore_${suf}`, chest, [side * 0.13 * sturdyW, -0.03, 0.10], [0, 0, -side * 0.15]);
        this.addBox(fl, 0.055, 0.12, 0.055, [side * 0.02, -0.055, 0.02], [0.15, 0, 0], m.secondaryMat);
        this.addBox(fl, 0.085, 0.022, 0.09, [side * 0.02, -0.115, 0.05], [0, 0, 0], m.accentMat);

        // Muscular folded hopping hind leg (thigh swept forward-out, folded shin swept back, long webbed foot forward!)
        const hl = this.makeBone(bones, `leg_hind_${suf}`, pelvis, [side * 0.13 * sturdyW, -0.02, -0.06], [0, -side * 0.35, 0]);
        this.addBox(hl, 0.085, 0.08, 0.19, [side * 0.04, 0.0, 0.06], [-0.18, 0, 0], m.skinMat);
        this.addBox(hl, 0.065, 0.065, 0.20, [side * 0.07, -0.04, 0.04], [0.22, 0, 0], m.secondaryMat);
        this.addBox(hl, 0.11, 0.022, 0.16, [side * 0.08, -0.09, 0.06], [0, 0, 0], m.accentMat);
      }
      return;
    }

    // 2. APRICOSIREN ENSOMI (~15cm Spotted Purbeck Lagoon Salamander — Dorset, UK)
    // Sleek dark-olive spotted salamander body (NO external gills!), low sprawling 4-toed limbs, long smooth swimming tail!
    if (species.id === 'apricosiren' || species.traits.salamanderBody) {
      const pelvis = this.makeBone(bones, 'pelvis', parent, [0, 0.10, 0], [0, 0, 0]);
      this.addBox(pelvis, 0.18, 0.12, 0.40, [0, 0.01, 0], [0, 0, 0], m.skinMat);
      this.addBox(pelvis, 0.15, 0.045, 0.36, [0, -0.05, 0], [0, 0, 0], m.bellyMat);
      // Warm amber-gold Purbeck salamander dorsal spots
      this.addBox(pelvis, 0.045, 0.02, 0.06, [-0.05, 0.065, 0.09], [0, 0, 0], m.secondaryMat);
      this.addBox(pelvis, 0.045, 0.02, 0.06, [0.05, 0.065, -0.06], [0, 0, 0], m.secondaryMat);

      const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.005, 0.20], [0, 0, 0]);
      this.addBox(chest, 0.19, 0.125, 0.28, [0, 0.01, 0.12], [0, 0, 0], m.skinMat);
      this.addBox(chest, 0.16, 0.045, 0.25, [0, -0.05, 0.12], [0, 0, 0], m.bellyMat);
      this.addBox(chest, 0.045, 0.02, 0.06, [0.05, 0.068, 0.14], [0, 0, 0], m.secondaryMat);
      this.addBox(chest, 0.045, 0.02, 0.06, [-0.05, 0.068, 0.04], [0, 0, 0], m.secondaryMat);

      const head = this.makeBone(bones, 'head', chest, [0, 0.01, 0.25], [0, 0, 0]);
      this.addBox(head, 0.20, 0.10, 0.20, [0, 0.0, 0.09], [0, 0, 0], m.skinMat);
      this.addBox(head, 0.15, 0.075, 0.10, [0, -0.01, 0.20], [0, 0, 0], m.skinMat);
      this.addBox(head, 0.05, 0.02, 0.05, [0, 0.052, 0.08], [0, 0, 0], m.secondaryMat);
      this.addPixelEyes(head, 0.08, 0.055, 0.14, 0.036, m.eyeMat, m.darkMat, m.darkMat);

      for (const side of [-1, 1] as const) {
        const suf = side < 0 ? 'L' : 'R';
        const fl = this.makeBone(bones, `leg_fore_${suf}`, chest, [side * 0.10, -0.025, 0.15], [0, 0, -side * 0.35]);
        this.addBox(fl, 0.055, 0.095, 0.055, [side * 0.035, -0.04, 0], [0, 0, 0], m.skinMat);
        this.addBox(fl, 0.09, 0.022, 0.095, [side * 0.055, -0.085, 0.025], [0, 0, 0], m.accentMat);

        const hl = this.makeBone(bones, `leg_hind_${suf}`, pelvis, [side * 0.10, -0.025, -0.12], [0, 0, -side * 0.35]);
        this.addBox(hl, 0.06, 0.095, 0.06, [side * 0.035, -0.04, 0], [0, 0, 0], m.skinMat);
        this.addBox(hl, 0.095, 0.022, 0.10, [side * 0.055, -0.085, 0.025], [0, 0, 0], m.accentMat);
      }

      let prev = pelvis;
      const tSegs = [
        { name: 'tail_01', zOff: -0.20, w: 0.12, h: 0.11, len: 0.22 },
        { name: 'tail_02', zOff: -0.20, w: 0.085, h: 0.105, len: 0.22 },
        { name: 'tail_03', zOff: -0.20, w: 0.055, h: 0.095, len: 0.20 },
        { name: 'tail_04', zOff: -0.18, w: 0.03, h: 0.07, len: 0.18 },
      ];
      for (let i = 0; i < tSegs.length; i++) {
        const s = tSegs[i];
        const t = this.makeBone(bones, s.name, prev, [0, 0, s.zOff], [0, 0, 0]);
        this.addBox(t, s.w, s.h, s.len, [0, 0.0, -s.len * 0.5], [0, 0, 0], m.skinMat);
        if (i < 3) {
          this.addBox(t, s.w * 0.55, 0.018, 0.05, [0, s.h * 0.52, -s.len * 0.45], [0, 0, 0], m.secondaryMat);
        }
        prev = t;
      }
      return;
    }

    const pelvis = this.makeBone(bones, 'pelvis', parent, [0, 0.14, 0], [0, 0, 0]);
    this.addBox(pelvis, 0.24, 0.16, 0.38, [0, 0.02, 0], [0, 0, 0], m.skinMat);
    this.addBox(pelvis, 0.20, 0.06, 0.34, [0, -0.06, 0], [0, 0, 0], m.bellyMat);

    const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.01, 0.18], [0, 0, 0]);
    this.addBox(chest, 0.26, 0.17, 0.24, [0, 0.02, 0.10], [0, 0, 0], m.skinMat);
    this.addBox(chest, 0.22, 0.06, 0.22, [0, -0.06, 0.10], [0, 0, 0], m.bellyMat);

    const head = this.makeBone(bones, 'head', chest, [0, 0.02, 0.22], [0, 0, 0]);
    // Short broad rounded salamander head
    this.addBox(head, 0.30, 0.13, 0.24, [0, 0.01, 0.10], [0, 0, 0], m.skinMat);
    this.addBox(head, 0.24, 0.09, 0.12, [0, -0.01, 0.24], [0, 0, 0], m.secondaryMat);
    this.addPixelEyes(head, 0.11, 0.085, 0.16, 0.042, m.eyeMat, m.darkMat, m.darkMat);

    // Signature 3 coral-pink/crimson external gill-feather cuboid stalks flaring from EACH side!
    for (const side of [-1, 1] as const) {
      const suf = side < 0 ? 'L' : 'R';
      for (let g = 0; g < 3; g++) {
        const gill = this.makeBone(
          bones,
          `gill_${suf}_${g}`,
          head,
          [side * 0.145, 0.02 + (g - 1) * 0.032, 0.01 - g * 0.035],
          [0, -side * (0.28 + g * 0.18), side * (0.20 - g * 0.18)]
        );
        this.addBox(gill, 0.17, 0.026, 0.028, [side * 0.085, 0, 0], [0, 0, 0], m.accentMat);
        // Tiny feathery gill filaments along each stalk
        this.addBox(gill, 0.022, 0.062, 0.018, [side * 0.07, 0.01, -0.015], [0, 0, 0], m.accentMat);
        this.addBox(gill, 0.022, 0.072, 0.018, [side * 0.13, 0.01, -0.015], [0, 0, 0], m.accentMat);
      }
    }

    // Stubby 4-toed splayed limbs
    for (const side of [-1, 1] as const) {
      const suf = side < 0 ? 'L' : 'R';
      const fl = this.makeBone(bones, `leg_fore_${suf}`, chest, [side * 0.13, -0.03, 0.12], [0, 0, -side * 0.3]);
      this.addBox(fl, 0.07, 0.12, 0.07, [side * 0.04, -0.05, 0], [0, 0, 0], m.secondaryMat);
      this.addBox(fl, 0.11, 0.03, 0.11, [side * 0.06, -0.10, 0.03], [0, 0, 0], m.bellyMat);

      const hl = this.makeBone(bones, `leg_hind_${suf}`, pelvis, [side * 0.13, -0.03, -0.10], [0, 0, -side * 0.3]);
      this.addBox(hl, 0.08, 0.12, 0.08, [side * 0.04, -0.05, 0], [0, 0, 0], m.secondaryMat);
      this.addBox(hl, 0.12, 0.03, 0.12, [side * 0.06, -0.10, 0.03], [0, 0, 0], m.bellyMat);
    }

    // Swaying translucent-style tadpole finned tail (4 segments)
    let prev = pelvis;
    const tSegs = [
      { name: 'tail_01', zOff: -0.19, w: 0.14, h: 0.16, len: 0.18 },
      { name: 'tail_02', zOff: -0.17, w: 0.09, h: 0.18, len: 0.18 },
      { name: 'tail_03', zOff: -0.17, w: 0.06, h: 0.16, len: 0.16 },
      { name: 'tail_04', zOff: -0.15, w: 0.035, h: 0.11, len: 0.14 },
    ];
    for (let i = 0; i < tSegs.length; i++) {
      const s = tSegs[i];
      const t = this.makeBone(bones, s.name, prev, [0, 0, s.zOff], [0, 0, 0]);
      this.addBox(t, s.w, s.h, s.len, [0, 0.01, -s.len * 0.5], [0, 0, 0], i % 2 === 0 ? m.skinMat : m.secondaryMat);
      prev = t;
    }
  }

  // =========================================================================
  // RHAMPHOSUCHUS CRASSIDENS (~10m Miocene Giant Gharial · Siwalik Delta)
  // Olive-bronze armored body, extra-long narrow tooth-studded snout + bulbous ghara tip!
  // =========================================================================
  private static buildGiantGharial(
    species: Species,
    parent: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ): void {
    const isAcherontisuchus = species.id === 'acherontisuchus' || Boolean(species.traits.dyrosaurSnout) || species.id === 'aktiogavialis_puertoricensis' || Boolean(species.traits.coastalGharial);
    const isAeolodon = species.id === 'aeolodon' || Boolean(species.traits.teleosaurSnout);
    const torsoW = isAeolodon ? 0.92 : 1.18;
    const torsoH = isAeolodon ? 0.44 : 0.56;
    const scuteH = isAeolodon ? 0.065 : isAcherontisuchus ? 0.14 : 0.11;
    const pelvis = this.makeBone(bones, 'pelvis', parent, [0, isAeolodon ? 0.42 : 0.52, 0], [0, 0, 0]);
    this.addBox(pelvis, torsoW, torsoH, 1.78, [0, 0.06, 0], [0, 0, 0], m.skinMat);
    this.addBox(pelvis, torsoW * 0.88, 0.20, 1.70, [0, -torsoH * 0.42, 0], [0, 0, 0], m.bellyMat);
    // Armored dorsal osteoderm rows (sleek reduced low scutes on marine Aeolodon vs heavy keeled scutes on Acherontisuchus!)
    for (let rz = -0.68; rz <= 0.68; rz += 0.34) {
      for (const ox of isAeolodon ? [-0.20, 0.20] : [-0.34, -0.12, 0.12, 0.34]) {
        this.addBox(pelvis, 0.15, scuteH, 0.24, [ox, torsoH * 0.58, rz], [0, 0, 0], m.secondaryMat);
      }
    }

    const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.02, 0.86], [0, 0, 0]);
    this.addBox(chest, torsoW * 1.05, torsoH * 1.04, 1.38, [0, 0.05, 0.60], [0, 0, 0], m.skinMat);
    this.addBox(chest, torsoW * 0.90, 0.20, 1.30, [0, -torsoH * 0.42, 0.60], [0, 0, 0], m.bellyMat);
    for (let rz = 0.10; rz <= 1.10; rz += 0.34) {
      for (const ox of isAeolodon ? [-0.22, 0.22] : [-0.36, -0.12, 0.12, 0.36]) {
        this.addBox(chest, 0.15, scuteH, 0.24, [ox, torsoH * 0.58, rz], [0, 0, 0], m.accentMat);
      }
    }

    const neck1 = this.makeBone(bones, 'neck_01', chest, [0, 0.05, 1.24], [0, 0, 0]);
    this.addBox(neck1, isAeolodon ? 0.68 : 0.90, isAeolodon ? 0.36 : 0.44, 0.68, [0, 0.03, 0.28], [0, 0, 0], m.skinMat);
    this.addBox(neck1, isAeolodon ? 0.58 : 0.78, 0.15, 0.64, [0, -0.16, 0.28], [0, 0, 0], m.bellyMat);
    for (const ox of [-0.18, 0, 0.18]) {
      this.addBox(neck1, 0.14, isAeolodon ? 0.06 : 0.12, 0.22, [ox, isAeolodon ? 0.22 : 0.29, 0.26], [0, 0, 0], m.secondaryMat);
    }

    const head = this.makeBone(bones, 'head', neck1, [0, 0.06, 0.60], [0, 0, 0]);
    // Broad flat cranial table + raised periscope eyes
    this.addBox(head, isAeolodon ? 0.66 : 0.86, isAeolodon ? 0.26 : 0.32, 0.62, [0, 0.06, 0.26], [0, 0, 0], m.skinMat);
    for (const side of [-1, 1]) {
      this.addBox(head, 0.14, 0.13, 0.16, [side * (isAeolodon ? 0.22 : 0.28), isAeolodon ? 0.21 : 0.26, 0.38], [0, 0, 0], m.accentMat);
    }
    this.addPixelEyes(head, isAeolodon ? 0.25 : 0.32, isAeolodon ? 0.23 : 0.28, 0.42, 0.088, m.eyeMat, m.darkMat, m.darkMat);
    if (isAeolodon) {
      // AEOLODON PRISCUS (syn. Steneosaurus priscus): Ultra-slender streamlined Solnhofen marine teleosaurid fish snout!
      this.addBox(head, 0.24, 0.16, 2.08, [0, 0.01, 1.58], [0, 0, 0], m.skinMat);
      this.addBox(head, 0.19, 0.13, 0.28, [0, -0.01, 2.66], [0, 0, 0], m.secondaryMat);
      this.addBox(head, 0.08, 0.05, 0.08, [-0.06, 0.08, 2.72], [0, 0, 0], m.darkMat);
      this.addBox(head, 0.08, 0.05, 0.08, [0.06, 0.08, 2.72], [0, 0, 0], m.darkMat);
    } else if (isAcherontisuchus) {
      // ACHERONTISUCHUS GUAJIRAENSIS: Sleek tapered dyrosaurid fish-catching rostrum (NO bulbous ghara knob!)
      this.addBox(head, 0.38, 0.23, 1.98, [0, 0.01, 1.52], [0, 0, 0], m.skinMat);
      this.addBox(head, 0.28, 0.18, 0.32, [0, -0.01, 2.54], [0, 0, 0], m.secondaryMat);
      this.addBox(head, 0.10, 0.07, 0.10, [-0.08, 0.10, 2.59], [0, 0, 0], m.darkMat);
      this.addBox(head, 0.10, 0.07, 0.10, [0.08, 0.10, 2.59], [0, 0, 0], m.darkMat);
    } else {
      // EXTRA-LONG, NARROW GHARIAL SNOUT + BULBOUS GHARA TIP BOSS!
      this.addBox(head, 0.34, 0.20, 1.98, [0, 0.00, 1.52], [0, 0, 0], m.skinMat);
      this.addBox(head, 0.46, 0.26, 0.34, [0, 0.05, 2.52], [0, 0, 0], m.accentMat); // bulbous ghara boss!
      this.addBox(head, 0.12, 0.08, 0.12, [-0.11, 0.19, 2.58], [0, 0, 0], m.darkMat);
      this.addBox(head, 0.12, 0.08, 0.12, [0.11, 0.19, 2.58], [0, 0, 0], m.darkMat);
    }
    // Dense interlocking white pixel teeth lining the narrow snout
    this.addToothRow(head, 12, isAeolodon ? 0.105 : 0.16, -0.08, 0.62, isAeolodon ? 2.56 : 2.48, 0.032, 0.092, true, m.teethMat);

    // Matching extra-long narrow lower jaw + lower needle teeth
    const jaw = this.makeBone(bones, 'jaw', head, [0, -0.08, 0.24], [0, 0, 0]);
    this.addBox(jaw, isAeolodon ? 0.54 : 0.68, 0.14, 0.50, [0, -0.05, 0.22], [0, 0, 0], m.skinMat);
    this.addBox(jaw, isAeolodon ? 0.21 : 0.30, 0.12, isAeolodon ? 2.04 : 1.94, [0, -0.04, 1.42], [0, 0, 0], m.skinMat);
    this.addBox(jaw, isAeolodon ? 0.17 : 0.24, 0.07, isAeolodon ? 1.96 : 1.88, [0, -0.10, 1.42], [0, 0, 0], m.bellyMat);
    this.addToothRow(jaw, 11, isAeolodon ? 0.092 : 0.13, 0.03, 0.56, 2.32, 0.028, 0.080, false, m.teethMat);

    // Sprawling muscular webbed crocodilian limbs (tucked marine paddles on Aeolodon!)
    for (const side of [-1, 1] as const) {
      const suf = side < 0 ? 'L' : 'R';
      const legX = isAeolodon ? 0.46 : 0.62;
      const fl = this.makeBone(bones, `leg_fore_${suf}`, chest, [side * legX, -0.08, 0.80], [0, 0, -side * (isAeolodon ? 0.42 : 0.24)]);
      this.addBox(fl, isAeolodon ? 0.22 : 0.30, 0.38, 0.28, [side * 0.11, -0.18, 0], [0, 0, 0], m.skinMat);
      this.addBox(fl, isAeolodon ? 0.34 : 0.38, 0.10, isAeolodon ? 0.52 : 0.48, [side * 0.15, -0.37, 0.13], [0, side * 0.18, 0], m.secondaryMat);
      for (const c of [-0.11, 0, 0.11]) {
        this.addBox(fl, 0.045, 0.05, 0.10, [side * 0.15 + c, -0.39, 0.38], [0, 0, 0], m.clawMat);
      }

      const hl = this.makeBone(bones, `leg_hind_${suf}`, pelvis, [side * legX, -0.08, -0.44], [0, 0, -side * (isAeolodon ? 0.40 : 0.22)]);
      this.addBox(hl, isAeolodon ? 0.26 : 0.34, 0.44, 0.34, [side * 0.13, -0.20, 0], [0, 0, 0], m.skinMat);
      this.addBox(hl, isAeolodon ? 0.42 : 0.44, 0.10, isAeolodon ? 0.60 : 0.56, [side * 0.16, -0.41, 0.12], [0, side * 0.18, 0], m.secondaryMat);
      for (const c of [-0.13, 0, 0.13]) {
        this.addBox(hl, 0.05, 0.055, 0.11, [side * 0.16 + c, -0.43, 0.40], [0, 0, 0], m.clawMat);
      }
    }

    // Long laterally-flattened gharial / marine teleosaurid swimming tail (5 segments)
    let prev = pelvis;
    const tailSpecs = [
      { name: 'tail_01', zOff: -0.88, w: isAeolodon ? 0.64 : 0.80, h: 0.50, len: 1.12, scuteH: isAeolodon ? 0.26 : 0.22 },
      { name: 'tail_02', zOff: -1.08, w: isAeolodon ? 0.46 : 0.58, h: 0.48, len: 1.12, scuteH: isAeolodon ? 0.32 : 0.26 },
      { name: 'tail_03', zOff: -1.08, w: isAeolodon ? 0.32 : 0.40, h: 0.46, len: 1.08, scuteH: isAeolodon ? 0.38 : 0.30 },
      { name: 'tail_04', zOff: -1.04, w: isAeolodon ? 0.20 : 0.24, h: 0.42, len: 1.00, scuteH: isAeolodon ? 0.36 : 0.28 },
      { name: 'tail_05', zOff: -0.96, w: isAeolodon ? 0.12 : 0.14, h: 0.34, len: 0.90, scuteH: isAeolodon ? 0.28 : 0.20 },
    ];
    for (let i = 0; i < tailSpecs.length; i++) {
      const s = tailSpecs[i];
      const t = this.makeBone(bones, s.name, prev, [0, i === 0 ? 0.02 : 0, s.zOff], [0, 0, 0]);
      this.addBox(t, s.w, s.h, s.len, [0, 0, -s.len * 0.5], [0, 0, 0], i % 2 === 0 ? m.skinMat : m.secondaryMat);
      this.addBox(t, s.w * 0.82, s.h * 0.26, s.len * 0.95, [0, -s.h * 0.40, -s.len * 0.5], [0, 0, 0], m.bellyMat);
      this.addBox(t, 0.09, s.scuteH, s.len * 0.88, [0, s.h * 0.5 + s.scuteH * 0.4, -s.len * 0.5], [0, 0, 0], m.accentMat);
      prev = t;
    }
    void species;
  }

  // =========================================================================
  // MOURASUCHUS AMAZONENSIS (~10m Pancake-Jawed Caiman · Pebas Mega-Marsh)
  // Broad dark slate-brown body, HUGE flat duck-bill skull & gular throat pouch!
  // =========================================================================
  private static buildPancakeCaiman(
    species: Species,
    parent: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ): void {
    const pelvis = this.makeBone(bones, 'pelvis', parent, [0, 0.48, 0], [0, 0, 0]);
    // Extra-broad low-slung flat-backed marsh caiman torso
    this.addBox(pelvis, 1.56, 0.54, 1.84, [0, 0.05, 0], [0, 0, 0], m.skinMat);
    this.addBox(pelvis, 1.42, 0.20, 1.76, [0, -0.22, 0], [0, 0, 0], m.bellyMat);
    for (let rz = -0.68; rz <= 0.68; rz += 0.34) {
      for (const ox of [-0.48, -0.18, 0.18, 0.48]) {
        this.addBox(pelvis, 0.18, 0.10, 0.24, [ox, 0.35, rz], [0, 0, 0], m.secondaryMat);
      }
    }

    const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.02, 0.88], [0, 0, 0]);
    this.addBox(chest, 1.64, 0.56, 1.42, [0, 0.05, 0.62], [0, 0, 0], m.skinMat);
    this.addBox(chest, 1.48, 0.20, 1.34, [0, -0.22, 0.62], [0, 0, 0], m.bellyMat);
    for (let rz = 0.12; rz <= 1.12; rz += 0.34) {
      for (const ox of [-0.50, -0.18, 0.18, 0.50]) {
        this.addBox(chest, 0.18, 0.10, 0.24, [ox, 0.36, rz], [0, 0, 0], m.secondaryMat);
      }
    }

    const neck1 = this.makeBone(bones, 'neck_01', chest, [0, 0.04, 1.26], [0, 0, 0]);
    this.addBox(neck1, 1.22, 0.42, 0.60, [0, 0.02, 0.24], [0, 0, 0], m.skinMat);
    this.addBox(neck1, 1.10, 0.18, 0.56, [0, -0.18, 0.24], [0, 0, 0], m.bellyMat);

    const head = this.makeBone(bones, 'head', neck1, [0, 0.06, 0.52], [0, 0, 0]);
    // Rear cranium with high periscope eyes perched above the pancake bill!
    this.addBox(head, 1.18, 0.28, 0.58, [0, 0.08, 0.24], [0, 0, 0], m.skinMat);
    for (const side of [-1, 1]) {
      this.addBox(head, 0.20, 0.18, 0.22, [side * 0.38, 0.26, 0.34], [0, 0, 0], m.accentMat);
    }
    this.addPixelEyes(head, 0.42, 0.29, 0.40, 0.09, m.eyeMat, m.darkMat, m.darkMat);

    // ICONIC MOURASUCHUS HUGE WIDE FLAT "DUCK-BILL" PANCAKE UPPER SKULL!
    this.addBox(head, 1.54, 0.15, 1.58, [0, 0.01, 1.26], [0, 0, 0], m.skinMat);
    this.addBox(head, 1.38, 0.12, 0.38, [0, 0.01, 2.12], [0, 0, 0], m.secondaryMat); // broad rounded front lip
    // Dorsal paired nostrils set forward on the flat duck-bill
    this.addBox(head, 0.16, 0.07, 0.16, [-0.22, 0.11, 2.08], [0, 0, 0], m.darkMat);
    this.addBox(head, 0.16, 0.07, 0.16, [0.22, 0.11, 2.08], [0, 0, 0], m.darkMat);
    // Dozens of tiny strainer pixel teeth along the wide outer rim
    this.addToothRow(head, 12, 0.72, -0.07, 0.58, 2.10, 0.026, 0.055, true, m.teethMat);

    // Wide thin lower mandible + expandable pelican-like gular throat pouch cuboids!
    const jaw = this.makeBone(bones, 'jaw', head, [0, -0.08, 0.22], [0, 0, 0]);
    this.addBox(jaw, 1.48, 0.12, 1.88, [0, -0.04, 1.06], [0, 0, 0], m.skinMat);
    // Subtle sagging gular throat pouch under the broad U-shaped mandible
    this.addBox(jaw, 1.22, 0.24, 1.46, [0, -0.18, 0.94], [0, 0, 0], m.bellyMat);
    this.addBox(jaw, 0.96, 0.16, 1.12, [0, -0.28, 0.84], [0, 0, 0], m.accentMat);
    this.addToothRow(jaw, 11, 0.68, 0.02, 0.54, 1.94, 0.024, 0.048, false, m.teethMat);

    // Broad sprawling marsh caiman legs
    for (const side of [-1, 1] as const) {
      const suf = side < 0 ? 'L' : 'R';
      const fl = this.makeBone(bones, `leg_fore_${suf}`, chest, [side * 0.80, -0.08, 0.80], [0, 0, -side * 0.26]);
      this.addBox(fl, 0.32, 0.38, 0.34, [side * 0.12, -0.17, 0], [0, 0, 0], m.skinMat);
      this.addBox(fl, 0.42, 0.13, 0.50, [side * 0.16, -0.37, 0.12], [0, side * 0.15, 0], m.secondaryMat);

      const hl = this.makeBone(bones, `leg_hind_${suf}`, pelvis, [side * 0.78, -0.08, -0.44], [0, 0, -side * 0.24]);
      this.addBox(hl, 0.36, 0.42, 0.40, [side * 0.14, -0.19, 0], [0, 0, 0], m.skinMat);
      this.addBox(hl, 0.48, 0.13, 0.56, [side * 0.18, -0.39, 0.12], [0, side * 0.15, 0], m.secondaryMat);
    }

    // Heavy defensive caiman tail (5 segments)
    let prev = pelvis;
    const tailSpecs = [
      { name: 'tail_01', zOff: -0.90, w: 0.98, h: 0.52, len: 1.02, scuteH: 0.20 },
      { name: 'tail_02', zOff: -0.98, w: 0.72, h: 0.48, len: 1.00, scuteH: 0.24 },
      { name: 'tail_03', zOff: -0.96, w: 0.50, h: 0.44, len: 0.96, scuteH: 0.26 },
      { name: 'tail_04', zOff: -0.92, w: 0.30, h: 0.38, len: 0.90, scuteH: 0.24 },
      { name: 'tail_05', zOff: -0.86, w: 0.18, h: 0.28, len: 0.80, scuteH: 0.18 },
    ];
    for (let i = 0; i < tailSpecs.length; i++) {
      const s = tailSpecs[i];
      const t = this.makeBone(bones, s.name, prev, [0, 0, s.zOff], [0, 0, 0]);
      this.addBox(t, s.w, s.h, s.len, [0, 0, -s.len * 0.5], [0, 0, 0], i % 2 === 0 ? m.skinMat : m.secondaryMat);
      this.addBox(t, s.w * 0.84, s.h * 0.26, s.len * 0.95, [0, -s.h * 0.40, -s.len * 0.5], [0, 0, 0], m.bellyMat);
      this.addBox(t, 0.12, s.scuteH, s.len * 0.84, [0, s.h * 0.5 + s.scuteH * 0.4, -s.len * 0.5], [0, 0, 0], m.secondaryMat);
      prev = t;
    }
    void species;
  }

  // =========================================================================
  // ACROPHYSETER DEINODON (~4.3m Killer Sperm Whale · Pisco Coastal Bay)
  // Sleek dark-slate & pale-belly toothed cetacean, blunt spermaceti brow,
  // upturned short toothy snout, pectoral flippers & horizontal tail flukes!
  // =========================================================================
  private static buildKillerSpermWhale(
    species: Species,
    parent: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ): void {
    const pelvis = this.makeBone(bones, 'pelvis', parent, [0, 0.62, 0], [0, 0, 0]);
    // Sleek hydrodynamic cetacean mid-body (dark slate dorsum + crisp pale-white belly)
    this.addBox(pelvis, 0.92, 0.62, 1.38, [0, 0.14, 0], [0, 0, 0], m.skinMat);
    this.addBox(pelvis, 0.82, 0.34, 1.32, [0, -0.26, 0], [0, 0, 0], m.bellyMat);
    // Low triangular physeteroid dorsal ridge / hump
    this.addBox(pelvis, 0.18, 0.22, 0.54, [0, 0.52, -0.18], [-0.18, 0, 0], m.secondaryMat);

    const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.02, 0.66], [0, 0, 0]);
    this.addBox(chest, 0.96, 0.68, 1.08, [0, 0.14, 0.48], [0, 0, 0], m.skinMat);
    this.addBox(chest, 0.86, 0.36, 1.02, [0, -0.26, 0.48], [0, 0, 0], m.bellyMat);

    // Pectoral steering flippers (sweep cleanly back & out)
    for (const side of [-1, 1] as const) {
      const suf = side < 0 ? 'FL' : 'FR';
      const flip = this.makeBone(bones, `flipper_${suf}`, chest, [side * 0.46, -0.14, 0.46], [0, -side * 0.28, -side * 0.22]);
      this.addBox(flip, 0.62, 0.09, 0.32, [side * 0.30, 0, -0.06], [0, 0, 0], m.secondaryMat);
      this.addBox(flip, 0.36, 0.06, 0.22, [side * 0.64, 0, -0.14], [0, -side * 0.18, 0], m.accentMat);
    }

    // ICONIC ACROPHYSETER HEAD: Blunt spermaceti forehead brow + upturned short predatory snout!
    const head = this.makeBone(bones, 'head', chest, [0, 0.06, 0.98], [0, 0, 0]);
    // Blunt overhanging spermaceti organ forehead block
    this.addBox(head, 0.84, 0.58, 0.88, [0, 0.22, 0.40], [0, 0, 0], m.skinMat);
    this.addBox(head, 0.72, 0.44, 0.36, [0, 0.26, 0.90], [0.12, 0, 0], m.accentMat);
    // Asymmetric blowhole on upper-left brow
    this.addBox(head, 0.12, 0.05, 0.14, [-0.14, 0.52, 0.54], [0, 0, 0], m.darkMat);
    // Eyes set low on the cheeks
    this.addPixelEyes(head, 0.43, 0.08, 0.34, 0.065, m.eyeMat, m.darkMat, m.darkMat);
    // Upturned short upper predatory snout ("Acrophyseter" = acute/upturned sperm whale!)
    this.addBox(head, 0.56, 0.24, 0.78, [0, 0.00, 1.02], [-0.16, 0, 0], m.skinMat);
    // Massive interlocking upper raptorial teeth!
    this.addToothRow(head, 6, 0.24, -0.13, 0.68, 1.34, 0.044, 0.13, true, m.teethMat);

    // Heavy upturned lower mandible packed with massive killer whale fangs!
    const jaw = this.makeBone(bones, 'jaw', head, [0, -0.16, 0.24], [0, 0, 0]);
    this.addBox(jaw, 0.54, 0.20, 1.12, [0, -0.05, 0.56], [-0.14, 0, 0], m.bellyMat);
    this.addBox(jaw, 0.50, 0.12, 1.06, [0, 0.06, 0.58], [-0.14, 0, 0], m.skinMat);
    this.addToothRow(jaw, 6, 0.21, 0.09, 0.42, 1.04, 0.042, 0.12, false, m.teethMat);

    // Muscular tapering cetacean tail stock (4 segments) ending in BROAD HORIZONTAL TAIL FLUKES!
    let prev = pelvis;
    const tSpecs = [
      { name: 'tail_01', zOff: -0.68, w: 0.72, h: 0.64, len: 0.64 },
      { name: 'tail_02', zOff: -0.62, w: 0.50, h: 0.48, len: 0.62 },
      { name: 'tail_03', zOff: -0.58, w: 0.32, h: 0.34, len: 0.56 },
      { name: 'tail_04', zOff: -0.54, w: 0.20, h: 0.22, len: 0.48 },
    ];
    for (let i = 0; i < tSpecs.length; i++) {
      const s = tSpecs[i];
      const t = this.makeBone(bones, s.name, prev, [0, 0.04, s.zOff], [0, 0, 0]);
      this.addBox(t, s.w, s.h * 0.65, s.len, [0, s.h * 0.14, -s.len * 0.5], [0, 0, 0], m.skinMat);
      this.addBox(t, s.w * 0.88, s.h * 0.38, s.len * 0.96, [0, -s.h * 0.28, -s.len * 0.5], [0, 0, 0], m.bellyMat);
      prev = t;
    }
    // Broad HORIZONTAL cetacean tail flukes (strict BoxGeometry wings!)
    const fluke = this.makeBone(bones, 'tail_fluke', prev, [0, 0, -0.44], [0, 0, 0]);
    this.addBox(fluke, 0.36, 0.10, 0.36, [0, 0, -0.14], [0, 0, 0], m.secondaryMat);
    for (const side of [-1, 1]) {
      this.addBox(fluke, 0.72, 0.07, 0.40, [side * 0.48, 0, -0.22], [0, -side * 0.34, 0], m.secondaryMat);
      this.addBox(fluke, 0.42, 0.05, 0.26, [side * 0.92, 0, -0.38], [0, -side * 0.46, 0], m.accentMat);
    }
    void species;
  }

  // =========================================================================
  // MAMENCHISAURUS SANJIANGENSIS (~28m Long-Necked Titan · Dec 2025 Research)
  // Purplish-ochre & mottled-olive sauropod whose ultra-long sweeping horizontal
  // neck makes up HALF its total length!
  // =========================================================================
  private static buildMamenchisaur(
    species: Species,
    parent: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ): void {
    const pelvis = this.makeBone(bones, 'pelvis', parent, [0, 2.38, 0], [0, 0, 0]);
    // Massive barrel torso with purplish-ochre back & mottled olive flank patches
    this.addBox(pelvis, 1.72, 1.56, 2.25, [0, 0.16, 0], [0, 0, 0], m.skinMat);
    this.addBox(pelvis, 1.54, 0.48, 2.10, [0, -0.58, 0], [0, 0, 0], m.bellyMat);
    this.addBox(pelvis, 1.78, 0.62, 0.62, [0, 0.38, -0.35], [0, 0, 0], m.secondaryMat);
    this.addBox(pelvis, 1.78, 0.62, 0.56, [0, 0.42, 0.48], [0, 0, 0], m.secondaryMat);

    const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.10, 1.05], [0, 0, 0]);
    this.addBox(chest, 1.84, 1.74, 1.95, [0, 0.18, 0.88], [0, 0, 0], m.skinMat);
    this.addBox(chest, 1.60, 0.52, 1.84, [0, -0.58, 0.88], [0, 0, 0], m.bellyMat);
    this.addBox(chest, 1.88, 0.58, 0.66, [0, 0.52, 0.82], [0, 0, 0], m.accentMat);

    // SIGNATURE HALF-BODY-LENGTH ULTRA-LONG SWEEPING HORIZONTAL NECK (4 articulated segments!)
    const neckSpecs = [
      { name: 'neck_01', pos: [0, 0.42, 1.78] as [number, number, number], rotX: -0.22, w: 0.92, h: 0.96, len: 2.35 },
      { name: 'neck_02', pos: [0, 0.04, 2.26] as [number, number, number], rotX: -0.12, w: 0.74, h: 0.78, len: 2.35 },
      { name: 'neck_03', pos: [0, 0.02, 2.26] as [number, number, number], rotX: -0.06, w: 0.58, h: 0.62, len: 2.25 },
      { name: 'neck_04', pos: [0, 0.02, 2.18] as [number, number, number], rotX: 0.08, w: 0.44, h: 0.48, len: 2.05 },
    ];
    let prevNeck = chest;
    for (let i = 0; i < neckSpecs.length; i++) {
      const ns = neckSpecs[i];
      const nBone = this.makeBone(bones, ns.name, prevNeck, ns.pos, [ns.rotX, 0, 0]);
      this.addBox(nBone, ns.w, ns.h, ns.len, [0, 0, ns.len * 0.5], [0, 0, 0], i % 2 === 0 ? m.skinMat : m.secondaryMat);
      this.addBox(nBone, ns.w * 0.82, ns.h * 0.28, ns.len * 0.95, [0, -ns.h * 0.42, ns.len * 0.5], [0, 0, 0], m.bellyMat);
      // Pneumatic dorsal ridge scutes along the sweeping neck
      this.addBox(nBone, 0.14, 0.18, ns.len * 0.85, [0, ns.h * 0.52, ns.len * 0.5], [0, 0, 0], m.accentMat);
      prevNeck = nBone;
    }

    // Compact high-arched Mamenchisaurus skull at the tip of the 14m neck!
    const head = this.makeBone(bones, 'head', prevNeck, [0, 0.06, 2.00], [0.22, 0, 0]);
    this.addBox(head, 0.46, 0.42, 0.56, [0, 0.04, 0.26], [0, 0, 0], m.skinMat);
    this.addBox(head, 0.36, 0.30, 0.44, [0, -0.02, 0.66], [0.08, 0, 0], m.accentMat); // blunt box snout
    this.addPixelEyes(head, 0.24, 0.12, 0.34, 0.068, m.eyeMat, m.darkMat, m.darkMat);
    const jaw = this.makeBone(bones, 'jaw', head, [0, -0.14, 0.22], [0, 0, 0]);
    this.addBox(jaw, 0.34, 0.14, 0.66, [0, -0.05, 0.34], [0, 0, 0], m.bellyMat);

    // 4 massive columnar elephantine sauropod legs
    for (const side of [-1, 1] as const) {
      const suf = side < 0 ? 'L' : 'R';
      const fl = this.makeBone(bones, `leg_fore_${suf}`, chest, [side * 0.88, -0.32, 1.18], [0, 0, 0]);
      this.addBox(fl, 0.58, 1.24, 0.62, [0, -0.58, 0], [0, 0, 0], m.skinMat);
      this.addBox(fl, 0.50, 1.08, 0.54, [0, -1.60, 0.04], [0, 0, 0], m.secondaryMat);
      this.addBox(fl, 0.62, 0.26, 0.66, [0, -2.14, 0.08], [0, 0, 0], m.accentMat);

      const hl = this.makeBone(bones, `leg_hind_${suf}`, pelvis, [side * 0.86, -0.24, -0.45], [0, 0, 0]);
      this.addBox(hl, 0.66, 1.28, 0.76, [0, -0.56, 0], [0, 0, 0], m.skinMat);
      this.addBox(hl, 0.52, 1.08, 0.58, [0, -1.62, -0.04], [0, 0, 0], m.secondaryMat);
      this.addBox(hl, 0.64, 0.28, 0.72, [0, -2.16, 0.06], [0, 0, 0], m.accentMat);
    }

    // Long counterbalancing tail (5 segments)
    let prev = pelvis;
    const tSpecs = [
      { name: 'tail_01', zOff: -1.10, w: 1.08, h: 1.02, len: 1.48 },
      { name: 'tail_02', zOff: -1.44, w: 0.78, h: 0.76, len: 1.48 },
      { name: 'tail_03', zOff: -1.44, w: 0.54, h: 0.54, len: 1.44 },
      { name: 'tail_04', zOff: -1.40, w: 0.34, h: 0.36, len: 1.38 },
      { name: 'tail_05', zOff: -1.34, w: 0.18, h: 0.20, len: 1.28 },
    ];
    for (let i = 0; i < tSpecs.length; i++) {
      const s = tSpecs[i];
      const t = this.makeBone(bones, s.name, prev, [0, i === 0 ? 0.12 : 0, s.zOff], [i === 0 ? -0.05 : 0.02, 0, 0]);
      this.addBox(t, s.w, s.h, s.len, [0, 0, -s.len * 0.5], [0, 0, 0], i % 2 === 0 ? m.skinMat : m.secondaryMat);
      this.addBox(t, s.w * 0.80, s.h * 0.26, s.len * 0.94, [0, -s.h * 0.40, -s.len * 0.5], [0, 0, 0], m.bellyMat);
      prev = t;
    }
    void species;
  }

  // =========================================================================
  // SUPERSAURUS VIVIANAE (~35m Whip-Tailed Diplodocid · Morrison Savanna)
  // Towering slate-blue & sandstone-striped diplodocid with high-hipped sloping back,
  // slender elevated neck, and extremely long tapering whip-tail!
  // =========================================================================
  private static buildDiplodocidWhiptail(
    species: Species,
    parent: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ): void {
    // High-hipped diplodocid pelvis (hips higher than shoulders for classic sloping back!)
    const pelvis = this.makeBone(bones, 'pelvis', parent, [0, 2.66, 0], [0.06, 0, 0]);
    this.addBox(pelvis, 1.62, 1.54, 2.20, [0, 0.18, 0], [0, 0, 0], m.skinMat);
    this.addBox(pelvis, 1.44, 0.44, 2.08, [0, -0.54, 0], [0, 0, 0], m.bellyMat);
    // Bold sandstone-ochre transverse diplodocid flank stripes
    this.addBox(pelvis, 1.68, 0.72, 0.34, [0, 0.28, -0.45], [0, 0, 0], m.accentMat);
    this.addBox(pelvis, 1.68, 0.72, 0.34, [0, 0.32, 0.42], [0, 0, 0], m.accentMat);
    // Slender keratin dorsal spine row
    this.addBox(pelvis, 0.14, 0.26, 2.00, [0, 1.02, 0], [0, 0, 0], m.secondaryMat);

    const chest = this.makeBone(bones, 'chest', pelvis, [0, -0.18, 1.05], [0.04, 0, 0]);
    this.addBox(chest, 1.66, 1.46, 1.90, [0, 0.08, 0.88], [0, 0, 0], m.skinMat);
    this.addBox(chest, 1.46, 0.42, 1.80, [0, -0.54, 0.88], [0, 0, 0], m.bellyMat);
    this.addBox(chest, 1.70, 0.64, 0.34, [0, 0.22, 0.84], [0, 0, 0], m.accentMat);
    this.addBox(chest, 0.14, 0.24, 1.78, [0, 0.88, 0.88], [0, 0, 0], m.secondaryMat);

    // Slender elevated sweeping diplodocid neck (4 segments)
    const neckSpecs = [
      { name: 'neck_01', pos: [0, 0.28, 1.76] as [number, number, number], rotX: -0.34, w: 0.78, h: 0.84, len: 2.05 },
      { name: 'neck_02', pos: [0, 0.02, 1.98] as [number, number, number], rotX: -0.16, w: 0.62, h: 0.68, len: 2.00 },
      { name: 'neck_03', pos: [0, 0.02, 1.94] as [number, number, number], rotX: -0.05, w: 0.48, h: 0.52, len: 1.88 },
      { name: 'neck_04', pos: [0, 0.02, 1.82] as [number, number, number], rotX: 0.14, w: 0.36, h: 0.40, len: 1.68 },
    ];
    let prevNeck = chest;
    for (let i = 0; i < neckSpecs.length; i++) {
      const ns = neckSpecs[i];
      const nBone = this.makeBone(bones, ns.name, prevNeck, ns.pos, [ns.rotX, 0, 0]);
      this.addBox(nBone, ns.w, ns.h, ns.len, [0, 0, ns.len * 0.5], [0, 0, 0], m.skinMat);
      this.addBox(nBone, ns.w * 1.04, ns.h * 0.45, 0.28, [0, 0.08, ns.len * 0.5], [0, 0, 0], m.accentMat);
      this.addBox(nBone, ns.w * 0.78, ns.h * 0.26, ns.len * 0.94, [0, -ns.h * 0.40, ns.len * 0.5], [0, 0, 0], m.bellyMat);
      prevNeck = nBone;
    }

    // Narrow horse-like sloping diplodocid skull with peg-tooth muzzle
    const head = this.makeBone(bones, 'head', prevNeck, [0, 0.04, 1.64], [0.36, 0, 0]);
    this.addBox(head, 0.36, 0.30, 0.46, [0, 0.03, 0.20], [0, 0, 0], m.skinMat);
    this.addBox(head, 0.28, 0.20, 0.56, [0, -0.04, 0.64], [0.10, 0, 0], m.secondaryMat);
    this.addPixelEyes(head, 0.19, 0.10, 0.28, 0.058, m.eyeMat, m.darkMat, m.darkMat);
    const jaw = this.makeBone(bones, 'jaw', head, [0, -0.10, 0.18], [0, 0, 0]);
    this.addBox(jaw, 0.26, 0.11, 0.68, [0, -0.04, 0.36], [0, 0, 0], m.bellyMat);

    // Towering columnar legs (hind legs noticeably taller than forelegs for classic diplodocid slope!)
    for (const side of [-1, 1] as const) {
      const suf = side < 0 ? 'L' : 'R';
      const fl = this.makeBone(bones, `leg_fore_${suf}`, chest, [side * 0.80, -0.34, 1.12], [0, 0, 0]);
      this.addBox(fl, 0.50, 1.10, 0.54, [0, -0.52, 0], [0, 0, 0], m.skinMat);
      this.addBox(fl, 0.44, 0.96, 0.48, [0, -1.46, 0.04], [0, 0, 0], m.secondaryMat);
      this.addBox(fl, 0.56, 0.24, 0.60, [0, -1.96, 0.06], [0, 0, 0], m.accentMat);

      const hl = this.makeBone(bones, `leg_hind_${suf}`, pelvis, [side * 0.82, -0.24, -0.40], [0, 0, 0]);
      this.addBox(hl, 0.64, 1.40, 0.72, [0, -0.66, 0], [0, 0, 0], m.skinMat);
      this.addBox(hl, 0.50, 1.24, 0.54, [0, -1.84, -0.04], [0, 0, 0], m.secondaryMat);
      this.addBox(hl, 0.64, 0.28, 0.70, [0, -2.44, 0.06], [0, 0, 0], m.accentMat);
    }

    // EXTREMELY LONG TAPERING WHIP-TAIL (5 extra-long articulated segments!)
    let prev = pelvis;
    const tSpecs = [
      { name: 'tail_01', zOff: -1.08, w: 1.04, h: 1.00, len: 2.15 },
      { name: 'tail_02', zOff: -2.10, w: 0.72, h: 0.70, len: 2.25 },
      { name: 'tail_03', zOff: -2.20, w: 0.46, h: 0.46, len: 2.35 },
      { name: 'tail_04', zOff: -2.30, w: 0.24, h: 0.26, len: 2.45 },
      { name: 'tail_05', zOff: -2.40, w: 0.10, h: 0.12, len: 2.60 }, // supersonic whip-tail lash!
    ];
    for (let i = 0; i < tSpecs.length; i++) {
      const s = tSpecs[i];
      const t = this.makeBone(bones, s.name, prev, [0, i === 0 ? 0.14 : 0, s.zOff], [i === 0 ? -0.04 : 0.02, 0, 0]);
      this.addBox(t, s.w, s.h, s.len, [0, 0, -s.len * 0.5], [0, 0, 0], i === 4 ? m.accentMat : m.skinMat);
      if (i < 3) {
        this.addBox(t, s.w * 1.04, s.h * 0.48, 0.34, [0, 0.08, -s.len * 0.5], [0, 0, 0], m.accentMat);
        this.addBox(t, s.w * 0.78, s.h * 0.24, s.len * 0.94, [0, -s.h * 0.40, -s.len * 0.5], [0, 0, 0], m.bellyMat);
      }
      prev = t;
    }
    void species;
  }

  // =========================================================================
  // ZHEJIANGOPTERUS LINHAIENSIS (~3.5m Azhdarchid Pterosaur · ~81.5 Ma)
  // Pale slate-cream with bold terracotta wing-bars, crestless streamlined skull,
  // toothless long narrow beak, long neck, and tall stork-like folded-wing legs!
  // =========================================================================
  private static buildAzhdarchidPterosaur(
    species: Species,
    parent: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ): void {
    // High stork-like body pelvis pitched gently upward for terrestrial striding & clean soaring
    const pelvis = this.makeBone(bones, 'pelvis', parent, [0, 1.32, 0], [-0.26, 0, 0]);
    this.addBox(pelvis, 0.40, 0.32, 0.58, [0, 0, 0], [0, 0, 0], m.skinMat);
    this.addBox(pelvis, 0.34, 0.14, 0.52, [0, -0.14, 0], [0, 0, 0], m.bellyMat);

    const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.04, 0.28], [0, 0, 0]);
    this.addBox(chest, 0.44, 0.36, 0.52, [0, 0.02, 0.24], [0, 0, 0], m.skinMat);
    this.addBox(chest, 0.36, 0.16, 0.48, [0, -0.14, 0.24], [0, 0, 0], m.bellyMat);
    this.addBox(chest, 0.46, 0.14, 0.24, [0, 0.14, 0.24], [0, 0, 0], m.secondaryMat);

    // Long slender azhdarchid neck (2 articulated segments)
    const neck1 = this.makeBone(bones, 'neck_01', chest, [0, 0.08, 0.48], [-0.22, 0, 0]);
    this.addBox(neck1, 0.20, 0.22, 0.72, [0, 0, 0.36], [0, 0, 0], m.skinMat);
    this.addBox(neck1, 0.16, 0.08, 0.68, [0, -0.10, 0.36], [0, 0, 0], m.bellyMat);

    const neck2 = this.makeBone(bones, 'neck_02', neck1, [0, 0.02, 0.70], [0.16, 0, 0]);
    this.addBox(neck2, 0.16, 0.18, 0.64, [0, 0, 0.32], [0, 0, 0], m.skinMat);

    const isBennettazhia = species.id === 'bennettazhia_oregonensis';
    const isBogolubovia = species.id === 'bogolubovia_orientalis';
    const beakScale = isBogolubovia ? 1.18 : isBennettazhia ? 0.92 : 1.0;
    const wingMembraneMat = isBennettazhia || isBogolubovia ? m.bellyMat : m.skinMat;

    // Crestless streamlined head + long narrow toothless spear beak!
    const head = this.makeBone(bones, 'head', neck2, [0, 0.04, 0.62], [0.22, 0, 0]);
    this.addBox(head, 0.22, 0.22, 0.38, [0, 0.02, 0.16], [0, 0, 0], m.secondaryMat); // sleek crestless cranium
    this.addPixelEyes(head, 0.115, 0.06, 0.22, 0.045, m.eyeMat, m.darkMat, m.darkMat);
    // Long narrow toothless beak (upper bill in warm pale horn/terracotta)
    this.addBox(head, 0.11, 0.12, 0.94 * beakScale, [0, 0.00, 0.31 + 0.47 * beakScale], [0, 0, 0], m.accentMat);
    this.addBox(head, 0.06, 0.06, 0.34 * beakScale, [0, -0.02, 0.31 + 1.07 * beakScale], [0, 0, 0], m.accentMat);

    const jaw = this.makeBone(bones, 'jaw', head, [0, -0.07, 0.16], [0, 0, 0]);
    this.addBox(jaw, 0.095, 0.075, 1.16 * beakScale, [0, -0.02, 0.58 * beakScale], [0, 0, 0], m.bellyMat);

    // ARTICULATED WINGS (reused shared azhdarchid FK rig!)
    // Built spread along +-X so wingspan scales cleanly AND folds down smoothly into tall stork stilts on land!
    for (const side of [-1, 1] as const) {
      const suf = side < 0 ? 'L' : 'R';
      const wIn = this.makeBone(bones, `wing_${suf}`, chest, [side * 0.22, 0.06, 0.32], [0, 0, 0]);
      // Inner arm spar + accent shoulder bar + wing membrane
      this.addBox(wIn, 0.88, 0.09, 0.12, [side * 0.44, 0, 0.02], [0, 0, 0], m.secondaryMat);
      this.addBox(wIn, 0.86, 0.04, 0.56, [side * 0.44, -0.02, -0.26], [0, 0, 0], wingMembraneMat);
      this.addBox(wIn, 0.82, 0.045, 0.14, [side * 0.44, -0.015, -0.10], [0, 0, 0], m.accentMat);

      const wMid = this.makeBone(bones, `wing_mid_${suf}`, wIn, [side * 0.88, 0, 0.02], [0, 0, 0]);
      // Wrist knuckle + 3 tiny walking fingers (used when folded!) + mid-wing spar & accent stripe
      this.addBox(wMid, 0.14, 0.11, 0.14, [0, -0.02, 0.06], [0, 0, 0], m.clawMat);
      this.addBox(wMid, 0.96, 0.075, 0.10, [side * 0.48, 0, -0.02], [0, 0, 0], m.secondaryMat);
      this.addBox(wMid, 0.94, 0.036, 0.52, [side * 0.48, -0.02, -0.26], [0, 0, 0], wingMembraneMat);
      this.addBox(wMid, 0.92, 0.042, 0.14, [side * 0.48, -0.015, -0.12], [0, 0, 0], m.accentMat);

      const wTip = this.makeBone(bones, `wing_tip_${suf}`, wMid, [side * 0.96, 0, -0.02], [0, 0, 0]);
      this.addBox(wTip, 0.92, 0.055, 0.08, [side * 0.46, 0, -0.04], [0, 0, 0], m.secondaryMat);
      this.addBox(wTip, 0.90, 0.030, 0.34, [side * 0.46, -0.015, -0.20], [0, 0, 0], wingMembraneMat);
      this.addBox(wTip, 0.56, 0.034, 0.14, [side * 0.62, -0.012, -0.14], [0, 0, 0], m.accentMat);
    }

    // Tall stork-like slender hind legs
    for (const side of [-1, 1] as const) {
      const suf = side < 0 ? 'L' : 'R';
      const hl = this.makeBone(bones, `leg_hind_${suf}`, pelvis, [side * 0.18, -0.10, -0.16], [0.26, 0, 0]);
      this.addBox(hl, 0.10, 0.62, 0.11, [0, -0.30, 0], [0, 0, 0], m.secondaryMat);
      this.addBox(hl, 0.08, 0.62, 0.09, [0, -0.88, -0.02], [0, 0, 0], m.secondaryMat);
      this.addBox(hl, 0.18, 0.06, 0.24, [0, -1.20, 0.07], [0, 0, 0], m.accentMat);
    }

    // Short stubby azhdarchid tail
    const t1 = this.makeBone(bones, 'tail_01', pelvis, [0, 0.02, -0.28], [0, 0, 0]);
    this.addBox(t1, 0.16, 0.12, 0.22, [0, 0, -0.11], [0, 0, 0], m.secondaryMat);
    void species;
  }

  // =========================================================================
  // SPINOSAURUS AEGYPTIACUS (~15m Semi-Aquatic Apex · Kem Kem, Morocco)
  // Elongated crocodile-like snout + crest brow, tall crimson-ochre & dark-slate
  // barred rounded dorsal sail, short sturdy hind legs, and tall swimming paddle tail!
  // =========================================================================
  private static buildSpinosaurSail(
    species: Species,
    root: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ): void {
    // Low center-of-gravity semi-aquatic hips (shorter legs, deeper torso!)
    const pelvis = this.makeBone(bones, 'pelvis', root, [0, 1.38, -0.22], [0.04, 0, 0]);
    this.addBox(pelvis, 0.92, 0.92, 1.12, [0, 0.08, 0], [0, 0, 0], m.skinMat);
    this.addBox(pelvis, 0.72, 0.26, 1.02, [0, -0.40, 0.02], [0.05, 0, 0], m.bellyMat);

    // Tall rounded dorsal sail pillars mounted seamlessly along pelvis + chest!
    const pelvisSailBars = [
      { z: -0.36, h: 1.08, dark: false },
      { z: -0.12, h: 1.38, dark: true },
      { z: 0.14, h: 1.56, dark: false },
      { z: 0.38, h: 1.66, dark: true },
    ];
    for (const bar of pelvisSailBars) {
      this.addBox(pelvis, 0.10, bar.h, 0.26, [0, 0.50 + bar.h * 0.5, bar.z], [0, 0, 0], bar.dark ? m.secondaryMat : m.accentMat);
      this.addBox(pelvis, 0.12, 0.22, 0.28, [0, 0.50 + bar.h - 0.10, bar.z], [0, 0, 0], m.secondaryMat);
    }

    const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.04, 0.52], [-0.04, 0, 0]);
    this.addBox(chest, 0.86, 0.86, 0.54, [0, 0.0, 0.18], [-0.03, 0, 0], m.skinMat);
    this.addBox(chest, 1.02, 1.02, 1.08, [0, 0.04, 0.78], [0.03, 0, 0], m.skinMat);
    this.addBox(chest, 0.78, 0.28, 1.02, [0, -0.46, 0.78], [0.04, 0, 0], m.bellyMat);
    this.addBox(chest, 0.88, 0.84, 0.56, [0, 0.06, 1.36], [0.12, 0, 0], m.skinMat);

    // Anterior rounded sail arch descending smoothly toward the shoulders
    const chestSailBars = [
      { z: 0.18, h: 1.68, dark: false },
      { z: 0.46, h: 1.60, dark: true },
      { z: 0.74, h: 1.40, dark: false },
      { z: 1.02, h: 1.06, dark: true },
      { z: 1.28, h: 0.62, dark: false },
    ];
    for (const bar of chestSailBars) {
      this.addBox(chest, 0.10, bar.h, 0.28, [0, 0.48 + bar.h * 0.5, bar.z], [0, 0, 0], bar.dark ? m.secondaryMat : m.accentMat);
      this.addBox(chest, 0.12, 0.20, 0.30, [0, 0.48 + bar.h - 0.08, bar.z], [0, 0, 0], m.secondaryMat);
    }

    // Long curved piscivorous neck
    const n1 = this.makeBone(bones, 'neck_01', chest, [0, 0.12, 1.52], [-0.30, 0, 0]);
    this.addBox(n1, 0.58, 0.60, 0.64, [0, 0, 0.22], [0, 0, 0], m.skinMat);
    this.addBox(n1, 0.44, 0.18, 0.58, [0, -0.26, 0.22], [0, 0, 0], m.bellyMat);

    const n2 = this.makeBone(bones, 'neck_02', n1, [0, 0.04, 0.44], [-0.14, 0, 0]);
    this.addBox(n2, 0.50, 0.52, 0.62, [0, 0, 0.22], [0, 0, 0], m.skinMat);

    const n3 = this.makeBone(bones, 'neck_03', n2, [0, 0.02, 0.44], [0.34, 0, 0]);
    this.addBox(n3, 0.46, 0.46, 0.52, [0, 0, 0.18], [0, 0, 0], m.skinMat);

    // ICONIC SPINOSAURUS ELONGATED CROCODILE SNOUT + CREST BROW + TERMINAL ROSETTE!
    const head = this.makeBone(bones, 'head', n3, [0, 0.04, 0.36], [0.10, 0, 0]);
    this.addBox(head, 0.48, 0.42, 0.60, [0, 0.06, 0.26], [0, 0, 0], m.skinMat);
    // Low fluted nasal/lacrimal crest ridge between eyes
    this.addBox(head, 0.14, 0.24, 0.36, [0, 0.28, 0.44], [0.12, 0, 0], m.accentMat);
    this.addPixelEyes(head, 0.24, 0.14, 0.34, 0.085, m.eyeMat, m.accentMat, m.darkMat);
    // Long narrow crocodile-like upper snout with notched premaxilla tip
    this.addBox(head, 0.26, 0.24, 1.24, [0, 0.02, 1.04], [0.03, 0, 0], m.skinMat);
    this.addBox(head, 0.14, 0.12, 1.12, [0, 0.16, 1.00], [0.04, 0, 0], m.secondaryMat);
    // Posterior extra-oral scaly lip margin (z: 0.48..1.20), leaving anterior terminal rosette fish teeth slightly exposed!
    for (const side of [-1, 1]) {
      this.addBox(head, 0.034, 0.068, 0.72, [side * 0.132, -0.10, 0.84], [0.03, 0, 0], m.skinMat);
    }
    // Swollen fish-grabbing terminal snout rosette + nostrils
    this.addBox(head, 0.32, 0.26, 0.30, [0, -0.02, 1.72], [0.10, 0, 0], m.skinMat);
    // Posterior teeth concealed by scaly lips; anterior conical rosette teeth remain slightly exposed
    this.addToothRow(head, 5, 0.095, -0.09, 0.54, 1.20, 0.024, 0.062, true, m.teethMat);
    this.addToothRow(head, 3, 0.125, -0.10, 1.32, 1.82, 0.030, 0.102, true, m.teethMat);

    const jaw = this.makeBone(bones, 'jaw', head, [0, -0.14, 0.24], [0, 0, 0]);
    this.addBox(jaw, 0.40, 0.16, 0.56, [0, -0.05, 0.24], [0, 0, 0], m.skinMat);
    this.addBox(jaw, 0.24, 0.14, 1.32, [0, -0.05, 0.96], [0, 0, 0], m.bellyMat);
    for (const side of [-1, 1]) {
      this.addBox(jaw, 0.030, 0.052, 0.74, [side * 0.118, 0.015, 0.68], [0, 0, 0], m.skinMat);
    }
    this.addToothRow(jaw, 7, 0.088, 0.03, 0.34, 1.56, 0.022, 0.068, false, m.teethMat);

    // Muscular clawed 3-fingered fishing forelimbs
    for (const side of [-1, 1] as const) {
      this.addTheropodArm(bones, chest, side, [side * 0.46, -0.22, 1.18], false, m.skinMat, m.accentMat, m.clawMat);
    }

    // Short sturdy hind legs (shorter than Carcharodontosaurus for semi-aquatic wading!)
    const hindDims: LegDims = {
      thighW: 0.34, thighH: 0.62, thighD: 0.44,
      shinW: 0.24, shinH: 0.44, shinD: 0.28,
      ankleW: 0.19, ankleH: 0.24, ankleD: 0.20,
      footW: 0.38, footH: 0.13, footD: 0.44,
      clawLen: 0.14,
    };
    for (const side of [-1, 1] as const) {
      this.addDigitigradeHindLeg(bones, pelvis, side, [side * 0.44, -0.04, -0.04], hindDims, m.skinMat, m.accentMat, m.clawMat);
    }

    // TALL LATERALLY-FLATTENED SWIMMING PADDLE TAIL (5 articulated segments with vertical fin crest!)
    const tailGroups = this.addTailChain(
      bones,
      pelvis,
      [0, 0.08, -0.52],
      {
        baseW: 0.50,
        baseH: 0.72,
        segLengths: [0.82, 0.80, 0.76, 0.70, 0.64],
        pitches: [-0.03, 0.01, 0.02, 0.02, 0.0],
        taper: 0.15,
      },
      m.skinMat,
      m.bellyMat,
      m.secondaryMat,
      m.hornMat
    );
    const paddleHeights = [0.46, 0.56, 0.62, 0.52, 0.36];
    const paddleLengths = [0.76, 0.74, 0.70, 0.64, 0.58];
    for (let i = 0; i < tailGroups.length; i++) {
      const ph = paddleHeights[i];
      const pl = paddleLengths[i];
      this.addBox(tailGroups[i], 0.09, ph, pl, [0, 0.30 + ph * 0.36, -pl * 0.5], [0, 0, 0], i % 2 === 0 ? m.accentMat : m.secondaryMat);
      this.addBox(tailGroups[i], 0.08, ph * 0.42, pl * 0.9, [0, -0.24 - ph * 0.18, -pl * 0.5], [0, 0, 0], m.secondaryMat);
    }
    void species;
  }

  // =========================================================================
  // CARCHARODONTOSAURUS SAHARICUS (~12.5m Shark-Toothed Apex · Kem Kem Cliffs)
  // Massive russet-tan & charcoal-striped carnosaur, sculpted brow ridges,
  // and crisp white serrated blade teeth!
  // =========================================================================
  private static buildCarcharodontosaur(
    species: Species,
    root: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ): void {
    const isVic = species.id === 'victorian_carcharodontosaur';
    const isGiga = species.id === 'giganotosaurus';
    const isAcro = species.id === 'acrocanthosaurus' || Boolean(species.traits.highNeuralSail);
    const wScale = isVic ? 0.88 : isGiga ? 1.06 : isAcro ? 1.02 : 1.0;
    const pelvis = this.makeBone(bones, 'pelvis', root, [0, 1.84, -0.18], [0.05, 0, 0]);
    this.addBox(pelvis, 0.98 * wScale, 0.96, 1.04, [0, 0.08, 0], [0, 0, 0], m.skinMat);
    this.addBox(pelvis, 0.76 * wScale, 0.28, 0.94, [0, -0.42, 0.02], [0.05, 0, 0], m.bellyMat);
    this.addBox(pelvis, 1.02 * wScale, 0.44, 0.24, [0, 0.24, -0.18], [0, 0, 0], m.secondaryMat);
    if (isAcro) {
      // Acrocanthosaurus sacral neural-spine sail ridge
      for (let s = 0; s < 3; s++) {
        this.addBox(pelvis, 0.18, 0.56, 0.28, [0, 0.74, 0.34 - s * 0.34], [0, 0, 0], m.skinMat);
        this.addBox(pelvis, 0.15, 0.22, 0.24, [0, 1.06, 0.34 - s * 0.34], [0, 0, 0], m.accentMat);
      }
    }

    const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.06, 0.50], [-0.06, 0, 0]);
    this.addBox(chest, 0.90 * wScale, 0.88, 0.50, [0, 0, 0.18], [-0.03, 0, 0], m.skinMat);
    this.addBox(chest, 1.10 * wScale, 1.08, 1.04, [0, 0.04, 0.76], [0.04, 0, 0], m.skinMat);
    this.addBox(chest, 0.82 * wScale, 0.28, 0.98, [0, -0.48, 0.76], [0.05, 0, 0], m.bellyMat);
    this.addBox(chest, 0.94 * wScale, 0.90, 0.56, [0, 0.08, 1.32], [0.14, 0, 0], m.skinMat);

    // Charcoal stripes & serrated dorsal crest plates (Acrocanthosaurus: iconic continuous tall neural-spine sail!)
    const chestCount = isAcro ? 5 : 4;
    for (let i = 0; i < chestCount; i++) {
      const zP = 0.22 + i * (isAcro ? 0.29 : 0.34);
      this.addBox(chest, 1.13 * wScale, 0.36, 0.20, [0, 0.26, zP], [0, 0, 0], m.secondaryMat);
      if (isAcro) {
        const sailH = i === 0 || i === 4 ? 0.52 : 0.62;
        this.addBox(chest, 0.18, sailH, 0.26, [0, 0.48 + sailH * 0.42, zP], [0, 0, 0], m.skinMat);
        this.addBox(chest, 0.15, 0.22, 0.22, [0, 0.48 + sailH * 0.88, zP], [0, 0, 0], m.accentMat);
      } else {
        this.addBox(chest, 0.18, isGiga ? 0.26 : 0.15, 0.24, [0, isGiga ? 0.62 : 0.56, zP], [0, 0, 0], m.accentMat);
      }
    }

    const n1 = this.makeBone(bones, 'neck_01', chest, [0, 0.14, 1.46], [-0.36, 0, 0]);
    this.addBox(n1, 0.66, 0.68, 0.56, [0, 0, 0.20], [0, 0, 0], m.skinMat);
    this.addBox(n1, 0.48, 0.20, 0.52, [0, -0.28, 0.20], [0, 0, 0], m.bellyMat);
    if (isAcro) {
      this.addBox(n1, 0.17, 0.44, 0.38, [0, 0.48, 0.20], [0, 0, 0], m.skinMat);
      this.addBox(n1, 0.14, 0.18, 0.34, [0, 0.72, 0.20], [0, 0, 0], m.accentMat);
    }

    const n2 = this.makeBone(bones, 'neck_02', n1, [0, 0.04, 0.38], [-0.12, 0, 0]);
    this.addBox(n2, 0.58, 0.60, 0.52, [0, 0, 0.18], [0, 0, 0], m.skinMat);
    this.addBox(n2, 0.62, 0.24, 0.18, [0, 0.14, 0.20], [0, 0, 0], m.secondaryMat);
    if (isAcro) {
      this.addBox(n2, 0.16, 0.34, 0.36, [0, 0.40, 0.18], [0, 0, 0], m.skinMat);
      this.addBox(n2, 0.13, 0.14, 0.32, [0, 0.58, 0.18], [0, 0, 0], m.accentMat);
    }

    const n3 = this.makeBone(bones, 'neck_03', n2, [0, 0.02, 0.36], [0.40, 0, 0]);
    this.addBox(n3, 0.54, 0.54, 0.46, [0, 0, 0.14], [0, 0, 0], m.skinMat);
    if (isAcro) {
      this.addBox(n3, 0.14, 0.22, 0.30, [0, 0.30, 0.14], [0, 0, 0], m.accentMat);
    }

    // Massive Tall Narrow Carnosaur Skull + Sculpted Brow Ridges + Shark-Blade Teeth!
    const head = this.makeBone(bones, 'head', n3, [0, 0.04, 0.30], [0.08, 0, 0]);
    this.addBox(head, 0.58, 0.64, 0.64, [0, 0.08, 0.26], [0, 0, 0], m.skinMat);
    for (const side of [-1, 1]) {
      this.addBox(head, 0.14, 0.34, 0.42, [side * 0.31, -0.06, 0.20], [0, 0, 0], m.secondaryMat);
      // Heavy sculpted rugose carnosaur brow ridges above eyes
      this.addBox(head, 0.16, 0.16, 0.44, [side * 0.24, 0.40, 0.38], [0.10, side * 0.08, -side * 0.12], m.accentMat);
    }
    this.addPixelEyes(head, 0.29, 0.20, 0.42, 0.095, m.eyeMat, m.accentMat, m.darkMat, species.id === 'carcharodontosaurus' || isAcro);
    // Tall laterally-compressed shark-toothed upper snout + nasal rugosities
    this.addBox(head, 0.40, 0.48, 0.94, [0, 0.04, 0.90], [0.06, 0, 0], m.skinMat);
    this.addBox(head, 0.24, 0.18, 0.82, [0, 0.30, 0.86], [0.08, 0, 0], m.accentMat);
    this.addBox(head, 0.34, 0.42, 0.24, [0, 0.00, 1.38], [0.12, 0, 0], m.skinMat);
    // Scaly extra-oral maxillary lips enclosing resting ziphodont shark-blade teeth
    for (const side of [-1, 1]) {
      this.addBox(head, 0.048, 0.085, 0.96, [side * 0.195, -0.20, 0.92], [0.06, 0, 0], m.skinMat);
    }
    this.addToothRow(head, 7, 0.135, -0.19, 0.46, 1.36, 0.036, 0.082, true, m.teethMat);

    const jaw = this.makeBone(bones, 'jaw', head, [0, -0.24, 0.22], [0.02, 0, 0]);
    this.addBox(jaw, 0.46, 0.20, 0.56, [0, -0.06, 0.24], [0, 0, 0], m.skinMat);
    this.addBox(jaw, 0.34, 0.19, 0.92, [0, -0.06, 0.74], [0, 0, 0], m.bellyMat);
    for (const side of [-1, 1]) {
      this.addBox(jaw, 0.042, 0.068, 0.88, [side * 0.165, 0.015, 0.74], [0, 0, 0], m.skinMat);
    }
    if (isGiga) {
      // Signature downward-jutting Giganotosaurus bony chin keel!
      this.addBox(jaw, 0.26, 0.18, 0.24, [0, -0.18, 1.06], [0.16, 0, 0], m.accentMat);
    }
    this.addToothRow(jaw, 6, 0.115, 0.03, 0.32, 1.12, 0.030, 0.068, false, m.teethMat);

    for (const side of [-1, 1] as const) {
      this.addTheropodArm(bones, chest, side, [side * 0.48, -0.22, 1.18], false, m.skinMat, m.accentMat, m.clawMat);
    }

    const hindDims: LegDims = {
      thighW: 0.38, thighH: 0.84, thighD: 0.54,
      shinW: 0.28, shinH: 0.64, shinD: 0.34,
      ankleW: 0.22, ankleH: 0.34, ankleD: 0.24,
      footW: 0.38, footH: 0.15, footD: 0.46,
      clawLen: 0.16,
    };
    for (const side of [-1, 1] as const) {
      this.addDigitigradeHindLeg(bones, pelvis, side, [side * 0.46, -0.04, -0.04], hindDims, m.skinMat, m.accentMat, m.clawMat);
    }

    const carnoTailGroups = this.addTailChain(
      bones,
      pelvis,
      [0, 0.12, -0.50],
      {
        baseW: 0.62,
        baseH: 0.66,
        segLengths: [0.84, 0.80, 0.74, 0.68, 0.64],
        pitches: [-0.06, 0.01, 0.03, 0.02, 0.0],
        taper: 0.16,
        dorsalRidge: true,
      },
      m.skinMat,
      m.bellyMat,
      m.secondaryMat,
      m.hornMat
    );
    if (isAcro) {
      // Acrocanthosaurus: high neural-spine ridge continuing onto anterior caudal segments tail_01 & tail_02
      for (let t = 0; t < 2; t++) {
        const tg = carnoTailGroups[t];
        if (!tg) continue;
        const sailH = t === 0 ? 0.46 : 0.28;
        const baseY = t === 0 ? 0.30 : 0.24;
        for (let s = 0; s < 2; s++) {
          this.addBox(tg, 0.15, sailH, 0.28, [0, baseY + sailH * 0.40, -0.22 - s * 0.38], [-0.06, 0, 0], m.skinMat);
          this.addBox(tg, 0.12, 0.16, 0.24, [0, baseY + sailH * 0.84, -0.22 - s * 0.38], [-0.06, 0, 0], m.accentMat);
        }
      }
    }
    void species;
  }

  // =========================================================================
  // ONCHOPRISTIS NUMIDUS (~5.0m Giant Barbed Sawfish · Kem Kem Channels)
  // Flat ray-like olive-grey & pale-belly chondrichthyan with long flattened
  // rostrum studded with jagged white pixel barbs along both edges!
  // =========================================================================
  private static buildSawfishRostrum(
    species: Species,
    root: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ): void {
    const pelvis = this.makeBone(bones, 'pelvis', root, [0, 0.36, -0.24], [0, 0, 0]);
    this.addBox(pelvis, 0.62, 0.30, 0.82, [0, 0.02, 0], [0, 0, 0], m.skinMat);
    this.addBox(pelvis, 0.56, 0.12, 0.78, [0, -0.14, 0], [0, 0, 0], m.bellyMat);
    // Pelvic fins
    for (const side of [-1, 1]) {
      this.addBox(pelvis, 0.34, 0.05, 0.36, [side * 0.38, -0.10, -0.08], [0, -side * 0.34, -side * 0.1], m.secondaryMat);
    }
    // Rear dorsal fin
    this.addBox(pelvis, 0.06, 0.38, 0.32, [0, 0.30, -0.08], [-0.28, 0, 0], m.secondaryMat);

    const chest = this.makeBone(bones, 'chest', pelvis, [0, 0, 0.42], [0, 0, 0]);
    this.addBox(chest, 0.84, 0.32, 0.92, [0, 0.02, 0.42], [0, 0, 0], m.skinMat);
    this.addBox(chest, 0.76, 0.13, 0.88, [0, -0.14, 0.42], [0, 0, 0], m.bellyMat);
    // Tall first dorsal fin
    this.addBox(chest, 0.07, 0.46, 0.38, [0, 0.34, 0.22], [-0.30, 0, 0], m.secondaryMat);
    // Broad ray-like pectoral wings!
    for (const side of [-1, 1] as const) {
      const pec = this.makeBone(bones, `pectoral_${side < 0 ? 'L' : 'R'}`, chest, [side * 0.40, -0.08, 0.46], [0, -side * 0.30, -side * 0.06]);
      this.addBox(pec, 0.72, 0.06, 0.54, [side * 0.34, 0, -0.06], [0, 0, 0], m.skinMat);
      this.addBox(pec, 0.42, 0.04, 0.34, [side * 0.58, 0, -0.18], [0, -side * 0.24, 0], m.secondaryMat);
    }

    // Flattened ray skull + ICONIC LONG BARBED SAW-ROSTRUM!
    const head = this.makeBone(bones, 'head', chest, [0, 0.0, 0.88], [0, 0, 0]);
    this.addBox(head, 0.68, 0.24, 0.52, [0, 0.02, 0.24], [0, 0, 0], m.skinMat);
    this.addBox(head, 0.62, 0.10, 0.48, [0, -0.10, 0.24], [0, 0, 0], m.bellyMat);
    this.addPixelEyes(head, 0.25, 0.13, 0.30, 0.075, m.eyeMat, m.secondaryMat, m.darkMat);

    // Long flattened sawfish rostrum extending forward
    this.addBox(head, 0.22, 0.08, 1.56, [0, -0.01, 1.24], [0, 0, 0], m.skinMat);
    this.addBox(head, 0.14, 0.09, 1.48, [0, 0.01, 1.22], [0, 0, 0], m.secondaryMat);
    this.addBox(head, 0.16, 0.06, 0.16, [0, -0.01, 2.04], [0, 0, 0], m.secondaryMat);
    // 11 pairs of jagged white pixel barbs jutting cleanly from both sides of the rostrum!
    for (let i = 0; i < 11; i++) {
      const bz = 0.62 + i * 0.125;
      const barbLen = 0.13 - Math.abs(i - 5) * 0.008;
      for (const side of [-1, 1]) {
        this.addBox(head, barbLen, 0.026, 0.036, [side * (0.11 + barbLen * 0.42), -0.01, bz], [0, -side * 0.16, 0], m.teethMat);
      }
    }

    const jaw = this.makeBone(bones, 'jaw', head, [0, -0.11, 0.18], [0, 0, 0]);
    this.addBox(jaw, 0.42, 0.06, 0.28, [0, -0.02, 0.14], [0, 0, 0], m.bellyMat);

    // Shark-like tapering tail + strong upper caudal lobe (tail_01..tail_05)
    const tGroups = this.addTailChain(
      bones,
      pelvis,
      [0, 0, -0.40],
      {
        baseW: 0.42,
        baseH: 0.32,
        segLengths: [0.46, 0.44, 0.42, 0.38, 0.46],
        pitches: [0, 0, 0, 0.04, 0.10],
        taper: 0.18,
      },
      m.skinMat,
      m.bellyMat,
      m.secondaryMat,
      m.hornMat
    );
    this.addBox(tGroups[4], 0.06, 0.56, 0.42, [0, 0.22, -0.28], [-0.46, 0, 0], m.secondaryMat);
    this.addBox(tGroups[4], 0.05, 0.26, 0.28, [0, -0.14, -0.18], [0.48, 0, 0], m.secondaryMat);
    void species;
  }

  // =========================================================================
  // REBBACHISAURUS GARASBAE (~18m High-Spined Sauropod · Kem Kem Galleries)
  // Sandy-brown & dark-spotted African sauropod with distinct high-spined
  // ridged back/shoulder arch and long sweeping tail!
  // =========================================================================
  private static buildRebbachisaurArch(
    species: Species,
    root: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ): void {
    const pelvis = this.makeBone(bones, 'pelvis', root, [0, 2.28, -0.35], [0.02, 0, 0]);
    this.addBox(pelvis, 1.50, 1.38, 1.75, [0, 0.14, 0], [0, 0, 0], m.skinMat);
    this.addBox(pelvis, 1.30, 0.38, 1.66, [0, -0.52, 0], [0, 0, 0], m.bellyMat);
    // Dark African sauropod spots along hips
    this.addBox(pelvis, 1.54, 0.36, 0.36, [0, 0.34, -0.38], [0, 0, 0], m.secondaryMat);
    this.addBox(pelvis, 1.54, 0.36, 0.36, [0, 0.38, 0.36], [0, 0, 0], m.secondaryMat);
    // Posterior slope of the tall dorsal spine arch
    this.addBox(pelvis, 0.18, 0.68, 0.52, [0, 1.02, 0.38], [0, 0, 0], m.accentMat);
    this.addBox(pelvis, 0.16, 0.44, 0.46, [0, 0.88, -0.22], [0, 0, 0], m.secondaryMat);

    const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.06, 0.84], [0.02, 0, 0]);
    this.addBox(chest, 1.64, 1.54, 1.78, [0, 0.16, 0.84], [0, 0, 0], m.skinMat);
    this.addBox(chest, 1.40, 0.42, 1.68, [0, -0.54, 0.84], [0, 0, 0], m.bellyMat);
    this.addBox(chest, 1.68, 0.42, 0.44, [0, 0.38, 0.54], [0, 0, 0], m.secondaryMat);
    this.addBox(chest, 1.68, 0.42, 0.44, [0, 0.40, 1.24], [0, 0, 0], m.secondaryMat);

    // SIGNATURE HIGH-SPINED REBBACHISAURUS DORSAL SHOULDER ARCH!
    const archSegments = [
      { z: 0.18, h: 0.88, mat: m.accentMat },
      { z: 0.54, h: 1.12, mat: m.secondaryMat },
      { z: 0.90, h: 1.18, mat: m.accentMat },
      { z: 1.26, h: 0.98, mat: m.secondaryMat },
      { z: 1.58, h: 0.68, mat: m.accentMat },
    ];
    for (const a of archSegments) {
      this.addBox(chest, 0.18, a.h, 0.38, [0, 0.86 + a.h * 0.5, a.z], [0, 0, 0], a.mat);
    }

    // 4-segment sweeping browser neck
    const neckSpecs = [
      { name: 'neck_01', pos: [0, 0.34, 1.68] as [number, number, number], rotX: -0.28, w: 0.82, h: 0.88, len: 1.55 },
      { name: 'neck_02', pos: [0, 0.02, 1.48] as [number, number, number], rotX: -0.10, w: 0.64, h: 0.70, len: 1.50 },
      { name: 'neck_03', pos: [0, 0.02, 1.44] as [number, number, number], rotX: 0.02, w: 0.50, h: 0.54, len: 1.40 },
      { name: 'neck_04', pos: [0, 0.02, 1.34] as [number, number, number], rotX: 0.16, w: 0.38, h: 0.42, len: 1.25 },
    ];
    let prevNeck = chest;
    for (let i = 0; i < neckSpecs.length; i++) {
      const ns = neckSpecs[i];
      const nBone = this.makeBone(bones, ns.name, prevNeck, ns.pos, [ns.rotX, 0, 0]);
      this.addBox(nBone, ns.w, ns.h, ns.len, [0, 0, ns.len * 0.5], [0, 0, 0], m.skinMat);
      this.addBox(nBone, ns.w * 0.78, ns.h * 0.26, ns.len * 0.94, [0, -ns.h * 0.40, ns.len * 0.5], [0, 0, 0], m.bellyMat);
      this.addBox(nBone, 0.14, 0.20, ns.len * 0.75, [0, ns.h * 0.52, ns.len * 0.5], [0, 0, 0], m.accentMat);
      prevNeck = nBone;
    }

    // Broad blunt paddle-toothed diplodocoid skull
    const head = this.makeBone(bones, 'head', prevNeck, [0, 0.04, 1.20], [0.28, 0, 0]);
    this.addBox(head, 0.40, 0.34, 0.46, [0, 0.04, 0.20], [0, 0, 0], m.skinMat);
    this.addBox(head, 0.36, 0.22, 0.46, [0, -0.02, 0.56], [0.14, 0, 0], m.accentMat);
    this.addPixelEyes(head, 0.20, 0.11, 0.28, 0.062, m.eyeMat, m.darkMat, m.darkMat);
    const jaw = this.makeBone(bones, 'jaw', head, [0, -0.12, 0.18], [0, 0, 0]);
    this.addBox(jaw, 0.34, 0.12, 0.62, [0, -0.04, 0.32], [0, 0, 0], m.bellyMat);

    // 4 columnar sauropod legs
    for (const side of [-1, 1] as const) {
      const suf = side < 0 ? 'L' : 'R';
      const fl = this.makeBone(bones, `leg_fore_${suf}`, chest, [side * 0.80, -0.32, 1.16], [0, 0, 0]);
      this.addBox(fl, 0.54, 1.14, 0.58, [0, -0.54, 0], [0, 0, 0], m.skinMat);
      this.addBox(fl, 0.46, 0.96, 0.50, [0, -1.50, 0.04], [0, 0, 0], m.secondaryMat);
      this.addBox(fl, 0.58, 0.24, 0.62, [0, -2.02, 0.06], [0, 0, 0], m.accentMat);

      const hl = this.makeBone(bones, `leg_hind_${suf}`, pelvis, [side * 0.80, -0.26, -0.36], [0, 0, 0]);
      this.addBox(hl, 0.60, 1.18, 0.68, [0, -0.54, 0], [0, 0, 0], m.skinMat);
      this.addBox(hl, 0.48, 0.98, 0.54, [0, -1.54, -0.04], [0, 0, 0], m.secondaryMat);
      this.addBox(hl, 0.62, 0.26, 0.68, [0, -2.06, 0.06], [0, 0, 0], m.accentMat);
    }

    // Long sweeping 5-segment tail
    this.addTailChain(
      bones,
      pelvis,
      [0, 0.10, -0.84],
      {
        baseW: 0.94,
        baseH: 0.96,
        segLengths: [1.35, 1.38, 1.34, 1.28, 1.22],
        pitches: [-0.04, 0.0, 0.02, 0.02, 0.01],
        taper: 0.13,
        dorsalRidge: true,
      },
      m.skinMat,
      m.bellyMat,
      m.secondaryMat,
      m.accentMat
    );
    void species;
  }

  private static addTheropodArm(
    bones: Map<string, RigNode>,
    chest: THREE.Group,
    side: -1 | 1,
    pos: [number, number, number],
    twoFingers: boolean,
    skinMat: THREE.Material,
    accentMat: THREE.Material,
    clawMat: THREE.Material
  ): void {
    const suffix = side < 0 ? 'L' : 'R';
    const arm = this.makeBone(bones, `arm_${suffix}`, chest, pos, [0.42, 0, side * 0.08]);
    const hLen = twoFingers ? 0.30 : 0.44;
    const fLen = twoFingers ? 0.26 : 0.40;
    this.addBox(arm, 0.16, 0.17, 0.17, [-side * 0.04, -0.02, 0], [0, 0, 0], skinMat);
    this.addBox(arm, 0.14, hLen, 0.15, [0, -hLen * 0.46, 0], [0, 0, 0], skinMat);
    this.addBox(arm, 0.15, 0.12, 0.16, [0, -hLen * 0.22, 0], [0, 0, 0], accentMat);

    const forearm = new THREE.Group();
    forearm.position.set(0, -hLen * 0.88, 0);
    forearm.rotation.x = -0.88;
    arm.add(forearm);
    this.addBox(forearm, 0.11, fLen, 0.12, [0, -fLen * 0.45, 0], [0, 0, 0], skinMat);

    const fingerCount = twoFingers ? 2 : 3;
    for (let f = 0; f < fingerCount; f++) {
      const fx = (f - (fingerCount - 1) / 2) * 0.07;
      this.addBox(forearm, 0.045, 0.13, 0.055, [fx, -fLen - 0.04, 0.02], [0.22, 0, 0], skinMat);
      this.addBox(forearm, 0.036, 0.16, 0.045, [fx, -fLen - 0.14, 0.08], [0.72, 0, 0], clawMat);
    }
  }

  // =========================================================================
  // AEGISUCHUS WITMERI (~11m "Shieldcroc" · Kem Kem Escarpment)
  // Strict BoxGeometry ONLY: Massive wide ultra-flat olive-charcoal skull (~2.2m),
  // raised circular/octagonal stepped parietal "shield boss", U-shaped fish-trap jaws,
  // heavy dorsal osteoderms & huge paddle tail.
  // =========================================================================
  private static buildShieldcroc(
    species: Species,
    parent: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ): void {
    const shieldBossMat = AssetCache.getShieldBossMaterial();
    const pelvis = this.makeBone(bones, 'pelvis', parent, [0, 0.52, 0], [0, 0, 0]);
    // Broad flat olive-charcoal armored torso
    this.addBox(pelvis, 1.50, 0.56, 1.88, [0, 0.08, 0], [0, 0, 0], m.skinMat);
    this.addBox(pelvis, 1.34, 0.22, 1.78, [0, -0.22, 0], [0, 0, 0], m.bellyMat);
    for (let rz = -0.70; rz <= 0.70; rz += 0.35) {
      for (const ox of [-0.48, -0.17, 0.17, 0.48]) {
        this.addBox(pelvis, 0.20, 0.13, 0.26, [ox, 0.39, rz], [0, 0, 0], m.secondaryMat);
      }
    }

    const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.02, 0.90], [0, 0, 0]);
    this.addBox(chest, 1.56, 0.58, 1.48, [0, 0.06, 0.64], [0, 0, 0], m.skinMat);
    this.addBox(chest, 1.38, 0.22, 1.40, [0, -0.24, 0.64], [0, 0, 0], m.bellyMat);
    for (let rz = 0.12; rz <= 1.14; rz += 0.34) {
      for (const ox of [-0.50, -0.18, 0.18, 0.50]) {
        this.addBox(chest, 0.20, 0.14, 0.26, [ox, 0.39, rz], [0, 0, 0], m.secondaryMat);
      }
    }

    const neck1 = this.makeBone(bones, 'neck_01', chest, [0, 0.06, 1.34], [0, 0, 0]);
    this.addBox(neck1, 1.24, 0.44, 0.72, [0, 0.03, 0.30], [0, 0, 0], m.skinMat);
    this.addBox(neck1, 1.10, 0.16, 0.68, [0, -0.18, 0.30], [0, 0, 0], m.bellyMat);
    for (const ox of [-0.34, 0, 0.34]) {
      this.addBox(neck1, 0.22, 0.13, 0.28, [ox, 0.30, 0.28], [0, 0, 0], m.secondaryMat);
    }

    // MASSIVE ~2.2m WIDE ULTRA-FLAT SHIELD-BOSS HEAD
    const head = this.makeBone(bones, 'head', neck1, [0, 0.08, 0.64], [0, 0, 0]);
    // Ultra-wide flat cranium table (nearly 1.38m wide!)
    this.addBox(head, 1.38, 0.26, 0.88, [0, 0.04, 0.36], [0, 0, 0], m.skinMat);
    this.addBox(head, 1.26, 0.18, 0.42, [0, 0.08, 0.18], [0, 0, 0], m.secondaryMat);

    // SIGNATURE RAISED CIRCULAR / OCTAGONAL TEXTURED PARIETAL "SHIELD BOSS" ON CROWN (BoxGeometry layers!)
    this.addBox(head, 0.72, 0.14, 0.72, [0, 0.21, 0.30], [0, 0, 0], shieldBossMat);
    this.addBox(head, 0.68, 0.13, 0.68, [0, 0.215, 0.30], [0, Math.PI * 0.25, 0], shieldBossMat);
    this.addBox(head, 0.48, 0.12, 0.48, [0, 0.28, 0.30], [0, 0.38, 0], shieldBossMat);
    this.addBox(head, 0.26, 0.08, 0.26, [0, 0.34, 0.30], [0, 0, 0], m.accentMat);

    // Raised periscopic orbital ridges + glowing amber eyes forward of the shield boss
    for (const side of [-1, 1]) {
      this.addBox(head, 0.22, 0.15, 0.24, [side * 0.42, 0.22, 0.64], [0, 0, 0], m.accentMat);
    }
    this.addPixelEyes(head, 0.46, 0.24, 0.70, 0.095, m.eyeMat, m.darkMat, m.darkMat);

    // Broad ultra-flat U-shaped fish-trap snout + terminal nostrils
    this.addBox(head, 1.12, 0.18, 1.12, [0, 0.01, 1.24], [0, 0, 0], m.skinMat);
    this.addBox(head, 1.00, 0.15, 0.56, [0, 0.00, 1.94], [0, 0, 0], m.skinMat);
    this.addBox(head, 0.84, 0.13, 0.26, [0, -0.01, 2.22], [0, 0, 0], m.secondaryMat);
    this.addBox(head, 0.15, 0.07, 0.16, [-0.18, 0.11, 2.16], [0, 0, 0], m.darkMat);
    this.addBox(head, 0.15, 0.07, 0.16, [0.18, 0.11, 2.16], [0, 0, 0], m.darkMat);
    // Dense fish-trap conical white teeth along broad U-shaped upper rim
    this.addToothRow(head, 10, 0.48, -0.09, 0.80, 2.16, 0.044, 0.11, true, m.teethMat);

    // Hinged broad U-shaped lower mandible + fish-trap teeth
    const jaw = this.makeBone(bones, 'jaw', head, [0, -0.08, 0.30], [0, 0, 0]);
    this.addBox(jaw, 1.06, 0.14, 1.56, [0, -0.06, 0.86], [0, 0, 0], m.skinMat);
    this.addBox(jaw, 0.86, 0.12, 0.44, [0, -0.06, 1.78], [0, 0, 0], m.skinMat);
    this.addBox(jaw, 0.96, 0.10, 1.80, [0, -0.12, 0.94], [0, 0, 0], m.bellyMat);
    this.addToothRow(jaw, 9, 0.44, 0.02, 0.54, 1.84, 0.040, 0.09, false, m.teethMat);

    // Sprawling heavy muscular crocodilian limbs with webbed 4-toed claws
    for (const side of [-1, 1] as const) {
      const suf = side < 0 ? 'L' : 'R';
      const fl = this.makeBone(bones, `leg_fore_${suf}`, chest, [side * 0.78, -0.08, 0.88], [0, 0, -side * 0.24]);
      this.addBox(fl, 0.36, 0.42, 0.36, [side * 0.12, -0.18, 0], [0, 0, 0], m.skinMat);
      this.addBox(fl, 0.44, 0.13, 0.54, [side * 0.16, -0.40, 0.14], [0, side * 0.15, 0], m.secondaryMat);
      for (const c of [-0.14, 0, 0.14]) {
        this.addBox(fl, 0.06, 0.06, 0.14, [side * 0.16 + c, -0.42, 0.42], [0, 0, 0], m.clawMat);
      }

      const hl = this.makeBone(bones, `leg_hind_${suf}`, pelvis, [side * 0.76, -0.08, -0.46], [0, 0, -side * 0.22]);
      this.addBox(hl, 0.40, 0.46, 0.44, [side * 0.14, -0.20, 0], [0, 0, 0], m.skinMat);
      this.addBox(hl, 0.50, 0.13, 0.62, [side * 0.18, -0.42, 0.12], [0, side * 0.15, 0], m.secondaryMat);
      for (const c of [-0.16, 0, 0.16]) {
        this.addBox(hl, 0.065, 0.06, 0.15, [side * 0.18 + c, -0.44, 0.44], [0, 0, 0], m.clawMat);
      }
    }

    // Long heavy laterally-flattened crocodilian paddle tail (5 segments)
    let prev = pelvis;
    const tailSpecs = [
      { name: 'tail_01', zOff: -0.92, w: 0.96, h: 0.54, len: 1.08, scuteH: 0.22 },
      { name: 'tail_02', zOff: -1.04, w: 0.70, h: 0.50, len: 1.06, scuteH: 0.26 },
      { name: 'tail_03', zOff: -1.02, w: 0.46, h: 0.48, len: 1.02, scuteH: 0.30 },
      { name: 'tail_04', zOff: -0.98, w: 0.28, h: 0.42, len: 0.96, scuteH: 0.28 },
      { name: 'tail_05', zOff: -0.90, w: 0.16, h: 0.34, len: 0.86, scuteH: 0.20 },
    ];
    for (let i = 0; i < tailSpecs.length; i++) {
      const s = tailSpecs[i];
      const t = this.makeBone(bones, s.name, prev, [0, i === 0 ? 0.02 : 0, s.zOff], [0, 0, 0]);
      this.addBox(t, s.w, s.h, s.len, [0, 0, -s.len * 0.5], [0, 0, 0], i % 2 === 0 ? m.skinMat : m.secondaryMat);
      this.addBox(t, s.w * 0.84, s.h * 0.26, s.len * 0.96, [0, -s.h * 0.42, -s.len * 0.5], [0, 0, 0], m.bellyMat);
      this.addBox(t, 0.12, s.scuteH, s.len * 0.85, [0, s.h * 0.5 + s.scuteH * 0.38, -s.len * 0.5], [0, 0, 0], m.secondaryMat);
      prev = t;
    }
    void species;
  }

  // =========================================================================
  // MAGNAMANUS SORIAENSIS (~9.5m Giant Iguanodontian · Golmayo Basin, Spain)
  // Robust forest-green & ochre rig featuring visibly OVERSIZED muscular
  // forelimbs ("Great Hand") and heavy conical thumb-spikes!
  // =========================================================================
  private static buildIguanodontian(
    species: Species,
    root: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ): void {
    const pelvis = this.makeBone(bones, 'pelvis', root, [0, 1.82, -0.34], [0.06, 0, 0]);
    this.addBox(pelvis, 1.18, 1.18, 1.24, [0, 0.06, 0], [0, 0, 0], m.skinMat);
    this.addBox(pelvis, 0.90, 0.30, 1.10, [0, -0.52, 0.02], [0.04, 0, 0], m.bellyMat);
    this.addBox(pelvis, 0.28, 0.24, 1.04, [0, 0.68, 0], [0, 0, 0], m.accentMat);

    const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.04, 0.60], [0.10, 0, 0]);
    this.addBox(chest, 1.16, 1.18, 0.64, [0, 0.0, 0.20], [-0.04, 0, 0], m.skinMat);
    this.addBox(chest, 1.32, 1.32, 1.18, [0, -0.04, 0.90], [0.08, 0, 0], m.skinMat);
    this.addBox(chest, 0.98, 0.32, 1.10, [0, -0.66, 0.88], [0.06, 0, 0], m.bellyMat);
    // Broad heavily muscled shoulder girdle to support Magnamanus's oversized forelimbs
    this.addBox(chest, 1.40, 1.06, 0.72, [0, -0.10, 1.46], [0.16, 0, 0], m.skinMat);
    for (let i = 0; i < 5; i++) {
      this.addBox(chest, 0.22, 0.22, 0.28, [0, 0.58 - i * 0.04, 0.24 + i * 0.32], [0.08, 0, 0], m.accentMat);
    }

    // Thick 3-segment iguanodontian neck
    const n1 = this.makeBone(bones, 'neck_01', chest, [0, 0.04, 1.66], [-0.42, 0, 0]);
    this.addBox(n1, 0.70, 0.74, 0.60, [0, 0, 0.22], [0, 0, 0], m.skinMat);
    this.addBox(n1, 0.54, 0.20, 0.54, [0, -0.32, 0.22], [0, 0, 0], m.bellyMat);

    const n2 = this.makeBone(bones, 'neck_02', n1, [0, 0.02, 0.44], [-0.18, 0, 0]);
    this.addBox(n2, 0.58, 0.62, 0.54, [0, 0, 0.20], [0, 0, 0], m.skinMat);

    const n3 = this.makeBone(bones, 'neck_03', n2, [0, 0.02, 0.40], [0.46, 0, 0]);
    this.addBox(n3, 0.50, 0.52, 0.46, [0, 0, 0.16], [0, 0, 0], m.skinMat);

    // Tall blocky iguanodontian head with ridged brow & shearing keratin beak
    const isChoyrodon = species.id === 'choyrodon_barsboldi';
    const isBolong = species.id === 'bolong_yixianensis';
    const head = this.makeBone(bones, 'head', n3, [0, 0.04, 0.30], [0.10, 0, 0]);
    this.addBox(head, isBolong ? 0.44 : 0.52, isBolong ? 0.44 : 0.52, 0.62, [0, 0.04, 0.24], [0, 0, 0], m.skinMat);
    this.addBox(head, isChoyrodon ? 0.50 : isBolong ? 0.34 : 0.40, 0.38, 0.62, [0, -0.02, 0.76], [0.18, 0, 0], m.skinMat);
    this.addBox(head, isChoyrodon ? 0.54 : isBolong ? 0.32 : 0.38, 0.24, 0.32, [0, -0.14, 1.12], [0.18, 0, 0], m.beakMat);
    this.addBox(head, 0.28, 0.16, 0.54, [0, 0.16, 0.64], [0.16, 0, 0], m.accentMat);
    if (species.id === 'muttaburrasaurus') {
      // MUTTABURRASAURUS LANGDONI: Iconic inflated hollow resonant nasal chamber dome atop the snout!
      this.addBox(head, 0.34, 0.30, 0.44, [0, 0.24, 0.78], [0.14, 0, 0], m.plateCrestMat);
      this.addBox(head, 0.26, 0.16, 0.32, [0, 0.38, 0.76], [0.10, 0, 0], m.accentMat);
    }
    this.addPixelEyes(head, isBolong ? 0.22 : 0.26, 0.14, 0.38, 0.11, m.eyeMat, m.accentMat, m.darkMat);

    const jaw = this.makeBone(bones, 'jaw', head, [0, -0.20, 0.26], [0, 0, 0]);
    this.addBox(jaw, isChoyrodon ? 0.48 : isBolong ? 0.34 : 0.40, isChoyrodon ? 0.24 : 0.20, 0.68, [0, -0.05, 0.34], [0, 0, 0], m.bellyMat);
    this.addBox(jaw, isChoyrodon ? 0.52 : isBolong ? 0.30 : 0.34, isChoyrodon ? 0.22 : 0.16, 0.30, [0, isChoyrodon ? -0.09 : -0.06, 0.82], [0, 0, 0], m.beakMat);
    if (isChoyrodon || isBolong) {
      // Olive/jade flank stripes along ribcage
      for (const side of [-1, 1]) {
        for (let st = 0; st < 3; st++) {
          this.addBox(chest, 0.08, 0.56, 0.18, [side * 0.68, 0.06, 0.46 + st * 0.42], [0.06, 0, 0], m.secondaryMat);
        }
      }
    }

    // Pillar-strong hind legs
    const hindDims: LegDims = {
      thighW: 0.44, thighH: 0.92, thighD: 0.64,
      shinW: 0.29, shinH: 0.78, shinD: 0.36,
      ankleW: 0.22, ankleH: 0.48, ankleD: 0.25,
      footW: 0.48, footH: 0.18, footD: 0.54,
      clawLen: 0.15,
    };
    for (const side of [-1, 1] as const) {
      const suf = side < 0 ? 'L' : 'R';
      this.addDigitigradeHindLeg(bones, pelvis, side, [side * 0.54, -0.06, -0.04], hindDims, m.skinMat, m.accentMat, m.clawMat, 'thigh');

      // SIGNATURE VISIBLY OVERSIZED MUSCULAR FORELIMBS ("Great Hand") + HEAVY CONICAL THUMB-SPIKES!
      const fore = this.makeBone(bones, `leg_fore_${suf}`, chest, [side * 0.64, -0.16, 1.40], [-0.22, 0, side * 0.04]);
      // Heavy deltoid & muscular bicep cuboid
      this.addBox(fore, 0.42, 0.48, 0.46, [-side * 0.12, -0.14, 0], [0, 0, 0], m.accentMat);
      this.addBox(fore, 0.38, 0.88, 0.40, [0, -0.44, 0], [0, 0, 0], m.skinMat);

      const forearm = new THREE.Group();
      forearm.position.set(0, -0.82, 0.02);
      forearm.rotation.x = 0.26;
      fore.add(forearm);
      // Thick powerful ulna/radius forearm
      this.addBox(forearm, 0.32, 0.84, 0.34, [0, -0.40, 0], [0, 0, 0], m.skinMat);
      this.addBox(forearm, 0.34, 0.24, 0.36, [0, -0.22, 0], [0, 0, 0], m.accentMat);

      // Broad "Great Hand" weight-bearing hoof pad + central digits
      const hand = new THREE.Group();
      hand.position.set(0, -0.82, 0.06);
      hand.rotation.x = -0.04;
      forearm.add(hand);
      this.addBox(hand, 0.42, 0.20, 0.40, [0, -0.08, 0.04], [0, 0, 0], m.skinMat);
      for (const tx of [-0.12, 0, 0.12]) {
        this.addBox(hand, 0.11, 0.14, 0.22, [tx, -0.10, 0.22], [0.12, 0, 0], m.clawMat);
      }

      // ICONIC HEAVY CONICAL THUMB-SPIKE (3 stepped overlapping horn cuboids projecting inward & forward!)
      this.addSteppedHorn(
        hand,
        0.54,
        0.16,
        [-side * 0.20, -0.02, 0.14],
        [0.18, -side * 0.62, side * 0.42],
        0.04,
        m.hornMat,
        3
      );
    }

    this.addTailChain(
      bones,
      pelvis,
      [0, 0.10, -0.58],
      {
        baseW: 0.72,
        baseH: 0.98,
        segLengths: [0.94, 0.90, 0.86, 0.80, 0.74],
        pitches: [-0.04, 0.01, 0.02, 0.02, 0.01],
        taper: 0.18,
        dorsalRidge: true,
      },
      m.skinMat,
      m.bellyMat,
      m.accentMat,
      m.hornMat
    );
    void species;
  }

  // =========================================================================
  // AEGYPTONYCTERIS KNIGHTAE (~0.56m Wingspan Giant Eocene Bat · Fayum Coast)
  // Strict BoxGeometry ONLY: Dark espresso-brown pixel fur, broad triangular
  // leathery wing-membrane plates, large forward ears & sharp omnivorous snout!
  // =========================================================================
  private static buildEoceneBat(
    _species: Species,
    root: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ): void {
    const membraneMat = AssetCache.getBatWingMembraneMaterial();

    // Compact dark espresso-brown fuzzy bat torso
    const pelvis = this.makeBone(bones, 'pelvis', root, [0, 0.44, -0.06], [-0.10, 0, 0]);
    this.addBox(pelvis, 0.22, 0.20, 0.24, [0, 0, 0], [0, 0, 0], m.skinMat);
    this.addBox(pelvis, 0.16, 0.08, 0.20, [0, -0.08, 0.01], [0, 0, 0], m.bellyMat);

    const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.04, 0.11], [0.06, 0, 0]);
    this.addBox(chest, 0.28, 0.26, 0.34, [0, 0.02, 0.15], [0, 0, 0], m.skinMat);
    // Broad shoulder mantle & keeled flight sternum
    this.addBox(chest, 0.32, 0.24, 0.20, [0, 0.04, 0.26], [0.08, 0, 0], m.skinMat);
    this.addBox(chest, 0.20, 0.12, 0.30, [0, -0.10, 0.15], [0.04, 0, 0], m.bellyMat);

    const neck1 = this.makeBone(bones, 'neck_01', chest, [0, 0.06, 0.34], [-0.14, 0, 0]);
    this.addBox(neck1, 0.16, 0.16, 0.14, [0, 0, 0.05], [0, 0, 0], m.skinMat);

    // Broad bat head with LARGE FORWARD EARS & sharp omnivorous snout
    const head = this.makeBone(bones, 'head', neck1, [0, 0.03, 0.11], [0.08, 0, 0]);
    this.addBox(head, 0.20, 0.19, 0.22, [0, 0.02, 0.09], [0, 0, 0], m.skinMat);
    // Sharp omnivorous snout + dark nostrils
    this.addBox(head, 0.13, 0.11, 0.16, [0, -0.01, 0.24], [0.08, 0, 0], m.skinMat);
    this.addBox(head, 0.08, 0.06, 0.07, [0, -0.01, 0.32], [0.10, 0, 0], m.darkMat);
    this.addToothRow(head, 3, 0.042, -0.05, 0.18, 0.29, 0.015, 0.032, true, m.teethMat);

    // Large forward-cupped Eocene bat ears (`ear_L`, `ear_R` animated during perch scan!)
    for (const side of [-1, 1] as const) {
      const suf = side < 0 ? 'L' : 'R';
      const ear = this.makeBone(bones, `ear_${suf}`, head, [side * 0.088, 0.10, 0.08], [0.22, side * 0.22, -side * 0.24]);
      this.addBox(ear, 0.085, 0.19, 0.042, [0, 0.08, 0], [0, 0, 0], m.skinMat);
      this.addBox(ear, 0.055, 0.15, 0.024, [0, 0.07, 0.014], [0, 0, 0], m.bellyMat);
      this.addBox(ear, 0.045, 0.06, 0.032, [0, 0.18, 0], [0, 0, 0], m.darkMat);
    }
    this.addPixelEyes(head, 0.095, 0.035, 0.15, 0.058, m.eyeMat, m.darkMat, m.darkMat);

    const jaw = this.makeBone(bones, 'jaw', head, [0, -0.05, 0.10], [0, 0, 0]);
    this.addBox(jaw, 0.11, 0.05, 0.19, [0, -0.015, 0.10], [0, 0, 0], m.bellyMat);

    // Broad triangular leathery bat wings with wing-thumb hook claws & scalloped patagium plates
    for (const side of [-1, 1] as const) {
      const suffix = side < 0 ? 'L' : 'R';
      const wInner = 0.26;
      const wMid = 0.30;
      const wTip = 0.28;

      const wing = this.makeBone(bones, `wing_${suffix}`, chest, [side * 0.15, 0.06, 0.24], [0, -side * 0.10, side * 0.06]);
      this.addBox(wing, wInner, 0.055, 0.060, [side * wInner * 0.5, 0, 0], [0, 0, 0], m.skinMat);
      // Inner triangular leathery patagium plate anchoring to torso flank
      this.addBox(wing, wInner * 1.05, 0.018, 0.32, [side * wInner * 0.45, -0.01, -0.17], [0, side * 0.14, 0], membraneMat);
      this.addBox(wing, wInner * 0.85, 0.016, 0.22, [side * wInner * 0.36, -0.01, -0.36], [0, side * 0.26, 0], membraneMat);

      const wingMid = this.makeBone(bones, `wing_mid_${suffix}`, wing, [side * wInner, 0, 0], [0, side * 0.12, -side * 0.04]);
      this.addBox(wingMid, wMid, 0.048, 0.052, [side * wMid * 0.5, 0, 0], [0, 0, 0], m.skinMat);
      this.addBox(wingMid, wMid * 1.02, 0.016, 0.30, [side * wMid * 0.50, -0.01, -0.16], [0, side * 0.08, 0], membraneMat);
      this.addBox(wingMid, wMid * 0.88, 0.014, 0.18, [side * wMid * 0.44, -0.01, -0.34], [0, side * 0.20, 0], membraneMat);
      // Wing-thumb claw hook projecting forward from wrist
      this.addBox(wingMid, 0.025, 0.030, 0.085, [side * (wMid - 0.02), 0.01, 0.05], [-0.18, -side * 0.15, 0], m.clawMat);

      const wingTip = this.makeBone(bones, `wing_tip_${suffix}`, wingMid, [side * wMid, 0, 0], [0, -side * 0.22, -side * 0.04]);
      this.addBox(wingTip, wTip, 0.034, 0.040, [side * wTip * 0.5, 0, 0], [0, 0, 0], m.darkMat);
      // Tapered triangular outer wingtip membrane plates
      this.addBox(wingTip, wTip * 0.94, 0.014, 0.24, [side * wTip * 0.44, -0.008, -0.13], [0, side * 0.22, 0], membraneMat);
      this.addBox(wingTip, wTip * 0.56, 0.012, 0.13, [side * wTip * 0.72, -0.006, -0.07], [0, side * 0.34, 0], membraneMat);
    }

    // Hind legs & gripping claws + short tail uropatagium flap
    const legDims: LegDims = {
      thighW: 0.075, thighH: 0.16, thighD: 0.08,
      shinW: 0.055, shinH: 0.18, shinD: 0.06,
      ankleW: 0.042, ankleH: 0.09, ankleD: 0.048,
      footW: 0.10, footH: 0.032, footD: 0.13,
      clawLen: 0.045,
    };
    for (const side of [-1, 1] as const) {
      this.addDigitigradeHindLeg(bones, pelvis, side, [side * 0.10, -0.04, -0.02], legDims, m.skinMat, m.darkMat, m.clawMat, 'thigh');
    }
    const tail1 = this.makeBone(bones, 'tail_01', pelvis, [0, 0.0, -0.12], [0.06, 0, 0]);
    this.addBox(tail1, 0.045, 0.040, 0.18, [0, 0, -0.08], [0, 0, 0], m.darkMat);
    this.addBox(tail1, 0.20, 0.014, 0.14, [0, -0.005, -0.08], [0, 0, 0], membraneMat);
  }

  // =========================================================================
  // AELURODON FEROX (~1.4m Bone-Crushing Canid · Tesuque Miocene Savanna)
  // Strict BoxGeometry ONLY: Stocky hyena-like bone-crushing wolf in tawny-grey
  // spotted fur, heavy jaw-crushing dark muzzle, alert ears & bushy tail!
  // =========================================================================
  private static buildBoneCrushingCanid(
    _species: Species,
    root: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ): void {
    // Stocky wolf hindquarters (slightly sloped like a bone-crushing borophagine canid)
    const pelvis = this.makeBone(bones, 'pelvis', root, [0, 0.72, -0.38], [0.05, 0, 0]);
    this.addBox(pelvis, 0.44, 0.42, 0.52, [0, 0, 0], [0, 0, 0], m.skinMat);
    this.addBox(pelvis, 0.34, 0.13, 0.46, [0, -0.20, 0.02], [0, 0, 0], m.bellyMat);

    // Deep muscular shoulders & ribcage
    const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.06, 0.48], [-0.03, 0, 0]);
    this.addBox(chest, 0.52, 0.50, 0.62, [0, 0.03, 0.16], [0, 0, 0], m.skinMat);
    this.addBox(chest, 0.38, 0.14, 0.54, [0, -0.22, 0.16], [0, 0, 0], m.bellyMat);
    this.addBox(chest, 0.44, 0.14, 0.34, [0, 0.29, 0.24], [0.06, 0, 0], m.accentMat);

    // Thick, powerful bone-crusher neck
    const neck1 = this.makeBone(bones, 'neck_01', chest, [0, 0.12, 0.42], [-0.14, 0, 0]);
    this.addBox(neck1, 0.38, 0.36, 0.30, [0, 0.03, 0.12], [0, 0, 0], m.skinMat);
    this.addBox(neck1, 0.32, 0.14, 0.26, [0, 0.20, 0.10], [0, 0, 0], m.darkMat);

    // Broad hyena-like skull + wide heavy dark bone-crushing muzzle & big teeth
    const head = this.makeBone(bones, 'head', neck1, [0, 0.05, 0.24], [0.16, 0, 0]);
    this.addBox(head, 0.40, 0.35, 0.38, [0, 0.02, 0.14], [0, 0, 0], m.skinMat);
    // Broadened sagittal crest ridge for heavy temporalis jaw muscles
    this.addBox(head, 0.14, 0.08, 0.30, [0, 0.20, 0.10], [0, 0, 0], m.darkMat);
    // Wide dark muzzle + wet dark nose bridge
    this.addBox(head, 0.28, 0.21, 0.28, [0, -0.02, 0.38], [0.05, 0, 0], m.darkMat);
    this.addBox(head, 0.13, 0.08, 0.08, [0, 0.02, 0.52], [0, 0, 0], m.darkMat);
    // Heavy upper canines + carnassials
    this.addToothRow(head, 4, 0.10, -0.13, 0.24, 0.48, 0.028, 0.065, true, m.teethMat);

    // Alert upright wolf ears (`ear_L`, `ear_R`)
    for (const side of [-1, 1] as const) {
      const suf = side < 0 ? 'L' : 'R';
      const ear = this.makeBone(bones, `ear_${suf}`, head, [side * 0.14, 0.19, 0.04], [0.10, 0, -side * 0.16]);
      this.addBox(ear, 0.095, 0.16, 0.075, [0, 0.07, 0], [0, 0, 0], m.darkMat);
      this.addBox(ear, 0.065, 0.11, 0.04, [0, 0.06, 0.022], [0, 0, 0], m.bellyMat);
    }
    this.addPixelEyes(head, 0.18, 0.08, 0.25, 0.068, m.eyeMat, m.accentMat, m.darkMat);

    // Heavy deep lower mandible for bone crushing
    const jaw = this.makeBone(bones, 'jaw', head, [0, -0.10, 0.12], [0, 0, 0]);
    this.addBox(jaw, 0.25, 0.12, 0.36, [0, -0.04, 0.18], [0, 0, 0], m.darkMat);
    this.addToothRow(jaw, 4, 0.088, 0.03, 0.16, 0.34, 0.024, 0.055, false, m.teethMat);

    // Agile cursorial wolf legs
    const canidHind: LegDims = {
      thighW: 0.17, thighH: 0.36, thighD: 0.22,
      shinW: 0.12, shinH: 0.34, shinD: 0.14,
      ankleW: 0.10, ankleH: 0.19, ankleD: 0.11,
      footW: 0.14, footH: 0.07, footD: 0.16,
      clawLen: 0.045,
    };
    for (const side of [-1, 1] as const) {
      const suf = side < 0 ? 'L' : 'R';
      this.addDigitigradeHindLeg(bones, pelvis, side, [side * 0.20, -0.04, -0.08], canidHind, m.skinMat, m.accentMat, m.clawMat, 'leg_hind');
      const fore = this.makeBone(bones, `leg_fore_${suf}`, chest, [side * 0.22, -0.02, 0.30], [0, 0, 0]);
      this.addBox(fore, 0.16, 0.42, 0.18, [0, -0.19, 0], [0.05, 0, 0], m.skinMat);
      this.addBox(fore, 0.12, 0.38, 0.13, [0, -0.54, 0.02], [-0.06, 0, 0], m.accentMat);
      this.addBox(fore, 0.14, 0.08, 0.17, [0, -0.74, 0.05], [0, 0, 0], m.bellyMat);
      this.addBox(fore, 0.10, 0.04, 0.05, [0, -0.76, 0.15], [0, 0, 0], m.clawMat);
    }

    // Lush BUSHY WOLF TAIL (4 overlapping wide fluffy fur cuboids!)
    const tailSpecs = [
      { name: 'tail_01', zOff: -0.24, w: 0.17, h: 0.18, len: 0.22, mat: m.skinMat, pitch: -0.22 },
      { name: 'tail_02', zOff: -0.20, w: 0.22, h: 0.22, len: 0.24, mat: m.accentMat, pitch: -0.10 },
      { name: 'tail_03', zOff: -0.22, w: 0.20, h: 0.20, len: 0.22, mat: m.skinMat, pitch: 0.05 },
      { name: 'tail_04', zOff: -0.20, w: 0.13, h: 0.13, len: 0.18, mat: m.darkMat, pitch: 0.10 },
    ];
    let prevTail: THREE.Object3D = pelvis;
    for (let i = 0; i < tailSpecs.length; i++) {
      const s = tailSpecs[i];
      const tb = this.makeBone(bones, s.name, prevTail, [0, i === 0 ? 0.08 : 0, s.zOff], [s.pitch, 0, 0]);
      this.addBox(tb, s.w, s.h, s.len, [0, 0, -s.len * 0.48], [0, 0, 0], s.mat);
      prevTail = tb;
    }
  }

  // =========================================================================
  // STRZELECKI MEGARAPTORID (~6.5m Polar Apex · Giant Curved Manual Claws!)
  // =========================================================================
  private static buildMegaraptorid(
    species: Species,
    root: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ): void {
    const hipH = 1.66;
    const bodyW = 0.78;
    const bodyH = 0.82;

    const pelvis = this.makeBone(bones, 'pelvis', root, [0, hipH, -0.16], [0.05, 0, 0]);
    this.addBox(pelvis, bodyW, bodyH * 0.9, 0.94, [0, 0.06, 0], [0, 0, 0], m.skinMat);
    this.addBox(pelvis, bodyW * 0.74, bodyH * 0.24, 0.86, [0, -bodyH * 0.42, 0.02], [0.06, 0, 0], m.bellyMat);
    this.addBox(pelvis, bodyW * 0.34, bodyH * 0.15, 0.84, [0, bodyH * 0.48, 0], [0, 0, 0], m.accentMat);

    const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.06, 0.46], [-0.07, 0, 0]);
    this.addBox(chest, bodyW * 0.88, bodyH * 0.82, 0.46, [0, 0, 0.16], [-0.04, 0, 0], m.skinMat);
    this.addBox(chest, bodyW * 1.12, bodyH * 1.04, 0.96, [0, 0.03, 0.72], [0.04, 0, 0], m.skinMat);
    this.addBox(chest, bodyW * 0.82, bodyH * 0.28, 0.92, [0, -bodyH * 0.46, 0.72], [0.05, 0, 0], m.bellyMat);
    this.addBox(chest, bodyW * 0.94, bodyH * 0.86, 0.54, [0, 0.07, 1.28], [0.14, 0, 0], m.skinMat);

    // Moss-barred dorsal crest ridge + Rapator ochre flank stripes
    const isRapator = species.id === 'rapator';
    for (let i = 0; i < 5; i++) {
      this.addBox(chest, 0.16, 0.11, 0.20, [0, bodyH * 0.50, 0.22 + i * 0.24], [0, 0, 0], m.accentMat);
      if (isRapator && i < 4) {
        for (const side of [-1, 1]) {
          this.addBox(chest, 0.05, bodyH * 0.62, 0.12, [side * (bodyW * 0.56), 0.06, 0.34 + i * 0.26], [0, 0, side * 0.08], m.accentMat);
        }
      }
    }

    // Agile 3-segment neck
    const n1 = this.makeBone(bones, 'neck_01', chest, [0, 0.14, 1.40], [-0.40, 0, 0]);
    this.addBox(n1, 0.50, 0.52, 0.52, [0, 0, 0.18], [0, 0, 0], m.skinMat);
    this.addBox(n1, 0.36, 0.16, 0.48, [0, -0.22, 0.18], [0, 0, 0], m.bellyMat);
    const n2 = this.makeBone(bones, 'neck_02', n1, [0, 0.03, 0.36], [-0.14, 0, 0]);
    this.addBox(n2, 0.44, 0.45, 0.50, [0, 0, 0.16], [0, 0, 0], m.skinMat);
    const n3 = this.makeBone(bones, 'neck_03', n2, [0, 0.02, 0.34], [0.44, 0, 0]);
    this.addBox(n3, 0.40, 0.40, 0.44, [0, 0, 0.14], [0, 0, 0], m.skinMat);

    // Sleek Elongated Megaraptorid Skull + Serrated Teeth
    const head = this.makeBone(bones, 'head', n3, [0, 0.03, 0.28], [0.08, 0, 0]);
    const skullW = 0.42;
    const skullH = 0.42;
    const snoutL = 0.88;
    this.addBox(head, skullW, skullH, 0.52, [0, 0.05, 0.22], [0, 0, 0], m.skinMat);
    this.addBox(head, skullW * 0.66, skullH * 0.62, snoutL, [0, 0.03, 0.46 + snoutL * 0.42], [0.05, 0, 0], m.skinMat);
    this.addBox(head, skullW * 0.40, skullH * 0.22, snoutL * 0.88, [0, skullH * 0.38, 0.44 + snoutL * 0.4], [0.08, 0, 0], m.accentMat);
    for (const side of [-1, 1]) {
      this.addBox(head, 0.09, 0.12, 0.24, [side * 0.15, 0.18, 0.42], [-0.12, side * 0.08, -side * 0.12], m.accentMat);
    }
    this.addPixelEyes(head, skullW * 0.48, 0.12, 0.36, 0.095, m.eyeMat, m.accentMat, m.darkMat);
    // Extra-oral scaly lip margin enclosing resting ziphodont teeth
    for (const side of [-1, 1]) {
      this.addBox(head, 0.038, 0.065, snoutL * 0.94, [side * (skullW * 0.32), -skullH * 0.22, 0.46 + snoutL * 0.44], [0.05, 0, 0], m.skinMat);
    }
    this.addToothRow(head, 7, skullW * 0.21, -skullH * 0.21, 0.48, 0.46 + snoutL * 0.88, 0.032, 0.062, true, m.teethMat);

    const jaw = this.makeBone(bones, 'jaw', head, [0, -skullH * 0.26, 0.20], [0.04, 0, 0]);
    this.addBox(jaw, skullW * 0.64, skullH * 0.32, 0.40, [0, -0.05, 0.18], [0, 0, 0], m.skinMat);
    this.addBox(jaw, skullW * 0.52, skullH * 0.25, snoutL * 0.94, [0, -0.05, 0.34 + snoutL * 0.44], [0, 0, 0], m.bellyMat);
    for (const side of [-1, 1]) {
      this.addBox(jaw, 0.034, 0.054, snoutL * 0.88, [side * (skullW * 0.25), 0.015, 0.34 + snoutL * 0.42], [0, 0, 0], m.skinMat);
    }
    this.addToothRow(jaw, 6, skullW * 0.17, 0.035, 0.34, 0.34 + snoutL * 0.82, 0.028, 0.050, false, m.teethMat);

    // SIGNATURE ENLARGED MUSCULAR FOREARMS + GIANT CURVED MANUAL CLAWS!
    for (const side of [-1, 1] as const) {
      const suffix = side < 0 ? 'L' : 'R';
      const arm = this.makeBone(bones, `arm_${suffix}`, chest, [side * (bodyW * 0.46), -bodyH * 0.16, 1.18], [0.34, 0, side * 0.10]);
      const hLen = 0.62;
      const fLen = 0.58;
      this.addBox(arm, 0.20, 0.22, 0.22, [-side * 0.04, -0.02, 0], [0, 0, 0], m.skinMat);
      this.addBox(arm, 0.17, hLen, 0.19, [0, -hLen * 0.46, 0], [0, 0, 0], m.skinMat);

      const forearm = new THREE.Group();
      forearm.position.set(0, -hLen * 0.88, 0);
      forearm.rotation.x = -0.82;
      arm.add(forearm);
      this.addBox(forearm, 0.15, fLen, 0.16, [0, -fLen * 0.45, 0], [0, 0, 0], m.skinMat);

      // 3 Oversized Curved Megaraptorid Manual Claws (giant inner thumb claw + 2 long slashing digits!)
      const clawSpecs = [
        { x: -side * 0.06, len: 0.40, thick: 0.052, pitch: 0.78 },
        { x: 0.0, len: 0.28, thick: 0.042, pitch: 0.68 },
        { x: side * 0.06, len: 0.20, thick: 0.036, pitch: 0.58 },
      ];
      for (const cs of clawSpecs) {
        this.addBox(forearm, 0.052, 0.14, 0.064, [cs.x, -fLen - 0.04, 0.02], [0.22, 0, 0], m.skinMat);
        // Base half of curved claw
        this.addBox(forearm, cs.thick, cs.len * 0.58, cs.thick * 1.15, [cs.x, -fLen - 0.12 - cs.len * 0.22, 0.08], [cs.pitch, 0, 0], m.clawMat);
        // Hooked tapered distal tip of giant manual claw!
        this.addBox(forearm, cs.thick * 0.68, cs.len * 0.52, cs.thick * 0.82, [cs.x, -fLen - 0.18 - cs.len * 0.56, 0.22], [cs.pitch + 0.44, 0, 0], m.clawMat);
      }
    }

    const legDims: LegDims = {
      thighW: 0.34, thighH: 0.82, thighD: 0.50,
      shinW: 0.22, shinH: 0.78, shinD: 0.28,
      ankleW: 0.16, ankleH: 0.50, ankleD: 0.18,
      footW: 0.32, footH: 0.12, footD: 0.44,
      clawLen: 0.15,
    };
    for (const side of [-1, 1] as const) {
      this.addDigitigradeHindLeg(bones, pelvis, side, [side * (bodyW * 0.44), -0.06, -0.04], legDims, m.skinMat, m.accentMat, m.clawMat);
    }

    this.addTailChain(
      bones,
      pelvis,
      [0, 0.08, -0.46],
      {
        baseW: 0.54,
        baseH: 0.58,
        segLengths: [0.80, 0.78, 0.74, 0.68, 0.62],
        pitches: [-0.06, 0.01, 0.02, 0.01, 0.0],
        taper: 0.16,
        dorsalRidge: true,
      },
      m.skinMat,
      m.bellyMat,
      m.accentMat,
      m.hornMat
    );
    void species;
  }

  // =========================================================================
  // CRETACEOUS POLYPORE & FOREST FUNGI (Zero eyes — decaying log & bracket caps)
  // =========================================================================
  private static buildCretaceousFungi(
    root: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ): void {
    const base = this.makeBone(bones, 'pelvis', root, [0, 0.16, 0], [0, 0, 0]);
    this.addBox(base, 0.92, 0.26, 0.38, [0, 0, 0], [0, 0.12, 0], m.darkMat);
    this.addBox(base, 0.42, 0.08, 0.28, [-0.22, 0.14, 0.18], [0, 0.18, 0], m.skinMat);
    this.addBox(base, 0.32, 0.07, 0.22, [0.16, 0.18, 0.16], [0, -0.14, 0], m.accentMat);
    this.addBox(base, 0.08, 0.28, 0.08, [0.42, 0.12, 0.22], [0, 0, 0], m.bellyMat);
    this.addBox(base, 0.28, 0.09, 0.28, [0.42, 0.28, 0.22], [0, 0, 0], m.skinMat);
    this.addBox(base, 0.06, 0.20, 0.06, [-0.46, 0.08, 0.18], [0, 0, 0], m.bellyMat);
    this.addBox(base, 0.22, 0.08, 0.22, [-0.46, 0.20, 0.18], [0, 0, 0], m.accentMat);
  }

  // =========================================================================
  // EDIACARAN BIOTA (~555 Ma · Zero eyes, zero bones, soft quilted Precambrian life!)
  // =========================================================================
  private static buildEdiacaranBiota(
    species: Species,
    root: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ): void {
    const body = this.makeBone(bones, 'pelvis', root, [0, 0.06, 0], [0, 0, 0]);
    if (species.id === 'dickinsonia') {
      this.addBox(body, 0.88, 0.05, 1.16, [0, 0, 0], [0, 0, 0], m.skinMat);
      this.addBox(body, 0.05, 0.07, 1.12, [0, 0.01, 0], [0, 0, 0], m.darkMat);
      for (let r = -6; r <= 6; r++) {
        const z = r * 0.085;
        const w = 0.84 * Math.sqrt(Math.max(0.14, 1.0 - (r / 7.0) * (r / 7.0)));
        this.addBox(body, w, 0.06, 0.042, [0, 0.02, z], [0, 0, 0], r % 2 === 0 ? m.accentMat : m.bellyMat);
      }
    } else if (species.id === 'tribrachidium') {
      // Three-fold triradial spiral disc anchored flat to microbial mat
      this.addBox(body, 0.86, 0.07, 0.86, [0, 0, 0], [0, 0, 0], m.skinMat);
      this.addBox(body, 0.72, 0.08, 0.72, [0, 0.015, 0], [0, Math.PI * 0.25, 0], m.bellyMat);
      this.addBox(body, 0.16, 0.12, 0.16, [0, 0.04, 0], [0, 0, 0], m.accentMat);
      for (let arm = 0; arm < 3; arm++) {
        const baseAng = (arm / 3) * Math.PI * 2;
        for (let seg = 0; seg < 5; seg++) {
          const theta = baseAng + seg * 0.36;
          const rad = 0.11 + seg * 0.075;
          this.addBox(
            body,
            0.10 - seg * 0.01,
            0.10 - seg * 0.008,
            0.14,
            [Math.cos(theta) * rad, 0.04 + (4 - seg) * 0.006, Math.sin(theta) * rad],
            [0, -theta + 0.55, 0],
            seg % 2 === 0 ? m.accentMat : m.skinMat
          );
        }
      }
    } else if (species.id === 'kimberella') {
      // Fluted ovoid benthic grazer with ribbed dome & anterior feeding hood
      this.addBox(body, 0.64, 0.09, 0.94, [0, 0, 0], [0, 0, 0], m.darkMat);
      this.addBox(body, 0.46, 0.14, 0.72, [0, 0.04, -0.02], [0, 0, 0], m.skinMat);
      this.addBox(body, 0.28, 0.16, 0.48, [0, 0.07, -0.04], [0, 0, 0], m.accentMat);
      this.addBox(body, 0.16, 0.07, 0.22, [0, 0.01, 0.50], [0, 0, 0], m.bellyMat);
      for (let r = -3; r <= 3; r++) {
        this.addBox(body, 0.66, 0.055, 0.05, [0, 0.02, r * 0.12], [0, 0, 0], r % 2 === 0 ? m.bellyMat : m.darkMat);
      }
    } else if (species.id === 'parvancorina') {
      // Tiny anchor-shaped / T-ridged benthic current-orienter
      this.addBox(body, 0.68, 0.06, 0.84, [0, 0, 0], [0, 0, 0], m.bellyMat);
      this.addBox(body, 0.74, 0.12, 0.14, [0, 0.045, 0.24], [0, 0, 0], m.accentMat);
      this.addBox(body, 0.20, 0.11, 0.18, [-0.34, 0.04, 0.12], [0, 0.45, 0], m.skinMat);
      this.addBox(body, 0.20, 0.11, 0.18, [0.34, 0.04, 0.12], [0, -0.45, 0], m.skinMat);
      this.addBox(body, 0.15, 0.13, 0.62, [0, 0.05, -0.10], [0, 0, 0], m.accentMat);
    } else if (species.id === 'spriggina') {
      this.addBox(body, 0.36, 0.07, 0.16, [0, 0.02, 0.44], [0, 0, 0], m.accentMat);
      this.addBox(body, 0.12, 0.06, 0.20, [-0.16, 0.02, 0.34], [0, 0.22, 0], m.skinMat);
      this.addBox(body, 0.12, 0.06, 0.20, [0.16, 0.02, 0.34], [0, -0.22, 0], m.skinMat);
      for (let s = 0; s < 9; s++) {
        const w = THREE.MathUtils.lerp(0.28, 0.08, s / 8);
        this.addBox(body, w, 0.055, 0.08, [0, 0.01, 0.30 - s * 0.095], [0, 0, 0], s % 2 === 0 ? m.skinMat : m.bellyMat);
      }
    } else {
      // Charniodiscus / Arborea frond
      this.addBox(body, 0.38, 0.06, 0.38, [0, 0, 0], [0, 0, 0], m.darkMat);
      const stalk = this.makeBone(bones, 'chest', body, [0, 0.06, 0], [0, 0, 0]);
      this.addBox(stalk, 0.08, 0.50, 0.08, [0, 0.25, 0], [0, 0, 0], m.skinMat);
      this.addBox(stalk, 0.07, 1.35, 0.07, [0, 1.05, 0], [0, 0, 0], m.bellyMat);
      for (let f = 0; f < 9; f++) {
        const span = 0.52 * Math.sin(Math.PI * (0.14 + (f / 8) * 0.78));
        this.addBox(stalk, span, 0.11, 0.045, [0, 0.52 + f * 0.135, 0], [0, 0, 0], f % 2 === 0 ? m.accentMat : m.skinMat);
      }
    }
  }

  // =========================================================================
  // DIPROTODON OPTATUM (~2.8t Giant Pleistocene Marsupial · Barrel-Chested Wombat)
  // =========================================================================
  private static buildDiprotodon(
    root: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ): void {
    const pelvis = this.makeBone(bones, 'pelvis', root, [0, 1.18, -0.74], [0.06, 0, 0]);
    this.addBox(pelvis, 1.38, 1.18, 1.12, [0, 0.05, 0], [0, 0, 0], m.skinMat);
    this.addBox(pelvis, 1.10, 0.32, 1.02, [0, -0.48, 0], [0, 0, 0], m.bellyMat);

    const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.08, 0.62], [-0.04, 0, 0]);
    this.addBox(chest, 1.56, 1.36, 1.24, [0, 0.08, 0.54], [0, 0, 0], m.skinMat);
    this.addBox(chest, 1.24, 0.34, 1.14, [0, -0.56, 0.54], [0, 0, 0], m.bellyMat);
    // High rhino-like shoulder hump
    this.addBox(chest, 1.18, 0.34, 0.84, [0, 0.78, 0.68], [0.08, 0, 0], m.accentMat);

    const neck = this.makeBone(bones, 'neck_01', chest, [0, 0.16, 1.08], [0.08, 0, 0]);
    this.addBox(neck, 0.96, 0.88, 0.48, [0, 0.0, 0.18], [0, 0, 0], m.skinMat);

    const head = this.makeBone(bones, 'head', neck, [0, 0.04, 0.38], [0.16, 0, 0]);
    this.addBox(head, 0.78, 0.68, 0.68, [0, 0.02, 0.26], [0, 0, 0], m.skinMat);
    // Broad blunt wombat muzzle & dark wet nose pad
    this.addBox(head, 0.64, 0.52, 0.56, [0, -0.06, 0.74], [0.12, 0, 0], m.skinMat);
    this.addBox(head, 0.44, 0.26, 0.14, [0, -0.02, 1.04], [0, 0, 0], m.darkMat);
    // Rounded furry marsupial ears
    for (const side of [-1, 1]) {
      this.addBox(head, 0.14, 0.22, 0.12, [side * 0.36, 0.36, 0.12], [0, 0, -side * 0.22], m.accentMat);
    }
    this.addPixelEyes(head, 0.39, 0.14, 0.42, 0.10, m.eyeMat, m.accentMat, m.darkMat);
    const jaw = this.makeBone(bones, 'jaw', head, [0, -0.24, 0.22], [0, 0, 0]);
    this.addBox(jaw, 0.52, 0.22, 0.74, [0, -0.04, 0.36], [0, 0, 0], m.bellyMat);

    const hindDims: LegDims = {
      thighW: 0.44, thighH: 0.66, thighD: 0.50,
      shinW: 0.34, shinH: 0.46, shinD: 0.36,
      ankleW: 0.28, ankleH: 0.18, ankleD: 0.28,
      footW: 0.42, footH: 0.16, footD: 0.44,
      clawLen: 0.11, isPillar: true,
    };
    const foreDims = {
      upperW: 0.42, upperH: 0.64, upperD: 0.44,
      lowerW: 0.32, lowerH: 0.48, lowerD: 0.34,
      footW: 0.42, footH: 0.16, footD: 0.42,
      clawLen: 0.12, isPillar: true,
    };
    for (const side of [-1, 1] as const) {
      this.addDigitigradeHindLeg(bones, pelvis, side, [side * 0.56, -0.08, -0.06], hindDims, m.skinMat, m.accentMat, m.clawMat, 'leg_hind');
      this.addQuadrupedForeleg(bones, chest, side, [side * 0.62, -0.08, 0.86], foreDims, m.skinMat, m.accentMat, m.clawMat);
    }
    const stubTail = this.makeBone(bones, 'tail_01', pelvis, [0, 0.14, -0.56], [-0.35, 0, 0]);
    this.addBox(stubTail, 0.22, 0.20, 0.28, [0, 0, -0.12], [0, 0, 0], m.darkMat);
  }

  // =========================================================================
  // PROCOPTODON GOLIAH (~2.0m Tall Giant Short-Faced Browsing Kangaroo)
  // =========================================================================
  private static buildProcoptodon(
    root: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ): void {
    const pelvis = this.makeBone(bones, 'pelvis', root, [0, 1.24, -0.18], [-0.26, 0, 0]);
    this.addBox(pelvis, 0.84, 0.78, 0.78, [0, 0.04, 0], [0, 0, 0], m.skinMat);
    this.addBox(pelvis, 0.64, 0.24, 0.68, [0, -0.34, 0.04], [0, 0, 0], m.bellyMat);

    // Upright browsing kangaroo torso
    const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.38, 0.24], [-0.52, 0, 0]);
    this.addBox(chest, 0.74, 0.88, 0.64, [0, 0.34, 0.10], [0, 0, 0], m.skinMat);
    this.addBox(chest, 0.56, 0.78, 0.22, [0, 0.32, 0.38], [0, 0, 0], m.bellyMat);

    const neck = this.makeBone(bones, 'neck_01', chest, [0, 0.78, 0.12], [0.46, 0, 0]);
    this.addBox(neck, 0.38, 0.42, 0.36, [0, 0.16, 0.04], [0, 0, 0], m.skinMat);

    // Iconic flat-faced short-snouted browsing skull + tall kangaroo ears
    const head = this.makeBone(bones, 'head', neck, [0, 0.34, 0.08], [0.34, 0, 0]);
    this.addBox(head, 0.36, 0.36, 0.38, [0, 0.04, 0.14], [0, 0, 0], m.skinMat);
    this.addBox(head, 0.28, 0.28, 0.22, [0, -0.02, 0.36], [0.12, 0, 0], m.accentMat);
    for (const side of [-1, 1]) {
      this.addBox(head, 0.08, 0.26, 0.10, [side * 0.14, 0.28, 0.04], [-0.14, 0, -side * 0.18], m.accentMat);
    }
    this.addPixelEyes(head, 0.18, 0.10, 0.24, 0.085, m.eyeMat, m.accentMat, m.darkMat);
    const jaw = this.makeBone(bones, 'jaw', head, [0, -0.14, 0.12], [0, 0, 0]);
    this.addBox(jaw, 0.26, 0.14, 0.30, [0, -0.02, 0.16], [0, 0, 0], m.bellyMat);

    // Long reaching browsing forelimbs with 2 hooked claws
    for (const side of [-1, 1] as const) {
      const suf = side < 0 ? 'L' : 'R';
      const arm = this.makeBone(bones, `arm_${suf}`, chest, [side * 0.40, 0.56, 0.24], [0.42, 0, side * 0.08]);
      this.addBox(arm, 0.14, 0.46, 0.15, [0, -0.22, 0], [0, 0, 0], m.skinMat);
      this.addBox(arm, 0.12, 0.44, 0.13, [0, -0.58, 0.16], [-0.68, 0, 0], m.accentMat);
      this.addBox(arm, 0.05, 0.16, 0.06, [-0.03, -0.78, 0.34], [0.55, 0, 0], m.clawMat);
      this.addBox(arm, 0.05, 0.16, 0.06, [0.03, -0.78, 0.34], [0.55, 0, 0], m.clawMat);
    }

    // Massive kangaroo leaping hind legs + single-hoofed central toe
    const hindDims: LegDims = {
      thighW: 0.32, thighH: 0.66, thighD: 0.44,
      shinW: 0.20, shinH: 0.68, shinD: 0.24,
      ankleW: 0.14, ankleH: 0.32, ankleD: 0.18,
      footW: 0.18, footH: 0.12, footD: 0.56,
      clawLen: 0.14,
    };
    for (const side of [-1, 1] as const) {
      this.addDigitigradeHindLeg(bones, pelvis, side, [side * 0.40, -0.06, 0.04], hindDims, m.skinMat, m.accentMat, m.clawMat, 'thigh');
    }

    // Thick muscular kangaroo counterbalancing tail
    this.addTailChain(
      bones,
      pelvis,
      [0, -0.10, -0.36],
      {
        baseW: 0.38,
        baseH: 0.38,
        segLengths: [0.56, 0.52, 0.46, 0.40, 0.34],
        pitches: [0.36, 0.18, 0.08, 0.02, -0.04],
        taper: 0.22,
      },
      m.skinMat,
      m.bellyMat,
      m.accentMat,
      m.hornMat
    );
  }

  // =========================================================================
  // GENYORNIS NEWTONI (~2.1m Giant Flightless Pleistocene Thunderbird)
  // =========================================================================
  private static buildGenyornis(
    root: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ): void {
    const pelvis = this.makeBone(bones, 'pelvis', root, [0, 1.24, -0.14], [0.08, 0, 0]);
    this.addBox(pelvis, 0.96, 0.86, 1.06, [0, 0.06, 0], [0, 0, 0], m.skinMat);
    this.addBox(pelvis, 0.78, 0.24, 0.96, [0, -0.36, 0], [0, 0, 0], m.bellyMat);

    const chest = this.makeBone(bones, 'chest', pelvis, [0, 0.08, 0.44], [-0.14, 0, 0]);
    this.addBox(chest, 0.92, 0.84, 0.72, [0, 0.06, 0.24], [0, 0, 0], m.skinMat);
    // Vestigial feathered wing nubs
    for (const side of [-1, 1]) {
      this.addBox(chest, 0.10, 0.28, 0.38, [side * 0.48, 0.04, 0.18], [0.16, 0, 0], m.accentMat);
    }

    const n1 = this.makeBone(bones, 'neck_01', chest, [0, 0.28, 0.48], [-0.72, 0, 0]);
    this.addBox(n1, 0.34, 0.36, 0.50, [0, 0, 0.22], [0, 0, 0], m.skinMat);
    const n2 = this.makeBone(bones, 'neck_02', n1, [0, 0.02, 0.44], [-0.14, 0, 0]);
    this.addBox(n2, 0.28, 0.30, 0.44, [0, 0, 0.20], [0, 0, 0], m.accentMat);

    const head = this.makeBone(bones, 'head', n2, [0, 0.02, 0.38], [0.88, 0, 0]);
    this.addBox(head, 0.32, 0.34, 0.36, [0, 0.04, 0.14], [0, 0, 0], m.skinMat);
    // Signature deep arched thunderbird beak
    this.addBox(head, 0.22, 0.26, 0.36, [0, 0.0, 0.44], [0.10, 0, 0], m.beakMat);
    this.addPixelEyes(head, 0.16, 0.10, 0.22, 0.075, m.eyeMat, m.accentMat, m.darkMat);
    const jaw = this.makeBone(bones, 'jaw', head, [0, -0.10, 0.18], [0, 0, 0]);
    this.addBox(jaw, 0.19, 0.12, 0.38, [0, -0.02, 0.20], [0, 0, 0], m.beakMat);

    const hindDims: LegDims = {
      thighW: 0.28, thighH: 0.56, thighD: 0.34,
      shinW: 0.18, shinH: 0.62, shinD: 0.22,
      ankleW: 0.14, ankleH: 0.32, ankleD: 0.16,
      footW: 0.34, footH: 0.10, footD: 0.38,
      clawLen: 0.10,
    };
    for (const side of [-1, 1] as const) {
      this.addDigitigradeHindLeg(bones, pelvis, side, [side * 0.36, -0.14, -0.02], hindDims, m.skinMat, m.accentMat, m.clawMat, 'thigh');
    }
    const tail = this.makeBone(bones, 'tail_01', pelvis, [0, 0.04, -0.52], [-0.24, 0, 0]);
    this.addBox(tail, 0.54, 0.32, 0.38, [0, 0, -0.18], [0, 0, 0], m.accentMat);
  }

  // =========================================================================
  // TINGAMARRA CHELID FRESHWATER TURTLE (Early Eocene Swamp)
  // =========================================================================
  private static buildFreshwaterTurtle(
    root: THREE.Group,
    bones: Map<string, RigNode>,
    m: Record<string, THREE.Material>
  ): void {
    const pelvis = this.makeBone(bones, 'pelvis', root, [0, 0.22, 0], [0, 0, 0]);
    // Domed carapace & pale plastron
    this.addBox(pelvis, 0.88, 0.22, 1.04, [0, 0.06, 0], [0, 0, 0], m.skinMat);
    this.addBox(pelvis, 0.66, 0.12, 0.78, [0, 0.20, 0], [0, 0, 0], m.accentMat);
    this.addBox(pelvis, 0.76, 0.08, 0.90, [0, -0.06, 0], [0, 0, 0], m.bellyMat);

    const neck = this.makeBone(bones, 'neck_01', pelvis, [0, 0.02, 0.50], [-0.14, 0, 0]);
    this.addBox(neck, 0.14, 0.12, 0.30, [0, 0, 0.14], [0, 0, 0], m.darkMat);
    const head = this.makeBone(bones, 'head', neck, [0, 0.02, 0.28], [0.16, 0, 0]);
    this.addBox(head, 0.18, 0.14, 0.24, [0, 0, 0.10], [0, 0, 0], m.darkMat);
    this.addPixelEyes(head, 0.09, 0.04, 0.14, 0.045, m.eyeMat, m.accentMat, m.darkMat);

    for (const side of [-1, 1] as const) {
      const suf = side < 0 ? 'L' : 'R';
      const fLeg = this.makeBone(bones, `leg_fore_${suf}`, pelvis, [side * 0.42, -0.04, 0.34], [0, side * 0.32, 0]);
      this.addBox(fLeg, 0.28, 0.08, 0.18, [side * 0.12, -0.06, 0.04], [0, 0, -side * 0.2], m.darkMat);
      const hLeg = this.makeBone(bones, `leg_hind_${suf}`, pelvis, [side * 0.40, -0.04, -0.34], [0, -side * 0.32, 0]);
      this.addBox(hLeg, 0.26, 0.08, 0.18, [side * 0.10, -0.06, -0.04], [0, 0, -side * 0.2], m.darkMat);
    }
    const tail = this.makeBone(bones, 'tail_01', pelvis, [0, -0.02, -0.52], [-0.1, 0, 0]);
    this.addBox(tail, 0.08, 0.06, 0.22, [0, 0, -0.10], [0, 0, 0], m.darkMat);
  }
}
