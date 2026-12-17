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

export interface PrehistoricFloraModelsBundle {
  // 1. Umbrella Araucaria (Hoop / Bunya-Style Conifer — flat widely-spaced horizontal umbrella tiers, NOT a pine cone!)
  umbrellaAraucariaTrunkGeo: THREE.BufferGeometry;
  umbrellaAraucariaCanopyGeo: THREE.BufferGeometry;
  umbrellaAraucariaTrunkMat: THREE.MeshStandardMaterial;
  umbrellaAraucariaCanopyMat: THREE.MeshStandardMaterial;

  // 2. Austrosequoia wintonensis (Winton Redwood · QLD — fluted cinnamon-bark trunk + lofty feathery dark-emerald tiers)
  austrosequoiaTrunkGeo: THREE.BufferGeometry;
  austrosequoiaCanopyGeo: THREE.BufferGeometry;
  austrosequoiaTrunkMat: THREE.MeshStandardMaterial;
  austrosequoiaCanopyMat: THREE.MeshStandardMaterial;

  // 3. Ginkgo wintonensis (Fan-Leaf Tree — pale-barked forked trunk + bright golden-lime & chartreuse fan-leaf clusters)
  ginkgoWintonTrunkGeo: THREE.BufferGeometry;
  ginkgoWintonCanopyGeo: THREE.BufferGeometry;
  ginkgoWintonTrunkMat: THREE.MeshStandardMaterial;
  ginkgoWintonCanopyMat: THREE.MeshStandardMaterial;

  // 4. Lovellea wintonensis (Early Flowering Laurel Tree & Shrub — dark-green broadleaf dotted with cream-white & rose pixel blossoms)
  lovelleaTrunkGeo: THREE.BufferGeometry;
  lovelleaCanopyGeo: THREE.BufferGeometry;
  lovelleaTrunkMat: THREE.MeshStandardMaterial;
  lovelleaCanopyMat: THREE.MeshStandardMaterial;

  // 5. Nothofagus (Early Southern Beech · Tasmania & Zealandia — gnarled mossy trunk + wide layered emerald-olive shelves)
  nothofagusTrunkGeo: THREE.BufferGeometry;
  nothofagusCanopyGeo: THREE.BufferGeometry;
  nothofagusTrunkMat: THREE.MeshStandardMaterial;
  nothofagusCanopyMat: THREE.MeshStandardMaterial;

  // 6. Elatocladus / Southern Podocarp (Open-tiered Gondwanan polar conifer, NOT a solid Christmas pyramid)
  elatocladusTrunkGeo: THREE.BufferGeometry;
  elatocladusCanopyGeo: THREE.BufferGeometry;
  elatocladusTrunkMat: THREE.MeshStandardMaterial;
  elatocladusCanopyMat: THREE.MeshStandardMaterial;

  // 7. Araucarioxylon (Triassic Petrified-Forest Conifer — tall straight rusty-ochre column + high flat bough shelves)
  araucarioxylonTrunkGeo: THREE.BufferGeometry;
  araucarioxylonCanopyGeo: THREE.BufferGeometry;
  araucarioxylonTrunkMat: THREE.MeshStandardMaterial;
  araucarioxylonCanopyMat: THREE.MeshStandardMaterial;

  // 8. Fayum Mangrove (37 Ma Eocene — arched stilt prop-roots in tidal water + glossy dark-green mangrove dome)
  mangroveTrunkGeo: THREE.BufferGeometry;
  mangroveCanopyGeo: THREE.BufferGeometry;
  mangroveTrunkMat: THREE.MeshStandardMaterial;
  mangroveCanopyMat: THREE.MeshStandardMaterial;

  // 9. Modern Costa Rica Tropical Palm & Giant Buttressed Ceiba (0 Ma Sanctuary)
  tropicalPalmTrunkGeo: THREE.BufferGeometry;
  tropicalPalmCrownGeo: THREE.BufferGeometry;
  tropicalPalmTrunkMat: THREE.MeshStandardMaterial;
  tropicalPalmCrownMat: THREE.MeshStandardMaterial;

  ceibaTrunkGeo: THREE.BufferGeometry;
  ceibaCanopyGeo: THREE.BufferGeometry;
  ceibaTrunkMat: THREE.MeshStandardMaterial;
  ceibaCanopyMat: THREE.MeshStandardMaterial;

  // 10. Miocene Savanna Woodland Tree & True Savanna Grass Tufts (ONLY from Miocene ~16 Ma onward!)
  savannaTreeTrunkGeo: THREE.BufferGeometry;
  savannaTreeCanopyGeo: THREE.BufferGeometry;
  savannaTreeTrunkMat: THREE.MeshStandardMaterial;
  savannaTreeCanopyMat: THREE.MeshStandardMaterial;

  savannaGrassGeo: THREE.BufferGeometry;
  savannaGrassMat: THREE.MeshStandardMaterial;

  // 11. Strict BoxGeometry Prehistoric Ground Cover (Replaces bare ground & grass lawns!)
  // Radiating Fern Frond Cuboids (Phyllopteroides / Cladophlebis / Roebuckia)
  boxGroundFernGeo: THREE.BufferGeometry;
  boxGroundFernMat: THREE.MeshStandardMaterial;

  // Tree Fern (Tempskya / Dicksonia — fibrous trunk + arching BoxGeometry pinnae frond crown)
  boxTreeFernTrunkGeo: THREE.BufferGeometry;
  boxTreeFernCrownGeo: THREE.BufferGeometry;
  boxTreeFernTrunkMat: THREE.MeshStandardMaterial;
  boxTreeFernCrownMat: THREE.MeshStandardMaterial;

  // Bennettitaleans / Cycadoids (Otozamites / Ptilophyllum — ringed stubby trunk + spreading BoxGeometry palm rosettes)
  bennettitaleanTrunkGeo: THREE.BufferGeometry;
  bennettitaleanCrownGeo: THREE.BufferGeometry;
  bennettitaleanTrunkMat: THREE.MeshStandardMaterial;
  bennettitaleanCrownMat: THREE.MeshStandardMaterial;

  // Horsetails (Equisetites — segmented bamboo-like hollow green BoxGeometry culms with dark joint rings & whorled bristles)
  boxEquisetitesGeo: THREE.BufferGeometry;
  boxEquisetitesMat: THREE.MeshStandardMaterial;

  // Mosses & Liverworts (Marchantites — low emerald/olive BoxGeometry ground mats on damp mudbars & polar soil)
  marchantitesMatGeo: THREE.BufferGeometry;
  marchantitesMat: THREE.MeshStandardMaterial;

  // Early Flowering Shrub (Lovellea / Riverbank Primitive Angiosperm Bush — dark-green leaf cuboids + cream/rose pixel blossoms)
  floweringShrubGeo: THREE.BufferGeometry;
  floweringShrubMat: THREE.MeshStandardMaterial;

  // Lycophyte Clubmoss Tuft (strict BoxGeometry upright dichotomous shoots + spore cones)
  boxClubmossGeo: THREE.BufferGeometry;
  boxClubmossMat: THREE.MeshStandardMaterial;
}

/**
 * PrehistoricFloraModels.ts
 * Strict Blockbench THREE.BoxGeometry + NearestFilter pixel-art prehistoric flora library.
 * - ZERO generic pine cones, spheres, cylinders, or capsules.
 * - Distinct botanical silhouettes tailored to Permian, Triassic, Jurassic, Early-Late Cretaceous,
 *   Eocene, Miocene, Pleistocene, and Modern Costa Rica ecosystems.
 * - Split trunk + canopy geometries on all choppable/browseable trees so Axe chopping,
 *   herbivore stripping, and chunk-culled InstancedMesh rendering run cleanly at high FPS.
 */
export class PrehistoricFloraModels {
  private static cache: PrehistoricFloraModelsBundle | null = null;
  private static textures: THREE.Texture[] = [];

  private static hash2(x: number, y: number, seed: number): number {
    const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
    return n - Math.floor(n);
  }

  private static makePixelTexture(
    size: number,
    draw: (ctx: CanvasRenderingContext2D, s: number) => void,
    repeatWrap = true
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
    const posV = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const euler = new THREE.Euler();
    const scaleV = new THREE.Vector3(1, 1, 1);
    const mat4 = new THREE.Matrix4();

    for (let sIdx = 0; sIdx < specs.length; sIdx++) {
      const sp = specs[sIdx];
      const box = new THREE.BoxGeometry(sp.size[0], sp.size[1], sp.size[2]);
      posV.set(sp.pos[0], sp.pos[1], sp.pos[2]);
      euler.set(sp.rot?.[0] ?? 0, sp.rot?.[1] ?? 0, sp.rot?.[2] ?? 0);
      quat.setFromEuler(euler);
      mat4.compose(posV, quat, scaleV);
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

    let totalVerts = 0;
    for (let i = 0; i < geos.length; i++) totalVerts += geos[i].attributes.position.count;

    const pos = new Float32Array(totalVerts * 3);
    const norm = new Float32Array(totalVerts * 3);
    const uv = new Float32Array(totalVerts * 2);
    const color = new Float32Array(totalVerts * 3);
    const wind = new Float32Array(totalVerts * 2);

    let offset = 0;
    for (let i = 0; i < geos.length; i++) {
      const g = geos[i];
      if (!g.attributes.normal) g.computeVertexNormals();
      const count = g.attributes.position.count;
      pos.set(g.attributes.position.array, offset * 3);
      norm.set(g.attributes.normal.array, offset * 3);
      if (g.attributes.uv) uv.set(g.attributes.uv.array, offset * 2);
      if (g.attributes.color) color.set(g.attributes.color.array, offset * 3);
      if (g.attributes.aWindData) wind.set(g.attributes.aWindData.array, offset * 2);
      offset += count;
      g.dispose();
    }

    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    merged.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
    merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    merged.setAttribute('color', new THREE.BufferAttribute(color, 3));
    merged.setAttribute('aWindData', new THREE.BufferAttribute(wind, 2));
    merged.computeBoundingSphere();
    return merged;
  }

  // =========================================================================
  // CRISP NEAREST-FILTER PIXEL TEXTURES (Zero external assets)
  // =========================================================================
  private static createBarkTex(
    seed: number,
    palette: [string, string, string, string],
    style: 'fluted' | 'ringed' | 'scaly' | 'smooth_pale'
  ): THREE.CanvasTexture {
    return this.makePixelTexture(32, (ctx, s) => {
      for (let y = 0; y < s; y++) {
        for (let x = 0; x < s; x++) {
          const h = this.hash2(x, y, seed);
          let idx = 1;
          if (style === 'fluted') {
            const groove = Math.sin(x * 1.45 + seed);
            idx = groove < -0.42 ? 0 : groove > 0.45 && h > 0.35 ? 2 : h > 0.85 ? 3 : 1;
          } else if (style === 'ringed') {
            const isRing = y % 4 === 0;
            const d = ((x + y) % 5 === 0) && !isRing;
            idx = isRing ? 0 : d ? 3 : h > 0.65 ? 2 : 1;
          } else if (style === 'scaly') {
            const plate = (x + Math.floor(y / 3) * 2) % 6 === 0 || y % 3 === 0;
            idx = plate ? 0 : h > 0.72 ? 2 : h > 0.45 ? 3 : 1;
          } else {
            const lenticel = y % 7 === 0 && (x + Math.floor(y / 7) * 5) % 9 < 3;
            idx = lenticel ? 0 : h > 0.72 ? 2 : h < 0.2 ? 3 : 1;
          }
          ctx.fillStyle = palette[idx];
          ctx.fillRect(x, y, 1, 1);
        }
      }
    });
  }

  private static createFoliageTex(
    seed: number,
    palette: string[],
    blossoms?: { colors: string[]; density: number }
  ): THREE.CanvasTexture {
    return this.makePixelTexture(32, (ctx, s) => {
      for (let y = 0; y < s; y++) {
        for (let x = 0; x < s; x++) {
          const h = this.hash2(x, y, seed);
          const h2 = this.hash2(x * 2 + 3, y * 2 + 7, seed + 17);
          if (blossoms && h > 1.0 - blossoms.density) {
            const bIdx = Math.floor(h2 * blossoms.colors.length) % blossoms.colors.length;
            ctx.fillStyle = blossoms.colors[bIdx];
            ctx.fillRect(x, y, 1, 1);
            // Tiny 2-pixel blossom cluster accent
            if (h > 1.0 - blossoms.density * 0.45 && x + 1 < s) {
              ctx.fillStyle = '#fff9eb';
              ctx.fillRect(x + 1, y, 1, 1);
            }
          } else {
            // Subtle leaf-vein / scale dither pattern
            const cluster = ((x >> 1) + (y >> 1)) % 2 === 0;
            const idx = Math.floor((cluster ? h : 1 - h) * palette.length) % palette.length;
            ctx.fillStyle = palette[idx];
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
    });
  }

  private static createEquisetitesCulmTex(): THREE.CanvasTexture {
    return this.makePixelTexture(32, (ctx, s) => {
      for (let y = 0; y < s; y++) {
        const isJoint = y % 8 === 0 || y % 8 === 1;
        for (let x = 0; x < s; x++) {
          if (isJoint) {
            ctx.fillStyle = x % 2 === 0 ? '#233117' : '#354822';
          } else {
            const rib = x % 3 === 0;
            ctx.fillStyle = rib ? '#4f7a2c' : x % 3 === 1 ? '#6e9d40' : '#85b352';
          }
          ctx.fillRect(x, y, 1, 1);
        }
      }
    });
  }

  private static createFernCuboidTex(): THREE.CanvasTexture {
    return this.makePixelTexture(32, (ctx, s) => {
      for (let y = 0; y < s; y++) {
        for (let x = 0; x < s; x++) {
          const isRachis = x === 15 || x === 16;
          const isRib = y % 3 === 0;
          const h = this.hash2(x, y, 409);
          if (isRachis) ctx.fillStyle = '#3c5a22';
          else if (isRib) ctx.fillStyle = h > 0.5 ? '#79a843' : '#659436';
          else ctx.fillStyle = h > 0.68 ? '#57822e' : '#3d6322';
          ctx.fillRect(x, y, 1, 1);
        }
      }
    });
  }

  // =========================================================================
  // 1. UMBRELLA ARAUCARIA (Hoop / Bunya-Style Conifer — Tiered Horizontal Shelves!)
  //    Tall straight reddish-brown scaly trunk with WIDELY SPACED flat horizontal
  //    umbrella boughs (NO generic Christmas-tree pyramid!)
  // =========================================================================
  private static buildUmbrellaAraucariaTrunkGeo(): THREE.BufferGeometry {
    const parts: BoxPartSpec[] = [
      // Deep root flare (-1.4m embed)
      { size: [1.32, 2.5, 1.32], pos: [0, -0.25, 0], color: '#5c3b2c', bendScale: 0.0 },
      { size: [0.96, 3.8, 0.96], pos: [0, 2.75, 0], color: '#6c4432', bendScale: 0.12 },
      { size: [0.80, 4.0, 0.80], pos: [0, 6.55, 0], color: '#784c37', bendScale: 0.30 },
      { size: [0.64, 4.0, 0.64], pos: [0, 10.45, 0], color: '#80523c', bendScale: 0.52 },
      { size: [0.48, 3.4, 0.48], pos: [0, 14.0, 0], color: '#875740', bendScale: 0.76 },
    ];
    // 3 widely spaced whorls of straight horizontal radiating boughs (lower, mid, upper!)
    const whorls = [
      { y: 7.4, len: 3.9, count: 4, offset: 0.15, bs: 0.42 },
      { y: 11.1, len: 4.5, count: 5, offset: 0.65, bs: 0.64 },
      { y: 14.2, len: 3.7, count: 4, offset: 1.05, bs: 0.84 },
    ];
    for (const w of whorls) {
      for (let i = 0; i < w.count; i++) {
        const a = (i / w.count) * Math.PI * 2 + w.offset;
        const reach = w.len * 0.52;
        parts.push({
          size: [0.24, 0.24, w.len],
          pos: [Math.sin(a) * reach, w.y, Math.cos(a) * reach],
          rot: [-0.08, a, 0],
          color: '#6b4432',
          bendScale: w.bs,
        });
      }
    }
    return this.mergeBoxes(parts);
  }

  private static buildUmbrellaAraucariaCanopyGeo(): THREE.BufferGeometry {
    const parts: BoxPartSpec[] = [];
    // Flat horizontal tiered umbrella foliage shelves sitting cleanly at each bough whorl tip!
    const whorls = [
      { y: 7.75, dist: 3.45, padW: 2.35, padH: 0.52, padD: 2.05, count: 4, offset: 0.15, col: '#2f5330', bs: 0.48 },
      { y: 11.45, dist: 3.95, padW: 2.70, padH: 0.56, padD: 2.35, count: 5, offset: 0.65, col: '#3a6439', bs: 0.70 },
      { y: 14.55, dist: 3.25, padW: 2.45, padH: 0.54, padD: 2.15, count: 4, offset: 1.05, col: '#457342', bs: 0.88 },
    ];
    for (const w of whorls) {
      for (let i = 0; i < w.count; i++) {
        const a = (i / w.count) * Math.PI * 2 + w.offset;
        parts.push({
          size: [w.padW, w.padH, w.padD],
          pos: [Math.sin(a) * w.dist, w.y + (i % 2) * 0.16, Math.cos(a) * w.dist],
          rot: [0, a, 0],
          color: w.col,
          leafWeight: 1.0,
          bendScale: w.bs,
        });
        // Secondary upturned tuft at bough tip (classic Araucaria candelabrum silhouette!)
        parts.push({
          size: [w.padW * 0.62, 0.42, w.padD * 0.58],
          pos: [Math.sin(a) * (w.dist + 0.55), w.y + 0.34 + (i % 2) * 0.16, Math.cos(a) * (w.dist + 0.55)],
          rot: [0, a + 0.2, 0],
          color: '#4e7e49',
          leafWeight: 1.0,
          bendScale: w.bs + 0.05,
        });
      }
    }
    // Signature broad flat-topped Hoop/Bunya umbrella crown table!
    parts.push(
      { size: [5.6, 0.64, 5.4], pos: [0, 15.85, 0], rot: [0, 0.35, 0], color: '#457442', leafWeight: 1.0, bendScale: 0.96 },
      { size: [4.2, 0.54, 4.1], pos: [0, 16.42, 0], rot: [0, 0.82, 0], color: '#53864e', leafWeight: 1.0, bendScale: 1.02 }
    );
    return this.mergeBoxes(parts);
  }

  // =========================================================================
  // 2. AUSTROSEQUOIA WINTONENSIS (Winton Redwood · QLD)
  //    Tall fluted cinnamon-bark trunk with lofty feathery dark-emerald foliage tiers
  // =========================================================================
  private static buildAustrosequoiaTrunkGeo(): THREE.BufferGeometry {
    return this.mergeBoxes([
      // Deep fluted cinnamon buttress base (-1.45m embed)
      { size: [1.68, 2.6, 1.68], pos: [0, -0.25, 0], color: '#7a3c24', bendScale: 0.0 },
      { size: [0.55, 2.2, 2.15], pos: [0, 0.45, 0], rot: [0, 0.3, 0], color: '#88452a', bendScale: 0.0 },
      { size: [2.15, 2.2, 0.55], pos: [0, 0.45, 0], rot: [0, 0.3, 0], color: '#7f4027', bendScale: 0.0 },
      // Lofty column — clean lower bole lifting foliage high above floodplains!
      { size: [1.26, 4.2, 1.26], pos: [0, 3.0, 0], color: '#8f492d', bendScale: 0.14 },
      { size: [1.02, 4.4, 1.02], pos: [0, 7.1, 0], color: '#995032', bendScale: 0.32 },
      { size: [0.80, 4.2, 0.80], pos: [0, 11.2, 0], color: '#a15536', bendScale: 0.54 },
      { size: [0.58, 3.8, 0.58], pos: [0, 15.0, 0], color: '#a85a3a', bendScale: 0.78 },
      { size: [0.36, 2.6, 0.36], pos: [0, 17.8, 0], color: '#ad5e3e', bendScale: 0.96 },
    ]);
  }

  private static buildAustrosequoiaCanopyGeo(): THREE.BufferGeometry {
    const parts: BoxPartSpec[] = [];
    // Lofty feathery dark-emerald horizontal sprays starting HIGH up the cinnamon column (y = 8.4m..19.2m)
    const tiers = [
      { y: 8.6, reach: 2.35, w: 2.65, h: 0.58, d: 2.15, col: '#224c32', bs: 0.52 },
      { y: 11.0, reach: 2.65, w: 2.85, h: 0.62, d: 2.25, col: '#28593a', bs: 0.64 },
      { y: 13.3, reach: 2.30, w: 2.50, h: 0.58, d: 2.00, col: '#2f6542', bs: 0.76 },
      { y: 15.4, reach: 1.85, w: 2.10, h: 0.55, d: 1.75, col: '#37734b', bs: 0.88 },
      { y: 17.2, reach: 1.25, w: 1.65, h: 0.52, d: 1.45, col: '#408155', bs: 0.98 },
    ];
    tiers.forEach((t, ti) => {
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + ti * 0.58;
        parts.push({
          size: [t.w, t.h, t.d],
          pos: [Math.sin(a) * t.reach, t.y + (i % 2) * 0.28, Math.cos(a) * t.reach],
          rot: [0.06, a, -0.05],
          color: t.col,
          leafWeight: 1.0,
          bendScale: t.bs,
        });
      }
    });
    // Rounded feathery redwood crown tuft (not a sharp cone!)
    parts.push(
      { size: [2.4, 0.72, 2.3], pos: [0, 18.6, 0], rot: [0, 0.25, 0], color: '#45895b', leafWeight: 1.0, bendScale: 1.04 },
      { size: [1.5, 0.65, 1.5], pos: [0, 19.25, 0], rot: [0, 0.78, 0], color: '#509666', leafWeight: 1.0, bendScale: 1.10 }
    );
    return this.mergeBoxes(parts);
  }

  // =========================================================================
  // 3. GINKGO WINTONENSIS (Fan-Leaf Tree · QLD & VIC & Jurassic/Cretaceous)
  //    Pale-barked branching tree with bright golden-lime & chartreuse fan-leaf clusters
  // =========================================================================
  private static buildGinkgoWintonTrunkGeo(): THREE.BufferGeometry {
    return this.mergeBoxes([
      { size: [0.96, 2.2, 0.96], pos: [0, -0.30, 0], color: '#9c9588', bendScale: 0.0 },
      { size: [0.74, 2.7, 0.74], pos: [0, 2.0, 0], color: '#aaa294', bendScale: 0.18 },
      // Graceful pale-barked ascending Y-limbs
      { size: [0.46, 3.1, 0.46], pos: [0.74, 4.35, 0.30], rot: [0.16, 0.24, -0.36], color: '#b4ac9e', bendScale: 0.48 },
      { size: [0.44, 3.0, 0.44], pos: [-0.70, 4.45, -0.32], rot: [-0.18, -0.22, 0.34], color: '#aea698', bendScale: 0.50 },
      { size: [0.36, 2.5, 0.36], pos: [0.22, 4.95, -0.72], rot: [-0.32, 0.25, -0.10], color: '#bab2a4', bendScale: 0.62 },
      { size: [0.34, 2.3, 0.34], pos: [-0.26, 4.80, 0.68], rot: [0.30, -0.25, 0.12], color: '#b2aa9c', bendScale: 0.60 },
    ]);
  }

  private static buildGinkgoWintonCanopyGeo(): THREE.BufferGeometry {
    return this.mergeBoxes([
      // Airy tiered golden-lime & chartreuse fan-leaf clusters (distinct airy silhouette!)
      { size: [2.7, 1.05, 2.4], pos: [1.65, 5.75, 0.65], rot: [0.05, 0.28, -0.06], color: '#b8d63e', leafWeight: 1.0, bendScale: 0.76 },
      { size: [2.5, 1.00, 2.3], pos: [-1.55, 5.95, -0.68], rot: [-0.05, -0.32, 0.05], color: '#cce248', leafWeight: 1.0, bendScale: 0.78 },
      { size: [2.3, 0.95, 2.1], pos: [0.42, 6.40, -1.48], rot: [-0.06, 0.48, 0], color: '#a8ca36', leafWeight: 1.0, bendScale: 0.84 },
      { size: [2.4, 0.98, 2.2], pos: [-0.45, 6.15, 1.42], rot: [0.06, -0.42, 0], color: '#d7ea52', leafWeight: 1.0, bendScale: 0.82 },
      { size: [2.9, 1.08, 2.6], pos: [0.05, 7.25, 0.0], rot: [0, 0.22, 0], color: '#e2f05e', leafWeight: 1.0, bendScale: 0.94 },
      { size: [1.8, 0.85, 1.7], pos: [0.35, 8.05, -0.18], rot: [0, 0.75, 0], color: '#ebf56e', leafWeight: 1.0, bendScale: 1.02 },
    ]);
  }

  // =========================================================================
  // 4. LOVELLEA WINTONENSIS (Early Flowering Woodland Tree · Mid-Late Cretaceous)
  //    Broad-leafed dark-green woodland crown dotted with tiny cream-white & rose blossoms!
  // =========================================================================
  private static buildLovelleaTrunkGeo(): THREE.BufferGeometry {
    return this.mergeBoxes([
      { size: [0.88, 2.0, 0.88], pos: [0, -0.25, 0], color: '#5c4b3c', bendScale: 0.0 },
      { size: [0.68, 2.3, 0.68], pos: [0, 1.75, 0], color: '#6b5746', bendScale: 0.18 },
      { size: [0.42, 2.3, 0.42], pos: [0.64, 3.55, 0.26], rot: [0.18, 0.2, -0.40], color: '#75604d', bendScale: 0.48 },
      { size: [0.40, 2.2, 0.40], pos: [-0.62, 3.65, -0.28], rot: [-0.18, -0.2, 0.38], color: '#6e5a48', bendScale: 0.50 },
      { size: [0.34, 1.9, 0.34], pos: [0.12, 3.95, -0.60], rot: [-0.34, 0.1, -0.08], color: '#78624f', bendScale: 0.60 },
    ]);
  }

  private static buildLovelleaCanopyGeo(): THREE.BufferGeometry {
    const parts: BoxPartSpec[] = [
      // Lush dark-green broad-leafed woodland lobes
      { size: [2.85, 1.35, 2.65], pos: [1.45, 4.75, 0.52], rot: [0.04, 0.25, -0.05], color: '#2b5e2e', leafWeight: 1.0, bendScale: 0.72 },
      { size: [2.75, 1.30, 2.55], pos: [-1.38, 4.95, -0.52], rot: [-0.04, -0.22, 0.05], color: '#336b34', leafWeight: 1.0, bendScale: 0.76 },
      { size: [2.55, 1.25, 2.45], pos: [0.22, 5.35, -1.28], rot: [-0.05, 0.45, 0], color: '#265529', leafWeight: 1.0, bendScale: 0.82 },
      { size: [2.65, 1.25, 2.50], pos: [-0.28, 5.20, 1.22], rot: [0.05, -0.35, 0], color: '#3b753a', leafWeight: 1.0, bendScale: 0.80 },
      { size: [3.25, 1.45, 3.05], pos: [0.0, 6.15, 0.0], rot: [0, 0.2, 0], color: '#3d793c', leafWeight: 1.0, bendScale: 0.92 },
    ];
    // Tiny cream-white & pale rose pixel blossom cuboid accents perched across outer foliage!
    const blooms: [number, number, number, string][] = [
      [2.35, 5.35, 0.85, '#fff6e3'],
      [1.15, 5.45, 1.55, '#f7c5d3'],
      [-2.15, 5.55, -0.35, '#fff5e0'],
      [-1.10, 5.60, -1.45, '#f5bed0'],
      [0.85, 6.85, 0.95, '#fff8e8'],
      [-0.95, 6.90, 0.45, '#f9ccd9'],
      [0.25, 6.95, -1.05, '#fff4de'],
      [-0.35, 5.95, 2.10, '#fff7e4'],
      [1.85, 4.95, -0.85, '#f5bfd1'],
    ];
    for (const [bx, by, bz, col] of blooms) {
      parts.push({
        size: [0.28, 0.22, 0.28],
        pos: [bx, by, bz],
        rot: [0.1, bx * 0.7, 0.08],
        color: col,
        leafWeight: 1.0,
        bendScale: 0.95,
      });
    }
    return this.mergeBoxes(parts);
  }

  // =========================================================================
  // 5. NOTHOFAGUS (Early Southern Beech · Tasmania & Zealandia)
  //    Gnarled mossy grey-brown trunk + wide layered emerald-olive cool rainforest shelves
  // =========================================================================
  private static buildNothofagusTrunkGeo(): THREE.BufferGeometry {
    return this.mergeBoxes([
      { size: [1.12, 2.2, 1.12], pos: [0, -0.25, 0], color: '#524c44', bendScale: 0.0 },
      { size: [0.82, 2.8, 0.82], pos: [0.06, 2.05, -0.04], rot: [0.04, 0.15, -0.05], color: '#5f584e', bendScale: 0.20 },
      { size: [0.54, 3.0, 0.54], pos: [0.78, 4.55, 0.35], rot: [0.18, 0.22, -0.38], color: '#686055', bendScale: 0.46 },
      { size: [0.52, 3.1, 0.52], pos: [-0.74, 4.65, -0.32], rot: [-0.16, -0.18, 0.36], color: '#61594f', bendScale: 0.48 },
      { size: [0.42, 2.6, 0.42], pos: [0.15, 5.30, -0.78], rot: [-0.30, 0.3, -0.08], color: '#6b6358', bendScale: 0.62 },
    ]);
  }

  private static buildNothofagusCanopyGeo(): THREE.BufferGeometry {
    return this.mergeBoxes([
      { size: [3.6, 1.05, 3.2], pos: [1.75, 5.95, 0.65], rot: [0.04, 0.2, -0.04], color: '#3b6a38', leafWeight: 1.0, bendScale: 0.74 },
      { size: [3.5, 1.05, 3.1], pos: [-1.65, 6.15, -0.60], rot: [-0.04, -0.25, 0.04], color: '#45783f', leafWeight: 1.0, bendScale: 0.78 },
      { size: [3.2, 1.00, 3.0], pos: [0.35, 6.65, -1.55], rot: [-0.04, 0.4, 0], color: '#356032', leafWeight: 1.0, bendScale: 0.84 },
      { size: [3.3, 1.00, 3.1], pos: [-0.30, 6.45, 1.45], rot: [0.04, -0.3, 0], color: '#4d8244', leafWeight: 1.0, bendScale: 0.82 },
      { size: [4.2, 1.15, 3.9], pos: [0.0, 7.55, 0.0], rot: [0, 0.35, 0], color: '#568d4a', leafWeight: 1.0, bendScale: 0.94 },
      { size: [2.6, 0.85, 2.5], pos: [0.0, 8.40, 0.0], rot: [0, 0.8, 0], color: '#649c54', leafWeight: 1.0, bendScale: 1.02 },
    ]);
  }

  // =========================================================================
  // 6. ELATOCLADUS / SOUTHERN PODOCARP (Open Gondwanan Conifer — Asymmetric Boughs!)
  //    Open airy horizontal sprays rather than a dense Christmas pyramid
  // =========================================================================
  private static buildElatocladusTrunkGeo(): THREE.BufferGeometry {
    return this.mergeBoxes([
      { size: [1.30, 2.4, 1.30], pos: [0, -0.25, 0], color: '#4b4036', bendScale: 0.0 },
      { size: [0.98, 3.7, 0.98], pos: [0, 2.65, 0], color: '#594c40', bendScale: 0.16 },
      { size: [0.76, 3.8, 0.76], pos: [0.05, 6.25, -0.04], rot: [0.02, 0.1, -0.02], color: '#655649', bendScale: 0.38 },
      { size: [0.56, 3.5, 0.56], pos: [-0.04, 9.75, 0.04], rot: [-0.02, 0.2, 0.02], color: '#6e5e50', bendScale: 0.64 },
      { size: [0.36, 2.4, 0.36], pos: [0, 12.5, 0], color: '#756455', bendScale: 0.88 },
      // Open horizontal branch arms
      { size: [3.2, 0.24, 0.24], pos: [1.55, 6.8, 0.35], rot: [0, 0.2, 0.08], color: '#5b4e41', bendScale: 0.45 },
      { size: [3.0, 0.24, 0.24], pos: [-1.45, 8.6, -0.45], rot: [0, -0.25, -0.08], color: '#5b4e41', bendScale: 0.60 },
      { size: [0.24, 0.24, 2.9], pos: [0.25, 10.4, 1.35], rot: [-0.08, 0.15, 0], color: '#5b4e41', bendScale: 0.74 },
    ]);
  }

  private static buildElatocladusCanopyGeo(): THREE.BufferGeometry {
    const parts: BoxPartSpec[] = [];
    const sprays = [
      { pos: [2.55, 7.15, 0.55], size: [2.7, 0.68, 2.3], col: '#255238', bs: 0.52 },
      { pos: [-1.75, 7.45, 1.85], size: [2.5, 0.64, 2.2], col: '#2c5e40', bs: 0.56 },
      { pos: [-2.45, 8.95, -0.65], size: [2.8, 0.70, 2.4], col: '#2f6444', bs: 0.66 },
      { pos: [1.65, 9.35, -1.95], size: [2.6, 0.66, 2.2], col: '#346d4a', bs: 0.72 },
      { pos: [0.45, 10.85, 2.25], size: [2.5, 0.68, 2.3], col: '#3a7650', bs: 0.82 },
      { pos: [-1.55, 11.45, 0.85], size: [2.4, 0.66, 2.1], col: '#3f7f56', bs: 0.88 },
      { pos: [1.25, 12.15, -0.85], size: [2.3, 0.64, 2.0], col: '#45895d', bs: 0.94 },
      // Broad irregular windswept Podocarp crown cap
      { pos: [0.0, 13.55, 0.0], size: [3.9, 0.82, 3.6], col: '#4b9264', bs: 1.02 },
      { pos: [0.35, 14.25, -0.25], size: [2.4, 0.64, 2.2], col: '#549d6e', bs: 1.08 },
    ];
    for (let i = 0; i < sprays.length; i++) {
      const s = sprays[i];
      parts.push({
        size: s.size as [number, number, number],
        pos: s.pos as [number, number, number],
        rot: [0.04, i * 0.55, -0.04],
        color: s.col,
        leafWeight: 1.0,
        bendScale: s.bs,
      });
    }
    return this.mergeBoxes(parts);
  }

  // =========================================================================
  // 7. ARAUCARIOXYLON (Triassic Chinle Painted Desert Giant Conifer — 215 Ma)
  //    Straight rusty-cinnamon column + elevated flat terraced bough pads (NO flowers!)
  // =========================================================================
  private static buildAraucarioxylonTrunkGeo(): THREE.BufferGeometry {
    return this.mergeBoxes([
      { size: [1.42, 2.5, 1.42], pos: [0, -0.25, 0], color: '#78422b', bendScale: 0.0 },
      { size: [1.08, 4.2, 1.08], pos: [0, 2.95, 0], color: '#874c32', bendScale: 0.14 },
      { size: [0.88, 4.4, 0.88], pos: [0, 7.15, 0], color: '#915438', bendScale: 0.34 },
      { size: [0.68, 4.2, 0.68], pos: [0, 11.35, 0], color: '#9a5b3e', bendScale: 0.58 },
      { size: [0.48, 3.2, 0.48], pos: [0, 14.8, 0], color: '#a16042', bendScale: 0.82 },
    ]);
  }

  private static buildAraucarioxylonCanopyGeo(): THREE.BufferGeometry {
    const parts: BoxPartSpec[] = [];
    const whorls = [
      { y: 10.6, r: 3.1, w: 2.3, h: 0.54, d: 2.0, col: '#4a6634', bs: 0.64 },
      { y: 13.4, r: 3.4, w: 2.5, h: 0.58, d: 2.2, col: '#56753b', bs: 0.82 },
    ];
    whorls.forEach((w, wi) => {
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + wi * 0.78;
        parts.push({
          size: [w.w, w.h, w.d],
          pos: [Math.sin(a) * w.r, w.y + (i % 2) * 0.22, Math.cos(a) * w.r],
          rot: [0, a, 0],
          color: w.col,
          leafWeight: 1.0,
          bendScale: w.bs,
        });
      }
    });
    parts.push(
      { size: [4.8, 0.68, 4.6], pos: [0, 15.85, 0], rot: [0, 0.3, 0], color: '#5f8041', leafWeight: 1.0, bendScale: 0.96 },
      { size: [3.2, 0.56, 3.1], pos: [0, 16.45, 0], rot: [0, 0.85, 0], color: '#6b8e49', leafWeight: 1.0, bendScale: 1.04 }
    );
    return this.mergeBoxes(parts);
  }

  // =========================================================================
  // 8. FAYUM MANGROVE (37 Ma Eocene — Arched Intertidal Prop-Roots + Glossy Canopy)
  // =========================================================================
  private static buildMangroveTrunkGeo(): THREE.BufferGeometry {
    const parts: BoxPartSpec[] = [
      // Central trunk raised on 6 arched intertidal stilt prop-roots!
      { size: [0.74, 2.8, 0.74], pos: [0, 2.25, 0], color: '#5b4b3c', bendScale: 0.20 },
      { size: [0.46, 2.2, 0.46], pos: [0.55, 4.15, 0.25], rot: [0.16, 0.2, -0.35], color: '#665544', bendScale: 0.48 },
      { size: [0.44, 2.1, 0.44], pos: [-0.52, 4.25, -0.28], rot: [-0.15, -0.2, 0.34], color: '#605040', bendScale: 0.50 },
    ];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.2;
      // Upper diagonal stilt leg
      parts.push({
        size: [0.22, 2.15, 0.24],
        pos: [Math.sin(a) * 0.72, 0.95, Math.cos(a) * 0.72],
        rot: [0.48, a, 0],
        color: '#4e3f32',
        bendScale: 0.0,
      });
      // Lower vertical submerged prop foot (-1.1m embed)
      parts.push({
        size: [0.20, 1.65, 0.22],
        pos: [Math.sin(a) * 1.24, -0.45, Math.cos(a) * 1.24],
        rot: [0.06, a, 0],
        color: '#3f3328',
        bendScale: 0.0,
      });
    }
    return this.mergeBoxes(parts);
  }

  private static buildMangroveCanopyGeo(): THREE.BufferGeometry {
    return this.mergeBoxes([
      { size: [3.2, 1.25, 2.9], pos: [1.35, 5.15, 0.45], rot: [0.04, 0.25, -0.04], color: '#2b6138', leafWeight: 1.0, bendScale: 0.72 },
      { size: [3.1, 1.20, 2.8], pos: [-1.25, 5.25, -0.45], rot: [-0.04, -0.22, 0.04], color: '#337041', leafWeight: 1.0, bendScale: 0.76 },
      { size: [2.9, 1.15, 2.8], pos: [0.15, 5.55, 1.25], rot: [0.05, 0.15, 0], color: '#3c7d4a', leafWeight: 1.0, bendScale: 0.80 },
      { size: [2.8, 1.15, 2.7], pos: [-0.20, 5.50, -1.25], rot: [-0.05, -0.18, 0], color: '#2e683c', leafWeight: 1.0, bendScale: 0.82 },
      { size: [3.6, 1.35, 3.4], pos: [0, 6.25, 0], rot: [0, 0.35, 0], color: '#458a52', leafWeight: 1.0, bendScale: 0.92 },
    ]);
  }

  // =========================================================================
  // 9. MODERN COSTA RICA TROPICAL PALM & GIANT CEIBA (0 Ma Sanctuary)
  // =========================================================================
  private static buildTropicalPalmTrunkGeo(): THREE.BufferGeometry {
    return this.mergeBoxes([
      { size: [0.68, 1.8, 0.68], pos: [0, -0.15, 0], color: '#7a634b', bendScale: 0.0 },
      { size: [0.54, 2.2, 0.54], pos: [0.14, 1.65, 0.05], rot: [0.04, 0.1, -0.10], color: '#876f55', bendScale: 0.22 },
      { size: [0.46, 2.3, 0.46], pos: [0.38, 3.75, 0.12], rot: [0.06, 0.18, -0.14], color: '#91785d', bendScale: 0.48 },
      { size: [0.40, 2.2, 0.40], pos: [0.68, 5.75, 0.18], rot: [0.05, 0.25, -0.10], color: '#9a8064', bendScale: 0.72 },
      { size: [0.36, 1.6, 0.36], pos: [0.85, 7.45, 0.20], rot: [0.02, 0.32, -0.05], color: '#758244', bendScale: 0.90 },
      // Coconut cluster under crown!
      { size: [0.34, 0.34, 0.34], pos: [0.64, 7.75, 0.42], color: '#6b4928', bendScale: 0.92 },
      { size: [0.32, 0.32, 0.32], pos: [1.08, 7.72, 0.06], color: '#5c3e20', bendScale: 0.92 },
    ]);
  }

  private static buildTropicalPalmCrownGeo(): THREE.BufferGeometry {
    const parts: BoxPartSpec[] = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const tier = i % 2;
      // Inner ascending frond segment
      parts.push({
        size: [0.64, 0.14, 1.95],
        pos: [0.88 + Math.sin(a) * 0.98, 8.35 + tier * 0.24, 0.20 + Math.cos(a) * 0.98],
        rot: [-0.28 + tier * 0.14, a, 0],
        color: tier === 0 ? '#4d8c34' : '#5da13d',
        leafWeight: 1.0,
        bendScale: 0.96,
      });
      // Outer drooping palm tip segment
      parts.push({
        size: [0.48, 0.12, 1.75],
        pos: [0.88 + Math.sin(a) * 2.55, 7.95 + tier * 0.16, 0.20 + Math.cos(a) * 2.55],
        rot: [0.42 - tier * 0.12, a, 0],
        color: tier === 0 ? '#62a840' : '#72ba4a',
        leafWeight: 1.0,
        bendScale: 1.04,
      });
    }
    return this.mergeBoxes(parts);
  }

  private static buildCeibaTrunkGeo(): THREE.BufferGeometry {
    return this.mergeBoxes([
      { size: [1.85, 2.8, 1.85], pos: [0, -0.25, 0], color: '#6e6a5f', bendScale: 0.0 },
      // Dramatic plank buttress wings
      { size: [0.45, 2.8, 3.1], pos: [0, 0.85, 0], rot: [0, 0.2, 0], color: '#787368', bendScale: 0.0 },
      { size: [3.1, 2.8, 0.45], pos: [0, 0.85, 0], rot: [0, 0.2, 0], color: '#726d62', bendScale: 0.0 },
      { size: [1.35, 4.6, 1.35], pos: [0, 3.6, 0], color: '#7f7a6e', bendScale: 0.14 },
      { size: [1.08, 4.6, 1.08], pos: [0, 7.9, 0], color: '#878275', bendScale: 0.34 },
      // Wide spreading emergent rainforest boughs
      { size: [5.4, 0.44, 0.46], pos: [2.4, 10.6, 0.4], rot: [0, 0.18, 0.16], color: '#7c776b', bendScale: 0.68 },
      { size: [5.2, 0.44, 0.46], pos: [-2.3, 10.8, -0.4], rot: [0, -0.22, -0.16], color: '#7c776b', bendScale: 0.70 },
      { size: [0.46, 0.42, 5.0], pos: [0.3, 11.0, 2.2], rot: [-0.16, 0.12, 0], color: '#7c776b', bendScale: 0.72 },
      { size: [0.44, 0.42, 4.8], pos: [-0.3, 11.2, -2.1], rot: [0.16, -0.12, 0], color: '#7c776b', bendScale: 0.74 },
    ]);
  }

  private static buildCeibaCanopyGeo(): THREE.BufferGeometry {
    return this.mergeBoxes([
      { size: [4.8, 1.35, 4.4], pos: [3.4, 11.65, 0.7], rot: [0, 0.2, 0], color: '#2b6e30', leafWeight: 1.0, bendScale: 0.82 },
      { size: [4.6, 1.35, 4.2], pos: [-3.3, 11.85, -0.7], rot: [0, -0.25, 0], color: '#337d37', leafWeight: 1.0, bendScale: 0.84 },
      { size: [4.4, 1.30, 4.5], pos: [0.5, 12.10, 3.1], rot: [0, 0.12, 0], color: '#3c8a3f', leafWeight: 1.0, bendScale: 0.88 },
      { size: [4.3, 1.30, 4.4], pos: [-0.5, 12.25, -3.0], rot: [0, -0.15, 0], color: '#2e7433', leafWeight: 1.0, bendScale: 0.88 },
      { size: [6.4, 1.55, 6.2], pos: [0, 13.15, 0], rot: [0, 0.4, 0], color: '#459647', leafWeight: 1.0, bendScale: 0.98 },
    ]);
  }

  // =========================================================================
  // 10. MIOCENE SAVANNA TREE (Flat-Topped Acacia/Woodland) & TRUE SAVANNA GRASS
  //     (ONLY spawned from Miocene ~16 Ma onward!)
  // =========================================================================
  private static buildSavannaTreeTrunkGeo(): THREE.BufferGeometry {
    return this.mergeBoxes([
      { size: [0.76, 1.9, 0.76], pos: [0, -0.20, 0], color: '#5c4b3a', bendScale: 0.0 },
      { size: [0.56, 2.3, 0.56], pos: [0.06, 1.75, 0], rot: [0, 0, -0.06], color: '#695643', bendScale: 0.22 },
      { size: [0.34, 2.4, 0.34], pos: [0.95, 3.65, 0.28], rot: [0.18, 0.2, -0.56], color: '#725d48', bendScale: 0.54 },
      { size: [0.34, 2.4, 0.34], pos: [-0.90, 3.70, -0.32], rot: [-0.18, -0.2, 0.54], color: '#6b5744', bendScale: 0.54 },
      { size: [0.28, 2.1, 0.28], pos: [0.15, 3.85, -0.82], rot: [-0.52, 0.1, -0.08], color: '#75604b', bendScale: 0.62 },
    ]);
  }

  private static buildSavannaTreeCanopyGeo(): THREE.BufferGeometry {
    return this.mergeBoxes([
      // Classic flat-topped Miocene savanna umbrella crown
      { size: [4.2, 0.68, 3.8], pos: [1.35, 4.75, 0.35], rot: [0, 0.2, 0], color: '#6f853c', leafWeight: 1.0, bendScale: 0.80 },
      { size: [4.0, 0.66, 3.6], pos: [-1.25, 4.85, -0.38], rot: [0, -0.25, 0], color: '#7b9243', leafWeight: 1.0, bendScale: 0.82 },
      { size: [4.8, 0.74, 4.6], pos: [0, 5.35, 0], rot: [0, 0.42, 0], color: '#879f4b', leafWeight: 1.0, bendScale: 0.94 },
    ]);
  }

  private static buildSavannaGrassGeo(): THREE.BufferGeometry {
    const parts: BoxPartSpec[] = [];
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + (i % 3) * 0.18;
      const dist = 0.08 + (i % 3) * 0.14;
      const h = 0.72 + (i % 4) * 0.16;
      parts.push({
        size: [0.09, h, 0.05],
        pos: [Math.sin(a) * dist, h * 0.42 - 0.08, Math.cos(a) * dist],
        rot: [0.22 + (i % 2) * 0.12, a, 0.08],
        color: i % 3 === 0 ? '#c4b054' : i % 3 === 1 ? '#a89f44' : '#8d933c',
        leafWeight: 1.0,
        bendScale: 0.85,
      });
    }
    return this.mergeBoxes(parts);
  }

  // =========================================================================
  // 11. STRICT BOXGEOMETRY PREHISTORIC GROUND COVER (ZERO GRASS LAWNS!)
  // =========================================================================

  /** Lush Low Radiating Fern Frond Cuboids (Phyllopteroides / Cladophlebis / Roebuckia) */
  private static buildBoxGroundFernGeo(): THREE.BufferGeometry {
    const parts: BoxPartSpec[] = [];
    // Central dark rhizome crown embedded -0.18m
    parts.push({ size: [0.34, 0.28, 0.34], pos: [0, -0.04, 0], color: '#3b4a22', bendScale: 0.0 });
    // 8 lush radiating stepped BoxGeometry fern fronds (inner ascending + outer arching tips)
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.12;
      const tier = i % 2;
      const innerLen = tier === 0 ? 0.72 : 0.60;
      const outerLen = tier === 0 ? 0.62 : 0.50;
      // Inner blade segment
      parts.push({
        size: [0.32, 0.07, innerLen],
        pos: [Math.sin(a) * (innerLen * 0.45), 0.24 + tier * 0.14, Math.cos(a) * (innerLen * 0.45)],
        rot: [-0.46 - tier * 0.18, a, 0],
        color: tier === 0 ? '#4c7c2c' : '#5e9236',
        leafWeight: 1.0,
        bendScale: 0.72,
      });
      // Outer arching frond tip
      parts.push({
        size: [0.22, 0.06, outerLen],
        pos: [Math.sin(a) * (innerLen * 0.92 + outerLen * 0.34), 0.36 + tier * 0.16, Math.cos(a) * (innerLen * 0.92 + outerLen * 0.34)],
        rot: [0.16 - tier * 0.10, a, 0],
        color: tier === 0 ? '#6aa13e' : '#7bb547',
        leafWeight: 1.0,
        bendScale: 0.95,
      });
    }
    return this.mergeBoxes(parts);
  }

  /** Tree Fern (Tempskya / Phyllopteroides Tree Fern — fibrous trunk + radiating BoxGeometry frond crown) */
  private static buildBoxTreeFernTrunkGeo(): THREE.BufferGeometry {
    return this.mergeBoxes([
      { size: [0.64, 1.05, 0.64], pos: [0, -0.25, 0], color: '#453122', bendScale: 0.0 },
      { size: [0.54, 1.0, 0.54], pos: [0.03, 0.68, 0.02], rot: [0.04, 0.12, -0.03], color: '#533b28', bendScale: 0.32 },
      { size: [0.46, 0.98, 0.46], pos: [0.05, 1.56, -0.02], rot: [-0.03, 0.26, 0.04], color: '#5d432e', bendScale: 0.64 },
      { size: [0.40, 0.80, 0.40], pos: [0.04, 2.34, 0], rot: [0.02, 0.40, -0.02], color: '#644933', bendScale: 0.90 },
    ]);
  }

  private static buildBoxTreeFernCrownGeo(): THREE.BufferGeometry {
    const parts: BoxPartSpec[] = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const tier = i % 2;
      parts.push({
        size: [0.52, 0.10, 1.35],
        pos: [Math.sin(a) * 0.66, 2.85 + tier * 0.22, Math.cos(a) * 0.66],
        rot: [-0.36 + tier * 0.14, a, 0],
        color: tier === 0 ? '#4d8230' : '#5e9639',
        leafWeight: 1.0,
        bendScale: 0.92,
      });
      parts.push({
        size: [0.38, 0.08, 1.15],
        pos: [Math.sin(a) * 1.72, 2.75 + tier * 0.24, Math.cos(a) * 1.72],
        rot: [0.32 - tier * 0.08, a, 0],
        color: tier === 0 ? '#68a140' : '#79b44a',
        leafWeight: 1.0,
        bendScale: 1.04,
      });
    }
    return this.mergeBoxes(parts);
  }

  /** Bennettitaleans / Cycadoids (Otozamites / Ptilophyllum — stubby ringed trunk + BoxGeometry palm-like frond rosette) */
  private static buildBennettitaleanTrunkGeo(): THREE.BufferGeometry {
    return this.mergeBoxes([
      { size: [0.74, 0.90, 0.74], pos: [0, -0.20, 0], color: '#543f2b', bendScale: 0.0 },
      { size: [0.64, 0.52, 0.64], pos: [0, 0.44, 0], rot: [0, 0.25, 0], color: '#644b34', bendScale: 0.12 },
      { size: [0.56, 0.46, 0.56], pos: [0, 0.88, 0], rot: [0, 0.55, 0], color: '#6e5339', bendScale: 0.22 },
      // Golden-ochre central bennettitalean strobilus cone
      { size: [0.24, 0.28, 0.24], pos: [0, 1.24, 0], color: '#c48f3e', bendScale: 0.26 },
    ]);
  }

  private static buildBennettitaleanCrownGeo(): THREE.BufferGeometry {
    const parts: BoxPartSpec[] = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const outer = i % 2 === 0;
      parts.push({
        size: [0.34, 0.08, 1.12],
        pos: [Math.sin(a) * (outer ? 0.62 : 0.46), outer ? 1.18 : 1.38, Math.cos(a) * (outer ? 0.62 : 0.46)],
        rot: [outer ? -0.22 : -0.58, a, 0],
        color: outer ? '#5f8735' : '#75a041',
        leafWeight: 1.0,
        bendScale: 0.78,
      });
      parts.push({
        size: [0.22, 0.07, 0.78],
        pos: [Math.sin(a) * (outer ? 1.44 : 1.06), outer ? 1.12 : 1.56, Math.cos(a) * (outer ? 1.44 : 1.06)],
        rot: [outer ? 0.24 : -0.14, a, 0],
        color: outer ? '#7ca545' : '#94bd52',
        leafWeight: 1.0,
        bendScale: 0.94,
      });
    }
    return this.mergeBoxes(parts);
  }

  /** Equisetites (Prehistoric Horsetails — segmented bamboo-like hollow green BoxGeometry reeds + dark joint rings!) */
  private static buildBoxEquisetitesGeo(): THREE.BufferGeometry {
    const parts: BoxPartSpec[] = [];
    const stalks = [
      { x: 0.0, z: 0.0, h: 2.35, w: 0.13, tiltX: 0.03, tiltZ: -0.02 },
      { x: 0.34, z: 0.22, h: 1.95, w: 0.11, tiltX: -0.04, tiltZ: 0.04 },
      { x: -0.32, z: 0.26, h: 2.15, w: 0.12, tiltX: 0.04, tiltZ: 0.03 },
      { x: 0.24, z: -0.34, h: 1.75, w: 0.10, tiltX: -0.03, tiltZ: -0.04 },
      { x: -0.26, z: -0.28, h: 1.88, w: 0.11, tiltX: 0.02, tiltZ: -0.03 },
    ];
    for (const st of stalks) {
      // Main segmented reed shaft embedded -0.35m
      parts.push({
        size: [st.w, st.h + 0.35, st.w],
        pos: [st.x, st.h * 0.5 - 0.175, st.z],
        rot: [st.tiltX, 0.2, st.tiltZ],
        color: '#6b9a3d',
        leafWeight: 0.9,
        bendScale: 0.78,
      });
      // 3 dark nodal sheath rings + tiny radiating whorled bristle bars!
      for (let n = 1; n <= 3; n++) {
        const ny = (n / 3.6) * st.h;
        parts.push({
          size: [st.w + 0.06, 0.06, st.w + 0.06],
          pos: [st.x, ny, st.z],
          color: '#29391b',
          leafWeight: 0.9,
          bendScale: 0.78,
        });
        parts.push({
          size: [0.44, 0.04, 0.04],
          pos: [st.x, ny + 0.05, st.z],
          rot: [0, n * 0.6, 0.18],
          color: '#7ead4c',
          leafWeight: 1.0,
          bendScale: 0.88,
        });
        parts.push({
          size: [0.04, 0.04, 0.44],
          pos: [st.x, ny + 0.05, st.z],
          rot: [0.18, n * 0.6, 0],
          color: '#73a243',
          leafWeight: 1.0,
          bendScale: 0.88,
        });
      }
      // Fertile ochre strobilus cone tip
      parts.push({
        size: [st.w * 0.95, 0.18, st.w * 0.95],
        pos: [st.x, st.h + 0.08, st.z],
        color: '#a8ab54',
        leafWeight: 1.0,
        bendScale: 0.95,
      });
    }
    return this.mergeBoxes(parts);
  }

  /** Mosses & Liverworts (Marchantites — low emerald/olive pixel ground mats on mudbars & polar soil) */
  private static buildMarchantitesMatGeo(): THREE.BufferGeometry {
    return this.mergeBoxes([
      { size: [1.65, 0.16, 1.55], pos: [0, -0.02, 0], rot: [0, 0.14, 0], color: '#457031', leafWeight: 0.05, bendScale: 0.05 },
      { size: [1.18, 0.14, 1.06], pos: [0.34, 0.05, 0.22], rot: [0, 0.52, 0], color: '#58883b', leafWeight: 0.05, bendScale: 0.05 },
      { size: [1.05, 0.14, 0.96], pos: [-0.36, 0.04, -0.26], rot: [0, -0.40, 0], color: '#3b6329', leafWeight: 0.05, bendScale: 0.05 },
      // Flat spreading dichotomous liverwort thallus lobes
      { size: [0.64, 0.07, 0.36], pos: [0.76, 0.03, -0.34], rot: [0.04, 0.72, 0], color: '#6b9a43', leafWeight: 0.05, bendScale: 0.05 },
      { size: [0.58, 0.07, 0.34], pos: [-0.72, 0.03, 0.42], rot: [-0.04, -0.58, 0], color: '#789e47', leafWeight: 0.05, bendScale: 0.05 },
      { size: [0.46, 0.08, 0.42], pos: [0.12, 0.08, -0.15], rot: [0, 0.25, 0], color: '#84a348', leafWeight: 0.05, bendScale: 0.05 },
    ]);
  }

  /** Early Flowering Shrub / Riverbank Primitive Angiosperm (dark-green leaf cuboids + cream-white & rose pixel blossoms) */
  private static buildFloweringShrubGeo(): THREE.BufferGeometry {
    const parts: BoxPartSpec[] = [
      // Woody basal stem cluster embedded -0.2m
      { size: [0.22, 0.55, 0.22], pos: [0, 0.08, 0], color: '#524030', bendScale: 0.1 },
      // Broad-leafed dark-green woodland bush cuboids
      { size: [0.95, 0.58, 0.88], pos: [0, 0.55, 0], rot: [0, 0.2, 0], color: '#2e6331', leafWeight: 1.0, bendScale: 0.65 },
      { size: [0.78, 0.48, 0.72], pos: [0.38, 0.46, 0.26], rot: [0.08, 0.6, -0.06], color: '#39733a', leafWeight: 1.0, bendScale: 0.72 },
      { size: [0.74, 0.46, 0.70], pos: [-0.36, 0.48, -0.24], rot: [-0.06, -0.45, 0.08], color: '#27592a', leafWeight: 1.0, bendScale: 0.72 },
      // Tiny pale cream-white & rose primitive magnolia/laurel pixel blossoms!
      { size: [0.18, 0.14, 0.18], pos: [0.18, 0.88, 0.22], color: '#fff6e4', leafWeight: 1.0, bendScale: 0.88 },
      { size: [0.16, 0.14, 0.16], pos: [-0.28, 0.82, 0.14], color: '#f7c4d3', leafWeight: 1.0, bendScale: 0.88 },
      { size: [0.16, 0.13, 0.16], pos: [0.48, 0.74, 0.34], color: '#fff4de', leafWeight: 1.0, bendScale: 0.88 },
      { size: [0.15, 0.13, 0.15], pos: [-0.46, 0.74, -0.28], color: '#f5bdd0', leafWeight: 1.0, bendScale: 0.88 },
      { size: [0.17, 0.14, 0.17], pos: [0.04, 0.90, -0.28], color: '#fff9ec', leafWeight: 1.0, bendScale: 0.90 },
    ];
    return this.mergeBoxes(parts);
  }

  /** Lycophyte Clubmoss Tuft (strict BoxGeometry dichotomous green shoots + golden spore tips) */
  private static buildBoxClubmossGeo(): THREE.BufferGeometry {
    const parts: BoxPartSpec[] = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      const dist = 0.14 + (i % 2) * 0.16;
      const h = 0.48 + (i % 3) * 0.14;
      parts.push({
        size: [0.11, h, 0.11],
        pos: [Math.sin(a) * dist, h * 0.42 - 0.05, Math.cos(a) * dist],
        rot: [0.22, a, 0.08],
        color: i % 2 === 0 ? '#4d7e32' : '#61943c',
        leafWeight: 1.0,
        bendScale: 0.65,
      });
      // Golden-lime terminal strobilus cone
      parts.push({
        size: [0.10, 0.12, 0.10],
        pos: [Math.sin(a) * (dist + 0.08), h * 0.88, Math.cos(a) * (dist + 0.08)],
        color: '#b7cd54',
        leafWeight: 1.0,
        bendScale: 0.78,
      });
    }
    return this.mergeBoxes(parts);
  }

  // =========================================================================
  // MAIN SHARED BUNDLE ACCESSOR
  // =========================================================================
  public static getBundle(windUniforms: FoliageWindUniforms): PrehistoricFloraModelsBundle {
    if (this.cache) return this.cache;

    const araucariaBarkTex = this.createBarkTex(301, ['#4f3023', '#6b4230', '#80513c', '#5e3929'], 'scaly');
    const araucariaLeafTex = this.createFoliageTex(302, ['#264728', '#335d34', '#40703f', '#2c522e']);

    const austroBarkTex = this.createBarkTex(311, ['#632e1a', '#864227', '#a15334', '#753820'], 'fluted');
    const austroLeafTex = this.createFoliageTex(312, ['#1c422a', '#265638', '#326b46', '#214c31']);

    const ginkgoBarkTex = this.createBarkTex(321, ['#787268', '#9c9589', '#b5aea2', '#898378'], 'smooth_pale');
    const ginkgoLeafTex = this.createFoliageTex(322, ['#a4c432', '#bddb42', '#d4ea52', '#b0ce3a']);

    const lovelleaBarkTex = this.createBarkTex(331, ['#4a3c2f', '#645241', '#78634f', '#574638'], 'smooth_pale');
    const lovelleaLeafTex = this.createFoliageTex(
      332,
      ['#245427', '#2f6831', '#3b7a3c', '#295e2b'],
      { colors: ['#fff7e5', '#f7c5d4', '#fff0d6', '#f4b8cb'], density: 0.085 }
    );

    const nothoBarkTex = this.createBarkTex(341, ['#3e3a34', '#585249', '#6e675c', '#4a553f'], 'scaly');
    const nothoLeafTex = this.createFoliageTex(342, ['#2e592d', '#3c6e38', '#4d8445', '#366334']);

    const elatoBarkTex = this.createBarkTex(351, ['#3c332b', '#52463b', '#665749', '#473c33'], 'fluted');
    const elatoLeafTex = this.createFoliageTex(352, ['#1f4830', '#2b5e40', '#397550', '#255338']);

    const araucarioxBarkTex = this.createBarkTex(361, ['#643622', '#82492e', '#9b5a3c', '#734028'], 'fluted');
    const araucarioxLeafTex = this.createFoliageTex(362, ['#3f592c', '#4f6f36', '#618542', '#476431']);

    const mangroveBarkTex = this.createBarkTex(371, ['#3d3228', '#564739', '#695746', '#4a3d31'], 'scaly');
    const mangroveLeafTex = this.createFoliageTex(372, ['#22542e', '#2f6b3c', '#3d804b', '#285f35']);

    const palmBarkTex = this.createBarkTex(381, ['#614e3b', '#7f674e', '#967b5e', '#705a44'], 'ringed');
    const palmLeafTex = this.createFoliageTex(382, ['#3d7a28', '#509434', '#66ad42', '#46872e']);

    const ceibaBarkTex = this.createBarkTex(391, ['#57544b', '#736f64', '#898478', '#646056'], 'smooth_pale');
    const ceibaLeafTex = this.createFoliageTex(392, ['#246128', '#307834', '#3e8f42', '#2a6c2e']);

    const savannaBarkTex = this.createBarkTex(401, ['#473a2d', '#614f3d', '#75604b', '#544435'], 'scaly');
    const savannaLeafTex = this.createFoliageTex(402, ['#5e7332', '#738a3e', '#88a14a', '#687e38']);
    const savannaGrassTex = this.createFoliageTex(403, ['#94913c', '#b0a647', '#c7b854', '#7d8536']);

    const fernCuboidTex = this.createFernCuboidTex();
    const cycadRingBarkTex = this.createBarkTex(411, ['#3e2e1f', '#5a432e', '#70553c', '#4c3826'], 'ringed');
    const equisetitesTex = this.createEquisetitesCulmTex();
    const marchantitesTex = this.createFoliageTex(421, ['#365c27', '#4a7633', '#608f40', '#749944', '#507c36']);
    const clubmossTex = this.createFoliageTex(422, ['#3d6a29', '#528535', '#689e42', '#47782f']);

    const makeMat = (
      map: THREE.CanvasTexture,
      roughness: number,
      windOpts?: Parameters<typeof FoliageWindShader.apply>[2]
    ): THREE.MeshStandardMaterial => {
      const m = new THREE.MeshStandardMaterial({
        map,
        vertexColors: true,
        roughness,
        metalness: 0.0,
      });
      if (windOpts) {
        FoliageWindShader.apply(m, windUniforms, windOpts);
      }
      return m;
    };

    this.cache = {
      // 1. Umbrella Araucaria
      umbrellaAraucariaTrunkGeo: this.buildUmbrellaAraucariaTrunkGeo(),
      umbrellaAraucariaCanopyGeo: this.buildUmbrellaAraucariaCanopyGeo(),
      umbrellaAraucariaTrunkMat: makeMat(araucariaBarkTex, 0.92, {
        bendScale: 0.018, flutterAmp: 0.0, enableParting: false, cacheKey: 'pfm_araucaria_trunk',
      }),
      umbrellaAraucariaCanopyMat: makeMat(araucariaLeafTex, 0.85, {
        bendScale: 0.018, flutterAmp: 0.045, enableParting: false, cacheKey: 'pfm_araucaria_canopy',
      }),

      // 2. Austrosequoia wintonensis
      austrosequoiaTrunkGeo: this.buildAustrosequoiaTrunkGeo(),
      austrosequoiaCanopyGeo: this.buildAustrosequoiaCanopyGeo(),
      austrosequoiaTrunkMat: makeMat(austroBarkTex, 0.93, {
        bendScale: 0.016, flutterAmp: 0.0, enableParting: false, cacheKey: 'pfm_austro_trunk',
      }),
      austrosequoiaCanopyMat: makeMat(austroLeafTex, 0.84, {
        bendScale: 0.016, flutterAmp: 0.052, enableParting: false, cacheKey: 'pfm_austro_canopy',
      }),

      // 3. Ginkgo wintonensis
      ginkgoWintonTrunkGeo: this.buildGinkgoWintonTrunkGeo(),
      ginkgoWintonCanopyGeo: this.buildGinkgoWintonCanopyGeo(),
      ginkgoWintonTrunkMat: makeMat(ginkgoBarkTex, 0.90, {
        bendScale: 0.026, flutterAmp: 0.0, enableParting: false, cacheKey: 'pfm_ginkgo_trunk',
      }),
      ginkgoWintonCanopyMat: makeMat(ginkgoLeafTex, 0.80, {
        bendScale: 0.026, flutterAmp: 0.062, enableParting: false, cacheKey: 'pfm_ginkgo_canopy',
      }),

      // 4. Lovellea wintonensis
      lovelleaTrunkGeo: this.buildLovelleaTrunkGeo(),
      lovelleaCanopyGeo: this.buildLovelleaCanopyGeo(),
      lovelleaTrunkMat: makeMat(lovelleaBarkTex, 0.91, {
        bendScale: 0.028, flutterAmp: 0.0, enableParting: false, cacheKey: 'pfm_lovellea_trunk',
      }),
      lovelleaCanopyMat: makeMat(lovelleaLeafTex, 0.82, {
        bendScale: 0.028, flutterAmp: 0.058, enableParting: false, cacheKey: 'pfm_lovellea_canopy',
      }),

      // 5. Nothofagus
      nothofagusTrunkGeo: this.buildNothofagusTrunkGeo(),
      nothofagusCanopyGeo: this.buildNothofagusCanopyGeo(),
      nothofagusTrunkMat: makeMat(nothoBarkTex, 0.93, {
        bendScale: 0.024, flutterAmp: 0.0, enableParting: false, cacheKey: 'pfm_notho_trunk',
      }),
      nothofagusCanopyMat: makeMat(nothoLeafTex, 0.84, {
        bendScale: 0.024, flutterAmp: 0.056, enableParting: false, cacheKey: 'pfm_notho_canopy',
      }),

      // 6. Elatocladus / Southern Podocarp
      elatocladusTrunkGeo: this.buildElatocladusTrunkGeo(),
      elatocladusCanopyGeo: this.buildElatocladusCanopyGeo(),
      elatocladusTrunkMat: makeMat(elatoBarkTex, 0.93, {
        bendScale: 0.019, flutterAmp: 0.0, enableParting: false, cacheKey: 'pfm_elato_trunk',
      }),
      elatocladusCanopyMat: makeMat(elatoLeafTex, 0.85, {
        bendScale: 0.019, flutterAmp: 0.048, enableParting: false, cacheKey: 'pfm_elato_canopy',
      }),

      // 7. Araucarioxylon
      araucarioxylonTrunkGeo: this.buildAraucarioxylonTrunkGeo(),
      araucarioxylonCanopyGeo: this.buildAraucarioxylonCanopyGeo(),
      araucarioxylonTrunkMat: makeMat(araucarioxBarkTex, 0.92, {
        bendScale: 0.017, flutterAmp: 0.0, enableParting: false, cacheKey: 'pfm_araucariox_trunk',
      }),
      araucarioxylonCanopyMat: makeMat(araucarioxLeafTex, 0.85, {
        bendScale: 0.017, flutterAmp: 0.046, enableParting: false, cacheKey: 'pfm_araucariox_canopy',
      }),

      // 8. Fayum Mangrove
      mangroveTrunkGeo: this.buildMangroveTrunkGeo(),
      mangroveCanopyGeo: this.buildMangroveCanopyGeo(),
      mangroveTrunkMat: makeMat(mangroveBarkTex, 0.92, {
        bendScale: 0.022, flutterAmp: 0.0, enableParting: false, cacheKey: 'pfm_mangrove_trunk',
      }),
      mangroveCanopyMat: makeMat(mangroveLeafTex, 0.78, {
        bendScale: 0.022, flutterAmp: 0.054, enableParting: false, cacheKey: 'pfm_mangrove_canopy',
      }),

      // 9. Tropical Palm & Ceiba
      tropicalPalmTrunkGeo: this.buildTropicalPalmTrunkGeo(),
      tropicalPalmCrownGeo: this.buildTropicalPalmCrownGeo(),
      tropicalPalmTrunkMat: makeMat(palmBarkTex, 0.92, {
        bendScale: 0.032, flutterAmp: 0.0, enableParting: false, cacheKey: 'pfm_palm_trunk',
      }),
      tropicalPalmCrownMat: makeMat(palmLeafTex, 0.80, {
        bendScale: 0.032, flutterAmp: 0.068, enableParting: false, cacheKey: 'pfm_palm_crown',
      }),

      ceibaTrunkGeo: this.buildCeibaTrunkGeo(),
      ceibaCanopyGeo: this.buildCeibaCanopyGeo(),
      ceibaTrunkMat: makeMat(ceibaBarkTex, 0.91, {
        bendScale: 0.016, flutterAmp: 0.0, enableParting: false, cacheKey: 'pfm_ceiba_trunk',
      }),
      ceibaCanopyMat: makeMat(ceibaLeafTex, 0.82, {
        bendScale: 0.016, flutterAmp: 0.054, enableParting: false, cacheKey: 'pfm_ceiba_canopy',
      }),

      // 10. Miocene Savanna Tree & Grass
      savannaTreeTrunkGeo: this.buildSavannaTreeTrunkGeo(),
      savannaTreeCanopyGeo: this.buildSavannaTreeCanopyGeo(),
      savannaTreeTrunkMat: makeMat(savannaBarkTex, 0.93, {
        bendScale: 0.026, flutterAmp: 0.0, enableParting: false, cacheKey: 'pfm_savanna_trunk',
      }),
      savannaTreeCanopyMat: makeMat(savannaLeafTex, 0.86, {
        bendScale: 0.026, flutterAmp: 0.052, enableParting: false, cacheKey: 'pfm_savanna_canopy',
      }),

      savannaGrassGeo: this.buildSavannaGrassGeo(),
      savannaGrassMat: makeMat(savannaGrassTex, 0.88, {
        bendScale: 0.16, flutterAmp: 0.045, enableParting: true, partingStrength: 1.2, cacheKey: 'pfm_savanna_grass',
      }),

      // 11. Strict BoxGeometry Prehistoric Ground Cover
      boxGroundFernGeo: this.buildBoxGroundFernGeo(),
      boxGroundFernMat: makeMat(fernCuboidTex, 0.86, {
        bendScale: 0.14, flutterAmp: 0.042, enableParting: true, partingStrength: 1.25, cacheKey: 'pfm_box_fern',
      }),

      boxTreeFernTrunkGeo: this.buildBoxTreeFernTrunkGeo(),
      boxTreeFernCrownGeo: this.buildBoxTreeFernCrownGeo(),
      boxTreeFernTrunkMat: makeMat(cycadRingBarkTex, 0.95, {
        bendScale: 0.036, flutterAmp: 0.0, enableParting: false, cacheKey: 'pfm_box_tf_trunk',
      }),
      boxTreeFernCrownMat: makeMat(fernCuboidTex, 0.84, {
        bendScale: 0.042, flutterAmp: 0.052, enableParting: true, partingStrength: 0.72, cacheKey: 'pfm_box_tf_crown',
      }),

      bennettitaleanTrunkGeo: this.buildBennettitaleanTrunkGeo(),
      bennettitaleanCrownGeo: this.buildBennettitaleanCrownGeo(),
      bennettitaleanTrunkMat: makeMat(cycadRingBarkTex, 0.94, {
        bendScale: 0.02, flutterAmp: 0.0, enableParting: false, cacheKey: 'pfm_bennett_trunk',
      }),
      bennettitaleanCrownMat: makeMat(fernCuboidTex, 0.82, {
        bendScale: 0.072, flutterAmp: 0.04, enableParting: true, partingStrength: 0.95, cacheKey: 'pfm_bennett_crown',
      }),

      boxEquisetitesGeo: this.buildBoxEquisetitesGeo(),
      boxEquisetitesMat: makeMat(equisetitesTex, 0.85, {
        bendScale: 0.14, flutterAmp: 0.044, enableParting: true, partingStrength: 1.15, cacheKey: 'pfm_box_equisetites',
      }),

      marchantitesMatGeo: this.buildMarchantitesMatGeo(),
      marchantitesMat: makeMat(marchantitesTex, 0.95),

      floweringShrubGeo: this.buildFloweringShrubGeo(),
      floweringShrubMat: makeMat(lovelleaLeafTex, 0.82, {
        bendScale: 0.12, flutterAmp: 0.038, enableParting: true, partingStrength: 1.05, cacheKey: 'pfm_flower_shrub',
      }),

      boxClubmossGeo: this.buildBoxClubmossGeo(),
      boxClubmossMat: makeMat(clubmossTex, 0.88, {
        bendScale: 0.12, flutterAmp: 0.032, enableParting: true, partingStrength: 0.95, cacheKey: 'pfm_box_clubmoss',
      }),
    };

    return this.cache;
  }

  public static dispose(): void {
    if (!this.cache) return;
    const b = this.cache;
    for (const val of Object.values(b)) {
      if (val && typeof (val as { dispose?: () => void }).dispose === 'function') {
        (val as { dispose: () => void }).dispose();
      }
    }
    for (const tex of this.textures) tex.dispose();
    this.textures = [];
    this.cache = null;
  }
}
