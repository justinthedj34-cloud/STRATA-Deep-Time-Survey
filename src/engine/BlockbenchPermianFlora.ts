import * as THREE from 'three';
import { FoliageWindShader, FoliageWindUniforms } from './FoliageWindShader';

interface BoxPartSpec {
  size: [number, number, number];
  pos: [number, number, number];
  rot?: [number, number, number];
  color: string;
  leafWeight?: number;
  bendScale?: number;
}

interface CardSpec {
  w: number;
  h: number;
  pos: [number, number, number];
  rot: [number, number, number];
  color?: string;
}

export interface PermianFloraBundle {
  // Calamites (Giant Ribbed Horsetail Trees, 4m-7m along riverbanks & Calamites Oasis)
  calamitesTrunkGeo: THREE.BufferGeometry;
  calamitesCanopyGeo: THREE.BufferGeometry;
  calamitesTrunkMat: THREE.MeshStandardMaterial;
  calamitesCanopyMat: THREE.MeshStandardMaterial;

  // Psaronius Tree Ferns (damp washes & canyon alcoves)
  psaroniusTrunkGeo: THREE.BufferGeometry;
  psaroniusCrownGeo: THREE.BufferGeometry;
  psaroniusTrunkMat: THREE.MeshStandardMaterial;
  psaroniusCrownMat: THREE.MeshStandardMaterial;

  // Alethopteris / Gigantopteris Seed Ferns (lush prehistoric fern thickets hugging washes & banks)
  seedFernGeo: THREE.BufferGeometry;
  seedFernMat: THREE.MeshStandardMaterial;

  // Walchia Primitive Conifers (wind-sculpted upturned boughs on dry red-rock benches)
  walchiaTrunkGeo: THREE.BufferGeometry;
  walchiaCanopyGeo: THREE.BufferGeometry;
  walchiaTrunkMat: THREE.MeshStandardMaterial;
  walchiaCanopyMat: THREE.MeshStandardMaterial;

  // Cordaites Gymnosperms (tall trunks & strap-blade foliage crowns)
  cordaitesTrunkGeo: THREE.BufferGeometry;
  cordaitesCanopyGeo: THREE.BufferGeometry;
  cordaitesTrunkMat: THREE.MeshStandardMaterial;
  cordaitesCanopyMat: THREE.MeshStandardMaterial;

  // Cutler Red-Bed Sandstone Spires & Boulders (strict BoxGeometry + NearestFilter)
  redSandstoneSpireGeo: THREE.BufferGeometry;
  redBoulderGeo: THREE.BufferGeometry;
  redSandstoneMat: THREE.MeshStandardMaterial;

  // Expanded Utah 5-Era Geological & Marine Fossil Props (strict BoxGeometry ONLY)
  cedarArchGeo: THREE.BufferGeometry;
  trackwaySlabGeo: THREE.BufferGeometry;
  marineFossilBedGeo: THREE.BufferGeometry;
  ashPyriteSlabGeo: THREE.BufferGeometry;
  marineLimestoneMat: THREE.MeshStandardMaterial;
  ashPyriteMat: THREE.MeshStandardMaterial;

  // Pangaean Siltstone Bayou (~260 Ma) Strict BoxGeometry Flora & Props
  glossopterisGeo: THREE.BufferGeometry;
  glossopterisMat: THREE.MeshStandardMaterial;
  mossyFallenLogGeo: THREE.BufferGeometry;
  mossyFallenLogMat: THREE.MeshStandardMaterial;
  bayouSiltstoneBoulderGeo: THREE.BufferGeometry;
  bayouSiltstoneBoulderMat: THREE.MeshStandardMaterial;

  // Lifecycle & Tree-Topple props
  brokenStumpGeo: THREE.BufferGeometry;
  fallenLogGeo: THREE.BufferGeometry;
  saplingGeo: THREE.BufferGeometry;
  woodPropMat: THREE.MeshStandardMaterial;
  saplingMat: THREE.MeshStandardMaterial;
}

/**
 * BlockbenchPermianFlora.ts
 * 100% Authentic Early Permian (~299-272 Ma) Cutler Group flora & red-bed sandstone rocks:
 * - ZERO flowering plants, ZERO Cretaceous redwoods, ZERO modern grass!
 * - Built strictly in Blockbench pixel-art style: THREE.BoxGeometry + crossed alpha-cutout PlaneGeometry
 * - NearestFilter crisp textures (alphaTest: 0.5) + FoliageWindShader wind gusts.
 */
export class BlockbenchPermianFlora {
  private static cache: PermianFloraBundle | null = null;
  private static textures: THREE.Texture[] = [];

  private static hash2(x: number, y: number, seed: number): number {
    const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
    return n - Math.floor(n);
  }

  private static makePixelTexture(
    size: number,
    draw: (ctx: CanvasRenderingContext2D, s: number) => void,
    repeatWrap = false
  ): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    draw(ctx, size);

    const tex = new THREE.CanvasTexture(canvas);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    if (repeatWrap) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
    }
    tex.needsUpdate = true;
    this.textures.push(tex);
    return tex;
  }

  private static mergeBoxes(specs: BoxPartSpec[], worldStrataUV = false): THREE.BufferGeometry {
    const geos: THREE.BufferGeometry[] = [];
    const col = new THREE.Color();

    for (const sp of specs) {
      const box = new THREE.BoxGeometry(sp.size[0], sp.size[1], sp.size[2]);
      const mat4 = new THREE.Matrix4().compose(
        new THREE.Vector3(sp.pos[0], sp.pos[1], sp.pos[2]),
        new THREE.Quaternion().setFromEuler(
          new THREE.Euler(sp.rot?.[0] ?? 0, sp.rot?.[1] ?? 0, sp.rot?.[2] ?? 0)
        ),
        new THREE.Vector3(1, 1, 1)
      );
      box.applyMatrix4(mat4);
      const nonIdx = box.toNonIndexed();
      box.dispose();

      if (worldStrataUV) {
        const posAttr = nonIdx.attributes.position;
        const normAttr = nonIdx.attributes.normal;
        const uvAttr = nonIdx.attributes.uv;
        for (let i = 0; i < posAttr.count; i++) {
          const px = posAttr.getX(i);
          const py = posAttr.getY(i);
          const pz = posAttr.getZ(i);
          const ax = Math.abs(normAttr.getX(i));
          const ay = Math.abs(normAttr.getY(i));
          if (ay > 0.5) {
            uvAttr.setXY(i, px * 0.45, pz * 0.45);
          } else if (ax > 0.5) {
            uvAttr.setXY(i, pz * 0.45, py * 0.55);
          } else {
            uvAttr.setXY(i, px * 0.45, py * 0.55);
          }
        }
        uvAttr.needsUpdate = true;
      }

      const count = nonIdx.attributes.position.count;
      const colors = new Float32Array(count * 3);
      const windData = new Float32Array(count * 2);
      col.set(sp.color);
      const lw = sp.leafWeight ?? 0.0;
      const bs = sp.bendScale ?? 1.0;

      for (let i = 0; i < count; i++) {
        colors[i * 3] = col.r;
        colors[i * 3 + 1] = col.g;
        colors[i * 3 + 2] = col.b;
        windData[i * 2] = lw;
        windData[i * 2 + 1] = bs;
      }

      nonIdx.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      nonIdx.setAttribute('aWindData', new THREE.BufferAttribute(windData, 2));
      geos.push(nonIdx);
    }

    return this.concatGeometries(geos);
  }

  private static mergeCards(cards: CardSpec[], leafWeight = 1.0): THREE.BufferGeometry {
    const geos: THREE.BufferGeometry[] = [];
    const col = new THREE.Color();

    for (const c of cards) {
      const plane = new THREE.PlaneGeometry(c.w, c.h, 1, 1);
      const mat4 = new THREE.Matrix4().compose(
        new THREE.Vector3(c.pos[0], c.pos[1], c.pos[2]),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(c.rot[0], c.rot[1], c.rot[2])),
        new THREE.Vector3(1, 1, 1)
      );
      plane.applyMatrix4(mat4);
      const nonIdx = plane.toNonIndexed();
      plane.dispose();

      const count = nonIdx.attributes.position.count;
      const colors = new Float32Array(count * 3);
      const windData = new Float32Array(count * 2);
      col.set(c.color ?? '#ffffff');
      for (let i = 0; i < count; i++) {
        colors[i * 3] = col.r;
        colors[i * 3 + 1] = col.g;
        colors[i * 3 + 2] = col.b;
        windData[i * 2] = leafWeight;
        windData[i * 2 + 1] = 1.0;
      }
      nonIdx.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      nonIdx.setAttribute('aWindData', new THREE.BufferAttribute(windData, 2));
      geos.push(nonIdx);
    }

    return this.concatGeometries(geos, true);
  }

  private static concatGeometries(geos: THREE.BufferGeometry[], includeWind = true): THREE.BufferGeometry {
    let totalVerts = 0;
    for (const g of geos) totalVerts += g.attributes.position.count;

    const pos = new Float32Array(totalVerts * 3);
    const norm = new Float32Array(totalVerts * 3);
    const uv = new Float32Array(totalVerts * 2);
    const color = new Float32Array(totalVerts * 3);
    const wind = includeWind ? new Float32Array(totalVerts * 2) : null;

    let offset = 0;
    for (const g of geos) {
      if (!g.attributes.normal) g.computeVertexNormals();
      const count = g.attributes.position.count;
      pos.set(g.attributes.position.array, offset * 3);
      norm.set(g.attributes.normal.array, offset * 3);
      if (g.attributes.uv) uv.set(g.attributes.uv.array, offset * 2);
      if (g.attributes.color) color.set(g.attributes.color.array, offset * 3);
      if (wind && g.attributes.aWindData) wind.set(g.attributes.aWindData.array, offset * 2);
      offset += count;
      g.dispose();
    }

    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    merged.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
    merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    merged.setAttribute('color', new THREE.BufferAttribute(color, 3));
    if (wind) merged.setAttribute('aWindData', new THREE.BufferAttribute(wind, 2));
    merged.computeBoundingSphere();
    return merged;
  }

  // =========================================================================
  // CRISP PERMIAN PIXEL-ART TEXTURES (NearestFilter)
  // =========================================================================
  private static createCalamitesStemTexture(): THREE.CanvasTexture {
    return this.makePixelTexture(
      32,
      (ctx, s) => {
        for (let y = 0; y < s; y++) {
          const isNodeRing = y % 8 === 0;
          for (let x = 0; x < s; x++) {
            const rib = x % 3 === 0 ? -1 : x % 3 === 1 ? 1 : 0;
            const h = this.hash2(x, Math.floor(y / 2), 13);
            if (isNodeRing) {
              ctx.fillStyle = h > 0.4 ? '#364323' : '#2b361c';
            } else if (rib > 0) {
              ctx.fillStyle = h > 0.5 ? '#6d8340' : '#5e7335';
            } else if (rib < 0) {
              ctx.fillStyle = '#425225';
            } else {
              ctx.fillStyle = '#53672e';
            }
            ctx.fillRect(x, y, 1, 1);
          }
        }
      },
      true
    );
  }

  /** Bottle-brush sphenopsid leaf whorl card texture (Calamites Annularia whorls) */
  private static createCalamitesWhorlTexture(): THREE.CanvasTexture {
    return this.makePixelTexture(32, (ctx, s) => {
      ctx.clearRect(0, 0, s, s);
      // Central woody node stem
      ctx.fillStyle = '#556831';
      ctx.fillRect(15, 4, 2, 24);
      // Horizontal radial whorls of needle-like sphenopsid leaves
      const rows = [7, 13, 19, 25];
      for (const ry of rows) {
        for (let x = 2; x < 30; x++) {
          const dist = Math.abs(x - 16);
          if (dist > 13) continue;
          const droop = dist > 7 ? 1 : 0;
          const col = dist < 4 ? '#4d6f2a' : dist < 9 ? '#6b9238' : '#85ab47';
          ctx.fillStyle = col;
          ctx.fillRect(x, ry + droop, 1, 2);
          if (x % 2 === 0 && dist < 11) {
            ctx.fillStyle = '#5e8432';
            ctx.fillRect(x, ry - 1 + droop, 1, 1);
          }
        }
      }
    });
  }

  /** Seed Fern / Psaronius broad pinnate Permian fern frond (alpha-cutout 32x32) */
  private static createSeedFernFrondTexture(warmOlive = false): THREE.CanvasTexture {
    return this.makePixelTexture(32, (ctx, s) => {
      ctx.clearRect(0, 0, s, s);
      for (let y = 2; y < s; y++) {
        const t = (s - y) / s;
        const cx = Math.round(16 + Math.sin(t * 2.3) * 1.4);
        ctx.fillStyle = y > s - 5 ? '#4c3e26' : '#4a6829';
        ctx.fillRect(cx, y, 1, 1);

        const span = Math.round(Math.sin(Math.pow(t, 0.72) * Math.PI) * 13.0);
        if (y % 2 === 0 && span >= 2 && y < s - 3) {
          for (let dx = 1; dx <= span; dx++) {
            const h = this.hash2(dx, y, warmOlive ? 59 : 41);
            const tip = dx >= span - 1;
            const c = warmOlive
              ? tip
                ? '#95a54a'
                : h > 0.55
                  ? '#768c3a'
                  : '#5a732d'
              : tip
                ? '#7aa144'
                : h > 0.55
                  ? '#5c8432'
                  : '#446825';
            ctx.fillStyle = c;
            ctx.fillRect(cx - dx, y, 1, 2);
            ctx.fillRect(cx + dx, y, 1, 2);
          }
        }
      }
    });
  }

  private static createBarkTexture(seed: number, palette: string[]): THREE.CanvasTexture {
    return this.makePixelTexture(
      32,
      (ctx, s) => {
        for (let x = 0; x < s; x++) {
          const ridge = Math.sin(x * 1.15 + seed);
          for (let y = 0; y < s; y++) {
            const h = this.hash2(x, Math.floor(y / 3), seed);
            let idx = 1;
            if (ridge > 0.42 && h > 0.35) idx = 2;
            else if (ridge < -0.42 || h < 0.22) idx = 0;
            else if (h > 0.86 && palette.length > 3) idx = 3;
            ctx.fillStyle = palette[idx];
            ctx.fillRect(x, y, 1, 1);
          }
        }
      },
      true
    );
  }

  private static createConiferNeedleTexture(seed: number, palette: string[]): THREE.CanvasTexture {
    return this.makePixelTexture(
      32,
      (ctx, s) => {
        for (let y = 0; y < s; y++) {
          for (let x = 0; x < s; x++) {
            const h = this.hash2(x, y, seed);
            let idx = 1;
            if (h > 0.72) idx = 2;
            else if (h < 0.24) idx = 0;
            else if (h > 0.55 && palette.length > 3) idx = 3;
            ctx.fillStyle = palette[idx];
            ctx.fillRect(x, y, 1, 1);
          }
        }
      },
      true
    );
  }

  private static createRedSandstoneTexture(): THREE.CanvasTexture {
    return this.makePixelTexture(
      32,
      (ctx, s) => {
        for (let y = 0; y < s; y++) {
          // Cross-bedded Permian red sandstone & pale siltstone bands
          const strata = Math.sin(y * 0.55);
          for (let x = 0; x < s; x++) {
            const h = this.hash2(x, y, 913);
            let col = '#a94830';
            if (strata > 0.65) col = h > 0.45 ? '#d07d52' : '#bc5d3b';
            else if (strata < -0.58) col = h > 0.5 ? '#7c2b1e' : '#8f3525';
            else if (h > 0.85) col = '#c56e45';
            else if (h < 0.16) col = '#70271b';
            ctx.fillStyle = col;
            ctx.fillRect(x, y, 1, 1);
          }
        }
      },
      true
    );
  }

  /** Crisp NearestFilter Glossopteris tongue-fern midrib & reticulate venation texture */
  private static createGlossopterisLeafTexture(): THREE.CanvasTexture {
    return this.makePixelTexture(
      32,
      (ctx, s) => {
        for (let y = 0; y < s; y++) {
          for (let x = 0; x < s; x++) {
            const distMid = Math.abs(x - 16);
            const h = this.hash2(x, y, 731);
            if (distMid <= 1) {
              ctx.fillStyle = '#89ad48'; // signature bold Glossopteris central midrib
            } else if ((y + distMid) % 4 === 0 && distMid < 13) {
              ctx.fillStyle = '#5c8a36'; // reticulate tongue-leaf lateral vein
            } else {
              ctx.fillStyle = h > 0.65 ? '#48762c' : h < 0.25 ? '#2f5420' : '#3c6626';
            }
            ctx.fillRect(x, y, 1, 1);
          }
        }
      },
      true
    );
  }

  /** Dark olive-charcoal bayou siltstone texture with mossy flecks */
  private static createBayouSiltstoneTexture(): THREE.CanvasTexture {
    return this.makePixelTexture(
      32,
      (ctx, s) => {
        for (let y = 0; y < s; y++) {
          const strata = Math.sin(y * 0.62);
          for (let x = 0; x < s; x++) {
            const h = this.hash2(x, y, 821);
            let col = '#353e32';
            if (y < 6 && h > 0.32) col = h > 0.68 ? '#5c7c38' : '#46622c';
            else if (strata > 0.55) col = '#444f3d';
            else if (strata < -0.5) col = '#232922';
            else if (h > 0.85) col = '#53604a';
            ctx.fillStyle = col;
            ctx.fillRect(x, y, 1, 1);
          }
        }
      },
      true
    );
  }

  // =========================================================================
  // PERMIAN ARCHETYPE GEOMETRIES (Strict BoxGeometry + PlaneGeometry)
  // =========================================================================

  /** 1. Calamites (4m-7m Giant Ribbed Horsetail Tree: segmented culm + bottle-brush whorls) */
  private static buildCalamitesTrunkGeo(): THREE.BufferGeometry {
    const parts: BoxPartSpec[] = [
      // Root anchor (-0.85m embed) + flaring subterranean rhizome collar
      { size: [0.68, 1.05, 0.68], pos: [0, -0.32, 0], color: '#455427' },
      { size: [0.46, 0.40, 0.46], pos: [0, 0.30, 0], color: '#556730' },
      // Segmented bamboo-like hollow stem segments with dark node rings
      { size: [0.34, 1.35, 0.34], pos: [0, 1.08, 0], color: '#617737', bendScale: 0.7 },
      { size: [0.38, 0.10, 0.38], pos: [0, 1.78, 0], color: '#33401f', bendScale: 0.8 },
      { size: [0.28, 1.30, 0.28], pos: [0.02, 2.48, 0], color: '#6b823c', bendScale: 0.9 },
      { size: [0.32, 0.10, 0.32], pos: [0.02, 3.16, 0], color: '#33401f', bendScale: 1.0 },
      { size: [0.22, 1.25, 0.22], pos: [0.04, 3.82, -0.02], color: '#769043', bendScale: 1.15 },
      { size: [0.25, 0.09, 0.25], pos: [0.04, 4.46, -0.02], color: '#33401f', bendScale: 1.25 },
      { size: [0.16, 1.05, 0.16], pos: [0.05, 5.02, -0.02], color: '#829c4b', bendScale: 1.35 },
    ];
    return this.mergeBoxes(parts);
  }

  private static buildCalamitesCanopyGeo(): THREE.BufferGeometry {
    const cards: CardSpec[] = [];
    const tiers = [
      { y: 2.85, w: 1.65, h: 1.15 },
      { y: 3.75, w: 1.95, h: 1.25 },
      { y: 4.55, w: 1.70, h: 1.15 },
      { y: 5.30, w: 1.25, h: 1.00 },
    ];
    for (let t = 0; t < tiers.length; t++) {
      const tier = tiers[t];
      for (let k = 0; k < 3; k++) {
        const yaw = t * 0.42 + (k * Math.PI) / 3;
        cards.push({
          w: tier.w,
          h: tier.h,
          pos: [0.04, tier.y, -0.02],
          rot: [0, yaw, 0],
          color: t >= 2 ? '#e6f2c2' : '#d2e2ad',
        });
      }
    }
    return this.mergeCards(cards, 1.0);
  }

  /** 2. Psaronius Tree Fern (Permian Marattialean tree fern) */
  private static buildPsaroniusTrunkGeo(): THREE.BufferGeometry {
    return this.mergeBoxes([
      { size: [0.84, 1.0, 0.84], pos: [0, -0.35, 0], color: '#4c3a28' },
      { size: [0.62, 1.35, 0.62], pos: [0, 0.65, 0], color: '#5c4631', bendScale: 0.7 },
      { size: [0.48, 1.25, 0.48], pos: [0.04, 1.88, 0.02], color: '#6b5239', bendScale: 0.9 },
      { size: [0.38, 0.90, 0.38], pos: [0.06, 2.82, 0.04], color: '#785e42', bendScale: 1.05 },
    ]);
  }

  private static buildPsaroniusCrownGeo(): THREE.BufferGeometry {
    const cards: CardSpec[] = [];
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const dist = 0.85;
      cards.push({
        w: 1.55,
        h: 2.05,
        pos: [0.06 + Math.sin(ang) * dist, 3.25, 0.04 + Math.cos(ang) * dist],
        rot: [0.95, ang, 0],
        color: i % 2 === 0 ? '#86a64c' : '#6f913d',
      });
    }
    return this.mergeCards(cards, 1.0);
  }

  /** 3. Alethopteris / Gigantopteris Seed Fern Thicket (hugging damp washes & alcoves) */
  private static buildSeedFernGeo(): THREE.BufferGeometry {
    const cards: CardSpec[] = [];
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + (i % 2) * 0.25;
      const tilt = 0.58 + (i % 2) * 0.22;
      const r = 0.28 + (i % 2) * 0.14;
      cards.push({
        w: 1.48,
        h: 1.62,
        pos: [Math.sin(ang) * r, 0.56, Math.cos(ang) * r],
        rot: [tilt, ang, 0],
        color: i % 2 === 0 ? '#d8e8b0' : '#bfd48e',
      });
    }
    return this.mergeCards(cards, 1.0);
  }

  /** 4. Walchia Primitive Conifer (sweeping upturned Permian boughs across dry red-rock benches) */
  private static buildWalchiaTrunkGeo(): THREE.BufferGeometry {
    return this.mergeBoxes([
      { size: [0.92, 1.15, 0.92], pos: [0, -0.45, 0], color: '#5b4132' },
      { size: [0.58, 2.25, 0.58], pos: [0, 1.08, 0], color: '#6b4d3b', bendScale: 0.6 },
      { size: [0.42, 2.20, 0.42], pos: [0.08, 3.15, -0.05], rot: [0.04, 0, -0.05], color: '#785844', bendScale: 0.85 },
      { size: [0.26, 1.85, 0.26], pos: [0.16, 4.95, -0.08], rot: [0.05, 0, -0.04], color: '#84624c', bendScale: 1.1 },
      // Upturned skeletal primary boughs
      { size: [1.65, 0.18, 0.20], pos: [-0.72, 2.75, 0.15], rot: [0.08, 0.2, -0.28], color: '#6b4d3b', bendScale: 0.9 },
      { size: [1.55, 0.16, 0.18], pos: [0.85, 3.25, -0.22], rot: [-0.06, -0.3, 0.30], color: '#6b4d3b', bendScale: 0.95 },
      { size: [0.18, 0.16, 1.45], pos: [0.08, 3.85, 0.68], rot: [-0.28, 0.15, 0.04], color: '#785844', bendScale: 1.0 },
    ]);
  }

  private static buildWalchiaCanopyGeo(): THREE.BufferGeometry {
    return this.mergeBoxes([
      // Sweeping upturned fan-like Permian foliage pads (muted grey-olive / sage conifer tones)
      { size: [1.95, 0.48, 1.35], pos: [-1.15, 3.05, 0.22], rot: [0.08, 0.22, -0.22], color: '#536c3e', leafWeight: 1.0, bendScale: 1.0 },
      { size: [1.85, 0.46, 1.30], pos: [1.22, 3.58, -0.28], rot: [-0.06, -0.25, 0.24], color: '#5f7a46', leafWeight: 1.0, bendScale: 1.05 },
      { size: [1.45, 0.44, 1.78], pos: [0.14, 4.18, 0.98], rot: [-0.22, 0.12, 0.05], color: '#587241', leafWeight: 1.0, bendScale: 1.1 },
      { size: [1.55, 0.44, 1.65], pos: [-0.22, 4.42, -0.92], rot: [0.20, -0.18, -0.06], color: '#4d6539', leafWeight: 1.0, bendScale: 1.1 },
      { size: [1.85, 0.56, 1.72], pos: [0.16, 5.25, -0.08], rot: [0.04, 0.3, 0.06], color: '#67844d', leafWeight: 1.0, bendScale: 1.2 },
      { size: [1.18, 0.48, 1.12], pos: [0.22, 5.88, -0.10], rot: [0.02, -0.2, -0.04], color: '#759356', leafWeight: 1.0, bendScale: 1.3 },
    ]);
  }

  /** 5. Cordaites (Slender Permian Gymnosperm with radiating strap-leaf crown) */
  private static buildCordaitesTrunkGeo(): THREE.BufferGeometry {
    return this.mergeBoxes([
      { size: [0.76, 1.05, 0.76], pos: [0, -0.40, 0], color: '#5a4636' },
      { size: [0.46, 2.35, 0.46], pos: [0, 1.15, 0], color: '#6b5542', bendScale: 0.75 },
      { size: [0.34, 2.15, 0.34], pos: [-0.04, 3.25, 0.04], color: '#7a614c', bendScale: 1.0 },
      { size: [0.24, 1.35, 0.24], pos: [-0.06, 4.85, 0.06], color: '#876d56', bendScale: 1.2 },
    ]);
  }

  private static buildCordaitesCanopyGeo(): THREE.BufferGeometry {
    const parts: BoxPartSpec[] = [];
    // Strap-like radiating Cordaites blades built strictly from angled elongated boxes
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2;
      const tierY = i % 2 === 0 ? 5.35 : 5.75;
      const tilt = i % 2 === 0 ? 0.58 : 0.35;
      const r = 0.78;
      parts.push({
        size: [0.32, 0.08, 1.85],
        pos: [-0.06 + Math.sin(ang) * r, tierY, 0.06 + Math.cos(ang) * r],
        rot: [-tilt, ang, 0],
        color: i % 2 === 0 ? '#5c7c41' : '#73954f',
        leafWeight: 1.0,
        bendScale: 1.25,
      });
    }
    parts.push({
      size: [0.85, 0.45, 0.85],
      pos: [-0.06, 5.55, 0.06],
      color: '#4f6b36',
      leafWeight: 1.0,
      bendScale: 1.2,
    });
    return this.mergeBoxes(parts);
  }

  /** 6. Cutler Red-Bed Sandstone Spire & Boulder (strict BoxGeometry) */
  private static buildRedSandstoneSpireGeo(): THREE.BufferGeometry {
    return this.mergeBoxes(
      [
        // Broad flared red siltstone base (-1.6m embed)
        { size: [3.8, 2.8, 3.6], pos: [0, -0.45, 0], rot: [0, 0.12, 0], color: '#e6b8a2' },
        { size: [2.7, 2.2, 2.5], pos: [0.1, 1.75, -0.05], rot: [0, -0.1, 0.02], color: '#f2cab4' },
        { size: [1.75, 2.1, 1.7], pos: [-0.06, 3.55, 0.04], rot: [0, 0.22, -0.02], color: '#ffd9c2' },
        // Balanced iron-oxide sandstone caprock slab
        { size: [2.35, 0.75, 2.15], pos: [0.02, 4.72, 0], rot: [0.02, 0.15, -0.02], color: '#d89b7e' },
      ],
      true
    );
  }

  private static buildRedBoulderGeo(): THREE.BufferGeometry {
    return this.mergeBoxes(
      [
        { size: [1.85, 0.85, 1.55], pos: [0, 0.18, 0], rot: [0.04, 0.3, -0.05], color: '#eab9a2' },
        { size: [1.22, 0.64, 1.12], pos: [0.25, 0.56, -0.15], rot: [-0.08, -0.4, 0.1], color: '#f5cbb3' },
        { size: [0.88, 0.48, 0.82], pos: [-0.32, 0.42, 0.24], rot: [0.1, 0.6, 0.06], color: '#dca388' },
      ],
      true
    );
  }

  /** 7. Permian Broken Stump, Fallen Log & Sapling */
  private static buildBrokenStumpGeo(): THREE.BufferGeometry {
    return this.mergeBoxes([
      { size: [0.90, 0.95, 0.90], pos: [0, -0.32, 0], color: '#614635' },
      { size: [0.58, 0.72, 0.58], pos: [0, 0.34, 0], color: '#6f513d' },
      { size: [0.22, 0.38, 0.24], pos: [-0.14, 0.76, 0.10], rot: [0.14, 0, 0.10], color: '#9c7d5e' },
      { size: [0.20, 0.32, 0.20], pos: [0.14, 0.72, -0.10], rot: [-0.10, 0, -0.14], color: '#a88968' },
    ]);
  }

  private static buildFallenLogGeo(): THREE.BufferGeometry {
    return this.mergeBoxes([
      { size: [0.56, 0.52, 4.4], pos: [0, 0.25, 2.3], rot: [0.02, 0.03, 0.04], color: '#6b4d3b' },
      { size: [0.38, 0.36, 1.6], pos: [0.12, 0.32, 4.9], rot: [-0.04, 0.12, 0], color: '#785844' },
      { size: [0.95, 0.18, 0.20], pos: [0.52, 0.32, 3.6], rot: [0, 0.35, 0.14], color: '#614635' },
    ]);
  }

  private static buildSaplingGeo(): THREE.BufferGeometry {
    return this.mergeBoxes([
      { size: [0.18, 0.45, 0.18], pos: [0, -0.15, 0], color: '#5c4631' },
      { size: [0.14, 0.95, 0.14], pos: [0, 0.50, 0], color: '#6b823c', bendScale: 0.9 },
      { size: [0.72, 0.38, 0.68], pos: [0, 0.98, 0], color: '#759648', leafWeight: 1.0, bendScale: 1.1 },
    ]);
  }

  /** 8. Cedar Mesa Natural Sandstone Arch & Fin (strict BoxGeometry ONLY) */
  private static buildCedarArchGeo(): THREE.BufferGeometry {
    return this.mergeBoxes(
      [
        // Left & right stepped salmon-buff sandstone pillars (-0.9m embedded)
        { size: [2.4, 3.8, 2.2], pos: [-3.4, 1.0, 0], rot: [0, 0.08, -0.06], color: '#e3b286' },
        { size: [2.0, 2.9, 1.9], pos: [-2.8, 3.8, 0.05], rot: [0, -0.05, -0.14], color: '#eed0ab' },
        { size: [2.5, 3.9, 2.3], pos: [3.4, 1.0, 0], rot: [0, -0.08, 0.06], color: '#de9d74' },
        { size: [2.0, 2.8, 1.9], pos: [2.8, 3.8, -0.05], rot: [0, 0.05, 0.14], color: '#f2dab9' },
        // Spanning cross-bedded sandstone arch lintel blocks
        { size: [3.2, 1.35, 1.8], pos: [-1.4, 5.2, 0], rot: [0, 0.02, 0.14], color: '#f5e1c2' },
        { size: [3.2, 1.35, 1.8], pos: [1.4, 5.2, 0], rot: [0, -0.02, -0.14], color: '#edd1a8' },
        { size: [2.8, 1.25, 1.9], pos: [0, 5.65, 0], rot: [0, 0, 0], color: '#f8e9cf' },
      ],
      true
    );
  }

  /** 9. Fossilized Tetrapod Trackway Slab (Cedar Mesa & 252 Ma recovery ledges) */
  private static buildTrackwaySlabGeo(): THREE.BufferGeometry {
    return this.mergeBoxes(
      [
        { size: [2.4, 0.24, 1.6], pos: [0, 0.02, 0], rot: [0.02, 0.05, -0.02], color: '#e3b88d' },
        { size: [1.7, 0.14, 1.15], pos: [0.15, 0.14, -0.06], rot: [0.01, -0.08, 0.01], color: '#efd2ac' },
        // Raised cast 5-toed tetrapod trackway impressions stepped across slab
        { size: [0.24, 0.06, 0.30], pos: [-0.62, 0.21, -0.26], rot: [0, 0.35, 0], color: '#9c5c3e' },
        { size: [0.24, 0.06, 0.30], pos: [-0.22, 0.21, 0.22], rot: [0, 0.32, 0], color: '#9c5c3e' },
        { size: [0.24, 0.06, 0.30], pos: [0.18, 0.21, -0.24], rot: [0, 0.36, 0], color: '#9c5c3e' },
        { size: [0.24, 0.06, 0.30], pos: [0.58, 0.21, 0.20], rot: [0, 0.33, 0], color: '#9c5c3e' },
      ],
      true
    );
  }

  /**
   * 10. Kaibab / White Rim Limestone Marine Fossil Bed (strict BoxGeometry ONLY):
   *     Bleached limestone ledge encrusted with crinoid stems, spiral ammonoid/nautiloid,
   *     ribbed brachiopod shell clusters, and triangular fossil shark teeth!
   */
  private static buildMarineFossilBedGeo(): THREE.BufferGeometry {
    const parts: BoxPartSpec[] = [
      // Bleached white Kaibab dolomitic limestone caprock base
      { size: [2.45, 0.44, 2.05], pos: [0, 0.08, 0], rot: [0.02, 0.18, -0.02], color: '#f2ede1' },
      { size: [1.65, 0.32, 1.45], pos: [-0.22, 0.34, 0.14], rot: [-0.02, -0.22, 0.03], color: '#e6dfd0' },

      // Spiral Ammonoid / Nautiloid shell built strictly from stepped rotated boxes
      { size: [0.46, 0.16, 0.46], pos: [-0.36, 0.54, 0.18], rot: [0.08, 0.2, 0], color: '#c7b89c' },
      { size: [0.34, 0.19, 0.34], pos: [-0.30, 0.57, 0.22], rot: [0.08, 0.72, 0], color: '#b4a182' },
      { size: [0.22, 0.21, 0.22], pos: [-0.35, 0.59, 0.16], rot: [0.08, 1.24, 0], color: '#9e8a6c' },
      { size: [0.12, 0.22, 0.12], pos: [-0.36, 0.60, 0.18], rot: [0.08, 1.75, 0], color: '#857054' },

      // Articulated Crinoid Stem (6 stacked box columnals + calyx crown)
      { size: [0.11, 0.09, 0.11], pos: [0.28, 0.38, -0.28], rot: [0.25, 0.2, 0.95], color: '#d4ccbc' },
      { size: [0.11, 0.09, 0.11], pos: [0.40, 0.37, -0.22], rot: [0.22, 0.3, 0.92], color: '#c8bea9' },
      { size: [0.11, 0.09, 0.11], pos: [0.52, 0.36, -0.15], rot: [0.18, 0.38, 0.90], color: '#d8d0c0' },
      { size: [0.11, 0.09, 0.11], pos: [0.64, 0.35, -0.07], rot: [0.16, 0.44, 0.88], color: '#bfb49d' },
      { size: [0.18, 0.14, 0.22], pos: [0.76, 0.35, 0.02], rot: [0.14, 0.5, 0.85], color: '#b2a68d' },

      // Brachiopod shell bed cluster (pairs of winged box valves)
      { size: [0.26, 0.12, 0.22], pos: [0.32, 0.35, 0.38], rot: [0.12, 0.4, -0.1], color: '#dfd6c3' },
      { size: [0.22, 0.11, 0.19], pos: [0.56, 0.34, 0.48], rot: [-0.08, 1.1, 0.08], color: '#cfc3ab' },
      { size: [0.24, 0.11, 0.20], pos: [0.12, 0.36, 0.55], rot: [0.1, -0.6, 0.05], color: '#e8e0ce' },

      // Ancient Permian Shark Teeth (stepped obsidian-grey enamel wedges)
      { size: [0.14, 0.06, 0.18], pos: [-0.72, 0.35, -0.34], rot: [0.15, 0.8, 0], color: '#45484f' },
      { size: [0.09, 0.07, 0.12], pos: [-0.72, 0.36, -0.26], rot: [0.15, 0.8, 0], color: '#2b2e33' },
    ];
    return this.mergeBoxes(parts, true);
  }

  /**
   * 11. 252 Ma End-Permian Boundary Ridge Outcrop (dark ash-grey shale + brass-gold pyrite cubes)
   */
  private static buildAshPyriteSlabGeo(): THREE.BufferGeometry {
    return this.mergeBoxes(
      [
        { size: [2.15, 0.65, 1.85], pos: [0, 0.18, 0], rot: [0.03, 0.25, -0.03], color: '#393c44' },
        { size: [1.35, 0.52, 1.25], pos: [-0.18, 0.62, 0.12], rot: [-0.04, -0.35, 0.05], color: '#2b2e36' },
        // Thin pale Early Triassic recovery cap sliver
        { size: [1.05, 0.18, 0.92], pos: [-0.14, 0.92, 0.08], rot: [0.01, -0.3, 0.02], color: '#c4bfae' },
        // Brassy pyrite crystal cubes embedded along the Great Dying contact seam
        { size: [0.18, 0.18, 0.18], pos: [0.46, 0.54, 0.42], rot: [0.4, 0.6, 0.3], color: '#e2bd48' },
        { size: [0.15, 0.15, 0.15], pos: [-0.55, 0.48, -0.35], rot: [0.2, 0.9, 0.5], color: '#d4aa38' },
        { size: [0.14, 0.14, 0.14], pos: [0.18, 0.78, -0.32], rot: [0.6, 0.3, 0.2], color: '#ebd062' },
      ],
      true
    );
  }

  /**
   * 12. Glossopteris Tongue-Fern Cluster (strict BoxGeometry ONLY):
   *     Woody dark rootstock + 9 arching tongue-shaped broad leaf cuboids in tiered rosette.
   */
  private static buildGlossopterisGeo(): THREE.BufferGeometry {
    const parts: BoxPartSpec[] = [
      { size: [0.42, 0.36, 0.42], pos: [0, 0.04, 0], color: '#3b3324' },
      { size: [0.30, 0.28, 0.30], pos: [0, 0.28, 0], color: '#4c4529' },
    ];
    // Lower radiating broad tongue-shaped Glossopteris fronds
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + 0.2;
      const dist = 0.62;
      parts.push({
        size: [0.44, 0.06, 1.38],
        pos: [Math.sin(ang) * dist, 0.54 + (i % 2) * 0.12, Math.cos(ang) * dist],
        rot: [0.46, ang, 0],
        color: i % 2 === 0 ? '#558735' : '#45752b',
        leafWeight: 1.0,
        bendScale: 1.15,
      });
    }
    // Upper inner rosette of upright tongue-blades
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2 + 0.62;
      const dist = 0.36;
      parts.push({
        size: [0.36, 0.06, 1.12],
        pos: [Math.sin(ang) * dist, 0.88, Math.cos(ang) * dist],
        rot: [0.85, ang, 0],
        color: i % 2 === 0 ? '#6ca141' : '#5b8f36',
        leafWeight: 1.0,
        bendScale: 1.3,
      });
    }
    return this.mergeBoxes(parts);
  }

  /**
   * 13. Fallen Moss-Covered Bayou Log (strict BoxGeometry ONLY):
   *     Hollowed decaying Permian trunk draped with bright emerald-olive moss cushions & bracket fungi.
   */
  private static buildMossyFallenLogGeo(): THREE.BufferGeometry {
    return this.mergeBoxes([
      // Main fallen trunk embedded cleanly into dark bayou mud
      { size: [0.64, 0.58, 4.35], pos: [0, 0.20, 0], rot: [0.01, 0.02, 0.03], color: '#473628' },
      { size: [0.46, 0.44, 1.55], pos: [0.10, 0.22, 2.55], rot: [-0.03, 0.10, 0], color: '#523e2e' },
      { size: [0.85, 0.20, 0.22], pos: [0.54, 0.24, -0.75], rot: [0, 0.38, 0.12], color: '#3e2f23' },
      // Lush emerald-olive moss cushions blanketing the top of the fallen log
      { size: [0.58, 0.14, 1.45], pos: [-0.02, 0.50, -0.95], rot: [0, 0.04, -0.05], color: '#4d7a31' },
      { size: [0.54, 0.16, 1.65], pos: [0.04, 0.51, 0.68], rot: [0, -0.05, 0.04], color: '#61913c' },
      { size: [0.42, 0.12, 1.15], pos: [0.10, 0.46, 2.25], rot: [0, 0.08, 0], color: '#538234' },
      // Tiny ochre shelf fungi along shaded side
      { size: [0.22, 0.06, 0.28], pos: [-0.36, 0.28, 0.35], rot: [0, 0, -0.1], color: '#b59254' },
      { size: [0.18, 0.05, 0.22], pos: [-0.34, 0.22, -0.60], rot: [0, 0.2, -0.08], color: '#a38045' },
    ]);
  }

  /**
   * 14. Dark Olive-Charcoal Bayou Siltstone Terrace Boulder (strict BoxGeometry ONLY)
   */
  private static buildBayouSiltstoneBoulderGeo(): THREE.BufferGeometry {
    return this.mergeBoxes(
      [
        { size: [2.15, 0.72, 1.75], pos: [0, 0.14, 0], rot: [0.02, 0.22, -0.03], color: '#3b4437' },
        { size: [1.45, 0.48, 1.28], pos: [0.18, 0.48, -0.12], rot: [-0.04, -0.35, 0.04], color: '#485442' },
        // Mossy flat top terrace cap
        { size: [1.32, 0.12, 1.16], pos: [0.16, 0.74, -0.10], rot: [-0.02, -0.35, 0.02], color: '#567a36' },
      ],
      true
    );
  }

  public static getBundle(windUniforms: FoliageWindUniforms): PermianFloraBundle {
    if (this.cache) return this.cache;

    const calamitesStemTex = this.createCalamitesStemTexture();
    const calamitesWhorlTex = this.createCalamitesWhorlTexture();
    const seedFernTex = this.createSeedFernFrondTexture(true);
    const psaroniusFrondTex = this.createSeedFernFrondTexture(false);
    const walchiaBarkTex = this.createBarkTexture(211, ['#4f3728', '#684a37', '#7f5b44', '#946d54']);
    const walchiaNeedleTex = this.createConiferNeedleTexture(317, ['#3a4e2b', '#4d6738', '#618046', '#729252']);
    const cordaitesLeafTex = this.createConiferNeedleTexture(409, ['#415a2d', '#54733a', '#6b8d48', '#7fa158']);
    const redSandstoneTex = this.createRedSandstoneTexture();
    const glossopterisLeafTex = this.createGlossopterisLeafTexture();
    const bayouSiltstoneTex = this.createBayouSiltstoneTexture();

    // 1. Calamites
    const calamitesTrunkMat = new THREE.MeshStandardMaterial({
      map: calamitesStemTex,
      vertexColors: true,
      roughness: 0.86,
      metalness: 0.0,
    });
    FoliageWindShader.apply(calamitesTrunkMat, windUniforms, {
      bendScale: 0.042,
      flutterAmp: 0.0,
      enableParting: true,
      partingStrength: 0.55,
      cacheKey: 'permian_calamites_trunk',
    });

    const calamitesCanopyMat = new THREE.MeshStandardMaterial({
      map: calamitesWhorlTex,
      alphaTest: 0.45,
      side: THREE.DoubleSide,
      vertexColors: true,
      roughness: 0.82,
      metalness: 0.0,
    });
    FoliageWindShader.apply(calamitesCanopyMat, windUniforms, {
      bendScale: 0.042,
      flutterAmp: 0.068,
      enableParting: true,
      partingStrength: 0.65,
      cacheKey: 'permian_calamites_canopy',
    });

    // 2. Psaronius Tree Fern
    const psaroniusTrunkMat = new THREE.MeshStandardMaterial({
      map: walchiaBarkTex,
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.0,
    });
    FoliageWindShader.apply(psaroniusTrunkMat, windUniforms, {
      bendScale: 0.036,
      flutterAmp: 0.0,
      enableParting: true,
      partingStrength: 0.5,
      cacheKey: 'permian_psaronius_trunk',
    });

    const psaroniusCrownMat = new THREE.MeshStandardMaterial({
      map: psaroniusFrondTex,
      alphaTest: 0.45,
      side: THREE.DoubleSide,
      vertexColors: true,
      roughness: 0.82,
      metalness: 0.0,
    });
    FoliageWindShader.apply(psaroniusCrownMat, windUniforms, {
      bendScale: 0.036,
      flutterAmp: 0.075,
      enableParting: true,
      partingStrength: 0.85,
      cacheKey: 'permian_psaronius_crown',
    });

    // 3. Seed Fern Thicket
    const seedFernMat = new THREE.MeshStandardMaterial({
      map: seedFernTex,
      alphaTest: 0.45,
      side: THREE.DoubleSide,
      vertexColors: true,
      roughness: 0.84,
      metalness: 0.0,
    });
    FoliageWindShader.apply(seedFernMat, windUniforms, {
      bendScale: 0.065,
      flutterAmp: 0.065,
      enableParting: true,
      partingStrength: 1.05,
      cacheKey: 'permian_seed_fern',
    });

    // 4. Walchia Conifer
    const walchiaTrunkMat = new THREE.MeshStandardMaterial({
      map: walchiaBarkTex,
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.0,
    });
    FoliageWindShader.apply(walchiaTrunkMat, windUniforms, {
      bendScale: 0.024,
      flutterAmp: 0.0,
      enableParting: false,
      cacheKey: 'permian_walchia_trunk',
    });

    const walchiaCanopyMat = new THREE.MeshStandardMaterial({
      map: walchiaNeedleTex,
      vertexColors: true,
      roughness: 0.88,
      metalness: 0.0,
    });
    FoliageWindShader.apply(walchiaCanopyMat, windUniforms, {
      bendScale: 0.024,
      flutterAmp: 0.055,
      enableParting: false,
      cacheKey: 'permian_walchia_canopy',
    });

    // 5. Cordaites Gymnosperm
    const cordaitesTrunkMat = new THREE.MeshStandardMaterial({
      map: walchiaBarkTex,
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.0,
    });
    FoliageWindShader.apply(cordaitesTrunkMat, windUniforms, {
      bendScale: 0.028,
      flutterAmp: 0.0,
      enableParting: false,
      cacheKey: 'permian_cordaites_trunk',
    });

    const cordaitesCanopyMat = new THREE.MeshStandardMaterial({
      map: cordaitesLeafTex,
      vertexColors: true,
      roughness: 0.82,
      metalness: 0.0,
    });
    FoliageWindShader.apply(cordaitesCanopyMat, windUniforms, {
      bendScale: 0.028,
      flutterAmp: 0.072,
      enableParting: false,
      cacheKey: 'permian_cordaites_canopy',
    });

    // 6. Red-Bed Sandstone Spires & Boulders
    const redSandstoneMat = new THREE.MeshStandardMaterial({
      map: redSandstoneTex,
      vertexColors: true,
      roughness: 0.93,
      metalness: 0.03,
    });

    // 7. Bleached White Limestone Marine Fossil Bed & Dark 252 Ma Ash-Pyrite Materials
    const marineLimestoneMat = new THREE.MeshStandardMaterial({
      map: redSandstoneTex,
      vertexColors: true,
      roughness: 0.85,
      metalness: 0.04,
    });
    const ashPyriteMat = new THREE.MeshStandardMaterial({
      map: redSandstoneTex,
      vertexColors: true,
      roughness: 0.66,
      metalness: 0.22,
    });

    // 8. Pangaean Bayou Glossopteris, Mossy Fallen Log & Siltstone Terrace Boulder Materials
    const glossopterisMat = new THREE.MeshStandardMaterial({
      map: glossopterisLeafTex,
      vertexColors: true,
      roughness: 0.78,
      metalness: 0.0,
    });
    FoliageWindShader.apply(glossopterisMat, windUniforms, {
      bendScale: 0.055,
      flutterAmp: 0.058,
      enableParting: true,
      partingStrength: 0.9,
      cacheKey: 'permian_glossopteris',
    });

    const mossyFallenLogMat = new THREE.MeshStandardMaterial({
      map: walchiaBarkTex,
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.0,
    });

    const bayouSiltstoneBoulderMat = new THREE.MeshStandardMaterial({
      map: bayouSiltstoneTex,
      vertexColors: true,
      roughness: 0.88,
      metalness: 0.04,
    });

    // 9. Props
    const woodPropMat = new THREE.MeshStandardMaterial({
      map: walchiaBarkTex,
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.0,
    });

    const saplingMat = new THREE.MeshStandardMaterial({
      map: cordaitesLeafTex,
      vertexColors: true,
      roughness: 0.84,
      metalness: 0.0,
    });
    FoliageWindShader.apply(saplingMat, windUniforms, {
      bendScale: 0.06,
      flutterAmp: 0.04,
      enableParting: true,
      partingStrength: 0.7,
      cacheKey: 'permian_sapling',
    });

    this.cache = {
      calamitesTrunkGeo: this.buildCalamitesTrunkGeo(),
      calamitesCanopyGeo: this.buildCalamitesCanopyGeo(),
      calamitesTrunkMat,
      calamitesCanopyMat,
      psaroniusTrunkGeo: this.buildPsaroniusTrunkGeo(),
      psaroniusCrownGeo: this.buildPsaroniusCrownGeo(),
      psaroniusTrunkMat,
      psaroniusCrownMat,
      seedFernGeo: this.buildSeedFernGeo(),
      seedFernMat,
      walchiaTrunkGeo: this.buildWalchiaTrunkGeo(),
      walchiaCanopyGeo: this.buildWalchiaCanopyGeo(),
      walchiaTrunkMat,
      walchiaCanopyMat,
      cordaitesTrunkGeo: this.buildCordaitesTrunkGeo(),
      cordaitesCanopyGeo: this.buildCordaitesCanopyGeo(),
      cordaitesTrunkMat,
      cordaitesCanopyMat,
      redSandstoneSpireGeo: this.buildRedSandstoneSpireGeo(),
      redBoulderGeo: this.buildRedBoulderGeo(),
      redSandstoneMat,
      cedarArchGeo: this.buildCedarArchGeo(),
      trackwaySlabGeo: this.buildTrackwaySlabGeo(),
      marineFossilBedGeo: this.buildMarineFossilBedGeo(),
      ashPyriteSlabGeo: this.buildAshPyriteSlabGeo(),
      marineLimestoneMat,
      ashPyriteMat,
      glossopterisGeo: this.buildGlossopterisGeo(),
      glossopterisMat,
      mossyFallenLogGeo: this.buildMossyFallenLogGeo(),
      mossyFallenLogMat,
      bayouSiltstoneBoulderGeo: this.buildBayouSiltstoneBoulderGeo(),
      bayouSiltstoneBoulderMat,
      brokenStumpGeo: this.buildBrokenStumpGeo(),
      fallenLogGeo: this.buildFallenLogGeo(),
      saplingGeo: this.buildSaplingGeo(),
      woodPropMat,
      saplingMat,
    };
    return this.cache;
  }

  public static dispose(): void {
    if (!this.cache) return;
    const b = this.cache;
    b.calamitesTrunkGeo.dispose();
    b.calamitesCanopyGeo.dispose();
    b.calamitesTrunkMat.dispose();
    b.calamitesCanopyMat.dispose();
    b.psaroniusTrunkGeo.dispose();
    b.psaroniusCrownGeo.dispose();
    b.psaroniusTrunkMat.dispose();
    b.psaroniusCrownMat.dispose();
    b.seedFernGeo.dispose();
    b.seedFernMat.dispose();
    b.walchiaTrunkGeo.dispose();
    b.walchiaCanopyGeo.dispose();
    b.walchiaTrunkMat.dispose();
    b.walchiaCanopyMat.dispose();
    b.cordaitesTrunkGeo.dispose();
    b.cordaitesCanopyGeo.dispose();
    b.cordaitesTrunkMat.dispose();
    b.cordaitesCanopyMat.dispose();
    b.redSandstoneSpireGeo.dispose();
    b.redBoulderGeo.dispose();
    b.redSandstoneMat.dispose();
    b.cedarArchGeo.dispose();
    b.trackwaySlabGeo.dispose();
    b.marineFossilBedGeo.dispose();
    b.ashPyriteSlabGeo.dispose();
    b.marineLimestoneMat.dispose();
    b.ashPyriteMat.dispose();
    b.glossopterisGeo.dispose();
    b.glossopterisMat.dispose();
    b.mossyFallenLogGeo.dispose();
    b.mossyFallenLogMat.dispose();
    b.bayouSiltstoneBoulderGeo.dispose();
    b.bayouSiltstoneBoulderMat.dispose();
    b.brokenStumpGeo.dispose();
    b.fallenLogGeo.dispose();
    b.saplingGeo.dispose();
    b.woodPropMat.dispose();
    b.saplingMat.dispose();
    for (const tex of this.textures) tex.dispose();
    this.textures = [];
    this.cache = null;
  }
}
