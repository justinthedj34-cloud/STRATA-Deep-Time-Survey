import * as THREE from 'three';
import { RealTerrainDEM } from './RealTerrainDEM';
import { AquaticBoundaryAI } from './AquaticBoundaryAI';
import { getActiveRegion } from './PermianCutlerBiome';
import { buildMergedVertexColoredBoxes } from './RigOptimizationUtils';

export type EdiacaranSpeciesId =
  | 'dickinsonia'
  | 'tribrachidium'
  | 'charniodiscus'
  | 'spriggina'
  | 'kimberella'
  | 'parvancorina';

export interface EdiacaranScanHit {
  id: string;
  speciesId: EdiacaranSpeciesId;
  label: string;
  position: THREE.Vector3;
}

interface EdiacaranSpecimen {
  id: string;
  speciesId: EdiacaranSpeciesId;
  position: THREE.Vector3;
  yaw: number;
  scale: number;
  phase: number;
  visible: boolean;
}

const MAX_MAT_PATCHES = 56;
const MAX_DICKINSONIA = 44;
const MAX_TRIBRACHIDIUM = 36;
const MAX_CHARNIODISCUS = 40;
const MAX_SPRIGGINA = 36;
const MAX_KIMBERELLA = 42;
const MAX_PARVANCORINA = 48;
const CULL_DIST = 62.0;
const REANCHOR_DIST = 70.0;

/**
 * EdiacaranNilpenaEcology
 * Shallow Precambrian microbial-mat seafloor community (~555 Ma · Nilpena, South Australia).
 * Strictly ZERO land plants, ZERO fish, ZERO insects, ZERO bones!
 * Renders 6 lightweight InstancedMeshes (castShadow = false):
 *  - Quilted ribbed oval Dickinsonia gliding slowly across cyanobacterial microbial mats
 *  - Three-fold triradial spiral Tribrachidium discs anchored to mature microbial mats
 *  - Tall swaying Charniodiscus / Arborea petalonamid fronds anchored by circular holdfast discs
 *  - Crescent-headed segmented Spriggina creeping across the microbial mat
 *  - Fluted ovoid Kimberella benthic grazers clustered on mature microbial mat beds
 *  - Anchor-shaped T-ridged Parvancorina current-orienters clustered on mature mat beds
 * All 6 are directly scannable with [5] Bio-Scanner!
 */
export class EdiacaranNilpenaEcology {
  private scene: THREE.Scene;
  private active = false;
  private seeded = false;
  private reanchorTimer = 1.5;

  private matPatches: EdiacaranSpecimen[] = [];
  private dickinsonias: EdiacaranSpecimen[] = [];
  private tribrachidia: EdiacaranSpecimen[] = [];
  private charniodisci: EdiacaranSpecimen[] = [];
  private sprigginas: EdiacaranSpecimen[] = [];
  private kimberellas: EdiacaranSpecimen[] = [];
  private parvancorinas: EdiacaranSpecimen[] = [];

  private matGeo: THREE.BufferGeometry;
  private matMat: THREE.MeshStandardMaterial;
  private matMesh: THREE.InstancedMesh;

  private dickGeo: THREE.BufferGeometry;
  private dickMat: THREE.MeshStandardMaterial;
  private dickMesh: THREE.InstancedMesh;

  private tribGeo: THREE.BufferGeometry;
  private tribMat: THREE.MeshStandardMaterial;
  private tribMesh: THREE.InstancedMesh;

  private charnioGeo: THREE.BufferGeometry;
  private charnioMat: THREE.MeshStandardMaterial;
  private charnioMesh: THREE.InstancedMesh;

  private sprigGeo: THREE.BufferGeometry;
  private sprigMat: THREE.MeshStandardMaterial;
  private sprigMesh: THREE.InstancedMesh;

  private kimbGeo: THREE.BufferGeometry;
  private kimbMat: THREE.MeshStandardMaterial;
  private kimbMesh: THREE.InstancedMesh;

  private parvanGeo: THREE.BufferGeometry;
  private parvanMat: THREE.MeshStandardMaterial;
  private parvanMesh: THREE.InstancedMesh;

  private readonly dummy = new THREE.Object3D();

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.active = getActiveRegion() === 'ediacaran_nilpena';

    // 0. Textured dark golden-olive Cyanobacterial Microbial Mat beds (shallow seabed 5m-60m)
    this.matGeo = buildMergedVertexColoredBoxes([
      { size: [1.65, 0.026, 1.45], pos: [0, 0.012, 0], rot: [0, 0.2, 0], colorHex: '#3c4218' },
      { size: [1.18, 0.034, 1.05], pos: [0.22, 0.018, -0.14], rot: [0, -0.35, 0], colorHex: '#4f5422' },
      { size: [0.85, 0.038, 0.82], pos: [-0.28, 0.020, 0.24], rot: [0, 0.55, 0], colorHex: '#5e5d28' },
      { size: [0.46, 0.044, 0.42], pos: [0.12, 0.024, 0.18], rot: [0, 0.15, 0], colorHex: '#2f3514' },
    ]);
    this.matMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.86,
      metalness: 0.02,
    });
    this.matMesh = new THREE.InstancedMesh(this.matGeo, this.matMat, MAX_MAT_PATCHES);
    this.matMesh.name = 'EdiacaranMicrobialMat_Instanced';
    this.matMesh.castShadow = false;
    this.matMesh.receiveShadow = true;
    this.matMesh.frustumCulled = false;
    this.matMesh.count = 0;

    // 1. Dickinsonia costata — flat quilted ribbed oval mat with radiating isomer segments
    const dickBoxes: Array<{ size: [number, number, number]; pos: [number, number, number]; colorHex: string }> = [
      { size: [0.58, 0.028, 0.78], pos: [0, 0.018, 0], colorHex: '#c8a67b' },
      { size: [0.035, 0.036, 0.74], pos: [0, 0.024, 0], colorHex: '#8c6946' }, // central midline furrow
    ];
    for (let r = -5; r <= 5; r++) {
      const z = r * 0.066;
      const w = 0.56 * Math.sqrt(Math.max(0.12, 1.0 - (r / 6.0) * (r / 6.0)));
      dickBoxes.push({
        size: [w, 0.034, 0.032],
        pos: [0, 0.025, z],
        colorHex: r % 2 === 0 ? '#dfb98c' : '#b28c62',
      });
    }
    this.dickGeo = buildMergedVertexColoredBoxes(dickBoxes);
    this.dickMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.68,
      metalness: 0.04,
    });
    this.dickMesh = new THREE.InstancedMesh(this.dickGeo, this.dickMat, MAX_DICKINSONIA);
    this.dickMesh.name = 'EdiacaranDickinsonia_Instanced';
    this.dickMesh.castShadow = false;
    this.dickMesh.receiveShadow = true;
    this.dickMesh.frustumCulled = false;
    this.dickMesh.count = 0;

    // 2. Tribrachidium heraldicum — three-fold triradial spiral disc anchored flat to the mat
    const tribBoxes: Array<{
      size: [number, number, number];
      pos: [number, number, number];
      rot?: [number, number, number];
      colorHex: string;
    }> = [
      { size: [0.34, 0.026, 0.34], pos: [0, 0.014, 0], colorHex: '#9d7652' },
      { size: [0.28, 0.032, 0.28], pos: [0, 0.018, 0], rot: [0, Math.PI * 0.25, 0], colorHex: '#b88b5e' },
      { size: [0.065, 0.046, 0.065], pos: [0, 0.028, 0], colorHex: '#e6c08a' },
    ];
    for (let arm = 0; arm < 3; arm++) {
      const baseAng = (arm / 3) * Math.PI * 2;
      for (let seg = 0; seg < 4; seg++) {
        const theta = baseAng + seg * 0.38;
        const r = 0.045 + seg * 0.034;
        tribBoxes.push({
          size: [0.042 - seg * 0.005, 0.042 - seg * 0.004, 0.056],
          pos: [Math.cos(theta) * r, 0.026 + (3 - seg) * 0.003, Math.sin(theta) * r],
          rot: [0, -theta + 0.55, 0],
          colorHex: seg % 2 === 0 ? '#eab87d' : '#c99057',
        });
      }
    }
    this.tribGeo = buildMergedVertexColoredBoxes(tribBoxes);
    this.tribMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.64,
      metalness: 0.04,
    });
    this.tribMesh = new THREE.InstancedMesh(this.tribGeo, this.tribMat, MAX_TRIBRACHIDIUM);
    this.tribMesh.name = 'EdiacaranTribrachidium_Instanced';
    this.tribMesh.castShadow = false;
    this.tribMesh.receiveShadow = true;
    this.tribMesh.frustumCulled = false;
    this.tribMesh.count = 0;

    // 3. Charniodiscus / Arborea — circular holdfast disc + slender stalk + ribbed vertical leaf frond
    const charnioBoxes: Array<{ size: [number, number, number]; pos: [number, number, number]; colorHex: string }> = [
      { size: [0.22, 0.04, 0.22], pos: [0, 0.02, 0], colorHex: '#8d7355' }, // holdfast disc
      { size: [0.045, 0.34, 0.045], pos: [0, 0.18, 0], colorHex: '#a98d6c' }, // stalk
      { size: [0.04, 0.96, 0.04], pos: [0, 0.72, 0], colorHex: '#d9c29c' }, // central rachis
    ];
    for (let f = 0; f < 9; f++) {
      const t = f / 8;
      const span = 0.32 * Math.sin(Math.PI * (0.15 + t * 0.78));
      charnioBoxes.push({
        size: [span, 0.075, 0.028],
        pos: [0, 0.34 + f * 0.095, 0],
        colorHex: f % 2 === 0 ? '#c9a679' : '#94b09e',
      });
    }
    this.charnioGeo = buildMergedVertexColoredBoxes(charnioBoxes);
    this.charnioMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.58,
      metalness: 0.04,
    });
    this.charnioMesh = new THREE.InstancedMesh(this.charnioGeo, this.charnioMat, MAX_CHARNIODISCUS);
    this.charnioMesh.name = 'EdiacaranCharniodiscus_Instanced';
    this.charnioMesh.castShadow = false;
    this.charnioMesh.receiveShadow = true;
    this.charnioMesh.frustumCulled = false;
    this.charnioMesh.count = 0;

    // 4. Spriggina floundersi — crescent-shaped head shield + tapering alternating segments
    const sprigBoxes: Array<{ size: [number, number, number]; pos: [number, number, number]; rot?: [number, number, number]; colorHex: string }> = [
      { size: [0.18, 0.036, 0.08], pos: [0, 0.022, 0.22], colorHex: '#d6a46c' },
      { size: [0.06, 0.032, 0.11], pos: [-0.085, 0.020, 0.17], rot: [0, 0.25, 0], colorHex: '#c08b55' },
      { size: [0.06, 0.032, 0.11], pos: [0.085, 0.020, 0.17], rot: [0, -0.25, 0], colorHex: '#c08b55' },
    ];
    for (let s = 0; s < 8; s++) {
      const t = s / 7;
      const w = THREE.MathUtils.lerp(0.14, 0.036, t);
      sprigBoxes.push({
        size: [w, 0.030, 0.042],
        pos: [0, 0.018, 0.15 - s * 0.052],
        colorHex: s % 2 === 0 ? '#d8b482' : '#9c734b',
      });
    }
    this.sprigGeo = buildMergedVertexColoredBoxes(sprigBoxes);
    this.sprigMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.62,
      metalness: 0.06,
    });
    this.sprigMesh = new THREE.InstancedMesh(this.sprigGeo, this.sprigMat, MAX_SPRIGGINA);
    this.sprigMesh.name = 'EdiacaranSpriggina_Instanced';
    this.sprigMesh.castShadow = false;
    this.sprigMesh.receiveShadow = true;
    this.sprigMesh.frustumCulled = false;
    this.sprigMesh.count = 0;

    // 5. Kimberella quadrata — fluted ovoid benthic grazer with ribbed shell-like hood
    const kimbBoxes: Array<{ size: [number, number, number]; pos: [number, number, number]; colorHex: string }> = [
      { size: [0.22, 0.030, 0.32], pos: [0, 0.016, 0], colorHex: '#7d5b49' }, // outer fluted rim
      { size: [0.16, 0.046, 0.25], pos: [0, 0.028, -0.01], colorHex: '#c2906c' }, // central oval hood
      { size: [0.10, 0.054, 0.16], pos: [0, 0.038, -0.02], colorHex: '#e3b58c' }, // arched dorsal crest
      { size: [0.055, 0.024, 0.075], pos: [0, 0.014, 0.17], colorHex: '#9e6b4f' }, // anterior feeding hood
    ];
    for (let r = -3; r <= 3; r++) {
      kimbBoxes.push({
        size: [0.23, 0.018, 0.018],
        pos: [0, 0.018, r * 0.042],
        colorHex: r % 2 === 0 ? '#a87658' : '#855a44',
      });
    }
    this.kimbGeo = buildMergedVertexColoredBoxes(kimbBoxes);
    this.kimbMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.64,
      metalness: 0.05,
    });
    this.kimbMesh = new THREE.InstancedMesh(this.kimbGeo, this.kimbMat, MAX_KIMBERELLA);
    this.kimbMesh.name = 'EdiacaranKimberella_Instanced';
    this.kimbMesh.castShadow = false;
    this.kimbMesh.receiveShadow = true;
    this.kimbMesh.frustumCulled = false;
    this.kimbMesh.count = 0;

    // 6. Parvancorina minchami — tiny anchor-shaped / T-ridged benthic current-orienter
    const parvanBoxes: Array<{
      size: [number, number, number];
      pos: [number, number, number];
      rot?: [number, number, number];
      colorHex: string;
    }> = [
      { size: [0.15, 0.018, 0.18], pos: [0, 0.010, 0], colorHex: '#a89270' }, // shield base
      { size: [0.16, 0.030, 0.032], pos: [0, 0.020, 0.052], colorHex: '#e8c996' }, // anterior T-bar
      { size: [0.045, 0.028, 0.042], pos: [-0.078, 0.018, 0.028], rot: [0, 0.45, 0], colorHex: '#d9b57e' },
      { size: [0.045, 0.028, 0.042], pos: [0.078, 0.018, 0.028], rot: [0, -0.45, 0], colorHex: '#d9b57e' },
      { size: [0.034, 0.032, 0.135], pos: [0, 0.022, -0.020], colorHex: '#f0d6a8' }, // axial anchor keel
    ];
    this.parvanGeo = buildMergedVertexColoredBoxes(parvanBoxes);
    this.parvanMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.62,
      metalness: 0.05,
    });
    this.parvanMesh = new THREE.InstancedMesh(this.parvanGeo, this.parvanMat, MAX_PARVANCORINA);
    this.parvanMesh.name = 'EdiacaranParvancorina_Instanced';
    this.parvanMesh.castShadow = false;
    this.parvanMesh.receiveShadow = true;
    this.parvanMesh.frustumCulled = false;
    this.parvanMesh.count = 0;

    if (this.active) {
      this.scene.add(this.matMesh);
      this.scene.add(this.dickMesh);
      this.scene.add(this.tribMesh);
      this.scene.add(this.charnioMesh);
      this.scene.add(this.sprigMesh);
      this.scene.add(this.kimbMesh);
      this.scene.add(this.parvanMesh);
    }
  }

  private pickSeafloorSpotNear(px: number, pz: number, seed: number): THREE.Vector3 | null {
    // Prioritize clear shallow shelf (5m to 58m of explorer, strictly submerged -0.28m to -4.6m)
    for (let tries = 0; tries < 28; tries++) {
      const ang = ((seed * 137.508 + tries * 47.3) % 360) * (Math.PI / 180);
      const rad = 5.2 + ((seed * 13.7 + tries * 7.9) % 52.8);
      const x = px + Math.cos(ang) * rad;
      const z = pz + Math.sin(ang) * rad;
      const y = RealTerrainDEM.getTerrainHeight(x, z);
      const wy = AquaticBoundaryAI.getEffectiveWaterLevelAt(x, z);
      if (y < wy - 0.28 && y > wy - 4.8) {
        return new THREE.Vector3(x, y + 0.02, z);
      }
    }
    return null;
  }

  /** Helper to keep tiny grazers clustered around submerged microbial mat beds */
  private pickClusteredMatSpot(
    px: number,
    pz: number,
    clusterCenters: THREE.Vector3[],
    seed: number,
    spreadRadius: number
  ): THREE.Vector3 | null {
    if (clusterCenters.length > 0) {
      for (let t = 0; t < 6; t++) {
        const center = clusterCenters[(seed + t) % clusterCenters.length];
        const ang = ((seed + t * 19) * 2.3999) % (Math.PI * 2);
        const rad = 0.45 + (((seed + t) * 0.73) % spreadRadius);
        const x = center.x + Math.cos(ang) * rad;
        const z = center.z + Math.sin(ang) * rad;
        const y = RealTerrainDEM.getTerrainHeight(x, z);
        const wy = AquaticBoundaryAI.getEffectiveWaterLevelAt(x, z);
        if (y < wy - 0.28 && y > wy - 4.8) {
          return new THREE.Vector3(x, y + 0.02, z);
        }
      }
    }
    return this.pickSeafloorSpotNear(px, pz, seed);
  }

  /** Re-grounds all microbial mat beds and Ediacaran organisms after DEM/heightfield updates. */
  public reground(): void {
    if (!this.active || !this.seeded) return;
    const snapList = (arr: EdiacaranSpecimen[], seedOffset: number) => {
      for (let i = 0; i < arr.length; i++) {
        const item = arr[i];
        const y = RealTerrainDEM.getTerrainHeight(item.position.x, item.position.z);
        const wy = AquaticBoundaryAI.getEffectiveWaterLevelAt(item.position.x, item.position.z);
        if (y < wy - 0.25 && y > wy - 4.8) {
          item.position.y = y + 0.02;
          item.visible = true;
        } else {
          const relocated = this.pickSeafloorSpotNear(item.position.x, item.position.z, seedOffset + i);
          if (relocated) {
            item.position.copy(relocated);
            item.visible = true;
          } else {
            item.visible = false;
          }
        }
      }
    };
    snapList(this.matPatches, 7);
    snapList(this.dickinsonias, 17);
    snapList(this.tribrachidia, 65);
    snapList(this.charniodisci, 210);
    snapList(this.sprigginas, 110);
    snapList(this.kimberellas, 310);
    snapList(this.parvancorinas, 410);
  }

  public update(delta: number, playerPos: THREE.Vector3): void {
    if (!this.active) return;

    if (!this.seeded) {
      this.seeded = true;
      for (let i = 0; i < MAX_MAT_PATCHES; i++) {
        const pos = this.pickSeafloorSpotNear(playerPos.x, playerPos.z, i + 7);
        this.matPatches.push({
          id: `edi_mat_${i}`,
          speciesId: 'dickinsonia',
          position: pos ?? new THREE.Vector3(playerPos.x, -999, playerPos.z),
          yaw: (i * 1.47) % (Math.PI * 2),
          scale: 0.9 + ((i * 0.37) % 1.35),
          phase: i * 0.5,
          visible: pos !== null,
        });
      }
      const matCenters = this.matPatches.filter((m) => m.visible).map((m) => m.position);

      for (let i = 0; i < MAX_DICKINSONIA; i++) {
        const pos = this.pickClusteredMatSpot(playerPos.x, playerPos.z, matCenters, i + 1, 2.2);
        this.dickinsonias.push({
          id: `edi_dick_${i}`,
          speciesId: 'dickinsonia',
          position: pos ?? new THREE.Vector3(playerPos.x, -999, playerPos.z),
          yaw: (i * 1.93) % (Math.PI * 2),
          scale: 0.78 + ((i * 0.29) % 1.05),
          phase: i * 0.7,
          visible: pos !== null,
        });
      }
      const matClusters =
        matCenters.length > 0
          ? matCenters.slice(0, 18)
          : this.dickinsonias.filter((d) => d.visible).slice(0, 12).map((d) => d.position);

      for (let i = 0; i < MAX_TRIBRACHIDIUM; i++) {
        const pos = this.pickClusteredMatSpot(playerPos.x, playerPos.z, matClusters, i + 55, 3.2);
        this.tribrachidia.push({
          id: `edi_trib_${i}`,
          speciesId: 'tribrachidium',
          position: pos ?? new THREE.Vector3(playerPos.x, -999, playerPos.z),
          yaw: (i * 1.61) % (Math.PI * 2),
          scale: 0.84 + ((i * 0.21) % 0.65),
          phase: i * 0.95,
          visible: pos !== null,
        });
      }
      for (let i = 0; i < MAX_CHARNIODISCUS; i++) {
        const pos = this.pickClusteredMatSpot(playerPos.x, playerPos.z, matClusters, i + 201, 3.6);
        this.charniodisci.push({
          id: `edi_charnio_${i}`,
          speciesId: 'charniodiscus',
          position: pos ?? new THREE.Vector3(playerPos.x, -999, playerPos.z),
          yaw: (i * 2.71) % (Math.PI * 2),
          scale: 0.85 + ((i * 0.31) % 0.92),
          phase: i * 0.85,
          visible: pos !== null,
        });
      }
      for (let i = 0; i < MAX_SPRIGGINA; i++) {
        const pos = this.pickClusteredMatSpot(playerPos.x, playerPos.z, matClusters, i + 101, 3.4);
        this.sprigginas.push({
          id: `edi_sprig_${i}`,
          speciesId: 'spriggina',
          position: pos ?? new THREE.Vector3(playerPos.x, -999, playerPos.z),
          yaw: (i * 2.41) % (Math.PI * 2),
          scale: 0.98 + ((i * 0.23) % 0.65),
          phase: i * 1.1,
          visible: pos !== null,
        });
      }
      for (let i = 0; i < MAX_KIMBERELLA; i++) {
        const pos = this.pickClusteredMatSpot(playerPos.x, playerPos.z, matClusters, i + 301, 3.0);
        this.kimberellas.push({
          id: `edi_kimb_${i}`,
          speciesId: 'kimberella',
          position: pos ?? new THREE.Vector3(playerPos.x, -999, playerPos.z),
          yaw: (i * 2.09) % (Math.PI * 2),
          scale: 0.88 + ((i * 0.27) % 0.58),
          phase: i * 1.35,
          visible: pos !== null,
        });
      }
      for (let i = 0; i < MAX_PARVANCORINA; i++) {
        const pos = this.pickClusteredMatSpot(playerPos.x, playerPos.z, matClusters, i + 401, 2.6);
        this.parvancorinas.push({
          id: `edi_parvan_${i}`,
          speciesId: 'parvancorina',
          position: pos ?? new THREE.Vector3(playerPos.x, -999, playerPos.z),
          // Parvancorina orients roughly parallel to paleocurrent (~0.42 rad) with slight local variation
          yaw: 0.42 + ((i % 7) - 3) * 0.08,
          scale: 0.90 + ((i * 0.19) % 0.55),
          phase: i * 0.65,
          visible: pos !== null,
        });
      }
    }

    const dt = Math.min(delta, 0.05);
    const now = performance.now() * 0.001;

    this.reanchorTimer -= dt;
    if (this.reanchorTimer <= 0) {
      this.reanchorTimer = 2.2;
      const reanchor = (arr: EdiacaranSpecimen[], offset: number) => {
        for (let i = 0; i < arr.length; i++) {
          const item = arr[i];
          if (!item.visible || Math.hypot(item.position.x - playerPos.x, item.position.z - playerPos.z) > REANCHOR_DIST) {
            const spot = this.pickSeafloorSpotNear(playerPos.x, playerPos.z, offset + i + Math.floor(now));
            if (spot) {
              item.position.copy(spot);
              item.visible = true;
            } else {
              item.visible = false;
            }
          }
        }
      };
      reanchor(this.matPatches, 7);
      reanchor(this.dickinsonias, 10);
      reanchor(this.tribrachidia, 65);
      reanchor(this.charniodisci, 210);
      reanchor(this.sprigginas, 110);
      reanchor(this.kimberellas, 310);
      reanchor(this.parvancorinas, 410);
    }

    // 0. Microbial Mat patches (dark golden-olive quilted beds anchored strictly underwater)
    let mVis = 0;
    for (const m of this.matPatches) {
      if (!m.visible || Math.hypot(m.position.x - playerPos.x, m.position.z - playerPos.z) > CULL_DIST) {
        continue;
      }
      this.dummy.position.copy(m.position);
      this.dummy.rotation.set(0, m.yaw, 0);
      this.dummy.scale.set(m.scale, 1.0, m.scale);
      this.dummy.updateMatrix();
      this.matMesh.setMatrixAt(mVis++, this.dummy.matrix);
    }
    this.matMesh.count = mVis;
    this.matMesh.visible = mVis > 0;
    if (mVis > 0) this.matMesh.instanceMatrix.needsUpdate = true;

    // 1. Dickinsonia (quilted mat-grazer sliding slowly & pulsing gently across microbial mats)
    let dVis = 0;
    for (const d of this.dickinsonias) {
      if (Math.hypot(d.position.x - playerPos.x, d.position.z - playerPos.z) > CULL_DIST) {
        d.visible = false;
        continue;
      }
      d.visible = true;
      const nx = d.position.x + Math.sin(d.yaw) * 0.020 * dt;
      const nz = d.position.z + Math.cos(d.yaw) * 0.020 * dt;
      const ny = RealTerrainDEM.getTerrainHeight(nx, nz);
      const wy = AquaticBoundaryAI.getEffectiveWaterLevelAt(nx, nz);
      if (ny < wy - 0.25) {
        d.position.set(nx, ny + 0.02, nz);
      } else {
        d.yaw += 1.4;
      }
      const pulse = 1.0 + Math.sin(now * 0.8 + d.phase) * 0.028;
      this.dummy.position.copy(d.position);
      this.dummy.rotation.set(0, d.yaw, 0);
      this.dummy.scale.set(d.scale * pulse, d.scale, d.scale * pulse);
      this.dummy.updateMatrix();
      this.dickMesh.setMatrixAt(dVis++, this.dummy.matrix);
    }
    this.dickMesh.count = dVis;
    this.dickMesh.visible = dVis > 0;
    if (dVis > 0) this.dickMesh.instanceMatrix.needsUpdate = true;

    // 2. Tribrachidium (anchored three-fold spiral disc gently breathing on the microbial mat)
    let tVis = 0;
    for (const t of this.tribrachidia) {
      if (Math.hypot(t.position.x - playerPos.x, t.position.z - playerPos.z) > CULL_DIST) {
        t.visible = false;
        continue;
      }
      t.visible = true;
      const pulse = 1.0 + Math.sin(now * 0.95 + t.phase) * 0.022;
      this.dummy.position.copy(t.position);
      this.dummy.rotation.set(0, t.yaw, 0);
      this.dummy.scale.set(t.scale * pulse, t.scale, t.scale * pulse);
      this.dummy.updateMatrix();
      this.tribMesh.setMatrixAt(tVis++, this.dummy.matrix);
    }
    this.tribMesh.count = tVis;
    this.tribMesh.visible = tVis > 0;
    if (tVis > 0) this.tribMesh.instanceMatrix.needsUpdate = true;

    // 3. Charniodiscus / Arborea (graceful rhythmic sway in Precambrian bottom currents)
    let cVis = 0;
    for (const c of this.charniodisci) {
      if (Math.hypot(c.position.x - playerPos.x, c.position.z - playerPos.z) > CULL_DIST) {
        c.visible = false;
        continue;
      }
      c.visible = true;
      const swayX = Math.sin(now * 1.05 + c.phase) * 0.16;
      const swayZ = Math.cos(now * 0.85 + c.phase * 1.2) * 0.12;
      this.dummy.position.copy(c.position);
      this.dummy.rotation.set(swayX, c.yaw, swayZ);
      this.dummy.scale.setScalar(c.scale);
      this.dummy.updateMatrix();
      this.charnioMesh.setMatrixAt(cVis++, this.dummy.matrix);
    }
    this.charnioMesh.count = cVis;
    this.charnioMesh.visible = cVis > 0;
    if (cVis > 0) this.charnioMesh.instanceMatrix.needsUpdate = true;

    // 4. Spriggina (slow undulating creep across microbial mat)
    let sVis = 0;
    for (const s of this.sprigginas) {
      if (Math.hypot(s.position.x - playerPos.x, s.position.z - playerPos.z) > CULL_DIST) {
        s.visible = false;
        continue;
      }
      s.visible = true;
      const nx = s.position.x + Math.sin(s.yaw) * 0.035 * dt;
      const nz = s.position.z + Math.cos(s.yaw) * 0.035 * dt;
      const ny = RealTerrainDEM.getTerrainHeight(nx, nz);
      const wy = AquaticBoundaryAI.getEffectiveWaterLevelAt(nx, nz);
      if (ny < wy - 0.25) {
        s.position.set(nx, ny + 0.02, nz);
      } else {
        s.yaw += 1.6;
      }
      this.dummy.position.copy(s.position);
      this.dummy.rotation.set(0, s.yaw + Math.sin(now * 1.4 + s.phase) * 0.09, 0);
      this.dummy.scale.setScalar(s.scale);
      this.dummy.updateMatrix();
      this.sprigMesh.setMatrixAt(sVis++, this.dummy.matrix);
    }
    this.sprigMesh.count = sVis;
    this.sprigMesh.visible = sVis > 0;
    if (sVis > 0) this.sprigMesh.instanceMatrix.needsUpdate = true;

    // 5. Kimberella (slow benthic mat grazer leaving faint mat trails)
    let kVis = 0;
    for (const k of this.kimberellas) {
      if (Math.hypot(k.position.x - playerPos.x, k.position.z - playerPos.z) > CULL_DIST) {
        k.visible = false;
        continue;
      }
      k.visible = true;
      const nx = k.position.x + Math.sin(k.yaw) * 0.014 * dt;
      const nz = k.position.z + Math.cos(k.yaw) * 0.014 * dt;
      const ny = RealTerrainDEM.getTerrainHeight(nx, nz);
      const wy = AquaticBoundaryAI.getEffectiveWaterLevelAt(nx, nz);
      if (ny < wy - 0.25) {
        k.position.set(nx, ny + 0.02, nz);
      } else {
        k.yaw += 1.3;
      }
      this.dummy.position.copy(k.position);
      this.dummy.rotation.set(0, k.yaw + Math.sin(now * 0.9 + k.phase) * 0.04, 0);
      this.dummy.scale.setScalar(k.scale);
      this.dummy.updateMatrix();
      this.kimbMesh.setMatrixAt(kVis++, this.dummy.matrix);
    }
    this.kimbMesh.count = kVis;
    this.kimbMesh.visible = kVis > 0;
    if (kVis > 0) this.kimbMesh.instanceMatrix.needsUpdate = true;

    // 6. Parvancorina (anchor-shaped current-orienter vibrating subtly in seafloor flow)
    let pVis = 0;
    for (const p of this.parvancorinas) {
      if (Math.hypot(p.position.x - playerPos.x, p.position.z - playerPos.z) > CULL_DIST) {
        p.visible = false;
        continue;
      }
      p.visible = true;
      this.dummy.position.copy(p.position);
      this.dummy.rotation.set(0, p.yaw + Math.sin(now * 1.1 + p.phase) * 0.05, 0);
      this.dummy.scale.setScalar(p.scale);
      this.dummy.updateMatrix();
      this.parvanMesh.setMatrixAt(pVis++, this.dummy.matrix);
    }
    this.parvanMesh.count = pVis;
    this.parvanMesh.visible = pVis > 0;
    if (pVis > 0) this.parvanMesh.instanceMatrix.needsUpdate = true;
  }

  public findTargetInRay(
    rayOrigin: THREE.Vector3,
    rayDir: THREE.Vector3,
    maxDist = 18.0
  ): EdiacaranScanHit | null {
    if (!this.active) return null;
    let best: EdiacaranScanHit | null = null;
    let bestScore = Infinity;

    const testList = (list: EdiacaranSpecimen[], label: string, yOff: number) => {
      for (const item of list) {
        if (!item.visible) continue;
        const vx = item.position.x - rayOrigin.x;
        const vy = item.position.y + yOff - rayOrigin.y;
        const vz = item.position.z - rayOrigin.z;
        const fwd = vx * rayDir.x + vy * rayDir.y + vz * rayDir.z;
        if (fwd < 0.3 || fwd > maxDist) continue;
        const perp = Math.hypot(vx - rayDir.x * fwd, vy - rayDir.y * fwd, vz - rayDir.z * fwd);
        if (perp > 1.35) continue;
        const score = perp * 3.0 + fwd * 0.1;
        if (score < bestScore) {
          bestScore = score;
          best = {
            id: item.id,
            speciesId: item.speciesId,
            label,
            position: item.position,
          };
        }
      }
    };

    testList(this.dickinsonias, 'Dickinsonia costata (Ediacaran)', 0.08);
    testList(this.tribrachidia, 'Tribrachidium heraldicum (Ediacaran)', 0.07);
    testList(this.charniodisci, 'Charniodiscus / Arborea Frond', 0.45);
    testList(this.sprigginas, 'Spriggina floundersi (Ediacaran)', 0.08);
    testList(this.kimberellas, 'Kimberella quadrata (Ediacaran)', 0.07);
    testList(this.parvancorinas, 'Parvancorina minchami (Ediacaran)', 0.06);
    return best;
  }

  public dispose(): void {
    if (this.active) {
      this.scene.remove(this.matMesh);
      this.scene.remove(this.dickMesh);
      this.scene.remove(this.tribMesh);
      this.scene.remove(this.charnioMesh);
      this.scene.remove(this.sprigMesh);
      this.scene.remove(this.kimbMesh);
      this.scene.remove(this.parvanMesh);
    }
    this.matGeo.dispose();
    this.matMat.dispose();
    this.matMesh.dispose();
    this.dickGeo.dispose();
    this.dickMat.dispose();
    this.dickMesh.dispose();
    this.tribGeo.dispose();
    this.tribMat.dispose();
    this.tribMesh.dispose();
    this.charnioGeo.dispose();
    this.charnioMat.dispose();
    this.charnioMesh.dispose();
    this.sprigGeo.dispose();
    this.sprigMat.dispose();
    this.sprigMesh.dispose();
    this.kimbGeo.dispose();
    this.kimbMat.dispose();
    this.kimbMesh.dispose();
    this.parvanGeo.dispose();
    this.parvanMat.dispose();
    this.parvanMesh.dispose();
    this.matPatches = [];
    this.dickinsonias = [];
    this.tribrachidia = [];
    this.charniodisci = [];
    this.sprigginas = [];
    this.kimberellas = [];
    this.parvancorinas = [];
  }
}
