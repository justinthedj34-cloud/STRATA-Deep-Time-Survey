/**
 * ProceduralPBRTextures.ts
 * 512x512 Photoshop-grade procedural PBR texture synthesizer (map + Sobel normalMap + roughnessMap)
 * for Cretaceous ground strata, specular normal-mapped water ripples, hero Blockbench creature skins,
 * and 64x64 glossy wet eyes.
 *
 * Strictly zero external network assets and NEVER returns undefined map slots.
 */

import * as THREE from 'three';
import { Species } from '../types/paleo';

export interface PBRTextureBundle {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  aoMap?: THREE.CanvasTexture;
}

export interface GroundPBRSet {
  wetTidelineSand: PBRTextureBundle;
  dryBeachSand: PBRTextureBundle;
  floodplainSoilGrass: PBRTextureBundle;
  sandstoneStrata: PBRTextureBundle;
}

// Fast deterministic integer hash -> [0, 1]
function hash2i(ix: number, iy: number, seed: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

// Tileable 2D value noise on [0, period)
function tileNoise(u: number, v: number, period: number, seed: number): number {
  const x = u * period;
  const y = v * period;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const ix0 = ((x0 % period) + period) % period;
  const iy0 = ((y0 % period) + period) % period;
  const ix1 = (ix0 + 1) % period;
  const iy1 = (iy0 + 1) % period;

  const n00 = hash2i(ix0, iy0, seed);
  const n10 = hash2i(ix1, iy0, seed);
  const n01 = hash2i(ix0, iy1, seed);
  const n11 = hash2i(ix1, iy1, seed);

  const nx0 = n00 + (n10 - n00) * sx;
  const nx1 = n01 + (n11 - n01) * sx;
  return nx0 + (nx1 - nx0) * sy;
}

function tileFbm(u: number, v: number, basePeriod: number, octaves: number, seed: number): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let p = basePeriod;
  for (let o = 0; o < octaves; o++) {
    sum += tileNoise(u, v, p, seed + o * 97) * amp;
    norm += amp;
    amp *= 0.5;
    p *= 2;
  }
  return sum / Math.max(0.0001, norm);
}

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

function parseHexRGB(hex: string): [number, number, number] {
  const c = new THREE.Color(hex);
  return [Math.round(c.r * 255), Math.round(c.g * 255), Math.round(c.b * 255)];
}

function makeCanvasTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeat = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 8;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Converts a scalar heightfield (size x size, values in [0, 1]) into a tangent-space
 * Sobel normal map canvas (seamless wrap-around).
 */
export function buildSobelNormalCanvas(
  heightField: Float32Array,
  size: number,
  strength: number
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const out = img.data;
  const mask = size - 1;

  for (let y = 0; y < size; y++) {
    const ym = (y - 1) & mask;
    const yp = (y + 1) & mask;
    const rowM = ym * size;
    const row0 = y * size;
    const rowP = yp * size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1) & mask;
      const xp = (x + 1) & mask;

      const tl = heightField[rowM + xm];
      const t = heightField[rowM + x];
      const tr = heightField[rowM + xp];
      const l = heightField[row0 + xm];
      const r = heightField[row0 + xp];
      const bl = heightField[rowP + xm];
      const b = heightField[rowP + x];
      const br = heightField[rowP + xp];

      const gx = (tr + 2 * r + br) - (tl + 2 * l + bl);
      const gy = (bl + 2 * b + br) - (tl + 2 * t + tr);

      let nx = -gx * strength;
      let ny = -gy * strength;
      const nz = 1.0;
      const invLen = 1.0 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;
      const nzN = nz * invLen;

      const idx = (row0 + x) * 4;
      out[idx] = clampByte((nx * 0.5 + 0.5) * 255);
      out[idx + 1] = clampByte((ny * 0.5 + 0.5) * 255);
      out[idx + 2] = clampByte((nzN * 0.5 + 0.5) * 255);
      out[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

function buildRoughnessCanvas(roughField: Float32Array, size: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const out = img.data;
  for (let i = 0; i < size * size; i++) {
    const g = clampByte(roughField[i] * 255);
    const idx = i * 4;
    out[idx] = g;
    out[idx + 1] = g;
    out[idx + 2] = g;
    out[idx + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/**
 * Derives cavity Ambient Occlusion (AO) directly from a normalized heightfield
 * so scale grooves, skin creases, osteoderm seams, and muscle furrows hold deep natural contact shading.
 */
export function buildAoCanvas(
  heightField: Float32Array,
  size: number,
  contrast = 1.65,
  floorVal = 0.36
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const out = img.data;
  const mask = size - 1;

  for (let y = 0; y < size; y++) {
    const ym2 = (y - 2) & mask;
    const yp2 = (y + 2) & mask;
    const row = y * size;
    for (let x = 0; x < size; x++) {
      const xm2 = (x - 2) & mask;
      const xp2 = (x + 2) & mask;
      const center = heightField[row + x];
      const neighborhood =
        (heightField[ym2 * size + x] +
          heightField[yp2 * size + x] +
          heightField[row + xm2] +
          heightField[row + xp2]) *
        0.25;
      // Crevices sit below surrounding height + low overall relief gets subtle cavity shadow
      const cavity = Math.max(0, neighborhood - center) * contrast;
      const heightShade = 0.65 + 0.35 * center;
      const ao = Math.max(floorVal, Math.min(1.0, heightShade - cavity));
      const g = clampByte(ao * 255);
      const idx = (row + x) * 4;
      out[idx] = g;
      out[idx + 1] = g;
      out[idx + 2] = g;
      out[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

// =============================================================================
// 1. 512x512 PHOTOSHOP-GRADE PBR GROUND TEXTURES
// =============================================================================
let cachedGroundSet: GroundPBRSet | null = null;

function synthesizeGroundLayer(
  kind: 'wet_sand' | 'dry_sand' | 'floodplain' | 'sandstone'
): PBRTextureBundle {
  const size = 512;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const ctx = albedoCanvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const px = img.data;
  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const i = y * size + x;
      const p4 = i * 4;

      if (kind === 'wet_sand') {
        const warp = tileFbm(u, v, 4, 3, 11) * 0.08;
        const ripple = Math.sin((v * 14 + warp * 8) * Math.PI * 2) * 0.5 + 0.5;
        const grain = tileFbm(u, v, 32, 3, 29);
        const micro = hash2i(x, y, 47);
        const puddle = tileFbm(u, v, 6, 3, 61);
        const h = ripple * 0.36 + grain * 0.44 + micro * 0.2;
        height[i] = h;
        // Darkened damp tideline sand with very low roughness in wet troughs
        const damp = 0.72 + 0.28 * ripple;
        const r = (92 + grain * 26 + micro * 10) * damp;
        const g = (78 + grain * 22 + micro * 9) * damp;
        const b = (61 + grain * 18 + micro * 8) * damp;
        px[p4] = clampByte(r);
        px[p4 + 1] = clampByte(g);
        px[p4 + 2] = clampByte(b);
        px[p4 + 3] = 255;
        rough[i] = puddle > 0.52 ? 0.16 + grain * 0.12 : 0.28 + grain * 0.14;
      } else if (kind === 'dry_sand') {
        const warp = tileFbm(u, v, 4, 3, 101) * 0.06;
        const windRipple = Math.sin((u * 10 + v * 4 + warp * 12) * Math.PI * 2) * 0.5 + 0.5;
        const fine = tileFbm(u, v, 24, 4, 131);
        const sparkle = hash2i(x, y, 157);
        const pebbleMask = tileNoise(u, v, 48, 179);
        const isPebble = pebbleMask > 0.91 ? (pebbleMask - 0.91) * 11.0 : 0;
        const h = windRipple * 0.32 + fine * 0.38 + sparkle * 0.12 + isPebble * 0.35;
        height[i] = Math.min(1, h);

        let r = 188 + windRipple * 18 + (fine - 0.5) * 32 + (sparkle - 0.5) * 18;
        let g = 160 + windRipple * 15 + (fine - 0.5) * 26 + (sparkle - 0.5) * 15;
        let b = 120 + windRipple * 10 + (fine - 0.5) * 20 + (sparkle - 0.5) * 12;
        if (isPebble > 0.15) {
          const darkPeb = hash2i(x >> 2, y >> 2, 193) > 0.5 ? 0.68 : 1.08;
          r *= darkPeb;
          g *= darkPeb;
          b *= darkPeb;
        }
        px[p4] = clampByte(r);
        px[p4 + 1] = clampByte(g);
        px[p4 + 2] = clampByte(b);
        px[p4 + 3] = 255;
        rough[i] = 0.78 + fine * 0.14 - isPebble * 0.15;
      } else if (kind === 'floodplain') {
        const soilMacro = tileFbm(u, v, 6, 4, 211);
        const mossPatch = tileFbm(u, v, 10, 3, 241);
        const rosette = tileFbm(u, v, 24, 3, 269);
        const litter = tileNoise(u, v, 64, 283);
        const needle = litter > 0.84 ? 1.0 : 0.0;
        const mossMix = THREE.MathUtils.smoothstep(mossPatch, 0.42, 0.72) * 0.72;
        const h = soilMacro * 0.44 + mossMix * 0.24 + rosette * 0.18 + needle * 0.14;
        height[i] = h;

        // Humic silt/loam blended with patchy cushion moss & warm conifer/fern litter (ZERO turf grass blades)
        const soilR = 92 + soilMacro * 36;
        const soilG = 78 + soilMacro * 30;
        const soilB = 56 + soilMacro * 20;
        const mossR = 66 + rosette * 28;
        const mossG = 86 + rosette * 34;
        const mossB = 46 + rosette * 18;

        let r = soilR + (mossR - soilR) * mossMix;
        let g = soilG + (mossG - soilG) * mossMix;
        let b = soilB + (mossB - soilB) * mossMix;
        if (needle > 0.5) {
          r = r * 0.52 + 114 * 0.48;
          g = g * 0.52 + 78 * 0.48;
          b = b * 0.52 + 44 * 0.48;
        }
        px[p4] = clampByte(r);
        px[p4 + 1] = clampByte(g);
        px[p4 + 2] = clampByte(b);
        px[p4 + 3] = 255;
        rough[i] = 0.86 - mossMix * 0.06 + soilMacro * 0.08;
      } else {
        // Sandstone cliffs & layered Cretaceous strata
        const warp = tileFbm(u, v, 4, 3, 307) * 0.07;
        const sv = v + warp;
        const band1 = Math.sin(sv * 18.0 * Math.PI) * 0.5 + 0.5;
        const band2 = Math.sin(sv * 44.0 * Math.PI + 1.3) * 0.5 + 0.5;
        const crevice = Math.pow(Math.abs(Math.sin(sv * 12.0 * Math.PI)), 0.22);
        const grain = tileFbm(u, v, 16, 4, 349);
        const vertCrack = tileNoise(u, v * 0.25, 24, 389);
        const crackDip = vertCrack > 0.9 ? 0.55 : 1.0;

        const h = (0.28 + band1 * 0.24 + band2 * 0.14 + grain * 0.34) * crevice * crackDip;
        height[i] = Math.max(0, Math.min(1, h));

        const ironTone = band1 * 0.65 + band2 * 0.35;
        let r = (132 + ironTone * 44 + (grain - 0.5) * 28) * (0.62 + 0.38 * crevice) * crackDip;
        let g = (104 + ironTone * 32 + (grain - 0.5) * 24) * (0.62 + 0.38 * crevice) * crackDip;
        let b = (78 + ironTone * 20 + (grain - 0.5) * 18) * (0.62 + 0.38 * crevice) * crackDip;
        px[p4] = clampByte(r);
        px[p4 + 1] = clampByte(g);
        px[p4 + 2] = clampByte(b);
        px[p4 + 3] = 255;
        rough[i] = 0.84 + (1.0 - crevice) * 0.12 - grain * 0.08;
      }
    }
  }

  ctx.putImageData(img, 0, 0);
  const strength = kind === 'sandstone' ? 3.8 : kind === 'floodplain' ? 2.4 : kind === 'wet_sand' ? 1.8 : 2.1;
  const normalCanvas = buildSobelNormalCanvas(height, size, strength);
  const roughCanvas = buildRoughnessCanvas(rough, size);

  return {
    map: makeCanvasTexture(albedoCanvas, true, true),
    normalMap: makeCanvasTexture(normalCanvas, false, true),
    roughnessMap: makeCanvasTexture(roughCanvas, false, true),
  };
}

export function getGroundPBRSet(): GroundPBRSet {
  if (!cachedGroundSet) {
    cachedGroundSet = {
      wetTidelineSand: synthesizeGroundLayer('wet_sand'),
      dryBeachSand: synthesizeGroundLayer('dry_sand'),
      floodplainSoilGrass: synthesizeGroundLayer('floodplain'),
      sandstoneStrata: synthesizeGroundLayer('sandstone'),
    };
  }
  return cachedGroundSet;
}

// =============================================================================
// 2. 512x512 SEAMLESS ANIMATED WATER SOBEL NORMAL MAP
// =============================================================================
let cachedWaterNormal: THREE.CanvasTexture | null = null;

export function getWaterNormalTexture(): THREE.CanvasTexture {
  if (cachedWaterNormal) return cachedWaterNormal;
  const size = 512;
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      // Multi-directional capillary ripples + organic swells (seamless integer frequencies)
      const w1 = Math.sin((u * 6 + v * 4) * Math.PI * 2) * 0.22;
      const w2 = Math.sin((u * 11 - v * 9) * Math.PI * 2) * 0.16;
      const w3 = Math.cos((u * 17 + v * 15) * Math.PI * 2) * 0.1;
      const fbm = tileFbm(u, v, 8, 4, 521) * 0.52;
      h[y * size + x] = 0.5 + w1 + w2 + w3 + (fbm - 0.5);
    }
  }
  const normalCanvas = buildSobelNormalCanvas(h, size, 2.6);
  cachedWaterNormal = makeCanvasTexture(normalCanvas, false, true);
  return cachedWaterNormal;
}

// =============================================================================
// 3. 512x512 HERO CREATURE PBR SKIN SYNTHESIZER (map + normalMap + roughnessMap)
// =============================================================================
export const HERO_PBR_SPECIES_IDS = new Set<string>([
  // 12 core Australian + showcase Cretaceous species
  'diamantinasaurus',
  'australovenator',
  'muttaburrasaurus',
  'kunbarrasaurus',
  'fostoria',
  'leaellynasaura',
  'koolasuchus',
  'ferrodraco',
  'nanantius',
  'kronosaurus',
  'platypterygius',
  'steropodon',
  // Global showcase + New Eras hero species
  'spinosaurus',
  'borealopelta',
  'arenysaurus',
  'agujaceratops_mariscalensis',
  'savannasaurus',
  'minmi',
  'qantassaurus',
  'mythunga',
  'dickinsonia',
  'tribrachidium',
  'spriggina',
  'charniodiscus',
  'kimberella',
  'parvancorina',
  'paracyclotosaurus',
  'gosfordia',
  'brookvalia',
  'triassic_dragonfly',
  'hawkesbury_archosaur',
  'cimolestes_eutherian',
  'alphadon_metatherian',
  'cretaceous_fungi',
  // Late Jurassic, Early Eocene & Pleistocene Australia Megafauna
  'rhoetosaurus',
  'cavenderichthys',
  'kambara',
  'djarthia',
  'australonycteris',
  'tingamarra_turtle',
  'tingamarra_wader',
  'diprotodon',
  'thylacoleo',
  'procoptodon',
  'megalania',
  'genyornis',
]);

const creaturePbrCache = new Map<string, PBRTextureBundle>();

type SkinStyle =
  | 'scales_sauropod'
  | 'scales_ceratopsian'
  | 'scales_theropod'
  | 'scales_armored'
  | 'scales_marine'
  | 'wet_amphibian'
  | 'feathers_pycnofiber'
  | 'wet_fur'
  | 'chitin_arthropod'
  | 'ediacaran_quilted'
  | 'fungi_gills';

type LightingRegime = 'open_floodplain' | 'closed_canopy' | 'balanced';

const OPEN_FLOODPLAIN_TAXA = new Set<string>([
  'carcharodontosaurus',
  'acrocanthosaurus',
  'deltadromeus',
  'ornithomimus',
  'spinosaurus',
  'rugops',
  'utahraptor',
  'deinonychus',
  'albertosaurus',
  'gorgosaurus',
  'daspletosaurus',
  'tyrannosaurus',
  'bistahieversor_sealeyi',
  'albertaceratops',
  'tenontosaurus',
  'cedarpelta',
  'iguanodon',
  'camarasaurus',
  'rebbachisaurus',
  'aegyptosaurus',
  'paralititan',
]);

const CLOSED_CANOPY_TAXA = new Set<string>([
  'leaellynasaura',
  'qantassaurus',
  'atlascopcosaurus',
  'fostoria',
  'weewarrasaurus',
  'muttaburrasaurus',
  'australovenator',
  'lightning_claw',
  'kunbarrasaurus',
  'minmi',
  'borealopelta',
  'anoplosaurus',
  'pachyrhinosaurus_perotorum',
  'edmontosaurus',
  'chasmosaurus',
  'corythosaurus',
  'parasaurolophus',
  'nz_theropod',
  'nz_ornithopod',
  'nz_ankylosaur',
  'nz_sauropod',
  'trinisaura',
  'morrosaurus',
  'antarctopelta',
]);

const NON_FEATHERED_TYRANNOSAURIDS = new Set<string>([
  'tyrannosaurus',
  'gorgosaurus',
  'daspletosaurus',
  'albertosaurus',
  'appalachiosaurus',
  'bistahieversor_sealeyi',
  'chingkankousaurus_fragilis',
  'tarbosaurus',
]);

function classifyLightingRegime(species: Species): LightingRegime {
  if (OPEN_FLOODPLAIN_TAXA.has(species.id)) return 'open_floodplain';
  if (CLOSED_CANOPY_TAXA.has(species.id)) return 'closed_canopy';
  if (species.regionId === 'kem_kem' || species.regionId === 'laramidia_cedar_mountain') {
    return 'open_floodplain';
  }
  if (
    species.regionId === 'zealandia' ||
    species.regionId === 'eromanga_winton' ||
    species.regionId === 'flat_rocks_victoria' ||
    species.regionId === 'antarctica_james_ross'
  ) {
    return 'closed_canopy';
  }
  return 'balanced';
}

function classifySkinStyle(species: Species): SkinStyle {
  const id = species.id;
  const tmpl = species.rigTemplate ?? '';
  if (NON_FEATHERED_TYRANNOSAURIDS.has(id)) {
    return 'scales_theropod';
  }
  if (
    id === 'dickinsonia' ||
    id === 'tribrachidium' ||
    id === 'spriggina' ||
    id === 'charniodiscus' ||
    id === 'kimberella' ||
    id === 'parvancorina'
  ) {
    return 'ediacaran_quilted';
  }
  if (id === 'cretaceous_fungi') return 'fungi_gills';
  if (
    tmpl === 'prehistoric_insect' ||
    tmpl === 'prehistoric_arachnid' ||
    tmpl === 'arthropleurid' ||
    tmpl === 'horseshoe_crab' ||
    id.includes('lobster') ||
    id.includes('eurypter') ||
    id.includes('isotelus')
  ) {
    return 'chitin_arthropod';
  }
  if (
    id === 'steropodon' ||
    id === 'cimolestes_eutherian' ||
    id === 'alphadon_metatherian' ||
    id === 'djarthia' ||
    id === 'australonycteris' ||
    id === 'diprotodon' ||
    id === 'thylacoleo' ||
    id === 'procoptodon' ||
    id === 'bridetherium' ||
    id === 'paceyodon' ||
    id === 'haramiyida' ||
    id === 'euharamiyida' ||
    id === 'gondwanatheria' ||
    id === 'hahnodon' ||
    tmpl === 'cynodont_mammaliaform' ||
    tmpl === 'gondwanan_mammal' ||
    tmpl === 'proboscidean_mammoth' ||
    tmpl === 'sabertooth_felid' ||
    tmpl === 'bovid_horned' ||
    tmpl === 'camelid_browser' ||
    tmpl === 'equid_grazer' ||
    tmpl === 'ursid_bear' ||
    tmpl === 'bone_crushing_canid' ||
    tmpl === 'eocene_bat' ||
    species.traits?.shaggyFur ||
    (species.traits?.spottedCoat && tmpl !== 'terror_croc')
  ) {
    return 'wet_fur';
  }
  if (
    id === 'ferrodraco' ||
    id === 'nanantius' ||
    id === 'leaellynasaura' ||
    id === 'mythunga' ||
    id === 'tingamarra_wader' ||
    id === 'genyornis' ||
    tmpl === 'rhamphorhynchid_pterosaur' ||
    tmpl === 'pterosaur' ||
    tmpl === 'azhdarchid_pterosaur' ||
    tmpl.startsWith('avian_') ||
    tmpl === 'archaeopteryx' ||
    species.traits?.feathered
  ) {
    return 'feathers_pycnofiber';
  }
  if (
    id === 'koolasuchus' ||
    id === 'paracyclotosaurus' ||
    id === 'acanthostega' ||
    id === 'acherontiscus' ||
    id === 'adelogyrinus' ||
    id === 'adamanterpeton' ||
    id === 'actiobates' ||
    id === 'acroplous' ||
    id === 'actinodon' ||
    id === 'acerastia' ||
    id === 'abiadisaurus' ||
    tmpl === 'giant_amphibian' ||
    tmpl === 'boomerang_amphibian' ||
    tmpl === 'gilled_amphibian' ||
    species.traits?.frogBody ||
    species.traits?.salamanderBody
  ) {
    return 'wet_amphibian';
  }
  if (
    id === 'aeolodon' ||
    id === 'aegyptosuchus' ||
    id === 'acherontisuchus' ||
    id === 'acresuchus' ||
    id === 'acynodon' ||
    id.startsWith('alligator_') ||
    species.clade === 'Alligatoridae' ||
    tmpl === 'terror_croc' ||
    tmpl === 'shieldcroc' ||
    tmpl === 'pancake_caiman' ||
    tmpl === 'giant_gharial'
  ) {
    return 'scales_armored';
  }
  if (
    species.habitat === 'aquatic' ||
    id === 'kronosaurus' ||
    id === 'platypterygius' ||
    id === 'cavenderichthys' ||
    id === 'gosfordia' ||
    id === 'brookvalia' ||
    tmpl === 'marine_reptile' ||
    tmpl === 'marine_invertebrate' ||
    tmpl === 'freshwater_shark' ||
    tmpl === 'killer_sperm_whale' ||
    tmpl === 'sawfish_rostrum'
  ) {
    return 'scales_marine';
  }
  if (
    id === 'kunbarrasaurus' ||
    id === 'borealopelta' ||
    id === 'minmi' ||
    id === 'kambara' ||
    id === 'tingamarra_turtle' ||
    id === 'acaenasuchus' ||
    id === 'acompsosaurus' ||
    id === 'adamanasuchus' ||
    id === 'aetobarbakinoides' ||
    id === 'aetosauroides' ||
    id === 'aetosaurus' ||
    id === 'adzhosuchus' ||
    id === 'adamantinasuchus' ||
    tmpl === 'thyreophoran' ||
    tmpl === 'archegosaur_gharial' ||
    species.traits?.armoredCarapace
  ) {
    return 'scales_armored';
  }
  if (
    tmpl === 'ceratopsian' ||
    species.clade === 'Ceratopsia' ||
    species.clade === 'Ceratopsidae' ||
    species.clade === 'Protoceratopsidae'
  ) {
    return 'scales_ceratopsian';
  }
  if (
    id === 'diamantinasaurus' ||
    id === 'savannasaurus' ||
    id === 'rhoetosaurus' ||
    tmpl === 'sauropod' ||
    tmpl === 'mamenchisaur' ||
    tmpl === 'diplodocid_whiptail' ||
    tmpl === 'rebbachisaur_arch'
  ) {
    return 'scales_sauropod';
  }
  return 'scales_theropod';
}

export function getCreaturePBRTextures(species: Species): PBRTextureBundle {
  const cached = creaturePbrCache.get(species.id);
  if (cached) return cached;

  const size = 512;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const ctx = albedoCanvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const px = img.data;
  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);

  const isBorealopelta = species.id === 'borealopelta';
  const [pR, pG, pB] = isBorealopelta ? parseHexRGB('#6f291c') : parseHexRGB(species.colorPalette.primary);
  const [sR, sG, sB] = isBorealopelta ? parseHexRGB('#8a3824') : parseHexRGB(species.colorPalette.secondary);
  const [aR, aG, aB] = isBorealopelta ? parseHexRGB('#a8593c') : parseHexRGB(species.colorPalette.accent);
  const [uR, uG, uB] = isBorealopelta ? parseHexRGB('#d8c29d') : parseHexRGB(species.colorPalette.underbelly);

  const style = classifySkinStyle(species);
  const lightingRegime = classifyLightingRegime(species);
  let seed = 7919;
  for (let i = 0; i < species.id.length; i++) {
    seed = (seed * 31 + species.id.charCodeAt(i)) & 0xffff;
  }

  for (let y = 0; y < size; y++) {
    const v = y / size; // 0 = dorsal top, 1 = ventral belly
    const bellyMix =
      lightingRegime === 'open_floodplain'
        ? THREE.MathUtils.smoothstep(v, 0.44, 0.60)
        : lightingRegime === 'closed_canopy'
          ? THREE.MathUtils.smoothstep(v, 0.64, 0.96)
          : THREE.MathUtils.smoothstep(v, 0.58, 0.94);
    const dorsalShade =
      lightingRegime === 'closed_canopy'
        ? 0.72 + 0.28 * THREE.MathUtils.smoothstep(v, 0.0, 0.42)
        : 0.78 + 0.22 * THREE.MathUtils.smoothstep(v, 0.0, 0.36);

    for (let x = 0; x < size; x++) {
      const u = x / size;
      const i = y * size + x;
      const p4 = i * 4;

      const macro = tileFbm(u, v, 6, 3, seed);
      const mid = tileFbm(u, v, 18, 3, seed + 41);
      const pore = tileNoise(u, v, 84, seed + 199);
      const canopyDapple =
        lightingRegime === 'closed_canopy' && v > 0.25 && v < 0.75
          ? 0.88 + 0.16 * THREE.MathUtils.smoothstep(macro, 0.35, 0.72)
          : 1.0;
      // Anatomical rib / shoulder muscle fold undulation + fine skin creases
      const foldWave = Math.sin((u * 14 + macro * 1.45) * Math.PI * 2) * 0.5 + 0.5;
      const muscleBell = Math.sin((u * 5 + v * 2.2 + macro * 0.9) * Math.PI * 2) * 0.5 + 0.5;
      const skinFold = (0.85 + 0.11 * foldWave + 0.04 * muscleBell) * canopyDapple;

      let r = pR * dorsalShade * canopyDapple;
      let g = pG * dorsalShade * canopyDapple;
      let b = pB * dorsalShade * canopyDapple;
      let h = 0.5;
      let rg = 0.72;

      if (style === 'scales_sauropod') {
        const sx = (u * 58) % 1;
        const sy = (v * 58 + (Math.floor(u * 58) & 1) * 0.5) % 1;
        const scaleDist = Math.hypot(sx - 0.5, sy - 0.5);
        const scaleBump = Math.max(0, 1.0 - scaleDist * 2.1);
        const osteoderm = tileNoise(u, v, 18, seed + 123);
        const boss = osteoderm > 0.82 && v < 0.55 ? (osteoderm - 0.82) * 5.6 : 0;

        const mottle = THREE.MathUtils.smoothstep(macro, 0.4, 0.74);
        r = (r * (1 - mottle * 0.36) + sR * mottle * 0.36) * skinFold;
        g = (g * (1 - mottle * 0.36) + sG * mottle * 0.36) * skinFold;
        b = (b * (1 - mottle * 0.36) + sB * mottle * 0.36) * skinFold;

        if (species.id === 'diamantinasaurus') {
          const spotCell = tileNoise(u, v, 14, seed + 313);
          const spotMask = spotCell > 0.79 && v > 0.12 && v < 0.62 ? (spotCell - 0.79) * 4.7 : 0;
          if (spotMask > 0) {
            r = r + (236 - r) * Math.min(0.82, spotMask);
            g = g + (230 - g) * Math.min(0.82, spotMask);
            b = b + (208 - b) * Math.min(0.82, spotMask);
          }
        }
        if (boss > 0.05) {
          r = r * 0.7 + aR * 0.3;
          g = g * 0.7 + aG * 0.3;
          b = b * 0.7 + aB * 0.3;
        }
        h = 0.22 + scaleBump * 0.44 + foldWave * 0.14 + muscleBell * 0.08 + boss * 0.24;
        rg = 0.74 - scaleBump * 0.15 - boss * 0.12;
      } else if (style === 'scales_ceratopsian') {
        // Polygonal pebbly scales + large raised rosette feature scales (Chasmosaurus / Triceratops hide!)
        const sx = (u * 52) % 1;
        const sy = (v * 52 + (Math.floor(u * 52) & 1) * 0.5) % 1;
        const pebble = Math.max(0, 1.0 - Math.hypot(sx - 0.5, sy - 0.5) * 2.05);
        const rx = (u * 12) % 1;
        const ry = (v * 12 + (Math.floor(u * 12) & 1) * 0.5) % 1;
        const rosetteDist = Math.hypot(rx - 0.5, ry - 0.5);
        const rosetteGate = tileNoise(u, v, 12, seed + 211);
        const rosette = rosetteGate > 0.62 && v < 0.65 ? Math.max(0, 1.0 - rosetteDist * 2.8) : 0;

        const mottle = THREE.MathUtils.smoothstep(macro, 0.36, 0.74);
        const band = Math.sin((u * 8 + macro * 1.9) * Math.PI * 2) * 0.5 + 0.5;
        const pat = (mottle * 0.42 + band * 0.24) * (1.0 - bellyMix * 0.75);
        r = (r * (1 - pat) + sR * pat) * skinFold;
        g = (g * (1 - pat) + sG * pat) * skinFold;
        b = (b * (1 - pat) + sB * pat) * skinFold;
        if (rosette > 0.12) {
          r = r * (1 - rosette * 0.38) + aR * rosette * 0.38;
          g = g * (1 - rosette * 0.38) + aG * rosette * 0.38;
          b = b * (1 - rosette * 0.38) + aB * rosette * 0.38;
        }
        h = 0.20 + pebble * 0.38 + rosette * 0.30 + foldWave * 0.12 + muscleBell * 0.08;
        rg = 0.76 - rosette * 0.16 - pebble * 0.10 + (pore - 0.5) * 0.06;
      } else if (style === 'scales_armored') {
        const scX = (u * 20) % 1;
        const scY = (v * 16 + (Math.floor(u * 20) & 1) * 0.5) % 1;
        const scute = Math.max(0, 1.0 - Math.hypot((scX - 0.5) * 1.1, (scY - 0.5) * 1.25) * 1.85);
        const keel = Math.exp(-Math.abs(scY - 0.5) * 14.0) * scute;
        const band = THREE.MathUtils.smoothstep(mid, 0.38, 0.7);
        r = (r * (1 - band * 0.4) + sR * band * 0.4) * (0.82 + 0.24 * scute);
        g = (g * (1 - band * 0.4) + sG * band * 0.4) * (0.82 + 0.24 * scute);
        b = (b * (1 - band * 0.4) + sB * band * 0.4) * (0.82 + 0.24 * scute);
        if (keel > 0.25) {
          r = r * 0.65 + aR * 0.35;
          g = g * 0.65 + aG * 0.35;
          b = b * 0.65 + aB * 0.35;
        }
        if (species.traits?.spottedCoat && v < 0.72) {
          const spotCell = tileNoise(u, v, 18, seed + 443);
          if (spotCell > 0.74) {
            const sm = Math.min(0.75, (spotCell - 0.74) * 3.8);
            r = r * (1 - sm) + sR * sm;
            g = g * (1 - sm) + sG * sm;
            b = b * (1 - sm) + sB * sm;
          }
        }
        const isAeolodon = species.id === 'aeolodon';
        h = 0.18 + scute * (isAeolodon ? 0.24 : 0.50) + keel * (isAeolodon ? 0.14 : 0.32);
        rg = (isAeolodon ? 0.30 : 0.66) - keel * (isAeolodon ? 0.10 : 0.24);
      } else if (style === 'scales_marine') {
        const dapple = tileFbm(u * 1.5, v, 10, 3, seed + 77);
        const microScale = tileNoise(u, v, 96, seed + 88);
        const stripe = Math.sin((u * 10 + macro * 2.2) * Math.PI * 2) * 0.5 + 0.5;
        const pat = stripe * (1.0 - bellyMix) * 0.35;
        r = (r * (1 - pat) + sR * pat + (dapple - 0.5) * 16) * (0.94 + 0.06 * muscleBell);
        g = (g * (1 - pat) + sG * pat + (dapple - 0.5) * 18) * (0.94 + 0.06 * muscleBell);
        b = (b * (1 - pat) + sB * pat + (dapple - 0.5) * 20) * (0.94 + 0.06 * muscleBell);
        h = 0.44 + microScale * 0.16 + foldWave * 0.10 + muscleBell * 0.06;
        rg = 0.22 + microScale * 0.14; // glossy wet marine skin
      } else if (style === 'wet_amphibian') {
        const wart = tileNoise(u, v, 40, seed + 55);
        const bump = wart > 0.72 ? (wart - 0.72) * 3.2 : 0;
        const blotch = THREE.MathUtils.smoothstep(macro, 0.44, 0.7);
        const latLine =
          (species.id === 'acanthostega' || species.id === 'acroplous' || species.id === 'adelogyrinus') &&
          Math.abs(v - 0.46) < 0.035
            ? 0.42
            : 0;
        r = (r * (1 - blotch * 0.48) + sR * blotch * 0.48) * (0.86 + 0.14 * bump);
        g = (g * (1 - blotch * 0.48) + sG * blotch * 0.48) * (0.86 + 0.14 * bump);
        b = (b * (1 - blotch * 0.48) + sB * blotch * 0.48) * (0.86 + 0.14 * bump);
        if (latLine > 0) {
          r = r * (1 - latLine) + aR * latLine;
          g = g * (1 - latLine) + aG * latLine;
          b = b * (1 - latLine) + aB * latLine;
        }
        h = 0.34 + mid * 0.26 + bump * 0.38;
        rg = 0.20 + (1.0 - bump) * 0.14;
      } else if (style === 'feathers_pycnofiber') {
        const barb = tileFbm(u * 4.5, v * 1.2, 24, 3, seed + 173);
        const quill = Math.sin((v * 30 + Math.sin(u * 12 * Math.PI) * 0.35) * Math.PI * 2) * 0.5 + 0.5;
        const streak = THREE.MathUtils.smoothstep(macro, 0.44, 0.72);
        const isSchizooura = species.id === 'schizooura';
        const isPteroTexture =
          species.id === 'allkaruen' ||
          species.id === 'altmuehlopterus' ||
          species.id === 'anhanguera';
        r = (r * (1 - streak * 0.42) + sR * streak * 0.42) * (0.80 + 0.24 * barb);
        g = (g * (1 - streak * 0.42) + sG * streak * 0.42) * (0.80 + 0.24 * barb);
        b = (b * (1 - streak * 0.42) + sB * streak * 0.42) * (0.80 + 0.24 * barb);
        if (isSchizooura && v > 0.38 && v < 0.68 && quill > 0.52) {
          // Subtle fiery rust breast/covert feather tipping on Schizooura
          r = r * 0.72 + aR * 0.28;
          g = g * 0.72 + aG * 0.28;
          b = b * 0.72 + aB * 0.28;
        } else if (isPteroTexture) {
          const actinofibril = Math.sin((u * 42 + mid * 1.4) * Math.PI * 2) * 0.5 + 0.5;
          r = r * (0.88 + 0.14 * actinofibril);
          g = g * (0.88 + 0.14 * actinofibril);
          b = b * (0.88 + 0.14 * actinofibril);
        } else if (v < 0.24 && quill > 0.62) {
          r = r * 0.7 + aR * 0.3;
          g = g * 0.7 + aG * 0.3;
          b = b * 0.7 + aB * 0.3;
        }
        h = 0.28 + barb * 0.44 + quill * 0.22;
        rg = isPteroTexture ? 0.62 + barb * 0.16 : 0.78 + barb * 0.12;
      } else if (style === 'wet_fur') {
        const hair = tileFbm(u * 6.5, v * 1.1, 34, 3, seed + 227);
        const gloss = tileFbm(u, v, 10, 2, seed + 239);
        const spot = species.traits?.spottedCoat && tileNoise(u, v, 18, seed + 443) > 0.76 ? 0.58 : 0;
        const furBand =
          species.id === 'gondwanatheria' && v < 0.70
            ? THREE.MathUtils.smoothstep(Math.sin((u * 9 + macro * 1.2) * Math.PI * 2) * 0.5 + 0.5, 0.48, 0.80) * 0.65
            : 0;
        r = ((r * 0.8 + sR * 0.2) * (1 - spot) + sR * 0.5 * spot) * (0.76 + 0.32 * hair);
        g = ((g * 0.8 + sG * 0.2) * (1 - spot) + sG * 0.5 * spot) * (0.76 + 0.32 * hair);
        b = ((b * 0.8 + sB * 0.2) * (1 - spot) + sB * 0.5 * spot) * (0.76 + 0.32 * hair);
        if (furBand > 0) {
          r = r * (1 - furBand) + sR * furBand;
          g = g * (1 - furBand) + sG * furBand;
          b = b * (1 - furBand) + sB * furBand;
        }
        h = 0.24 + hair * 0.56;
        rg = species.id === 'steropodon' ? 0.36 + gloss * 0.18 : 0.72 + gloss * 0.14;
      } else if (style === 'chitin_arthropod') {
        const plateBand = Math.sin(u * 12.0 * Math.PI * 2) * 0.5 + 0.5;
        const microPit = tileNoise(u, v, 72, seed + 307);
        r = (r * (0.78 + 0.22 * plateBand) + aR * 0.18 * (1 - plateBand));
        g = (g * (0.78 + 0.22 * plateBand) + aG * 0.18 * (1 - plateBand));
        b = (b * (0.78 + 0.22 * plateBand) + aB * 0.18 * (1 - plateBand));
        h = 0.28 + plateBand * 0.45 + microPit * 0.2;
        rg = 0.26 + (1.0 - plateBand) * 0.22;
      } else if (style === 'ediacaran_quilted') {
        const midline = Math.abs(u - 0.5);
        const ribAngle = v * 26.0 + midline * 6.0;
        const quilt = Math.pow(Math.abs(Math.sin(ribAngle * Math.PI)), 0.45);
        const ridge = Math.exp(-midline * 18.0);
        const bioTint = 0.74 + 0.26 * quilt;
        r = (r * (1 - ridge * 0.35) + aR * ridge * 0.35) * bioTint;
        g = (g * (1 - ridge * 0.35) + aG * ridge * 0.35) * bioTint;
        b = (b * (1 - ridge * 0.35) + aB * ridge * 0.35) * bioTint;
        h = 0.2 + quilt * 0.62 + ridge * 0.18;
        rg = 0.34 + (1.0 - quilt) * 0.2;
      } else if (style === 'fungi_gills') {
        const ring = Math.sin(v * 14.0 * Math.PI) * 0.5 + 0.5;
        r = r * (0.72 + 0.28 * ring) + aR * ring * 0.18;
        g = g * (0.72 + 0.28 * ring) + aG * ring * 0.18;
        b = b * (0.72 + 0.28 * ring) + aB * ring * 0.18;
        h = 0.3 + ring * 0.45 + mid * 0.25;
        rg = 0.66 + (1.0 - ring) * 0.18;
      } else {
        // Sculpted theropod / ornithopod skin with beaded/pebbly scales, muscle/rib relief & organic striping
        const isGiantTyrannosaur = NON_FEATHERED_TYRANNOSAURIDS.has(species.id);
        const scaleFreq = isGiantTyrannosaur ? 104 : 72;
        const sx = (u * scaleFreq) % 1;
        const sy = (v * scaleFreq + (Math.floor(u * scaleFreq) & 1) * 0.5) % 1;
        const scale = Math.max(0, 1.0 - Math.hypot(sx - 0.5, sy - 0.5) * 2.1);
        const stripeWave = Math.sin((u * 12 + macro * 2.4) * Math.PI * 2) * 0.5 + 0.5;
        const stripeMask = THREE.MathUtils.smoothstep(stripeWave, 0.52, 0.84) * (1.0 - bellyMix * 0.85);
        r = (r * (1 - stripeMask * 0.54) + sR * stripeMask * 0.54) * skinFold;
        g = (g * (1 - stripeMask * 0.54) + sG * stripeMask * 0.54) * skinFold;
        b = (b * (1 - stripeMask * 0.54) + sB * stripeMask * 0.54) * skinFold;
        if (!isGiantTyrannosaur && v < 0.22 && mid > 0.62) {
          r = r * 0.72 + aR * 0.28;
          g = g * 0.72 + aG * 0.28;
          b = b * 0.72 + aB * 0.28;
        }
        h = 0.22 + scale * (isGiantTyrannosaur ? 0.48 : 0.44) + foldWave * 0.18 + muscleBell * 0.08 + mid * 0.08;
        rg = (isGiantTyrannosaur ? 0.76 : 0.72) - scale * 0.14 + (pore - 0.5) * 0.05;
      }

      if (style !== 'ediacaran_quilted' && style !== 'fungi_gills') {
        r = r * (1 - bellyMix) + uR * bellyMix;
        g = g * (1 - bellyMix) + uG * bellyMix;
        b = b * (1 - bellyMix) + uB * bellyMix;
      }

      px[p4] = clampByte(r);
      px[p4 + 1] = clampByte(g);
      px[p4 + 2] = clampByte(b);
      px[p4 + 3] = 255;
      height[i] = Math.max(0, Math.min(1, h));
      rough[i] = Math.max(0.14, Math.min(0.95, rg));
    }
  }

  ctx.putImageData(img, 0, 0);
  const normStrength =
    style === 'scales_armored'
      ? 3.5
      : style === 'scales_ceratopsian'
        ? 2.85
        : style === 'ediacaran_quilted'
          ? 3.1
          : 2.55;
  const normalCanvas = buildSobelNormalCanvas(height, size, normStrength);
  const roughCanvas = buildRoughnessCanvas(rough, size);
  const aoCanvas = buildAoCanvas(height, size, 1.75, 0.42);

  const bundle: PBRTextureBundle = {
    map: makeCanvasTexture(albedoCanvas, true, true),
    normalMap: makeCanvasTexture(normalCanvas, false, true),
    roughnessMap: makeCanvasTexture(roughCanvas, false, true),
    aoMap: makeCanvasTexture(aoCanvas, false, true),
  };
  creaturePbrCache.set(species.id, bundle);
  return bundle;
}

export const getHeroCreaturePBRTextures = getCreaturePBRTextures;

// =============================================================================
// 3b. SEAMLESS 512x512 4K-EQUIVALENT MICRO-SCALE DERMAL DETAIL NORMAL MAP
// =============================================================================
let cachedMicroDetailNormal: THREE.CanvasTexture | null = null;

export function getCreatureMicroDetailNormalMap(): THREE.CanvasTexture {
  if (cachedMicroDetailNormal) return cachedMicroDetailNormal;
  const size = 512;
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      // Packed micro-scales (Voronoi-like staggered hex cells) + fine pore grain
      const sx = (u * 48) % 1;
      const sy = (v * 48 + (Math.floor(u * 48) & 1) * 0.5) % 1;
      const scaleBump = Math.max(0, 1.0 - Math.hypot(sx - 0.5, sy - 0.5) * 2.05);
      const crease = tileFbm(u, v, 16, 2, 911);
      const pore = tileNoise(u, v, 128, 937);
      h[y * size + x] = 0.28 + scaleBump * 0.48 + crease * 0.16 + pore * 0.08;
    }
  }
  const normalCanvas = buildSobelNormalCanvas(h, size, 2.35);
  cachedMicroDetailNormal = makeCanvasTexture(normalCanvas, false, true);
  return cachedMicroDetailNormal;
}

// =============================================================================
// 3c. KERATIN HORN / BEAK / CLAW PBR SYNTHESIZER (256x256 longitudinal ridges & rings)
// =============================================================================
const keratinPbrCache = new Map<string, PBRTextureBundle>();

export function getKeratinPBRTextures(hexColor: string, isDarkClaw = false): PBRTextureBundle {
  const key = `${hexColor}_${isDarkClaw ? 'claw' : 'horn'}`;
  const cached = keratinPbrCache.get(key);
  if (cached) return cached;

  const size = 256;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const ctx = albedoCanvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const px = img.data;
  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);

  const baseColor = new THREE.Color(isDarkClaw ? '#2d241e' : hexColor);
  const tipColor = isDarkClaw
    ? new THREE.Color('#14100d')
    : baseColor.clone().offsetHSL(0, -0.04, -0.22);
  const rootColor = isDarkClaw
    ? new THREE.Color('#3b3028')
    : baseColor.clone().offsetHSL(0, 0.04, 0.08);
  const tmpCol = new THREE.Color();

  for (let y = 0; y < size; y++) {
    const v = y / size; // 0 = base, 1 = polished tip
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const i = y * size + x;
      const p4 = i * 4;

      const fiber = tileFbm(u * 6.0, v * 0.7, 18, 3, 601);
      const ridge = Math.sin((u * 28 + fiber * 0.6) * Math.PI * 2) * 0.5 + 0.5;
      const ring = Math.sin((v * 14 + fiber * 0.35) * Math.PI * 2) * 0.5 + 0.5;
      const h = 0.25 + ridge * 0.42 + ring * 0.2 + fiber * 0.13;

      tmpCol.copy(rootColor).lerp(baseColor, THREE.MathUtils.smoothstep(v, 0.05, 0.45));
      tmpCol.lerp(tipColor, THREE.MathUtils.smoothstep(v, 0.52, 0.96));
      const shade = 0.84 + 0.22 * ridge - 0.08 * (1.0 - ring);

      px[p4] = clampByte(tmpCol.r * 255 * shade);
      px[p4 + 1] = clampByte(tmpCol.g * 255 * shade);
      px[p4 + 2] = clampByte(tmpCol.b * 255 * shade);
      px[p4 + 3] = 255;
      height[i] = Math.max(0, Math.min(1, h));
      // Polished keratin tip, rougher vascular root
      rough[i] = THREE.MathUtils.clamp(
        (isDarkClaw ? 0.42 : 0.54) - v * 0.18 + (1.0 - ridge) * 0.1,
        0.24,
        0.72
      );
    }
  }

  ctx.putImageData(img, 0, 0);
  const bundle: PBRTextureBundle = {
    map: makeCanvasTexture(albedoCanvas, true, false),
    normalMap: makeCanvasTexture(buildSobelNormalCanvas(height, size, 2.7), false, false),
    roughnessMap: makeCanvasTexture(buildRoughnessCanvas(rough, size), false, false),
    aoMap: makeCanvasTexture(buildAoCanvas(height, size, 1.5, 0.5), false, false),
  };
  keratinPbrCache.set(key, bundle);
  return bundle;
}

// =============================================================================
// 3d. CERATOPSIAN FRILL PBR SYNTHESIZER (512x512 dermal grooves, display ocelli & AO)
// =============================================================================
const frillPbrCache = new Map<string, PBRTextureBundle>();

export function getFrillPBRTextures(species: Species): PBRTextureBundle {
  const cached = frillPbrCache.get(species.id);
  if (cached) return cached;

  const size = 512;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const ctx = albedoCanvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const px = img.data;
  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);

  const isChasmo = species.id === 'chasmosaurus';
  const isStyraco = species.id === 'styracosaurus';

  const [fR, fG, fB] = parseHexRGB(isChasmo ? '#a84c32' : isStyraco ? '#8f251e' : species.colorPalette.primary);
  const [aR, aG, aB] = parseHexRGB(isChasmo ? '#f2be3a' : isStyraco ? '#e59a3c' : species.colorPalette.accent);
  const [gR, gG, gB] = parseHexRGB(isChasmo ? '#ffe078' : species.colorPalette.accent);
  const [rR, rG, rB] = parseHexRGB(isChasmo ? '#2c537e' : isStyraco ? '#3b2420' : species.colorPalette.specular);
  const [bR, bG, bB] = parseHexRGB('#285380');
  const [cR, cG, cB] = parseHexRGB('#f2e5cb');

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const i = y * size + x;
      const p4 = i * 4;

      const sx = (u * 48) % 1;
      const sy = (v * 48 + (Math.floor(u * 48) & 1) * 0.5) % 1;
      const pebble = Math.max(0, 1.0 - Math.hypot(sx - 0.5, sy - 0.5) * 2.1);
      const vascular = Math.sin((Math.atan2(u - 0.5, Math.max(0.05, 1.05 - v)) * 11.0 + tileFbm(u, v, 8, 2, 701) * 1.2) * Math.PI);
      const vascGroove = Math.abs(vascular) < 0.14 ? 0.35 : 0.0;

      let r = fR;
      let g = fG;
      let b = fB;
      let h = 0.42 + pebble * 0.35 - vascGroove * 0.25;
      let rg = 0.72 - pebble * 0.1;

      if (isChasmo) {
        const archTop = 0.14 + Math.pow((u - 0.5) * 1.4, 2) * 0.14;
        const isOuterEdge = v < archTop || u < 0.08 || u > 0.92;
        const isCreamTrim = !isOuterEdge && (v < archTop + 0.05 || u < 0.12 || u > 0.88);
        const fenR = Math.hypot((u - 0.5) / 0.28, (v - 0.62) / 0.25);
        const spotR = Math.hypot((u - 0.5) / 0.3, (v - 0.32 + Math.pow((u - 0.5) * 1.1, 2) * 0.16) / 0.14);
        const flankR = Math.min(
          Math.hypot((u - 0.24) / 0.11, (v - 0.44) / 0.1),
          Math.hypot((u - 0.76) / 0.11, (v - 0.44) / 0.1)
        );
        if (isOuterEdge) {
          r = rR; g = rG; b = rB; h += 0.12; rg = 0.58;
        } else if (isCreamTrim) {
          r = cR; g = cG; b = cB; h += 0.08; rg = 0.62;
        } else if (fenR < 0.78) {
          const depth = 1.0 - fenR / 0.78;
          r = fR * (0.36 + 0.25 * (1 - depth));
          g = fG * (0.36 + 0.25 * (1 - depth));
          b = fB * (0.36 + 0.25 * (1 - depth));
          h -= depth * 0.32;
          rg = 0.84;
        } else if (spotR < 1.0) {
          if (spotR < 0.66) {
            r = bR; g = bG; b = bB;
          } else {
            r = spotR < 0.84 ? gR : aR;
            g = spotR < 0.84 ? gG : aG;
            b = spotR < 0.84 ? gB : aB;
          }
        } else if (flankR < 1.0) {
          if (flankR < 0.48) { r = bR; g = bG; b = bB; }
          else { r = aR; g = aG; b = aB; }
        }
      } else {
        const dx = (u - 0.5) / 0.52;
        const dy = 1.02 - v;
        const dist = Math.hypot(dx * 0.92, dy);
        const absAngle = Math.abs(Math.atan2(dx, Math.max(0.05, dy)));
        const isTopRim = v < 0.12 || u < 0.06 || u > 0.94;
        const isInnerRim = !isTopRim && (v < 0.17 || u < 0.1 || u > 0.9);
        if (isTopRim) {
          r = rR; g = rG; b = rB; h += 0.12; rg = 0.58;
        } else if (isInnerRim) {
          r = cR; g = cG; b = cB; h += 0.08;
        } else if (dist > 0.36 && Math.sin(absAngle * 9.5) > 0.08) {
          r = dist > 0.72 ? gR : aR;
          g = dist > 0.72 ? gG : aG;
          b = dist > 0.72 ? gB : aB;
        }
      }

      const micro = 0.88 + 0.16 * pebble - 0.10 * vascGroove;
      px[p4] = clampByte(r * micro);
      px[p4 + 1] = clampByte(g * micro);
      px[p4 + 2] = clampByte(b * micro);
      px[p4 + 3] = 255;
      height[i] = Math.max(0, Math.min(1, h));
      rough[i] = Math.max(0.28, Math.min(0.92, rg));
    }
  }

  ctx.putImageData(img, 0, 0);
  const bundle: PBRTextureBundle = {
    map: makeCanvasTexture(albedoCanvas, true, false),
    normalMap: makeCanvasTexture(buildSobelNormalCanvas(height, size, 2.8), false, false),
    roughnessMap: makeCanvasTexture(buildRoughnessCanvas(rough, size), false, false),
    aoMap: makeCanvasTexture(buildAoCanvas(height, size, 1.8, 0.38), false, false),
  };
  frillPbrCache.set(species.id, bundle);
  return bundle;
}

// =============================================================================
// 4. 64x64 GLOSSY WET EYE TEXTURE WITH DUAL SPECULAR CATCHLIGHT
// =============================================================================
const eyeTextureCache = new Map<string, THREE.CanvasTexture>();

export function getHighResGlossyEyeTexture(eyeColor: string): THREE.CanvasTexture {
  const key = eyeColor.toLowerCase();
  const cached = eyeTextureCache.get(key);
  if (cached) return cached;

  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  // Dark sclera rim
  ctx.fillStyle = '#120f0c';
  ctx.fillRect(0, 0, size, size);

  // Outer iris radial gradient
  const baseCol = new THREE.Color(eyeColor);
  const brightCol = baseCol.clone().offsetHSL(0, 0.08, 0.16);
  const darkCol = baseCol.clone().multiplyScalar(0.42);
  const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 27);
  grad.addColorStop(0, `#${brightCol.getHexString()}`);
  grad.addColorStop(0.62, `#${baseCol.getHexString()}`);
  grad.addColorStop(0.88, `#${darkCol.getHexString()}`);
  grad.addColorStop(1, '#0c0907');

  ctx.beginPath();
  ctx.arc(cx, cy, 27, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();

  // Subtle iris fibers
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 10, Math.sin(a) * 10);
    ctx.lineTo(Math.cos(a) * 23, Math.sin(a) * 23);
    ctx.stroke();
  }
  ctx.restore();

  // Deep jet-black pupil
  ctx.beginPath();
  ctx.arc(cx, cy, 11.5, 0, Math.PI * 2);
  ctx.fillStyle = '#040405';
  ctx.fill();

  // Primary & secondary wet specular catchlights
  ctx.beginPath();
  ctx.ellipse(cx - 7.5, cy - 8, 5.2, 4.0, -0.4, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx + 8, cy + 7.5, 2.2, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 248, 232, 0.55)';
  ctx.fill();

  const tex = makeCanvasTexture(canvas, true, false);
  eyeTextureCache.set(key, tex);
  return tex;
}
