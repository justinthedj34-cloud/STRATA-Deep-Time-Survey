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

export interface PrehistoricFloraBundle {
  // River Margin & Shallow Oxbow (waterLevel - 0.3m to +2.5m)
  waterLilyGeo: THREE.BufferGeometry;
  waterLilyMat: THREE.MeshStandardMaterial;

  equisetumGeo: THREE.BufferGeometry;
  equisetumMat: THREE.MeshStandardMaterial;

  groundFernGeo: THREE.BufferGeometry;
  fernCardMat: THREE.MeshStandardMaterial;

  treeFernTrunkGeo: THREE.BufferGeometry;
  treeFernCrownGeo: THREE.BufferGeometry;
  treeFernTrunkMat: THREE.MeshStandardMaterial;
  treeFernCrownMat: THREE.MeshStandardMaterial;

  swampCypressTrunkGeo: THREE.BufferGeometry;
  swampCypressCanopyGeo: THREE.BufferGeometry;
  swampCypressTrunkMat: THREE.MeshStandardMaterial;
  swampCypressCanopyMat: THREE.MeshStandardMaterial;

  // Floodplain Terrace & Canyon Bench (2.5m – 18m+ above river)
  metasequoiaTrunkGeo: THREE.BufferGeometry;
  metasequoiaCanopyGeo: THREE.BufferGeometry;
  metasequoiaTrunkMat: THREE.MeshStandardMaterial;
  metasequoiaCanopyMat: THREE.MeshStandardMaterial;

  cycadTrunkGeo: THREE.BufferGeometry;
  cycadCrownGeo: THREE.BufferGeometry;
  cycadTrunkMat: THREE.MeshStandardMaterial;
  cycadCrownMat: THREE.MeshStandardMaterial;

  ginkgoTrunkGeo: THREE.BufferGeometry;
  ginkgoCanopyGeo: THREE.BufferGeometry;
  ginkgoTrunkMat: THREE.MeshStandardMaterial;
  ginkgoCanopyMat: THREE.MeshStandardMaterial;

  araucariaTrunkGeo: THREE.BufferGeometry;
  araucariaCanopyGeo: THREE.BufferGeometry;
  araucariaTrunkMat: THREE.MeshStandardMaterial;
  araucariaCanopyMat: THREE.MeshStandardMaterial;

  // Australian Cretaceous Flora (Victoria Polar Podocarp/May 2025 Understory + Winton Broadleaf Angiosperm)
  podocarpTrunkGeo: THREE.BufferGeometry;
  podocarpCanopyGeo: THREE.BufferGeometry;
  podocarpTrunkMat: THREE.MeshStandardMaterial;
  podocarpCanopyMat: THREE.MeshStandardMaterial;

  angiospermTreeTrunkGeo: THREE.BufferGeometry;
  angiospermTreeCanopyGeo: THREE.BufferGeometry;
  angiospermTreeTrunkMat: THREE.MeshStandardMaterial;
  angiospermTreeCanopyMat: THREE.MeshStandardMaterial;

  riverbankBlossomGeo: THREE.BufferGeometry;
  riverbankBlossomMat: THREE.MeshStandardMaterial;

  clubmossGeo: THREE.BufferGeometry;
  clubmossMat: THREE.MeshStandardMaterial;

  sphagnumMossGeo: THREE.BufferGeometry;
  sphagnumMossMat: THREE.MeshStandardMaterial;

  // Lifecycle & Tree-Topple Meshes (strict Blockbench BoxGeometry)
  brokenStumpGeo: THREE.BufferGeometry;
  fallenLogGeo: THREE.BufferGeometry;
  saplingGeo: THREE.BufferGeometry;
  woodPropMat: THREE.MeshStandardMaterial;
  saplingMat: THREE.MeshStandardMaterial;

  // Australian 8-Taxon Cretaceous Flora (130–90 Ma)
  austrosequoiaTrunkGeo: THREE.BufferGeometry;
  austrosequoiaCanopyGeo: THREE.BufferGeometry;
  austrosequoiaTrunkMat: THREE.MeshStandardMaterial;
  austrosequoiaCanopyMat: THREE.MeshStandardMaterial;

  lovelleaTrunkGeo: THREE.BufferGeometry;
  lovelleaCanopyGeo: THREE.BufferGeometry;
  lovelleaTrunkMat: THREE.MeshStandardMaterial;
  lovelleaCanopyMat: THREE.MeshStandardMaterial;

  taeniopterisTrunkGeo: THREE.BufferGeometry;
  taeniopterisCrownGeo: THREE.BufferGeometry;
  taeniopterisTrunkMat: THREE.MeshStandardMaterial;
  taeniopterisCrownMat: THREE.MeshStandardMaterial;

  phyllopteroidesGeo: THREE.BufferGeometry;
  phyllopteroidesMat: THREE.MeshStandardMaterial;

  ginkgoAustralisTrunkGeo: THREE.BufferGeometry;
  ginkgoAustralisCanopyGeo: THREE.BufferGeometry;
  ginkgoAustralisTrunkMat: THREE.MeshStandardMaterial;
  ginkgoAustralisCanopyMat: THREE.MeshStandardMaterial;
  ginkgoLeafScatterGeo: THREE.BufferGeometry;
  ginkgoLeafScatterMat: THREE.MeshStandardMaterial;

  phyllothecaGeo: THREE.BufferGeometry;
  phyllothecaMat: THREE.MeshStandardMaterial;

  roebuckiaGeo: THREE.BufferGeometry;
  roebuckiaMat: THREE.MeshStandardMaterial;

  sphenopterisGeo: THREE.BufferGeometry;
  sphenopterisMat: THREE.MeshStandardMaterial;

  // Triassic Hawkesbury Basin Flora (~240 Ma · pre-angiosperm)
  dicroidiumGeo: THREE.BufferGeometry;
  dicroidiumMat: THREE.MeshStandardMaterial;

  cylomeiaGeo: THREE.BufferGeometry;
  cylomeiaMat: THREE.MeshStandardMaterial;

  ginkgoDigitataTrunkGeo: THREE.BufferGeometry;
  ginkgoDigitataCanopyGeo: THREE.BufferGeometry;
  ginkgoDigitataTrunkMat: THREE.MeshStandardMaterial;
  ginkgoDigitataCanopyMat: THREE.MeshStandardMaterial;

  // Canadian Corridor Discoveries (Pinus mundayi ~135 Ma, Gunflint Stromatolites ~1.88 Ga, Silurian Reef ~430 Ma)
  pinusMundayiTrunkGeo: THREE.BufferGeometry;
  pinusMundayiCanopyGeo: THREE.BufferGeometry;
  pinusMundayiTrunkMat: THREE.MeshStandardMaterial;
  pinusMundayiCanopyMat: THREE.MeshStandardMaterial;

  gunflintStromatoliteGeo: THREE.BufferGeometry;
  gunflintStromatoliteMat: THREE.MeshStandardMaterial;

  silurianReefGeo: THREE.BufferGeometry;
  silurianReefMat: THREE.MeshStandardMaterial;

  // Alberta 5-Formation Geological & Paleo Props (strict BoxGeometry)
  bearpawAmmoniteRockGeo: THREE.BufferGeometry;
  bearpawShaleMat: THREE.MeshStandardMaterial;
  horseshoeCoalBedGeo: THREE.BufferGeometry;
  horseshoeCoalMat: THREE.MeshStandardMaterial;
  scollardDinoSkeletonGeo: THREE.BufferGeometry;
  scollardSkeletonMat: THREE.MeshStandardMaterial;
}

/**
 * BlockbenchPrehistoricFlora.ts
 * Authentic Late Cretaceous Dinosaur Park Formation flora built strictly in Blockbench pixel-art style:
 * - ZERO spheres, capsules, cylinders, or cones — ONLY THREE.BoxGeometry + crossed alpha-cutout PlaneGeometry
 * - NearestFilter crisp pixel-art textures (alphaTest: 0.5)
 * - Trunk & Canopy split on browseable/toppleable trees so herbivores visibly thin/strip leaves and
 *   big dinosaurs can topple young/medium trees cleanly!
 * - Deep ground root embedding (-0.6m to -1.2m) so zero plants float on sloped Drumheller riverbanks.
 */
export class BlockbenchPrehistoricFlora {
  private static cache: PrehistoricFloraBundle | null = null;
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

  private static mergeBoxes(specs: BoxPartSpec[]): THREE.BufferGeometry {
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

  private static mergeCards(cards: CardSpec[]): THREE.BufferGeometry {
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
      col.set(c.color ?? '#ffffff');
      for (let i = 0; i < count; i++) {
        colors[i * 3] = col.r;
        colors[i * 3 + 1] = col.g;
        colors[i * 3 + 2] = col.b;
      }
      nonIdx.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      geos.push(nonIdx);
    }

    return this.concatGeometries(geos, false);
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
  // CRISP PIXEL-ART TEXTURES (NearestFilter, alphaTest: 0.5)
  // =========================================================================
  private static createBarkTexture(seed: number, palette: string[], fibrous = false): THREE.CanvasTexture {
    return this.makePixelTexture(
      32,
      (ctx, s) => {
        for (let x = 0; x < s; x++) {
          const ridge = Math.sin(x * (fibrous ? 1.55 : 0.95) + seed);
          for (let y = 0; y < s; y++) {
            const h = this.hash2(x, Math.floor(y / (fibrous ? 1.5 : 3)), seed);
            let idx = 1;
            if (ridge > 0.45 && h > 0.35) idx = 2;
            else if (ridge < -0.45 || h < 0.22) idx = 0;
            else if (h > 0.85 && palette.length > 3) idx = 3;
            ctx.fillStyle = palette[idx];
            ctx.fillRect(x, y, 1, 1);
          }
        }
      },
      true
    );
  }

  private static createCanopyPixelTexture(seed: number, palette: string[], hangingMoss = false): THREE.CanvasTexture {
    return this.makePixelTexture(
      32,
      (ctx, s) => {
        for (let y = 0; y < s; y++) {
          for (let x = 0; x < s; x++) {
            const h = this.hash2(x, y, seed);
            let idx = 1;
            if (h > 0.72) idx = 2;
            else if (h < 0.25) idx = 0;
            else if (h > 0.55 && palette.length > 3) idx = 3;
            if (hangingMoss && y > s - 8 && (x % 4 === 1 || x % 7 === 0) && h > 0.3) {
              ctx.fillStyle = '#8aa072';
            } else {
              ctx.fillStyle = palette[idx];
            }
            ctx.fillRect(x, y, 1, 1);
          }
        }
      },
      true
    );
  }

  /** Arching pinnate prehistoric fern frond (alpha-cutout 32x32) */
  private static createFernFrondTexture(): THREE.CanvasTexture {
    return this.makePixelTexture(32, (ctx, s) => {
      ctx.clearRect(0, 0, s, s);
      // Central rachis stem curving slightly
      for (let y = 3; y < s; y++) {
        const t = (s - y) / s;
        const cx = Math.round(16 + Math.sin(t * 2.1) * 1.2);
        ctx.fillStyle = y > s - 6 ? '#3a4a24' : '#4d6f2c';
        ctx.fillRect(cx, y, 1, 1);

        // Paired pinnae leaflets tapering toward tip
        const span = Math.round(Math.sin(Math.pow(t, 0.72) * Math.PI) * 12.5);
        if (y % 2 === 0 && span >= 2 && y < s - 3) {
          for (let dx = 1; dx <= span; dx++) {
            const droop = Math.floor(dx * 0.22);
            const ly = Math.min(s - 1, y + droop);
            const shade = dx > span - 3 ? '#7ca444' : dx < 3 ? '#3b5c23' : '#588232';
            ctx.fillStyle = shade;
            ctx.fillRect(cx - dx, ly, 1, 1);
            ctx.fillRect(cx + dx, ly, 1, 1);
            if (dx < span - 1 && dx % 2 === 1) {
              ctx.fillStyle = '#486e2a';
              ctx.fillRect(cx - dx, Math.max(0, ly - 1), 1, 1);
              ctx.fillRect(cx + dx, Math.max(0, ly - 1), 1, 1);
            }
          }
        }
      }
      // Crown tip
      ctx.fillStyle = '#87b24b';
      ctx.fillRect(15, 2, 3, 2);
    });
  }

  /** Giant Equisetum (Prehistoric Horsetail): segmented bamboo-like stalks with dark joint rings + whorled bristle tips */
  private static createEquisetumTexture(): THREE.CanvasTexture {
    return this.makePixelTexture(32, (ctx, s) => {
      ctx.clearRect(0, 0, s, s);
      const stalks = [
        { x: 6, top: 6, w: 2 },
        { x: 12, top: 2, w: 2 },
        { x: 18, top: 5, w: 2 },
        { x: 24, top: 8, w: 2 },
      ];
      for (const st of stalks) {
        for (let y = st.top; y < s; y++) {
          const isNode = (y - st.top) % 6 === 0 && y > st.top + 1;
          if (isNode) {
            // Dark charcoal-olive horizontal sheath ring + tiny radiating whorled bristles!
            ctx.fillStyle = '#253118';
            ctx.fillRect(st.x - 1, y, st.w + 2, 1);
            ctx.fillStyle = '#6f9642';
            ctx.fillRect(st.x - 3, Math.max(0, y - 1), 2, 1);
            ctx.fillRect(st.x + st.w + 1, Math.max(0, y - 1), 2, 1);
            ctx.fillRect(st.x - 4, Math.max(0, y - 2), 1, 1);
            ctx.fillRect(st.x + st.w + 3, Math.max(0, y - 2), 1, 1);
          } else {
            ctx.fillStyle = '#5c8434';
            ctx.fillRect(st.x, y, 1, 1);
            ctx.fillStyle = '#79a446';
            ctx.fillRect(st.x + 1, y, 1, 1);
          }
        }
        // Conical fertile strobilus tip
        ctx.fillStyle = '#9aa052';
        ctx.fillRect(st.x, Math.max(0, st.top - 2), st.w, 2);
      }
    });
  }

  /** Spiky radiating Cycad / Williamsonia palm-like frond card */
  private static createCycadFrondTexture(): THREE.CanvasTexture {
    return this.makePixelTexture(32, (ctx, s) => {
      ctx.clearRect(0, 0, s, s);
      for (let y = 2; y < s; y++) {
        const t = (s - y) / s;
        ctx.fillStyle = '#4a6428';
        ctx.fillRect(15, y, 2, 1);
        const span = Math.round(Math.sin(Math.pow(t, 0.6) * Math.PI) * 11.5);
        if (y % 2 === 0 && span > 1 && y < s - 3) {
          for (let dx = 1; dx <= span; dx++) {
            const slant = Math.floor(dx * 0.35);
            const ly = Math.max(1, y - slant);
            ctx.fillStyle = dx > span - 2 ? '#98b44c' : '#587830';
            ctx.fillRect(15 - dx, ly, 1, 1);
            ctx.fillRect(16 + dx, ly, 1, 1);
          }
        }
      }
    });
  }

  /** Floating Trapago / Water-Lily rosette pad texture */
  private static createWaterLilyTexture(): THREE.CanvasTexture {
    return this.makePixelTexture(32, (ctx, s) => {
      ctx.clearRect(0, 0, s, s);
      const cx = 16;
      const cy = 16;
      for (let y = 0; y < s; y++) {
        for (let x = 0; x < s; x++) {
          const dx = x - cx;
          const dy = y - cy;
          const dist = Math.hypot(dx, dy);
          const ang = Math.atan2(dy, dx);
          // Classic lily-pad V-notch + slight wavy edge
          if (dist < 13.5 + Math.sin(ang * 5.0) * 0.8 && !(ang > -0.32 && ang < 0.32 && dist > 2)) {
            const edge = dist > 11.2;
            const vein = Math.abs(Math.sin(ang * 6.0)) < 0.14 && dist < 11.5;
            if (edge) ctx.fillStyle = '#8b4d3e'; // reddish-bronze Cretaceous Trapago rim!
            else if (vein) ctx.fillStyle = '#6c9240';
            else ctx.fillStyle = dist < 5 ? '#3c6228' : '#4e7833';
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
    });
  }

  /** Diamond-scaled Cycad trunk texture */
  private static createCycadBarkTexture(): THREE.CanvasTexture {
    return this.makePixelTexture(
      32,
      (ctx, s) => {
        for (let y = 0; y < s; y++) {
          for (let x = 0; x < s; x++) {
            const d = ((x + y) % 6 === 0) || (((x - y) % 6 + 6) % 6 === 0);
            const h = this.hash2(x, y, 91);
            ctx.fillStyle = d ? '#3a2b1e' : h > 0.65 ? '#755a3e' : '#58412d';
            ctx.fillRect(x, y, 1, 1);
          }
        }
      },
      true
    );
  }

  /** Broad-leafed Cretaceous Angiosperm canopy texture with subtle cream/blush flower pixels */
  private static createAngiospermCanopyTexture(): THREE.CanvasTexture {
    return this.makePixelTexture(
      32,
      (ctx, s) => {
        const greens = ['#4e7832', '#64943e', '#7cad4c', '#588537'];
        for (let y = 0; y < s; y++) {
          for (let x = 0; x < s; x++) {
            const h = this.hash2(x, y, 211);
            if (h > 0.945) {
              ctx.fillStyle = h > 0.975 ? '#fce8dd' : '#f7f1d8';
            } else {
              ctx.fillStyle = greens[Math.floor(h * 4) % greens.length];
            }
            ctx.fillRect(x, y, 1, 1);
          }
        }
      },
      true
    );
  }

  /** May 2025 Polar Riverbank Primitive Angiosperm Blossoms (pale cream & rose magnolia/buttercup flowers, 32x32) */
  private static createRiverbankBlossomTexture(): THREE.CanvasTexture {
    return this.makePixelTexture(32, (ctx, s) => {
      ctx.clearRect(0, 0, s, s);
      // Leafy herbaceous stems rising from wet gravel base
      const stems = [
        { x: 8, top: 10, petal: '#fff0dc', center: '#eab308' },
        { x: 16, top: 6, petal: '#f7c9d4', center: '#facc15' },
        { x: 24, top: 12, petal: '#fff5e4', center: '#d97706' },
      ];
      for (const st of stems) {
        for (let y = st.top + 3; y < s; y++) {
          ctx.fillStyle = y > s - 5 ? '#355427' : '#4a7533';
          ctx.fillRect(st.x, y, 1, 1);
          if (y % 5 === 0 && y > st.top + 6) {
            // Broad primitive basal leaves
            ctx.fillStyle = '#5c8d3e';
            ctx.fillRect(st.x - 3, y, 3, 2);
            ctx.fillRect(st.x + 1, y - 1, 3, 2);
            ctx.fillStyle = '#71a44d';
            ctx.fillRect(st.x - 2, y, 1, 1);
            ctx.fillRect(st.x + 2, y - 1, 1, 1);
          }
        }
        // Primitive magnolia / buttercup-like blossom cup
        ctx.fillStyle = st.petal;
        ctx.fillRect(st.x - 2, st.top, 5, 4);
        ctx.fillRect(st.x - 3, st.top + 1, 7, 2);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(st.x - 1, st.top, 3, 1);
        ctx.fillStyle = st.center;
        ctx.fillRect(st.x, st.top + 1, 1, 2);
      }
    });
  }

  /** Lycophyte Clubmoss Upright & Creeping Spiky Shoots (32x32 alpha-cutout) */
  private static createClubmossTexture(): THREE.CanvasTexture {
    return this.makePixelTexture(32, (ctx, s) => {
      ctx.clearRect(0, 0, s, s);
      const shoots = [
        { x: 7, top: 12, tilt: -1 },
        { x: 13, top: 6, tilt: 0 },
        { x: 19, top: 8, tilt: 0 },
        { x: 25, top: 13, tilt: 1 },
      ];
      for (const sh of shoots) {
        for (let y = sh.top; y < s; y++) {
          const sx = Math.max(2, Math.min(s - 3, sh.x + Math.round(((s - y) / s) * sh.tilt * 2)));
          ctx.fillStyle = '#477030';
          ctx.fillRect(sx, y, 2, 1);
          if (y % 2 === 0) {
            ctx.fillStyle = '#6da044';
            ctx.fillRect(sx - 2, y, 2, 1);
            ctx.fillRect(sx + 2, y, 2, 1);
          }
        }
        // Pale yellow-green terminal spore strobilus
        ctx.fillStyle = '#b4c958';
        ctx.fillRect(sh.x, Math.max(0, sh.top - 2), 2, 2);
      }
    });
  }

  /** Sphagnum Moss & Liverwort Cushion Texture */
  private static createSphagnumMossTexture(): THREE.CanvasTexture {
    return this.makePixelTexture(
      32,
      (ctx, s) => {
        const pal = ['#395b2a', '#4e7736', '#679344', '#7fa84f', '#897f3b'];
        for (let y = 0; y < s; y++) {
          for (let x = 0; x < s; x++) {
            const h = this.hash2(x, y, 307);
            ctx.fillStyle = pal[Math.floor(h * pal.length) % pal.length];
            ctx.fillRect(x, y, 1, 1);
          }
        }
      },
      true
    );
  }

  /** Lovellea wintonensis glossy oval laurel leaves with cream-gold star blossoms & small dark berries */
  private static createLovelleaFoliageTexture(): THREE.CanvasTexture {
    return this.makePixelTexture(
      32,
      (ctx, s) => {
        const greens = ['#1f4d26', '#2b6331', '#387a3d', '#24582b'];
        for (let y = 0; y < s; y++) {
          for (let x = 0; x < s; x++) {
            const h = this.hash2(x, y, 409);
            ctx.fillStyle = greens[Math.floor(h * greens.length) % greens.length];
            ctx.fillRect(x, y, 1, 1);
          }
        }
        // Glossy pale leaf highlight streaks
        for (let i = 0; i < 10; i++) {
          const lx = Math.floor(this.hash2(i, 3, 419) * 28) + 2;
          const ly = Math.floor(this.hash2(i, 7, 421) * 28) + 2;
          ctx.fillStyle = '#4f944f';
          ctx.fillRect(lx, ly, 2, 1);
        }
        // Cream-gold star blossoms (3 clusters)
        const flowers = [[7, 8], [21, 12], [13, 24]];
        for (const [fx, fy] of flowers) {
          ctx.fillStyle = '#fff5cc';
          ctx.fillRect(fx - 1, fy, 3, 1);
          ctx.fillRect(fx, fy - 1, 1, 3);
          ctx.fillStyle = '#f5c73b';
          ctx.fillRect(fx, fy, 1, 1);
        }
        // Small plum-purple berry-like fruits
        const berries = [[15, 6], [25, 22], [6, 20]];
        for (const [bx, by] of berries) {
          ctx.fillStyle = '#48225e';
          ctx.fillRect(bx, by, 2, 2);
          ctx.fillStyle = '#7b4999';
          ctx.fillRect(bx, by, 1, 1);
        }
      },
      true
    );
  }

  /** Taeniopteris daintreei: long glossy ribbon-like strap leaves with distinct pale midrib (32x32 alpha-cutout) */
  private static createTaeniopterisRibbonTexture(): THREE.CanvasTexture {
    return this.makePixelTexture(32, (ctx, s) => {
      ctx.clearRect(0, 0, s, s);
      // Two overlapping strap-leaf ribbons per card for rich rosette fullness
      const blades = [
        { cx: 11, lean: -0.14, width: 3.6, top: 2 },
        { cx: 21, lean: 0.14, width: 3.4, top: 4 },
      ];
      for (const b of blades) {
        for (let y = b.top; y < s; y++) {
          const t = (s - y) / (s - b.top);
          const halfW = Math.max(1, Math.round(Math.sin(Math.pow(t, 0.55) * Math.PI * 0.92) * b.width));
          const xCenter = Math.round(b.cx + (s - y) * b.lean);
          for (let dx = -halfW; dx <= halfW; dx++) {
            const px = xCenter + dx;
            if (px < 0 || px >= s) continue;
            if (dx === 0) {
              ctx.fillStyle = '#cfe27a'; // distinct pale midrib
            } else if (Math.abs(dx) === halfW) {
              ctx.fillStyle = '#1e4a20';
            } else {
              ctx.fillStyle = (y + dx) % 3 === 0 ? '#3f7d38' : '#2f652b';
            }
            ctx.fillRect(px, y, 1, 1);
          }
        }
      }
    });
  }

  /** Phyllopteroides: lush bright-emerald osmundaceous pinnate fern frond (32x32 alpha-cutout) */
  private static createPhyllopteroidesTexture(): THREE.CanvasTexture {
    return this.makePixelTexture(32, (ctx, s) => {
      ctx.clearRect(0, 0, s, s);
      for (let y = 2; y < s; y++) {
        const t = (s - y) / s;
        const cx = Math.round(16 + Math.sin(t * 1.8) * 1.1);
        ctx.fillStyle = y > s - 5 ? '#265c2b' : '#2e7d3b';
        ctx.fillRect(cx, y, 1, 1);

        const span = Math.round(Math.sin(Math.pow(t, 0.68) * Math.PI) * 13.0);
        if (y % 3 !== 1 && span >= 3 && y < s - 3) {
          for (let dx = 1; dx <= span; dx++) {
            const droop = Math.floor(dx * 0.16);
            const ly = Math.min(s - 1, y + droop);
            const c = dx > span - 3 ? '#56d173' : dx < 3 ? '#1c6d36' : '#2ca650';
            ctx.fillStyle = c;
            ctx.fillRect(cx - dx, ly, 1, 1);
            ctx.fillRect(cx + dx, ly, 1, 1);
            if (dx < span) {
              ctx.fillStyle = '#228741';
              ctx.fillRect(cx - dx, Math.max(0, ly - 1), 1, 1);
              ctx.fillRect(cx + dx, Math.max(0, ly - 1), 1, 1);
            }
          }
        }
      }
      ctx.fillStyle = '#6ce084';
      ctx.fillRect(15, 1, 3, 2);
    });
  }

  /** Ginkgo wintonensis & Ginkgoites australis deeply lobed golden-chartreuse fan leaves */
  private static createGinkgoAustralisCanopyTexture(): THREE.CanvasTexture {
    return this.makePixelTexture(
      32,
      (ctx, s) => {
        const pal = ['#b8c92e', '#d1de3c', '#e6ea54', '#9fb326'];
        for (let y = 0; y < s; y++) {
          for (let x = 0; x < s; x++) {
            const h = this.hash2(x, y, 509);
            ctx.fillStyle = pal[Math.floor(h * pal.length) % pal.length];
            ctx.fillRect(x, y, 1, 1);
          }
        }
      },
      true
    );
  }

  /** Fallen bright yellow bilobed Ginkgo fan-leaf scatter for polar Victoria ground cover (32x32 alpha-cutout) */
  private static createGinkgoLeafScatterTexture(): THREE.CanvasTexture {
    return this.makePixelTexture(32, (ctx, s) => {
      ctx.clearRect(0, 0, s, s);
      const leaves = [
        { x: 7, y: 8, col1: '#e6d43c', col2: '#c9b024' },
        { x: 22, y: 7, col1: '#f0df4f', col2: '#d6bc2e' },
        { x: 14, y: 17, col1: '#ebd944', col2: '#c7aa22' },
        { x: 6, y: 24, col1: '#d9c230', col2: '#b8961c' },
        { x: 23, y: 23, col1: '#f2e45c', col2: '#d1b52c' },
      ];
      for (const lf of leaves) {
        // Petiole stem
        ctx.fillStyle = lf.col2;
        ctx.fillRect(lf.x, lf.y + 3, 1, 2);
        // Deeply lobed bilobed fan blade
        ctx.fillStyle = lf.col1;
        ctx.fillRect(lf.x - 2, lf.y + 1, 5, 2);
        ctx.fillRect(lf.x - 3, lf.y - 1, 2, 2);
        ctx.fillRect(lf.x + 2, lf.y - 1, 2, 2);
        ctx.fillRect(lf.x - 2, lf.y - 2, 1, 1);
        ctx.fillRect(lf.x + 2, lf.y - 2, 1, 1);
      }
    });
  }

  /** Phyllotheca wonthaggiensis: jointed hollow emerald-green stalks with papery whorled leaf sheaths (32x32 alpha-cutout) */
  private static createPhyllothecaTexture(): THREE.CanvasTexture {
    return this.makePixelTexture(32, (ctx, s) => {
      ctx.clearRect(0, 0, s, s);
      const stalks = [
        { x: 5, top: 6, w: 2 },
        { x: 11, top: 2, w: 2 },
        { x: 18, top: 4, w: 2 },
        { x: 25, top: 7, w: 2 },
      ];
      for (const st of stalks) {
        for (let y = st.top; y < s; y++) {
          const nodeDist = (y - st.top) % 6;
          if (nodeDist === 0 && y > st.top + 1) {
            // Papery tan-olive whorled sheath cup + fine radiating whorl needles
            ctx.fillStyle = '#9e915c';
            ctx.fillRect(st.x - 1, y, st.w + 2, 1);
            ctx.fillStyle = '#4e7a3c';
            ctx.fillRect(st.x - 3, Math.max(0, y - 1), 2, 1);
            ctx.fillRect(st.x + st.w + 1, Math.max(0, y - 1), 2, 1);
            ctx.fillRect(st.x - 4, Math.max(0, y - 2), 1, 1);
            ctx.fillRect(st.x + st.w + 3, Math.max(0, y - 2), 1, 1);
          } else {
            // Hollow fluted emerald stalk
            ctx.fillStyle = '#1f8750';
            ctx.fillRect(st.x, y, 1, 1);
            ctx.fillStyle = '#38ba71';
            ctx.fillRect(st.x + 1, y, 1, 1);
          }
        }
        ctx.fillStyle = '#8ec972';
        ctx.fillRect(st.x, Math.max(0, st.top - 1), st.w, 1);
      }
    });
  }

  /** Roebuckia spatulata: broad spatulate wind-swept coastal delta fern fronds (32x32 alpha-cutout) */
  private static createRoebuckiaTexture(): THREE.CanvasTexture {
    return this.makePixelTexture(32, (ctx, s) => {
      ctx.clearRect(0, 0, s, s);
      const fronds = [
        { cx: 9, top: 7, maxW: 5, tilt: -0.15 },
        { cx: 17, top: 3, maxW: 6, tilt: 0.04 },
        { cx: 24, top: 8, maxW: 5, tilt: 0.16 },
      ];
      for (const fr of fronds) {
        for (let y = fr.top; y < s; y++) {
          const t = (y - fr.top) / (s - fr.top); // 0 at broad tip -> 1 at petiole base
          const w = t < 0.55 ? Math.max(2, Math.round((0.6 + (1 - t) * 0.4) * fr.maxW)) : Math.max(1, Math.round((1 - t) * 4));
          const xC = Math.round(fr.cx + (s - y) * fr.tilt);
          for (let dx = -w; dx <= w; dx++) {
            const px = xC + dx;
            if (px < 0 || px >= s) continue;
            if (dx === 0) ctx.fillStyle = '#9db55a';
            else if (y < fr.top + 3) ctx.fillStyle = '#ab9a55'; // salt-wind sun tip
            else ctx.fillStyle = (dx + y) % 2 === 0 ? '#5f8234' : '#739842';
            ctx.fillRect(px, y, 1, 1);
          }
        }
      }
    });
  }

  /** Sphenopteris warragulensis: delicate, finely divided lacy understory fern (32x32 alpha-cutout) */
  private static createSphenopterisTexture(): THREE.CanvasTexture {
    return this.makePixelTexture(32, (ctx, s) => {
      ctx.clearRect(0, 0, s, s);
      for (let y = 3; y < s; y++) {
        const t = (s - y) / s;
        const cx = Math.round(16 + Math.sin(t * 2.4) * 1.5);
        ctx.fillStyle = '#3c6e34';
        ctx.fillRect(cx, y, 1, 1);

        const span = Math.round(Math.sin(Math.pow(t, 0.78) * Math.PI) * 12.0);
        if (y % 2 === 0 && span >= 2 && y < s - 4) {
          for (let dx = 1; dx <= span; dx += 2) {
            const ly = Math.min(s - 1, y + Math.floor(dx * 0.25));
            ctx.fillStyle = dx > span - 3 ? '#7ac766' : '#4a9145';
            ctx.fillRect(cx - dx, ly, 1, 1);
            ctx.fillRect(cx + dx, ly, 1, 1);
            if (dx + 1 <= span && (y + dx) % 4 === 0) {
              ctx.fillStyle = '#60ad55';
              ctx.fillRect(cx - dx - 1, Math.max(0, ly - 1), 1, 1);
              ctx.fillRect(cx + dx + 1, Math.max(0, ly - 1), 1, 1);
            }
          }
        }
      }
    });
  }

  /** Dicroidium odontopteroides: Triassic Gondwanan Y-forked seed-fern frond (32x32 alpha-cutout) */
  private static createDicroidiumTexture(): THREE.CanvasTexture {
    return this.makePixelTexture(32, (ctx, s) => {
      ctx.clearRect(0, 0, s, s);
      // Lower woody petiole rising from base
      for (let y = 20; y < s; y++) {
        ctx.fillStyle = '#4e542a';
        ctx.fillRect(15, y, 2, 1);
      }
      // Iconic bifurcating Y-forked twin rachises!
      for (const side of [-1, 1] as const) {
        for (let step = 0; step <= 17; step++) {
          const y = 20 - step;
          if (y < 2) break;
          const cx = Math.round(16 + side * (step * 0.52));
          ctx.fillStyle = '#5c6630';
          ctx.fillRect(cx, y, 1, 1);
          const span = step < 3 ? 2 : step > 14 ? 2 : 4;
          for (let dx = -span; dx <= span; dx++) {
            const px = cx + dx;
            if (px < 0 || px >= s) continue;
            if (step % 2 === 0 || Math.abs(dx) <= 2) {
              ctx.fillStyle = Math.abs(dx) >= span - 1 ? '#72943c' : '#4a6b2b';
              ctx.fillRect(px, y, 1, 1);
            }
          }
        }
      }
    });
  }

  /** Cylomeia: Triassic herbaceous club-moss / quillwort rosette with golden terminal spore cone (32x32 alpha-cutout) */
  private static createCylomeiaTexture(): THREE.CanvasTexture {
    return this.makePixelTexture(32, (ctx, s) => {
      ctx.clearRect(0, 0, s, s);
      // Terminal golden-ochre strobilus spore cone at tip
      ctx.fillStyle = '#d9a441';
      ctx.fillRect(14, 4, 4, 4);
      ctx.fillStyle = '#b57b2a';
      ctx.fillRect(15, 3, 2, 1);
      // Dense rosette of radiating quill-like lycophyte blades
      const quills = [-0.62, -0.44, -0.26, -0.1, 0, 0.1, 0.26, 0.44, 0.62];
      for (const tilt of quills) {
        for (let y = 7; y < s; y++) {
          const t = (y - 7) / (s - 7);
          const px = Math.round(16 + (1 - t) * tilt * 16);
          if (px < 0 || px >= s) continue;
          ctx.fillStyle = y < 13 ? '#6db356' : y < 22 ? '#4d8c40' : '#35662c';
          ctx.fillRect(px, y, 2, 1);
        }
      }
    });
  }

  /** Ginkgo digitata: deeply lobed emerald-olive Triassic fan leaves (32x32 pixel canopy tile) */
  private static createGinkgoDigitataCanopyTexture(): THREE.CanvasTexture {
    return this.makePixelTexture(32, (ctx, s) => {
      ctx.fillStyle = '#4c7530';
      ctx.fillRect(0, 0, s, s);
      const greens = ['#3f6327', '#568536', '#6da142', '#82b54c'];
      for (let i = 0; i < 64; i++) {
        const x = Math.floor(this.hash2(i, 7, 307) * (s - 4));
        const y = Math.floor(this.hash2(i, 13, 311) * (s - 4));
        ctx.fillStyle = greens[i % greens.length];
        ctx.fillRect(x, y, 4, 3);
        ctx.fillStyle = '#42682a';
        ctx.fillRect(x + 2, y, 1, 2); // deep cleft incision
      }
    }, true);
  }

  // =========================================================================
  // GEOMETRY BUILDERS (100% STRICT BoxGeometry + Crossed PlaneGeometry)
  // =========================================================================

  /** 1. Floating Water-Lilies & Trapago Rosette Pads (cluster of 3 flat pixel pads + pale blooms) */
  private static buildWaterLilyGeo(): THREE.BufferGeometry {
    // 3 staggered flat horizontal pads using thin BoxGeometry / PlaneGeometry + tiny pale cuboid bloom
    const cards: CardSpec[] = [
      { w: 0.95, h: 0.95, pos: [0, 0.03, 0], rot: [-Math.PI / 2, 0.2, 0], color: '#ffffff' },
      { w: 0.72, h: 0.72, pos: [0.68, 0.025, 0.42], rot: [-Math.PI / 2, 1.8, 0], color: '#e9f2dc' },
      { w: 0.64, h: 0.64, pos: [-0.56, 0.028, 0.48], rot: [-Math.PI / 2, 3.6, 0], color: '#f3d8cc' },
      // Tiny upright crossed pale cream/blush flower petals on center pad
      { w: 0.24, h: 0.16, pos: [0.05, 0.10, -0.04], rot: [0.15, 0.4, 0], color: '#fff3e2' },
      { w: 0.24, h: 0.16, pos: [0.05, 0.10, -0.04], rot: [0.15, 1.97, 0], color: '#ffe6d4' },
    ];
    return this.mergeCards(cards);
  }

  /** 2. Giant Equisetum (Prehistoric Horsetail) Thicket — tall segmented stalks embedded -0.6m */
  private static buildEquisetumGeo(): THREE.BufferGeometry {
    const cards: CardSpec[] = [
      { w: 1.55, h: 2.85, pos: [0, 0.85, 0], rot: [0.03, 0.15, 0.02], color: '#e6f5cc' },
      { w: 1.55, h: 2.85, pos: [0, 0.85, 0], rot: [-0.03, 1.20, -0.02], color: '#d8ebb8' },
      { w: 1.45, h: 2.65, pos: [0.22, 0.75, -0.18], rot: [0.04, 2.25, 0.03], color: '#eef8d6' },
      { w: 1.35, h: 2.40, pos: [-0.26, 0.62, 0.22], rot: [-0.04, 0.72, -0.03], color: '#d2e6b0' },
    ];
    return this.mergeCards(cards);
  }

  /** 3. Lush Low Ground Fern Carpet — radiating arching Blockbench frond cards embedded -0.6m */
  private static buildGroundFernGeo(): THREE.BufferGeometry {
    const cards: CardSpec[] = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.18;
      const tilt = 0.56 + (i % 2) * 0.14;
      cards.push({
        w: 1.45,
        h: 1.55,
        pos: [Math.sin(a) * 0.36, 0.18, Math.cos(a) * 0.36],
        rot: [tilt, a, 0],
        color: i % 2 === 0 ? '#e4f5c4' : '#cde4a6',
      });
    }
    // Inner upright young unfurling fronds
    cards.push(
      { w: 0.95, h: 1.15, pos: [0, 0.34, 0], rot: [0.16, 0.5, 0], color: '#eef9d2' },
      { w: 0.95, h: 1.15, pos: [0, 0.34, 0], rot: [0.16, 2.1, 0], color: '#d8eeb4' }
    );
    return this.mergeCards(cards);
  }

  /** 4. Lush Tree Fern — split into stepped fibrous trunk + arching radiating frond crown */
  private static buildTreeFernTrunkGeo(): THREE.BufferGeometry {
    return this.mergeBoxes([
      // Deep root anchor (-0.75m embed)
      { size: [0.66, 1.0, 0.66], pos: [0, -0.25, 0], color: '#453122', bendScale: 0.0 },
      { size: [0.54, 0.95, 0.54], pos: [0.03, 0.65, 0.02], rot: [0.04, 0.1, -0.03], color: '#533b28', bendScale: 0.35 },
      { size: [0.46, 0.95, 0.46], pos: [0.06, 1.52, -0.02], rot: [-0.03, 0.25, 0.04], color: '#5d432e', bendScale: 0.65 },
      { size: [0.40, 0.78, 0.40], pos: [0.04, 2.32, 0.0], rot: [0.02, 0.4, -0.02], color: '#644933', bendScale: 0.95 },
    ]);
  }

  private static buildTreeFernCrownGeo(): THREE.BufferGeometry {
    const cards: CardSpec[] = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const tier = i % 2;
      const tilt = tier === 0 ? 0.98 : 0.62;
      const radius = tier === 0 ? 0.95 : 0.62;
      cards.push({
        w: 1.48,
        h: 2.15,
        pos: [Math.sin(a) * radius, 2.75 + (tier === 1 ? 0.35 : 0.0), Math.cos(a) * radius],
        rot: [tilt, a, 0],
        color: tier === 0 ? '#d8eeae' : '#e8f8c4',
      });
    }
    return this.mergeCards(cards);
  }

  /** 5. Buttressed Swamp Cypress (Glyptostrobus / Taxodium) — flared muddy buttress roots (-1.2m embed) + feathery canopy & hanging moss */
  private static buildSwampCypressTrunkGeo(): THREE.BufferGeometry {
    const parts: BoxPartSpec[] = [
      // Core deeply embedded tap trunk (-1.4m underground)
      { size: [1.35, 2.4, 1.35], pos: [0, -0.2, 0], color: '#4d4136', bendScale: 0.0 },
      // 5 wide flared buttress root knees standing right in river mud/shallows
      { size: [0.58, 1.95, 1.55], pos: [0, 0.15, 0.85], rot: [-0.42, 0, 0], color: '#56493d', bendScale: 0.0 },
      { size: [0.56, 1.85, 1.45], pos: [0.78, 0.12, -0.52], rot: [0.35, -0.95, 0.22], color: '#4f4338', bendScale: 0.0 },
      { size: [0.56, 1.85, 1.45], pos: [-0.82, 0.12, -0.45], rot: [0.32, 0.98, -0.22], color: '#584b3e', bendScale: 0.0 },
      { size: [0.46, 1.55, 1.20], pos: [0.85, 0.02, 0.42], rot: [-0.25, 1.15, -0.28], color: '#493e34', bendScale: 0.0 },
      { size: [0.46, 1.55, 1.20], pos: [-0.86, 0.02, 0.38], rot: [-0.24, -1.15, 0.28], color: '#53463b', bendScale: 0.0 },
      // Cypress knees poking through shallows around base
      { size: [0.24, 1.05, 0.24], pos: [1.45, -0.05, 0.92], rot: [0.06, 0.3, -0.05], color: '#5c4e40', bendScale: 0.0 },
      { size: [0.22, 0.92, 0.22], pos: [-1.38, -0.10, 1.08], rot: [-0.05, 0.8, 0.04], color: '#55473b', bendScale: 0.0 },
      // Gnarled tapered cypress main trunk
      { size: [1.05, 2.8, 1.05], pos: [0.04, 2.25, -0.02], rot: [0.03, 0.1, -0.02], color: '#5e5043', bendScale: 0.22 },
      { size: [0.82, 3.0, 0.82], pos: [-0.05, 4.95, 0.04], rot: [-0.04, 0.22, 0.03], color: '#645648', bendScale: 0.48 },
      { size: [0.60, 2.7, 0.60], pos: [0.06, 7.55, -0.03], rot: [0.03, 0.35, -0.03], color: '#695b4c', bendScale: 0.72 },
      // Spreading horizontal boughs
      { size: [3.2, 0.36, 0.38], pos: [1.55, 6.2, 0.25], rot: [0.05, 0.25, 0.14], color: '#5c4e41', bendScale: 0.68 },
      { size: [3.0, 0.34, 0.36], pos: [-1.45, 6.8, -0.35], rot: [-0.06, -0.32, -0.15], color: '#5c4e41', bendScale: 0.74 },
      { size: [0.36, 0.34, 2.9], pos: [0.18, 7.4, 1.38], rot: [-0.14, 0.18, 0.04], color: '#5c4e41', bendScale: 0.80 },
      { size: [0.34, 0.32, 2.7], pos: [-0.22, 8.1, -1.25], rot: [0.16, -0.22, -0.05], color: '#5c4e41', bendScale: 0.85 },
    ];
    return this.mergeBoxes(parts);
  }

  private static buildSwampCypressCanopyGeo(): THREE.BufferGeometry {
    const parts: BoxPartSpec[] = [
      // Feathery wide layered horizontal cypress needle tiers
      { size: [4.2, 0.95, 3.6], pos: [1.65, 6.85, 0.35], rot: [0.02, 0.2, 0.04], color: '#658546', leafWeight: 1.0, bendScale: 0.82 },
      { size: [4.0, 0.95, 3.4], pos: [-1.55, 7.35, -0.35], rot: [-0.03, -0.25, -0.04], color: '#5b7c3f', leafWeight: 1.0, bendScale: 0.85 },
      { size: [3.6, 0.95, 3.8], pos: [0.22, 8.05, 1.45], rot: [0.03, 0.15, 0], color: '#72944e', leafWeight: 1.0, bendScale: 0.90 },
      { size: [3.5, 0.92, 3.5], pos: [-0.25, 8.55, -1.35], rot: [-0.02, -0.18, 0.02], color: '#698a47', leafWeight: 1.0, bendScale: 0.94 },
      // Crown flattened umbrella top
      { size: [4.6, 1.05, 4.4], pos: [0.05, 9.35, 0.0], rot: [0, 0.35, 0], color: '#7ea157', leafWeight: 1.0, bendScale: 1.0 },
      { size: [3.0, 0.85, 2.9], pos: [0.0, 10.15, 0.0], rot: [0, 0.1, 0], color: '#8ab060', leafWeight: 1.0, bendScale: 1.05 },
      // Hanging prehistoric moss strands dangling beneath lower boughs!
      { size: [0.16, 1.95, 0.16], pos: [2.45, 5.55, 0.85], color: '#8ea378', leafWeight: 1.0, bendScale: 0.95 },
      { size: [0.14, 2.15, 0.14], pos: [1.15, 5.45, 1.75], color: '#99ad82', leafWeight: 1.0, bendScale: 0.98 },
      { size: [0.16, 1.85, 0.16], pos: [-2.15, 6.05, 0.45], color: '#869c70', leafWeight: 1.0, bendScale: 0.95 },
      { size: [0.14, 2.05, 0.14], pos: [-1.15, 5.95, -1.65], color: '#94a87d', leafWeight: 1.0, bendScale: 0.98 },
      { size: [0.14, 1.75, 0.14], pos: [0.45, 6.55, -2.05], color: '#8ca176', leafWeight: 1.0, bendScale: 0.96 },
    ];
    return this.mergeBoxes(parts);
  }

  /** 6. Towering Metasequoia (Dawn Redwood) — tall straight rust-red bark trunk (-1.2m embed) + tiered feathery horizontal boughs */
  private static buildMetasequoiaTrunkGeo(): THREE.BufferGeometry {
    return this.mergeBoxes([
      // Deep flared buttress root base (-1.4m embed)
      { size: [1.55, 2.35, 1.55], pos: [0, -0.24, 0], color: '#6b3828', bendScale: 0.0 },
      { size: [1.22, 3.4, 1.22], pos: [0, 2.5, 0], color: '#7a412e', bendScale: 0.16 },
      { size: [0.98, 3.8, 0.98], pos: [0, 6.0, 0], color: '#844732', bendScale: 0.36 },
      { size: [0.76, 3.8, 0.76], pos: [0, 9.6, 0], color: '#8c4c36', bendScale: 0.56 },
      { size: [0.54, 3.4, 0.54], pos: [0, 13.0, 0], color: '#92513a', bendScale: 0.78 },
      { size: [0.34, 2.4, 0.34], pos: [0, 15.6, 0], color: '#96543d', bendScale: 0.95 },
    ]);
  }

  private static buildMetasequoiaCanopyGeo(): THREE.BufferGeometry {
    const parts: BoxPartSpec[] = [];
    // 6 distinct tiered feathery horizontal conifer whorls tapering into a noble conical Dawn Redwood spire
    const tiers = [
      { y: 4.8, r: 3.1, h: 0.85, col: '#4a6e34', bs: 0.45 },
      { y: 6.9, r: 3.4, h: 0.88, col: '#547b39', bs: 0.56 },
      { y: 9.0, r: 3.0, h: 0.85, col: '#5f893f', bs: 0.68 },
      { y: 11.1, r: 2.5, h: 0.82, col: '#699444', bs: 0.80 },
      { y: 13.1, r: 1.9, h: 0.78, col: '#74a04a', bs: 0.92 },
      { y: 14.9, r: 1.3, h: 0.75, col: '#80ad52', bs: 1.02 },
    ];
    tiers.forEach((t, ti) => {
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + ti * 0.42;
        const reach = t.r * 0.52;
        parts.push({
          size: [t.r * 0.88, t.h, t.r * 0.76],
          pos: [Math.sin(a) * reach, t.y + (i % 2) * 0.22, Math.cos(a) * reach],
          rot: [0.05, a, -0.04],
          color: t.col,
          leafWeight: 1.0,
          bendScale: t.bs,
        });
      }
    });
    // Spire crown tip
    parts.push({ size: [1.1, 1.55, 1.1], pos: [0, 16.5, 0], color: '#8ab85a', leafWeight: 1.0, bendScale: 1.1 });
    return this.mergeBoxes(parts);
  }

  /** 7. Cycads & Bennettitales (Williamsonia) — stubby diamond-scaled trunk + spiky radiating palm-like rosettes */
  private static buildCycadTrunkGeo(): THREE.BufferGeometry {
    return this.mergeBoxes([
      { size: [0.68, 0.95, 0.68], pos: [0, -0.18, 0], color: '#58412d', bendScale: 0.0 },
      { size: [0.58, 0.78, 0.58], pos: [0, 0.62, 0], rot: [0, 0.35, 0], color: '#654c35', bendScale: 0.15 },
      // Tiny golden-brown Williamsonia seed cone nestled in rosette center
      { size: [0.24, 0.28, 0.24], pos: [0, 1.10, 0], color: '#b8823c', bendScale: 0.20 },
    ]);
  }

  private static buildCycadCrownGeo(): THREE.BufferGeometry {
    const cards: CardSpec[] = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const outer = i % 2 === 0;
      cards.push({
        w: 1.15,
        h: 1.75,
        pos: [Math.sin(a) * (outer ? 0.68 : 0.44), outer ? 1.18 : 1.42, Math.cos(a) * (outer ? 0.68 : 0.44)],
        rot: [outer ? 1.02 : 0.58, a, 0],
        color: outer ? '#c8df88' : '#def29c',
      });
    }
    return this.mergeCards(cards);
  }

  /** 8. Ginkgo — forked dark-grey trunk (-1.0m embed) + bright golden-lime fan-leaf clusters */
  private static buildGinkgoTrunkGeo(): THREE.BufferGeometry {
    return this.mergeBoxes([
      { size: [0.95, 2.2, 0.95], pos: [0, -0.3, 0], color: '#56514b', bendScale: 0.0 },
      { size: [0.74, 2.6, 0.74], pos: [0, 1.95, 0], color: '#635d56', bendScale: 0.22 },
      // Distinct characteristic Ginkgo Y-fork!
      { size: [0.46, 2.8, 0.46], pos: [0.62, 4.15, 0.24], rot: [0.14, 0.2, -0.34], color: '#6b655e', bendScale: 0.52 },
      { size: [0.44, 2.7, 0.44], pos: [-0.58, 4.25, -0.28], rot: [-0.16, -0.15, 0.32], color: '#68625b', bendScale: 0.55 },
      { size: [0.34, 2.1, 0.34], pos: [0.18, 4.75, -0.58], rot: [-0.28, 0.3, -0.10], color: '#6f6961', bendScale: 0.64 },
    ]);
  }

  private static buildGinkgoCanopyGeo(): THREE.BufferGeometry {
    return this.mergeBoxes([
      // Bright golden-lime fan-leaf clusters!
      { size: [2.6, 1.45, 2.5], pos: [1.35, 5.45, 0.55], rot: [0.04, 0.3, -0.04], color: '#b4c945', leafWeight: 1.0, bendScale: 0.75 },
      { size: [2.5, 1.40, 2.4], pos: [-1.25, 5.65, -0.55], rot: [-0.04, -0.25, 0.05], color: '#c4d44c', leafWeight: 1.0, bendScale: 0.78 },
      { size: [2.3, 1.35, 2.2], pos: [0.35, 6.05, -1.25], rot: [-0.05, 0.5, 0], color: '#a8bf3e', leafWeight: 1.0, bendScale: 0.84 },
      { size: [2.4, 1.35, 2.3], pos: [-0.25, 5.85, 1.15], rot: [0.05, -0.4, 0], color: '#ccd854', leafWeight: 1.0, bendScale: 0.82 },
      { size: [2.7, 1.45, 2.6], pos: [0.05, 6.95, 0.0], rot: [0, 0.2, 0], color: '#d8df5c', leafWeight: 1.0, bendScale: 0.94 },
    ]);
  }

  /** 9. Araucaria (Monkey-Puzzle Conifer) — tall scaly trunk + tiered umbrella-crowned horizontal boughs */
  private static buildAraucariaTrunkGeo(): THREE.BufferGeometry {
    return this.mergeBoxes([
      { size: [1.18, 2.3, 1.18], pos: [0, -0.25, 0], color: '#59483b', bendScale: 0.0 },
      { size: [0.92, 3.6, 0.92], pos: [0, 2.55, 0], color: '#635042', bendScale: 0.18 },
      { size: [0.76, 3.8, 0.76], pos: [0, 6.2, 0], color: '#6c5848', bendScale: 0.42 },
      { size: [0.60, 3.2, 0.60], pos: [0, 9.6, 0], color: '#735e4e', bendScale: 0.68 },
      // Radiating umbrella limbs near crown
      { size: [3.8, 0.28, 0.28], pos: [1.85, 9.4, 0], rot: [0, 0, 0.12], color: '#655243', bendScale: 0.74 },
      { size: [3.8, 0.28, 0.28], pos: [-1.85, 9.6, 0], rot: [0, 0, -0.12], color: '#655243', bendScale: 0.76 },
      { size: [0.28, 0.28, 3.8], pos: [0, 9.5, 1.85], rot: [-0.12, 0, 0], color: '#655243', bendScale: 0.75 },
      { size: [0.28, 0.28, 3.8], pos: [0, 9.7, -1.85], rot: [0.12, 0, 0], color: '#655243', bendScale: 0.77 },
    ]);
  }

  private static buildAraucariaCanopyGeo(): THREE.BufferGeometry {
    return this.mergeBoxes([
      // Classic flat-topped tiered Monkey-Puzzle umbrella pads!
      { size: [2.6, 0.72, 2.2], pos: [2.75, 9.95, 0], color: '#395a35', leafWeight: 1.0, bendScale: 0.85 },
      { size: [2.6, 0.72, 2.2], pos: [-2.75, 10.15, 0], color: '#3f633a', leafWeight: 1.0, bendScale: 0.86 },
      { size: [2.2, 0.72, 2.6], pos: [0, 10.05, 2.75], color: '#446a3e', leafWeight: 1.0, bendScale: 0.85 },
      { size: [2.2, 0.72, 2.6], pos: [0, 10.25, -2.75], color: '#3c5e37', leafWeight: 1.0, bendScale: 0.87 },
      // Broad upper umbrella dome
      { size: [5.4, 0.88, 5.2], pos: [0, 11.25, 0], rot: [0, 0.39, 0], color: '#4b7343', leafWeight: 1.0, bendScale: 0.96 },
      { size: [3.6, 0.72, 3.5], pos: [0, 11.95, 0], rot: [0, 0.12, 0], color: '#56804d', leafWeight: 1.0, bendScale: 1.02 },
    ]);
  }

  /** 9B. Southern Podocarp Conifer (Cool Polar Rift Giant — fluted grey-brown trunk + dense deep-emerald tiered crown) */
  private static buildPodocarpTrunkGeo(): THREE.BufferGeometry {
    return this.mergeBoxes([
      { size: [1.38, 2.4, 1.38], pos: [0, -0.25, 0], color: '#4e4238', bendScale: 0.0 },
      { size: [1.08, 3.6, 1.08], pos: [0, 2.55, 0], color: '#5c4e42', bendScale: 0.18 },
      { size: [0.84, 3.8, 0.84], pos: [0, 6.2, 0], color: '#68594b', bendScale: 0.40 },
      { size: [0.62, 3.6, 0.62], pos: [0, 9.8, 0], color: '#716152', bendScale: 0.65 },
      { size: [0.42, 2.6, 0.42], pos: [0, 12.8, 0], color: '#766556', bendScale: 0.88 },
    ]);
  }

  private static buildPodocarpCanopyGeo(): THREE.BufferGeometry {
    const parts: BoxPartSpec[] = [];
    const tiers = [
      { y: 5.4, r: 3.0, h: 1.15, col: '#2d583a', bs: 0.48 },
      { y: 7.4, r: 3.3, h: 1.15, col: '#346342', bs: 0.60 },
      { y: 9.4, r: 2.9, h: 1.10, col: '#3c704b', bs: 0.74 },
      { y: 11.4, r: 2.3, h: 1.00, col: '#447c54', bs: 0.88 },
      { y: 13.1, r: 1.6, h: 0.90, col: '#4d895d', bs: 1.00 },
    ];
    tiers.forEach((t, ti) => {
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + ti * 0.48;
        const reach = t.r * 0.54;
        parts.push({
          size: [t.r * 0.92, t.h, t.r * 0.84],
          pos: [Math.sin(a) * reach, t.y + (i % 2) * 0.2, Math.cos(a) * reach],
          rot: [0.06, a, -0.05],
          color: t.col,
          leafWeight: 1.0,
          bendScale: t.bs,
        });
      }
    });
    parts.push({ size: [1.3, 1.4, 1.3], pos: [0, 14.3, 0], color: '#559466', leafWeight: 1.0, bendScale: 1.08 });
    return this.mergeBoxes(parts);
  }

  /** 9C. Winton Broad-Leafed Early Angiosperm Tree (spreading pale-barked trunk + lush flowering broadleaf crown) */
  private static buildAngiospermTreeTrunkGeo(): THREE.BufferGeometry {
    return this.mergeBoxes([
      { size: [0.92, 2.0, 0.92], pos: [0, -0.25, 0], color: '#6b5e4f', bendScale: 0.0 },
      { size: [0.72, 2.5, 0.72], pos: [0, 1.85, 0], color: '#786a59', bendScale: 0.20 },
      { size: [0.46, 2.4, 0.46], pos: [0.58, 3.85, 0.22], rot: [0.14, 0.2, -0.34], color: '#827361', bendScale: 0.50 },
      { size: [0.44, 2.3, 0.44], pos: [-0.55, 3.95, -0.25], rot: [-0.15, -0.2, 0.32], color: '#7c6e5c', bendScale: 0.52 },
      { size: [0.36, 2.0, 0.36], pos: [0.16, 4.35, -0.52], rot: [-0.28, 0.1, -0.10], color: '#867765', bendScale: 0.62 },
    ]);
  }

  private static buildAngiospermTreeCanopyGeo(): THREE.BufferGeometry {
    return this.mergeBoxes([
      { size: [2.8, 1.55, 2.6], pos: [1.35, 5.15, 0.45], rot: [0.04, 0.25, -0.04], color: '#64943e', leafWeight: 1.0, bendScale: 0.74 },
      { size: [2.7, 1.50, 2.5], pos: [-1.25, 5.35, -0.45], rot: [-0.04, -0.22, 0.04], color: '#70a046', leafWeight: 1.0, bendScale: 0.78 },
      { size: [2.5, 1.45, 2.4], pos: [0.25, 5.75, -1.15], rot: [-0.05, 0.45, 0], color: '#5b8a37', leafWeight: 1.0, bendScale: 0.84 },
      { size: [2.6, 1.45, 2.5], pos: [-0.25, 5.65, 1.15], rot: [0.05, -0.35, 0], color: '#7cad4c', leafWeight: 1.0, bendScale: 0.82 },
      { size: [3.2, 1.65, 3.0], pos: [0.0, 6.65, 0.0], rot: [0, 0.2, 0], color: '#86b854', leafWeight: 1.0, bendScale: 0.94 },
    ]);
  }

  /** 9D. May 2025 Polar Riverbank Primitive Angiosperm Blossoms (crossed alpha cards) */
  private static buildRiverbankBlossomGeo(): THREE.BufferGeometry {
    const cards: CardSpec[] = [
      { w: 0.92, h: 0.84, pos: [0, 0.28, 0], rot: [0.06, 0.25, 0.02], color: '#ffffff' },
      { w: 0.92, h: 0.84, pos: [0, 0.28, 0], rot: [-0.05, 1.82, -0.02], color: '#f8eee6' },
      { w: 0.78, h: 0.72, pos: [0.28, 0.22, -0.18], rot: [0.12, 0.95, 0], color: '#fff3eb' },
      { w: 0.74, h: 0.70, pos: [-0.24, 0.21, 0.20], rot: [-0.10, 2.45, 0], color: '#f5e4eb' },
    ];
    return this.mergeCards(cards);
  }

  /** 9E. Lycophyte Clubmoss Tufts (crossed spiky cards) */
  private static buildClubmossGeo(): THREE.BufferGeometry {
    const cards: CardSpec[] = [
      { w: 0.95, h: 0.72, pos: [0, 0.22, 0], rot: [0.08, 0.1, 0], color: '#e5f5c6' },
      { w: 0.95, h: 0.72, pos: [0, 0.22, 0], rot: [-0.08, 1.67, 0], color: '#d4e8b2' },
      { w: 0.82, h: 0.62, pos: [0.22, 0.18, 0.18], rot: [0.15, 0.88, 0], color: '#ddeecc' },
    ];
    return this.mergeCards(cards);
  }

  /** 9F. Sphagnum Moss Pads & Liverwort Cushions (flat stacked BoxGeometry cushions embedded -0.2m) */
  private static buildSphagnumMossGeo(): THREE.BufferGeometry {
    return this.mergeBoxes([
      { size: [1.25, 0.24, 1.15], pos: [0, -0.02, 0], rot: [0, 0.12, 0], color: '#58823c', leafWeight: 0.1, bendScale: 0.1 },
      { size: [0.92, 0.18, 0.84], pos: [0.24, 0.08, 0.16], rot: [0, 0.45, 0], color: '#6b9749', leafWeight: 0.1, bendScale: 0.1 },
      { size: [0.76, 0.16, 0.72], pos: [-0.28, 0.06, -0.18], rot: [0, -0.35, 0], color: '#4d7334', leafWeight: 0.1, bendScale: 0.1 },
      // Flat thallose liverwort lobes along edge
      { size: [0.42, 0.08, 0.28], pos: [0.58, 0.04, -0.22], rot: [0.05, 0.7, 0], color: '#7ea14e', leafWeight: 0.1, bendScale: 0.1 },
      { size: [0.38, 0.08, 0.26], pos: [-0.52, 0.03, 0.30], rot: [-0.04, -0.5, 0], color: '#749847', leafWeight: 0.1, bendScale: 0.1 },
    ]);
  }

  /** 9G. Austrosequoia wintonensis (Tall fluted reddish-brown bark trunk + tiered cedar-like boughs & ovulate cones) */
  private static buildAustrosequoiaTrunkGeo(): THREE.BufferGeometry {
    return this.mergeBoxes([
      // Deep root anchor & 4 prominent vertical bark flutes around the base
      { size: [1.38, 2.6, 1.38], pos: [0, -0.25, 0], color: '#5c281b', bendScale: 0.0 },
      { size: [0.48, 3.8, 0.56], pos: [0.68, 1.1, 0], color: '#6c3121', bendScale: 0.04 },
      { size: [0.48, 3.8, 0.56], pos: [-0.68, 1.1, 0], color: '#642c1d', bendScale: 0.04 },
      { size: [0.56, 3.8, 0.48], pos: [0, 1.1, 0.68], color: '#6a2f20', bendScale: 0.04 },
      { size: [0.56, 3.8, 0.48], pos: [0, 1.1, -0.68], color: '#5f291c', bendScale: 0.04 },
      // Tall fluted column
      { size: [1.14, 3.8, 1.14], pos: [0, 2.75, 0], color: '#733524', bendScale: 0.14 },
      { size: [0.92, 4.0, 0.92], pos: [0, 6.5, 0], color: '#7c3a27', bendScale: 0.34 },
      { size: [0.70, 4.0, 0.70], pos: [0, 10.3, 0], color: '#853f2b', bendScale: 0.56 },
      { size: [0.50, 3.8, 0.50], pos: [0, 14.0, 0], color: '#8d432e', bendScale: 0.78 },
      { size: [0.32, 2.4, 0.32], pos: [0, 16.8, 0], color: '#944832', bendScale: 0.96 },
    ]);
  }

  private static buildAustrosequoiaCanopyGeo(): THREE.BufferGeometry {
    const parts: BoxPartSpec[] = [];
    const tiers = [
      { y: 5.8, r: 3.1, h: 0.72, col: '#2f5829', bs: 0.44 },
      { y: 7.9, r: 3.3, h: 0.74, col: '#36632e', bs: 0.56 },
      { y: 10.0, r: 2.9, h: 0.72, col: '#3e6f35', bs: 0.68 },
      { y: 12.1, r: 2.4, h: 0.68, col: '#477b3c', bs: 0.80 },
      { y: 14.1, r: 1.8, h: 0.64, col: '#508843', bs: 0.92 },
      { y: 16.0, r: 1.25, h: 0.60, col: '#59944a', bs: 1.02 },
    ];
    tiers.forEach((t, ti) => {
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + ti * 0.45;
        const reach = t.r * 0.54;
        const cx = Math.sin(a) * reach;
        const cz = Math.cos(a) * reach;
        const cy = t.y + (i % 2) * 0.2;
        parts.push({
          size: [t.r * 0.95, t.h, t.r * 0.80],
          pos: [cx, cy, cz],
          rot: [0.10, a, -0.06],
          color: t.col,
          leafWeight: 1.0,
          bendScale: t.bs,
        });
        // Small rounded cuboid ovulate cones beneath cedar-like boughs
        if (i % 2 === 0 && ti >= 1 && ti <= 4) {
          parts.push({
            size: [0.22, 0.24, 0.22],
            pos: [cx * 1.28, cy - 0.34, cz * 1.28],
            color: '#9b6738',
            leafWeight: 0.25,
            bendScale: t.bs,
          });
        }
      }
    });
    parts.push({ size: [1.15, 1.6, 1.15], pos: [0, 17.6, 0], color: '#619e51', leafWeight: 1.0, bendScale: 1.08 });
    return this.mergeBoxes(parts);
  }

  /** 9G-CAN1. Pinus mundayi (Oldest Known Pine · ~135 Ma Chaswood Fm, NS — resinous needles, charred wildfire basal bark & amber drops) */
  private static buildPinusMundayiTrunkGeo(): THREE.BufferGeometry {
    return this.mergeBoxes([
      // Deep root flare with dark wildfire-charred bark streaks along lower trunk
      { size: [1.05, 1.5, 1.05], pos: [0, -0.18, 0], color: '#2b2421', bendScale: 0.0 },
      { size: [0.34, 2.2, 0.36], pos: [0.46, 0.72, 0.10], color: '#241f1d', bendScale: 0.03 },
      { size: [0.34, 1.9, 0.36], pos: [-0.44, 0.64, -0.08], color: '#332823', bendScale: 0.03 },
      { size: [0.84, 3.0, 0.84], pos: [0, 1.95, 0], color: '#5b3828', bendScale: 0.12 },
      // Wildfire charcoal scorch patch & gleaming golden Chaswood amber resin nodules
      { size: [0.22, 1.25, 0.16], pos: [0.38, 1.8, 0.28], color: '#231f1e', bendScale: 0.10 },
      { size: [0.16, 0.22, 0.16], pos: [-0.42, 2.35, 0.22], color: '#d98d1a', bendScale: 0.14 },
      { size: [0.14, 0.18, 0.14], pos: [0.38, 3.15, -0.20], color: '#e29e26', bendScale: 0.22 },
      // Straight tapered reddish-brown pine column
      { size: [0.68, 3.6, 0.68], pos: [0, 5.1, 0], color: '#70442e', bendScale: 0.32 },
      { size: [0.52, 3.6, 0.52], pos: [0, 8.5, 0], color: '#7c4c34', bendScale: 0.56 },
      { size: [0.36, 3.2, 0.36], pos: [0, 11.6, 0], color: '#865339', bendScale: 0.78 },
      { size: [0.22, 1.8, 0.22], pos: [0, 13.8, 0], color: '#8e5a3e', bendScale: 0.94 },
    ]);
  }

  private static buildPinusMundayiCanopyGeo(): THREE.BufferGeometry {
    const parts: BoxPartSpec[] = [];
    const whorls = [
      { y: 5.4, r: 2.6, h: 0.62, col: '#29542e', bs: 0.40 },
      { y: 7.2, r: 2.75, h: 0.66, col: '#2f5f35', bs: 0.52 },
      { y: 9.0, r: 2.35, h: 0.64, col: '#366b3c', bs: 0.66 },
      { y: 10.8, r: 1.9, h: 0.60, col: '#3d7744', bs: 0.80 },
      { y: 12.4, r: 1.35, h: 0.56, col: '#45834d', bs: 0.92 },
    ];
    whorls.forEach((w, wi) => {
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + wi * 0.55;
        const reach = w.r * 0.56;
        const cx = Math.sin(a) * reach;
        const cz = Math.cos(a) * reach;
        const cy = w.y + (i % 2) * 0.18;
        parts.push({
          size: [w.r * 0.88, w.h, w.r * 0.74],
          pos: [cx, cy, cz],
          rot: [0.12, a, -0.08],
          color: w.col,
          leafWeight: 1.0,
          bendScale: w.bs,
        });
        // Ovoid Early Cretaceous pine cones hanging under lower needle whorls
        if (i % 2 === 1 && wi >= 1 && wi <= 3) {
          parts.push({
            size: [0.18, 0.26, 0.18],
            pos: [cx * 1.18, cy - 0.34, cz * 1.18],
            color: '#8a5a32',
            leafWeight: 0.25,
            bendScale: w.bs,
          });
        }
      }
    });
    parts.push({ size: [1.05, 1.45, 1.05], pos: [0, 14.1, 0], color: '#4d8e55', leafWeight: 1.0, bendScale: 1.04 });
    return this.mergeBoxes(parts);
  }

  /** 9G-CAN2. Gunflint Stromatolite Mounds (~1.88 Ga Paleoproterozoic · Lake Superior / Slate Islands ON) */
  private static buildGunflintStromatoliteGeo(): THREE.BufferGeometry {
    const parts: BoxPartSpec[] = [
      // Iron-stained basal chert shelf
      { size: [1.95, 0.26, 1.85], pos: [0, 0.04, 0], color: '#3b3332', bendScale: 0 },
      // Primary domed red-jasper & dark-chert laminated mound (center)
      { size: [1.18, 0.22, 1.14], pos: [0.05, 0.26, -0.04], color: '#9c3428', bendScale: 0 },
      { size: [1.02, 0.18, 0.98], pos: [0.05, 0.44, -0.04], color: '#383234', bendScale: 0 },
      { size: [0.84, 0.18, 0.80], pos: [0.05, 0.60, -0.04], color: '#b44333', bendScale: 0 },
      { size: [0.62, 0.16, 0.58], pos: [0.05, 0.74, -0.04], color: '#473e40', bendScale: 0 },
      { size: [0.40, 0.12, 0.38], pos: [0.05, 0.85, -0.04], color: '#c4513d', bendScale: 0 },
      // Secondary conical laminated stromatolite spire (side 1)
      { size: [0.68, 0.20, 0.66], pos: [-0.66, 0.24, 0.42], color: '#433b3c', bendScale: 0 },
      { size: [0.54, 0.18, 0.52], pos: [-0.66, 0.42, 0.42], color: '#a83c2d', bendScale: 0 },
      { size: [0.38, 0.16, 0.36], pos: [-0.66, 0.57, 0.42], color: '#362f31', bendScale: 0 },
      { size: [0.22, 0.14, 0.22], pos: [-0.66, 0.70, 0.42], color: '#bd4a37', bendScale: 0 },
      // Low satellite dome (side 2)
      { size: [0.64, 0.18, 0.62], pos: [0.64, 0.22, 0.48], color: '#963226', bendScale: 0 },
      { size: [0.46, 0.15, 0.44], pos: [0.64, 0.36, 0.48], color: '#453c3d', bendScale: 0 },
      { size: [0.28, 0.11, 0.26], pos: [0.64, 0.47, 0.48], color: '#b24132', bendScale: 0 },
    ];
    return this.mergeBoxes(parts);
  }

  /** 9G-CAN3. Silurian Horn Coral (Enterolasma), Tabulate Patch Coral & Sea-Lily Crinoids (~430 Ma · Halton / Niagara Escarpment ON) */
  private static buildSilurianReefGeo(): THREE.BufferGeometry {
    const parts: BoxPartSpec[] = [
      // Pale warm Lockport/Amabel dolostone reef floor patch
      { size: [2.15, 0.28, 2.05], pos: [0, 0.04, 0], color: '#998f79', bendScale: 0 },
      { size: [1.35, 0.24, 1.28], pos: [-0.28, 0.24, -0.18], color: '#a89d85', bendScale: 0 },
      // Tabulate honeycomb patch coral mound
      { size: [0.76, 0.32, 0.72], pos: [-0.46, 0.44, -0.24], color: '#c49f5c', bendScale: 0.02 },
      { size: [0.54, 0.20, 0.52], pos: [-0.46, 0.66, -0.24], color: '#d4b06a', bendScale: 0.03 },
      // Fluted Rugose Horn Corals (Enterolasma) — curved terracotta-peach cones with cup-like calyx rims
      { size: [0.16, 0.24, 0.16], pos: [0.44, 0.26, 0.36], rot: [0.16, 0.2, -0.18], color: '#b86c4b', bendScale: 0.02 },
      { size: [0.26, 0.26, 0.26], pos: [0.50, 0.46, 0.40], rot: [0.08, 0.2, -0.10], color: '#cf825d', bendScale: 0.04 },
      { size: [0.32, 0.10, 0.32], pos: [0.52, 0.60, 0.41], color: '#e09a75', bendScale: 0.05 },
      { size: [0.14, 0.22, 0.14], pos: [0.12, 0.24, 0.56], rot: [-0.14, 0.5, 0.14], color: '#b4694a', bendScale: 0.02 },
      { size: [0.22, 0.22, 0.22], pos: [0.08, 0.42, 0.60], rot: [-0.08, 0.5, 0.08], color: '#cc7e5a', bendScale: 0.04 },
      // Tall swaying Sea-Lily Crinoid #1 (columnal stalk + feathery pinnule crown)
      { size: [0.08, 0.55, 0.08], pos: [0.36, 0.42, -0.42], color: '#5d8f7d', bendScale: 0.28 },
      { size: [0.07, 0.52, 0.07], pos: [0.38, 0.90, -0.44], rot: [0.08, 0, -0.06], color: '#6ba08d', bendScale: 0.64 },
      { size: [0.16, 0.14, 0.16], pos: [0.40, 1.18, -0.46], color: '#7ab39f', leafWeight: 0.7, bendScale: 0.86 },
      { size: [0.48, 0.32, 0.10], pos: [0.40, 1.38, -0.46], rot: [0.18, 0.35, 0.12], color: '#8ac7b2', leafWeight: 1.0, bendScale: 1.0 },
      { size: [0.10, 0.32, 0.48], pos: [0.40, 1.38, -0.46], rot: [-0.15, 0.35, -0.14], color: '#96d1bc', leafWeight: 1.0, bendScale: 1.0 },
      // Swaying Sea-Lily Crinoid #2 (shorter companion stalk)
      { size: [0.07, 0.44, 0.07], pos: [-0.10, 0.36, 0.16], color: '#588a78', bendScale: 0.24 },
      { size: [0.06, 0.42, 0.06], pos: [-0.12, 0.74, 0.18], rot: [-0.08, 0, 0.08], color: '#689c89', bendScale: 0.58 },
      { size: [0.38, 0.26, 0.09], pos: [-0.14, 1.04, 0.20], rot: [-0.12, 0.8, 0.10], color: '#83bfa9', leafWeight: 1.0, bendScale: 0.92 },
      { size: [0.09, 0.26, 0.38], pos: [-0.14, 1.04, 0.20], rot: [0.14, 0.8, -0.10], color: '#90cbb5', leafWeight: 1.0, bendScale: 0.92 },
    ];
    return this.mergeBoxes(parts);
  }

  /** 9H. Lovellea wintonensis (Early Australian Flowering Shrub/Tree — glossy dark-green leaves + cream-gold star blossoms + berries) */
  private static buildLovelleaTrunkGeo(): THREE.BufferGeometry {
    return this.mergeBoxes([
      { size: [0.42, 0.9, 0.42], pos: [0, -0.15, 0], color: '#5c5243', bendScale: 0.0 },
      { size: [0.32, 1.25, 0.32], pos: [0, 0.85, 0], color: '#6a5e4d', bendScale: 0.24 },
      { size: [0.20, 1.15, 0.20], pos: [0.30, 1.65, 0.14], rot: [0.16, 0.2, -0.40], color: '#736654', bendScale: 0.55 },
      { size: [0.20, 1.10, 0.20], pos: [-0.28, 1.68, -0.12], rot: [-0.15, -0.2, 0.38], color: '#6d604f', bendScale: 0.55 },
      { size: [0.18, 1.05, 0.18], pos: [0.06, 1.75, -0.26], rot: [-0.36, 0.1, -0.12], color: '#786b58', bendScale: 0.62 },
    ]);
  }

  private static buildLovelleaCanopyGeo(): THREE.BufferGeometry {
    const parts: BoxPartSpec[] = [
      // Glossy oval laurel foliage crown lobes
      { size: [1.55, 0.92, 1.45], pos: [0.68, 2.22, 0.28], rot: [0.05, 0.22, -0.05], color: '#2b612f', leafWeight: 1.0, bendScale: 0.78 },
      { size: [1.50, 0.90, 1.40], pos: [-0.65, 2.30, -0.24], rot: [-0.04, -0.2, 0.06], color: '#326e36', leafWeight: 1.0, bendScale: 0.80 },
      { size: [1.45, 0.88, 1.38], pos: [0.12, 2.48, -0.62], rot: [-0.06, 0.4, 0], color: '#26572b', leafWeight: 1.0, bendScale: 0.86 },
      { size: [1.75, 1.05, 1.65], pos: [0.0, 2.88, 0.0], rot: [0, 0.3, 0], color: '#397b3d', leafWeight: 1.0, bendScale: 0.96 },
    ];
    // Delicate cream-gold star blossoms & small dark-purple berry fruits perched across outer twigs
    const blossoms: [number, number, number][] = [
      [1.24, 2.52, 0.55],
      [-1.18, 2.48, -0.45],
      [0.45, 3.12, -0.82],
      [-0.38, 3.05, 0.78],
      [0.92, 2.95, -0.45],
    ];
    for (const [bx, by, bz] of blossoms) {
      parts.push({ size: [0.28, 0.08, 0.28], pos: [bx, by, bz], rot: [0.2, 0.6, 0.1], color: '#fff5cc', leafWeight: 0.6, bendScale: 0.92 });
      parts.push({ size: [0.12, 0.12, 0.12], pos: [bx, by + 0.05, bz], color: '#f5c73b', leafWeight: 0.6, bendScale: 0.92 });
    }
    const berries: [number, number, number][] = [
      [0.85, 1.98, 0.74],
      [-0.78, 2.02, 0.42],
      [0.25, 2.15, -0.96],
    ];
    for (const [bx, by, bz] of berries) {
      parts.push({ size: [0.16, 0.16, 0.16], pos: [bx, by, bz], color: '#4c2564', leafWeight: 0.4, bendScale: 0.84 });
    }
    return this.mergeBoxes(parts);
  }

  /** 9I. Taeniopteris daintreei / Pentoxylales (Woody sprawling shrub + seed cones & rosette of glossy ribbon-strap leaves) */
  private static buildTaeniopterisTrunkGeo(): THREE.BufferGeometry {
    return this.mergeBoxes([
      { size: [0.44, 0.46, 0.44], pos: [0, -0.06, 0], color: '#58412b', bendScale: 0.0 },
      { size: [0.26, 0.58, 0.26], pos: [0.24, 0.28, 0.16], rot: [0.35, 0.2, -0.42], color: '#664c34', bendScale: 0.12 },
      { size: [0.24, 0.56, 0.24], pos: [-0.26, 0.26, -0.14], rot: [-0.32, -0.15, 0.40], color: '#614830', bendScale: 0.12 },
      { size: [0.22, 0.52, 0.22], pos: [0.04, 0.30, -0.26], rot: [-0.45, 0.3, 0], color: '#694e36', bendScale: 0.14 },
      // Clustered berry-like Carnoconites seed cones at rosette hubs
      { size: [0.16, 0.18, 0.16], pos: [0.34, 0.54, 0.22], color: '#bf592c', bendScale: 0.18 },
      { size: [0.15, 0.17, 0.15], pos: [-0.34, 0.52, -0.20], color: '#cf6836', bendScale: 0.18 },
      { size: [0.15, 0.17, 0.15], pos: [0.06, 0.55, -0.34], color: '#b55128', bendScale: 0.18 },
    ]);
  }

  private static buildTaeniopterisCrownGeo(): THREE.BufferGeometry {
    const cards: CardSpec[] = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const outer = i % 2 === 0;
      cards.push({
        w: 1.05,
        h: 1.48,
        pos: [Math.sin(a) * (outer ? 0.55 : 0.34), outer ? 0.85 : 1.06, Math.cos(a) * (outer ? 0.55 : 0.34)],
        rot: [outer ? 0.82 : 0.42, a, 0],
        color: outer ? '#e4f4ca' : '#f2fad8',
      });
    }
    return this.mergeCards(cards);
  }

  /** 9J. Phyllopteroides (Lush bright-emerald osmundaceous fern banks) */
  private static buildPhyllopteroidesGeo(): THREE.BufferGeometry {
    const cards: CardSpec[] = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.24;
      const tilt = 0.52 + (i % 2) * 0.16;
      cards.push({
        w: 1.38,
        h: 1.35,
        pos: [Math.sin(a) * 0.32, 0.24, Math.cos(a) * 0.32],
        rot: [tilt, a, 0],
        color: i % 2 === 0 ? '#ebfae0' : '#d5f2c4',
      });
    }
    cards.push(
      { w: 0.96, h: 1.12, pos: [0, 0.38, 0], rot: [0.18, 0.45, 0], color: '#f2fce8' },
      { w: 0.96, h: 1.12, pos: [0, 0.38, 0], rot: [0.18, 2.02, 0], color: '#e2f7d4' }
    );
    return this.mergeCards(cards);
  }

  /** 9K. Ginkgo wintonensis & Ginkgoites australis (Medium-height deciduous gymnosperm + golden floor leaf scatter) */
  private static buildGinkgoAustralisTrunkGeo(): THREE.BufferGeometry {
    return this.mergeBoxes([
      { size: [0.76, 1.8, 0.76], pos: [0, -0.25, 0], color: '#58524b', bendScale: 0.0 },
      { size: [0.58, 2.3, 0.58], pos: [0, 1.65, 0], color: '#655e57', bendScale: 0.22 },
      { size: [0.38, 2.5, 0.38], pos: [0.52, 3.65, 0.22], rot: [0.15, 0.2, -0.35], color: '#6f6860', bendScale: 0.52 },
      { size: [0.36, 2.4, 0.36], pos: [-0.48, 3.72, -0.24], rot: [-0.16, -0.15, 0.34], color: '#6b645c', bendScale: 0.55 },
      { size: [0.30, 2.0, 0.30], pos: [0.14, 4.15, -0.46], rot: [-0.28, 0.3, -0.10], color: '#736c63', bendScale: 0.64 },
    ]);
  }

  private static buildGinkgoAustralisCanopyGeo(): THREE.BufferGeometry {
    return this.mergeBoxes([
      { size: [2.25, 1.25, 2.15], pos: [1.12, 5.05, 0.45], rot: [0.04, 0.28, -0.04], color: '#cedb38', leafWeight: 1.0, bendScale: 0.74 },
      { size: [2.15, 1.20, 2.05], pos: [-1.05, 5.20, -0.45], rot: [-0.04, -0.24, 0.05], color: '#dce442', leafWeight: 1.0, bendScale: 0.78 },
      { size: [1.95, 1.15, 1.90], pos: [0.28, 5.60, -1.05], rot: [-0.05, 0.48, 0], color: '#bfd030', leafWeight: 1.0, bendScale: 0.84 },
      { size: [2.05, 1.15, 1.95], pos: [-0.22, 5.45, 0.98], rot: [0.05, -0.36, 0], color: '#e3e84d', leafWeight: 1.0, bendScale: 0.82 },
      { size: [2.35, 1.30, 2.25], pos: [0.0, 6.45, 0.0], rot: [0, 0.2, 0], color: '#eee95a', leafWeight: 1.0, bendScale: 0.94 },
    ]);
  }

  private static buildGinkgoLeafScatterGeo(): THREE.BufferGeometry {
    return this.mergeCards([
      { w: 2.1, h: 2.1, pos: [0, 0.04, 0], rot: [-Math.PI / 2, 0.2, 0], color: '#ffffff' },
      { w: 1.7, h: 1.7, pos: [0.65, 0.045, -0.45], rot: [-Math.PI / 2, 1.9, 0], color: '#fff3cc' },
      { w: 1.6, h: 1.6, pos: [-0.55, 0.05, 0.55], rot: [-Math.PI / 2, 3.7, 0], color: '#ffeaad' },
    ]);
  }

  /** 9L. Phyllotheca wonthaggiensis (Dense shallow-water horsetail clumps with papery whorled sheaths) */
  private static buildPhyllothecaGeo(): THREE.BufferGeometry {
    return this.mergeCards([
      { w: 1.28, h: 2.35, pos: [0, 0.68, 0], rot: [0.03, 0.12, 0.02], color: '#e6fce8' },
      { w: 1.28, h: 2.35, pos: [0, 0.68, 0], rot: [-0.03, 1.18, -0.02], color: '#d4f5d6' },
      { w: 1.18, h: 2.15, pos: [0.22, 0.58, -0.16], rot: [0.04, 2.22, 0.03], color: '#ecffec' },
      { w: 1.12, h: 1.98, pos: [-0.22, 0.52, 0.20], rot: [-0.04, 0.68, -0.03], color: '#cdeecd' },
    ]);
  }

  /** 9M. Roebuckia spatulata (Low, wind-swept clumps of broad spatulate coastal fronds for Broome Sandstone WA) */
  private static buildRoebuckiaGeo(): THREE.BufferGeometry {
    const cards: CardSpec[] = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      cards.push({
        w: 1.25,
        h: 1.05,
        pos: [Math.sin(a) * 0.28 + 0.08, 0.22, Math.cos(a) * 0.28],
        rot: [0.64 + (i % 2) * 0.12, a, 0.10],
        color: i % 2 === 0 ? '#eef5d0' : '#dce6b8',
      });
    }
    return this.mergeCards(cards);
  }

  /** 9N. Sphenopteris warragulensis (Delicate finely divided lacy understory fern around conifer bases) */
  private static buildSphenopterisGeo(): THREE.BufferGeometry {
    const cards: CardSpec[] = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.15;
      cards.push({
        w: 1.12,
        h: 0.95,
        pos: [Math.sin(a) * 0.24, 0.18, Math.cos(a) * 0.24],
        rot: [0.68, a, 0],
        color: i % 2 === 0 ? '#e6fad9' : '#d2efc0',
      });
    }
    cards.push(
      { w: 0.78, h: 0.84, pos: [0, 0.28, 0], rot: [0.22, 0.8, 0], color: '#effce6' },
      { w: 0.78, h: 0.84, pos: [0, 0.28, 0], rot: [0.22, 2.35, 0], color: '#def5ce' }
    );
    return this.mergeCards(cards);
  }

  /** 9O. Dicroidium odontopteroides (Triassic Y-forked pteridosperm seed-fern riverbank thicket) */
  private static buildDicroidiumGeo(): THREE.BufferGeometry {
    const cards: CardSpec[] = [];
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.12;
      const tilt = 0.46 + (i % 2) * 0.16;
      cards.push({
        w: 1.48,
        h: 1.56,
        pos: [Math.sin(a) * 0.34, 0.36, Math.cos(a) * 0.34],
        rot: [tilt, a, 0],
        color: i % 2 === 0 ? '#eef7cf' : '#d7e6b2',
      });
    }
    cards.push(
      { w: 1.12, h: 1.38, pos: [0, 0.50, 0], rot: [0.16, 0.5, 0], color: '#f4fae0' },
      { w: 1.12, h: 1.38, pos: [0, 0.50, 0], rot: [0.16, 2.08, 0], color: '#e2eec0' }
    );
    return this.mergeCards(cards);
  }

  /** 9P. Cylomeia undulata (Triassic quillwort/club-moss marsh rosette) */
  private static buildCylomeiaGeo(): THREE.BufferGeometry {
    const cards: CardSpec[] = [
      { w: 0.92, h: 0.98, pos: [0, 0.32, 0], rot: [0.06, 0.15, 0], color: '#ecf8d6' },
      { w: 0.92, h: 0.98, pos: [0, 0.32, 0], rot: [-0.06, 1.72, 0], color: '#d8ecc0' },
      { w: 0.78, h: 0.84, pos: [0.22, 0.25, -0.18], rot: [0.12, 0.92, 0], color: '#e4f4ca' },
      { w: 0.74, h: 0.80, pos: [-0.20, 0.24, 0.20], rot: [-0.10, 2.45, 0], color: '#d3e8b8' },
    ];
    return this.mergeCards(cards);
  }

  /** 9Q. Ginkgo digitata (Tall pre-angiosperm Triassic ginkgo with deeply cleft emerald-gold fan foliage) */
  private static buildGinkgoDigitataTrunkGeo(): THREE.BufferGeometry {
    return this.mergeBoxes([
      { size: [0.84, 2.0, 0.84], pos: [0, -0.25, 0], color: '#61584f', bendScale: 0.0 },
      { size: [0.64, 2.5, 0.64], pos: [0, 1.85, 0], color: '#6e6459', bendScale: 0.22 },
      { size: [0.42, 2.6, 0.42], pos: [0.58, 3.95, 0.24], rot: [0.15, 0.2, -0.35], color: '#786d61', bendScale: 0.52 },
      { size: [0.40, 2.5, 0.40], pos: [-0.54, 4.05, -0.26], rot: [-0.16, -0.15, 0.34], color: '#73685d', bendScale: 0.55 },
      { size: [0.34, 2.2, 0.34], pos: [0.16, 4.45, -0.52], rot: [-0.28, 0.3, -0.10], color: '#7d7265', bendScale: 0.64 },
    ]);
  }

  private static buildGinkgoDigitataCanopyGeo(): THREE.BufferGeometry {
    return this.mergeBoxes([
      { size: [2.45, 1.32, 2.35], pos: [1.22, 5.45, 0.48], rot: [0.04, 0.28, -0.04], color: '#5d913a', leafWeight: 1.0, bendScale: 0.74 },
      { size: [2.35, 1.28, 2.25], pos: [-1.15, 5.62, -0.48], rot: [-0.04, -0.24, 0.05], color: '#699f42', leafWeight: 1.0, bendScale: 0.78 },
      { size: [2.15, 1.22, 2.10], pos: [0.30, 6.02, -1.12], rot: [-0.05, 0.48, 0], color: '#528333', leafWeight: 1.0, bendScale: 0.84 },
      { size: [2.25, 1.22, 2.15], pos: [-0.24, 5.88, 1.05], rot: [0.05, -0.36, 0], color: '#75ac49', leafWeight: 1.0, bendScale: 0.82 },
      { size: [2.55, 1.38, 2.45], pos: [0.0, 6.95, 0.0], rot: [0, 0.2, 0], color: '#83ba52', leafWeight: 1.0, bendScale: 0.94 },
    ]);
  }

  /** 10. Jagged Broken Tree Stump (left behind when big dinosaurs topple a tree) */
  private static buildBrokenStumpGeo(): THREE.BufferGeometry {
    return this.mergeBoxes([
      { size: [0.88, 1.0, 0.88], pos: [0, -0.15, 0], color: '#594230', bendScale: 0.0 },
      { size: [0.66, 0.58, 0.66], pos: [0, 0.52, 0], color: '#634a36', bendScale: 0.0 },
      // Pale cream splintered heartwood shards!
      { size: [0.22, 0.44, 0.24], pos: [0.16, 0.92, 0.08], rot: [0.18, 0.2, -0.14], color: '#d4b88c', bendScale: 0.0 },
      { size: [0.18, 0.36, 0.22], pos: [-0.18, 0.86, -0.10], rot: [-0.22, 0.4, 0.18], color: '#c9ab7e', bendScale: 0.0 },
      { size: [0.20, 0.28, 0.18], pos: [-0.04, 0.80, 0.20], rot: [0.26, -0.3, 0.08], color: '#dec498', bendScale: 0.0 },
    ]);
  }

  /** 11. Harvestable Fallen Timber Log (resting horizontally along +Z so it aligns cleanly with fall direction!) */
  private static buildFallenLogGeo(): THREE.BufferGeometry {
    return this.mergeBoxes([
      { size: [0.64, 0.60, 4.4], pos: [0, 0.26, 2.35], color: '#634835', bendScale: 0.0 },
      { size: [0.52, 0.48, 0.24], pos: [0, 0.26, 0.12], color: '#d4b88c', bendScale: 0.0 }, // fresh splintered butt end
      { size: [0.46, 0.44, 0.24], pos: [0, 0.24, 4.55], color: '#c4a476', bendScale: 0.0 }, // broken upper end
      // Snapped branch stubs
      { size: [0.95, 0.22, 0.24], pos: [0.58, 0.44, 3.1], rot: [0.12, 0.35, 0.28], color: '#583f2e', bendScale: 0.0 },
      { size: [0.85, 0.20, 0.22], pos: [-0.52, 0.40, 3.8], rot: [-0.10, -0.4, -0.24], color: '#583f2e', bendScale: 0.0 },
    ]);
  }

  /** 12. Regrowing Prehistoric Sapling (sprouts next to broken stumps after ~1 in-game month) */
  private static buildSaplingGeo(): THREE.BufferGeometry {
    return this.mergeBoxes([
      { size: [0.22, 0.7, 0.22], pos: [0, 0.05, 0], color: '#694a32', bendScale: 0.0 },
      { size: [0.16, 1.2, 0.16], pos: [0, 0.92, 0], color: '#78553a', bendScale: 0.45 },
      { size: [1.15, 0.65, 1.15], pos: [0, 1.55, 0], rot: [0, 0.25, 0], color: '#6fa442', leafWeight: 1.0, bendScale: 0.85 },
      { size: [0.82, 0.58, 0.82], pos: [0, 2.08, 0], rot: [0, 0.78, 0], color: '#86bd50', leafWeight: 1.0, bendScale: 1.0 },
    ]);
  }

  /** 13. Bearpaw Marine Shale Slab Embedded with Coiled Nacreous Ammonite */
  private static buildBearpawAmmoniteRockGeo(): THREE.BufferGeometry {
    return this.mergeBoxes([
      // Dark grey-slate Bearpaw shale host slab
      { size: [2.1, 0.85, 1.7], pos: [0, 0.18, 0], rot: [0.04, 0.1, -0.05], color: '#39404b', bendScale: 0.0 },
      { size: [1.5, 0.55, 1.25], pos: [-0.15, 0.62, 0.05], rot: [0.08, 0.2, -0.1], color: '#464e5a', bendScale: 0.0 },
      // Stepped spiral whorl of coiled Placenticeras ammonite shell on upper face
      { size: [0.76, 0.20, 0.76], pos: [0.08, 0.90, 0.04], rot: [0.08, 0.3, -0.08], color: '#c4a456', bendScale: 0.0 },
      { size: [0.54, 0.24, 0.54], pos: [0.14, 0.96, 0.02], rot: [0.08, 0.7, -0.08], color: '#dfc174', bendScale: 0.0 },
      { size: [0.32, 0.26, 0.32], pos: [0.06, 1.02, -0.04], rot: [0.08, 1.1, -0.08], color: '#f0dc9c', bendScale: 0.0 },
      // Second smaller bivalve / ammonite whorl beside it
      { size: [0.42, 0.16, 0.42], pos: [-0.52, 0.64, -0.34], rot: [-0.08, 0.4, 0.12], color: '#b0914a', bendScale: 0.0 },
    ]);
  }

  /** 14. Horseshoe Canyon Coal-Seam & Pale Bentonite Ledge Slab */
  private static buildHorseshoeCoalBedGeo(): THREE.BufferGeometry {
    return this.mergeBoxes([
      { size: [2.4, 0.65, 1.9], pos: [0, 0.10, 0], color: '#9c9382', bendScale: 0.0 },
      { size: [2.15, 0.44, 1.65], pos: [0.05, 0.56, -0.04], color: '#1f1d21', bendScale: 0.0 },
      { size: [1.82, 0.34, 1.38], pos: [-0.06, 0.92, 0.04], color: '#c8bfb0', bendScale: 0.0 },
      { size: [1.45, 0.26, 1.05], pos: [0.08, 1.18, -0.02], color: '#272429', bendScale: 0.0 },
    ]);
  }

  /** 15. Scollard End-Cretaceous Dinosaur Ribcage & Vertebrae Fossil Slab (just below 66 Ma clay) */
  private static buildScollardDinoSkeletonGeo(): THREE.BufferGeometry {
    const parts: BoxPartSpec[] = [
      // Bleached Whitemud / Scollard mudstone matrix bed
      { size: [2.7, 0.42, 1.75], pos: [0, 0.02, 0], color: '#cfc7b5', bendScale: 0.0 },
      { size: [2.1, 0.28, 1.35], pos: [0.1, 0.24, -0.05], color: '#ded6c4', bendScale: 0.0 },
      // Articulated spine vertebrae column
      { size: [0.22, 0.22, 0.24], pos: [-0.85, 0.40, 0.0], color: '#efe9da', bendScale: 0.0 },
      { size: [0.22, 0.22, 0.24], pos: [-0.52, 0.41, 0.04], color: '#ebe4d3', bendScale: 0.0 },
      { size: [0.22, 0.22, 0.24], pos: [-0.18, 0.42, 0.05], color: '#efe9da', bendScale: 0.0 },
      { size: [0.22, 0.22, 0.24], pos: [0.16, 0.41, 0.02], color: '#e8e0ce', bendScale: 0.0 },
      { size: [0.22, 0.22, 0.24], pos: [0.50, 0.39, -0.02], color: '#efe9da', bendScale: 0.0 },
      // Curved rib pairs splayed out in sediment
      { size: [0.14, 0.14, 0.85], pos: [-0.58, 0.38, 0.38], rot: [0.24, 0.15, 0], color: '#e9e1cf', bendScale: 0.0 },
      { size: [0.14, 0.14, 0.92], pos: [-0.22, 0.39, 0.42], rot: [0.26, 0.08, 0], color: '#efe9da', bendScale: 0.0 },
      { size: [0.14, 0.14, 0.88], pos: [0.14, 0.38, 0.40], rot: [0.24, -0.06, 0], color: '#e5dcc9', bendScale: 0.0 },
      { size: [0.14, 0.14, 0.78], pos: [-0.40, 0.36, -0.34], rot: [-0.22, -0.1, 0], color: '#ded4c0', bendScale: 0.0 },
      // Heavy femur bone resting alongside ribcage
      { size: [1.15, 0.20, 0.22], pos: [0.58, 0.36, -0.34], rot: [0, 0.32, 0.04], color: '#ece5d4', bendScale: 0.0 },
    ];
    return this.mergeBoxes(parts);
  }

  // =========================================================================
  // MAIN SHARED BUNDLE ACCESSOR
  // =========================================================================
  public static getBundle(windUniforms: FoliageWindUniforms): PrehistoricFloraBundle {
    if (this.cache) return this.cache;

    const waterLilyTex = this.createWaterLilyTexture();
    const equisetumTex = this.createEquisetumTexture();
    const fernTex = this.createFernFrondTexture();
    const cycadFrondTex = this.createCycadFrondTexture();

    const fibrousBarkTex = this.createBarkTexture(11, ['#3c2a1d', '#543b28', '#684a33', '#493424'], true);
    const cypressBarkTex = this.createBarkTexture(23, ['#3f362d', '#574a3e', '#6d5e4f', '#4e4438'], true);
    const redwoodBarkTex = this.createBarkTexture(37, ['#5b2e20', '#793f2c', '#924f38', '#6a3625'], true);
    const cycadBarkTex = this.createCycadBarkTexture();
    const ginkgoBarkTex = this.createBarkTexture(53, ['#46423d', '#5d5852', '#706a63', '#524d48'], false);
    const araucariaBarkTex = this.createBarkTexture(67, ['#483a2f', '#604e40', '#735f4e', '#534337'], false);

    const cypressLeafTex = this.createCanopyPixelTexture(101, ['#4f6d36', '#628543', '#779b52', '#59793d'], true);
    const redwoodLeafTex = this.createCanopyPixelTexture(113, ['#42632d', '#567c39', '#6c9546', '#4d7033'], false);
    const ginkgoLeafTex = this.createCanopyPixelTexture(127, ['#9db234', '#bad044', '#d2df55', '#a9be3a'], false);
    const araucariaLeafTex = this.createCanopyPixelTexture(139, ['#2e4a2b', '#3e6239', '#4f7848', '#365632'], false);

    // 1. Water-Lily & Trapago Pads (gentle drift bob, no root parting needed)
    const waterLilyMat = new THREE.MeshStandardMaterial({
      map: waterLilyTex,
      vertexColors: true,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
      roughness: 0.65,
      metalness: 0.0,
    });
    FoliageWindShader.apply(waterLilyMat, windUniforms, {
      bendScale: 0.14,
      flutterAmp: 0.025,
      isCardFoliage: true,
      enableParting: false,
      cacheKey: 'prehist_waterlily',
    });

    // 2. Giant Equisetum (Horsetails) — tall flexible swaying stalks with explorer/dino foliage parting!
    const equisetumMat = new THREE.MeshStandardMaterial({
      map: equisetumTex,
      vertexColors: true,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
      roughness: 0.85,
      metalness: 0.0,
    });
    FoliageWindShader.apply(equisetumMat, windUniforms, {
      bendScale: 0.14,
      flutterAmp: 0.045,
      isCardFoliage: true,
      enableParting: true,
      partingStrength: 1.2,
      cacheKey: 'prehist_equisetum',
    });

    // 3. Ground Ferns — lush riverbank carpets with explorer/dino foliage parting!
    const fernCardMat = new THREE.MeshStandardMaterial({
      map: fernTex,
      vertexColors: true,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
      roughness: 0.86,
      metalness: 0.0,
    });
    FoliageWindShader.apply(fernCardMat, windUniforms, {
      bendScale: 0.18,
      flutterAmp: 0.045,
      isCardFoliage: true,
      enableParting: true,
      partingStrength: 1.3,
      cacheKey: 'prehist_groundfern',
    });

    // 4. Tree Ferns (split trunk + radiating frond crown with parting)
    const treeFernTrunkMat = new THREE.MeshStandardMaterial({
      map: fibrousBarkTex,
      vertexColors: true,
      roughness: 0.95,
      metalness: 0.0,
    });
    FoliageWindShader.apply(treeFernTrunkMat, windUniforms, {
      bendScale: 0.042,
      flutterAmp: 0.0,
      enableParting: false,
      cacheKey: 'prehist_treefern_trunk',
    });

    const treeFernCrownMat = new THREE.MeshStandardMaterial({
      map: fernTex,
      vertexColors: true,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
      roughness: 0.84,
      metalness: 0.0,
    });
    FoliageWindShader.apply(treeFernCrownMat, windUniforms, {
      bendScale: 0.045,
      flutterAmp: 0.052,
      isCardFoliage: true,
      enableParting: true,
      partingStrength: 0.75,
      cacheKey: 'prehist_treefern_crown',
    });

    // 5. Buttressed Swamp Cypress (trunk + feathery canopy & moss)
    const swampCypressTrunkMat = new THREE.MeshStandardMaterial({
      map: cypressBarkTex,
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.0,
    });
    FoliageWindShader.apply(swampCypressTrunkMat, windUniforms, {
      bendScale: 0.024,
      flutterAmp: 0.0,
      enableParting: false,
      cacheKey: 'prehist_cypress_trunk',
    });

    const swampCypressCanopyMat = new THREE.MeshStandardMaterial({
      map: cypressLeafTex,
      vertexColors: true,
      roughness: 0.86,
      metalness: 0.0,
    });
    FoliageWindShader.apply(swampCypressCanopyMat, windUniforms, {
      bendScale: 0.024,
      flutterAmp: 0.055,
      enableParting: false,
      cacheKey: 'prehist_cypress_canopy',
    });

    // 6. Towering Metasequoia (Dawn Redwood)
    const metasequoiaTrunkMat = new THREE.MeshStandardMaterial({
      map: redwoodBarkTex,
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.0,
    });
    FoliageWindShader.apply(metasequoiaTrunkMat, windUniforms, {
      bendScale: 0.018,
      flutterAmp: 0.0,
      enableParting: false,
      cacheKey: 'prehist_meta_trunk',
    });

    const metasequoiaCanopyMat = new THREE.MeshStandardMaterial({
      map: redwoodLeafTex,
      vertexColors: true,
      roughness: 0.86,
      metalness: 0.0,
    });
    FoliageWindShader.apply(metasequoiaCanopyMat, windUniforms, {
      bendScale: 0.018,
      flutterAmp: 0.052,
      enableParting: false,
      cacheKey: 'prehist_meta_canopy',
    });

    // 7. Cycads & Williamsonia (diamond-scaled stubby trunk + spiky parting rosette)
    const cycadTrunkMat = new THREE.MeshStandardMaterial({
      map: cycadBarkTex,
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.0,
    });
    FoliageWindShader.apply(cycadTrunkMat, windUniforms, {
      bendScale: 0.02,
      flutterAmp: 0.0,
      enableParting: false,
      cacheKey: 'prehist_cycad_trunk',
    });

    const cycadCrownMat = new THREE.MeshStandardMaterial({
      map: cycadFrondTex,
      vertexColors: true,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
      roughness: 0.82,
      metalness: 0.0,
    });
    FoliageWindShader.apply(cycadCrownMat, windUniforms, {
      bendScale: 0.085,
      flutterAmp: 0.04,
      isCardFoliage: true,
      enableParting: true,
      partingStrength: 1.05,
      cacheKey: 'prehist_cycad_crown',
    });

    // 8. Ginkgo
    const ginkgoTrunkMat = new THREE.MeshStandardMaterial({
      map: ginkgoBarkTex,
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.0,
    });
    FoliageWindShader.apply(ginkgoTrunkMat, windUniforms, {
      bendScale: 0.028,
      flutterAmp: 0.0,
      enableParting: false,
      cacheKey: 'prehist_ginkgo_trunk',
    });

    const ginkgoCanopyMat = new THREE.MeshStandardMaterial({
      map: ginkgoLeafTex,
      vertexColors: true,
      roughness: 0.82,
      metalness: 0.0,
    });
    FoliageWindShader.apply(ginkgoCanopyMat, windUniforms, {
      bendScale: 0.028,
      flutterAmp: 0.062,
      enableParting: false,
      cacheKey: 'prehist_ginkgo_canopy',
    });

    // 9. Araucaria (Monkey-Puzzle Conifer)
    const araucariaTrunkMat = new THREE.MeshStandardMaterial({
      map: araucariaBarkTex,
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.0,
    });
    FoliageWindShader.apply(araucariaTrunkMat, windUniforms, {
      bendScale: 0.022,
      flutterAmp: 0.0,
      enableParting: false,
      cacheKey: 'prehist_araucaria_trunk',
    });

    const araucariaCanopyMat = new THREE.MeshStandardMaterial({
      map: araucariaLeafTex,
      vertexColors: true,
      roughness: 0.86,
      metalness: 0.0,
    });
    FoliageWindShader.apply(araucariaCanopyMat, windUniforms, {
      bendScale: 0.022,
      flutterAmp: 0.048,
      enableParting: false,
      cacheKey: 'prehist_araucaria_canopy',
    });

    // 10. Lifecycle & Topple Materials
    const woodPropMat = new THREE.MeshStandardMaterial({
      map: redwoodBarkTex,
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.0,
    });

    const saplingMat = new THREE.MeshStandardMaterial({
      map: redwoodLeafTex,
      vertexColors: true,
      roughness: 0.85,
      metalness: 0.0,
    });
    FoliageWindShader.apply(saplingMat, windUniforms, {
      bendScale: 0.06,
      flutterAmp: 0.04,
      enableParting: true,
      partingStrength: 0.7,
      cacheKey: 'prehist_sapling',
    });

    // 11. Alberta Geological & Paleo Prop Materials
    const rockGrainTex = this.createBarkTexture(199, ['#a6a49e', '#c0beb7', '#d8d6cf', '#8c8a84'], false);
    const bearpawShaleMat = new THREE.MeshStandardMaterial({
      map: rockGrainTex,
      vertexColors: true,
      roughness: 0.78,
      metalness: 0.12,
    });
    const horseshoeCoalMat = new THREE.MeshStandardMaterial({
      map: rockGrainTex,
      vertexColors: true,
      roughness: 0.82,
      metalness: 0.10,
    });
    const scollardSkeletonMat = new THREE.MeshStandardMaterial({
      map: rockGrainTex,
      vertexColors: true,
      roughness: 0.86,
      metalness: 0.04,
    });

    // 9B–9F. Australian Polar Podocarp, Winton Broadleaf Angiosperm, May 2025 Riverbank Blossoms, Clubmoss & Sphagnum Moss
    const podocarpBarkTex = this.createBarkTexture(151, ['#40362d', '#54473c', '#665749', '#4a3e34'], true);
    const podocarpLeafTex = this.createCanopyPixelTexture(163, ['#254b32', '#316040', '#3d744d', '#2b5539'], false);
    const angiospermBarkTex = this.createBarkTexture(173, ['#594e42', '#706354', '#857665', '#64584a'], false);
    const angiospermLeafTex = this.createAngiospermCanopyTexture();
    const blossomTex = this.createRiverbankBlossomTexture();
    const clubmossTex = this.createClubmossTexture();
    const sphagnumTex = this.createSphagnumMossTexture();

    const podocarpTrunkMat = new THREE.MeshStandardMaterial({
      map: podocarpBarkTex,
      vertexColors: true,
      roughness: 0.93,
      metalness: 0.0,
    });
    FoliageWindShader.apply(podocarpTrunkMat, windUniforms, {
      bendScale: 0.02,
      flutterAmp: 0.0,
      enableParting: false,
      cacheKey: 'prehist_podocarp_trunk',
    });

    const podocarpCanopyMat = new THREE.MeshStandardMaterial({
      map: podocarpLeafTex,
      vertexColors: true,
      roughness: 0.86,
      metalness: 0.0,
    });
    FoliageWindShader.apply(podocarpCanopyMat, windUniforms, {
      bendScale: 0.02,
      flutterAmp: 0.048,
      enableParting: false,
      cacheKey: 'prehist_podocarp_canopy',
    });

    const angiospermTreeTrunkMat = new THREE.MeshStandardMaterial({
      map: angiospermBarkTex,
      vertexColors: true,
      roughness: 0.91,
      metalness: 0.0,
    });
    FoliageWindShader.apply(angiospermTreeTrunkMat, windUniforms, {
      bendScale: 0.028,
      flutterAmp: 0.0,
      enableParting: false,
      cacheKey: 'prehist_angio_trunk',
    });

    const angiospermTreeCanopyMat = new THREE.MeshStandardMaterial({
      map: angiospermLeafTex,
      vertexColors: true,
      roughness: 0.82,
      metalness: 0.0,
    });
    FoliageWindShader.apply(angiospermTreeCanopyMat, windUniforms, {
      bendScale: 0.028,
      flutterAmp: 0.06,
      enableParting: false,
      cacheKey: 'prehist_angio_canopy',
    });

    const riverbankBlossomMat = new THREE.MeshStandardMaterial({
      map: blossomTex,
      vertexColors: true,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
      roughness: 0.82,
      metalness: 0.0,
    });
    FoliageWindShader.apply(riverbankBlossomMat, windUniforms, {
      bendScale: 0.16,
      flutterAmp: 0.04,
      isCardFoliage: true,
      enableParting: true,
      partingStrength: 1.15,
      cacheKey: 'prehist_blossom_understory',
    });

    const clubmossMat = new THREE.MeshStandardMaterial({
      map: clubmossTex,
      vertexColors: true,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
      roughness: 0.88,
      metalness: 0.0,
    });
    FoliageWindShader.apply(clubmossMat, windUniforms, {
      bendScale: 0.14,
      flutterAmp: 0.032,
      isCardFoliage: true,
      enableParting: true,
      partingStrength: 1.0,
      cacheKey: 'prehist_clubmoss',
    });

    const sphagnumMossMat = new THREE.MeshStandardMaterial({
      map: sphagnumTex,
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.0,
    });

    // 9G–9N. 8 Authentic Australian Cretaceous Taxa (130–90 Ma)
    const austroBarkTex = this.createBarkTexture(211, ['#4e2116', '#6d3020', '#873d29', '#3c180f'], true);
    const austroLeafTex = this.createCanopyPixelTexture(223, ['#2d5228', '#3d6833', '#4e7c3e', '#244220'], false);
    const lovelleaBarkTex = this.createBarkTexture(229, ['#5c5243', '#706452', '#82745f', '#4c4337'], false);
    const lovelleaLeafTex = this.createLovelleaFoliageTexture();
    const taeniopterisTex = this.createTaeniopterisRibbonTexture();
    const phyllopteroidesTex = this.createPhyllopteroidesTexture();
    const ginkgoAustralisLeafTex = this.createGinkgoAustralisCanopyTexture();
    const ginkgoScatterTex = this.createGinkgoLeafScatterTexture();
    const phyllothecaTex = this.createPhyllothecaTexture();
    const roebuckiaTex = this.createRoebuckiaTexture();
    const sphenopterisTex = this.createSphenopterisTexture();

    const austrosequoiaTrunkMat = new THREE.MeshStandardMaterial({
      map: austroBarkTex,
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.0,
    });
    FoliageWindShader.apply(austrosequoiaTrunkMat, windUniforms, {
      bendScale: 0.017,
      flutterAmp: 0.0,
      enableParting: false,
      cacheKey: 'prehist_austrosequoia_trunk',
    });

    const austrosequoiaCanopyMat = new THREE.MeshStandardMaterial({
      map: austroLeafTex,
      vertexColors: true,
      roughness: 0.84,
      metalness: 0.0,
    });
    FoliageWindShader.apply(austrosequoiaCanopyMat, windUniforms, {
      bendScale: 0.017,
      flutterAmp: 0.05,
      enableParting: false,
      cacheKey: 'prehist_austrosequoia_canopy',
    });

    const lovelleaTrunkMat = new THREE.MeshStandardMaterial({
      map: lovelleaBarkTex,
      vertexColors: true,
      roughness: 0.88,
      metalness: 0.0,
    });
    FoliageWindShader.apply(lovelleaTrunkMat, windUniforms, {
      bendScale: 0.032,
      flutterAmp: 0.0,
      enableParting: false,
      cacheKey: 'prehist_lovellea_trunk',
    });

    const lovelleaCanopyMat = new THREE.MeshStandardMaterial({
      map: lovelleaLeafTex,
      vertexColors: true,
      roughness: 0.52,
      metalness: 0.02,
    });
    FoliageWindShader.apply(lovelleaCanopyMat, windUniforms, {
      bendScale: 0.032,
      flutterAmp: 0.056,
      enableParting: false,
      cacheKey: 'prehist_lovellea_canopy',
    });

    const taeniopterisTrunkMat = new THREE.MeshStandardMaterial({
      map: cycadBarkTex,
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.0,
    });
    FoliageWindShader.apply(taeniopterisTrunkMat, windUniforms, {
      bendScale: 0.022,
      flutterAmp: 0.0,
      enableParting: false,
      cacheKey: 'prehist_taeniopteris_trunk',
    });

    const taeniopterisCrownMat = new THREE.MeshStandardMaterial({
      map: taeniopterisTex,
      vertexColors: true,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
      roughness: 0.52,
      metalness: 0.02,
    });
    FoliageWindShader.apply(taeniopterisCrownMat, windUniforms, {
      bendScale: 0.12,
      flutterAmp: 0.04,
      isCardFoliage: true,
      enableParting: true,
      partingStrength: 1.15,
      cacheKey: 'prehist_taeniopteris_crown',
    });

    const phyllopteroidesMat = new THREE.MeshStandardMaterial({
      map: phyllopteroidesTex,
      vertexColors: true,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
      roughness: 0.80,
      metalness: 0.0,
    });
    FoliageWindShader.apply(phyllopteroidesMat, windUniforms, {
      bendScale: 0.18,
      flutterAmp: 0.046,
      isCardFoliage: true,
      enableParting: true,
      partingStrength: 1.25,
      cacheKey: 'prehist_phyllopteroides',
    });

    const ginkgoAustralisTrunkMat = new THREE.MeshStandardMaterial({
      map: ginkgoBarkTex,
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.0,
    });
    FoliageWindShader.apply(ginkgoAustralisTrunkMat, windUniforms, {
      bendScale: 0.028,
      flutterAmp: 0.0,
      enableParting: false,
      cacheKey: 'prehist_ginkgo_aus_trunk',
    });

    const ginkgoAustralisCanopyMat = new THREE.MeshStandardMaterial({
      map: ginkgoAustralisLeafTex,
      vertexColors: true,
      roughness: 0.80,
      metalness: 0.0,
    });
    FoliageWindShader.apply(ginkgoAustralisCanopyMat, windUniforms, {
      bendScale: 0.028,
      flutterAmp: 0.062,
      enableParting: false,
      cacheKey: 'prehist_ginkgo_aus_canopy',
    });

    const ginkgoLeafScatterMat = new THREE.MeshStandardMaterial({
      map: ginkgoScatterTex,
      vertexColors: true,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
      roughness: 0.88,
      metalness: 0.0,
    });

    const phyllothecaMat = new THREE.MeshStandardMaterial({
      map: phyllothecaTex,
      vertexColors: true,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
      roughness: 0.84,
      metalness: 0.0,
    });
    FoliageWindShader.apply(phyllothecaMat, windUniforms, {
      bendScale: 0.15,
      flutterAmp: 0.044,
      isCardFoliage: true,
      enableParting: true,
      partingStrength: 1.2,
      cacheKey: 'prehist_phyllotheca',
    });

    const roebuckiaMat = new THREE.MeshStandardMaterial({
      map: roebuckiaTex,
      vertexColors: true,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
      roughness: 0.82,
      metalness: 0.0,
    });
    FoliageWindShader.apply(roebuckiaMat, windUniforms, {
      bendScale: 0.16,
      flutterAmp: 0.048,
      isCardFoliage: true,
      enableParting: true,
      partingStrength: 1.15,
      cacheKey: 'prehist_roebuckia',
    });

    const sphenopterisMat = new THREE.MeshStandardMaterial({
      map: sphenopterisTex,
      vertexColors: true,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
      roughness: 0.84,
      metalness: 0.0,
    });
    FoliageWindShader.apply(sphenopterisMat, windUniforms, {
      bendScale: 0.18,
      flutterAmp: 0.04,
      isCardFoliage: true,
      enableParting: true,
      partingStrength: 1.25,
      cacheKey: 'prehist_sphenopteris',
    });

    // 9O–9Q. Triassic Hawkesbury Flora (Dicroidium, Cylomeia, Ginkgo digitata)
    const dicroidiumTex = this.createDicroidiumTexture();
    const cylomeiaTex = this.createCylomeiaTexture();
    const ginkgoDigitataLeafTex = this.createGinkgoDigitataCanopyTexture();

    const dicroidiumMat = new THREE.MeshStandardMaterial({
      map: dicroidiumTex,
      vertexColors: true,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
      roughness: 0.82,
      metalness: 0.0,
    });
    FoliageWindShader.apply(dicroidiumMat, windUniforms, {
      bendScale: 0.16,
      flutterAmp: 0.046,
      isCardFoliage: true,
      enableParting: true,
      partingStrength: 1.2,
      cacheKey: 'prehist_dicroidium',
    });

    const cylomeiaMat = new THREE.MeshStandardMaterial({
      map: cylomeiaTex,
      vertexColors: true,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
      roughness: 0.84,
      metalness: 0.0,
    });
    FoliageWindShader.apply(cylomeiaMat, windUniforms, {
      bendScale: 0.18,
      flutterAmp: 0.042,
      isCardFoliage: true,
      enableParting: true,
      partingStrength: 1.15,
      cacheKey: 'prehist_cylomeia',
    });

    const ginkgoDigitataTrunkMat = new THREE.MeshStandardMaterial({
      map: ginkgoBarkTex,
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.0,
    });
    FoliageWindShader.apply(ginkgoDigitataTrunkMat, windUniforms, {
      bendScale: 0.026,
      flutterAmp: 0.0,
      enableParting: false,
      cacheKey: 'prehist_ginkgo_dig_trunk',
    });

    const ginkgoDigitataCanopyMat = new THREE.MeshStandardMaterial({
      map: ginkgoDigitataLeafTex,
      vertexColors: true,
      roughness: 0.80,
      metalness: 0.0,
    });
    FoliageWindShader.apply(ginkgoDigitataCanopyMat, windUniforms, {
      bendScale: 0.026,
      flutterAmp: 0.06,
      enableParting: false,
      cacheKey: 'prehist_ginkgo_dig_canopy',
    });

    // 9R–9T. Canadian Corridor Discoveries (Pinus mundayi, Gunflint Stromatolites, Silurian Reef)
    const pinusMundayiTrunkMat = new THREE.MeshStandardMaterial({
      map: austroBarkTex,
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.02,
    });
    FoliageWindShader.apply(pinusMundayiTrunkMat, windUniforms, {
      bendScale: 0.024,
      flutterAmp: 0.0,
      enableParting: false,
      cacheKey: 'prehist_pinus_mundayi_trunk',
    });

    const pinusMundayiCanopyMat = new THREE.MeshStandardMaterial({
      map: austroLeafTex,
      vertexColors: true,
      roughness: 0.82,
      metalness: 0.0,
    });
    FoliageWindShader.apply(pinusMundayiCanopyMat, windUniforms, {
      bendScale: 0.024,
      flutterAmp: 0.055,
      enableParting: false,
      cacheKey: 'prehist_pinus_mundayi_canopy',
    });

    const gunflintStromatoliteMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.84,
      metalness: 0.14,
    });

    const silurianReefMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.78,
      metalness: 0.04,
    });
    FoliageWindShader.apply(silurianReefMat, windUniforms, {
      bendScale: 0.08,
      flutterAmp: 0.028,
      enableParting: false,
      cacheKey: 'prehist_silurian_reef',
    });

    this.cache = {
      waterLilyGeo: this.buildWaterLilyGeo(),
      waterLilyMat,
      equisetumGeo: this.buildEquisetumGeo(),
      equisetumMat,
      groundFernGeo: this.buildGroundFernGeo(),
      fernCardMat,
      treeFernTrunkGeo: this.buildTreeFernTrunkGeo(),
      treeFernCrownGeo: this.buildTreeFernCrownGeo(),
      treeFernTrunkMat,
      treeFernCrownMat,
      swampCypressTrunkGeo: this.buildSwampCypressTrunkGeo(),
      swampCypressCanopyGeo: this.buildSwampCypressCanopyGeo(),
      swampCypressTrunkMat,
      swampCypressCanopyMat,
      metasequoiaTrunkGeo: this.buildMetasequoiaTrunkGeo(),
      metasequoiaCanopyGeo: this.buildMetasequoiaCanopyGeo(),
      metasequoiaTrunkMat,
      metasequoiaCanopyMat,
      cycadTrunkGeo: this.buildCycadTrunkGeo(),
      cycadCrownGeo: this.buildCycadCrownGeo(),
      cycadTrunkMat,
      cycadCrownMat,
      ginkgoTrunkGeo: this.buildGinkgoTrunkGeo(),
      ginkgoCanopyGeo: this.buildGinkgoCanopyGeo(),
      ginkgoTrunkMat,
      ginkgoCanopyMat,
      araucariaTrunkGeo: this.buildAraucariaTrunkGeo(),
      araucariaCanopyGeo: this.buildAraucariaCanopyGeo(),
      araucariaTrunkMat,
      araucariaCanopyMat,
      podocarpTrunkGeo: this.buildPodocarpTrunkGeo(),
      podocarpCanopyGeo: this.buildPodocarpCanopyGeo(),
      podocarpTrunkMat,
      podocarpCanopyMat,
      angiospermTreeTrunkGeo: this.buildAngiospermTreeTrunkGeo(),
      angiospermTreeCanopyGeo: this.buildAngiospermTreeCanopyGeo(),
      angiospermTreeTrunkMat,
      angiospermTreeCanopyMat,
      riverbankBlossomGeo: this.buildRiverbankBlossomGeo(),
      riverbankBlossomMat,
      clubmossGeo: this.buildClubmossGeo(),
      clubmossMat,
      sphagnumMossGeo: this.buildSphagnumMossGeo(),
      sphagnumMossMat,
      austrosequoiaTrunkGeo: this.buildAustrosequoiaTrunkGeo(),
      austrosequoiaCanopyGeo: this.buildAustrosequoiaCanopyGeo(),
      austrosequoiaTrunkMat,
      austrosequoiaCanopyMat,
      lovelleaTrunkGeo: this.buildLovelleaTrunkGeo(),
      lovelleaCanopyGeo: this.buildLovelleaCanopyGeo(),
      lovelleaTrunkMat,
      lovelleaCanopyMat,
      taeniopterisTrunkGeo: this.buildTaeniopterisTrunkGeo(),
      taeniopterisCrownGeo: this.buildTaeniopterisCrownGeo(),
      taeniopterisTrunkMat,
      taeniopterisCrownMat,
      phyllopteroidesGeo: this.buildPhyllopteroidesGeo(),
      phyllopteroidesMat,
      ginkgoAustralisTrunkGeo: this.buildGinkgoAustralisTrunkGeo(),
      ginkgoAustralisCanopyGeo: this.buildGinkgoAustralisCanopyGeo(),
      ginkgoAustralisTrunkMat,
      ginkgoAustralisCanopyMat,
      ginkgoLeafScatterGeo: this.buildGinkgoLeafScatterGeo(),
      ginkgoLeafScatterMat,
      phyllothecaGeo: this.buildPhyllothecaGeo(),
      phyllothecaMat,
      roebuckiaGeo: this.buildRoebuckiaGeo(),
      roebuckiaMat,
      sphenopterisGeo: this.buildSphenopterisGeo(),
      sphenopterisMat,
      dicroidiumGeo: this.buildDicroidiumGeo(),
      dicroidiumMat,
      cylomeiaGeo: this.buildCylomeiaGeo(),
      cylomeiaMat,
      ginkgoDigitataTrunkGeo: this.buildGinkgoDigitataTrunkGeo(),
      ginkgoDigitataCanopyGeo: this.buildGinkgoDigitataCanopyGeo(),
      ginkgoDigitataTrunkMat,
      ginkgoDigitataCanopyMat,
      pinusMundayiTrunkGeo: this.buildPinusMundayiTrunkGeo(),
      pinusMundayiCanopyGeo: this.buildPinusMundayiCanopyGeo(),
      pinusMundayiTrunkMat,
      pinusMundayiCanopyMat,
      gunflintStromatoliteGeo: this.buildGunflintStromatoliteGeo(),
      gunflintStromatoliteMat,
      silurianReefGeo: this.buildSilurianReefGeo(),
      silurianReefMat,
      brokenStumpGeo: this.buildBrokenStumpGeo(),
      fallenLogGeo: this.buildFallenLogGeo(),
      saplingGeo: this.buildSaplingGeo(),
      woodPropMat,
      saplingMat,
      bearpawAmmoniteRockGeo: this.buildBearpawAmmoniteRockGeo(),
      bearpawShaleMat,
      horseshoeCoalBedGeo: this.buildHorseshoeCoalBedGeo(),
      horseshoeCoalMat,
      scollardDinoSkeletonGeo: this.buildScollardDinoSkeletonGeo(),
      scollardSkeletonMat,
    };

    return this.cache;
  }

  /**
   * Builds a non-pooled THREE.Group preview for the [G] Compendium Flora tab
   * using shared geometries & materials (never dispose shared bundle meshes on preview unmount!).
   */
  public static createPreviewPlantGroup(kind: string): THREE.Group {
    const dummyWind: FoliageWindUniforms = {
      uTime: { value: 0 },
      uWindDir: { value: new THREE.Vector2(1, 0) },
      uWindSpeed: { value: 0 },
    };
    const b = this.getBundle(dummyWind);
    const group = new THREE.Group();
    const addMesh = (geo: THREE.BufferGeometry, mat: THREE.Material, castShadow: boolean) => {
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = castShadow;
      m.receiveShadow = true;
      group.add(m);
    };

    switch (kind) {
      case 'austrosequoia':
        addMesh(b.austrosequoiaTrunkGeo, b.austrosequoiaTrunkMat, true);
        addMesh(b.austrosequoiaCanopyGeo, b.austrosequoiaCanopyMat, true);
        break;
      case 'lovellea':
        addMesh(b.lovelleaTrunkGeo, b.lovelleaTrunkMat, true);
        addMesh(b.lovelleaCanopyGeo, b.lovelleaCanopyMat, true);
        break;
      case 'taeniopteris':
        addMesh(b.taeniopterisTrunkGeo, b.taeniopterisTrunkMat, false);
        addMesh(b.taeniopterisCrownGeo, b.taeniopterisCrownMat, false);
        break;
      case 'phyllopteroides':
        addMesh(b.phyllopteroidesGeo, b.phyllopteroidesMat, false);
        break;
      case 'ginkgo_australis':
        addMesh(b.ginkgoAustralisTrunkGeo, b.ginkgoAustralisTrunkMat, true);
        addMesh(b.ginkgoAustralisCanopyGeo, b.ginkgoAustralisCanopyMat, true);
        addMesh(b.ginkgoLeafScatterGeo, b.ginkgoLeafScatterMat, false);
        break;
      case 'phyllotheca':
        addMesh(b.phyllothecaGeo, b.phyllothecaMat, false);
        break;
      case 'roebuckia':
        addMesh(b.roebuckiaGeo, b.roebuckiaMat, false);
        break;
      case 'dicroidium':
        addMesh(b.dicroidiumGeo, b.dicroidiumMat, false);
        break;
      case 'cylomeia':
        addMesh(b.cylomeiaGeo, b.cylomeiaMat, false);
        break;
      case 'ginkgo_digitata':
        addMesh(b.ginkgoDigitataTrunkGeo, b.ginkgoDigitataTrunkMat, true);
        addMesh(b.ginkgoDigitataCanopyGeo, b.ginkgoDigitataCanopyMat, true);
        break;
      case 'pinus_mundayi':
        addMesh(b.pinusMundayiTrunkGeo, b.pinusMundayiTrunkMat, true);
        addMesh(b.pinusMundayiCanopyGeo, b.pinusMundayiCanopyMat, true);
        break;
      case 'gunflint_stromatolite':
        addMesh(b.gunflintStromatoliteGeo, b.gunflintStromatoliteMat, false);
        break;
      case 'silurian_horn_coral_crinoid':
        addMesh(b.silurianReefGeo, b.silurianReefMat, false);
        break;
      case 'ephedra':
      case 'welwitschiophyllum':
      case 'saguaro_cactus':
      case 'organ_pipe_cactus':
      case 'prickly_pear':
      case 'yucca':
      case 'joshua_tree':
      case 'desert_bloodwood':
      case 'date_palm':
      case 'saxaul':
      case 'leefructus_mirus':
      case 'archaeanthus_linnenbergeri':
      case 'montsechia_vidalii':
        return this.buildDesertPreviewGroup(kind);
      case 'sphenopteris':
      default:
        addMesh(b.sphenopterisGeo, b.sphenopterisMat, false);
        break;
    }
    return group;
  }

  private static desertPreviewGeos: Map<string, Array<{ geo: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial }>> = new Map();

  private static buildDesertPreviewGroup(kind: string): THREE.Group {
    let parts = this.desertPreviewGeos.get(kind);
    if (!parts) {
      parts = [];
      const addBox = (
        w: number,
        h: number,
        d: number,
        x: number,
        y: number,
        z: number,
        colorHex: number,
        rx = 0,
        rz = 0,
        roughness = 0.86
      ) => {
        const geo = new THREE.BoxGeometry(w, h, d);
        if (rx !== 0) geo.rotateX(rx);
        if (rz !== 0) geo.rotateZ(rz);
        geo.translate(x, y, z);
        const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness, metalness: 0.02 });
        parts!.push({ geo, mat });
      };

      switch (kind) {
        case 'ephedra':
          for (let i = 0; i < 6; i++) {
            const ang = (i / 6) * Math.PI * 2;
            const tx = Math.cos(ang) * 0.16;
            const tz = Math.sin(ang) * 0.16;
            addBox(0.08, 0.95, 0.08, tx, 0.45, tz, 0x6c8e42, Math.sin(ang) * 0.22, -Math.cos(ang) * 0.22);
            addBox(0.11, 0.12, 0.11, tx * 1.4, 0.9, tz * 1.4, 0xd4a43b);
          }
          addBox(0.45, 0.22, 0.45, 0, 0.1, 0, 0x5c4a32);
          break;
        case 'welwitschiophyllum':
          addBox(0.55, 0.28, 0.55, 0, 0.14, 0, 0x685038);
          addBox(1.85, 0.07, 0.42, -0.82, 0.14, 0.14, 0x6f8c4c, 0.08, 0.12);
          addBox(1.85, 0.07, 0.42, 0.82, 0.14, -0.14, 0x7a9654, -0.08, -0.12);
          addBox(1.4, 0.06, 0.28, -1.15, 0.08, -0.18, 0x8b7e4a, 0, 0.18);
          addBox(1.4, 0.06, 0.28, 1.15, 0.08, 0.18, 0x8b7e4a, 0, -0.18);
          break;
        case 'saguaro_cactus':
          addBox(0.62, 5.2, 0.62, 0, 2.6, 0, 0x3b8648, 0, 0, 0.78);
          addBox(0.95, 0.44, 0.44, 0.55, 2.3, 0, 0x439150, 0, 0, 0.78);
          addBox(0.44, 1.85, 0.44, 0.92, 3.15, 0, 0x439150, 0, 0, 0.78);
          addBox(0.85, 0.42, 0.42, -0.5, 2.85, 0, 0x439150, 0, 0, 0.78);
          addBox(0.42, 1.5, 0.42, -0.85, 3.55, 0, 0x439150, 0, 0, 0.78);
          addBox(0.28, 0.22, 0.28, 0, 5.26, 0, 0xd94858, 0, 0, 0.65);
          break;
        case 'organ_pipe_cactus':
          addBox(0.32, 3.2, 0.32, 0, 1.6, 0, 0x448e4f, 0, 0, 0.78);
          addBox(0.28, 2.75, 0.28, 0.42, 1.35, 0.14, 0x4d9b56, 0, -0.1);
          addBox(0.28, 2.55, 0.28, -0.4, 1.25, -0.12, 0x4d9b56, 0, 0.1);
          addBox(0.26, 2.25, 0.26, 0.16, 1.1, -0.38, 0x3e8448, 0.1, 0);
          addBox(0.26, 2.4, 0.26, -0.18, 1.18, 0.36, 0x3e8448, -0.1, 0);
          addBox(0.2, 0.16, 0.2, 0, 3.24, 0, 0xe05252);
          break;
        case 'prickly_pear':
          addBox(0.48, 0.56, 0.16, 0, 0.28, 0, 0x4c9452, 0, 0, 0.8);
          addBox(0.46, 0.54, 0.15, -0.38, 0.68, 0.08, 0x55a15a, 0, 0.35);
          addBox(0.46, 0.54, 0.15, 0.38, 0.72, -0.06, 0x55a15a, 0, -0.32);
          addBox(0.42, 0.48, 0.14, 0.06, 1.02, 0.18, 0x5ca862, 0.15, 0.1);
          addBox(0.18, 0.18, 0.16, -0.42, 0.98, 0.08, 0xd94858);
          addBox(0.18, 0.18, 0.16, 0.42, 1.02, -0.06, 0xe6843c);
          break;
        case 'yucca':
          addBox(0.34, 0.55, 0.34, 0, 0.28, 0, 0x5e4933);
          for (let i = 0; i < 8; i++) {
            const ang = (i / 8) * Math.PI * 2;
            addBox(0.16, 0.95, 0.1, Math.cos(ang) * 0.34, 0.62, Math.sin(ang) * 0.34, 0x568d5e, Math.sin(ang) * 0.55, -Math.cos(ang) * 0.55);
          }
          addBox(0.1, 1.4, 0.1, 0, 1.15, 0, 0x8b7c4f);
          addBox(0.28, 0.62, 0.28, 0, 1.92, 0, 0xf2ebd4);
          break;
        case 'joshua_tree':
          addBox(0.56, 2.7, 0.56, 0, 1.35, 0, 0x5f4631, 0, 0, 0.94);
          addBox(0.36, 1.85, 0.36, 0.55, 3.15, 0.1, 0x674c35, 0, -0.42, 0.94);
          addBox(0.36, 1.65, 0.36, -0.52, 3.0, -0.1, 0x674c35, 0, 0.42, 0.94);
          addBox(1.15, 0.95, 1.15, 0.92, 3.95, 0.14, 0x5c8541);
          addBox(1.05, 0.88, 1.05, -0.88, 3.72, -0.14, 0x648e46);
          addBox(0.95, 0.85, 0.95, 0, 3.45, 0.28, 0x5c8541);
          break;
        case 'desert_bloodwood':
          addBox(0.68, 3.4, 0.68, 0, 1.7, 0, 0x746254, 0, 0, 0.92);
          addBox(0.22, 0.72, 0.16, 0.28, 1.65, 0.2, 0xa82822, 0, 0, 0.45);
          addBox(0.42, 2.0, 0.42, 0.65, 3.6, 0.2, 0x746254, 0, -0.38);
          addBox(0.4, 1.8, 0.4, -0.6, 3.4, -0.2, 0x746254, 0, 0.36);
          addBox(2.9, 1.5, 2.7, 0.2, 4.9, 0.05, 0x5f7d42);
          addBox(2.2, 1.25, 2.1, -0.75, 4.35, -0.25, 0x6a8a4a);
          break;
        case 'date_palm':
          addBox(0.54, 6.2, 0.54, 0, 3.1, 0, 0x7b5638, 0, 0, 0.9);
          for (let i = 0; i < 6; i++) {
            const ang = (i / 6) * Math.PI * 2;
            addBox(0.55, 0.14, 2.35, Math.sin(ang) * 1.1, 6.25, Math.cos(ang) * 1.1, 0x48883e, (i % 2 === 0 ? 0.24 : 0.18) * (Math.cos(ang) >= 0 ? 1 : -1));
          }
          addBox(1.8, 0.48, 1.8, 0, 6.35, 0, 0x529446);
          addBox(0.32, 0.42, 0.32, 0.42, 5.78, 0, 0xd49428);
          addBox(0.32, 0.42, 0.32, -0.42, 5.78, 0.12, 0xd49428);
          break;
        case 'leefructus_mirus':
          addBox(0.05, 0.28, 0.05, 0, 0.14, 0, 0x3b6e35);
          addBox(0.04, 0.2, 0.04, 0.08, 0.11, 0.05, 0x437a3b, 0.15, -0.35);
          addBox(0.04, 0.2, 0.04, -0.08, 0.11, -0.04, 0x437a3b, -0.15, 0.35);
          for (let i = 0; i < 5; i++) {
            const ang = (i / 5) * Math.PI * 2;
            addBox(0.11, 0.025, 0.07, Math.cos(ang) * 0.1, 0.06, Math.sin(ang) * 0.1, 0x4c8c3e, 0, ang);
            addBox(0.07, 0.025, 0.05, Math.cos(ang) * 0.055, 0.295, Math.sin(ang) * 0.055, 0xf2b830, 0.2, ang);
          }
          addBox(0.06, 0.04, 0.06, 0, 0.285, 0, 0xc77d14);
          break;
        case 'archaeanthus_linnenbergeri':
          addBox(0.14, 0.85, 0.14, 0, 0.42, 0, 0x6b533b, 0, 0, 0.9);
          addBox(0.1, 0.58, 0.1, 0.24, 0.82, 0.1, 0x735b42, 0.15, -0.42);
          addBox(0.1, 0.55, 0.1, -0.22, 0.78, -0.08, 0x735b42, -0.15, 0.42);
          addBox(0.32, 0.07, 0.18, 0.28, 0.92, 0.18, 0x3b6e3c, 0.1, -0.2);
          addBox(0.32, 0.07, 0.18, -0.28, 0.88, -0.14, 0x457c46, -0.1, 0.2);
          addBox(0.16, 0.24, 0.16, 0, 1.02, 0, 0xf2e4c2, 0, 0, 0.65);
          addBox(0.14, 0.2, 0.14, 0.28, 1.08, 0.14, 0xead8b0, 0.15, -0.2, 0.65);
          addBox(0.1, 0.18, 0.1, -0.24, 1.04, -0.1, 0x7fa048, 0, 0.15, 0.78);
          break;
        case 'montsechia_vidalii':
          for (let i = 0; i < 6; i++) {
            const ang = (i / 6) * Math.PI * 2;
            const px = Math.cos(ang) * 0.09;
            const pz = Math.sin(ang) * 0.09;
            addBox(0.035, 0.34, 0.035, px, 0.17, pz, 0x5c8549, Math.sin(ang) * 0.28, -Math.cos(ang) * 0.28);
            addBox(0.06, 0.04, 0.06, px * 1.45, 0.28, pz * 1.45, 0xa8c26d);
          }
          addBox(0.14, 0.06, 0.14, 0, 0.03, 0, 0x4b5c3e);
          break;
        case 'saxaul':
        default:
          addBox(0.38, 1.65, 0.38, 0, 0.82, 0, 0x9b9286, 0, 0.08, 0.92);
          addBox(0.28, 1.35, 0.28, 0.45, 1.85, 0.15, 0x8e867b, 0, -0.45);
          addBox(0.28, 1.25, 0.28, -0.42, 1.75, -0.15, 0x8e867b, 0, 0.45);
          addBox(1.65, 0.95, 1.55, 0.35, 2.45, 0.1, 0x6f8c5c);
          addBox(1.4, 0.82, 1.35, -0.45, 2.25, -0.15, 0x7b9866);
          break;
      }
      this.desertPreviewGeos.set(kind, parts);
    }

    const group = new THREE.Group();
    for (const part of parts) {
      const m = new THREE.Mesh(part.geo, part.mat);
      m.castShadow = false;
      m.receiveShadow = true;
      group.add(m);
    }
    return group;
  }

  public static dispose(): void {
    if (!this.cache) return;
    const b = this.cache;
    b.waterLilyGeo.dispose();
    b.waterLilyMat.dispose();
    b.equisetumGeo.dispose();
    b.equisetumMat.dispose();
    b.groundFernGeo.dispose();
    b.fernCardMat.dispose();
    b.treeFernTrunkGeo.dispose();
    b.treeFernCrownGeo.dispose();
    b.treeFernTrunkMat.dispose();
    b.treeFernCrownMat.dispose();
    b.swampCypressTrunkGeo.dispose();
    b.swampCypressCanopyGeo.dispose();
    b.swampCypressTrunkMat.dispose();
    b.swampCypressCanopyMat.dispose();
    b.metasequoiaTrunkGeo.dispose();
    b.metasequoiaCanopyGeo.dispose();
    b.metasequoiaTrunkMat.dispose();
    b.metasequoiaCanopyMat.dispose();
    b.cycadTrunkGeo.dispose();
    b.cycadCrownGeo.dispose();
    b.cycadTrunkMat.dispose();
    b.cycadCrownMat.dispose();
    b.ginkgoTrunkGeo.dispose();
    b.ginkgoCanopyGeo.dispose();
    b.ginkgoTrunkMat.dispose();
    b.ginkgoCanopyMat.dispose();
    b.araucariaTrunkGeo.dispose();
    b.araucariaCanopyGeo.dispose();
    b.araucariaTrunkMat.dispose();
    b.araucariaCanopyMat.dispose();
    b.podocarpTrunkGeo.dispose();
    b.podocarpCanopyGeo.dispose();
    b.podocarpTrunkMat.dispose();
    b.podocarpCanopyMat.dispose();
    b.angiospermTreeTrunkGeo.dispose();
    b.angiospermTreeCanopyGeo.dispose();
    b.angiospermTreeTrunkMat.dispose();
    b.angiospermTreeCanopyMat.dispose();
    b.riverbankBlossomGeo.dispose();
    b.riverbankBlossomMat.dispose();
    b.clubmossGeo.dispose();
    b.clubmossMat.dispose();
    b.sphagnumMossGeo.dispose();
    b.sphagnumMossMat.dispose();
    b.austrosequoiaTrunkGeo.dispose();
    b.austrosequoiaCanopyGeo.dispose();
    b.austrosequoiaTrunkMat.dispose();
    b.austrosequoiaCanopyMat.dispose();
    b.lovelleaTrunkGeo.dispose();
    b.lovelleaCanopyGeo.dispose();
    b.lovelleaTrunkMat.dispose();
    b.lovelleaCanopyMat.dispose();
    b.taeniopterisTrunkGeo.dispose();
    b.taeniopterisCrownGeo.dispose();
    b.taeniopterisTrunkMat.dispose();
    b.taeniopterisCrownMat.dispose();
    b.phyllopteroidesGeo.dispose();
    b.phyllopteroidesMat.dispose();
    b.ginkgoAustralisTrunkGeo.dispose();
    b.ginkgoAustralisCanopyGeo.dispose();
    b.ginkgoAustralisTrunkMat.dispose();
    b.ginkgoAustralisCanopyMat.dispose();
    b.ginkgoLeafScatterGeo.dispose();
    b.ginkgoLeafScatterMat.dispose();
    b.phyllothecaGeo.dispose();
    b.phyllothecaMat.dispose();
    b.roebuckiaGeo.dispose();
    b.roebuckiaMat.dispose();
    b.sphenopterisGeo.dispose();
    b.sphenopterisMat.dispose();
    b.dicroidiumGeo.dispose();
    b.dicroidiumMat.dispose();
    b.cylomeiaGeo.dispose();
    b.cylomeiaMat.dispose();
    b.ginkgoDigitataTrunkGeo.dispose();
    b.ginkgoDigitataCanopyGeo.dispose();
    b.ginkgoDigitataTrunkMat.dispose();
    b.ginkgoDigitataCanopyMat.dispose();
    b.pinusMundayiTrunkGeo.dispose();
    b.pinusMundayiCanopyGeo.dispose();
    b.pinusMundayiTrunkMat.dispose();
    b.pinusMundayiCanopyMat.dispose();
    b.gunflintStromatoliteGeo.dispose();
    b.gunflintStromatoliteMat.dispose();
    b.silurianReefGeo.dispose();
    b.silurianReefMat.dispose();
    b.brokenStumpGeo.dispose();
    b.fallenLogGeo.dispose();
    b.saplingGeo.dispose();
    b.woodPropMat.dispose();
    b.saplingMat.dispose();
    b.bearpawAmmoniteRockGeo.dispose();
    b.bearpawShaleMat.dispose();
    b.horseshoeCoalBedGeo.dispose();
    b.horseshoeCoalMat.dispose();
    b.scollardDinoSkeletonGeo.dispose();
    b.scollardSkeletonMat.dispose();
    for (const tex of this.textures) tex.dispose();
    this.textures = [];
    this.cache = null;
  }
}
