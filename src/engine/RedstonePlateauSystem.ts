import * as THREE from 'three';
import {
  REDSTONE_PLATEAU_CONFIG,
  classifyRedstonePlateauSubBiome,
  isInsideRedstonePlateau,
} from './EromangaBiome';
import { RealTerrainDEM } from './RealTerrainDEM';
import { ExpeditionRegionId } from '../types/paleo';

function seededRand(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * RedstonePlateauSystem
 * High-efficiency East-Side 50km-Scale Tropical Island biome props & authentic Mesozoic flora
 * rendered strictly with THREE.InstancedMesh (~8 draw calls total when on island, 0 draw calls
 * elsewhere via distance culling > 1,100m).
 *
 * Authentic Mesozoic Jungle & Coastal Flora (ZERO modern grasses or coconut palms!):
 *  1. Towering Araucaria / Austrosequoia jungle conifers (trunk + layered canopy InstancedMesh)
 *  2. Giant Cyathea-like Mesozoic Tree Ferns & Cycad crowns (castShadow = false)
 *  3. Golden-green Ginkgo groves & flowering Lovellea shrubs (castShadow = false)
 *  4. Dense Sphenopteris ground fern understory (castShadow = false)
 *  5. Coastal Tidal Mudflat shell scatter & weathered coastal silt/driftwood logs (castShadow = false)
 *  6. Layered Red-Sandstone canyon boulders & hoodoo ledges (castShadow = false)
 */
export class RedstonePlateauSystem {
  private readonly scene: THREE.Scene;
  private readonly root: THREE.Group;
  private built = false;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.root = new THREE.Group();
    this.root.name = 'RedstonePlateauSystem';
    this.root.visible = false;
    this.scene.add(this.root);
  }

  private buildIfNeeded(): void {
    if (this.built) return;
    this.built = true;

    const rng = seededRand(17098122);
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    // Shared earth-toned PBR materials (no undefined maps, no plain white blocks)
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x5c422e,
      roughness: 0.92,
      metalness: 0.02,
    });
    const coniferCanopyMat = new THREE.MeshStandardMaterial({
      color: 0x2e5e32,
      roughness: 0.86,
      metalness: 0.02,
    });
    const treeFernMat = new THREE.MeshStandardMaterial({
      color: 0x3b7336,
      roughness: 0.85,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    const ginkgoMat = new THREE.MeshStandardMaterial({
      color: 0x6f9438,
      roughness: 0.82,
      metalness: 0.02,
    });
    const lovelleaMat = new THREE.MeshStandardMaterial({
      color: 0xb8523d,
      roughness: 0.78,
      metalness: 0.03,
    });
    const sphenopterisMat = new THREE.MeshStandardMaterial({
      color: 0x32622d,
      roughness: 0.88,
      metalness: 0.01,
      side: THREE.DoubleSide,
    });
    const shellMat = new THREE.MeshStandardMaterial({
      color: 0xd8cdb8,
      roughness: 0.72,
      metalness: 0.04,
    });
    const sandstoneMat = new THREE.MeshStandardMaterial({
      color: 0xb4532e,
      roughness: 0.94,
      metalness: 0.02,
    });
    this.materials.push(
      trunkMat,
      coniferCanopyMat,
      treeFernMat,
      ginkgoMat,
      lovelleaMat,
      sphenopterisMat,
      shellMat,
      sandstoneMat
    );

    // 1. Collect valid island coordinates for each prop category
    const conifers: Array<{ x: number; y: number; z: number; s: number; rot: number }> = [];
    const treeFerns: Array<{ x: number; y: number; z: number; s: number; rot: number }> = [];
    const ginkgos: Array<{ x: number; y: number; z: number; s: number; rot: number }> = [];
    const lovelleas: Array<{ x: number; y: number; z: number; s: number; rot: number }> = [];
    const groundFerns: Array<{ x: number; y: number; z: number; s: number; rot: number }> = [];
    const mudShells: Array<{ x: number; y: number; z: number; s: number; rot: number }> = [];
    const canyonRocks: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number; rot: number }> = [];

    const cx = REDSTONE_PLATEAU_CONFIG.centerX;
    const cz = REDSTONE_PLATEAU_CONFIG.centerZ;
    const rad = REDSTONE_PLATEAU_CONFIG.radiusM;

    const samplePoint = (maxR: number) => {
      const a = rng() * Math.PI * 2;
      const r = Math.sqrt(rng()) * maxR;
      return { x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r };
    };

    const isNearCamp = (x: number, z: number) =>
      Math.hypot(x - REDSTONE_PLATEAU_CONFIG.campX, z - REDSTONE_PLATEAU_CONFIG.campZ) < 42;

    const getSlope = (x: number, z: number) => {
      const h0 = RealTerrainDEM.getTerrainHeight(x, z);
      const hx = RealTerrainDEM.getTerrainHeight(x + 2.5, z);
      const hz = RealTerrainDEM.getTerrainHeight(x, z + 2.5);
      return Math.hypot(hx - h0, hz - h0) / 2.5;
    };

    // Towering Araucaria / Austrosequoia jungle conifers on plateau & canyon benches
    for (let i = 0; i < 650 && conifers.length < 185; i++) {
      const p = samplePoint(rad * 0.88);
      if (isNearCamp(p.x, p.z)) continue;
      const sub = classifyRedstonePlateauSubBiome(p.x, p.z);
      if (sub === 'tidal_mudflats' || sub === 'tropical_beach') continue;
      const y = RealTerrainDEM.getTerrainHeight(p.x, p.z);
      if (y < 4.0) continue;
      const slope = getSlope(p.x, p.z);
      if (slope > 0.58) continue;
      // Leave open sunny canyon clearing along central canyon floor
      if (sub === 'jurassic_canyon_pocket' && rng() < 0.72) continue;
      conifers.push({
        x: p.x,
        y,
        z: p.z,
        s: 0.85 + rng() * 0.85,
        rot: rng() * Math.PI * 2,
      });
    }

    // Giant Tree Ferns & Cycads across jungle plateau, canyon edges & upper beach fringe
    for (let i = 0; i < 720 && treeFerns.length < 220; i++) {
      const p = samplePoint(rad * 0.92);
      if (isNearCamp(p.x, p.z)) continue;
      const sub = classifyRedstonePlateauSubBiome(p.x, p.z);
      if (sub === 'tidal_mudflats') continue;
      const y = RealTerrainDEM.getTerrainHeight(p.x, p.z);
      if (y < 2.2) continue;
      if (getSlope(p.x, p.z) > 0.65) continue;
      treeFerns.push({
        x: p.x,
        y,
        z: p.z,
        s: 0.75 + rng() * 0.8,
        rot: rng() * Math.PI * 2,
      });
    }

    // Golden-green Ginkgo groves & flowering Lovellea shrubs
    for (let i = 0; i < 420 && ginkgos.length < 95; i++) {
      const p = samplePoint(rad * 0.82);
      if (isNearCamp(p.x, p.z)) continue;
      const sub = classifyRedstonePlateauSubBiome(p.x, p.z);
      if (sub !== 'jungle_plateau' && sub !== 'jurassic_canyon_pocket') continue;
      const y = RealTerrainDEM.getTerrainHeight(p.x, p.z);
      if (y < 5.0 || getSlope(p.x, p.z) > 0.52) continue;
      ginkgos.push({
        x: p.x,
        y,
        z: p.z,
        s: 0.8 + rng() * 0.65,
        rot: rng() * Math.PI * 2,
      });
    }

    for (let i = 0; i < 360 && lovelleas.length < 110; i++) {
      const p = samplePoint(rad * 0.86);
      if (isNearCamp(p.x, p.z)) continue;
      const sub = classifyRedstonePlateauSubBiome(p.x, p.z);
      if (sub === 'tidal_mudflats') continue;
      const y = RealTerrainDEM.getTerrainHeight(p.x, p.z);
      if (y < 2.5 || getSlope(p.x, p.z) > 0.58) continue;
      lovelleas.push({
        x: p.x,
        y,
        z: p.z,
        s: 0.7 + rng() * 0.65,
        rot: rng() * Math.PI * 2,
      });
    }

    // Dense Sphenopteris fern understory (plateau, canyon edges, upper tidal fringe)
    for (let i = 0; i < 900 && groundFerns.length < 340; i++) {
      const p = samplePoint(rad * 0.94);
      if (isNearCamp(p.x, p.z)) continue;
      const y = RealTerrainDEM.getTerrainHeight(p.x, p.z);
      if (y < 1.1 || getSlope(p.x, p.z) > 0.68) continue;
      groundFerns.push({
        x: p.x,
        y,
        z: p.z,
        s: 0.65 + rng() * 0.85,
        rot: rng() * Math.PI * 2,
      });
    }

    // Coastal Tidal Mudflat shell scatter & exposed silt banks around SW mudflats
    const mx = REDSTONE_PLATEAU_CONFIG.mudflatsCenterX;
    const mz = REDSTONE_PLATEAU_CONFIG.mudflatsCenterZ;
    const mRad = REDSTONE_PLATEAU_CONFIG.mudflatsRadius;
    for (let i = 0; i < 320 && mudShells.length < 150; i++) {
      const a = rng() * Math.PI * 2;
      const r = Math.sqrt(rng()) * mRad;
      const x = mx + Math.cos(a) * r;
      const z = mz + Math.sin(a) * r;
      const y = RealTerrainDEM.getTerrainHeight(x, z);
      if (y < -0.3 || y > 2.6) continue;
      mudShells.push({
        x,
        y,
        z,
        s: 0.6 + rng() * 0.9,
        rot: rng() * Math.PI * 2,
      });
    }

    // Layered Red-Sandstone canyon boulders & hoodoo ledges along canyon walls & pocket
    for (let i = 0; i < 420 && canyonRocks.length < 115; i++) {
      const p = samplePoint(rad * 0.84);
      if (isNearCamp(p.x, p.z)) continue;
      const sub = classifyRedstonePlateauSubBiome(p.x, p.z);
      if (sub !== 'redstone_cliffs' && sub !== 'jurassic_canyon_pocket') continue;
      const y = RealTerrainDEM.getTerrainHeight(p.x, p.z);
      if (y < 3.0) continue;
      canyonRocks.push({
        x: p.x,
        y,
        z: p.z,
        sx: 1.8 + rng() * 3.4,
        sy: 0.9 + rng() * 2.1,
        sz: 1.6 + rng() * 3.0,
        rot: rng() * Math.PI * 2,
      });
    }

    // 2. Build InstancedMeshes (8 draw calls total for entire 50km-scale island!)

    // (A) Araucaria / Austrosequoia Trunks + Tiered Canopy
    if (conifers.length > 0) {
      const trunkGeo = new THREE.CylinderGeometry(0.28, 0.58, 12.5, 6);
      trunkGeo.translate(0, 6.25, 0);
      const canopyGeo = new THREE.ConeGeometry(4.4, 9.5, 7);
      canopyGeo.translate(0, 12.8, 0);
      this.geometries.push(trunkGeo, canopyGeo);

      const trunkMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, conifers.length);
      trunkMesh.name = 'RedstonePlateau_AraucariaTrunks';
      trunkMesh.castShadow = false;
      trunkMesh.receiveShadow = true;

      const canopyMesh = new THREE.InstancedMesh(canopyGeo, coniferCanopyMat, conifers.length);
      canopyMesh.name = 'RedstonePlateau_AraucariaCanopies';
      canopyMesh.castShadow = true;
      canopyMesh.receiveShadow = true;

      conifers.forEach((c, idx) => {
        dummy.position.set(c.x, c.y - 0.35, c.z);
        dummy.rotation.set(0, c.rot, 0);
        dummy.scale.set(c.s, c.s * (0.9 + (idx % 4) * 0.08), c.s);
        dummy.updateMatrix();
        trunkMesh.setMatrixAt(idx, dummy.matrix);
        canopyMesh.setMatrixAt(idx, dummy.matrix);

        color.setHSL(0.32 + ((idx * 17) % 10) * 0.004, 0.42, 0.24 + ((idx * 13) % 7) * 0.014);
        canopyMesh.setColorAt(idx, color);
      });
      trunkMesh.instanceMatrix.needsUpdate = true;
      canopyMesh.instanceMatrix.needsUpdate = true;
      if (canopyMesh.instanceColor) canopyMesh.instanceColor.needsUpdate = true;
      this.root.add(trunkMesh, canopyMesh);
    }

    // (B) Giant Mesozoic Tree Ferns & Cycads (castShadow = false)
    if (treeFerns.length > 0) {
      const fernCrownGeo = new THREE.ConeGeometry(2.6, 1.8, 6, 1, true);
      fernCrownGeo.scale(1, -1, 1);
      fernCrownGeo.translate(0, 3.2, 0);
      this.geometries.push(fernCrownGeo);

      const fernMesh = new THREE.InstancedMesh(fernCrownGeo, treeFernMat, treeFerns.length);
      fernMesh.name = 'RedstonePlateau_TreeFerns';
      fernMesh.castShadow = false;
      fernMesh.receiveShadow = true;

      treeFerns.forEach((f, idx) => {
        dummy.position.set(f.x, f.y - 0.15, f.z);
        dummy.rotation.set(0, f.rot, 0);
        dummy.scale.set(f.s, f.s, f.s);
        dummy.updateMatrix();
        fernMesh.setMatrixAt(idx, dummy.matrix);
        color.setHSL(0.30 + ((idx * 11) % 8) * 0.005, 0.46, 0.28 + ((idx * 7) % 6) * 0.015);
        fernMesh.setColorAt(idx, color);
      });
      fernMesh.instanceMatrix.needsUpdate = true;
      if (fernMesh.instanceColor) fernMesh.instanceColor.needsUpdate = true;
      this.root.add(fernMesh);
    }

    // (C) Ginkgo Groves (castShadow = false)
    if (ginkgos.length > 0) {
      const ginkgoGeo = new THREE.DodecahedronGeometry(2.7, 0);
      ginkgoGeo.scale(1.15, 0.92, 1.15);
      ginkgoGeo.translate(0, 4.6, 0);
      this.geometries.push(ginkgoGeo);

      const ginkgoMesh = new THREE.InstancedMesh(ginkgoGeo, ginkgoMat, ginkgos.length);
      ginkgoMesh.name = 'RedstonePlateau_GinkgoGroves';
      ginkgoMesh.castShadow = false;
      ginkgoMesh.receiveShadow = true;

      ginkgos.forEach((g, idx) => {
        dummy.position.set(g.x, g.y - 0.1, g.z);
        dummy.rotation.set(0, g.rot, 0);
        dummy.scale.set(g.s, g.s, g.s);
        dummy.updateMatrix();
        ginkgoMesh.setMatrixAt(idx, dummy.matrix);
        color.setHSL(0.22 + ((idx * 5) % 7) * 0.008, 0.50, 0.36 + ((idx * 9) % 5) * 0.015);
        ginkgoMesh.setColorAt(idx, color);
      });
      ginkgoMesh.instanceMatrix.needsUpdate = true;
      if (ginkgoMesh.instanceColor) ginkgoMesh.instanceColor.needsUpdate = true;
      this.root.add(ginkgoMesh);
    }

    // (D) Flowering Lovellea Mesozoic Shrubs (castShadow = false)
    if (lovelleas.length > 0) {
      const lovGeo = new THREE.IcosahedronGeometry(1.05, 0);
      lovGeo.scale(1.25, 0.72, 1.25);
      lovGeo.translate(0, 0.72, 0);
      this.geometries.push(lovGeo);

      const lovMesh = new THREE.InstancedMesh(lovGeo, lovelleaMat, lovelleas.length);
      lovMesh.name = 'RedstonePlateau_LovelleaShrubs';
      lovMesh.castShadow = false;
      lovMesh.receiveShadow = true;

      lovelleas.forEach((l, idx) => {
        dummy.position.set(l.x, l.y - 0.1, l.z);
        dummy.rotation.set(0, l.rot, 0);
        dummy.scale.set(l.s, l.s, l.s);
        dummy.updateMatrix();
        lovMesh.setMatrixAt(idx, dummy.matrix);
        color.setHSL(0.03 + ((idx * 7) % 6) * 0.012, 0.58, 0.44 + ((idx * 5) % 4) * 0.02);
        lovMesh.setColorAt(idx, color);
      });
      lovMesh.instanceMatrix.needsUpdate = true;
      if (lovMesh.instanceColor) lovMesh.instanceColor.needsUpdate = true;
      this.root.add(lovMesh);
    }

    // (E) Dense Sphenopteris Ground Fern Understory (castShadow = false)
    if (groundFerns.length > 0) {
      const gfGeo = new THREE.ConeGeometry(1.35, 0.78, 5, 1, true);
      gfGeo.scale(1, -1, 1);
      gfGeo.translate(0, 0.55, 0);
      this.geometries.push(gfGeo);

      const gfMesh = new THREE.InstancedMesh(gfGeo, sphenopterisMat, groundFerns.length);
      gfMesh.name = 'RedstonePlateau_SphenopterisUnderstory';
      gfMesh.castShadow = false;
      gfMesh.receiveShadow = true;

      groundFerns.forEach((f, idx) => {
        dummy.position.set(f.x, f.y - 0.08, f.z);
        dummy.rotation.set(0, f.rot, 0);
        dummy.scale.set(f.s, f.s, f.s);
        dummy.updateMatrix();
        gfMesh.setMatrixAt(idx, dummy.matrix);
        color.setHSL(0.31 + ((idx * 13) % 7) * 0.006, 0.44, 0.25 + ((idx * 3) % 5) * 0.015);
        gfMesh.setColorAt(idx, color);
      });
      gfMesh.instanceMatrix.needsUpdate = true;
      if (gfMesh.instanceColor) gfMesh.instanceColor.needsUpdate = true;
      this.root.add(gfMesh);
    }

    // (F) Coastal Tidal Mudflat Shell Scatter & Silt Banks (castShadow = false)
    if (mudShells.length > 0) {
      const shellGeo = new THREE.CylinderGeometry(0.28, 0.42, 0.16, 6);
      shellGeo.translate(0, 0.08, 0);
      this.geometries.push(shellGeo);

      const shellMesh = new THREE.InstancedMesh(shellGeo, shellMat, mudShells.length);
      shellMesh.name = 'RedstonePlateau_MudflatShells';
      shellMesh.castShadow = false;
      shellMesh.receiveShadow = true;

      mudShells.forEach((sh, idx) => {
        dummy.position.set(sh.x, sh.y - 0.02, sh.z);
        dummy.rotation.set((idx % 3) * 0.08, sh.rot, 0);
        dummy.scale.set(sh.s * 1.4, sh.s * 0.7, sh.s);
        dummy.updateMatrix();
        shellMesh.setMatrixAt(idx, dummy.matrix);
        color.setHSL(0.10, 0.22, 0.64 + ((idx * 7) % 5) * 0.03);
        shellMesh.setColorAt(idx, color);
      });
      shellMesh.instanceMatrix.needsUpdate = true;
      if (shellMesh.instanceColor) shellMesh.instanceColor.needsUpdate = true;
      this.root.add(shellMesh);
    }

    // (G) Layered Red-Sandstone Canyon Boulders & Ledges (castShadow = false)
    if (canyonRocks.length > 0) {
      const rockGeo = new THREE.BoxGeometry(1, 1, 1);
      rockGeo.translate(0, 0.42, 0);
      this.geometries.push(rockGeo);

      const rockMesh = new THREE.InstancedMesh(rockGeo, sandstoneMat, canyonRocks.length);
      rockMesh.name = 'RedstonePlateau_SandstoneOutcrops';
      rockMesh.castShadow = false;
      rockMesh.receiveShadow = true;

      canyonRocks.forEach((r, idx) => {
        dummy.position.set(r.x, r.y - 0.25, r.z);
        dummy.rotation.set(0, r.rot, 0);
        dummy.scale.set(r.sx, r.sy, r.sz);
        dummy.updateMatrix();
        rockMesh.setMatrixAt(idx, dummy.matrix);
        color.setHSL(0.05 + ((idx * 5) % 4) * 0.012, 0.56, 0.38 + ((idx * 7) % 5) * 0.02);
        rockMesh.setColorAt(idx, color);
      });
      rockMesh.instanceMatrix.needsUpdate = true;
      if (rockMesh.instanceColor) rockMesh.instanceColor.needsUpdate = true;
      this.root.add(rockMesh);
    }
  }

  public update(playerPos: THREE.Vector3, activeRegion: ExpeditionRegionId): void {
    const nearIsland =
      activeRegion === 'eromanga_winton' &&
      isInsideRedstonePlateau(playerPos.x, playerPos.z, 480);

    if (nearIsland) {
      if (!this.built) {
        this.buildIfNeeded();
      }
      this.root.visible = true;
    } else if (this.root.visible) {
      this.root.visible = false;
    }
  }

  public dispose(): void {
    this.scene.remove(this.root);
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.geometries.length = 0;
    this.materials.length = 0;
  }
}
