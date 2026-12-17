import * as THREE from 'three';
import { Species, EraId, ExpeditionRegionId } from '../types/paleo';
import { WeatherData } from './RealWeatherService';
import {
  getEraWorldSpec,
  normalizeExpeditionRegionId,
  kem_kemPalette,
  dinosaur_parkPalette,
  alberta_hcfPalette,
  alberta_kpgPalette,
  eromanga_wintonPalette,
  cedar_mountainPalette,
  coahuilaPalette,
  zealandiaPalette,
} from './EraWorldRegistry';
import { getActiveRegion } from './PermianCutlerBiome';
import { getLaramidiaSlice } from './LaramidiaBiome';
import {
  getActiveAlbertaHorizon,
  getAlbertaHorizonWaterOffset,
  getKpgAshCoalEnabled,
} from './AlbertaCanyonBiome';
import { WorldCalendar } from './WorldCalendar';
import {
  getGroundPBRSet,
  getWaterNormalTexture,
  getCreaturePBRTextures,
  getCreatureMicroDetailNormalMap,
  getKeratinPBRTextures,
  getFrillPBRTextures,
  getHighResGlossyEyeTexture,
} from './ProceduralPBRTextures';
import {
  attachCreaturePBRGroundShader,
  updateCreatureShaderEnvironment,
} from './RigOptimizationUtils';
import { BlockbenchPrehistoricFlora } from './BlockbenchPrehistoricFlora';

export const KPG_END_CRETACEOUS_REGIONS = new Set<ExpeditionRegionId>([
  'lost_basin',
  'wa_gingin_miria',
  'antarctica_james_ross',
  'tremp_basin',
]);

/**
 * Shared PBR Texture & Material Cache (AssetCache.ts)
 * High-res 512x512 procedural dinosaur skin PBR maps, exposed Drumheller rock strata shader,
 * physical atmospheric sky dome, animated river water, and shared props materials.
 */
class AssetCacheService {
  private speciesTextures: Map<string, { map: THREE.CanvasTexture; bump: THREE.CanvasTexture; roughness: THREE.CanvasTexture }> = new Map();
  private speciesMaterials: Map<string, THREE.MeshStandardMaterial> = new Map();
  private frillMaterials: Map<string, THREE.MeshStandardMaterial> = new Map();
  private ammoniteShellMaterials: Map<string, THREE.MeshStandardMaterial> = new Map();
  private eyeMaterials: Map<string, THREE.MeshPhysicalMaterial> = new Map();
  private keratinMaterials: Map<string, THREE.MeshStandardMaterial> = new Map();
  private teethMaterial: THREE.MeshStandardMaterial | null = null;
  private contactShadowTexture: THREE.CanvasTexture | null = null;
  private contactShadowMaterial: THREE.MeshBasicMaterial | null = null;

  private terrainMaterials: Map<string, THREE.MeshStandardMaterial> = new Map();
  private quadtreeTerrainMaterials: Set<THREE.MeshStandardMaterial> = new Set();
  private waterMaterials: Map<string, THREE.ShaderMaterial> = new Map();

  // Shared reactive shader uniforms
  public timeUniform: { value: number } = { value: 0 };
  public snowCoverageUniform: { value: number } = { value: 0 };
  public frostAmountUniform: { value: number } = { value: 0 };
  public wetnessUniform: { value: number } = { value: 0 };
  public windVectorUniform: { value: THREE.Vector2 } = { value: new THREE.Vector2(1.0, 0.3) };
  public windDirUniform: { value: THREE.Vector2 } = { value: new THREE.Vector2(0.85, 0.52) };
  public windSpeedUniform: { value: number } = { value: 15.0 };
  public cloudCoverUniform: { value: number } = { value: 0.28 };
  public sunDirectionUniform: { value: THREE.Vector3 } = { value: new THREE.Vector3(0.45, 0.65, 0.4).normalize() };
  public lightningFlashUniform: { value: number } = { value: 0 };
  public riverLevelOffsetUniform: { value: number } = { value: 0 };
  public waterClarityUniform: { value: number } = { value: 0.72 };
  public riverFlowScaleUniform: { value: number } = { value: 1.05 };
  public groundMoistureUniform: { value: number } = { value: 0.28 };
  public regionIdUniform: { value: number } = { value: 0.0 }; // 0 = Lost Basin, 1 = Cutler Permian, 2 = Ice Age
  public polarAuroraUniform: { value: number } = { value: 0.0 }; // 0..1 Antarctic-Circle Polar Aurora Australis (VIC/TAS)
  public daylightUniform: { value: number } = { value: 1.0 }; // 1 = Day, 0.22 = Night
  public customSkyWeightUniform: { value: number } = { value: 0.0 };
  public customSkyZenithUniform: { value: THREE.Color } = { value: new THREE.Color(0x3a7ec2) };
  public customSkyHorizonUniform: { value: THREE.Color } = { value: new THREE.Color(0xdbe8f0) };
  public customSkyEarthUniform: { value: THREE.Color } = { value: new THREE.Color(0x554738) };
  public kpgAshCoalUniform: { value: number } = { value: 0.0 };
  public kpgImpactEventUniform: { value: number } = { value: 0.0 };
  public laramidiaSliceUniform: { value: number } = { value: 0.0 };
  public seasonAutumnUniform: { value: number } = { value: 0.0 };
  public seasonSpringUniform: { value: number } = { value: 0.0 };
  public fogColorUniform: { value: THREE.Color } = { value: new THREE.Color(0xc8dce8) };
  public waterOriginUniform: { value: THREE.Vector2 } = { value: new THREE.Vector2(0, 0) };

  constructor() {
    this.initContactShadow();
  }

  public updateTime(delta: number) {
    this.timeUniform.value += delta;
  }

  public getWindUniforms() {
    return {
      uTime: this.timeUniform,
      uWindDir: this.windDirUniform,
      uWindSpeed: this.windSpeedUniform,
    };
  }

  public syncWeatherUniforms(weather: WeatherData) {
    this.snowCoverageUniform.value = weather.snowCoverage;
    this.frostAmountUniform.value = weather.frostAmount;
    const wetness = weather.wetness ?? (weather.isRaining || weather.isStormy ? 1.0 : 0.0);
    this.wetnessUniform.value = wetness;
    this.cloudCoverUniform.value = weather.cloudCover / 100.0;
    this.lightningFlashUniform.value = weather.lightningFlash ?? 0.0;
    const activeReg = getActiveRegion();
    const isLostBasinRegion = activeReg === 'lost_basin';
    const albertaWaterOffset = isLostBasinRegion ? getAlbertaHorizonWaterOffset() : 0.0;
    this.riverLevelOffsetUniform.value = (weather.riverLevelOffset ?? 0.0) + albertaWaterOffset;
    const kpgActiveHere =
      getKpgAshCoalEnabled() &&
      ((isLostBasinRegion && getActiveAlbertaHorizon() === 'scollard_kpg') ||
        (activeReg !== 'lost_basin' && KPG_END_CRETACEOUS_REGIONS.has(activeReg)));
    this.kpgAshCoalUniform.value = kpgActiveHere ? 1.0 : 0.0;
    this.laramidiaSliceUniform.value =
      activeReg === 'laramidia_cedar_mountain' && getLaramidiaSlice() === 'coahuila_pen_84ma' ? 1.0 : 0.0;
    const calMonth = WorldCalendar.getDate().month;
    const calAutumn =
      calMonth === 9 ? 0.55 : calMonth === 10 || calMonth === 11 ? 0.92 : calMonth === 12 || calMonth === 1 ? 0.72 : 0.0;
    const weatherAutumn =
      weather.seasonId === 'cool_wet' || weather.seasonId === 'monsoon' ? 0.70 : 0.12;
    this.seasonAutumnUniform.value = Math.max(weatherAutumn, calAutumn);
    this.seasonSpringUniform.value = weather.seasonId === 'spring' ? 1.0 : 0.0;
    BlockbenchPrehistoricFlora.syncSeasonalTint(this.seasonAutumnUniform.value);
    this.waterClarityUniform.value = weather.waterClarity ?? 0.72;
    const rainBoost = (weather.rainIntensity ?? 0) * 0.22;
    if (weather.climateSource === 'live_modern') {
      this.riverFlowScaleUniform.value = THREE.MathUtils.clamp(0.88 + rainBoost * 1.4, 0.72, 1.38);
    } else if (weather.seasonId === 'monsoon') {
      this.riverFlowScaleUniform.value = THREE.MathUtils.clamp(1.34 + rainBoost, 1.28, 1.58);
    } else if (weather.seasonId === 'summer') {
      this.riverFlowScaleUniform.value = THREE.MathUtils.clamp(0.60 + rainBoost * 0.7, 0.58, 0.85);
    } else if (weather.seasonId === 'cool_wet') {
      this.riverFlowScaleUniform.value = THREE.MathUtils.clamp(0.94 + rainBoost * 0.8, 0.88, 1.15);
    } else {
      this.riverFlowScaleUniform.value = THREE.MathUtils.clamp(1.02 + rainBoost * 0.8, 0.96, 1.22);
    }

    const windRad = (weather.windDirectionDeg * Math.PI) / 180;
    const dirX = Math.cos(windRad);
    const dirZ = Math.sin(windRad);
    this.windDirUniform.value.set(dirX, dirZ);
    this.windSpeedUniform.value = weather.windSpeedKmh;

    const strength = Math.max(0.25, Math.min(3.5, weather.windSpeedKmh / 14.0));
    this.windVectorUniform.value.set(dirX * strength, dirZ * strength);

    // Wet sheen drops dinosaur skin roughness naturally during showers & Coastal Monsoon storms
    // Always preserve sleek wet-sheen roughness on pelagic marine reptiles & cephalopods!
    const targetRough = THREE.MathUtils.lerp(0.94, 0.34, THREE.MathUtils.clamp(wetness, 0, 1));
    for (const [id, mat] of this.speciesMaterials.entries()) {
      const speciesRough =
        id === 'platypterygius'
          ? 0.28
          : id === 'kronosaurus'
            ? 0.36
            : id === 'eromanga_belemnite'
              ? 0.30
              : id === 'eromanga_ammonite'
                ? 0.34
                : targetRough;
      if (Math.abs(mat.roughness - speciesRough) > 0.02) {
        mat.roughness = speciesRough;
      }
    }
    const springBoost = 1.0 + Math.max(0, Math.min(1, this.seasonSpringUniform?.value ?? 0)) * 0.12;
    for (const mat of this.frillMaterials.values()) {
      const frillRough = THREE.MathUtils.lerp(0.92, 0.34, THREE.MathUtils.clamp(wetness, 0, 1));
      if (Math.abs(mat.roughness - frillRough) > 0.02) {
        mat.roughness = frillRough;
      }
      mat.color.setRGB(springBoost, 1.0 + (springBoost - 1.0) * 0.5, 1.0);
    }
    for (const mat of this.plateCrestMaterials.values()) {
      mat.color.setRGB(springBoost, 1.0 + (springBoost - 1.0) * 0.4, 1.0);
    }
    const activeSpec = getEraWorldSpec(activeReg);
    updateCreatureShaderEnvironment(
      activeSpec.shader.groundFlatA,
      this.riverLevelOffsetUniform.value,
      THREE.MathUtils.clamp(wetness, 0, 1)
    );
  }

  // ==========================================
  // PROCEDURAL SOFT CONTACT SHADOW
  // ==========================================
  private initContactShadow() {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
    grad.addColorStop(0, 'rgba(10, 7, 5, 0.84)');
    grad.addColorStop(0.42, 'rgba(16, 12, 9, 0.50)');
    grad.addColorStop(0.78, 'rgba(20, 15, 10, 0.16)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);

    this.contactShadowTexture = new THREE.CanvasTexture(canvas);
    this.contactShadowMaterial = new THREE.MeshBasicMaterial({
      map: this.contactShadowTexture,
      transparent: true,
      depthWrite: false,
      opacity: 0.78,
    });
  }

  public getContactShadowMaterial(): THREE.MeshBasicMaterial {
    return this.contactShadowMaterial!;
  }

  // ==========================================
  // CRISP PIXEL-ART BLOCKBENCH PBR TEXTURES (NearestFilter — CLEAN & ORGANIC)
  // Subtle 2-3 tone pixel-art scale dithering (+-12% lightness), smooth pixel-stepped
  // countershading, and dedicated per-part materials (body, belly, plate/crest, frill, keratin, eye).
  // ZERO harsh waffle grids, ZERO black static specks, ZERO repeated eyeball rings.
  // ==========================================
  private accentMaterials: Map<string, THREE.MeshStandardMaterial> = new Map();
  private plateCrestMaterials: Map<string, THREE.MeshStandardMaterial> = new Map();
  private rhamphoWingMembraneMat: THREE.MeshStandardMaterial | null = null;
  private rhamphoWingTipMat: THREE.MeshStandardMaterial | null = null;
  private rhamphoTailBandMat: THREE.MeshStandardMaterial | null = null;
  private rhamphoTailVaneMat: THREE.MeshStandardMaterial | null = null;
  private dragonflyWingMat: THREE.MeshStandardMaterial | null = null;
  private batWingMembraneMat: THREE.MeshStandardMaterial | null = null;
  private shieldBossMat: THREE.MeshStandardMaterial | null = null;

  private configurePixelTexture(tex: THREE.CanvasTexture, isSRGB: boolean, repeat = true): THREE.CanvasTexture {
    if (isSRGB) tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    tex.needsUpdate = true;
    return tex;
  }

  private adjustLightness(hex: string, deltaL: number, deltaS = 0): string {
    const c = new THREE.Color(hex);
    const hsl = { h: 0, s: 0, l: 0 };
    c.getHSL(hsl);
    c.setHSL(
      hsl.h,
      THREE.MathUtils.clamp(hsl.s + deltaS, 0, 1),
      THREE.MathUtils.clamp(hsl.l + deltaL, 0.04, 0.96)
    );
    return `#${c.getHexString()}`;
  }

  public getSpeciesMaterial(species: Species): THREE.MeshStandardMaterial {
    if (this.speciesMaterials.has(species.id)) {
      return this.speciesMaterials.get(species.id)!;
    }

    const isSleekMarine =
      species.habitat === 'aquatic' ||
      species.id === 'platypterygius' ||
      species.id === 'kronosaurus' ||
      species.id === 'eromanga_belemnite' ||
      species.id === 'eromanga_ammonite' ||
      species.id === 'koolasuchus' ||
      species.id === 'paracyclotosaurus';

    // Route ALL spawned species through 512x512 procedural PBR maps (albedo + Sobel normal + roughness + cavity AO)
    // plus topographic ground-blending, 4K-equivalent micro-detail, and dynamic wetness shader integration.
    const pbr = getCreaturePBRTextures(species);
    const mat = new THREE.MeshStandardMaterial({
      map: pbr.map,
      normalMap: pbr.normalMap,
      normalScale: new THREE.Vector2(0.86, 0.86),
      roughnessMap: pbr.roughnessMap,
      ...(pbr.aoMap ? { aoMap: pbr.aoMap, aoMapIntensity: 0.78 } : {}),
      roughness: isSleekMarine ? 0.72 : 0.96,
      metalness: isSleekMarine ? 0.09 : 0.04,
      envMapIntensity: 1.06,
    });
    attachCreaturePBRGroundShader(mat, { isAquatic: species.habitat === 'aquatic' });

    this.speciesMaterials.set(species.id, mat);
    return mat;
  }

  /**
   * Clean, subtle 64x64 pixel-art material for individual anatomical parts (belly, under-tail, membranes, trim).
   * Uses ONLY organic +-10% lightness 2-3 tone dithering — ZERO dark outlines or grid trenches!
   */
  public getAccentPixelMaterial(hexColor: string, detailHex?: string, rough = 0.8): THREE.MeshStandardMaterial {
    const key = `${hexColor}_${detailHex || 'none'}_${rough.toFixed(2)}`;
    if (this.accentMaterials.has(key)) {
      return this.accentMaterials.get(key)!;
    }

    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;

    const bumpCanvas = document.createElement('canvas');
    bumpCanvas.width = size;
    bumpCanvas.height = size;
    const bctx = bumpCanvas.getContext('2d')!;
    bctx.imageSmoothingEnabled = false;

    const toneDark = this.adjustLightness(hexColor, -0.065);
    const toneMid = hexColor;
    const toneLight = this.adjustLightness(hexColor, 0.065);
    const subtleDetail = detailHex
      ? `#${new THREE.Color(hexColor).lerp(new THREE.Color(detailHex), 0.28).getHexString()}`
      : toneLight;

    let seed = 4219;
    for (let i = 0; i < key.length; i++) seed = (seed * 33 + key.charCodeAt(i)) % 99991;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    ctx.fillStyle = toneMid;
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = '#848484';
    bctx.fillRect(0, 0, size, size);

    // Subtle organic 4x4 pixel-art scale dithering (+-7% lightness, zero harsh gridlines)
    for (let y = 0; y < size; y += 4) {
      const shift = ((y / 4) % 2) * 2;
      for (let x = 0; x < size; x += 4) {
        const px = (x + shift) % size;
        const r = rand();
        if (r < 0.24) {
          ctx.fillStyle = toneDark;
          ctx.fillRect(px, y, 4, 4);
          bctx.fillStyle = '#747474';
          bctx.fillRect(px, y, 4, 4);
        } else if (r > 0.78) {
          ctx.fillStyle = r > 0.9 ? subtleDetail : toneLight;
          ctx.fillRect(px, y, 4, 4);
          bctx.fillStyle = '#9a9a9a';
          bctx.fillRect(px, y, 4, 4);
        }
      }
    }

    const map = this.configurePixelTexture(new THREE.CanvasTexture(canvas), true);
    const microNormal = getCreatureMicroDetailNormalMap();

    const mat = new THREE.MeshStandardMaterial({
      ...(map ? { map } : {}),
      normalMap: microNormal,
      normalScale: new THREE.Vector2(0.42, 0.42),
      roughness: rough,
      metalness: 0.04,
      envMapIntensity: 1.0,
    });

    this.accentMaterials.set(key, mat);
    return mat;
  }

  /**
   * Dedicated clean pixel-art material for Dorsal Plates, Cranial Crests & Osteoderms (plateCrestMat)
   * Keeps Stegosaurus amber-ivory plates and hadrosaur crests crisp and completely free of body stripes/dots!
   */
  public getPlateCrestMaterial(species: Species): THREE.MeshStandardMaterial {
    if (this.plateCrestMaterials.has(species.id)) {
      return this.plateCrestMaterials.get(species.id)!;
    }

    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;

    const isStego = species.id === 'stegosaurus';
    const isPara = species.id === 'parasaurolophus';
    const isCory = species.id === 'corythosaurus';
    const isAcro = species.id === 'acrotholus';
    const isBorealo = species.id === 'borealopelta';
    const isRhamphoCrest = species.rigTemplate === 'rhamphorhynchid_pterosaur';

    const baseHex = isStego
      ? '#c8964e' // Warm amber-ochre plate core
      : isPara
        ? '#d96b43' // Warm coral-terracotta resonant crest
        : isCory
          ? '#4b9b70'
          : isAcro
            ? '#8f522d' // Chestnut-ivory solid cranial bone dome
            : isBorealo
              ? '#8e3b28' // Countershaded rust-red osteoderm plates
              : isRhamphoCrest
                ? '#c42429' // Crimson-red fuzzy pycnofiber crest & cheek flush
                : species.colorPalette.accent;

    const tipHex = isStego
      ? '#edd8a8' // Warm ivory-amber outer plate highlight
      : isAcro
        ? '#d6be96'
        : isBorealo
          ? '#c78c68'
          : isRhamphoCrest
            ? '#eb463f'
            : this.adjustLightness(baseHex, 0.14);

    const rootHex = isStego
      ? '#8a6234' // Earthy warm umber base
      : isAcro
        ? '#522a16'
        : isBorealo
          ? '#562015'
          : isRhamphoCrest
            ? '#7a151b'
            : this.adjustLightness(baseHex, -0.1);

    // Clean stepped pixel tonal bands (root -> mid -> warm ivory tip)
    ctx.fillStyle = tipHex;
    ctx.fillRect(0, 0, size, 18);
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 18, size, 30);
    ctx.fillStyle = rootHex;
    ctx.fillRect(0, 48, size, 16);

    // Pixel-stepped dither transitions between bands
    for (let x = 0; x < size; x += 4) {
      if ((x / 4) % 2 === 0) {
        ctx.fillStyle = baseHex;
        ctx.fillRect(x, 14, 4, 4);
        ctx.fillStyle = rootHex;
        ctx.fillRect(x, 44, 4, 4);
      } else {
        ctx.fillStyle = tipHex;
        ctx.fillRect(x, 18, 4, 4);
        ctx.fillStyle = baseHex;
        ctx.fillRect(x, 48, 4, 4);
      }
    }

    if (isRhamphoCrest) {
      // Fuzzy pycnofiber hair-tuft pixel dithering for Bellubrunnus crimson crest & cheek flush
      const brightTuft = '#f36455';
      const darkTuft = '#641016';
      for (let y = 2; y < size - 2; y += 4) {
        const ox = (y % 8 === 2) ? 0 : 2;
        for (let x = 0; x < size; x += 4) {
          const px = (x + ox) % size;
          const h = ((px * 13 + y * 29) % 17) / 17;
          if (h < 0.26) {
            ctx.fillStyle = darkTuft;
            ctx.fillRect(px, y, 4, 2);
          } else if (h > 0.72) {
            ctx.fillStyle = brightTuft;
            ctx.fillRect(px, y, 4, 2);
          }
        }
      }
    } else {
      // Subtle longitudinal vascular keratin pixel ridges (very soft, +-8% contrast)
      const ridgeLight = this.adjustLightness(baseHex, 0.08);
      const ridgeDark = this.adjustLightness(baseHex, -0.07);
      for (let x = 6; x < size; x += 12) {
        ctx.fillStyle = ridgeLight;
        ctx.fillRect(x, 6, 2, 46);
        ctx.fillStyle = ridgeDark;
        ctx.fillRect(x + 2, 10, 2, 42);
      }
    }

    const map = this.configurePixelTexture(new THREE.CanvasTexture(canvas), true, false);
    const mat = new THREE.MeshStandardMaterial({
      map,
      roughness: isRhamphoCrest ? 0.84 : 0.62,
      metalness: 0.04,
    });

    this.plateCrestMaterials.set(species.id, mat);
    return mat;
  }

  /**
   * Pale silvery-white thin wing-membrane pixel texture for Bellubrunnus (NearestFilter)
   */
  public getRhamphorhynchidWingMembraneMaterial(): THREE.MeshStandardMaterial {
    if (this.rhamphoWingMembraneMat) return this.rhamphoWingMembraneMat;

    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;

    // Pale silver-slate membrane core
    ctx.fillStyle = '#d0d8e0';
    ctx.fillRect(0, 0, size, size);

    // Subtle silvery-grey actinofibril striations & soft dither
    for (let x = 0; x < size; x += 4) {
      ctx.fillStyle = (x / 4) % 2 === 0 ? '#c4cdd6' : '#dae1e8';
      ctx.fillRect(x, 0, 2, size);
    }
    // Crisp dark charcoal leading-edge trim along top edge & trailing edge shadow
    ctx.fillStyle = '#202228';
    ctx.fillRect(0, 0, size, 6);
    ctx.fillStyle = '#333741';
    ctx.fillRect(0, 6, size, 2);
    ctx.fillStyle = '#cfd7e0';
    ctx.fillRect(0, size - 6, size, 6);

    const map = this.configurePixelTexture(new THREE.CanvasTexture(canvas), true, false);
    this.rhamphoWingMembraneMat = new THREE.MeshStandardMaterial({
      map,
      roughness: 0.56,
      metalness: 0.04,
    });
    return this.rhamphoWingMembraneMat;
  }

  /**
   * Bold black tiger-striped outer wingtip membrane on pale silvery-white base (NearestFilter)
   */
  public getRhamphorhynchidWingTipMaterial(): THREE.MeshStandardMaterial {
    if (this.rhamphoWingTipMat) return this.rhamphoWingTipMat;

    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;

    // Pale silver-slate base
    ctx.fillStyle = '#d0d8e0';
    ctx.fillRect(0, 0, size, size);

    // Bold black tiger stripes angled cleanly across outer wingtip
    const jetBlack = '#121317';
    const charcoalEdge = '#252830';
    for (let y = 0; y < size; y += 2) {
      const slant = Math.floor(y * 0.35);
      for (let x = 0; x < size; x += 2) {
        const stripePhase = (x + slant) % 16;
        if (stripePhase < 7) {
          ctx.fillStyle = stripePhase === 0 || stripePhase === 6 ? charcoalEdge : jetBlack;
          ctx.fillRect(x, y, 2, 2);
        } else if (x > size - 12) {
          // Dark outer wingtip edge
          ctx.fillStyle = charcoalEdge;
          ctx.fillRect(x, y, 2, 2);
        }
      }
    }
    // Leading spar trim
    ctx.fillStyle = '#181a20';
    ctx.fillRect(0, 0, size, 6);

    const map = this.configurePixelTexture(new THREE.CanvasTexture(canvas), true, false);
    this.rhamphoWingTipMat = new THREE.MeshStandardMaterial({
      map,
      roughness: 0.54,
      metalness: 0.05,
    });
    return this.rhamphoWingTipMat;
  }

  /**
   * Dark espresso leathery patagium wing-membrane pixel texture for Aegyptonycteris knightae
   */
  public getBatWingMembraneMaterial(): THREE.MeshStandardMaterial {
    if (this.batWingMembraneMat) return this.batWingMembraneMat;

    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;

    ctx.fillStyle = '#2d1c13';
    ctx.fillRect(0, 0, size, size);

    // Subtle leathery venation & phalangeal fold ribs
    for (let x = 0; x < size; x += 4) {
      ctx.fillStyle = (x / 4) % 2 === 0 ? '#24160e' : '#382419';
      ctx.fillRect(x, 0, 2, size);
    }
    for (let y = 8; y < size; y += 16) {
      ctx.fillStyle = '#1e120b';
      ctx.fillRect(0, y, size, 2);
    }
    ctx.fillStyle = '#3f281c';
    ctx.fillRect(0, 0, size, 5);
    ctx.fillStyle = '#1a100a';
    ctx.fillRect(0, size - 5, size, 5);

    const map = this.configurePixelTexture(new THREE.CanvasTexture(canvas), true, false);
    this.batWingMembraneMat = new THREE.MeshStandardMaterial({
      map,
      roughness: 0.62,
      metalness: 0.04,
    });
    return this.batWingMembraneMat;
  }

  /**
   * Textured raised parietal shield boss pixel texture for Aegisuchus witmeri ("Shieldcroc")
   */
  public getShieldBossMaterial(): THREE.MeshStandardMaterial {
    if (this.shieldBossMat) return this.shieldBossMat;

    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;

    ctx.fillStyle = '#555d42';
    ctx.fillRect(0, 0, size, size);

    // Concentric osteoderm vascular grooves & olive-ochre raised boss rim
    ctx.fillStyle = '#3a402d';
    ctx.fillRect(4, 4, size - 8, size - 8);
    ctx.fillStyle = '#6c7453';
    ctx.fillRect(10, 10, size - 20, size - 20);
    ctx.fillStyle = '#8b9064';
    ctx.fillRect(18, 18, size - 36, size - 36);
    ctx.fillStyle = '#4c523b';
    for (let i = 8; i < size - 8; i += 8) {
      ctx.fillRect(i, 6, 2, size - 12);
      ctx.fillRect(6, i, size - 12, 2);
    }

    const map = this.configurePixelTexture(new THREE.CanvasTexture(canvas), true, false);
    this.shieldBossMat = new THREE.MeshStandardMaterial({
      map,
      roughness: 0.86,
      metalness: 0.04,
    });
    return this.shieldBossMat;
  }

  /**
   * Dark charcoal-banded tail cuboid material for Bellubrunnus flexible tail_01..tail_04
   */
  public getRhamphorhynchidTailBandMaterial(): THREE.MeshStandardMaterial {
    if (this.rhamphoTailBandMat) return this.rhamphoTailBandMat;

    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;

    ctx.fillStyle = '#18191e';
    ctx.fillRect(0, 0, size, size);

    // Alternating dark charcoal & slate-silver rings
    for (let x = 0; x < size; x += 16) {
      ctx.fillStyle = '#3c404b';
      ctx.fillRect(x + 2, 0, 6, size);
      ctx.fillStyle = '#272a32';
      ctx.fillRect(x + 8, 0, 2, size);
    }

    const map = this.configurePixelTexture(new THREE.CanvasTexture(canvas), true, true);
    this.rhamphoTailBandMat = new THREE.MeshStandardMaterial({
      map,
      roughness: 0.72,
      metalness: 0.04,
    });
    return this.rhamphoTailBandMat;
  }

  /**
   * Flat diamond/oval red-and-black striped tail rudder vane material (NearestFilter)
   */
  public getRhamphorhynchidTailVaneMaterial(): THREE.MeshStandardMaterial {
    if (this.rhamphoTailVaneMat) return this.rhamphoTailVaneMat;

    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;

    const crimson = '#c82428';
    const brightCrimson = '#e63e3a';
    const jetBlack = '#15161b';

    ctx.fillStyle = crimson;
    ctx.fillRect(0, 0, size, size);

    // Bold red-and-black chevron / transverse rudder stripes
    for (let y = 0; y < size; y += 2) {
      for (let x = 0; x < size; x += 2) {
        const u = Math.abs(x - size * 0.5) * 0.45;
        const band = Math.floor((y + u) / 8) % 2;
        if (band === 0) {
          ctx.fillStyle = jetBlack;
        } else {
          ctx.fillStyle = (x + y) % 8 === 0 ? brightCrimson : crimson;
        }
        ctx.fillRect(x, y, 2, 2);
      }
    }
    // Crisp dark rim
    ctx.fillStyle = jetBlack;
    ctx.fillRect(0, 0, size, 4);
    ctx.fillRect(0, size - 4, size, 4);

    const map = this.configurePixelTexture(new THREE.CanvasTexture(canvas), true, false);
    this.rhamphoTailVaneMat = new THREE.MeshStandardMaterial({
      map,
      roughness: 0.62,
      metalness: 0.04,
    });
    return this.rhamphoTailVaneMat;
  }

  /**
   * Translucent dark-veined pixel wing-plate material for Cordualadensa acorni (NearestFilter)
   */
  public getDragonflyWingMaterial(): THREE.MeshStandardMaterial {
    if (this.dragonflyWingMat) return this.dragonflyWingMat;

    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;

    ctx.clearRect(0, 0, size, size);
    // Translucent pale amber-iridescent wing cell membrane
    ctx.fillStyle = 'rgba(218, 242, 248, 0.56)';
    ctx.fillRect(0, 4, size, size - 8);
    // Dark pterostigma node spot near outer leading wingtip
    ctx.fillStyle = 'rgba(22, 32, 42, 0.92)';
    ctx.fillRect(size - 16, 4, 10, 6);
    // Chitinous leading spar & dark radial veins
    ctx.fillStyle = 'rgba(28, 34, 40, 0.9)';
    ctx.fillRect(0, 2, size, 3);
    ctx.fillRect(0, 12, size - 4, 2);
    ctx.fillRect(0, 24, size - 8, 2);
    ctx.fillRect(0, 38, size - 14, 2);
    // Fine pixel cross-veins
    for (let x = 6; x < size - 4; x += 8) {
      ctx.fillStyle = 'rgba(34, 44, 52, 0.65)';
      ctx.fillRect(x, 4, 2, size - 12);
    }

    const map = this.configurePixelTexture(new THREE.CanvasTexture(canvas), true, false);
    this.dragonflyWingMat = new THREE.MeshStandardMaterial({
      map,
      transparent: true,
      alphaTest: 0.08,
      opacity: 0.84,
      roughness: 0.28,
      metalness: 0.12,
      side: THREE.DoubleSide,
    });
    return this.dragonflyWingMat;
  }

  /**
   * Dedicated 512x512 PBR Frill Material for a Unified Ceratopsian Frill Plate
   * Synthesizes dermal pebble scales, vascular grooves, display ocelli/rays, normalMap, roughnessMap, and cavity AO.
   */
  public getFrillMaterial(species: Species): THREE.MeshStandardMaterial {
    if (this.frillMaterials.has(species.id)) {
      return this.frillMaterials.get(species.id)!;
    }

    const pbr = getFrillPBRTextures(species);
    const mat = new THREE.MeshStandardMaterial({
      map: pbr.map,
      normalMap: pbr.normalMap,
      normalScale: new THREE.Vector2(0.84, 0.84),
      roughnessMap: pbr.roughnessMap,
      ...(pbr.aoMap ? { aoMap: pbr.aoMap, aoMapIntensity: 0.75 } : {}),
      roughness: 0.94,
      metalness: 0.05,
      envMapIntensity: 1.04,
    });
    attachCreaturePBRGroundShader(mat, { isAquatic: false });

    this.frillMaterials.set(species.id, mat);
    return mat;
  }

  /**
   * High-Resolution 64x64 Glossy Wet Eye Material (radial iris fibers + deep pupil + dual specular catchlight)
   */
  public getGlossyEyeMaterial(eyeColor: string): THREE.MeshPhysicalMaterial {
    if (this.eyeMaterials.has(eyeColor)) {
      return this.eyeMaterials.get(eyeColor)!;
    }

    const tex = getHighResGlossyEyeTexture(eyeColor);
    const mat = new THREE.MeshPhysicalMaterial({
      map: tex,
      roughness: 0.08,
      metalness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      reflectivity: 1.0,
    });

    this.eyeMaterials.set(eyeColor, mat);
    return mat;
  }

  /**
   * 256x256 PBR Keratin Material for horns, beaks, claws, and quills (longitudinal ridges + annular growth rings + tip polish)
   */
  public getKeratinMaterial(hexColor: string, isDarkClaw = false): THREE.MeshStandardMaterial {
    const key = `${hexColor}_${isDarkClaw ? 'claw' : 'horn'}`;
    if (this.keratinMaterials.has(key)) {
      return this.keratinMaterials.get(key)!;
    }

    const pbr = getKeratinPBRTextures(hexColor, isDarkClaw);
    const mat = new THREE.MeshStandardMaterial({
      map: pbr.map,
      normalMap: pbr.normalMap,
      normalScale: new THREE.Vector2(0.88, 0.88),
      roughnessMap: pbr.roughnessMap,
      ...(pbr.aoMap ? { aoMap: pbr.aoMap, aoMapIntensity: 0.72 } : {}),
      roughness: 0.94,
      metalness: 0.06,
      envMapIntensity: 1.12,
    });

    this.keratinMaterials.set(key, mat);
    return mat;
  }

  public getAmmoniteShellMaterial(species: Species): THREE.MeshStandardMaterial {
    if (this.ammoniteShellMaterials.has(species.id)) {
      return this.ammoniteShellMaterials.get(species.id)!;
    }

    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;

    const bumpCanvas = document.createElement('canvas');
    bumpCanvas.width = size;
    bumpCanvas.height = size;
    const bctx = bumpCanvas.getContext('2d')!;
    bctx.imageSmoothingEnabled = false;

    const isOpal = species.id === 'eromanga_ammonite';
    const baseHex = isOpal ? '#cbb88d' : '#d9c598';
    const ribHex = isOpal ? '#8f7b56' : '#bfa574';
    const grooveHex = isOpal ? '#594b34' : '#8a734a';
    const nacreCyan = '#79c2bd';
    const nacreAmber = '#d9b468';

    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = '#848484';
    bctx.fillRect(0, 0, size, size);

    // Pixel-art ribbed shell ridges & subtle nacreous suture bands (zero pure white)
    for (let x = 0; x < size; x += 8) {
      ctx.fillStyle = ribHex;
      ctx.fillRect(x, 0, 4, size);
      bctx.fillStyle = '#aaaaaa';
      bctx.fillRect(x, 0, 4, size);

      ctx.fillStyle = grooveHex;
      ctx.fillRect(x + 4, 0, 2, size);
      bctx.fillStyle = '#5e5e5e';
      bctx.fillRect(x + 4, 0, 2, size);

      // Subtle mother-of-pearl sheen flecks along whorl ribs
      ctx.fillStyle = (x / 8) % 2 === 0 ? nacreCyan : nacreAmber;
      ctx.fillRect(x + 1, (x * 3) % (size - 16), 2, 12);
    }

    // Subtle organic shell-grain dither
    for (let y = 0; y < size; y += 4) {
      for (let x = 0; x < size; x += 4) {
        if (((x / 4 + y / 4) % 5) === 0) {
          ctx.fillStyle = 'rgba(70, 52, 28, 0.10)';
          ctx.fillRect(x, y, 4, 4);
        } else if (((x / 4 + y / 4) % 7) === 0) {
          ctx.fillStyle = 'rgba(235, 224, 198, 0.14)';
          ctx.fillRect(x, y, 4, 4);
        }
      }
    }

    const map = this.configurePixelTexture(new THREE.CanvasTexture(canvas), true);
    const bumpMap = this.configurePixelTexture(new THREE.CanvasTexture(bumpCanvas), false);

    const mat = new THREE.MeshStandardMaterial({
      map,
      bumpMap,
      bumpScale: 0.028,
      roughness: 0.34,
      metalness: isOpal ? 0.16 : 0.10,
    });
    this.ammoniteShellMaterials.set(species.id, mat);
    return mat;
  }

  public getTeethMaterial(): THREE.MeshStandardMaterial {
    if (!this.teethMaterial) {
      const canvas = document.createElement('canvas');
      canvas.width = 16;
      canvas.height = 16;
      const ctx = canvas.getContext('2d')!;
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = '#eae0cb';
      ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = '#d7c8ab';
      ctx.fillRect(0, 12, 16, 4);
      ctx.fillStyle = '#f2ece0';
      ctx.fillRect(4, 2, 4, 8);
      const map = this.configurePixelTexture(new THREE.CanvasTexture(canvas), true, false);

      this.teethMaterial = new THREE.MeshStandardMaterial({
        map,
        roughness: 0.24,
        metalness: 0.05,
      });
    }
    return this.teethMaterial;
  }

  /**
   * 128x128 Clean Organic Pixel-Art Body Skin Atlas (NearestFilter)
   * Subtle 2-3 tone scale dithering (+-12% lightness) + smooth pixel-stepped countershading.
   * ZERO harsh grid lines, ZERO black outlines, ZERO random black static, ZERO barcode stripes!
   */
  private getOrCreateSpeciesTextures(species: Species): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture; roughness: THREE.CanvasTexture } {
    if (this.speciesTextures.has(species.id)) {
      return this.speciesTextures.get(species.id)!;
    }

    const size = 128;

    let seed = 17;
    for (let i = 0; i < species.id.length; i++) seed = (seed * 31 + species.id.charCodeAt(i)) % 100000;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const albedoCanvas = document.createElement('canvas');
    albedoCanvas.width = size;
    albedoCanvas.height = size;
    const actx = albedoCanvas.getContext('2d')!;
    actx.imageSmoothingEnabled = false;

    const bumpCanvas = document.createElement('canvas');
    bumpCanvas.width = size;
    bumpCanvas.height = size;
    const bctx = bumpCanvas.getContext('2d')!;
    bctx.imageSmoothingEnabled = false;

    const roughCanvas = document.createElement('canvas');
    roughCanvas.width = size;
    roughCanvas.height = size;
    const rctx = roughCanvas.getContext('2d')!;
    rctx.imageSmoothingEnabled = false;

    // Species-tuned natural palettes (fixing Stegosaurus earthy olive-ochre, Mosasaurus abyssal slate-blue, Chasmosaurus warm terracotta)
    const isStego = species.id === 'stegosaurus';
    const isBorealo = species.id === 'borealopelta';
    const isMosa = species.id === 'mosasaurus' || species.id === 'prognathodon';
    const isNichollsia = species.id === 'nichollsia';
    const isUmoona = species.id === 'umoonasaurus';
    const isChasmo = species.id === 'chasmosaurus';
    const isParectypodus = species.id === 'parectypodus';
    const isCynodont = species.rigTemplate === 'cynodont_mammaliaform';
    const isBolosaurid = species.rigTemplate === 'parareptile_micro';
    const isRhampho = species.rigTemplate === 'rhamphorhynchid_pterosaur';
    const isInsect = species.rigTemplate === 'prehistoric_insect';
    const isArthro = species.rigTemplate === 'arthropleurid';
    const isPachy = species.rigTemplate === 'pachycephalosaur';

    const dorsalHex = isStego
      ? '#4d5a32' // Deep moss-olive dorsal back
      : isBorealo
        ? '#6f291c' // Countershaded deep reddish-brown dorsal osteoderm armor
        : isMosa
          ? '#1d3348' // Sleek dark abyssal slate-blue back
          : isNichollsia
            ? '#1d3247' // Boreal dark slate-blue back
            : isUmoona
              ? '#1e3954' // Cold Eromanga slate-blue back
              : isChasmo
                ? '#96472d' // Warm burnt terracotta back
                : isParectypodus
                  ? '#58524b' // Silver-taupe Paleocene fur back
                  : isCynodont
                    ? '#5e341b' // Rich warm russet-brown & dark dorsal pelage
                    : isRhampho
                      ? '#16181d' // Charcoal-black fuzzy pycnofiber back
                      : isArthro
                        ? '#252321' // Dark charcoal armored tergite center
                        : this.adjustLightness(species.colorPalette.primary, -0.06);

    const flankHex = isStego
      ? '#6d7843' // Earthy olive-ochre flank
      : isBorealo
        ? '#96452e' // Rust-reddish mid-armor flank
        : isMosa
          ? '#395670' // Cool slate-blue mid flank
          : isNichollsia
            ? '#375672'
            : isUmoona
              ? '#375a7d' // Slate-blue flank
              : isChasmo
                ? '#b8633e' // Warm ochre-terracotta flank
                : isParectypodus
                  ? '#7e766c'
                  : isCynodont
                    ? '#844b27' // Warm chestnut-russet flank pelage
                    : isRhampho
                      ? '#22252d' // Fuzzy charcoal-slate pycnofiber flank
                      : isArthro
                        ? '#383430'
                        : species.colorPalette.primary;

    const lowerFlankHex = isStego
      ? '#9a8a56' // Warm ochre lower flank
      : isBorealo
        ? '#c79e72' // Countershaded pale tan transition
        : isMosa
          ? '#88a4b8' // Pale blue-silver transition
          : isNichollsia
            ? '#84a2ba'
            : isUmoona
              ? '#6ea2bd' // Iridescent opal-silver lower transition
              : isChasmo
                ? '#d6996c'
                : isParectypodus
                  ? '#b3aa9f'
                  : isCynodont
                    ? '#be936a' // Soft warm tan-buff cheek/flank transition
                    : isRhampho
                      ? '#2b2f39'
                      : isArthro
                        ? '#9e753b' // Warm ochre lateral flange trim
                        : species.colorPalette.secondary;

    const bellyHex = isStego
      ? '#e5d9bc' // Warm pale cream belly
      : isBorealo
        ? '#e8dac0' // Pale countershaded tan belly
        : isMosa || isNichollsia
          ? '#d0dbe3' // Crisp silvery-slate marine countershaded belly
          : isUmoona
            ? '#d9eef7' // Iridescent opal-silver belly
            : isParectypodus
              ? '#e5dfd5'
              : isCynodont
                ? '#ead8b8' // Pale cream-tan chin, chest & underbelly
                : isRhampho
                  ? '#363b46' // Dark charcoal-slate chest & belly pycnofiber
                  : species.colorPalette.underbelly;

    // 1. Smooth pixel-stepped countershading bands (4px texels with clean 2-row checkerboard dither transitions)
    const drawBand = (y0: number, h: number, hex: string) => {
      actx.fillStyle = hex;
      actx.fillRect(0, y0, size, h);
    };
    drawBand(0, 28, dorsalHex);
    drawBand(28, 40, flankHex);
    drawBand(68, 32, lowerFlankHex);
    drawBand(100, 28, bellyHex);

    const ditherSeam = (seamY: number, upperHex: string, lowerHex: string) => {
      const step = isCynodont || isRhampho ? 2 : 4;
      for (let x = 0; x < size; x += step) {
        if ((x / step) % 2 === 0) {
          actx.fillStyle = lowerHex;
          actx.fillRect(x, seamY - step, step, step);
        } else {
          actx.fillStyle = upperHex;
          actx.fillRect(x, seamY, step, step);
        }
      }
    };
    ditherSeam(28, dorsalHex, flankHex);
    ditherSeam(68, flankHex, lowerFlankHex);
    ditherSeam(100, lowerFlankHex, bellyHex);

    // 2. Clean, Cohesive Species Markings (subtle & harmonious — ZERO waffle grids, ZERO barcode stripes, ZERO black static!)
    if (isCynodont) {
      // Crisp pixel-art fur pelage: directional 4x2px guard-hair flecks (ZERO grid lines)
      const slateGuard = isParectypodus ? '#443f3a' : '#383432';
      const warmRussetTip = isParectypodus ? '#aba296' : '#a16035';
      const creamUnder = isParectypodus ? '#dcd5ca' : '#dfd0b2';
      for (let y = 2; y < 86; y += 4) {
        for (let x = 0; x < size; x += 4) {
          const n = rand();
          const ox = (y % 8 === 2) ? 0 : 2;
          const px = (x + ox) % size;
          if (y < 64 && n < 0.34) {
            actx.fillStyle = slateGuard;
            actx.fillRect(px, y, 4, 2);
          } else if (y < 76 && n > 0.68) {
            actx.fillStyle = warmRussetTip;
            actx.fillRect(px, y, 4, 2);
          } else if (y >= 68 && n < 0.25) {
            actx.fillStyle = creamUnder;
            actx.fillRect(px, y, 4, 2);
          }
        }
      }
    } else if (isRhampho) {
      // Fuzzy charcoal-black pycnofiber pelage dithering for Bellubrunnus
      const jetFiber = '#0f1014';
      const slateFiber = '#323642';
      for (let y = 2; y < 118; y += 4) {
        const ox = (y % 8 === 2) ? 0 : 2;
        for (let x = 0; x < size; x += 4) {
          const px = (x + ox) % size;
          const n = rand();
          if (n < 0.32) {
            actx.fillStyle = jetFiber;
            actx.fillRect(px, y, 4, 2);
          } else if (n > 0.72) {
            actx.fillStyle = slateFiber;
            actx.fillRect(px, y, 4, 2);
          }
        }
      }
    } else if (species.rigTemplate === 'theropod') {
      // Soft organic tiger-bar dorsal stripes (just 14% darker than dorsal, NOT harsh black)
      const stripeCol = this.adjustLightness(dorsalHex, -0.11);
      const warmAccent = this.adjustLightness(flankHex, 0.09);
      for (let x = 8; x < size; x += 24) {
        const w = 8;
        const h = 44 + Math.floor(rand() * 16);
        actx.fillStyle = stripeCol;
        actx.fillRect(x, 0, w, h);
        actx.fillRect(x + 4, h - 8, 4, 16);
        actx.fillStyle = warmAccent;
        actx.fillRect((x + 12) % size, 32 + Math.floor(rand() * 20), 4, 8);
      }
    } else if (species.rigTemplate === 'ceratopsian') {
      // Subtle warm-ochre flank mottling & soft shoulder/hip tone patches (NO black rings or static!)
      const warmSpot = this.adjustLightness(flankHex, 0.11);
      const softShade = this.adjustLightness(dorsalHex, -0.07);
      for (let x = 8; x < size; x += 20) {
        actx.fillStyle = softShade;
        actx.fillRect(x, 4, 8, 20);
        actx.fillStyle = warmSpot;
        actx.fillRect((x + 8) % size, 36 + ((x / 4) % 3) * 8, 8, 8);
      }
    } else if (species.rigTemplate === 'ornithopod') {
      // Flowing pixel-stepped flank stripe band
      const bandCol = this.adjustLightness(flankHex, 0.12);
      const shadeCol = this.adjustLightness(dorsalHex, -0.07);
      for (let x = 0; x < size; x += 8) {
        const wy = 44 + Math.round(Math.sin(x * 0.12) * 1.5) * 4;
        actx.fillStyle = shadeCol;
        actx.fillRect(x, wy - 4, 8, 4);
        actx.fillStyle = bandCol;
        actx.fillRect(x, wy, 8, 8);
      }
    } else if (isStego) {
      // Stegosaurus: organic earthy moss-olive & warm ochre mottled patches (ZERO waffle grid!)
      const ochrePatch = '#9b8347';
      const mossShade = '#3f4c28';
      for (let i = 0; i < 18; i++) {
        const px = Math.floor(rand() * 29) * 4;
        const py = 12 + Math.floor(rand() * 16) * 4;
        actx.fillStyle = i % 2 === 0 ? ochrePatch : mossShade;
        actx.fillRect(px, py, 8, 8);
        actx.fillRect((px + 4) % size, py + 4, 8, 4);
      }
    } else if (species.rigTemplate === 'thyreophoran') {
      // Ankylosaurs: soft earthy osteoderm bumps within +-10% lightness (no dark grid squares)
      const lightPlate = this.adjustLightness(flankHex, 0.09);
      const darkCrease = this.adjustLightness(flankHex, -0.08);
      for (let y = 12; y < 80; y += 20) {
        for (let x = 8; x < size; x += 24) {
          actx.fillStyle = darkCrease;
          actx.fillRect(x, y, 12, 8);
          actx.fillStyle = lightPlate;
          actx.fillRect(x + 2, y + 2, 8, 4);
        }
      }
    } else if (isMosa) {
      // Mosasaurus / Prognathodon: sleek oceanic countershading with gentle subtle wave shimmer (NO barcode stripes!)
      const deepWave = '#16283a';
      const silverSheen = '#50728d';
      for (let x = 0; x < size; x += 16) {
        actx.fillStyle = deepWave;
        actx.fillRect(x, 4, 12, 12);
        actx.fillStyle = silverSheen;
        actx.fillRect((x + 8) % size, 48 + ((x / 16) % 2) * 8, 12, 8);
      }
    } else if (species.rigTemplate === 'sailback_synapsid') {
      // Early Permian Synapsids (Dimetrodon / Edaphosaurus): weathered desert rust-terracotta or olive flanks with warm mottled bands
      const bandShade = this.adjustLightness(dorsalHex, -0.09);
      const sandSpot = this.adjustLightness(flankHex, 0.12);
      for (let x = 4; x < size; x += 16) {
        actx.fillStyle = bandShade;
        actx.fillRect(x, 2, 8, 36);
        actx.fillStyle = sandSpot;
        actx.fillRect((x + 8) % size, 32 + ((x / 4) % 4) * 8, 8, 8);
      }
    } else if (species.rigTemplate === 'giant_amphibian' || species.rigTemplate === 'boomerang_amphibian') {
      // Temnospondyl / Diplocaulus / Permian tetrapod: mottled olive-mud camouflage patches + damp pebble spots
      const mudPatch = this.adjustLightness(dorsalHex, -0.10);
      const dampSpot = this.adjustLightness(flankHex, 0.13);
      for (let i = 0; i < 22; i++) {
        const px = Math.floor(rand() * 29) * 4;
        const py = 4 + Math.floor(rand() * 20) * 4;
        actx.fillStyle = i % 2 === 0 ? mudPatch : dampSpot;
        actx.fillRect(px, py, 8, 8);
      }
    } else if (isBolosaurid) {
      // Halgaito Bolosaurid: crisp banded terracotta-olive parareptile pixel scales
      const terracottaBand = '#9a3d24';
      const oliveBand = '#4d5d2f';
      const sandSpot = '#d8a66a';
      for (let x = 0; x < size; x += 16) {
        actx.fillStyle = (x / 16) % 2 === 0 ? oliveBand : terracottaBand;
        actx.fillRect(x, 0, 12, 76);
        actx.fillStyle = sandSpot;
        actx.fillRect((x + 4) % size, 34 + ((x / 16) % 2) * 12, 4, 4);
      }
    } else if (isInsect) {
      // Cordualadensa: iridescent teal-blue & deep cobalt thorax/abdomen pixel shimmer
      const cyanHighlight = '#66e3f4';
      const cobaltRing = '#0b3c6e';
      for (let x = 0; x < size; x += 16) {
        actx.fillStyle = cobaltRing;
        actx.fillRect(x, 0, 4, 96);
        actx.fillStyle = cyanHighlight;
        actx.fillRect(x + 6, 8, 6, 48);
      }
    } else if (species.rigTemplate === 'freshwater_shark') {
      // Orthacanthus: sleek dark slate-eel countershading with lateral bar markings
      const darkStripe = this.adjustLightness(dorsalHex, -0.12);
      const paleLateral = this.adjustLightness(lowerFlankHex, 0.10);
      for (let x = 0; x < size; x += 16) {
        actx.fillStyle = darkStripe;
        actx.fillRect(x, 0, 8, 44);
        actx.fillStyle = paleLateral;
        actx.fillRect((x + 8) % size, 52, 8, 12);
      }
    } else if (isPachy) {
      // Acrotholus: warm sandy-gold body with chestnut saddle blotches
      const saddleShade = this.adjustLightness(dorsalHex, -0.10);
      const goldStripe = this.adjustLightness(flankHex, 0.14);
      for (let x = 0; x < size; x += 16) {
        actx.fillStyle = saddleShade;
        actx.fillRect(x, 0, 10, 32);
        actx.fillStyle = goldStripe;
        actx.fillRect((x + 6) % size, 42 + ((x / 16) % 2) * 6, 8, 6);
      }
    } else if (isArthro) {
      // Arthropleura: segmented charcoal carapace + crisp ochre lateral tergite border & raised tubercules
      const ochreRim = '#d4a259';
      const darkSeam = '#161413';
      actx.fillStyle = ochreRim;
      actx.fillRect(0, 74, size, 12);
      for (let x = 0; x < size; x += 16) {
        actx.fillStyle = darkSeam;
        actx.fillRect(x, 0, 2, 92);
        actx.fillStyle = '#4c453d';
        actx.fillRect(x + 4, 10, 8, 12);
      }
    } else if (species.rigTemplate === 'bone_crushing_canid') {
      // Aelurodon ferox: tawny-grey spotted coat with dark dorsal spine stripe & muzzle shading
      const darkSpot = '#2b2621';
      const lightPatch = '#b5a389';
      actx.fillStyle = '#38312a';
      actx.fillRect(0, 0, size, 18);
      for (let i = 0; i < 38; i++) {
        const sx = Math.floor(rand() * 29) * 4;
        const sy = 14 + Math.floor(rand() * 18) * 4;
        actx.fillStyle = i % 3 === 0 ? lightPatch : darkSpot;
        actx.fillRect(sx, sy, 6, 4);
      }
    } else if (species.rigTemplate === 'eocene_bat') {
      // Aegyptonycteris: dense dark espresso-brown fur with warm russet chest highlights
      const deepEspresso = '#21140d';
      const warmFur = '#5c3c29';
      for (let y = 2; y < 118; y += 4) {
        const ox = (y % 8 === 2) ? 0 : 2;
        for (let x = 0; x < size; x += 4) {
          const px = (x + ox) % size;
          const n = rand();
          if (n < 0.34) {
            actx.fillStyle = deepEspresso;
            actx.fillRect(px, y, 4, 2);
          } else if (n > 0.72) {
            actx.fillStyle = warmFur;
            actx.fillRect(px, y, 4, 2);
          }
        }
      }
    } else if (species.rigTemplate === 'shieldcroc') {
      // Aegisuchus: olive-charcoal armored crocodyliform osteoderm mottling
      const oliveBand = '#5a6347';
      const charcoalScute = '#1e221b';
      for (let y = 6; y < 86; y += 14) {
        for (let x = 4; x < size; x += 20) {
          actx.fillStyle = charcoalScute;
          actx.fillRect(x, y, 10, 6);
          actx.fillStyle = oliveBand;
          actx.fillRect(x + 2, y + 1, 6, 4);
        }
      }
    } else if (species.rigTemplate === 'iguanodontian') {
      // Magnamanus: forest-green scales with warm ochre flank saddles
      const deepForest = '#2a4522';
      const ochrePatch = '#c4913f';
      for (let x = 0; x < size; x += 16) {
        actx.fillStyle = deepForest;
        actx.fillRect(x, 0, 10, 34);
        actx.fillStyle = ochrePatch;
        actx.fillRect((x + 6) % size, 38 + ((x / 16) % 2) * 8, 10, 10);
      }
    } else if (species.rigTemplate === 'megaraptorid') {
      // Strzelecki Megaraptorid: sleek dark-slate body with moss-green tiger barring
      const darkSlate = '#1e2429';
      const mossBar = '#566d4a';
      for (let x = 6; x < size; x += 20) {
        actx.fillStyle = darkSlate;
        actx.fillRect(x, 0, 8, 42);
        actx.fillStyle = mossBar;
        actx.fillRect((x + 8) % size, 12, 8, 44);
      }
    } else if (species.id === 'tenuicruris') {
      // Tenuicruris: speckled ochre-white Cretaceous shorebird plumage
      const darkSpeck = '#634832';
      const creamSpeck = '#f4efe2';
      for (let i = 0; i < 42; i++) {
        const sx = Math.floor(rand() * 30) * 4;
        const sy = 6 + Math.floor(rand() * 20) * 4;
        actx.fillStyle = i % 2 === 0 ? darkSpeck : creamSpeck;
        actx.fillRect(sx, sy, 6, 4);
      }
    } else if (species.id === 'kronosaurus') {
      // KRONOSAURUS QUEENSLANDICUS: Crisp pixel-art deep ocean-slate & dark charcoal-indigo dorsal countershading,
      // pale mottled sea-grey flanks, and clean pale cream underbelly + dermal bump grain!
      const charcoalIndigo = '#121a28';
      const oceanSlate = '#1d2d3e';
      const mottledGrey = '#6f8596';
      const paleSeaGrey = '#8fa4b3';
      const paleCream = '#e7e1d1';

      // Deep charcoal-indigo dorsal saddle band
      actx.fillStyle = charcoalIndigo;
      actx.fillRect(0, 0, size, 32);
      for (let x = 0; x < size; x += 8) {
        actx.fillStyle = (x / 8) % 2 === 0 ? oceanSlate : charcoalIndigo;
        actx.fillRect(x, 28, 8, 12);
      }
      // Pale mottled sea-grey flank dapples & subtle marine scar striations
      for (let y = 36; y < 84; y += 8) {
        for (let x = 0; x < size; x += 12) {
          const r = rand();
          if (r < 0.42) {
            actx.fillStyle = r < 0.18 ? paleSeaGrey : mottledGrey;
            actx.fillRect((x + ((y / 8) % 2) * 4) % size, y, 8, 6);
            bctx.fillStyle = '#9c9c9c';
            bctx.fillRect((x + ((y / 8) % 2) * 4) % size, y, 8, 6);
          } else if (r > 0.78) {
            actx.fillStyle = charcoalIndigo;
            actx.fillRect(x, y, 6, 4);
          }
        }
      }
      // Clean pixel-stepped pale cream ventral countershading
      for (let x = 0; x < size; x += 4) {
        const edgeY = 92 + ((x / 4) % 2) * 4;
        actx.fillStyle = mottledGrey;
        actx.fillRect(x, edgeY - 4, 4, 4);
        actx.fillStyle = paleCream;
        actx.fillRect(x, edgeY, 4, size - edgeY);
      }
    } else if (species.id === 'platypterygius') {
      // PLATYPTERYGIUS AUSTRALIS: Sleek wet-sheen deep abyssal blue-grey back,
      // crisp silver-slate lateral stripe, and clean bright white underbelly!
      const abyssalDark = '#122030';
      const abyssalBlueGrey = '#1e3247';
      const silverSlate = '#8ca4b8';
      const silverHighlight = '#b0c6d8';
      const brightWhite = '#d2dce4';

      // Deep abyssal blue-grey dorsal cap
      actx.fillStyle = abyssalDark;
      actx.fillRect(0, 0, size, 36);
      for (let x = 0; x < size; x += 8) {
        actx.fillStyle = (x / 8) % 2 === 0 ? abyssalBlueGrey : abyssalDark;
        actx.fillRect(x, 32, 8, 16);
      }
      // Crisp horizontal silver-slate lateral stripe
      actx.fillStyle = silverSlate;
      actx.fillRect(0, 52, size, 16);
      for (let x = 0; x < size; x += 12) {
        actx.fillStyle = silverHighlight;
        actx.fillRect(x, 56, 8, 6);
      }
      // Clean pixel-stepped bright white ventral countershading
      for (let x = 0; x < size; x += 4) {
        const step = ((x / 4) % 2) * 4;
        actx.fillStyle = silverSlate;
        actx.fillRect(x, 68 + step, 4, 4);
        actx.fillStyle = brightWhite;
        actx.fillRect(x, 72 + step, 4, size - (72 + step));
      }
    } else if (species.id === 'eromanga_ammonite') {
      // TROPAEUM / MYLOCERAS AMMONITE: Iridescent opal-slate coiled shell with raised golden-ochre radial ribs
      const ribGold = '#e0be70';
      const ribShadow = '#2b4757';
      const opalSheen = '#9be8f4';
      for (let x = 0; x < size; x += 12) {
        actx.fillStyle = ribGold;
        actx.fillRect(x, 0, 4, size);
        bctx.fillStyle = '#bcbcbc';
        bctx.fillRect(x, 0, 4, size);
        actx.fillStyle = ribShadow;
        actx.fillRect(x + 4, 0, 2, size);
        bctx.fillStyle = '#626262';
        bctx.fillRect(x + 4, 0, 2, size);
        if ((x / 12) % 2 === 0) {
          actx.fillStyle = opalSheen;
          actx.fillRect(x + 6, 20, 4, 24);
        }
      }
    } else if (species.id === 'eromanga_belemnite') {
      // PERATOBELUS BELEMNITE: Sleek iridescent blue-slate dorsal mantle, silver flecks, and pale cream underside
      const mantleDark = '#1d364d';
      const silverFleck = '#96cce6';
      const paleBelly = '#e2eff5';
      actx.fillStyle = mantleDark;
      actx.fillRect(0, 0, size, 40);
      for (let i = 0; i < 28; i++) {
        const sx = Math.floor(rand() * 30) * 4;
        const sy = 16 + Math.floor(rand() * 14) * 4;
        actx.fillStyle = silverFleck;
        actx.fillRect(sx, sy, 4, 4);
      }
      actx.fillStyle = paleBelly;
      actx.fillRect(0, 84, size, size - 84);
    } else if (species.id === 'umoonasaurus') {
      // Umoonasaurus ("Eric"): slate-blue dorsal dapples + iridescent opal-silver & cyan belly markings
      const slateSpot = '#172d44';
      const opalSilver = '#e3f4fb';
      const opalCyan = '#79d8f2';
      const opalViolet = '#c2b6e8';
      for (let x = 4; x < size; x += 14) {
        actx.fillStyle = slateSpot;
        actx.fillRect(x, 4, 8, 12);
        actx.fillStyle = opalCyan;
        actx.fillRect((x + 6) % size, 72 + ((x / 14) % 2) * 8, 6, 4);
        actx.fillStyle = opalSilver;
        actx.fillRect((x + 2) % size, 96 + ((x / 14) % 3) * 6, 8, 6);
        if ((x / 14) % 2 === 0) {
          actx.fillStyle = opalViolet;
          actx.fillRect((x + 8) % size, 108, 4, 4);
        }
      }
    } else if (species.id === 'fostoria') {
      // Fostoria: ornate olive-ochre flanks with iridescent black-opal cyan & violet shimmer flecks
      const oliveBand = '#4a5226';
      const ochrePatch = '#99924b';
      const opalCyan = '#2ec4d6';
      const opalViolet = '#6e49b8';
      for (let x = 0; x < size; x += 12) {
        actx.fillStyle = oliveBand;
        actx.fillRect(x, 6, 8, 28);
        actx.fillStyle = ochrePatch;
        actx.fillRect((x + 4) % size, 36, 8, 22);
        if ((x / 12) % 2 === 0) {
          actx.fillStyle = opalCyan;
          actx.fillRect((x + 2) % size, 28, 4, 4);
          actx.fillStyle = opalViolet;
          actx.fillRect((x + 6) % size, 32, 4, 4);
        }
      }
    } else if (species.id === 'weewarrasaurus') {
      // Weewarrasaurus: agile rust-terracotta dorsal coat with crisp cream lateral stripes
      const darkRust = '#6b2e18';
      const creamStripe = '#efe3c6';
      for (let x = 0; x < size; x += 14) {
        actx.fillStyle = darkRust;
        actx.fillRect(x, 4, 10, 26);
        actx.fillStyle = creamStripe;
        actx.fillRect((x + 2) % size, 42, 10, 6);
        actx.fillRect((x + 6) % size, 54, 8, 5);
      }
    } else if (species.id === 'lightning_claw') {
      // Lightning Claw Megaraptorid: dark-charcoal stealth hide slashed with bright amber tiger stripes
      const charcoalDark = '#15171a';
      const amberStripe = '#e6912c';
      for (let x = 0; x < size; x += 14) {
        actx.fillStyle = charcoalDark;
        actx.fillRect(x, 4, 9, 54);
        actx.fillStyle = amberStripe;
        actx.fillRect((x + 9) % size, 12 + ((x / 14) % 2) * 8, 4, 34);
      }
    } else if (species.id === 'minmi') {
      // Minmi-Lineage Ankylosaur: mossy-brown armored osteoderm grid with pale lichen scute bosses
      const darkScute = '#363220';
      const mossBoss = '#7d7849';
      for (let y = 8; y < 86; y += 12) {
        for (let x = 0; x < size; x += 12) {
          actx.fillStyle = darkScute;
          actx.fillRect(x, y, 10, 10);
          actx.fillStyle = mossBoss;
          actx.fillRect(x + 2, y + 2, 6, 6);
        }
      }
    } else if (species.id === 'steropodon') {
      // Steropodon galmani: dense dark espresso-brown waterproof monotreme pixel fur
      const deepEspresso = '#21140d';
      const warmBrown = '#523828';
      for (let y = 0; y < size; y += 4) {
        for (let x = 0; x < size; x += 6) {
          actx.fillStyle = (x + y) % 12 === 0 ? warmBrown : deepEspresso;
          actx.fillRect(x, y, 4, 2);
        }
      }
    } else if (species.id === 'eromanga_ammonite') {
      // Eromanga Ammonite: iridescent mother-of-pearl / precious opal ribbed spiral sutures
      const shellRib = '#3d5e70';
      const goldSuture = '#dec06f';
      const opalFlash = '#6ef2ff';
      const opalPink = '#c9a6f0';
      for (let x = 0; x < size; x += 10) {
        actx.fillStyle = shellRib;
        actx.fillRect(x, 0, 4, size);
        actx.fillStyle = goldSuture;
        actx.fillRect(x + 4, 0, 2, size);
        if ((x / 10) % 2 === 0) {
          actx.fillStyle = opalFlash;
          actx.fillRect(x + 6, 16, 3, 44);
        } else {
          actx.fillStyle = opalPink;
          actx.fillRect(x + 6, 48, 3, 44);
        }
      }
    } else if (species.id === 'broome_stegosaur') {
      // Broome Coastal Stegosaur: sun-warmed red Broome Sandstone bands & cream tidal flank spots
      const redBand = '#6b2f19';
      const sandGold = '#e5b268';
      for (let x = 0; x < size; x += 14) {
        actx.fillStyle = redBand;
        actx.fillRect(x, 6, 8, 46);
        actx.fillStyle = sandGold;
        actx.fillRect((x + 4) % size, 58 + ((x / 14) % 2) * 8, 6, 6);
      }
    } else if (species.id === 'qantassaurus') {
      // Qantassaurus intrepidus: sturdy olive-tan polar browser with mossy dorsal stripes & frost flecks
      const deepOlive = '#424024';
      const paleTan = '#cfc59b';
      for (let x = 0; x < size; x += 12) {
        actx.fillStyle = deepOlive;
        actx.fillRect(x, 4, 8, 34);
        actx.fillStyle = paleTan;
        actx.fillRect((x + 3) % size, 44 + ((x / 12) % 3) * 6, 6, 5);
      }
    } else if (species.id === 'timimus') {
      // Timimus hermani: sleek slate-blue & frost-white polar feather barring with rufous collar streaks
      const slateDark = '#29333d';
      const frostTip = '#e3e9ee';
      const rufousRuff = '#bd7442';
      for (let y = 6; y < 86; y += 8) {
        for (let x = 0; x < size; x += 12) {
          actx.fillStyle = y < 26 ? rufousRuff : slateDark;
          actx.fillRect(x, y, 8, 4);
          actx.fillStyle = frostTip;
          actx.fillRect((x + 6) % size, y + 4, 5, 3);
        }
      }
    } else if (species.id === 'taniwhasaurus') {
      // Taniwhasaurus oweni: sleek deep-teal mosasaur with crisp silver-cyan vertical chevrons
      const deepTeal = '#0b3540';
      const silverBand = '#b8dce3';
      for (let x = 0; x < size; x += 14) {
        actx.fillStyle = deepTeal;
        actx.fillRect(x, 6, 8, 52);
        actx.fillStyle = silverBand;
        actx.fillRect((x + 8) % size, 18, 4, 48);
      }
    } else if (species.id === 'moanasaurus') {
      // Moanasaurus mangahouangae: massive dark-slate coastal mosasaur with bronze dorsal armor bars
      const slateBlack = '#171d24';
      const bronzeBar = '#a87846';
      for (let x = 0; x < size; x += 16) {
        actx.fillStyle = slateBlack;
        actx.fillRect(x, 4, 10, 56);
        actx.fillStyle = bronzeBar;
        actx.fillRect((x + 9) % size, 12, 5, 42);
      }
    } else if (species.id === 'alexandronectes') {
      // Alexandronectes zealandiensis: cool blue-grey aristonectine plesiosaur with pale pearl counter-speckles
      const deepSlate = '#243a4b';
      const pearlDot = '#d9e8f0';
      for (let y = 8; y < 82; y += 10) {
        for (let x = 0; x < size; x += 14) {
          actx.fillStyle = y < 34 ? deepSlate : pearlDot;
          actx.fillRect((x + (y % 20)) % size, y, y < 34 ? 9 : 5, 4);
        }
      }
    } else if (species.id === 'nz_ankylosaur') {
      // New Zealand Armored Ankylosaur: olive-moss osteoderm scute grid with basalt-grey borders
      const mossDark = '#293524';
      const scuteRim = '#8d8064';
      for (let y = 8; y < 88; y += 12) {
        for (let x = 0; x < size; x += 12) {
          actx.fillStyle = scuteRim;
          actx.fillRect(x, y, 10, 10);
          actx.fillStyle = mossDark;
          actx.fillRect(x + 2, y + 2, 6, 6);
        }
      }
    } else if (species.id === 'mangahouanga_ornithopod') {
      // Mangahouanga Ornithopod: lush NZ fern-green back with russet coastal lateral bars
      const fernDark = '#27422a';
      const russetBand = '#ae6d3e';
      for (let x = 0; x < size; x += 12) {
        actx.fillStyle = fernDark;
        actx.fillRect(x, 6, 7, 36);
        actx.fillStyle = russetBand;
        actx.fillRect((x + 5) % size, 44, 5, 16);
      }
    } else if (species.id === 'mangahouanga_pterosaur') {
      // Mangahouanga Coastal Pterosaur: weathered driftwood ochre & ocean-slate wing edge mottling
      const slateWing = '#3b4852';
      const ochrePatch = '#c78c4a';
      for (let x = 0; x < size; x += 14) {
        actx.fillStyle = slateWing;
        actx.fillRect(x, 8, 8, 30);
        actx.fillStyle = ochrePatch;
        actx.fillRect((x + 6) % size, 38, 6, 22);
      }
    } else if (
      species.rigTemplate === 'proboscidean_mammoth' ||
      species.rigTemplate === 'sabertooth_felid' ||
      species.rigTemplate === 'bovid_horned' ||
      species.rigTemplate === 'camelid_browser' ||
      species.rigTemplate === 'equid_grazer' ||
      species.rigTemplate === 'ursid_bear'
    ) {
      // Pleistocene Megafauna: shaggy layered vertical fur coats, snow-dusted backs, and Homotherium tawny spots!
      const darkFur = this.adjustLightness(dorsalHex, -0.14);
      const lightFur = this.adjustLightness(flankHex, 0.11);
      const frostTip = '#dce9ef';
      if (species.traits.spottedCoat) {
        // Scimitar-toothed cat (Homotherium): tawny-spotted rosettes & dark dorsal spine markings
        for (let i = 0; i < 34; i++) {
          const sx = Math.floor(rand() * 30) * 4;
          const sy = 10 + Math.floor(rand() * 19) * 4;
          actx.fillStyle = darkFur;
          actx.fillRect(sx, sy, 6, 4);
          if (i % 3 === 0) {
            actx.fillStyle = lightFur;
            actx.fillRect(sx + 2, sy + 1, 2, 2);
          }
        }
      } else {
        // Shaggy hanging vertical fur locks (Mammuthus, Muskox, Bison, Short-Faced Bear, Camelops, Equus)
        const lockCount = species.traits.shaggyFur ? 64 : 36;
        for (let i = 0; i < lockCount; i++) {
          const fx = Math.floor(rand() * 64) * 2;
          const fy = Math.floor(rand() * 24) * 4;
          const fh = species.traits.shaggyFur ? 14 + Math.floor(rand() * 18) : 8 + Math.floor(rand() * 10);
          actx.fillStyle = i % 3 === 0 ? lightFur : darkFur;
          actx.fillRect(fx, fy, 2, fh);
        }
        // Subtle rime-frost dusting along dorsal ridge of woolly cold-adapted megafauna
        if (species.traits.shaggyFur) {
          for (let x = 0; x < size; x += 4) {
            if (rand() > 0.58) {
              actx.fillStyle = frostTip;
              actx.fillRect(x, 2 + Math.floor(rand() * 10), 2, 2);
            }
          }
        }
      }
    } else {
      // Sauropods, pterosaurs, other marine species: gentle organic tonal patches
      const lightPatch = this.adjustLightness(flankHex, 0.08);
      const darkPatch = this.adjustLightness(dorsalHex, -0.07);
      for (let i = 0; i < 16; i++) {
        const px = Math.floor(rand() * 28) * 4;
        const py = 8 + Math.floor(rand() * 18) * 4;
        actx.fillStyle = i % 2 === 0 ? lightPatch : darkPatch;
        actx.fillRect(px, py, 12, 8);
      }
    }

    // 3. Subtle Organic 2-3 Tone Pixel-Art Scale/Fur Dithering (+-10% lightness) + Soft Bump/Roughness
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, size, size);
    const isAmphibian =
      species.rigTemplate === 'giant_amphibian' ||
      species.rigTemplate === 'boomerang_amphibian' ||
      species.rigTemplate === 'freshwater_shark';
    const isFurryMammal =
      isCynodont ||
      species.rigTemplate === 'eocene_bat' ||
      species.rigTemplate === 'bone_crushing_canid' ||
      species.rigTemplate === 'proboscidean_mammoth' ||
      species.rigTemplate === 'sabertooth_felid' ||
      species.rigTemplate === 'bovid_horned' ||
      species.rigTemplate === 'camelid_browser' ||
      species.rigTemplate === 'equid_grazer' ||
      species.rigTemplate === 'ursid_bear';
    rctx.fillStyle = isMosa || isAmphibian ? '#787878' : isFurryMammal ? '#e0e0e0' : '#c6c6c6';
    rctx.fillRect(0, 0, size, size);

    if (isFurryMammal) {
      // Crisp NearestFilter shaggy fur streaks (vertical strands for shaggy Ice Age coats, horizontal for small cynodonts)
      const isShaggy = !!species.traits.shaggyFur;
      const stepX = isShaggy ? 2 : 4;
      const stepY = isShaggy ? 4 : 2;
      for (let y = 0; y < size; y += stepY) {
        const rowShift = ((y / stepY) % 2) * 2;
        for (let x = 0; x < size; x += stepX) {
          const px = (x + rowShift) % size;
          const n = rand();
          if (n < 0.34) {
            actx.fillStyle = 'rgba(14, 10, 6, 0.16)';
            actx.fillRect(px, y, stepX, stepY);
            bctx.fillStyle = '#5a5a5a';
            bctx.fillRect(px, y, stepX, stepY);
          } else if (n > 0.68) {
            actx.fillStyle = 'rgba(255, 240, 222, 0.13)';
            actx.fillRect(px, y, stepX, stepY);
            bctx.fillStyle = '#a4a4a4';
            bctx.fillRect(px, y, stepX, stepY);
          }
          rctx.fillStyle = n > 0.5 ? '#d0d0d0' : '#eaebe8';
          rctx.fillRect(px, y, stepX, stepY);
        }
      }
    } else {
      const isFeatheredOrArmored =
        !!species.traits.feathered ||
        !!species.traits.dorsalPlates ||
        !!species.traits.tailClub ||
        !!species.traits.shoulderSpikes ||
        !!species.traits.tailSpikes;
      const cell = isFeatheredOrArmored ? 3 : 4;
      for (let y = 0; y < size; y += cell) {
        const rowShift = ((y / cell) % 2) * Math.floor(cell * 0.5);
        for (let x = 0; x < size; x += cell) {
          const px = (x + rowShift) % size;
          const n = rand();
          if (n < 0.28) {
            actx.fillStyle = 'rgba(10, 8, 6, 0.11)';
            actx.fillRect(px, y, cell, cell);
            bctx.fillStyle = '#606060';
            bctx.fillRect(px, y, cell, cell);
          } else if (n > 0.72) {
            actx.fillStyle = 'rgba(255, 246, 232, 0.095)';
            actx.fillRect(px, y, cell, cell);
            bctx.fillStyle = '#a8a8a8';
            bctx.fillRect(px, y, cell, cell);
          } else if (isFeatheredOrArmored && x % (cell * 2) === 0) {
            // Subtle feather shaft / dermal osteoderm ridge highlight
            bctx.fillStyle = '#929292';
            bctx.fillRect(px, y, 1, cell);
          }
          // Crisp micro-roughness variation so sunlit scales catch warm rim highlights
          rctx.fillStyle = n > 0.52 ? (isMosa ? '#686868' : '#adadad') : (isMosa ? '#989898' : '#d2d2d2');
          rctx.fillRect(px, y, cell, cell);
        }
      }
    }

    const albedoTex = this.configurePixelTexture(new THREE.CanvasTexture(albedoCanvas), true);
    const bumpTex = this.configurePixelTexture(new THREE.CanvasTexture(bumpCanvas), false);
    const roughTex = this.configurePixelTexture(new THREE.CanvasTexture(roughCanvas), false);

    const result = { map: albedoTex, bump: bumpTex, roughness: roughTex };
    this.speciesTextures.set(species.id, result);
    return result;
  }

  // ==========================================
  // DRUMHELLER EXPOSED SEDIMENTARY STRATA TERRAIN SHADER (BLOCKBENCH PIXEL-STEPPED DETAIL)
  // Rich terracotta, golden ochre, ironstone rust, warm dry prairie earth & coal seams
  // + tiled NearestFilter pixel-art gravel/strata texture + ZERO pale beige washout when snowfall == 0!
  // ==========================================
  private pixelDetailTex: THREE.CanvasTexture | null = null;
  private pixelPaintMaterials: Map<string, THREE.MeshStandardMaterial> = new Map();

  private createRng(seed: number): () => number {
    let s = seed | 0;
    return () => {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  private getTerrainPixelDetailTexture(): THREE.CanvasTexture {
    if (this.pixelDetailTex) return this.pixelDetailTex;
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const rand = this.createRng(40471);

    // Subtle crisp 1px & 2px Blockbench soil/pebble/strata tonal variation centered around 0.85 (neutral multiplier)
    ctx.fillStyle = '#d8d4cc';
    ctx.fillRect(0, 0, size, size);

    for (let y = 0; y < size; y++) {
      // Crisp horizontal sedimentary pixel strata bands + fine fracture contrast
      const bandShift = Math.sin(y * 0.48) * 14 + (y % 7 === 0 ? -9 : 0);
      for (let x = 0; x < size; x++) {
        const n = rand();
        let v = 216 + bandShift + (n - 0.5) * 36;
        // Occasional crisp darker pebble / gravel pixel & warm mineral fleck
        if (n < 0.09) v -= 42;
        else if (n > 0.92) v += 24;
        const c = Math.max(122, Math.min(252, Math.round(v)));
        ctx.fillStyle = `rgb(${c},${Math.max(118, c - 4)},${Math.max(110, c - 10)})`;
        ctx.fillRect(x, y, 1, 1);
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.NoColorSpace;
    this.pixelDetailTex = tex;
    return tex;
  }

  public getPixelPaintMaterial(hex: string | number, roughness = 0.78, metalness = 0.08): THREE.MeshStandardMaterial {
    const col = new THREE.Color(hex);
    const key = `${col.getHexString()}_${roughness.toFixed(2)}_${metalness.toFixed(2)}`;
    if (this.pixelPaintMaterials.has(key)) {
      return this.pixelPaintMaterials.get(key)!;
    }

    const size = 32;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const rand = this.createRng(col.getHex() ^ 0x9e3779b9);

    const baseR = Math.round(col.r * 255);
    const baseG = Math.round(col.g * 255);
    const baseB = Math.round(col.b * 255);

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const delta = Math.round((rand() - 0.5) * 20);
        // Subtle 1px panel highlight/edge along outer border for crisp Blockbench bevel feel
        const edgeBoost = x === 0 || y === 0 ? 10 : x === size - 1 || y === size - 1 ? -12 : 0;
        const r = Math.max(0, Math.min(255, baseR + delta + edgeBoost));
        const g = Math.max(0, Math.min(255, baseG + delta + edgeBoost));
        const b = Math.max(0, Math.min(255, baseB + delta + edgeBoost));
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(x, y, 1, 1);
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.SRGBColorSpace;

    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness,
      metalness,
    });
    this.pixelPaintMaterials.set(key, mat);
    return mat;
  }

  private resolveRegionKeyAndSpec(regionOrEra: ExpeditionRegionId | EraId) {
    if (regionOrEra === 'cretaceous' || regionOrEra === 'lost_basin') {
      return { cacheKey: 'lost_basin', mode: 'cretaceous' as const, spec: getEraWorldSpec('lost_basin') };
    }
    if (regionOrEra === 'permian' || regionOrEra === 'cutler_permian') {
      return { cacheKey: 'cutler_permian', mode: 'permian' as const, spec: getEraWorldSpec('cutler_permian') };
    }
    if (regionOrEra === 'pleistocene' || regionOrEra === 'pleistocene_ice_age') {
      return { cacheKey: 'pleistocene_ice_age', mode: 'pleistocene' as const, spec: getEraWorldSpec('pleistocene_ice_age') };
    }
    if (regionOrEra === 'kem_kem') {
      return { cacheKey: 'kem_kem', mode: 'kem_kem' as const, spec: getEraWorldSpec('kem_kem') };
    }
    const fallbackReg: ExpeditionRegionId =
      regionOrEra === 'jurassic'
        ? 'solnhofen_lagoons'
        : regionOrEra === 'miocene'
          ? 'pebas_basin'
          : regionOrEra === 'triassic'
            ? 'chinle_painted_desert'
            : regionOrEra === 'paleozoic'
              ? 'cutler_permian'
              : normalizeExpeditionRegionId(regionOrEra);
    const spec = getEraWorldSpec(fallbackReg);
    return { cacheKey: spec.id, mode: 'paleo_dem' as const, spec };
  }

  public getTerrainMaterial(regionOrEra: ExpeditionRegionId | EraId): THREE.MeshStandardMaterial {
    const { cacheKey } = this.resolveRegionKeyAndSpec(regionOrEra);
    if (this.terrainMaterials.has(cacheKey)) {
      return this.terrainMaterials.get(cacheKey)!;
    }
    const mat = this.buildRegionTerrainMaterial(regionOrEra, false);
    this.terrainMaterials.set(cacheKey, mat);
    return mat;
  }

  public createQuadtreeTerrainMaterial(
    regionOrEra: ExpeditionRegionId | EraId,
    atlasUniforms: {
      uHeightMap: { value: THREE.DataTexture };
      uHeightTexSize: { value: number };
      uAtlasGrid: { value: number };
    }
  ): THREE.MeshStandardMaterial {
    const mat = this.buildRegionTerrainMaterial(regionOrEra, true, atlasUniforms);
    this.quadtreeTerrainMaterials.add(mat);
    return mat;
  }

  public releaseQuadtreeTerrainMaterial(mat: THREE.MeshStandardMaterial) {
    this.quadtreeTerrainMaterials.delete(mat);
    mat.dispose();
  }

  private buildRegionTerrainMaterial(
    regionOrEra: ExpeditionRegionId | EraId,
    useGpuQuadtree: boolean,
    atlasUniforms?: {
      uHeightMap: { value: THREE.DataTexture };
      uHeightTexSize: { value: number };
      uAtlasGrid: { value: number };
    }
  ): THREE.MeshStandardMaterial {
    const { cacheKey, mode, spec } = this.resolveRegionKeyAndSpec(regionOrEra);

    const pixelTex = this.getTerrainPixelDetailTexture();
    const isPermian = mode === 'permian';
    const isPleistocene = mode === 'pleistocene';
    const isKemKem = mode === 'kem_kem';
    const isPaleoDem = mode === 'paleo_dem';
    const mat = new THREE.MeshStandardMaterial({
      roughness: isPaleoDem
        ? spec.shader.roughness
        : isPermian
          ? 0.93
          : isPleistocene
            ? 0.86
            : isKemKem
              ? 0.91
              : 0.91,
      metalness: isPleistocene ? 0.04 : 0.02,
      flatShading: false,
    });

    if (useGpuQuadtree) {
      mat.customProgramCacheKey = () => `strata_qt_instanced_v3_${cacheKey}`;
    } else {
      mat.customProgramCacheKey = () => `strata_cpu_terrain_v2_${cacheKey}`;
    }

    const flatACol = new THREE.Color(spec.shader.groundFlatA);
    const flatBCol = new THREE.Color(spec.shader.groundFlatB);
    const rockACol = new THREE.Color(spec.shader.rockA);
    const rockBCol = new THREE.Color(spec.shader.rockB);
    const mudCol = new THREE.Color(spec.shader.mudColor);
    const seaFloorCol = new THREE.Color(spec.shader.seaFloorColor);
    const groundPbr = getGroundPBRSet();

    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uWaterLevel = { value: -118.0 };
      shader.uniforms.uRiverLevelOffset = this.riverLevelOffsetUniform;
      shader.uniforms.uSnowCoverage = this.snowCoverageUniform;
      shader.uniforms.uFrostAmount = this.frostAmountUniform;
      shader.uniforms.uWetness = this.wetnessUniform;
      shader.uniforms.uGroundMoisture = this.groundMoistureUniform;
      shader.uniforms.uLightningFlash = this.lightningFlashUniform;
      shader.uniforms.uPixelDetail = { value: pixelTex };
      shader.uniforms.uPbrWetSandMap = { value: groundPbr.wetTidelineSand.map };
      shader.uniforms.uPbrDrySandMap = { value: groundPbr.dryBeachSand.map };
      shader.uniforms.uPbrFloodplainMap = { value: groundPbr.floodplainSoilGrass.map };
      shader.uniforms.uPbrSandstoneMap = { value: groundPbr.sandstoneStrata.map };
      shader.uniforms.uPbrSandstoneNorm = { value: groundPbr.sandstoneStrata.normalMap };
      shader.uniforms.uPbrFloodplainNorm = { value: groundPbr.floodplainSoilGrass.normalMap };
      shader.uniforms.uPbrWetSandRough = { value: groundPbr.wetTidelineSand.roughnessMap };
      shader.uniforms.uFlatA = { value: flatACol };
      shader.uniforms.uFlatB = { value: flatBCol };
      shader.uniforms.uRockA = { value: rockACol };
      shader.uniforms.uRockB = { value: rockBCol };
      shader.uniforms.uMudCol = { value: mudCol };
      shader.uniforms.uSeaFloorCol = { value: seaFloorCol };
      shader.uniforms.uStrataFreq = { value: spec.shader.strataBandFreq };
      shader.uniforms.uEromangaFlag = { value: cacheKey === 'eromanga_winton' ? 1.0 : 0.0 };
      shader.uniforms.uSolomonFlag = { value: cacheKey === 'solomon_islands' ? 1.0 : 0.0 };
      shader.uniforms.uEdiacaranFlag = { value: cacheKey === 'ediacaran_nilpena' ? 1.0 : 0.0 };
      shader.uniforms.uLaramidiaFlag = { value: cacheKey === 'laramidia_cedar_mountain' ? 1.0 : 0.0 };
      shader.uniforms.uZealandiaFlag = { value: cacheKey === 'zealandia' ? 1.0 : 0.0 };
      shader.uniforms.uLaramidiaSlice = this.laramidiaSliceUniform;
      shader.uniforms.uSeasonAutumn = this.seasonAutumnUniform;
      shader.uniforms.uKpgAshCoal = this.kpgAshCoalUniform;

      if (useGpuQuadtree && atlasUniforms) {
        shader.uniforms.uHeightMap = atlasUniforms.uHeightMap;
        shader.uniforms.uHeightTexSize = atlasUniforms.uHeightTexSize;
        shader.uniforms.uAtlasGrid = atlasUniforms.uAtlasGrid;
      }

      shader.vertexShader = shader.vertexShader.replace(
        '#include <common>',
        `
        #include <common>
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        ${useGpuQuadtree ? `
        attribute float aIsSkirt;
        attribute vec4 aNodeRect;
        attribute vec4 aAtlasTile;
        uniform sampler2D uHeightMap;
        uniform float uHeightTexSize;
        uniform float uAtlasGrid;
        varying vec2 vQuadUv;
        varying vec3 vAtlasMeta;

        float qtFetchTexelV(float ix, float iy) {
          vec2 tc = clamp(vec2(ix, iy), vec2(0.0), vec2(uHeightTexSize - 1.0));
          vec2 atlasPx = aAtlasTile.xy * uHeightTexSize + tc + 0.5;
          return texture2D(uHeightMap, atlasPx / (uHeightTexSize * uAtlasGrid)).r;
        }
        float qtSampleGridV(vec2 gp) {
          vec2 cg = clamp(gp, vec2(0.0), vec2(uHeightTexSize - 1.001));
          vec2 fl = floor(cg);
          vec2 fr = cg - fl;
          float h00 = qtFetchTexelV(fl.x, fl.y);
          float h10 = qtFetchTexelV(fl.x + 1.0, fl.y);
          float h01 = qtFetchTexelV(fl.x, fl.y + 1.0);
          float h11 = qtFetchTexelV(fl.x + 1.0, fl.y + 1.0);
          return mix(mix(h00, h10, fr.x), mix(h01, h11, fr.x), fr.y);
        }
        ` : ''}
        `
      );

      if (useGpuQuadtree) {
        shader.vertexShader = shader.vertexShader.replace(
          '#include <beginnormal_vertex>',
          `
          #include <beginnormal_vertex>
          vec2 qtGpV = clamp(position.xz, 0.0, 1.0) * (uHeightTexSize - 3.0) + 1.0;
          float qtHcV = qtSampleGridV(qtGpV);
          float qtHeV = qtSampleGridV(qtGpV + vec2(1.0, 0.0));
          float qtHwV = qtSampleGridV(qtGpV + vec2(-1.0, 0.0));
          float qtHsV = qtSampleGridV(qtGpV + vec2(0.0, 1.0));
          float qtHnV = qtSampleGridV(qtGpV + vec2(0.0, -1.0));
          objectNormal = normalize(vec3(
            -(qtHeV - qtHwV),
            2.0 * max(aAtlasTile.z, 0.25),
            -(qtHsV - qtHnV)
          ));
          `
        );

        shader.vertexShader = shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          vec2 qtUvV = clamp(position.xz, 0.0, 1.0);
          transformed = vec3(
            aNodeRect.x + qtUvV.x * aNodeRect.z,
            qtHcV - aIsSkirt * aNodeRect.w,
            aNodeRect.y + qtUvV.y * aNodeRect.z
          );
          vQuadUv = qtUvV;
          vAtlasMeta = vec3(aAtlasTile.xy, aAtlasTile.z);
          `
        );
      }

      shader.vertexShader = shader.vertexShader.replace(
        '#include <worldpos_vertex>',
        `
        #include <worldpos_vertex>
        vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * ${useGpuQuadtree ? 'objectNormal' : 'normal'});
        `
      );

      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <common>',
        `
        #include <common>
        uniform float uWaterLevel;
        uniform float uRiverLevelOffset;
        uniform float uSnowCoverage;
        uniform float uFrostAmount;
        uniform float uWetness;
        uniform float uGroundMoisture;
        uniform float uLightningFlash;
        uniform sampler2D uPixelDetail;
        uniform sampler2D uPbrWetSandMap;
        uniform sampler2D uPbrDrySandMap;
        uniform sampler2D uPbrFloodplainMap;
        uniform sampler2D uPbrSandstoneMap;
        uniform sampler2D uPbrSandstoneNorm;
        uniform sampler2D uPbrFloodplainNorm;
        uniform sampler2D uPbrWetSandRough;
        uniform vec3 uFlatA;
        uniform vec3 uFlatB;
        uniform vec3 uRockA;
        uniform vec3 uRockB;
        uniform vec3 uMudCol;
        uniform vec3 uSeaFloorCol;
        uniform float uStrataFreq;
        uniform float uEromangaFlag;
        uniform float uSolomonFlag;
        uniform float uEdiacaranFlag;
        uniform float uLaramidiaFlag;
        uniform float uZealandiaFlag;
        uniform float uLaramidiaSlice;
        uniform float uSeasonAutumn;
        uniform float uKpgAshCoal;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        ${useGpuQuadtree ? `
        uniform sampler2D uHeightMap;
        uniform float uHeightTexSize;
        uniform float uAtlasGrid;
        varying vec2 vQuadUv;
        varying vec3 vAtlasMeta;

        float qtFetchTexelF(float ix, float iy) {
          vec2 tc = clamp(vec2(ix, iy), vec2(0.0), vec2(uHeightTexSize - 1.0));
          vec2 atlasPx = vAtlasMeta.xy * uHeightTexSize + tc + 0.5;
          return texture2D(uHeightMap, atlasPx / (uHeightTexSize * uAtlasGrid)).r;
        }
        float qtSampleGridF(vec2 gp) {
          vec2 cg = clamp(gp, vec2(0.0), vec2(uHeightTexSize - 1.001));
          vec2 fl = floor(cg);
          vec2 fr = cg - fl;
          float h00 = qtFetchTexelF(fl.x, fl.y);
          float h10 = qtFetchTexelF(fl.x + 1.0, fl.y);
          float h01 = qtFetchTexelF(fl.x, fl.y + 1.0);
          float h11 = qtFetchTexelF(fl.x + 1.0, fl.y + 1.0);
          return mix(mix(h00, h10, fr.x), mix(h01, h11, fr.x), fr.y);
        }
        ` : ''}

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash21(i + vec2(0.0, 0.0)), hash21(i + vec2(1.0, 0.0)), u.x),
            mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * vnoise(p);
            p *= 2.07;
            a *= 0.5;
          }
          return v;
        }

        vec3 srgbToLin(vec3 c) {
          return pow(max(c, vec3(0.0)), vec3(2.2));
        }

        vec3 perturbTerrainNormal(vec3 viewPos, vec3 viewNorm, float h, float strength) {
          vec3 dPosX = dFdx(viewPos);
          vec3 dPosY = dFdy(viewPos);
          float dHx = dFdx(h);
          float dHy = dFdy(h);
          vec3 r1 = cross(dPosY, viewNorm);
          vec3 r2 = cross(viewNorm, dPosX);
          float det = dot(dPosX, r1);
          float absDet = max(abs(det), 1e-4);
          vec3 surfGrad = sign(det) * (dHx * r1 + dHy * r2);
          return normalize(absDet * viewNorm - clamp(strength, 0.0, 0.45) * surfGrad);
        }
        `
      );

      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
        #include <color_fragment>

        ${useGpuQuadtree ? `
        // On-the-fly 3x3 Sobel normal directly from heightmap DataTexture atlas for crisp cliff/slope lighting
        vec2 qtGpF = clamp(vQuadUv, 0.0, 1.0) * (uHeightTexSize - 3.0) + 1.0;
        float qtTl = qtSampleGridF(qtGpF + vec2(-1.0, -1.0));
        float qtT  = qtSampleGridF(qtGpF + vec2( 0.0, -1.0));
        float qtTr = qtSampleGridF(qtGpF + vec2( 1.0, -1.0));
        float qtL  = qtSampleGridF(qtGpF + vec2(-1.0,  0.0));
        float qtR  = qtSampleGridF(qtGpF + vec2( 1.0,  0.0));
        float qtBl = qtSampleGridF(qtGpF + vec2(-1.0,  1.0));
        float qtB  = qtSampleGridF(qtGpF + vec2( 0.0,  1.0));
        float qtBr = qtSampleGridF(qtGpF + vec2( 1.0,  1.0));
        float qtGx = (qtTr + 2.0 * qtR + qtBr) - (qtTl + 2.0 * qtL + qtBl);
        float qtGz = (qtBl + 2.0 * qtB + qtBr) - (qtTl + 2.0 * qtT + qtTr);
        vec3 wNorm = normalize(vec3(-qtGx, 8.0 * max(vAtlasMeta.z, 0.25), -qtGz));
        ` : `
        vec3 wNorm = normalize(vWorldNormal);
        `}
        float upDot = clamp(dot(wNorm, vec3(0.0, 1.0, 0.0)), 0.0, 1.0);
        float slope = 1.0 - upDot; // 0 = flat, 1 = vertical cliff
        float elev = vWorldPos.y;  // 0 = cliff rim (~811m ASL), -133.5 = Red Deer River

        // Crisp triplanar NearestFilter pixel-art rock/earth sampling + horizontal cliff strata alignment
        vec3 triW = pow(abs(wNorm), vec3(4.0));
        triW /= max(triW.x + triW.y + triW.z, 0.001);

        float pixTop = texture2D(uPixelDetail, vWorldPos.xz * 0.14).r;
        float pixX   = texture2D(uPixelDetail, vec2(vWorldPos.z * 0.34, elev * 0.68)).r;
        float pixZ   = texture2D(uPixelDetail, vec2(vWorldPos.x * 0.34, elev * 0.68)).r;
        float pixelDetail = pixTop * triW.y + pixX * triW.x + pixZ * triW.z;

        // True triplanar 0.25m pebble/rock grain & soil speckles (ZERO vertical stretching on steep canyon walls!)
        float pebY = hash21(floor(vWorldPos.xz * 4.0));
        float pebX = hash21(floor(vec2(vWorldPos.z * 3.5, elev * 6.0)) + 3.1);
        float pebZ = hash21(floor(vec2(vWorldPos.x * 3.5, elev * 6.0)) + 7.9);
        float pebbleCell = pebY * triW.y + pebX * triW.x + pebZ * triW.z;

        float spkY = hash21(floor(vWorldPos.xz * 2.2) + 19.7);
        float spkX = hash21(floor(vec2(vWorldPos.z * 2.0, elev * 4.2)) + 29.3);
        float spkZ = hash21(floor(vec2(vWorldPos.x * 2.0, elev * 4.2)) + 37.1);
        float speckCell = spkY * triW.y + spkX * triW.x + spkZ * triW.z;

        float turfCell   = hash21(floor(vWorldPos.xz * 0.85) + 7.3);
        float macroPatch = fbm(vWorldPos.xz * 0.038);

        // High-contrast horizontal Drumheller sedimentary strata bands (true linear-space colors!)
        float bedWarp = fbm(vWorldPos.xz * 0.014) * 3.8 + vnoise(vWorldPos.xz * 0.08) * 0.65;
        float strataY = elev + bedWarp;
        // Crisp horizontal stepped sedimentary beds (0.35m steps)
        float strataStep = floor(strataY * 2.8) / 2.8;

        // Exact Drumheller strata palette converted cleanly from sRGB hex -> linear PBR space
        vec3 colTerracotta = srgbToLin(vec3(0.710, 0.365, 0.220)); // #b55d38
        vec3 colOchreSand  = srgbToLin(vec3(0.788, 0.561, 0.322)); // #c98f52
        vec3 colBuffSilt   = srgbToLin(vec3(0.851, 0.745, 0.549)); // #d9be8c
        vec3 colCoalIron   = srgbToLin(vec3(0.235, 0.204, 0.180)); // #3c342e
        vec3 colClayGrey   = srgbToLin(vec3(0.545, 0.495, 0.435)); // bentonite clay

        float b1 = sin(strataStep * 0.62);
        float b2 = sin(strataStep * 1.48 + 1.3);
        float b3 = sin(strataStep * 2.65 - 0.5);
        float coalStreak = smoothstep(0.84, 0.96, sin(strataStep * 0.52 + 0.4)) +
                           smoothstep(0.90, 0.98, sin(strataStep * 1.95 - 1.1)) * 0.8;

        vec3 rockCol = mix(colOchreSand, colBuffSilt, smoothstep(-0.25, 0.55, b1));
        rockCol = mix(rockCol, colTerracotta, smoothstep(0.15, 0.78, b2) * 0.85);
        rockCol = mix(rockCol, colClayGrey, smoothstep(0.45, 0.90, b3) * 0.42);
        rockCol = mix(rockCol, colCoalIron, clamp(coalStreak, 0.0, 0.95));
        // Crisp horizontal pixel fracture darkening along bedding joints
        float beddingSeam = smoothstep(0.82, 0.96, fract(strataY * 1.25));
        rockCol *= mix(1.0, 0.68, beddingSeam * 0.65);

        vec3 terrainColor;
        float rockMask;
        float puddleMask;
        float mudMask;
        float totalWet;
        float waterDist = elev - (uWaterLevel + uRiverLevelOffset);
        float screeZone;
        float sbY = hash21(floor(vWorldPos.xz * 1.35) + floor(elev * 0.9) * 13.7);
        float sbX = hash21(floor(vec2(vWorldPos.z * 1.6, elev * 2.6)) + 11.3);
        float sbZ = hash21(floor(vec2(vWorldPos.x * 1.6, elev * 2.6)) + 23.1);
        float screeBlock = sbY * triW.y + sbX * triW.x + sbZ * triW.z;

        ${isKemKem ? `
        // =========================================================================
        // REGION 7: KEM KEM ESCARPMENT (MOROCCO · 100-94 Ma) — 4000m x 4000m
        // Uses single-source kem_kemPalette: #C99B6B sandbars, #A85638 hematite cliffs,
        // #8B6958 Douira mudflats, #DDD0B8 pale gypsum sabkha rims
        // =========================================================================
        vec3 colHamadaHematite = srgbToLin(vec3(0.659, 0.337, 0.220)); // #A85638 hematite cliff faces
        vec3 colDouiraMudflat  = srgbToLin(vec3(0.545, 0.412, 0.345)); // #8B6958 Douira silty mudflat
        vec3 colKemSandbar     = srgbToLin(vec3(0.788, 0.608, 0.420)); // #C99B6B channel sandbar flat
        vec3 colSabkhaGypsum   = srgbToLin(vec3(0.867, 0.816, 0.722)); // #DDD0B8 pale gypsum sabkha rim
        vec3 colOasisLitter    = srgbToLin(vec3(0.305, 0.435, 0.225)); // Weichselia / palm oasis floor (zero turf grass)
        vec3 colTethysSilt     = srgbToLin(vec3(0.625, 0.545, 0.415)); // brackish tidal flat sandbar

        float tethysW = smoothstep(85.0, 560.0, (vWorldPos.x - 980.0) * 0.78 + (vWorldPos.z - 520.0) * 0.62 + (fbm(vWorldPos.xz * 0.0020) - 0.5) * 155.0);
        float oasisWetMask = (1.0 - smoothstep(0.9, 13.5, max(0.0, waterDist))) * (1.0 - tethysW);
        float kemBand = sin(strataStep * 1.35) * 0.5 + 0.5;
        float kemCapBand = smoothstep(38.0, 58.0, waterDist);

        vec3 kemRock = mix(colHamadaHematite, colKemSandbar * 0.92, smoothstep(0.20, 0.80, kemBand));
        kemRock = mix(kemRock, colSabkhaGypsum, kemCapBand * 0.68);
        kemRock *= mix(1.0, 0.74, beddingSeam * 0.62);

        float sabkhaRimMask = smoothstep(0.4, 2.2, waterDist) * (1.0 - smoothstep(2.4, 6.2, waterDist)) * smoothstep(0.46, 0.80, macroPatch);
        vec3 kemFlat = mix(colKemSandbar, colDouiraMudflat, smoothstep(0.32, 0.82, turfCell) * 0.62);
        kemFlat = mix(kemFlat, colOasisLitter, oasisWetMask * smoothstep(0.35, 0.84, macroPatch) * 0.68);
        kemFlat = mix(kemFlat, colSabkhaGypsum, sabkhaRimMask * (1.0 - uWetness * 0.55) * 0.72);
        kemFlat = mix(kemFlat, colTethysSilt, tethysW * 0.75);

        float screeMacroK = fbm(vWorldPos.xz * 0.055 + vec2(elev * 0.04, -elev * 0.03));
        float brokenSlopeK = slope + (screeMacroK - 0.5) * 0.09;
        screeZone = smoothstep(0.18, 0.25, brokenSlopeK) * (1.0 - smoothstep(0.29, 0.36, brokenSlopeK));
        rockMask = smoothstep(0.23, 0.29, brokenSlopeK);

        terrainColor = mix(kemFlat, kemRock, rockMask);
        terrainColor *= mix(0.86, 1.15, pixelDetail);

        float shoreWetK = (waterDist < 1.8 && waterDist > -3.5)
          ? (1.0 - smoothstep(0.05, 1.8, max(0.0, waterDist))) * (1.0 - smoothstep(0.22, 0.48, slope))
          : 0.0;
        mudMask = shoreWetK * 0.82;
        puddleMask = 0.0;
        totalWet = clamp(shoreWetK * 0.85 + uWetness * 0.35, 0.0, 1.0);
        vec3 wetRimK = mix(colDouiraMudflat * 0.66, colTethysSilt * 0.60, tethysW);
        terrainColor = mix(terrainColor, wetRimK, shoreWetK * 0.66);
        ` : isPaleoDem ? `
        // =========================================================================
        // 1:1 TRUE-SCALE PALEO-DEM WORLD SHADER (Parameterized by EraWorldSpec)
        // Authentic sedimentary cliff bands, biome soil flats, submerged shoal beds,
        // and wet shoreline silt rims with zero jarring triangles.
        // =========================================================================
        float paleoStrataWave = sin(strataStep * uStrataFreq) * 0.5 + 0.5;
        float paleoDetailBand = sin(strataStep * (uStrataFreq * 2.15) + 0.85) * 0.5 + 0.5;
        vec3 paleoRock = mix(uRockA, uRockB, smoothstep(0.18, 0.82, paleoStrataWave));
        paleoRock = mix(paleoRock, uRockB * 0.86, smoothstep(0.55, 0.92, paleoDetailBand) * 0.35);
        paleoRock *= mix(1.0, 0.72, beddingSeam * 0.58);

        vec3 paleoFlat = mix(uFlatA, uFlatB, smoothstep(0.22, 0.78, macroPatch));
        paleoFlat = mix(paleoFlat, uMudCol * 1.15, smoothstep(0.62, 0.90, turfCell) * 0.32);
        paleoFlat = mix(uSeaFloorCol, paleoFlat, smoothstep(-0.8, 1.6, waterDist));

        float screeMacroP = fbm(vWorldPos.xz * 0.055 + vec2(elev * 0.04, -elev * 0.03));
        float brokenSlopeP = slope + (screeMacroP - 0.5) * 0.09;
        screeZone = smoothstep(0.18, 0.25, brokenSlopeP) * (1.0 - smoothstep(0.29, 0.36, brokenSlopeP));
        vec3 paleoTalus = mix(paleoRock * 0.92, paleoFlat * 0.92, smoothstep(0.32, 0.78, screeBlock));
        vec3 paleoBroken = mix(paleoFlat, paleoTalus, screeZone * 0.78);
        rockMask = smoothstep(0.24, 0.30, brokenSlopeP);

        terrainColor = mix(paleoBroken, paleoRock, rockMask);

        // Laramidia & Cedar Mountain: Cedar Mountain (~104.5 Ma UT) <-> Coahuila Pen (~84 Ma MX)
        if (uLaramidiaFlag > 0.5) {
          vec3 colRubyMaroon  = srgbToLin(vec3(0.490, 0.278, 0.259)); // #7D4742 Ruby Ranch Maroon Paleosol
          vec3 colCaliche     = srgbToLin(vec3(0.769, 0.725, 0.651)); // #C4B9A6 Caliche Carbonate Nodule
          vec3 colYellowCat   = srgbToLin(vec3(0.494, 0.478, 0.431)); // #7E7A6E Yellow Cat Mudstone
          vec3 colPoisonStrip = srgbToLin(vec3(0.722, 0.635, 0.478)); // #B8A27A Poison Strip Sandstone
          vec3 colMussenAsh   = srgbToLin(vec3(0.384, 0.396, 0.376)); // #626560 Mussentuchit Wet Ash

          float calicheNodule = smoothstep(0.72, 0.92, pebbleCell) * (1.0 - smoothstep(0.18, 0.34, slope));
          float ashDipMask = 1.0 - smoothstep(0.5, 4.0, max(0.0, waterDist));
          vec3 cedarFlat = mix(colRubyMaroon, colPoisonStrip, smoothstep(0.38, 0.84, macroPatch) * 0.65);
          cedarFlat = mix(cedarFlat, colMussenAsh, ashDipMask * 0.72);
          cedarFlat = mix(cedarFlat, colCaliche, calicheNodule * 0.68);
          vec3 cedarRock = mix(colYellowCat, colPoisonStrip, smoothstep(0.25, 0.78, paleoStrataWave) * 0.65);
          cedarRock = mix(cedarRock, colCaliche, smoothstep(0.80, 0.96, sin(strataStep * 2.1)) * 0.45);
          vec3 cedarCol = mix(cedarFlat, cedarRock, rockMask);

          vec3 colCoahFlat    = srgbToLin(vec3(0.369, 0.392, 0.337)); // #5E6456 Estuarine Grey-Green Mudflat
          vec3 colCoahSand    = srgbToLin(vec3(0.761, 0.706, 0.588)); // #C2B496 Tidal Sandbar / Coquina Shell
          vec3 colCoahPeat    = srgbToLin(vec3(0.204, 0.216, 0.180)); // #34372E Deltaic Peat / Olmos Coal
          float coahBarMask = (1.0 - smoothstep(0.4, 3.6, max(0.0, waterDist))) * smoothstep(0.35, 0.75, macroPatch);
          float olmosCoal = smoothstep(0.76, 0.94, sin(strataStep * 1.45 + 0.4)) * rockMask;
          vec3 coahFlat = mix(colCoahFlat, colCoahPeat, smoothstep(0.58, 0.88, turfCell) * 0.55);
          coahFlat = mix(coahFlat, colCoahSand, coahBarMask * 0.72);
          vec3 coahRock = mix(colCoahSand * 0.82, colCoahFlat, smoothstep(0.2, 0.75, paleoStrataWave));
          coahRock = mix(coahRock, colCoahPeat * 0.62, olmosCoal * 0.85);
          vec3 coahCol = mix(coahFlat, coahRock, rockMask);

          terrainColor = mix(cedarCol, coahCol, clamp(uLaramidiaSlice, 0.0, 1.0));
        }

        // Zealandia (85–66 Ma · 65–75°S): volcanic basalt/tuff ridges + Gondwanan mossy peat + estuarine greensand
        if (uZealandiaFlag > 0.5) {
          vec3 colZeaBasalt   = srgbToLin(vec3(0.306, 0.302, 0.294)); // #4E4D4B Volcanic Ridge Basalt/Tuff
          vec3 colZeaPeat     = srgbToLin(vec3(0.227, 0.259, 0.176)); // #3A422D Gondwanan Mossy Peat Floor
          vec3 colZeaSilt     = srgbToLin(vec3(0.341, 0.369, 0.314)); // #575E50 Estuarine Silt / Greensand
          vec3 colZeaNotho    = srgbToLin(vec3(0.494, 0.420, 0.196)); // #7E6B32 Nothofagus Leaf Litter
          float greensandBand = 1.0 - smoothstep(0.2, 4.5, max(0.0, waterDist));
          vec3 zeaFlat = mix(colZeaPeat, colZeaNotho, smoothstep(0.52, 0.86, macroPatch) * (0.28 + uSeasonAutumn * 0.48));
          zeaFlat = mix(zeaFlat, colZeaSilt, greensandBand * 0.78);
          vec3 zeaRock = mix(colZeaBasalt, colZeaSilt * 0.88, smoothstep(0.30, 0.80, paleoStrataWave) * 0.42);
          terrainColor = mix(zeaFlat, zeaRock, rockMask);
        }

        // Winton QLD Heartland (x in [-400..1760], z < 1600): STRICT volcaniclastic grey-olive & lithic sandstone (ZERO red Outback!)
        if (uEromangaFlag > 0.5) {
          float wintonCoreW = smoothstep(-520.0, -80.0, vWorldPos.x) * (1.0 - smoothstep(1560.0, 1840.0, vWorldPos.x)) * (1.0 - smoothstep(1150.0, 1580.0, vWorldPos.z));
          if (wintonCoreW > 0.01) {
            vec3 colWinMud   = srgbToLin(vec3(0.412, 0.424, 0.384)); // #696C62 Volcaniclastic Mudstone
            vec3 colWinRock  = srgbToLin(vec3(0.604, 0.557, 0.455)); // #9A8E74 Lithic Channel Sandstone
            vec3 colWinWet   = srgbToLin(vec3(0.231, 0.239, 0.196)); // #3B3D32 Billabong Organic Silt
            vec3 colWinFloor = srgbToLin(vec3(0.361, 0.459, 0.220)); // #5C7538 Ginkgo / Fern Understory Litter
            float billabongWet = 1.0 - smoothstep(0.4, 3.8, max(0.0, waterDist));
            vec3 winFlat = mix(colWinMud, colWinFloor, smoothstep(0.35, 0.82, macroPatch) * 0.46);
            winFlat = mix(winFlat, colWinWet, billabongWet * 0.78);
            vec3 winRock = mix(colWinRock, colWinMud * 0.88, smoothstep(0.22, 0.78, paleoStrataWave) * 0.48);
            terrainColor = mix(terrainColor, mix(winFlat, winRock, rockMask), wintonCoreW * 0.92);
          }
          // 0. FAR WEST — Western Australia (x < -2150):
          //    z < -300: Sunlit red Broome Sandstone tidal beaches & warm coastal sand
          //    -300 <= z < 850: Mid-West Carnarvon Basin · Birdrong rift sandstone & olive Winning/Miria marl
          //    z >= 850: SW WA Perth Basin · Bright white Gingin Chalk & olive-green Molecap Greensand
          float waMask = 1.0 - smoothstep(-2340.0, -1980.0, vWorldPos.x);
          if (waMask > 0.01) {
            float carnarvonW = smoothstep(-460.0, -140.0, vWorldPos.z) * (1.0 - smoothstep(690.0, 1010.0, vWorldPos.z));
            float perthW     = smoothstep(690.0, 1010.0, vWorldPos.z);
            float broomeW    = clamp(1.0 - carnarvonW - perthW, 0.0, 1.0);

            vec3 broomeRedRock = srgbToLin(vec3(0.745, 0.325, 0.195));
            vec3 broomeBeach   = srgbToLin(vec3(0.855, 0.565, 0.345));
            vec3 broomeSand    = srgbToLin(vec3(0.910, 0.785, 0.565));
            float beachBand = 1.0 - smoothstep(1.2, 11.0, max(0.0, waterDist));
            vec3 broomeCol = mix(broomeRedRock, broomeBeach, smoothstep(0.22, 0.80, macroPatch));
            broomeCol = mix(broomeCol, broomeSand, beachBand * (1.0 - rockMask) * 0.72);
            if (waterDist < 0.0) {
              broomeCol = mix(broomeCol, srgbToLin(vec3(0.86, 0.80, 0.62)), smoothstep(0.0, -4.5, waterDist) * 0.65);
            }

            vec3 birdrongSand = srgbToLin(vec3(0.710, 0.490, 0.295));
            vec3 miriaMarl    = srgbToLin(vec3(0.415, 0.475, 0.375));
            vec3 carnCol = mix(birdrongSand, miriaMarl, smoothstep(0.28, 0.78, paleoStrataWave) * (0.45 + rockMask * 0.55));
            if (waterDist < 0.0) {
              carnCol = mix(carnCol, srgbToLin(vec3(0.62, 0.56, 0.40)), smoothstep(0.0, -4.5, waterDist) * 0.55);
            }

            vec3 ginginChalk    = srgbToLin(vec3(0.925, 0.915, 0.875));
            vec3 ginginCream    = srgbToLin(vec3(0.845, 0.830, 0.765));
            vec3 molecapGreen   = srgbToLin(vec3(0.355, 0.455, 0.315));
            float greensandBand = smoothstep(0.0, 4.5, waterDist) * (1.0 - smoothstep(4.5, 9.5, waterDist));
            vec3 perthCol = mix(ginginCream, ginginChalk, smoothstep(0.20, 0.75, paleoStrataWave) * 0.82 + rockMask * 0.18);
            perthCol = mix(perthCol, molecapGreen, greensandBand * 0.58);
            if (waterDist < 0.0) {
              // White coccolithophore chalk seafloor off Perth Basin!
              perthCol = mix(perthCol, srgbToLin(vec3(0.90, 0.91, 0.88)), smoothstep(0.0, -5.5, waterDist) * 0.74);
            }

            vec3 waCol = broomeCol * broomeW + carnCol * carnarvonW + perthCol * perthW;
            terrainColor = mix(terrainColor, waCol, waMask * 0.90);
          }

          // 1. NW Northern Territory (-2150 <= x < 0, z < 120): Warm ochre-tan tidal sandstone & coastal red-buff mudflats
          float ntMask = smoothstep(-2260.0, -1960.0, vWorldPos.x) * (1.0 - smoothstep(-180.0, 220.0, vWorldPos.x)) * (1.0 - smoothstep(-80.0, 280.0, vWorldPos.z));
          if (ntMask > 0.01) {
            vec3 ntSandstone = srgbToLin(vec3(0.755, 0.575, 0.365));
            vec3 ntTidalMud  = srgbToLin(vec3(0.575, 0.445, 0.305));
            vec3 ntBlend = mix(ntTidalMud, ntSandstone, smoothstep(0.20, 0.80, macroPatch) * (0.55 + rockMask * 0.45));
            terrainColor = mix(terrainColor, ntBlend, ntMask * 0.62);
          }

          // 2. SW South Australia (-2150 <= x < 100, z >= 120): Pale kaolin Bulldog Shale opal cliffs & cold ~70° S frost rim
          float saMask = smoothstep(-2260.0, -1960.0, vWorldPos.x) * (1.0 - smoothstep(-80.0, 260.0, vWorldPos.x)) * smoothstep(-40.0, 320.0, vWorldPos.z);
          if (saMask > 0.01) {
            vec3 bulldogPale  = srgbToLin(vec3(0.825, 0.795, 0.735));
            vec3 bulldogShale = srgbToLin(vec3(0.675, 0.655, 0.615));
            vec3 opalGlint    = srgbToLin(vec3(0.420, 0.780, 0.880));
            vec3 saCol = mix(bulldogShale, bulldogPale, smoothstep(0.24, 0.78, paleoStrataWave));
            float opalSpeck = smoothstep(0.84, 0.96, speckCell) * rockMask;
            saCol = mix(saCol, opalGlint, opalSpeck * 0.55);
            terrainColor = mix(terrainColor, saCol, saMask * (0.48 + rockMask * 0.44));
            float saColdFrost = saMask * (1.0 - smoothstep(0.5, 5.5, max(0.0, waterDist))) * smoothstep(0.35, 0.82, speckCell);
            terrainColor = mix(terrainColor, srgbToLin(vec3(0.82, 0.90, 0.96)), saColdFrost * 0.34);
          }

          // 3. SE New South Wales (x >= 100, 120 <= z < 2150): Lightning Ridge pale Griman Creek sandstone ridges & lush cypress/fern delta floor
          float nswMask = smoothstep(-40.0, 280.0, vWorldPos.x) * smoothstep(-20.0, 320.0, vWorldPos.z) * (1.0 - smoothstep(1960.0, 2280.0, vWorldPos.z));
          if (nswMask > 0.01) {
            vec3 grimanSand = srgbToLin(vec3(0.795, 0.745, 0.625));
            vec3 nswDeltaMoss = srgbToLin(vec3(0.235, 0.375, 0.215));
            vec3 blackOpalHint = srgbToLin(vec3(0.360, 0.270, 0.580));
            vec3 nswFlat = mix(nswDeltaMoss, grimanSand, smoothstep(4.0, 14.0, waterDist) * 0.65);
            vec3 nswRock = mix(grimanSand, blackOpalHint, smoothstep(0.86, 0.97, speckCell) * 0.48);
            terrainColor = mix(terrainColor, mix(nswFlat, nswRock, rockMask), nswMask * 0.68);
          }

          // 4. Eastern Queensland Whitsunday Volcanic Arc + Laura & Maryborough Coal Swamps
          if (vWorldPos.x > 650.0 && vWorldPos.z < -1650.0 && vWorldPos.z > -2260.0) {
            float lauraSwamp = smoothstep(650.0, 950.0, vWorldPos.x) * (1.0 - smoothstep(-1820.0, -1620.0, vWorldPos.z));
            vec3 coalPeat = srgbToLin(vec3(0.185, 0.235, 0.165));
            terrainColor = mix(terrainColor, coalPeat, lauraSwamp * (1.0 - rockMask) * 0.52);
          }
          if (vWorldPos.x > 1760.0 && vWorldPos.z < 1700.0) {
            float eastBasalt = smoothstep(1760.0, 2320.0, vWorldPos.x) * (1.0 - smoothstep(1250.0, 1680.0, vWorldPos.z));
            float cliffBasaltMask = clamp(eastBasalt * (0.48 + rockMask * 0.62 + smoothstep(22.0, 75.0, waterDist) * 0.45), 0.0, 1.0);
            vec3 basaltDark = srgbToLin(vec3(0.145, 0.155, 0.185));
            vec3 basaltSlate = srgbToLin(vec3(0.245, 0.235, 0.255));
            vec3 basaltCol = mix(basaltDark, basaltSlate, smoothstep(0.25, 0.78, macroPatch));
            terrainColor = mix(terrainColor, basaltCol, cliffBasaltMask * 0.90);
          }

          // 5. S-SE Victoria (mainland Australia only: x in [-20..2320], z in [2000..3240]):
          //    Antarctic-Circle Polar Rift Valley with organic mossy peat & pale river-silt patches (ZERO white grid lines!)
          float mainlandEastBound = 1.0 - smoothstep(2050.0, 2320.0, vWorldPos.x);
          float vicMask = smoothstep(-20.0, 320.0, vWorldPos.x) * mainlandEastBound * smoothstep(2000.0, 2280.0, vWorldPos.z) * (1.0 - smoothstep(2980.0, 3240.0, vWorldPos.z));
          if (vicMask > 0.01) {
            vec3 polarMoss   = srgbToLin(vec3(0.225, 0.345, 0.245));
            vec3 polarPeat   = srgbToLin(vec3(0.320, 0.305, 0.255));
            vec3 riftRock    = srgbToLin(vec3(0.415, 0.445, 0.475));
            vec3 polarLichen = srgbToLin(vec3(0.425, 0.495, 0.445));
            float organicLichen = smoothstep(0.56, 0.86, fbm(vWorldPos.xz * 0.065 + vec2(3.1, -2.4))) * (1.0 - rockMask);
            vec3 vicGround = mix(polarPeat, polarMoss, smoothstep(0.25, 0.78, macroPatch));
            vicGround = mix(vicGround, polarLichen, organicLichen * 0.34);
            vec3 vicCol = mix(vicGround, riftRock, rockMask);
            terrainColor = mix(terrainColor, vicCol, vicMask * 0.85);
          }

          // 6. Far S-SE Peninsula — Tasmania (mainland Australia only: x in [320..2320], z >= 2980):
          //    Misty Cool-Temperate Polar Rainforest Humus + Dramatic Jurassic–Cretaceous Columnar Dolerite Cliffs
          float tasMask = smoothstep(320.0, 620.0, vWorldPos.x) * mainlandEastBound * smoothstep(2980.0, 3240.0, vWorldPos.z);
          if (tasMask > 0.01) {
            vec3 tasRainforest = srgbToLin(vec3(0.165, 0.330, 0.205));
            vec3 tasBeechLeaf  = srgbToLin(vec3(0.295, 0.365, 0.195));
            vec3 tasDoleriteA  = srgbToLin(vec3(0.215, 0.245, 0.275));
            vec3 tasDoleriteB  = srgbToLin(vec3(0.345, 0.365, 0.385));
            // Vertical columnar joint striations on Tasmanian dolerite escarpments
            float colJoint = abs(sin((vWorldPos.x + vWorldPos.z) * 1.45));
            vec3 tasDolerite = mix(tasDoleriteA, tasDoleriteB, smoothstep(0.25, 0.85, colJoint));
            vec3 tasFloor = mix(tasRainforest, tasBeechLeaf, smoothstep(0.22, 0.76, macroPatch));
            vec3 tasCol = mix(tasFloor, tasDolerite, rockMask);
            // Subtle misty highland rime on high Tasmanian dolerite ridges
            float highlandFrost = smoothstep(34.0, 62.0, waterDist) * smoothstep(0.4, 0.85, speckCell);
            tasCol = mix(tasCol, srgbToLin(vec3(0.78, 0.86, 0.89)), highlandFrost * 0.35);
            terrainColor = mix(terrainColor, tasCol, tasMask * 0.90);
          }

          // 7. Outer Connected Continental Sectors inside Expandable Continental Atlas:
          // 7a. SW South America / Patagonia & Brazil (x < -4150, z > 2750): terracotta redbeds + ochre steppe + Caiuá Desert Oasis Dunes
          float patMask = (1.0 - smoothstep(-4450.0, -3950.0, vWorldPos.x)) * smoothstep(2550.0, 2950.0, vWorldPos.z);
          if (patMask > 0.01) {
            vec3 patTerra   = srgbToLin(vec3(0.585, 0.315, 0.195));
            vec3 patOchre   = srgbToLin(vec3(0.665, 0.485, 0.285));
            vec3 patScrub   = srgbToLin(vec3(0.325, 0.365, 0.210));
            vec3 patRock    = srgbToLin(vec3(0.495, 0.255, 0.165));
            vec3 patGround  = mix(patTerra, patOchre, smoothstep(0.24, 0.76, macroPatch));
            patGround       = mix(patGround, patScrub, smoothstep(0.52, 0.85, fbm(vWorldPos.xz * 0.025)) * 0.45);
            vec3 patCol     = mix(patGround, patRock, rockMask);

            // Caiuá Desert Oasis (-4850, 3650): dry golden-amber aeolian sand dunes + localized damp pond rim silt
            float caiuaDist = length(vWorldPos.xz - vec2(-4850.0, 3650.0));
            float caiuaMask = 1.0 - smoothstep(460.0, 640.0, caiuaDist);
            if (caiuaMask > 0.01) {
              float duneRipple = sin(vWorldPos.x * 1.45 + vWorldPos.z * 0.65 + macroPatch * 3.0) * 0.5 + 0.5;
              vec3 caiuaSandLight = srgbToLin(vec3(0.865, 0.655, 0.405));
              vec3 caiuaSandWarm  = srgbToLin(vec3(0.755, 0.485, 0.285));
              vec3 caiuaCrossSand = srgbToLin(vec3(0.685, 0.395, 0.235));
              vec3 caiuaOasisRim  = srgbToLin(vec3(0.345, 0.445, 0.235));
              vec3 caiuaDuneCol   = mix(caiuaSandWarm, caiuaSandLight, smoothstep(0.18, 0.84, duneRipple * 0.45 + macroPatch * 0.55));
              caiuaDuneCol        = mix(caiuaDuneCol, caiuaCrossSand, rockMask * 0.72);
              // Damp oasis shore moss/silt ONLY inside localized pond/channel depressions (elev < -112.0)
              float localizedRim  = (1.0 - smoothstep(-112.7, -111.75, elev)) * (1.0 - rockMask);
              caiuaDuneCol        = mix(caiuaDuneCol, caiuaOasisRim, localizedRim * 0.68);
              patCol              = mix(patCol, caiuaDuneCol, caiuaMask);
            }

            terrainColor    = mix(terrainColor, patCol, patMask * 0.92);
          }

          // 7a2. Far South Antarctica · James Ross Island (x in [-3050..450], z > 5350): cool polar conifer tundra & frost basalt
          float antMask = smoothstep(-3200.0, -2800.0, vWorldPos.x) * (1.0 - smoothstep(250.0, 650.0, vWorldPos.x)) * smoothstep(5150.0, 5550.0, vWorldPos.z);
          if (antMask > 0.01) {
            vec3 antMoss    = srgbToLin(vec3(0.265, 0.385, 0.345));
            vec3 antSlate   = srgbToLin(vec3(0.445, 0.515, 0.565));
            vec3 antFrost   = srgbToLin(vec3(0.765, 0.855, 0.905));
            vec3 antGround  = mix(antMoss, antSlate, smoothstep(0.32, 0.80, macroPatch));
            vec3 antCol     = mix(antGround, antFrost, clamp(rockMask * 0.75 + smoothstep(14.0, 32.0, waterDist) * 0.45, 0.0, 1.0));
            terrainColor    = mix(terrainColor, antCol, antMask * 0.92);
          }

          // 7b. North-NW Asia · Mongolia Gobi & Central Asia (x in [-6400..-3100], z < -3600)
          float ukMask = (1.0 - smoothstep(-6250.0, -5850.0, vWorldPos.x)) * (1.0 - smoothstep(1150.0, 1550.0, vWorldPos.z));
          float gobiMask = smoothstep(-6600.0, -6100.0, vWorldPos.x) * (1.0 - smoothstep(-3300.0, -2900.0, vWorldPos.x)) * (1.0 - smoothstep(-3850.0, -3450.0, vWorldPos.z));
          if (gobiMask > 0.01) {
            vec3 gobiSand   = srgbToLin(vec3(0.675, 0.475, 0.305));
            vec3 gobiRed    = srgbToLin(vec3(0.565, 0.325, 0.215));
            vec3 gobiRock   = srgbToLin(vec3(0.485, 0.365, 0.265));
            vec3 gobiGround = mix(gobiRed, gobiSand, smoothstep(0.22, 0.78, macroPatch));
            vec3 gobiCol    = mix(gobiGround, gobiRock, rockMask);
            terrainColor    = mix(terrainColor, gobiCol, gobiMask * 0.92);
          }

          // 7c. Far West/NW Europe · UK Chalk, Spain & Hațeg (x < -5950, z < 1350): Bright coastal chalk cliffs & greensand
          if (ukMask > 0.01) {
            vec3 ukTurf     = srgbToLin(vec3(0.255, 0.395, 0.225));
            vec3 ukGreenSnd = srgbToLin(vec3(0.375, 0.445, 0.315));
            vec3 ukChalk    = srgbToLin(vec3(0.845, 0.855, 0.825));
            vec3 ukGround   = mix(ukGreenSnd, ukTurf, smoothstep(0.25, 0.78, macroPatch));
            vec3 ukCol      = mix(ukGround, ukChalk, clamp(rockMask * 1.15 + smoothstep(0.55, 0.88, paleoStrataWave) * 0.35, 0.0, 1.0));
            terrainColor    = mix(terrainColor, ukCol, ukMask * 0.94);
          }

          // 7d. Far NE / East North America · Laramidia, Oklahoma Bayou & Coahuila Marl (x > 4600, z < 2350)
          float naMask = smoothstep(4400.0, 4850.0, vWorldPos.x) * (1.0 - smoothstep(2150.0, 2550.0, vWorldPos.z));
          if (naMask > 0.01) {
            float bayouMask = smoothstep(-2200.0, -1400.0, vWorldPos.z) * (1.0 - smoothstep(-100.0, 500.0, vWorldPos.z));
            float coahMask  = smoothstep(400.0, 950.0, vWorldPos.z);
            vec3 larLoam    = srgbToLin(vec3(0.295, 0.385, 0.225));
            vec3 larBadland = srgbToLin(vec3(0.545, 0.455, 0.335));
            vec3 okBayou    = srgbToLin(vec3(0.225, 0.345, 0.215));
            vec3 coahMarl   = srgbToLin(vec3(0.615, 0.565, 0.435));
            vec3 naBase     = mix(larLoam, larBadland, smoothstep(0.32, 0.82, macroPatch));
            naBase          = mix(naBase, okBayou, bayouMask * 0.65);
            naBase          = mix(naBase, coahMarl, coahMask * 0.68);
            vec3 naRock     = mix(srgbToLin(vec3(0.495, 0.435, 0.355)), srgbToLin(vec3(0.645, 0.595, 0.475)), coahMask);
            vec3 naCol      = mix(naBase, naRock, rockMask);
            terrainColor    = mix(terrainColor, naCol, naMask * 0.90);
          }

          // 7e. East-Side Redstone Plateau & Canyon Island (center 4350, 1550, r=620)
          //     Warm tropical sand beaches, dark glistening SW coastal tidal mudflats,
          //     stratified red-sandstone & golden-ochre cliffs, and lush emerald Mesozoic jungle plateau
          float rpDist = length(vWorldPos.xz - vec2(4350.0, 1550.0));
          float rpMask = 1.0 - smoothstep(575.0, 740.0, rpDist);
          if (rpMask > 0.01) {
            float mudDist = length(vWorldPos.xz - vec2(4005.0, 1795.0));
            float mudMask = (1.0 - smoothstep(115.0, 215.0, mudDist)) * (1.0 - smoothstep(1.2, 3.2, waterDist));
            float rpBeachMask = (1.0 - smoothstep(1.6, 5.2, waterDist)) * (1.0 - mudMask);
            float strataBands = sin(vWorldPos.y * 1.45 + paleoStrataWave * 2.4) * 0.5 + 0.5;
            vec3 rpSand       = srgbToLin(vec3(0.845, 0.745, 0.535));
            vec3 rpMudflat    = srgbToLin(vec3(0.225, 0.205, 0.175));
            vec3 rpRedRock    = srgbToLin(vec3(0.685, 0.285, 0.145));
            vec3 rpOchreRock  = srgbToLin(vec3(0.815, 0.535, 0.235));
            vec3 rpJungleLoam = srgbToLin(vec3(0.185, 0.365, 0.175));
            vec3 rpJungleMoss = srgbToLin(vec3(0.265, 0.445, 0.205));
            vec3 rpStratCliff = mix(rpRedRock, rpOchreRock, smoothstep(0.25, 0.78, strataBands));
            vec3 rpBase       = mix(rpJungleLoam, rpJungleMoss, smoothstep(0.24, 0.80, macroPatch));
            float rpCliffW    = clamp(rockMask * 1.25 + smoothstep(0.18, 0.42, slope) * 0.85, 0.0, 1.0);
            vec3 rpCol        = mix(rpBase, rpStratCliff, rpCliffW);
            rpCol             = mix(rpCol, rpSand, rpBeachMask * 0.92);
            rpCol             = mix(rpCol, rpMudflat, mudMask * 0.94);
            terrainColor      = mix(terrainColor, rpCol, rpMask * 0.95);
          }

          // 7f. SE Offshore Obsidian Caldera Island (center 4950, 4450, r=880):
          //     Warm tropical emerald jungle loam, humid amber peat-swamp, golden-volcanic lagoon beaches,
          //     and steep dark basalt/obsidian volcanic caldera slopes (ZERO frost or grid artifacts!)
          float ocDist = length(vWorldPos.xz - vec2(4950.0, 4450.0));
          float ocMask = 1.0 - smoothstep(820.0, 1020.0, ocDist);
          if (ocMask > 0.01) {
            float ocSwampDist = length(vWorldPos.xz - vec2(5045.0, 4670.0));
            float ocSwampMask = (1.0 - smoothstep(140.0, 290.0, ocSwampDist)) * (1.0 - smoothstep(4.5, 11.0, waterDist));
            float ocBeachMask = (1.0 - smoothstep(1.4, 4.8, waterDist)) * (1.0 - ocSwampMask);
            vec3 ocJungleLoam = srgbToLin(vec3(0.145, 0.325, 0.145));
            vec3 ocFernMoss   = srgbToLin(vec3(0.235, 0.425, 0.175));
            vec3 ocVolcSoil   = srgbToLin(vec3(0.185, 0.215, 0.145));
            vec3 ocSwampPeat  = srgbToLin(vec3(0.195, 0.235, 0.135));
            vec3 ocSand       = srgbToLin(vec3(0.765, 0.675, 0.485));
            vec3 ocBasalt     = srgbToLin(vec3(0.125, 0.130, 0.150));
            vec3 ocObsidian   = srgbToLin(vec3(0.195, 0.190, 0.220));
            float ocPatch     = fbm(vWorldPos.xz * 0.035 + vec2(-4.2, 7.1));
            vec3 ocFloor      = mix(ocJungleLoam, ocFernMoss, smoothstep(0.24, 0.78, macroPatch));
            ocFloor           = mix(ocFloor, ocVolcSoil, smoothstep(0.55, 0.88, ocPatch) * 0.38);
            ocFloor           = mix(ocFloor, ocSwampPeat, ocSwampMask * 0.78);
            vec3 ocRockCol    = mix(ocBasalt, ocObsidian, smoothstep(0.28, 0.76, macroPatch));
            float ocCliffW    = clamp(rockMask * 1.15 + smoothstep(0.24, 0.48, slope) * 0.75, 0.0, 1.0);
            vec3 ocCol        = mix(ocFloor, ocRockCol, ocCliffW);
            ocCol             = mix(ocCol, ocSand, ocBeachMask * 0.90);
            terrainColor      = mix(terrainColor, ocCol, ocMask * 0.96);
          }
        }
        if (uSolomonFlag > 0.5) {
          float solUnd = sin(vWorldPos.x * 0.0022) * 95.0 + cos(vWorldPos.z * 0.0019) * 70.0;
          float ojMask = 1.0 - smoothstep(40.0, 200.0, vWorldPos.z + solUnd);
          float splitX = 120.0 + sin(vWorldPos.z * 0.0024) * 85.0;
          float makMask = (1.0 - ojMask) * smoothstep(splitX - 90.0, splitX + 90.0, vWorldPos.x);
          float morbMask = (1.0 - ojMask) * (1.0 - makMask);

          // 1. Ontong Java Plateau: Malaita siliceous mudstone & cream chert-limestone over flood basalt
          vec3 colMalaitaMud   = srgbToLin(vec3(0.245, 0.365, 0.380));
          vec3 colChertLime    = srgbToLin(vec3(0.680, 0.715, 0.675));
          vec3 colPlateauBase  = srgbToLin(vec3(0.155, 0.195, 0.245));
          vec3 ojCol = mix(colPlateauBase, colMalaitaMud, smoothstep(0.18, 0.75, macroPatch));
          ojCol = mix(ojCol, colChertLime, smoothstep(0.68, 0.92, paleoStrataWave) * (0.38 + rockMask * 0.45));

          // 2. South Solomon MORB: dark oceanic ridge pillow basalt + pale calcareous coccolith ooze
          vec3 colMorbBasalt   = srgbToLin(vec3(0.135, 0.165, 0.220));
          vec3 colCalcOoze     = srgbToLin(vec3(0.560, 0.640, 0.650));
          vec3 morbCol = mix(colMorbBasalt, colCalcOoze, smoothstep(0.32, 0.84, macroPatch) * (1.0 - rockMask * 0.65));

          // 3. Makira Terrane: mixed plume & MORB fine-grained tuffaceous volcanic ash beds & plankton bloom silt
          vec3 colMakiraTuff   = srgbToLin(vec3(0.325, 0.355, 0.405));
          vec3 colTuffAsh      = srgbToLin(vec3(0.495, 0.565, 0.545));
          vec3 makCol = mix(colMakiraTuff, colTuffAsh, smoothstep(0.25, 0.80, fbm(vWorldPos.xz * 0.045)));
          makCol = mix(makCol, colChertLime * 0.85, rockMask * 0.40);

          terrainColor = ojCol * ojMask + morbCol * morbMask + makCol * makMask;
        }
        // Soften foreground beach sand tiling with multi-scale wind-ripple drift + organic grain
        float beachSoftMask = (1.0 - smoothstep(1.0, 8.5, max(0.0, waterDist))) * (1.0 - smoothstep(0.10, 0.26, slope));
        float sandMacro = fbm(vWorldPos.xz * 0.085);
        float sandRipple = sin(vWorldPos.x * 0.72 + vWorldPos.z * 0.54 + sandMacro * 4.5) * 0.5 + 0.5;
        float detailStrength = mix(1.0, 0.36, beachSoftMask);
        terrainColor *= mix(1.0, mix(0.84, 1.15, pixelDetail), detailStrength);
        terrainColor *= mix(1.0, mix(0.95, 1.05, mix(sandMacro, sandRipple, 0.35)), beachSoftMask);

        // Rich multi-stage wet dark-sand shoreline gradient (swash zone -> damp tidal sand -> dry beach above high-tide)
        float shoreWetP = (waterDist < 2.6 && waterDist > -3.5)
          ? (1.0 - smoothstep(0.02, 2.6, max(0.0, waterDist))) * (1.0 - smoothstep(0.22, 0.50, slope))
          : 0.0;
        float swashDark = (waterDist < 0.85 && waterDist > -2.5)
          ? (1.0 - smoothstep(0.0, 0.85, max(0.0, waterDist))) * (1.0 - smoothstep(0.20, 0.45, slope))
          : 0.0;
        mudMask = clamp(shoreWetP * 0.78 + swashDark * 0.22, 0.0, 1.0);
        puddleMask = 0.0;
        totalWet = clamp(shoreWetP * 0.75 + swashDark * 0.35 + uWetness * 0.35, 0.0, 1.0);
        vec3 wetSandTint = mix(uMudCol * 0.76, terrainColor * 0.56, 0.42);
        terrainColor = mix(terrainColor, wetSandTint, shoreWetP * 0.62);
        terrainColor = mix(terrainColor, terrainColor * 0.68, swashDark * 0.45);
        ` : isPleistocene ? `
        // =========================================================================
        // PLEISTOCENE ICE AGE (~13,000-11,000 yrs BP) — WALLY'S BEACH / ST. MARY GLACIAL CORRIDOR
        // 1. Laurentide Glacier Face (North Rim): Fractured blue-white ice cliffs & deep blue crevasses
        // 2. Wally's Beach Meltwater Flats: Windswept pale silt, loess dunes & river gravel bars
        // 3. Mammoth Steppe Grasslands: Golden-ochre frost-dusted steppe & outwash gravel terraces
        // 4. Boreal Spruce & Kettle Ponds: Snow-blanketed moraine floor & mossy frozen pond margins
        // =========================================================================
        vec3 colGlacierWhite  = srgbToLin(vec3(0.895, 0.960, 0.992)); // crisp sunlit glacier snow
        vec3 colGlacierBlue   = srgbToLin(vec3(0.420, 0.745, 0.895)); // fractured glacial blue ice
        vec3 colCrevasseDeep  = srgbToLin(vec3(0.115, 0.365, 0.565)); // deep blue crevasse shadows
        vec3 colLoessSilt     = srgbToLin(vec3(0.735, 0.665, 0.545)); // Wally's Beach pale windblown loess
        vec3 colRiverGravel   = srgbToLin(vec3(0.515, 0.525, 0.530)); // glacial outwash cobble grey
        vec3 colSteppeGold    = srgbToLin(vec3(0.745, 0.605, 0.345)); // golden-ochre Mammoth Steppe
        vec3 colSteppeDry     = srgbToLin(vec3(0.565, 0.455, 0.275)); // cured winter steppe sage
        vec3 colBorealFloor   = srgbToLin(vec3(0.295, 0.365, 0.285)); // cool boreal moss & spruce needles
        vec3 colFrostSnow     = srgbToLin(vec3(0.865, 0.922, 0.958)); // wind-drifted snow blanket
        vec3 colGraniteCliff  = srgbToLin(vec3(0.435, 0.465, 0.505)); // cold foothills moraine rock

        // Laurentide North Rim Glacier Front (matches getLaurentideFrontZ)
        float frontWave = (fbm(vec2(vWorldPos.x * 0.0012 + 2.4, 1.7)) - 0.5) * 230.0;
        float frontZ = -760.0 + frontWave;
        float glacierMask = clamp(max(1.0 - smoothstep(frontZ - 85.0, frontZ + 75.0, vWorldPos.z), smoothstep(94.0, 118.0, waterDist)), 0.0, 1.0);
        float borealMask = smoothstep(260.0, 620.0, vWorldPos.x) * (1.0 - glacierMask);
        float flatsMask = (1.0 - smoothstep(6.0, 26.0, waterDist)) * (1.0 - glacierMask);

        // Sweeping golden-ochre Mammoth Steppe flat ground
        vec3 steppeGround = mix(colSteppeDry, colSteppeGold, smoothstep(0.24, 0.78, macroPatch));
        steppeGround = mix(steppeGround, colRiverGravel, smoothstep(0.55, 0.88, turfCell) * 0.34);
        steppeGround *= mix(0.84, 1.15, pebbleCell);

        // Boreal Spruce moraine floor (cool moss + snow drifts)
        vec3 borealGround = mix(colBorealFloor, colFrostSnow, smoothstep(0.32, 0.72, macroPatch) * 0.72 + 0.16);
        borealGround *= mix(0.86, 1.12, speckCell);

        // Wally's Beach Meltwater Flats (pale loess dunes + glacial gravel + damp silt)
        vec3 flatsGround = mix(colLoessSilt, colRiverGravel, smoothstep(0.42, 0.82, speckCell) * 0.48);
        flatsGround *= mix(0.85, 1.14, pebbleCell);

        vec3 flatIceGround = mix(steppeGround, borealGround, borealMask);
        flatIceGround = mix(flatIceGround, flatsGround, flatsMask);

        // Frost dusting across Mammoth Steppe & Boreal hills (intensifies dynamically during blizzards!)
        float baseSnow = clamp(0.18 + uSnowCoverage * 0.78 + uFrostAmount * 0.25 + borealMask * 0.22, 0.0, 0.96);
        float snowNoise = fbm(vWorldPos.xz * 0.045 + vec2(3.1, -6.2)) * 0.65 + speckCell * 0.35;
        float snowPatch = smoothstep(1.0 - baseSnow, 1.0 - baseSnow * 0.45 + 0.15, snowNoise) * (1.0 - smoothstep(0.18, 0.38, slope));
        flatIceGround = mix(flatIceGround, colFrostSnow, clamp(snowPatch * (1.0 - flatsMask * 0.42), 0.0, 0.92));

        // Fractured Blue-White Laurentide Glacier Cliff & Crevasse Shader
        float iceFracture = abs(fbm(vWorldPos.xz * 0.022 + vec2(elev * 0.04, -elev * 0.025)) - 0.5) * 2.0;
        float crevasseSeam = 1.0 - smoothstep(0.02, 0.16, iceFracture);
        float iceStrata = sin(strataStep * 0.85 + vWorldPos.x * 0.03) * 0.5 + 0.5;
        vec3 glacierCliff = mix(colGlacierBlue, colGlacierWhite, smoothstep(0.28, 0.82, iceStrata) * 0.65);
        glacierCliff = mix(glacierCliff, colCrevasseDeep, crevasseSeam * 0.82);
        vec3 glacierTop = mix(colGlacierWhite, colGlacierBlue * 1.18, crevasseSeam * 0.55);

        vec3 coldRock = mix(colGraniteCliff, colRiverGravel * 0.78, smoothstep(-0.3, 0.7, b1));
        coldRock = mix(coldRock, colFrostSnow, smoothstep(0.68, 0.92, speckCell) * (1.0 - smoothstep(0.32, 0.58, slope)) * 0.55);
        vec3 iceRock = mix(coldRock, glacierCliff, glacierMask);

        float screeMacro = fbm(vWorldPos.xz * 0.055 + vec2(elev * 0.045, -elev * 0.032));
        float screeMed   = vnoise(vWorldPos.xz * 0.26 + vec2(11.3, -7.9));
        float brokenSlope = slope + (screeMacro - 0.5) * 0.11 + (screeMed - 0.5) * 0.06;
        screeZone = smoothstep(0.19, 0.26, brokenSlope) * (1.0 - smoothstep(0.30, 0.36, brokenSlope));
        rockMask = smoothstep(0.26, 0.31, brokenSlope);

        vec3 nonGlacierCol = mix(flatIceGround, iceRock, rockMask);
        vec3 glacierSurfaceCol = mix(glacierTop, glacierCliff, smoothstep(0.12, 0.34, slope));
        terrainColor = mix(nonGlacierCol, glacierSurfaceCol, glacierMask);
        terrainColor *= mix(0.84, 1.16, pixelDetail);

        // Damp glacial silt strictly hugging Wally's Beach meltwater riverbanks
        float riverMudBand = (waterDist < 3.4 && waterDist > -2.5)
          ? (1.0 - smoothstep(0.25, 3.4, max(0.0, waterDist))) * (1.0 - smoothstep(0.14, 0.34, slope)) * (1.0 - glacierMask)
          : 0.0;
        mudMask = riverMudBand * 0.85;
        puddleMask = 0.0;
        totalWet = riverMudBand * 0.78;
        vec3 wetLoess = srgbToLin(vec3(0.425, 0.385, 0.325));
        terrainColor = mix(terrainColor, wetLoess, mudMask * 0.72);
        ` : isPermian ? `
        // =========================================================================
        // 7 UTAH PERMIAN-TRIASSIC FORMATIONS (305 Ma Honaker -> 245 Ma Moenkopi)
        // waterDist = elevationASL - 1540.0m
        //   <6m S Gorge / <-4m : Honaker Trail Blue-Grey Crinoid & Coral Limestone (~305 Ma)
        //   0..14m   (1540-1554m): Halgaito Dark Maroon Shale & Salt Mudflats (~295 Ma)
        //   14..55m  (1554-1595m): Cedar Mesa Salmon/Cream Cross-Bedded Dunes (~280 Ma)
        //   55..108m (1595-1648m): Organ Rock Bright Vermilion Cliffs (~274 Ma)
        //   108..162m(1648-1702m): Kaibab / White Rim Bleached Limestone Shelf (~270 Ma)
        //   162..202m NW         : 252 Ma Dark Ash-Grey Pyrite Cliff Contact
        //   202m+ Far NW         : Moenkopi Triassic Crimson Tidal Ripple-Rock (~245 Ma)
        // =========================================================================
        vec3 pHonakerBlue   = srgbToLin(vec3(0.286, 0.345, 0.400)); // #495866 deep blue-grey limestone
        vec3 pHonakerLight  = srgbToLin(vec3(0.490, 0.541, 0.580)); // #7d8a94 pale crinoid chert bands
        vec3 pHalgaitoShale = srgbToLin(vec3(0.415, 0.135, 0.112)); // #6a221c dark maroon shale
        vec3 pHalgaitoMud   = srgbToLin(vec3(0.515, 0.215, 0.165)); // weathered maroon mudflat
        vec3 pCedarBuff     = srgbToLin(vec3(0.885, 0.710, 0.515)); // #e2b583 pale-buff cross-bed
        vec3 pCedarSalmon   = srgbToLin(vec3(0.835, 0.495, 0.345)); // #d57e58 salmon dune sandstone
        vec3 pCedarCream    = srgbToLin(vec3(0.925, 0.845, 0.705)); // #ecd7b4 cream sandstone lamina
        vec3 pOrganVermil   = srgbToLin(vec3(0.790, 0.268, 0.148)); // #c94426 bright vermilion Organ Rock
        vec3 pOrganCrimson  = srgbToLin(vec3(0.640, 0.195, 0.125)); // #a33220 deep Organ Rock siltstone
        vec3 pWhiteRimBase  = srgbToLin(vec3(0.915, 0.892, 0.835)); // #e9e3d5 bleached Kaibab limestone
        vec3 pWhiteRimChert = srgbToLin(vec3(0.780, 0.755, 0.695)); // pale chert & fossil limestone
        vec3 pAshCliff      = srgbToLin(vec3(0.220, 0.232, 0.262)); // #383b43 dark anoxic ash-grey mudstone
        vec3 pAshSlate      = srgbToLin(vec3(0.145, 0.152, 0.175)); // #25272d Great Dying boundary shale
        vec3 pPyriteGold    = srgbToLin(vec3(0.845, 0.695, 0.275)); // #d7b146 brass-gold pyrite flecks
        vec3 pMoenkopiRed   = srgbToLin(vec3(0.659, 0.196, 0.149)); // #a83226 crimson tidal ripple-rock
        vec3 pMoenkopiBuff  = srgbToLin(vec3(0.788, 0.310, 0.231)); // #c94f3b terracotta ripple crests
        vec3 pSaltCrust     = srgbToLin(vec3(0.885, 0.842, 0.775)); // evaporite salt-crusted wash

        // Geological horizon weights
        float strataH = waterDist + fbm(vWorldPos.xz * 0.014) * 2.2;
        float southGorgeX = smoothstep(-640.0, -480.0, vWorldPos.x) * (1.0 - smoothstep(220.0, 380.0, vWorldPos.x));
        float southGorgeZ = smoothstep(920.0, 1080.0, vWorldPos.z);
        float wHonaker = max(1.0 - smoothstep(-6.0, -2.5, strataH), southGorgeX * southGorgeZ * (1.0 - smoothstep(4.5, 9.0, strataH)));

        float wCedar  = smoothstep(11.5, 16.5, strataH) * (1.0 - smoothstep(52.0, 58.0, strataH));
        float wOrgan  = smoothstep(52.0, 58.0, strataH) * (1.0 - smoothstep(104.5, 111.5, strataH));
        float wWhite  = smoothstep(104.5, 111.5, strataH);

        // NW Boundary Escarpment: 252 Ma boundary (162..202m) -> 245 Ma Moenkopi (202m+ Far NW)
        float nwMaskX = 1.0 - smoothstep(-620.0, -500.0, vWorldPos.x);
        float nwMaskZ = 1.0 - smoothstep(-820.0, -680.0, vWorldPos.z);
        float nwBoundaryZone = nwMaskX * nwMaskZ * smoothstep(158.0, 166.0, strataH);
        float farNwX = 1.0 - smoothstep(-1320.0, -1160.0, vWorldPos.x);
        float farNwZ = 1.0 - smoothstep(-1280.0, -1120.0, vWorldPos.z);
        float moenkopiMask = farNwX * farNwZ * smoothstep(198.0, 206.0, strataH);

        // Pangaean Siltstone Bayou & Ash-Spring Tarns (~260 Ma) centered at (-420, -820)
        vec2 bayouDelta = vWorldPos.xz - vec2(-420.0, -820.0);
        vec2 bayouRot = vec2(bayouDelta.x * 0.788 - bayouDelta.y * 0.616, bayouDelta.x * 0.616 + bayouDelta.y * 0.788);
        float bayouWarp = sin(vWorldPos.x * 0.013 + vWorldPos.z * 0.009) * 0.11 + cos(vWorldPos.x * 0.008 - vWorldPos.z * 0.015) * 0.09;
        float bayouRad = length(vec2(bayouRot.x / 235.0, bayouRot.y / 185.0)) + bayouWarp;
        float bayouMask = (1.0 - smoothstep(0.68, 1.18, bayouRad)) * (1.0 - smoothstep(116.0, 128.0, strataH)) * (1.0 - nwBoundaryZone);

        // Cross-bedded dune laminations & sedimentary bedding bands
        float crossDip = sin(vWorldPos.x * 0.18 + vWorldPos.z * 0.12 + elev * 1.45) * 0.5 + 0.5;
        float pBand1 = sin(strataStep * 0.55);
        float pBand2 = sin(strataStep * 1.42 + 0.9);

        // 0. Honaker Trail Blue-Grey Crinoid Limestone
        vec3 honakerRock = mix(pHonakerBlue, pHonakerLight, smoothstep(-0.1, 0.75, pBand2) * 0.72);
        vec3 honakerFlat = mix(pHonakerBlue * 1.04, pHonakerLight * 0.92, smoothstep(0.32, 0.80, pebbleCell));

        // 1. Halgaito Maroon Shale rock & flat mudflat palette
        vec3 halgaitoRock = mix(pHalgaitoShale, pHalgaitoMud, smoothstep(-0.3, 0.6, pBand1));
        vec3 halgaitoFlat = mix(pHalgaitoMud * 1.06, pHalgaitoShale * 1.12, smoothstep(0.25, 0.78, macroPatch));

        // 2. Cedar Mesa Salmon/Cream Cross-Bedded Dune Sandstone
        vec3 cedarRock = mix(pCedarSalmon, pCedarBuff, smoothstep(-0.2, 0.6, pBand1));
        cedarRock = mix(cedarRock, pCedarCream, smoothstep(0.3, 0.85, crossDip) * 0.62);
        vec3 cedarFlat = mix(pCedarBuff * 0.94, pCedarSalmon * 0.96, smoothstep(0.25, 0.78, macroPatch));
        cedarFlat = mix(cedarFlat, pCedarCream * 0.95, smoothstep(0.55, 0.88, crossDip) * 0.32);

        // 3. Organ Rock Bright Vermilion Siltstone
        vec3 organRock = mix(pOrganVermil, pOrganCrimson, smoothstep(-0.35, 0.65, pBand2));
        organRock = mix(organRock, pCedarBuff * 0.92, smoothstep(0.75, 0.95, pBand1) * 0.35);
        vec3 organFlat = mix(pOrganVermil * 0.88, pOrganCrimson * 0.95, smoothstep(0.28, 0.75, macroPatch));

        // 4. Kaibab / White Rim Bleached Sea-Shelf Limestone
        vec3 whiteRock = mix(pWhiteRimBase, pWhiteRimChert, smoothstep(-0.25, 0.65, pBand2) * 0.75);
        vec3 whiteFlat = mix(pWhiteRimBase * 0.96, pWhiteRimChert * 0.92, smoothstep(0.32, 0.82, speckCell));

        // 5. 252 Ma Dark Ash-Grey Boundary Cliff Break + 6. Moenkopi Crimson Tidal Ripple-Rock
        float pyriteSpeck = hash21(floor(vWorldPos.xz * 3.8) + floor(elev * 3.2) * 17.3);
        float cliffBreakOnly = smoothstep(0.22, 0.35, slope);
        float boundaryContact = nwBoundaryZone * (1.0 - moenkopiMask);
        float pyriteMask = smoothstep(0.915, 0.965, pyriteSpeck) * boundaryContact * cliffBreakOnly;
        vec3 ashRock = mix(pAshCliff, pAshSlate, smoothstep(-0.3, 0.7, pBand2));
        ashRock = mix(ashRock, pPyriteGold, pyriteMask * 0.90);
        // Flat benches at 252 Ma use weathered drab olive-tan siltstone (never loud circular rings)
        vec3 ashFlat = mix(pWhiteRimChert * 0.82, pAshCliff * 1.15, smoothstep(0.38, 0.82, macroPatch) * 0.55);

        float tidalRipple = sin(vWorldPos.x * 1.65 + vWorldPos.z * 1.25 + fbm(vWorldPos.xz * 0.25) * 2.4) * 0.5 + 0.5;
        vec3 moenkopiRock = mix(pMoenkopiRed, pMoenkopiBuff, smoothstep(0.25, 0.80, tidalRipple) * 0.78);
        vec3 moenkopiFlat = mix(pMoenkopiRed * 0.90, pMoenkopiBuff * 0.92, smoothstep(0.25, 0.85, tidalRipple) * 0.68);

        // Pangaean Bayou dark olive-charcoal siltstone mudflats & mossy terraced creek banks
        vec3 pBayouCharcoal = srgbToLin(vec3(0.165, 0.192, 0.155)); // #2a3127 wet charcoal siltstone
        vec3 pBayouOlive    = srgbToLin(vec3(0.245, 0.285, 0.205)); // #3f4934 dark olive-silt mudflat
        vec3 pBayouMoss     = srgbToLin(vec3(0.315, 0.420, 0.215)); // #506b37 lush mossy creek bank
        vec3 bayouRock = mix(pBayouCharcoal, pBayouOlive, smoothstep(-0.3, 0.65, pBand2));
        vec3 bayouFlat = mix(pBayouOlive, pBayouCharcoal, smoothstep(0.24, 0.78, macroPatch));
        // Terraced mossy banks & dark wet tarn shoreline rims around the 3 ash-spring tarns
        float tarnBankElev = abs(strataH - 92.0);
        float bayouMossPatch = smoothstep(0.34, 0.74, fbm(vWorldPos.xz * 0.045 + vec2(4.2, -8.1))) * (1.0 - smoothstep(1.5, 8.5, tarnBankElev));
        float wetTarnRim = 1.0 - smoothstep(0.0, 2.8, max(0.0, strataH - 90.2));
        bayouFlat = mix(bayouFlat, pBayouMoss, bayouMossPatch * 0.62);
        bayouFlat = mix(bayouFlat, pBayouCharcoal * 0.68, wetTarnRim * 0.65);

        // Composite the 8 strata horizons seamlessly
        vec3 permianRock = mix(halgaitoRock, honakerRock, wHonaker);
        permianRock = mix(permianRock, cedarRock, wCedar);
        permianRock = mix(permianRock, organRock, wOrgan);
        permianRock = mix(permianRock, whiteRock, wWhite);
        permianRock = mix(permianRock, bayouRock, bayouMask);
        permianRock = mix(permianRock, ashRock, boundaryContact);
        permianRock = mix(permianRock, moenkopiRock, moenkopiMask);
        permianRock *= mix(1.0, 0.64, beddingSeam * 0.68);

        vec3 permFlat = mix(halgaitoFlat, honakerFlat, wHonaker);
        permFlat = mix(permFlat, cedarFlat, wCedar);
        permFlat = mix(permFlat, organFlat, wOrgan);
        permFlat = mix(permFlat, whiteFlat, wWhite);
        permFlat = mix(permFlat, bayouFlat, bayouMask);
        permFlat = mix(permFlat, ashFlat, boundaryContact);
        permFlat = mix(permFlat, moenkopiFlat, moenkopiMask);
        permFlat *= mix(0.86, 1.13, smoothstep(0.10, 0.90, pebbleCell));

        // Sun-baked polygonal mud-crack fractures on low Halgaito mudflats & dry washes
        vec2 crackGrid = vWorldPos.xz * 1.65;
        vec2 ci = floor(crackGrid);
        vec2 cf = fract(crackGrid);
        float minEdge = 1.0;
        for (int cy = -1; cy <= 1; cy++) {
          for (int cx = -1; cx <= 1; cx++) {
            vec2 nb = vec2(float(cx), float(cy));
            vec2 pt = vec2(hash21(ci + nb), hash21(ci + nb + vec2(37.2, 19.8)));
            float d = length(nb + pt - cf);
            minEdge = min(minEdge, d);
          }
        }
        float mudCrackLine = 1.0 - smoothstep(0.0, 0.09, abs(minEdge - 0.48));
        float mudflatMask = (1.0 - smoothstep(1.2, 7.2, max(0.0, waterDist))) * (1.0 - smoothstep(0.08, 0.22, slope)) * (1.0 - wHonaker);
        permFlat = mix(permFlat, pHalgaitoShale * 0.74, mudCrackLine * mudflatMask * 0.75);

        // Salt-crusted evaporite white-cream streaks in dry washes & shallow flat margins
        float saltNoise = fbm(vWorldPos.xz * 0.28 + vec2(9.1, -3.7));
        float dryWashBand = smoothstep(0.08, 0.28, waterDist) * (1.0 - smoothstep(0.55, 1.45, waterDist));
        float saltMask = dryWashBand * smoothstep(0.42, 0.76, saltNoise) * (1.0 - smoothstep(0.06, 0.18, slope));
        permFlat = mix(permFlat, pSaltCrust, saltMask * (1.0 - uWetness * 0.75) * 0.76);

        // Narrow damp riparian silt & mossy algal mat strictly hugging perennial river/oasis edge
        float edgeMoss = (1.0 - smoothstep(0.25, 2.2, max(0.0, waterDist))) * (1.0 - smoothstep(0.12, 0.26, slope));
        permFlat = mix(permFlat, srgbToLin(vec3(0.32, 0.31, 0.18)), edgeMoss * smoothstep(0.45, 0.78, speckCell) * 0.45);

        float screeMacro = fbm(vWorldPos.xz * 0.055 + vec2(elev * 0.045, -elev * 0.032));
        float screeMed   = vnoise(vWorldPos.xz * 0.26 + vec2(11.3, -7.9));
        float screeNoise = (screeMacro - 0.5) * 0.13 + (screeMed - 0.5) * 0.065 + (screeBlock - 0.5) * 0.045;
        float brokenSlope = slope + screeNoise;
        screeZone = smoothstep(0.195, 0.255, brokenSlope) * (1.0 - smoothstep(0.295, 0.345, brokenSlope));
        float screeClump = smoothstep(0.36, 0.62, screeMed * 0.55 + screeBlock * 0.45);
        vec3 colPermTalus = mix(permianRock * 0.90, permFlat * 0.92, smoothstep(0.32, 0.78, screeBlock));
        colPermTalus *= mix(0.84, 1.16, pebbleCell);
        vec3 screeBrokenGround = mix(permFlat, colPermTalus, screeZone * screeClump * 0.88);

        rockMask = smoothstep(0.265, 0.302, brokenSlope);
        terrainColor = mix(screeBrokenGround, permianRock, rockMask);
        terrainColor *= mix(0.78, 1.18, pixelDetail);

        float riverMudBand = (waterDist < 3.6 && waterDist > -3.0)
          ? (1.0 - smoothstep(0.2, 3.6, max(0.0, waterDist))) * (1.0 - smoothstep(0.14, 0.34, slope))
          : 0.0;
        float flatSoilMask = (1.0 - rockMask) * (1.0 - smoothstep(0.10, 0.30, slope));
        float localMoisture = clamp(max(uGroundMoisture * flatSoilMask, riverMudBand * 0.92), 0.0, 1.0);
        mudMask = smoothstep(0.35, 0.78, localMoisture) * flatSoilMask;

        float puddleNoise = fbm(vWorldPos.xz * 0.19 + vec2(4.2, -9.1));
        puddleMask = smoothstep(0.56 - localMoisture * 0.22, 0.72 - localMoisture * 0.14, puddleNoise)
          * smoothstep(0.38, 0.75, localMoisture)
          * (1.0 - smoothstep(0.04, 0.15, slope))
          * (1.0 - rockMask);

        totalWet = clamp(max(riverMudBand, max(uWetness * 0.55, localMoisture)), 0.0, 1.0);
        vec3 wetRedMudTint = srgbToLin(vec3(0.325, 0.135, 0.095));
        terrainColor = mix(terrainColor, terrainColor * vec3(0.45, 0.28, 0.22), totalWet * 0.62);
        terrainColor = mix(terrainColor, wetRedMudTint, mudMask * 0.70);

        vec3 toCameraDir = normalize(cameraPosition - vWorldPos);
        float puddleFresnel = pow(1.0 - clamp(dot(vec3(0.0, 1.0, 0.0), toCameraDir), 0.0, 1.0), 3.0) * 0.22;
        vec3 puddleSkyTint = srgbToLin(mix(vec3(0.42, 0.36, 0.32), vec3(0.70, 0.66, 0.64), clamp(uLightningFlash, 0.0, 1.0)));
        terrainColor = mix(terrainColor, mix(wetRedMudTint * 0.65, puddleSkyTint, puddleFresnel), puddleMask * 0.45);
        ` : `
        // =========================================================================
        // 7 ALBERTA FORMATIONS (~115 Ma Clearwater -> 66-64 Ma K-Pg / Paleocene)
        // =========================================================================
        float strataH = waterDist + fbm(vWorldPos.xz * 0.014) * 1.8;

        // Bold Horseshoe Canyon peat/coal seams, grey-green bentonitic shale, ironstone bands & Tolman alluvial loam (alberta_hcfPalette)
        float horseshoeBand = smoothstep(54.0, 62.0, strataH);
        float horseCoalBand = smoothstep(0.68, 0.90, sin(strataStep * 0.95 + 0.35)) +
                              smoothstep(0.76, 0.95, sin(strataStep * 2.15 - 0.8)) * 0.75;
        vec3 colHcfShale     = srgbToLin(vec3(0.486, 0.506, 0.459)); // #7C8175 Bentonitic Grey-Green Shale
        vec3 colHcfIron      = srgbToLin(vec3(0.482, 0.294, 0.204)); // #7B4B34 Ironstone Concretion Band
        vec3 colHcfCoal      = srgbToLin(vec3(0.118, 0.118, 0.125)); // #1E1E20 Sub-Bituminous Coal Seam
        vec3 colHcfPeat      = srgbToLin(vec3(0.173, 0.161, 0.141)); // #2C2924 Coal-Swamp Peat/Mire
        vec3 colHcfTolman    = srgbToLin(vec3(0.561, 0.490, 0.384)); // #8F7D62 Tolman Dry Alluvial Loam
        vec3 horseRock = mix(colHcfShale, colHcfIron, smoothstep(0.22, 0.78, b2) * 0.65);
        horseRock = mix(horseRock, colHcfCoal, clamp(horseCoalBand, 0.0, 0.96));
        rockCol = mix(rockCol, horseRock, horseshoeBand);

        // Clearwater Tar-Sand Gorge (~115 Ma · Far North z < -1180, -460 < x < 780): Dark Bitumen Sandstone
        float clearZ = 1.0 - smoothstep(-1280.0, -1140.0, vWorldPos.z);
        float clearX = smoothstep(-500.0, -340.0, vWorldPos.x) * (1.0 - smoothstep(660.0, 820.0, vWorldPos.x));
        float clearwaterMask = clearZ * clearX;
        vec3 colBitumenDark  = srgbToLin(vec3(0.145, 0.137, 0.129)); // #252321 rich oil-sand bitumen
        vec3 colBitumenSand  = srgbToLin(vec3(0.325, 0.295, 0.255)); // weathered tar-sandstone
        vec3 colBorealTurf   = srgbToLin(vec3(0.235, 0.290, 0.185)); // cool boreal moss & conifer floor
        vec3 clearwaterRock  = mix(colBitumenSand, colBitumenDark, smoothstep(0.20, 0.82, sin(strataStep * 1.15) * 0.5 + 0.5));
        rockCol = mix(rockCol, clearwaterRock, clearwaterMask * 0.92);

        // Milk River Hoodoo Badlands (~83 Ma · Far SW x < -760, z > 660): Warm Golden Sandstone
        float milkX = 1.0 - smoothstep(-880.0, -720.0, vWorldPos.x);
        float milkZ = smoothstep(620.0, 780.0, vWorldPos.z);
        float milkRiverMask = milkX * milkZ;
        vec3 colMilkGold = srgbToLin(vec3(0.831, 0.608, 0.290)); // #d49b4a warm golden hoodoo sandstone
        vec3 colMilkBuff = srgbToLin(vec3(0.905, 0.745, 0.445));
        vec3 milkRock = mix(colMilkGold, colMilkBuff, smoothstep(-0.2, 0.7, b1) * 0.72);
        rockCol = mix(rockCol, milkRock, milkRiverMask * 0.85);

        // Organic SE Bearpaw Marine Seaway: curvilinear bay + barrier spits + dark-slate shale headlands
        vec2 bpDelta = vWorldPos.xz - vec2(1660.0, 1540.0);
        float bpR = length(vec2(bpDelta.x * 0.92, bpDelta.y * 0.98));
        float bpAng = atan(bpDelta.y, bpDelta.x);
        float bpHeadland = sin(bpAng * 5.0 + 0.7) * 125.0 + cos(bpAng * 9.0 - 1.3) * 58.0
                         + sin(vWorldPos.x * 0.0044 - vWorldPos.z * 0.0039) * 78.0
                         + cos(vWorldPos.x * 0.0092 + vWorldPos.z * 0.0081) * 34.0;
        float bpSigned = (790.0 + bpHeadland) - bpR;
        float bearpawMask = smoothstep(-290.0, 45.0, bpSigned) * (1.0 - smoothstep(54.0, 66.0, strataH));
        float bpSpitMask = exp(-pow((bpSigned - 68.0) / 30.0, 2.0)) * max(0.0, sin(bpAng * 2.0 + 0.65));

        vec3 colBearpawSlate = srgbToLin(vec3(0.173, 0.196, 0.231)); // #2c323b dark slate shale
        vec3 colBearpawGrey  = srgbToLin(vec3(0.275, 0.305, 0.345)); // weathered bentonite shale
        vec3 colBentoniteCream = srgbToLin(vec3(0.710, 0.695, 0.647));
        vec3 bearpawRock = mix(colBearpawSlate, colBearpawGrey, smoothstep(-0.3, 0.65, b1));
        bearpawRock = mix(bearpawRock, colBentoniteCream, smoothstep(0.86, 0.96, sin(strataStep * 1.85)) * 0.55);
        rockCol = mix(rockCol, bearpawRock, bearpawMask);

        // NW Scollard & 66 Ma K-Pg Rim + 64 Ma Paleocene Bench (alberta_kpgPalette)
        float nwKpgX = 1.0 - smoothstep(-680.0, -560.0, vWorldPos.x);
        float nwKpgZ = 1.0 - smoothstep(-620.0, -520.0, vWorldPos.z);
        float nwKpgRim = nwKpgX * nwKpgZ * smoothstep(126.0, 132.0, strataH);
        float steepCliffOnly = smoothstep(0.24, 0.36, slope);

        float kpgAshWall = nwKpgRim * smoothstep(132.0, 135.0, strataH) * (1.0 - smoothstep(139.2, 140.2, strataH));
        float iridiumCliffLine = nwKpgRim * steepCliffOnly * smoothstep(139.0, 139.6, strataH) * (1.0 - smoothstep(140.4, 141.1, strataH));
        float paleocenePlateau = nwKpgRim * smoothstep(139.5, 142.0, strataH);

        vec3 colKpgEjecta    = srgbToLin(vec3(0.831, 0.608, 0.416)); // #D49B6A Ejecta Kaolinite Claystone
        vec3 colIridiumSeam  = srgbToLin(vec3(0.137, 0.125, 0.118)); // #23201E Fireball Soot/Iridium Layer
        vec3 colArdleyCoal   = srgbToLin(vec3(0.106, 0.106, 0.114)); // #1B1B1D Ardley/Nevis Coal Seam
        vec3 colFernSpike    = srgbToLin(vec3(0.353, 0.451, 0.212)); // #5A7336 Post-Impact Fern Spike

        vec3 kpgRustCliff = mix(colIridiumSeam, colKpgEjecta, smoothstep(0.35, 0.85, pebbleCell) * 0.42);
        rockCol = mix(rockCol, colKpgEjecta, kpgAshWall * 0.82);
        rockCol = mix(rockCol, colArdleyCoal, paleocenePlateau * 0.72);
        rockCol = mix(rockCol, kpgRustCliff, iridiumCliffLine * 0.94);

        // Dinosaur Park muddy floodplains (#5E5644) & point-bar sandbars (#B6A17E) — ZERO turf lawn!
        vec3 colDinosaurFlat = srgbToLin(vec3(0.369, 0.337, 0.267)); // #5E5644 muddy floodplain silt
        vec3 colPrairieEarth = srgbToLin(vec3(0.541, 0.514, 0.455)); // #8A8374 weathered slope siltstone
        vec3 colWarmGravel   = srgbToLin(vec3(0.714, 0.631, 0.494)); // #B6A17E point-bar sandbar
        vec3 colPrairieMoss  = srgbToLin(vec3(0.325, 0.365, 0.195)); // mossy cushion / litter
        vec3 colDarkPebble   = srgbToLin(vec3(0.305, 0.265, 0.210));

        float mossPatch  = fbm(vWorldPos.xz * 0.095 + vec2(17.3, -11.4));
        float fineGravel = hash21(floor(vWorldPos.xz * 6.5) + 41.2);

        vec3 uplandSoil = mix(colDinosaurFlat, colHcfTolman, horseshoeBand * 0.65);
        uplandSoil = mix(uplandSoil, colWarmGravel, smoothstep(0.52, 0.86, turfCell) * 0.45);
        uplandSoil = mix(uplandSoil, colPrairieMoss, smoothstep(0.50, 0.78, mossPatch) * 0.48);
        uplandSoil = mix(uplandSoil, colHcfPeat, horseshoeBand * smoothstep(0.45, 0.85, macroPatch) * 0.58);
        uplandSoil = mix(uplandSoil, colDarkPebble, smoothstep(0.84, 0.96, fineGravel) * 0.45);
        uplandSoil *= mix(0.82, 1.14, smoothstep(0.10, 0.90, pebbleCell));

        // Lower Red Deer River valley silty fern/horsetail flats & point-bar sandbars
        vec3 valleyMeadow = mix(colDinosaurFlat, colPrairieMoss, macroPatch * 0.68);
        valleyMeadow = mix(valleyMeadow, colPrairieEarth, smoothstep(0.58, 0.86, mossPatch) * 0.30);
        valleyMeadow *= mix(0.84, 1.14, speckCell);
        vec3 riverSandbar = mix(colWarmGravel, srgbToLin(vec3(0.36, 0.31, 0.24)), pebbleCell * 0.55);

        // Oldman Delta golden-ochre gravel bars & braided flats (< 684.6m ASL)
        vec3 oldmanGravelBar = mix(colWarmGravel, srgbToLin(vec3(0.555, 0.415, 0.225)), pebbleCell * 0.55);
        float oldmanBarMask = (1.0 - smoothstep(1.5, 4.8, max(0.0, waterDist))) * (1.0 - bearpawMask);
        riverSandbar = mix(riverSandbar, oldmanGravelBar, oldmanBarMask * 0.65);

        float screeMacro = fbm(vWorldPos.xz * 0.055 + vec2(elev * 0.045, -elev * 0.032));
        float screeMed   = vnoise(vWorldPos.xz * 0.26 + vec2(11.3, -7.9));
        float screeNoise = (screeMacro - 0.5) * 0.13 + (screeMed - 0.5) * 0.065 + (screeBlock - 0.5) * 0.045;

        float valleyElevWarp = (screeMacro - 0.5) * 24.0 + (screeMed - 0.5) * 9.0 + (turfCell - 0.5) * 5.0;
        float valleyBlend = smoothstep(-40.0, -76.0, elev + valleyElevWarp);
        vec3 flatGround = mix(uplandSoil, valleyMeadow, valleyBlend);
        flatGround = mix(riverSandbar, flatGround, smoothstep(0.8, 7.5, waterDist));

        // Clearwater boreal moss & tar-stained flat soil
        vec3 clearwaterFlat = mix(colBorealTurf, colBitumenSand * 0.95, smoothstep(0.50, 0.88, speckCell) * 0.45);
        flatGround = mix(flatGround, clearwaterFlat, clearwaterMask * 0.78);

        // Milk River golden dry pediment ground
        vec3 milkFlat = mix(colMilkGold * 0.76, uplandSoil * vec3(1.12, 1.02, 0.86), smoothstep(0.32, 0.78, macroPatch));
        flatGround = mix(flatGround, milkFlat, milkRiverMask * 0.72);

        // Bearpaw coastal shale shingle beach + golden barrier spit sandbar
        vec3 bearpawShoreFlat = mix(colBearpawSlate * 1.15, colBearpawGrey * 0.92, smoothstep(0.25, 0.80, pebbleCell));
        vec3 colSpitSand = colWarmGravel;
        flatGround = mix(flatGround, bearpawShoreFlat, bearpawMask * 0.88);
        flatGround = mix(flatGround, colSpitSand * mix(0.86, 1.12, pebbleCell), bpSpitMask * 0.92);

        // Post-impact K-Pg recovery plateau: Ardley coal + kaolinite ejecta + fern-spike recovery (alberta_kpgPalette)
        float paleoFracture = smoothstep(0.74, 0.92, abs(screeMed - 0.5) * 2.0);
        vec3 paleoRecoveryFlat = mix(colFernSpike * 0.82, colKpgEjecta * 0.75, smoothstep(0.35, 0.78, macroPatch) * 0.55);
        paleoRecoveryFlat = mix(paleoRecoveryFlat, colArdleyCoal * 1.25, paleoFracture * 0.52);
        flatGround = mix(flatGround, paleoRecoveryFlat, paleocenePlateau * 0.92);

        float brokenSlope = slope + screeNoise;
        screeZone = smoothstep(0.195, 0.255, brokenSlope) * (1.0 - smoothstep(0.295, 0.345, brokenSlope));
        float screeClump = smoothstep(0.36, 0.62, screeMed * 0.55 + screeBlock * 0.45);
        vec3 colTalusScree = mix(
          colHcfIron * 0.92,
          colDinosaurFlat * 0.90,
          smoothstep(0.32, 0.78, screeBlock)
        );
        colTalusScree = mix(colTalusScree, colBitumenSand, clearwaterMask * 0.78);
        colTalusScree = mix(colTalusScree, colMilkGold * 0.92, milkRiverMask * 0.72);
        colTalusScree = mix(colTalusScree, colBearpawSlate * 1.1, bearpawMask * 0.78);
        colTalusScree = mix(colTalusScree, colKpgEjecta * 0.75, paleocenePlateau * 0.68);
        colTalusScree *= mix(0.82, 1.18, pebbleCell);
        vec3 screeBrokenGround = mix(flatGround, colTalusScree, screeZone * screeClump * 0.88);

        rockMask = smoothstep(0.275, 0.308, brokenSlope);
        terrainColor = mix(screeBrokenGround, rockCol, rockMask);

        if (uKpgAshCoal > 0.5) {
          float kpgCoalBand = smoothstep(0.55, 0.88, sin(strataStep * 1.4 + 0.35));
          float kpgCoalCliff = smoothstep(0.68, 0.94, sin(strataStep * 0.78 - 0.5));
          float ashBlanket = (1.0 - rockMask) * (0.34 + 0.38 * smoothstep(0.28, 0.82, macroPatch));
          vec3 kpgSurface = mix(colKpgEjecta * 0.72, colFernSpike, smoothstep(0.42, 0.80, macroPatch));
          terrainColor = mix(terrainColor, kpgSurface, ashBlanket);
          terrainColor = mix(terrainColor, colArdleyCoal, rockMask * max(kpgCoalBand * 0.55, kpgCoalCliff * 0.82));
        }

        // Multiply crisp triplanar NearestFilter pixel-art detail texture
        terrainColor *= mix(0.76, 1.20, pixelDetail);

        // Dynamic Weather-Driven Wet Mud & Reflective Shallow Rain Puddles (groundMoisture 0..1)
        float riverMudBand = (waterDist < 4.0 && waterDist > -3.0)
          ? (1.0 - smoothstep(0.3, 4.0, max(0.0, waterDist))) * (1.0 - smoothstep(0.14, 0.34, slope))
          : 0.0;
        float flatSoilMask = (1.0 - rockMask) * (1.0 - smoothstep(0.10, 0.30, slope));
        float localMoisture = clamp(max(uGroundMoisture * flatSoilMask, riverMudBand * 0.92), 0.0, 1.0);
        mudMask = smoothstep(0.35, 0.78, localMoisture) * flatSoilMask;

        // Shallow rain puddles pool inside gentle micro-depressions on flat trails/floodplains when groundMoisture > 0.38
        float puddleNoise = fbm(vWorldPos.xz * 0.19 + vec2(4.2, -9.1));
        puddleMask = smoothstep(0.56 - localMoisture * 0.22, 0.72 - localMoisture * 0.14, puddleNoise)
          * smoothstep(0.38, 0.75, localMoisture)
          * (1.0 - smoothstep(0.04, 0.15, slope))
          * (1.0 - rockMask);

        totalWet = clamp(max(riverMudBand, max(uWetness * 0.55, localMoisture)), 0.0, 1.0);
        // Rich dark earthy brown wet mud (#3d2f22 -> rgb(0.239, 0.184, 0.133))
        vec3 wetMudTint = srgbToLin(vec3(0.239, 0.184, 0.133));
        terrainColor = mix(terrainColor, terrainColor * vec3(0.38, 0.32, 0.26), totalWet * 0.60);
        terrainColor = mix(terrainColor, wetMudTint, mudMask * 0.72);

        // Shallow patchy rain puddles pick up gentle Fresnel reflections (never turning the ground silver-white!)
        vec3 toCameraDir = normalize(cameraPosition - vWorldPos);
        float puddleFresnel = pow(1.0 - clamp(dot(vec3(0.0, 1.0, 0.0), toCameraDir), 0.0, 1.0), 3.0) * 0.22;
        vec3 puddleSkyTint = srgbToLin(mix(vec3(0.32, 0.42, 0.52), vec3(0.68, 0.74, 0.82), clamp(uLightningFlash, 0.0, 1.0)));
        terrainColor = mix(terrainColor, mix(wetMudTint * 0.65, puddleSkyTint, puddleFresnel), puddleMask * 0.45);

        // Light frost speckles ONLY on high cold peaks when actual snowfall > 0.2
        if (uSnowCoverage > 0.2) {
          float highPeak = smoothstep(-22.0, -4.0, elev);
          float flatOnly = 1.0 - smoothstep(0.12, 0.26, slope);
          float frostSpeck = smoothstep(0.48, 0.82, speckCell) * smoothstep(0.35, 0.72, macroPatch);
          float frostBlend = clamp((uSnowCoverage - 0.2) * 1.1 * highPeak * flatOnly * frostSpeck, 0.0, 0.58);
          vec3 crispFrost = srgbToLin(vec3(0.88, 0.91, 0.95));
          terrainColor = mix(terrainColor, crispFrost, frostBlend);
        }
        `}
        // Natural wet dark sand/pebble gravel shoreline blend within 1.5m of waterY (eliminates green grass touching turquoise water!)
        float shoreBankBand = (waterDist < 2.2 && waterDist > -3.5)
          ? (1.0 - smoothstep(0.45, 2.2, max(0.0, waterDist))) * (1.0 - smoothstep(0.28, 0.56, slope))
          : 0.0;
        float wetShoreline = (waterDist < 1.55 && waterDist > -3.5)
          ? (1.0 - smoothstep(0.15, 1.55, max(0.0, waterDist))) * (1.0 - smoothstep(0.32, 0.62, slope))
          : 0.0;

        // 512x512 Photoshop-grade PBR Ground Texture Blending (Wet Tideline Sand, Dry Beach Sand, Floodplain Soil/Grass, Sandstone Cliffs)
        vec2 pbrUv = vWorldPos.xz * 0.16;
        vec2 pbrCliffUv = vec2((vWorldPos.x + vWorldPos.z) * 0.11, elev * 0.22);
        vec3 pbrWetSandCol   = texture2D(uPbrWetSandMap, pbrUv).rgb;
        vec3 pbrDrySandCol   = texture2D(uPbrDrySandMap, pbrUv * 0.85).rgb;
        vec3 pbrFloodCol     = texture2D(uPbrFloodplainMap, pbrUv * 0.75).rgb;
        vec3 pbrSandstoneCol = texture2D(uPbrSandstoneMap, pbrCliffUv).rgb;
        vec3 pbrRockNorm     = texture2D(uPbrSandstoneNorm, pbrCliffUv).rgb * 2.0 - 1.0;
        vec3 pbrSoilNorm     = texture2D(uPbrFloodplainNorm, pbrUv * 0.75).rgb * 2.0 - 1.0;
        float pbrWetRough    = texture2D(uPbrWetSandRough, pbrUv).r;

        // Subtle organic albedo micro-modulation preserving biome palette fidelity
        float dryBeachBand = smoothstep(0.6, 2.0, waterDist) * (1.0 - smoothstep(3.5, 9.0, waterDist)) * (1.0 - rockMask);
        vec3 flatPbrTint = mix(pbrFloodCol, pbrDrySandCol, dryBeachBand);
        vec3 pbrTargetTint = mix(flatPbrTint, pbrSandstoneCol, rockMask);
        float pbrLuma = max(dot(pbrTargetTint, vec3(0.299, 0.587, 0.114)), 0.12);
        terrainColor *= mix(vec3(1.0), clamp(pbrTargetTint / pbrLuma, vec3(0.68), vec3(1.36)), 0.48);

        vec3 shoreSandGravel = mix(
          pbrDrySandCol * 0.72,
          srgbToLin(vec3(0.36, 0.31, 0.24)),
          pebbleCell * 0.55
        );
        vec3 wetDarkBank = mix(
          pbrWetSandCol * 0.65,
          srgbToLin(vec3(0.18, 0.16, 0.13)),
          speckCell * 0.4
        );
        terrainColor = mix(terrainColor, shoreSandGravel, shoreBankBand * 0.72);
        terrainColor = mix(terrainColor, wetDarkBank, wetShoreline * 0.68);

        // 555 Ma Ediacaran Nilpena Precambrian Microbial-Mat Seafloor (NO grass, NO land soil — textured dark golden-olive microbial mats & rippled quartz sand!)
        if (uEdiacaranFlag > 0.5) {
          float matWave = sin(vWorldPos.x * 1.45 + vWorldPos.z * 0.92 + fbm(vWorldPos.xz * 0.22) * 3.8) * 0.5 + 0.5;
          float matColony = fbm(vWorldPos.xz * 0.11 + vec2(2.3, -4.1));
          float matPatches = smoothstep(0.42, 0.72, matColony);
          vec3 matSand       = srgbToLin(vec3(0.73, 0.58, 0.39));
          vec3 matGoldenOlive = srgbToLin(vec3(0.35, 0.37, 0.16));
          vec3 matDarkMat    = srgbToLin(vec3(0.24, 0.27, 0.13));
          vec3 matRust       = srgbToLin(vec3(0.55, 0.36, 0.22));
          vec3 ediacaranFloor = mix(matSand, matRust, smoothstep(0.32, 0.74, matWave) * 0.42);
          // Rich dark golden-olive microbial mat carpets on submerged seabed (waterDist < 0.05)
          float subMask = 1.0 - smoothstep(-0.25, 0.18, waterDist);
          vec3 matCarpet = mix(matGoldenOlive, matDarkMat, smoothstep(0.35, 0.78, speckCell));
          ediacaranFloor = mix(ediacaranFloor, matCarpet, matPatches * subMask * 0.88);
          ediacaranFloor *= mix(0.86, 1.14, pbrWetSandCol.r * 1.35);
          terrainColor = mix(ediacaranFloor, terrainColor * 0.85, rockMask * 0.35);
        }

        // 66.0 Ma K-Pg Boundary Iridium Clay Horizon (scannable grey-rust ejecta stratum in cliff faces at end-Cretaceous sites!)
        if (uKpgAshCoal > 0.5) {
          float iridiumBand = exp(-pow((fract(strataY * 0.14) - 0.5) * 14.0, 2.0)) * rockMask;
          vec3 iridiumGreyRust = mix(srgbToLin(vec3(0.48, 0.46, 0.44)), srgbToLin(vec3(0.64, 0.33, 0.16)), smoothstep(0.3, 0.75, macroPatch));
          terrainColor = mix(terrainColor, iridiumGreyRust, iridiumBand * 0.88);
        }

        if (uFrostAmount > 0.12 && uSnowCoverage < 0.08 && waterDist > -0.25 && waterDist < 3.6) {
          float rimBand = (1.0 - smoothstep(0.15, 3.6, waterDist)) * smoothstep(-0.25, 0.22, waterDist) * (1.0 - smoothstep(0.18, 0.42, slope));
          float frostNoise = smoothstep(0.32, 0.78, speckCell * 0.55 + macroPatch * 0.45);
          vec3 coastalFrostCol = srgbToLin(vec3(0.84, 0.91, 0.96));
          terrainColor = mix(terrainColor, coastalFrostCol, rimBand * frostNoise * clamp(uFrostAmount * 1.65, 0.0, 0.68));
        }
        mudMask = max(mudMask, wetShoreline * 0.72);
        totalWet = max(totalWet, wetShoreline * (0.72 + (1.0 - pbrWetRough) * 0.28));

        diffuseColor.rgb = terrainColor;

        // Compute scalar micro-bump heightfield enhanced with 512x512 Sobel normal detail (flattened glass-smooth inside rain puddles!)
        float pbrDetailBump = mix(pbrSoilNorm.x + pbrSoilNorm.y, pbrRockNorm.x + pbrRockNorm.y, rockMask) * 0.32;
        float terrainBumpH = (mix(
          (pixelDetail - 0.5) * 0.45 + (pebbleCell - 0.5) * 0.38 + screeZone * (screeBlock - 0.5) * 0.45,
          (pixelDetail - 0.5) * 0.65 + sin(strataY * 3.6) * 0.38 - beddingSeam * 0.50,
          rockMask
        ) + pbrDetailBump) * (1.0 - puddleMask * 0.92);
        `
      );

      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `
        #include <normal_fragment_maps>
        float bumpStrength = mix(0.18, 0.34, rockMask) * (1.0 - puddleMask * 0.9);
        ${useGpuQuadtree
          ? `vec3 baseViewNorm = normalize((viewMatrix * vec4(wNorm, 0.0)).xyz);
        normal = perturbTerrainNormal(-vViewPosition, baseViewNorm, terrainBumpH, bumpStrength);`
          : `normal = perturbTerrainNormal(-vViewPosition, normal, terrainBumpH, bumpStrength);`}
        `
      );

      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <roughnessmap_fragment>',
        `
        #include <roughnessmap_fragment>
        float rockRough = mix(0.88, 0.96, rockMask);
        // Wet soil/mud stays rich dark earthy brown with roughness >= 0.35 (never blinding chrome glare!)
        float mudRough = mix(rockRough, 0.42, clamp(mudMask * 0.85 + totalWet * 0.40, 0.0, 1.0));
        roughnessFactor = mix(mudRough, 0.35, puddleMask);
        `
      );

      if (useGpuQuadtree) {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <fog_fragment>',
          `
          #include <fog_fragment>
          #ifdef USE_FOG
            float qtHorizDist = length(vWorldPos.xz - cameraPosition.xz);
            float qtHorizonFade = smoothstep(1780.0, 2460.0, qtHorizDist);
            gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, qtHorizonFade);
          #endif
          `
        );
      }
    };

    return mat;
  }

  // ==========================================
  // PHYSICAL ATMOSPHERIC SKY DOME (Rayleigh/Mie + Clouds)
  // Crisp Alberta cerulean blue zenith -> warm sunlit horizon glow
  // ==========================================
  public createPhysicalSkyDome(): THREE.Mesh {
    const geo = new THREE.SphereGeometry(2750, 32, 20);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: this.timeUniform,
        uSunDir: this.sunDirectionUniform,
        uCloudCover: this.cloudCoverUniform,
        uWind: this.windVectorUniform,
        uLightningFlash: this.lightningFlashUniform,
        uRegion: this.regionIdUniform,
        uPolarAurora: this.polarAuroraUniform,
        uDaylight: this.daylightUniform,
        uCustomSkyWeight: this.customSkyWeightUniform,
        uCustomZenith: this.customSkyZenithUniform,
        uCustomHorizon: this.customSkyHorizonUniform,
        uCustomEarth: this.customSkyEarthUniform,
        uKpgImpactEvent: this.kpgImpactEventUniform,
      },
      vertexShader: `
        varying vec3 vWorldDirection;
        void main() {
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldDirection = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform float uCloudCover;
        uniform vec2 uWind;
        uniform float uLightningFlash;
        uniform float uRegion;
        uniform float uPolarAurora;
        uniform float uDaylight;
        uniform float uCustomSkyWeight;
        uniform vec3 uCustomZenith;
        uniform vec3 uCustomHorizon;
        uniform vec3 uCustomEarth;
        uniform float uKpgImpactEvent;
        varying vec3 vWorldDirection;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }
        float fbmClouds(vec2 p) {
          float f = 0.0;
          f += 0.50 * noise(p); p *= 2.03;
          f += 0.25 * noise(p); p *= 2.02;
          f += 0.15 * noise(p); p *= 2.01;
          f += 0.10 * noise(p);
          return f;
        }

        void main() {
          vec3 dir = normalize(vWorldDirection);
          float h = clamp(dir.y, 0.0, 1.0);
          float nightMix = smoothstep(0.65, 0.22, uDaylight);

          // 3-region blend weights: 0 = Lost Basin, 1 = Cutler Permian, 2 = Pleistocene Ice Age
          float isPerm = clamp(1.0 - abs(uRegion - 1.0), 0.0, 1.0);
          float isIce  = smoothstep(1.4, 2.0, uRegion);

          // Deep cerulean zenith -> sunlit horizon haze atmospheric sky gradient
          vec3 zenithBlue  = mix(vec3(0.08, 0.30, 0.64), vec3(0.11, 0.29, 0.56), isPerm);
          zenithBlue       = mix(zenithBlue, vec3(0.08, 0.27, 0.60), isIce);
          zenithBlue       = mix(zenithBlue, uCustomZenith, uCustomSkyWeight);
          vec3 midSkyBlue  = mix(vec3(0.32, 0.60, 0.86), vec3(0.45, 0.60, 0.78), isPerm);
          midSkyBlue       = mix(midSkyBlue, vec3(0.40, 0.67, 0.89), isIce);
          midSkyBlue       = mix(midSkyBlue, mix(uCustomHorizon, uCustomZenith, 0.45), uCustomSkyWeight);
          vec3 warmHorizon = mix(vec3(0.92, 0.84, 0.72), vec3(0.94, 0.73, 0.53), isPerm);
          warmHorizon      = mix(warmHorizon, vec3(0.84, 0.91, 0.96), isIce);
          warmHorizon      = mix(warmHorizon, uCustomHorizon, uCustomSkyWeight);

          // Golden dawn/dusk horizon glow when sun elevation is low
          vec3 sunNorm = normalize(uSunDir);
          float duskFactor = (1.0 - smoothstep(0.08, 0.36, sunNorm.y)) * (1.0 - nightMix * 0.85);
          warmHorizon = mix(warmHorizon, vec3(0.98, 0.60, 0.34), duskFactor * 0.68);
          midSkyBlue  = mix(midSkyBlue, vec3(0.68, 0.46, 0.52), duskFactor * 0.42);

          // Storm overcast
          float heavyStorm = smoothstep(0.72, 0.96, uCloudCover);
          vec3 overcastSky = mix(
            mix(vec3(0.46, 0.52, 0.59), vec3(0.18, 0.22, 0.29), heavyStorm),
            mix(vec3(0.56, 0.44, 0.38), vec3(0.24, 0.18, 0.17), heavyStorm),
            isPerm
          );
          overcastSky = mix(overcastSky, mix(vec3(0.66, 0.74, 0.82), vec3(0.76, 0.82, 0.88), heavyStorm), isIce);

          vec3 overcastHor = mix(
            mix(vec3(0.64, 0.68, 0.72), vec3(0.35, 0.40, 0.47), heavyStorm),
            mix(vec3(0.76, 0.56, 0.44), vec3(0.46, 0.32, 0.26), heavyStorm),
            isPerm
          );
          overcastHor = mix(overcastHor, mix(vec3(0.78, 0.85, 0.91), vec3(0.88, 0.92, 0.96), heavyStorm), isIce);

          vec3 skyCol = mix(warmHorizon, midSkyBlue, pow(h, 0.42));
          skyCol = mix(skyCol, zenithBlue, smoothstep(0.22, 0.85, h));

          vec3 stormCol = mix(overcastHor, overcastSky, pow(h, 0.5));
          skyCol = mix(skyCol, stormCol, clamp(uCloudCover * 0.86, 0.0, 0.95));

          // Mie scattering solar halo + crisp sun disc
          float sunDot = max(dot(dir, sunNorm), 0.0);
          float dayVis = 1.0 - nightMix;
          float mieHalo = pow(sunDot, 10.0) * 0.46 * (1.0 - uCloudCover * 0.72) * dayVis;
          float sunDisc = smoothstep(0.9985, 0.9996, sunDot) * 2.4 * (1.0 - uCloudCover * 0.88) * dayVis;
          vec3 mieTint = mix(mix(vec3(1.0, 0.88, 0.66), vec3(1.0, 0.78, 0.52), isPerm), vec3(0.92, 0.96, 1.0), isIce);
          skyCol += mieTint * mieHalo;
          skyCol += vec3(1.0, 0.97, 0.90) * sunDisc;

          // Deep indigo starry night sky (+ Shimmering Polar Aurora Borealis / Australis!)
          vec3 nightZenith = mix(vec3(0.018, 0.028, 0.068), vec3(0.012, 0.026, 0.056), isIce);
          vec3 nightHorizon = mix(vec3(0.055, 0.075, 0.13), vec3(0.085, 0.068, 0.11), isPerm);
          nightHorizon = mix(nightHorizon, vec3(0.035, 0.082, 0.115), isIce);
          vec3 nightSky = mix(nightHorizon, nightZenith, pow(h, 0.55));
          if (nightMix > 0.05 && dir.y > 0.02) {
            vec2 starCell = floor((dir.xz / (dir.y + 0.35)) * 165.0);
            float sh = hash(starCell);
            if (sh > 0.985) {
              float twinkle = 0.65 + 0.35 * sin(uTime * 2.4 + sh * 120.0);
              float starMask = smoothstep(0.02, 0.25, dir.y) * (1.0 - uCloudCover * 0.9);
              nightSky += vec3(0.92, 0.96, 1.0) * twinkle * starMask * (0.7 + isPerm * 0.45 + isIce * 0.65);
            }

            float auroraStrength = max(isIce, uPolarAurora);
            if (auroraStrength > 0.15) {
              float clearSky = 1.0 - smoothstep(0.28, 0.72, uCloudCover);
              float altMask = smoothstep(0.06, 0.24, dir.y) * (1.0 - smoothstep(0.58, 0.88, dir.y));
              vec2 auroraUv = dir.xz / (dir.y + 0.24);
              float wave1 = sin(auroraUv.x * 1.45 + uTime * 0.18 + noise(auroraUv * 0.85 + vec2(uTime * 0.05, 0.0)) * 2.8);
              float band1 = exp(-pow((auroraUv.y + 0.85 + wave1 * 0.42) * 2.6, 2.0));
              float wave2 = cos(auroraUv.x * 1.05 - uTime * 0.14 + noise(auroraUv * 0.65 - vec2(0.0, uTime * 0.04)) * 2.4);
              float band2 = exp(-pow((auroraUv.y - 0.15 + wave2 * 0.52) * 2.1, 2.0));
              float rays = 0.55 + 0.45 * sin(auroraUv.x * 14.0 + uTime * 0.9 + noise(auroraUv * 2.6) * 5.0);
              float curtain = clamp((band1 * 1.05 + band2 * 0.78) * rays, 0.0, 1.35) * altMask * clearSky * auroraStrength;

              vec3 auroraGreen = vec3(0.14, 0.96, 0.58);
              vec3 auroraTeal  = vec3(0.08, 0.82, 0.88);
              vec3 auroraViolet = vec3(0.45, 0.28, 0.82);
              vec3 auroraCol = mix(auroraGreen, auroraTeal, smoothstep(0.18, 0.48, dir.y));
              auroraCol = mix(auroraCol, auroraViolet, smoothstep(0.48, 0.75, dir.y) * 0.45);
              nightSky += auroraCol * curtain * 0.84;
            }
          }
          skyCol = mix(skyCol, nightSky, nightMix * 0.93);

          // Soft 2-layer sunlit volumetric cumulus clouds drifting overhead (parallax billows + sunlit silver-gold tops)
          if (dir.y > 0.025) {
            float horizonFade = smoothstep(0.025, 0.20, dir.y);
            // Upper cirrus / sunlit wisps
            vec2 highUv = dir.xz / (dir.y + 0.28) * 1.85 - uWind * uTime * 0.0045;
            float nHigh = fbmClouds(highUv);
            float highMask = smoothstep(0.56, 0.82, nHigh) * horizonFade * 0.36;
            vec3 highCol = mix(vec3(1.0, 0.98, 0.94), vec3(0.12, 0.15, 0.24), nightMix * 0.85);
            skyCol = mix(skyCol, highCol, highMask);

            // Lower sunlit volumetric cumulus deck with self-shadowed underside gradient
            vec2 cloudUv = dir.xz / (dir.y + 0.18) * 1.35 - uWind * uTime * 0.0085;
            float n = fbmClouds(cloudUv);
            float nSun = fbmClouds(cloudUv + sunNorm.xz * 0.14);
            float threshold = mix(0.58, 0.24, uCloudCover);
            float cloudMask = smoothstep(threshold, threshold + 0.24, n) * horizonFade;
            float litTop = clamp((n - nSun) * 2.2 + 0.58, 0.0, 1.0);

            vec3 stormCloudDay = mix(
              mix(vec3(0.56, 0.60, 0.66), vec3(0.24, 0.28, 0.35), heavyStorm),
              mix(vec3(0.76, 0.83, 0.89), vec3(0.84, 0.89, 0.94), heavyStorm),
              isIce
            );
            vec3 cumulusUnder = mix(vec3(0.68, 0.73, 0.80), stormCloudDay * 0.72, uCloudCover * 0.85);
            vec3 cumulusTop   = mix(vec3(1.0, 0.97, 0.93), stormCloudDay * 1.15, uCloudCover * 0.75);
            vec3 cloudDay = mix(cumulusUnder, cumulusTop, litTop);
            cloudDay = mix(cloudDay, vec3(1.0, 0.72, 0.48), duskFactor * 0.52 * litTop);

            vec3 cloudNight = vec3(0.08, 0.10, 0.16);
            vec3 cloudLit = mix(cloudDay, cloudNight, nightMix * 0.88);
            cloudLit += vec3(0.32, 0.22, 0.12) * pow(sunDot, 5.0) * (1.0 - heavyStorm * 0.72) * dayVis;
            cloudLit += vec3(0.75, 0.86, 1.0) * uLightningFlash * (0.45 + 0.55 * n);
            skyCol = mix(skyCol, cloudLit, cloudMask * 0.90);
          }

          // 66.0 Ma K-Pg Impact Boundary Event: dark smoky amber sky + glowing distant Chicxulub horizon flash!
          if (uKpgImpactEvent > 0.05) {
            vec3 kpgZenith = vec3(0.14, 0.08, 0.05);
            vec3 kpgHorizon = vec3(0.54, 0.24, 0.09);
            vec3 kpgSky = mix(kpgHorizon, kpgZenith, pow(h, 0.45));
            float smokeSwirl = fbmClouds(dir.xz / (abs(dir.y) + 0.28) * 1.4 + vec2(uTime * 0.015, -uTime * 0.01));
            kpgSky *= 0.72 + 0.42 * smokeSwirl;

            // Distant incandescent atmospheric horizon impact flash (SW azimuth)
            vec3 impactDir = normalize(vec3(-0.78, 0.08, 0.62));
            float impactAlign = max(dot(dir, impactDir), 0.0);
            float pulse = 0.82 + 0.18 * sin(uTime * 1.7 + smokeSwirl * 3.0);
            float shockArc = pow(impactAlign, 7.0) * exp(-max(dir.y, 0.0) * 4.8) * 1.35 * pulse;
            float impactCore = pow(impactAlign, 36.0) * exp(-max(dir.y, 0.0) * 9.0) * 1.8 * pulse;
            kpgSky += vec3(1.0, 0.52, 0.14) * shockArc + vec3(1.0, 0.88, 0.58) * impactCore;
            skyCol = mix(skyCol, kpgSky, clamp(uKpgImpactEvent * 0.86, 0.0, 0.92));
          }

          // Sky-wide lightning flash pulse during storm bursts
          skyCol += vec3(0.45, 0.55, 0.72) * uLightningFlash * (0.35 + 0.65 * h);

          // Below-horizon earth bounce color
          if (dir.y < 0.0) {
            vec3 earthBounce = mix(vec3(0.42, 0.32, 0.24), vec3(0.48, 0.24, 0.16), isPerm);
            earthBounce = mix(earthBounce, vec3(0.55, 0.64, 0.70), isIce);
            earthBounce = mix(earthBounce, uCustomEarth, uCustomSkyWeight) * (1.0 - nightMix * 0.82);
            earthBounce = mix(earthBounce, vec3(0.24, 0.12, 0.06), uKpgImpactEvent * 0.65);
            skyCol = mix(mix(overcastHor * 0.4 + warmHorizon * 0.6, nightHorizon, nightMix), earthBounce, clamp(-dir.y * 4.0, 0.0, 1.0));
          }

          gl_FragColor = vec4(skyCol, 1.0);
        }
      `,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = -10;
    return mesh;
  }

  // ==========================================
  // NATURAL FLOWING RIVER WATER SHADER
  // Smooth multi-directional scrolling FBM/wave normals (ZERO diamond grid!),
  // shifting from clear emerald-teal to silty terracotta mud during flash-floods!
  // ==========================================
  public getWaterMaterial(regionOrEra: ExpeditionRegionId | EraId): THREE.ShaderMaterial {
    const { cacheKey, mode, spec } = this.resolveRegionKeyAndSpec(regionOrEra);
    if (this.waterMaterials.has(cacheKey)) {
      return this.waterMaterials.get(cacheKey)!;
    }

    const isPermian = mode === 'permian';
    const isPleistocene = mode === 'pleistocene';
    const isKemKem = mode === 'kem_kem';
    const shallowColor = new THREE.Color(spec.shader.shallowWaterHex);
    const midColor = new THREE.Color(spec.shader.midWaterHex);
    const deepColor = new THREE.Color(spec.shader.deepWaterHex);
    const siltColor = new THREE.Color(spec.shader.siltWaterHex);

    const waterNormalTex = getWaterNormalTexture();
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: this.timeUniform,
        uShallowColor: { value: shallowColor },
        uMidColor: { value: midColor },
        uDeepColor: { value: deepColor },
        uSiltColor: { value: siltColor },
        uSkyZenith: { value: new THREE.Color(spec.climate.skyZenithHex) },
        uSkyHorizon: { value: new THREE.Color(spec.climate.skyHorizonHex) },
        uSunDir: this.sunDirectionUniform,
        uWindDir: this.windDirUniform,
        uWindSpeed: this.windSpeedUniform,
        uRiverLevelOffset: this.riverLevelOffsetUniform,
        uWaterClarity: this.waterClarityUniform,
        uCloudCover: this.cloudCoverUniform,
        uFlowSpeedScale: this.riverFlowScaleUniform,
        uWaterNormalMap: { value: waterNormalTex },
        uWaterOriginXZ: this.waterOriginUniform,
        uFogColor: this.fogColorUniform,
      },
      vertexShader: `
        uniform float uTime;
        uniform vec2 uWindDir;
        uniform float uWindSpeed;
        uniform float uRiverLevelOffset;
        uniform float uFlowSpeedScale;
        attribute float aDepth;
        varying vec3 vWorldPosition;
        varying float vDepth;

        void main() {
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          float windAmp = clamp(uWindSpeed / 16.0, 0.55, 2.8);
          float windSpeedScale = 1.0 + clamp((uWindSpeed - 12.0) / 28.0, 0.0, 1.45);

          // Smooth S-curving canyon downstream flow direction
          float dxdz = 0.62 + 0.38 * cos(worldPos.z * 0.0028) - 0.18 * sin(worldPos.x * 0.0022);
          vec2 flowDir = normalize(vec2(dxdz, 0.85));
          vec2 flowPerp = vec2(-flowDir.y, flowDir.x);

          // Smooth downstream river swell + wind-driven chop along uWindDir (zero diamond grid!)
          float dDown = dot(worldPos.xz, flowDir) * 0.24;
          float dCross = dot(worldPos.xz, flowPerp) * 0.19;
          float dWind = dot(worldPos.xz, uWindDir * 0.34);
          float swell = sin(dDown - uTime * (1.35 * uFlowSpeedScale)) * (0.044 * max(windAmp, uFlowSpeedScale))
                      + sin(dDown * 0.72 + dCross - uTime * (1.65 * uFlowSpeedScale)) * (0.028 * windAmp)
                      + sin(dWind - uTime * 2.15 * windSpeedScale) * (0.034 * windAmp);
          float effDepth = max(aDepth + uRiverLevelOffset, 0.0);
          float shoreDamp = smoothstep(0.0, 0.75, effDepth);
          worldPos.y += uRiverLevelOffset + swell * shoreDamp;

          vWorldPosition = worldPos.xyz;
          vDepth = aDepth + uRiverLevelOffset;
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uShallowColor;
        uniform vec3 uMidColor;
        uniform vec3 uDeepColor;
        uniform vec3 uSiltColor;
        uniform vec3 uSkyZenith;
        uniform vec3 uSkyHorizon;
        uniform vec3 uSunDir;
        uniform vec2 uWindDir;
        uniform float uWindSpeed;
        uniform float uWaterClarity;
        uniform float uCloudCover;
        uniform float uFlowSpeedScale;
        uniform sampler2D uWaterNormalMap;
        uniform vec2 uWaterOriginXZ;
        uniform vec3 uFogColor;
        varying vec3 vWorldPosition;
        varying float vDepth;

        float wHash(vec2 p) {
          p = fract(p * vec2(127.1, 311.7));
          p += dot(p, p + 34.23);
          return fract(p.x * p.y);
        }

        float wNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(wHash(i), wHash(i + vec2(1.0, 0.0)), u.x),
            mix(wHash(i + vec2(0.0, 1.0)), wHash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        // Real downstream flow tangent & depth-based current profile
        vec3 sampleRiverFlowGLSL(vec2 xz, float depth) {
          vec2 flowDir = normalize(vec2(0.81, 0.59));
          float deepCore = smoothstep(0.85, 2.75, depth) * 2.65;
          float shallowBase = mix(0.52, 1.18, smoothstep(0.08, 1.05, depth));
          float estuaryCalm = smoothstep(3800.0, 6200.0, xz.x * 0.81 + xz.y * 0.59) * 0.48;
          float speed = (shallowBase + deepCore) * uFlowSpeedScale * (1.0 - estuaryCalm);
          return vec3(flowDir, clamp(speed, 0.14, 5.2));
        }

        // Downstream-advected multi-directional wave heightfield synced to exact river flow + wind chop
        float riverWaveHeight(vec2 xz, vec2 flowDir, float flowSpeed, float t) {
          float windFactor = clamp(uWindSpeed / 18.0, 0.5, 2.7);
          vec2 flowPerp = vec2(-flowDir.y, flowDir.x);
          vec2 flowUV = vec2(dot(xz, flowPerp), dot(xz, flowDir));
          float advect = flowSpeed * t;
          vec2 windDrift = uWindDir * (0.34 * windFactor) * t;

          mat2 rot1 = mat2(0.80, -0.60, 0.60, 0.80);
          mat2 rot2 = mat2(0.54,  0.84, -0.84, 0.54);

          float h = 0.0;
          h += wNoise(vec2(flowUV.x * 0.26, flowUV.y * 0.16 - advect * 0.30)) * 0.44;
          h += wNoise(vec2(flowUV.x * 0.52 + 3.1, flowUV.y * 0.34 - advect * 0.46)) * 0.28;
          h += wNoise(rot1 * (xz * 0.58 - flowDir * advect * 0.38) + windDrift * 0.85) * (0.17 + 0.05 * windFactor);
          h += wNoise(rot2 * (xz * 1.28 - flowDir * advect * 0.52) - windDrift * 1.45) * (0.08 + 0.06 * windFactor);
          return h;
        }

        void main() {
          vec3 toCam = cameraPosition - vWorldPosition;
          float camDist = length(toCam);
          vec3 viewDir = toCam / max(camDist, 0.001);

          float windChop = clamp(uWindSpeed / 16.0, 0.6, 2.65);
          float effDepth = max(vDepth, 0.0);
          vec3 flowSample = sampleRiverFlowGLSL(vWorldPosition.xz, effDepth);
          vec2 flowDir = flowSample.xy;
          vec2 flowPerp = vec2(-flowDir.y, flowDir.x);
          float flowSpeed = flowSample.z;
          float flowIntensity = clamp((flowSpeed - 0.6) / 3.4, 0.0, 1.35);

          float detailFade = 1.0 - smoothstep(140.0, 950.0, camDist);
          float eps = mix(0.95, 0.24, detailFade);

          float hC = riverWaveHeight(vWorldPosition.xz, flowDir, flowSpeed, uTime);
          float hX = riverWaveHeight(vWorldPosition.xz + vec2(eps, 0.0), flowDir, flowSpeed, uTime);
          float hZ = riverWaveHeight(vWorldPosition.xz + vec2(0.0, eps), flowDir, flowSpeed, uTime);

          float slopeScale = mix(0.18, 0.54, detailFade)
                           * mix(0.85, 1.75, clamp((max(windChop, uFlowSpeedScale * 1.15) - 0.6) / 2.0, 0.0, 1.0));
          vec3 nBase = normalize(vec3((hC - hX) * slopeScale / eps, 1.0, (hC - hZ) * slopeScale / eps));
          // Dual-scrolling 512x512 Sobel normal-mapped capillary ripples for realistic sunlit specular shimmer
          vec2 nUv1 = vWorldPosition.xz * 0.095 - flowDir * uTime * (0.08 * uFlowSpeedScale);
          vec2 nUv2 = vWorldPosition.xz * 0.165 + vec2(-flowDir.y, flowDir.x) * uTime * 0.055 + uWindDir * uTime * 0.04;
          vec3 nm1 = texture2D(uWaterNormalMap, nUv1).rgb * 2.0 - 1.0;
          vec3 nm2 = texture2D(uWaterNormalMap, nUv2).rgb * 2.0 - 1.0;
          vec3 microRippleN = normalize(vec3((nm1.x + nm2.x) * 0.24 * detailFade, 1.0, (nm1.y + nm2.y) * 0.24 * detailFade));
          vec3 n = normalize(vec3(nBase.x + microRippleN.x * 0.42, 1.0, nBase.z + microRippleN.z * 0.42));

          float NdotV = max(dot(viewDir, n), 0.0);
          float fresnel = clamp(0.04 + 0.86 * pow(1.0 - NdotV, 4.0), 0.06, 0.84);

          vec3 reflDir = reflect(-viewDir, n);
          float skyPitch = clamp(reflDir.y * 1.5, 0.0, 1.0);
          vec3 stormSkyZenith = vec3(0.22, 0.27, 0.34);
          vec3 stormSkyHor = vec3(0.44, 0.49, 0.55);
          vec3 effZenith = mix(uSkyZenith, stormSkyZenith, uCloudCover * 0.72);
          vec3 effHorizon = mix(uSkyHorizon, stormSkyHor, uCloudCover * 0.68);
          vec3 skyRefl = mix(effHorizon, effZenith, pow(skyPitch, 0.65));

          // Beer-Lambert exponential optical absorption (depth-integrated RGB extinction + sediment turbidity)
          vec3 shallowC = mix(uSiltColor * 1.14, uShallowColor * 1.16, uWaterClarity);
          vec3 midC = mix(uSiltColor * 0.85, uMidColor, uWaterClarity);
          vec3 deepC = mix(uSiltColor * 0.56, uDeepColor, uWaterClarity);

          float depthT = clamp(vDepth / 3.2, 0.0, 1.0);
          float turbidity = clamp(1.0 - uWaterClarity, 0.05, 0.95);
          vec3 beerSigma = mix(vec3(0.85, 0.36, 0.24), vec3(1.45, 1.25, 1.65), turbidity);
          vec3 beerTrans = exp(-beerSigma * max(vDepth, 0.02));
          vec3 waterBody = mix(deepC, shallowC, beerTrans);
          waterBody = mix(waterBody, midC, smoothstep(0.18, 0.55, depthT) * 0.32);
          ${cacheKey === 'eromanga_winton' ? `
          // Australia Continent Water Climate Contrast:
          // Far West WA (x < -2150): Radiant sunlit tropical turquoise-blue Broome ocean!
          float waOceanW = 1.0 - smoothstep(-2360.0, -1960.0, vWorldPosition.x);
          vec3 waShallow = vec3(0.09, 0.82, 0.79);
          vec3 waDeep    = vec3(0.02, 0.42, 0.62);
          vec3 waCol     = mix(waDeep, waShallow, exp(-vec3(0.75, 0.22, 0.16) * max(vDepth, 0.02)));
          waterBody = mix(waterBody, waCol, waOceanW * 0.92);
          // South-Southeast Victoria & Tasmania (z > 2150): Chilly Antarctic-Circle polar slate-blue water!
          float polarWaterW = smoothstep(2000.0, 2380.0, vWorldPosition.z);
          vec3 polarShallow = vec3(0.10, 0.27, 0.36);
          vec3 polarDeep    = vec3(0.03, 0.10, 0.18);
          vec3 polarCol     = mix(polarDeep, polarShallow, exp(-vec3(1.10, 0.58, 0.44) * max(vDepth, 0.02)));
          waterBody = mix(waterBody, polarCol, polarWaterW * 0.85);
          ` : isKemKem ? `
          // Kem Kem delta gradient: warm red-ochre #6B5B42 river channels -> brackish emerald-teal Tethys sea mouth
          float kemTethysW = smoothstep(420.0, 960.0, (vWorldPosition.x - 760.0) * 0.78 + (vWorldPosition.z - 420.0) * 0.62);
          vec3 kemRiverBeer = exp(-vec3(1.25, 1.48, 2.05) * max(vDepth, 0.02));
          vec3 kemDeltaCol = mix(vec3(0.14, 0.16, 0.12), vec3(0.420, 0.357, 0.259), kemRiverBeer);
          vec3 kemSeaCol   = mix(vec3(0.02, 0.14, 0.22), vec3(0.06, 0.36, 0.39), exp(-vec3(0.92, 0.38, 0.30) * max(vDepth, 0.02)));
          waterBody = mix(kemDeltaCol, kemSeaCol, kemTethysW * 0.90);
          ` : mode === 'cretaceous' ? `
          // Dinosaur Park (#4A594B) -> deeper emerald-teal saltwater across organic SE Bearpaw Marine Seaway
          vec2 bpSeaDelta = vWorldPosition.xz - vec2(1660.0, 1540.0);
          float bpSeaR = length(vec2(bpSeaDelta.x * 0.92, bpSeaDelta.y * 0.98));
          float bpSeaAng = atan(bpSeaDelta.y, bpSeaDelta.x);
          float bpSeaHeadland = sin(bpSeaAng * 5.0 + 0.7) * 125.0 + cos(bpSeaAng * 9.0 - 1.3) * 58.0
                              + sin(vWorldPosition.x * 0.0044 - vWorldPosition.z * 0.0039) * 78.0
                              + cos(vWorldPosition.x * 0.0092 + vWorldPosition.z * 0.0081) * 34.0;
          float bpSeaSigned = (790.0 + bpSeaHeadland) - bpSeaR;
          float bpSeaMask = smoothstep(-25.0, 145.0, bpSeaSigned);
          vec3 bpShallowSea = vec3(0.045, 0.285, 0.275);
          vec3 bpDeepSea    = vec3(0.014, 0.115, 0.155);
          vec3 bpWaterCol   = mix(bpDeepSea, bpShallowSea, exp(-vec3(0.95, 0.42, 0.35) * max(vDepth, 0.02)));
          waterBody = mix(waterBody, bpWaterCol, bpSeaMask * 0.86);
          ` : ''}
          waterBody *= mix(0.92, 1.08, hC);

          vec3 color = mix(waterBody, skyRefl, fresnel * 0.78);

          // Soft sunlit specular shimmer along flowing ripples (muted under heavy storm overcast)
          vec3 sunDir = normalize(uSunDir);
          vec3 halfVec = normalize(sunDir + viewDir);
          float sunVis = 1.0 - uCloudCover * 0.72;
          float specBroad = pow(max(dot(n, halfVec), 0.0), 36.0) * 0.24 * sunVis;
          float specTight = pow(max(dot(n, halfVec), 0.0), 180.0) * 0.78 * detailFade * sunVis;
          color += vec3(1.0, 0.94, 0.82) * (specBroad + specTight);

          // Directional downstream current foam streaks + shoreline sandbar/boulder wake foam!
          vec2 flowUV = vec2(dot(vWorldPosition.xz, flowPerp), dot(vWorldPosition.xz, flowDir));
          float streakNoiseA = wNoise(vec2(flowUV.x * 1.45, flowUV.y * 0.20 - flowSpeed * uTime * 0.20));
          float streakNoiseB = wNoise(vec2(flowUV.x * 2.85 + 7.4, flowUV.y * 0.38 - flowSpeed * uTime * 0.38));
          float streakRibbon = smoothstep(0.62, 0.88, streakNoiseA * 0.65 + streakNoiseB * 0.35);

          // Readable current lines in mid-channel rapids (strongest in Coastal Monsoon flood, gentle in Summer Dry)
          float currentStreaks = streakRibbon * smoothstep(0.55, 2.2, effDepth) * (0.12 + flowIntensity * 0.36) * detailFade;

          // Organic shoreline & shallow sandbar / rock-riffle foam scrolling strictly downstream
          vec2 shoreUV = vWorldPosition.xz * 0.82 - flowDir * (flowSpeed * uTime * 0.32);
          float foamNoise = wNoise(shoreUV) * 0.62 + wNoise(vWorldPosition.xz * 1.95 - flowDir * (flowSpeed * uTime * 0.55)) * 0.38;
          float shoreBand = 1.0 - smoothstep(0.02, 1.02 + (max(windChop, uFlowSpeedScale) - 0.6) * 0.22, effDepth);
          float lapWave = 0.5 + 0.5 * sin(vDepth * 7.5 - uTime * (2.2 + flowSpeed * 0.65) + foamNoise * 4.0);
          float shoreFoam = shoreBand * smoothstep(0.36, 0.75, foamNoise * 0.70 + lapWave * 0.32 + streakRibbon * 0.22) * 0.68;

          // Wind + flood-current whitecap foam wisps on wave crests
          float chopDriver = max(windChop, uFlowSpeedScale * 1.25);
          float crestThreshold = mix(0.77, 0.62, clamp((chopDriver - 0.8) / 1.7, 0.0, 1.0));
          float crestStrength = mix(0.14, 0.58, clamp((chopDriver - 0.8) / 1.7, 0.0, 1.0));
          float crestFoam = smoothstep(crestThreshold, crestThreshold + 0.14, hC) * smoothstep(0.45, 0.74, foamNoise) * crestStrength * detailFade;
          vec3 foamCol = mix(vec3(0.89, 0.95, 0.97), vec3(0.75, 0.81, 0.86), uCloudCover * 0.42);
          color = mix(color, foamCol, clamp(shoreFoam + currentStreaks + crestFoam, 0.0, 0.82));

          // Crisp animated NearestFilter-style pixel water wave bands + shallow sunlit caustics
          vec2 pixWaveCell = floor(vec2(flowUV.x * 2.6, flowUV.y * 1.45 - flowSpeed * uTime * 0.58));
          float pixBandNoise = wHash(pixWaveCell);
          float pixWaveBand = smoothstep(0.76, 0.94, pixBandNoise) * detailFade * (0.14 + 0.12 * sunVis);
          vec2 pixCausticA = floor(vWorldPosition.xz * 3.2 - flowDir * (uTime * 0.85));
          vec2 pixCausticB = floor(vWorldPosition.xz * 2.4 + flowPerp * (uTime * 0.52));
          float shallowMask = (1.0 - smoothstep(0.15, 2.5, effDepth)) * smoothstep(0.02, 0.22, effDepth);
          float causticSpark = smoothstep(0.72, 0.95, wHash(pixCausticA) * 0.55 + wHash(pixCausticB) * 0.45) * shallowMask * sunVis * uWaterClarity * detailFade;
          color += vec3(0.36, 0.62, 0.68) * (pixWaveBand * 0.55 + causticSpark * 0.42);

          // Seamless distant haze blend + smooth radial perimeter feathering (zero hard square water corners from the air!)
          float distFog = smoothstep(650.0, 2350.0, camDist);
          vec3 hazeCol = mix(uFogColor, vec3(0.46, 0.51, 0.57), uCloudCover * 0.35);
          color = mix(color, hazeCol, distFog * 0.85);

          if (vDepth <= 0.01) {
            discard;
          }

          float waterRadialDist = length(vWorldPosition.xz - uWaterOriginXZ);
          float waterPerimeterFade = 1.0 - smoothstep(175.0, 276.0, waterRadialDist);
          // Soft shallow-edge alpha feathering along wet sandy/pebble shoreline
          float edgeAlpha = smoothstep(0.01, 0.42, vDepth) * waterPerimeterFade;
          ${cacheKey === 'ediacaran_nilpena' ? `
          // Clear sunlit Precambrian shallow shelf (-0.5m to -4m): ultra-translucent water so microbial mats & fronds shine through!
          float alpha = mix(0.24, 0.52, clamp(depthT * 0.75 + fresnel * 0.35, 0.0, 1.0)) * edgeAlpha;
          ` : `
          float clarityAlpha = mix(0.95, 0.86, uWaterClarity);
          float alpha = mix(0.64, clarityAlpha, clamp(depthT + fresnel * 0.45, 0.0, 1.0)) * edgeAlpha;
          `}
          gl_FragColor = vec4(color, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    this.waterMaterials.set(cacheKey, mat);
    return mat;
  }

  // ==========================================
  // WEATHERED BLOCKBENCH PIXEL-ART CRASH PLANE MATERIAL (NearestFilter)
  // ==========================================
  public getCrashFuselageMaterial(): THREE.MeshStandardMaterial {
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const rand = this.createRng(88421);

    // Base weathered expedition ochre-gold aluminum
    ctx.fillStyle = '#d69738';
    ctx.fillRect(0, 0, size, size);

    // Subtle pixel metal grain
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const d = Math.round((rand() - 0.5) * 14);
        ctx.fillStyle = `rgb(${214 + d},${151 + d},${56 + d})`;
        ctx.fillRect(x, y, 1, 1);
      }
    }

    // Crisp pixel rescue stripe (cream trim + signal red stripe)
    ctx.fillStyle = '#f2e8cf';
    ctx.fillRect(0, 22, size, 3);
    ctx.fillRect(0, 39, size, 3);
    ctx.fillStyle = '#c8432b';
    ctx.fillRect(0, 25, size, 14);

    // Crisp 1px aluminum panel seams & rivets
    ctx.fillStyle = 'rgba(28, 22, 18, 0.45)';
    for (let x = 0; x < size; x += 16) {
      ctx.fillRect(x, 0, 1, size);
    }
    ctx.fillStyle = 'rgba(255, 248, 232, 0.55)';
    for (let x = 2; x < size; x += 4) {
      ctx.fillRect(x, 23, 1, 1);
      ctx.fillRect(x, 40, 1, 1);
    }

    // Pixelated engine scorch patch
    for (let y = 34; y < 56; y++) {
      for (let x = 6; x < 28; x++) {
        const dist = Math.hypot(x - 16, y - 44);
        if (dist < 11 && rand() > dist / 12) {
          ctx.fillStyle = dist < 5 ? 'rgba(18, 15, 14, 0.78)' : 'rgba(38, 30, 24, 0.45)';
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;

    return new THREE.MeshStandardMaterial({
      map: tex,
      metalness: 0.42,
      roughness: 0.48,
    });
  }

  private ironstoneOutcropMat: THREE.MeshStandardMaterial | null = null;
  private amberVeinMat: THREE.MeshPhysicalMaterial | null = null;
  private redBedOutcropMat: THREE.MeshStandardMaterial | null = null;
  private calciteFossilMat: THREE.MeshPhysicalMaterial | null = null;
  private whiteRimOutcropMat: THREE.MeshStandardMaterial | null = null;
  private endPermianOutcropMat: THREE.MeshStandardMaterial | null = null;
  private pyriteFossilMat: THREE.MeshStandardMaterial | null = null;
  private bearpawShaleOutcropMat: THREE.MeshStandardMaterial | null = null;
  private coalSeamOutcropMat: THREE.MeshStandardMaterial | null = null;
  private kpgClayOutcropMat: THREE.MeshStandardMaterial | null = null;
  private clearwaterTarOutcropMat: THREE.MeshStandardMaterial | null = null;
  private milkRiverOutcropMat: THREE.MeshStandardMaterial | null = null;
  private honakerLimestoneOutcropMat: THREE.MeshStandardMaterial | null = null;
  private moenkopiRippleOutcropMat: THREE.MeshStandardMaterial | null = null;
  private bayouSiltstoneOutcropMat: THREE.MeshStandardMaterial | null = null;
  private glacialLoessOutcropMat: THREE.MeshStandardMaterial | null = null;
  private glacialIceOutcropMat: THREE.MeshStandardMaterial | null = null;
  private solnhofenOutcropMat: THREE.MeshStandardMaterial | null = null;
  private flatRocksOutcropMat: THREE.MeshStandardMaterial | null = null;
  private terrorCrocOutcropMat: THREE.MeshStandardMaterial | null = null;
  private mioceneGharialOutcropMat: THREE.MeshStandardMaterial | null = null;
  private piscoWhaleOutcropMat: THREE.MeshStandardMaterial | null = null;
  private shaximiaoVertebraOutcropMat: THREE.MeshStandardMaterial | null = null;
  private morrisonGastrolithOutcropMat: THREE.MeshStandardMaterial | null = null;
  private kemKemSawfishOutcropMat: THREE.MeshStandardMaterial | null = null;
  private kemKemHamadaOutcropMat: THREE.MeshStandardMaterial | null = null;
  private sailTextures: Map<string, THREE.CanvasTexture> = new Map();

  /**
   * Per-instance cloneable pixel-art dorsal sail material for Dimetrodon / Edaphosaurus
   * so individual synapsids can flush crimson-amber independently during sun_bask & threat_display.
   */
  public createPermianSailMaterial(species: Species): THREE.MeshStandardMaterial {
    let tex = this.sailTextures.get(species.id);
    if (!tex) {
      const size = 64;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d')!;
      ctx.imageSmoothingEnabled = false;

      const isEdapho = species.id === 'edaphosaurus';
      const isArizona = species.id === 'arizonasaurus';
      const baseHex = isEdapho ? '#7f8b45' : isArizona ? '#c95125' : '#b84c27';
      const darkHex = isEdapho ? '#5a6330' : isArizona ? '#6e2310' : '#7a2514';
      const warmHex = isEdapho ? '#c69a49' : isArizona ? '#f2953d' : '#e08434';
      const stripeHex = isEdapho ? '#3d4623' : isArizona ? '#1b1614' : '#3a1a12';

      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, size, size);

      // Vertical vascular ribs + subtle warm solar membrane glow at top
      ctx.fillStyle = warmHex;
      ctx.fillRect(0, 0, size, 16);
      ctx.fillStyle = darkHex;
      ctx.fillRect(0, 48, size, 16);

      if (isArizona) {
        // Bold rust-orange & charcoal-black bars for Arizonasaurus poposaurid sail
        ctx.fillStyle = stripeHex;
        for (let y = 12; y < 48; y += 14) {
          ctx.fillRect(0, y, size, 6);
        }
      }

      for (let x = 2; x < size; x += 6) {
        ctx.fillStyle = stripeHex;
        ctx.fillRect(x, 0, 2, size);
        // Edaphosaurus horizontal tuberculated crossbars along neural spines
        if (isEdapho) {
          ctx.fillStyle = '#d6c89d';
          for (let y = 10; y < 56; y += 10) {
            ctx.fillRect(Math.max(0, x - 1), y, 4, 2);
          }
        }
      }

      // Dimetrodon eyespot / vascular crimson dither arches
      if (!isEdapho && !isArizona) {
        ctx.fillStyle = '#cf371b';
        for (let x = 4; x < size; x += 12) {
          ctx.fillRect(x, 18, 6, 8);
          ctx.fillStyle = '#eab156';
          ctx.fillRect(x + 1, 20, 4, 4);
          ctx.fillStyle = '#cf371b';
        }
      }

      tex = this.configurePixelTexture(new THREE.CanvasTexture(canvas), true, false);
      this.sailTextures.set(species.id, tex);
    }

    return new THREE.MeshStandardMaterial({
      map: tex,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0.0,
      roughness: 0.62,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
  }

  /**
   * Dark pixel-textured Drumheller ironstone rock matrix for excavatable amber/fossil outcrops
   */
  public getIronstoneOutcropMaterial(): THREE.MeshStandardMaterial {
    if (this.ironstoneOutcropMat) return this.ironstoneOutcropMat;

    const size = 32;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const rand = this.createRng(61907);

    for (let y = 0; y < size; y++) {
      const band = Math.sin(y * 0.55) * 8;
      for (let x = 0; x < size; x++) {
        const n = rand();
        let r = 58 + band + (n - 0.5) * 18;
        let g = 47 + band * 0.8 + (n - 0.5) * 14;
        let b = 43 + band * 0.7 + (n - 0.5) * 12;
        if (n < 0.09) {
          r -= 16; g -= 14; b -= 12;
        } else if (n > 0.91) {
          r += 26; g += 11; b += 2;
        }
        ctx.fillStyle = `rgb(${Math.max(18, Math.min(130, Math.round(r)))},${Math.max(16, Math.min(110, Math.round(g)))},${Math.max(15, Math.min(100, Math.round(b)))})`;
        ctx.fillRect(x, y, 1, 1);
      }
    }

    const tex = this.configurePixelTexture(new THREE.CanvasTexture(canvas), true);
    this.ironstoneOutcropMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.88,
      metalness: 0.14,
    });
    return this.ironstoneOutcropMat;
  }

  /**
   * Maroon-vermilion Cutler Group Red-Bed siltstone matrix for Early Permian bonebed outcrops
   */
  public getRedBedOutcropMaterial(): THREE.MeshStandardMaterial {
    if (this.redBedOutcropMat) return this.redBedOutcropMat;

    const size = 32;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const rand = this.createRng(92401);

    for (let y = 0; y < size; y++) {
      const band = Math.sin(y * 0.65) * 10;
      for (let x = 0; x < size; x++) {
        const n = rand();
        let r = 132 + band + (n - 0.5) * 20;
        let g = 52 + band * 0.5 + (n - 0.5) * 12;
        let b = 38 + band * 0.4 + (n - 0.5) * 10;
        if (n < 0.1) {
          r -= 24; g -= 12; b -= 8;
        } else if (n > 0.92) {
          r += 32; g += 26; b += 18; // Pale sandstone fleck
        }
        ctx.fillStyle = `rgb(${Math.max(36, Math.min(200, Math.round(r)))},${Math.max(20, Math.min(125, Math.round(g)))},${Math.max(16, Math.min(105, Math.round(b)))})`;
        ctx.fillRect(x, y, 1, 1);
      }
    }

    const tex = this.configurePixelTexture(new THREE.CanvasTexture(canvas), true);
    this.redBedOutcropMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.9,
      metalness: 0.06,
    });
    return this.redBedOutcropMat;
  }

  public getAmberFossilMaterial(): THREE.MeshPhysicalMaterial {
    if (this.amberVeinMat) return this.amberVeinMat;
    this.amberVeinMat = new THREE.MeshPhysicalMaterial({
      color: 0xff9f1a,
      emissive: 0xe06d06,
      emissiveIntensity: 0.85,
      roughness: 0.12,
      metalness: 0.06,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.94,
    });
    return this.amberVeinMat;
  }

  public getCalciteFossilMaterial(): THREE.MeshPhysicalMaterial {
    if (this.calciteFossilMat) return this.calciteFossilMat;
    this.calciteFossilMat = new THREE.MeshPhysicalMaterial({
      color: 0xf4ebd6,
      emissive: 0xc29354,
      emissiveIntensity: 0.42,
      roughness: 0.34,
      metalness: 0.04,
      clearcoat: 0.4,
    });
    return this.calciteFossilMat;
  }

  /**
   * Bleached Kaibab / White Rim limestone outcrop matrix (272-268 Ma marine caprock)
   */
  public getWhiteRimOutcropMaterial(): THREE.MeshStandardMaterial {
    if (this.whiteRimOutcropMat) return this.whiteRimOutcropMat;
    const size = 32;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const rand = this.createRng(71209);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const n = rand();
        const base = 216 + Math.sin(y * 0.45) * 10 + (n - 0.5) * 18;
        ctx.fillStyle = `rgb(${Math.round(base + 8)},${Math.round(base + 3)},${Math.round(base - 8)})`;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    const tex = this.configurePixelTexture(new THREE.CanvasTexture(canvas), true);
    this.whiteRimOutcropMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.84,
      metalness: 0.03,
    });
    return this.whiteRimOutcropMat;
  }

  /**
   * Dark ash-grey 252 Ma Permian-Triassic boundary mudstone matrix
   */
  public getEndPermianOutcropMaterial(): THREE.MeshStandardMaterial {
    if (this.endPermianOutcropMat) return this.endPermianOutcropMat;
    const size = 32;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const rand = this.createRng(25209);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const n = rand();
        if (n > 0.92) {
          ctx.fillStyle = '#d4af45'; // Brass-gold pyrite grain
        } else {
          const base = 54 + Math.sin(y * 0.6) * 8 + (n - 0.5) * 16;
          ctx.fillStyle = `rgb(${Math.round(base)},${Math.round(base + 2)},${Math.round(base + 8)})`;
        }
        ctx.fillRect(x, y, 1, 1);
      }
    }
    const tex = this.configurePixelTexture(new THREE.CanvasTexture(canvas), true);
    this.endPermianOutcropMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.82,
      metalness: 0.16,
    });
    return this.endPermianOutcropMat;
  }

  public getPyriteFossilMaterial(): THREE.MeshStandardMaterial {
    if (this.pyriteFossilMat) return this.pyriteFossilMat;
    this.pyriteFossilMat = new THREE.MeshStandardMaterial({
      color: 0xe3be4b,
      emissive: 0x856614,
      emissiveIntensity: 0.45,
      roughness: 0.24,
      metalness: 0.78,
    });
    return this.pyriteFossilMat;
  }

  /** Dark grey-slate Bearpaw bentonite shale outcrop matrix (74.8-73 Ma marine seaway) */
  public getBearpawShaleOutcropMaterial(): THREE.MeshStandardMaterial {
    if (this.bearpawShaleOutcropMat) return this.bearpawShaleOutcropMat;
    const size = 32;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const rand = this.createRng(74208);
    for (let y = 0; y < size; y++) {
      const seam = y === 12 || y === 23;
      for (let x = 0; x < size; x++) {
        const n = rand();
        if (seam && n > 0.35) {
          ctx.fillStyle = '#aba698';
        } else {
          const base = 52 + Math.sin(y * 0.5) * 8 + (n - 0.5) * 14;
          ctx.fillStyle = `rgb(${Math.round(base)},${Math.round(base + 5)},${Math.round(base + 12)})`;
        }
        ctx.fillRect(x, y, 1, 1);
      }
    }
    const tex = this.configurePixelTexture(new THREE.CanvasTexture(canvas), true);
    this.bearpawShaleOutcropMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.85,
      metalness: 0.08,
    });
    return this.bearpawShaleOutcropMat;
  }

  /** Black lignite coal & pale mudstone Horseshoe Canyon outcrop matrix (73-68 Ma) */
  public getCoalSeamOutcropMaterial(): THREE.MeshStandardMaterial {
    if (this.coalSeamOutcropMat) return this.coalSeamOutcropMat;
    const size = 32;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const rand = this.createRng(70319);
    for (let y = 0; y < size; y++) {
      const isCoalBand = (y >= 6 && y <= 13) || (y >= 20 && y <= 27);
      for (let x = 0; x < size; x++) {
        const n = rand();
        if (isCoalBand) {
          const v = Math.round(28 + (n - 0.5) * 12);
          ctx.fillStyle = `rgb(${v + 4},${v + 2},${v})`;
        } else {
          const v = Math.round(138 + (n - 0.5) * 20);
          ctx.fillStyle = `rgb(${v + 12},${v + 4},${v - 10})`;
        }
        ctx.fillRect(x, y, 1, 1);
      }
    }
    const tex = this.configurePixelTexture(new THREE.CanvasTexture(canvas), true);
    this.coalSeamOutcropMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.78,
      metalness: 0.14,
    });
    return this.coalSeamOutcropMat;
  }

  /** Bleached Kneehills Tuff + 66 Ma rusty asteroid iridium clay outcrop matrix */
  public getKpgClayOutcropMaterial(): THREE.MeshStandardMaterial {
    if (this.kpgClayOutcropMat) return this.kpgClayOutcropMat;
    const size = 32;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const rand = this.createRng(66001);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const n = rand();
        if (y >= 13 && y <= 17) {
          // Razor-sharp 66 Ma rusty orange iridium impact clay stripe
          ctx.fillStyle = n > 0.8 ? '#5c2411' : '#a8441b';
        } else if (y > 17) {
          // Bleached white Whitemud / Kneehills Tuff below clay
          const b = Math.round(226 + (n - 0.5) * 14);
          ctx.fillStyle = `rgb(${b},${b - 4},${b - 12})`;
        } else {
          // Paleocene drab recovery siltstone above clay
          const b = Math.round(134 + (n - 0.5) * 16);
          ctx.fillStyle = `rgb(${b},${b - 3},${b - 14})`;
        }
        ctx.fillRect(x, y, 1, 1);
      }
    }
    const tex = this.configurePixelTexture(new THREE.CanvasTexture(canvas), true);
    this.kpgClayOutcropMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.86,
      metalness: 0.06,
    });
    return this.kpgClayOutcropMat;
  }

  /** Dark bitumen tar-sandstone outcrop matrix (Clearwater ~115 Ma) */
  public getClearwaterTarOutcropMaterial(): THREE.MeshStandardMaterial {
    if (this.clearwaterTarOutcropMat) return this.clearwaterTarOutcropMat;
    const size = 32;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const rand = this.createRng(11501);
    for (let y = 0; y < size; y++) {
      const band = Math.sin(y * 0.5) * 8;
      for (let x = 0; x < size; x++) {
        const n = rand();
        const base = n < 0.25 ? 28 : Math.round(52 + band + (n - 0.5) * 14);
        ctx.fillStyle = `rgb(${base + 4},${base + 2},${base})`;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    const tex = this.configurePixelTexture(new THREE.CanvasTexture(canvas), true);
    this.clearwaterTarOutcropMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.68,
      metalness: 0.14,
    });
    return this.clearwaterTarOutcropMat;
  }

  /** Golden cross-bedded sandstone outcrop matrix (Milk River ~83 Ma) */
  public getMilkRiverOutcropMaterial(): THREE.MeshStandardMaterial {
    if (this.milkRiverOutcropMat) return this.milkRiverOutcropMat;
    const size = 32;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const rand = this.createRng(83002);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const n = rand();
        const dip = Math.sin((x + y * 1.4) * 0.35) * 14;
        const r = Math.min(245, Math.max(120, Math.round(205 + dip + (n - 0.5) * 16)));
        const g = Math.min(220, Math.max(85, Math.round(148 + dip * 0.7 + (n - 0.5) * 14)));
        const b = Math.min(165, Math.max(40, Math.round(74 + dip * 0.4 + (n - 0.5) * 12)));
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    const tex = this.configurePixelTexture(new THREE.CanvasTexture(canvas), true);
    this.milkRiverOutcropMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.88,
      metalness: 0.04,
    });
    return this.milkRiverOutcropMat;
  }

  /** Blue-grey Pennsylvanian crinoid & coral limestone matrix (Honaker Trail ~305 Ma) */
  public getHonakerLimestoneOutcropMaterial(): THREE.MeshStandardMaterial {
    if (this.honakerLimestoneOutcropMat) return this.honakerLimestoneOutcropMat;
    const size = 32;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const rand = this.createRng(30501);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const n = rand();
        if (n > 0.91) {
          ctx.fillStyle = '#c8d2db'; // Crinoid columnal calcite fleck
        } else {
          const base = Math.round(78 + Math.sin(y * 0.55) * 10 + (n - 0.5) * 14);
          ctx.fillStyle = `rgb(${base},${base + 11},${base + 20})`;
        }
        ctx.fillRect(x, y, 1, 1);
      }
    }
    const tex = this.configurePixelTexture(new THREE.CanvasTexture(canvas), true);
    this.honakerLimestoneOutcropMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.82,
      metalness: 0.08,
    });
    return this.honakerLimestoneOutcropMat;
  }

  /** Crimson tidal ripple-rock sandstone matrix (Moenkopi ~245 Ma) */
  public getMoenkopiRippleOutcropMaterial(): THREE.MeshStandardMaterial {
    if (this.moenkopiRippleOutcropMat) return this.moenkopiRippleOutcropMat;
    const size = 32;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const rand = this.createRng(24501);
    for (let y = 0; y < size; y++) {
      const ripple = Math.sin(y * 0.9) * 18;
      for (let x = 0; x < size; x++) {
        const n = rand();
        const r = Math.min(235, Math.max(95, Math.round(172 + ripple + (n - 0.5) * 14)));
        const g = Math.min(130, Math.max(35, Math.round(58 + ripple * 0.45 + (n - 0.5) * 10)));
        const b = Math.min(110, Math.max(25, Math.round(42 + ripple * 0.35 + (n - 0.5) * 10)));
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    const tex = this.configurePixelTexture(new THREE.CanvasTexture(canvas), true);
    this.moenkopiRippleOutcropMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.87,
      metalness: 0.04,
    });
    return this.moenkopiRippleOutcropMat;
  }

  /** Dark olive-charcoal Rio-Rasto Siltstone Jaw Matrix outcrop (Pangaean Bayou ~260 Ma) */
  public getBayouSiltstoneOutcropMaterial(): THREE.MeshStandardMaterial {
    if (this.bayouSiltstoneOutcropMat) return this.bayouSiltstoneOutcropMat;
    const size = 32;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const rand = this.createRng(26014);
    for (let y = 0; y < size; y++) {
      const lamina = Math.sin(y * 0.65) * 9;
      for (let x = 0; x < size; x++) {
        const n = rand();
        if (n > 0.93) {
          ctx.fillStyle = '#d8cfb2'; // Fossilized Bageherpeton jaw tooth/bone fleck
        } else if (n < 0.08) {
          ctx.fillStyle = '#4e6c38'; // Glossopteris carbonaceous moss-green leaf imprint
        } else {
          const r = Math.min(115, Math.max(28, Math.round(52 + lamina + (n - 0.5) * 14)));
          const g = Math.min(125, Math.max(34, Math.round(62 + lamina * 1.1 + (n - 0.5) * 14)));
          const b = Math.min(105, Math.max(26, Math.round(46 + lamina * 0.8 + (n - 0.5) * 12)));
          ctx.fillStyle = `rgb(${r},${g},${b})`;
        }
        ctx.fillRect(x, y, 1, 1);
      }
    }
    const tex = this.configurePixelTexture(new THREE.CanvasTexture(canvas), true);
    this.bayouSiltstoneOutcropMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.84,
      metalness: 0.05,
    });
    return this.bayouSiltstoneOutcropMat;
  }

  /** Pleistocene glacial silt & loess fossil outcrop matrix (Wally's Beach ~13-11 ka) */
  public getGlacialLoessOutcropMaterial(): THREE.MeshStandardMaterial {
    if (this.glacialLoessOutcropMat) return this.glacialLoessOutcropMat;
    const size = 32;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const rand = this.createRng(13110);
    for (let y = 0; y < size; y++) {
      const band = Math.sin(y * 0.5) * 10;
      for (let x = 0; x < size; x++) {
        const n = rand();
        if (y < 5 && n > 0.35) {
          ctx.fillStyle = '#e5f2f7'; // rime frost cap
        } else {
          const r = Math.min(235, Math.max(95, Math.round(168 + band + (n - 0.5) * 18)));
          const g = Math.min(225, Math.max(85, Math.round(154 + band * 0.9 + (n - 0.5) * 16)));
          const b = Math.min(210, Math.max(70, Math.round(128 + band * 0.7 + (n - 0.5) * 14)));
          ctx.fillStyle = `rgb(${r},${g},${b})`;
        }
        ctx.fillRect(x, y, 1, 1);
      }
    }
    const tex = this.configurePixelTexture(new THREE.CanvasTexture(canvas), true);
    this.glacialLoessOutcropMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.88,
      metalness: 0.04,
    });
    return this.glacialLoessOutcropMat;
  }

  /** Fractured blue-white Laurentide glacial ice & quartzite erratic outcrop matrix */
  public getGlacialIceOutcropMaterial(): THREE.MeshStandardMaterial {
    if (this.glacialIceOutcropMat) return this.glacialIceOutcropMat;
    const size = 32;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const rand = this.createRng(13509);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const n = rand();
        if (n > 0.78) ctx.fillStyle = '#e8f8ff';
        else if (n < 0.20) ctx.fillStyle = '#4c99bf';
        else ctx.fillStyle = '#97d6ed';
        ctx.fillRect(x, y, 1, 1);
      }
    }
    const tex = this.configurePixelTexture(new THREE.CanvasTexture(canvas), true);
    this.glacialIceOutcropMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.28,
      metalness: 0.1,
    });
    return this.glacialIceOutcropMat;
  }

  /** Pale cream-ivory Solnhofen Lithographic Slab with crisp fossilized feather impressions (~150 Ma) */
  public getSolnhofenLimestoneOutcropMaterial(): THREE.MeshStandardMaterial {
    if (this.solnhofenOutcropMat) return this.solnhofenOutcropMat;
    const size = 32;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const rand = this.createRng(15007);
    for (let y = 0; y < size; y++) {
      const lamina = (y % 4 === 0) ? -10 : 0;
      for (let x = 0; x < size; x++) {
        const n = rand();
        const r = Math.min(255, Math.max(0, Math.round(229 + lamina + (n - 0.5) * 14)));
        const g = Math.min(255, Math.max(0, Math.round(218 + lamina + (n - 0.5) * 14)));
        const b = Math.min(255, Math.max(0, Math.round(186 + lamina + (n - 0.5) * 12)));
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    // Delicate charcoal-brown proto-bird feather impression strokes
    ctx.fillStyle = '#5a4d3c';
    for (let i = 6; i < 24; i += 2) {
      ctx.fillRect(i, Math.round(8 + i * 0.45), 2, 1);
      ctx.fillRect(i + 1, Math.round(9 + i * 0.45), 3, 1);
    }
    const tex = this.configurePixelTexture(new THREE.CanvasTexture(canvas), true);
    this.solnhofenOutcropMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.82,
      metalness: 0.03,
    });
    return this.solnhofenOutcropMat;
  }

  /** Cool grey-green volcaniclastic Flat Rocks Sandstone Jaw Matrix (~126 Ma) */
  public getFlatRocksSandstoneOutcropMaterial(): THREE.MeshStandardMaterial {
    if (this.flatRocksOutcropMat) return this.flatRocksOutcropMat;
    const size = 32;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const rand = this.createRng(12603);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const n = rand();
        if (n > 0.84) ctx.fillStyle = '#52684b'; // mossy lichen fleck
        else if (n < 0.18) ctx.fillStyle = '#5e5b50';
        else ctx.fillStyle = '#848171';
        ctx.fillRect(x, y, 1, 1);
      }
    }
    const tex = this.configurePixelTexture(new THREE.CanvasTexture(canvas), true);
    this.flatRocksOutcropMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.88,
      metalness: 0.04,
    });
    return this.flatRocksOutcropMat;
  }

  /** Dark estuarine siltstone & pitted Deinosuchus schwimmeri Osteoderm Bed (~78 Ma) */
  public getTerrorCrocOsteodermOutcropMaterial(): THREE.MeshStandardMaterial {
    if (this.terrorCrocOutcropMat) return this.terrorCrocOutcropMat;
    const size = 32;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const rand = this.createRng(7809);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const n = rand();
        if (n > 0.82) ctx.fillStyle = '#7e6c4e'; // mineralized osteoderm plate
        else if (n < 0.22) ctx.fillStyle = '#2e3324';
        else ctx.fillStyle = '#4c4b37';
        ctx.fillRect(x, y, 1, 1);
      }
    }
    const tex = this.configurePixelTexture(new THREE.CanvasTexture(canvas), true);
    this.terrorCrocOutcropMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.85,
      metalness: 0.06,
    });
    return this.terrorCrocOutcropMat;
  }

  /** Ochre-clay Siwalik Gharial Tooth Matrix outcrop (~10 Ma) */
  public getMioceneGharialOutcropMaterial(): THREE.MeshStandardMaterial {
    if (this.mioceneGharialOutcropMat) return this.mioceneGharialOutcropMat;
    const size = 32;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const rand = this.createRng(10411);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const n = rand();
        if (n > 0.88) ctx.fillStyle = '#ede5d2'; // slender ivory gharial tooth fleck
        else if (n < 0.22) ctx.fillStyle = '#8b5e34';
        else ctx.fillStyle = '#bc8a4e';
        ctx.fillRect(x, y, 1, 1);
      }
    }
    const tex = this.configurePixelTexture(new THREE.CanvasTexture(canvas), true);
    this.mioceneGharialOutcropMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.86, metalness: 0.04 });
    return this.mioceneGharialOutcropMat;
  }

  /** Pale coastal diatomite Pisco Whale Earbone matrix (~8 Ma) */
  public getPiscoWhaleOutcropMaterial(): THREE.MeshStandardMaterial {
    if (this.piscoWhaleOutcropMat) return this.piscoWhaleOutcropMat;
    const size = 32;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const rand = this.createRng(8107);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const n = rand();
        if (n > 0.85) ctx.fillStyle = '#f2ede0'; // dense pale cetacean earbone bulla
        else if (n < 0.20) ctx.fillStyle = '#a49377';
        else ctx.fillStyle = '#d3c3a1';
        ctx.fillRect(x, y, 1, 1);
      }
    }
    const tex = this.configurePixelTexture(new THREE.CanvasTexture(canvas), true);
    this.piscoWhaleOutcropMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.80, metalness: 0.05 });
    return this.piscoWhaleOutcropMat;
  }

  /** Purplish-red Upper Shaximiao Camellate Vertebra mudstone slab (~160 Ma, Dec 2025) */
  public getShaximiaoVertebraOutcropMaterial(): THREE.MeshStandardMaterial {
    if (this.shaximiaoVertebraOutcropMat) return this.shaximiaoVertebraOutcropMat;
    const size = 32;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const rand = this.createRng(16025);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const n = rand();
        if (n > 0.84) ctx.fillStyle = '#d8c5b2'; // pneumatic camellate bone rib
        else if (n < 0.25) ctx.fillStyle = '#68302f';
        else ctx.fillStyle = '#924844';
        ctx.fillRect(x, y, 1, 1);
      }
    }
    const tex = this.configurePixelTexture(new THREE.CanvasTexture(canvas), true);
    this.shaximiaoVertebraOutcropMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.88, metalness: 0.04 });
    return this.shaximiaoVertebraOutcropMat;
  }

  /** Pastel bentonite Morrison Gastrolith Cluster matrix (~150 Ma) */
  public getMorrisonGastrolithOutcropMaterial(): THREE.MeshStandardMaterial {
    if (this.morrisonGastrolithOutcropMat) return this.morrisonGastrolithOutcropMat;
    const size = 32;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const rand = this.createRng(15019);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const n = rand();
        if (n > 0.86) ctx.fillStyle = '#738ca6'; // polished quartzite gastrolith pebble
        else if (n < 0.22) ctx.fillStyle = '#8b7b66';
        else ctx.fillStyle = '#bfb09a';
        ctx.fillRect(x, y, 1, 1);
      }
    }
    const tex = this.configurePixelTexture(new THREE.CanvasTexture(canvas), true);
    this.morrisonGastrolithOutcropMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.84, metalness: 0.05 });
    return this.morrisonGastrolithOutcropMat;
  }

  /** Cross-bedded ochre Kem Kem Sawfish Rostrum Slab outcrop (100-94 Ma) */
  public getKemKemSawfishOutcropMaterial(): THREE.MeshStandardMaterial {
    if (this.kemKemSawfishOutcropMat) return this.kemKemSawfishOutcropMat;
    const size = 32;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const rand = this.createRng(96041);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const n = rand();
        if (n > 0.85) ctx.fillStyle = '#ede3cf'; // ivory sawfish rostral barb & bone
        else if (n < 0.22) ctx.fillStyle = '#8b4325';
        else ctx.fillStyle = '#c47442';
        ctx.fillRect(x, y, 1, 1);
      }
    }
    const tex = this.configurePixelTexture(new THREE.CanvasTexture(canvas), true);
    this.kemKemSawfishOutcropMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.87, metalness: 0.04 });
    return this.kemKemSawfishOutcropMat;
  }

  /** Crimson Hamada Escarpment Carnosaur / Sauropod conglomerate outcrop (100-94 Ma) */
  public getKemKemHamadaOutcropMaterial(): THREE.MeshStandardMaterial {
    if (this.kemKemHamadaOutcropMat) return this.kemKemHamadaOutcropMat;
    const size = 32;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const rand = this.createRng(98127);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const n = rand();
        if (n > 0.86) ctx.fillStyle = '#e8d8be'; // mineralized tooth/vertebra cast
        else if (n < 0.24) ctx.fillStyle = '#6f2719';
        else ctx.fillStyle = '#a8442a';
        ctx.fillRect(x, y, 1, 1);
      }
    }
    const tex = this.configurePixelTexture(new THREE.CanvasTexture(canvas), true);
    this.kemKemHamadaOutcropMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.90, metalness: 0.04 });
    return this.kemKemHamadaOutcropMat;
  }

  public dispose() {
    this.speciesTextures.forEach(({ map, bump, roughness }) => {
      map.dispose();
      bump.dispose();
      roughness.dispose();
    });
    this.sailTextures.forEach(t => t.dispose());
    this.sailTextures.clear();
    this.speciesMaterials.forEach(m => m.dispose());
    this.frillMaterials.forEach(m => m.dispose());
    this.eyeMaterials.forEach(m => m.dispose());
    this.keratinMaterials.forEach(m => m.dispose());
    this.pixelPaintMaterials.forEach(m => {
      if (m.map) m.map.dispose();
      m.dispose();
    });
    this.pixelPaintMaterials.clear();
    if (this.pixelDetailTex) {
      this.pixelDetailTex.dispose();
      this.pixelDetailTex = null;
    }
    if (this.teethMaterial) this.teethMaterial.dispose();
    if (this.ironstoneOutcropMat) {
      if (this.ironstoneOutcropMat.map) this.ironstoneOutcropMat.map.dispose();
      this.ironstoneOutcropMat.dispose();
      this.ironstoneOutcropMat = null;
    }
    if (this.redBedOutcropMat) {
      if (this.redBedOutcropMat.map) this.redBedOutcropMat.map.dispose();
      this.redBedOutcropMat.dispose();
      this.redBedOutcropMat = null;
    }
    if (this.whiteRimOutcropMat) {
      if (this.whiteRimOutcropMat.map) this.whiteRimOutcropMat.map.dispose();
      this.whiteRimOutcropMat.dispose();
      this.whiteRimOutcropMat = null;
    }
    if (this.endPermianOutcropMat) {
      if (this.endPermianOutcropMat.map) this.endPermianOutcropMat.map.dispose();
      this.endPermianOutcropMat.dispose();
      this.endPermianOutcropMat = null;
    }
    if (this.bearpawShaleOutcropMat) {
      if (this.bearpawShaleOutcropMat.map) this.bearpawShaleOutcropMat.map.dispose();
      this.bearpawShaleOutcropMat.dispose();
      this.bearpawShaleOutcropMat = null;
    }
    if (this.coalSeamOutcropMat) {
      if (this.coalSeamOutcropMat.map) this.coalSeamOutcropMat.map.dispose();
      this.coalSeamOutcropMat.dispose();
      this.coalSeamOutcropMat = null;
    }
    if (this.kpgClayOutcropMat) {
      if (this.kpgClayOutcropMat.map) this.kpgClayOutcropMat.map.dispose();
      this.kpgClayOutcropMat.dispose();
      this.kpgClayOutcropMat = null;
    }
    if (this.clearwaterTarOutcropMat) {
      if (this.clearwaterTarOutcropMat.map) this.clearwaterTarOutcropMat.map.dispose();
      this.clearwaterTarOutcropMat.dispose();
      this.clearwaterTarOutcropMat = null;
    }
    if (this.milkRiverOutcropMat) {
      if (this.milkRiverOutcropMat.map) this.milkRiverOutcropMat.map.dispose();
      this.milkRiverOutcropMat.dispose();
      this.milkRiverOutcropMat = null;
    }
    if (this.honakerLimestoneOutcropMat) {
      if (this.honakerLimestoneOutcropMat.map) this.honakerLimestoneOutcropMat.map.dispose();
      this.honakerLimestoneOutcropMat.dispose();
      this.honakerLimestoneOutcropMat = null;
    }
    if (this.moenkopiRippleOutcropMat) {
      if (this.moenkopiRippleOutcropMat.map) this.moenkopiRippleOutcropMat.map.dispose();
      this.moenkopiRippleOutcropMat.dispose();
      this.moenkopiRippleOutcropMat = null;
    }
    if (this.bayouSiltstoneOutcropMat) {
      if (this.bayouSiltstoneOutcropMat.map) this.bayouSiltstoneOutcropMat.map.dispose();
      this.bayouSiltstoneOutcropMat.dispose();
      this.bayouSiltstoneOutcropMat = null;
    }
    if (this.glacialLoessOutcropMat) {
      if (this.glacialLoessOutcropMat.map) this.glacialLoessOutcropMat.map.dispose();
      this.glacialLoessOutcropMat.dispose();
      this.glacialLoessOutcropMat = null;
    }
    if (this.glacialIceOutcropMat) {
      if (this.glacialIceOutcropMat.map) this.glacialIceOutcropMat.map.dispose();
      this.glacialIceOutcropMat.dispose();
      this.glacialIceOutcropMat = null;
    }
    if (this.solnhofenOutcropMat) {
      if (this.solnhofenOutcropMat.map) this.solnhofenOutcropMat.map.dispose();
      this.solnhofenOutcropMat.dispose();
      this.solnhofenOutcropMat = null;
    }
    if (this.flatRocksOutcropMat) {
      if (this.flatRocksOutcropMat.map) this.flatRocksOutcropMat.map.dispose();
      this.flatRocksOutcropMat.dispose();
      this.flatRocksOutcropMat = null;
    }
    if (this.terrorCrocOutcropMat) {
      if (this.terrorCrocOutcropMat.map) this.terrorCrocOutcropMat.map.dispose();
      this.terrorCrocOutcropMat.dispose();
      this.terrorCrocOutcropMat = null;
    }
    if (this.kemKemSawfishOutcropMat) {
      if (this.kemKemSawfishOutcropMat.map) this.kemKemSawfishOutcropMat.map.dispose();
      this.kemKemSawfishOutcropMat.dispose();
      this.kemKemSawfishOutcropMat = null;
    }
    if (this.kemKemHamadaOutcropMat) {
      if (this.kemKemHamadaOutcropMat.map) this.kemKemHamadaOutcropMat.map.dispose();
      this.kemKemHamadaOutcropMat.dispose();
      this.kemKemHamadaOutcropMat = null;
    }
    if (this.amberVeinMat) {
      this.amberVeinMat.dispose();
      this.amberVeinMat = null;
    }
    if (this.calciteFossilMat) {
      this.calciteFossilMat.dispose();
      this.calciteFossilMat = null;
    }
    if (this.pyriteFossilMat) {
      this.pyriteFossilMat.dispose();
      this.pyriteFossilMat = null;
    }
    this.terrainMaterials.forEach(m => m.dispose());
    this.terrainMaterials.clear();
    this.quadtreeTerrainMaterials.forEach(m => m.dispose());
    this.quadtreeTerrainMaterials.clear();
    this.waterMaterials.forEach(m => m.dispose());
    if (this.rhamphoWingMembraneMat) {
      this.rhamphoWingMembraneMat.map?.dispose();
      this.rhamphoWingMembraneMat.dispose();
      this.rhamphoWingMembraneMat = null;
    }
    if (this.rhamphoWingTipMat) {
      this.rhamphoWingTipMat.map?.dispose();
      this.rhamphoWingTipMat.dispose();
      this.rhamphoWingTipMat = null;
    }
    if (this.rhamphoTailBandMat) {
      this.rhamphoTailBandMat.map?.dispose();
      this.rhamphoTailBandMat.dispose();
      this.rhamphoTailBandMat = null;
    }
    if (this.rhamphoTailVaneMat) {
      this.rhamphoTailVaneMat.map?.dispose();
      this.rhamphoTailVaneMat.dispose();
      this.rhamphoTailVaneMat = null;
    }
    if (this.dragonflyWingMat) {
      this.dragonflyWingMat.map?.dispose();
      this.dragonflyWingMat.dispose();
      this.dragonflyWingMat = null;
    }
    if (this.batWingMembraneMat) {
      this.batWingMembraneMat.map?.dispose();
      this.batWingMembraneMat.dispose();
      this.batWingMembraneMat = null;
    }
    if (this.shieldBossMat) {
      this.shieldBossMat.map?.dispose();
      this.shieldBossMat.dispose();
      this.shieldBossMat = null;
    }
    if (this.contactShadowTexture) this.contactShadowTexture.dispose();
    if (this.contactShadowMaterial) this.contactShadowMaterial.dispose();
  }
}

export const AssetCache = new AssetCacheService();
