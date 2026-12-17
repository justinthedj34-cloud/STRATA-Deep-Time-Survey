import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { getCreatureMicroDetailNormalMap } from './ProceduralPBRTextures';

export const creaturePbrEnvironmentUniforms = {
  uCreatureGroundTint: { value: new THREE.Color('#6b5a44') },
  uCreatureWaterLevel: { value: -100.0 },
  uCreatureWetness: { value: 0.0 },
  uCreatureMicroNormal: { value: null as THREE.Texture | null },
};

export function updateCreatureShaderEnvironment(
  groundHexOrColor: string | THREE.Color,
  waterLevelY: number,
  wetness: number
): void {
  if (typeof groundHexOrColor === 'string') {
    creaturePbrEnvironmentUniforms.uCreatureGroundTint.value.set(groundHexOrColor);
  } else {
    creaturePbrEnvironmentUniforms.uCreatureGroundTint.value.copy(groundHexOrColor);
  }
  creaturePbrEnvironmentUniforms.uCreatureWaterLevel.value = waterLevelY;
  creaturePbrEnvironmentUniforms.uCreatureWetness.value = THREE.MathUtils.clamp(wetness, 0, 1);
}

/**
 * Attaches procedural 4K-equivalent micro-scale dermal detail, topographic ground-blending
 * (soil/sand/moss tint + contact grounding along lower limbs), and dynamic waterline/rain wet sheen
 * directly to MeshStandardMaterial while preserving full directional shadows & scene IBL.
 */
export function attachCreaturePBRGroundShader(
  material: THREE.MeshStandardMaterial,
  options?: { isAquatic?: boolean }
): THREE.MeshStandardMaterial {
  if (material.userData?._creaturePbrHooked) return material;
  material.userData._creaturePbrHooked = true;
  const isAquatic = Boolean(options?.isAquatic);

  if (!creaturePbrEnvironmentUniforms.uCreatureMicroNormal.value) {
    creaturePbrEnvironmentUniforms.uCreatureMicroNormal.value = getCreatureMicroDetailNormalMap();
  }

  material.customProgramCacheKey = () =>
    isAquatic ? 'creature_pbr_ground_aquatic_v2' : 'creature_pbr_ground_land_v2';

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uCreatureGroundTint = creaturePbrEnvironmentUniforms.uCreatureGroundTint;
    shader.uniforms.uCreatureWaterLevel = creaturePbrEnvironmentUniforms.uCreatureWaterLevel;
    shader.uniforms.uCreatureWetness = creaturePbrEnvironmentUniforms.uCreatureWetness;
    shader.uniforms.uCreatureMicroNormal = creaturePbrEnvironmentUniforms.uCreatureMicroNormal;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vCreatureWorldPos;
varying float vCreatureBaseY;
varying vec2 vCreatureDetailUv;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
#ifdef USE_UV
  vCreatureDetailUv = uv;
#else
  vCreatureDetailUv = vec2(0.0);
#endif
vec4 creatureBaseWorld = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
vCreatureBaseY = creatureBaseWorld.y;`
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
vCreatureWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );

    const fragInjectColor = isAquatic
      ? `#include <color_fragment>
  vec3 microNormSample = texture2D(uCreatureMicroNormal, vCreatureDetailUv * 12.0 + vCreatureWorldPos.xz * 0.35).xyz * 2.0 - 1.0;
  float microLuma = clamp(0.93 + microNormSample.z * 0.07 + (microNormSample.x + microNormSample.y) * 0.05, 0.84, 1.06);
  diffuseColor.rgb *= microLuma;
  float aqWaterSubmerge = smoothstep(uCreatureWaterLevel + 0.38, uCreatureWaterLevel - 0.14, vCreatureWorldPos.y);
  float aqWetFactor = clamp(max(uCreatureWetness * 0.85, aqWaterSubmerge), 0.0, 1.0);
  diffuseColor.rgb *= mix(1.0, 0.82, aqWetFactor);`
      : `#include <color_fragment>
  vec3 microNormSample = texture2D(uCreatureMicroNormal, vCreatureDetailUv * 12.0 + vCreatureWorldPos.xz * 0.45).xyz * 2.0 - 1.0;
  float microLuma = clamp(0.92 + microNormSample.z * 0.08 + (microNormSample.x + microNormSample.y) * 0.06, 0.82, 1.08);
  diffuseColor.rgb *= microLuma;

  float footH = max(0.0, vCreatureWorldPos.y - vCreatureBaseY);
  float footNoise = 0.5 + 0.5 * sin(vCreatureWorldPos.x * 6.5) * cos(vCreatureWorldPos.z * 6.5);
  float groundBlend = smoothstep(0.52, 0.03, footH) * (0.20 + 0.16 * footNoise);
  float contactGroundShade = mix(0.78, 1.0, smoothstep(0.0, 0.24, footH));
  diffuseColor.rgb = mix(diffuseColor.rgb, uCreatureGroundTint, groundBlend) * contactGroundShade;

  float landWaterMask = smoothstep(uCreatureWaterLevel + 0.40, uCreatureWaterLevel - 0.12, vCreatureWorldPos.y);
  float wetFactor = clamp(max(uCreatureWetness * 0.88, landWaterMask), 0.0, 1.0);
  diffuseColor.rgb *= mix(1.0, 0.72, wetFactor);`;

    const fragInjectRough = isAquatic
      ? `#include <roughnessmap_fragment>
  float aqRoughWet = clamp(max(uCreatureWetness * 0.85, smoothstep(uCreatureWaterLevel + 0.38, uCreatureWaterLevel - 0.14, vCreatureWorldPos.y)), 0.0, 1.0);
  roughnessFactor = clamp(mix(roughnessFactor, 0.18, aqRoughWet * 0.86) + microNormSample.x * 0.04, 0.12, 0.96);`
      : `#include <roughnessmap_fragment>
  float landRoughWet = clamp(max(uCreatureWetness * 0.88, smoothstep(uCreatureWaterLevel + 0.40, uCreatureWaterLevel - 0.12, vCreatureWorldPos.y)), 0.0, 1.0);
  roughnessFactor = clamp(mix(roughnessFactor, 0.20, landRoughWet * 0.85) + microNormSample.x * 0.05, 0.14, 0.96);`;

    const fragInjectNormal = `#include <normal_fragment_maps>
  normal = normalize(normal + vec3(microNormSample.x * 0.16, microNormSample.y * 0.16, 0.0));`;

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform vec3 uCreatureGroundTint;
uniform float uCreatureWaterLevel;
uniform float uCreatureWetness;
uniform sampler2D uCreatureMicroNormal;
varying vec3 vCreatureWorldPos;
varying float vCreatureBaseY;
varying vec2 vCreatureDetailUv;`
      )
      .replace('#include <color_fragment>', fragInjectColor)
      .replace('#include <roughnessmap_fragment>', fragInjectRough)
      .replace('#include <normal_fragment_maps>', fragInjectNormal);
  };

  material.needsUpdate = true;
  return material;
}

interface CachedSpeciesAtlas {
  material: THREE.MeshStandardMaterial;
  uvBoundsByMatUuid: Map<string, { uMin: number; uMax: number; vMin: number; vMax: number }>;
  uvBoundsByIndex: Array<{ uMin: number; uMax: number; vMin: number; vMax: number }>;
  textures: THREE.CanvasTexture[];
}

const speciesAtlasCache = new Map<string, CachedSpeciesAtlas>();

export function isSharedSpeciesAsset(obj: { userData?: Record<string, unknown> } | null | undefined): boolean {
  return Boolean(obj && obj.userData && obj.userData._sharedSpeciesAsset === true);
}

export interface CachedBoneSpec {
  name: string;
  parentIndex: number;
  px: number;
  py: number;
  pz: number;
  rx: number;
  ry: number;
  rz: number;
  sx: number;
  sy: number;
  sz: number;
  boneMapKeys: string[];
  baseRotX: number;
  baseRotY: number;
  baseRotZ: number;
}

export interface CachedSkinnedMeshSpec {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  name: string;
  isPrimaryOpaque: boolean;
  receiveShadow: boolean;
}

export interface CachedSpeciesRigTemplate {
  speciesId: string;
  boneSpecs: CachedBoneSpec[];
  boneInverses: THREE.Matrix4[];
  meshSpecs: CachedSkinnedMeshSpec[];
  scaleFactor: number;
  baseCastShadow: boolean;
  shadowW: number;
  shadowD: number;
  shadowY: number;
  contactShadowVisible: boolean;
  jawSocketParentBoneIndex: number;
  jawSocketPos: [number, number, number];
  sailMaterial?: THREE.MeshStandardMaterial;
}

const speciesRigTemplateCache = new Map<string, CachedSpeciesRigTemplate>();

export function getCachedSpeciesRigTemplate(speciesId: string): CachedSpeciesRigTemplate | undefined {
  return speciesRigTemplateCache.get(speciesId);
}

export function cacheSpeciesRigTemplate(template: CachedSpeciesRigTemplate): void {
  speciesRigTemplateCache.set(template.speciesId, template);
}

let sharedUnitContactShadowGeo: THREE.PlaneGeometry | null = null;
export function getSharedUnitContactShadowGeo(): THREE.PlaneGeometry {
  if (!sharedUnitContactShadowGeo) {
    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    geo.userData._sharedSpeciesAsset = true;
    sharedUnitContactShadowGeo = geo;
  }
  return sharedUnitContactShadowGeo;
}

function getMaterialImage(tex: THREE.Texture | null | undefined): CanvasImageSource | null {
  if (!tex) return null;
  const img = tex.image as CanvasImageSource | undefined;
  if (!img) return null;
  if (
    img instanceof HTMLCanvasElement ||
    img instanceof HTMLImageElement ||
    img instanceof ImageBitmap ||
    (typeof OffscreenCanvas !== 'undefined' && img instanceof OffscreenCanvas)
  ) {
    return img;
  }
  return null;
}

function drawTintedTile(
  targetCtx: CanvasRenderingContext2D,
  dx: number,
  dy: number,
  size: number,
  mat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial | THREE.MeshBasicMaterial
) {
  if (!mat) {
    targetCtx.fillStyle = '#c8c2b6';
    targetCtx.fillRect(dx, dy, size, size);
    return;
  }
  const std = mat as THREE.MeshStandardMaterial;
  const color = std.color ? std.color : new THREE.Color(0xcfc9bc);
  const img = getMaterialImage(std.map);

  if (!img) {
    const isPureWhite = color.r > 0.98 && color.g > 0.98 && color.b > 0.98;
    targetCtx.fillStyle = isPureWhite ? '#cfc9bc' : `#${color.getHexString()}`;
    targetCtx.fillRect(dx, dy, size, size);
    return;
  }

  const tileCanvas = document.createElement('canvas');
  tileCanvas.width = size;
  tileCanvas.height = size;
  const tctx = tileCanvas.getContext('2d')!;
  tctx.imageSmoothingEnabled = false;

  const repX = std.map ? Math.max(1, Math.round(std.map.repeat.x || 1)) : 1;
  const repY = std.map ? Math.max(1, Math.round(std.map.repeat.y || 1)) : 1;
  if (repX === 1 && repY === 1) {
    tctx.drawImage(img, 0, 0, size, size);
  } else {
    const stepX = size / repX;
    const stepY = size / repY;
    for (let ry = 0; ry < repY; ry++) {
      for (let rx = 0; rx < repX; rx++) {
        tctx.drawImage(img, rx * stepX, ry * stepY, stepX, stepY);
      }
    }
  }

  // Multiply by material color tint when not pure white
  if (color.r < 0.995 || color.g < 0.995 || color.b < 0.995) {
    const imgData = tctx.getImageData(0, 0, size, size);
    const data = imgData.data;
    const cr = color.r;
    const cg = color.g;
    const cb = color.b;
    for (let i = 0; i < data.length; i += 4) {
      data[i] = Math.round(data[i] * cr);
      data[i + 1] = Math.round(data[i + 1] * cg);
      data[i + 2] = Math.round(data[i + 2] * cb);
    }
    tctx.putImageData(imgData, 0, 0);
  }

  targetCtx.drawImage(tileCanvas, dx, dy, size, size);
}

function getOrBuildSpeciesAtlas(
  speciesId: string,
  opaqueMats: THREE.Material[],
  primarySkinMat: THREE.MeshStandardMaterial,
  options?: { isAquatic?: boolean }
): CachedSpeciesAtlas {
  const key = `${speciesId}|${opaqueMats.length}|${options?.isAquatic ? 'aq' : 'land'}`;
  const cached = speciesAtlasCache.get(key);
  if (cached) {
    // Map current instance material UUIDs onto cached index UV bounds so cache hits always resolve cleanly
    for (let i = 0; i < opaqueMats.length && i < cached.uvBoundsByIndex.length; i++) {
      cached.uvBoundsByMatUuid.set(opaqueMats[i].uuid, cached.uvBoundsByIndex[i]);
    }
    return cached;
  }

  const count = Math.max(1, opaqueMats.length);
  const gridDim = Math.max(1, Math.ceil(Math.sqrt(count)));
  const hasHighResPbr = opaqueMats.some(
    (m) => Boolean((m as THREE.MeshStandardMaterial).normalMap || (m as THREE.MeshStandardMaterial).aoMap)
  );
  // Crisp high-res tiles capped cleanly at 2048px total atlas to preserve GPU memory budget
  const rawCellSize = hasHighResPbr
    ? gridDim <= 2
      ? 512
      : gridDim <= 4
        ? 384
        : 256
    : gridDim <= 4
      ? 192
      : 128;
  const maxCellForAtlasCap = Math.max(64, Math.floor(2048 / gridDim));
  const cellSize = Math.min(rawCellSize, maxCellForAtlasCap);
  const atlasSize = gridDim * cellSize;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = atlasSize;
  albedoCanvas.height = atlasSize;
  const actx = albedoCanvas.getContext('2d')!;
  actx.imageSmoothingEnabled = hasHighResPbr;
  actx.fillStyle = '#777777';
  actx.fillRect(0, 0, atlasSize, atlasSize);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = atlasSize;
  bumpCanvas.height = atlasSize;
  const bctx = bumpCanvas.getContext('2d')!;
  bctx.imageSmoothingEnabled = hasHighResPbr;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, atlasSize, atlasSize);

  const normalCanvas = document.createElement('canvas');
  normalCanvas.width = atlasSize;
  normalCanvas.height = atlasSize;
  const nctx = normalCanvas.getContext('2d')!;
  nctx.imageSmoothingEnabled = hasHighResPbr;
  nctx.fillStyle = '#8080ff';
  nctx.fillRect(0, 0, atlasSize, atlasSize);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = atlasSize;
  roughCanvas.height = atlasSize;
  const rctx = roughCanvas.getContext('2d')!;
  rctx.imageSmoothingEnabled = hasHighResPbr;
  rctx.fillStyle = '#c8c8c8';
  rctx.fillRect(0, 0, atlasSize, atlasSize);

  const aoCanvas = document.createElement('canvas');
  aoCanvas.width = atlasSize;
  aoCanvas.height = atlasSize;
  const aoctx = aoCanvas.getContext('2d')!;
  aoctx.imageSmoothingEnabled = true;
  aoctx.fillStyle = '#ffffff';
  aoctx.fillRect(0, 0, atlasSize, atlasSize);

  const uvBoundsByMatUuid = new Map<string, { uMin: number; uMax: number; vMin: number; vMax: number }>();
  const uvBoundsByIndex: Array<{ uMin: number; uMax: number; vMin: number; vMax: number }> = [];
  let anyBump = false;
  let anyNormal = false;
  let anyAo = false;

  for (let i = 0; i < opaqueMats.length; i++) {
    const mat = opaqueMats[i] as THREE.MeshStandardMaterial;
    const col = i % gridDim;
    const row = Math.floor(i / gridDim);
    const dx = col * cellSize;
    const dy = row * cellSize;

    drawTintedTile(actx, dx, dy, cellSize, mat);

    const normalImg = getMaterialImage(mat.normalMap);
    if (normalImg) {
      anyNormal = true;
      nctx.drawImage(normalImg, dx, dy, cellSize, cellSize);
    }

    const bumpImg = getMaterialImage(mat.bumpMap);
    if (bumpImg) {
      anyBump = true;
      bctx.drawImage(bumpImg, dx, dy, cellSize, cellSize);
    }

    const aoImg = getMaterialImage(mat.aoMap);
    if (aoImg) {
      anyAo = true;
      aoctx.drawImage(aoImg, dx, dy, cellSize, cellSize);
    }

    const roughVal = typeof mat.roughness === 'number' ? mat.roughness : 0.78;
    const roughImg = getMaterialImage(mat.roughnessMap);
    if (roughImg) {
      const rc = document.createElement('canvas');
      rc.width = cellSize;
      rc.height = cellSize;
      const rcCtx = rc.getContext('2d')!;
      rcCtx.imageSmoothingEnabled = hasHighResPbr;
      rcCtx.drawImage(roughImg, 0, 0, cellSize, cellSize);
      if (roughVal < 0.99) {
        const idata = rcCtx.getImageData(0, 0, cellSize, cellSize);
        const d = idata.data;
        for (let p = 0; p < d.length; p += 4) {
          const v = Math.max(12, Math.min(255, Math.round(d[p] * roughVal)));
          d[p] = v;
          d[p + 1] = v;
          d[p + 2] = v;
        }
        rcCtx.putImageData(idata, 0, 0);
      }
      rctx.drawImage(rc, dx, dy, cellSize, cellSize);
    } else {
      const g = Math.max(18, Math.min(255, Math.round(roughVal * 255)));
      rctx.fillStyle = `rgb(${g},${g},${g})`;
      rctx.fillRect(dx, dy, cellSize, cellSize);
    }

    const pad = 1.0 / atlasSize;
    const uMin = col / gridDim + pad;
    const uMax = (col + 1) / gridDim - pad;
    const vMax = 1.0 - row / gridDim - pad;
    const vMin = 1.0 - (row + 1) / gridDim + pad;
    const bounds = { uMin, uMax, vMin, vMax };
    uvBoundsByMatUuid.set(mat.uuid, bounds);
    uvBoundsByIndex.push(bounds);
  }

  const configureTex = (canvas: HTMLCanvasElement, isSRGB: boolean): THREE.CanvasTexture => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = isSRGB ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    if (hasHighResPbr) {
      tex.magFilter = THREE.LinearFilter;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.generateMipmaps = true;
      tex.anisotropy = 8;
    } else {
      tex.magFilter = THREE.NearestFilter;
      tex.minFilter = THREE.NearestFilter;
      tex.generateMipmaps = false;
    }
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.needsUpdate = true;
    return tex;
  };

  const mapTex = configureTex(albedoCanvas, true);
  const roughTex = configureTex(roughCanvas, false);
  const textures: THREE.CanvasTexture[] = [mapTex, roughTex];

  let normalTex: THREE.CanvasTexture | undefined;
  if (anyNormal) {
    normalTex = configureTex(normalCanvas, false);
    textures.push(normalTex);
  }

  let bumpTex: THREE.CanvasTexture | undefined;
  if (anyBump && !anyNormal) {
    bumpTex = configureTex(bumpCanvas, false);
    textures.push(bumpTex);
  }

  let aoTex: THREE.CanvasTexture | undefined;
  if (anyAo) {
    aoTex = configureTex(aoCanvas, false);
    textures.push(aoTex);
  }

  const material = new THREE.MeshStandardMaterial({
    ...(mapTex ? { map: mapTex } : {}),
    ...(roughTex ? { roughnessMap: roughTex } : {}),
    roughness: 1.0,
    metalness: primarySkinMat.metalness ?? 0.04,
    envMapIntensity: 1.06,
    ...(normalTex ? { normalMap: normalTex, normalScale: new THREE.Vector2(0.84, 0.84) } : {}),
    ...(bumpTex ? { bumpMap: bumpTex, bumpScale: primarySkinMat.bumpScale ?? 0.024 } : {}),
    ...(aoTex ? { aoMap: aoTex, aoMapIntensity: 0.78 } : {}),
  });

  if (!speciesId.startsWith('static_')) {
    attachCreaturePBRGroundShader(material, { isAquatic: options?.isAquatic });
  }
  material.userData._sharedSpeciesAsset = true;

  const entry: CachedSpeciesAtlas = {
    material,
    uvBoundsByMatUuid,
    uvBoundsByIndex,
    textures,
  };
  speciesAtlasCache.set(key, entry);
  return entry;
}

function normalizeGeometryForSkinning(
  sourceGeo: THREE.BufferGeometry,
  worldMatrix: THREE.Matrix4,
  boneIndex: number,
  uvBounds?: { uMin: number; uMax: number; vMin: number; vMax: number }
): THREE.BufferGeometry {
  // Always normalize to non-indexed so mixed BoxGeometry / custom geometries merge cleanly
  const raw = sourceGeo.index ? sourceGeo.toNonIndexed() : sourceGeo.clone();
  raw.applyMatrix4(worldMatrix);

  const posAttr = raw.getAttribute('position');
  const vertCount = posAttr.count;

  if (!raw.getAttribute('normal')) {
    raw.computeVertexNormals();
  }

  // Ensure standard UV attribute exists and remap into atlas cell if provided
  let uvAttr = raw.getAttribute('uv');
  if (!uvAttr) {
    const uvs = new Float32Array(vertCount * 2);
    uvAttr = new THREE.BufferAttribute(uvs, 2);
    raw.setAttribute('uv', uvAttr);
  }
  if (uvBounds) {
    const { uMin, uMax, vMin, vMax } = uvBounds;
    const uSpan = uMax - uMin;
    const vSpan = vMax - vMin;
    const arr = uvAttr.array as Float32Array;
    for (let i = 0; i < vertCount; i++) {
      const u = THREE.MathUtils.clamp(arr[i * 2], 0, 1);
      const v = THREE.MathUtils.clamp(arr[i * 2 + 1], 0, 1);
      arr[i * 2] = uMin + u * uSpan;
      arr[i * 2 + 1] = vMin + v * vSpan;
    }
    uvAttr.needsUpdate = true;
  }

  // Strip any extra attributes except position/normal/uv, and populate uv2 so aoMap samples accurately
  for (const attrName of Object.keys(raw.attributes)) {
    if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
      raw.deleteAttribute(attrName);
    }
  }
  raw.setAttribute('uv2', uvAttr.clone());

  const skinIndices = new Uint16Array(vertCount * 4);
  const skinWeights = new Float32Array(vertCount * 4);
  for (let i = 0; i < vertCount; i++) {
    skinIndices[i * 4] = boneIndex;
    skinWeights[i * 4] = 1.0;
  }
  raw.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  raw.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  return raw;
}

/**
 * Bakes a multi-part Blockbench cuboid creature rig (50-110+ separate BoxGeometry meshes)
 * into a SINGLE THREE.SkinnedMesh (1 draw call!) bound to the live THREE.Bone hierarchy.
 * Any transparent/custom-shader material (e.g. Spinosaurus sail or dragonfly wing) is merged
 * into at most 1 secondary SkinnedMesh sharing the exact same Skeleton.
 */
export function bakeCreatureRigToSkinnedMesh(
  speciesId: string,
  rootGroup: THREE.Group,
  assemblyBone: THREE.Bone,
  primarySkinMat: THREE.MeshStandardMaterial,
  sailMaterial: THREE.Material | undefined,
  castShadow: boolean,
  isAquatic = false
): THREE.SkinnedMesh[] {
  // Ensure bind-pose world matrices are up-to-date while rootGroup is at identity
  rootGroup.updateMatrixWorld(true);

  // 1. Collect all THREE.Bone nodes in stable traversal order (assemblyBone is always index 0)
  const boneList: THREE.Bone[] = [];
  const boneIndexMap = new Map<THREE.Object3D, number>();
  assemblyBone.traverse((obj) => {
    if ((obj as THREE.Bone).isBone) {
      boneIndexMap.set(obj, boneList.length);
      boneList.push(obj as THREE.Bone);
    }
  });
  if (boneList.length === 0) return [];

  // 2. Collect every cuboid Mesh under assemblyBone with its nearest ancestor Bone index
  const collected: { mesh: THREE.Mesh; boneIndex: number; mat: THREE.Material }[] = [];
  const opaqueMats: THREE.Material[] = [];
  const opaqueMatSet = new Set<string>();
  const extraBuckets = new Map<THREE.Material, { mesh: THREE.Mesh; boneIndex: number }[]>();

  const findNearestBoneIndex = (obj: THREE.Object3D): number => {
    let curr: THREE.Object3D | null = obj.parent;
    while (curr) {
      const idx = boneIndexMap.get(curr);
      if (idx !== undefined) return idx;
      curr = curr.parent;
    }
    return 0;
  };

  assemblyBone.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (!m.isMesh || !m.geometry || Array.isArray(m.material)) return;
    const mat = m.material;
    const boneIndex = findNearestBoneIndex(m);
    const std = mat as THREE.MeshStandardMaterial;
    const isSpecial =
      mat === sailMaterial ||
      mat.transparent === true ||
      mat.alphaTest > 0 ||
      mat.side === THREE.DoubleSide ||
      (std.emissive && std.emissive.getHex() !== 0x000000 && (std.emissiveIntensity ?? 1) > 0.05) ||
      Boolean(mat.userData?.windEnabled);

    if (isSpecial) {
      let bucket = extraBuckets.get(mat);
      if (!bucket) {
        bucket = [];
        extraBuckets.set(mat, bucket);
      }
      bucket.push({ mesh: m, boneIndex });
    } else {
      if (!opaqueMatSet.has(mat.uuid)) {
        opaqueMatSet.add(mat.uuid);
        opaqueMats.push(mat);
      }
      collected.push({ mesh: m, boneIndex, mat });
    }
  });

  if (collected.length === 0 && extraBuckets.size === 0) return [];

  const invRoot = rootGroup.matrixWorld.clone().invert();
  const tempMat4 = new THREE.Matrix4();
  const skeleton = new THREE.Skeleton(boneList);
  // Compute bone inverses cleanly in rootGroup space
  const boneInverses: THREE.Matrix4[] = boneList.map((b) =>
    invRoot.clone().multiply(b.matrixWorld).invert()
  );
  skeleton.boneInverses = boneInverses;

  const createdSkinnedMeshes: THREE.SkinnedMesh[] = [];

  // 3. Build single combined opaque SkinnedMesh (1 draw call for entire body!)
  if (collected.length > 0) {
    const atlas = getOrBuildSpeciesAtlas(speciesId, opaqueMats, primarySkinMat, { isAquatic });
    const geosToMerge: THREE.BufferGeometry[] = [];
    for (let i = 0; i < collected.length; i++) {
      const item = collected[i];
      tempMat4.multiplyMatrices(invRoot, item.mesh.matrixWorld);
      const uvBounds = atlas.uvBoundsByMatUuid.get(item.mat.uuid);
      geosToMerge.push(normalizeGeometryForSkinning(item.mesh.geometry, tempMat4, item.boneIndex, uvBounds));
    }

    const merged = mergeGeometries(geosToMerge, false);
    for (let i = 0; i < geosToMerge.length; i++) {
      geosToMerge[i].dispose();
    }
    if (merged) {
      merged.computeBoundingBox();
      merged.computeBoundingSphere();
      merged.userData._sharedSpeciesAsset = true;
      const skinned = new THREE.SkinnedMesh(merged, atlas.material);
      skinned.name = `SkinnedRig_${speciesId}`;
      skinned.castShadow = castShadow;
      skinned.receiveShadow = castShadow;
      // Creature-level frustum, distance & burrow culling is handled on rootGroup in SmartSpawner
      skinned.frustumCulled = false;
      rootGroup.add(skinned);
      skinned.bind(skeleton, new THREE.Matrix4());
      createdSkinnedMeshes.push(skinned);
    }
  }

  // 4. Build optional secondary SkinnedMeshes for rare transparent/sail materials
  for (const [mat, items] of extraBuckets.entries()) {
    const geosToMerge: THREE.BufferGeometry[] = [];
    for (let i = 0; i < items.length; i++) {
      tempMat4.multiplyMatrices(invRoot, items[i].mesh.matrixWorld);
      geosToMerge.push(normalizeGeometryForSkinning(items[i].mesh.geometry, tempMat4, items[i].boneIndex));
    }
    const merged = mergeGeometries(geosToMerge, false);
    for (let i = 0; i < geosToMerge.length; i++) {
      geosToMerge[i].dispose();
    }
    if (merged) {
      merged.computeBoundingBox();
      merged.computeBoundingSphere();
      merged.userData._sharedSpeciesAsset = true;
      mat.userData = mat.userData || {};
      mat.userData._sharedSpeciesAsset = true;
      const skinned = new THREE.SkinnedMesh(merged, mat);
      skinned.name = `SkinnedRigExtra_${speciesId}`;
      skinned.castShadow = false;
      skinned.receiveShadow = false;
      skinned.frustumCulled = false;
      rootGroup.add(skinned);
      skinned.bind(skeleton, new THREE.Matrix4());
      createdSkinnedMeshes.push(skinned);
    }
  }

  // 5. Remove all individual cuboid Meshes and dispose their individual BoxGeometries
  for (let i = 0; i < collected.length; i++) {
    const m = collected[i].mesh;
    m.parent?.remove(m);
    if (!isSharedSpeciesAsset(m.geometry)) {
      m.geometry.dispose();
    }
  }
  for (const items of extraBuckets.values()) {
    for (let i = 0; i < items.length; i++) {
      const m = items[i].mesh;
      m.parent?.remove(m);
      if (!isSharedSpeciesAsset(m.geometry)) {
        m.geometry.dispose();
      }
    }
  }

  return createdSkinnedMeshes;
}

/**
 * Merges static Mesh children inside a group by Material into 1 Mesh per Material,
 * cutting 10-40 cuboid draw calls down to 1-3 draw calls while preserving transforms & UVs.
 */
export function mergeStaticGroupMeshes(
  root: THREE.Object3D,
  options?: {
    skipObjects?: Set<THREE.Object3D>;
    forceCastShadow?: boolean;
    forceReceiveShadow?: boolean;
    namePrefix?: string;
  }
): THREE.Mesh[] {
  root.updateMatrixWorld(true);
  const invRoot = root.matrixWorld.clone().invert();
  const skipObjects = options?.skipObjects;
  const isSkipped = (obj: THREE.Object3D): boolean => {
    if (!skipObjects || skipObjects.size === 0) return false;
    let curr: THREE.Object3D | null = obj;
    while (curr && curr !== root) {
      if (skipObjects.has(curr)) return true;
      curr = curr.parent;
    }
    return false;
  };

  const buckets = new Map<THREE.Material, THREE.Mesh[]>();
  root.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (!m.isMesh || (m as THREE.InstancedMesh).isInstancedMesh || (m as THREE.SkinnedMesh).isSkinnedMesh) {
      return;
    }
    if (isSkipped(m) || Array.isArray(m.material)) return;
    let list = buckets.get(m.material);
    if (!list) {
      list = [];
      buckets.set(m.material, list);
    }
    list.push(m);
  });

  const mergedMeshes: THREE.Mesh[] = [];
  const tempMat = new THREE.Matrix4();

  for (const [mat, meshes] of buckets.entries()) {
    if (meshes.length <= 1) {
      if (meshes.length === 1) {
        if (options?.forceCastShadow !== undefined) meshes[0].castShadow = options.forceCastShadow;
        if (options?.forceReceiveShadow !== undefined) meshes[0].receiveShadow = options.forceReceiveShadow;
      }
      continue;
    }

    const geos: THREE.BufferGeometry[] = [];
    for (let i = 0; i < meshes.length; i++) {
      const m = meshes[i];
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      tempMat.multiplyMatrices(invRoot, m.matrixWorld);
      g.applyMatrix4(tempMat);
      if (!g.getAttribute('normal')) g.computeVertexNormals();
      if (!g.getAttribute('uv')) {
        const count = g.getAttribute('position').count;
        g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
      }
      for (const attrName of Object.keys(g.attributes)) {
        if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
          g.deleteAttribute(attrName);
        }
      }
      geos.push(g);
    }

    const mergedGeo = mergeGeometries(geos, false);
    for (let i = 0; i < geos.length; i++) geos[i].dispose();
    if (!mergedGeo) continue;

    mergedGeo.computeBoundingBox();
    mergedGeo.computeBoundingSphere();

    const mergedMesh = new THREE.Mesh(mergedGeo, mat);
    mergedMesh.name = options?.namePrefix ? `${options.namePrefix}_Merged` : 'MergedStaticProp';
    mergedMesh.castShadow =
      options?.forceCastShadow !== undefined ? options.forceCastShadow : meshes.some((m) => m.castShadow);
    mergedMesh.receiveShadow =
      options?.forceReceiveShadow !== undefined ? options.forceReceiveShadow : meshes.some((m) => m.receiveShadow);
    root.add(mergedMesh);
    mergedMeshes.push(mergedMesh);

    for (let i = 0; i < meshes.length; i++) {
      const m = meshes[i];
      m.parent?.remove(m);
      m.geometry.dispose();
    }
  }

  return mergedMeshes;
}

/**
 * Bakes all opaque MeshStandardMaterial cuboid meshes inside a static group into ONE SINGLE
 * THREE.Mesh (1 draw call!) using a cached NearestFilter pixel-art PBR atlas, while merging
 * any transparent/glowing sub-meshes (e.g. tinted cabin glass, headlights) by material.
 */
export function bakeStaticGroupToAtlasMesh(
  atlasKey: string,
  root: THREE.Object3D,
  options?: {
    skipObjects?: Set<THREE.Object3D>;
    forceCastShadow?: boolean;
    forceReceiveShadow?: boolean;
    namePrefix?: string;
  }
): THREE.Mesh[] {
  root.updateMatrixWorld(true);
  const invRoot = root.matrixWorld.clone().invert();
  const skipObjects = options?.skipObjects;
  const isSkipped = (obj: THREE.Object3D): boolean => {
    if (!skipObjects || skipObjects.size === 0) return false;
    let curr: THREE.Object3D | null = obj;
    while (curr && curr !== root) {
      if (skipObjects.has(curr)) return true;
      curr = curr.parent;
    }
    return false;
  };

  const opaqueMeshes: THREE.Mesh[] = [];
  const opaqueMats: THREE.Material[] = [];
  const opaqueMatSet = new Set<string>();
  const specialBuckets = new Map<THREE.Material, THREE.Mesh[]>();

  root.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (
      !m.isMesh ||
      !m.geometry ||
      (m as THREE.InstancedMesh).isInstancedMesh ||
      (m as THREE.SkinnedMesh).isSkinnedMesh ||
      isSkipped(m) ||
      Array.isArray(m.material)
    ) {
      return;
    }
    const mat = m.material;
    const std = mat as THREE.MeshStandardMaterial;
    const isBasic = (mat as THREE.MeshBasicMaterial).isMeshBasicMaterial === true;
    const isSpecial =
      isBasic ||
      mat.transparent === true ||
      mat.alphaTest > 0 ||
      mat.side === THREE.DoubleSide ||
      (std.emissive && std.emissive.getHex() !== 0x000000 && (std.emissiveIntensity ?? 1) > 0.05) ||
      Boolean(mat.userData?.windEnabled);

    if (isSpecial) {
      let bucket = specialBuckets.get(mat);
      if (!bucket) {
        bucket = [];
        specialBuckets.set(mat, bucket);
      }
      bucket.push(m);
    } else {
      if (!opaqueMatSet.has(mat.uuid)) {
        opaqueMatSet.add(mat.uuid);
        opaqueMats.push(mat);
      }
      opaqueMeshes.push(m);
    }
  });

  const created: THREE.Mesh[] = [];
  const tempMat = new THREE.Matrix4();

  const normalizeStaticGeo = (
    src: THREE.BufferGeometry,
    relMat: THREE.Matrix4,
    uvBounds?: { uMin: number; uMax: number; vMin: number; vMax: number }
  ): THREE.BufferGeometry => {
    const g = src.index ? src.toNonIndexed() : src.clone();
    g.applyMatrix4(relMat);
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    let uvAttr = g.getAttribute('uv');
    const count = g.getAttribute('position').count;
    if (!uvAttr) {
      uvAttr = new THREE.BufferAttribute(new Float32Array(count * 2), 2);
      g.setAttribute('uv', uvAttr);
    }
    if (uvBounds) {
      const { uMin, uMax, vMin, vMax } = uvBounds;
      const uSpan = uMax - uMin;
      const vSpan = vMax - vMin;
      const arr = uvAttr.array as Float32Array;
      for (let i = 0; i < count; i++) {
        const u = THREE.MathUtils.clamp(arr[i * 2], 0, 1);
        const v = THREE.MathUtils.clamp(arr[i * 2 + 1], 0, 1);
        arr[i * 2] = uMin + u * uSpan;
        arr[i * 2 + 1] = vMin + v * vSpan;
      }
      uvAttr.needsUpdate = true;
    }
    for (const attrName of Object.keys(g.attributes)) {
      if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
        g.deleteAttribute(attrName);
      }
    }
    return g;
  };

  if (opaqueMeshes.length >= 2) {
    const primaryMat = opaqueMats[0] as THREE.MeshStandardMaterial;
    const atlas = getOrBuildSpeciesAtlas(`static_${atlasKey}`, opaqueMats, primaryMat);
    const geos: THREE.BufferGeometry[] = [];
    let maxRenderOrder = 0;
    for (let i = 0; i < opaqueMeshes.length; i++) {
      const m = opaqueMeshes[i];
      if (m.renderOrder > maxRenderOrder) maxRenderOrder = m.renderOrder;
      tempMat.multiplyMatrices(invRoot, m.matrixWorld);
      const uvBounds = atlas.uvBoundsByMatUuid.get((m.material as THREE.Material).uuid);
      geos.push(normalizeStaticGeo(m.geometry, tempMat, uvBounds));
    }
    const mergedGeo = mergeGeometries(geos, false);
    for (let i = 0; i < geos.length; i++) geos[i].dispose();

    if (mergedGeo) {
      mergedGeo.computeBoundingBox();
      mergedGeo.computeBoundingSphere();
      const baked = new THREE.Mesh(mergedGeo, atlas.material);
      baked.name = options?.namePrefix ? `${options.namePrefix}_Baked` : `Baked_${atlasKey}`;
      baked.castShadow =
        options?.forceCastShadow !== undefined
          ? options.forceCastShadow
          : opaqueMeshes.some((m) => m.castShadow);
      baked.receiveShadow =
        options?.forceReceiveShadow !== undefined
          ? options.forceReceiveShadow
          : opaqueMeshes.some((m) => m.receiveShadow);
      baked.renderOrder = maxRenderOrder;
      root.add(baked);
      created.push(baked);

      for (let i = 0; i < opaqueMeshes.length; i++) {
        const m = opaqueMeshes[i];
        m.parent?.remove(m);
        m.geometry.dispose();
      }
    }
  } else if (opaqueMeshes.length === 1) {
    if (options?.forceCastShadow !== undefined) opaqueMeshes[0].castShadow = options.forceCastShadow;
    if (options?.forceReceiveShadow !== undefined) opaqueMeshes[0].receiveShadow = options.forceReceiveShadow;
  }

  for (const [mat, meshes] of specialBuckets.entries()) {
    if (meshes.length <= 1) {
      if (meshes.length === 1) {
        if (options?.forceCastShadow !== undefined) {
          meshes[0].castShadow = options.forceCastShadow && !mat.transparent;
        }
        if (options?.forceReceiveShadow !== undefined) {
          meshes[0].receiveShadow = options.forceReceiveShadow;
        }
      }
      continue;
    }
    const geos: THREE.BufferGeometry[] = [];
    let maxRenderOrder = 0;
    for (let i = 0; i < meshes.length; i++) {
      const m = meshes[i];
      if (m.renderOrder > maxRenderOrder) maxRenderOrder = m.renderOrder;
      tempMat.multiplyMatrices(invRoot, m.matrixWorld);
      geos.push(normalizeStaticGeo(m.geometry, tempMat));
    }
    const mergedGeo = mergeGeometries(geos, false);
    for (let i = 0; i < geos.length; i++) geos[i].dispose();
    if (!mergedGeo) continue;
    mergedGeo.computeBoundingBox();
    mergedGeo.computeBoundingSphere();
    const mergedMesh = new THREE.Mesh(mergedGeo, mat);
    mergedMesh.name = options?.namePrefix ? `${options.namePrefix}_Special` : `BakedSpecial_${atlasKey}`;
    mergedMesh.castShadow =
      options?.forceCastShadow !== undefined
        ? options.forceCastShadow && !mat.transparent
        : !mat.transparent && meshes.some((m) => m.castShadow);
    mergedMesh.receiveShadow =
      options?.forceReceiveShadow !== undefined
        ? options.forceReceiveShadow
        : meshes.some((m) => m.receiveShadow);
    mergedMesh.renderOrder = maxRenderOrder;
    root.add(mergedMesh);
    created.push(mergedMesh);

    for (let i = 0; i < meshes.length; i++) {
      const m = meshes[i];
      m.parent?.remove(m);
      m.geometry.dispose();
    }
  }

  return created;
}

/**
 * Merges an array of colored BoxGeometry parts into a single vertex-colored BufferGeometry
 * so multi-part props (fruit nodes, burrows, dragonflies) can render in ONE single InstancedMesh!
 */
export function buildMergedVertexColoredBoxes(
  parts: Array<{
    size: [number, number, number];
    pos: [number, number, number];
    rot?: [number, number, number];
    colorHex: string | number;
  }>
): THREE.BufferGeometry {
  const geos: THREE.BufferGeometry[] = [];
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    const g = new THREE.BoxGeometry(p.size[0], p.size[1], p.size[2]).toNonIndexed();
    dummy.position.set(p.pos[0], p.pos[1], p.pos[2]);
    if (p.rot) {
      dummy.rotation.set(p.rot[0], p.rot[1], p.rot[2]);
    } else {
      dummy.rotation.set(0, 0, 0);
    }
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    g.applyMatrix4(dummy.matrix);

    color.set(p.colorHex);
    const count = g.getAttribute('position').count;
    const colors = new Float32Array(count * 3);
    for (let v = 0; v < count; v++) {
      colors[v * 3] = color.r;
      colors[v * 3 + 1] = color.g;
      colors[v * 3 + 2] = color.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geos.push(g);
  }

  const merged = mergeGeometries(geos, false);
  for (let i = 0; i < geos.length; i++) geos[i].dispose();
  if (!merged) {
    return new THREE.BoxGeometry(0.1, 0.1, 0.1);
  }
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Creates a MeshBasicMaterial that reads per-instance `aOpacity` attribute
 * so expanding water ripples / splash rings / smoke puffs render in ONE InstancedMesh draw call!
 */
export function createInstancedAlphaBasicMaterial(options?: {
  side?: THREE.Side;
  depthWrite?: boolean;
  color?: number;
}): THREE.MeshBasicMaterial {
  const mat = new THREE.MeshBasicMaterial({
    color: options?.color ?? 0xe8e4dc,
    transparent: true,
    opacity: 1.0,
    side: options?.side ?? THREE.DoubleSide,
    depthWrite: options?.depthWrite ?? false,
  });

  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute float aOpacity;
varying float vInstanceOpacity;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vInstanceOpacity = aOpacity;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying float vInstanceOpacity;`
      )
      .replace(
        '#include <dithering_fragment>',
        `gl_FragColor.a *= vInstanceOpacity;
if (gl_FragColor.a < 0.005) discard;
#include <dithering_fragment>`
      );
  };
  mat.customProgramCacheKey = () => 'instanced_alpha_basic_v1';
  return mat;
}
