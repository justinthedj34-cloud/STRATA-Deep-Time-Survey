import * as THREE from 'three';
import { FoliageWindShader, FoliageWindUniforms } from './FoliageWindShader';

export interface IceAgeFloraBundle {
  // Boreal Snow-Laden Picea Spruce (split trunk + tiered snow-draped canopy for toppling & browsing)
  piceaTrunkGeo: THREE.BufferGeometry;
  piceaCanopyGeo: THREE.BufferGeometry;
  piceaTrunkMat: THREE.MeshStandardMaterial;
  piceaCanopyMat: THREE.MeshStandardMaterial;

  // Tundra Willow Shrub (crossed woody twigs + frost-dusted leaves)
  willowGeo: THREE.BufferGeometry;
  willowMat: THREE.MeshStandardMaterial;

  // Golden-Ochre Frost-Dusted Mammoth Steppe Grass Tuft
  steppeGrassGeo: THREE.BufferGeometry;
  steppeGrassMat: THREE.MeshStandardMaterial;

  // Laurentide Glacier Fractured Blue-White Ice Serac Spire / Wall Block
  glacierSeracGeo: THREE.BufferGeometry;
  glacierIceMat: THREE.MeshStandardMaterial;

  // Canadian Shield Ice-Erratic Granite Boulder (snow-capped)
  erraticBoulderGeo: THREE.BufferGeometry;
  erraticMat: THREE.MeshStandardMaterial;

  // Wally's Beach Loess Fossil Trackway Slab (Mammuthus / Equus / Camelops tracks)
  trackwaySlabGeo: THREE.BufferGeometry;
  trackwaySlabMat: THREE.MeshStandardMaterial;

  // Topple / Regrowth Props (compatible with FloraLifecycleSystem & TreeToppleSystem)
  stumpGeo: THREE.BufferGeometry;
  brokenStumpGeo: THREE.BufferGeometry;
  woodPropMat: THREE.MeshStandardMaterial;
  fallenLogGeo: THREE.BufferGeometry;
  saplingGeo: THREE.BufferGeometry;
  saplingMat: THREE.MeshStandardMaterial;
}

interface BoxPart {
  size: [number, number, number];
  pos: [number, number, number];
  rot?: [number, number, number];
  uvTile?: [number, number, number, number]; // [u0, v0, u1, v1]
}

function mergeBoxParts(parts: BoxPart[]): THREE.BufferGeometry {
  const geos: THREE.BufferGeometry[] = [];
  const mat4 = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const pos = new THREE.Vector3();
  const scale = new THREE.Vector3(1, 1, 1);

  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    const b = new THREE.BoxGeometry(p.size[0], p.size[1], p.size[2]);
    pos.set(p.pos[0], p.pos[1], p.pos[2]);
    if (p.rot) {
      euler.set(p.rot[0], p.rot[1], p.rot[2]);
      quat.setFromEuler(euler);
    } else {
      quat.identity();
    }
    mat4.compose(pos, quat, scale);
    b.applyMatrix4(mat4);

    if (p.uvTile) {
      const [u0, v0, u1, v1] = p.uvTile;
      const uv = b.attributes.uv;
      for (let k = 0; k < uv.count; k++) {
        uv.setXY(
          k,
          u0 + uv.getX(k) * (u1 - u0),
          v0 + uv.getY(k) * (v1 - v0)
        );
      }
    }

    const nonIdx = b.toNonIndexed();
    b.dispose();
    geos.push(nonIdx);
  }

  let totalVerts = 0;
  for (let i = 0; i < geos.length; i++) {
    totalVerts += geos[i].attributes.position.count;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);

  let offset = 0;
  for (let i = 0; i < geos.length; i++) {
    const g = geos[i];
    if (!g.attributes.normal) g.computeVertexNormals();
    const count = g.attributes.position.count;
    positions.set(g.attributes.position.array as Float32Array, offset * 3);
    normals.set(g.attributes.normal.array as Float32Array, offset * 3);
    uvs.set(g.attributes.uv.array as Float32Array, offset * 2);
    offset += count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.computeBoundingSphere();
  return merged;
}

function makePixelTex(
  w: number,
  h: number,
  paint: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  paint(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * BlockbenchIceAgeFlora.ts
 * 100% Strict Blockbench (THREE.BoxGeometry ONLY + NearestFilter pixel textures)
 * Pleistocene Ice Age flora, glacial ice seracs, Canadian Shield erratics & Wally's Beach trackway slabs:
 * - Snow-laden Picea Boreal Spruce
 * - Frost-dusted Tundra Willow Shrubs
 * - Golden-Ochre Mammoth Steppe Grass Tufts
 * - Towering Fractured Blue-White Laurentide Glacier Ice Spires
 * - Snow-Capped Glacial Erratic Boulders
 * - Wally's Beach Loess Fossil Trackway Slabs (Mammuthus, Equus, Camelops)
 */
class BlockbenchIceAgeFloraFactory {
  private bundle: IceAgeFloraBundle | null = null;
  private textures: THREE.CanvasTexture[] = [];

  public getBundle(wind: FoliageWindUniforms): IceAgeFloraBundle {
    if (this.bundle) return this.bundle;

    // 1. Picea Spruce Bark Texture (dark furrowed boreal spruce bark)
    const barkTex = makePixelTex(32, 32, (ctx) => {
      ctx.fillStyle = '#47362b';
      ctx.fillRect(0, 0, 32, 32);
      for (let y = 0; y < 32; y++) {
        for (let x = 0; x < 32; x++) {
          const n = ((x * 53 + y * 97) % 19) / 19;
          if (x % 4 === 0 && n < 0.72) {
            ctx.fillStyle = '#2d2119';
            ctx.fillRect(x, y, 1, 1);
          } else if (n > 0.78) {
            ctx.fillStyle = '#634d3e';
            ctx.fillRect(x, y, 1, 1);
          }
          // Light frosty lichen flecks on upper bark
          if (y < 6 && n > 0.68) {
            ctx.fillStyle = '#d4e2ea';
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
    });
    this.textures.push(barkTex);

    // 2. Snow-Laden Picea Spruce Foliage Atlas (top half = snow-frosted cap, bottom half = dark boreal spruce needles)
    const spruceLeafTex = makePixelTex(32, 32, (ctx) => {
      // Bottom half: deep boreal evergreen needles
      ctx.fillStyle = '#244535';
      ctx.fillRect(0, 16, 32, 16);
      for (let y = 16; y < 32; y++) {
        for (let x = 0; x < 32; x++) {
          const n = ((x * 37 + y * 83) % 23) / 23;
          if (n < 0.3) ctx.fillStyle = '#183125';
          else if (n > 0.78) ctx.fillStyle = '#365f48';
          else if (n > 0.70 && y < 21) ctx.fillStyle = '#dcecf2';
          else continue;
          ctx.fillRect(x, y, 1, 1);
        }
      }
      // Top half: crisp packed snow blanket draped over spruce boughs
      ctx.fillStyle = '#e5f2f8';
      ctx.fillRect(0, 0, 32, 16);
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 32; x++) {
          const n = ((x * 41 + y * 67) % 17) / 17;
          if (y >= 13 && n < 0.55) ctx.fillStyle = '#2a4d3b';
          else if (n < 0.25) ctx.fillStyle = '#c4dfec';
          else if (n > 0.75) ctx.fillStyle = '#f6fbff';
          else continue;
          ctx.fillRect(x, y, 1, 1);
        }
      }
    });
    this.textures.push(spruceLeafTex);

    // 3. Tundra Willow Shrub Alpha Card Texture
    const willowTex = makePixelTex(32, 32, (ctx) => {
      ctx.clearRect(0, 0, 32, 32);
      // Woody dwarf-willow branching stems
      ctx.fillStyle = '#5c4635';
      ctx.fillRect(15, 18, 2, 14);
      ctx.fillRect(10, 14, 2, 10);
      ctx.fillRect(20, 15, 2, 9);
      ctx.fillRect(6, 12, 5, 2);
      ctx.fillRect(21, 13, 5, 2);
      // Silvery-olive tundra willow leaf clusters + frost tips
      const clusters: [number, number, number, number][] = [
        [3, 8, 9, 8],
        [10, 4, 12, 10],
        [19, 7, 10, 9],
        [6, 14, 9, 7],
        [17, 15, 9, 6],
      ];
      for (const [cx, cy, cw, ch] of clusters) {
        for (let y = cy; y < cy + ch; y++) {
          for (let x = cx; x < cx + cw; x++) {
            const n = ((x * 29 + y * 61) % 13) / 13;
            if (n < 0.14) continue;
            if (y <= cy + 1 && n > 0.45) ctx.fillStyle = '#dfe9ed'; // frost rim
            else if (n > 0.72) ctx.fillStyle = '#8aa178';
            else if (n < 0.38) ctx.fillStyle = '#516646';
            else ctx.fillStyle = '#6f8460';
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
    });
    this.textures.push(willowTex);

    // 4. Golden-Ochre Frost-Dusted Mammoth Steppe Grass Tuft Alpha Card Texture
    const grassTex = makePixelTex(32, 32, (ctx) => {
      ctx.clearRect(0, 0, 32, 32);
      const blades = [
        { bx: 5, h: 17, lean: -2 },
        { bx: 8, h: 22, lean: -1 },
        { bx: 11, h: 25, lean: -1 },
        { bx: 14, h: 27, lean: 0 },
        { bx: 17, h: 26, lean: 1 },
        { bx: 20, h: 23, lean: 1 },
        { bx: 23, h: 19, lean: 2 },
        { bx: 26, h: 15, lean: 2 },
      ];
      for (const b of blades) {
        for (let i = 0; i < b.h; i++) {
          const y = 31 - i;
          const x = Math.max(0, Math.min(30, Math.round(b.bx + (b.lean * i) / b.h)));
          const t = i / b.h;
          if (t > 0.85) ctx.fillStyle = '#e7eff2'; // crisp rime frost on tips
          else if (t > 0.45) ctx.fillStyle = '#d4ad5b'; // golden ochre steppe sedge
          else if (t > 0.20) ctx.fillStyle = '#a8833e';
          else ctx.fillStyle = '#735a2d';
          ctx.fillRect(x, y, 2, 1);
        }
      }
    });
    this.textures.push(grassTex);

    // 5. Fractured Blue-White Laurentide Glacier Ice Texture (NearestFilter faceted serac ice!)
    const glacierTex = makePixelTex(32, 32, (ctx) => {
      ctx.fillStyle = '#92d4ee';
      ctx.fillRect(0, 0, 32, 32);
      for (let y = 0; y < 32; y++) {
        const strata = Math.sin(y * 0.42) * 0.5 + 0.5;
        for (let x = 0; x < 32; x++) {
          const n = ((x * 47 + y * 113) % 29) / 29;
          if (y < 6) {
            ctx.fillStyle = n > 0.3 ? '#edf9ff' : '#d2effa'; // snow cornice cap
          } else if ((x + Math.floor(y * 0.5)) % 9 === 0 && n < 0.72) {
            ctx.fillStyle = '#2d7ea8'; // deep blue fracture seam
          } else if (strata > 0.65 || n > 0.78) {
            ctx.fillStyle = '#c8eefc';
          } else if (n < 0.25) {
            ctx.fillStyle = '#5bb0d6';
          } else {
            ctx.fillStyle = '#89cde8';
          }
          ctx.fillRect(x, y, 1, 1);
        }
      }
    });
    this.textures.push(glacierTex);

    // 6. Canadian Shield Glacial Erratic Granite Boulder Texture (snow-dusted grey-pink granite)
    const erraticTex = makePixelTex(32, 32, (ctx) => {
      ctx.fillStyle = '#6c7278';
      ctx.fillRect(0, 0, 32, 32);
      for (let y = 0; y < 32; y++) {
        for (let x = 0; x < 32; x++) {
          const n = ((x * 71 + y * 43) % 23) / 23;
          if (y < 7 && n > 0.22) ctx.fillStyle = '#e5f0f5'; // snow cap
          else if (n < 0.22) ctx.fillStyle = '#484e54';
          else if (n > 0.80) ctx.fillStyle = '#988c86'; // pink-grey feldspar fleck
          else ctx.fillStyle = '#6d7379';
          ctx.fillRect(x, y, 1, 1);
        }
      }
    });
    this.textures.push(erraticTex);

    // 7. Wally's Beach Loess Fossil Trackway Slab Texture (silt/loess with Mammoth, Horse & Camel tracks)
    const trackTex = makePixelTex(32, 32, (ctx) => {
      ctx.fillStyle = '#bda988';
      ctx.fillRect(0, 0, 32, 32);
      for (let y = 0; y < 32; y++) {
        for (let x = 0; x < 32; x++) {
          const n = ((x * 31 + y * 59) % 19) / 19;
          if (n < 0.22) ctx.fillStyle = '#a48f6e';
          else if (n > 0.82) ctx.fillStyle = '#d8ccb2';
          else continue;
          ctx.fillRect(x, y, 1, 1);
        }
      }
      // Deep round Mammuthus footprint basin (bottom-left)
      ctx.fillStyle = '#695840';
      ctx.fillRect(5, 16, 10, 10);
      ctx.fillStyle = '#4e3f2d';
      ctx.fillRect(7, 18, 6, 6);
      // Crisp Equus conversidens U-hoof print (top-right)
      ctx.fillStyle = '#5c4b36';
      ctx.fillRect(19, 5, 6, 6);
      ctx.fillStyle = '#bda988';
      ctx.fillRect(21, 8, 2, 3);
      // Cloven Camelops pad print (bottom-right)
      ctx.fillStyle = '#5c4b36';
      ctx.fillRect(20, 19, 3, 7);
      ctx.fillRect(24, 19, 3, 7);
    });
    this.textures.push(trackTex);

    // =========================================================================
    // STRICT BoxGeometry ONLY ASSEMBLIES
    // =========================================================================

    // A. Snow-Laden Picea Spruce Trunk
    const piceaTrunkGeo = mergeBoxParts([
      { size: [0.68, 1.4, 0.68], pos: [0, 0.6, 0] },
      { size: [0.52, 4.2, 0.52], pos: [0, 3.2, 0] },
      { size: [0.36, 4.0, 0.36], pos: [0, 6.8, 0] },
      { size: [0.22, 2.4, 0.22], pos: [0, 9.6, 0] },
      // Buttress roots embedded -0.2m
      { size: [0.32, 0.7, 0.62], pos: [0, 0.15, 0.34], rot: [0.35, 0, 0] },
      { size: [0.32, 0.7, 0.62], pos: [0, 0.15, -0.34], rot: [-0.35, 0, 0] },
      { size: [0.62, 0.7, 0.32], pos: [0.34, 0.15, 0], rot: [0, 0, -0.35] },
      { size: [0.62, 0.7, 0.32], pos: [-0.34, 0.15, 0], rot: [0, 0, 0.35] },
    ]);

    // B. Snow-Laden Picea Spruce Tiered Canopy (evergreen boughs bottom UV + thick snow caps top UV)
    const piceaCanopyGeo = mergeBoxParts([
      // Tier 1 (lowest wide boughs + snow shelf)
      { size: [3.9, 1.35, 3.9], pos: [0, 2.8, 0], rot: [0, 0.12, 0], uvTile: [0, 0, 1, 0.5] },
      { size: [3.6, 0.38, 3.6], pos: [0, 3.55, 0], rot: [0, 0.12, 0], uvTile: [0, 0.5, 1, 1] },
      // Tier 2
      { size: [3.2, 1.4, 3.2], pos: [0, 4.5, 0], rot: [0, 0.52, 0], uvTile: [0, 0, 1, 0.5] },
      { size: [2.95, 0.38, 2.95], pos: [0, 5.26, 0], rot: [0, 0.52, 0], uvTile: [0, 0.5, 1, 1] },
      // Tier 3
      { size: [2.45, 1.35, 2.45], pos: [0, 6.2, 0], rot: [0, 0.22, 0], uvTile: [0, 0, 1, 0.5] },
      { size: [2.25, 0.36, 2.25], pos: [0, 6.94, 0], rot: [0, 0.22, 0], uvTile: [0, 0.5, 1, 1] },
      // Tier 4
      { size: [1.7, 1.35, 1.7], pos: [0, 7.85, 0], rot: [0, 0.78, 0], uvTile: [0, 0, 1, 0.5] },
      { size: [1.55, 0.34, 1.55], pos: [0, 8.56, 0], rot: [0, 0.78, 0], uvTile: [0, 0.5, 1, 1] },
      // Crown spire + snow tip
      { size: [1.0, 1.35, 1.0], pos: [0, 9.45, 0], rot: [0, 0.35, 0], uvTile: [0, 0, 1, 0.5] },
      { size: [0.64, 0.85, 0.64], pos: [0, 10.45, 0], rot: [0, 0.15, 0], uvTile: [0, 0.5, 1, 1] },
    ]);

    // C. Crossed-Box Tundra Willow Shrub (ultra-thin BoxGeometry cards)
    const willowGeo = mergeBoxParts([
      { size: [1.55, 1.25, 0.04], pos: [0, 0.56, 0], rot: [0, 0.2, 0] },
      { size: [1.55, 1.25, 0.04], pos: [0, 0.56, 0], rot: [0, 1.25, 0] },
      { size: [1.45, 1.15, 0.04], pos: [0, 0.52, 0], rot: [0, 2.3, 0] },
    ]);

    // D. Crossed-Box Golden Mammoth Steppe Grass Tuft
    const steppeGrassGeo = mergeBoxParts([
      { size: [1.15, 0.88, 0.03], pos: [0, 0.40, 0], rot: [0, 0.15, 0] },
      { size: [1.15, 0.88, 0.03], pos: [0, 0.40, 0], rot: [0, 1.22, 0] },
      { size: [1.05, 0.80, 0.03], pos: [0.18, 0.36, -0.14], rot: [0, 2.28, 0] },
    ]);

    // E. Fractured Blue-White Laurentide Glacier Ice Serac Spire (Towering stepped cuboids!)
    const glacierSeracGeo = mergeBoxParts([
      { size: [5.4, 8.2, 4.6], pos: [0, 3.6, 0], rot: [0.02, 0.12, -0.03] },
      { size: [3.8, 12.6, 3.4], pos: [-1.1, 5.8, 0.5], rot: [-0.04, 0.34, 0.05] },
      { size: [3.4, 10.4, 3.2], pos: [1.5, 4.8, -0.6], rot: [0.05, -0.28, -0.04] },
      { size: [2.3, 15.2, 2.2], pos: [-0.4, 7.2, -0.3], rot: [-0.03, 0.52, 0.02] },
      { size: [4.2, 4.0, 3.6], pos: [0.7, 1.6, 1.4], rot: [0.06, 0.18, 0.04] },
    ]);

    // F. Snow-Capped Glacial Erratic Boulder
    const erraticBoulderGeo = mergeBoxParts([
      { size: [2.4, 1.55, 2.0], pos: [0, 0.58, 0], rot: [0.03, 0.25, -0.04] },
      { size: [1.65, 1.15, 1.48], pos: [0.45, 0.98, -0.28], rot: [-0.08, 0.72, 0.06] },
      { size: [1.25, 0.85, 1.32], pos: [-0.55, 0.62, 0.36], rot: [0.06, -0.45, -0.08] },
    ]);

    // G. Wally's Beach Loess Fossil Trackway Slab (low flat silt block flush with riverbank)
    const trackwaySlabGeo = mergeBoxParts([
      { size: [3.2, 0.26, 2.6], pos: [0, 0.04, 0], rot: [0, 0.1, 0] },
      { size: [1.8, 0.22, 1.6], pos: [0.85, 0.03, 0.65], rot: [0, 0.45, 0] },
    ]);

    // H. Broken Spruce Stump, Fallen Log & Sapling
    const stumpGeo = mergeBoxParts([
      { size: [0.68, 0.92, 0.68], pos: [0, 0.4, 0] },
      { size: [0.24, 0.38, 0.22], pos: [-0.16, 0.95, 0.12], rot: [0.12, 0.2, 0.08] },
      { size: [0.20, 0.28, 0.22], pos: [0.18, 0.88, -0.10], rot: [-0.14, 0, -0.1] },
    ]);

    const fallenLogGeo = mergeBoxParts([
      { size: [0.54, 0.54, 5.4], pos: [0, 0.24, 2.9], rot: [0.02, 0, 0] },
      { size: [0.38, 0.38, 3.2], pos: [0.04, 0.22, 6.8], rot: [0, 0.04, 0] },
      { size: [0.24, 0.24, 1.4], pos: [0.42, 0.26, 4.4], rot: [0, 0.45, 0.1] },
    ]);

    const saplingGeo = mergeBoxParts([
      { size: [0.14, 1.2, 0.14], pos: [0, 0.55, 0], uvTile: [0, 0, 1, 0.5] },
      { size: [0.95, 0.68, 0.95], pos: [0, 1.05, 0], uvTile: [0, 0, 1, 0.5] },
      { size: [0.68, 0.62, 0.68], pos: [0, 1.62, 0], uvTile: [0, 0.5, 1, 1] },
    ]);

    // Materials
    const piceaTrunkMat = new THREE.MeshStandardMaterial({
      map: barkTex,
      roughness: 0.92,
      metalness: 0.02,
    });
    const piceaCanopyMat = new THREE.MeshStandardMaterial({
      map: spruceLeafTex,
      roughness: 0.84,
      metalness: 0.02,
    });
    FoliageWindShader.apply(piceaCanopyMat, wind, {
      bendScale: 0.022,
      flutterAmp: 0.025,
      isCardFoliage: true,
      enableParting: false,
      cacheKey: 'ice_picea_wind_v1',
    });

    const willowMat = new THREE.MeshStandardMaterial({
      map: willowTex,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.88,
      metalness: 0.0,
    });
    FoliageWindShader.apply(willowMat, wind, {
      bendScale: 0.09,
      flutterAmp: 0.035,
      isCardFoliage: true,
      enableParting: true,
      partingStrength: 0.85,
      cacheKey: 'ice_willow_wind_v1',
    });

    const steppeGrassMat = new THREE.MeshStandardMaterial({
      map: grassTex,
      alphaTest: 0.4,
      side: THREE.DoubleSide,
      roughness: 0.9,
      metalness: 0.0,
    });
    FoliageWindShader.apply(steppeGrassMat, wind, {
      bendScale: 0.14,
      flutterAmp: 0.055,
      isCardFoliage: true,
      enableParting: true,
      partingStrength: 1.15,
      cacheKey: 'ice_steppe_grass_wind_v1',
    });

    const glacierIceMat = new THREE.MeshStandardMaterial({
      map: glacierTex,
      color: 0xe6f8ff,
      roughness: 0.24,
      metalness: 0.08,
    });

    const erraticMat = new THREE.MeshStandardMaterial({
      map: erraticTex,
      roughness: 0.88,
      metalness: 0.04,
    });

    const trackwaySlabMat = new THREE.MeshStandardMaterial({
      map: trackTex,
      roughness: 0.92,
      metalness: 0.02,
    });

    const saplingMat = new THREE.MeshStandardMaterial({
      map: spruceLeafTex,
      roughness: 0.85,
      metalness: 0.02,
    });

    this.bundle = {
      piceaTrunkGeo,
      piceaCanopyGeo,
      piceaTrunkMat,
      piceaCanopyMat,
      willowGeo,
      willowMat,
      steppeGrassGeo,
      steppeGrassMat,
      glacierSeracGeo,
      glacierIceMat,
      erraticBoulderGeo,
      erraticMat,
      trackwaySlabGeo,
      trackwaySlabMat,
      stumpGeo,
      brokenStumpGeo: stumpGeo,
      woodPropMat: piceaTrunkMat,
      fallenLogGeo,
      saplingGeo,
      saplingMat,
    };

    return this.bundle;
  }

  public dispose(): void {
    if (!this.bundle) return;
    const b = this.bundle;
    b.piceaTrunkGeo.dispose();
    b.piceaCanopyGeo.dispose();
    b.piceaTrunkMat.dispose();
    b.piceaCanopyMat.dispose();
    b.willowGeo.dispose();
    b.willowMat.dispose();
    b.steppeGrassGeo.dispose();
    b.steppeGrassMat.dispose();
    b.glacierSeracGeo.dispose();
    b.glacierIceMat.dispose();
    b.erraticBoulderGeo.dispose();
    b.erraticMat.dispose();
    b.trackwaySlabGeo.dispose();
    b.trackwaySlabMat.dispose();
    b.stumpGeo.dispose();
    b.fallenLogGeo.dispose();
    b.saplingGeo.dispose();
    b.saplingMat.dispose();
    for (let i = 0; i < this.textures.length; i++) {
      this.textures[i].dispose();
    }
    this.textures = [];
    this.bundle = null;
  }
}

export const BlockbenchIceAgeFlora = new BlockbenchIceAgeFloraFactory();
