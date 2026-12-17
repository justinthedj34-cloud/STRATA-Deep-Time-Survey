import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ExpeditionRegionId } from '../types/paleo';
import {
  classifyObsidianCalderaSubBiome,
  classifyUnifiedContinentRegion,
} from './EromangaBiome';
import { resolvePuzzleZoneAtWorldPos, SiteStrataHorizonId } from './PrehistoricEarthAtlas';

export type PrehistoricFlowerSpecies =
  | 'leefructus_mirus'
  | 'archaeanthus_linnenbergeri'
  | 'montsechia_vidalii';

export type PrehistoricInsectSpecies =
  | 'oregramma_illecebrosa'
  | 'meganeura_monyi'
  | 'duncanovelia_extensa';

export interface GatherableFlowerHit {
  id: string;
  floraKind: PrehistoricFlowerSpecies;
  label: string;
  x: number;
  y: number;
  z: number;
  distSq: number;
}

export interface MicroEcologyScanTarget {
  type: 'flora' | 'fauna';
  id: string; // floraKind (e.g. 'leefructus_mirus') or fauna species id (e.g. 'oregramma_illecebrosa')
  label: string;
  x: number;
  y: number;
  z: number;
  distance: number;
}

interface FlowerNode {
  id: string;
  kind: PrehistoricFlowerSpecies;
  label: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  harvestedUntil: number;
}

interface InsectNode {
  id: string;
  speciesId: PrehistoricInsectSpecies;
  label: string;
  baseX: number;
  baseY: number;
  baseZ: number;
  x: number;
  y: number;
  z: number;
  orbitRx: number;
  orbitRz: number;
  speed: number;
  phase: number;
  scale: number;
  flapSpeed: number;
  yaw: number;
  bodyHex: number;
  wingHex: number;
}

const MAX_FLOWER_INSTANCES = 18;
const MAX_INSECT_INSTANCES = 20;

const LEEFRUCTUS_ZONES = new Set(['jehol_chaoyang_cn', 'yixian_jehol_lakes_cn']);
const ARCHAEANTHUS_ZONES = new Set([
  'niobrara_chalk_kansas_usa',
  'weyburn_souris_sk',
  'wakaw_south_sask_sk',
  'east_prince_albert_forks_sk',
  'borden_north_sask_sk',
  'vonda_aberdeen_sk',
  'emma_lake_spruce_home_sk',
  'candle_lake_sk',
  'fort_a_la_corne_sk',
  'south_montreal_molanosa_sk',
  'montreal_lake_sk',
  'delaronde_big_river_sk',
  'bittern_waskesiu_sk',
  'narrow_hills_sk',
  'hell_creek_mt',
  'hell_creek_garfield',
  'two_medicine_mt',
  'two_medicine_bynum',
  'two_medicine_landslide_butte',
  'two_medicine_upper_mt_usa',
]);
const MONTSECHIA_ZONES = new Set([
  'lo_hueco_cuenca_spain',
  'lano_trevino_spain',
  'tremp_basin',
  'golmayo_basin',
]);
const MONTSECHIA_REGIONS = new Set<ExpeditionRegionId>(['tremp_basin', 'golmayo_basin']);

function colorizeGeo(geo: THREE.BufferGeometry, hex: number): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const count = g.attributes.position.count;
  const colors = new Float32Array(count * 3);
  const c = new THREE.Color(hex);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

function makeLeefructusGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const addBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    hex: number,
    rx = 0,
    ry = 0,
    rz = 0
  ) => {
    const box = new THREE.BoxGeometry(w, h, d);
    if (rx) box.rotateX(rx);
    if (ry) box.rotateY(ry);
    if (rz) box.rotateZ(rz);
    box.translate(x, y, z);
    parts.push(colorizeGeo(box, hex));
  };
  // ~18cm tall marsh plant with 5-lobed basal leaves & 5-petal golden cup flower
  addBox(0.032, 0.22, 0.032, 0, 0.11, 0, 0x3b6e35);
  addBox(0.024, 0.16, 0.024, 0.06, 0.09, 0.04, 0x437a3b, 0.18, 0, -0.35);
  addBox(0.024, 0.16, 0.024, -0.06, 0.09, -0.04, 0x437a3b, -0.18, 0, 0.35);
  for (let i = 0; i < 5; i++) {
    const ang = (i / 5) * Math.PI * 2;
    addBox(0.11, 0.018, 0.065, Math.cos(ang) * 0.095, 0.055, Math.sin(ang) * 0.095, 0x4c8c3e, 0, -ang, 0.1);
    addBox(0.072, 0.02, 0.052, Math.cos(ang) * 0.052, 0.232, Math.sin(ang) * 0.052, 0xf2b830, 0.18, -ang, 0.15);
  }
  addBox(0.055, 0.032, 0.055, 0, 0.222, 0, 0xc77d14);
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged;
}

function makeArchaeanthusGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const addBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    hex: number,
    rx = 0,
    ry = 0,
    rz = 0
  ) => {
    const box = new THREE.BoxGeometry(w, h, d);
    if (rx) box.rotateX(rx);
    if (ry) box.rotateY(ry);
    if (rz) box.rotateZ(rz);
    box.translate(x, y, z);
    parts.push(colorizeGeo(box, hex));
  };
  // ~1.3m early magnolia-relative shrub with creamy tulip-shaped petals & cone-like fruit
  addBox(0.14, 0.85, 0.14, 0, 0.425, 0, 0x6b533b);
  addBox(0.095, 0.56, 0.095, 0.22, 0.78, 0.09, 0x735b42, 0.15, 0, -0.42);
  addBox(0.095, 0.54, 0.095, -0.2, 0.76, -0.08, 0x735b42, -0.15, 0, 0.42);
  addBox(0.32, 0.055, 0.18, 0.28, 0.88, 0.16, 0x3b6e3c, 0.1, 0.2, -0.18);
  addBox(0.32, 0.055, 0.18, -0.28, 0.84, -0.12, 0x457c46, -0.1, -0.2, 0.18);
  addBox(0.28, 0.05, 0.16, 0.06, 0.8, -0.25, 0x4b874c, -0.12, 1.2, 0.12);
  // Creamy parchment tulip petals (never plain white!)
  addBox(0.15, 0.24, 0.15, 0, 1.0, 0, 0xf2e4c2);
  addBox(0.13, 0.2, 0.13, 0.26, 1.04, 0.12, 0xead8b0, 0.14, 0.3, -0.2);
  // Elongated bumpy cone-like magnolia fruit
  addBox(0.085, 0.22, 0.085, -0.22, 1.02, -0.1, 0x7fa048, 0, 0, 0.14);
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged;
}

function makeMontsechiaGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const addBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    hex: number,
    rx = 0,
    ry = 0,
    rz = 0
  ) => {
    const box = new THREE.BoxGeometry(w, h, d);
    if (rx) box.rotateX(rx);
    if (ry) box.rotateY(ry);
    if (rz) box.rotateZ(rz);
    box.translate(x, y, z);
    parts.push(colorizeGeo(box, hex));
  };
  // Submerged aquatic lagoon stem mat (~24cm)
  addBox(0.14, 0.05, 0.14, 0, 0.025, 0, 0x4b5c3e);
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const px = Math.cos(ang) * 0.095;
    const pz = Math.sin(ang) * 0.095;
    addBox(0.032, 0.32, 0.032, px, 0.16, pz, 0x5c8549, Math.sin(ang) * 0.26, 0, -Math.cos(ang) * 0.26);
    addBox(0.058, 0.036, 0.058, px * 1.4, 0.27, pz * 1.4, 0xa8c26d);
  }
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged;
}

function makeInsectBodyGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const addBox = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const b = new THREE.BoxGeometry(w, h, d);
    b.translate(x, y, z);
    parts.push(b);
  };
  addBox(0.075, 0.065, 0.14, 0, 0, 0.04); // thorax
  addBox(0.045, 0.042, 0.26, 0, -0.005, -0.15); // slender abdomen
  addBox(0.058, 0.052, 0.06, 0, 0.005, 0.13); // head
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged;
}

function makeInsectWingGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const left = new THREE.BoxGeometry(0.28, 0.012, 0.13);
  left.translate(-0.17, 0.025, 0.02);
  parts.push(left);
  const right = new THREE.BoxGeometry(0.28, 0.012, 0.13);
  right.translate(0.17, 0.025, 0.02);
  parts.push(right);
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged;
}

function seededRand(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

export class PrehistoricMicroEcologySystem {
  private readonly leefructusMesh: THREE.InstancedMesh;
  private readonly archaeanthusMesh: THREE.InstancedMesh;
  private readonly montsechiaMesh: THREE.InstancedMesh;
  private readonly insectBodyMesh: THREE.InstancedMesh;
  private readonly insectWingMesh: THREE.InstancedMesh;

  private readonly flowerMat: THREE.MeshStandardMaterial;
  private readonly insectBodyMat: THREE.MeshStandardMaterial;
  private readonly insectWingMat: THREE.MeshStandardMaterial;

  private readonly flowers: FlowerNode[] = [];
  private readonly insects: InsectNode[] = [];

  private activeZoneKey = '';
  private lastReseedX = Infinity;
  private lastReseedZ = Infinity;

  // Pre-allocated scratch math objects (zero per-frame allocations!)
  private readonly scratchMat = new THREE.Matrix4();
  private readonly scratchPos = new THREE.Vector3();
  private readonly scratchQuat = new THREE.Quaternion();
  private readonly scratchScale = new THREE.Vector3();
  private readonly scratchEuler = new THREE.Euler();
  private readonly scratchColor = new THREE.Color();
  private readonly scratchToTarget = new THREE.Vector3();

  constructor(private readonly scene: THREE.Scene) {
    this.flowerMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.78,
      metalness: 0.02,
    });
    this.insectBodyMat = new THREE.MeshStandardMaterial({
      color: 0xffffff, // Tinted per-instance via setColorAt
      roughness: 0.58,
      metalness: 0.14,
    });
    this.insectWingMat = new THREE.MeshStandardMaterial({
      color: 0xffffff, // Tinted per-instance via setColorAt
      roughness: 0.35,
      metalness: 0.05,
      transparent: true,
      opacity: 0.78,
    });

    this.leefructusMesh = new THREE.InstancedMesh(
      makeLeefructusGeometry(),
      this.flowerMat,
      MAX_FLOWER_INSTANCES
    );
    this.leefructusMesh.castShadow = false;
    this.leefructusMesh.receiveShadow = true;
    this.leefructusMesh.frustumCulled = false;
    this.leefructusMesh.count = 0;
    this.leefructusMesh.visible = false;

    this.archaeanthusMesh = new THREE.InstancedMesh(
      makeArchaeanthusGeometry(),
      this.flowerMat,
      MAX_FLOWER_INSTANCES
    );
    this.archaeanthusMesh.castShadow = false;
    this.archaeanthusMesh.receiveShadow = true;
    this.archaeanthusMesh.frustumCulled = false;
    this.archaeanthusMesh.count = 0;
    this.archaeanthusMesh.visible = false;

    this.montsechiaMesh = new THREE.InstancedMesh(
      makeMontsechiaGeometry(),
      this.flowerMat,
      MAX_FLOWER_INSTANCES
    );
    this.montsechiaMesh.castShadow = false;
    this.montsechiaMesh.receiveShadow = true;
    this.montsechiaMesh.frustumCulled = false;
    this.montsechiaMesh.count = 0;
    this.montsechiaMesh.visible = false;

    this.insectBodyMesh = new THREE.InstancedMesh(
      makeInsectBodyGeometry(),
      this.insectBodyMat,
      MAX_INSECT_INSTANCES
    );
    this.insectBodyMesh.castShadow = false;
    this.insectBodyMesh.receiveShadow = false;
    this.insectBodyMesh.frustumCulled = false;
    this.insectBodyMesh.count = 0;
    this.insectBodyMesh.visible = false;

    this.insectWingMesh = new THREE.InstancedMesh(
      makeInsectWingGeometry(),
      this.insectWingMat,
      MAX_INSECT_INSTANCES
    );
    this.insectWingMesh.castShadow = false;
    this.insectWingMesh.receiveShadow = false;
    this.insectWingMesh.frustumCulled = false;
    this.insectWingMesh.count = 0;
    this.insectWingMesh.visible = false;

    this.scene.add(
      this.leefructusMesh,
      this.archaeanthusMesh,
      this.montsechiaMesh,
      this.insectBodyMesh,
      this.insectWingMesh
    );
  }

  private resolveAuthorizedFlowerKind(
    regionId: ExpeditionRegionId,
    puzzleZoneId: string | undefined,
    horizonId: SiteStrataHorizonId
  ): PrehistoricFlowerSpecies | null {
    if (horizonId !== 'mesozoic') return null;
    if (puzzleZoneId && LEEFRUCTUS_ZONES.has(puzzleZoneId)) {
      return 'leefructus_mirus';
    }
    if (puzzleZoneId && ARCHAEANTHUS_ZONES.has(puzzleZoneId)) {
      return 'archaeanthus_linnenbergeri';
    }
    if (
      (puzzleZoneId && MONTSECHIA_ZONES.has(puzzleZoneId)) ||
      MONTSECHIA_REGIONS.has(regionId)
    ) {
      return 'montsechia_vidalii';
    }
    return null;
  }

  private resolveAuthorizedInsectKind(
    regionId: ExpeditionRegionId,
    puzzleZoneId: string | undefined,
    horizonId: SiteStrataHorizonId,
    px: number,
    pz: number
  ): PrehistoricInsectSpecies | null {
    if (horizonId === 'mesozoic' && puzzleZoneId && LEEFRUCTUS_ZONES.has(puzzleZoneId)) {
      return 'oregramma_illecebrosa';
    }
    if (horizonId === 'paleozoic' && puzzleZoneId === 'chignecto_cumberland_coal_ns') {
      return 'meganeura_monyi';
    }
    if (regionId === 'eromanga_winton' && classifyUnifiedContinentRegion(px, pz) === 'obsidian_caldera') {
      if (classifyObsidianCalderaSubBiome(px, pz) === 'humid_swamp') {
        return 'meganeura_monyi';
      }
      return null;
    }
    if (
      horizonId === 'mesozoic' &&
      (puzzleZoneId === 'australia_victoria_polar' || regionId === 'flat_rocks_victoria')
    ) {
      return 'duncanovelia_extensa';
    }
    return null;
  }

  private reseed(
    px: number,
    pz: number,
    flowerKind: PrehistoricFlowerSpecies | null,
    insectKind: PrehistoricInsectSpecies | null,
    getTerrainHeight: (x: number, z: number) => number,
    waterLevel: number,
    nowSec: number
  ): void {
    this.flowers.length = 0;
    this.insects.length = 0;
    this.lastReseedX = px;
    this.lastReseedZ = pz;

    const baseCellX = Math.round(px / 48);
    const baseCellZ = Math.round(pz / 48);

    if (flowerKind) {
      const label =
        flowerKind === 'leefructus_mirus'
          ? 'Leefructus mirus'
          : flowerKind === 'archaeanthus_linnenbergeri'
            ? 'Archaeanthus linnenbergeri'
            : 'Montsechia vidalii';
      let placed = 0;
      for (let i = 0; i < 64 && placed < MAX_FLOWER_INSTANCES; i++) {
        const s = baseCellX * 73856093 + baseCellZ * 19349663 + i * 83492791;
        const ang = seededRand(s) * Math.PI * 2;
        const dist = 6 + seededRand(s + 1) * 58;
        const fx = px + Math.cos(ang) * dist;
        const fz = pz + Math.sin(ang) * dist;
        const fy = getTerrainHeight(fx, fz);

        if (flowerKind === 'montsechia_vidalii') {
          if (fy > waterLevel + 0.35 || fy < waterLevel - 1.35) continue;
        } else if (flowerKind === 'leefructus_mirus') {
          if (fy < waterLevel + 0.05 || fy > waterLevel + 3.2) continue;
        } else {
          if (fy < waterLevel + 0.25 || fy > waterLevel + 5.5) continue;
        }

        const scaleBase =
          flowerKind === 'archaeanthus_linnenbergeri'
            ? 0.95 + seededRand(s + 2) * 0.38
            : flowerKind === 'leefructus_mirus'
              ? 0.95 + seededRand(s + 2) * 0.3
              : 0.9 + seededRand(s + 2) * 0.35;
        this.flowers.push({
          id: `${flowerKind}_${baseCellX}_${baseCellZ}_${i}`,
          kind: flowerKind,
          label,
          x: fx,
          y: fy,
          z: fz,
          yaw: seededRand(s + 3) * Math.PI * 2,
          scale: scaleBase,
          harvestedUntil: 0,
        });
        placed++;
      }
    }

    if (insectKind) {
      const label =
        insectKind === 'oregramma_illecebrosa'
          ? 'Oregramma illecebrosa'
          : insectKind === 'meganeura_monyi'
            ? 'Meganeura monyi'
            : 'Duncanovelia extensa';
      const bodyHex =
        insectKind === 'oregramma_illecebrosa'
          ? 0x7d502b
          : insectKind === 'meganeura_monyi'
            ? 0x236e5c
            : 0x4f5e42;
      const wingHex =
        insectKind === 'oregramma_illecebrosa'
          ? 0xe6c88a
          : insectKind === 'meganeura_monyi'
            ? 0xd4a138
            : 0x9ab58a;
      const scale =
        insectKind === 'meganeura_monyi'
          ? 1.55
          : insectKind === 'oregramma_illecebrosa'
            ? 0.72
            : 0.56;
      const targetCount = insectKind === 'meganeura_monyi' ? 10 : 14;

      for (let i = 0; i < targetCount; i++) {
        const s = baseCellX * 49979687 + baseCellZ * 67867967 + i * 27449;
        let bx = px;
        let bz = pz;
        if (insectKind === 'oregramma_illecebrosa' && this.flowers.length > 0) {
          const anchor = this.flowers[i % this.flowers.length];
          bx = anchor.x + (seededRand(s) - 0.5) * 3.0;
          bz = anchor.z + (seededRand(s + 1) - 0.5) * 3.0;
        } else {
          const ang = seededRand(s) * Math.PI * 2;
          const dist = 8 + seededRand(s + 1) * 46;
          bx = px + Math.cos(ang) * dist;
          bz = pz + Math.sin(ang) * dist;
        }
        const groundY = Math.max(waterLevel + 0.15, getTerrainHeight(bx, bz));
        const hoverHeight =
          insectKind === 'duncanovelia_extensa'
            ? 0.28 + seededRand(s + 2) * 0.45
            : insectKind === 'meganeura_monyi'
              ? 1.2 + seededRand(s + 2) * 1.9
              : 0.45 + seededRand(s + 2) * 0.9;
        this.insects.push({
          id: `${insectKind}_${i}`,
          speciesId: insectKind,
          label,
          baseX: bx,
          baseY: groundY + hoverHeight,
          baseZ: bz,
          x: bx,
          y: groundY + hoverHeight,
          z: bz,
          orbitRx: insectKind === 'meganeura_monyi' ? 4.5 + seededRand(s + 3) * 4.0 : 1.4 + seededRand(s + 3) * 1.8,
          orbitRz: insectKind === 'meganeura_monyi' ? 4.0 + seededRand(s + 4) * 4.0 : 1.4 + seededRand(s + 4) * 1.8,
          speed: insectKind === 'meganeura_monyi' ? 0.9 + seededRand(s + 5) * 0.5 : 1.3 + seededRand(s + 5) * 0.8,
          phase: seededRand(s + 6) * Math.PI * 2,
          scale,
          flapSpeed: insectKind === 'meganeura_monyi' ? 18 : 24,
          yaw: 0,
          bodyHex,
          wingHex,
        });
      }
    }

    this.syncFlowerInstances(nowSec);
  }

  private syncFlowerInstances(nowSec: number): void {
    let leeCount = 0;
    let archCount = 0;
    let montCount = 0;

    for (let i = 0; i < this.flowers.length; i++) {
      const f = this.flowers[i];
      if (nowSec < f.harvestedUntil) continue;
      this.scratchPos.set(f.x, f.y, f.z);
      this.scratchEuler.set(0, f.yaw, 0);
      this.scratchQuat.setFromEuler(this.scratchEuler);
      this.scratchScale.set(f.scale, f.scale, f.scale);
      this.scratchMat.compose(this.scratchPos, this.scratchQuat, this.scratchScale);

      if (f.kind === 'leefructus_mirus' && leeCount < MAX_FLOWER_INSTANCES) {
        this.leefructusMesh.setMatrixAt(leeCount++, this.scratchMat);
      } else if (f.kind === 'archaeanthus_linnenbergeri' && archCount < MAX_FLOWER_INSTANCES) {
        this.archaeanthusMesh.setMatrixAt(archCount++, this.scratchMat);
      } else if (f.kind === 'montsechia_vidalii' && montCount < MAX_FLOWER_INSTANCES) {
        this.montsechiaMesh.setMatrixAt(montCount++, this.scratchMat);
      }
    }

    this.leefructusMesh.count = leeCount;
    this.leefructusMesh.visible = leeCount > 0;
    if (leeCount > 0) this.leefructusMesh.instanceMatrix.needsUpdate = true;

    this.archaeanthusMesh.count = archCount;
    this.archaeanthusMesh.visible = archCount > 0;
    if (archCount > 0) this.archaeanthusMesh.instanceMatrix.needsUpdate = true;

    this.montsechiaMesh.count = montCount;
    this.montsechiaMesh.visible = montCount > 0;
    if (montCount > 0) this.montsechiaMesh.instanceMatrix.needsUpdate = true;
  }

  public update(
    nowSec: number,
    px: number,
    pz: number,
    regionId: ExpeditionRegionId,
    horizonId: SiteStrataHorizonId,
    getTerrainHeight: (x: number, z: number) => number,
    waterLevel: number
  ): void {
    const puzzleZone = resolvePuzzleZoneAtWorldPos(regionId, px, pz);
    const puzzleZoneId = puzzleZone?.id;
    const flowerKind = this.resolveAuthorizedFlowerKind(regionId, puzzleZoneId, horizonId);
    const insectKind = this.resolveAuthorizedInsectKind(regionId, puzzleZoneId, horizonId, px, pz);
    const zoneKey = `${regionId}|${puzzleZoneId ?? ''}|${horizonId}|${flowerKind ?? ''}|${insectKind ?? ''}`;

    const movedFar =
      Math.hypot(px - this.lastReseedX, pz - this.lastReseedZ) > 55;
    if (zoneKey !== this.activeZoneKey || movedFar) {
      this.activeZoneKey = zoneKey;
      this.reseed(px, pz, flowerKind, insectKind, getTerrainHeight, waterLevel, nowSec);
    } else if (this.flowers.length > 0) {
      this.syncFlowerInstances(nowSec);
    }

    const insCount = Math.min(this.insects.length, MAX_INSECT_INSTANCES);
    if (insCount === 0) {
      this.insectBodyMesh.count = 0;
      this.insectBodyMesh.visible = false;
      this.insectWingMesh.count = 0;
      this.insectWingMesh.visible = false;
      return;
    }

    for (let i = 0; i < insCount; i++) {
      const ins = this.insects[i];
      const t = nowSec * ins.speed + ins.phase;
      const nx = ins.baseX + Math.cos(t) * ins.orbitRx + Math.sin(t * 1.7) * 0.35;
      const nz = ins.baseZ + Math.sin(t * 0.9) * ins.orbitRz;
      const ny = ins.baseY + Math.sin(t * 2.4) * 0.22;
      const dx = nx - ins.x;
      const dz = nz - ins.z;
      if (dx * dx + dz * dz > 1e-6) {
        ins.yaw = Math.atan2(dx, dz);
      }
      ins.x = nx;
      ins.y = ny;
      ins.z = nz;

      this.scratchPos.set(ins.x, ins.y, ins.z);
      this.scratchEuler.set(0, ins.yaw, 0);
      this.scratchQuat.setFromEuler(this.scratchEuler);
      this.scratchScale.set(ins.scale, ins.scale, ins.scale);
      this.scratchMat.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
      this.insectBodyMesh.setMatrixAt(i, this.scratchMat);
      this.insectBodyMesh.setColorAt(i, this.scratchColor.setHex(ins.bodyHex));

      const wingFlap = Math.sin(nowSec * ins.flapSpeed + ins.phase) * 0.55;
      this.scratchEuler.set(0, ins.yaw, wingFlap);
      this.scratchQuat.setFromEuler(this.scratchEuler);
      this.scratchMat.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
      this.insectWingMesh.setMatrixAt(i, this.scratchMat);
      this.insectWingMesh.setColorAt(i, this.scratchColor.setHex(ins.wingHex));
    }

    this.insectBodyMesh.count = insCount;
    this.insectBodyMesh.visible = true;
    this.insectBodyMesh.instanceMatrix.needsUpdate = true;
    if (this.insectBodyMesh.instanceColor) this.insectBodyMesh.instanceColor.needsUpdate = true;

    this.insectWingMesh.count = insCount;
    this.insectWingMesh.visible = true;
    this.insectWingMesh.instanceMatrix.needsUpdate = true;
    if (this.insectWingMesh.instanceColor) this.insectWingMesh.instanceColor.needsUpdate = true;
  }

  public findNearestGatherableFlower(
    px: number,
    py: number,
    pz: number,
    maxDist: number,
    nowSec: number
  ): GatherableFlowerHit | null {
    let best: GatherableFlowerHit | null = null;
    let bestDistSq = maxDist * maxDist;
    for (let i = 0; i < this.flowers.length; i++) {
      const f = this.flowers[i];
      if (nowSec < f.harvestedUntil) continue;
      const dx = f.x - px;
      const dy = f.y - py;
      const dz = f.z - pz;
      const dSq = dx * dx + dy * dy * 0.5 + dz * dz;
      if (dSq <= bestDistSq) {
        bestDistSq = dSq;
        best = {
          id: f.id,
          floraKind: f.kind,
          label: f.label,
          x: f.x,
          y: f.y,
          z: f.z,
          distSq: dSq,
        };
      }
    }
    return best;
  }

  public harvestFlower(id: string, nowSec: number): boolean {
    const f = this.flowers.find((node) => node.id === id);
    if (!f || nowSec < f.harvestedUntil) return false;
    f.harvestedUntil = nowSec + 90;
    this.syncFlowerInstances(nowSec);
    return true;
  }

  public findTargetedInRay(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    maxDist: number,
    nowSec: number
  ): MicroEcologyScanTarget | null {
    let best: MicroEcologyScanTarget | null = null;
    let bestScore = maxDist;

    for (let i = 0; i < this.flowers.length; i++) {
      const f = this.flowers[i];
      if (nowSec < f.harvestedUntil) continue;
      const targetY = f.y + (f.kind === 'archaeanthus_linnenbergeri' ? 0.65 : 0.16);
      this.scratchToTarget.set(f.x - origin.x, targetY - origin.y, f.z - origin.z);
      const proj = this.scratchToTarget.dot(dir);
      if (proj < 0.8 || proj > maxDist) continue;
      const perpSq = this.scratchToTarget.lengthSq() - proj * proj;
      const hitRadius = f.kind === 'archaeanthus_linnenbergeri' ? 1.15 : 0.72;
      if (perpSq <= hitRadius * hitRadius && proj < bestScore) {
        bestScore = proj;
        best = {
          type: 'flora',
          id: f.kind,
          label: f.label,
          x: f.x,
          y: targetY,
          z: f.z,
          distance: proj,
        };
      }
    }

    for (let i = 0; i < this.insects.length; i++) {
      const ins = this.insects[i];
      this.scratchToTarget.set(ins.x - origin.x, ins.y - origin.y, ins.z - origin.z);
      const proj = this.scratchToTarget.dot(dir);
      if (proj < 0.8 || proj > maxDist) continue;
      const perpSq = this.scratchToTarget.lengthSq() - proj * proj;
      const hitRadius = ins.speciesId === 'meganeura_monyi' ? 0.95 : 0.72;
      if (perpSq <= hitRadius * hitRadius && proj < bestScore) {
        bestScore = proj;
        best = {
          type: 'fauna',
          id: ins.speciesId,
          label: ins.label,
          x: ins.x,
          y: ins.y,
          z: ins.z,
          distance: proj,
        };
      }
    }

    return best;
  }

  public dispose(): void {
    this.scene.remove(
      this.leefructusMesh,
      this.archaeanthusMesh,
      this.montsechiaMesh,
      this.insectBodyMesh,
      this.insectWingMesh
    );
    this.leefructusMesh.geometry.dispose();
    this.archaeanthusMesh.geometry.dispose();
    this.montsechiaMesh.geometry.dispose();
    this.insectBodyMesh.geometry.dispose();
    this.insectWingMesh.geometry.dispose();
    this.flowerMat.dispose();
    this.insectBodyMat.dispose();
    this.insectWingMat.dispose();
  }
}
