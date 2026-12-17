import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ExpeditionRegionId } from '../types/paleo';
import { RealTerrainDEM } from './RealTerrainDEM';
import {
  OBSIDIAN_CALDERA_CONFIG,
  classifyObsidianCalderaSubBiome,
  isInsideObsidianCaldera,
} from './EromangaBiome';

export interface CalderaMonsoonState {
  insideCaldera: boolean;
  isMonsoon: boolean;
  monsoonStrength: number; // 0..1
  rainIntensity: number; // 0..1
  windSpeedKmh: number;
  lightningFlash: number; // 0..1
  thunderTriggered: boolean;
  tempC: number; // Always 25..33°C (NEVER freezing!)
  phaseLabel: string;
}

export interface MineableVolcanicOutcropHit {
  id: string;
  kind: 'obsidian' | 'coal';
  label: string;
  position: THREE.Vector3;
}

export interface ScannableConodontHit {
  speciesId: string;
  name: string;
  eraLabel: string;
  waterZoneName: string;
  position: THREE.Vector3;
  distance: number;
}

interface OutcropRecord {
  id: string;
  kind: 'obsidian' | 'coal';
  x: number;
  y: number;
  z: number;
  radius: number;
  cooldownUntil: number;
}

interface ConodontInstance {
  speciesId: string;
  name: string;
  eraLabel: string;
  waterZoneName: string;
  homeX: number;
  homeZ: number;
  waterSurfaceY: number;
  swimDepth: number;
  orbitRadius: number;
  orbitSpeed: number;
  phase: number;
  scale: number;
  curX: number;
  curY: number;
  curZ: number;
}

interface FloraSwayRecord {
  x: number;
  y: number;
  z: number;
  rotY: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  phase: number;
}

const CONODONT_SCHOOL_SPECS: ReadonlyArray<{
  speciesId: string;
  name: string;
  eraLabel: string;
  zoneIdx: number; // index into OBSIDIAN_CALDERA_CONFIG.waterZones
  colorHex: number;
  count: number;
  scale: number;
}> = [
  {
    speciesId: 'budurovignathus',
    name: 'Budurovignathus',
    eraLabel: 'Triassic Conodont',
    zoneIdx: 1, // Geothermal Sulfur-Emerald Spring
    colorHex: 0x62d9a8,
    count: 14,
    scale: 0.34,
  },
  {
    speciesId: 'carnepigondolella',
    name: 'Carnepigondolella',
    eraLabel: 'Triassic Conodont',
    zoneIdx: 0, // Deep Sapphire Ocean Inlet
    colorHex: 0x4ca9e8,
    count: 16,
    scale: 0.36,
  },
  {
    speciesId: 'carniodus',
    name: 'Carniodus',
    eraLabel: 'Silurian Conodont',
    zoneIdx: 1, // Geothermal Mineral Crater Shallows
    colorHex: 0xc9b458,
    count: 14,
    scale: 0.31,
  },
  {
    speciesId: 'cavusgnathus',
    name: 'Cavusgnathus',
    eraLabel: 'Carboniferous Conodont',
    zoneIdx: 2, // Amber Peat-Swamp Lagoon
    colorHex: 0xd98a42,
    count: 16,
    scale: 0.35,
  },
  {
    speciesId: 'chiosella',
    name: 'Chiosella',
    eraLabel: 'Triassic Conodont',
    zoneIdx: 3, // Crystal-Clear Tropical Freshwater Pool
    colorHex: 0x58d4dc,
    count: 14,
    scale: 0.32,
  },
  {
    speciesId: 'chirodella',
    name: 'Chirodella',
    eraLabel: 'Triassic Conodont',
    zoneIdx: 2, // Warm Lagoon / Swamp Shallows
    colorHex: 0xa4c964,
    count: 14,
    scale: 0.30,
  },
  {
    speciesId: 'kockelella',
    name: 'Kockelella',
    eraLabel: 'Silurian Conodont',
    zoneIdx: 0, // Deep Marine Crater Margin
    colorHex: 0x8a9ce8,
    count: 16,
    scale: 0.34,
  },
];

function seededHash(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function normalizeForMerge(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const nonIndexed = g.index ? g.toNonIndexed() : g.clone();
  if (!nonIndexed.getAttribute('normal')) {
    nonIndexed.computeVertexNormals();
  }
  const uvAttr = nonIndexed.getAttribute('uv');
  if (!uvAttr) {
    const count = nonIndexed.getAttribute('position').count;
    nonIndexed.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  for (const key of Object.keys(nonIndexed.attributes)) {
    if (key !== 'position' && key !== 'normal' && key !== 'uv') {
      nonIndexed.deleteAttribute(key);
    }
  }
  return nonIndexed;
}

/**
 * Self-contained renderer & ecology director for the offshore volcanic island
 * "OBSIDIAN CALDERA · 100KM EXPEDITION SECTOR" on the default Australia+PNG Unified Map.
 *
 * Strict low-draw-call budget (~11 draw calls active on island; 0 when elsewhere):
 *  - 3 elevated crater water pools (Geothermal Sulfur-Emerald, Amber Peat-Swamp, Crystal-Clear Freshwater)
 *  - 1 InstancedMesh for rising Geothermal Steam Wisps (castShadow = false)
 *  - 2 InstancedMesh buckets for mineable Obsidian Outcrops & Coal Seams
 *  - 1 shared InstancedMesh for all 7 multi-era Conodont species schools (castShadow = false)
 *  - 4 InstancedMesh buckets for Dense Jungle Conifers, Tree Ferns/Cycads, and Swamp Horsetails
 *  - Dynamic Tropical Monsoon Storm cycle (warm 25–33°C, NEVER freezing!)
 */
export class ObsidianCalderaSystem {
  public readonly root = new THREE.Group();

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  private waterMeshes: Array<{ mesh: THREE.Mesh; baseY: number; phase: number }> = [];
  private steamMesh: THREE.InstancedMesh | null = null;
  private steamSeeds: Array<{ x: number; baseY: number; z: number; speed: number; phase: number; radius: number }> = [];

  private obsidianMesh: THREE.InstancedMesh | null = null;
  private coalMesh: THREE.InstancedMesh | null = null;
  private outcrops: OutcropRecord[] = [];

  private conodontMesh: THREE.InstancedMesh | null = null;
  private conodonts: ConodontInstance[] = [];

  private canopyMesh: THREE.InstancedMesh | null = null;
  private trunkMesh: THREE.InstancedMesh | null = null;
  private fernMesh: THREE.InstancedMesh | null = null;
  private horsetailMesh: THREE.InstancedMesh | null = null;

  private canopyRecords: FloraSwayRecord[] = [];
  private fernRecords: FloraSwayRecord[] = [];
  private horsetailRecords: FloraSwayRecord[] = [];

  private built = false;
  private animFrameCounter = 0;
  private lightningFlash = 0;
  private nextLightningAt = 12;

  private readonly _dummy = new THREE.Object3D();
  private readonly _color = new THREE.Color();

  constructor(scene: THREE.Scene) {
    this.root.name = 'ObsidianCalderaSystem';
    this.root.visible = false;
    scene.add(this.root);
  }

  public ensureBuilt(): void {
    if (this.built) return;
    this.built = true;

    this.buildCraterWaterPools();
    this.buildGeothermalSteam();
    this.buildVolcanicOutcrops();
    this.buildConodontSchools();
    this.buildDenseTropicalFlora();
  }

  private buildCraterWaterPools(): void {
    const [, geo, swamp, fresh] = OBSIDIAN_CALDERA_CONFIG.waterZones;

    const specs = [
      {
        zone: geo,
        color: 0x26b58c,
        emissive: 0x0b4032,
        opacity: 0.84,
        roughness: 0.16,
      },
      {
        zone: swamp,
        color: 0x7c4f20,
        emissive: 0x241506,
        opacity: 0.88,
        roughness: 0.24,
      },
      {
        zone: fresh,
        color: 0x20b9d8,
        emissive: 0x083444,
        opacity: 0.72,
        roughness: 0.1,
      },
    ];

    for (let i = 0; i < specs.length; i++) {
      const s = specs[i];
      const geom = new THREE.CircleGeometry(s.zone.radius * 1.12, 36);
      geom.rotateX(-Math.PI / 2);
      const mat = new THREE.MeshStandardMaterial({
        color: s.color,
        emissive: s.emissive,
        emissiveIntensity: 0.22,
        roughness: s.roughness,
        metalness: 0.08,
        transparent: true,
        opacity: s.opacity,
        depthWrite: false,
      });
      this.geometries.push(geom);
      this.materials.push(mat);
      const mesh = new THREE.Mesh(geom, mat);
      mesh.position.set(s.zone.x, s.zone.surfaceY, s.zone.z);
      mesh.receiveShadow = true;
      mesh.castShadow = false;
      this.root.add(mesh);
      this.waterMeshes.push({ mesh, baseY: s.zone.surfaceY, phase: i * 1.9 });
    }
  }

  private buildGeothermalSteam(): void {
    const geo = OBSIDIAN_CALDERA_CONFIG.waterZones[1];
    const count = 42;
    const geom = new THREE.DodecahedronGeometry(1.15, 0);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xcfdcd6,
      emissive: 0x2d4a40,
      emissiveIntensity: 0.15,
      roughness: 0.92,
      metalness: 0.0,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    this.geometries.push(geom);
    this.materials.push(mat);

    const mesh = new THREE.InstancedMesh(geom, mat, count);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.frustumCulled = false;

    for (let i = 0; i < count; i++) {
      const ang = seededHash(i * 11.3 + 2) * Math.PI * 2;
      const rad = Math.sqrt(seededHash(i * 17.7 + 5)) * (geo.radius * 0.72);
      const sx = geo.x + Math.cos(ang) * rad;
      const sz = geo.z + Math.sin(ang) * rad;
      this.steamSeeds.push({
        x: sx,
        baseY: geo.surfaceY + 0.35,
        z: sz,
        speed: 0.45 + seededHash(i * 23.1) * 0.4,
        phase: seededHash(i * 31.9) * Math.PI * 2,
        radius: 0.8 + seededHash(i * 41.3) * 1.35,
      });
      this._dummy.position.set(sx, geo.surfaceY + 1.0, sz);
      this._dummy.scale.setScalar(1.0);
      this._dummy.updateMatrix();
      mesh.setMatrixAt(i, this._dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    this.steamMesh = mesh;
    this.root.add(mesh);
  }

  private buildVolcanicOutcrops(): void {
    // 1. Glossy Black Obsidian Spires / Outcrops (merged prismatic shards)
    const obsA = new THREE.BoxGeometry(1.4, 2.3, 1.2);
    obsA.translate(0, 1.05, 0);
    const obsB = new THREE.BoxGeometry(0.95, 1.65, 0.9);
    obsB.rotateZ(0.24);
    obsB.rotateY(0.5);
    obsB.translate(0.75, 0.75, 0.35);
    const obsC = new THREE.BoxGeometry(0.8, 1.3, 0.85);
    obsC.rotateZ(-0.22);
    obsC.translate(-0.7, 0.58, -0.3);
    const obsGeom = mergeGeometries([
      normalizeForMerge(obsA),
      normalizeForMerge(obsB),
      normalizeForMerge(obsC),
    ]);
    obsA.dispose();
    obsB.dispose();
    obsC.dispose();

    const obsMat = new THREE.MeshStandardMaterial({
      color: 0x161920,
      emissive: 0x0b1018,
      emissiveIntensity: 0.18,
      roughness: 0.16,
      metalness: 0.34,
    });

    // 2. Layered Coal Seams (chunky matte volcanic coal shelves)
    const coalA = new THREE.BoxGeometry(2.2, 1.05, 1.6);
    coalA.translate(0, 0.48, 0);
    const coalB = new THREE.BoxGeometry(1.5, 0.85, 1.2);
    coalB.rotateY(0.32);
    coalB.translate(0.45, 1.08, -0.15);
    const coalGeom = mergeGeometries([normalizeForMerge(coalA), normalizeForMerge(coalB)]);
    coalA.dispose();
    coalB.dispose();

    const coalMat = new THREE.MeshStandardMaterial({
      color: 0x262426,
      roughness: 0.88,
      metalness: 0.08,
    });

    if (!obsGeom || !coalGeom) return;
    this.geometries.push(obsGeom, coalGeom);
    this.materials.push(obsMat, coalMat);

    const obsTransforms: Array<{ x: number; y: number; z: number; ry: number; s: number }> = [];
    const coalTransforms: Array<{ x: number; y: number; z: number; ry: number; s: number }> = [];

    const cx = OBSIDIAN_CALDERA_CONFIG.centerX;
    const cz = OBSIDIAN_CALDERA_CONFIG.centerZ;

    // Scatter along caldera ridges, crater rim, and camp slopes
    for (let i = 0; i < 160; i++) {
      const ang = seededHash(i * 19.3 + 7) * Math.PI * 2;
      const rad = 110 + seededHash(i * 29.7 + 13) * 580;
      const wx = cx + Math.cos(ang) * rad;
      const wz = cz + Math.sin(ang) * rad;
      const groundY = RealTerrainDEM.getRawHeight(wx, wz);
      if (groundY < 5.5) continue; // Keep dry above lagoons & ocean inlet

      // Avoid blocking exact spawn camp pad
      if (Math.hypot(wx - OBSIDIAN_CALDERA_CONFIG.campX, wz - OBSIDIAN_CALDERA_CONFIG.campZ) < 16) {
        continue;
      }

      const isObsidian = groundY > 18 || seededHash(i * 43.1) > 0.46;
      const s = 0.85 + seededHash(i * 53.7) * 0.95;
      const ry = seededHash(i * 61.3) * Math.PI * 2;

      if (isObsidian && obsTransforms.length < 68) {
        obsTransforms.push({ x: wx, y: groundY - 0.15, z: wz, ry, s });
        this.outcrops.push({
          id: `obs_${obsTransforms.length}`,
          kind: 'obsidian',
          x: wx,
          y: groundY,
          z: wz,
          radius: 1.55 * s,
          cooldownUntil: 0,
        });
      } else if (!isObsidian && coalTransforms.length < 56) {
        coalTransforms.push({ x: wx, y: groundY - 0.12, z: wz, ry, s });
        this.outcrops.push({
          id: `coal_${coalTransforms.length}`,
          kind: 'coal',
          x: wx,
          y: groundY,
          z: wz,
          radius: 1.7 * s,
          cooldownUntil: 0,
        });
      }
    }

    // Guarantee a few rich obsidian & coal outcrops right near the landing camp overlook for immediate discovery
    const nearCampSpots: Array<{ dx: number; dz: number; kind: 'obsidian' | 'coal' }> = [
      { dx: -24, dz: -18, kind: 'obsidian' },
      { dx: -32, dz: 14, kind: 'coal' },
      { dx: 26, dz: -22, kind: 'obsidian' },
      { dx: 18, dz: 28, kind: 'coal' },
    ];
    for (let i = 0; i < nearCampSpots.length; i++) {
      const sp = nearCampSpots[i];
      const wx = OBSIDIAN_CALDERA_CONFIG.campX + sp.dx;
      const wz = OBSIDIAN_CALDERA_CONFIG.campZ + sp.dz;
      const gy = RealTerrainDEM.getRawHeight(wx, wz);
      if (sp.kind === 'obsidian') {
        obsTransforms.push({ x: wx, y: gy - 0.15, z: wz, ry: i * 1.1, s: 1.25 });
      } else {
        coalTransforms.push({ x: wx, y: gy - 0.12, z: wz, ry: i * 1.4, s: 1.2 });
      }
      this.outcrops.push({
        id: `camp_${sp.kind}_${i}`,
        kind: sp.kind,
        x: wx,
        y: gy,
        z: wz,
        radius: 2.0,
        cooldownUntil: 0,
      });
    }

    const obsMesh = new THREE.InstancedMesh(obsGeom, obsMat, obsTransforms.length);
    obsMesh.name = 'ObsidianCaldera_ObsidianOutcrops';
    obsMesh.castShadow = false;
    obsMesh.receiveShadow = true;
    for (let i = 0; i < obsTransforms.length; i++) {
      const t = obsTransforms[i];
      this._dummy.position.set(t.x, t.y, t.z);
      this._dummy.rotation.set(0, t.ry, 0);
      this._dummy.scale.setScalar(t.s);
      this._dummy.updateMatrix();
      obsMesh.setMatrixAt(i, this._dummy.matrix);
    }
    obsMesh.instanceMatrix.needsUpdate = true;
    this.obsidianMesh = obsMesh;
    this.root.add(obsMesh);

    const coalMesh = new THREE.InstancedMesh(coalGeom, coalMat, coalTransforms.length);
    coalMesh.name = 'ObsidianCaldera_CoalSeams';
    coalMesh.castShadow = false;
    coalMesh.receiveShadow = true;
    for (let i = 0; i < coalTransforms.length; i++) {
      const t = coalTransforms[i];
      this._dummy.position.set(t.x, t.y, t.z);
      this._dummy.rotation.set(0, t.ry, 0);
      this._dummy.scale.setScalar(t.s);
      this._dummy.updateMatrix();
      coalMesh.setMatrixAt(i, this._dummy.matrix);
    }
    coalMesh.instanceMatrix.needsUpdate = true;
    this.coalMesh = coalMesh;
    this.root.add(coalMesh);
  }

  private buildConodontSchools(): void {
    // Sleek eel-like ancient conodont body (head bulb + slender trunk + notched caudal fin)
    const head = new THREE.BoxGeometry(0.18, 0.16, 0.28);
    head.translate(0, 0, 0.42);
    const body = new THREE.BoxGeometry(0.12, 0.13, 0.72);
    body.translate(0, 0, -0.02);
    const tail = new THREE.BoxGeometry(0.05, 0.22, 0.48);
    tail.translate(0, 0.01, -0.56);
    const geom = mergeGeometries([
      normalizeForMerge(head),
      normalizeForMerge(body),
      normalizeForMerge(tail),
    ]);
    head.dispose();
    body.dispose();
    tail.dispose();
    if (!geom) return;

    const mat = new THREE.MeshStandardMaterial({
      color: 0xd9e8df,
      roughness: 0.34,
      metalness: 0.12,
    });
    this.geometries.push(geom);
    this.materials.push(mat);

    const totalCount = CONODONT_SCHOOL_SPECS.reduce((acc, s) => acc + s.count, 0);
    const mesh = new THREE.InstancedMesh(geom, mat, totalCount);
    mesh.name = 'ConodontSchools_Instanced';
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.frustumCulled = false;

    let idx = 0;
    for (let sIdx = 0; sIdx < CONODONT_SCHOOL_SPECS.length; sIdx++) {
      const sp = CONODONT_SCHOOL_SPECS[sIdx];
      const wz = OBSIDIAN_CALDERA_CONFIG.waterZones[sp.zoneIdx];
      this._color.setHex(sp.colorHex);
      for (let j = 0; j < sp.count; j++) {
        const seed = sIdx * 97 + j * 13 + 3;
        const orbitR = 10 + seededHash(seed) * (wz.radius * 0.56);
        const phase = seededHash(seed + 5) * Math.PI * 2;
        const speed = 0.22 + seededHash(seed + 11) * 0.26;
        const swimDepth = 0.55 + seededHash(seed + 17) * 1.45;
        const curX = wz.x + Math.cos(phase) * orbitR;
        const curZ = wz.z + Math.sin(phase) * orbitR;
        const curY = wz.surfaceY - swimDepth;

        this.conodonts.push({
          speciesId: sp.speciesId,
          name: sp.name,
          eraLabel: sp.eraLabel,
          waterZoneName: wz.name,
          homeX: wz.x,
          homeZ: wz.z,
          waterSurfaceY: wz.surfaceY,
          swimDepth,
          orbitRadius: orbitR,
          orbitSpeed: speed,
          phase,
          scale: sp.scale * (0.85 + seededHash(seed + 23) * 0.32),
          curX,
          curY,
          curZ,
        });

        this._dummy.position.set(curX, curY, curZ);
        this._dummy.rotation.set(0, -phase, 0);
        this._dummy.scale.setScalar(sp.scale);
        this._dummy.updateMatrix();
        mesh.setMatrixAt(idx, this._dummy.matrix);
        mesh.setColorAt(idx, this._color);
        idx++;
      }
    }

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    this.conodontMesh = mesh;
    this.root.add(mesh);
  }

  private buildDenseTropicalFlora(): void {
    // 1. Towering Tropical Conifers (trunk bucket + layered dense canopy bucket)
    const trunkGeom = new THREE.CylinderGeometry(0.32, 0.62, 10.5, 6);
    trunkGeom.translate(0, 5.1, 0);
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x4b3828,
      roughness: 0.92,
      metalness: 0.0,
    });

    const tier1 = new THREE.ConeGeometry(4.4, 4.2, 7);
    tier1.translate(0, 8.2, 0);
    const tier2 = new THREE.ConeGeometry(3.4, 3.8, 7);
    tier2.translate(0, 10.7, 0);
    const tier3 = new THREE.ConeGeometry(2.1, 3.0, 7);
    tier3.translate(0, 12.8, 0);
    const canopyGeom = mergeGeometries([
      normalizeForMerge(tier1),
      normalizeForMerge(tier2),
      normalizeForMerge(tier3),
    ]);
    tier1.dispose();
    tier2.dispose();
    tier3.dispose();
    const canopyMat = new THREE.MeshStandardMaterial({
      color: 0x266b38,
      roughness: 0.86,
      metalness: 0.0,
    });

    // 2. Tree Ferns & Cycads (castShadow = false)
    const fernStem = new THREE.CylinderGeometry(0.18, 0.28, 2.2, 5);
    fernStem.translate(0, 1.1, 0);
    const fernFrondParts: THREE.BufferGeometry[] = [normalizeForMerge(fernStem)];
    fernStem.dispose();
    for (let f = 0; f < 6; f++) {
      const ang = (f / 6) * Math.PI * 2;
      const frond = new THREE.BoxGeometry(0.55, 0.1, 2.1);
      frond.rotateX(-0.34);
      frond.translate(0, 2.15, 0.95);
      frond.rotateY(ang);
      fernFrondParts.push(normalizeForMerge(frond));
      frond.dispose();
    }
    const fernGeom = mergeGeometries(fernFrondParts);
    fernFrondParts.forEach((p) => p.dispose());
    const fernMat = new THREE.MeshStandardMaterial({
      color: 0x3b8a3c,
      roughness: 0.84,
      metalness: 0.0,
    });

    // 3. Dense Swamp Horsetails & Jungle Undergrowth Clusters (castShadow = false)
    const reedParts: THREE.BufferGeometry[] = [];
    for (let r = 0; r < 5; r++) {
      const ang = (r / 5) * Math.PI * 2;
      const stalk = new THREE.BoxGeometry(0.16, 1.6 + (r % 2) * 0.5, 0.16);
      stalk.translate(Math.cos(ang) * 0.34, 0.82, Math.sin(ang) * 0.34);
      reedParts.push(normalizeForMerge(stalk));
      stalk.dispose();
    }
    const horsetailGeom = mergeGeometries(reedParts);
    reedParts.forEach((p) => p.dispose());
    const horsetailMat = new THREE.MeshStandardMaterial({
      color: 0x4b7d35,
      roughness: 0.88,
      metalness: 0.0,
    });

    if (!canopyGeom || !fernGeom || !horsetailGeom) return;
    this.geometries.push(trunkGeom, canopyGeom, fernGeom, horsetailGeom);
    this.materials.push(trunkMat, canopyMat, fernMat, horsetailMat);

    const cx = OBSIDIAN_CALDERA_CONFIG.centerX;
    const cz = OBSIDIAN_CALDERA_CONFIG.centerZ;
    const [, geo, swamp, fresh] = OBSIDIAN_CALDERA_CONFIG.waterZones;

    const canopyColors: number[] = [];
    const fernColors: number[] = [];
    const reedColors: number[] = [];

    // Sample 720 candidate positions across the island
    for (let i = 0; i < 720; i++) {
      const ang = seededHash(i * 13.7 + 1) * Math.PI * 2;
      const rad = Math.sqrt(seededHash(i * 23.9 + 4)) * (OBSIDIAN_CALDERA_CONFIG.radiusM - 55);
      const wx = cx + Math.cos(ang) * rad;
      const wz = cz + Math.sin(ang) * rad;

      // Keep landing camp clear for visibility & building
      if (Math.hypot(wx - OBSIDIAN_CALDERA_CONFIG.campX, wz - OBSIDIAN_CALDERA_CONFIG.campZ) < 22) {
        continue;
      }

      const gy = RealTerrainDEM.getRawHeight(wx, wz);
      if (gy < 1.2) continue;

      // Skip interiors of the 3 elevated pools
      if (Math.hypot(wx - geo.x, wz - geo.z) < geo.radius * 0.94) continue;
      if (Math.hypot(wx - fresh.x, wz - fresh.z) < fresh.radius * 0.94) continue;
      const dSwamp = Math.hypot(wx - swamp.x, wz - swamp.z);
      if (dSwamp < swamp.radius * 0.82) continue;

      const subBiome = classifyObsidianCalderaSubBiome(wx, wz);
      const ry = seededHash(i * 37.1) * Math.PI * 2;
      const phase = seededHash(i * 47.3) * Math.PI * 2;

      // Tall tropical conifers in warm jungle & highland slopes
      if (
        this.canopyRecords.length < 185 &&
        gy > 4.2 &&
        gy < 42 &&
        (subBiome === 'warm_jungle' || subBiome === 'humid_swamp' || seededHash(i * 59.3) > 0.55)
      ) {
        const sY = 0.85 + seededHash(i * 71.1) * 0.85;
        const sXZ = 0.85 + seededHash(i * 79.7) * 0.55;
        this.canopyRecords.push({ x: wx, y: gy - 0.25, z: wz, rotY: ry, scaleX: sXZ, scaleY: sY, scaleZ: sXZ, phase });
        canopyColors.push(subBiome === 'humid_swamp' ? 0x215b34 : subBiome === 'tropical_lagoon' ? 0x2f7d42 : 0x246e38);
      }

      // Tree ferns & cycads everywhere lush
      if (this.fernRecords.length < 230 && gy > 2.0 && gy < 36) {
        const fx = wx + (seededHash(i * 83.1) - 0.5) * 9;
        const fz = wz + (seededHash(i * 89.3) - 0.5) * 9;
        const fy = RealTerrainDEM.getRawHeight(fx, fz);
        if (fy > 2.0) {
          const fs = 0.72 + seededHash(i * 97.7) * 0.78;
          this.fernRecords.push({ x: fx, y: fy - 0.1, z: fz, rotY: ry + 1.2, scaleX: fs, scaleY: fs, scaleZ: fs, phase });
          fernColors.push(subBiome === 'humid_swamp' ? 0x3b7a34 : 0x45943c);
        }
      }

      // Dense swamp horsetails & jungle undergrowth, especially lush around Peat Swamp & Freshwater margins
      if (
        this.horsetailRecords.length < 260 &&
        (dSwamp < swamp.radius + 75 || subBiome === 'humid_swamp' || seededHash(i * 101.3) > 0.45)
      ) {
        const rx = wx + (seededHash(i * 107.1) - 0.5) * 7;
        const rz = wz + (seededHash(i * 113.9) - 0.5) * 7;
        const rgy = RealTerrainDEM.getRawHeight(rx, rz);
        if (rgy > 1.0 && rgy < 28) {
          const rs = 0.8 + seededHash(i * 127.7) * 0.9;
          this.horsetailRecords.push({ x: rx, y: rgy - 0.12, z: rz, rotY: ry * 1.7, scaleX: rs, scaleY: rs, scaleZ: rs, phase });
          reedColors.push(subBiome === 'humid_swamp' ? 0x5c7d2c : 0x3e7d34);
        }
      }
    }

    const trunkMesh = new THREE.InstancedMesh(trunkGeom, trunkMat, this.canopyRecords.length);
    trunkMesh.name = 'FloraInstancedBucket_CalderaTrunks';
    trunkMesh.castShadow = false;
    trunkMesh.receiveShadow = true;
    const canopyMesh = new THREE.InstancedMesh(canopyGeom, canopyMat, this.canopyRecords.length);
    canopyMesh.name = 'FloraInstancedBucket_CalderaCanopies';
    canopyMesh.castShadow = true;
    canopyMesh.receiveShadow = true;
    for (let i = 0; i < this.canopyRecords.length; i++) {
      const r = this.canopyRecords[i];
      this._dummy.position.set(r.x, r.y, r.z);
      this._dummy.rotation.set(0, r.rotY, 0);
      this._dummy.scale.set(r.scaleX, r.scaleY, r.scaleZ);
      this._dummy.updateMatrix();
      trunkMesh.setMatrixAt(i, this._dummy.matrix);
      canopyMesh.setMatrixAt(i, this._dummy.matrix);
      this._color.setHex(canopyColors[i]);
      canopyMesh.setColorAt(i, this._color);
    }
    trunkMesh.instanceMatrix.needsUpdate = true;
    canopyMesh.instanceMatrix.needsUpdate = true;
    if (canopyMesh.instanceColor) canopyMesh.instanceColor.needsUpdate = true;
    this.trunkMesh = trunkMesh;
    this.canopyMesh = canopyMesh;
    this.root.add(trunkMesh, canopyMesh);

    const fernMesh = new THREE.InstancedMesh(fernGeom, fernMat, this.fernRecords.length);
    fernMesh.name = 'FloraInstancedBucket_CalderaFerns';
    fernMesh.castShadow = false;
    fernMesh.receiveShadow = true;
    for (let i = 0; i < this.fernRecords.length; i++) {
      const r = this.fernRecords[i];
      this._dummy.position.set(r.x, r.y, r.z);
      this._dummy.rotation.set(0, r.rotY, 0);
      this._dummy.scale.set(r.scaleX, r.scaleY, r.scaleZ);
      this._dummy.updateMatrix();
      fernMesh.setMatrixAt(i, this._dummy.matrix);
      this._color.setHex(fernColors[i]);
      fernMesh.setColorAt(i, this._color);
    }
    fernMesh.instanceMatrix.needsUpdate = true;
    if (fernMesh.instanceColor) fernMesh.instanceColor.needsUpdate = true;
    this.fernMesh = fernMesh;
    this.root.add(fernMesh);

    const horsetailMesh = new THREE.InstancedMesh(horsetailGeom, horsetailMat, this.horsetailRecords.length);
    horsetailMesh.name = 'FloraInstancedBucket_CalderaHorsetails';
    horsetailMesh.castShadow = false;
    horsetailMesh.receiveShadow = true;
    for (let i = 0; i < this.horsetailRecords.length; i++) {
      const r = this.horsetailRecords[i];
      this._dummy.position.set(r.x, r.y, r.z);
      this._dummy.rotation.set(0, r.rotY, 0);
      this._dummy.scale.set(r.scaleX, r.scaleY, r.scaleZ);
      this._dummy.updateMatrix();
      horsetailMesh.setMatrixAt(i, this._dummy.matrix);
      this._color.setHex(reedColors[i]);
      horsetailMesh.setColorAt(i, this._color);
    }
    horsetailMesh.instanceMatrix.needsUpdate = true;
    if (horsetailMesh.instanceColor) horsetailMesh.instanceColor.needsUpdate = true;
    this.horsetailMesh = horsetailMesh;
    this.root.add(horsetailMesh);
  }

  /**
   * Computes Obsidian Caldera's periodic tropical Monsoon storm state.
   * Temperature is ALWAYS warm-to-tropical (25.5–32.5°C, NEVER freezing!).
   */
  public evaluateMonsoonState(
    timeSec: number,
    dt: number,
    playerPos: THREE.Vector3,
    regionId: ExpeditionRegionId
  ): CalderaMonsoonState {
    const insideCaldera =
      regionId === 'eromanga_winton' && isInsideObsidianCaldera(playerPos.x, playerPos.z, 130);
    if (!insideCaldera) {
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 4.5);
      return {
        insideCaldera: false,
        isMonsoon: false,
        monsoonStrength: 0,
        rainIntensity: 0,
        windSpeedKmh: 0,
        lightningFlash: 0,
        thunderTriggered: false,
        tempC: 28,
        phaseLabel: 'Warm Jungle Sun',
      };
    }

    // 150-second tropical weather cycle:
    //  0..85s   Warm Tropical Sun / Humid Breeze (30-32°C)
    //  85..102s Gathering Monsoon Squall (28°C, rising rain & wind)
    //  102..136s Heavy Tropical Monsoon Storm (26.5°C, heavy rain curtains + distant thunder/lightning)
    //  136..150s Warm Clearing Mist (28-30°C)
    const cycle = ((timeSec % 150) + 150) % 150;
    let monsoonStrength = 0;
    let phaseLabel = 'Warm Tropical Jungle';
    if (cycle >= 85 && cycle < 102) {
      monsoonStrength = (cycle - 85) / 17;
      phaseLabel = 'Gathering Monsoon Squall';
    } else if (cycle >= 102 && cycle < 136) {
      monsoonStrength = 0.85 + Math.sin((cycle - 102) * 0.25) * 0.15;
      phaseLabel = 'Tropical Monsoon Storm';
    } else if (cycle >= 136) {
      monsoonStrength = Math.max(0, 1 - (cycle - 136) / 14);
      phaseLabel = 'Warm Post-Monsoon Mist';
    }

    let thunderTriggered = false;
    if (monsoonStrength > 0.62) {
      this.nextLightningAt -= dt;
      if (this.nextLightningAt <= 0) {
        this.lightningFlash = 0.85 + Math.random() * 0.25;
        this.nextLightningAt = 6.5 + Math.random() * 8.5;
        thunderTriggered = true;
      }
    }
    this.lightningFlash = Math.max(0, this.lightningFlash - dt * 4.2);

    const subBiome = classifyObsidianCalderaSubBiome(playerPos.x, playerPos.z);
    const subTempBonus =
      subBiome === 'volcanic_crater' ? 2.4 : subBiome === 'humid_swamp' ? 1.2 : 0.4;
    const tempC = 30.2 + subTempBonus - monsoonStrength * 3.8; // Always 26.4..32.6°C!

    return {
      insideCaldera: true,
      isMonsoon: monsoonStrength > 0.35,
      monsoonStrength,
      rainIntensity: monsoonStrength > 0.12 ? Math.min(0.95, monsoonStrength * 0.96) : 0,
      windSpeedKmh: Math.round(10 + monsoonStrength * 34),
      lightningFlash: this.lightningFlash,
      thunderTriggered,
      tempC,
      phaseLabel,
    };
  }

  public update(
    dt: number,
    timeSec: number,
    playerPos: THREE.Vector3,
    regionId: ExpeditionRegionId
  ): CalderaMonsoonState {
    const monsoon = this.evaluateMonsoonState(timeSec, dt, playerPos, regionId);
    if (regionId !== 'eromanga_winton') {
      this.root.visible = false;
      return monsoon;
    }

    const dist = Math.hypot(
      playerPos.x - OBSIDIAN_CALDERA_CONFIG.centerX,
      playerPos.z - OBSIDIAN_CALDERA_CONFIG.centerZ
    );
    if (dist > 1150) {
      this.root.visible = false;
      return monsoon;
    }

    this.ensureBuilt();
    this.root.visible = true;
    this.animFrameCounter++;

    // Subtle crater water surface shimmer
    for (let i = 0; i < this.waterMeshes.length; i++) {
      const wm = this.waterMeshes[i];
      wm.mesh.position.y = wm.baseY + Math.sin(timeSec * 1.45 + wm.phase) * 0.04;
    }

    // Rising Geothermal Steam Wisps (update every 2nd frame for smooth lightweight motion)
    if (this.steamMesh && this.animFrameCounter % 2 === 0) {
      for (let i = 0; i < this.steamSeeds.length; i++) {
        const s = this.steamSeeds[i];
        const cycle = (timeSec * s.speed + s.phase) % 6.0;
        const progress = cycle / 6.0;
        const y = s.baseY + progress * 9.5;
        const driftX = Math.sin(timeSec * 0.8 + s.phase) * (0.8 + monsoon.monsoonStrength * 2.2) * progress;
        const driftZ = Math.cos(timeSec * 0.65 + s.phase) * 0.7 * progress;
        const sc = s.radius * (0.45 + Math.sin(progress * Math.PI) * 1.25);
        this._dummy.position.set(s.x + driftX, y, s.z + driftZ);
        this._dummy.rotation.set(progress * 0.8, s.phase + timeSec * 0.3, 0);
        this._dummy.scale.set(sc, sc * 0.75, sc);
        this._dummy.updateMatrix();
        this.steamMesh.setMatrixAt(i, this._dummy.matrix);
      }
      this.steamMesh.instanceMatrix.needsUpdate = true;
    }

    // Animate all 7 multi-era Conodont schools smoothly inside their 4 crater water zones
    if (this.conodontMesh && this.animFrameCounter % 2 === 0) {
      for (let i = 0; i < this.conodonts.length; i++) {
        const c = this.conodonts[i];
        const ang = c.phase + timeSec * c.orbitSpeed;
        const nx = c.homeX + Math.cos(ang) * c.orbitRadius + Math.sin(ang * 2.3) * 2.2;
        const nz = c.homeZ + Math.sin(ang) * c.orbitRadius + Math.cos(ang * 1.9) * 2.2;
        const ny = c.waterSurfaceY - c.swimDepth + Math.sin(timeSec * 2.4 + c.phase) * 0.16;
        const heading = Math.atan2(nx - c.curX, nz - c.curZ);
        c.curX = nx;
        c.curY = ny;
        c.curZ = nz;

        const wiggle = Math.sin(timeSec * 7.5 + c.phase) * 0.18;
        this._dummy.position.set(nx, ny, nz);
        this._dummy.rotation.set(0, heading + wiggle, 0);
        this._dummy.scale.setScalar(c.scale);
        this._dummy.updateMatrix();
        this.conodontMesh.setMatrixAt(i, this._dummy.matrix);
      }
      this.conodontMesh.instanceMatrix.needsUpdate = true;
    }

    // Swaying Jungle Canopy & Ferns during Tropical Monsoon Storms (every 3rd frame)
    if (this.canopyMesh && this.animFrameCounter % 3 === 0) {
      const swayAmp = 0.018 + monsoon.monsoonStrength * 0.085;
      const swaySpeed = 1.6 + monsoon.monsoonStrength * 2.8;
      for (let i = 0; i < this.canopyRecords.length; i++) {
        const r = this.canopyRecords[i];
        const swayX = Math.sin(timeSec * swaySpeed + r.phase) * swayAmp;
        const swayZ = Math.cos(timeSec * swaySpeed * 0.85 + r.phase) * swayAmp;
        this._dummy.position.set(r.x, r.y, r.z);
        this._dummy.rotation.set(swayX, r.rotY, swayZ);
        this._dummy.scale.set(r.scaleX, r.scaleY, r.scaleZ);
        this._dummy.updateMatrix();
        this.canopyMesh.setMatrixAt(i, this._dummy.matrix);
      }
      this.canopyMesh.instanceMatrix.needsUpdate = true;

      if (this.fernMesh && monsoon.monsoonStrength > 0.15) {
        const fernSway = 0.03 + monsoon.monsoonStrength * 0.11;
        for (let i = 0; i < this.fernRecords.length; i++) {
          const r = this.fernRecords[i];
          const sx = Math.sin(timeSec * (swaySpeed + 0.8) + r.phase) * fernSway;
          this._dummy.position.set(r.x, r.y, r.z);
          this._dummy.rotation.set(sx, r.rotY, sx * 0.6);
          this._dummy.scale.set(r.scaleX, r.scaleY, r.scaleZ);
          this._dummy.updateMatrix();
          this.fernMesh.setMatrixAt(i, this._dummy.matrix);
        }
        this.fernMesh.instanceMatrix.needsUpdate = true;
      }
    }

    return monsoon;
  }

  /**
   * Finds a mineable Glossy Obsidian Outcrop or Volcanic Coal Seam in front of the explorer.
   */
  public findMineableOutcropInFront(
    playerPos: THREE.Vector3,
    aimX: number,
    aimZ: number
  ): MineableVolcanicOutcropHit | null {
    if (!this.root.visible) return null;
    const nowSec = performance.now() * 0.001;
    let best: { rec: OutcropRecord; dist: number } | null = null;
    for (let i = 0; i < this.outcrops.length; i++) {
      const rec = this.outcrops[i];
      if (nowSec < rec.cooldownUntil) continue;
      const dx = rec.x - playerPos.x;
      const dz = rec.z - playerPos.z;
      const dist = Math.hypot(dx, dz);
      const reach = 3.6 + rec.radius;
      if (dist > reach || dist < 0.2) continue;
      const dot = (dx * aimX + dz * aimZ) / dist;
      if (dot < 0.25 && dist > rec.radius + 1.4) continue;
      if (!best || dist < best.dist) {
        best = { rec, dist };
      }
    }
    if (!best) return null;
    return {
      id: best.rec.id,
      kind: best.rec.kind,
      label: best.rec.kind === 'obsidian' ? 'Obsidian Outcrop' : 'Volcanic Coal Seam',
      position: new THREE.Vector3(best.rec.x, best.rec.y + 0.9, best.rec.z),
    };
  }

  public markOutcropMined(id: string): void {
    const nowSec = performance.now() * 0.001;
    for (let i = 0; i < this.outcrops.length; i++) {
      if (this.outcrops[i].id === id) {
        this.outcrops[i].cooldownUntil = nowSec + 6.0;
        return;
      }
    }
  }

  /**
   * Finds the nearest scannable multi-era Conodont along the explorer's Bio-Scanner ray.
   */
  public findTargetedConodontInRay(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    maxDistance = 24.0
  ): ScannableConodontHit | null {
    if (!this.root.visible || this.conodonts.length === 0) return null;
    let best: ScannableConodontHit | null = null;
    let bestScore = Infinity;

    for (let i = 0; i < this.conodonts.length; i++) {
      const c = this.conodonts[i];
      const vx = c.curX - origin.x;
      const vy = c.curY - origin.y;
      const vz = c.curZ - origin.z;
      const dist = Math.hypot(vx, vy, vz);
      if (dist > maxDistance || dist < 0.4) continue;
      const fwd = vx * dir.x + vy * dir.y + vz * dir.z;
      if (fwd < 0.3) continue;
      const perp = Math.hypot(vx - dir.x * fwd, vy - dir.y * fwd, vz - dir.z * fwd);
      if (perp > 3.2) continue;
      const score = perp * 2.2 + dist * 0.15;
      if (score < bestScore) {
        bestScore = score;
        best = {
          speciesId: c.speciesId,
          name: c.name,
          eraLabel: c.eraLabel,
          waterZoneName: c.waterZoneName,
          position: new THREE.Vector3(c.curX, c.curY, c.curZ),
          distance: dist,
        };
      }
    }
    return best;
  }

  public dispose(): void {
    this.root.removeFromParent();
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
    this.waterMeshes.length = 0;
    this.outcrops.length = 0;
    this.conodonts.length = 0;
    this.steamSeeds.length = 0;
    this.canopyRecords.length = 0;
    this.fernRecords.length = 0;
    this.horsetailRecords.length = 0;
    this.built = false;
  }
}
