import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ExpeditionRegionId } from '../types/paleo';
import { CRETACEOUS_SECTOR_REGION_IDS } from '../data/cretaceousUniverseRoster';
import { RealTerrainDEM } from './RealTerrainDEM';
import { AquaticBoundaryAI } from './AquaticBoundaryAI';
import { classifyUnifiedContinentRegion } from './EromangaBiome';

export interface ScannableReefTarget {
  speciesId: string;
  label: string;
  subtitle: string;
  dist: number;
}

export interface HarvestedSchoolFish {
  x: number;
  y: number;
  z: number;
  speciesLabel: string;
}

interface ReefStaticAnchor {
  x: number;
  y: number;
  z: number;
  rotY: number;
  tiltX: number;
  tiltZ: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  phase: number;
  speciesId: string;
  label: string;
  subtitle: string;
}

interface FishSchoolCenter {
  x: number;
  y: number;
  z: number;
  orbitRadius: number;
  orbitSpeed: number;
  orbitPhase: number;
  clockwise: number;
  speciesLabel: string;
}

interface SchoolingFishMember {
  schoolIdx: number;
  localAngle: number;
  localRadius: number;
  localHeight: number;
  scale: number;
  phase: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  harvestedUntil: number;
}

const MAX_SEA_BISCUITS = 90;
const MAX_CORALS = 110;
const MAX_RUDISTS = 85;
const MAX_CLAMS = 85;
const MAX_STARFISH = 70;
const MAX_CRINOIDS = 85;
const MAX_KELP = 130;
const MAX_SCHOOL_FISH = 84; // 7 schools x 12 schooling Pachyrhizodus / Richmondichthys

const RESEED_RADIUS_M = 88;
const RESEED_STEP_DIST_M = 22;

function hash2D(ix: number, iz: number, salt: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(salt, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function tintGeometry(
  rawGeo: THREE.BufferGeometry,
  hexColor: number,
  translate?: [number, number, number],
  rotate?: [number, number, number],
  scale?: [number, number, number]
): THREE.BufferGeometry {
  const geo = rawGeo.index ? rawGeo.toNonIndexed() : rawGeo.clone();
  rawGeo.dispose();

  if (scale) geo.scale(scale[0], scale[1], scale[2]);
  if (rotate) {
    if (rotate[0]) geo.rotateX(rotate[0]);
    if (rotate[1]) geo.rotateY(rotate[1]);
    if (rotate[2]) geo.rotateZ(rotate[2]);
  }
  if (translate) geo.translate(translate[0], translate[1], translate[2]);

  if (!geo.attributes.normal) {
    geo.computeVertexNormals();
  }
  const pos = geo.attributes.position;
  if (!geo.attributes.uv) {
    const uvs = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      uvs[i * 2] = pos.getX(i) * 0.5 + 0.5;
      uvs[i * 2 + 1] = pos.getZ(i) * 0.5 + 0.5;
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  }

  const col = new THREE.Color(hexColor);
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

function safeMergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts, false);
  for (let i = 0; i < parts.length; i++) {
    parts[i].dispose();
  }
  if (!merged) {
    return new THREE.BoxGeometry(0.25, 0.25, 0.25);
  }
  merged.computeBoundingSphere();
  return merged;
}

function createReefSurfaceTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#d9d4c7';
    ctx.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 4) {
      for (let x = 0; x < 128; x += 4) {
        const h = hash2D(x, y, 71);
        const shade = Math.round(188 + h * 54);
        ctx.fillStyle = `rgb(${shade}, ${Math.round(shade * 0.97)}, ${Math.round(shade * 0.91)})`;
        ctx.fillRect(x, y, 4, 4);
      }
    }
    // Fine calcitic pores & organic striations
    ctx.strokeStyle = 'rgba(72, 66, 54, 0.18)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 42; i++) {
      const rx = hash2D(i, 3, 19) * 128;
      const ry = hash2D(i, 11, 29) * 128;
      const rr = 2 + hash2D(i, 17, 43) * 5;
      ctx.beginPath();
      ctx.arc(rx, ry, rr, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildSeaBiscuitGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // Flat gently domed oval-pentagonal irregular echinoid test (Clypeopygus / Micraster)
  parts.push(
    tintGeometry(
      new THREE.CylinderGeometry(0.16, 0.24, 0.065, 10),
      0xd9ccb2,
      [0, 0.032, 0],
      undefined,
      [1.08, 1.0, 0.95]
    )
  );
  // Subtle rounded rim lip
  parts.push(
    tintGeometry(
      new THREE.CylinderGeometry(0.22, 0.245, 0.025, 10),
      0xc7b89c,
      [0, 0.013, 0],
      undefined,
      [1.08, 1.0, 0.95]
    )
  );
  // 5-petal ambulacral rosette on top of test
  for (let p = 0; p < 5; p++) {
    const angle = (p / 5) * Math.PI * 2;
    const px = Math.cos(angle) * 0.095;
    const pz = Math.sin(angle) * 0.095;
    parts.push(
      tintGeometry(
        new THREE.BoxGeometry(0.125, 0.022, 0.036),
        0x9c896c,
        [px, 0.064, pz],
        [0, -angle, 0]
      )
    );
  }
  // Central apical disc
  parts.push(tintGeometry(new THREE.CylinderGeometry(0.028, 0.036, 0.024, 6), 0x877459, [0, 0.068, 0]));
  return safeMergeParts(parts);
}

function buildFaviidCoralGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // Calcareous reef rock base
  parts.push(tintGeometry(new THREE.DodecahedronGeometry(0.36, 0), 0x7b7565, [0, 0.14, 0], undefined, [1.3, 0.48, 1.25]));
  // Domed Allaru Faviidae brain coral heads (2 fused lobes)
  parts.push(tintGeometry(new THREE.DodecahedronGeometry(0.28, 1), 0xd98a5f, [-0.14, 0.30, 0.06], undefined, [1.05, 0.78, 1.0]));
  parts.push(tintGeometry(new THREE.DodecahedronGeometry(0.21, 1), 0xc76d57, [0.19, 0.26, -0.10], undefined, [1.0, 0.85, 0.95]));
  // Scleractinian branching antler arms rising from the colony
  const branches: Array<{ pos: [number, number, number]; rot: [number, number, number]; h: number; col: number }> = [
    { pos: [0.06, 0.48, 0.12], rot: [0.28, 0.2, -0.22], h: 0.42, col: 0xe2a866 },
    { pos: [-0.22, 0.46, -0.14], rot: [-0.25, 0.6, 0.34], h: 0.38, col: 0xd97d68 },
    { pos: [0.24, 0.44, 0.16], rot: [0.35, -0.4, -0.35], h: 0.34, col: 0x9ab07c },
    { pos: [0.02, 0.56, -0.18], rot: [-0.32, 0.1, 0.12], h: 0.36, col: 0xe6b97a },
  ];
  for (let i = 0; i < branches.length; i++) {
    const b = branches[i];
    parts.push(
      tintGeometry(
        new THREE.CylinderGeometry(0.032, 0.068, b.h, 6),
        b.col,
        b.pos,
        b.rot
      )
    );
  }
  return safeMergeParts(parts);
}

function buildRudistClusterGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // Conical Cretaceous Rudist reef-bivalves (Hippuritida) growing in tight vertical horn clusters
  const cones: Array<{ x: number; z: number; h: number; rTop: number; rx: number; rz: number; col: number }> = [
    { x: 0.0, z: 0.0, h: 0.72, rTop: 0.145, rx: 0.06, rz: -0.05, col: 0xc2b294 },
    { x: 0.17, z: 0.09, h: 0.56, rTop: 0.115, rx: 0.18, rz: -0.22, col: 0xa8977a },
    { x: -0.16, z: 0.10, h: 0.61, rTop: 0.12, rx: 0.16, rz: 0.24, col: 0xb8a586 },
    { x: -0.04, z: -0.17, h: 0.48, rTop: 0.105, rx: -0.22, rz: 0.08, col: 0x9c8c72 },
  ];
  for (let i = 0; i < cones.length; i++) {
    const c = cones[i];
    // Lower conical ribbed valve (attached to seafloor)
    parts.push(
      tintGeometry(
        new THREE.CylinderGeometry(c.rTop, c.rTop * 0.34, c.h, 7),
        c.col,
        [c.x, c.h * 0.46, c.z],
        [c.rx, i * 0.9, c.rz]
      )
    );
    // Upper flat/beveled cap operculum lid
    parts.push(
      tintGeometry(
        new THREE.CylinderGeometry(c.rTop * 0.85, c.rTop * 1.05, 0.055, 7),
        0x7a6c56,
        [c.x, c.h * 0.92, c.z],
        [c.rx, i * 0.9, c.rz]
      )
    );
  }
  return safeMergeParts(parts);
}

function buildInoceramusBedGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // Giant concentrically ribbed Inoceramus bivalve pair nestled into seabed sediment
  // Valve 1 (lower broad ribbed shell)
  parts.push(
    tintGeometry(
      new THREE.CylinderGeometry(0.38, 0.42, 0.09, 9),
      0xbeb6a4,
      [-0.08, 0.06, 0.02],
      [0.14, 0.25, -0.12],
      [1.25, 1.0, 0.88]
    )
  );
  // Concentric rib ridge on Valve 1
  parts.push(
    tintGeometry(
      new THREE.CylinderGeometry(0.24, 0.31, 0.06, 8),
      0x99907d,
      [-0.12, 0.11, 0.02],
      [0.14, 0.25, -0.12],
      [1.22, 1.0, 0.85]
    )
  );
  // Valve 2 (slightly gaped companion shell)
  parts.push(
    tintGeometry(
      new THREE.CylinderGeometry(0.32, 0.35, 0.08, 9),
      0xcbc4b2,
      [0.24, 0.13, -0.12],
      [-0.36, -0.5, 0.28],
      [1.18, 1.0, 0.84]
    )
  );
  return safeMergeParts(parts);
}

function buildMetopasterStarfishGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // Central cushioned pentagonal disc
  parts.push(tintGeometry(new THREE.CylinderGeometry(0.11, 0.15, 0.055, 5), 0xd46a44, [0, 0.028, 0]));
  // 5 radiating tapered arms with raised marginal ossicle beads (Metopaster)
  for (let a = 0; a < 5; a++) {
    const ang = (a / 5) * Math.PI * 2;
    const ax = Math.cos(ang) * 0.14;
    const az = Math.sin(ang) * 0.14;
    parts.push(
      tintGeometry(
        new THREE.BoxGeometry(0.21, 0.042, 0.078),
        0xc75634,
        [ax, 0.022, az],
        [0, -ang, 0]
      )
    );
    const tipX = Math.cos(ang) * 0.25;
    const tipZ = Math.sin(ang) * 0.25;
    parts.push(
      tintGeometry(
        new THREE.BoxGeometry(0.08, 0.032, 0.046),
        0xe08955,
        [tipX, 0.018, tipZ],
        [0, -ang, 0]
      )
    );
  }
  return safeMergeParts(parts);
}

function buildCrinoidLilyGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // Holdfast cirri anchor
  parts.push(tintGeometry(new THREE.CylinderGeometry(0.05, 0.13, 0.07, 6), 0x8e836e, [0, 0.035, 0]));
  // Slender segmented calcareous stalk
  parts.push(tintGeometry(new THREE.CylinderGeometry(0.022, 0.032, 0.82, 6), 0xc7bba0, [0, 0.45, 0]));
  // Cup-like calyx at top of stalk
  parts.push(tintGeometry(new THREE.CylinderGeometry(0.085, 0.035, 0.11, 6), 0xd8c698, [0, 0.89, 0]));
  // 5 graceful outward-curving feathery pinnule arms
  for (let a = 0; a < 5; a++) {
    const ang = (a / 5) * Math.PI * 2;
    const midX = Math.cos(ang) * 0.13;
    const midZ = Math.sin(ang) * 0.13;
    parts.push(
      tintGeometry(
        new THREE.BoxGeometry(0.036, 0.34, 0.075),
        0xe2be78,
        [midX, 1.07, midZ],
        [0, -ang, -0.58]
      )
    );
    const tipX = Math.cos(ang) * 0.26;
    const tipZ = Math.sin(ang) * 0.26;
    parts.push(
      tintGeometry(
        new THREE.BoxGeometry(0.028, 0.26, 0.058),
        0xedd193,
        [tipX, 1.24, tipZ],
        [0, -ang, -0.95]
      )
    );
  }
  return safeMergeParts(parts);
}

function buildMarineKelpGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // Holdfast clump
  parts.push(tintGeometry(new THREE.DodecahedronGeometry(0.14, 0), 0x3b4d28, [0, 0.07, 0], undefined, [1.2, 0.65, 1.2]));
  // 3 tall undulating multi-segment kelp blades
  const blades = [
    { x: 0.0, z: 0.0, h: 1.85, yaw: 0.15, tilt: 0.08, col: 0x456b34 },
    { x: 0.11, z: -0.07, h: 1.48, yaw: 2.15, tilt: 0.14, col: 0x577d3b },
    { x: -0.10, z: 0.08, h: 1.22, yaw: 4.1, tilt: 0.16, col: 0x3a5c2c },
  ];
  for (let i = 0; i < blades.length; i++) {
    const b = blades[i];
    // Lower stem + blade
    parts.push(
      tintGeometry(
        new THREE.BoxGeometry(0.15, b.h * 0.55, 0.024),
        b.col,
        [b.x, b.h * 0.28, b.z],
        [b.tilt, b.yaw, 0.08]
      )
    );
    // Upper gently curved frond ribbon
    parts.push(
      tintGeometry(
        new THREE.BoxGeometry(0.18, b.h * 0.52, 0.02),
        0x668f43,
        [b.x + Math.sin(b.yaw) * 0.09, b.h * 0.76, b.z + Math.cos(b.yaw) * 0.09],
        [-b.tilt * 0.8, b.yaw + 0.35, -0.14]
      )
    );
  }
  return safeMergeParts(parts);
}

function buildSchoolingFishGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // Sleek Pachyrhizodus / Richmondichthys bony fish oriented facing +Z
  // Fusiform silver-teal body
  parts.push(
    tintGeometry(
      new THREE.BoxGeometry(0.11, 0.17, 0.52),
      0x9ec4d4,
      [0, 0, 0.02]
    )
  );
  // Darker iridescent cobalt-teal dorsal back ridge
  parts.push(
    tintGeometry(
      new THREE.BoxGeometry(0.095, 0.055, 0.46),
      0x346582,
      [0, 0.085, 0.01]
    )
  );
  // Tapered pointed snout (+Z)
  parts.push(
    tintGeometry(
      new THREE.BoxGeometry(0.085, 0.125, 0.18),
      0x7eaac0,
      [0, -0.005, 0.34]
    )
  );
  // Swept dorsal fin
  parts.push(
    tintGeometry(
      new THREE.BoxGeometry(0.02, 0.12, 0.16),
      0x4e829e,
      [0, 0.145, -0.04],
      [-0.38, 0, 0]
    )
  );
  // Pair of silvery pectoral fins
  parts.push(
    tintGeometry(
      new THREE.BoxGeometry(0.18, 0.02, 0.085),
      0xb6d8e6,
      [0.11, -0.04, 0.12],
      [0, -0.35, -0.25]
    )
  );
  parts.push(
    tintGeometry(
      new THREE.BoxGeometry(0.18, 0.02, 0.085),
      0xb6d8e6,
      [-0.11, -0.04, 0.12],
      [0, 0.35, 0.25]
    )
  );
  // Narrow caudal peduncle (-Z) + forked lunate tail fin
  parts.push(
    tintGeometry(
      new THREE.BoxGeometry(0.055, 0.085, 0.17),
      0x6d99b0,
      [0, 0, -0.30]
    )
  );
  parts.push(
    tintGeometry(
      new THREE.BoxGeometry(0.02, 0.19, 0.11),
      0x467996,
      [0, 0.08, -0.42],
      [0.52, 0, 0]
    )
  );
  parts.push(
    tintGeometry(
      new THREE.BoxGeometry(0.02, 0.19, 0.11),
      0x467996,
      [0, -0.08, -0.42],
      [-0.52, 0, 0]
    )
  );
  return safeMergeParts(parts);
}

/**
 * Instanced Cretaceous Seabed Reef & Schooling Fish Ecosystem.
 * Transforms bare ocean floors across ALL submerged Cretaceous zones
 * (Eromanga Inland Sea, WA Shelf, PNG Shelf, Tethys Sea, Western Interior Seaway)
 * into vibrant reefs in exactly 8 draw calls (all THREE.InstancedMesh, castShadow = false).
 */
export class CretaceousReefEcosystem {
  private readonly group = new THREE.Group();
  private readonly sharedTexture: THREE.CanvasTexture;
  private readonly benthicMat: THREE.MeshStandardMaterial;
  private readonly floraMat: THREE.MeshStandardMaterial;
  private readonly fishMat: THREE.MeshStandardMaterial;

  private readonly seaBiscuitsMesh: THREE.InstancedMesh;
  private readonly coralsMesh: THREE.InstancedMesh;
  private readonly rudistsMesh: THREE.InstancedMesh;
  private readonly clamsMesh: THREE.InstancedMesh;
  private readonly starfishMesh: THREE.InstancedMesh;
  private readonly crinoidsMesh: THREE.InstancedMesh;
  private readonly kelpMesh: THREE.InstancedMesh;
  private readonly fishMesh: THREE.InstancedMesh;

  private seaBiscuits: ReefStaticAnchor[] = [];
  private corals: ReefStaticAnchor[] = [];
  private rudists: ReefStaticAnchor[] = [];
  private clams: ReefStaticAnchor[] = [];
  private starfish: ReefStaticAnchor[] = [];
  private crinoids: ReefStaticAnchor[] = [];
  private kelps: ReefStaticAnchor[] = [];
  private fishSchools: FishSchoolCenter[] = [];
  private schoolFish: SchoolingFishMember[] = [];

  private lastSeedX = Number.NaN;
  private lastSeedZ = Number.NaN;
  private lastRegion: ExpeditionRegionId | null = null;
  private isCretaceousActive = false;
  private elapsedSec = 0;

  private readonly _dummy = new THREE.Object3D();
  private readonly _color = new THREE.Color();

  constructor(private readonly scene: THREE.Scene) {
    this.group.name = 'CretaceousReefEcosystem';
    this.sharedTexture = createReefSurfaceTexture();

    this.benthicMat = new THREE.MeshStandardMaterial({
      map: this.sharedTexture,
      vertexColors: true,
      roughness: 0.84,
      metalness: 0.04,
    });
    this.floraMat = new THREE.MeshStandardMaterial({
      map: this.sharedTexture,
      vertexColors: true,
      roughness: 0.78,
      metalness: 0.02,
    });
    this.fishMat = new THREE.MeshStandardMaterial({
      map: this.sharedTexture,
      vertexColors: true,
      roughness: 0.34,
      metalness: 0.28,
    });

    this.seaBiscuitsMesh = this.makeInstanced(buildSeaBiscuitGeometry(), this.benthicMat, MAX_SEA_BISCUITS, 'Reef_SeaBiscuits_Instanced');
    this.coralsMesh = this.makeInstanced(buildFaviidCoralGeometry(), this.benthicMat, MAX_CORALS, 'Reef_Corals_Instanced');
    this.rudistsMesh = this.makeInstanced(buildRudistClusterGeometry(), this.benthicMat, MAX_RUDISTS, 'Reef_Rudists_Instanced');
    this.clamsMesh = this.makeInstanced(buildInoceramusBedGeometry(), this.benthicMat, MAX_CLAMS, 'Reef_Inoceramus_Instanced');
    this.starfishMesh = this.makeInstanced(buildMetopasterStarfishGeometry(), this.benthicMat, MAX_STARFISH, 'Reef_Starfish_Instanced');
    this.crinoidsMesh = this.makeInstanced(buildCrinoidLilyGeometry(), this.floraMat, MAX_CRINOIDS, 'Reef_Crinoids_Instanced');
    this.kelpMesh = this.makeInstanced(buildMarineKelpGeometry(), this.floraMat, MAX_KELP, 'Reef_Kelp_Instanced');
    this.fishMesh = this.makeInstanced(buildSchoolingFishGeometry(), this.fishMat, MAX_SCHOOL_FISH, 'Reef_SchoolFish_Instanced');

    this.group.add(
      this.seaBiscuitsMesh,
      this.coralsMesh,
      this.rudistsMesh,
      this.clamsMesh,
      this.starfishMesh,
      this.crinoidsMesh,
      this.kelpMesh,
      this.fishMesh
    );
    this.scene.add(this.group);
  }

  private makeInstanced(
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    maxCount: number,
    name: string
  ): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(geo, mat, maxCount);
    mesh.name = name;
    mesh.count = 0;
    mesh.visible = false;
    mesh.castShadow = false; // Strictly keep castShadow = false on all seabed & fish instanced buckets
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    return mesh;
  }

  private clearAll(): void {
    this.seaBiscuits.length = 0;
    this.corals.length = 0;
    this.rudists.length = 0;
    this.clams.length = 0;
    this.starfish.length = 0;
    this.crinoids.length = 0;
    this.kelps.length = 0;
    this.fishSchools.length = 0;
    this.schoolFish.length = 0;

    this.seaBiscuitsMesh.count = 0;
    this.seaBiscuitsMesh.visible = false;
    this.coralsMesh.count = 0;
    this.coralsMesh.visible = false;
    this.rudistsMesh.count = 0;
    this.rudistsMesh.visible = false;
    this.clamsMesh.count = 0;
    this.clamsMesh.visible = false;
    this.starfishMesh.count = 0;
    this.starfishMesh.visible = false;
    this.crinoidsMesh.count = 0;
    this.crinoidsMesh.visible = false;
    this.kelpMesh.count = 0;
    this.kelpMesh.visible = false;
    this.fishMesh.count = 0;
    this.fishMesh.visible = false;
  }

  private reseedAround(px: number, pz: number, regionId: ExpeditionRegionId): void {
    this.clearAll();
    this.lastSeedX = px;
    this.lastSeedZ = pz;
    this.lastRegion = regionId;

    const cellSize = 7.5;
    const minCellX = Math.floor((px - RESEED_RADIUS_M) / cellSize);
    const maxCellX = Math.ceil((px + RESEED_RADIUS_M) / cellSize);
    const minCellZ = Math.floor((pz - RESEED_RADIUS_M) / cellSize);
    const maxCellZ = Math.ceil((pz + RESEED_RADIUS_M) / cellSize);

    const schoolCandidates: Array<{ x: number; y: number; z: number; depth: number; h: number }> = [];

    for (let cx = minCellX; cx <= maxCellX; cx++) {
      for (let cz = minCellZ; cz <= maxCellZ; cz++) {
        const jx = (hash2D(cx, cz, 1) - 0.5) * cellSize * 0.82;
        const jz = (hash2D(cx, cz, 2) - 0.5) * cellSize * 0.82;
        const wx = (cx + 0.5) * cellSize + jx;
        const wz = (cz + 0.5) * cellSize + jz;

        const distSq = (wx - px) * (wx - px) + (wz - pz) * (wz - pz);
        if (distSq > RESEED_RADIUS_M * RESEED_RADIUS_M) continue;

        const terrainY = RealTerrainDEM.getTerrainHeight(wx, wz);
        const waterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(wx, wz);
        const depth = waterY - terrainY;
        if (depth < 0.45 || depth > 26.0) continue;

        // Warm tropical/Tethys shelf detection boosts conical rudist reefs & vibrant corals
        const continent =
          regionId === 'eromanga_winton' ? classifyUnifiedContinentRegion(wx, wz) : 'australia_png';
        const isWarmRudistShelf =
          continent === 'uk_chalk' ||
          continent === 'north_africa_tethys' ||
          regionId === 'wa_gingin_miria' ||
          (regionId === 'eromanga_winton' &&
            continent === 'australia_png' &&
            (wz < -2150 || wx < -2150));

        const rType = hash2D(cx, cz, 13);
        const rScale = hash2D(cx, cz, 23);
        const rRot = hash2D(cx, cz, 31) * Math.PI * 2;
        const rTint = hash2D(cx, cz, 47);

        // Compute local seafloor slope so corals/urchins rest snugly on contoured seabed
        const hX = RealTerrainDEM.getTerrainHeight(wx + 0.9, wz) - terrainY;
        const hZ = RealTerrainDEM.getTerrainHeight(wx, wz + 0.9) - terrainY;
        const tiltZ = THREE.MathUtils.clamp(Math.atan2(hX, 0.9) * 0.55, -0.35, 0.35);
        const tiltX = THREE.MathUtils.clamp(-Math.atan2(hZ, 0.9) * 0.55, -0.35, 0.35);

        // 1. Sandy shallows (0.45m - 6.8m): Cretaceous Irregular Echinoids / Sea Biscuits (Clypeopygus / Micraster)
        if (depth >= 0.45 && depth <= 6.8 && rType < 0.22 && this.seaBiscuits.length < MAX_SEA_BISCUITS) {
          const s = 0.85 + rScale * 0.72;
          this.seaBiscuits.push({
            x: wx,
            y: terrainY + 0.02,
            z: wz,
            rotY: rRot,
            tiltX,
            tiltZ,
            scaleX: s,
            scaleY: s,
            scaleZ: s,
            phase: rTint * 6.28,
            speciesId: 'cretaceous_sea_biscuit',
            label: 'Cretaceous Sea Biscuit (Clypeopygus / Micraster)',
            subtitle: 'Irregular Echinoid · 5-Petal Sand-Dollar Precursor (~125–66 Ma)',
          });
          continue;
        }

        // 2. 5-armed Metopaster Starfish (0.55m - 14.5m)
        if (depth >= 0.55 && depth <= 14.5 && rType >= 0.22 && rType < 0.33 && this.starfish.length < MAX_STARFISH) {
          const s = 0.82 + rScale * 0.78;
          this.starfish.push({
            x: wx,
            y: terrainY + 0.02,
            z: wz,
            rotY: rRot,
            tiltX,
            tiltZ,
            scaleX: s,
            scaleY: s,
            scaleZ: s,
            phase: rTint * 6.28,
            speciesId: 'cretaceous_coral_reef',
            label: 'Cretaceous Cushion Starfish (Metopaster)',
            subtitle: 'Benthic Reef Asteroidea · Chalk & Eromanga Seafloor',
          });
          continue;
        }

        // 3. Conical Rudist Reef-Bivalves (denser in Tethys / PNG / WA warm shelves)
        const rudistUpper = isWarmRudistShelf ? 0.55 : 0.45;
        if (depth >= 1.1 && depth <= 17.5 && rType >= 0.33 && rType < rudistUpper && this.rudists.length < MAX_RUDISTS) {
          const s = 0.85 + rScale * 0.95;
          this.rudists.push({
            x: wx,
            y: terrainY - 0.02,
            z: wz,
            rotY: rRot,
            tiltX: tiltX * 0.4,
            tiltZ: tiltZ * 0.4,
            scaleX: s,
            scaleY: s * (0.9 + rTint * 0.35),
            scaleZ: s,
            phase: rTint * 6.28,
            speciesId: 'cretaceous_coral_reef',
            label: 'Cretaceous Rudist Reef Cluster (Hippuritida)',
            subtitle: 'Conical Reef-Building Bivalves · Tethys & Shelf Bioherms',
          });
          if (depth >= 1.7) {
            schoolCandidates.push({ x: wx, y: terrainY, z: wz, depth, h: hash2D(cx, cz, 89) });
          }
          continue;
        }

        // 4. Scleractinian Faviid Brain & Branching Corals (0.85m - 19m)
        if (depth >= 0.85 && depth <= 19.0 && rType >= rudistUpper && rType < 0.70 && this.corals.length < MAX_CORALS) {
          const s = 0.9 + rScale * 1.15;
          this.corals.push({
            x: wx,
            y: terrainY - 0.03,
            z: wz,
            rotY: rRot,
            tiltX: tiltX * 0.45,
            tiltZ: tiltZ * 0.45,
            scaleX: s,
            scaleY: s * (0.85 + rTint * 0.35),
            scaleZ: s,
            phase: rTint * 6.28,
            speciesId: 'cretaceous_coral_reef',
            label: 'Scleractinian Faviid Coral Reef (Allaru Faviidae)',
            subtitle: 'Cretaceous Brain & Branching Coral Bioherm',
          });
          if (depth >= 1.6) {
            schoolCandidates.push({ x: wx, y: terrainY, z: wz, depth, h: hash2D(cx, cz, 97) });
          }
          continue;
        }

        // 5. Giant Ribbed Inoceramus Clam Beds (1.0m - 23m)
        if (depth >= 1.0 && depth <= 23.0 && rType >= 0.70 && rType < 0.81 && this.clams.length < MAX_CLAMS) {
          const s = 0.9 + rScale * 0.95;
          this.clams.push({
            x: wx,
            y: terrainY - 0.01,
            z: wz,
            rotY: rRot,
            tiltX,
            tiltZ,
            scaleX: s,
            scaleY: s,
            scaleZ: s,
            phase: rTint * 6.28,
            speciesId: 'inoceramus_clam',
            label: 'Giant Inoceramus Clam Bed',
            subtitle: 'Prismatic Ribbed Cretaceous Seafloor Bivalve',
          });
          continue;
        }

        // 6. Swaying Stalked Sea Lilies / Crinoids (1.8m - 25m)
        if (depth >= 1.8 && depth <= 25.0 && rType >= 0.81 && rType < 0.90 && this.crinoids.length < MAX_CRINOIDS) {
          const s = 0.85 + rScale * 0.85;
          this.crinoids.push({
            x: wx,
            y: terrainY - 0.02,
            z: wz,
            rotY: rRot,
            tiltX: 0,
            tiltZ: 0,
            scaleX: s,
            scaleY: s * (0.9 + rTint * 0.45),
            scaleZ: s,
            phase: rTint * 6.28,
            speciesId: 'cretaceous_crinoid',
            label: 'Stalked Sea Lily (Isocrinus Crinoid)',
            subtitle: 'Filter-Feeding Cretaceous Benthic Crinoidea',
          });
          continue;
        }

        // 7. Waving Marine Kelp & Seaweed Beds (1.1m - 16m)
        if (depth >= 1.1 && depth <= 16.0 && rType >= 0.90 && this.kelps.length < MAX_KELP) {
          const maxKelpScaleY = Math.max(0.65, Math.min(1.9, (depth - 0.45) / 1.85));
          const s = 0.85 + rScale * 0.65;
          this.kelps.push({
            x: wx,
            y: terrainY - 0.03,
            z: wz,
            rotY: rRot,
            tiltX: 0,
            tiltZ: 0,
            scaleX: s,
            scaleY: Math.min(maxKelpScaleY, 0.8 + rTint * 0.95),
            scaleZ: s,
            phase: rTint * 6.28,
            speciesId: 'cretaceous_coral_reef',
            label: 'Cretaceous Marine Kelp & Reef Algae',
            subtitle: 'Submerged Seaweed Nursery for Schooling Bony Fish',
          });
          if (depth >= 1.6) {
            schoolCandidates.push({ x: wx, y: terrainY, z: wz, depth, h: hash2D(cx, cz, 103) });
          }
        }
      }
    }

    // Upload static instanced matrices + subtle organic per-instance color variation
    this.uploadStaticBucket(this.seaBiscuitsMesh, this.seaBiscuits, [0xf2ead9, 0xe8d9be, 0xded2bc, 0xd8c7a8]);
    this.uploadStaticBucket(this.coralsMesh, this.corals, [0xf5d6c6, 0xebd1b0, 0xd9e0c3, 0xf2c2b6, 0xe3d8c1]);
    this.uploadStaticBucket(this.rudistsMesh, this.rudists, [0xebe0cd, 0xd9ccb8, 0xe2d3ba, 0xcfc2ae]);
    this.uploadStaticBucket(this.clamsMesh, this.clams, [0xe6e0d4, 0xd6cfc0, 0xddd6c5, 0xc8c0b2]);
    this.uploadStaticBucket(this.starfishMesh, this.starfish, [0xf5b393, 0xe89c74, 0xf0c28e, 0xd9836a]);
    this.uploadStaticBucket(this.crinoidsMesh, this.crinoids, [0xf2e2ba, 0xe5d3a8, 0xebd89e, 0xd9cfa8]);
    this.uploadStaticBucket(this.kelpMesh, this.kelps, [0xb8d99c, 0x9ec787, 0xc7db9a, 0x8fb87c]);

    // Build up to 7 coordinated schools of Pachyrhizodus & Richmondichthys fish over reefs/kelp
    schoolCandidates.sort((a, b) => a.h - b.h);
    const maxSchools = 7;
    const perSchool = 12;
    for (let i = 0; i < schoolCandidates.length && this.fishSchools.length < maxSchools; i++) {
      const cand = schoolCandidates[i];
      let tooClose = false;
      for (let j = 0; j < this.fishSchools.length; j++) {
        const s = this.fishSchools[j];
        if (Math.hypot(s.x - cand.x, s.z - cand.z) < 16.0) {
          tooClose = true;
          break;
        }
      }
      if (tooClose) continue;
      const waterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(cand.x, cand.z);
      const cruiseY = Math.min(waterY - 0.65, cand.y + Math.min(2.6, cand.depth * 0.55));
      const schoolIdx = this.fishSchools.length;
      const isRichmond = schoolIdx % 2 === 1;
      this.fishSchools.push({
        x: cand.x,
        y: cruiseY,
        z: cand.z,
        orbitRadius: 3.4 + (cand.h * 2.6),
        orbitSpeed: 0.42 + cand.h * 0.28,
        orbitPhase: cand.h * Math.PI * 2,
        clockwise: schoolIdx % 2 === 0 ? 1 : -1,
        speciesLabel: isRichmond ? 'Richmondichthys' : 'Pachyrhizodus',
      });
      for (let m = 0; m < perSchool && this.schoolFish.length < MAX_SCHOOL_FISH; m++) {
        const mh1 = hash2D(schoolIdx * 31 + m, 7, 211);
        const mh2 = hash2D(schoolIdx * 31 + m, 19, 223);
        const fishScale = isRichmond ? 0.85 + mh1 * 0.35 : 1.15 + mh1 * 0.45;
        this.schoolFish.push({
          schoolIdx,
          localAngle: (m / perSchool) * Math.PI * 2 + mh1 * 0.45,
          localRadius: 0.55 + mh2 * 1.75,
          localHeight: (mh1 - 0.5) * 0.72,
          scale: fishScale,
          phase: mh2 * Math.PI * 2,
          x: cand.x,
          y: cruiseY,
          z: cand.z,
          yaw: 0,
          pitch: 0,
          harvestedUntil: 0,
        });
      }
    }

    // Per-instance shimmering metallic silver/cyan tint on schooling fish
    const fishTints = [0xd6eef7, 0xbfe2f2, 0xe0f2f7, 0xb8d9eb];
    for (let i = 0; i < this.schoolFish.length; i++) {
      this._color.setHex(fishTints[i % fishTints.length]);
      this.fishMesh.setColorAt(i, this._color);
    }
    this.fishMesh.count = this.schoolFish.length;
    this.fishMesh.visible = this.schoolFish.length > 0;
    if (this.fishMesh.instanceColor) {
      this.fishMesh.instanceColor.needsUpdate = true;
    }
  }

  private uploadStaticBucket(
    mesh: THREE.InstancedMesh,
    anchors: ReefStaticAnchor[],
    palette: number[]
  ): void {
    const count = anchors.length;
    mesh.count = count;
    mesh.visible = count > 0;
    for (let i = 0; i < count; i++) {
      const a = anchors[i];
      this._dummy.position.set(a.x, a.y, a.z);
      this._dummy.rotation.set(a.tiltX, a.rotY, a.tiltZ);
      this._dummy.scale.set(a.scaleX, a.scaleY, a.scaleZ);
      this._dummy.updateMatrix();
      mesh.setMatrixAt(i, this._dummy.matrix);
      this._color.setHex(palette[i % palette.length]);
      mesh.setColorAt(i, this._color);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) {
      mesh.instanceColor.needsUpdate = true;
    }
  }

  public update(
    delta: number,
    time: number,
    playerPos: { x: number; y: number; z: number },
    activeRegion: ExpeditionRegionId
  ): void {
    this.elapsedSec += delta;
    const shouldBeActive = CRETACEOUS_SECTOR_REGION_IDS.has(activeRegion);
    if (!shouldBeActive) {
      if (this.isCretaceousActive) {
        this.isCretaceousActive = false;
        this.group.visible = false;
        this.clearAll();
      }
      return;
    }
    if (!this.isCretaceousActive) {
      this.isCretaceousActive = true;
      this.group.visible = true;
    }

    // Re-seed seabed reefs & fish schools whenever moving > 22m or switching Cretaceous region
    const needsReseed =
      this.lastRegion !== activeRegion ||
      Number.isNaN(this.lastSeedX) ||
      Math.hypot(playerPos.x - this.lastSeedX, playerPos.z - this.lastSeedZ) > RESEED_STEP_DIST_M;

    if (needsReseed) {
      this.reseedAround(playerPos.x, playerPos.z, activeRegion);
    }

    // Gentle ocean current sway on stalked crinoid sea lilies
    if (this.crinoids.length > 0) {
      for (let i = 0; i < this.crinoids.length; i++) {
        const c = this.crinoids[i];
        const swayX = Math.sin(time * 1.15 + c.phase) * 0.14;
        const swayZ = Math.cos(time * 0.92 + c.phase * 1.3) * 0.12;
        this._dummy.position.set(c.x, c.y, c.z);
        this._dummy.rotation.set(swayX, c.rotY, swayZ);
        this._dummy.scale.set(c.scaleX, c.scaleY, c.scaleZ);
        this._dummy.updateMatrix();
        this.crinoidsMesh.setMatrixAt(i, this._dummy.matrix);
      }
      this.crinoidsMesh.instanceMatrix.needsUpdate = true;
    }

    // Surge sway on marine kelp & seaweed beds
    if (this.kelps.length > 0) {
      for (let i = 0; i < this.kelps.length; i++) {
        const k = this.kelps[i];
        const swayX = Math.sin(time * 1.35 + k.phase) * 0.18;
        const swayZ = Math.cos(time * 1.08 + k.phase * 0.85) * 0.15;
        this._dummy.position.set(k.x, k.y, k.z);
        this._dummy.rotation.set(swayX, k.rotY, swayZ);
        this._dummy.scale.set(k.scaleX, k.scaleY, k.scaleZ);
        this._dummy.updateMatrix();
        this.kelpMesh.setMatrixAt(i, this._dummy.matrix);
      }
      this.kelpMesh.instanceMatrix.needsUpdate = true;
    }

    // Coordinated swimming & player-evasion on schooling Pachyrhizodus / Richmondichthys fish
    if (this.schoolFish.length > 0) {
      for (let i = 0; i < this.schoolFish.length; i++) {
        const f = this.schoolFish[i];
        if (this.elapsedSec < f.harvestedUntil) {
          this._dummy.position.set(0, -999, 0);
          this._dummy.scale.set(0.0001, 0.0001, 0.0001);
          this._dummy.updateMatrix();
          this.fishMesh.setMatrixAt(i, this._dummy.matrix);
          continue;
        }
        const school = this.fishSchools[f.schoolIdx];
        const schoolAngle = school.orbitPhase + time * school.orbitSpeed * school.clockwise;
        const cx = school.x + Math.cos(schoolAngle) * school.orbitRadius;
        const cz = school.z + Math.sin(schoolAngle) * school.orbitRadius;

        // Tangent heading of school orbit
        const tangX = -Math.sin(schoolAngle) * school.clockwise;
        const tangZ = Math.cos(schoolAngle) * school.clockwise;
        const sideX = -tangZ;
        const sideZ = tangX;

        const wobble = Math.sin(time * 2.4 + f.phase) * 0.25;
        let fx = cx + Math.cos(f.localAngle) * f.localRadius * sideX + Math.sin(f.localAngle) * f.localRadius * tangX;
        let fz = cz + Math.cos(f.localAngle) * f.localRadius * sideZ + Math.sin(f.localAngle) * f.localRadius * tangZ;
        let fy = school.y + f.localHeight + wobble;

        // Subtle darting scatter if player swims very close (< 3.8m)
        const pdx = fx - playerPos.x;
        const pdz = fz - playerPos.z;
        const pDist = Math.hypot(pdx, pdz);
        let dartYawOffset = 0;
        if (pDist < 3.8 && pDist > 0.05) {
          const push = (3.8 - pDist) * 0.42;
          fx += (pdx / pDist) * push;
          fz += (pdz / pDist) * push;
          dartYawOffset = 0.22 * Math.sin(time * 12.0 + f.phase);
        }

        // Clamp safely between seabed + 0.35m and water surface - 0.35m
        const floorY = RealTerrainDEM.getTerrainHeight(fx, fz);
        const surfY = AquaticBoundaryAI.getEffectiveWaterLevelAt(fx, fz);
        fy = THREE.MathUtils.clamp(fy, floorY + 0.35, Math.max(floorY + 0.4, surfY - 0.35));

        const tailWiggle = Math.sin(time * 9.5 + f.phase) * 0.14;
        const yaw = Math.atan2(tangX, tangZ) + tailWiggle + dartYawOffset;
        const pitch = Math.cos(time * 2.4 + f.phase) * 0.08;

        f.x = fx;
        f.y = fy;
        f.z = fz;
        f.yaw = yaw;
        f.pitch = pitch;

        this._dummy.position.set(fx, fy, fz);
        this._dummy.rotation.set(pitch, yaw, Math.sin(time * 3.0 + f.phase) * 0.08);
        this._dummy.scale.set(f.scale, f.scale, f.scale);
        this._dummy.updateMatrix();
        this.fishMesh.setMatrixAt(i, this._dummy.matrix);
      }
      this.fishMesh.instanceMatrix.needsUpdate = true;
    }
  }

  /**
   * Raycast helper for the [5] Bio-Scanner so players can scan Sea Biscuits,
   * Coral/Rudist Reefs, Giant Inoceramus Clams, Starfish, Crinoids, and Schooling Fish into [G] Compendium.
   */
  public findTargetedReefOrFishInRay(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    maxRange: number
  ): ScannableReefTarget | null {
    if (!this.isCretaceousActive) return null;

    let best: ScannableReefTarget | null = null;
    let bestScore = Number.POSITIVE_INFINITY;

    const considerAnchorList = (list: ReefStaticAnchor[], radiusBonus: number) => {
      for (let i = 0; i < list.length; i++) {
        const a = list[i];
        const vx = a.x - origin.x;
        const vy = a.y + 0.25 - origin.y;
        const vz = a.z - origin.z;
        const dist = Math.hypot(vx, vy, vz);
        if (dist > maxRange || dist < 0.2) continue;
        const fwd = vx * dir.x + vy * dir.y + vz * dir.z;
        if (fwd <= 0.15) continue;
        const perp = Math.hypot(vx - dir.x * fwd, vy - dir.y * fwd, vz - dir.z * fwd);
        const hitRadius = Math.max(radiusBonus, dist * 0.12);
        if (perp <= hitRadius) {
          const score = perp * 2.4 + dist * 0.25;
          if (score < bestScore) {
            bestScore = score;
            best = {
              speciesId: a.speciesId,
              label: a.label,
              subtitle: a.subtitle,
              dist,
            };
          }
        }
      }
    };

    // Prioritize Sea Biscuits & Schooling Fish slightly so small treasures feel crisp to scan
    considerAnchorList(this.seaBiscuits, 1.35);
    considerAnchorList(this.crinoids, 1.35);
    considerAnchorList(this.starfish, 1.25);
    considerAnchorList(this.clams, 1.45);
    considerAnchorList(this.rudists, 1.55);
    considerAnchorList(this.corals, 1.65);

    // Check live schooling fish
    for (let i = 0; i < this.schoolFish.length; i++) {
      const f = this.schoolFish[i];
      if (this.elapsedSec < f.harvestedUntil) continue;
      const vx = f.x - origin.x;
      const vy = f.y - origin.y;
      const vz = f.z - origin.z;
      const dist = Math.hypot(vx, vy, vz);
      if (dist > maxRange || dist < 0.2) continue;
      const fwd = vx * dir.x + vy * dir.y + vz * dir.z;
      if (fwd <= 0.15) continue;
      const perp = Math.hypot(vx - dir.x * fwd, vy - dir.y * fwd, vz - dir.z * fwd);
      if (perp <= Math.max(1.4, dist * 0.13)) {
        const score = perp * 2.2 + dist * 0.24;
        if (score < bestScore) {
          bestScore = score;
          const school = this.fishSchools[f.schoolIdx];
          best = {
            speciesId: 'pachyrhizodus',
            label: `${school.speciesLabel} Reef School`,
            subtitle: 'Schooling Cretaceous Bony Fish · Harvestable with Spear/Axe',
            dist,
          };
        }
      }
    }

    return best;
  }

  /**
   * Allows spearing / catching live schooling Pachyrhizodus & Richmondichthys fish for Raw Fish food.
   */
  public tryHarvestSchoolingFishAlongRay(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    maxRange: number
  ): HarvestedSchoolFish | null {
    if (!this.isCretaceousActive || this.schoolFish.length === 0) return null;

    let bestIdx = -1;
    let bestDist = maxRange;

    for (let i = 0; i < this.schoolFish.length; i++) {
      const f = this.schoolFish[i];
      if (this.elapsedSec < f.harvestedUntil) continue;
      const vx = f.x - origin.x;
      const vy = f.y - origin.y;
      const vz = f.z - origin.z;
      const dist = Math.hypot(vx, vy, vz);
      if (dist > bestDist || dist < 0.35) continue;
      const fwd = vx * dir.x + vy * dir.y + vz * dir.z;
      if (fwd <= 0.2) continue;
      const perp = Math.hypot(vx - dir.x * fwd, vy - dir.y * fwd, vz - dir.z * fwd);
      if (perp <= Math.max(1.45, dist * 0.15)) {
        bestDist = dist;
        bestIdx = i;
      }
    }

    if (bestIdx < 0) return null;
    const hit = this.schoolFish[bestIdx];
    hit.harvestedUntil = this.elapsedSec + 18.0; // Respawn in school after 18s
    const school = this.fishSchools[hit.schoolIdx];
    return {
      x: hit.x,
      y: hit.y,
      z: hit.z,
      speciesLabel: school ? school.speciesLabel : 'Pachyrhizodus',
    };
  }

  public dispose(): void {
    this.scene.remove(this.group);
    this.seaBiscuitsMesh.geometry.dispose();
    this.coralsMesh.geometry.dispose();
    this.rudistsMesh.geometry.dispose();
    this.clamsMesh.geometry.dispose();
    this.starfishMesh.geometry.dispose();
    this.crinoidsMesh.geometry.dispose();
    this.kelpMesh.geometry.dispose();
    this.fishMesh.geometry.dispose();
    this.benthicMat.dispose();
    this.floraMat.dispose();
    this.fishMat.dispose();
    this.sharedTexture.dispose();
  }
}
