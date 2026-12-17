import * as THREE from 'three';
import { RealTerrainDEM } from './RealTerrainDEM';
import { AssetCache } from './AssetCache';
import {
  SOLOMON_VOLCANIC_VENTS,
  classifySolomonTerrane,
} from './SolomonIslandsBiome';
import { RIVER_WATER_LEVEL } from './WaterEventSystem';

interface HydrothermalVentAnchor {
  x: number;
  y: number;
  z: number;
  orificeY: number;
  strength: number;
}

interface PlumeParticleSeed {
  ventIdx: number;
  phase: number;
  speed: number;
  swirlAngle: number;
  swirlRadius: number;
  maxRise: number;
  baseScale: number;
}

interface MarineSnowSeed {
  rx: number;
  ry: number;
  rz: number;
  driftPhase: number;
  driftSpeed: number;
  sinkSpeed: number;
}

/**
 * Authentic Solomon Pelagic Sea (122–90 Ma · Ontong Java Float) Deep-Ocean Volcanic Plateau Ecology.
 * Strictly ZERO coastal coral reefs and ZERO grid-aligned seafloor rocks.
 *
 * Renders 6 batched/instanced layers (total ~7 draw calls, zero shadow-casting bloat):
 *  1. Non-grid pillow basalt ridges (Malaita Volcanic Group & South Solomon MORB)
 *  2. White foraminiferal calcareous ooze seafloor drapes
 *  3. Banded radiolarian chert outcrops
 *  4. Dark OAE1a (~120 Ma) anoxic black shale exposures
 *  5. Smoking hydrothermal vent chimneys + animated rising sulfide plumes
 *  6. Drifting pelagic marine snow plankton wrapping seamlessly around the underwater camera
 */
export class SolomonPelagicEcology {
  private readonly scene: THREE.Scene;
  private readonly root = new THREE.Group();
  private readonly ownedGeos: THREE.BufferGeometry[] = [];
  private readonly ownedMats: THREE.Material[] = [];

  private readonly vents: HydrothermalVentAnchor[] = [];
  private readonly plumeSeeds: PlumeParticleSeed[] = [];
  private plumeInstanced: THREE.InstancedMesh | null = null;
  private readonly dummy = new THREE.Object3D();

  private marineSnowPoints: THREE.Points | null = null;
  private marineSnowSeeds: MarineSnowSeed[] = [];
  private marineSnowPositions: Float32Array | null = null;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.root.name = 'SolomonPelagicEcology';
    this.buildVolcanicPlateau();
    this.buildHydrothermalPlumes();
    this.buildMarineSnow();
    this.scene.add(this.root);
  }

  private hash2(ix: number, iz: number, salt: number): number {
    const h = Math.sin(ix * 127.1 + iz * 311.7 + salt * 74.7) * 43758.5453123;
    return h - Math.floor(h);
  }

  private createOrganicPillowGeometry(): THREE.BufferGeometry {
    const geo = new THREE.IcosahedronGeometry(1.0, 1);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      // Organic pillow-lava lobe flattening + slight bulbous bulge
      const lobe = 1.0 + 0.16 * Math.sin(vx * 3.1 + vz * 2.4) + 0.1 * Math.cos(vy * 3.8);
      pos.setXYZ(i, vx * 1.32 * lobe, vy * 0.62 * lobe, vz * 1.18 * lobe);
    }
    geo.computeVertexNormals();
    this.ownedGeos.push(geo);
    return geo;
  }

  private createChertOutcropGeometry(): THREE.BufferGeometry {
    const geo = new THREE.DodecahedronGeometry(1.0, 0);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      // Stratified tabular chert ledge silhouette
      const step = Math.round(vy * 3.0) * 0.08;
      pos.setXYZ(i, vx * 1.45, vy * 0.54 + step, vz * 1.15);
    }
    geo.computeVertexNormals();
    this.ownedGeos.push(geo);
    return geo;
  }

  private createOozeMoundGeometry(): THREE.BufferGeometry {
    const geo = new THREE.CylinderGeometry(1.6, 2.35, 0.34, 9, 1);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const ripple = 0.08 * Math.sin(vx * 1.4 - vz * 1.2);
      pos.setXYZ(i, vx, vy + ripple, vz);
    }
    geo.computeVertexNormals();
    this.ownedGeos.push(geo);
    return geo;
  }

  private buildVolcanicPlateau(): void {
    const pillowMatrices: THREE.Matrix4[] = [];
    const oozeMatrices: THREE.Matrix4[] = [];
    const chertMatrices: THREE.Matrix4[] = [];
    const shaleMatrices: THREE.Matrix4[] = [];
    const chimneyMatrices: THREE.Matrix4[] = [];
    const orificeMatrices: THREE.Matrix4[] = [];

    const addInst = (
      arr: THREE.Matrix4[],
      x: number,
      y: number,
      z: number,
      rx: number,
      ry: number,
      rz: number,
      sx: number,
      sy: number,
      sz: number
    ) => {
      this.dummy.position.set(x, y, z);
      this.dummy.rotation.set(rx, ry, rz);
      this.dummy.scale.set(sx, sy, sz);
      this.dummy.updateMatrix();
      arr.push(this.dummy.matrix.clone());
    };

    // 1. Non-grid Malaita Volcanic Group pillow basalt ridges curving organically around the Ontong Java Float & terranes
    const ridgeCenters: Array<{ cx: number; cz: number; angle: number; length: number; count: number }> = [
      { cx: -32, cz: -26, angle: 0.48, length: 95, count: 24 },
      { cx: 46, cz: 30, angle: -0.62, length: 110, count: 26 },
      { cx: -58, cz: 54, angle: 1.15, length: 105, count: 24 },
      { cx: 74, cz: -46, angle: 2.15, length: 100, count: 22 },
      { cx: 12, cz: -108, angle: 0.18, length: 130, count: 26 },
      { cx: -125, cz: -84, angle: -0.95, length: 125, count: 22 },
      { cx: 145, cz: 112, angle: 0.72, length: 125, count: 22 },
      { cx: -540, cz: 420, angle: 0.82, length: 150, count: 26 }, // South Solomon MORB axis
      { cx: 560, cz: 360, angle: -0.45, length: 145, count: 24 }, // Makira plume-MORB cone
    ];

    ridgeCenters.forEach((ridge, rIdx) => {
      const cosA = Math.cos(ridge.angle);
      const sinA = Math.sin(ridge.angle);
      for (let i = 0; i < ridge.count; i++) {
        const u = i / Math.max(1, ridge.count - 1) - 0.5;
        const along = u * ridge.length;
        // Organic sinusoidal meander + non-grid perpendicular scatter
        const meander = Math.sin(u * Math.PI * 2.4 + rIdx * 1.7) * 9.5;
        const jitterA = (this.hash2(rIdx, i, 1) - 0.5) * 8.5;
        const jitterP = (this.hash2(rIdx, i, 2) - 0.5) * 14.0;
        const wx = ridge.cx + cosA * (along + jitterA) - sinA * (meander + jitterP);
        const wz = ridge.cz + sinA * (along + jitterA) + cosA * (meander + jitterP);
        const bedY = RealTerrainDEM.getTerrainHeight(wx, wz);
        if (bedY > RIVER_WATER_LEVEL - 2.6) continue;

        const baseScale = 1.45 + this.hash2(rIdx, i, 3) * 2.4;
        const yaw = this.hash2(rIdx, i, 4) * Math.PI * 2;
        const tiltX = (this.hash2(rIdx, i, 5) - 0.5) * 0.28;
        const tiltZ = (this.hash2(rIdx, i, 6) - 0.5) * 0.28;
        addInst(
          pillowMatrices,
          wx,
          bedY + baseScale * 0.22,
          wz,
          tiltX,
          yaw,
          tiltZ,
          baseScale,
          baseScale * (0.85 + this.hash2(rIdx, i, 7) * 0.45),
          baseScale * (0.82 + this.hash2(rIdx, i, 8) * 0.42)
        );
      }
    });

    // 2. Golden-angle non-grid pelagic seafloor deposits: white foraminiferal ooze, radiolarian chert, dark OAE1a (~120 Ma) black shale
    const goldenAngle = 2.399963229728653;
    const totalDeposits = 260;
    for (let i = 0; i < totalDeposits; i++) {
      const rNorm = Math.sqrt((i + 0.5) / totalDeposits);
      const radius = 14 + rNorm * 235 + (this.hash2(i, 11, 2) - 0.5) * 18;
      const theta = i * goldenAngle + (this.hash2(i, 19, 3) - 0.5) * 0.32;
      const wx = Math.cos(theta) * radius;
      const wz = Math.sin(theta) * radius;
      const bedY = RealTerrainDEM.getTerrainHeight(wx, wz);
      if (bedY > RIVER_WATER_LEVEL - 3.0) continue;

      const pick = this.hash2(i, 29, 4);
      const yaw = this.hash2(i, 37, 5) * Math.PI * 2;
      const terrane = classifySolomonTerrane(wx, wz);

      if (pick < 0.44) {
        // White foraminiferal calcareous ooze drape
        const sx = 2.2 + this.hash2(i, 41, 6) * 3.6;
        const sz = 1.9 + this.hash2(i, 43, 7) * 3.3;
        addInst(oozeMatrices, wx, bedY - 0.04, wz, 0, yaw, 0, sx, 0.75 + this.hash2(i, 47, 8) * 0.6, sz);
      } else if (pick < 0.74) {
        // Radiolarian chert outcrop (Malaita siliceous facies)
        const sc = 1.15 + this.hash2(i, 53, 9) * 1.9;
        addInst(
          chertMatrices,
          wx,
          bedY + sc * 0.16,
          wz,
          (this.hash2(i, 59, 10) - 0.5) * 0.22,
          yaw,
          (this.hash2(i, 61, 11) - 0.5) * 0.22,
          sc * 1.15,
          sc * (0.75 + this.hash2(i, 67, 12) * 0.55),
          sc
        );
      } else {
        // Dark OAE1a (~120 Ma) Aptian Oceanic Anoxic Event black shale bed (favors deeper depressions)
        const depthBias = terrane === 'ontong_java_plateau' ? 1.2 : 1.0;
        const sx = (2.1 + this.hash2(i, 71, 13) * 3.4) * depthBias;
        const sz = (1.8 + this.hash2(i, 73, 14) * 3.0) * depthBias;
        addInst(shaleMatrices, wx, bedY - 0.06, wz, 0, yaw, 0, sx, 0.55, sz);
      }
    }

    // 3. Smoking hydrothermal vent chimneys (near Ontong Java Float dive zone + Makira & South Solomon MORB fields)
    const ventCoords: Array<{ x: number; z: number; strength: number }> = [
      { x: -28, z: -22, strength: 1.05 },
      { x: 38, z: 26, strength: 1.15 },
      { x: -46, z: 44, strength: 0.95 },
      { x: 64, z: -38, strength: 1.1 },
      { x: -16, z: -76, strength: 0.9 },
      { x: 96, z: 68, strength: 1.05 },
      ...SOLOMON_VOLCANIC_VENTS.map((v) => ({ x: v.x, z: v.z, strength: 1.25 })),
    ];

    ventCoords.forEach((vc, idx) => {
      const bedY = RealTerrainDEM.getTerrainHeight(vc.x, vc.z);
      if (bedY > RIVER_WATER_LEVEL - 4.0) return;
      const height = 2.8 + this.hash2(idx, 83, 15) * 2.1;
      const rad = 0.85 + this.hash2(idx, 89, 16) * 0.55;
      addInst(
        chimneyMatrices,
        vc.x,
        bedY + height * 0.44,
        vc.z,
        (this.hash2(idx, 97, 17) - 0.5) * 0.1,
        this.hash2(idx, 101, 18) * Math.PI * 2,
        (this.hash2(idx, 103, 19) - 0.5) * 0.1,
        rad,
        height,
        rad
      );
      const orificeY = bedY + height * 0.92;
      addInst(orificeMatrices, vc.x, orificeY, vc.z, 0, 0, 0, rad * 0.52, 0.22, rad * 0.52);
      this.vents.push({ x: vc.x, y: bedY, z: vc.z, orificeY, strength: vc.strength });
    });

    // Build batched InstancedMesh layers (zero castShadow -> minimal GPU cost)
    const createInstancedLayer = (
      name: string,
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      matrices: THREE.Matrix4[]
    ) => {
      if (matrices.length === 0) return;
      const mesh = new THREE.InstancedMesh(geo, mat, matrices.length);
      mesh.name = name;
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      for (let i = 0; i < matrices.length; i++) {
        mesh.setMatrixAt(i, matrices[i]);
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      this.root.add(mesh);
    };

    const pillowGeo = this.createOrganicPillowGeometry();
    const pillowMat = AssetCache.getPixelPaintMaterial('#262f3b', 0.68, 0.18);
    createInstancedLayer('Solomon_PillowBasaltRidges', pillowGeo, pillowMat, pillowMatrices);

    const oozeGeo = this.createOozeMoundGeometry();
    const oozeMat = AssetCache.getPixelPaintMaterial('#dedbd0', 0.92, 0.02);
    createInstancedLayer('Solomon_ForaminiferalOoze', oozeGeo, oozeMat, oozeMatrices);

    const chertGeo = this.createChertOutcropGeometry();
    const chertMat = AssetCache.getPixelPaintMaterial('#66828a', 0.52, 0.12);
    createInstancedLayer('Solomon_RadiolarianChert', chertGeo, chertMat, chertMatrices);

    const shaleMat = AssetCache.getPixelPaintMaterial('#171c22', 0.86, 0.08);
    createInstancedLayer('Solomon_OAE1a_BlackShale', oozeGeo, shaleMat, shaleMatrices);

    const chimneyGeo = new THREE.CylinderGeometry(0.42, 1.15, 1.0, 8, 1);
    this.ownedGeos.push(chimneyGeo);
    const chimneyMat = AssetCache.getPixelPaintMaterial('#32363d', 0.84, 0.22);
    createInstancedLayer('Solomon_HydrothermalChimneys', chimneyGeo, chimneyMat, chimneyMatrices);

    const orificeGeo = new THREE.CylinderGeometry(0.7, 0.85, 1.0, 8, 1);
    this.ownedGeos.push(orificeGeo);
    const orificeMat = new THREE.MeshStandardMaterial({
      color: 0xea580c,
      emissive: 0xc2410c,
      emissiveIntensity: 1.25,
      roughness: 0.45,
      metalness: 0.15,
    });
    this.ownedMats.push(orificeMat);
    createInstancedLayer('Solomon_HydrothermalOrifices', orificeGeo, orificeMat, orificeMatrices);
  }

  private buildHydrothermalPlumes(): void {
    if (this.vents.length === 0) return;
    const puffsPerVent = 10;
    const total = this.vents.length * puffsPerVent;
    const geo = new THREE.DodecahedronGeometry(0.55, 0);
    this.ownedGeos.push(geo);

    const mat = new THREE.MeshLambertMaterial({
      color: 0x1e252c,
      emissive: 0x1a1410,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    });
    this.ownedMats.push(mat);

    const inst = new THREE.InstancedMesh(geo, mat, total);
    inst.name = 'Solomon_HydrothermalPlumes';
    inst.castShadow = false;
    inst.receiveShadow = false;
    inst.frustumCulled = false;

    for (let vIdx = 0; vIdx < this.vents.length; vIdx++) {
      for (let p = 0; p < puffsPerVent; p++) {
        this.plumeSeeds.push({
          ventIdx: vIdx,
          phase: p / puffsPerVent + this.hash2(vIdx, p, 31) * 0.08,
          speed: 0.14 + this.hash2(vIdx, p, 32) * 0.08,
          swirlAngle: this.hash2(vIdx, p, 33) * Math.PI * 2,
          swirlRadius: 0.35 + this.hash2(vIdx, p, 34) * 1.15,
          maxRise: 7.5 + this.hash2(vIdx, p, 35) * 4.5,
          baseScale: 0.55 + this.hash2(vIdx, p, 36) * 0.55,
        });
      }
    }

    this.plumeInstanced = inst;
    this.root.add(inst);
  }

  private buildMarineSnow(): void {
    const count = 640;
    const positions = new Float32Array(count * 3);
    const seeds: MarineSnowSeed[] = [];

    for (let i = 0; i < count; i++) {
      const rx = (this.hash2(i, 1, 50) - 0.5) * 76.0;
      const ry = -0.35 - this.hash2(i, 2, 51) * 20.0;
      const rz = (this.hash2(i, 3, 52) - 0.5) * 76.0;
      positions[i * 3] = rx;
      positions[i * 3 + 1] = RIVER_WATER_LEVEL + ry;
      positions[i * 3 + 2] = rz;
      seeds.push({
        rx,
        ry,
        rz,
        driftPhase: this.hash2(i, 4, 53) * Math.PI * 2,
        driftSpeed: 0.35 + this.hash2(i, 5, 54) * 0.45,
        sinkSpeed: 0.12 + this.hash2(i, 6, 55) * 0.16,
      });
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.ownedGeos.push(geo);

    const mat = new THREE.PointsMaterial({
      color: 0xdff6fa,
      size: 0.13,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    });
    this.ownedMats.push(mat);

    const pts = new THREE.Points(geo, mat);
    pts.name = 'Solomon_MarineSnowPlankton';
    pts.frustumCulled = false;

    this.marineSnowPositions = positions;
    this.marineSnowSeeds = seeds;
    this.marineSnowPoints = pts;
    this.root.add(pts);
  }

  public update(time: number, camPos: THREE.Vector3, waterLevel: number): void {
    // 1. Animate rising black-smoker hydrothermal vent plumes
    if (this.plumeInstanced) {
      for (let i = 0; i < this.plumeSeeds.length; i++) {
        const s = this.plumeSeeds[i];
        const v = this.vents[s.ventIdx];
        const prog = (s.phase + time * s.speed) % 1.0;
        const maxTop = Math.max(1.5, waterLevel - 0.65 - v.orificeY);
        const rise = Math.min(s.maxRise * v.strength, maxTop) * prog;
        const sway = s.swirlRadius * prog;
        const ang = s.swirlAngle + time * 0.65 + prog * 2.4;

        this.dummy.position.set(
          v.x + Math.cos(ang) * sway,
          v.orificeY + 0.25 + rise,
          v.z + Math.sin(ang) * sway
        );
        const grow = s.baseScale * (0.45 + prog * 2.35) * (prog > 0.82 ? Math.max(0.01, (1.0 - prog) / 0.18) : 1.0);
        this.dummy.scale.set(grow, grow * 0.85, grow);
        this.dummy.rotation.set(time * 0.4 + i, time * 0.3 + i, 0);
        this.dummy.updateMatrix();
        this.plumeInstanced.setMatrixAt(i, this.dummy.matrix);
      }
      this.plumeInstanced.instanceMatrix.needsUpdate = true;
    }

    // 2. Wrap drifting marine snow plankton around the underwater camera (strictly submerged below waterLevel)
    if (this.marineSnowPoints && this.marineSnowPositions) {
      const showSnow = camPos.y < waterLevel + 2.5;
      this.marineSnowPoints.visible = showSnow;
      if (showSnow) {
        const span = 76.0;
        const half = span * 0.5;
        const maxDepthSpan = 20.0;
        for (let i = 0; i < this.marineSnowSeeds.length; i++) {
          const s = this.marineSnowSeeds[i];
          const wx =
            camPos.x +
            ((((s.rx + Math.sin(time * s.driftSpeed + s.driftPhase) * 2.4 - camPos.x + half) % span) + span) %
              span) -
            half;
          const wz =
            camPos.z +
            ((((s.rz + Math.cos(time * s.driftSpeed * 0.85 + s.driftPhase) * 2.4 - camPos.z + half) % span) +
              span) %
              span) -
            half;
          const depthOffset = ((Math.abs(s.ry) + time * s.sinkSpeed) % maxDepthSpan) + 0.35;
          const wy = waterLevel - depthOffset;

          this.marineSnowPositions[i * 3] = wx;
          this.marineSnowPositions[i * 3 + 1] = wy;
          this.marineSnowPositions[i * 3 + 2] = wz;
        }
        (this.marineSnowPoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      }
    }
  }

  public dispose(): void {
    this.scene.remove(this.root);
    this.ownedGeos.forEach((g) => g.dispose());
    this.ownedMats.forEach((m) => m.dispose());
    this.ownedGeos.length = 0;
    this.ownedMats.length = 0;
    this.plumeInstanced = null;
    this.marineSnowPoints = null;
  }
}
